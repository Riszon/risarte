-- =============================================================================
-- 4040 — ASA4B: o CARTÃO DE CRÉDITO RECORRENTE pelo Asaas (parte 1: a base e o
-- PPR+). Spec docs/integracao-asaas.md seção 29 (aprovada em 29.8; o sandbox em
-- 29.10). A Ortodontia e o plano de tratamento vêm na 4040a.
--
-- O caminho (provado no sandbox em 19/12/2026):
--   * a 1ª mensalidade do cartão recorrente sai como CARTÃO PELO LINK (o paciente
--     digita o cartão na fatura do Asaas; o cartão nunca passa pelo riSZon);
--   * paga, o riSZon lê no Asaas o TOKEN, a bandeira e os 4 últimos dígitos e
--     guarda o token no COFRE (Vault), como a chave de API da unidade;
--   * as seguintes nascem no DIA DO VENCIMENTO como cobrança de cartão pendente
--     e são pagas com o token (`payWithCreditCard`, sem IP); recusada, a MESMA
--     cobrança é tentada de novo nos dias 2, 4 e 6; esgotado, a cobrança do
--     cartão é cancelada, sai um Pix avulso e a próxima volta pelo link
--     ("trocar o cartão").
--
-- 1) DADOS: `gateway_card_tokens` (o token no cofre), as tentativas na
--    cobrança, a chave da unidade ("Cartão recorrente a partir de…"), o item
--    "Tokenização liberada" na conta, e na adesão: desde quando o cartão é
--    cobrado pelo Asaas, o pedido de trocar o cartão e o Pix de recurso.
-- 2) A CHAVE E A TOKENIZAÇÃO: `gateway_declare_tokenization` (Admin Master),
--    `card_switch_set` (Gerente ou Admin Master; exige a tokenização marcada).
-- 3) QUEM JÁ TEM CARTÃO RECORRENTE (cobrado por fora): só entra com a
--    confirmação "Cancelei a cobrança recorrente fora do riSZon"
--    (`ppr_card_confirm_outside`). A adesão NOVA, com a chave ligada, entra
--    sozinha (gatilho).
-- 4) A MENSALIDADE: `_ppr_fee_billing_card` decide o meio de cada mensalidade
--    (o cartão pelo link, o cartão com token só no vencimento, o Pix de
--    recurso); `_ppr_fees_due` e `_ppr_fee_info` alterados por âncora.
-- 5) O TOKEN: `_card_charge_attach`, `_card_token_read` (só o servidor),
--    `_card_attempt_record` (as tentativas e o recurso), `_card_token_store`
--    (guarda, troca, "o cartão não ficou guardado", tokenização não liberada),
--    `_card_capture_pending` (a varredura), o fim do token (gatilho).
-- 6) A TELA: `ppr_card_status` e `ppr_card_relink` ("mandar o link para trocar").
-- 7) A lista da Central ganha a linha da 4040.
-- Funções existentes alteradas por trecho (ANCORA_FALTANDO se a âncora sumir).
-- Idempotente. Desfazer: docs/asaas/desfazer-4040.sql.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Os dados
-- -----------------------------------------------------------------------------
create table if not exists public.gateway_card_tokens (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id),
  account_id uuid not null references public.gateway_accounts (id),
  source_type text not null check (source_type in ('ppr_membership')),
  source_id uuid not null,
  token_secret_id uuid not null,
  brand text,
  last4 text check (last4 is null or last4 ~ '^[0-9]{4}$'),
  status text not null default 'ativo' check (status in ('ativo', 'substituido', 'desativado')),
  captured_charge_id uuid references public.charges (id),
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_reason text
);
create unique index if not exists gateway_card_tokens_one_active
  on public.gateway_card_tokens (source_type, source_id) where status = 'ativo';
alter table public.gateway_card_tokens enable row level security;
revoke all on public.gateway_card_tokens from anon, authenticated;
comment on table public.gateway_card_tokens is
  'Cartão recorrente (4040): o token do cartão fica no cofre (token_secret_id); aqui só a bandeira e os 4 últimos dígitos. Leitura pelas funções.';

alter table public.charges
  add column if not exists card_token_id uuid references public.gateway_card_tokens (id),
  add column if not exists card_attempts integer not null default 0,
  add column if not exists card_next_attempt date,
  add column if not exists card_last_error text,
  add column if not exists card_capture_checked_at timestamptz;

alter table public.gateway_auto_charge_units
  add column if not exists card_enabled_from date,
  add column if not exists card_confirmed_by uuid references public.profiles (id),
  add column if not exists card_confirmed_at timestamptz;

alter table public.gateway_accounts
  add column if not exists tokenization_declared_at timestamptz,
  add column if not exists tokenization_declared_by uuid references public.profiles (id);

