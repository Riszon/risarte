-- =============================================================================
-- 0448 — "Membro do PPR+ desde": trazer para o riSZon quem já era do PPR+
-- (spec docs/integracao-asaas.md, seção 30; aprovado pelo dono em 18/12/2026).
--
-- 1) DADOS. `ppr_memberships` ganha `member_since` (a data da adesão original,
--    feita fora do riSZon), `brought_reason`, `brought_by` e `brought_at`.
--    Regra do banco: `member_since` não pode ser depois do dia da ativação.
-- 2) GUARDA. Esses campos só mudam pela função `ppr_membership_mark_brought`:
--    quem grava pela API (`current_user = 'authenticated'`) é recusado
--    (BROUGHT_ONLY_BY_FUNCTION). A auditoria de alterações (`audit_capture`)
--    já guarda o de/para.
-- 3) A FUNÇÃO `ppr_membership_mark_brought(adesão, data, motivo)`:
--    * marcar (a adesão ainda não tinha a data): Gerente da unidade ou Admin
--      Master; desmarcar (data nula) ou mudar a data: só o Admin Master;
--    * motivo obrigatório; data não futura e não depois da ativação;
--    * na adesão aguardando ativação, a 1ª mensalidade é marcada como paga
--      fora (a adesão ativa só com o contrato); se o contrato já está
--      assinado, ativa na hora. Desmarcar antes de ativar desfaz a marca;
--    * mudar a data mantém quem trouxe e o motivo original;
--    * registra no histórico da adesão (`ppr_events`).
-- 4) A META "Adesões ao PPR+" (`_goal_measure_raw`, 0427) ignora a adesão
--    trazida, como já ignora a transferida. Resultados de período já fechado
--    (`goal_results`) não são recalculados.
-- 5) A 1ª MENSALIDADE (`ppr_memberships_first_fee`, 4018) não nasce na
--    assinatura do contrato da adesão trazida; a cobrança começa na geração
--    normal do mês seguinte.
-- A carência (contada de `member_since`) e as telas ficam no código.
-- Funções existentes alteradas por trecho (a âncora tem de existir: senão a
-- migração para com ANCORA_FALTANDO). Idempotente: pode rodar de novo.
-- Desfazer: docs/ppr/desfazer-0448.sql.
-- =============================================================================

-- 1) Os dados ------------------------------------------------------------------
alter table public.ppr_memberships
  add column if not exists member_since date,
  add column if not exists brought_reason text,
  add column if not exists brought_by uuid references public.profiles (id) on delete set null,
  add column if not exists brought_at timestamptz;

comment on column public.ppr_memberships.member_since is
  'Membro do PPR+ desde (adesão feita fora do riSZon). A carência conta daqui; não é venda nova. Só muda por ppr_membership_mark_brought (0448).';

alter table public.ppr_memberships drop constraint if exists ppr_memberships_member_since_check;
alter table public.ppr_memberships add constraint ppr_memberships_member_since_check
  check (member_since is null or activated_at is null
         or member_since <= (activated_at at time zone 'America/Sao_Paulo')::date);

-- 2) A guarda ------------------------------------------------------------------
create or replace function public.ppr_memberships_brought_guard()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      if new.member_since is not null or new.brought_reason is not null
         or new.brought_by is not null or new.brought_at is not null then
        raise exception 'BROUGHT_ONLY_BY_FUNCTION';
      end if;
    elsif new.member_since is distinct from old.member_since
       or new.brought_reason is distinct from old.brought_reason
       or new.brought_by is distinct from old.brought_by
       or new.brought_at is distinct from old.brought_at then
      raise exception 'BROUGHT_ONLY_BY_FUNCTION';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ppr_memberships_brought_guard on public.ppr_memberships;
create trigger ppr_memberships_brought_guard
  before insert or update on public.ppr_memberships
  for each row execute function public.ppr_memberships_brought_guard();

