-- =============================================================================
-- 4042 — VENDA DIRETA: TROCAR O PAGAMENTO, LER AS COBRANÇAS E A SDR
-- =============================================================================
-- Relato do dono, 24/12/2026 (VD parada em "Pagamento", sem link, Pix nem
-- dinheiro) e a decisão dele no AP253 (a SDR fecha e cancela a venda direta).
-- Faixa 4000: mexe em função da 4011 e da 4012 (ver a 4041).
--
--   1. `save_payment_schedule`: trocar a forma de pagamento era RECUSADO quando
--      a venda já tinha tido uma cobrança, mesmo cancelada (a cobrança aponta
--      para a parcela, e a função apagava a parcela). A parcela com histórico
--      passa a ficar CANCELADA; as outras continuam saindo. Vale para o contrato.
--   2. `apply_sale_benefit_risk`: a parcela cancelada não entra no rateio.
--   3. `_sale_charges_can`: quem FECHA a venda direta lê as cobranças dela.
--      Antes, só quem lançou, o Gerente e o Admin: para outra recepcionista o
--      bloco do pagamento sumia, sem aviso.
--   4. AP253: `direct_sale_can_close` e o lançamento aceitam a SDR nas unidades
--      do alcance dela (a função da SDR mora na Franqueadora).
-- Idempotente. Não muda nenhuma venda existente ao rodar.
-- =============================================================================

-- 1) Quem fecha: a SDR pelo alcance ------------------------------------------
create or replace function public._sdr_reaches_clinic(p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_clinic_id is not null and (select auth.uid()) is not null
     and exists (select 1 from public.providers_with_access(p_clinic_id, 'sdr') p
                  where p.user_id = (select auth.uid()));
$$;
revoke execute on function public._sdr_reaches_clinic(uuid) from public, anon, authenticated;

create or replace function public.direct_sale_can_close(p_clinic_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select
    public.is_admin_master()
    or public.has_role_in_clinic(p_clinic_id,
         array['receptionist','unit_manager','sdr']::public.user_role[])
    or public._sdr_reaches_clinic(p_clinic_id); -- 4042
$$;
revoke execute on function public.direct_sale_can_close(uuid) from public, anon, authenticated;

-- 2) Lançar: a mesma SDR (por âncora, sem reescrever as funções da 0394) ------
do $do$
declare d text; a text; b text;
begin
  d := pg_get_functiondef('public.create_direct_sale_v2(uuid, uuid, boolean, jsonb, text)'::regprocedure);
  if position('_sdr_reaches_clinic' in d) = 0 then
    a := $a$v_sdr := public.has_role_in_clinic(v_clinic, array['sdr']::public.user_role[]);$a$;
    b := $b$v_sdr := public.has_role_in_clinic(v_clinic, array['sdr']::public.user_role[]) or public._sdr_reaches_clinic(v_clinic); -- 4042$b$;
    if position(a in d) = 0 then raise exception '4042: âncora não achada em create_direct_sale_v2'; end if;
    execute replace(d, a, b);
  end if;
  d := pg_get_functiondef('public._create_direct_sale_v2_raw(uuid, uuid, boolean, jsonb, text)'::regprocedure);
  if position('_sdr_reaches_clinic' in d) = 0 then
    a := $a$array['receptionist','sdr','clinical_coordinator','unit_manager']::public.user_role[])$a$;
    b := a || chr(10) || '    or public._sdr_reaches_clinic(v_clinic) -- 4042';
    if position(a in d) = 0 then raise exception '4042: âncora não achada em _create_direct_sale_v2_raw'; end if;
    execute replace(d, a, b);
  end if;
end;
$do$;

