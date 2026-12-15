-- =============================================================================
-- 0446 — "Iniciar follow-up" encerra o atendimento da apresentação (AP207)
-- =============================================================================
-- O defeito: no quadro do Comercial, "Iniciar follow-up" (commercial_start_followup,
-- 0155) levava o cartão para Follow-up mas não encerrava o atendimento da
-- apresentação. O cliente continuava "Em atendimento" na recepção e o
-- consultor ficava preso pela regra do profissional ocupado.
--
-- Mover o cartão para Follow-up por commercial_set_stage já encerrava (0293).
-- Agora os dois caminhos seguem a MESMA regra:
--   * encerra só o que estava ACONTECENDO (apresentação comercial do cliente
--     com atendimento "em atendimento"); o que está só em espera não é tocado;
--   * passa por update_attendance: "quem chamou conclui" continua valendo
--     (NOT_CALLER), e o Admin conclui por qualquer um;
--   * follow-up não exige o resumo da apresentação (0445: só "apresentado").
--
-- A função é recriada a partir do corpo em vigor (0155), com o trecho novo.
-- Assinatura e retorno não mudam. Idempotente. Não apaga nem altera dado.
-- =============================================================================

create or replace function public.commercial_start_followup(p_client_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clinic uuid;
  v_card uuid;
  v_appt uuid;
  v_max_att integer;
  v_interval integer;
  v_max_days integer;
  v_user uuid := (select auth.uid());
begin
  select clinic_id into v_clinic from public.clients where id = p_client_id;
  if v_clinic is null then raise exception 'CLIENT_NOT_FOUND'; end if;
  if not public.commercial_is_team(v_clinic) then raise exception 'NOT_ALLOWED'; end if;

  select coalesce(u.max_attempts, n.max_attempts, 3),
         coalesce(u.interval_days, n.interval_days, 2),
         coalesce(u.max_days, n.max_days, 15)
    into v_max_att, v_interval, v_max_days
  from (select 1) one
  left join public.commercial_followup_settings u on u.clinic_id = v_clinic
  left join public.commercial_followup_settings n on n.clinic_id is null;

  v_card := public.commercial_ensure_card(p_client_id);

  update public.commercial_cards
     set stage = 'follow_up',
         presenting_since = null,
         followup_started_at = now(),
         followup_attempts = 0,
         next_attempt_at = now() + make_interval(days => v_interval),
         followup_deadline = now() + make_interval(days => v_max_days),
         escalated_at = null,
         updated_by = v_user,
         updated_at = now()
   where id = v_card;

  -- AP207: a apresentação que estava acontecendo termina aqui (mesma regra
  -- de commercial_set_stage). Se quem clica não chamou o cliente, a recusa
  -- (NOT_CALLER) desfaz tudo, e o cartão não muda.
  select a.id into v_appt
    from public.appointments a
   where a.client_id = p_client_id
     and a.type = 'commercial_presentation'
     and a.attendance = 'in_service'
   order by a.called_at desc nulls last, a.starts_at desc
   limit 1;
  if v_appt is not null then
    perform public.update_attendance(v_appt, 'done');
  end if;

  perform public.commercial_log_card_event(
    v_card, p_client_id, v_clinic, 'follow_up_iniciado', 'Follow-up iniciado pelo Consultor'
  );

  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values (v_user, v_clinic, 'update', 'commercial_followup_start', p_client_id::text, null);
end;
$$;

revoke execute on function public.commercial_start_followup(uuid)
  from public, anon, authenticated;
grant execute on function public.commercial_start_followup(uuid) to authenticated;

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só leitura). Esperado: 1 · true · false · true
-- A 5ª coluna é informação: clientes hoje em Follow-up com a apresentação
-- ainda "em atendimento" (casos antigos; a migração não mexe neles).
-- -----------------------------------------------------------------------------
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'commercial_start_followup') as funcao,
  (select position('update_attendance' in pg_get_functiondef(p.oid)) > 0
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'commercial_start_followup') as encerra_o_atendimento,
  has_function_privilege('anon', 'public.commercial_start_followup(uuid)', 'execute') as aberta_sem_login,
  has_function_privilege('authenticated', 'public.commercial_start_followup(uuid)', 'execute') as aberta_logado,
  (select count(*) from public.commercial_cards k
    where k.stage = 'follow_up'
      and exists (select 1 from public.appointments a
                   where a.client_id = k.client_id
                     and a.type = 'commercial_presentation'
                     and a.attendance = 'in_service')) as follow_up_ainda_em_atendimento;
