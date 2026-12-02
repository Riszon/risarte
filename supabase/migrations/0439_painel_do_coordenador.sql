-- =============================================================================
-- 0439 — PAINEL DO COORDENADOR CLÍNICO
--
-- Pedido do dono (30/11/2026): uma tela só com tudo o que o Coordenador
-- precisa saber e tudo o que depende da decisão dele. Hoje as pendências do
-- fim do tratamento só aparecem abrindo a ficha de cada cliente.
--
-- SÓ LEITURA. Duas portas (Coordenador e Gerente da unidade, e o Admin Master):
--   * `coordinator_panel(p_clinic_id, p_from, p_to)` — os números e as SEIS
--     filas do "depende de você agora" (planos para aprovar, decisões do fim,
--     reavaliações, contatos, casos devolvidos pelo Centro de Planejamento,
--     riscos de cancelamento), os clientes por fase, os indicadores e o
--     desempenho por dentista. Um jsonb, uma ida ao banco.
--   * `coordinator_panel_list(p_clinic_id, p_key, p_from, p_to)` — a lista dos
--     clientes de uma fase ou de um indicador (ao clicar no número).
-- A permissão do menu é `modulo.painel_coordenador` (matriz, 0246).
--
-- Sem valores em dinheiro: o Coordenador não vê o Comercial nem o Financeiro.
-- Não cria tabela, não grava nada, não mexe em função existente.
-- =============================================================================

create or replace function public._painel_coord_pode(p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
     and (public.is_admin_master()
          or public.has_role_in_clinic(p_clinic_id,
               array['clinical_coordinator', 'unit_manager']::public.user_role[]));
$$;
revoke execute on function public._painel_coord_pode(uuid) from public, anon, authenticated;

-- Os clientes "sem agendamento": nas fases em que se espera um horário (2, 5
-- e 6), ativos, sem nenhum horário futuro. Uma regra só para o número e a lista.
create or replace function public._painel_sem_horario(p_clinic_id uuid)
returns table (client_id uuid, full_name text, journey_phase public.journey_phase, last_activity_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.full_name, c.journey_phase, public._ultima_atividade(c.id)
    from public.clients c
   where c.clinic_id = p_clinic_id
     and c.status <> 'anonymized'
     and c.journey_phase in ('clinical_conversion', 'treatment_start', 'reevaluation')
     and not public._tem_horario_futuro(c.id);
$$;
revoke execute on function public._painel_sem_horario(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 1) O painel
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
               c.journey_phase as fase, c.phase_entered_at as desde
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

-- -----------------------------------------------------------------------------
-- 2) A lista por trás de cada número
-- -----------------------------------------------------------------------------
create or replace function public.coordinator_panel_list(
  p_clinic_id uuid,
  p_key text,
  p_from date default null,
  p_to date default null
)
returns table (
  client_id uuid,
  full_name text,
  journey_phase public.journey_phase,
  detail text,
  ref_at timestamptz,
  ref_date date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'America/Sao_Paulo';
  v_hoje date := public.today_br();
  v_de timestamptz := (coalesce(p_from, v_hoje)::timestamp at time zone v_tz);
  v_ate timestamptz := ((coalesce(p_to, v_hoje) + 1)::timestamp at time zone v_tz);
begin
  if not public._painel_coord_pode(p_clinic_id) then raise exception 'NOT_ALLOWED'; end if;

  if p_key like 'fase:%' then
    return query
      select c.id, c.full_name, c.journey_phase,
             case when public._tem_horario_futuro(c.id) then 'com horário marcado' else 'sem horário' end,
             c.phase_entered_at, c.follow_up_return_at
        from public.clients c
       where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
         and c.journey_phase::text = substr(p_key, 6)
       order by c.phase_entered_at nulls first
       limit 300;

  elsif p_key in ('sem_horario', 'sem_horario_30') then
    return query
      select s.client_id, s.full_name, s.journey_phase, 'sem horário'::text, s.last_activity_at, null::date
        from public._painel_sem_horario(p_clinic_id) s
       where p_key = 'sem_horario'
          or s.last_activity_at is null or s.last_activity_at < now() - interval '30 days'
       order by s.last_activity_at nulls first
       limit 300;

  elsif p_key = 'retorno_vencido' then
    return query
      select c.id, c.full_name, c.journey_phase, 'retorno vencido'::text, c.phase_entered_at, c.follow_up_return_at
        from public.clients c
       where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
         and c.journey_phase = 'follow_up'
         and c.follow_up_return_at is not null and c.follow_up_return_at < v_hoje
         and not public._tem_horario_futuro(c.id)
       order by c.follow_up_return_at
       limit 300;

  elsif p_key = 'sem_proximo_passo' then
    return query
      select x.client_id, x.full_name, x.journey_phase, x.reason, x.last_activity_at, null::date
        from public._sem_proximo_passo(p_clinic_id) x
       order by x.last_activity_at nulls first
       limit 300;

  elsif p_key in ('em_tratamento', 'aguardando_inicio') then
    return query
      select c.id, c.full_name, c.journey_phase,
             case when public._tem_horario_futuro(c.id) then 'com horário marcado' else 'sem horário' end,
             c.phase_entered_at, null::date
        from public.clients c
       where c.clinic_id = p_clinic_id and c.status <> 'anonymized'
         and c.journey_phase = 'treatment_start'
         and ((p_key = 'aguardando_inicio' and c.journey_status = 'awaiting_treatment_start')
           or (p_key = 'em_tratamento' and c.journey_status is distinct from 'awaiting_treatment_start'))
       order by c.phase_entered_at nulls first
       limit 300;

  elsif p_key = 'fecharam' then
    return query
      select c.id, c.full_name, c.journey_phase,
             case when tp.complement_of_plan_id is not null then 'plano complementar' else 'plano de tratamento' end,
             s.closed_at, null::date
        from public.commercial_sales s
        join public.clients c on c.id = s.client_id
        left join public.treatment_plans tp on tp.id = s.plan_id
       where s.clinic_id = p_clinic_id and s.cancelled_at is null
         and s.closed_at >= v_de and s.closed_at < v_ate
       order by s.closed_at desc
       limit 300;

  elsif p_key = 'refacoes_abertas' then
    return query
      select c.id, c.full_name, c.journey_phase,
             (case ts.redo_kind when 'revisao' then 'Revisão: ' else 'Refação: ' end) || ts.procedure_name
               || case when ts.status = 'scheduled' then ' (agendada)' else ' (sem horário)' end,
             ts.reopened_at, null::date
        from public.treatment_sessions ts
        join public.clients c on c.id = ts.client_id
       where ts.clinic_id = p_clinic_id and ts.redo_kind is not null
         and ts.status in ('pending', 'scheduled')
       order by ts.reopened_at nulls first
       limit 300;

  else
    raise exception 'INVALID_KEY';
  end if;
end;
$$;
revoke execute on function public.coordinator_panel_list(uuid, text, date, date) from public, anon, authenticated;
grant execute on function public.coordinator_panel_list(uuid, text, date, date) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) A permissão do menu (matriz, 0246): Coordenador e Gerente
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from public.permission_matrix) then
    insert into public.permission_matrix (capability, role) values
      ('modulo.painel_coordenador', 'clinical_coordinator'),
      ('modulo.painel_coordenador', 'unit_manager')
    on conflict (capability, role) do nothing;
  end if;
end;
$$;
