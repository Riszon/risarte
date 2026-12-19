-- =============================================================================
-- 5009 — DOCUMENTOS, DOC6a: FRANQUIA E CONTRATOS FIRMADOS
-- =============================================================================
-- Plano: docs/documentos/DOC6-PLANO.md (J1 a J14, aprovados pelo dono em
-- 19/12/2026). Absorve a primeira metade do AP184.
--
-- O que entra:
--   1. O PROCESSO DE FRANQUIA (`FQ-`, J2): o candidato e o franqueado, da
--      entrega da COF à inauguração. Os documentos do franqueado (FRA-02, 03,
--      04, 08, 09, 11) moram no processo; ligado a uma unidade FRANQUEADA,
--      entram no checklist dela (J5).
--   2. A TRAVA DOS 10 DIAS (J3, Lei 13.966/2019, art. 2º, §§1º e 2º): o banco
--      recusa a data do pré-contrato, do contrato e do 1º pagamento antes da
--      entrega da COF + 10 dias. "Anterior ao sistema" (J4) não tem a trava.
--   3. CONTRATOS COM VIGÊNCIA (J7, J8): início, fim, renovação automática,
--      aviso prévio e contraparte guardados na versão (campo `extra`); aditivo
--      é versão marcada; encerramento e rescisão em `doc_contract_closures`;
--      a janela da ação renovatória da locação (FRA-07).
--   4. A IMPLANTAÇÃO (J9): 7 etapas medidas pelo sistema, por unidade.
--   5. A CENTRAL (J10): o FRA-09 aceito preenche o termo da conta Asaas.
--   6. O SIGILO DOS FRA (J6), a data de início da contagem (J11) e a
--      permissão nova "Gerir franqueados e implantação", sem papel (J12).
--
-- ⚠️ Ao recriar `_doc_checklist_raw`, `doc_settings_get`, `doc_daily_run` ou
-- `_doc_owner_fits`, partir DESTA.
-- ⚠️ O gatilho da Central NÃO recria função do Asaas: só grava as colunas do
-- termo que `gateway_register_term` (4000) já grava.
--
-- Idempotente. Não apaga dado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) TABELAS
-- -----------------------------------------------------------------------------
create sequence if not exists public.doc_franchise_code_seq;

create table if not exists public.doc_franchise_processes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    default ('FQ-' || lpad(nextval('public.doc_franchise_code_seq')::text, 6, '0')),
  -- Onde os documentos do candidato ficam enquanto não há unidade.
  franchisor_clinic_id uuid not null references public.clinics (id),
  clinic_id uuid references public.clinics (id),
  party_kind text not null check (party_kind in ('pessoa', 'empresa')),
  name text not null check (length(btrim(name)) >= 3),
  document text,
  email text,
  phone text,
  intended_city text,
  cof_delivered_on date,
  cof_version_id uuid references public.doc_versions (id),
  cof_means text,
  precontract_signed_on date,
  contract_signed_on date,
  first_payment_on date,
  legacy boolean not null default false,
  legacy_note text,
  legacy_by uuid references public.profiles (id) on delete set null,
  legacy_at timestamptz,
  closed_kind text check (closed_kind in ('desistiu', 'rescindido', 'encerrado')),
  closed_on date,
  closed_reason text,
  closed_by uuid references public.profiles (id) on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

-- Uma unidade, um processo aberto.
create unique index if not exists doc_franchise_one_open_per_unit
  on public.doc_franchise_processes (clinic_id) where clinic_id is not null and closed_at is null;

alter table public.doc_documents
  add column if not exists franchise_id uuid references public.doc_franchise_processes (id);
create index if not exists doc_documents_franchise_idx
  on public.doc_documents (franchise_id) where franchise_id is not null;

create table if not exists public.doc_contract_closures (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null unique references public.doc_versions (id),
  document_id uuid not null references public.doc_documents (id),
  kind text not null check (kind in ('encerrado', 'rescindido')),
  closed_on date not null,
  reason text not null check (length(btrim(reason)) >= 5),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.doc_implantation_marks (
  clinic_id uuid not null references public.clinics (id),
  step smallint not null check (step between 1 and 7),
  reason text not null check (length(btrim(reason)) >= 5),
  marked_by uuid references public.profiles (id) on delete set null,
  marked_at timestamptz not null default now(),
  primary key (clinic_id, step)
);

alter table public.doc_settings add column if not exists franchise_count_from date;

-- A linha do tempo ganha o encerramento e a rescisão do contrato.
alter table public.doc_events drop constraint if exists doc_events_kind_check;
alter table public.doc_events add constraint doc_events_kind_check check (kind in (
  'criado', 'versao_enviada', 'dispensa_pedida', 'dispensa_aprovada',
  'dispensa_recusada', 'dispensa_revogada',
  'versao_aceita', 'versao_devolvida',
  'protocolo_anexado', 'protocolo_concluido', 'protocolo_caducou',
  'responsavel_definido', 'contrato_encerrado', 'contrato_rescindido'));

-- Leitura só pelas funções (nenhuma regra de leitura nem de escrita).
alter table public.doc_franchise_processes enable row level security;
alter table public.doc_contract_closures enable row level security;
alter table public.doc_implantation_marks enable row level security;

-- O encerramento não se edita nem se apaga.
create or replace function public._doc_closure_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'DOC_IMMUTABLE';
end;
$$;

drop trigger if exists doc_contract_closures_immutable on public.doc_contract_closures;
create trigger doc_contract_closures_immutable
  before update or delete on public.doc_contract_closures
  for each row execute function public._doc_closure_immutable();

-- -----------------------------------------------------------------------------
-- 2) A TRAVA DOS 10 DIAS (J3, J4)
-- -----------------------------------------------------------------------------
-- A COF tem de ser entregue no mínimo 10 dias antes de assinar o pré-contrato
-- ou o contrato e de pagar qualquer taxa (Lei 13.966/2019, art. 2º, §1º).
-- Vale em toda gravação, não só na tela. "Anterior ao sistema" não tem trava e
-- não volta atrás.
create or replace function public._doc_franchise_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_hoje date := public.today_br();
  v_min date;
begin
  if tg_op = 'UPDATE' and old.legacy and not new.legacy then
    raise exception 'LEGACY_LOCKED';
  end if;
  if (new.cof_delivered_on is not null and new.cof_delivered_on > v_hoje)
     or (new.precontract_signed_on is not null and new.precontract_signed_on > v_hoje)
     or (new.contract_signed_on is not null and new.contract_signed_on > v_hoje)
     or (new.first_payment_on is not null and new.first_payment_on > v_hoje) then
    raise exception 'DATE_IN_FUTURE';
  end if;
  if new.legacy then
    return new;
  end if;
  if coalesce(new.precontract_signed_on, new.contract_signed_on, new.first_payment_on) is not null then
    if new.cof_delivered_on is null then
      raise exception 'COF_REQUIRED';
    end if;
    v_min := new.cof_delivered_on + 10;
    if (new.precontract_signed_on is not null and new.precontract_signed_on < v_min)
       or (new.contract_signed_on is not null and new.contract_signed_on < v_min)
       or (new.first_payment_on is not null and new.first_payment_on < v_min) then
      raise exception 'COF_10_DAYS:%', to_char(v_min, 'YYYY-MM-DD');
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists doc_franchise_processes_guard on public.doc_franchise_processes;
create trigger doc_franchise_processes_guard
  before insert or update on public.doc_franchise_processes
  for each row execute function public._doc_franchise_guard();

-- -----------------------------------------------------------------------------
-- 3) O CATÁLOGO: sigilo (J6), a locação (J8) e o dono "franqueado" (J5)
-- -----------------------------------------------------------------------------
update public.doc_types set secrecy = 'restrito'
 where code in ('FRA-01', 'FRA-02', 'FRA-03', 'FRA-04', 'FRA-07', 'FRA-08', 'FRA-09', 'FRA-11')
   and secrecy is distinct from 'restrito';
update public.doc_types set secrecy = 'franqueadora'
 where code = 'FRA-12' and secrecy is distinct from 'franqueadora';
-- Aviso 14 meses antes do fim; a janela da renovatória é de 1 ano a 6 meses.
update public.doc_types set alert_days = array[425, 365, 180]
 where code = 'FRA-07' and alert_days is distinct from array[425, 365, 180];

-- O tipo "franqueado" passa a valer na unidade franqueada. A unidade PRÓPRIA
-- fica de fora pelo checklist (que conhece a `ownership`), não por aqui.
create or replace function public._doc_owner_fits(p_owner_kind text, p_clinic_type public.clinic_type)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_owner_kind
    when 'estabelecimento' then true
    when 'unidade' then p_clinic_type = 'franchise_unit'
    when 'franqueado' then p_clinic_type = 'franchise_unit'
    when 'franqueadora' then p_clinic_type = 'franchisor'
    else false
  end;
