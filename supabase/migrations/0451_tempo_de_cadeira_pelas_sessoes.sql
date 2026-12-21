-- =============================================================================
-- 0451 — O tempo de cadeira do procedimento é a soma das sessões, calculada
--        pelo banco (AP246, relato OC-00063; pedido do dono, 21/12/2026)
-- =============================================================================
--
-- O defeito (confirmado no histórico do treino): o protocolo de sessões grava
-- `procedures.estimated_minutes` com a soma; logo depois, salvar o formulário
-- do procedimento gravava por cima o valor de quando a tela abriu (vazio). A
-- Precificação lê esse campo e dizia "o procedimento não tem tempo de cadeira".
--
-- A regra nova:
--   1. Quando o procedimento tem sessões da REDE (`procedure_sessions` com
--      `clinic_id` nulo), `estimated_minutes` = a soma delas, sempre. Um
--      gatilho em `procedures` corrige qualquer gravação que diga outra coisa.
--   2. Gravar, mudar ou apagar uma sessão da rede recalcula o total.
--   3. Sem sessões da rede, o campo fica como está (a importação por planilha
--      e o cadastro novo continuam informando o tempo).
--   4. Uma vez: os procedimentos cujo total diverge da soma das sessões
--      recebem a soma. Só preenche/corrige o total; nada é apagado.
--
-- O protocolo POR UNIDADE não entra na conta (é o tempo daquela unidade, e a
-- Precificação usa o da rede), como antes.
--
-- ⚠️ Ao recriar `_procedure_network_minutes` ou os dois gatilhos, partir daqui.
-- =============================================================================

-- A soma das sessões da rede; nulo quando não há sessão da rede.
create or replace function public._procedure_network_minutes(p_procedure_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when count(*) = 0 then null
              else nullif(sum(coalesce(s.estimated_minutes, 0)), 0)::integer end
  from public.procedure_sessions s
  where s.procedure_id = p_procedure_id and s.clinic_id is null;
$$;

revoke execute on function public._procedure_network_minutes(uuid)
  from public, anon, authenticated;

-- 1. Em `procedures`: com sessões da rede, o total é sempre a soma.
create or replace function public._procedures_minutes_from_sessions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  if exists (
    select 1 from public.procedure_sessions s
    where s.procedure_id = new.id and s.clinic_id is null
  ) then
    v_total := public._procedure_network_minutes(new.id);
    new.estimated_minutes := v_total;
  end if;
  return new;
end;
$$;

revoke execute on function public._procedures_minutes_from_sessions()
  from public, anon, authenticated;

drop trigger if exists procedures_minutes_from_sessions on public.procedures;
create trigger procedures_minutes_from_sessions
  before update of estimated_minutes on public.procedures
  for each row execute function public._procedures_minutes_from_sessions();

-- 2. Em `procedure_sessions`: mudou sessão da rede, recalcula o total.
create or replace function public._procedure_sessions_sync_minutes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_proc uuid;
begin
  if tg_op in ('INSERT', 'UPDATE') and new.clinic_id is null then
    v_proc := new.procedure_id;
    update public.procedures p
       set estimated_minutes = public._procedure_network_minutes(v_proc)
     where p.id = v_proc
       and p.estimated_minutes is distinct from public._procedure_network_minutes(v_proc);
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.clinic_id is null
     and (tg_op = 'DELETE' or old.procedure_id is distinct from new.procedure_id) then
    v_proc := old.procedure_id;
    update public.procedures p
       set estimated_minutes = coalesce(public._procedure_network_minutes(v_proc), p.estimated_minutes)
     where p.id = v_proc
       and exists (select 1 from public.procedure_sessions s
                   where s.procedure_id = v_proc and s.clinic_id is null)
       and p.estimated_minutes is distinct from public._procedure_network_minutes(v_proc);
  end if;
  return null;
end;
$$;

revoke execute on function public._procedure_sessions_sync_minutes()
  from public, anon, authenticated;

drop trigger if exists procedure_sessions_sync_minutes on public.procedure_sessions;
create trigger procedure_sessions_sync_minutes
  after insert or update or delete on public.procedure_sessions
  for each row execute function public._procedure_sessions_sync_minutes();

-- 4. Uma vez: acerta os totais que divergem da soma das sessões da rede.
update public.procedures p
   set estimated_minutes = public._procedure_network_minutes(p.id)
 where exists (select 1 from public.procedure_sessions s
               where s.procedure_id = p.id and s.clinic_id is null)
   and p.estimated_minutes is distinct from public._procedure_network_minutes(p.id);

-- Conferência (esperado: 0 · true · true · false):
--   1) procedimentos com sessões da rede e total diferente da soma (0)
--   2) o gatilho em procedures existe (true)
--   3) o gatilho em procedure_sessions existe (true)
--   4) quem está logado executa a soma por fora? (false)
select
  (select count(*) from public.procedures p
    where exists (select 1 from public.procedure_sessions s
                  where s.procedure_id = p.id and s.clinic_id is null)
      and p.estimated_minutes is distinct from public._procedure_network_minutes(p.id)) as divergentes,
  exists (select 1 from pg_trigger where tgname = 'procedures_minutes_from_sessions') as gatilho_procedimento,
  exists (select 1 from pg_trigger where tgname = 'procedure_sessions_sync_minutes') as gatilho_sessoes,
  has_function_privilege('authenticated', 'public._procedure_network_minutes(uuid)', 'execute') as logado_executa;
