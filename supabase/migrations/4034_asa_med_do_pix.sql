-- 4034 — O MED DO PIX: A CONTESTAÇÃO PELO MECANISMO ESPECIAL DE DEVOLUÇÃO (Asaas 0.35.0;
--        plano aprovado pelo dono em 15/12/2026; spec seção 25)
--
-- Até aqui o riSZon não recebia o MED. O pagador contestava um Pix no banco dele, o
-- Asaas bloqueava o valor na conta da unidade, e o riSZon não sabia. Se a devolução
-- saía, ele tratava como estorno comum e SUPUNHA que o split tinha voltado.
--
-- O que muda:
--   1. O REGISTRO de cada bloqueio e desbloqueio de saldo (`gateway_balance_blocks`),
--      pelos avisos BALANCE_VALUE_BLOCKED e BALANCE_VALUE_UNBLOCKED.
--   2. A MARCA NA COBRANÇA bloqueada pelo MED (`charges.med_*`), sem situação nova:
--      a cobrança continua paga e a baixa continua (decisão 1 do dono, 25.8).
--   3. Os AVISOS: MED de cobrança da unidade → Gerente, Financeiro e Admin Master;
--      MED da cobrança mensal da rede e do Empresarial, e bloqueio sem cobrança ou de
--      outro tipo → Financeiro e Admin Master (decisão 3).
--   4. A DEVOLUÇÃO EFETIVADA numa cobrança marcada: a baixa é desfeita como hoje, mas
--      a taxa da rede NÃO vai "a cobrar" na hora. A cobrança fica "split a conferir",
--      e a rotina de 10 minutos lê no Asaas o que aconteceu com o split (decisão 2).
--   5. As LEITURAS das telas: a ficha, o Painel de cobranças (com o filtro
--      "Bloqueadas pelo MED"), as mensalidades, as Cobranças da venda e o Empresarial;
--      o saldo bloqueado no Painel de cobranças (aba Divergências com o Asaas).
-- Nada de dinheiro muda no bloqueio. Funções alteradas por trecho (a âncora tem de
-- existir: senão a migração para com ANCORA_FALTANDO). Idempotente: pode rodar de novo.
-- Desfazer: docs/asaas/desfazer-4034.sql.

-- -----------------------------------------------------------------------------
-- 1) O registro dos bloqueios de saldo
-- -----------------------------------------------------------------------------
create table if not exists public.gateway_balance_blocks (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.gateway_accounts (id),
  event_id bigint not null unique references public.gateway_webhook_events (id),
  kind text not null,
  value_cents bigint not null default 0,
  block_date date,
  description text,
  asaas_payment_id text,
  charge_id uuid references public.charges (id),
  blocked_at timestamptz not null default now(),
  unblocked_at timestamptz,
  unblock_event_id bigint references public.gateway_webhook_events (id)
);
create index if not exists gateway_balance_blocks_open on public.gateway_balance_blocks (account_id, kind)
  where unblocked_at is null;
alter table public.gateway_balance_blocks enable row level security;
comment on table public.gateway_balance_blocks is
  '4034: os bloqueios de saldo avisados pelo Asaas (MED do Pix, judicial, administrativo, efeito contratual). Lido só pelas funções.';
-- Registro técnico, como o evento bruto do webhook: fora da auditoria de alterações.
insert into public.audit_excluded_tables (schema_name, table_name, motivo)
values ('public', 'gateway_balance_blocks', 'Bloqueio de saldo avisado pelo Asaas (registro técnico; só o servidor grava).')
on conflict (schema_name, table_name) do nothing;

-- -----------------------------------------------------------------------------
-- 2) A marca na cobrança
-- -----------------------------------------------------------------------------
alter table public.charges add column if not exists med_blocked_at timestamptz;
alter table public.charges add column if not exists med_blocked_cents bigint;
alter table public.charges add column if not exists med_unblocked_at timestamptz;
alter table public.charges add column if not exists med_split_check_since timestamptz;
alter table public.charges add column if not exists med_split_outcome text;
alter table public.charges add column if not exists med_split_checked_at timestamptz;
alter table public.charges add column if not exists med_split_late_notified boolean not null default false;
alter table public.charges drop constraint if exists charges_med_split_outcome_check;
alter table public.charges add constraint charges_med_split_outcome_check
  check (med_split_outcome is null or med_split_outcome in ('devolvido', 'mantido'));
