-- =============================================================================
-- 0449 — A margem da venda estima o repasse pelo MAIOR nível quando o item não
--        tem dentista (AP241, relato OC-00060; decisão do dono, 19/12/2026)
-- =============================================================================
--
-- O defeito: a margem da negociação lê o repasse por `estimated_option_payout`
-- (total) e `estimated_option_payout_by_item` (item a item, 0376). As duas
-- chamavam `payout_rate_for(procedimento, suggested_provider_id, …)`. Sem
-- dentista sugerido não há nível de carreira, e `payout_rate_for` só achava o
-- repasse do PRÓPRIO procedimento (fixo ou %). Procedimento com repasse
-- cadastrado só POR NÍVEL entrava com R$ 0,00 — a margem aparecia maior do
-- que é.
--
-- A regra nova (decisão do dono: "o maior nível", porque a margem nunca deve
-- sair otimista): sem dentista sugerido, o repasse estimado é o do nível de
-- carreira mais caro para aquele procedimento (`payout_rate_by_level`, a mesma
-- conta da tela de Repasses: tabela da unidade > da rede > valor do próprio
-- procedimento). Com dentista sugerido, nada muda.
--
-- ⚠️ SÓ A ESTIMATIVA muda. A apuração do repasse de verdade
-- (`payout_rate_for`, na conclusão da sessão) continua pelo dentista que fez.
-- ⚠️ "Sem repasse" (`procedure_commissions.no_payout`) continua zero.
-- A VENDA DIRETA também (mesma estimativa, sempre sem dentista).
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
  v_amount bigint;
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
    select r.amount_cents into v_amount
    from public.payout_rate_for(p_procedure_id, p_provider_id, p_clinic_id, p_date) r;
    return coalesce(v_amount, 0);
  end if;

  -- Sem dentista: o nível mais caro (cada nível já cai no valor do próprio
  -- procedimento quando não tem tabela).
  select max(r.amount_cents) into v_amount
  from public.career_levels l
  cross join lateral public.payout_rate_by_level(p_procedure_id, l.id, p_clinic_id, p_date) r
  where l.active
    and (l.clinic_id is null or l.clinic_id = p_clinic_id);

  if v_amount is null then
    -- Nenhum nível cadastrado: vale o repasse do próprio procedimento.
    select r.amount_cents into v_amount
    from public.payout_rate_for(p_procedure_id, null, p_clinic_id, p_date) r;
  end if;

  return coalesce(v_amount, 0);
end;
$$;

revoke execute on function public._estimated_item_payout(uuid, uuid, uuid, date)
  from public, anon, authenticated;
grant execute on function public._estimated_item_payout(uuid, uuid, uuid, date)
  to service_role;

-- O total da opção (a porta `estimated_option_payout`, 0282, chama esta).
create or replace function public._estimated_option_payout_raw(
  p_option_id uuid,
  p_clinic_id uuid
)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(
    public._estimated_item_payout(oi.procedure_id, oi.suggested_provider_id,
                                  p_clinic_id, public.today_br())
    * greatest(1, coalesce(oi.quantity, 1))
  ), 0)::bigint
  from public.treatment_plan_option_items oi
  where oi.option_id = p_option_id and oi.procedure_id is not null;
$$;

revoke execute on function public._estimated_option_payout_raw(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public._estimated_option_payout_raw(uuid, uuid)
  to service_role;

-- Item a item (0376): a mesma regra.
create or replace function public.estimated_option_payout_by_item(p_option_id uuid, p_clinic_id uuid)
returns table (item_id uuid, payout_cents bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_clinic_id is not null and not public.can_read_clinic_data(p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
    select oi.id,
           (public._estimated_item_payout(oi.procedure_id, oi.suggested_provider_id,
                                          p_clinic_id, public.today_br())
            * greatest(1, coalesce(oi.quantity, 1)))::bigint
      from public.treatment_plan_option_items oi
     where oi.option_id = p_option_id and oi.procedure_id is not null;
end;
$$;

revoke execute on function public.estimated_option_payout_by_item(uuid, uuid) from public, anon, authenticated;
grant execute on function public.estimated_option_payout_by_item(uuid, uuid) to authenticated, service_role;

-- A venda direta (0210) tinha o mesmo defeito: estima sempre sem dentista, e
-- só via o repasse do próprio procedimento. Os dois fluxos de venda andam
-- juntos (regra do dono): a mesma estimativa pelo maior nível.
create or replace function public._estimated_direct_sale_payout_raw(p_sale_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(
    public._estimated_item_payout(i.procedure_id, null, s.clinic_id, public.today_br())
    * greatest(1, coalesce(i.quantity, 1))
  ), 0)::bigint
  from public.direct_sale_items i
  join public.direct_sales s on s.id = i.sale_id
  where i.sale_id = p_sale_id and i.procedure_id is not null;
$$;

revoke execute on function public._estimated_direct_sale_payout_raw(uuid)
  from public, anon, authenticated;
grant execute on function public._estimated_direct_sale_payout_raw(uuid)
  to service_role;

-- Conferência (esperado: false · false · true · true)
select
  has_function_privilege('anon', 'public._estimated_item_payout(uuid, uuid, uuid, date)', 'execute')
    as interna_sem_login_esperado_false,
  has_function_privilege('authenticated', 'public._estimated_item_payout(uuid, uuid, uuid, date)', 'execute')
    as interna_logado_esperado_false,
  has_function_privilege('authenticated', 'public.estimated_option_payout(uuid, uuid)', 'execute')
    as porta_total_logado_esperado_true,
  has_function_privilege('authenticated', 'public.estimated_option_payout_by_item(uuid, uuid)', 'execute')
    as porta_por_item_logado_esperado_true;
