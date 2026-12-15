-- =============================================================================
-- 5001 — DOCUMENTOS (DOC1): o alicerce do módulo
-- -----------------------------------------------------------------------------
-- Plano aprovado pelo dono em 15/12/2026: docs/documentos/DOCUMENTOS-PLANO.md
-- (14 decisões) e docs/documentos/DOC1-PLANO.md (D1 a D5).
--
-- O que nasce aqui:
--   * categorias (11 fixas no primeiro nível; a franqueadora cria subcategorias);
--   * TIPOS de documento (o "molde" que a franqueadora configura pela tela),
--     com o cadastro inicial do Anexo A como PROPOSTA (D1);
--   * características da unidade (raio X, sedação, CLT...) e as REGRAS de onde
--     cada tipo vale, em cascata rede → estado → município → unidade;
--   * o DOCUMENTO (código DOC-000123, que nunca some) e as suas VERSÕES, que
--     nunca se apagam nem se editam;
--   * a linha do tempo e o "não se aplica" com motivo, aprovado pela franqueadora;
--   * a pasta privada `documentos` (20 MB; PDF, imagem e Word — D4);
--   * o CHECKLIST da unidade, calculado na hora (nunca guardado: número
--     derivado guardado envelhece sozinho — lição da 0216).
--
-- ⚠️ COMO A 0340 (assinaturas), A REGRA DO BANCO LÊ A MATRIZ DE PERMISSÕES
-- (decisão 11), restrita às tabelas `doc_*`: `public.doc_can(capacidade,
-- unidade)`. Mudar um papel em Administração → Permissões muda o banco também.
-- O Admin Master e o Admin Principal sempre podem.
--
-- ⚠️ D2: NENHUMA permissão é semeada para papel nenhum. O módulo nasce visível
-- só para o Admin Master, até o dono liberar pela tela.
--
-- ⚠️ A função nova (5000) NÃO ganha acesso aos PACIENTES: ela sai de
-- `user_full_access_clinic_ids()` como o Consultor RisLife saiu na 0353.
-- Cuidar de alvará não pede ler prontuário (LGPD, menor privilégio). O alcance
-- dela no módulo é calculado à parte, em `doc_clinic_ids`.
--
-- Blindagens:
--   * nenhuma policy de escrita: toda gravação passa pelas funções `doc_*`;
--   * versão imutável (gatilho), documento nunca apagado (gatilho), linha do
--     tempo imutável;
--   * arquivo só pelo servidor (link de envio assinado), leitura por link
--     temporário, primeira pasta = unidade.
--
-- Idempotente. Não apaga dado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0) A função nova no lugar certo: Franqueadora, e fora dos pacientes
-- -----------------------------------------------------------------------------
-- Último corpo: 0239 (Compras). Só acrescenta 'quality_franchisor'.
create or replace function public.role_allowed_for_clinic(
  p_role public.user_role,
  p_clinic_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case (select type from public.clinics where id = p_clinic_id)
    when 'franchisor' then p_role in (
      'sdr','planner_dentist','commercial_consultant',
      'commercial_assistant','franchisor_staff','rislife_consultant',
      'finance_franchisor','purchaser','quality_franchisor'
    )
    when 'franchise_unit' then p_role in (
      'receptionist','clinical_coordinator','dentist','unit_manager',
      'tsb','asb','franchisee'
    )
    else false
  end;
$$;

revoke execute on function public.role_allowed_for_clinic(public.user_role, uuid) from public, anon, authenticated;
grant execute on function public.role_allowed_for_clinic(public.user_role, uuid) to authenticated, service_role;

-- Último corpo: 0353. Só acrescenta 'quality_franchisor' às exclusões.
create or replace function public.user_full_access_clinic_ids()
returns setof uuid
language sql
stable
security definer
set search_path to ''
as $function$
  -- Papéis diretos que não são dentista, Consultor RisLife (0353) nem
  -- Qualidade e Conformidade (5001).
  select ucr.clinic_id
  from public.user_clinic_roles ucr
  where ucr.user_id = (select auth.uid())
    and ucr.role not in ('dentist', 'rislife_consultant', 'quality_franchisor')
  union
  -- Escopo "todas" da Franqueadora → todas as unidades.
  select c.id
  from public.clinics c
  where c.type = 'franchise_unit'
    and exists (
      select 1
      from public.user_clinic_roles ucr
      join public.clinics fc on fc.id = ucr.clinic_id
      where ucr.user_id = (select auth.uid())
        and fc.type = 'franchisor'
        and ucr.unit_scope = 'all'
        and ucr.role not in ('rislife_consultant', 'quality_franchisor')
    )
  union
  -- Escopo "específicas" → as unidades da lista.
  select rua.clinic_id
  from public.role_unit_access rua
  join public.user_clinic_roles ucr on ucr.id = rua.user_clinic_role_id
  where ucr.user_id = (select auth.uid())
    and ucr.unit_scope = 'specific'
    and ucr.role not in ('rislife_consultant', 'quality_franchisor');
$function$;

-- -----------------------------------------------------------------------------
-- 1) TEXTO SEM ACENTO (para a busca)
-- -----------------------------------------------------------------------------
-- Mesma régua de `src/lib/busca.ts`: sem acento, minúsculo. O banco não tem a
-- extensão `unaccent`; `translate` resolve o português.
create or replace function public.doc_norm(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(translate(coalesce(p_text, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn'));
$$;

revoke execute on function public.doc_norm(text) from public, anon, authenticated;
grant execute on function public.doc_norm(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2) QUEM PODE — a matriz de permissões, lida pelo banco (decisão 11)
-- -----------------------------------------------------------------------------
-- As unidades em que a pessoa tem a capacidade. Os papéis considerados:
--   * os que ela tem NA unidade;
--   * os que tem na Franqueadora, levados às unidades do seu escopo ("todas"
--     ou "específicas").
-- Uma conta só para o módulo inteiro: `doc_can` pergunta a ela.
-- `user_clinic_roles` é a janela da 0277: a tranca por unidade já vale.
-- Matriz vazia = ninguém (os padrões de fábrica do módulo são vazios, D2).
create or replace function public.doc_clinic_ids(p_capability text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or p_capability is null then
    return;
  end if;

  if public.is_admin_master() or public.is_owner() then
    return query select c.id from public.clinics c;
    return;
  end if;

  return query
  with mine as (
    select ucr.id, ucr.clinic_id, ucr.role, ucr.unit_scope, c.type
      from public.user_clinic_roles ucr
      join public.clinics c on c.id = ucr.clinic_id
     where ucr.user_id = v_uid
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

revoke execute on function public.doc_clinic_ids(text) from public, anon, authenticated;
grant execute on function public.doc_clinic_ids(text) to authenticated;

-- Esta pessoa pode esta capacidade nesta unidade? Com `p_clinic_id` nulo:
-- em alguma unidade (é como o menu pergunta).
create or replace function public.doc_can(p_capability text, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_capability is null then false
    when public.is_admin_master() or public.is_owner() then true
    when p_clinic_id is null then exists (select 1 from public.doc_clinic_ids(p_capability))
    else p_clinic_id in (select public.doc_clinic_ids(p_capability))
  end;
$$;

revoke execute on function public.doc_can(text, uuid) from public, anon, authenticated;
grant execute on function public.doc_can(text, uuid) to authenticated;

-- O segundo filtro: o SIGILO do tipo (plano, seção 7).
--   equipe        → quem vê o módulo naquela unidade;
--   gestao        → + acao.documentos.ver_gestao;
--   restrito      → + acao.documentos.ver_restrito;
--   pessoal       → como restrito (o "só a própria pessoa" chega na DOC5);
--   franqueadora  → ver_restrito E ter função na Franqueadora.
create or replace function public.doc_can_see_secrecy(p_secrecy text, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then false
    when public.is_admin_master() or public.is_owner() then true
    when not public.doc_can('modulo.documentos', p_clinic_id) then false
    when p_secrecy = 'equipe' then true
    when p_secrecy = 'gestao' then public.doc_can('acao.documentos.ver_gestao', p_clinic_id)
    when p_secrecy in ('restrito', 'pessoal') then public.doc_can('acao.documentos.ver_restrito', p_clinic_id)
    when p_secrecy = 'franqueadora' then
      public.doc_can('acao.documentos.ver_restrito', p_clinic_id)
      and exists (
        select 1 from public.user_clinic_roles ucr
          join public.clinics c on c.id = ucr.clinic_id
         where ucr.user_id = (select auth.uid()) and c.type = 'franchisor'
      )
    else false
  end;
$$;

revoke execute on function public.doc_can_see_secrecy(text, uuid) from public, anon, authenticated;
grant execute on function public.doc_can_see_secrecy(text, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) AS TABELAS
-- -----------------------------------------------------------------------------
create table if not exists public.doc_categories (
  id uuid primary key default gen_random_uuid(),
  -- Só o primeiro nível tem chave (fixa, usada pelo código e pela semente).
  key text unique,
  parent_id uuid references public.doc_categories (id),
  name text not null check (length(btrim(name)) between 2 and 80),
  position integer not null default 0,
  -- Sanitário, Radiologia e CRO: o Coordenador Clínico também envia (decisão 5).
  is_clinical boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  check ((key is null) = (parent_id is not null))
);

create unique index if not exists doc_categories_name_unique
  on public.doc_categories (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(btrim(name)));

create table if not exists public.doc_characteristics (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  label text not null,
  help text,
  position integer not null default 0,
  active boolean not null default true
);

create table if not exists public.doc_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{2,5}-[0-9]{2,4}$'),
  name text not null check (length(btrim(name)) between 2 and 160),
  category_id uuid not null references public.doc_categories (id),
  family text not null default 'comprovante'
    check (family in ('comprovante', 'normativo', 'contrato')),
  owner_kind text not null default 'unidade'
    check (owner_kind in ('unidade', 'franqueadora', 'estabelecimento', 'profissional',
                          'trabalhador', 'equipamento', 'franqueado', 'parceiro')),
  -- sem_validade: não pede data · informada: a data do documento é obrigatória ·
  -- prazo_padrao: sem data, conta da emissão · opcional: pode ficar sem data.
  validity_kind text not null default 'opcional'
    check (validity_kind in ('sem_validade', 'informada', 'prazo_padrao', 'opcional')),
  validity_days integer check (validity_days is null or validity_days between 1 and 7300),
  validity_note text,
  review_months integer check (review_months is null or review_months between 1 and 120),
  alert_days integer[] not null default '{90,60,30}'::integer[],
  -- O peso na nota (decisão 7): 5 impede funcionar · 3 autuação · 1 boa prática.
  criticality smallint not null default 3 check (criticality in (1, 3, 5)),
  requires_file boolean not null default true,
  secrecy text not null default 'equipe'
    check (secrecy in ('equipe', 'gestao', 'restrito', 'pessoal', 'franqueadora')),
  legal_basis text,
  how_to text,
  certainty text check (certainty in ('T', 'P', 'A', 'V')),
  requires_characteristic text references public.doc_characteristics (key),
  -- Campos próprios do tipo: [{"key": "protocolo", "label": "Protocolo"}].
  extra_fields jsonb not null default '[]'::jsonb check (jsonb_typeof(extra_fields) = 'array'),
  -- Cadastro inicial do Anexo A, ainda não validado na DOC0 (D1).
  is_proposal boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  check (validity_kind <> 'prazo_padrao' or validity_days is not null)
);

create index if not exists doc_types_category_idx on public.doc_types (category_id);

-- Onde o tipo vale, e por quanto tempo, na cascata rede → estado → município →
-- unidade. A regra mais específica que casa decide se vale; a validade é a do
-- nível mais específico que a informou.
create table if not exists public.doc_type_rules (
  id uuid primary key default gen_random_uuid(),
  type_id uuid not null references public.doc_types (id) on delete cascade,
  level text not null check (level in ('rede', 'estado', 'municipio', 'unidade')),
  state text check (state is null or state ~ '^[A-Z]{2}$'),
  city text,
  clinic_id uuid references public.clinics (id) on delete cascade,
  applies boolean not null default true,
  validity_days integer check (validity_days is null or validity_days between 1 and 7300),
  note text,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  check (
    (level = 'rede' and state is null and city is null and clinic_id is null)
    or (level = 'estado' and state is not null and city is null and clinic_id is null)
    or (level = 'municipio' and state is not null and city is not null and clinic_id is null)
    or (level = 'unidade' and clinic_id is not null and state is null and city is null)
  )
);

create unique index if not exists doc_type_rules_unique
  on public.doc_type_rules (type_id, level, coalesce(state, ''), public.doc_norm(city),
    coalesce(clinic_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- A ficha da unidade. Valor nulo = "não respondido" (e o documento continua
-- exigido: D3).
create table if not exists public.doc_clinic_characteristics (
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  key text not null references public.doc_characteristics (key),
  value boolean,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (clinic_id, key)
);

create sequence if not exists public.doc_documents_code_seq;

create table if not exists public.doc_documents (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    default ('DOC-' || lpad(nextval('public.doc_documents_code_seq')::text, 6, '0')),
  clinic_id uuid not null references public.clinics (id),
  type_id uuid not null references public.doc_types (id),
  -- Pessoa ou equipamento do documento (DOC5). Nulo = documento da unidade.
  subject_key text,
  current_version_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null
);

create unique index if not exists doc_documents_one_per_type
  on public.doc_documents (clinic_id, type_id) where subject_key is null;
create index if not exists doc_documents_type_idx on public.doc_documents (type_id);

create table if not exists public.doc_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.doc_documents (id),
  version_no integer not null check (version_no >= 1),
  file_path text,
  file_name text,
  file_mime text,
  file_size bigint check (file_size is null or file_size > 0),
  -- Texto escrito no próprio sistema (decisão 12).
  body_text text,
  issued_on date,
  valid_until date,
  valid_until_source text check (valid_until_source in ('informada', 'calculada')),
  number text,
  issuer text,
  extra jsonb not null default '{}'::jsonb check (jsonb_typeof(extra) = 'object'),
  change_note text,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  unique (document_id, version_no),
  check (file_path is not null or nullif(btrim(body_text), '') is not null),
  check (valid_until is null or issued_on is null or valid_until >= issued_on)
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'doc_documents_current_version_fkey') then
    alter table public.doc_documents
      add constraint doc_documents_current_version_fkey
      foreign key (current_version_id) references public.doc_versions (id);
  end if;
end;
$$;

create table if not exists public.doc_waivers (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id),
  type_id uuid not null references public.doc_types (id),
  reason text not null check (length(btrim(reason)) >= 10),
  status text not null default 'pedido'
    check (status in ('pedido', 'aprovado', 'recusado', 'revogado')),
  requested_by uuid references public.profiles (id) on delete set null,
  requested_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  decision_note text
);

create unique index if not exists doc_waivers_one_open
  on public.doc_waivers (clinic_id, type_id) where status in ('pedido', 'aprovado');

-- A linha do tempo de cada documento da unidade (por unidade + tipo, para
-- caber também o "não se aplica", que existe sem documento).
create table if not exists public.doc_events (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id),
  type_id uuid not null references public.doc_types (id),
  document_id uuid references public.doc_documents (id),
  version_id uuid references public.doc_versions (id),
  waiver_id uuid references public.doc_waivers (id),
  kind text not null check (kind in (
    'criado', 'versao_enviada', 'dispensa_pedida', 'dispensa_aprovada',
    'dispensa_recusada', 'dispensa_revogada')),
  note text,
  actor uuid references public.profiles (id) on delete set null,
  at timestamptz not null default now()
);

create index if not exists doc_events_clinic_type_idx on public.doc_events (clinic_id, type_id, at);

-- -----------------------------------------------------------------------------
-- 4) BLINDAGENS
-- -----------------------------------------------------------------------------
create or replace function public.doc_block_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'DOC_IMMUTABLE'
    using hint = 'Versão e linha do tempo não se editam nem se apagam: envie uma versão nova.';
end;
$$;

revoke execute on function public.doc_block_change() from public, anon, authenticated;

drop trigger if exists doc_versions_immutable on public.doc_versions;
create trigger doc_versions_immutable
  before update or delete on public.doc_versions
  for each row execute function public.doc_block_change();

drop trigger if exists doc_events_immutable on public.doc_events;
create trigger doc_events_immutable
  before update or delete on public.doc_events
  for each row execute function public.doc_block_change();

drop trigger if exists doc_documents_no_delete on public.doc_documents;
create trigger doc_documents_no_delete
  before delete on public.doc_documents
  for each row execute function public.doc_block_change();

-- Subcategoria só de primeiro nível (dois níveis, não uma árvore) e herda a
-- marca "clínica" da mãe.
create or replace function public.doc_categories_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_parent public.doc_categories;
begin
  if new.parent_id is not null then
    select * into v_parent from public.doc_categories where id = new.parent_id;
    if v_parent.parent_id is not null then
      raise exception 'CATEGORY_TOO_DEEP';
    end if;
    new.is_clinical := v_parent.is_clinical;
  end if;
  return new;
end;
$$;

revoke execute on function public.doc_categories_guard() from public, anon, authenticated;

drop trigger if exists doc_categories_guard on public.doc_categories;
create trigger doc_categories_guard
  before insert or update on public.doc_categories
  for each row execute function public.doc_categories_guard();

-- -----------------------------------------------------------------------------
-- 5) LEITURA (RLS). Nenhuma policy de escrita: só as funções gravam.
-- -----------------------------------------------------------------------------
alter table public.doc_categories enable row level security;
alter table public.doc_characteristics enable row level security;
alter table public.doc_types enable row level security;
alter table public.doc_type_rules enable row level security;
alter table public.doc_clinic_characteristics enable row level security;
alter table public.doc_documents enable row level security;
alter table public.doc_versions enable row level security;
alter table public.doc_waivers enable row level security;
alter table public.doc_events enable row level security;

drop policy if exists "doc_categories_select" on public.doc_categories;
create policy "doc_categories_select" on public.doc_categories
  for select to authenticated using (public.doc_can('modulo.documentos', null));

drop policy if exists "doc_characteristics_select" on public.doc_characteristics;
create policy "doc_characteristics_select" on public.doc_characteristics
  for select to authenticated using (public.doc_can('modulo.documentos', null));

drop policy if exists "doc_types_select" on public.doc_types;
create policy "doc_types_select" on public.doc_types
  for select to authenticated using (public.doc_can('modulo.documentos', null));

drop policy if exists "doc_type_rules_select" on public.doc_type_rules;
create policy "doc_type_rules_select" on public.doc_type_rules
  for select to authenticated using (public.doc_can('modulo.documentos', null));

drop policy if exists "doc_clinic_characteristics_select" on public.doc_clinic_characteristics;
create policy "doc_clinic_characteristics_select" on public.doc_clinic_characteristics
  for select to authenticated using (public.doc_can('modulo.documentos', clinic_id));

drop policy if exists "doc_documents_select" on public.doc_documents;
create policy "doc_documents_select" on public.doc_documents
  for select to authenticated using (
    public.doc_can_see_secrecy(
      (select t.secrecy from public.doc_types t where t.id = type_id), clinic_id)
  );

drop policy if exists "doc_versions_select" on public.doc_versions;
create policy "doc_versions_select" on public.doc_versions
  for select to authenticated using (
    exists (select 1 from public.doc_documents d where d.id = document_id)
  );

drop policy if exists "doc_waivers_select" on public.doc_waivers;
create policy "doc_waivers_select" on public.doc_waivers
  for select to authenticated using (
    public.doc_can_see_secrecy(
      (select t.secrecy from public.doc_types t where t.id = type_id), clinic_id)
  );

drop policy if exists "doc_events_select" on public.doc_events;
create policy "doc_events_select" on public.doc_events
  for select to authenticated using (
    public.doc_can_see_secrecy(
      (select t.secrecy from public.doc_types t where t.id = type_id), clinic_id)
  );

-- -----------------------------------------------------------------------------
-- 6) ONDE CADA TIPO VALE (cascata) e QUEM PODE ENVIAR
-- -----------------------------------------------------------------------------
-- Interna: sem guarda, só para as funções do módulo.
create or replace function public._doc_rule_for(p_type_id uuid, p_clinic_id uuid)
returns table (applies boolean, validity_days integer, rule_level text)
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select id, upper(btrim(state)) as state, public.doc_norm(btrim(city)) as city
      from public.clinics where id = p_clinic_id
  ),
  matching as (
    select r.*,
           case r.level when 'unidade' then 4 when 'municipio' then 3
                        when 'estado' then 2 else 1 end as depth
      from public.doc_type_rules r, c
     where r.type_id = p_type_id
       and (r.level = 'rede'
         or (r.level = 'estado' and r.state = c.state)
         or (r.level = 'municipio' and r.state = c.state and public.doc_norm(btrim(r.city)) = c.city)
         or (r.level = 'unidade' and r.clinic_id = c.id))
  )
  select
    coalesce((select m.applies from matching m order by m.depth desc limit 1), true),
    coalesce((select m.validity_days from matching m where m.validity_days is not null
               order by m.depth desc limit 1),
             (select t.validity_days from public.doc_types t where t.id = p_type_id)),
    (select m.level from matching m order by m.depth desc limit 1);
$$;

revoke execute on function public._doc_rule_for(uuid, uuid) from public, anon, authenticated;

-- O tipo é da unidade, da franqueadora ou dos dois? Na DOC1 só esses três
-- entram no checklist; pessoa e equipamento chegam na DOC5, contratos de
-- franquia na DOC6.
create or replace function public._doc_owner_fits(p_owner_kind text, p_clinic_type public.clinic_type)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_owner_kind
    when 'estabelecimento' then true
    when 'unidade' then p_clinic_type = 'franchise_unit'
    when 'franqueadora' then p_clinic_type = 'franchisor'
    else false
  end;
$$;

revoke execute on function public._doc_owner_fits(text, public.clinic_type) from public, anon, authenticated;

-- Pode ENVIAR este tipo nesta unidade? Envio geral, ou envio clínico nas
-- categorias clínicas (decisão 5); e sempre enxergando o sigilo do tipo.
create or replace function public.doc_can_send(p_type_id uuid, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.doc_types t
      join public.doc_categories cat on cat.id = t.category_id
     where t.id = p_type_id
       and public.doc_can_see_secrecy(t.secrecy, p_clinic_id)
       and (public.doc_can('acao.documentos.enviar', p_clinic_id)
            or (cat.is_clinical and public.doc_can('acao.documentos.enviar_clinicos', p_clinic_id)))
  );
$$;

revoke execute on function public.doc_can_send(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_can_send(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) O CHECKLIST DA UNIDADE — calculado na hora
-- -----------------------------------------------------------------------------
-- situacao: pendente · enviado · vencido · nao_se_aplica (dispensa aprovada) ·
-- fora (a regra do lugar ou a característica da unidade tira o tipo; aparece
-- à parte, com o motivo — "nunca é ausência").
-- Característica NÃO respondida mantém o tipo exigido (D3).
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
  can_send boolean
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
  if not public.doc_can('modulo.documentos', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  select c.type into v_type from public.clinics c where c.id = p_clinic_id;
  if v_type is null then
    raise exception 'CLINIC_NOT_FOUND';
  end if;

  return query
  with base as (
    select t.*, cat.name as cat_name, cat.parent_id as cat_parent,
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
       and public.doc_can_see_secrecy(t.secrecy, p_clinic_id)
  )
  select
    b.id, b.code, b.name, b.category_id, b.cat_name, b.root_id, b.root_name, b.root_pos,
    b.clinical, b.family, b.criticality, b.secrecy, b.validity_kind, b.rule_days,
    b.is_proposal, b.requires_characteristic, b.char_value,
    case
      when not b.rule_applies then 'fora'
      when b.requires_characteristic is not null and b.char_value is false then 'fora'
      when w.status = 'aprovado' then 'nao_se_aplica'
      when v.id is null then 'pendente'
      when v.valid_until is not null and v.valid_until < v_hoje then 'vencido'
      else 'enviado'
    end,
    case
      when not b.rule_applies then 'Não vale neste lugar (regra: ' || b.rule_level || ')'
      when b.requires_characteristic is not null and b.char_value is false then
        'A unidade respondeu "não" para: ' ||
        coalesce((select ch.label from public.doc_characteristics ch
                   where ch.key = b.requires_characteristic), b.requires_characteristic)
      when w.status = 'aprovado' then w.reason
      else null
    end,
    d.id, d.code, v.version_no, v.issued_on, v.valid_until,
    w.id, w.status,
    public.doc_can_send(b.id, p_clinic_id)
  from base b
  left join public.doc_documents d
    on d.clinic_id = p_clinic_id and d.type_id = b.id and d.subject_key is null
  left join public.doc_versions v on v.id = d.current_version_id
  left join public.doc_waivers w
    on w.clinic_id = p_clinic_id and w.type_id = b.id and w.status in ('pedido', 'aprovado')
  order by b.root_pos, b.cat_name, b.criticality desc, b.name;
end;
$$;

revoke execute on function public.doc_checklist(uuid) from public, anon, authenticated;
grant execute on function public.doc_checklist(uuid) to authenticated;

-- As unidades em que a pessoa vê o módulo (o seletor da tela).
drop function if exists public.doc_visible_clinics();
create or replace function public.doc_visible_clinics()
returns table (id uuid, name text, type public.clinic_type, state text, city text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.type, c.state, c.city
    from public.clinics c
   where c.id in (select public.doc_clinic_ids('modulo.documentos'))
      or public.is_admin_master() or public.is_owner()
   order by (c.type = 'franchisor') desc, c.name;
$$;

revoke execute on function public.doc_visible_clinics() from public, anon, authenticated;
grant execute on function public.doc_visible_clinics() to authenticated;

-- -----------------------------------------------------------------------------
-- 8) ENVIAR: preparar o documento e registrar a versão
-- -----------------------------------------------------------------------------
-- Passo 1 (antes do arquivo subir): confere quem envia e garante o documento
-- (o código nasce aqui e nunca some). Devolve o id do documento.
create or replace function public.doc_prepare_upload(p_clinic_id uuid, p_type_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_type public.doc_types;
  v_clinic_type public.clinic_type;
  v_doc uuid;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_type from public.doc_types where id = p_type_id;
  select type into v_clinic_type from public.clinics where id = p_clinic_id;
  if v_type.id is null or v_clinic_type is null then
    raise exception 'NOT_FOUND';
  end if;
  if not v_type.active then
    raise exception 'TYPE_INACTIVE';
  end if;
  if not public._doc_owner_fits(v_type.owner_kind, v_clinic_type) then
    raise exception 'TYPE_NOT_FOR_CLINIC';
  end if;
  if not public.doc_can_send(p_type_id, p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  select id into v_doc from public.doc_documents
   where clinic_id = p_clinic_id and type_id = p_type_id and subject_key is null;
  if v_doc is null then
    insert into public.doc_documents (clinic_id, type_id, created_by)
    values (p_clinic_id, p_type_id, v_uid)
    on conflict (clinic_id, type_id) where subject_key is null do nothing
    returning id into v_doc;
    if v_doc is null then
      select id into v_doc from public.doc_documents
       where clinic_id = p_clinic_id and type_id = p_type_id and subject_key is null;
    else
      insert into public.doc_events (clinic_id, type_id, document_id, kind, actor)
      values (p_clinic_id, p_type_id, v_doc, 'criado', v_uid);
    end if;
  end if;
  return v_doc;
end;
$$;

revoke execute on function public.doc_prepare_upload(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_prepare_upload(uuid, uuid) to authenticated;

-- Passo 2 (depois do arquivo subir): registra a versão. O caminho tem de ser
-- da pasta deste documento e o arquivo tem de existir na pasta — senão a
-- versão apontaria para o nada.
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

  select coalesce(max(version_no), 0) + 1 into v_no
    from public.doc_versions where document_id = v_doc.id;

  insert into public.doc_versions (
    document_id, version_no, file_path, file_name, file_mime, file_size, body_text,
    issued_on, valid_until, valid_until_source, number, issuer, extra, change_note, created_by)
  values (
    v_doc.id, v_no, v_path, nullif(btrim(p_file_name), ''), nullif(btrim(p_file_mime), ''),
    case when v_path is null then null else p_file_size end, v_body,
    p_issued_on, v_valid, v_source, nullif(btrim(p_number), ''), nullif(btrim(p_issuer), ''),
    coalesce(p_extra, '{}'::jsonb), nullif(btrim(p_change_note), ''), v_uid)
  returning id into v_version;

  update public.doc_documents set current_version_id = v_version where id = v_doc.id;

  insert into public.doc_events (clinic_id, type_id, document_id, version_id, kind, note, actor)
  values (v_doc.clinic_id, v_doc.type_id, v_doc.id, v_version, 'versao_enviada',
          'Versão ' || v_no, v_uid);

  return v_version;
end;
$$;

revoke execute on function public.doc_register_version(uuid, text, text, text, bigint, text, date, date, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.doc_register_version(uuid, text, text, text, bigint, text, date, date, text, text, jsonb, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 9) "NÃO SE APLICA" — pedido pela unidade, decidido pela franqueadora
-- -----------------------------------------------------------------------------
create or replace function public.doc_request_waiver(p_clinic_id uuid, p_type_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_secrecy text;
begin
  select secrecy into v_secrecy from public.doc_types where id = p_type_id;
  if v_uid is null or v_secrecy is null
     or not public.doc_can('acao.documentos.pedir_dispensa', p_clinic_id)
     or not public.doc_can_see_secrecy(v_secrecy, p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 10 then
    raise exception 'REASON_REQUIRED';
  end if;
  if exists (select 1 from public.doc_waivers
              where clinic_id = p_clinic_id and type_id = p_type_id
                and status in ('pedido', 'aprovado')) then
    raise exception 'WAIVER_EXISTS';
  end if;

  insert into public.doc_waivers (clinic_id, type_id, reason, requested_by)
  values (p_clinic_id, p_type_id, btrim(p_reason), v_uid)
  returning id into v_id;

  insert into public.doc_events (clinic_id, type_id, waiver_id, kind, note, actor)
  values (p_clinic_id, p_type_id, v_id, 'dispensa_pedida', btrim(p_reason), v_uid);
  return v_id;
end;
$$;

revoke execute on function public.doc_request_waiver(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.doc_request_waiver(uuid, uuid, text) to authenticated;

-- Quem pediu não aprova o próprio pedido (o Admin Master é a exceção).
create or replace function public.doc_decide_waiver(p_waiver_id uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_w public.doc_waivers;
begin
  select * into v_w from public.doc_waivers where id = p_waiver_id for update;
  if v_w.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if v_uid is null or not public.doc_can('acao.documentos.aprovar_dispensa', v_w.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_w.requested_by = v_uid and not public.is_admin_master() then
    raise exception 'OWN_REQUEST';
  end if;
  if v_w.status <> 'pedido' then
    raise exception 'ALREADY_DECIDED';
  end if;
  if not p_approve and length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;

  update public.doc_waivers
     set status = case when p_approve then 'aprovado' else 'recusado' end,
         decided_by = v_uid, decided_at = now(), decision_note = nullif(btrim(p_note), '')
   where id = v_w.id;

  insert into public.doc_events (clinic_id, type_id, waiver_id, kind, note, actor)
  values (v_w.clinic_id, v_w.type_id, v_w.id,
          case when p_approve then 'dispensa_aprovada' else 'dispensa_recusada' end,
          nullif(btrim(p_note), ''), v_uid);
end;
$$;

revoke execute on function public.doc_decide_waiver(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.doc_decide_waiver(uuid, boolean, text) to authenticated;

-- Desfazer uma dispensa aprovada (a unidade passou a ter raio X, por exemplo).
create or replace function public.doc_revoke_waiver(p_waiver_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_w public.doc_waivers;
begin
  select * into v_w from public.doc_waivers where id = p_waiver_id for update;
  if v_w.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if v_uid is null or not public.doc_can('acao.documentos.aprovar_dispensa', v_w.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_w.status <> 'aprovado' then
    raise exception 'NOT_APPROVED';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;

  update public.doc_waivers set status = 'revogado' where id = v_w.id;
  insert into public.doc_events (clinic_id, type_id, waiver_id, kind, note, actor)
  values (v_w.clinic_id, v_w.type_id, v_w.id, 'dispensa_revogada', btrim(p_reason), v_uid);
end;
$$;

revoke execute on function public.doc_revoke_waiver(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_revoke_waiver(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 10) CARACTERÍSTICAS DA UNIDADE
-- -----------------------------------------------------------------------------
create or replace function public.doc_set_characteristic(p_clinic_id uuid, p_key text, p_value boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.doc_can('acao.documentos.caracteristicas', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not exists (select 1 from public.doc_characteristics where key = p_key and active) then
    raise exception 'NOT_FOUND';
  end if;
  insert into public.doc_clinic_characteristics (clinic_id, key, value, updated_by, updated_at)
  values (p_clinic_id, p_key, p_value, v_uid, now())
  on conflict (clinic_id, key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end;
$$;

revoke execute on function public.doc_set_characteristic(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.doc_set_characteristic(uuid, text, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 11) CONFIGURAR: tipos, regras e subcategorias (franqueadora)
-- -----------------------------------------------------------------------------
-- Grava um tipo (novo: p_id nulo). O código não muda depois de criado: ele
-- acompanha o tipo para sempre, como o dos documentos.
create or replace function public.doc_save_type(p_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid := p_id;
  v_alerts integer[];
begin
  if v_uid is null or not public.doc_can('acao.documentos.configurar', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'BAD_PAYLOAD';
  end if;

  select coalesce(array_agg(x::integer order by x::integer desc), '{90,60,30}'::integer[])
    into v_alerts
    from jsonb_array_elements_text(coalesce(p_payload -> 'alert_days', '[90,60,30]'::jsonb)) x;

  if v_id is null then
    insert into public.doc_types (
      code, name, category_id, family, owner_kind, validity_kind, validity_days, validity_note,
      review_months, alert_days, criticality, requires_file, secrecy, legal_basis, how_to,
      certainty, requires_characteristic, extra_fields, is_proposal, active, created_by, updated_by)
    values (
      upper(btrim(p_payload ->> 'code')), btrim(p_payload ->> 'name'),
      (p_payload ->> 'category_id')::uuid,
      coalesce(p_payload ->> 'family', 'comprovante'),
      coalesce(p_payload ->> 'owner_kind', 'unidade'),
      coalesce(p_payload ->> 'validity_kind', 'opcional'),
      nullif(p_payload ->> 'validity_days', '')::integer,
      nullif(btrim(p_payload ->> 'validity_note'), ''),
      nullif(p_payload ->> 'review_months', '')::integer,
      v_alerts,
      coalesce(nullif(p_payload ->> 'criticality', '')::smallint, 3),
      coalesce((p_payload ->> 'requires_file')::boolean, true),
      coalesce(p_payload ->> 'secrecy', 'equipe'),
      nullif(btrim(p_payload ->> 'legal_basis'), ''),
      nullif(btrim(p_payload ->> 'how_to'), ''),
      nullif(p_payload ->> 'certainty', ''),
      nullif(p_payload ->> 'requires_characteristic', ''),
      coalesce(p_payload -> 'extra_fields', '[]'::jsonb),
      false,
      coalesce((p_payload ->> 'active')::boolean, true),
      v_uid, v_uid)
    returning id into v_id;
  else
    update public.doc_types set
      name = btrim(p_payload ->> 'name'),
      category_id = (p_payload ->> 'category_id')::uuid,
      family = coalesce(p_payload ->> 'family', family),
      owner_kind = coalesce(p_payload ->> 'owner_kind', owner_kind),
      validity_kind = coalesce(p_payload ->> 'validity_kind', validity_kind),
      validity_days = nullif(p_payload ->> 'validity_days', '')::integer,
      validity_note = nullif(btrim(p_payload ->> 'validity_note'), ''),
      review_months = nullif(p_payload ->> 'review_months', '')::integer,
      alert_days = v_alerts,
      criticality = coalesce(nullif(p_payload ->> 'criticality', '')::smallint, criticality),
      requires_file = coalesce((p_payload ->> 'requires_file')::boolean, requires_file),
      secrecy = coalesce(p_payload ->> 'secrecy', secrecy),
      legal_basis = nullif(btrim(p_payload ->> 'legal_basis'), ''),
      how_to = nullif(btrim(p_payload ->> 'how_to'), ''),
      certainty = nullif(p_payload ->> 'certainty', ''),
      requires_characteristic = nullif(p_payload ->> 'requires_characteristic', ''),
      extra_fields = coalesce(p_payload -> 'extra_fields', extra_fields),
      -- Mexer no tipo pela tela é a validação dele: deixa de ser proposta.
      is_proposal = coalesce((p_payload ->> 'is_proposal')::boolean, false),
      active = coalesce((p_payload ->> 'active')::boolean, active),
      updated_at = now(),
      updated_by = v_uid
    where id = v_id;
    if not found then
      raise exception 'NOT_FOUND';
    end if;
  end if;
  return v_id;
end;
$$;

revoke execute on function public.doc_save_type(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.doc_save_type(uuid, jsonb) to authenticated;

create or replace function public.doc_save_type_rule(
  p_type_id uuid,
  p_level text,
  p_state text,
  p_city text,
  p_clinic_id uuid,
  p_applies boolean,
  p_validity_days integer,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_state text := nullif(upper(btrim(p_state)), '');
  v_city text := nullif(btrim(p_city), '');
begin
  if v_uid is null or not public.doc_can('acao.documentos.configurar', null) then
    raise exception 'NOT_ALLOWED';
  end if;

  select r.id into v_id from public.doc_type_rules r
   where r.type_id = p_type_id and r.level = p_level
     and coalesce(r.state, '') = coalesce(v_state, '')
     and public.doc_norm(r.city) = public.doc_norm(v_city)
     and r.clinic_id is not distinct from p_clinic_id;

  if v_id is null then
    insert into public.doc_type_rules (type_id, level, state, city, clinic_id, applies,
                                       validity_days, note, created_by)
    values (p_type_id, p_level, v_state, v_city, p_clinic_id, coalesce(p_applies, true),
            p_validity_days, nullif(btrim(p_note), ''), v_uid)
    returning id into v_id;
  else
    update public.doc_type_rules
       set applies = coalesce(p_applies, true), validity_days = p_validity_days,
           note = nullif(btrim(p_note), '')
     where id = v_id;
  end if;
  return v_id;
end;
$$;

revoke execute on function public.doc_save_type_rule(uuid, text, text, text, uuid, boolean, integer, text) from public, anon, authenticated;
grant execute on function public.doc_save_type_rule(uuid, text, text, text, uuid, boolean, integer, text) to authenticated;

create or replace function public.doc_delete_type_rule(p_rule_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.doc_can('acao.documentos.configurar', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  delete from public.doc_type_rules where id = p_rule_id;
end;
$$;

revoke execute on function public.doc_delete_type_rule(uuid) from public, anon, authenticated;
grant execute on function public.doc_delete_type_rule(uuid) to authenticated;

-- Subcategoria (o primeiro nível é fixo).
create or replace function public.doc_save_category(p_id uuid, p_parent_id uuid, p_name text, p_active boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid := p_id;
begin
  if v_uid is null or not public.doc_can('acao.documentos.configurar', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_id is null then
    if p_parent_id is null then
      raise exception 'PARENT_REQUIRED';
    end if;
    insert into public.doc_categories (parent_id, name, active, created_by,
      position)
    values (p_parent_id, btrim(p_name), coalesce(p_active, true), v_uid,
      (select coalesce(max(position), 0) + 1 from public.doc_categories where parent_id = p_parent_id))
    returning id into v_id;
  else
    update public.doc_categories
       set name = btrim(p_name), active = coalesce(p_active, active)
     where id = v_id and parent_id is not null;
    if not found then
      raise exception 'NOT_FOUND';
    end if;
  end if;
  return v_id;
end;
$$;

revoke execute on function public.doc_save_category(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.doc_save_category(uuid, uuid, text, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 12) BUSCA — nome, código, número, órgão, unidade; sem acento, por palavras
-- -----------------------------------------------------------------------------
drop function if exists public.doc_search(text, integer);
create or replace function public.doc_search(p_query text, p_limit integer default 50)
returns table (
  document_id uuid,
  document_code text,
  clinic_id uuid,
  clinic_name text,
  type_code text,
  type_name text,
  version_no integer,
  number text,
  issuer text,
  valid_until date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_terms text[];
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_ALLOWED';
  end if;
  v_terms := array_remove(regexp_split_to_array(public.doc_norm(btrim(coalesce(p_query, ''))), '\s+'), '');
  if coalesce(array_length(v_terms, 1), 0) = 0 then
    return;
  end if;

  return query
  with vis as (select public.doc_clinic_ids('modulo.documentos') as id),
  docs as (
    select d.id, d.code, d.clinic_id, c.name as clinic_name, t.code as type_code, t.name as type_name,
           t.secrecy, v.version_no, v.number, v.issuer, v.valid_until,
           public.doc_norm(concat_ws(' ', d.code, t.code, t.name, c.name, v.number, v.issuer, v.file_name)) as hay
      from public.doc_documents d
      join public.doc_types t on t.id = d.type_id
      join public.clinics c on c.id = d.clinic_id
      left join public.doc_versions v on v.id = d.current_version_id
     where d.clinic_id in (select id from vis)
  )
  select x.id, x.code, x.clinic_id, x.clinic_name, x.type_code, x.type_name,
         x.version_no, x.number, x.issuer, x.valid_until
    from docs x
   where (select bool_and(x.hay like '%' || term || '%') from unnest(v_terms) term)
     and public.doc_can_see_secrecy(x.secrecy, x.clinic_id)
   order by x.code desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

revoke execute on function public.doc_search(text, integer) from public, anon, authenticated;
grant execute on function public.doc_search(text, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 13) A PASTA PRIVADA DOS ARQUIVOS (D4)
-- -----------------------------------------------------------------------------
-- Caminho: {clinic_id}/{document_id}/{uuid}.{ext}. Sem o nome do arquivo no
-- caminho (LGPD). Gravação só pelo servidor (link de envio assinado): nenhuma
-- policy de escrita para `authenticated`.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.doc_document_of_path(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when (storage.foldername(p_name))[2] ~
         '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then ((storage.foldername(p_name))[2])::uuid
    else null
  end;
$$;

revoke execute on function public.doc_document_of_path(text) from public, anon, authenticated;
grant execute on function public.doc_document_of_path(text) to authenticated;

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
       and public.doc_can_see_secrecy(t.secrecy, d.clinic_id)
  );
$$;

revoke execute on function public.doc_can_view_document(uuid) from public, anon, authenticated;
grant execute on function public.doc_can_view_document(uuid) to authenticated;

drop policy if exists "documentos_select" on storage.objects;
create policy "documentos_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documentos'
    and public.doc_can_view_document(public.doc_document_of_path(name))
  );

drop policy if exists "documentos_insert" on storage.objects;
drop policy if exists "documentos_update" on storage.objects;
drop policy if exists "documentos_delete" on storage.objects;

-- -----------------------------------------------------------------------------
-- 14) CADASTRO INICIAL
-- -----------------------------------------------------------------------------
insert into public.doc_categories (key, name, position, is_clinical) values
  ('societario', 'Societário e fiscal', 1, false),
  ('sanitario', 'Sanitário', 2, true),
  ('radiologia', 'Radiologia', 3, true),
  ('cro', 'Conselho (CRO)', 4, true),
  ('bombeiros', 'Bombeiros e prédio', 5, false),
  ('pessoas', 'Pessoas e saúde ocupacional', 6, false),
  ('lgpd', 'Privacidade (LGPD) e prontuário', 7, false),
  ('franquia', 'Franquia', 8, false),
  ('contratos', 'Contratos e termos', 9, false),
  ('pops', 'POPs', 10, false),
  ('orientacoes', 'Orientações e cultura', 11, false)
on conflict (key) do nothing;

insert into public.doc_characteristics (key, label, help, position) values
  ('raio_x', 'Tem aparelho de raio X?', 'Qualquer tipo: intraoral, panorâmico ou tomógrafo.', 1),
  ('raio_x_extraoral', 'Tem raio X extraoral (panorâmico) ou tomógrafo?', null, 2),
  ('sedacao', 'Faz sedação ou usa gases medicinais?', null, 3),
  ('empregados_clt', 'Tem empregados com carteira assinada (CLT)?', 'Liga os documentos de saúde ocupacional (PGR, PCMSO, NR-32).', 4),
  ('dois_consultorios', 'Tem 2 ou mais consultórios?', 'Liga o Núcleo de Segurança do Paciente (RDC 1.002/2025).', 5),
  ('reservatorio_agua', 'Tem caixa d''água ou reservatório próprio?', null, 6),
  ('som_ambiente', 'Tem som ou TV na recepção?', 'Liga o ECAD.', 7),
  ('para_raios', 'O prédio tem para-raios?', null, 8),
  ('estagiario', 'Recebe estagiários?', null, 9),
  ('divulga_especialidade', 'Divulga especialidades ao público?', null, 10),
  ('laboratorio_protese', 'Trabalha com laboratório de prótese terceirizado?', null, 11)
on conflict (key) do nothing;

-- Tipos de documento (Anexo A, D1). Origem conferível: scripts/documentos-gerar-semente.mjs
-- 103 tipos gerados por scripts/documentos-gerar-semente.mjs
insert into public.doc_types (code, name, category_id, family, owner_kind, validity_kind,
  validity_days, validity_note, criticality, legal_basis, certainty, requires_characteristic,
  is_proposal)
select v.code, v.name, c.id, v.family, v.owner_kind, v.validity_kind, v.validity_days::integer,
       v.validity_note, v.criticality::smallint, v.legal_basis, v.certainty,
       v.requires_characteristic, true
  from (values
  ('SOC-01', 'Contrato social e alterações', 'societario', 'comprovante', 'estabelecimento', 'sem_validade', null, 'Sem validade; versão nova a cada alteração', 3, 'Código Civil; exigido pelo CRO na inscrição', 'P', null),
  ('SOC-02', 'Cartão CNPJ', 'societario', 'comprovante', 'estabelecimento', 'sem_validade', null, 'Sem validade', 3, 'Receita Federal', 'P', null),
  ('SOC-03', 'Inscrição municipal', 'societario', 'comprovante', 'unidade', 'sem_validade', null, 'Sem validade', 3, 'Lei municipal', 'V', null),
  ('SOC-04', 'Alvará de funcionamento', 'societario', 'comprovante', 'unidade', 'opcional', null, 'Londrina: sem prazo definido, com taxa anual. Paraná: a validade fica presa à do licenciamento dos bombeiros', 5, 'Lei PR 19.449/2018, art. 2º', 'T', null),
  ('SOC-05', 'Certidão negativa federal', 'societario', 'comprovante', 'estabelecimento', 'informada', null, '180 dias', 1, 'Portaria Conjunta RFB/PGFN 1.751/2014, art. 10', 'T', null),
  ('SOC-06', 'Certidão negativa trabalhista', 'societario', 'comprovante', 'estabelecimento', 'informada', null, '180 dias', 1, 'CLT, art. 642-A, §4º', 'T', null),
  ('SOC-07', 'Certidão negativa estadual', 'societario', 'comprovante', 'estabelecimento', 'informada', null, '120 dias (negativa); 90 (positiva com efeito de negativa)', 1, 'NPF DRE 47/2022, art. 13', 'T', null),
  ('SOC-08', 'Certificado de regularidade do FGTS', 'societario', 'comprovante', 'estabelecimento', 'informada', null, '30 dias', 1, 'Circular da Caixa (não lida)', 'P', null),
  ('SOC-09', 'Certidão municipal', 'societario', 'comprovante', 'estabelecimento', 'opcional', null, 'Não localizada', 1, '—', 'A', null),
  ('SOC-10', 'Certificado digital', 'societario', 'comprovante', 'estabelecimento', 'informada', null, '1 ano (A1); até 5 anos (A3)', 3, 'Página oficial do serviço', 'P', null),
  ('SAN-01', 'Licença sanitária', 'sanitario', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Londrina: 2 anos; pedir a renovação 60 dias antes. Regra geral do Paraná: 12 meses, salvo regra local', 5, 'Londrina: Decreto 964/2021, Anexo III (8630-5/04, alto risco) e art. 5º, §3º. PR: Decreto 5.711/2002, art. 165; Res. SESA 1.034/2020, Anexo III (odontologia = alto risco, com inspeção prévia)', 'T', null),
  ('SAN-02', 'Projeto Básico de Arquitetura aprovado', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Na abertura ou reforma; parecer vale 360 dias', 3, 'RDC 1.002/2025, art. 113, I; Decreto 964/2021', 'T', null),
  ('SAN-03', 'Série de Documentos de Boas Práticas (17 itens)', 'sanitario', 'comprovante', 'unidade', 'prazo_padrao', 730, 'Revisão no mínimo a cada 2 anos; aprovada e assinada pelo responsável legal', 5, 'RDC 1.002/2025, arts. 110, 111 e 113', 'T', null),
  ('SAN-04', 'Ciência da equipe sobre a Série', 'sanitario', 'comprovante', 'trabalhador', 'opcional', null, 'A cada versão; todos assinam', 3, 'RDC 1.002/2025, art. 6º, parágrafo único', 'T', null),
  ('SAN-05', 'PGRSS (plano de resíduos)', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Atualização na periodicidade definida pelo responsável', 3, 'RDC 222/2018, arts. 5º e 7º', 'T', null),
  ('SAN-06', 'Contrato e licença ambiental da coletora de resíduos', 'sanitario', 'contrato', 'unidade', 'opcional', null, 'Conforme contrato e licença', 3, 'RDC 222/2018, art. 6º, XI', 'T', null),
  ('SAN-07', 'Comprovantes de coleta e destinação', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Por coleta; prazo de guarda não está na RDC 222', 3, 'Norma ambiental (não lida)', 'A', null),
  ('SAN-08', 'Comprovante de controle de pragas', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Nenhuma norma lida fixa o intervalo. Vale o "prazo de assistência técnica" escrito no comprovante. Empresa com licença sanitária e ambiental', 3, 'RDC 622/2022, arts. 5º e 19; RDC 63/2011, art. 63', 'T', null),
  ('SAN-09', 'Limpeza do reservatório de água', 'sanitario', 'comprovante', 'unidade', 'prazo_padrao', 182, 'A cada 6 meses, com registro', 3, 'RDC 63/2011, art. 39, §§1º e 2º; Decreto PR 5.711/2002, art. 188, VII', 'T', 'reservatorio_agua'),
  ('SAN-10', 'Plano de monitoramento e controle da água', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Com registros', 3, 'RDC 1.002/2025, art. 113, V', 'T', null),
  ('SAN-11', 'Laudo de potabilidade', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Nenhuma norma lida exige laudo do consumidor', 1, 'Portaria GM/MS 888/2021 (não lida)', 'A', null),
  ('SAN-12', 'Plano de manutenção do ar-condicionado (PMOC)', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Contínuo. Responsável técnico só acima de 60.000 BTU/h', 3, 'Lei 13.589/2018, art. 1º; Portaria MS 3.523/1998, art. 6º', 'T', null),
  ('SAN-13', 'Plano de Gerenciamento de Tecnologias (equipamentos)', 'sanitario', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Avaliação anual; registros guardados 5 anos', 3, 'RDC 509/2021, arts. 5º, 7º e 16; RDC 1.002, art. 131', 'T', null),
  ('SAN-14', 'Manutenção e calibração da autoclave e demais equipamentos', 'sanitario', 'comprovante', 'equipamento', 'opcional', null, 'Conforme o fabricante, com registro. A norma não fixa qualificação anual para autoclave de até 60 litros', 3, 'RDC 1.002/2025, arts. 130 e 134', 'T', null),
  ('SAN-15', 'Manutenção da incubadora de indicador biológico', 'sanitario', 'comprovante', 'equipamento', 'prazo_padrao', 365, 'Anual', 1, 'RDC 1.002/2025, art. 136', 'T', null),
  ('SAN-16', 'Plano anual de manutenção do prédio', 'sanitario', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Anual, com registros', 3, 'RDC 1.002/2025, art. 113, VII', 'T', null),
  ('SAN-17', 'Plano anual de educação permanente', 'sanitario', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Anual, com registro das capacitações', 3, 'RDC 1.002/2025, art. 113, III; RDC 63/2011, art. 32', 'T', null),
  ('SAN-18', 'Notificação de eventos adversos', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Mensal, até o 15º dia útil; óbito ou surto em 24 horas', 3, 'RDC 1.002/2025, art. 120', 'T', null),
  ('SAN-19', 'Núcleo e Plano de Segurança do Paciente', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Obrigatório com 2 ou mais consultórios', 3, 'RDC 1.002/2025, arts. 117 e 118', 'T', 'dois_consultorios'),
  ('RAD-01', 'Laudo de levantamento radiométrico', 'radiologia', 'comprovante', 'equipamento', 'prazo_padrao', 1461, '4 anos, ou quando mudar sala, equipamento ou processo', 5, 'RDC 611/2022, art. 64; RDC 1.002/2025, art. 141', 'T', 'raio_x'),
  ('RAD-02', 'Testes de qualidade do raio X intraoral (15 testes)', 'radiologia', 'comprovante', 'equipamento', 'prazo_padrao', 730, 'A cada 2 anos ou após reparo; radiação de fuga a cada 4 anos', 3, 'IN 95/2021, Anexo I', 'T', 'raio_x'),
  ('RAD-03', 'Testes de qualidade do raio X extraoral e tomógrafo', 'radiologia', 'comprovante', 'equipamento', 'prazo_padrao', 365, 'Anual ou após reparo', 3, 'IN 94/2021, Anexo I', 'T', 'raio_x_extraoral'),
  ('RAD-04', 'Integridade do avental e do protetor de tireoide', 'radiologia', 'comprovante', 'equipamento', 'prazo_padrao', 730, 'A cada 2 anos (intraoral); anual (extraoral)', 3, 'IN 95 e IN 94, Anexo I', 'T', 'raio_x'),
  ('RAD-05', 'Programa de Proteção Radiológica', 'radiologia', 'comprovante', 'unidade', 'opcional', null, 'Sem dispensa para consultório', 3, 'RDC 611/2022, art. 5º; RDC 1.002, art. 146', 'T', 'raio_x'),
  ('RAD-06', 'Programa de Garantia da Qualidade', 'radiologia', 'comprovante', 'unidade', 'opcional', null, 'Contínuo', 3, 'RDC 611/2022, arts. 5º e 24', 'T', 'raio_x'),
  ('RAD-07', 'Designação do responsável técnico da radiologia', 'radiologia', 'comprovante', 'unidade', 'opcional', null, 'Por escrito; com substituto', 3, 'RDC 611/2022, art. 13', 'T', 'raio_x'),
  ('RAD-08', 'Designação do supervisor de proteção radiológica', 'radiologia', 'comprovante', 'unidade', 'opcional', null, 'Por escrito; com substituto', 3, 'RDC 611/2022, art. 14; RDC 1.002, art. 147', 'T', 'raio_x'),
  ('RAD-09', 'Treinamento em proteção radiológica', 'radiologia', 'comprovante', 'profissional', 'prazo_padrao', 365, 'Anual, com registro (data, carga horária, conteúdo, instrutor)', 3, 'RDC 611/2022, art. 15', 'T', 'raio_x'),
  ('RAD-10', 'Dosímetro individual', 'radiologia', 'comprovante', 'profissional', 'opcional', null, 'Troca mensal. Dispensado só no consultório isolado com um único aparelho intraoral e carga de até 4 mA.min por semana', 3, 'RDC 611/2022, arts. 65 e 66', 'T', 'raio_x'),
  ('RAD-11', 'Cadastro do equipamento na vigilância', 'radiologia', 'comprovante', 'equipamento', 'opcional', null, 'Na instalação; mudanças informadas na renovação da licença', 3, 'RDC 1.002/2025, arts. 139 e 140', 'T', 'raio_x'),
  ('RAD-12', 'Projeto e memorial aprovados pela vigilância', 'radiologia', 'comprovante', 'unidade', 'opcional', null, 'Atualizar antes de qualquer modificação', 3, 'RDC 611/2022, arts. 10 e 17', 'T', 'raio_x'),
  ('RAD-13', 'Guarda de toda a documentação de radiologia', 'radiologia', 'comprovante', 'unidade', 'opcional', null, 'Mínimo de 5 anos', 1, 'RDC 611/2022, art. 16', 'T', 'raio_x'),
  ('CRO-01', 'Inscrição da unidade no CRO (matriz e cada filial)', 'cro', 'comprovante', 'unidade', 'sem_validade', null, 'Sem validade; anuidade anual; certificado afixado em local visível', 5, 'Lei 6.839/1980, art. 1º; Consolidação CFO (Res. 63/2005), arts. 87 e 116', 'T', null),
  ('CRO-02', 'Indicação e declaração do responsável técnico', 'cro', 'comprovante', 'unidade', 'sem_validade', null, 'Até trocar. Um dentista responde por uma só clínica. Troca comunicada em 30 dias', 5, 'Consolidação CFO, art. 90, §§2º e 4º', 'T', null),
  ('CRO-03', 'Certidão de Responsabilidade Técnica da pessoa jurídica', 'cro', 'comprovante', 'unidade', 'informada', null, '30 dias no CRO-PR (portaria de 2007; confirmar se segue assim no sistema on-line)', 5, 'Página e portaria do CRO-PR; roteiro do CFO', 'T', null),
  ('CRO-04', 'Relação dos profissionais da clínica, atualizada no CRO', 'cro', 'comprovante', 'unidade', 'opcional', null, 'A cada entrada ou saída', 3, 'Consolidação CFO, art. 121, IV, "c" e §3º', 'T', null),
  ('CRO-05', 'Inscrição e regularidade de cada dentista', 'cro', 'comprovante', 'profissional', 'prazo_padrao', 365, 'Anuidade anual', 5, 'Consolidação CFO; roteiro do CFO', 'T', null),
  ('CRO-06', 'Inscrição de TSB e ASB', 'cro', 'comprovante', 'profissional', 'prazo_padrao', 365, 'Anuidade anual', 3, 'Lei 11.889/2008, art. 3º', 'T', null),
  ('CRO-07', 'Registro de especialidade (só anuncia a registrada)', 'cro', 'comprovante', 'profissional', 'sem_validade', null, 'Sem validade', 3, 'Código de Ética (CFO-118/2012), art. 44, II', 'T', null),
  ('CRO-08', 'Lista de especialistas à disposição do público', 'cro', 'comprovante', 'unidade', 'opcional', null, 'Se a clínica divulga especialidade', 3, 'Código de Ética, art. 43, §2º', 'T', 'divulga_especialidade'),
  ('CRO-09', 'Habilitação em sedação', 'cro', 'comprovante', 'profissional', 'prazo_padrao', 730, 'Avançada: atualização a cada 2 anos', 3, 'Res. CFO-295/2026 (revogou a 51/2004; parte suspensa na Justiça, não reconferido)', 'P', 'sedacao'),
  ('CRO-10', 'Laboratório de prótese parceiro inscrito no CRO', 'cro', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Anual', 3, 'Decreto 87.689/1982, art. 4º', 'T', 'laboratorio_protese'),
  ('CRO-11', 'Publicidade com nome e número da clínica e do responsável técnico', 'cro', 'comprovante', 'estabelecimento', 'opcional', null, 'Por peça', 3, 'Código de Ética, art. 43', 'T', null),
  ('CRO-12', 'Convênio de estágio, se houver estagiário', 'cro', 'contrato', 'unidade', 'opcional', null, 'Conforme convênio', 1, 'Roteiro do CFO', 'T', 'estagiario'),
  ('BOM-01', 'Certificado de licenciamento dos bombeiros (CLCB), da empresa', 'bombeiros', 'comprovante', 'unidade', 'prazo_padrao', 365, '12 meses; renovação anual', 5, 'NPA 001, versão 3 (Portaria 619/2026), itens 6.1.3 e 6.1.7', 'T', null),
  ('BOM-02', 'Certificado da edificação (CLECB ou CVCB)', 'bombeiros', 'comprovante', 'unidade', 'sem_validade', null, 'Prazo indeterminado; perde a validade com mudança de uso, ampliação ou aumento de altura', 5, 'NPA 001, itens 6.1.4 e 6.1.5', 'T', null),
  ('BOM-03', 'Extintores (recarga e teste)', 'bombeiros', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Anual; teste a cada 5 anos', 3, 'Norma técnica paga (não lida); a NR-23, item 23.3.1, remete à lei estadual', 'P', null),
  ('BOM-04', 'Esquema elétrico atualizado', 'bombeiros', 'comprovante', 'unidade', 'opcional', null, 'Manter atualizado. A regra muda em 01/06/2027', 1, 'NR-10, item 10.2.3', 'T', null),
  ('BOM-05', 'Para-raios, se houver', 'bombeiros', 'comprovante', 'unidade', 'opcional', null, 'Inspeção a cada 1 a 3 anos', 1, 'Norma técnica paga (não lida)', 'P', 'para_raios'),
  ('BOM-06', 'Habite-se e acessibilidade', 'bombeiros', 'comprovante', 'unidade', 'sem_validade', null, 'Sem validade', 1, 'Prefeitura', 'V', null),
  ('PES-01', 'PGR (inclui riscos psicossociais desde 26/05/2026)', 'pessoas', 'comprovante', 'unidade', 'prazo_padrao', 730, 'Revisão a cada 2 anos ou quando mudar; histórico guardado 20 anos', 3, 'NR-1, itens 1.5.4.4.6, 1.5.3.1.4 e 1.5.7.3.3.1', 'T', 'empregados_clt'),
  ('PES-02', 'PCMSO e relatório analítico', 'pessoas', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Relatório anual (simplificado até 10 empregados)', 3, 'NR-7, itens 7.6.2 e 7.6.6', 'T', 'empregados_clt'),
  ('PES-03', 'ASO', 'pessoas', 'comprovante', 'trabalhador', 'prazo_padrao', 365, 'Periódico anual para quem está exposto a risco (toda a equipe clínica); a cada 2 anos para os demais. Prontuário guardado 20 anos após a saída', 3, 'NR-7, itens 7.5.8, 7.5.19 e 7.6.1.1', 'T', 'empregados_clt'),
  ('PES-04', 'Vacinação (tétano, difteria, hepatite B e as do PCMSO)', 'pessoas', 'comprovante', 'trabalhador', 'opcional', null, 'Conforme esquema; guardar o documento de recusa', 3, 'NR-32, itens 32.2.4.17.1 e 32.2.4.17.5', 'T', 'empregados_clt'),
  ('PES-05', 'Capacitação NR-32', 'pessoas', 'comprovante', 'trabalhador', 'opcional', null, 'Antes de começar e de forma continuada (sem intervalo fixo), com registro', 3, 'NR-32, itens 32.2.4.9 e 32.2.4.9.2', 'T', 'empregados_clt'),
  ('PES-06', 'Instruções escritas de rotina, entregues com recibo', 'pessoas', 'comprovante', 'trabalhador', 'opcional', null, 'Na admissão e a cada mudança', 3, 'NR-32, item 32.2.4.10', 'T', 'empregados_clt'),
  ('PES-07', 'Plano de prevenção com perfurocortantes', 'pessoas', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Avaliação anual', 3, 'NR-32, item 32.2.4.16 e Anexo III, 10.1', 'T', 'empregados_clt'),
  ('PES-08', 'Plano de Proteção Radiológica aprovado pela vigilância', 'pessoas', 'comprovante', 'unidade', 'opcional', null, 'Dentro da vigência', 3, 'NR-32, item 32.4.2', 'T', 'raio_x'),
  ('PES-09', 'Registro de entrega de EPI', 'pessoas', 'comprovante', 'trabalhador', 'opcional', null, 'Por entrega', 1, 'NR-6, item 6.5.1, "d"', 'T', 'empregados_clt'),
  ('PES-10', 'Nomeado da CIPA (até 19 empregados)', 'pessoas', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Nomeação anual; treinamento de 16 horas', 1, 'NR-5, itens 5.4.13, 5.4.14 e 5.7.4', 'T', 'empregados_clt'),
  ('PES-11', 'Avaliação ergonômica preliminar', 'pessoas', 'comprovante', 'unidade', 'opcional', null, 'Registrada; junto com o PGR', 1, 'NR-17, item 17.3.1', 'T', 'empregados_clt'),
  ('PES-12', 'LTCAT', 'pessoas', 'comprovante', 'unidade', 'sem_validade', null, 'Sem validade; manter atualizado', 3, 'Lei 8.213/1991, art. 58', 'T', 'empregados_clt'),
  ('PES-13', 'PPP eletrônico (eSocial)', 'pessoas', 'comprovante', 'trabalhador', 'opcional', null, 'Contínuo, desde 01/2023', 3, 'Cartilha oficial (portaria não lida)', 'P', 'empregados_clt'),
  ('PES-14', 'Contrato de trabalho', 'pessoas', 'contrato', 'trabalhador', 'opcional', null, 'Conforme contrato', 3, 'CLT', 'P', 'empregados_clt'),
  ('PES-15', 'Contrato com dentista (PJ, autônomo, parceria)', 'pessoas', 'contrato', 'profissional', 'opcional', null, 'Conforme contrato', 3, 'Código Civil', 'P', null),
  ('LGP-01', 'Registro das operações de tratamento', 'lgpd', 'comprovante', 'estabelecimento', 'opcional', null, 'Contínuo', 3, 'LGPD, art. 37', 'T', null),
  ('LGP-02', 'Ato de indicação do encarregado e do substituto', 'lgpd', 'comprovante', 'franqueadora', 'opcional', null, 'Documento escrito, datado e assinado; identidade publicada no site', 3, 'LGPD, art. 41; Res. ANPD 18/2024, arts. 3º, 4º, 8º e 9º', 'T', null),
  ('LGP-03', 'Política e aviso de privacidade', 'lgpd', 'comprovante', 'estabelecimento', 'prazo_padrao', 365, 'Revisão anual (prática)', 3, 'LGPD, arts. 9º e 41', 'P', null),
  ('LGP-04', 'Contratos com operadores de dados', 'lgpd', 'contrato', 'estabelecimento', 'opcional', null, 'Conforme contrato', 3, 'LGPD, art. 39', 'T', null),
  ('LGP-05', 'Registro de incidentes (mesmo os não comunicados)', 'lgpd', 'comprovante', 'franqueadora', 'opcional', null, 'Guardar 5 anos; comunicar em 3 dias úteis', 3, 'Res. ANPD 15/2024, arts. 6º, 9º e 10', 'T', null),
  ('LGP-06', 'Relatório de impacto', 'lgpd', 'comprovante', 'franqueadora', 'opcional', null, 'Só se a ANPD pedir', 1, 'LGPD, art. 38', 'T', null),
  ('LGP-07', 'Política de retenção e descarte', 'lgpd', 'comprovante', 'franqueadora', 'prazo_padrao', 365, 'Revisão anual (prática)', 1, 'LGPD, arts. 15 e 16', 'T', null),
  ('FRA-01', 'COF (Circular de Oferta de Franquia), 23 itens', 'franquia', 'comprovante', 'franqueadora', 'opcional', null, 'A lei não manda atualizar todo ano. A atualização decorre do conteúdo: balanços dos 2 últimos exercícios, ações judiciais, lista de franqueados e dos que saíram em 24 meses, situação da marca, modelo do contrato', 5, 'Lei 13.966/2019, art. 2º, incisos I a XXIII', 'T', null),
  ('FRA-02', 'Recibo datado de entrega da COF', 'franquia', 'comprovante', 'franqueado', 'opcional', null, 'No mínimo 10 dias antes de assinar contrato ou pré-contrato ou de pagar qualquer taxa. Sem isso, o franqueado pode anular e pedir tudo de volta', 5, 'Lei 13.966/2019, art. 2º, §§1º e 2º', 'T', null),
  ('FRA-03', 'Pré-contrato', 'franquia', 'contrato', 'franqueado', 'opcional', null, 'Conforme prazo', 3, 'Lei 13.966/2019, art. 2º, XVI', 'T', null),
  ('FRA-04', 'Contrato de franquia e aditivos', 'franquia', 'contrato', 'franqueado', 'opcional', null, 'Prazo do contrato; em português', 5, 'Lei 13.966/2019, arts. 2º, XXII, e 7º', 'T', null),
  ('FRA-05', 'Registro da marca no INPI', 'franquia', 'comprovante', 'franqueadora', 'informada', null, '10 anos; pedir a prorrogação no último ano (ou em até 6 meses depois, pagando a mais). Sem uso por 5 anos, pode caducar', 5, 'Lei 9.279/1996, arts. 133 e 143', 'T', null),
  ('FRA-06', 'Registro do contrato de franquia no INPI', 'franquia', 'comprovante', 'franqueadora', 'opcional', null, 'Necessário para valer contra terceiros', 1, 'Lei 9.279/1996, art. 211', 'T', null),
  ('FRA-07', 'Locação ou sublocação do ponto', 'franquia', 'contrato', 'unidade', 'opcional', null, 'Prazo do contrato. Ação renovatória: entre 1 ano e 6 meses antes do fim', 3, 'Lei 8.245/1991, art. 51, §5º; Lei 13.966/2019, art. 3º', 'T', null),
  ('FRA-08', 'Anexo de proteção de dados', 'franquia', 'contrato', 'franqueado', 'opcional', null, 'Com o contrato', 3, 'LGPD, art. 39', 'P', null),
  ('FRA-09', 'Termo de autorização da conta Asaas', 'franquia', 'contrato', 'franqueado', 'sem_validade', null, 'Sem validade', 3, 'Contrato; Asaas (AP184)', null, null),
  ('FRA-10', 'Manuais de operação', 'franquia', 'comprovante', 'franqueadora', 'opcional', null, 'Versão em vigor', 3, 'Lei 13.966/2019, art. 2º, XIII, "f"', 'T', null),
  ('FRA-11', 'Termo de confidencialidade', 'franquia', 'contrato', 'franqueado', 'opcional', null, 'Vigência e prazo posterior', 3, 'Lei 13.966/2019, art. 2º, XV', 'T', null),
  ('FRA-12', 'Contrato com parceiro (ex.: RisLife)', 'franquia', 'contrato', 'franqueadora', 'opcional', null, 'Prazo do contrato', 3, 'Contrato (AP184)', null, null),
  ('FRA-13', 'Seguros; relatório de supervisão de campo', 'franquia', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Anual', 1, 'Contrato', null, null),
  ('SOC-11', 'Cadastro no CNES', 'societario', 'comprovante', 'unidade', 'sem_validade', null, 'Sem validade; manter atualizado. Obrigatório mesmo sem SUS e antes das licenças', 3, 'Portaria GM/MS 1.646/2015, arts. 2º e 4º', 'T', null),
  ('CON-01', 'Contrato com laboratório de prótese', 'contratos', 'contrato', 'unidade', 'opcional', null, 'Conforme contrato; o laboratório registra cada serviço', 3, 'RDC 1.002/2025, arts. 157 a 181', 'T', 'laboratorio_protese'),
  ('CON-02', 'Contratos de terceirizados, com licenças e qualificações', 'contratos', 'contrato', 'unidade', 'opcional', null, 'Conforme contrato', 3, 'RDC 1.002/2025, art. 113, IV', 'T', null),
  ('SAN-20', 'Amálgama só em cápsula', 'sanitario', 'comprovante', 'unidade', 'sem_validade', null, 'Permanente', 1, 'RDC 879/2024, art. 1º (revogou a RDC 173/2017)', 'T', null),
  ('SOC-12', 'ECAD (som ou TV na recepção)', 'societario', 'comprovante', 'unidade', 'opcional', null, 'Mensal', 1, 'Lei 9.610/1998, art. 68, §3º (cita "clínicas")', 'T', 'som_ambiente'),
  ('FRA-14', 'Seguro de responsabilidade civil profissional', 'franquia', 'comprovante', 'unidade', 'prazo_padrao', 365, 'Anual', 1, 'Não obrigatório', null, null),
  ('SAN-21', 'Licença ou dispensa ambiental', 'sanitario', 'comprovante', 'unidade', 'opcional', null, 'Varia', 1, 'Órgão estadual (não lido)', 'A', null),
  ('SOC-13', 'Licença de letreiro', 'societario', 'comprovante', 'unidade', 'opcional', null, 'Varia', 1, 'Prefeitura', 'V', null)
  ) as v(code, name, category_key, family, owner_kind, validity_kind,
       validity_days, validity_note, criticality, legal_basis, certainty, requires_characteristic)
  join public.doc_categories c on c.key = v.category_key
on conflict (code) do nothing;

-- A licença sanitária de Londrina vale 2 anos (Decreto 964/2021, Anexo III,
-- art. 5º, §3º, lido no texto); a regra geral do Paraná é 12 meses (o tipo).
insert into public.doc_type_rules (type_id, level, state, city, applies, validity_days, note)
select t.id, 'municipio', 'PR', 'Londrina', true, 730,
       'Decreto 964/2021, Anexo III, art. 5º, §3º: 2 anos; pedir a renovação 60 dias antes.'
  from public.doc_types t
 where t.code = 'SAN-01'
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 15) PERMISSÕES — D2: nenhuma para papel nenhum; só o Admin Master vê
-- -----------------------------------------------------------------------------
-- O padrão fixado (0292) nasce VAZIO, para o selo "fora do padrão" ter
-- referência desde o primeiro dia. `src/lib/permissions.ts` tem o mesmo.
insert into public.permission_defaults (capability, roles)
select cap, '{}'::public.user_role[]
  from (values
    ('modulo.documentos'), ('acao.documentos.enviar'), ('acao.documentos.enviar_clinicos'),
    ('acao.documentos.caracteristicas'), ('acao.documentos.pedir_dispensa'),
    ('acao.documentos.aprovar_dispensa'), ('acao.documentos.configurar'),
    ('acao.documentos.ver_gestao'), ('acao.documentos.ver_restrito')
  ) as caps(cap)
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 16) AUDITORIA (0288): cadastros entram; a linha do tempo já é trilha
-- -----------------------------------------------------------------------------
insert into public.audit_excluded_tables (schema_name, table_name, motivo) values
  ('public', 'doc_events', 'Já é a linha do tempo imutável do módulo Documentos.')
on conflict (schema_name, table_name) do nothing;

select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from pg_tables where schemaname = 'public' and tablename like 'doc\_%') as tabelas,
  (select count(*) from public.doc_categories where parent_id is null) as categorias,
  (select count(*) from public.doc_types) as tipos,
  (select count(*) from public.doc_characteristics) as caracteristicas,
  (select count(*) from public.doc_type_rules) as regras,
  (select count(*) from storage.buckets where id = 'documentos') as pasta,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'doc\_%' and cmd <> 'SELECT') as policies_de_escrita,
  public.role_allowed_for_clinic('quality_franchisor',
    (select id from public.clinics where type = 'franchisor' order by created_at limit 1)) as funcao_na_franqueadora;
