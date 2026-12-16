-- =============================================================================
-- 5002 — DOCUMENTOS, DOC2: validade e alertas
-- -----------------------------------------------------------------------------
-- Plano: docs/documentos/DOC2-PLANO.md (E1–E7, aprovadas em 15/12/2026).
--
--   * situações novas no checklist: em dia, a vencer, em renovação, em
--     conferência e devolvido (as de antes continuam);
--   * conferência pela franqueadora nos tipos de peso 5 (decisão 6). Enquanto
--     a versão nova espera, VALE A ANTERIOR (E1). A versão continua imutável:
--     a decisão mora em `doc_version_reviews`;
--   * protocolo de renovação (`doc_renewals`): para os avisos; caduca em 90
--     dias (E4, decisão 8);
--   * responsável por documento (`doc_assignees`, E6);
--   * rotina diária `doc_daily_run` às 8h de Brasília (E5): um aviso por fato
--     (`doc_notices`), só para quem vê o módulo (E3);
--   * calendário de vencimentos (`doc_upcoming`);
--   * catálogo: 8 tipos novos, FRA-13 separado (FRA-15), antecedência por tipo
--     (E7) e o RAD-12 só para raio X extraoral (RDC 1.002/2025, art. 16).
--
-- Idempotente: pode rodar duas vezes.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) QUEM PODE — a mesma conta, agora para QUALQUER pessoa
-- -----------------------------------------------------------------------------
-- A rotina diária roda sem usuário logado e precisa saber se o Gerente X vê o
-- módulo na unidade Y. Em vez de uma segunda conta, a da 5001 passa a ser
-- escrita por pessoa, e as funções de antes viram atalhos para "quem chama".
-- A janela `user_clinic_roles` (0277/0414) esconde só de QUEM CHAMA; aqui a
-- mesma regra é aplicada à pessoa pedida: função vencida e função fechada
-- (system_closed_clinics) não contam.
create or replace function public._doc_user_clinic_ids(p_user uuid, p_capability text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_user is null or p_capability is null then
    return;
  end if;

  if exists (select 1 from public.profiles p
              where p.id = p_user and (p.is_admin_master or p.is_owner)) then
    return query select c.id from public.clinics c;
    return;
  end if;

  return query
  with mine as (
    select ucr.id, ucr.clinic_id, ucr.role, ucr.unit_scope, c.type
      from public.user_clinic_roles_all ucr
      join public.clinics c on c.id = ucr.clinic_id
     where ucr.user_id = p_user
       and (ucr.ends_at is null or ucr.ends_at > now())
       and not exists (
         select 1 from public.system_closed_clinics sc
          where sc.user_id = ucr.user_id and sc.clinic_id = ucr.clinic_id and sc.role = ucr.role)
  ),
  pairs as (
    select m.clinic_id, m.role from mine m
    union
    select u.id, m.role
      from mine m
      join public.clinics u on u.type = 'franchise_unit'
     where m.type = 'franchisor' and m.unit_scope = 'all'
    union
    select rua.clinic_id, m.role
      from mine m
      join public.role_unit_access rua on rua.user_clinic_role_id = m.id
     where m.type = 'franchisor' and m.unit_scope = 'specific'
  )
  select distinct p.clinic_id
    from pairs p
   where exists (
     select 1 from public.permission_matrix pm
      where pm.capability = p_capability
        and pm.allowed
        and pm.role = p.role
   );
end;
$$;

revoke execute on function public._doc_user_clinic_ids(uuid, text) from public, anon, authenticated;

create or replace function public.doc_clinic_ids(p_capability text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select x from public._doc_user_clinic_ids((select auth.uid()), p_capability) as x;
$$;

revoke execute on function public.doc_clinic_ids(text) from public, anon, authenticated;
grant execute on function public.doc_clinic_ids(text) to authenticated;

create or replace function public._doc_user_can(p_user uuid, p_capability text, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_user is null or p_capability is null then false
    when exists (select 1 from public.profiles p
                  where p.id = p_user and (p.is_admin_master or p.is_owner)) then true
    when p_clinic_id is null then exists (select 1 from public._doc_user_clinic_ids(p_user, p_capability))
    else p_clinic_id in (select public._doc_user_clinic_ids(p_user, p_capability))
  end;
$$;

revoke execute on function public._doc_user_can(uuid, text, uuid) from public, anon, authenticated;

create or replace function public.doc_can(p_capability text, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public._doc_user_can((select auth.uid()), p_capability, p_clinic_id);
$$;

revoke execute on function public.doc_can(text, uuid) from public, anon, authenticated;
grant execute on function public.doc_can(text, uuid) to authenticated;

create or replace function public._doc_user_sees_secrecy(p_user uuid, p_secrecy text, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_user is null then false
    when exists (select 1 from public.profiles p
                  where p.id = p_user and (p.is_admin_master or p.is_owner)) then true
    when not public._doc_user_can(p_user, 'modulo.documentos', p_clinic_id) then false
    when p_secrecy = 'equipe' then true
    when p_secrecy = 'gestao' then public._doc_user_can(p_user, 'acao.documentos.ver_gestao', p_clinic_id)
    when p_secrecy in ('restrito', 'pessoal') then public._doc_user_can(p_user, 'acao.documentos.ver_restrito', p_clinic_id)
    when p_secrecy = 'franqueadora' then
      public._doc_user_can(p_user, 'acao.documentos.ver_restrito', p_clinic_id)
      and exists (
        select 1 from public.user_clinic_roles_all ucr
          join public.clinics c on c.id = ucr.clinic_id
         where ucr.user_id = p_user and c.type = 'franchisor'
           and (ucr.ends_at is null or ucr.ends_at > now())
      )
    else false
  end;
$$;

revoke execute on function public._doc_user_sees_secrecy(uuid, text, uuid) from public, anon, authenticated;

create or replace function public.doc_can_see_secrecy(p_secrecy text, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public._doc_user_sees_secrecy((select auth.uid()), p_secrecy, p_clinic_id);
$$;

revoke execute on function public.doc_can_see_secrecy(text, uuid) from public, anon, authenticated;
grant execute on function public.doc_can_see_secrecy(text, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 2) AS TABELAS NOVAS
-- -----------------------------------------------------------------------------
-- A versão nasce sabendo se precisa de conferência (peso 5 na hora do envio).
-- Coluna nova não dispara o gatilho de imutabilidade.
alter table public.doc_versions add column if not exists needs_review boolean not null default false;

-- A decisão da conferência: uma por versão, imutável (como a versão).
create table if not exists public.doc_version_reviews (
  version_id uuid primary key references public.doc_versions (id),
  decision text not null check (decision in ('aceita', 'devolvida')),
  note text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz not null default now(),
  check (decision = 'aceita' or length(btrim(coalesce(note, ''))) >= 5)
);

drop trigger if exists doc_version_reviews_immutable on public.doc_version_reviews;
create trigger doc_version_reviews_immutable
  before update or delete on public.doc_version_reviews
  for each row execute function public.doc_block_change();

-- O protocolo de renovação (E4): um aberto por documento; caduca em 90 dias.
create table if not exists public.doc_renewals (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.doc_documents (id),
  clinic_id uuid not null references public.clinics (id),
  type_id uuid not null references public.doc_types (id),
  number text not null check (length(btrim(number)) > 0),
  issuer text,
  requested_on date not null,
  file_path text not null,
  file_name text,
  file_mime text,
  file_size bigint check (file_size is null or file_size > 0),
  expires_on date not null,
  status text not null default 'aberto' check (status in ('aberto', 'concluido', 'caducou')),
  closed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists doc_renewals_one_open
  on public.doc_renewals (document_id) where status = 'aberto';
create index if not exists doc_renewals_clinic_idx on public.doc_renewals (clinic_id, type_id);

-- O protocolo não se apaga (é prova): só muda de situação.
drop trigger if exists doc_renewals_no_delete on public.doc_renewals;
create trigger doc_renewals_no_delete
  before delete on public.doc_renewals
  for each row execute function public.doc_block_change();

-- O responsável pelo item (E6): unidade + tipo, porque existe antes do documento.
create table if not exists public.doc_assignees (
  clinic_id uuid not null references public.clinics (id),
  type_id uuid not null references public.doc_types (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  set_by uuid references public.profiles (id) on delete set null,
  set_at timestamptz not null default now(),
  primary key (clinic_id, type_id)
);

-- Um aviso por fato (a chave diz qual fato). Técnico: fora da auditoria.
create table if not exists public.doc_notices (
  key text primary key,
  kind text not null,
  clinic_id uuid references public.clinics (id),
  type_id uuid references public.doc_types (id),
  recipients integer not null default 0,
  created_at timestamptz not null default now()
);

-- Os eventos novos da linha do tempo.
alter table public.doc_events drop constraint if exists doc_events_kind_check;
alter table public.doc_events add constraint doc_events_kind_check check (kind in (
  'criado', 'versao_enviada', 'dispensa_pedida', 'dispensa_aprovada',
  'dispensa_recusada', 'dispensa_revogada',
  'versao_aceita', 'versao_devolvida',
  'protocolo_anexado', 'protocolo_concluido', 'protocolo_caducou',
  'responsavel_definido'));

alter table public.doc_events add column if not exists renewal_id uuid references public.doc_renewals (id);

-- Leitura (RLS). Nenhuma policy de escrita: só as funções gravam.
alter table public.doc_version_reviews enable row level security;
alter table public.doc_renewals enable row level security;
alter table public.doc_assignees enable row level security;
alter table public.doc_notices enable row level security;

drop policy if exists "doc_version_reviews_select" on public.doc_version_reviews;
create policy "doc_version_reviews_select" on public.doc_version_reviews
  for select to authenticated using (
    exists (select 1 from public.doc_versions v where v.id = version_id)
  );

drop policy if exists "doc_renewals_select" on public.doc_renewals;
create policy "doc_renewals_select" on public.doc_renewals
  for select to authenticated using (
    public.doc_can_see_secrecy(
      (select t.secrecy from public.doc_types t where t.id = type_id), clinic_id)
  );

drop policy if exists "doc_assignees_select" on public.doc_assignees;
create policy "doc_assignees_select" on public.doc_assignees
  for select to authenticated using (public.doc_can('modulo.documentos', clinic_id));
-- doc_notices: sem leitura para ninguém (é registro técnico da rotina).

-- -----------------------------------------------------------------------------
-- 3) O CHECKLIST — uma conta só (a tela, os avisos e o calendário)
-- -----------------------------------------------------------------------------
-- situacao: pendente · em_conferencia · devolvido · em_dia · a_vencer ·
-- em_renovacao · vencido · nao_se_aplica · fora.
-- A versão "atual" é sempre aceita ou não precisava de conferência (E1).
-- A crua não confere quem chama: é só para as funções do módulo.
drop function if exists public._doc_checklist_raw(uuid);
create or replace function public._doc_checklist_raw(p_clinic_id uuid)
returns table (
  type_id uuid,
  type_code text,
  type_name text,
  category_id uuid,
  category_name text,
  root_category_id uuid,
  root_category_name text,
  root_position integer,
  is_clinical boolean,
  family text,
  criticality smallint,
  secrecy text,
  validity_kind text,
  validity_days integer,
  is_proposal boolean,
  requires_characteristic text,
  characteristic_value boolean,
  situacao text,
  motivo text,
  document_id uuid,
  document_code text,
  version_no integer,
  issued_on date,
  valid_until date,
  waiver_id uuid,
  waiver_status text,
  alert_days integer[],
  days_left integer,
  review_version_id uuid,
  review_version_no integer,
  review_state text,
  review_note text,
  renewal_id uuid,
  renewal_number text,
  renewal_requested_on date,
  renewal_expires_on date,
  assignee_id uuid,
  assignee_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_type public.clinic_type;
  v_hoje date := public.today_br();
begin
  select c.type into v_type from public.clinics c where c.id = p_clinic_id;
  if v_type is null then
    raise exception 'CLINIC_NOT_FOUND';
  end if;

  return query
  with base as (
    select t.*, cat.name as cat_name,
           coalesce(parent.id, cat.id) as root_id,
           coalesce(parent.name, cat.name) as root_name,
           coalesce(parent.position, cat.position) as root_pos,
           cat.is_clinical as clinical,
           r.applies as rule_applies, r.validity_days as rule_days, r.rule_level,
           cc.value as char_value
      from public.doc_types t
      join public.doc_categories cat on cat.id = t.category_id
      left join public.doc_categories parent on parent.id = cat.parent_id
      cross join lateral public._doc_rule_for(t.id, p_clinic_id) r
      left join public.doc_clinic_characteristics cc
        on cc.clinic_id = p_clinic_id and cc.key = t.requires_characteristic
     where t.active
       and public._doc_owner_fits(t.owner_kind, v_type)
  ),
  linhas as (
    select b.*, d.id as doc_id, d.code as doc_code,
           cur.version_no as cur_no, cur.issued_on as cur_issued, cur.valid_until as cur_valid,
           nv.id as nv_id, nv.version_no as nv_no, rv.decision as nv_decision, rv.note as nv_note,
           rn.id as rn_id, rn.number as rn_number, rn.requested_on as rn_requested, rn.expires_on as rn_expires,
           w.id as w_id, w.status as w_status, w.reason as w_reason,
           a.user_id as a_user, pa.full_name as a_name,
           (select max(x) from unnest(b.alert_days) x) as max_alert
      from base b
      left join public.doc_documents d
        on d.clinic_id = p_clinic_id and d.type_id = b.id and d.subject_key is null
      left join public.doc_versions cur on cur.id = d.current_version_id
      -- A versão mais nova ainda não aceita (em conferência ou devolvida).
      left join lateral (
        select v.* from public.doc_versions v
         where v.document_id = d.id and v.version_no > coalesce(cur.version_no, 0)
         order by v.version_no desc limit 1
      ) nv on true
      left join public.doc_version_reviews rv on rv.version_id = nv.id
      left join public.doc_renewals rn
        on rn.document_id = d.id and rn.status = 'aberto' and rn.expires_on >= v_hoje
      left join public.doc_waivers w
        on w.clinic_id = p_clinic_id and w.type_id = b.id and w.status in ('pedido', 'aprovado')
      left join public.doc_assignees a on a.clinic_id = p_clinic_id and a.type_id = b.id
      left join public.profiles pa on pa.id = a.user_id
  )
  select
    l.id, l.code, l.name, l.category_id, l.cat_name, l.root_id, l.root_name, l.root_pos,
    l.clinical, l.family, l.criticality, l.secrecy, l.validity_kind, l.rule_days,
    l.is_proposal, l.requires_characteristic, l.char_value,
    case
      when not l.rule_applies then 'fora'
      when l.requires_characteristic is not null and l.char_value is false then 'fora'
      when l.w_status = 'aprovado' then 'nao_se_aplica'
      when l.cur_no is null then
        case
          when l.nv_id is not null and l.nv_decision is null then 'em_conferencia'
          when l.nv_decision = 'devolvida' then 'devolvido'
          else 'pendente'
        end
      when l.cur_valid is not null and l.cur_valid < v_hoje then
        case when l.rn_id is not null then 'em_renovacao' else 'vencido' end
      when l.cur_valid is not null and l.max_alert is not null
           and l.cur_valid - v_hoje <= l.max_alert then
        case when l.rn_id is not null then 'em_renovacao' else 'a_vencer' end
      else 'em_dia'
    end,
    case
      when not l.rule_applies then 'Não vale neste lugar (regra: ' || l.rule_level || ')'
      when l.requires_characteristic is not null and l.char_value is false then
        'A unidade respondeu "não" para: ' ||
        coalesce((select ch.label from public.doc_characteristics ch
                   where ch.key = l.requires_characteristic), l.requires_characteristic)
      when l.w_status = 'aprovado' then l.w_reason
      else null
    end,
    l.doc_id, l.doc_code, l.cur_no, l.cur_issued, l.cur_valid,
    l.w_id, l.w_status,
    l.alert_days,
    case when l.cur_valid is null then null else l.cur_valid - v_hoje end,
    l.nv_id, l.nv_no,
    case when l.nv_id is null then null
         when l.nv_decision is null then 'em_conferencia'
         when l.nv_decision = 'devolvida' then 'devolvida' end,
    case when l.nv_decision = 'devolvida' then l.nv_note end,
    l.rn_id, l.rn_number, l.rn_requested, l.rn_expires,
    l.a_user, l.a_name
  from linhas l
  order by l.root_pos, l.cat_name, l.criticality desc, l.name;
end;
$$;

revoke execute on function public._doc_checklist_raw(uuid) from public, anon, authenticated;

-- A porta: confere quem chama e recorta pelo sigilo.
drop function if exists public.doc_checklist(uuid);
create or replace function public.doc_checklist(p_clinic_id uuid)
returns table (
  type_id uuid,
  type_code text,
  type_name text,
  category_id uuid,
  category_name text,
  root_category_id uuid,
  root_category_name text,
  root_position integer,
  is_clinical boolean,
  family text,
  criticality smallint,
  secrecy text,
  validity_kind text,
  validity_days integer,
  is_proposal boolean,
  requires_characteristic text,
  characteristic_value boolean,
  situacao text,
  motivo text,
  document_id uuid,
  document_code text,
  version_no integer,
  issued_on date,
  valid_until date,
  waiver_id uuid,
  waiver_status text,
  alert_days integer[],
  days_left integer,
  review_version_id uuid,
  review_version_no integer,
  review_state text,
  review_note text,
  renewal_id uuid,
  renewal_number text,
  renewal_requested_on date,
  renewal_expires_on date,
  assignee_id uuid,
  assignee_name text,
  can_send boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.doc_can('modulo.documentos', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select r.*, public.doc_can_send(r.type_id, p_clinic_id)
    from public._doc_checklist_raw(p_clinic_id) r
   where public.doc_can_see_secrecy(r.secrecy, p_clinic_id);
end;
$$;

revoke execute on function public.doc_checklist(uuid) from public, anon, authenticated;
grant execute on function public.doc_checklist(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4) ENVIAR A VERSÃO — agora com a conferência (decisão 6, E1)
-- -----------------------------------------------------------------------------
-- Fecha o protocolo aberto do documento: o documento renovado chegou.
create or replace function public._doc_conclude_renewal(p_document_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rn public.doc_renewals;
begin
  for v_rn in
    select * from public.doc_renewals where document_id = p_document_id and status = 'aberto'
  loop
    update public.doc_renewals set status = 'concluido', closed_at = now() where id = v_rn.id;
    insert into public.doc_events (clinic_id, type_id, document_id, renewal_id, kind, note, actor)
    values (v_rn.clinic_id, v_rn.type_id, v_rn.document_id, v_rn.id, 'protocolo_concluido',
            'O documento renovado chegou', p_actor);
  end loop;
end;
$$;

revoke execute on function public._doc_conclude_renewal(uuid, uuid) from public, anon, authenticated;

create or replace function public.doc_register_version(
  p_document_id uuid,
  p_file_path text,
  p_file_name text,
  p_file_mime text,
  p_file_size bigint,
  p_body_text text,
  p_issued_on date,
  p_valid_until date,
  p_number text,
  p_issuer text,
  p_extra jsonb,
  p_change_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_doc public.doc_documents;
  v_type public.doc_types;
  v_rule record;
  v_valid date := p_valid_until;
  v_source text := case when p_valid_until is not null then 'informada' end;
  v_no integer;
  v_version uuid;
  v_review boolean;
  v_path text := nullif(btrim(p_file_path), '');
  v_body text := nullif(btrim(p_body_text), '');
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_doc from public.doc_documents where id = p_document_id for update;
  if v_doc.id is null then
    raise exception 'NOT_FOUND';
  end if;
  select * into v_type from public.doc_types where id = v_doc.type_id;
  if not public.doc_can_send(v_doc.type_id, v_doc.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_path is null and v_body is null then
    raise exception 'CONTENT_REQUIRED';
  end if;
  if v_type.requires_file and v_path is null then
    raise exception 'FILE_REQUIRED';
  end if;
  if v_path is not null then
    if v_path not like (v_doc.clinic_id::text || '/' || v_doc.id::text || '/%') then
      raise exception 'BAD_PATH';
    end if;
    if not exists (select 1 from storage.objects o
                    where o.bucket_id = 'documentos' and o.name = v_path) then
      raise exception 'FILE_NOT_UPLOADED';
    end if;
  end if;

  if p_issued_on is not null and p_issued_on > public.today_br() then
    raise exception 'ISSUED_IN_FUTURE';
  end if;

  if v_type.validity_kind = 'sem_validade' then
    v_valid := null;
    v_source := null;
  elsif v_valid is null then
    select * into v_rule from public._doc_rule_for(v_doc.type_id, v_doc.clinic_id);
    if v_type.validity_kind = 'informada' then
      raise exception 'VALID_UNTIL_REQUIRED';
    elsif v_type.validity_kind = 'prazo_padrao' then
      if p_issued_on is null then
        raise exception 'ISSUED_ON_REQUIRED';
      end if;
      v_valid := p_issued_on + v_rule.validity_days;
      v_source := 'calculada';
    end if;
  end if;

  if v_valid is not null and p_issued_on is not null and v_valid < p_issued_on then
    raise exception 'VALID_BEFORE_ISSUED';
  end if;

  v_review := v_type.criticality = 5;

  select coalesce(max(version_no), 0) + 1 into v_no
    from public.doc_versions where document_id = v_doc.id;

  insert into public.doc_versions (
    document_id, version_no, file_path, file_name, file_mime, file_size, body_text,
    issued_on, valid_until, valid_until_source, number, issuer, extra, change_note, created_by,
    needs_review)
  values (
    v_doc.id, v_no, v_path, nullif(btrim(p_file_name), ''), nullif(btrim(p_file_mime), ''),
    case when v_path is null then null else p_file_size end, v_body,
    p_issued_on, v_valid, v_source, nullif(btrim(p_number), ''), nullif(btrim(p_issuer), ''),
    coalesce(p_extra, '{}'::jsonb), nullif(btrim(p_change_note), ''), v_uid,
    v_review)
  returning id into v_version;

  -- E1: a versão que espera a conferência ainda não é a "atual".
  if not v_review then
    update public.doc_documents set current_version_id = v_version where id = v_doc.id;
    perform public._doc_conclude_renewal(v_doc.id, v_uid);
  end if;

  insert into public.doc_events (clinic_id, type_id, document_id, version_id, kind, note, actor)
  values (v_doc.clinic_id, v_doc.type_id, v_doc.id, v_version, 'versao_enviada',
          'Versão ' || v_no || case when v_review then ' — aguardando a conferência da franqueadora' else '' end,
          v_uid);

  return v_version;
end;
$$;

revoke execute on function public.doc_register_version(uuid, text, text, text, bigint, text, date, date, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.doc_register_version(uuid, text, text, text, bigint, text, date, date, text, text, jsonb, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 5) AVISOS — pela porta do banco (0316), um por fato
-- -----------------------------------------------------------------------------
-- Registra o fato e avisa. Se o fato já foi avisado, não faz nada (0).
create or replace function public._doc_notify(
  p_key text,
  p_kind text,
  p_clinic_id uuid,
  p_type_id uuid,
  p_users uuid[],
  p_title text,
  p_body text,
  p_link text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer := 0;
begin
  insert into public.doc_notices (key, kind, clinic_id, type_id)
  values (p_key, p_kind, p_clinic_id, p_type_id)
  on conflict (key) do nothing;
  if not found then
    return 0;
  end if;

  insert into public.notifications (user_id, clinic_id, title, body, link)
  select distinct u, p_clinic_id, p_title, p_body, p_link
    from unnest(coalesce(p_users, '{}'::uuid[])) as u
   where u is not null;
  get diagnostics v_n = row_count;

  update public.doc_notices set recipients = v_n where key = p_key;
  return v_n;
end;
$$;

revoke execute on function public._doc_notify(text, text, uuid, uuid, uuid[], text, text, text) from public, anon, authenticated;

-- Quem da UNIDADE recebe (E3): as funções pedidas + o responsável do item,
-- todos ativos, que veem o módulo e o sigilo do tipo naquela unidade.
create or replace function public._doc_unit_recipients(
  p_clinic_id uuid,
  p_type_id uuid,
  p_roles public.user_role[],
  p_extra uuid[] default '{}'
)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with cand as (
    select ucr.user_id as u
      from public.user_clinic_roles_all ucr
     where ucr.clinic_id = p_clinic_id and ucr.role = any (p_roles)
       and (ucr.ends_at is null or ucr.ends_at > now())
    union
    select a.user_id from public.doc_assignees a
     where a.clinic_id = p_clinic_id and a.type_id = p_type_id
    union
    select x from unnest(coalesce(p_extra, '{}'::uuid[])) as x
  )
  select coalesce(array_agg(distinct c.u), '{}'::uuid[])
    from cand c
    join public.profiles p on p.id = c.u and p.is_active
   where c.u is not null
     and public._doc_user_sees_secrecy(c.u, (select t.secrecy from public.doc_types t where t.id = p_type_id), p_clinic_id);
$$;

revoke execute on function public._doc_unit_recipients(uuid, uuid, public.user_role[], uuid[]) from public, anon, authenticated;

-- Quem confere (a parte da franqueadora): quem tem "Conferir documentos" —
-- naquela unidade, ou em alguma quando `p_clinic_id` é nulo — e o Admin Master.
create or replace function public._doc_conferers(p_clinic_id uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with cand as (
    select p.id as u from public.profiles p
     where p.is_active and (p.is_admin_master or p.is_owner)
    union
    select ucr.user_id
      from public.user_clinic_roles_all ucr
      join public.permission_matrix pm
        on pm.role = ucr.role and pm.capability = 'acao.documentos.conferir' and pm.allowed
     where ucr.ends_at is null or ucr.ends_at > now()
  )
  select coalesce(array_agg(distinct c.u), '{}'::uuid[])
    from cand c
    join public.profiles p on p.id = c.u and p.is_active
   where public._doc_user_can(c.u, 'acao.documentos.conferir', p_clinic_id);
$$;

revoke execute on function public._doc_conferers(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6) CONFERIR — aceitar ou devolver (decisão 6, E2)
-- -----------------------------------------------------------------------------
-- Quem enviou não confere a própria versão; o Admin Master é a exceção
-- (a mesma regra do "não se aplica", AP223 opção B).
create or replace function public.doc_review_version(p_version_id uuid, p_accept boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_v public.doc_versions;
  v_doc public.doc_documents;
  v_type public.doc_types;
  v_cur_no integer;
  v_unit text;
begin
  select * into v_v from public.doc_versions where id = p_version_id;
  if v_v.id is null then
    raise exception 'NOT_FOUND';
  end if;
  select * into v_doc from public.doc_documents where id = v_v.document_id for update;
  select * into v_type from public.doc_types where id = v_doc.type_id;

  if v_uid is null
     or not public.doc_can('acao.documentos.conferir', v_doc.clinic_id)
     or not public.doc_can_see_secrecy(v_type.secrecy, v_doc.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_v.needs_review then
    raise exception 'NOT_IN_REVIEW';
  end if;
  if exists (select 1 from public.doc_version_reviews where version_id = v_v.id) then
    raise exception 'ALREADY_DECIDED';
  end if;
  if exists (select 1 from public.doc_versions x
              where x.document_id = v_v.document_id and x.version_no > v_v.version_no) then
    raise exception 'SUPERSEDED';
  end if;
  if v_v.created_by = v_uid and not public.is_admin_master() then
    raise exception 'OWN_VERSION';
  end if;
  if not p_accept and length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;

  insert into public.doc_version_reviews (version_id, decision, note, reviewed_by)
  values (v_v.id, case when p_accept then 'aceita' else 'devolvida' end,
          nullif(btrim(p_note), ''), v_uid);

  if p_accept then
    select version_no into v_cur_no from public.doc_versions where id = v_doc.current_version_id;
    if v_cur_no is null or v_cur_no < v_v.version_no then
      update public.doc_documents set current_version_id = v_v.id where id = v_doc.id;
    end if;
    perform public._doc_conclude_renewal(v_doc.id, v_uid);
  end if;

  insert into public.doc_events (clinic_id, type_id, document_id, version_id, kind, note, actor)
  values (v_doc.clinic_id, v_doc.type_id, v_doc.id, v_v.id,
          case when p_accept then 'versao_aceita' else 'versao_devolvida' end,
          'Versão ' || v_v.version_no || coalesce(': ' || nullif(btrim(p_note), ''), ''), v_uid);

  -- Devolvida: avisa na hora quem enviou e o Gerente (e o responsável).
  if not p_accept then
    select c.name into v_unit from public.clinics c where c.id = v_doc.clinic_id;
    perform public._doc_notify(
      'devolvida:' || v_v.id, 'devolvida', v_doc.clinic_id, v_doc.type_id,
      public._doc_unit_recipients(v_doc.clinic_id, v_doc.type_id,
        array['unit_manager']::public.user_role[], array[v_v.created_by]),
      'Documento devolvido pela franqueadora',
      v_type.name || ' (' || v_unit || '), versão ' || v_v.version_no || ': ' || btrim(p_note),
      '/documentos/' || v_doc.code);
  end if;
end;
$$;

revoke execute on function public.doc_review_version(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.doc_review_version(uuid, boolean, text) to authenticated;

-- A fila "Para conferir": a versão mais nova de cada documento, sem decisão,
-- nas unidades em que a pessoa confere.
drop function if exists public.doc_review_queue();
create or replace function public.doc_review_queue()
returns table (
  version_id uuid,
  version_no integer,
  document_id uuid,
  document_code text,
  clinic_id uuid,
  clinic_name text,
  type_code text,
  type_name text,
  issued_on date,
  valid_until date,
  number text,
  issuer text,
  change_note text,
  has_file boolean,
  sent_by uuid,
  sent_by_name text,
  sent_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select v.id, v.version_no, d.id, d.code, d.clinic_id, c.name, t.code, t.name,
         v.issued_on, v.valid_until, v.number, v.issuer, v.change_note,
         v.file_path is not null, v.created_by, p.full_name, v.created_at
    from public.doc_versions v
    join public.doc_documents d on d.id = v.document_id
    join public.doc_types t on t.id = d.type_id
    join public.clinics c on c.id = d.clinic_id
    left join public.profiles p on p.id = v.created_by
   where v.needs_review
     and not exists (select 1 from public.doc_version_reviews r where r.version_id = v.id)
     and not exists (select 1 from public.doc_versions x
                      where x.document_id = v.document_id and x.version_no > v.version_no)
     and d.clinic_id in (select public.doc_clinic_ids('acao.documentos.conferir'))
     and public.doc_can_see_secrecy(t.secrecy, d.clinic_id)
   order by v.created_at;
end;
$$;

revoke execute on function public.doc_review_queue() from public, anon, authenticated;
grant execute on function public.doc_review_queue() to authenticated;

-- -----------------------------------------------------------------------------
-- 7) PROTOCOLO DE RENOVAÇÃO (E4)
-- -----------------------------------------------------------------------------
-- Só num documento a vencer ou vencido. O arquivo vai para a pasta do
-- documento (a leitura da pasta já vale para ele). Caduca em 90 dias.
create or replace function public.doc_attach_renewal(
  p_document_id uuid,
  p_number text,
  p_issuer text,
  p_requested_on date,
  p_file_path text,
  p_file_name text,
  p_file_mime text,
  p_file_size bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_doc public.doc_documents;
  v_type public.doc_types;
  v_valid date;
  v_max integer;
  v_hoje date := public.today_br();
  v_path text := nullif(btrim(p_file_path), '');
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_doc from public.doc_documents where id = p_document_id for update;
  if v_doc.id is null then
    raise exception 'NOT_FOUND';
  end if;
  select * into v_type from public.doc_types where id = v_doc.type_id;
  if not public.doc_can_send(v_doc.type_id, v_doc.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  select v.valid_until into v_valid from public.doc_versions v where v.id = v_doc.current_version_id;
  select max(x) into v_max from unnest(v_type.alert_days) x;
  if v_valid is null or v_valid - v_hoje > coalesce(v_max, 0) then
    raise exception 'RENEWAL_NOT_NEEDED';
  end if;

  if length(btrim(coalesce(p_number, ''))) = 0 then
    raise exception 'NUMBER_REQUIRED';
  end if;
  if p_requested_on is null then
    raise exception 'REQUESTED_ON_REQUIRED';
  end if;
  if p_requested_on > v_hoje then
    raise exception 'REQUESTED_IN_FUTURE';
  end if;
  if v_path is null then
    raise exception 'FILE_REQUIRED';
  end if;
  if v_path not like (v_doc.clinic_id::text || '/' || v_doc.id::text || '/%') then
    raise exception 'BAD_PATH';
  end if;
  if not exists (select 1 from storage.objects o
                  where o.bucket_id = 'documentos' and o.name = v_path) then
    raise exception 'FILE_NOT_UPLOADED';
  end if;

  -- Um protocolo aberto que já passou do prazo vira "caducou" antes do novo.
  update public.doc_renewals
     set status = 'caducou', closed_at = now()
   where document_id = v_doc.id and status = 'aberto' and expires_on < v_hoje;
  if exists (select 1 from public.doc_renewals where document_id = v_doc.id and status = 'aberto') then
    raise exception 'RENEWAL_EXISTS';
  end if;

  insert into public.doc_renewals (
    document_id, clinic_id, type_id, number, issuer, requested_on,
    file_path, file_name, file_mime, file_size, expires_on, created_by)
  values (
    v_doc.id, v_doc.clinic_id, v_doc.type_id, btrim(p_number), nullif(btrim(p_issuer), ''),
    p_requested_on, v_path, nullif(btrim(p_file_name), ''), nullif(btrim(p_file_mime), ''),
    p_file_size, v_hoje + 90, v_uid)
  returning id into v_id;

  insert into public.doc_events (clinic_id, type_id, document_id, renewal_id, kind, note, actor)
  values (v_doc.clinic_id, v_doc.type_id, v_doc.id, v_id, 'protocolo_anexado',
          'Protocolo ' || btrim(p_number) || '; vale até ' || to_char(v_hoje + 90, 'DD/MM/YYYY'), v_uid);
  return v_id;
end;
$$;

revoke execute on function public.doc_attach_renewal(uuid, text, text, date, text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.doc_attach_renewal(uuid, text, text, date, text, text, text, bigint) to authenticated;

-- -----------------------------------------------------------------------------
-- 8) RESPONSÁVEL PELO ITEM (E6)
-- -----------------------------------------------------------------------------
-- As pessoas que podem ser responsáveis: têm função na unidade e veem o módulo.
drop function if exists public.doc_assignee_candidates(uuid);
create or replace function public.doc_assignee_candidates(p_clinic_id uuid)
returns table (user_id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.doc_can('modulo.documentos', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select distinct p.id, p.full_name
    from public.user_clinic_roles_all ucr
    join public.profiles p on p.id = ucr.user_id and p.is_active
   where ucr.clinic_id = p_clinic_id
     and (ucr.ends_at is null or ucr.ends_at > now())
     and coalesce(p.kind, 'person') <> 'agent'
     and public._doc_user_can(p.id, 'modulo.documentos', p_clinic_id)
   order by p.full_name;
end;
$$;

revoke execute on function public.doc_assignee_candidates(uuid) from public, anon, authenticated;
grant execute on function public.doc_assignee_candidates(uuid) to authenticated;

-- Define (ou tira, com `p_user_id` nulo) o responsável. Quem pode enviar o
-- item, ou quem configura o módulo.
create or replace function public.doc_set_assignee(p_clinic_id uuid, p_type_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null
     or not (public.doc_can_send(p_type_id, p_clinic_id)
             or public.doc_can('acao.documentos.configurar', p_clinic_id)) then
    raise exception 'NOT_ALLOWED';
  end if;

  if p_user_id is null then
    delete from public.doc_assignees where clinic_id = p_clinic_id and type_id = p_type_id;
  else
    if not exists (select 1 from public.doc_assignee_candidates(p_clinic_id) c where c.user_id = p_user_id) then
      raise exception 'ASSIGNEE_NOT_ALLOWED';
    end if;
    insert into public.doc_assignees (clinic_id, type_id, user_id, set_by)
    values (p_clinic_id, p_type_id, p_user_id, v_uid)
    on conflict (clinic_id, type_id) do update
      set user_id = excluded.user_id, set_by = excluded.set_by, set_at = now();
  end if;

  insert into public.doc_events (clinic_id, type_id, kind, note, actor)
  values (p_clinic_id, p_type_id, 'responsavel_definido',
          case when p_user_id is null then 'Responsável retirado' else 'Responsável definido' end, v_uid);
end;
$$;

revoke execute on function public.doc_set_assignee(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_set_assignee(uuid, uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 9) VENCIMENTOS — o calendário (próximos meses e os vencidos)
-- -----------------------------------------------------------------------------
drop function if exists public.doc_upcoming(uuid, integer);
create or replace function public.doc_upcoming(p_clinic_id uuid default null, p_months integer default 12)
returns table (
  clinic_id uuid,
  clinic_name text,
  type_id uuid,
  type_code text,
  type_name text,
  root_category_name text,
  criticality smallint,
  situacao text,
  document_code text,
  valid_until date,
  days_left integer,
  renewal_expires_on date,
  assignee_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c record;
  v_limite date := (public.today_br() + make_interval(months => least(greatest(coalesce(p_months, 12), 1), 24)))::date;
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_ALLOWED';
  end if;

  for v_c in
    select c.id, c.name from public.clinics c
     where c.id in (select public.doc_clinic_ids('modulo.documentos'))
       and (p_clinic_id is null or c.id = p_clinic_id)
     order by c.name
  loop
    return query
    select v_c.id, v_c.name, r.type_id, r.type_code, r.type_name, r.root_category_name,
           r.criticality, r.situacao, r.document_code, r.valid_until, r.days_left,
           r.renewal_expires_on, r.assignee_name
      from public._doc_checklist_raw(v_c.id) r
     where r.valid_until is not null
       and r.valid_until <= v_limite
       and r.situacao in ('em_dia', 'a_vencer', 'em_renovacao', 'vencido')
       and public.doc_can_see_secrecy(r.secrecy, v_c.id);
  end loop;
end;
$$;

revoke execute on function public.doc_upcoming(uuid, integer) from public, anon, authenticated;
grant execute on function public.doc_upcoming(uuid, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 10) A ROTINA DIÁRIA (E3, E5)
-- -----------------------------------------------------------------------------
-- Roda como o dono do banco (pg_cron), sem usuário. Nunca derruba nada: o erro
-- de uma unidade vira aviso no log e as outras seguem. `p_today` só para o
-- ensaio (simular datas).
create or replace function public.doc_daily_run(p_today date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoje date := coalesce(p_today, public.today_br());
  v_c record;
  v_r record;
  v_rn record;
  v_marco integer;
  v_min integer;
  v_roles public.user_role[];
  v_n integer;
  v_avisos integer := 0;
  v_erros integer := 0;
  v_fila integer;
  v_resumo text;
begin
  -- 1. Protocolos que passaram de 90 dias caducam (e avisam).
  for v_rn in
    select rn.*, d.code as doc_code, t.name as type_name, c.name as clinic_name
      from public.doc_renewals rn
      join public.doc_documents d on d.id = rn.document_id
      join public.doc_types t on t.id = rn.type_id
      join public.clinics c on c.id = rn.clinic_id
     where rn.status = 'aberto' and rn.expires_on < v_hoje
  loop
    begin
      update public.doc_renewals set status = 'caducou', closed_at = now() where id = v_rn.id;
      insert into public.doc_events (clinic_id, type_id, document_id, renewal_id, kind, note)
      values (v_rn.clinic_id, v_rn.type_id, v_rn.document_id, v_rn.id, 'protocolo_caducou',
              'Passaram 90 dias sem o documento renovado');
      v_avisos := v_avisos + public._doc_notify(
        'caducou:' || v_rn.id, 'protocolo_caducou', v_rn.clinic_id, v_rn.type_id,
        public._doc_unit_recipients(v_rn.clinic_id, v_rn.type_id,
          array['unit_manager', 'franchisee']::public.user_role[]),
        'Protocolo de renovação caducou',
        v_rn.type_name || ' (' || v_rn.clinic_name || '): o protocolo ' || v_rn.number ||
          ' passou de 90 dias sem o documento renovado. Envie o documento novo ou um protocolo atualizado.',
        '/documentos/' || v_rn.doc_code);
    exception when others then
      v_erros := v_erros + 1;
      raise warning 'doc_daily_run protocolo %: %', v_rn.id, sqlerrm;
    end;
  end loop;

  -- 2. Por unidade: a vencer (um aviso por marco) e vencido.
  for v_c in select c.id, c.name from public.clinics c where c.is_active order by c.name loop
    begin
      for v_r in
        select * from public._doc_checklist_raw(v_c.id) r
         where r.situacao in ('a_vencer', 'vencido') and r.document_id is not null
      loop
        if v_r.situacao = 'a_vencer' then
          -- O marco de agora: o menor da lista que já foi alcançado.
          select min(x) into v_marco from unnest(v_r.alert_days) x where v_r.valid_until - v_hoje <= x;
          select min(x) into v_min from unnest(v_r.alert_days) x;
          continue when v_marco is null;
          v_roles := case when v_marco = v_min
                          then array['unit_manager', 'franchisee']::public.user_role[]
                          else array['unit_manager']::public.user_role[] end;
          v_avisos := v_avisos + public._doc_notify(
            'marco:' || v_r.document_id || ':' || v_r.valid_until || ':' || v_marco,
            'a_vencer', v_c.id, v_r.type_id,
            public._doc_unit_recipients(v_c.id, v_r.type_id, v_roles),
            'Documento vence em ' || (v_r.valid_until - v_hoje) || ' dias',
            v_r.type_name || ' (' || v_c.name || ') vence em ' || to_char(v_r.valid_until, 'DD/MM/YYYY') ||
              '. Peça a renovação e anexe o protocolo, ou envie o documento novo.',
            '/documentos/' || v_r.document_code);
        else
          v_avisos := v_avisos + public._doc_notify(
            'vencido:' || v_r.document_id || ':' || v_r.valid_until,
            'vencido', v_c.id, v_r.type_id,
            public._doc_unit_recipients(v_c.id, v_r.type_id,
              array['unit_manager', 'franchisee']::public.user_role[],
              case when v_r.criticality = 5 then public._doc_conferers(v_c.id) else '{}'::uuid[] end),
            case when v_r.criticality = 5 then 'Documento que impede funcionar venceu'
                 else 'Documento venceu' end,
            v_r.type_name || ' (' || v_c.name || ') venceu em ' || to_char(v_r.valid_until, 'DD/MM/YYYY') || '.',
            '/documentos/' || v_r.document_code);
        end if;
      end loop;
    exception when others then
      v_erros := v_erros + 1;
      raise warning 'doc_daily_run unidade %: %', v_c.id, sqlerrm;
    end;
  end loop;

  -- 3. A fila de conferência: um resumo por dia para quem confere.
  begin
    select count(*) into v_fila
      from public.doc_versions v
     where v.needs_review
       and not exists (select 1 from public.doc_version_reviews r where r.version_id = v.id)
       and not exists (select 1 from public.doc_versions x
                        where x.document_id = v.document_id and x.version_no > v.version_no);
    if v_fila > 0 then
      v_avisos := v_avisos + public._doc_notify(
        'conferir:' || v_hoje, 'conferir', null, null, public._doc_conferers(null),
        'Documentos para conferir',
        v_fila || case when v_fila = 1 then ' documento espera' else ' documentos esperam' end ||
          ' a conferência da franqueadora.',
        '/documentos');
    end if;
  exception when others then
    v_erros := v_erros + 1;
    raise warning 'doc_daily_run fila: %', sqlerrm;
  end;

  -- 4. Segunda-feira: o resumo semanal da rede para a franqueadora.
  if extract(isodow from v_hoje) = 1 then
    begin
      select string_agg(x.linha, '; ' order by x.nome) into v_resumo
        from (
          select c.name as nome,
                 c.name || ': ' ||
                 count(*) filter (where r.situacao = 'vencido') || ' vencido(s), ' ||
                 count(*) filter (where r.situacao = 'a_vencer' and r.days_left <= 30) || ' a vencer em 30 dias, ' ||
                 count(*) filter (where r.situacao in ('pendente', 'devolvido') and r.criticality = 5) ||
                 ' pendente(s) que impedem funcionar' as linha,
                 count(*) filter (where r.situacao = 'vencido'
                                     or (r.situacao = 'a_vencer' and r.days_left <= 30)
                                     or (r.situacao in ('pendente', 'devolvido') and r.criticality = 5)) as total
            from public.clinics c
            cross join lateral public._doc_checklist_raw(c.id) r
           where c.is_active
           group by c.id, c.name
        ) x
       where x.total > 0;
      if v_resumo is not null then
        v_avisos := v_avisos + public._doc_notify(
          'semanal:' || v_hoje, 'semanal', null, null, public._doc_conferers(null),
          'Resumo semanal dos documentos da rede',
          left(v_resumo, 1800), '/documentos/vencimentos');
      end if;
    exception when others then
      v_erros := v_erros + 1;
      raise warning 'doc_daily_run semanal: %', sqlerrm;
    end;
  end if;

  return jsonb_build_object('avisos', v_avisos, 'erros', v_erros, 'dia', v_hoje);
end;
$$;

revoke execute on function public.doc_daily_run(date) from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('risarte-docs-daily');
exception when others then null;
end;
$$;

do $$
begin
  -- 8h05 de Brasília (11h05 em UTC).
  perform cron.schedule('risarte-docs-daily', '5 11 * * *', 'select public.doc_daily_run()');
exception when others then null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 11) CATÁLOGO (decisões do dono, 15/12/2026)
-- -----------------------------------------------------------------------------
-- Antecedência por tipo (E7). Só onde ninguém mudou o padrão pela tela.
update public.doc_types set alert_days = '{120,90,60,30}'
 where code in ('SAN-01', 'BOM-01', 'BOM-02') and alert_days = '{90,60,30}';
update public.doc_types set alert_days = '{30,10}'
 where code in ('SOC-05', 'SOC-06', 'SOC-07') and alert_days = '{90,60,30}';
update public.doc_types set alert_days = '{10,3}'
 where code = 'SOC-08' and alert_days = '{90,60,30}';

-- RAD-12: o consultório só com intraoral está dispensado do projeto de
-- blindagem (RDC 1.002/2025, art. 16, lido no texto); o levantamento
-- radiométrico (RAD-01, art. 141) continua para todos.
update public.doc_types
   set requires_characteristic = 'raio_x_extraoral',
       legal_basis = 'RDC 611/2022, arts. 10 e 17; RDC 1.002/2025, arts. 16 (dispensa do consultório só com intraoral) e 148'
 where code = 'RAD-12' and requires_characteristic = 'raio_x';

-- FRA-13 vira só o seguro; a supervisão de campo nasce à parte (DOC8).
update public.doc_types
   set name = 'Seguro patrimonial e de responsabilidade civil da unidade',
       validity_note = 'Anual; apólice vigente',
       legal_basis = 'Não obrigatório por norma; proteção recomendada'
 where code = 'FRA-13' and name = 'Seguros; relatório de supervisão de campo';

insert into public.doc_types (code, name, category_id, family, owner_kind, validity_kind,
  validity_days, validity_note, criticality, legal_basis, certainty, requires_characteristic,
  is_proposal, active, secrecy)
select v.code, v.name, c.id, v.family, v.owner_kind, v.validity_kind, v.validity_days::integer,
       v.validity_note, v.criticality::smallint, v.legal_basis, v.certainty,
       v.requires_characteristic, true, v.active, v.secrecy
  from (values
  ('FRA-15', 'Relatório de supervisão de campo', 'franquia', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Conforme o calendário de visitas (entra nas rotinas, DOC8)', 1, 'Contrato de franquia', null, null, false, 'equipe'),
  ('SAN-22', 'Comunicação de troca do responsável técnico à vigilância', 'sanitario', 'comprovante', 'unidade', 'sem_validade', null, 'A cada troca do responsável técnico ou do substituto', 3, 'RDC 1.002/2025, art. 7º', 'T', null, true, 'equipe'),
  ('SAN-23', 'Conferência do kit de emergência e do DEA', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Conforme o protocolo de urgências da unidade', 3, 'RDC 1.002/2025, art. 36 (equipamentos de emergência com sedação)', 'T', 'sedacao', true, 'equipe'),
  ('PES-16', 'Laudo de insalubridade', 'pessoas', 'comprovante', 'unidade', 'sem_validade', null, 'Atualizar a cada mudança de ambiente ou de processo', 3, 'CLT, art. 195; NR-15', 'P', 'empregados_clt', true, 'gestao'),
  ('PES-17', 'Convenção coletiva da categoria', 'pessoas', 'comprovante', 'estabelecimento', 'prazo_padrao', 365, 'Anual (data-base da categoria)', 1, 'CLT, arts. 611 e 614', 'P', 'empregados_clt', true, 'gestao'),
  ('SOC-14', 'Documentos dos sócios e procurações', 'societario', 'comprovante', 'estabelecimento', 'opcional', null, 'Conforme o documento (procuração costuma ter prazo)', 1, 'Código Civil', 'P', null, true, 'restrito'),
  ('SOC-15', 'Consulta prévia de viabilidade (uso do solo)', 'societario', 'comprovante', 'unidade', 'sem_validade', null, 'Na abertura e a cada mudança de endereço', 3, 'Lei municipal de uso e ocupação do solo', 'V', null, true, 'equipe'),
  ('LGP-08', 'Política de segurança da informação e de controle de acessos', 'lgpd', 'comprovante', 'franqueadora', 'prazo_padrao', 365, 'Revisão anual', 3, 'Lei 13.709/2018, arts. 46 e 50', 'P', null, true, 'equipe'),
  ('LGP-09', 'Plano de resposta a incidentes de segurança', 'lgpd', 'comprovante', 'franqueadora', 'prazo_padrao', 365, 'Revisão anual', 3, 'Lei 13.709/2018, arts. 48 e 50', 'P', null, true, 'gestao')
  ) as v(code, name, category_key, family, owner_kind, validity_kind,
       validity_days, validity_note, criticality, legal_basis, certainty, requires_characteristic,
       active, secrecy)
  join public.doc_categories c on c.key = v.category_key
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 12) PERMISSÃO NOVA (D2: nasce sem papel)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles)
values ('acao.documentos.conferir', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 13) AUDITORIA (0288)
-- -----------------------------------------------------------------------------
insert into public.audit_excluded_tables (schema_name, table_name, motivo) values
  ('public', 'doc_notices', 'Registro técnico da rotina de avisos do módulo Documentos (um por fato).')
on conflict (schema_name, table_name) do nothing;

select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from pg_tables where schemaname = 'public' and tablename like 'doc\_%') as tabelas,
  (select count(*) from public.doc_types) as tipos,
  (select count(*) from public.doc_types where active) as tipos_ativos,
  (select requires_characteristic from public.doc_types where code = 'RAD-12') as rad12,
  (select count(*) from cron.job where jobname = 'risarte-docs-daily') as rotina,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'doc\_%' and cmd <> 'SELECT') as policies_de_escrita;
-- Esperado: 13 · 112 · 111 · raio_x_extraoral · 1 · 0