$$;

revoke execute on function public._doc_owner_fits(text, public.clinic_type) from public, anon, authenticated;

create or replace function public._doc_franchise_counting()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select st.franchise_count_from <= public.today_br() from public.doc_settings st), false);
$$;

revoke execute on function public._doc_franchise_counting() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4) QUEM PODE (J12)
-- -----------------------------------------------------------------------------
create or replace function public._doc_can_manage_franchise(p_user uuid, p_process uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public.doc_franchise_processes f
     where f.id = p_process
       and (public._doc_user_can(p_user, 'acao.documentos.franquia', f.franchisor_clinic_id)
            or (f.clinic_id is not null
                and public._doc_user_can(p_user, 'acao.documentos.franquia', f.clinic_id))));
$$;

revoke execute on function public._doc_can_manage_franchise(uuid, uuid) from public, anon, authenticated;

-- Vê o processo: quem gere a franquia, e quem vê o sigilo Restrito da unidade
-- ligada (o franqueado dela).
create or replace function public._doc_can_see_franchise(p_user uuid, p_process uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public._doc_can_manage_franchise(p_user, p_process)
      or exists (
        select 1 from public.doc_franchise_processes f
         where f.id = p_process and f.clinic_id is not null
           and public._doc_user_sees_secrecy(p_user, 'restrito', f.clinic_id));
$$;

revoke execute on function public._doc_can_see_franchise(uuid, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5) A ETAPA (anda pelos fatos) e a COF em vigor
-- -----------------------------------------------------------------------------
-- A versão em vigor da COF: a do FRA-01 da franqueadora do processo.
create or replace function public._doc_cof_current(p_franchisor uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.current_version_id
    from public.doc_documents d
    join public.doc_types t on t.id = d.type_id and t.code = 'FRA-01'
   where d.clinic_id = p_franchisor and d.subject_key is null
   limit 1;
$$;

revoke execute on function public._doc_cof_current(uuid) from public, anon, authenticated;

create or replace function public._doc_franchise_stage(p_process uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when f.closed_at is not null then 'encerrado'
    when f.clinic_id is not null and c.go_live_on is not null and c.go_live_on <= public.today_br() then 'em_operacao'
    when f.clinic_id is not null then 'implantacao'
    when f.contract_signed_on is not null then 'contrato'
    when f.precontract_signed_on is not null then 'pre_contrato'
    when f.cof_delivered_on is not null then 'cof_entregue'
    else 'candidato'
  end
    from public.doc_franchise_processes f
    left join public.clinics c on c.id = f.clinic_id
   where f.id = p_process;
$$;

revoke execute on function public._doc_franchise_stage(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6) GRAVAR O PROCESSO
-- -----------------------------------------------------------------------------
-- Criar ou editar os dados da parte. A franqueadora vem da escolha na criação
-- e não muda depois.
create or replace function public.doc_franchise_save(
  p_id uuid,
  p_franchisor_clinic_id uuid,
  p_party_kind text,
  p_name text,
  p_document text,
  p_email text,
  p_phone text,
  p_intended_city text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid := p_id;
  v_doc text := nullif(regexp_replace(coalesce(p_document, ''), '\D', '', 'g'), '');
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_party_kind not in ('pessoa', 'empresa') then
    raise exception 'BAD_KIND';
  end if;
  if length(btrim(coalesce(p_name, ''))) < 3 then
    raise exception 'NAME_REQUIRED';
  end if;
  if v_doc is not null and length(v_doc) <> (case p_party_kind when 'pessoa' then 11 else 14 end) then
    raise exception 'BAD_DOCUMENT';
  end if;

  if v_id is null then
    if not exists (select 1 from public.clinics c where c.id = p_franchisor_clinic_id and c.type = 'franchisor') then
      raise exception 'NOT_FOUND';
    end if;
    if not public._doc_user_can(v_uid, 'acao.documentos.franquia', p_franchisor_clinic_id) then
      raise exception 'NOT_ALLOWED';
    end if;
    insert into public.doc_franchise_processes
      (franchisor_clinic_id, party_kind, name, document, email, phone, intended_city, created_by, updated_by)
    values (p_franchisor_clinic_id, p_party_kind, btrim(p_name), v_doc,
            nullif(btrim(coalesce(p_email, '')), ''), nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), ''),
            nullif(btrim(coalesce(p_intended_city, '')), ''), v_uid, v_uid)
    returning id into v_id;
  else
    if not public._doc_can_manage_franchise(v_uid, v_id) then
      raise exception 'NOT_ALLOWED';
    end if;
    update public.doc_franchise_processes
       set party_kind = p_party_kind, name = btrim(p_name), document = v_doc,
           email = nullif(btrim(coalesce(p_email, '')), ''),
           phone = nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), ''),
           intended_city = nullif(btrim(coalesce(p_intended_city, '')), ''),
           updated_at = now(), updated_by = v_uid
     where id = v_id and closed_at is null;
    if not found then
      raise exception 'CLOSED';
    end if;
  end if;
  return v_id;
end;
$$;