alter table public.ppr_memberships
  add column if not exists card_asaas_since timestamptz,
  add column if not exists card_outside_cancelled_by uuid references public.profiles (id),
  add column if not exists card_relink boolean not null default false;

alter table public.ppr_charges
  add column if not exists card_fallback_pix boolean not null default false;

-- -----------------------------------------------------------------------------
-- 2) A tokenização e a chave da unidade
-- -----------------------------------------------------------------------------
-- O cartão recorrente vale na unidade a partir desta data (null = desligado).
create or replace function public._card_unit_from(p_clinic_id uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select u.card_enabled_from
    from public.gateway_auto_charge_units u
    join public.gateway_accounts g on g.id = public._gateway_account_of(u.clinic_id)
   where u.clinic_id = p_clinic_id
     and g.tokenization_declared_at is not null
     and public._fees_unit_from(u.clinic_id) is not null;
$$;
revoke execute on function public._card_unit_from(uuid) from public, anon, authenticated;

-- "Tokenização liberada": o Admin Master marca quando o Asaas liberar a conta.
create or replace function public.gateway_declare_tokenization(p_account_id uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := (select auth.uid()); v_clinic uuid;
begin
  if not public.is_admin_master() then raise exception 'NOT_ALLOWED'; end if;
  select clinic_id into v_clinic from public.gateway_accounts where id = p_account_id;
  if v_clinic is null then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  update public.gateway_accounts set
    tokenization_declared_at = case when p_on then now() end,
    tokenization_declared_by = case when p_on then v_user end
  where id = p_account_id;
  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values (v_user, v_clinic, 'update', 'gateway_tokenization', p_account_id::text, jsonb_build_object('liberada', p_on));
end;
$$;
revoke execute on function public.gateway_declare_tokenization(uuid, boolean) from public, anon, authenticated;
grant execute on function public.gateway_declare_tokenization(uuid, boolean) to authenticated;

-- "Cartão recorrente a partir de…" (Gerente ou Admin Master).
create or replace function public.card_switch_set(p_clinic_id uuid, p_from date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := (select auth.uid());
begin
  if not public._is_manager_or_admin(p_clinic_id) then raise exception 'NOT_ALLOWED'; end if;
  if p_from is not null then
    if p_from < public.today_br() then raise exception 'DATE_IN_PAST'; end if;
    if public._fees_unit_from(p_clinic_id) is null then raise exception 'FEES_OFF'; end if;
    if not exists (select 1 from public.gateway_accounts g
                    where g.id = public._gateway_account_of(p_clinic_id) and g.tokenization_declared_at is not null) then
      raise exception 'TOKENIZATION_NOT_DECLARED';
    end if;
  end if;
  insert into public.gateway_auto_charge_units (clinic_id, enabled, card_enabled_from, card_confirmed_by, card_confirmed_at, changed_at, changed_by)
  values (p_clinic_id, false, p_from, case when p_from is not null then v_user end, case when p_from is not null then now() end, now(), v_user)
  on conflict (clinic_id) do update set
    card_enabled_from = excluded.card_enabled_from,
    card_confirmed_by = excluded.card_confirmed_by,
    card_confirmed_at = excluded.card_confirmed_at,
    changed_at = now(), changed_by = v_user;
  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values (v_user, p_clinic_id, 'update', 'card_switch', p_clinic_id::text, jsonb_build_object('a_partir_de', p_from));
end;
$$;
revoke execute on function public.card_switch_set(uuid, date) from public, anon, authenticated;
grant execute on function public.card_switch_set(uuid, date) to authenticated;

-- A situação na tela da unidade (Gerente ou Admin Master).
create or replace function public.card_switch_state(p_clinic_id uuid)
returns table (account_id uuid, tokenization boolean, tokenization_at timestamptz, fees_from date, card_from date, outside integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public._is_manager_or_admin(p_clinic_id) then raise exception 'NOT_ALLOWED'; end if;
  return query
    select g.id, g.tokenization_declared_at is not null, g.tokenization_declared_at,
           public._fees_unit_from(p_clinic_id),
           (select u.card_enabled_from from public.gateway_auto_charge_units u where u.clinic_id = p_clinic_id),
           (select count(*)::integer from public.ppr_memberships m
             where m.clinic_id = p_clinic_id and m.payment_method = 'credito_recorrente'
               and m.status <> 'cancelado' and m.card_asaas_since is null)
      from (select 1) x
      left join public.gateway_accounts g on g.id = public._gateway_account_of(p_clinic_id);
end;
$$;
revoke execute on function public.card_switch_state(uuid) from public, anon;
grant execute on function public.card_switch_state(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) Quem entra: a adesão nova sozinha; a que já existia, com a confirmação
-- -----------------------------------------------------------------------------
create or replace function public.ppr_memberships_card_entry()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.payment_method = 'credito_recorrente' and new.card_asaas_since is null
     and public._card_unit_from(new.clinic_id) is not null then
    new.card_asaas_since := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.ppr_memberships_card_entry() from public, anon, authenticated;
drop trigger if exists ppr_memberships_card_entry on public.ppr_memberships;
create trigger ppr_memberships_card_entry
  before insert on public.ppr_memberships
  for each row execute function public.ppr_memberships_card_entry();

-- "Cancelei a cobrança recorrente fora do riSZon" (para cada uma ou todas).
create or replace function public.ppr_card_confirm_outside(p_membership_ids uuid[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  m record;
  v_n integer := 0;
begin
  for m in select * from public.ppr_memberships where id = any (coalesce(p_membership_ids, '{}')) loop
    if not public._is_manager_or_admin(m.clinic_id) then raise exception 'NOT_ALLOWED'; end if;
    if m.payment_method <> 'credito_recorrente' or m.status = 'cancelado' then continue; end if;
    if m.card_asaas_since is not null then continue; end if;
    if public._card_unit_from(m.clinic_id) is null then raise exception 'CARD_SWITCH_OFF'; end if;
    update public.ppr_memberships set card_asaas_since = now(), card_outside_cancelled_by = v_user, updated_at = now()
     where id = m.id;
    insert into public.ppr_events (membership_id, clinic_id, event_type, description, created_by)
    values (m.id, m.clinic_id, 'cartao_recorrente',
            'Cartão recorrente passa a ser cobrado pelo Asaas: a unidade confirmou que cancelou a cobrança recorrente fora do riSZon. A próxima mensalidade sai pelo link (o cliente digita o cartão uma vez).', v_user);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke execute on function public.ppr_card_confirm_outside(uuid[]) from public, anon, authenticated;
grant execute on function public.ppr_card_confirm_outside(uuid[]) to authenticated;

-- A lista da Central: quem tem cartão recorrente e ainda é cobrado por fora.
create or replace function public.ppr_card_outside_list(p_clinic_id uuid)
returns table (membership_id uuid, holder_name text, plan_name text, monthly_cents integer, billing_day integer, status text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public._is_manager_or_admin(p_clinic_id) then raise exception 'NOT_ALLOWED'; end if;
  return query
    select m.id, cl.full_name::text, p.name::text, m.monthly_cents::integer, m.billing_day::integer, m.status::text
      from public.ppr_memberships m
      join public.clients cl on cl.id = m.holder_client_id
      join public.ppr_plans p on p.id = m.plan_id
     where m.clinic_id = p_clinic_id and m.payment_method = 'credito_recorrente'
       and m.status <> 'cancelado' and m.card_asaas_since is null
     order by cl.full_name;
end;
$$;
revoke execute on function public.ppr_card_outside_list(uuid) from public, anon, authenticated;
grant execute on function public.ppr_card_outside_list(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4) A mensalidade: o meio de cada uma
-- -----------------------------------------------------------------------------
-- 'link' (a 1ª, ou depois de "trocar o cartão"), 'token', ou null (fora do Asaas).
create or replace function public._ppr_card_mode(p_membership_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select case
           when m.payment_method <> 'credito_recorrente' or m.card_asaas_since is null
                or public._card_unit_from(m.clinic_id) is null then null
           when m.card_relink or not exists (select 1 from public.gateway_card_tokens t
                                              where t.source_type = 'ppr_membership' and t.source_id = m.id and t.status = 'ativo')
             then 'link'
           else 'token'
         end
    from public.ppr_memberships m where m.id = p_membership_id;
$$;
revoke execute on function public._ppr_card_mode(uuid) from public, anon, authenticated;

create or replace function public._ppr_fee_billing_card(p_ppr_charge_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select case
           when pc.card_fallback_pix then 'PIX'
           when public._ppr_fee_billing(m.payment_method) is not null then public._ppr_fee_billing(m.payment_method)
           when public._card_unit_from(pc.clinic_id) is null or pc.due_date < public._card_unit_from(pc.clinic_id) then null
           when public._ppr_card_mode(m.id) = 'link' then 'CREDIT_CARD'
           -- com o token, a cobrança só nasce no dia do vencimento (é cobrada na criação: 29.10 B)
           when public._ppr_card_mode(m.id) = 'token' and pc.due_date <= public.today_br() then 'CREDIT_CARD'
         end
    from public.ppr_charges pc
    join public.ppr_memberships m on m.id = pc.membership_id
   where pc.id = p_ppr_charge_id;
$$;
revoke execute on function public._ppr_fee_billing_card(uuid) from public, anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public._ppr_fees_due(uuid, integer)'::regprocedure); orig text;
begin
  orig := d;
  if position('_ppr_fee_billing_card' in d) = 0 then
    if position('select pc.id, pc.clinic_id, public._ppr_fee_billing(m.payment_method), pc.due_date' in d) = 0
       or position('and public._ppr_fee_billing(m.payment_method) is not null' in d) = 0
       or position('and pc.due_date >= public.today_br()' in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _ppr_fees_due';
    end if;
    d := replace(d, 'select pc.id, pc.clinic_id, public._ppr_fee_billing(m.payment_method), pc.due_date',
                    'select pc.id, pc.clinic_id, public._ppr_fee_billing_card(pc.id), pc.due_date');
    d := replace(d, 'and public._ppr_fee_billing(m.payment_method) is not null',
                    'and public._ppr_fee_billing_card(pc.id) is not null');
    -- 4040: o Pix de recurso do cartão sai mesmo depois do vencimento.
    d := replace(d, 'and pc.due_date >= public.today_br()',
                    'and (pc.due_date >= public.today_br() or pc.card_fallback_pix)');
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- A geração do mês e a 1ª mensalidade na assinatura passam a incluir o cartão
-- recorrente pelo Asaas (só a partir da data da chave do cartão: mensalidade sem
-- cobrança viraria atraso).
do $do$
declare d text := pg_get_functiondef('public._ppr_generate_run()'::regprocedure); orig text;
begin
  orig := d;
  if position('_ppr_card_mode' in d) = 0 then
    if position('and public._ppr_fee_billing(m.payment_method) is not null' in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _ppr_generate_run';
    end if;
    d := replace(d, 'and public._ppr_fee_billing(m.payment_method) is not null',
      'and (public._ppr_fee_billing(m.payment_method) is not null or (public._ppr_card_mode(m.id) is not null and (v_mes + (coalesce(m.billing_day, 10) - 1))::date >= public._card_unit_from(m.clinic_id)))');
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public.ppr_memberships_first_fee()'::regprocedure); orig text;
begin
  orig := d;
  if position('_ppr_card_mode' in d) = 0 then
    if position('and public._ppr_fee_billing(new.payment_method) is not null' in d) = 0 then
      raise exception 'ANCORA_FALTANDO: ppr_memberships_first_fee';
    end if;
    d := replace(d, 'and public._ppr_fee_billing(new.payment_method) is not null',
      'and (public._ppr_fee_billing(new.payment_method) is not null or public._ppr_card_mode(new.id) is not null)');
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- O Pix de recurso vence 2 dias depois de emitido (o vencimento do mês já passou).
do $do$
declare d text := pg_get_functiondef('public._ppr_fee_info(uuid)'::regprocedure); orig text;
begin
  orig := d;
  if position('card_fallback_pix' in d) = 0 then
    if position('pc.amount_cents::bigint, 0::bigint, pc.due_date,' in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _ppr_fee_info';
    end if;
    d := replace(d, 'pc.amount_cents::bigint, 0::bigint, pc.due_date,',
      'pc.amount_cents::bigint, 0::bigint, case when pc.card_fallback_pix and pc.due_date < public.today_br() + 2 then public.today_br() + 2 else pc.due_date end,');
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- -----------------------------------------------------------------------------
-- 5) O token
-- -----------------------------------------------------------------------------
-- A cobrança recém-preparada é do cartão com token? Liga o token e marca a 1ª tentativa.
create or replace function public._card_charge_attach(p_charge_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare c public.charges%rowtype; v_token uuid;
begin
  select * into c from public.charges where id = p_charge_id;
  if c.id is null or c.source_type <> 'ppr_charge' or c.billing_type <> 'CREDIT_CARD' then return false; end if;
  select t.id into v_token
    from public.ppr_charges pc
    join public.ppr_memberships m on m.id = pc.membership_id
    join public.gateway_card_tokens t on t.source_type = 'ppr_membership' and t.source_id = m.id and t.status = 'ativo'
   where pc.id = c.source_id and public._ppr_card_mode(m.id) = 'token'
     and t.account_id = c.gateway_account_id;
  if v_token is null then return false; end if;
  update public.charges set card_token_id = v_token, card_next_attempt = public.today_br() where id = c.id;
  return true;
end;
$$;
revoke execute on function public._card_charge_attach(uuid) from public, anon, authenticated;

-- O token, só para o servidor (nunca para a tela).
create or replace function public._card_token_read(p_charge_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select s.decrypted_secret
    from public.charges c
    join public.gateway_card_tokens t on t.id = c.card_token_id and t.status = 'ativo'
    join vault.decrypted_secrets s on s.id = t.token_secret_id
   where c.id = p_charge_id;
$$;
revoke execute on function public._card_token_read(uuid) from public, anon, authenticated;

-- As cobranças do cartão a tentar hoje (a 1ª no vencimento; as novas nos dias 2, 4 e 6).
create or replace function public._card_attempts_due(p_limit integer)
returns table (charge_id uuid, gateway_account_id uuid, asaas_payment_id text, attempt integer)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.gateway_account_id, c.asaas_payment_id, c.card_attempts + 1
    from public.charges c
   where c.card_token_id is not null
     and c.status in ('emitida', 'vencida')
     and c.asaas_payment_id is not null
     and c.card_next_attempt is not null and c.card_next_attempt <= public.today_br()
   order by c.card_next_attempt
   limit greatest(1, coalesce(p_limit, 200));
$$;
revoke execute on function public._card_attempts_due(integer) from public, anon, authenticated;

-- A recepção e o gerente da unidade (os avisos do cartão recorrente).
create or replace function public._card_notice_users(p_clinic_id uuid)
returns uuid[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct u.user_id), '{}')
    from public.user_clinic_roles u
   where u.clinic_id = p_clinic_id and u.role in ('unit_manager', 'receptionist');
$$;
revoke execute on function public._card_notice_users(uuid) from public, anon, authenticated;

-- O resultado de cada tentativa. Devolve 'paga', 'nova_tentativa' ou 'esgotado'.
create or replace function public._card_attempt_record(p_charge_id uuid, p_ok boolean, p_error text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  c public.charges%rowtype;
  v_n integer;
  v_pc public.ppr_charges%rowtype;
  v_m public.ppr_memberships%rowtype;
  v_holder text;
begin
  select * into c from public.charges where id = p_charge_id for update;
  if c.id is null or c.card_token_id is null then return 'sem_efeito'; end if;
  v_n := c.card_attempts + 1;
  if p_ok then
    update public.charges set card_attempts = v_n, card_next_attempt = null, card_last_error = null where id = c.id;
    return 'paga';
  end if;
  if v_n < 4 then
    -- 1ª no vencimento; as novas nos dias 2, 4 e 6 depois dele (29.2 item 5)
    update public.charges set card_attempts = v_n,
           card_next_attempt = greatest(public.today_br() + 1, c.due_date + (v_n * 2)),
           card_last_error = left(coalesce(p_error, 'recusado'), 300)
     where id = c.id;
    return 'nova_tentativa';
  end if;
  update public.charges set card_attempts = v_n, card_next_attempt = null,
         card_last_error = left(coalesce(p_error, 'recusado'), 300)
   where id = c.id;
  -- Esgotado: o Pix de recurso desta mensalidade e o link na próxima ("trocar o cartão").
  if c.source_type = 'ppr_charge' then
    select * into v_pc from public.ppr_charges where id = c.source_id;
    update public.ppr_charges set card_fallback_pix = true where id = v_pc.id;
    select * into v_m from public.ppr_memberships where id = v_pc.membership_id;
    update public.ppr_memberships set card_relink = true, updated_at = now() where id = v_m.id;
    select full_name into v_holder from public.clients where id = v_m.holder_client_id;
    insert into public.ppr_events (membership_id, clinic_id, event_type, description, created_by)
    values (v_m.id, v_m.clinic_id, 'cartao_recorrente',
            'Cartão recusado 4 vezes na mensalidade ' || to_char(v_pc.reference_month, 'MM/YYYY') ||
            ': sai um Pix avulso pelo link, e a próxima mensalidade sai pelo link do cartão (para trocar o cartão).', null);
    perform public._notify_users('cartao_recorrente_esgotado', c.id::text, public._card_notice_users(c.clinic_id), c.clinic_id,
      'Cartão recorrente recusado: Pix enviado',
      'O cartão de ' || coalesce(v_holder, 'um cliente') || ' foi recusado no vencimento e nas 3 novas tentativas (' ||
      public.brl(coalesce(c.value_cents, 0)) || '). O riSZon cancelou a cobrança do cartão e manda um Pix pelo link. ' ||
      'A próxima mensalidade sai pelo link do cartão, para o cliente trocar o cartão. Vale avisar o cliente.',
      '/ppr/adesoes/' || v_m.id::text);
  end if;
  return 'esgotado';
end;
$$;
revoke execute on function public._card_attempt_record(uuid, boolean, text) from public, anon, authenticated;

-- As cobranças de cartão pagas que esperam a leitura do token.
create or replace function public._card_capture_pending(p_limit integer)
returns table (charge_id uuid, gateway_account_id uuid, asaas_payment_id text)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.gateway_account_id, c.asaas_payment_id
    from public.charges c
    join public.ppr_charges pc on pc.id = c.source_id
    join public.ppr_memberships m on m.id = pc.membership_id
   where c.source_type = 'ppr_charge' and c.billing_type = 'CREDIT_CARD'
     and c.card_token_id is null and c.card_capture_checked_at is null
     and c.status in ('paga', 'liquidada') and c.asaas_payment_id is not null
     and m.payment_method = 'credito_recorrente' and m.card_asaas_since is not null and m.status <> 'cancelado'
   order by c.paid_on nulls last
   limit greatest(1, coalesce(p_limit, 50));
$$;
revoke execute on function public._card_capture_pending(integer) from public, anon, authenticated;

-- Guarda o token lido no Asaas (ou registra que ele não veio).
-- Devolve 'guardado', 'trocado', 'sem_token', 'debito' ou 'sem_efeito'.
create or replace function public._card_token_store(p_charge_id uuid, p_token text, p_brand text, p_last4 text, p_paid_billing_type text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  c public.charges%rowtype;
  v_pc public.ppr_charges%rowtype;
  v_m public.ppr_memberships%rowtype;
  v_old public.gateway_card_tokens%rowtype;
  v_secret uuid;
  v_new uuid;
  v_holder text;
  v_motivo text;
  v_admins uuid[];
begin
  select * into c from public.charges where id = p_charge_id for update;
  if c.id is null or c.source_type <> 'ppr_charge' or c.card_capture_checked_at is not null then return 'sem_efeito'; end if;
  select * into v_pc from public.ppr_charges where id = c.source_id;
  select * into v_m from public.ppr_memberships where id = v_pc.membership_id;
  if v_m.payment_method <> 'credito_recorrente' or v_m.card_asaas_since is null or v_m.status = 'cancelado' then
    update public.charges set card_capture_checked_at = now() where id = c.id;
    return 'sem_efeito';
  end if;
  update public.charges set card_capture_checked_at = now() where id = c.id;
  select full_name into v_holder from public.clients where id = v_m.holder_client_id;

  if nullif(btrim(coalesce(p_token, '')), '') is null or coalesce(p_paid_billing_type, '') = 'DEBIT_CARD' then
    v_motivo := case when coalesce(p_paid_billing_type, '') = 'DEBIT_CARD'
                     then 'foi pago no cartão de débito, que não fica guardado'
                     else 'o Asaas não devolveu o código do cartão' end;
    update public.ppr_memberships set card_relink = true, updated_at = now() where id = v_m.id;
    insert into public.ppr_events (membership_id, clinic_id, event_type, description, created_by)
    values (v_m.id, v_m.clinic_id, 'cartao_recorrente',
            'O cartão não ficou guardado (' || v_motivo || '). A próxima mensalidade sai pelo link de novo.', null);
    perform public._notify_users('cartao_nao_guardado', c.id::text, public._card_notice_users(c.clinic_id), c.clinic_id,
      'Cartão recorrente: o cartão não ficou guardado',
      'A mensalidade de ' || coalesce(v_holder, 'um cliente') || ' foi paga, mas o cartão não ficou guardado (' || v_motivo ||
      '). A próxima mensalidade sai pelo link de novo; vale avisar o cliente para pagar no cartão de crédito.',
      '/ppr/adesoes/' || v_m.id::text);
    -- Sem token e nenhum token nesta conta ainda: a tokenização não está liberada (29.2 item 2).
    if coalesce(p_paid_billing_type, '') <> 'DEBIT_CARD'
       and not exists (select 1 from public.gateway_card_tokens t where t.account_id = c.gateway_account_id) then
      update public.gateway_accounts set tokenization_declared_at = null, tokenization_declared_by = null
       where id = c.gateway_account_id and tokenization_declared_at is not null;
      if found then
        select coalesce(array_agg(p.id), '{}') into v_admins from public.profiles p where p.is_admin_master and p.is_active;
        perform public._notify_users('tokenizacao_nao_liberada', c.gateway_account_id::text, v_admins, c.clinic_id,
          'A tokenização não está liberada nesta conta do Asaas',
          'O 1º cartão recorrente pago na unidade não devolveu o código do cartão. O riSZon desmarcou "Tokenização liberada" na Central; '
          || 'as mensalidades no cartão recorrente seguem pelo link. Peça ao Asaas a liberação e marque de novo.',
          '/central');
      end if;
    end if;
    return case when coalesce(p_paid_billing_type, '') = 'DEBIT_CARD' then 'debito' else 'sem_token' end;
  end if;

  select * into v_old from public.gateway_card_tokens
   where source_type = 'ppr_membership' and source_id = v_m.id and status = 'ativo' for update;
  v_secret := vault.create_secret(p_token, 'card_token_' || replace(gen_random_uuid()::text, '-', ''),
                                  'Cartão recorrente (4040): token do Asaas');
  if v_old.id is not null then
    update public.gateway_card_tokens set status = 'substituido', ended_at = now(), ended_reason = 'trocado pelo cliente'
     where id = v_old.id;
  end if;
  insert into public.gateway_card_tokens (clinic_id, account_id, source_type, source_id, token_secret_id, brand, last4, captured_charge_id)
  values (c.clinic_id, c.gateway_account_id, 'ppr_membership', v_m.id, v_secret,
          nullif(left(btrim(coalesce(p_brand, '')), 30), ''),
          case when coalesce(p_last4, '') ~ '^[0-9]{4}$' then p_last4 end, c.id)
  returning id into v_new;
  update public.ppr_memberships set card_relink = false, updated_at = now() where id = v_m.id;
  -- O token não fica no registro dos avisos do Asaas (só no cofre).
  update public.gateway_webhook_events e
     set payload = e.payload #- '{payment,creditCard,creditCardToken}'
   where e.payload #>> '{payment,id}' = c.asaas_payment_id
     and e.payload #>> '{payment,creditCard,creditCardToken}' is not null;
  insert into public.ppr_events (membership_id, clinic_id, event_type, description, created_by)
  values (v_m.id, v_m.clinic_id, 'cartao_recorrente',
          case when v_old.id is null then 'Cartão guardado: ' else 'Cartão trocado: ' end ||
          coalesce(nullif(btrim(coalesce(p_brand, '')), ''), 'cartão') || ' final ' || coalesce(p_last4, '----') ||
          '. As próximas mensalidades são cobradas nele no dia do vencimento.', null);
  if v_old.id is not null then
    perform public._notify_users('cartao_trocado', v_new::text, public._card_notice_users(c.clinic_id), c.clinic_id,
      'Cartão recorrente trocado',
      coalesce(v_holder, 'O cliente') || ' trocou o cartão do PPR+: agora ' ||
      coalesce(nullif(btrim(coalesce(p_brand, '')), ''), 'cartão') || ' final ' || coalesce(p_last4, '----') || '.',
      '/ppr/adesoes/' || v_m.id::text);
  end if;
  return case when v_old.id is null then 'guardado' else 'trocado' end;
end;
$$;
revoke execute on function public._card_token_store(uuid, text, text, text, text) from public, anon, authenticated;

-- O fim do token: adesão cancelada ou que saiu do cartão recorrente (29.2 item 8).
-- Suspensa: o token fica.
create or replace function public.ppr_memberships_card_end()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (new.status = 'cancelado' and old.status is distinct from 'cancelado')
     or (new.payment_method <> 'credito_recorrente' and old.payment_method = 'credito_recorrente') then
    update public.gateway_card_tokens set status = 'desativado', ended_at = now(),
           ended_reason = case when new.status = 'cancelado' then 'adesão cancelada' else 'saiu do cartão recorrente' end
     where source_type = 'ppr_membership' and source_id = new.id and status = 'ativo';
  end if;
  return null;
end;
$$;
revoke execute on function public.ppr_memberships_card_end() from public, anon, authenticated;
drop trigger if exists ppr_memberships_card_end on public.ppr_memberships;
create trigger ppr_memberships_card_end
  after update of status, payment_method on public.ppr_memberships
  for each row execute function public.ppr_memberships_card_end();

-- -----------------------------------------------------------------------------
-- 6) A tela da adesão
-- -----------------------------------------------------------------------------
create or replace function public.ppr_card_status(p_membership_id uuid)
returns table (
  mode text, unit_from date, tokenization boolean, entered_at timestamptz, relink boolean,
  brand text, last4 text, saved_at timestamptz,
  open_attempts integer, next_attempt date, last_error text
)
language plpgsql stable security definer set search_path = ''
as $$
declare m public.ppr_memberships%rowtype;
begin
  select * into m from public.ppr_memberships where id = p_membership_id;
  if m.id is null then raise exception 'MEMBERSHIP_NOT_FOUND'; end if;
  if not (public.is_admin_master() or public.is_network_viewer()
          or m.clinic_id in (select public.user_full_access_clinic_ids())
          or public.has_role_in_clinic(m.clinic_id, array['unit_manager', 'franchisee', 'receptionist', 'clinical_coordinator',
                                                          'dentist', 'planner_dentist', 'tsb', 'asb']::public.user_role[])) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
    select public._ppr_card_mode(m.id),
           (select u.card_enabled_from from public.gateway_auto_charge_units u where u.clinic_id = m.clinic_id),
           exists (select 1 from public.gateway_accounts g
                    where g.id = public._gateway_account_of(m.clinic_id) and g.tokenization_declared_at is not null),
           m.card_asaas_since, m.card_relink,
           t.brand, t.last4, t.created_at,
           ch.card_attempts, ch.card_next_attempt, ch.card_last_error
      from (select 1) x
      left join public.gateway_card_tokens t
        on t.source_type = 'ppr_membership' and t.source_id = m.id and t.status = 'ativo'
      left join lateral (
        select c.card_attempts, c.card_next_attempt, c.card_last_error
          from public.charges c
          join public.ppr_charges pc on pc.id = c.source_id and pc.membership_id = m.id
         where c.source_type = 'ppr_charge' and c.card_token_id is not null and c.status in ('emitida', 'vencida')
         order by c.due_date desc limit 1) ch on true;
end;
$$;
revoke execute on function public.ppr_card_status(uuid) from public, anon;
grant execute on function public.ppr_card_status(uuid) to authenticated;

-- "Mandar o link para trocar o cartão": a próxima mensalidade sai pelo link.
create or replace function public.ppr_card_relink(p_membership_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.ppr_memberships%rowtype; v_user uuid := (select auth.uid());
begin
  select * into m from public.ppr_memberships where id = p_membership_id;
  if m.id is null then raise exception 'MEMBERSHIP_NOT_FOUND'; end if;
  if not (public.is_admin_master()
          or public.has_role_in_clinic(m.clinic_id, array['unit_manager', 'receptionist', 'clinical_coordinator']::public.user_role[])) then
    raise exception 'NOT_ALLOWED';
  end if;
  if public._ppr_card_mode(m.id) is null then raise exception 'NOT_CARD_VIA_ASAAS'; end if;
  update public.ppr_memberships set card_relink = true, updated_at = now() where id = m.id;
  insert into public.ppr_events (membership_id, clinic_id, event_type, description, created_by)
  values (m.id, m.clinic_id, 'cartao_recorrente',
          'Pedido para trocar o cartão: a próxima mensalidade sai pelo link do cartão; paga, o cartão novo substitui o antigo.', v_user);
end;
$$;
revoke execute on function public.ppr_card_relink(uuid) from public, anon;
grant execute on function public.ppr_card_relink(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) A lista da Central (uma linha a mais, por âncora, logo depois da 4035)
-- -----------------------------------------------------------------------------
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure); orig text;
begin
  orig := d;
  if position($n$('4040',$n$ in d) = 0 then
    if position($v$('4035', 'O CAEPF do Empresarial no Asaas', 'fn', '_cnpj_ok', 41)$v$ in d) = 0 then
      raise notice '4040: a lista da Central não tem a linha da 4035; a 4040 não entrou na lista';
    else
      d := replace(d,
        $v$('4035', 'O CAEPF do Empresarial no Asaas', 'fn', '_cnpj_ok', 41)$v$,
        $v$('4035', 'O CAEPF do Empresarial no Asaas', 'fn', '_cnpj_ok', 41),$v$ || chr(10) ||
        $n$    ('4040', 'O cartão recorrente (PPR+)', 'table', 'gateway_card_tokens', 46)$n$);
    end if;
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- Conferência (esperado: 1 · 5 · 3 · 2 · 3 · 1 · 15 · true · true · true · true · 0 · true)
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'gateway_card_tokens') as tabela,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'charges'
     and column_name in ('card_token_id', 'card_attempts', 'card_next_attempt', 'card_last_error', 'card_capture_checked_at')) as colunas_cobranca,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'gateway_auto_charge_units'
     and column_name in ('card_enabled_from', 'card_confirmed_by', 'card_confirmed_at')) as colunas_chave,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'gateway_accounts'
     and column_name in ('tokenization_declared_at', 'tokenization_declared_by')) as colunas_conta,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'ppr_memberships'
     and column_name in ('card_asaas_since', 'card_outside_cancelled_by', 'card_relink')) as colunas_adesao,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'ppr_charges'
     and column_name = 'card_fallback_pix') as coluna_mensalidade,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in (
     '_card_unit_from', 'gateway_declare_tokenization', 'card_switch_set', 'ppr_card_confirm_outside', 'ppr_card_outside_list',
     '_ppr_card_mode', '_ppr_fee_billing_card', 'card_switch_state', '_card_charge_attach', '_card_token_read', '_card_attempts_due',
     '_card_attempt_record', '_card_token_store', 'ppr_card_status', 'ppr_card_relink')) as funcoes,
  position('_ppr_fee_billing_card' in pg_get_functiondef('public._ppr_fees_due(uuid, integer)'::regprocedure)) > 0 as mensalidade_le_o_cartao,
  position('card_fallback_pix' in pg_get_functiondef('public._ppr_fee_info(uuid)'::regprocedure)) > 0 as pix_de_recurso,
  position('_ppr_card_mode' in pg_get_functiondef('public._ppr_generate_run()'::regprocedure)) > 0
    and position('_ppr_card_mode' in pg_get_functiondef('public.ppr_memberships_first_fee()'::regprocedure)) > 0 as geracao_inclui_o_cartao,
  position($n$('4040',$n$ in pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure)) > 0 as na_lista,
  (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('_card_token_read', '_card_token_store', '_card_attempt_record', '_card_charge_attach')
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))) as portas_internas_abertas,
  (select relrowsecurity from pg_class where oid = 'public.gateway_card_tokens'::regclass) as tabela_fechada;
