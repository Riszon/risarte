-- =============================================================================
-- 0450 — A margem estima o repasse pelo MAIOR entre o nível mais caro e o
--        repasse padrão do procedimento (AP241, relato OC-00060; decisão do
--        dono, 20/12/2026)
-- =============================================================================
--
-- Conferindo a 0449 no treino, apareceu um caso em que a estimativa CAIU:
-- "Restauração em resina 3 faces" tem repasse padrão de R$ 115,00 e tabela por
-- nível de R$ 88,00 a R$ 102,00. Sem dentista, a 0449 passou a usar R$ 102,00
-- (o Mentor), quando antes usava os R$ 115,00. Os R$ 115,00 valem para o
-- dentista SEM nível de carreira, então podem ser pagos de verdade.
--
-- A regra nova (dono: "o maior entre os dois"): sem dentista sugerido, a
-- estimativa é o MAIOR entre o nível mais caro e o repasse padrão do próprio
-- procedimento. Assim a margem nunca sai otimista.
--
-- Só muda `_estimated_item_payout`; as três funções que a chamam (0449) ficam
-- como estão. Com dentista sugerido, nada muda. "Sem repasse" continua zero. A
-- apuração de verdade (na conclusão da sessão) não muda.
--
-- ⚠️ Ao recriar `_estimated_item_payout`, partir daqui.
-- =============================================================================

create or replace function public._estimated_item_payout(
  p_procedure_id uuid,
  p_provider_id uuid,
  p_clinic_id uuid,
  p_date date
)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_nivel bigint;
  v_padrao bigint;
begin
  if p_procedure_id is null then
    return 0;
  end if;

  if exists (
    select 1 from public.procedure_commissions c
    where c.procedure_id = p_procedure_id and c.no_payout
  ) then
    return 0;
  end if;

  if p_provider_id is not null then
    select r.amount_cents into v_padrao
    from public.payout_rate_for(p_procedure_id, p_provider_id, p_clinic_id, p_date) r;
    return coalesce(v_padrao, 0);
  end if;

  -- Sem dentista: o nível mais caro…
  select max(r.amount_cents) into v_nivel
  from public.career_levels l
  cross join lateral public.payout_rate_by_level(p_procedure_id, l.id, p_clinic_id, p_date) r
  where l.active
    and (l.clinic_id is null or l.clinic_id = p_clinic_id);

  -- …ou o repasse padrão do procedimento (o de quem não tem nível), o maior.
  select r.amount_cents into v_padrao
  from public.payout_rate_for(p_procedure_id, null, p_clinic_id, p_date) r;

  return greatest(coalesce(v_nivel, 0), coalesce(v_padrao, 0));
end;
$$;

revoke execute on function public._estimated_item_payout(uuid, uuid, uuid, date)
  from public, anon, authenticated;
grant execute on function public._estimated_item_payout(uuid, uuid, uuid, date)
  to service_role;

-- Conferência (esperado: false · false · true):
--   1) quem não está logado executa? (false)
--   2) quem está logado executa?     (false)
--   3) a função usa o maior entre os dois (greatest)? (true)
select
  has_function_privilege('anon', 'public._estimated_item_payout(uuid, uuid, uuid, date)', 'execute') as anon_executa,
  has_function_privilege('authenticated', 'public._estimated_item_payout(uuid, uuid, uuid, date)', 'execute') as logado_executa,
  position('greatest(' in pg_get_functiondef('public._estimated_item_payout(uuid, uuid, uuid, date)'::regprocedure)) > 0 as usa_o_maior;
