-- 4031 — O PRAZO DO ESTORNO DO CARTÃO, O CARTÃO RECUSADO, A ANTECIPAÇÃO E A
--        CONTA DA MENSAGERIA (Asaas 0.31.0; aprovada pelo dono em 04/12/2026;
--        spec 19.41.6, itens 3 a 6, e 19.41.9)
--
-- A resposta da equipe de integrações do Asaas (registrada em 04/12/2026, 19.41):
--   * o estorno de cartão só é aceito até 365 dias da confirmação;
--   * o cartão recusado na fatura pode ser tentado de novo: até 2 vezes por hora
--     com o mesmo cartão e até 3 cartões diferentes a cada 2 horas;
--   * na antecipação, o split é liquidado quando a antecipação é processada;
--   * no parcelado, a mensageria seria cobrada em cada parcela.
--
-- O que muda:
--   1. O PRAZO: `_card_refund_deadline` (a data do pagamento no cartão + 365
--      dias). Passado o prazo, as checagens do estorno recusam com
--      CARD_REFUND_EXPIRED, e o distrato com CARTAO_FORA_DO_PRAZO_USE_O_PIX.
--      A ficha e a prévia do parcelado leem a data limite.
--   2. O CARTÃO RECUSADO: os avisos PAYMENT_CREDIT_CARD_CAPTURE_REFUSED e
--      PAYMENT_REPROVED_BY_RISK_ANALYSIS deixam de ser "sem efeito". A partir da
--      2ª recusa da mesma cobrança, quem fechou a venda e o Gerente recebem o
--      limite de tentativas (no máximo um aviso a cada 2 horas por cobrança).
--      As cobranças da venda mostram quantas recusas houve.
--   3. A ANTECIPAÇÃO: o aviso PAYMENT_ANTICIPATED marca a cobrança
--      (`charges.paid_anticipated`, que já existe desde a 4026).
--   4. A CONTA DA MENSAGERIA na Central (Cobrança e comunicação): as parcelas do
--      cartão parcelado (cadastro sem avisos) saem da contagem das pagas.
-- Nada de dinheiro muda. Funções alteradas por trecho (a âncora tem de existir:
-- senão a migração para com ANCORA_FALTANDO). Idempotente: pode rodar de novo.
-- Desfazer: docs/asaas/desfazer-4031.sql.