revoke execute on function public.doc_franchise_save(uuid, uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.doc_franchise_save(uuid, uuid, text, text, text, text, text, text) to authenticated;

-- As datas da franquia. A entrega da COF grava QUAL versão foi entregue (a em
-- vigor no dia do registro). A trava dos 10 dias é do gatilho.
create or replace function public.doc_franchise_set_dates(
  p_id uuid,
  p_cof_delivered_on date,
  p_cof_means text,
  p_precontract_signed_on date,
  p_contract_signed_on date,
  p_first_payment_on date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_f public.doc_franchise_processes;
  v_cof uuid;
begin
  select * into v_f from public.doc_franchise_processes where id = p_id for update;
  if v_f.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if not public._doc_can_manage_franchise(v_uid, p_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_f.closed_at is not null then
    raise exception 'CLOSED';
  end if;
  v_cof := v_f.cof_version_id;
  if p_cof_delivered_on is distinct from v_f.cof_delivered_on then
    v_cof := case when p_cof_delivered_on is null then null
                  else public._doc_cof_current(v_f.franchisor_clinic_id) end;
    if p_cof_delivered_on is not null and v_cof is null and not v_f.legacy then
      raise exception 'COF_NOT_PUBLISHED';
    end if;
  end if;
  update public.doc_franchise_processes
     set cof_delivered_on = p_cof_delivered_on,
         cof_version_id = v_cof,
         cof_means = nullif(btrim(coalesce(p_cof_means, '')), ''),
         precontract_signed_on = p_precontract_signed_on,
         contract_signed_on = p_contract_signed_on,
         first_payment_on = p_first_payment_on,
         updated_at = now(), updated_by = v_uid
   where id = p_id;
end;
$$;

revoke execute on function public.doc_franchise_set_dates(uuid, date, text, date, date, date) from public, anon, authenticated;
grant execute on function public.doc_franchise_set_dates(uuid, date, text, date, date, date) to authenticated;

-- "Anterior ao sistema" (J4): sem a trava, com quem e quando. Não volta atrás.
create or replace function public.doc_franchise_mark_legacy(p_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if not public._doc_can_manage_franchise(v_uid, p_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;
  update public.doc_franchise_processes
     set legacy = true, legacy_note = btrim(p_note), legacy_by = v_uid, legacy_at = now(),
         updated_at = now(), updated_by = v_uid
   where id = p_id and not legacy and closed_at is null;
  if not found then
    raise exception 'ALREADY_LEGACY';
  end if;
end;
$$;

revoke execute on function public.doc_franchise_mark_legacy(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_franchise_mark_legacy(uuid, text) to authenticated;

-- Ligar à unidade: só unidade FRANQUEADA, sem outro processo aberto. Os
-- documentos do processo passam a ser da unidade (e entram no checklist dela).
create or replace function public.doc_franchise_link_unit(p_id uuid, p_clinic_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_f public.doc_franchise_processes;
  v_c public.clinics;
  v_conflito text;
begin
  select * into v_f from public.doc_franchise_processes where id = p_id for update;
  select * into v_c from public.clinics where id = p_clinic_id;
  if v_f.id is null or v_c.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if not public._doc_can_manage_franchise(v_uid, p_id)
     or not public._doc_user_can(v_uid, 'acao.documentos.franquia', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_f.closed_at is not null then
    raise exception 'CLOSED';
  end if;
  if v_f.clinic_id is not null then
    raise exception 'ALREADY_LINKED';
  end if;
  if v_c.type <> 'franchise_unit' or v_c.ownership <> 'franchised' then
    raise exception 'UNIT_NOT_FRANCHISED';
  end if;
  if exists (select 1 from public.doc_franchise_processes x
              where x.clinic_id = p_clinic_id and x.closed_at is null) then
    raise exception 'UNIT_HAS_PROCESS';
  end if;
  -- A unidade já tem um documento do mesmo tipo (enviado antes, sem processo).
  select string_agg(u.code, ', ') into v_conflito
    from public.doc_documents d
    join public.doc_documents u
      on u.clinic_id = p_clinic_id and u.type_id = d.type_id and u.subject_key is null
   where d.franchise_id = p_id;
  if v_conflito is not null then
    raise exception 'UNIT_HAS_DOCUMENT:%', v_conflito;
  end if;

  update public.doc_franchise_processes
     set clinic_id = p_clinic_id, updated_at = now(), updated_by = v_uid
   where id = p_id;
  update public.doc_documents
     set clinic_id = p_clinic_id, subject_key = null
   where franchise_id = p_id;
  update public.doc_renewals rn set clinic_id = p_clinic_id
    from public.doc_documents d
   where d.id = rn.document_id and d.franchise_id = p_id and rn.status = 'aberto';
  -- Os documentos que a unidade já tinha, sem processo, passam a ser dele.
  update public.doc_documents d
     set franchise_id = p_id
    from public.doc_types t
   where t.id = d.type_id and t.owner_kind = 'franqueado'
     and d.clinic_id = p_clinic_id and d.subject_key is null and d.franchise_id is null;
end;
$$;

revoke execute on function public.doc_franchise_link_unit(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_franchise_link_unit(uuid, uuid) to authenticated;

-- Encerrar (desistiu, rescindiu, encerrou): com motivo. Os documentos ficam
-- no processo (saem do checklist da unidade, que volta a pedir os dela).
create or replace function public.doc_franchise_close(p_id uuid, p_kind text, p_on date, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if not public._doc_can_manage_franchise(v_uid, p_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_kind not in ('desistiu', 'rescindido', 'encerrado') then
    raise exception 'BAD_KIND';
  end if;
  if p_on is null or p_on > public.today_br() then
    raise exception 'DATE_IN_FUTURE';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;
  update public.doc_franchise_processes
     set closed_kind = p_kind, closed_on = p_on, closed_reason = btrim(p_reason),
         closed_by = v_uid, closed_at = now(), updated_at = now(), updated_by = v_uid
   where id = p_id and closed_at is null;
  if not found then
    raise exception 'CLOSED';
  end if;
  update public.doc_documents
     set subject_key = 'franchise:' || p_id::text
   where franchise_id = p_id and subject_key is null;
end;
$$;

revoke execute on function public.doc_franchise_close(uuid, text, date, text) from public, anon, authenticated;
grant execute on function public.doc_franchise_close(uuid, text, date, text) to authenticated;

-- Preparar o envio de um documento do franqueado: na unidade ligada, ou na
-- franqueadora enquanto o candidato não tem unidade. A permissão é a de envio
-- que já existe (no lugar onde o documento fica).
create or replace function public.doc_franchise_prepare_upload(p_id uuid, p_type_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_f public.doc_franchise_processes;
  v_type public.doc_types;
  v_clinic uuid;
  v_subject text;
  v_doc uuid;
begin
  select * into v_f from public.doc_franchise_processes where id = p_id;
  select * into v_type from public.doc_types where id = p_type_id;
  if v_f.id is null or v_type.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if v_type.owner_kind <> 'franqueado' or not v_type.active then
    raise exception 'TYPE_NOT_FOR_FRANCHISE';
  end if;
  if v_f.closed_at is not null then
    raise exception 'CLOSED';
  end if;
  v_clinic := coalesce(v_f.clinic_id, v_f.franchisor_clinic_id);
  v_subject := case when v_f.clinic_id is null then 'franchise:' || p_id::text end;
  if v_uid is null or not public.doc_can_send(p_type_id, v_clinic) then
    raise exception 'NOT_ALLOWED';
  end if;

  select id into v_doc from public.doc_documents d
   where d.clinic_id = v_clinic and d.type_id = p_type_id
     and d.subject_key is not distinct from v_subject;
  if v_doc is null then
    insert into public.doc_documents (clinic_id, type_id, subject_key, franchise_id, created_by)
    values (v_clinic, p_type_id, v_subject, p_id, v_uid)
    returning id into v_doc;
    insert into public.doc_events (clinic_id, type_id, document_id, kind, actor)
    values (v_clinic, p_type_id, v_doc, 'criado', v_uid);
  else
    update public.doc_documents set franchise_id = p_id where id = v_doc and franchise_id is null;
  end if;
  return v_doc;
end;
$$;

revoke execute on function public.doc_franchise_prepare_upload(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_franchise_prepare_upload(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) LER O PROCESSO
-- -----------------------------------------------------------------------------
create or replace function public.doc_franchise_list()
returns table (
  id uuid,
  code text,
  party_kind text,
  name text,
  intended_city text,
  franchisor_clinic_id uuid,
  clinic_id uuid,
  clinic_name text,
  stage text,
  cof_delivered_on date,
  earliest_signing_on date,
  precontract_signed_on date,
  contract_signed_on date,
  first_payment_on date,
  legacy boolean,
  cof_outdated boolean,
  closed_kind text,
  closed_on date,
  can_manage boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.code, f.party_kind, f.name, f.intended_city, f.franchisor_clinic_id,
         f.clinic_id, c.name, public._doc_franchise_stage(f.id),
         f.cof_delivered_on,
         case when f.cof_delivered_on is not null and not f.legacy then f.cof_delivered_on + 10 end,
         f.precontract_signed_on, f.contract_signed_on, f.first_payment_on, f.legacy,
         (f.cof_version_id is not null and f.contract_signed_on is null and f.closed_at is null
          and f.cof_version_id is distinct from public._doc_cof_current(f.franchisor_clinic_id)),
         f.closed_kind, f.closed_on,
         public._doc_can_manage_franchise((select auth.uid()), f.id)
    from public.doc_franchise_processes f
    left join public.clinics c on c.id = f.clinic_id
   where public._doc_can_see_franchise((select auth.uid()), f.id)
   order by (f.closed_at is not null), f.created_at desc;
$$;

revoke execute on function public.doc_franchise_list() from public, anon, authenticated;
grant execute on function public.doc_franchise_list() to authenticated;

create or replace function public.doc_franchise_card(p_code text)
returns table (
  id uuid,
  code text,
  party_kind text,
  name text,
  document text,
  email text,
  phone text,
  intended_city text,
  franchisor_clinic_id uuid,
  franchisor_name text,
  clinic_id uuid,
  clinic_name text,
  stage text,
  cof_delivered_on date,
  cof_means text,
  cof_version_no integer,
  cof_current_no integer,
  earliest_signing_on date,
  precontract_signed_on date,
  contract_signed_on date,
  first_payment_on date,
  legacy boolean,
  legacy_note text,
  legacy_at timestamptz,
  closed_kind text,
  closed_on date,
  closed_reason text,
  can_manage boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.code, f.party_kind, f.name, f.document, f.email, f.phone, f.intended_city,
         f.franchisor_clinic_id, fr.name, f.clinic_id, c.name, public._doc_franchise_stage(f.id),
         f.cof_delivered_on, f.cof_means,
         (select v.version_no from public.doc_versions v where v.id = f.cof_version_id),
         (select v.version_no from public.doc_versions v
           where v.id = public._doc_cof_current(f.franchisor_clinic_id)),
         case when f.cof_delivered_on is not null and not f.legacy then f.cof_delivered_on + 10 end,
         f.precontract_signed_on, f.contract_signed_on, f.first_payment_on,
         f.legacy, f.legacy_note, f.legacy_at,
         f.closed_kind, f.closed_on, f.closed_reason,
         public._doc_can_manage_franchise((select auth.uid()), f.id)
    from public.doc_franchise_processes f
    join public.clinics fr on fr.id = f.franchisor_clinic_id
    left join public.clinics c on c.id = f.clinic_id
   where f.code = upper(btrim(p_code))
     and public._doc_can_see_franchise((select auth.uid()), f.id);
$$;

revoke execute on function public.doc_franchise_card(text) from public, anon, authenticated;
grant execute on function public.doc_franchise_card(text) to authenticated;

-- A situação de um documento firmado, sem a nota (vale para o processo e para
-- a implantação). Contrato encerrado volta a pedir um novo; renovação
-- automática não vence.
create or replace function public._doc_doc_state(p_document uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with d as (
    select d.id, d.current_version_id, cur.valid_until, cur.extra,
           (select max(x) from unnest(t.alert_days) x) as max_alert,
           exists (select 1 from public.doc_contract_closures cl where cl.version_id = cur.id) as fechado,
           (select v.id from public.doc_versions v
             where v.document_id = d.id and v.version_no > coalesce(cur.version_no, 0)
             order by v.version_no desc limit 1) as nv
      from public.doc_documents d
      join public.doc_types t on t.id = d.type_id
      left join public.doc_versions cur on cur.id = d.current_version_id
     where d.id = p_document
  )
  select case
    when d.id is null then 'pendente'
    when d.current_version_id is null or d.fechado then
      case
        when d.nv is not null and not exists (select 1 from public.doc_version_reviews r where r.version_id = d.nv) then 'em_conferencia'
        when exists (select 1 from public.doc_version_reviews r where r.version_id = d.nv and r.decision = 'devolvida') then 'devolvido'
        when d.fechado then 'encerrado'
        else 'pendente'
      end
    when coalesce(d.extra ->> 'renovacao_automatica', '') = 'true' then 'em_dia'
    when d.valid_until is not null and d.valid_until < public.today_br() then 'vencido'
    when d.valid_until is not null and d.max_alert is not null
         and d.valid_until - public.today_br() <= d.max_alert then 'a_vencer'
    else 'em_dia'
  end
    from (select 1) one
    left join d on true;
$$;

revoke execute on function public._doc_doc_state(uuid) from public, anon, authenticated;

-- Os documentos do processo, um por tipo "franqueado".
create or replace function public.doc_franchise_items(p_id uuid)
returns table (
  type_id uuid,
  type_code text,
  type_name text,
  criticality smallint,
  family text,
  document_id uuid,
  document_code text,
  version_no integer,
  issued_on date,
  valid_until date,
  situacao text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_f public.doc_franchise_processes;
begin
  select * into v_f from public.doc_franchise_processes where id = p_id;
  if v_f.id is null or not public._doc_can_see_franchise((select auth.uid()), p_id) then
    return;
  end if;
  return query
  select t.id, t.code, t.name, t.criticality, t.family, d.id, d.code, cur.version_no,
         cur.issued_on, cur.valid_until, public._doc_doc_state(d.id)
    from public.doc_types t
    left join lateral (
      select x.* from public.doc_documents x
       where x.type_id = t.id
         and ((v_f.clinic_id is not null and v_f.closed_at is null
               and x.clinic_id = v_f.clinic_id and x.subject_key is null)
              or x.franchise_id = p_id)
       order by (x.subject_key is null) desc, x.created_at desc
       limit 1
    ) d on true
    left join public.doc_versions cur on cur.id = d.current_version_id
   where t.active and t.owner_kind = 'franqueado'
   order by t.criticality desc, t.code;
end;
$$;

revoke execute on function public.doc_franchise_items(uuid) from public, anon, authenticated;
grant execute on function public.doc_franchise_items(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 8) CONTRATOS: encerrar e a biblioteca (J7, J13)
-- -----------------------------------------------------------------------------
-- Encerrar ou rescindir a versão em vigor de um contrato. Quem pode: quem pode
-- enviar o documento.
create or replace function public.doc_contract_close(p_document_id uuid, p_kind text, p_on date, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_doc public.doc_documents;
  v_type public.doc_types;
begin
  select * into v_doc from public.doc_documents where id = p_document_id for update;
  if v_doc.id is null then
    raise exception 'NOT_FOUND';
  end if;
  select * into v_type from public.doc_types where id = v_doc.type_id;
  if v_type.family <> 'contrato' then
    raise exception 'NOT_A_CONTRACT';
  end if;
  if v_uid is null or not (
       case when v_doc.staff_member_id is null then public.doc_can_send(v_doc.type_id, v_doc.clinic_id)
            else public._doc_can_send_person(v_uid, v_doc.staff_member_id, v_doc.type_id) end) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_doc.current_version_id is null then
    raise exception 'NO_CURRENT_VERSION';
  end if;
  if p_kind not in ('encerrado', 'rescindido') then
    raise exception 'BAD_KIND';
  end if;
  if p_on is null or p_on > public.today_br() then
    raise exception 'DATE_IN_FUTURE';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;
  if exists (select 1 from public.doc_contract_closures where version_id = v_doc.current_version_id) then
    raise exception 'ALREADY_CLOSED';
  end if;
  insert into public.doc_contract_closures (version_id, document_id, kind, closed_on, reason, created_by)
  values (v_doc.current_version_id, v_doc.id, p_kind, p_on, btrim(p_reason), v_uid);
  insert into public.doc_events (clinic_id, type_id, document_id, kind, actor, note)
  values (v_doc.clinic_id, v_doc.type_id, v_doc.id, 'contrato_' || p_kind, v_uid,
          'Em ' || to_char(p_on, 'DD/MM/YYYY') || ': ' || btrim(p_reason));
end;
$$;

revoke execute on function public.doc_contract_close(uuid, text, date, text) from public, anon, authenticated;
grant execute on function public.doc_contract_close(uuid, text, date, text) to authenticated;

-- A biblioteca: todo contrato firmado que a pessoa pode ver. A contraparte vem
-- do processo (franqueado), do fornecedor, da pessoa ou do nome informado.
create or replace function public.doc_contracts_list(p_clinic_id uuid default null)
returns table (
  document_id uuid,
  document_code text,
  clinic_id uuid,
  clinic_name text,
  type_code text,
  type_name text,
  criticality smallint,
  secrecy text,
  version_no integer,
  aditivos integer,
  counterpart text,
  counterpart_kind text,
  starts_on date,
  ends_on date,
  auto_renew boolean,
  notice_days integer,
  situacao text,
  closed_kind text,
  closed_on date,
  franchise_code text,
  staff_code text
)
language sql
stable
security definer
set search_path = ''
as $$
  with vis as (
    select d.*, t.code as t_code, t.name as t_name, t.criticality as t_crit, t.secrecy as t_sec
      from public.doc_documents d
      join public.doc_types t on t.id = d.type_id and t.family = 'contrato'
     where d.current_version_id is not null
       and (p_clinic_id is null or d.clinic_id = p_clinic_id)
       and case when d.staff_member_id is null
                then public._doc_user_sees_secrecy((select auth.uid()), t.secrecy, d.clinic_id)
                else public._doc_user_sees_person((select auth.uid()), d.staff_member_id, t.secrecy) end
  )
  select v.id, v.code, v.clinic_id, c.name, v.t_code, v.t_name, v.t_crit, v.t_sec,
         cur.version_no,
         (select count(*)::integer from public.doc_versions a
           where a.document_id = v.id and coalesce(a.extra ->> 'aditivo', '') = 'true'),
         coalesce(
           case cur.extra ->> 'contraparte_tipo'
             when 'fornecedor' then (select s.name from public.suppliers s
                                      where s.id::text = cur.extra ->> 'contraparte_id')
             else nullif(btrim(coalesce(cur.extra ->> 'contraparte_nome', '')), '')
           end,
           (select f.name from public.doc_franchise_processes f where f.id = v.franchise_id),
           (select s.full_name from public.staff_members s where s.id = v.staff_member_id)),
         case when v.franchise_id is not null then 'franqueado'
              when v.staff_member_id is not null then 'pessoa'
              else nullif(cur.extra ->> 'contraparte_tipo', '') end,
         case when coalesce(cur.extra ->> 'inicio', '') ~ '^\d{4}-\d{2}-\d{2}$'
              then (cur.extra ->> 'inicio')::date end,
         cur.valid_until,
         coalesce(cur.extra ->> 'renovacao_automatica', '') = 'true',
         case when coalesce(cur.extra ->> 'aviso_previo_dias', '') ~ '^\d{1,4}$'
              then (cur.extra ->> 'aviso_previo_dias')::integer end,
         public._doc_doc_state(v.id),
         cl.kind, cl.closed_on,
         (select f.code from public.doc_franchise_processes f where f.id = v.franchise_id),
         (select s.code from public.staff_members s where s.id = v.staff_member_id)
    from vis v
    join public.clinics c on c.id = v.clinic_id
    join public.doc_versions cur on cur.id = v.current_version_id
    left join public.doc_contract_closures cl on cl.version_id = cur.id
   order by c.name, v.t_code, v.code;
$$;

revoke execute on function public.doc_contracts_list(uuid) from public, anon, authenticated;
grant execute on function public.doc_contracts_list(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 9) A IMPLANTAÇÃO (J9)
-- -----------------------------------------------------------------------------
-- O documento de um tipo na unidade, na situação "boa" (em dia, a vencer ou
-- em renovação). Devolve verdadeiro/falso.
create or replace function public._doc_unit_doc_ok(p_clinic_id uuid, p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select public._doc_doc_state(d.id) in ('em_dia', 'a_vencer')
           or exists (select 1 from public.doc_renewals rn
                       where rn.document_id = d.id and rn.status = 'aberto'
                         and rn.expires_on >= public.today_br())
      from public.doc_documents d
      join public.doc_types t on t.id = d.type_id and t.code = p_code
     where d.clinic_id = p_clinic_id and d.subject_key is null
     limit 1), false);
$$;

revoke execute on function public._doc_unit_doc_ok(uuid, text) from public, anon, authenticated;

create or replace function public._doc_implantation_raw(p_clinic_id uuid)
returns table (step smallint, ok boolean, manual boolean, detail text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c public.clinics;
  v_f public.doc_franchise_processes;
  v_propria boolean;
  v_faltam text;
  v_ok boolean;
  v_detail text;
  v_central boolean;
  v_cro record;
  v_n integer;
begin
  select * into v_c from public.clinics where id = p_clinic_id;
  if v_c.id is null then
    return;
  end if;
  v_propria := v_c.ownership <> 'franchised';
  select * into v_f from public.doc_franchise_processes
   where clinic_id = p_clinic_id and closed_at is null;

  -- 1. COF e 10 dias.
  if v_propria then
    v_ok := true; v_detail := 'Unidade própria: não há COF nem contrato de franquia';
  elsif v_f.id is null then
    v_ok := false; v_detail := 'Ligue o franqueado (FQ-) a esta unidade em Documentos, Franquia';
  elsif v_f.legacy then
    v_ok := true; v_detail := v_f.code || ': anterior ao sistema';
  elsif v_f.cof_delivered_on is null then
    v_ok := false; v_detail := v_f.code || ': registre a entrega da COF';
  else
    v_ok := public._doc_unit_doc_ok(p_clinic_id, 'FRA-02');
    v_detail := v_f.code || ': COF entregue em ' || to_char(v_f.cof_delivered_on, 'DD/MM/YYYY') ||
                case when v_ok then '' else '; falta o recibo (FRA-02) aceito' end;
  end if;
  step := 1; ok := v_ok; manual := false; detail := v_detail; return next;

  -- 2. Contrato de franquia, com o anexo LGPD e a confidencialidade.
  if v_propria then
    v_ok := true; v_detail := 'Unidade própria';
  else
    select string_agg(x.nome, ', ' order by x.code) into v_faltam
      from (values ('FRA-04', 'contrato de franquia'), ('FRA-08', 'anexo de proteção de dados'),
                   ('FRA-11', 'termo de confidencialidade')) as x(code, nome)
     where not public._doc_unit_doc_ok(p_clinic_id, x.code);
    v_ok := v_faltam is null;
    v_detail := case when v_ok then 'Contrato, anexo LGPD e confidencialidade em dia' else 'Falta: ' || v_faltam end;
  end if;
  step := 2; ok := v_ok; manual := false; detail := v_detail; return next;

  -- 3. Ponto.
  v_ok := public._doc_unit_doc_ok(p_clinic_id, 'FRA-07');
  step := 3; ok := v_ok; manual := false;
  detail := case when v_ok then 'Locação do ponto em dia' else 'Falta a locação do ponto (FRA-07)' end;
  return next;

  -- 4. Licenças para abrir: os itens de peso 5 do checklist da unidade.
  select count(*)::integer, string_agg(r.type_name, '; ' order by r.type_name)
    into v_n, v_faltam
    from public._doc_checklist_raw(p_clinic_id) r
   where r.criticality = 5 and r.family <> 'normativo' and r.type_code not like 'FRA-%'
     and r.situacao not in ('em_dia', 'a_vencer', 'em_renovacao', 'fora', 'nao_se_aplica', 'em_implantacao');
  v_ok := v_faltam is null;
  step := 4; ok := v_ok; manual := false;
  detail := case when v_ok then 'Itens que impedem funcionar em dia' else 'Falta: ' || left(v_faltam, 600) end;
  return next;

  -- 5. Equipe: gerente e ao menos um dentista com o CRO em dia.
  select b.total, b.em_dia + b.a_vencer + b.em_renovacao as ok_cro into v_cro
    from public._doc_people_by_type(p_clinic_id) b
   where b.type_code = 'CRO-05';
  v_ok := exists (select 1 from public.user_clinic_roles_all r
                   where r.clinic_id = p_clinic_id and r.role = 'unit_manager'
                     and (r.ends_at is null or r.ends_at > now()))
          and coalesce(v_cro.ok_cro, 0) > 0;
  step := 5; ok := v_ok; manual := false;
  detail := case when v_ok then 'Gerente e dentista com o CRO em dia'
                 else 'Precisa de gerente e de ao menos um dentista com o CRO em dia (dentistas com CRO: ' ||
                      coalesce(v_cro.ok_cro, 0) || ')' end;
  return next;

  -- 6. Asaas: termo de autorização aceito e a Central pronta.
  begin
    select coalesce(bool_and(rr.ok), false) into v_central from public._central_readiness_raw(p_clinic_id) rr;
  exception when others then
    v_central := false;
  end;
  v_ok := public._doc_unit_doc_ok(p_clinic_id, 'FRA-09');
  step := 6; ok := v_ok and coalesce(v_central, false); manual := false;
  detail := case when v_ok and v_central then 'Termo aceito e a conta pronta na Central'
                 when v_ok then 'Termo aceito; a conta ainda não está pronta na Central'
                 else 'Falta o termo de autorização da conta Asaas (FRA-09)' end;
  return next;

  -- 7. Inauguração.
  v_ok := v_c.go_live_on is not null and v_c.go_live_on <= public.today_br();
  step := 7; ok := v_ok; manual := false;
  detail := case when v_ok then 'Em operação desde ' || to_char(v_c.go_live_on, 'DD/MM/YYYY')
                 when v_c.go_live_on is not null then 'Inauguração prevista para ' || to_char(v_c.go_live_on, 'DD/MM/YYYY')
                 else 'Sem data de início de operação' end;
  return next;
end;
$$;

revoke execute on function public._doc_implantation_raw(uuid) from public, anon, authenticated;

-- A tela: uma linha por unidade × etapa, só das unidades em que a pessoa gere
-- a franquia. A etapa dada como pronta à mão vence a medida, com o motivo.
create or replace function public.doc_implantation(p_clinic_id uuid default null)
returns table (
  clinic_id uuid,
  clinic_name text,
  ownership text,
  franchise_code text,
  step smallint,
  ok boolean,
  manual boolean,
  detail text
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.ownership,
         (select f.code from public.doc_franchise_processes f
           where f.clinic_id = c.id and f.closed_at is null),
         r.step,
         r.ok or m.clinic_id is not null,
         m.clinic_id is not null and not r.ok,
         case when m.clinic_id is not null and not r.ok then 'Dado como pronto: ' || m.reason else r.detail end
    from public.clinics c
    cross join lateral public._doc_implantation_raw(c.id) r
    left join public.doc_implantation_marks m on m.clinic_id = c.id and m.step = r.step
   where c.type = 'franchise_unit' and c.is_active
     and (p_clinic_id is null or c.id = p_clinic_id)
     and public._doc_user_can((select auth.uid()), 'acao.documentos.franquia', c.id)
   order by c.name, r.step;
$$;

revoke execute on function public.doc_implantation(uuid) from public, anon, authenticated;
grant execute on function public.doc_implantation(uuid) to authenticated;

create or replace function public.doc_implantation_mark(p_clinic_id uuid, p_step smallint, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public._doc_user_can(v_uid, 'acao.documentos.franquia', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_step is null or p_step not between 1 and 7 then
    raise exception 'BAD_STEP';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;
  insert into public.doc_implantation_marks (clinic_id, step, reason, marked_by)
  values (p_clinic_id, p_step, btrim(p_reason), v_uid)
  on conflict (clinic_id, step) do update
     set reason = excluded.reason, marked_by = excluded.marked_by, marked_at = now();
end;
$$;

revoke execute on function public.doc_implantation_mark(uuid, smallint, text) from public, anon, authenticated;
grant execute on function public.doc_implantation_mark(uuid, smallint, text) to authenticated;

create or replace function public.doc_implantation_unmark(p_clinic_id uuid, p_step smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public._doc_user_can(v_uid, 'acao.documentos.franquia', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  delete from public.doc_implantation_marks where clinic_id = p_clinic_id and step = p_step;
end;
$$;

revoke execute on function public.doc_implantation_unmark(uuid, smallint) from public, anon, authenticated;
grant execute on function public.doc_implantation_unmark(uuid, smallint) to authenticated;

-- -----------------------------------------------------------------------------
-- 10) A CENTRAL DO ASAAS (J10)
-- -----------------------------------------------------------------------------
-- O FRA-09 que passa a valer numa unidade preenche o termo da conta Asaas
-- dela, como o "Registrar o termo" da Central faz à mão. Nunca derruba a
-- gravação do documento: erro vira aviso no log do banco.
create or replace function public._doc_fra09_to_central()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_v public.doc_versions;
  v_nome text;
begin
  begin
    if new.current_version_id is null
       or new.current_version_id is not distinct from old.current_version_id
       or new.subject_key is not null
       or not exists (select 1 from public.doc_types t where t.id = new.type_id and t.code = 'FRA-09')
       or not exists (select 1 from public.clinics c where c.id = new.clinic_id and c.type = 'franchise_unit') then
      return new;
    end if;
    select * into v_v from public.doc_versions where id = new.current_version_id;
    select f.name into v_nome from public.doc_franchise_processes f where f.id = new.franchise_id;
    update public.gateway_accounts a
       set term_signed_on = coalesce(v_v.issued_on, public.today_br()),
           term_signed_by_name = coalesce(v_nome, 'Conforme o documento ' || new.code),
           term_note = 'Documento ' || new.code || ', versão ' || v_v.version_no || ' (módulo Documentos)',
           term_registered_at = now(),
           term_registered_by = v_v.created_by
     where a.clinic_id = new.clinic_id and a.owner_type = 'unit' and a.status <> 'disabled';
  exception when others then
    raise warning 'doc FRA-09 para a Central: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke execute on function public._doc_fra09_to_central() from public, anon, authenticated;

drop trigger if exists doc_documents_fra09_to_central on public.doc_documents;
create trigger doc_documents_fra09_to_central
  after update of current_version_id on public.doc_documents
  for each row execute function public._doc_fra09_to_central();

-- O atalho da Central para o documento: o FRA-09 em vigor da unidade.
create or replace function public.doc_central_term_document(p_clinic_id uuid)
returns table (document_code text, version_no integer, issued_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select d.code, v.version_no, v.issued_on
    from public.doc_documents d
    join public.doc_types t on t.id = d.type_id and t.code = 'FRA-09'
    join public.doc_versions v on v.id = d.current_version_id
   where d.clinic_id = p_clinic_id and d.subject_key is null
     and public._doc_user_sees_secrecy((select auth.uid()), t.secrecy, p_clinic_id)
   limit 1;
$$;

revoke execute on function public.doc_central_term_document(uuid) from public, anon, authenticated;
grant execute on function public.doc_central_term_document(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 11) CONFIGURAÇÃO (J11)
-- -----------------------------------------------------------------------------
create or replace function public.doc_save_franchise_settings(p_count_from date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.doc_can('acao.documentos.configurar', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  update public.doc_settings
     set franchise_count_from = p_count_from, updated_at = now(), updated_by = v_uid
   where id;
end;
$$;

revoke execute on function public.doc_save_franchise_settings(date) from public, anon, authenticated;
grant execute on function public.doc_save_franchise_settings(date) to authenticated;

-- Recriada a partir da 5008: a data dos documentos do franqueado (J11).
drop function if exists public.doc_settings_get();
create or replace function public.doc_settings_get()
returns table (people_count_from date, people_self_service boolean, people_counting boolean,
               equipment_count_from date, equipment_counting boolean,
               franchise_count_from date, franchise_counting boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select st.people_count_from, st.people_self_service, public._doc_people_counting(),
         st.equipment_count_from, public._doc_equipment_counting(),
         st.franchise_count_from, public._doc_franchise_counting()
    from public.doc_settings st
   where (select auth.uid()) is not null;
$$;

revoke execute on function public.doc_settings_get() from public, anon, authenticated;
grant execute on function public.doc_settings_get() to authenticated;

-- -----------------------------------------------------------------------------
-- 12) O CHECKLIST
-- -----------------------------------------------------------------------------
-- Recriada a partir da 5008: o franqueado só na unidade franqueada, o
-- contrato encerrado e o que renova sozinho, a janela da renovatória e a data
-- de início dos documentos do franqueado. Ao recriar, partir DESTA.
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
  v_serie record;
  v_conta boolean := public._doc_people_counting();
  v_conta_eq boolean := public._doc_equipment_counting();
  v_leitura record;
  v_conflito text;
  v_ownership text;
  v_conta_fq boolean := public._doc_franchise_counting();
begin
  select c.type, c.ownership into v_type, v_ownership from public.clinics c where c.id = p_clinic_id;
  if v_type is null then
    raise exception 'CLINIC_NOT_FOUND';
  end if;
  select * into v_serie from public._doc_norm_serie_summary(p_clinic_id);
  select * into v_leitura from public._doc_serie_reading(p_clinic_id);
  v_conflito := public._doc_equipment_answer_conflict(p_clinic_id);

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
       and t.family <> 'normativo'
       and public._doc_owner_fits(t.owner_kind, v_type)
       -- Os documentos do franqueado só na unidade FRANQUEADA (DOC6a, J5).
       and (t.owner_kind <> 'franqueado' or v_ownership = 'franchised')
  ),
  linhas as (
    select b.*, d.id as doc_id, d.code as doc_code,
           cur.version_no as cur_no, cur.issued_on as cur_issued, cur.valid_until as cur_valid,
           cur.extra as cur_extra, cl.id as cl_id, cl.kind as cl_kind, cl.closed_on as cl_on, cl.reason as cl_reason,
           nv.id as nv_id, nv.version_no as nv_no, rv.decision as nv_decision, rv.note as nv_note,
           rn.id as rn_id, rn.number as rn_number, rn.requested_on as rn_requested, rn.expires_on as rn_expires,
           w.id as w_id, w.status as w_status, w.reason as w_reason,
           a.user_id as a_user, pa.full_name as a_name,
           (select max(x) from unnest(b.alert_days) x) as max_alert
      from base b
      left join public.doc_documents d
        on d.clinic_id = p_clinic_id and d.type_id = b.id and d.subject_key is null
      left join public.doc_versions cur on cur.id = d.current_version_id
      left join public.doc_contract_closures cl on cl.version_id = cur.id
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
  ),
  sit as (
    select l.*,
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
        -- Contrato encerrado ou rescindido: precisa de um novo (DOC6a, J7).
        when l.cl_id is not null then
          case
            when l.nv_id is not null and l.nv_decision is null then 'em_conferencia'
            when l.nv_decision = 'devolvida' then 'devolvido'
            else 'pendente'
          end
        -- Contrato com renovação automática não vence.
        when coalesce(l.cur_extra ->> 'renovacao_automatica', '') = 'true' then 'em_dia'
        when l.cur_valid is not null and l.cur_valid < v_hoje then
          case when l.rn_id is not null then 'em_renovacao' else 'vencido' end
        when l.cur_valid is not null and l.max_alert is not null
             and l.cur_valid - v_hoje <= l.max_alert then
          case when l.rn_id is not null then 'em_renovacao' else 'a_vencer' end
        else 'em_dia'
      end as sit_base,
      case
        when not l.rule_applies then 'Não vale neste lugar (regra: ' || l.rule_level || ')'
        when l.requires_characteristic is not null and l.char_value is false then
          'A unidade respondeu "não" para: ' ||
          coalesce((select ch.label from public.doc_characteristics ch
                     where ch.key = l.requires_characteristic), l.requires_characteristic)
        when l.w_status = 'aprovado' then l.w_reason
        when l.cl_id is not null then
          'Contrato ' || case l.cl_kind when 'rescindido' then 'rescindido' else 'encerrado' end ||
          ' em ' || to_char(l.cl_on, 'DD/MM/YYYY') || ': ' || l.cl_reason || '. Envie o contrato novo'
        when coalesce(l.cur_extra ->> 'renovacao_automatica', '') = 'true' and l.cur_valid is not null then
          'Renova sozinho em ' || to_char(l.cur_valid, 'DD/MM/YYYY') ||
          case when coalesce(l.cur_extra ->> 'aviso_previo_dias', '') ~ '^\d{1,4}$'
                and (l.cur_extra ->> 'aviso_previo_dias')::integer > 0
               then '; para não renovar, avise a outra parte até ' ||
                    to_char(l.cur_valid - (l.cur_extra ->> 'aviso_previo_dias')::integer, 'DD/MM/YYYY')
               else '' end
        -- A janela da ação renovatória da locação (Lei 8.245/1991, art. 51, §5º; J8).
        when l.code = 'FRA-07' and l.cur_valid is not null then
          case
            when l.cur_valid < v_hoje then null
            when (l.cur_valid - interval '1 year')::date > v_hoje then
              'Ação renovatória: a janela abre em ' || to_char((l.cur_valid - interval '1 year')::date, 'DD/MM/YYYY') ||
              ' e fecha em ' || to_char((l.cur_valid - interval '6 months')::date, 'DD/MM/YYYY')
            when (l.cur_valid - interval '6 months')::date >= v_hoje then
              'Janela da ação renovatória aberta até ' || to_char((l.cur_valid - interval '6 months')::date, 'DD/MM/YYYY') ||
              ' (a ação entra entre 1 ano e 6 meses antes do fim do contrato)'
            else 'Janela da ação renovatória perdida em ' || to_char((l.cur_valid - interval '6 months')::date, 'DD/MM/YYYY')
          end
        else null
      end as mot_base,
      -- A Série pelos normativos (G9): só quando há Série na rede.
      (l.code = 'SAN-03' and coalesce(v_serie.total, 0) > 0) as pela_serie,
      -- A SAN-04 pela leitura (DOC5b, H10): só com a Série publicada para a unidade.
      (l.code = 'SAN-04' and coalesce(v_leitura.publicados, 0) > 0) as pela_leitura
      from linhas l
  ),
  fim as (
    select s.*,
      case
        when s.pela_leitura and s.sit_base not in ('fora', 'nao_se_aplica') then
          case when v_leitura.atrasadas > 0 then 'pendente' else 'em_dia' end
        when not s.pela_serie or s.sit_base in ('fora', 'nao_se_aplica', 'em_dia', 'a_vencer', 'em_renovacao')
          then s.sit_base
        when v_serie.ok = v_serie.total then 'em_dia'
        when v_serie.ok + v_serie.vencidos = v_serie.total then 'vencido'
        else s.sit_base
      end as sit_final
      from sit s
  )
  select
    f.id, f.code, f.name, f.category_id, f.cat_name, f.root_id, f.root_name, f.root_pos,
    f.clinical, f.family, f.criticality, f.secrecy, f.validity_kind, f.rule_days,
    f.is_proposal, f.requires_characteristic, f.char_value,
    -- Documento do franqueado antes da data de início (J11): fora da nota.
    case when f.owner_kind = 'franqueado' and not v_conta_fq and f.sit_final not in ('fora', 'nao_se_aplica')
         then 'em_implantacao' else f.sit_final end,
    case
      when f.owner_kind = 'franqueado' and not v_conta_fq and f.sit_final not in ('fora', 'nao_se_aplica') then
        'Em implantação (ainda não conta na nota). ' || coalesce(f.mot_base, '')
      when f.pela_serie and f.sit_base not in ('fora', 'nao_se_aplica') then
        'Série no sistema: ' || v_serie.ok || ' de ' || v_serie.total ||
        ' publicados para a unidade, adotados e com a revisão em dia' ||
        case when v_serie.vencidos > 0 then '; ' || v_serie.vencidos || ' com a revisão vencida' else '' end ||
        case when v_serie.faltam is not null then '. Faltam: ' || left(v_serie.faltam, 600) else '' end ||
        case when f.sit_base in ('em_dia', 'a_vencer', 'em_renovacao') then '. O papel anexado vale até a data dele.' else '' end
      when f.pela_leitura and f.sit_base not in ('fora', 'nao_se_aplica') then
        'Ciência pela leitura da Série: ' || v_leitura.pessoas ||
        case when v_leitura.pessoas = 1 then ' pessoa da equipe; ' else ' pessoas da equipe; ' end ||
        case when v_leitura.atrasadas = 0 then 'ninguém com leitura atrasada'
             when v_leitura.atrasadas = 1 then '1 com leitura atrasada (mais de 15 dias)'
             else v_leitura.atrasadas || ' com leitura atrasada (mais de 15 dias)' end
      else f.mot_base
    end,
    f.doc_id, f.doc_code, f.cur_no, f.cur_issued,
    case when f.pela_leitura and f.sit_base not in ('fora', 'nao_se_aplica') then null
         when f.pela_serie and f.sit_final = 'em_dia' and f.sit_base <> 'em_dia' then v_serie.next_review_on
         else f.cur_valid end,
    f.w_id, f.w_status,
    f.alert_days,
    case
      when f.pela_serie and f.sit_final = 'em_dia' and f.sit_base <> 'em_dia' then v_serie.next_review_on - v_hoje
      when f.pela_leitura and f.sit_base not in ('fora', 'nao_se_aplica') then null
      when f.cur_valid is null then null
      else f.cur_valid - v_hoje
    end,
    f.nv_id, f.nv_no,
    case when f.nv_id is null then null
         when f.nv_decision is null then 'em_conferencia'
         when f.nv_decision = 'devolvida' then 'devolvida' end,
    case when f.nv_decision = 'devolvida' then f.nv_note end,
    f.rn_id, f.rn_number, f.rn_requested, f.rn_expires,
    f.a_user, f.a_name
  from fim f
  order by f.root_pos, f.cat_name, f.criticality desc, f.name;

  -- As linhas normativas: uma por TIPO com algo publicado para a unidade
  -- (G9). "Vencido" quando algum deles está com a revisão vencida; a data é
  -- a próxima revisão. Não há documento a enviar: a tela leva aos normativos.
  return query
  with pub as (
    select n.type_id, n.own_code, public._doc_norm_review_overdue(n.id) as vencido,
           case when t.review_months is not null and n.reviewed_on is not null
                then (n.reviewed_on + make_interval(months => t.review_months))::date end as proxima
      from public.doc_norms n
      join public.doc_types t on t.id = n.type_id
     where n.retired_at is null and n.current_revision_id is not null
       and public._doc_norm_in_audience(n.id, p_clinic_id)
  ),
  por_tipo as (
    select p.type_id, count(*)::integer as qtd, bool_or(p.vencido) as algum_vencido,
           min(p.proxima) as proxima,
           string_agg(p.own_code, ', ' order by p.own_code) filter (where p.vencido) as vencidos
      from pub p
     group by p.type_id
  )
  select t.id, t.code, t.name, t.category_id, cat.name,
         coalesce(parent.id, cat.id), coalesce(parent.name, cat.name), coalesce(parent.position, cat.position),
         cat.is_clinical, t.family, t.criticality, t.secrecy, t.validity_kind, null::integer,
         t.is_proposal, null::text, null::boolean,
         case when pt.algum_vencido then 'vencido' else 'em_dia' end,
         pt.qtd || case when pt.qtd = 1 then ' publicado para a unidade' else ' publicados para a unidade' end ||
           case when pt.vencidos is not null then '; revisão vencida: ' || left(pt.vencidos, 600)
                else '; revisão em dia' end,
         null::uuid, null::text, null::integer, null::date,
         pt.proxima,
         null::uuid, null::text, t.alert_days,
         case when pt.proxima is null then null else pt.proxima - v_hoje end,
         null::uuid, null::integer, null::text, null::text,
         null::uuid, null::text, null::date, null::date,
         null::uuid, null::text
    from por_tipo pt
    join public.doc_types t on t.id = pt.type_id
    join public.doc_categories cat on cat.id = t.category_id
    left join public.doc_categories parent on parent.id = cat.parent_id
   where t.active
   order by coalesce(parent.position, cat.position), cat.name, t.name;

  -- As linhas de PESSOA (DOC5a, H8): uma por TIPO com alguém da unidade
  -- devendo, com a contagem. A situação é a PIOR entre as pessoas; antes da
  -- data de entrada na nota (H9) sai como "em implantação" e não conta. O
  -- sigilo da linha é "equipe" de propósito: ela só traz números.
  return query
  select t.id, t.code, t.name, t.category_id, cat.name,
         coalesce(parent.id, cat.id), coalesce(parent.name, cat.name), coalesce(parent.position, cat.position),
         cat.is_clinical, t.family, t.criticality, 'equipe'::text, t.validity_kind, null::integer,
         t.is_proposal, null::text, null::boolean,
         case when v_conta then b.pior else 'em_implantacao' end,
         case when v_conta then '' else 'Em implantação (ainda não conta na nota). ' end ||
         case
           when t.code = 'PES-19' then
             (b.total - b.pendente) || ' de ' || b.total || ' fichas com o vínculo informado' ||
             case when b.pendente > 0 then '. Preencha o vínculo (CLT, PJ, autônomo) em Risartanos' else '' end
           else
             (b.em_dia + b.a_vencer + b.em_renovacao) || ' de ' || b.total || ' em dia' ||
             case when b.a_vencer > 0 then '; ' || b.a_vencer || ' a vencer' else '' end ||
             case when b.vencido = 1 then '; 1 vencido' when b.vencido > 1 then '; ' || b.vencido || ' vencidos' else '' end ||
             case when b.pendente = 1 then '; 1 pendente' when b.pendente > 1 then '; ' || b.pendente || ' pendentes' else '' end ||
             case when b.em_conferencia > 0 then '; ' || b.em_conferencia || ' em conferência' else '' end ||
             case when b.devolvido = 1 then '; 1 devolvido' when b.devolvido > 1 then '; ' || b.devolvido || ' devolvidos' else '' end
         end,
         null::uuid, null::text, null::integer, null::date,
         b.proxima,
         null::uuid, null::text, t.alert_days,
         case when b.proxima is null then null else b.proxima - v_hoje end,
         null::uuid, null::integer, null::text, null::text,
         null::uuid, null::text, null::date, null::date,
         null::uuid, null::text
    from public._doc_people_by_type(p_clinic_id) b
    join public.doc_types t on t.id = b.type_id
    join public.doc_categories cat on cat.id = t.category_id
    left join public.doc_categories parent on parent.id = cat.parent_id
   order by coalesce(parent.position, cat.position), cat.name, t.criticality desc, t.name;

  -- As linhas de EQUIPAMENTO (DOC5b): uma por TIPO, com a contagem; o que
  -- falta cadastrar conta como pendente (H12). Antes da data de entrada na
  -- nota (I4) sai como "em implantação".
  return query
  select t.id, t.code, t.name, t.category_id, cat.name,
         coalesce(parent.id, cat.id), coalesce(parent.name, cat.name), coalesce(parent.position, cat.position),
         cat.is_clinical, t.family, t.criticality, t.secrecy, t.validity_kind, null::integer,
         t.is_proposal, null::text, null::boolean,
         case when v_conta_eq then b.pior else 'em_implantacao' end,
         case when v_conta_eq then '' else 'Em implantação (ainda não conta na nota). ' end ||
         case when b.total > b.sem_cadastro then
           (b.em_dia + b.a_vencer + b.em_renovacao) || ' de ' || (b.total - b.sem_cadastro) ||
           case when b.total - b.sem_cadastro = 1 then ' equipamento em dia' else ' equipamentos em dia' end ||
           case when b.a_vencer > 0 then '; ' || b.a_vencer || ' a vencer' else '' end ||
           case when b.vencido = 1 then '; 1 vencido' when b.vencido > 1 then '; ' || b.vencido || ' vencidos' else '' end ||
           case when b.pendente = 1 then '; 1 pendente' when b.pendente > 1 then '; ' || b.pendente || ' pendentes' else '' end ||
           case when b.em_conferencia > 0 then '; ' || b.em_conferencia || ' em conferência' else '' end ||
           case when b.devolvido = 1 then '; 1 devolvido' when b.devolvido > 1 then '; ' || b.devolvido || ' devolvidos' else '' end
         else '' end ||
         case when b.sem_cadastro > 0 then
           case when b.total > b.sem_cadastro then '. ' else '' end ||
           'Cadastre o equipamento (' || b.faltam || ') em Documentos, Equipamentos'
         else '' end ||
         case when v_conflito is not null and t.equipment_kinds && array['raio_x_intraoral', 'raio_x_extraoral', 'avental']::text[]
              then '. ' || v_conflito else '' end,
         null::uuid, null::text, null::integer, null::date,
         b.proxima,
         null::uuid, null::text, t.alert_days,
         case when b.proxima is null then null else b.proxima - v_hoje end,
         null::uuid, null::integer, null::text, null::text,
         null::uuid, null::text, null::date, null::date,
         null::uuid, null::text
    from public._doc_equipment_by_type(p_clinic_id) b
    join public.doc_types t on t.id = b.type_id
    join public.doc_categories cat on cat.id = t.category_id
    left join public.doc_categories parent on parent.id = cat.parent_id
   order by coalesce(parent.position, cat.position), cat.name, t.criticality desc, t.name;
end;
$$;

revoke execute on function public._doc_checklist_raw(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 13) A ROTINA DIÁRIA: o aviso da renovação automática
-- -----------------------------------------------------------------------------
-- Contrato que renova sozinho: um aviso 30 dias antes do último dia para
-- denunciar (fim − aviso prévio), para dar tempo de decidir.
create or replace function public._doc_contracts_daily(p_today date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r record;
  v_n integer := 0;
begin
  for v_r in
    select d.id, d.code, d.clinic_id, d.type_id, t.name as type_name, c.name as clinic_name,
           v.valid_until,
           v.valid_until - case when coalesce(v.extra ->> 'aviso_previo_dias', '') ~ '^\d{1,4}$'
                                then (v.extra ->> 'aviso_previo_dias')::integer else 0 end as prazo
      from public.doc_documents d
      join public.doc_types t on t.id = d.type_id and t.family = 'contrato'
      join public.doc_versions v on v.id = d.current_version_id
      join public.clinics c on c.id = d.clinic_id
     where coalesce(v.extra ->> 'renovacao_automatica', '') = 'true'
       and v.valid_until is not null
       and not exists (select 1 from public.doc_contract_closures cl where cl.version_id = v.id)
  loop
    continue when v_r.prazo - p_today > 30 or v_r.prazo < p_today;
    v_n := v_n + public._doc_notify(
      'renova:' || v_r.id || ':' || v_r.valid_until, 'a_vencer', v_r.clinic_id, v_r.type_id,
      public._doc_unit_recipients(v_r.clinic_id, v_r.type_id, array['unit_manager', 'franchisee']::public.user_role[]),
      'Contrato renova sozinho em breve',
      v_r.type_name || ' (' || v_r.clinic_name || ') renova sozinho em ' || to_char(v_r.valid_until, 'DD/MM/YYYY') ||
        '. Para não renovar, avise a outra parte até ' || to_char(v_r.prazo, 'DD/MM/YYYY') || '.',
      '/documentos/' || v_r.code);
  end loop;
  return v_n;
end;
$$;

revoke execute on function public._doc_contracts_daily(date) from public, anon, authenticated;

-- A rotina diária, recriada a partir da 5008: ganha a passada dos contratos
-- que renovam sozinhos. Ao recriar, partir DESTA.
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
  v_fotos integer := 0;
begin
  -- 0. A fotografia da nota e o retrato de hoje (DOC3), antes dos avisos.
  --    Erro aqui não para os avisos. A conta usa o checklist de HOJE: o
  --    `p_today` do ensaio só muda o dia em que a fotografia é gravada.
  begin
    v_fotos := public._doc_snapshot_all(v_hoje);
  exception when others then
    v_erros := v_erros + 1;
    raise warning 'doc_daily_run fotografia: %', sqlerrm;
  end;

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

  -- 5. Normativos (DOC4a, 5004): avisos de leitura e de revisão periódica.
  begin
    v_avisos := v_avisos + public._doc_norm_daily(v_hoje);
  exception when others then
    v_erros := v_erros + 1;
    raise warning 'doc_daily_run normativos: %', sqlerrm;
  end;

  -- Os documentos de pessoa (DOC5a).
  begin
    v_avisos := v_avisos + public._doc_people_daily(v_hoje);
  exception when others then
    v_erros := v_erros + 1;
    raise warning 'doc_daily_run equipe: %', sqlerrm;
  end;

  -- Os laudos de equipamento e o raio X sem cadastro (DOC5b).
  begin
    v_avisos := v_avisos + public._doc_equipment_daily(v_hoje);
  exception when others then
    v_erros := v_erros + 1;
    raise warning 'doc_daily_run equipamentos: %', sqlerrm;
  end;

  -- Os contratos que renovam sozinhos (DOC6a).
  begin
    v_avisos := v_avisos + public._doc_contracts_daily(v_hoje);
  exception when others then
    v_erros := v_erros + 1;
    raise warning 'doc_daily_run contratos: %', sqlerrm;
  end;

  return jsonb_build_object('avisos', v_avisos, 'erros', v_erros, 'dia', v_hoje, 'fotos', v_fotos);
end;
$$;


revoke execute on function public.doc_daily_run(date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 14) PERMISSÃO NOVA (J12: nasce sem papel)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles) values
  ('acao.documentos.franquia', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 15) AUDITORIA (0288): as três tabelas novas
-- -----------------------------------------------------------------------------
select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in ('doc_franchise_processes', 'doc_contract_closures', 'doc_implantation_marks')) as tabelas_novas,
  (select count(*) from public.doc_types where code like 'FRA-%' and secrecy in ('restrito', 'franqueadora')) as fra_com_sigilo,
  (select alert_days from public.doc_types where code = 'FRA-07') as alertas_da_locacao,
  public._doc_owner_fits('franqueado', 'franchise_unit') as franqueado_na_unidade,
  (select count(*) from public.permission_defaults where capability = 'acao.documentos.franquia') as permissao,
  (select franchise_count_from is null from public.doc_settings) as em_implantacao,
  has_function_privilege('anon', 'public.doc_franchise_list()', 'execute') as lista_sem_login;
