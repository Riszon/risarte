-- =============================================================================
-- 0442 — A MENSAGEM DO CENTRO DE PLANEJAMENTO NO PAINEL DO COORDENADOR
--
-- Relato OC-00034 (Coordenador de Londrina, 03/12/2026): "a mensagem sobre o
-- planejamento do caso não é possível ler por completo". Ao devolver um caso,
-- o Planner escreve uma mensagem (às vezes longa, com a lista de exames e o
-- que conferir). Ela só existia no corpo do aviso, e a lista de Notificações
-- mostra uma linha. Agora ela também fica guardada na passagem de fase
-- (`journey_phase_history.return_reason`) e a fila "Centro de planejamento"
-- do Painel do Coordenador a traz (`motivo`).
--
-- 1) coluna nova; 2) `notify_case_returned` grava a mensagem (recriada a partir
-- da 0316, mesma assinatura); 3) as devoluções em aberto recebem a mensagem do
-- aviso que já foi enviado; 4) `coordinator_panel` recriado a partir da 0439,
-- só com o campo `motivo` na fila "planejamento".
--
-- Idempotente. Não cria tabela. Não apaga dado: o passo 3 só preenche a
-- coluna nova, que está vazia.
-- =============================================================================

alter table public.journey_phase_history
  add column if not exists return_reason text;

