-- =============================================================================
-- 5007 — DOCUMENTOS (DOC5a): documentos por PESSOA
-- (plano `docs/documentos/DOC5-PLANO.md`, seções 2 e 3; H1 a H9).
--
-- O que entra:
--   1. A PESSOA é a ficha do Risartano (H1). A categoria profissional
--      (dentista, TSB, ASB, outro) fica no módulo: sugerida pela função,
--      corrigida pelo Gerente. A ficha não é alterada (no treino ela é cópia).
--   2. PARA QUEM CADA TIPO VALE (H2): categoria, vínculo e "só quando
--      informado". Ficha sem vínculo não gera documento de CLT; gera a
--      pendência PES-19 (H3).
--   3. DOCUMENTO ÚNICO DA PESSOA (H4), valendo em toda unidade onde ela
--      trabalha. `subject_key` = 'staff:<id>'.
--   4. SIGILO "PESSOAL" DE VERDADE (H5): a própria pessoa, e quem tem "Ver
--      documentos pessoais da equipe" numa unidade onde ela trabalha.
--   5. A PESSOA ENVIA (H6): o que ela envia espera a conferência.
--   6. CHECKLIST (H8): uma linha por tipo, com a contagem; a situação é a
--      pior entre as pessoas.
--   7. IMPLANTAÇÃO (H9): as linhas de pessoa aparecem como "em implantação" e
--      só contam na nota a partir da data definida pelo dono.
--   8. AVISOS: à própria pessoa e, sem nome, a quem cuida da equipe.
--
-- ⚠️ `_doc_checklist_raw` é recriada a partir da 5006 (as linhas de pessoa
-- entram por um terceiro `return query`). Ao recriar, partir DESTA.
-- ⚠️ `doc_daily_run` é recriada a partir da 5004 (chama `_doc_people_daily`).
-- ⚠️ `doc_register_version`, `doc_review_version` e `doc_review_queue` são
-- recriadas a partir da 5002 (ramo do documento de pessoa).
-- ⚠️ A regra de linha chama só funções abertas a quem está logado (AP229).
-- ⚠️ SAN-04 continua fora (DOC5b). O termo de confidencialidade nasce como
-- PES-18 (o plano dizia PES-16, que já existia).
--
-- Nada é apagado por esta migração. Idempotente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) ESTRUTURA
-- -----------------------------------------------------------------------------
alter table public.doc_types add column if not exists person_categories text[];
alter table public.doc_types add column if not exists person_contracts text[];
alter table public.doc_types add column if not exists on_demand boolean not null default false;

alter table public.doc_types drop constraint if exists doc_types_person_categories_check;
alter table public.doc_types add constraint doc_types_person_categories_check
  check (person_categories is null
         or (cardinality(person_categories) > 0
             and person_categories <@ array['dentista', 'tsb', 'asb', 'outro']::text[]));
alter table public.doc_types drop constraint if exists doc_types_person_contracts_check;
alter table public.doc_types add constraint doc_types_person_contracts_check
  check (person_contracts is null
         or (cardinality(person_contracts) > 0
             and person_contracts <@ array['clt', 'pj', 'freelancer', 'intern', 'other']::text[]));

alter table public.doc_documents
  add column if not exists staff_member_id uuid references public.staff_members (id);
create unique index if not exists doc_documents_one_per_person
  on public.doc_documents (type_id, staff_member_id) where staff_member_id is not null;
create index if not exists doc_documents_staff_idx
  on public.doc_documents (staff_member_id) where staff_member_id is not null;

-- A categoria profissional corrigida à mão (sem linha = a sugerida pela função).
create table if not exists public.doc_person_profiles (
  staff_member_id uuid primary key references public.staff_members (id),
  category text not null check (category in ('dentista', 'tsb', 'asb', 'outro')),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

-- Os documentos "só quando informado" de cada pessoa.
create table if not exists public.doc_person_items (
  staff_member_id uuid not null references public.staff_members (id),
  type_id uuid not null references public.doc_types (id),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (staff_member_id, type_id)
);

-- Configuração do módulo (uma linha só).
create table if not exists public.doc_settings (
  id boolean primary key default true check (id),
  -- H9: as linhas de pessoa (e de equipamento, DOC5b) contam na nota a partir
  -- deste dia. Nulo = em implantação.
  people_count_from date,
  -- D2: "Meus documentos" só abre para a equipe quando o dono liberar.
  people_self_service boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);
insert into public.doc_settings (id) values (true) on conflict (id) do nothing;

alter table public.doc_person_profiles enable row level security;
alter table public.doc_person_items enable row level security;
alter table public.doc_settings enable row level security;
-- Sem regra de leitura nem de escrita: só as funções leem e gravam.

-- -----------------------------------------------------------------------------
-- 2) A PESSOA: onde trabalha, o que é, quem a vê
-- -----------------------------------------------------------------------------
-- As unidades onde a pessoa trabalha: a da ficha e as das funções ativas,
-- menos as marcadas como inativas na ficha. Ficha inativa = nenhuma.
create or replace function public._doc_person_units(p_staff uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct x.clinic_id
    from public.staff_members s
    cross join lateral (
      select s.clinic_id
      union
      select ucr.clinic_id
        from public.user_clinic_roles_all ucr
       where ucr.user_id = s.user_id
         and (ucr.ends_at is null or ucr.ends_at > now())
    ) x
    join public.clinics c on c.id = x.clinic_id and c.is_active
   where s.id = p_staff
     and s.is_active
     and not (x.clinic_id = any (s.inactive_unit_ids));
$$;

revoke execute on function public._doc_person_units(uuid) from public, anon, authenticated;

-- A categoria: a corrigida à mão; senão, a sugerida pela função (H1).
create or replace function public._doc_person_category(p_staff uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select pp.category from public.doc_person_profiles pp where pp.staff_member_id = p_staff),
    (select case
              when bool_or(ucr.role::text in ('dentist', 'planner_dentist', 'clinical_coordinator')) then 'dentista'
              when bool_or(ucr.role::text = 'tsb') then 'tsb'
              when bool_or(ucr.role::text = 'asb') then 'asb'
            end
       from public.staff_members s
       join public.user_clinic_roles_all ucr on ucr.user_id = s.user_id
      where s.id = p_staff
        and (ucr.ends_at is null or ucr.ends_at > now())),
    'outro');
$$;

revoke execute on function public._doc_person_category(uuid) from public, anon, authenticated;

-- O sigilo "pessoal" deixa de ser "restrito": tem permissão própria (H5).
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
    when p_secrecy = 'restrito' then public._doc_user_can(p_user, 'acao.documentos.ver_restrito', p_clinic_id)
    when p_secrecy = 'pessoal' then public._doc_user_can(p_user, 'acao.documentos.pessoas_ver', p_clinic_id)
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

