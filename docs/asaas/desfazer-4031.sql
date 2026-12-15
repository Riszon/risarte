-- DESFAZER a 4031 (só se precisar). Roda inteiro, de uma vez, no SQL Editor.
-- Antes, volte o código para a versão anterior (a tela nova lê a data limite e as recusas).
-- Nada de dinheiro é desfeito: a 4031 não lança nada. Os avisos já gravados ficam.

-- Ajudante temporário: troca o trecho novo pelo antigo (com quebra de linha Unix ou Windows).
create or replace function public._desfazer_4031_troca(p_fn regprocedure, p_novo text, p_velho text)
returns void language plpgsql set search_path = '' as $$
declare d text := pg_get_functiondef(p_fn); orig text;
begin
  orig := d;
  d := replace(d, p_novo, p_velho);
  d := replace(d, replace(replace(p_novo, E'\r\n', E'\n'), E'\n', E'\r\n'), p_velho);
  d := replace(d, replace(p_novo, E'\r\n', E'\n'), p_velho);
  if d <> orig then execute d; end if;
end;
$$;

select public._desfazer_4031_troca('public.charge_refund_check(uuid,text)'::regprocedure,
  $n$
  if public._card_refund_deadline(c.id) < public.today_br() then raise exception 'CARD_REFUND_EXPIRED'; end if; -- 4031$n$, '');

select public._desfazer_4031_troca('public.card_block_refund_check(uuid,text)'::regprocedure,
  $n$
  if exists (select 1 from public.charges x where x.installment_block = p_block
              and public._card_refund_deadline(x.id) < public.today_br()) then
    raise exception 'CARD_REFUND_EXPIRED'; -- 4031
  end if;$n$, '');

select public._desfazer_4031_troca('public.refund_request_create(jsonb)'::regprocedure,
  $n$
  if public._card_refund_deadline(c.id) < public.today_br() then raise exception 'CARD_REFUND_EXPIRED'; end if; -- 4031$n$, '');

select public._desfazer_4031_troca('public.distrato_refund_request(jsonb)'::regprocedure,
  $n$
    if public._card_refund_deadline(v_charge.id) < public.today_br() then raise exception 'CARTAO_FORA_DO_PRAZO_USE_O_PIX'; end if; -- 4031$n$, '');

select public._desfazer_4031_troca('public.charge_split_history(uuid)'::regprocedure,
  $n$
    'cartaoEstornoAte', public._card_refund_deadline(c.id), -- 4031$n$, '');

select public._desfazer_4031_troca('public.card_block_refund_preview(uuid)'::regprocedure,
  $n$    'estorno_ate', min(public._card_refund_deadline(c.id)), -- 4031
$n$, '');

select public._desfazer_4031_troca('public._gateway_apply_event(bigint)'::regprocedure,
  $n$  elsif e.event in ('PAYMENT_CREDIT_CARD_CAPTURE_REFUSED', 'PAYMENT_REPROVED_BY_RISK_ANALYSIS') then -- 4031
    return public._charge_card_refused(c.id);

  elsif e.event = 'PAYMENT_ANTICIPATED' then -- 4031: o split é liquidado na antecipação
    update public.charges set paid_anticipated = true, last_event_at = now() where id = c.id;
    return 'antecipada';

$n$, '');

select public._desfazer_4031_troca('public.sale_charges_read(uuid,uuid)'::regprocedure,
  $n$                  'via_carne', ch.via_carne,
                  'recusas_cartao', public._charge_card_refusals(ch.id)) end, -- 4031$n$,
  $v$                  'via_carne', ch.via_carne) end,$v$);

select public._desfazer_4031_troca('public.gateway_regua_unit_overview(uuid)'::regprocedure,
  $n$         count(*) filter (where ch.paid_on >= (now() - interval '30 days')::date
                            and ch.installment_block is null)::integer -- 4031: o parcelado vai sem avisos$n$,
  $v$         count(*) filter (where ch.paid_on >= (now() - interval '30 days')::date)::integer$v$);

drop function if exists public._charge_card_refused(uuid);
drop function if exists public._charge_card_refusals(uuid);
drop function if exists public._card_refund_deadline(uuid);
drop index if exists public.gateway_webhook_events_charge_event;

-- A lista das migrações: sai só a linha da 4031 (a da 4032 e a da 4033 ficam).
select public._desfazer_4031_troca('public.gateway_asaas_migrations()'::regprocedure,
  $n$,
    ('4031', 'O prazo do cartão, o cartão recusado e a antecipação', 'fn', '_card_refund_deadline', 37)$n$, '');

drop function public._desfazer_4031_troca(regprocedure, text, text);

notify pgrst, 'reload schema';

select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('_card_refund_deadline', '_charge_card_refusals', '_charge_card_refused')) as funcoes,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.prosrc like '%CARD_REFUND_EXPIRED%' or p.prosrc like '%CARTAO_FORA_DO_PRAZO%'
                                     or p.prosrc like '%_charge_card_refused%' or p.prosrc like '%recusas_cartao%'
                                     or p.prosrc like '%cartaoEstornoAte%' or p.prosrc like '%estorno_ate%'
                                     or p.prosrc like '%o parcelado vai sem avisos%')) as trechos,
  (select count(*) from public.gateway_asaas_migrations() where code = '4031') as linha_4031,
  (select count(*) from public.gateway_asaas_migrations() where code in ('4032', '4033')) as vizinhas_mantidas;
