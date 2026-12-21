-- DESFAZER a 4040 (o cartão de crédito recorrente no PPR+). Volta a mensalidade
-- do PPR+, a geração do mês e a 1ª mensalidade ao que eram, apaga os tokens do
-- cofre, tira as funções, os gatilhos, a tabela, as colunas e a linha da lista.
-- ⚠️ Os cartões guardados se perdem: as adesões no cartão recorrente voltam a ser
-- cobradas por fora. Idempotente.

do $do$
declare d text := pg_get_functiondef('public._ppr_fees_due(uuid, integer)'::regprocedure);
begin
  if position('_ppr_fee_billing_card' in d) > 0 then
    d := replace(d, 'public._ppr_fee_billing_card(pc.id), pc.due_date', 'public._ppr_fee_billing(m.payment_method), pc.due_date');
    d := replace(d, 'and public._ppr_fee_billing_card(pc.id) is not null', 'and public._ppr_fee_billing(m.payment_method) is not null');
    d := replace(d, 'and (pc.due_date >= public.today_br() or pc.card_fallback_pix)', 'and pc.due_date >= public.today_br()');
    execute d;
  end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public._ppr_fee_info(uuid)'::regprocedure);
begin
  if position('card_fallback_pix' in d) > 0 then
    execute replace(d,
      'case when pc.card_fallback_pix and pc.due_date < public.today_br() + 2 then public.today_br() + 2 else pc.due_date end,',
      'pc.due_date,');
  end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public._ppr_generate_run()'::regprocedure);
begin
  if position('_ppr_card_mode' in d) > 0 then
    execute replace(d,
      'and (public._ppr_fee_billing(m.payment_method) is not null or (public._ppr_card_mode(m.id) is not null and (v_mes + (coalesce(m.billing_day, 10) - 1))::date >= public._card_unit_from(m.clinic_id)))',
      'and public._ppr_fee_billing(m.payment_method) is not null');
  end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public.ppr_memberships_first_fee()'::regprocedure);
begin
  if position('_ppr_card_mode' in d) > 0 then
    execute replace(d,
      'and (public._ppr_fee_billing(new.payment_method) is not null or public._ppr_card_mode(new.id) is not null)',
      'and public._ppr_fee_billing(new.payment_method) is not null');
  end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure);
begin
  if position($n$('4040',$n$ in d) > 0 then
    execute replace(d, ',' || chr(10) || $n$    ('4040', 'O cartão recorrente (PPR+)', 'table', 'gateway_card_tokens', 46)$n$, '');
  end if;
end;
$do$;

-- Os tokens no cofre.
do $do$
begin
  if to_regclass('public.gateway_card_tokens') is not null then
    delete from vault.secrets where id in (select token_secret_id from public.gateway_card_tokens);
  end if;
end;
$do$;

drop trigger if exists ppr_memberships_card_entry on public.ppr_memberships;
drop trigger if exists ppr_memberships_card_end on public.ppr_memberships;
drop function if exists public.ppr_memberships_card_entry();
drop function if exists public.ppr_memberships_card_end();
drop function if exists public.ppr_card_status(uuid);
drop function if exists public.ppr_card_relink(uuid);
drop function if exists public._card_token_store(uuid, text, text, text, text);
drop function if exists public._card_capture_pending(integer);
drop function if exists public._card_attempt_record(uuid, boolean, text);
drop function if exists public._card_notice_users(uuid);
drop function if exists public._card_attempts_due(integer);
drop function if exists public._card_token_read(uuid);
drop function if exists public._card_charge_attach(uuid);
drop function if exists public._ppr_fee_billing_card(uuid);
drop function if exists public._ppr_card_mode(uuid);
drop function if exists public.ppr_card_outside_list(uuid);
drop function if exists public.ppr_card_confirm_outside(uuid[]);
drop function if exists public.card_switch_state(uuid);
drop function if exists public.card_switch_set(uuid, date);
drop function if exists public.gateway_declare_tokenization(uuid, boolean);
drop function if exists public._card_unit_from(uuid);

alter table public.charges
  drop column if exists card_token_id,
  drop column if exists card_attempts,
  drop column if exists card_next_attempt,
  drop column if exists card_last_error,
  drop column if exists card_capture_checked_at;
drop table if exists public.gateway_card_tokens;
alter table public.gateway_auto_charge_units
  drop column if exists card_enabled_from,
  drop column if exists card_confirmed_by,
  drop column if exists card_confirmed_at;
alter table public.gateway_accounts
  drop column if exists tokenization_declared_at,
  drop column if exists tokenization_declared_by;
alter table public.ppr_memberships
  drop column if exists card_asaas_since,
  drop column if exists card_outside_cancelled_by,
  drop column if exists card_relink;
alter table public.ppr_charges drop column if exists card_fallback_pix;

-- Conferência (esperado: 0 · 0 · false · false · false)
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'gateway_card_tokens') as tabela,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('_card_unit_from', 'gateway_declare_tokenization', 'card_switch_set', 'card_switch_state', 'ppr_card_confirm_outside', 'ppr_card_outside_list', '_ppr_card_mode', '_ppr_fee_billing_card', '_card_charge_attach', '_card_token_read', '_card_attempts_due', '_card_attempt_record', '_card_capture_pending', '_card_token_store', 'ppr_card_status', 'ppr_card_relink', '_card_notice_users', 'ppr_memberships_card_entry', 'ppr_memberships_card_end')) as funcoes,
  position('_ppr_fee_billing_card' in pg_get_functiondef('public._ppr_fees_due(uuid, integer)'::regprocedure)) > 0 as mensalidade,
  position('_ppr_card_mode' in pg_get_functiondef('public._ppr_generate_run()'::regprocedure)) > 0 as geracao,
  position($n$('4040',$n$ in pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure)) > 0 as na_lista;
