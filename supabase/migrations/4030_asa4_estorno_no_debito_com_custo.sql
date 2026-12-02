-- 4030 — O ESTORNO DE COBRANÇA PAGA NO CARTÃO DE DÉBITO, COM O CUSTO (Asaas 0.30.0;
--        aprovada pelo dono em 01/12/2026; spec 23.4.4-D, 23.4.6 e 23.5)
--
-- A resposta do Asaas (João Lima, N1, 01/12/2026): o estorno de uma cobrança
-- paga no débito só vale para cobrança "Recebida" e com saldo na conta; o
-- pagador recebe um link para informar os dados bancários e o documento; leva
-- até 3 dias úteis e custa R$ 5,00. O split é revertido.
--
-- Até aqui o riSZon tratava o débito como crédito (decidia pelo meio da
-- EMISSÃO). O que muda:
--   1. O CUSTO fica na Central (`gateway_split_settings.debit_refund_fee_cents`,
--      já preenchido com R$ 5,00; só o Admin Master muda).
--   2. A CONTA 2.4.03 "Tarifa de estorno (Asaas)" no plano de contas.
--   3. O PEDIDO decide pelo meio USADO: no débito, só com a cobrança
--      "liquidada" (Recebida), só o estorno TOTAL, com o celular e o e-mail do
--      pagador (o link), como no boleto. O pedido fica "aguardando o pagador".
--   4. O LANÇAMENTO: quando a cobrança paga no débito vira "estornada" (pelo
--      riSZon ou pelo painel do Asaas), a tarifa entra como despesa da unidade
--      (2.4.03), saída da conta Asaas dela, no dia. Uma vez por cobrança.
--   5. O DISTRATO: valor pago no débito não vai pelo estorno do Asaas (é o Pix
--      da conta da unidade).
-- Idempotente: pode rodar de novo. Desfazer: docs/asaas/desfazer-4030.sql.

-- -----------------------------------------------------------------------------
-- 1) O custo na Central, já preenchido com R$ 5,00
-- -----------------------------------------------------------------------------
alter table public.gateway_split_settings
  add column if not exists debit_refund_fee_cents bigint not null default 500;
alter table public.gateway_split_settings drop constraint if exists gateway_split_settings_debit_refund_fee_check;
alter table public.gateway_split_settings add constraint gateway_split_settings_debit_refund_fee_check
  check (debit_refund_fee_cents >= 0);
comment on column public.gateway_split_settings.debit_refund_fee_cents is
  '4030: o que o Asaas cobra da unidade por estorno de cobrança paga no cartão de débito (R$ 5,00 em 01/12/2026). A API de tarifas não informa: o Admin Master mantém na Central.';

create or replace function public.debit_refund_fee_read()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_admin_master() or public.is_finance_franchisor()) then raise exception 'NOT_ALLOWED'; end if;
  return (select jsonb_build_object('cents', debit_refund_fee_cents) from public.gateway_split_settings where id);
end;
$$;
revoke execute on function public.debit_refund_fee_read() from public, anon, authenticated;
grant execute on function public.debit_refund_fee_read() to authenticated;

create or replace function public.debit_refund_fee_save(p_cents bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin_master() then raise exception 'NOT_ALLOWED'; end if;
  if p_cents is null or p_cents < 0 then raise exception 'INVALID_AMOUNT'; end if;
  update public.gateway_split_settings set debit_refund_fee_cents = p_cents, updated_at = now(), updated_by = (select auth.uid()) where id;
  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values ((select auth.uid()), null, 'update', 'debit_refund_fee', 'rede', jsonb_build_object('cents', p_cents));
end;
$$;
revoke execute on function public.debit_refund_fee_save(bigint) from public, anon, authenticated;
grant execute on function public.debit_refund_fee_save(bigint) to authenticated;

-- -----------------------------------------------------------------------------
-- 2) A conta do plano
-- -----------------------------------------------------------------------------
insert into public.chart_of_accounts (code, name, parent_code, kind, nature, cost_behavior, scope, is_analytic, active) values
  ('2.4.03', 'Tarifa de estorno (Asaas)', '2.4', 'expense', 'direct_cost', 'variable', 'unit', true, true)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 3) O pedido: o tipo "debito" e o custo lançado