-- 3) A função de marcar, corrigir e desmarcar -------------------------------------
create or replace function public.ppr_membership_mark_brought(
  p_membership_id uuid,
  p_member_since date,
  p_reason text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  m public.ppr_memberships%rowtype;
  v_user uuid := (select auth.uid());
  v_admin boolean := public.is_admin_master();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_activate boolean := false;
  v_desc text;
begin
  select * into m from public.ppr_memberships where id = p_membership_id for update;
  if m.id is null then raise exception 'MEMBERSHIP_NOT_FOUND'; end if;
  if m.status = 'cancelado' then raise exception 'MEMBERSHIP_CANCELLED'; end if;
  if not (v_admin or public.has_role_in_clinic(m.clinic_id, array['unit_manager']::public.user_role[])) then
    raise exception 'NOT_ALLOWED';
  end if;
  -- Desmarcar ou mudar a data: só o Admin Master (decisão 6).
  if m.member_since is not null and not v_admin then raise exception 'ONLY_ADMIN_MASTER'; end if;
  if p_member_since is null and m.member_since is null then raise exception 'NOT_BROUGHT'; end if;
  if v_reason is null then raise exception 'REASON_REQUIRED'; end if;
  if p_member_since is not null then
    if p_member_since > v_today then raise exception 'FUTURE_DATE'; end if;
    if m.activated_at is not null
       and p_member_since > (m.activated_at at time zone 'America/Sao_Paulo')::date then
      raise exception 'AFTER_ACTIVATION';
    end if;
  end if;

  if p_member_since is not null then
    if m.status = 'aguardando_ativacao' then
      -- Ativa só com o contrato (decisão 5): a 1ª mensalidade foi paga fora.
      v_activate := m.contract_signed;
      update public.ppr_memberships set
        member_since = p_member_since,
        brought_reason = v_reason,
        brought_by = v_user,
        brought_at = now(),
        first_payment_confirmed = true,
        first_payment_at = coalesce(first_payment_at, now()),
        first_payment_by = coalesce(first_payment_by, v_user),
        status = case when v_activate then 'ativo' else status end,
        activated_at = case when v_activate then now() else activated_at end,
        updated_at = now()
      where id = m.id;
    elsif m.member_since is null then
      -- Correção depois: marcar numa adesão já ativa.
      update public.ppr_memberships set
        member_since = p_member_since,
        brought_reason = v_reason,
        brought_by = v_user,
        brought_at = now(),
        updated_at = now()
      where id = m.id;
    else
      -- Mudar a data (Admin Master): quem trouxe e o motivo original ficam;
      -- o motivo da mudança vai para o histórico.
      update public.ppr_memberships set
        member_since = p_member_since,
        updated_at = now()
      where id = m.id;
    end if;
    v_desc := case
      when m.member_since is null then
        'Já era do PPR+: membro desde ' || to_char(p_member_since, 'DD/MM/YYYY')
        || ' (adesão feita fora do riSZon; não conta como venda nova). Motivo: ' || v_reason
      else
        '"Membro desde" mudou de ' || to_char(m.member_since, 'DD/MM/YYYY') || ' para '
        || to_char(p_member_since, 'DD/MM/YYYY') || '. Motivo: ' || v_reason
      end;
    if m.status = 'aguardando_ativacao' and not m.first_payment_confirmed then
      v_desc := v_desc || '. 1ª mensalidade marcada como paga fora do riSZon.';
    end if;
  else
    -- Desmarcar (só o Admin Master): volta a ser adesão comum.
    update public.ppr_memberships set
      member_since = null,
      brought_reason = null,
      brought_by = null,
      brought_at = null,
      first_payment_confirmed = case when status = 'aguardando_ativacao' then false else first_payment_confirmed end,
      first_payment_at = case when status = 'aguardando_ativacao' then null else first_payment_at end,
      first_payment_by = case when status = 'aguardando_ativacao' then null else first_payment_by end,
      updated_at = now()
    where id = m.id;
    v_desc := '"Já era do PPR+" desmarcado (era membro desde ' || to_char(m.member_since, 'DD/MM/YYYY')
      || '); volta a contar como venda. Motivo: ' || v_reason;
  end if;

  insert into public.ppr_events (membership_id, clinic_id, event_type, description, created_by)
  values (m.id, m.clinic_id, 'membro_desde', v_desc, v_user);
  if v_activate then
    insert into public.ppr_events (membership_id, clinic_id, event_type, description, created_by)
    values (m.id, m.clinic_id, 'ativacao',
            'Plano ATIVADO (contrato assinado; já era do PPR+, 1ª mensalidade paga fora)', v_user);
  end if;
end;
$$;
revoke execute on function public.ppr_membership_mark_brought(uuid, date, text) from public, anon;
grant execute on function public.ppr_membership_mark_brought(uuid, date, text) to authenticated;

-- 4) A meta "Adesões ao PPR+" ignora a adesão trazida ------------------------------
do $do$
declare d text := pg_get_functiondef('public._goal_measure_raw'::regproc);
begin
  if position('m.member_since is null' in d) = 0 then
    if position('where m.activated_at >= v_from and m.activated_at < v_to' in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _goal_measure_raw';
    end if;
    d := replace(d, 'where m.activated_at >= v_from and m.activated_at < v_to',
      'where m.activated_at >= v_from and m.activated_at < v_to and m.member_since is null');
    execute d;
  end if;
end;
$do$;

-- 5) A 1ª mensalidade não nasce na adesão trazida ----------------------------------
do $do$
declare d text := pg_get_functiondef('public.ppr_memberships_first_fee()'::regprocedure);
begin
  if position('new.member_since is null' in d) = 0 then
    if position('and not new.first_payment_confirmed' in d) = 0 then
      raise exception 'ANCORA_FALTANDO: ppr_memberships_first_fee';
    end if;
    d := replace(d, 'and not new.first_payment_confirmed',
      'and not new.first_payment_confirmed and new.member_since is null');
    execute d;
  end if;
end;
$do$;

-- Conferência: 4 colunas · a regra · a guarda · a função · a meta · a 1ª mensalidade
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'ppr_memberships'
      and column_name in ('member_since', 'brought_reason', 'brought_by', 'brought_at')) as colunas,
  exists (select 1 from pg_constraint where conname = 'ppr_memberships_member_since_check') as regra,
  exists (select 1 from pg_trigger where tgname = 'ppr_memberships_brought_guard') as guarda,
  exists (select 1 from pg_proc where proname = 'ppr_membership_mark_brought') as funcao,
  position('m.member_since is null' in pg_get_functiondef('public._goal_measure_raw'::regproc)) > 0 as meta,
  position('new.member_since is null' in pg_get_functiondef('public.ppr_memberships_first_fee()'::regprocedure)) > 0 as primeira_mensalidade;