-- 3) Quem lê as cobranças da venda --------------------------------------------
create or replace function public._sale_charges_can(p_negotiation_id uuid, p_direct_sale_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
       public.is_admin_master() or public.is_finance_franchisor()
    or public._sale_closer(p_negotiation_id, p_direct_sale_id) = (select auth.uid())
    or public.has_role_in_clinic(
         coalesce((select n.clinic_id from public.plan_negotiations n where n.id = p_negotiation_id),
                  (select s.clinic_id from public.direct_sales s where s.id = p_direct_sale_id)),
         array['unit_manager']::public.user_role[])
    -- 4042: na venda direta, quem fecha (a Recepção e a SDR) recebe por ela.
    or (p_direct_sale_id is not null and coalesce(public.direct_sale_can_close(
         (select s.clinic_id from public.direct_sales s where s.id = p_direct_sale_id)), false)));
$$;
revoke execute on function public._sale_charges_can(uuid, uuid) from public, anon, authenticated;

-- 4) O rateio do benefício sem as parcelas canceladas -------------------------
create or replace function public.apply_sale_benefit_risk(
  p_negotiation_id uuid,
  p_direct_sale_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_benefit bigint;
  v_sum bigint;
  v_last uuid;
  v_diff bigint;
  v_method text;
begin
  v_benefit := public.sale_recoverable_benefit_cents(
    p_negotiation_id, p_direct_sale_id);

  if p_negotiation_id is not null then
    select n.payment_method into v_method
    from public.plan_negotiations n where n.id = p_negotiation_id;
  else
    select s.payment_method into v_method
    from public.direct_sales s where s.id = p_direct_sale_id;
  end if;

  select coalesce(sum(amount_cents), 0) into v_sum
  from public.payment_installments
  where ((p_negotiation_id is not null and negotiation_id = p_negotiation_id)
      or (p_direct_sale_id is not null and direct_sale_id = p_direct_sale_id))
    and status <> 'cancelada'; -- 4042: a parcela trocada fica cancelada, não conta

  if v_sum <= 0 then return; end if;

  update public.payment_installments t
     set benefit_discount_cents = case
       -- 0192: o cartão não corre risco (a adquirente garantiu o dinheiro).
       -- 4011: a permuta também não: vale o combinado, sem atraso.
       when coalesce(t.payment_method, v_method) in ('cartao', 'cartao_parcelado', 'permuta')
         then 0
       else floor(v_benefit::numeric * t.amount_cents / v_sum)
     end
   where ((p_negotiation_id is not null and t.negotiation_id = p_negotiation_id)
      or (p_direct_sale_id is not null and t.direct_sale_id = p_direct_sale_id))
     and t.status in ('em_aberto', 'parcial');

  select id into v_last
  from public.payment_installments
  where ((p_negotiation_id is not null and negotiation_id = p_negotiation_id)
      or (p_direct_sale_id is not null and direct_sale_id = p_direct_sale_id))
    and benefit_discount_cents > 0
    and status <> 'cancelada'
  order by seq desc limit 1;

  if v_last is null then return; end if;

  select v_benefit - coalesce(sum(benefit_discount_cents), 0) into v_diff
  from public.payment_installments
  where ((p_negotiation_id is not null and negotiation_id = p_negotiation_id)
      or (p_direct_sale_id is not null and direct_sale_id = p_direct_sale_id))
    and status <> 'cancelada'; -- 4042: a parcela trocada fica cancelada, não conta

  if v_diff <> 0 then
    update public.payment_installments
       set benefit_discount_cents = greatest(0, benefit_discount_cents + v_diff)
     where id = v_last;
  end if;
end;
$$;
revoke execute on function public.apply_sale_benefit_risk(uuid, uuid) from public, anon, authenticated;

-- 5) Trocar o pagamento -------------------------------------------------------
create or replace function public.save_payment_schedule(
  p_negotiation_id uuid,
  p_direct_sale_id uuid,
  p_entries jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clinic uuid;
  v_client uuid;
  v_final integer;
  v_method text;
  v_neg_status text;
  v_sum integer;
  v_down integer;
  v_entradas int;
  v_locked int;
  v_user uuid := (select auth.uid());
  v_seq int := 0;
  v_e jsonb;
  v_proposta jsonb;
begin
  if (p_negotiation_id is null) = (p_direct_sale_id is null) then
    raise exception 'ORIGIN_REQUIRED';
  end if;

  if p_negotiation_id is not null then
    select n.clinic_id, n.client_id, n.final_cents, n.payment_method, n.status
      into v_clinic, v_client, v_final, v_method, v_neg_status
    from public.plan_negotiations n where n.id = p_negotiation_id;
  else
    select s.clinic_id, s.client_id, s.final_cents, s.payment_method
      into v_clinic, v_client, v_final, v_method
    from public.direct_sales s where s.id = p_direct_sale_id;
  end if;
  if v_clinic is null then raise exception 'SALE_NOT_FOUND'; end if;

  if not (
    public.is_admin_master()
    or public.has_role_in_clinic(
         v_clinic,
         array['unit_manager','receptionist','sdr']::public.user_role[])
    -- 4042: quem fecha a venda direta (a SDR nas unidades do alcance dela).
    or (p_direct_sale_id is not null and public.direct_sale_can_close(v_clinic))
    or exists (
      select 1 from public.providers_with_access(v_clinic, 'commercial_consultant') p
      where p.user_id = v_user)
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  select count(*) into v_locked
  from public.payment_installments i
  where ((p_negotiation_id is not null and i.negotiation_id = p_negotiation_id)
      or (p_direct_sale_id is not null and i.direct_sale_id = p_direct_sale_id))
    and (i.status in ('paga', 'parcial', 'renegociada')
         or coalesce(i.paid_amount_cents, 0) > 0
         or exists (select 1 from public.payment_receipts r
                    where r.installment_id = i.id));
  if v_locked > 0 then raise exception 'SCHEDULE_LOCKED'; end if;

  select coalesce(sum((e->>'amount_cents')::int), 0),
         count(*) filter (where e->>'kind' = 'entrada'),
         coalesce(sum((e->>'amount_cents')::int)
                  filter (where e->>'kind' = 'entrada'), 0)
    into v_sum, v_entradas, v_down
  from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e;

  if v_entradas > 1 then raise exception 'MULTIPLE_DOWN_PAYMENTS'; end if;
  if v_sum <> coalesce(v_final, 0) then raise exception 'TOTAL_MISMATCH'; end if;

  -- 0374: a proposta, normalizada (o que a tela mandou, na ordem).
  select jsonb_agg(jsonb_build_object(
           'kind', coalesce(e->>'kind', 'parcela'),
           'due_date', (e->>'due_date')::date,
           'amount_cents', (e->>'amount_cents')::int,
           'payment_method', coalesce(nullif(e->>'payment_method', ''), v_method))
         order by ord)
    into v_proposta
  from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) with ordinality as t(e, ord);

  -- 0374: NEGOCIAÇÃO ABERTA = SÓ A PROPOSTA. Nenhuma cobrança nasce antes do
  -- "Cliente aceitou" (AP131); as que existirem (renegociar depois do aceite)
  -- saem — nenhuma tem dinheiro (conferido acima).
  if p_negotiation_id is not null
     and v_neg_status is distinct from 'aceita'
     and not public._negotiation_sale_closed(p_negotiation_id) then
    -- 4042: a parcela que já teve cobrança não se apaga (a cobrança aponta para ela).
    update public.payment_installments i set status = 'cancelada'
     where i.negotiation_id = p_negotiation_id and i.status <> 'cancelada'
       and exists (select 1 from public.charges c where c.payment_installment_id = i.id);
    delete from public.payment_installments
     where negotiation_id = p_negotiation_id and status <> 'cancelada';
    update public.plan_negotiations
       set proposed_schedule = v_proposta,
           down_payment_cents = v_down, updated_at = now()
     where id = p_negotiation_id;
    return;
  end if;

  -- 4042: parcela que já teve cobrança (mesmo cancelada) não pode ser apagada: a
  -- cobrança é histórico e aponta para ela. Ela fica CANCELADA; as outras saem.
  -- Cobrança VIVA continua travando (CHARGE_ACTIVE), nos dois comandos.
  update public.payment_installments i set status = 'cancelada'
   where ((p_negotiation_id is not null and i.negotiation_id = p_negotiation_id)
       or (p_direct_sale_id is not null and i.direct_sale_id = p_direct_sale_id))
     and i.status <> 'cancelada'
     and exists (select 1 from public.charges c where c.payment_installment_id = i.id);
  delete from public.payment_installments i
   where ((p_negotiation_id is not null and i.negotiation_id = p_negotiation_id)
       or (p_direct_sale_id is not null and i.direct_sale_id = p_direct_sale_id))
     and not exists (select 1 from public.charges c where c.payment_installment_id = i.id);

  for v_e in select * from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb))
  loop
    v_seq := v_seq + 1;
    insert into public.payment_installments
      (clinic_id, client_id, negotiation_id, direct_sale_id, seq, kind,
       due_date, amount_cents, payment_method, created_by)
    values (
      v_clinic, v_client, p_negotiation_id, p_direct_sale_id, v_seq,
      coalesce(v_e->>'kind', 'parcela'),
      (v_e->>'due_date')::date,
      (v_e->>'amount_cents')::int,
      -- 0200: sem meio na cobrança, vale o da VENDA.
      coalesce(nullif(v_e->>'payment_method', ''), v_method),
      v_user
    );
  end loop;

  perform public.apply_sale_benefit_risk(p_negotiation_id, p_direct_sale_id);
  perform public.apply_settlement_projection(p_negotiation_id, p_direct_sale_id);

  if p_negotiation_id is not null then
    update public.plan_negotiations
       set down_payment_cents = v_down, proposed_schedule = v_proposta,
           updated_at = now()
     where id = p_negotiation_id;
  else
    update public.direct_sales
       set down_payment_cents = v_down, updated_at = now()
     where id = p_direct_sale_id;
  end if;
