-- DESFAZER a 4034 (só se precisar). Roda inteiro, de uma vez, no SQL Editor.
-- Antes, volte o código para a versão anterior (as telas novas leem o MED).
-- Para de propósito se já houver bloqueio de saldo registrado ou cobrança marcada pelo MED:
-- nesses casos a informação se perderia, e a decisão volta ao dono.

do $do$
begin
  if exists (select 1 from public.gateway_balance_blocks) then
    raise exception 'PARADO: já há bloqueio de saldo registrado (gateway_balance_blocks). Não desfaça sem decidir o que fazer com ele.';
  end if;
  if exists (select 1 from public.charges where med_blocked_at is not null) then
    raise exception 'PARADO: há cobrança marcada pelo MED. Não desfaça sem decidir o que fazer com ela.';
  end if;
end;
$do$;

-- Ajudante temporário: troca o trecho novo pelo antigo (com quebra de linha Unix ou Windows).
create or replace function public._desfazer_4034_troca(p_fn regprocedure, p_novo text, p_velho text)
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

select public._desfazer_4034_troca('public._gateway_apply_event(bigint)'::regprocedure,
  $n$  -- 4034: os bloqueios de saldo (o MED do Pix e os outros).
  if e.event in ('BALANCE_VALUE_BLOCKED', 'BALANCE_VALUE_UNBLOCKED') then
    return public._gateway_balance_event(e.id);
  end if;
$n$, '');

select public._desfazer_4034_troca('public._gateway_event_refund()'::regprocedure,
  $n$    -- 4034: na cobrança bloqueada pelo MED, o split é lido no Asaas antes (25.3, item 5).
    if c.med_blocked_at is not null then
      if c.split_applied then
        update public.charges set med_split_check_since = coalesce(med_split_check_since, now()) where id = c.id;
      end if;
      perform public._gateway_notify(c.gateway_account_id, 'med_devolucao', new.asaas_event_id, c.clinic_id,
        c.source_type not in ('franchise_monthly', 'corporate_implementation', 'corporate_monthly'), true, true,
        'Devolução pelo MED efetivada',
        'O Asaas devolveu ao pagador ' || public.brl(coalesce(c.med_blocked_cents, c.paid_cents, 0)) ||
        ' contestados pelo MED. A baixa é desfeita.' ||
        case when c.split_applied then ' O riSZon confere no Asaas o que aconteceu com o split antes de lançar a taxa da rede.' else '' end,
        case when c.client_id is not null then '/prontuarios/' || c.client_id::text || '?aba=financeiro' else '/financeiro/cobrancas?aba=emitidas' end);
    else
      perform public._gateway_split_refunded(c.id);
    end if;$n$,
  $v$    perform public._gateway_split_refunded(c.id);$v$);

select public._desfazer_4034_troca('public.sale_charges_read(uuid,uuid)'::regprocedure,
  $n$                  'med', public._charge_med_json(ch.id), -- 4034
$n$, '');

select public._desfazer_4034_troca('public.corporate_live_charge(uuid)'::regprocedure,
  $n$'status', ch.status, 'value_cents', ch.value_cents, 'paid_cents', ch.paid_cents,
                            'med', public._charge_med_json(ch.id)); -- 4034$n$,
  $v$'status', ch.status, 'value_cents', ch.value_cents, 'paid_cents', ch.paid_cents);$v$);

select public._desfazer_4034_troca('public.gateway_charges_list(uuid,text[],text[],text,date,date,boolean)'::regprocedure,
  $n$(p_statuses is null or ch.status = any (p_statuses)
            or ('bloqueada_med' = any (p_statuses) and ch.med_blocked_at is not null and ch.med_unblocked_at is null))$n$,
  $v$(p_statuses is null or ch.status = any (p_statuses))$v$);

-- A lista das migrações: sai só a linha da 4034.
select public._desfazer_4034_troca('public.gateway_asaas_migrations()'::regprocedure,
  $n$,
    ('4034', 'O MED do Pix', 'table', 'gateway_balance_blocks', 40)$n$, '');

drop function public._desfazer_4034_troca(regprocedure, text, text);

drop function if exists public.gateway_balance_blocks_read(uuid);
drop function if exists public.charges_med_read(uuid[]);
drop function if exists public._charge_med_split_late(uuid);
drop function if exists public._charge_med_split_decide(uuid, text);
drop function if exists public._charges_med_split_pending(integer);
drop function if exists public._gateway_balance_event(bigint);
drop function if exists public._charge_med_json(uuid);
drop index if exists public.charges_med_split_pending;
alter table public.charges drop constraint if exists charges_med_split_outcome_check;
alter table public.charges drop column if exists med_split_late_notified;
alter table public.charges drop column if exists med_split_checked_at;
alter table public.charges drop column if exists med_split_outcome;
alter table public.charges drop column if exists med_split_check_since;
alter table public.charges drop column if exists med_unblocked_at;
alter table public.charges drop column if exists med_blocked_cents;
alter table public.charges drop column if exists med_blocked_at;
drop table if exists public.gateway_balance_blocks;
delete from public.audit_excluded_tables where schema_name = 'public' and table_name = 'gateway_balance_blocks';

notify pgrst, 'reload schema';

select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'charges' and column_name like 'med\_%') as colunas,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.prosrc like '%_gateway_balance_event%' or p.prosrc like '%_charge_med_json%'
                                     or p.prosrc like '%med_split_check_since%' or p.prosrc like '%bloqueada_med%')) as trechos,
  (select count(*) from public.gateway_asaas_migrations() where code = '4034') as linha_4034,
  (select count(*) from public.gateway_asaas_migrations() where code in ('4031', '4032', '4033')) as vizinhas_mantidas;