create or replace function public._doc_is_admin(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p
                  where p.id = p_user and p.is_active and (p.is_admin_master or p.is_owner));
$$;

revoke execute on function public._doc_is_admin(uuid) from public, anon, authenticated;

-- É a ficha de quem pergunta?
create or replace function public._doc_is_self(p_user uuid, p_staff uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public.staff_members s where s.id = p_staff and s.user_id = p_user);
$$;

revoke execute on function public._doc_is_self(uuid, uuid) from public, anon, authenticated;

-- Tem a permissão em alguma unidade onde a pessoa trabalha?
create or replace function public._doc_user_can_person(p_user uuid, p_capability text, p_staff uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public._doc_is_admin(p_user)
      or exists (select 1 from public._doc_person_units(p_staff) u
                  where public._doc_user_can(p_user, p_capability, u));
$$;

revoke execute on function public._doc_user_can_person(uuid, text, uuid) from public, anon, authenticated;

-- Vê um documento desta pessoa, com este sigilo? A própria pessoa, sempre;
-- os outros, pelo sigilo numa unidade onde ela trabalha.
create or replace function public._doc_user_sees_person(p_user uuid, p_staff uuid, p_secrecy text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and (
    public._doc_is_admin(p_user)
    or public._doc_is_self(p_user, p_staff)
    or exists (select 1 from public._doc_person_units(p_staff) u
                where public._doc_user_sees_secrecy(p_user, p_secrecy, u)));
$$;

revoke execute on function public._doc_user_sees_person(uuid, uuid, text) from public, anon, authenticated;

-- Pode ENVIAR um documento desta pessoa? A própria (quando "Meus documentos"
-- está liberado), ou quem tem "Enviar e conferir documentos da equipe" e vê
-- o sigilo do tipo.
create or replace function public._doc_can_send_person(p_user uuid, p_staff uuid, p_type_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public.doc_types t
     where t.id = p_type_id
       and (
         public._doc_is_admin(p_user)
         or (public._doc_is_self(p_user, p_staff)
             and (select st.people_self_service from public.doc_settings st))
         or exists (select 1 from public._doc_person_units(p_staff) u
                     where public._doc_user_can(p_user, 'acao.documentos.pessoas_enviar', u)
                       and public._doc_user_sees_secrecy(p_user, t.secrecy, u))
       ));
$$;

revoke execute on function public._doc_can_send_person(uuid, uuid, uuid) from public, anon, authenticated;

-- A porta da regra de linha (aberta a quem está logado, AP229).
create or replace function public.doc_can_see_person_doc(p_staff uuid, p_type_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.doc_types t
     where t.id = p_type_id
       and public._doc_user_sees_person((select auth.uid()), p_staff, t.secrecy));
$$;

revoke execute on function public.doc_can_see_person_doc(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_can_see_person_doc(uuid, uuid) to authenticated;

drop policy if exists "doc_documents_select" on public.doc_documents;
create policy "doc_documents_select" on public.doc_documents
  for select to authenticated using (
    case
      when staff_member_id is null then
        public.doc_can_see_secrecy(
          (select t.secrecy from public.doc_types t where t.id = type_id), clinic_id)
      else public.doc_can_see_person_doc(staff_member_id, type_id)
    end
  );

-- A linha do tempo: a de um documento segue o documento; a solta (dispensa),
-- a regra de antes.
drop policy if exists "doc_events_select" on public.doc_events;
create policy "doc_events_select" on public.doc_events
  for select to authenticated using (
    case
      when document_id is not null then
        exists (select 1 from public.doc_documents d where d.id = document_id)
      else
        public.doc_can_see_secrecy(
          (select t.secrecy from public.doc_types t where t.id = type_id), clinic_id)
    end
  );

-- A pasta de arquivos segue a mesma regra.
create or replace function public.doc_can_view_document(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.doc_documents d
      join public.doc_types t on t.id = d.type_id
     where d.id = p_document_id
       and case
             when d.staff_member_id is null then public.doc_can_see_secrecy(t.secrecy, d.clinic_id)
             else public._doc_user_sees_person((select auth.uid()), d.staff_member_id, t.secrecy)
           end
  );
$$;

revoke execute on function public.doc_can_view_document(uuid) from public, anon, authenticated;
grant execute on function public.doc_can_view_document(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) O QUE CADA PESSOA DEVE, EM CADA UNIDADE (H2, H3, H4)
-- -----------------------------------------------------------------------------
-- Uma linha por unidade × pessoa × tipo exigido, com a situação do documento
-- (que é um só por pessoa). Característica da unidade respondida "não" tira o
-- tipo naquela unidade; sem resposta, continua exigido (D3).
drop function if exists public._doc_people_rows(uuid[], uuid);
create or replace function public._doc_people_rows(p_clinic_ids uuid[] default null, p_staff uuid default null)
returns table (
  clinic_id uuid,
  staff_member_id uuid,
  staff_user_id uuid,
  type_id uuid,
  type_code text,
  type_name text,
  criticality smallint,
  secrecy text,
  alert_days integer[],
  situacao text,
  document_id uuid,
  document_code text,
  version_no integer,
  version_id uuid,
  has_file boolean,
  number text,
  issued_on date,
  valid_until date,
  review_version_id uuid,
  review_state text,
  review_note text,
  review_has_file boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with pessoas as (
    select s.id, s.user_id, s.contract_type, u.clinic_id,
           public._doc_person_category(s.id) as categoria
      from public.staff_members s
      cross join lateral public._doc_person_units(s.id) u(clinic_id)
     where s.is_active
       and (p_staff is null or s.id = p_staff)
       and (p_clinic_ids is null or u.clinic_id = any (p_clinic_ids))
  ),
  req as (
    select p.clinic_id, p.id as staff_id, p.user_id, t.id as type_id, t.code, t.name,
           t.criticality, t.secrecy, t.alert_days,
           (select max(x) from unnest(t.alert_days) x) as max_alert
      from pessoas p
      join public.doc_types t
        on t.active
       and t.family <> 'normativo'
       and t.owner_kind in ('profissional', 'trabalhador')
       and t.code not in ('SAN-04', 'PES-19')
       and (t.person_categories is null or p.categoria = any (t.person_categories))
       and (t.person_contracts is null or p.contract_type = any (t.person_contracts))
       and (not t.on_demand or exists (
              select 1 from public.doc_person_items i
               where i.staff_member_id = p.id and i.type_id = t.id and i.active))
      cross join lateral public._doc_rule_for(t.id, p.clinic_id) r
      left join public.doc_clinic_characteristics cc
        on cc.clinic_id = p.clinic_id and cc.key = t.requires_characteristic
     where r.applies
       and not (t.requires_characteristic is not null and cc.value is false)
  )
  select q.clinic_id, q.staff_id, q.user_id, q.type_id, q.code, q.name,
         q.criticality, q.secrecy, q.alert_days,
         case
           when cur.id is null then
             case
               when nv.id is not null and rv.decision is null then 'em_conferencia'
               when rv.decision = 'devolvida' then 'devolvido'
               else 'pendente'
             end
           when cur.valid_until is not null and cur.valid_until < public.today_br() then
             case when rn.id is not null then 'em_renovacao' else 'vencido' end
           when cur.valid_until is not null and q.max_alert is not null
                and cur.valid_until - public.today_br() <= q.max_alert then
             case when rn.id is not null then 'em_renovacao' else 'a_vencer' end
           else 'em_dia'
         end,
         d.id, d.code, cur.version_no, cur.id, cur.file_path is not null, cur.number,
         cur.issued_on, cur.valid_until,
         nv.id,
         case when nv.id is null then null
              when rv.decision is null then 'em_conferencia'
              when rv.decision = 'devolvida' then 'devolvida' end,
         case when rv.decision = 'devolvida' then rv.note end,
         nv.file_path is not null
    from req q
    left join public.doc_documents d on d.type_id = q.type_id and d.staff_member_id = q.staff_id
    left join public.doc_versions cur on cur.id = d.current_version_id
    left join lateral (
      select v.* from public.doc_versions v
       where v.document_id = d.id and v.version_no > coalesce(cur.version_no, 0)
       order by v.version_no desc limit 1
    ) nv on true
    left join public.doc_version_reviews rv on rv.version_id = nv.id
    left join public.doc_renewals rn
      on rn.document_id = d.id and rn.status = 'aberto' and rn.expires_on >= public.today_br();
$$;

revoke execute on function public._doc_people_rows(uuid[], uuid) from public, anon, authenticated;

-- H9: as linhas de pessoa já contam na nota?
create or replace function public._doc_people_counting()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select st.people_count_from <= public.today_br() from public.doc_settings st), false);
$$;

revoke execute on function public._doc_people_counting() from public, anon, authenticated;

-- A contagem por TIPO numa unidade (H8), e a pior situação entre as pessoas.
-- PES-19 (vínculo informado na ficha, H3) entra aqui, contado pelas fichas.
drop function if exists public._doc_people_by_type(uuid);
create or replace function public._doc_people_by_type(p_clinic_id uuid)
returns table (
  type_id uuid,
  type_code text,
  total integer,
  em_dia integer,
  a_vencer integer,
  em_renovacao integer,
  em_conferencia integer,
  devolvido integer,
  pendente integer,
  vencido integer,
  pior text,
  proxima date
)
language sql
stable
security definer
set search_path = ''
as $$
  with linhas as (
    select r.type_id, r.type_code, r.situacao, r.valid_until
      from public._doc_people_rows(array[p_clinic_id]) r
    union all
    select t.id, t.code,
           case when s.contract_type is null or btrim(s.contract_type) = '' then 'pendente' else 'em_dia' end,
           null::date
      from public.doc_types t
      cross join public.staff_members s
     where t.code = 'PES-19' and t.active
       and s.is_active
       and p_clinic_id in (select public._doc_person_units(s.id))
  ),
  c as (
    select l.type_id, min(l.type_code) as code,
           count(*)::integer as total,
           count(*) filter (where l.situacao = 'em_dia')::integer as em_dia,
           count(*) filter (where l.situacao = 'a_vencer')::integer as a_vencer,
           count(*) filter (where l.situacao = 'em_renovacao')::integer as em_renovacao,
           count(*) filter (where l.situacao = 'em_conferencia')::integer as em_conferencia,
           count(*) filter (where l.situacao = 'devolvido')::integer as devolvido,
           count(*) filter (where l.situacao = 'pendente')::integer as pendente,
           count(*) filter (where l.situacao = 'vencido')::integer as vencido,
           min(l.valid_until) as proxima
      from linhas l
     group by l.type_id
  )
  select c.type_id, c.code, c.total, c.em_dia, c.a_vencer, c.em_renovacao, c.em_conferencia,
         c.devolvido, c.pendente, c.vencido,
         case
           when c.vencido > 0 then 'vencido'
           when c.pendente > 0 then 'pendente'
           when c.devolvido > 0 then 'devolvido'
           when c.em_conferencia > 0 then 'em_conferencia'
           when c.em_renovacao > 0 then 'em_renovacao'
           when c.a_vencer > 0 then 'a_vencer'
           else 'em_dia'
         end,
         c.proxima
    from c;
$$;

revoke execute on function public._doc_people_by_type(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4) O CHECKLIST: as linhas de pessoa (H8) e a implantação (H9)
-- -----------------------------------------------------------------------------
-- Recriada a partir da 5006. Muda só o fim: o terceiro `return query`.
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
begin
  select c.type into v_type from public.clinics c where c.id = p_clinic_id;
  if v_type is null then
    raise exception 'CLINIC_NOT_FOUND';
  end if;
  select * into v_serie from public._doc_norm_serie_summary(p_clinic_id);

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
        else null
      end as mot_base,
      -- A Série pelos normativos (G9): só quando há Série na rede.
      (l.code = 'SAN-03' and coalesce(v_serie.total, 0) > 0) as pela_serie
      from linhas l
  ),
  fim as (
    select s.*,
      case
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
    f.sit_final,
    case
      when f.pela_serie and f.sit_base not in ('fora', 'nao_se_aplica') then
        'Série no sistema: ' || v_serie.ok || ' de ' || v_serie.total ||
        ' publicados para a unidade, adotados e com a revisão em dia' ||
        case when v_serie.vencidos > 0 then '; ' || v_serie.vencidos || ' com a revisão vencida' else '' end ||
        case when v_serie.faltam is not null then '. Faltam: ' || left(v_serie.faltam, 600) else '' end ||
        case when f.sit_base in ('em_dia', 'a_vencer', 'em_renovacao') then '. O papel anexado vale até a data dele.' else '' end
      else f.mot_base
    end,
    f.doc_id, f.doc_code, f.cur_no, f.cur_issued,
    case when f.pela_serie and f.sit_final = 'em_dia' and f.sit_base <> 'em_dia' then v_serie.next_review_on
         else f.cur_valid end,
    f.w_id, f.w_status,
    f.alert_days,
    case
      when f.pela_serie and f.sit_final = 'em_dia' and f.sit_base <> 'em_dia' then v_serie.next_review_on - v_hoje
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
end;
$$;

revoke execute on function public._doc_checklist_raw(uuid) from public, anon, authenticated;

-- O retrato do painel não guarda o que ainda está em implantação.
create or replace function public._doc_snapshot_clinic(p_clinic_id uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows jsonb := public._doc_score_rows(p_clinic_id);
begin
  insert into public.doc_score_snapshots
    (clinic_id, day, score, band, earned, possible, counts, categories, critical, computed_at)
  select p_clinic_id, p_day, s.score, s.band, s.earned, s.possible, s.counts, s.categories, s.critical, now()
    from public._doc_score_of(v_rows) s
  on conflict (clinic_id, day) do update
    set score = excluded.score, band = excluded.band, earned = excluded.earned,
        possible = excluded.possible, counts = excluded.counts,
        categories = excluded.categories, critical = excluded.critical,
        computed_at = excluded.computed_at;

  delete from public.doc_status_cache where clinic_id = p_clinic_id;

  insert into public.doc_status_cache
    (clinic_id, type_id, type_code, type_name, root_category_id, root_category_name,
     criticality, situacao, valid_until, computed_at)
  select p_clinic_id, r.type_id, r.type_code, r.type_name, r.root_category_id, r.root_category_name,
         r.criticality, r.situacao, r.valid_until, now()
    from jsonb_to_recordset(v_rows) as r(
      type_id uuid, type_code text, type_name text, root_category_id uuid,
      root_category_name text, criticality smallint, situacao text, valid_until date)
   where r.situacao not in ('fora', 'nao_se_aplica', 'em_implantacao');
end;
$$;

revoke execute on function public._doc_snapshot_clinic(uuid, date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5) ENVIAR E CONFERIR (H6)
-- -----------------------------------------------------------------------------
-- Passo 1 do envio de um documento de pessoa: garante o documento (um por
-- pessoa e tipo; o código nasce aqui). O tipo tem de valer para a pessoa.
create or replace function public.doc_person_prepare_upload(p_staff_id uuid, p_type_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_staff public.staff_members;
  v_type public.doc_types;
  v_doc uuid;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_staff from public.staff_members where id = p_staff_id;
  select * into v_type from public.doc_types where id = p_type_id;
  if v_staff.id is null or v_type.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if not public._doc_can_send_person(v_uid, p_staff_id, p_type_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_type.active then
    raise exception 'TYPE_INACTIVE';
  end if;
  if not exists (select 1 from public._doc_people_rows(null, p_staff_id) r where r.type_id = p_type_id) then
    raise exception 'TYPE_NOT_FOR_PERSON';
  end if;

  select id into v_doc from public.doc_documents
   where type_id = p_type_id and staff_member_id = p_staff_id;
  if v_doc is null then
    insert into public.doc_documents (clinic_id, type_id, subject_key, staff_member_id, created_by)
    values (v_staff.clinic_id, p_type_id, 'staff:' || p_staff_id, p_staff_id, v_uid)
    on conflict (type_id, staff_member_id) where staff_member_id is not null do nothing
    returning id into v_doc;
    if v_doc is null then
      select id into v_doc from public.doc_documents
       where type_id = p_type_id and staff_member_id = p_staff_id;
    else
      insert into public.doc_events (clinic_id, type_id, document_id, kind, actor)
      values (v_staff.clinic_id, p_type_id, v_doc, 'criado', v_uid);
    end if;
  end if;
  return v_doc;
end;
$$;

revoke execute on function public.doc_person_prepare_upload(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_person_prepare_upload(uuid, uuid) to authenticated;

-- Passo 2 do envio. Recriada a partir da 5002: ganha o ramo do documento de
-- pessoa (quem pode enviar; o envio da própria pessoa espera a conferência).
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
  v_self boolean := false;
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
  if v_doc.staff_member_id is null then
    if not public.doc_can_send(v_doc.type_id, v_doc.clinic_id) then
      raise exception 'NOT_ALLOWED';
    end if;
  else
    -- Documento de pessoa (DOC5a): a própria, ou quem cuida da equipe.
    if not public._doc_can_send_person(v_uid, v_doc.staff_member_id, v_doc.type_id) then
      raise exception 'NOT_ALLOWED';
    end if;
    v_self := public._doc_is_self(v_uid, v_doc.staff_member_id) and not public.is_admin_master();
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

  -- H6: o que a própria pessoa envia espera a conferência.
  v_review := v_type.criticality = 5 or v_self;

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
          'Versão ' || v_no || case when v_review and v_type.criticality < 5 then ' — aguardando a conferência'
                               when v_review then ' — aguardando a conferência da franqueadora' else '' end,
          v_uid);

  return v_version;
end;
$$;

revoke execute on function public.doc_register_version(uuid, text, text, text, bigint, text, date, date, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.doc_register_version(uuid, text, text, text, bigint, text, date, date, text, text, jsonb, text) to authenticated;

-- Pode CONFERIR este documento? O da unidade, como antes ("Conferir
-- documentos" + o sigilo). O de pessoa: quem confere pela franqueadora, ou —
-- quando o tipo não é peso 5 — quem cuida dos documentos da equipe; nunca a
-- própria pessoa (o Admin Master é a exceção, como no resto do módulo).
create or replace function public._doc_can_review_doc(p_user uuid, p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public.doc_documents d
      join public.doc_types t on t.id = d.type_id
     where d.id = p_document_id
       and case
             when d.staff_member_id is null then
               public._doc_user_can(p_user, 'acao.documentos.conferir', d.clinic_id)
               and public._doc_user_sees_secrecy(p_user, t.secrecy, d.clinic_id)
             else
               public._doc_is_admin(p_user)
               or (not public._doc_is_self(p_user, d.staff_member_id)
                   and exists (
                     select 1 from public._doc_person_units(d.staff_member_id) u
                      where public._doc_user_sees_secrecy(p_user, t.secrecy, u)
                        and (public._doc_user_can(p_user, 'acao.documentos.conferir', u)
                             or (t.criticality < 5
                                 and public._doc_user_can(p_user, 'acao.documentos.pessoas_enviar', u)))))
           end);
$$;

revoke execute on function public._doc_can_review_doc(uuid, uuid) from public, anon, authenticated;

-- Recriada a partir da 5002: quem pode conferir vem de `_doc_can_review_doc`.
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

  if v_uid is null or not public._doc_can_review_doc(v_uid, v_doc.id) then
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
  if not p_accept and v_doc.staff_member_id is not null then
    -- Documento de pessoa: avisa quem enviou e a própria pessoa (sem nome).
    perform public._doc_notify(
      'devolvida:' || v_v.id, 'devolvida', null, v_doc.type_id, array[v_v.created_by],
      'Documento devolvido',
      v_type.name || ', versão ' || v_v.version_no || ': ' || btrim(p_note),
      '/documentos/' || v_doc.code);
    perform public._doc_notify(
      'devolvida-pessoa:' || v_v.id, 'devolvida', null, v_doc.type_id,
      array(select s.user_id from public.staff_members s
             where s.id = v_doc.staff_member_id and s.user_id is distinct from v_v.created_by),
      'Seu documento foi devolvido',
      v_type.name || ', versão ' || v_v.version_no || ': ' || btrim(p_note),
      '/documentos/meus');
  elsif not p_accept then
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

-- A fila "Para conferir" ganha os documentos de pessoa (com o código e o nome
-- da ficha, que quem confere pode ver).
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
  sent_at timestamptz,
  staff_code text,
  staff_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select v.id, v.version_no, d.id, d.code, d.clinic_id, c.name, t.code, t.name,
         v.issued_on, v.valid_until, v.number, v.issuer, v.change_note,
         v.file_path is not null, v.created_by, p.full_name, v.created_at,
         s.code, s.full_name
    from public.doc_versions v
    join public.doc_documents d on d.id = v.document_id
    join public.doc_types t on t.id = d.type_id
    join public.clinics c on c.id = d.clinic_id
    left join public.profiles p on p.id = v.created_by
    left join public.staff_members s on s.id = d.staff_member_id
   where v.needs_review
     and not exists (select 1 from public.doc_version_reviews r where r.version_id = v.id)
     and not exists (select 1 from public.doc_versions x
                      where x.document_id = v.document_id and x.version_no > v.version_no)
     and public._doc_can_review_doc(v_uid, d.id)
   order by v.created_at;
end;
$$;

revoke execute on function public.doc_review_queue() from public, anon, authenticated;
grant execute on function public.doc_review_queue() to authenticated;

-- -----------------------------------------------------------------------------
-- 6) AS PORTAS DAS TELAS
-- -----------------------------------------------------------------------------
-- A configuração (qualquer pessoa logada lê: são só uma data e um sim/não).
drop function if exists public.doc_settings_get();
create or replace function public.doc_settings_get()
returns table (people_count_from date, people_self_service boolean, people_counting boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select st.people_count_from, st.people_self_service, public._doc_people_counting()
    from public.doc_settings st
   where (select auth.uid()) is not null;
$$;

revoke execute on function public.doc_settings_get() from public, anon, authenticated;
grant execute on function public.doc_settings_get() to authenticated;

create or replace function public.doc_save_people_settings(p_count_from date, p_self_service boolean)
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
     set people_count_from = p_count_from,
         people_self_service = coalesce(p_self_service, false),
         updated_at = now(), updated_by = v_uid
   where id;
end;
$$;

revoke execute on function public.doc_save_people_settings(date, boolean) from public, anon, authenticated;
grant execute on function public.doc_save_people_settings(date, boolean) to authenticated;

-- "Vale para quem" de um tipo de pessoa (H2).
create or replace function public.doc_set_type_audience(
  p_type_id uuid,
  p_categories text[],
  p_contracts text[],
  p_on_demand boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kind text;
begin
  if v_uid is null or not public.doc_can('acao.documentos.configurar', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  select owner_kind into v_kind from public.doc_types where id = p_type_id;
  if v_kind is null then
    raise exception 'NOT_FOUND';
  end if;
  if v_kind not in ('profissional', 'trabalhador') then
    raise exception 'NOT_A_PERSON_TYPE';
  end if;
  if not (coalesce(p_categories, '{}') <@ array['dentista', 'tsb', 'asb', 'outro']::text[])
     or not (coalesce(p_contracts, '{}') <@ array['clt', 'pj', 'freelancer', 'intern', 'other']::text[]) then
    raise exception 'BAD_AUDIENCE';
  end if;
  update public.doc_types
     set person_categories = case when cardinality(coalesce(p_categories, '{}')) = 0 then null else p_categories end,
         person_contracts = case when cardinality(coalesce(p_contracts, '{}')) = 0 then null else p_contracts end,
         on_demand = coalesce(p_on_demand, false),
         updated_at = now(), updated_by = v_uid
   where id = p_type_id;
end;
$$;

revoke execute on function public.doc_set_type_audience(uuid, text[], text[], boolean) from public, anon, authenticated;
grant execute on function public.doc_set_type_audience(uuid, text[], text[], boolean) to authenticated;

-- A categoria profissional corrigida (nulo = voltar à sugerida pela função).
create or replace function public.doc_person_set_category(p_staff_id uuid, p_category text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public._doc_user_can_person(v_uid, 'acao.documentos.pessoas_enviar', p_staff_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not exists (select 1 from public.staff_members where id = p_staff_id) then
    raise exception 'NOT_FOUND';
  end if;
  if p_category is null then
    delete from public.doc_person_profiles where staff_member_id = p_staff_id;
    return;
  end if;
  if p_category not in ('dentista', 'tsb', 'asb', 'outro') then
    raise exception 'BAD_CATEGORY';
  end if;
  insert into public.doc_person_profiles (staff_member_id, category, updated_by)
  values (p_staff_id, p_category, v_uid)
  on conflict (staff_member_id) do update
    set category = excluded.category, updated_at = now(), updated_by = excluded.updated_by;
end;
$$;

revoke execute on function public.doc_person_set_category(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_person_set_category(uuid, text) to authenticated;

-- Liga ou desliga um documento "só quando informado" para a pessoa.
create or replace function public.doc_person_set_item(p_staff_id uuid, p_type_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_type public.doc_types;
begin
  if v_uid is null or not public._doc_user_can_person(v_uid, 'acao.documentos.pessoas_enviar', p_staff_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_type from public.doc_types where id = p_type_id;
  if v_type.id is null or not exists (select 1 from public.staff_members where id = p_staff_id) then
    raise exception 'NOT_FOUND';
  end if;
  if not v_type.on_demand or v_type.owner_kind not in ('profissional', 'trabalhador') then
    raise exception 'NOT_ON_DEMAND';
  end if;
  insert into public.doc_person_items (staff_member_id, type_id, active, updated_by)
  values (p_staff_id, p_type_id, coalesce(p_active, true), v_uid)
  on conflict (staff_member_id, type_id) do update
    set active = excluded.active, updated_at = now(), updated_by = excluded.updated_by;
end;
$$;

revoke execute on function public.doc_person_set_item(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.doc_person_set_item(uuid, uuid, boolean) to authenticated;

-- A EQUIPE de uma unidade: uma linha por pessoa, com a contagem do que quem
-- pede pode ver. Só para quem vê ou cuida dos documentos da equipe ali.
drop function if exists public.doc_people(uuid);
create or replace function public.doc_people(p_clinic_id uuid)
returns table (
  staff_id uuid,
  staff_code text,
  staff_name text,
  category text,
  category_auto boolean,
  contract_type text,
  is_self boolean,
  total integer,
  em_dia integer,
  a_vencer integer,
  em_conferencia integer,
  devolvido integer,
  pendente integer,
  vencido integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null
     or not (public.doc_can('acao.documentos.pessoas_ver', p_clinic_id)
             or public.doc_can('acao.documentos.pessoas_enviar', p_clinic_id)) then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  with gente as (
    select s.id, s.code, s.full_name, s.contract_type, s.user_id
      from public.staff_members s
     where s.is_active
       and p_clinic_id in (select public._doc_person_units(s.id))
  ),
  linhas as (
    select r.staff_member_id, r.situacao
      from public._doc_people_rows(array[p_clinic_id]) r
     where public._doc_user_sees_secrecy(v_uid, r.secrecy, p_clinic_id)
  )
  select g.id, g.code, g.full_name,
         public._doc_person_category(g.id),
         not exists (select 1 from public.doc_person_profiles pp where pp.staff_member_id = g.id),
         nullif(btrim(g.contract_type), ''),
         g.user_id is not distinct from v_uid,
         k.total, k.em_dia, k.a_vencer, k.em_conferencia, k.devolvido, k.pendente, k.vencido
    from gente g
    cross join lateral (
      select count(*)::integer as total,
             count(*) filter (where l.situacao in ('em_dia', 'em_renovacao'))::integer as em_dia,
             count(*) filter (where l.situacao = 'a_vencer')::integer as a_vencer,
             count(*) filter (where l.situacao = 'em_conferencia')::integer as em_conferencia,
             count(*) filter (where l.situacao = 'devolvido')::integer as devolvido,
             count(*) filter (where l.situacao = 'pendente')::integer as pendente,
             count(*) filter (where l.situacao = 'vencido')::integer as vencido
        from linhas l
       where l.staff_member_id = g.id
    ) k
   order by g.full_name;
end;
$$;

revoke execute on function public.doc_people(uuid) from public, anon, authenticated;
grant execute on function public.doc_people(uuid) to authenticated;

-- Quem chama pode abrir a tela desta pessoa?
create or replace function public._doc_can_open_person(p_user uuid, p_staff uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and (
    public._doc_is_admin(p_user)
    or (public._doc_is_self(p_user, p_staff)
        and (select st.people_self_service from public.doc_settings st))
    or public._doc_user_can_person(p_user, 'acao.documentos.pessoas_ver', p_staff)
    or public._doc_user_can_person(p_user, 'acao.documentos.pessoas_enviar', p_staff));
$$;

revoke execute on function public._doc_can_open_person(uuid, uuid) from public, anon, authenticated;

-- O cabeçalho da pessoa (pelo código RIS-, que é o que vai no endereço).
drop function if exists public.doc_person_card(text);
create or replace function public.doc_person_card(p_code text)
returns table (
  staff_id uuid,
  staff_code text,
  staff_name text,
  category text,
  category_auto boolean,
  contract_type text,
  home_clinic_id uuid,
  units text,
  is_self boolean,
  can_manage boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_staff public.staff_members;
begin
  select * into v_staff from public.staff_members where code = p_code;
  if v_staff.id is null or not public._doc_can_open_person(v_uid, v_staff.id) then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  select v_staff.id, v_staff.code, v_staff.full_name,
         public._doc_person_category(v_staff.id),
         not exists (select 1 from public.doc_person_profiles pp where pp.staff_member_id = v_staff.id),
         nullif(btrim(v_staff.contract_type), ''),
         v_staff.clinic_id,
         (select string_agg(c.name, ', ' order by c.name)
            from public._doc_person_units(v_staff.id) u
            join public.clinics c on c.id = u),
         v_staff.user_id is not distinct from v_uid,
         public._doc_user_can_person(v_uid, 'acao.documentos.pessoas_enviar', v_staff.id);
end;
$$;

revoke execute on function public.doc_person_card(text) from public, anon, authenticated;
grant execute on function public.doc_person_card(text) to authenticated;

-- Os documentos de uma pessoa: os exigidos (um por tipo, mesmo com várias
-- unidades) e, para quem cuida, os "só quando informado" que podem ser
-- acrescentados. Só o que quem pede pode ver.
drop function if exists public.doc_person_items(uuid);
create or replace function public.doc_person_items(p_staff_id uuid)
returns table (
  type_id uuid,
  type_code text,
  type_name text,
  criticality smallint,
  secrecy text,
  validity_kind text,
  validity_days integer,
  requires_file boolean,
  how_to text,
  on_demand boolean,
  required boolean,
  situacao text,
  document_id uuid,
  document_code text,
  version_no integer,
  version_id uuid,
  has_file boolean,
  number text,
  issued_on date,
  valid_until date,
  days_left integer,
  review_version_id uuid,
  review_state text,
  review_note text,
  review_has_file boolean,
  can_send boolean,
  can_review boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_staff public.staff_members;
  v_cat text;
  v_manage boolean;
begin
  select * into v_staff from public.staff_members where id = p_staff_id;
  if v_staff.id is null or not public._doc_can_open_person(v_uid, p_staff_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_cat := public._doc_person_category(p_staff_id);
  v_manage := public._doc_user_can_person(v_uid, 'acao.documentos.pessoas_enviar', p_staff_id);

  return query
  with exig as (
    select distinct on (r.type_id) r.*
      from public._doc_people_rows(null, p_staff_id) r
     order by r.type_id
  ),
  todos as (
    select e.type_id, true as required, e.situacao, e.document_id, e.document_code, e.version_no,
           e.version_id, e.has_file, e.number,
           e.issued_on, e.valid_until, e.review_version_id, e.review_state, e.review_note, e.review_has_file
      from exig e
    union all
    select t.id, false, null::text, null::uuid, null::text, null::integer,
           null::uuid, null::boolean, null::text,
           null::date, null::date, null::uuid, null::text, null::text, null::boolean
      from public.doc_types t
     where v_manage
       and t.active and t.on_demand
       and t.owner_kind in ('profissional', 'trabalhador')
       and t.family <> 'normativo'
       and (t.person_categories is null or v_cat = any (t.person_categories))
       and (t.person_contracts is null or v_staff.contract_type = any (t.person_contracts))
       and not exists (select 1 from exig e where e.type_id = t.id)
  )
  select t.id, t.code, t.name, t.criticality, t.secrecy, t.validity_kind,
         (select r.validity_days from public._doc_rule_for(t.id, v_staff.clinic_id) r),
         t.requires_file, t.how_to, t.on_demand, x.required, x.situacao,
         x.document_id, x.document_code, x.version_no, x.version_id, x.has_file, x.number,
         x.issued_on, x.valid_until,
         case when x.valid_until is null then null else x.valid_until - public.today_br() end,
         x.review_version_id, x.review_state, x.review_note, x.review_has_file,
         public._doc_can_send_person(v_uid, p_staff_id, t.id),
         (x.review_state = 'em_conferencia' and x.document_id is not null
          and public._doc_can_review_doc(v_uid, x.document_id))
    from todos x
    join public.doc_types t on t.id = x.type_id
   where public._doc_user_sees_person(v_uid, p_staff_id, t.secrecy)
   order by x.required desc, t.criticality desc, t.code;
end;
$$;

revoke execute on function public.doc_person_items(uuid) from public, anon, authenticated;
grant execute on function public.doc_person_items(uuid) to authenticated;

-- "Meus documentos": a(s) ficha(s) de quem chama, e se a tela está liberada.
drop function if exists public.doc_my_person();
create or replace function public.doc_my_person()
returns table (staff_id uuid, staff_code text, is_open boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.code, public._doc_can_open_person((select auth.uid()), s.id)
    from public.staff_members s
   where s.user_id = (select auth.uid()) and s.is_active
   order by s.code;
$$;

revoke execute on function public.doc_my_person() from public, anon, authenticated;
grant execute on function public.doc_my_person() to authenticated;

-- A contagem por tipo para o checklist da unidade (só números: quem vê o
-- módulo na unidade pode ver, H5).
drop function if exists public.doc_people_summary(uuid);
create or replace function public.doc_people_summary(p_clinic_id uuid)
returns table (
  type_id uuid,
  type_code text,
  total integer,
  em_dia integer,
  a_vencer integer,
  em_renovacao integer,
  em_conferencia integer,
  devolvido integer,
  pendente integer,
  vencido integer,
  pior text,
  counting boolean,
  can_open boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.doc_can('modulo.documentos', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select b.type_id, b.type_code, b.total, b.em_dia, b.a_vencer, b.em_renovacao, b.em_conferencia,
         b.devolvido, b.pendente, b.vencido, b.pior,
         public._doc_people_counting(),
         (public.doc_can('acao.documentos.pessoas_ver', p_clinic_id)
          or public.doc_can('acao.documentos.pessoas_enviar', p_clinic_id))
    from public._doc_people_by_type(p_clinic_id) b;
end;
$$;

revoke execute on function public.doc_people_summary(uuid) from public, anon, authenticated;
grant execute on function public.doc_people_summary(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) AVISOS (seção 2.9): um por fato; o de terceiros, sem nome
-- -----------------------------------------------------------------------------
-- Quem cuida dos documentos da equipe numa unidade (pela função; o Admin
-- Master não entra: é assunto da unidade).
create or replace function public._doc_people_handlers(p_clinic_id uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct ucr.user_id), '{}'::uuid[])
    from public.user_clinic_roles_all ucr
    join public.permission_matrix pm
      on pm.role = ucr.role and pm.capability = 'acao.documentos.pessoas_enviar' and pm.allowed
    join public.profiles p on p.id = ucr.user_id and p.is_active
   where (ucr.ends_at is null or ucr.ends_at > now())
     and public._doc_user_can(ucr.user_id, 'acao.documentos.pessoas_enviar', p_clinic_id);
$$;

revoke execute on function public._doc_people_handlers(uuid) from public, anon, authenticated;

create or replace function public._doc_people_daily(p_today date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoje date := coalesce(p_today, public.today_br());
  v_r record;
  v_marco integer;
  v_dias integer;
  v_self boolean := (select st.people_self_service from public.doc_settings st);
  v_quem uuid[];
  v_avisos integer := 0;
  v_c record;
  v_fila integer;
begin
  for v_r in
    select r.* from public._doc_people_rows(null) r
     where r.document_id is not null and r.valid_until is not null
  loop
    begin
      v_dias := v_r.valid_until - v_hoje;
      v_quem := array(select h from unnest(public._doc_people_handlers(v_r.clinic_id)) h
                       where h is distinct from v_r.staff_user_id
                         and public._doc_user_sees_secrecy(h, v_r.secrecy, v_r.clinic_id));
      if v_dias < 0 then
        if v_self and v_r.staff_user_id is not null then
          v_avisos := v_avisos + public._doc_notify(
            'pessoa-vencido:' || v_r.document_id || ':' || v_r.valid_until, 'vencido',
            null, v_r.type_id, array[v_r.staff_user_id],
            'Seu documento venceu',
            v_r.type_name || ' venceu em ' || to_char(v_r.valid_until, 'DD/MM/YYYY') ||
              '. Envie o novo em Documentos, Meus documentos.',
            '/documentos/meus');
        end if;
        v_avisos := v_avisos + public._doc_notify(
          'equipe-vencido:' || v_r.clinic_id || ':' || v_r.document_id || ':' || v_r.valid_until, 'vencido',
          v_r.clinic_id, v_r.type_id, v_quem,
          'Documento da equipe venceu',
          case when v_r.secrecy = 'pessoal' then 'Um documento pessoal de alguém da equipe venceu em '
               else v_r.type_name || ' de alguém da equipe venceu em ' end ||
            to_char(v_r.valid_until, 'DD/MM/YYYY') || '.',
          '/documentos/equipe');
      else
        select min(x) into v_marco from unnest(v_r.alert_days) x where v_dias <= x;
        continue when v_marco is null;
        if v_self and v_r.staff_user_id is not null then
          v_avisos := v_avisos + public._doc_notify(
            'pessoa-marco:' || v_r.document_id || ':' || v_r.valid_until || ':' || v_marco, 'a_vencer',
            null, v_r.type_id, array[v_r.staff_user_id],
            'Seu documento vence em ' || v_dias || ' dias',
            v_r.type_name || ' vence em ' || to_char(v_r.valid_until, 'DD/MM/YYYY') ||
              '. Envie o novo em Documentos, Meus documentos.',
            '/documentos/meus');
        end if;
        v_avisos := v_avisos + public._doc_notify(
          'equipe-marco:' || v_r.clinic_id || ':' || v_r.document_id || ':' || v_r.valid_until || ':' || v_marco,
          'a_vencer', v_r.clinic_id, v_r.type_id, v_quem,
          'Documento da equipe vence em ' || v_dias || ' dias',
          case when v_r.secrecy = 'pessoal' then 'Um documento pessoal de alguém da equipe vence em '
               else v_r.type_name || ' de alguém da equipe vence em ' end ||
            to_char(v_r.valid_until, 'DD/MM/YYYY') || '.',
          '/documentos/equipe');
      end if;
    exception when others then
      raise warning '_doc_people_daily documento %: %', v_r.document_id, sqlerrm;
    end;
  end loop;

  -- O que a própria pessoa enviou e espera a conferência de quem cuida da
  -- equipe: um aviso por unidade e por dia.
  for v_c in select c.id from public.clinics c where c.is_active loop
    begin
      select count(distinct r.document_id) into v_fila
        from public._doc_people_rows(array[v_c.id]) r
       where r.review_state = 'em_conferencia' and r.criticality < 5;
      if v_fila > 0 then
        v_avisos := v_avisos + public._doc_notify(
          'equipe-conferir:' || v_c.id || ':' || v_hoje, 'conferir', v_c.id, null,
          public._doc_people_handlers(v_c.id),
          'Documentos da equipe para conferir',
          v_fila || case when v_fila = 1 then ' documento enviado pela equipe espera'
                         else ' documentos enviados pela equipe esperam' end || ' a sua conferência.',
          '/documentos/equipe');
      end if;
    exception when others then
      raise warning '_doc_people_daily fila %: %', v_c.id, sqlerrm;
    end;
  end loop;

  return v_avisos;
end;
$$;

revoke execute on function public._doc_people_daily(date) from public, anon, authenticated;

-- A rotina diária, recriada a partir da 5004: ganha a passada dos documentos
-- de pessoa no fim. Ao recriar, partir DESTA.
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

  return jsonb_build_object('avisos', v_avisos, 'erros', v_erros, 'dia', v_hoje, 'fotos', v_fotos);
end;
$$;


revoke execute on function public.doc_daily_run(date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 8) O CATÁLOGO: para quem vale, o sigilo certo e os dois tipos novos
-- -----------------------------------------------------------------------------
-- Tudo aqui é PROPOSTA (H2): o dono ajusta pela tela. Só toca nos tipos que
-- ainda não receberam o público (primeira passada), para rodar de novo não
-- desfazer o ajuste feito pela tela.
insert into public.doc_types
  (code, name, category_id, family, owner_kind, validity_kind, criticality, requires_file,
   secrecy, legal_basis, how_to, certainty, is_proposal, on_demand)
select v.code, v.name, c.id, 'comprovante', 'trabalhador', v.validity_kind, 1, v.requires_file,
       v.secrecy, v.legal_basis, v.how_to, 'A', true, false
  from (values
    ('PES-18', 'Termo de confidencialidade do colaborador', 'sem_validade', true, 'pessoal',
     'LGPD, arts. 46 e 47 (boa prática); levantamento de 08/12/2026',
     'Assinado por cada pessoa da equipe na admissão. O texto do termo é o da rede (confirmar com o jurídico).'),
    ('PES-19', 'Vínculo informado na ficha de cada pessoa', 'sem_validade', false, 'gestao',
     'Regra do sistema (DOC5, H3)',
     'Preencha o tipo de vínculo (CLT, PJ, autônomo) na ficha de cada pessoa, em Risartanos. Sem ele o sistema não sabe quais documentos pedir.')
  ) as v(code, name, validity_kind, requires_file, secrecy, legal_basis, how_to)
  join public.doc_categories c on c.key = 'pessoas'
on conflict (code) do nothing;

do $$
begin
  if exists (select 1 from public.doc_types
              where owner_kind in ('profissional', 'trabalhador')
                and (person_categories is not null or person_contracts is not null or on_demand)) then
    return;
  end if;

  -- Para quem vale (seção 2.2).
  update public.doc_types set person_categories = '{dentista}' where code = 'CRO-05';
  update public.doc_types set person_categories = '{tsb,asb}' where code = 'CRO-06';
  update public.doc_types set person_categories = '{dentista}', on_demand = true where code in ('CRO-07', 'CRO-09');
  update public.doc_types set person_categories = '{dentista}', person_contracts = '{pj,freelancer,other}'
   where code = 'PES-15';
  update public.doc_types set person_categories = '{dentista,tsb,asb}' where code = 'RAD-09';
  update public.doc_types set person_categories = '{dentista,tsb,asb}', on_demand = true where code = 'RAD-10';
  -- Os de CLT passam a seguir o vínculo de cada pessoa, não a resposta da unidade.
  update public.doc_types set person_contracts = '{clt}', requires_characteristic = null
   where code in ('PES-03', 'PES-04', 'PES-05', 'PES-06', 'PES-09', 'PES-13', 'PES-14');

  -- O sigilo certo (seção 2.6).
  update public.doc_types set secrecy = 'pessoal'
   where code in ('PES-03', 'PES-04', 'PES-13', 'PES-14', 'PES-15', 'RAD-10');
  update public.doc_types set secrecy = 'gestao'
   where code in ('CRO-05', 'CRO-06', 'CRO-07', 'CRO-09', 'RAD-09', 'PES-05', 'PES-06', 'PES-09');
end;
$$;

-- -----------------------------------------------------------------------------
-- 9) PERMISSÕES NOVAS (D2: nascem sem papel)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles) values
  ('acao.documentos.pessoas_ver', '{}'::public.user_role[]),
  ('acao.documentos.pessoas_enviar', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 10) AUDITORIA (0288): as três tabelas novas são de cadastro
-- -----------------------------------------------------------------------------
select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in ('doc_person_profiles', 'doc_person_items', 'doc_settings')) as tabelas_novas,
  (select count(*) from public.doc_types
    where owner_kind in ('profissional', 'trabalhador')
      and (person_categories is not null or person_contracts is not null)) as tipos_com_publico,
  (select count(*) from public.doc_types
    where owner_kind in ('profissional', 'trabalhador') and secrecy = 'pessoal') as tipos_pessoais,
  (select count(*) from public.permission_defaults
    where capability in ('acao.documentos.pessoas_ver', 'acao.documentos.pessoas_enviar')) as permissoes,
  (select people_count_from is null and not people_self_service from public.doc_settings) as em_implantacao,
  has_function_privilege('anon', 'public.doc_people(uuid)', 'execute') as equipe_sem_login,
  has_function_privilege('authenticated', 'public.doc_can_see_person_doc(uuid, uuid)', 'execute') as regra_de_linha_aberta;