-- -----------------------------------------------------------------------------
alter table public.charge_refunds drop constraint if exists charge_refunds_kind_check;
alter table public.charge_refunds add constraint charge_refunds_kind_check
  check (kind in ('pix', 'cartao', 'boleto', 'debito'));
alter table public.charge_refunds add column if not exists fee_cents bigint;
comment on column public.charge_refunds.fee_cents is
  '4030: a tarifa de estorno lançada (hoje só no débito), gravada quando o estorno conclui.';

-- A checagem do pedido: decide pelo meio USADO (4026: paid_billing_type).
create or replace function public.charge_refund_check(p_charge_id uuid, p_reason text)
returns table (charge_id uuid, account_id uuid, asaas_payment_id text, billing_type text, clinic_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.charges%rowtype;
  p record;
  v_meio text;
begin
  select * into c from public.charges where id = p_charge_id;
  if not found then raise exception 'CHARGE_NOT_FOUND'; end if;
  if not public._charge_refund_can(c.clinic_id) then raise exception 'NOT_ALLOWED'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'REASON_REQUIRED'; end if;
  -- 4013: a parcela do parcelado pelo Asaas só é estornada com o parcelamento inteiro.
  if c.installment_block is not null then raise exception 'USE_O_PARCELAMENTO'; end if;
  if c.status not in ('paga', 'liquidada') or c.asaas_payment_id is null or c.is_external then
    raise exception 'NOT_REFUNDABLE';
  end if;
  if c.refund_state is not null or exists (select 1 from public.charge_refunds r where r.charge_id = c.id and r.status = 'pedido') then
    raise exception 'REFUND_PENDING';
  end if;
  v_meio := coalesce(c.paid_billing_type, c.billing_type); -- 4030: o meio usado
  -- 4030: no débito o Asaas só estorna a cobrança "Recebida" (aqui, liquidada).
  if v_meio = 'DEBIT_CARD' and c.status <> 'liquidada' then raise exception 'DEBIT_NOT_RECEIVED'; end if;
  -- O boleto e o débito vão pelo link do pagador: celular, e-mail e o termo de privacidade.
  if v_meio in ('BOLETO', 'DEBIT_CARD') then
    select * into p from public._charge_refund_payer(c.id);
    if not coalesce(p.termo_declarado, false) then raise exception 'PRIVACY_NOT_DECLARED'; end if;
    if p.asaas_customer_id is null or p.mobile is null then raise exception 'NO_MOBILE'; end if;
    if p.email is null then raise exception 'NO_EMAIL'; end if;
  end if;
  return query select c.id, c.gateway_account_id, c.asaas_payment_id, v_meio, c.clinic_id;
end;
$$;
revoke execute on function public.charge_refund_check(uuid, text) from public, anon, authenticated;
grant execute on function public.charge_refund_check(uuid, text) to authenticated;

-- O pedido aceito pelo Asaas (só o servidor grava): o débito espera o pagador, como o boleto.
create or replace function public._charge_refund_requested(
  p_charge_id uuid, p_actor uuid, p_reason text, p_kind text, p_asaas_status text, p_request_url text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.charges%rowtype;
  v_id uuid;
begin
  select * into c from public.charges where id = p_charge_id for update;
  insert into public.charge_refunds (charge_id, clinic_id, kind, reason, requested_by, request_url, asaas_status)
  values (c.id, c.clinic_id, p_kind, btrim(p_reason), p_actor, p_request_url, p_asaas_status)
  returning id into v_id;
  update public.charges set
    refund_state = case when p_kind in ('boleto', 'debito') then 'aguardando_pagador' else 'aguardando_autorizacao' end -- 4030
   where id = c.id;
  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values (p_actor, c.clinic_id, 'create', 'charge_refund', c.id::text,
          jsonb_build_object('reason', btrim(p_reason), 'kind', p_kind, 'asaas_status', p_asaas_status));
  return v_id;
end;
$$;
revoke execute on function public._charge_refund_requested(uuid, uuid, text, text, text, text) from public, anon, authenticated;

-- O que a ficha lê: no débito, se já pode pedir, a data e o custo.
create or replace function public.charge_split_history(p_charge_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.charges%rowtype;
  v_pode boolean;
  v_cel text;
  v_email text;
  v_termo boolean;
  v_debito boolean;
  v_link boolean;
begin
  select * into c from public.charges where id = p_charge_id;
  if not found or not (public.is_admin_master() or public.can_see_clinic_finance(c.clinic_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_pode := public._charge_refund_can(c.clinic_id) and c.status in ('paga', 'liquidada')
            and c.refund_state is null and c.asaas_payment_id is not null and not c.is_external;
  v_debito := c.paid_billing_type = 'DEBIT_CARD';
  v_link := v_pode and (c.billing_type = 'BOLETO' or coalesce(v_debito, false));
  if v_link then
    select x.mobile, x.email, x.termo_declarado into v_cel, v_email, v_termo from public._charge_refund_payer(c.id) x;
  end if;
  return jsonb_build_object(
    'updates', (select coalesce(jsonb_agg(jsonb_build_object('at', u.at, 'reasons', u.reasons, 'outcome', u.outcome) order by u.at desc), '[]'::jsonb)
                  from public.charge_split_updates u where u.charge_id = c.id),
    'naFila', c.split_pending_since is not null,
    'refundState', c.refund_state,
    'refund', (select to_jsonb(r) - 'requested_by' - 'mobile_sent_by'
                 from public.charge_refunds r where r.charge_id = c.id order by r.requested_at desc limit 1),
    'podePedirEstorno', v_pode,
    -- Só para quem pode pedir: o número e o e-mail que irão ao Asaas (o link do pagador).
    'boleto', case when v_link then
                jsonb_build_object('celular', v_cel, 'email', v_email, 'termoDeclarado', coalesce(v_termo, false))
              end,
    -- 4030: pago no débito — só depois de recebida, só o total, com o custo.
    'debito', case when v_pode and coalesce(v_debito, false) then
                jsonb_build_object('recebida', c.status = 'liquidada', 'creditoEm', c.credit_date,
                                   'custoCents', (select s.debit_refund_fee_cents from public.gateway_split_settings s where s.id))
              end);
end;
$$;
revoke execute on function public.charge_split_history(uuid) from public, anon, authenticated;
grant execute on function public.charge_split_history(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4) O estorno com valor (4020a) e o distrato: fora para o débito
-- -----------------------------------------------------------------------------
do $do$
declare d text := pg_get_functiondef('public.refund_request_create(jsonb)'::regprocedure); orig text;
begin
  orig := d;
  if position('DEBITO_PELO_ESTORNO_TOTAL' in d) = 0 then
    if position($v1$  if v_kind = 'boleto' then raise exception 'BOLETO_PELO_ESTORNO_TOTAL'; end if;$v1$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: refund_request_create';
    end if;
    d := replace(d, $v1$  if v_kind = 'boleto' then raise exception 'BOLETO_PELO_ESTORNO_TOTAL'; end if;$v1$,
      $n1$  if v_kind = 'boleto' then raise exception 'BOLETO_PELO_ESTORNO_TOTAL'; end if;
  if c.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_PELO_ESTORNO_TOTAL'; end if; -- 4030$n1$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure); orig text;
begin
  orig := d;
  if position('DEBITO_USE_O_PIX' in d) = 0 then
    if position($v1$    select * into v_charge from public.charges where id = (p ->> 'charge_id')::uuid;$v1$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: distrato_refund_request';
    end if;
    d := replace(d, $v1$    select * into v_charge from public.charges where id = (p ->> 'charge_id')::uuid;$v1$,
      $n1$    select * into v_charge from public.charges where id = (p ->> 'charge_id')::uuid;
    if v_charge.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_USE_O_PIX'; end if; -- 4030$n1$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- -----------------------------------------------------------------------------
-- 5) O custo no razão: a cobrança paga no débito virou "estornada"
-- -----------------------------------------------------------------------------
create or replace function public._gateway_debit_refund_fee()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_fee bigint;
  v_on date := public.today_br();
begin
  if new.status = 'estornada' and old.status is distinct from 'estornada' and new.paid_billing_type = 'DEBIT_CARD' then
    select s.debit_refund_fee_cents into v_fee from public.gateway_split_settings s where s.id;
    if coalesce(v_fee, 0) > 0
       and not exists (select 1 from public.financial_entries f where f.source_type = 'debit_refund_fee' and f.source_id = new.id) then
      insert into public.financial_entries (clinic_id, account_code, accrual_date, cash_date, expected_settlement_date,
        amount_cents, direction, status, source_type, source_id, description, bank_account_id)
      values (new.clinic_id, '2.4.03', v_on, v_on, v_on, v_fee, 'outflow', 'settled', 'debit_refund_fee', new.id,
        'Tarifa de estorno do Asaas — pagamento no débito', public._gateway_bank_account(new.gateway_account_id));
      update public.charge_refunds set fee_cents = v_fee
       where id = (select r.id from public.charge_refunds r where r.charge_id = new.id order by r.requested_at desc limit 1);
    end if;
  end if;
  return null;
end;
$$;
revoke execute on function public._gateway_debit_refund_fee() from public, anon, authenticated;
drop trigger if exists charges_debit_refund_fee on public.charges;
create trigger charges_debit_refund_fee after update of status on public.charges
  for each row execute function public._gateway_debit_refund_fee();

-- -----------------------------------------------------------------------------
-- 6) A lista das migrações do Asaas
-- -----------------------------------------------------------------------------
create or replace function public.gateway_asaas_migrations()
returns table (code text, label text, applied boolean, sort_order integer)
language sql stable security definer set search_path = '' as $$
  with m(code, label, kind, obj, sort_order) as (values
    ('4000', 'Fundação: contas e Vault', 'table', 'gateway_settings', 1),
    ('4001', 'Tarifas no adquirente', 'fn', '_gateway_sync_fees', 2),
    ('4002', 'Prontidão, histórico e verificação', 'table', 'central_unit_readiness', 3),
    ('4003', 'Responsável financeiro e carência', 'col', 'client_guardians.is_financial', 4),
    ('4004', 'Cobranças, travas e dispensa', 'table', 'gateway_customers', 5),
    ('4005', 'O aviso vira baixa', 'table', 'gateway_payment_surpluses', 6),
    ('4006', 'Selo em atraso e painel de cobranças', 'fn', '_overdue_badge_business_days', 7),
    ('4007', 'A régua de avisos', 'table', 'gateway_notification_rules', 8),
    ('4008', 'O split na emissão', 'table', 'gateway_split_settings', 9),
    ('4009', 'A fila do split e o estorno', 'table', 'charge_split_updates', 10),
    ('4010', 'Repasses da franquia', 'fn', '_franchise_payout_charge_fees', 11),
    ('4011', 'Meio por parcela, dinheiro e permuta', 'table', 'sale_method_settings', 12),
    ('4012', 'Cobrança na assinatura e rotina', 'table', 'gateway_auto_charge_settings', 13),
    ('4013', 'Cartão parcelado', 'fn', 'charges_card_block_rule', 14),
    ('4014', 'Parcelado: devolução, contestação e avisos', 'table', 'card_block_returns', 15),
    ('4015', 'Todos os boletos agora', 'table', 'gateway_carne_customers', 16),
    ('4015a', 'Recusa de cancelar venda com acordo aberto', 'fn', '_sale_open_agreements', 17),
    ('4017', 'Renegociação assinada', 'table', 'payment_renegotiation_events', 18),
    ('4017a', 'Exceção: cancelar venda com acordo', 'table', 'sale_cancel_exceptions', 19),
    ('4018', 'Mensalidades pelo Asaas', 'table', 'charge_source_types', 20),
    ('4018a', 'A marca do split a mais', 'body', '_gateway_split_retention|4018a', 21),
    ('4018b', 'A conta cancelada à mão', 'body', 'refresh_network_fee_payable|Sem valor apurado', 22),
    ('4018c', 'A taxa retida no razão', 'fn', '_split_charges_after_born', 23),
    ('4020', 'Distrato com checklist', 'table', 'distrato_requests', 24),
    ('4020a', 'Estorno de parte pelo Asaas', 'table', 'refund_requests', 25),
    ('4021', 'Cobrança mensal da rede', 'table', 'franchise_billing_settings', 26),
    ('4021a', 'Conferência das taxas', 'table', 'reconciliation_issues', 27),
    ('4022', 'As peças do piloto', 'table', 'gateway_charge_issues', 28),
    ('4023', 'O Empresarial pelo Asaas', 'table', 'corporate_gateway_settings', 29),
    ('4024', 'A antecipação vira alerta', 'body', '_central_readiness_raw|antecipacao_conferida', 30),
    ('4025', 'A conta da RisLife só para quem a cadastrou', 'col', 'gateway_accounts.visible_only_to', 31),
    ('4026', 'O pagamento no cartão de débito', 'col', 'charges.paid_billing_type', 32),
    ('4027', 'Parcelamento cancelado à mão não oferece "Gerar"', 'body', '_card_block_summary|cancelado_a_mao', 33),
    ('4028', 'O cartão à vista na venda direta', 'body', 'direct_sales_method_rule|4028', 34),
    ('4029', 'O combinado no cartão à vista (débito ou crédito)', 'col', 'direct_sales.card_choice', 35),
    ('4030', 'O estorno no débito, com o custo', 'col', 'gateway_split_settings.debit_refund_fee_cents', 36)
  )
  select m.code, m.label,
         case m.kind
           when 'table' then exists (select 1 from information_schema.tables t where t.table_schema = 'public' and t.table_name = m.obj)
           when 'fn' then exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = m.obj)
           when 'col' then exists (select 1 from information_schema.columns c where c.table_schema = 'public'
                                     and c.table_name = split_part(m.obj, '.', 1) and c.column_name = split_part(m.obj, '.', 2))
           when 'body' then exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                     where n.nspname = 'public' and p.proname = split_part(m.obj, '|', 1)
                                       and position(split_part(m.obj, '|', 2) in p.prosrc) > 0)
         end,
         m.sort_order
    from m order by m.sort_order;
$$;
revoke execute on function public.gateway_asaas_migrations() from public, anon, authenticated;

notify pgrst, 'reload schema';

select
  (select debit_refund_fee_cents from public.gateway_split_settings where id) as custo_centavos,
  (select count(*) from public.chart_of_accounts where code = '2.4.03') as conta,
  (select count(*) from pg_trigger where tgname = 'charges_debit_refund_fee' and not tgisinternal) as gatilho,
  (position('DEBITO_PELO_ESTORNO_TOTAL' in pg_get_functiondef('public.refund_request_create(jsonb)'::regprocedure)) > 0
   and position('DEBITO_USE_O_PIX' in pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure)) > 0) as travas,
  (has_function_privilege('authenticated', 'public.debit_refund_fee_save(bigint)', 'execute')
   and not has_function_privilege('anon', 'public.debit_refund_fee_save(bigint)', 'execute')) as porta,
  (select applied from public.gateway_asaas_migrations() where code = '4030') as na_lista;
