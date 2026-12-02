-- DESFAZER a 4030 (só se precisar). Roda inteiro, de uma vez, no SQL Editor.
-- Antes, volte o código para a versão anterior (a tela nova lê o custo e o tipo "débito").
-- Para de propósito se já existir pedido de estorno do tipo "débito" ou tarifa de estorno
-- lançada: nesses casos a informação se perderia, e a decisão volta ao dono.

do $do$
begin
  if exists (select 1 from public.charge_refunds where kind = 'debito') then
    raise exception 'PARADO: existe pedido de estorno do tipo debito. Não desfaça sem decidir o que fazer com ele.';
  end if;
  if exists (select 1 from public.financial_entries where source_type = 'debit_refund_fee') then
    raise exception 'PARADO: existe tarifa de estorno lançada no razão (2.4.03). Não desfaça sem decidir o que fazer com ela.';
  end if;
end;
$do$;

drop trigger if exists charges_debit_refund_fee on public.charges;
drop function if exists public._gateway_debit_refund_fee();

-- As duas travas (estorno com valor e distrato) saem das funções.
do $do$
declare d text := pg_get_functiondef('public.refund_request_create(jsonb)'::regprocedure); orig text;
begin
  orig := d;
  d := replace(d, $n1$
  if c.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_PELO_ESTORNO_TOTAL'; end if; -- 4030$n1$, '');
  d := replace(d, E'\r\n  if c.paid_billing_type = ''DEBIT_CARD'' then raise exception ''DEBITO_PELO_ESTORNO_TOTAL''; end if; -- 4030', '');
  if d <> orig then execute d; end if;
end;
$do$;
do $do$
declare d text := pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure); orig text;
begin
  orig := d;
  d := replace(d, $n1$
    if v_charge.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_USE_O_PIX'; end if; -- 4030$n1$, '');
  d := replace(d, E'\r\n    if v_charge.paid_billing_type = ''DEBIT_CARD'' then raise exception ''DEBITO_USE_O_PIX''; end if; -- 4030', '');
  if d <> orig then execute d; end if;
end;
$do$;

-- As três funções voltam ao que eram (4013 e 4009).
create or replace function public.charge_refund_check(p_charge_id uuid, p_reason text)
returns table (charge_id uuid, account_id uuid, asaas_payment_id text, billing_type text, clinic_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.charges%rowtype;
  p record;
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
  if c.billing_type = 'BOLETO' then
    select * into p from public._charge_refund_payer(c.id);
    if not coalesce(p.termo_declarado, false) then raise exception 'PRIVACY_NOT_DECLARED'; end if;
    if p.asaas_customer_id is null or p.mobile is null then raise exception 'NO_MOBILE'; end if;
    if p.email is null then raise exception 'NO_EMAIL'; end if;
  end if;
  return query select c.id, c.gateway_account_id, c.asaas_payment_id, c.billing_type, c.clinic_id;
end;
$$;
revoke execute on function public.charge_refund_check(uuid, text) from public, anon, authenticated;
grant execute on function public.charge_refund_check(uuid, text) to authenticated;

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
    refund_state = case when p_kind = 'boleto' then 'aguardando_pagador' else 'aguardando_autorizacao' end
   where id = c.id;
  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values (p_actor, c.clinic_id, 'create', 'charge_refund', c.id::text,
          jsonb_build_object('reason', btrim(p_reason), 'kind', p_kind, 'asaas_status', p_asaas_status));
  return v_id;
end;
$$;
revoke execute on function public._charge_refund_requested(uuid, uuid, text, text, text, text) from public, anon, authenticated;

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
begin
  select * into c from public.charges where id = p_charge_id;
  if not found or not (public.is_admin_master() or public.can_see_clinic_finance(c.clinic_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_pode := public._charge_refund_can(c.clinic_id) and c.status in ('paga', 'liquidada')
            and c.refund_state is null and c.asaas_payment_id is not null and not c.is_external;
  if v_pode and c.billing_type = 'BOLETO' then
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
    -- Só para quem pode pedir, só no boleto: o número que irá ao Asaas.
    'boleto', case when v_pode and c.billing_type = 'BOLETO' then
                jsonb_build_object('celular', v_cel, 'email', v_email, 'termoDeclarado', coalesce(v_termo, false))
              end);
end;
$$;
revoke execute on function public.charge_split_history(uuid) from public, anon, authenticated;
grant execute on function public.charge_split_history(uuid) to authenticated;

alter table public.charge_refunds drop column if exists fee_cents;
alter table public.charge_refunds drop constraint if exists charge_refunds_kind_check;
alter table public.charge_refunds add constraint charge_refunds_kind_check check (kind in ('pix', 'cartao', 'boleto'));

delete from public.chart_of_accounts where code = '2.4.03';

drop function if exists public.debit_refund_fee_read();
drop function if exists public.debit_refund_fee_save(bigint);
alter table public.gateway_split_settings drop constraint if exists gateway_split_settings_debit_refund_fee_check;
alter table public.gateway_split_settings drop column if exists debit_refund_fee_cents;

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
    ('4029', 'O combinado no cartão à vista (débito ou crédito)', 'col', 'direct_sales.card_choice', 35)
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
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'gateway_split_settings' and column_name = 'debit_refund_fee_cents') as coluna,
  (select count(*) from public.chart_of_accounts where code = '2.4.03') as conta,
  (select count(*) from pg_trigger where tgname = 'charges_debit_refund_fee' and not tgisinternal) as gatilho,
  (position('DEBITO_PELO_ESTORNO_TOTAL' in pg_get_functiondef('public.refund_request_create(jsonb)'::regprocedure))
   + position('DEBITO_USE_O_PIX' in pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure))) as travas,
  (select count(*) from public.gateway_asaas_migrations()) as migracoes_na_lista;