-- -----------------------------------------------------------------------------
-- 2) A devolução guarda a mensagem
-- -----------------------------------------------------------------------------
create or replace function public.notify_case_returned(
  p_client_id uuid,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_client record;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_count integer;
begin
  if v_user is null then raise exception 'NOT_ALLOWED'; end if;
  -- Quem devolve é o Planner (ou o Admin), como em move_client_phase.
  if not coalesce(public.is_planner() or public.is_admin_master(), false) then
    raise exception 'NOT_ALLOWED';
  end if;
  if length(v_reason) < 10 then raise exception 'REASON_REQUIRED'; end if;

  select c.id, c.clinic_id, c.full_name, c.journey_phase, c.phase_entered_at
    into v_client
  from public.clients c
  where c.id = p_client_id;
  if not found then raise exception 'CLIENT_NOT_FOUND'; end if;

  -- Só o ato que acabou de acontecer: o cliente acabou de voltar do Centro de
  -- Planejamento para a avaliação ou a reavaliação, movido por quem chama.
  if v_client.journey_phase::text not in ('clinical_conversion', 'reevaluation') then
    raise exception 'NOT_RETURNED';
  end if;
  if not exists (
    select 1 from public.journey_phase_history h
    where h.client_id = p_client_id
      and h.exited_at is null
      and h.moved_by = v_user
      and h.entered_at > now() - interval '10 minutes'
  ) then
    raise exception 'NOT_RETURNED';
  end if;
  if not exists (
    select 1 from public.journey_phase_history h
    where h.client_id = p_client_id
      and h.phase = 'planning_center'
      and h.exited_at > now() - interval '10 minutes'
  ) then
    raise exception 'NOT_RETURNED';
  end if;

  -- 0442 (OC-00034): a mensagem fica guardada na passagem de fase que acabou
  -- de abrir, para o Painel do Coordenador mostrá-la inteira (antes ela só
  -- existia no aviso, que a lista de Notificações corta).
  update public.journey_phase_history h
     set return_reason = v_reason
   where h.client_id = p_client_id
     and h.exited_at is null
     and h.moved_by = v_user
     and h.entered_at > now() - interval '10 minutes';

  -- Clique duplo não avisa duas vezes.
  if exists (
    select 1 from public.notifications n
    where n.link = '/prontuarios/' || p_client_id
      and n.title = 'Caso devolvido pelo Centro de Planejamento'
      and n.created_at > now() - interval '10 minutes'
  ) then
    return 0;
  end if;

  insert into public.notifications (user_id, clinic_id, title, body, link)
  select distinct ucr.user_id, v_client.clinic_id,
         'Caso devolvido pelo Centro de Planejamento',
         v_client.full_name || ' — ' || v_reason,
         '/prontuarios/' || p_client_id
  from public.user_clinic_roles ucr
  where ucr.clinic_id = v_client.clinic_id
    and ucr.role = 'clinical_coordinator'
    and ucr.user_id <> v_user;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.notify_case_returned(uuid, text) from public, anon, authenticated;
grant execute on function public.notify_case_returned(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) As devoluções em aberto: a mensagem vem do aviso já enviado
-- -----------------------------------------------------------------------------
update public.journey_phase_history h
   set return_reason = x.motivo
  from (
    select distinct on (h2.id) h2.id,
           substr(n.body, strpos(n.body, ' — ') + 3) as motivo
      from public.journey_phase_history h2
      join public.clients c on c.id = h2.client_id
      join public.notifications n
        on n.link = '/prontuarios/' || h2.client_id
       and n.title = 'Caso devolvido pelo Centro de Planejamento'
       and n.created_at >= h2.entered_at - interval '1 minute'
       and strpos(n.body, ' — ') > 0
     where h2.exited_at is null
       and h2.return_reason is null
       and h2.phase in ('clinical_conversion', 'reevaluation')
     order by h2.id, n.created_at desc
  ) x
 where h.id = x.id;

-- -----------------------------------------------------------------------------
-- 4) O painel traz a mensagem na fila "Centro de planejamento"
-- -----------------------------------------------------------------------------
create or replace function public.coordinator_panel(
  p_clinic_id uuid,
  p_from date,
  p_to date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_tz constant text := 'America/Sao_Paulo';
  v_hoje date := public.today_br();
  v_de timestamptz;
  v_ate timestamptz;
  v_dia_de timestamptz;
  v_dia_ate timestamptz;
  v_filas jsonb;
  v_fases jsonb;
  v_agora jsonb;
  v_ind jsonb;
  v_dentistas jsonb;
begin
  if not public._painel_coord_pode(p_clinic_id) then raise exception 'NOT_ALLOWED'; end if;
  if p_from is null or p_to is null or p_to < p_from then raise exception 'INVALID_PERIOD'; end if;
  v_de := (p_from::timestamp at time zone v_tz);
  v_ate := ((p_to + 1)::timestamp at time zone v_tz);
  v_dia_de := (v_hoje::timestamp at time zone v_tz);
  v_dia_ate := ((v_hoje + 1)::timestamp at time zone v_tz);

  -- As seis filas. Cada item: quem, o que falta, desde quando e se está atrasado.
  select jsonb_build_object(
    'planos', coalesce((
      select jsonb_agg(x order by x.desde) from (
        select tp.id as ref, c.id as client_id, c.full_name as nome,
               coalesce(p.full_name, 'Planner') as quem,
               tp.submitted_at as desde,
               public.clinic_business_days_between(p_clinic_id,
                 (tp.submitted_at at time zone v_tz)::date, v_hoje) as dias_uteis,
               (tp.complement_of_plan_id is not null) as complemento
          from public.treatment_plans tp
          join public.clients c on c.id = tp.client_id
          left join public.profiles p on p.id = tp.created_by
         where tp.clinic_id = p_clinic_id and tp.status = 'submitted' and tp.superseded_at is null
      ) x), '[]'::jsonb),
    'decisoes', coalesce((
      select jsonb_agg(x order by x.desde) from (
        select f.id as ref, c.id as client_id, c.full_name as nome, f.scope as escopo,
               f.updated_at as desde, f.dentist_notes as notas,
               public.clinic_business_days_between(p_clinic_id,
                 (f.updated_at at time zone v_tz)::date, v_hoje) as dias_uteis
          from public.treatment_closures f
          join public.clients c on c.id = f.client_id
         where f.clinic_id = p_clinic_id and f.status = 'coordenador' and f.grouped_into is null
      ) x), '[]'::jsonb),
    'reavaliacoes', coalesce((
      select jsonb_agg(x order by x.tem_horario, x.desde) from (
        select f.id as ref, c.id as client_id, c.full_name as nome, f.scope as escopo,
               f.updated_at as desde,
               public._tem_horario_futuro(c.id) as tem_horario,
               (select min(a.starts_at) from public.appointments a
                 where a.client_id = c.id and a.status in ('scheduled', 'confirmed')
                   and a.starts_at >= now()) as horario
          from public.treatment_closures f
          join public.clients c on c.id = f.client_id
         where f.clinic_id = p_clinic_id and f.status = 'reavaliacao' and f.grouped_into is null
      ) x), '[]'::jsonb),
    'contatos', coalesce((
      select jsonb_agg(x order by x.desde) from (
        select f.id as ref, c.id as client_id, c.full_name as nome, 'fim' as tipo,
               f.updated_at as desde,
               (select count(*) from public.treatment_closure_contacts k where k.closure_id = f.id) as tentativas
          from public.treatment_closures f
          join public.clients c on c.id = f.client_id
         where f.clinic_id = p_clinic_id and f.status = 'contato' and f.grouped_into is null
        union all
        select t.id, c.id, c.full_name, 'abandono', t.updated_at,
               (select count(*) from public.treatment_abandonment_attempts k
                 where k.abandonment_id = t.id and k.stage = 'contato')
          from public.treatment_abandonments t
          join public.clients c on c.id = t.client_id
         where t.clinic_id = p_clinic_id and t.status = 'contato'
      ) x), '[]'::jsonb),
    -- Devolvidos pelo Centro de Planejamento: está na Fase 2 ou 6 e a fase
    -- anterior, no histórico, foi a 3.
    'planejamento', coalesce((
      select jsonb_agg(x order by x.desde) from (
        select c.id as ref, c.id as client_id, c.full_name as nome,
               c.journey_phase as fase, c.phase_entered_at as desde,
               -- 0442 (OC-00034): a mensagem que o Centro de Planejamento
               -- deixou ao devolver, guardada na passagem de fase aberta.
               (select h.return_reason from public.journey_phase_history h
                 where h.client_id = c.id and h.exited_at is null
                 order by h.entered_at desc limit 1) as motivo
          from public.clients c
         where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
           and c.journey_phase in ('clinical_conversion', 'reevaluation')
           and (select h.phase from public.journey_phase_history h
                 where h.client_id = c.id and h.exited_at is not null
                 order by h.exited_at desc limit 1) = 'planning_center'
      ) x), '[]'::jsonb),
    'riscos', coalesce((
      select jsonb_agg(x order by x.desde) from (
        select pc.id as ref, c.id as client_id, c.full_name as nome,
               pc.code as codigo, pc.created_at as desde
          from public.plan_cancellations pc
          join public.clients c on c.id = pc.client_id
         where pc.clinic_id = p_clinic_id and pc.status = 'rascunho'
           and pc.risks_required and pc.risks_registered_at is null
      ) x), '[]'::jsonb)
  ) into v_filas;

  select coalesce(jsonb_object_agg(f.fase, f.n), '{}'::jsonb) into v_fases
    from (select c.journey_phase::text as fase, count(*) as n
            from public.clients c
           where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
           group by 1) f;

  select jsonb_build_object(
    'aguardando', (select count(*) from public.appointments a
                    where a.clinic_id = p_clinic_id and a.checked_in_at is not null and a.done_at is null
                      and a.status not in ('cancelled', 'no_show')
                      and a.starts_at >= v_dia_de and a.starts_at < v_dia_ate),
    'minhas_avaliacoes', (select count(*) from public.appointments a
                    where a.clinic_id = p_clinic_id and a.provider_user_id = v_user
                      and a.type in ('evaluation', 'reevaluation')
                      and a.status not in ('cancelled', 'no_show')
                      and a.starts_at >= v_dia_de and a.starts_at < v_dia_ate),
    'atendimentos_hoje', (select count(*) from public.appointments a
                    where a.clinic_id = p_clinic_id and a.status not in ('cancelled', 'no_show')
                      and a.starts_at >= v_dia_de and a.starts_at < v_dia_ate)
  ) into v_agora;

  select jsonb_build_object(
    'sem_horario', (select count(*) from public._painel_sem_horario(p_clinic_id)),
    'sem_horario_30', (select count(*) from public._painel_sem_horario(p_clinic_id) s
                        where s.last_activity_at is null or s.last_activity_at < now() - interval '30 days'),
    'retorno_vencido', (select count(*) from public.clients c
                         where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
                           and c.journey_phase = 'follow_up'
                           and c.follow_up_return_at is not null and c.follow_up_return_at < v_hoje
                           and not public._tem_horario_futuro(c.id)),
    'sem_proximo_passo', (select count(*) from public._sem_proximo_passo(p_clinic_id)),
    'em_tratamento', (select count(*) from public.clients c
                       where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
                         and c.journey_phase = 'treatment_start'
                         and c.journey_status is distinct from 'awaiting_treatment_start'),
    'aguardando_inicio', (select count(*) from public.clients c
                           where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
                             and c.journey_phase = 'treatment_start'
                             and c.journey_status = 'awaiting_treatment_start'),
    'fecharam', (select count(*) from public.commercial_sales s
                  where s.clinic_id = p_clinic_id and s.cancelled_at is null
                    and s.closed_at >= v_de and s.closed_at < v_ate),
    'atendimentos', (select count(*) from public.appointments a
                      where a.clinic_id = p_clinic_id and a.status = 'completed'
                        and coalesce(a.done_at, a.starts_at) >= v_de and coalesce(a.done_at, a.starts_at) < v_ate),
    'avaliacoes_feitas', (select count(*) from public.appointments a
                      where a.clinic_id = p_clinic_id and a.status = 'completed'
                        and a.type in ('evaluation', 'reevaluation')
                        and coalesce(a.done_at, a.starts_at) >= v_de and coalesce(a.done_at, a.starts_at) < v_ate),
    'faltas', (select count(*) from public.appointments a
                where a.clinic_id = p_clinic_id and a.status = 'no_show'
                  and a.starts_at >= v_de and a.starts_at < v_ate),
    'refacoes_abertas', (select count(*) from public.treatment_sessions ts
                          where ts.clinic_id = p_clinic_id and ts.redo_kind is not null
                            and ts.status in ('pending', 'scheduled')),
    'satisfacao_respostas', (select count(*) from public.treatment_closure_contacts k
                              where k.clinic_id = p_clinic_id and k.satisfaction is not null
                                and k.contacted_at >= v_de and k.contacted_at < v_ate),
    'satisfacao_satisfeitos', (select count(*) from public.treatment_closure_contacts k
                                where k.clinic_id = p_clinic_id and k.satisfaction >= 9
                                  and k.contacted_at >= v_de and k.contacted_at < v_ate),
    'queixas', (select count(*) from public.treatment_closure_contacts k
                 where k.clinic_id = p_clinic_id and k.has_complaint
                   and k.contacted_at >= v_de and k.contacted_at < v_ate),
    'qualidade_total', (select count(*) from public.plan_quality_reviews r
                         where r.clinic_id = p_clinic_id and r.level is not null
                           and r.reviewed_at >= v_de and r.reviewed_at < v_ate),
    'qualidade_aprovados', (select count(*) from public.plan_quality_reviews r
                             where r.clinic_id = p_clinic_id and r.level in ('excelente', 'bom', 'aceitavel')
                               and r.reviewed_at >= v_de and r.reviewed_at < v_ate)
  ) into v_ind;

  with atend as (
    select a.provider_user_id as uid, count(*) as n
      from public.appointments a
     where a.clinic_id = p_clinic_id and a.status = 'completed' and a.provider_user_id is not null
       and coalesce(a.done_at, a.starts_at) >= v_de and coalesce(a.done_at, a.starts_at) < v_ate
     group by 1
  ), planos as (
    select tp.created_by as uid, count(*) as n
      from public.treatment_plans tp
     where tp.clinic_id = p_clinic_id and tp.status = 'submitted' and tp.superseded_at is null
       and tp.created_by is not null
     group by 1
  ), refacoes as (
    select coalesce(ts.planner_provider_id, ts.executed_by) as uid, count(*) as n
      from public.treatment_sessions ts
     where ts.clinic_id = p_clinic_id and ts.redo_kind is not null
       and ts.status in ('pending', 'scheduled')
       and coalesce(ts.planner_provider_id, ts.executed_by) is not null
     group by 1
  ), qual as (
    select r.executor_dentist_id as uid, count(*) as total,
           count(*) filter (where r.level in ('excelente', 'bom', 'aceitavel')) as aprovados
      from public.plan_quality_reviews r
     where r.clinic_id = p_clinic_id and r.level is not null and r.executor_dentist_id is not null
       and r.reviewed_at >= v_de and r.reviewed_at < v_ate
     group by 1
  ), satis as (
    select f.asked_user_id as uid, count(*) as respostas,
           count(*) filter (where k.satisfaction >= 9) as satisfeitos
      from public.treatment_closure_contacts k
      join public.treatment_closures f on f.id = k.closure_id
     where k.clinic_id = p_clinic_id and k.satisfaction is not null and f.asked_user_id is not null
       and k.contacted_at >= v_de and k.contacted_at < v_ate
     group by 1
  ), ids as (
    select uid from atend union select uid from planos union select uid from refacoes
    union select uid from qual union select uid from satis
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', i.uid, 'nome', coalesce(p.full_name, 'Profissional'),
           'atendimentos', coalesce(a.n, 0),
           'planos_esperando', coalesce(pl.n, 0),
           'refacoes', coalesce(r.n, 0),
           'qualidade_total', coalesce(q.total, 0),
           'qualidade_aprovados', coalesce(q.aprovados, 0),
           'satisfacao_respostas', coalesce(s.respostas, 0),
           'satisfacao_satisfeitos', coalesce(s.satisfeitos, 0))
           order by coalesce(a.n, 0) desc, p.full_name), '[]'::jsonb)
    into v_dentistas
    from ids i
    left join public.profiles p on p.id = i.uid
    left join atend a on a.uid = i.uid
    left join planos pl on pl.uid = i.uid
    left join refacoes r on r.uid = i.uid
    left join qual q on q.uid = i.uid
    left join satis s on s.uid = i.uid;

  return jsonb_build_object(
    'hoje', v_hoje, 'de', p_from, 'ate', p_to,
    'filas', v_filas, 'fases', v_fases, 'agora', v_agora,
    'indicadores', v_ind, 'dentistas', v_dentistas);
end;
$$;
revoke execute on function public.coordinator_panel(uuid, date, date) from public, anon, authenticated;
grant execute on function public.coordinator_panel(uuid, date, date) to authenticated;
