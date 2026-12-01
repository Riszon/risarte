-- =============================================================================
-- 0440 — OC-00194: quem não agenda pede o horário à Recepção
-- -----------------------------------------------------------------------------
-- A regra de sempre: quem marca horário é a Recepção (e a SDR). O Painel do
-- Coordenador (0439) mostrava "Agendar" também ao Coordenador e ao Gerente, que
-- não agendam: a Agenda abria sem o formulário e sem dizer por quê.
--
-- Agora, para quem vê o painel e não agenda, o botão vira "Pedir à recepção":
-- avisa as recepcionistas da unidade do cliente, com o tipo de horário. O link
-- do aviso abre a Agenda já com o cliente e o tipo escolhidos.
--   * Quem pode pedir: quem vê o painel (`_painel_coord_pode`, 0439).
--   * Um pedido por cliente por dia para cada recepcionista (aviso aberto).
--   * O aviso sai sozinho quando o cliente ganha um horário vivo (gatilho).
-- Idempotente.
-- =============================================================================

create or replace function public.request_scheduling_from_reception(
  p_client_id uuid,
  p_type text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clinic uuid;
  v_name text;
  v_requester text;
  v_label text;
  v_title text;
  v_link text;
  v_recepcao int;
  v_enviados int;
begin
  if (select auth.uid()) is null then raise exception 'NOT_ALLOWED'; end if;

  select c.clinic_id, c.full_name into v_clinic, v_name
    from public.clients c
   where c.id = p_client_id and c.status <> 'anonymized';
  if v_clinic is null then raise exception 'CLIENT_NOT_FOUND'; end if;

  if not public._painel_coord_pode(v_clinic) then raise exception 'NOT_ALLOWED'; end if;

  if p_type is not null and not exists (
    select 1 from unnest(enum_range(null::public.appointment_type)) e where e::text = p_type
  ) then
    raise exception 'INVALID_TYPE';
  end if;

  v_label := case p_type
    when 'evaluation' then 'avaliação'
    when 'reevaluation' then 'reavaliação'
    when 'return_visit' then 'retorno'
    when 'treatment_session' then 'sessão de tratamento'
    when 'treatment_start' then 'início de tratamento'
    when 'commercial_presentation' then 'apresentação comercial'
    else 'atendimento'
  end;

  select p.full_name into v_requester from public.profiles p where p.id = (select auth.uid());

  v_title := 'Pedido de agendamento: ' || v_name;
  v_link := '/agenda?cliente=' || p_client_id::text
            || case when p_type is null then '' else '&tipo=' || p_type end;

  select count(distinct r.user_id) into v_recepcao
    from public.user_clinic_roles r
    join public.profiles p on p.id = r.user_id and p.is_active
   where r.clinic_id = v_clinic and r.role = 'receptionist';

  with novos as (
    insert into public.notifications (user_id, clinic_id, title, body, link)
    select distinct r.user_id, v_clinic, v_title,
           coalesce(v_requester, 'A coordenação') || ' pediu um horário de '
             || v_label || ' para ' || v_name || '.',
           v_link
      from public.user_clinic_roles r
      join public.profiles p on p.id = r.user_id and p.is_active
     where r.clinic_id = v_clinic and r.role = 'receptionist'
       and not exists (
         select 1 from public.notifications n
          where n.user_id = r.user_id
            and n.read_at is null
            and n.title = v_title
            and n.link like '/agenda?cliente=' || p_client_id::text || '%'
            and n.created_at >= public.today_br()::timestamp at time zone 'America/Sao_Paulo'
       )
    returning 1
  )
  select count(*) into v_enviados from novos;

  return jsonb_build_object('recepcionistas', v_recepcao, 'enviados', v_enviados);
end;
$$;
revoke execute on function public.request_scheduling_from_reception(uuid, text) from public, anon, authenticated;
grant execute on function public.request_scheduling_from_reception(uuid, text) to authenticated;

-- O pedido sai da lista da Recepção quando o cliente ganha um horário vivo.
create or replace function public._pedido_de_agendamento_resolvido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status not in ('scheduled', 'confirmed', 'completed') or new.client_id is null then
    return new;
  end if;
  update public.notifications n
     set read_at = now()
   where n.read_at is null
     and n.title like 'Pedido de agendamento: %'
     and n.link like '/agenda?cliente=' || new.client_id::text || '%';
  return new;
end;
$$;
revoke execute on function public._pedido_de_agendamento_resolvido() from public, anon, authenticated;

drop trigger if exists trg_pedido_de_agendamento_resolvido on public.appointments;
create trigger trg_pedido_de_agendamento_resolvido
  after insert or update of status on public.appointments
  for each row execute function public._pedido_de_agendamento_resolvido();

-- Conferência (o dono roda e vê: true · true):
--   select
--     exists (select 1 from pg_proc where proname = 'request_scheduling_from_reception') as funcao_existe,
--     exists (select 1 from pg_trigger where tgname = 'trg_pedido_de_agendamento_resolvido') as gatilho_existe;