create index if not exists charges_med_split_pending on public.charges (med_split_check_since)
  where med_split_check_since is not null;
comment on column public.charges.med_blocked_at is '4034: o Asaas bloqueou o valor desta cobrança pelo MED do Pix (contestação do pagador).';

-- O que as telas mostram do MED de uma cobrança (null quando não houve MED).
create or replace function public._charge_med_json(p_charge_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when c.med_blocked_at is null then null else jsonb_build_object(
           'bloqueadaEm', c.med_blocked_at, 'valorCents', c.med_blocked_cents, 'liberadaEm', c.med_unblocked_at,
           'splitAConferir', c.med_split_check_since is not null, 'splitResultado', c.med_split_outcome) end
    from public.charges c where c.id = p_charge_id;
$$;
revoke execute on function public._charge_med_json(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3) O aviso de bloqueio e de desbloqueio
-- -----------------------------------------------------------------------------
create or replace function public._gateway_balance_event(p_event_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.gateway_webhook_events%rowtype;
  b jsonb;
  v_kind text;
  v_cents bigint;
  v_pay text;
  c public.charges%rowtype;
  v_clinic uuid;
  v_block public.gateway_balance_blocks%rowtype;
  v_unidade boolean;
  v_link text;
  v_quem text;
begin
  select * into e from public.gateway_webhook_events where id = p_event_id;
  b := e.payload -> 'balanceData';
  if b is null then return 'ignorado_sem_saldo'; end if;
  v_kind := coalesce(nullif(b ->> 'type', ''), 'DESCONHECIDO');
  v_cents := round(coalesce((b ->> 'value')::numeric, 0) * 100);
  v_pay := nullif(b ->> 'paymentId', '');
  if v_pay is not null then
    select * into c from public.charges ch where ch.gateway_account_id = e.account_id and ch.asaas_payment_id = v_pay
     order by ch.created_at desc limit 1;
  end if;
  select g.clinic_id into v_clinic from public.gateway_accounts g where g.id = e.account_id;
  -- A cobrança da unidade (parcela, venda, mensalidade) avisa também o Gerente;
  -- a cobrança mensal da rede e a do Empresarial, só o Financeiro e o Admin Master.
  v_unidade := c.id is not null and c.source_type not in ('franchise_monthly', 'corporate_implementation', 'corporate_monthly');
  v_link := case when c.client_id is not null then '/prontuarios/' || c.client_id::text || '?aba=financeiro'
                 else '/financeiro/cobrancas?aba=emitidas' end;
  if c.client_id is not null then
    select x.full_name into v_quem from public.clients x where x.id = c.client_id;
  end if;

  if e.event = 'BALANCE_VALUE_BLOCKED' then
    insert into public.gateway_balance_blocks (account_id, event_id, kind, value_cents, block_date, description, asaas_payment_id, charge_id)
    values (e.account_id, e.id, v_kind, v_cents, nullif(b ->> 'date', '')::date, left(b ->> 'description', 300), v_pay, c.id)
    on conflict (event_id) do nothing;
    if v_kind = 'PIX_INFRACTION' and c.id is not null then
      update public.charges set med_blocked_at = coalesce(med_blocked_at, now()), med_blocked_cents = v_cents,
             med_unblocked_at = null, last_event_at = now()
       where id = c.id;
      perform public._gateway_notify(e.account_id, 'med_bloqueio', e.asaas_event_id, c.clinic_id, v_unidade, true, true,
        'Pix contestado pelo pagador (MED)',
        'O Asaas bloqueou ' || public.brl(v_cents) || ' da cobrança' || coalesce(' de ' || v_quem, '') ||
        coalesce(', paga em ' || to_char(c.paid_on, 'DD/MM/YYYY'), '') ||
        '. O pagador contestou este Pix no banco dele (MED). Acompanhe pelo painel do Asaas. A baixa continua até a decisão.',
        v_link);
      return 'med_bloqueio';
    end if;
    perform public._gateway_notify(e.account_id, 'saldo_bloqueado', e.asaas_event_id, v_clinic, false, true, true,
      'Asaas: saldo bloqueado na conta',
      'O Asaas bloqueou ' || public.brl(v_cents) || ' no saldo da conta. Motivo: ' ||
      case v_kind when 'PIX_INFRACTION' then 'contestação de Pix (MED), sem cobrança do riSZon ligada'
                  when 'JUDICIAL' then 'processo judicial' when 'ADMINISTRATIVE' then 'bloqueio administrativo do Asaas'
                  when 'CONTRACTUAL_EFFECT' then 'efeito contratual (reserva de recebíveis)' else v_kind end ||
      coalesce(' (' || left(b ->> 'description', 120) || ')', '') || '. Confira no painel do Asaas.',
      '/financeiro/cobrancas?aba=divergencias');
    return 'saldo_bloqueado';
  end if;

  -- BALANCE_VALUE_UNBLOCKED: fecha o bloqueio aberto que combina.
  select * into v_block from public.gateway_balance_blocks k
   where k.account_id = e.account_id and k.kind = v_kind and k.unblocked_at is null
     and k.asaas_payment_id is not distinct from v_pay and k.value_cents = v_cents
   order by k.blocked_at limit 1;
  if v_block.id is null then
    select * into v_block from public.gateway_balance_blocks k
     where k.account_id = e.account_id and k.kind = v_kind and k.unblocked_at is null
       and k.asaas_payment_id is not distinct from v_pay
     order by k.blocked_at limit 1;
  end if;
  if v_block.id is not null then
    update public.gateway_balance_blocks set unblocked_at = now(), unblock_event_id = e.id where id = v_block.id;
  end if;
  if v_kind = 'PIX_INFRACTION' and c.id is not null and c.med_blocked_at is not null then
    update public.charges set med_unblocked_at = now(), last_event_at = now() where id = c.id;
    perform public._gateway_notify(e.account_id, 'med_desbloqueio', e.asaas_event_id, c.clinic_id, v_unidade, true, true,
      'MED encerrado: valor liberado',
      'O Asaas liberou os ' || public.brl(v_cents) || ' que estavam bloqueados pelo MED na cobrança' ||
      coalesce(' de ' || v_quem, '') || '. Nada muda na baixa.',
      v_link);
    return 'med_desbloqueio';
  end if;
  perform public._gateway_notify(e.account_id, 'saldo_desbloqueado', e.asaas_event_id, v_clinic, false, true, true,
    'Asaas: saldo desbloqueado na conta',
    'O Asaas liberou ' || public.brl(v_cents) || ' que estavam bloqueados no saldo da conta.',
    '/financeiro/cobrancas?aba=divergencias');
  return 'saldo_desbloqueado';
end;
$$;
revoke execute on function public._gateway_balance_event(bigint) from public, anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public._gateway_apply_event(bigint)'::regprocedure); orig text;
begin
  orig := d;
  if position('_gateway_balance_event' in d) = 0 then
    if position($a$  if e.event not like 'PAYMENT_%' then return 'sem_efeito'; end if;$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _gateway_apply_event';
    end if;
    d := replace(d, $a$  if e.event not like 'PAYMENT_%' then return 'sem_efeito'; end if;$a$,
      $n$  -- 4034: os bloqueios de saldo (o MED do Pix e os outros).
  if e.event in ('BALANCE_VALUE_BLOCKED', 'BALANCE_VALUE_UNBLOCKED') then
    return public._gateway_balance_event(e.id);
  end if;
  if e.event not like 'PAYMENT_%' then return 'sem_efeito'; end if;$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- -----------------------------------------------------------------------------
-- 4) A devolução efetivada: o split é conferido no Asaas antes da taxa ir "a cobrar"
-- -----------------------------------------------------------------------------
do $do$
declare d text := pg_get_functiondef('public._gateway_event_refund()'::regprocedure); orig text;
begin
  orig := d;
  if position('med_split_check_since' in d) = 0 then
    if position($a$    perform public._gateway_split_refunded(c.id);$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _gateway_event_refund';
    end if;
    d := replace(d, $a$    perform public._gateway_split_refunded(c.id);$a$,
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
    end if;$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- A fila da rotina: as cobranças com o split a conferir.
create or replace function public._charges_med_split_pending(p_limit integer)
returns table (charge_id uuid, account_id uuid, asaas_payment_id text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.gateway_account_id, c.asaas_payment_id, c.med_split_check_since
    from public.charges c
   where c.med_split_check_since is not null and c.asaas_payment_id is not null
   order by c.med_split_check_since
   limit greatest(coalesce(p_limit, 50), 1);
$$;
revoke execute on function public._charges_med_split_pending(integer) from public, anon, authenticated;

-- A decisão: o split voltou ("devolvido": a taxa vai "a cobrar") ou ficou ("mantido": a taxa fica retida).
create or replace function public._charge_med_split_decide(p_charge_id uuid, p_outcome text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare c public.charges%rowtype;
begin
  if p_outcome not in ('devolvido', 'mantido') then raise exception 'INVALID_OUTCOME'; end if;
  select * into c from public.charges where id = p_charge_id for update;
  if not found or c.med_split_check_since is null then return 'nada_a_conferir'; end if;
  if p_outcome = 'devolvido' then
    perform public._gateway_split_refunded(c.id);
  end if;
  update public.charges set med_split_outcome = p_outcome, med_split_checked_at = now(), med_split_check_since = null
   where id = c.id;
  return p_outcome;
end;
$$;
revoke execute on function public._charge_med_split_decide(uuid, text) from public, anon, authenticated;

-- 24 horas sem resposta do Asaas: o Financeiro confere à mão (uma vez).
create or replace function public._charge_med_split_late(p_charge_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare c public.charges%rowtype; v_n integer;
begin
  select * into c from public.charges where id = p_charge_id;
  if not found or c.med_split_check_since is null or c.med_split_late_notified then return 0; end if;
  v_n := public._gateway_notify(c.gateway_account_id, 'med_split_atrasado', c.id::text, c.clinic_id, false, true, true,
    'MED: confira o split à mão',
    'A devolução pelo MED foi efetivada há mais de 24 horas e o riSZon não conseguiu ler no Asaas o que aconteceu com o split. ' ||
    'Confira no painel do Asaas se a parte da franqueadora voltou. Até lá, a taxa da rede desta cobrança não foi lançada como "a cobrar".',
    case when c.client_id is not null then '/prontuarios/' || c.client_id::text || '?aba=financeiro' else '/financeiro/cobrancas?aba=emitidas' end);
  update public.charges set med_split_late_notified = true where id = c.id;
  return v_n;
end;
$$;
revoke execute on function public._charge_med_split_late(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5) As leituras das telas
-- -----------------------------------------------------------------------------
-- O MED das cobranças que a pessoa vê (a ficha, o Painel, as mensalidades).
create or replace function public.charges_med_read(p_charge_ids uuid[])
returns table (charge_id uuid, med jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, public._charge_med_json(c.id)
    from public.charges c
   where c.id = any (p_charge_ids) and c.med_blocked_at is not null
     and (public.is_admin_master() or public.is_finance_franchisor() or public.can_see_clinic_finance(c.clinic_id)
          or exists (select 1 from public.user_clinic_roles r where r.user_id = (select auth.uid()) and r.clinic_id = c.clinic_id)
          or (c.source_type in ('corporate_implementation', 'corporate_monthly') and public._corporate_can_manage()));
$$;
revoke execute on function public.charges_med_read(uuid[]) from public, anon;
grant execute on function public.charges_med_read(uuid[]) to authenticated;

-- O saldo bloqueado no Asaas (Painel de cobranças › Divergências com o Asaas).
create or replace function public.gateway_balance_blocks_read(p_clinic_id uuid)
returns table (id uuid, conta text, kind text, value_cents bigint, block_date date, description text,
               charge_id uuid, client_id uuid, blocked_at timestamptz, unblocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select k.id, coalesce(g.label, cl.name, 'Conta Asaas'), k.kind, k.value_cents, k.block_date, k.description,
         k.charge_id, ch.client_id, k.blocked_at, k.unblocked_at
    from public.gateway_balance_blocks k
    join public.gateway_accounts g on g.id = k.account_id
    left join public.clinics cl on cl.id = g.clinic_id
    left join public.charges ch on ch.id = k.charge_id
   where (public.is_admin_master() or public.is_finance_franchisor()
          or (g.clinic_id is not null and public.can_see_clinic_finance(g.clinic_id)))
     and (p_clinic_id is null or g.clinic_id = p_clinic_id)
     and (k.unblocked_at is null or k.unblocked_at > now() - interval '30 days')
   order by k.unblocked_at is not null, k.blocked_at desc;
$$;
revoke execute on function public.gateway_balance_blocks_read(uuid) from public, anon;
grant execute on function public.gateway_balance_blocks_read(uuid) to authenticated;

do $do$
declare d text; orig text; n integer;
begin
  -- As Cobranças da venda (e a venda direta).
  d := pg_get_functiondef('public.sale_charges_read(uuid,uuid)'::regprocedure); orig := d;
  if position('_charge_med_json' in d) = 0 then
    if position($a$                  'recusas_cartao', public._charge_card_refusals(ch.id)) end, -- 4031$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: sale_charges_read';
    end if;
    d := replace(d, $a$                  'recusas_cartao', public._charge_card_refusals(ch.id)) end, -- 4031$a$,
      $n$                  'med', public._charge_med_json(ch.id), -- 4034
                  'recusas_cartao', public._charge_card_refusals(ch.id)) end, -- 4031$n$);
  end if;
  if d <> orig then execute d; end if;

  -- A cobrança do Empresarial.
  d := pg_get_functiondef('public.corporate_live_charge(uuid)'::regprocedure); orig := d;
  if position('_charge_med_json' in d) = 0 then
    if position($a$'status', ch.status, 'value_cents', ch.value_cents, 'paid_cents', ch.paid_cents);$a$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: corporate_live_charge';
    end if;
    d := replace(d, $a$'status', ch.status, 'value_cents', ch.value_cents, 'paid_cents', ch.paid_cents);$a$,
      $n$'status', ch.status, 'value_cents', ch.value_cents, 'paid_cents', ch.paid_cents,
                            'med', public._charge_med_json(ch.id)); -- 4034$n$);
  end if;
  if d <> orig then execute d; end if;

  -- O Painel de cobranças: o filtro "Bloqueadas pelo MED" (a situação de mentira 'bloqueada_med').
  d := pg_get_functiondef('public.gateway_charges_list(uuid,text[],text[],text,date,date,boolean)'::regprocedure); orig := d;
  if position('bloqueada_med' in d) = 0 then
    n := (length(d) - length(replace(d, $a$(p_statuses is null or ch.status = any (p_statuses))$a$, ''))) / length($a$(p_statuses is null or ch.status = any (p_statuses))$a$);
    if n <> 2 then raise exception 'ANCORA_FALTANDO: gateway_charges_list (achei % vezes)', n; end if;
    d := replace(d, $a$(p_statuses is null or ch.status = any (p_statuses))$a$,
      $n$(p_statuses is null or ch.status = any (p_statuses)
            or ('bloqueada_med' = any (p_statuses) and ch.med_blocked_at is not null and ch.med_unblocked_at is null))$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- -----------------------------------------------------------------------------
-- 6) A lista das migrações do Asaas (só a linha da 4034, depois da 4033)
-- -----------------------------------------------------------------------------
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure); orig text;
begin
  orig := d;
  if position($n$('4034',$n$ in d) = 0 then
    if position($v$'negotiation_to_new_rule', 39)$v$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: gateway_asaas_migrations (a linha da 4033)';
    end if;
    d := replace(d,
      $v$'negotiation_to_new_rule', 39)$v$,
      $v$'negotiation_to_new_rule', 39),$v$ || chr(10) ||
      $n$    ('4034', 'O MED do Pix', 'table', 'gateway_balance_blocks', 40)$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

notify pgrst, 'reload schema';

select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'charges' and column_name like 'med\_%') as colunas,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('_gateway_balance_event', '_charge_med_json', '_charges_med_split_pending',
      '_charge_med_split_decide', '_charge_med_split_late', 'charges_med_read', 'gateway_balance_blocks_read')) as funcoes,
  (position('_gateway_balance_event' in pg_get_functiondef('public._gateway_apply_event(bigint)'::regprocedure)) > 0
   and position('med_split_check_since' in pg_get_functiondef('public._gateway_event_refund()'::regprocedure)) > 0) as avisos,
  (position('_charge_med_json' in pg_get_functiondef('public.sale_charges_read(uuid,uuid)'::regprocedure)) > 0
   and position('_charge_med_json' in pg_get_functiondef('public.corporate_live_charge(uuid)'::regprocedure)) > 0
   and position('bloqueada_med' in pg_get_functiondef('public.gateway_charges_list(uuid,text[],text[],text,date,date,boolean)'::regprocedure)) > 0) as telas,
  (not has_function_privilege('authenticated', 'public._charge_med_split_decide(uuid,text)', 'execute')
   and has_function_privilege('authenticated', 'public.charges_med_read(uuid[])', 'execute')
   and not has_function_privilege('anon', 'public.charges_med_read(uuid[])', 'execute')) as portas,
  (select applied from public.gateway_asaas_migrations() where code = '4034') as na_lista,
  (select count(*) from public.gateway_asaas_migrations() where code in ('4031', '4032', '4033')) as vizinhas_mantidas;