-- -----------------------------------------------------------------------------
-- 1) O prazo do estorno do cartão
-- -----------------------------------------------------------------------------
create or replace function public._card_refund_deadline(p_charge_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  -- No cartão de crédito (à vista ou parcelado) a data do pagamento é a da
  -- confirmação. O débito fica de fora: o prazo dele não foi informado.
  select case when coalesce(c.paid_billing_type, c.billing_type) = 'CREDIT_CARD' and c.paid_on is not null
              then c.paid_on + 365 end
    from public.charges c where c.id = p_charge_id;
$$;
revoke execute on function public._card_refund_deadline(uuid) from public, anon, authenticated;

do $do$
declare d text; orig text;
begin
  -- O estorno total (4009/4030).
  d := pg_get_functiondef('public.charge_refund_check(uuid,text)'::regprocedure); orig := d;
  if position('CARD_REFUND_EXPIRED' in d) = 0 then
    if position($a$  v_meio := coalesce(c.paid_billing_type, c.billing_type); -- 4030: o meio usado$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: charge_refund_check';
    end if;
    d := replace(d, $a$  v_meio := coalesce(c.paid_billing_type, c.billing_type); -- 4030: o meio usado$a$,
      $n$  v_meio := coalesce(c.paid_billing_type, c.billing_type); -- 4030: o meio usado
  if public._card_refund_deadline(c.id) < public.today_br() then raise exception 'CARD_REFUND_EXPIRED'; end if; -- 4031$n$);
  end if;
  if d <> orig then execute d; end if;

  -- O estorno do parcelado inteiro (4013).
  d := pg_get_functiondef('public.card_block_refund_check(uuid,text)'::regprocedure); orig := d;
  if position('CARD_REFUND_EXPIRED' in d) = 0 then
    if position($a$  if not public._charge_refund_can(v_clinic) then raise exception 'NOT_ALLOWED'; end if;$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: card_block_refund_check';
    end if;
    d := replace(d, $a$  if not public._charge_refund_can(v_clinic) then raise exception 'NOT_ALLOWED'; end if;$a$,
      $n$  if not public._charge_refund_can(v_clinic) then raise exception 'NOT_ALLOWED'; end if;
  if exists (select 1 from public.charges x where x.installment_block = p_block
              and public._card_refund_deadline(x.id) < public.today_br()) then
    raise exception 'CARD_REFUND_EXPIRED'; -- 4031
  end if;$n$);
  end if;
  if d <> orig then execute d; end if;

  -- O pedido de estorno com valor (4020a/4030).
  d := pg_get_functiondef('public.refund_request_create(jsonb)'::regprocedure); orig := d;
  if position('CARD_REFUND_EXPIRED' in d) = 0 then
    if position($a$  if c.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_PELO_ESTORNO_TOTAL'; end if; -- 4030$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: refund_request_create';
    end if;
    d := replace(d, $a$  if c.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_PELO_ESTORNO_TOTAL'; end if; -- 4030$a$,
      $n$  if c.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_PELO_ESTORNO_TOTAL'; end if; -- 4030
  if public._card_refund_deadline(c.id) < public.today_br() then raise exception 'CARD_REFUND_EXPIRED'; end if; -- 4031$n$);
  end if;
  if d <> orig then execute d; end if;

  -- O distrato (4020/4020a/4030): fora do prazo, a devolução é pelo Pix da unidade.
  d := pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure); orig := d;
  if position('CARTAO_FORA_DO_PRAZO_USE_O_PIX' in d) = 0 then
    if position($a$    if v_charge.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_USE_O_PIX'; end if; -- 4030$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: distrato_refund_request';
    end if;
    d := replace(d, $a$    if v_charge.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_USE_O_PIX'; end if; -- 4030$a$,
      $n$    if v_charge.paid_billing_type = 'DEBIT_CARD' then raise exception 'DEBITO_USE_O_PIX'; end if; -- 4030
    if public._card_refund_deadline(v_charge.id) < public.today_br() then raise exception 'CARTAO_FORA_DO_PRAZO_USE_O_PIX'; end if; -- 4031$n$);
  end if;
  if d <> orig then execute d; end if;

  -- A ficha lê a data limite.
  d := pg_get_functiondef('public.charge_split_history(uuid)'::regprocedure); orig := d;
  if position('cartaoEstornoAte' in d) = 0 then
    if position($a$    'podePedirEstorno', v_pode,$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: charge_split_history';
    end if;
    d := replace(d, $a$    'podePedirEstorno', v_pode,$a$,
      $n$    'podePedirEstorno', v_pode,
    'cartaoEstornoAte', public._card_refund_deadline(c.id), -- 4031$n$);
  end if;
  if d <> orig then execute d; end if;

  -- A prévia do estorno do parcelado lê a data limite.
  d := pg_get_functiondef('public.card_block_refund_preview(uuid)'::regprocedure); orig := d;
  if position('estorno_ate' in d) = 0 then
    if position($a$    'estornavel', bool_and(c.status in ('paga', 'liquidada')) and bool_and(c.refund_state is null))$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: card_block_refund_preview';
    end if;
    d := replace(d, $a$    'estornavel', bool_and(c.status in ('paga', 'liquidada')) and bool_and(c.refund_state is null))$a$,
      $n$    'estorno_ate', min(public._card_refund_deadline(c.id)), -- 4031
    'estornavel', bool_and(c.status in ('paga', 'liquidada')) and bool_and(c.refund_state is null))$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- -----------------------------------------------------------------------------
-- 2) O cartão recusado e 3) a antecipação, nos avisos do Asaas
-- -----------------------------------------------------------------------------
create index if not exists gateway_webhook_events_charge_event on public.gateway_webhook_events (charge_id, event)
  where charge_id is not null;

create or replace function public._charge_card_refusals(p_charge_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.gateway_webhook_events w
   where w.charge_id = p_charge_id
     and w.event in ('PAYMENT_CREDIT_CARD_CAPTURE_REFUSED', 'PAYMENT_REPROVED_BY_RISK_ANALYSIS');
$$;
revoke execute on function public._charge_card_refusals(uuid) from public, anon, authenticated;

create or replace function public._charge_card_refused(p_charge_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.charges%rowtype;
  v_n integer;
  v_users uuid[];
  v_neg uuid;
  v_ds uuid;
begin
  select * into c from public.charges where id = p_charge_id;
  if not found then return 'sem_efeito'; end if;
  update public.charges set last_event_at = now() where id = c.id;
  v_n := public._charge_card_refusals(c.id);
  if v_n < 2 then return 'cartao_recusado'; end if;
  select coalesce(array_agg(u.user_id), '{}') into v_users from public.user_clinic_roles u
   where u.clinic_id = c.clinic_id and u.role = 'unit_manager';
  select i.negotiation_id, i.direct_sale_id into v_neg, v_ds from public.payment_installments i where i.id = c.payment_installment_id;
  if v_neg is not null or v_ds is not null then
    v_users := v_users || array[public._sale_closer(v_neg, v_ds)];
  end if;
  v_users := array_remove(v_users, null);
  -- No máximo um aviso a cada 2 horas por cobrança (a janela do limite do Asaas).
  perform public._notify_users('cartao_recusado', c.id::text || ':' || floor(extract(epoch from now()) / 7200)::bigint::text,
    v_users, c.clinic_id,
    'Cartão recusado de novo na fatura',
    'O cartão do paciente foi recusado ' || v_n || ' vezes na fatura do Asaas (' || public.brl(coalesce(c.value_cents, 0)) || '). ' ||
    'O Asaas aceita até 2 tentativas por hora com o mesmo cartão e até 3 cartões diferentes a cada 2 horas. ' ||
    'Se o limite acabar, o paciente espera para tentar de novo, ou a unidade troca o meio de pagamento.',
    '/prontuarios/' || c.client_id::text);
  return 'cartao_recusado';
end;
$$;
revoke execute on function public._charge_card_refused(uuid) from public, anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public._gateway_apply_event(bigint)'::regprocedure); orig text;
begin
  orig := d;
  if position('_charge_card_refused' in d) = 0 then
    if position($a$  elsif e.event in ('PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE', 'PAYMENT_AWAITING_CHARGEBACK_REVERSAL') then$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _gateway_apply_event';
    end if;
    d := replace(d, $a$  elsif e.event in ('PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE', 'PAYMENT_AWAITING_CHARGEBACK_REVERSAL') then$a$,
      $n$  elsif e.event in ('PAYMENT_CREDIT_CARD_CAPTURE_REFUSED', 'PAYMENT_REPROVED_BY_RISK_ANALYSIS') then -- 4031
    return public._charge_card_refused(c.id);

  elsif e.event = 'PAYMENT_ANTICIPATED' then -- 4031: o split é liquidado na antecipação
    update public.charges set paid_anticipated = true, last_event_at = now() where id = c.id;
    return 'antecipada';

  elsif e.event in ('PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE', 'PAYMENT_AWAITING_CHARGEBACK_REVERSAL') then$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- As cobranças da venda mostram as recusas do cartão.
do $do$
declare d text := pg_get_functiondef('public.sale_charges_read(uuid,uuid)'::regprocedure); orig text;
begin
  orig := d;
  if position('recusas_cartao' in d) = 0 then
    if position($a$                  'via_carne', ch.via_carne) end,$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: sale_charges_read';
    end if;
    d := replace(d, $a$                  'via_carne', ch.via_carne) end,$a$,
      $n$                  'via_carne', ch.via_carne,
                  'recusas_cartao', public._charge_card_refusals(ch.id)) end, -- 4031$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- -----------------------------------------------------------------------------
-- 4) A conta da mensageria: o parcelado (cadastro sem avisos) fora das pagas
-- -----------------------------------------------------------------------------
do $do$
declare d text := pg_get_functiondef('public.gateway_regua_unit_overview(uuid)'::regprocedure); orig text;
begin
  orig := d;
  if position('installment_block is null' in d) = 0 then
    if position($a$         count(*) filter (where ch.paid_on >= (now() - interval '30 days')::date)::integer$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: gateway_regua_unit_overview';
    end if;
    d := replace(d, $a$         count(*) filter (where ch.paid_on >= (now() - interval '30 days')::date)::integer$a$,
      $n$         count(*) filter (where ch.paid_on >= (now() - interval '30 days')::date
                            and ch.installment_block is null)::integer -- 4031: o parcelado vai sem avisos$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- -----------------------------------------------------------------------------
-- 5) A lista das migrações do Asaas (só a linha da 4031)
-- -----------------------------------------------------------------------------
-- A linha da 4031 entra depois da 4030 (posição 37, que a 4032 e a 4033 deixaram
-- livre). Não reescreve a lista: as linhas da 4032 e da 4033 ficam.
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure); orig text;
begin
  orig := d;
  if position($n$('4031',$n$ in d) = 0 then
    if position($v$'gateway_split_settings.debit_refund_fee_cents', 36)$v$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: gateway_asaas_migrations (a linha da 4030)';
    end if;
    d := replace(d,
      $v$'gateway_split_settings.debit_refund_fee_cents', 36)$v$,
      $v$'gateway_split_settings.debit_refund_fee_cents', 36),$v$ || chr(10) ||
      $n$    ('4031', 'O prazo do cartão, o cartão recusado e a antecipação', 'fn', '_card_refund_deadline', 37)$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

notify pgrst, 'reload schema';

select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('_card_refund_deadline', '_charge_card_refusals', '_charge_card_refused')) as funcoes,
  (position('CARD_REFUND_EXPIRED' in pg_get_functiondef('public.charge_refund_check(uuid,text)'::regprocedure)) > 0
   and position('CARD_REFUND_EXPIRED' in pg_get_functiondef('public.card_block_refund_check(uuid,text)'::regprocedure)) > 0
   and position('CARD_REFUND_EXPIRED' in pg_get_functiondef('public.refund_request_create(jsonb)'::regprocedure)) > 0
   and position('CARTAO_FORA_DO_PRAZO_USE_O_PIX' in pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure)) > 0) as prazo,
  (position('_charge_card_refused' in pg_get_functiondef('public._gateway_apply_event(bigint)'::regprocedure)) > 0
   and position('recusas_cartao' in pg_get_functiondef('public.sale_charges_read(uuid,uuid)'::regprocedure)) > 0) as recusa,
  (position('installment_block is null' in pg_get_functiondef('public.gateway_regua_unit_overview(uuid)'::regprocedure)) > 0) as mensageria,
  (not has_function_privilege('authenticated', 'public._charge_card_refused(uuid)', 'execute')) as porta_fechada,
  (select applied from public.gateway_asaas_migrations() where code = '4031') as na_lista,
  (select count(*) from public.gateway_asaas_migrations() where code in ('4032', '4033')) as vizinhas_mantidas;