end;
$$;
revoke execute on function public.save_payment_schedule(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_payment_schedule(uuid, uuid, jsonb) to authenticated;

-- 6) A lista da Central (uma linha a mais, por âncora, depois da 4041) ---------
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure);
  a text := $v$('4041', 'Venda direta: cancelar e maquininha', 'fn', 'direct_sale_cancel', 47)$v$;
begin
  if position($n$('4042',$n$ in d) = 0 then
    if position(a in d) = 0 then
      raise notice '4042: a lista da Central não tem a linha da 4041; a 4042 não entrou na lista';
    else
      execute replace(d, a, a || ',' || chr(10) ||
        $n$    ('4042', 'Venda direta: trocar o pagamento', 'fn', '_sdr_reaches_clinic', 48)$n$);
    end if;
  end if;
end;
$do$;

notify pgrst, 'reload schema';

-- Conferência (esperado: true · true · true · true · false · true)
select
  position('4042' in pg_get_functiondef('public.save_payment_schedule(uuid, uuid, jsonb)'::regprocedure)) > 0 as troca_o_pagamento,
  position('4042' in pg_get_functiondef('public._sale_charges_can(uuid, uuid)'::regprocedure)) > 0 as recepcao_le_as_cobrancas,
  position('_sdr_reaches_clinic' in pg_get_functiondef('public.direct_sale_can_close(uuid)'::regprocedure)) > 0 as sdr_fecha,
  position('_sdr_reaches_clinic' in pg_get_functiondef('public._create_direct_sale_v2_raw(uuid, uuid, boolean, jsonb, text)'::regprocedure)) > 0 as sdr_lanca,
  has_function_privilege('anon', 'public.save_payment_schedule(uuid, uuid, jsonb)', 'execute') as sem_login_executa,
  exists (select 1 from public.gateway_asaas_migrations() g where g.code = '4042' and g.applied) as na_lista_da_central;
