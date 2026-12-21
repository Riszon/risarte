-- =============================================================================
-- 5010 — DOCUMENTOS, DOC6b1: OS MODELOS DE CONTRATO DA FRANQUIA E DA PARCERIA
-- -----------------------------------------------------------------------------
-- Plano: docs/documentos/DOC6b-PLANO.md (K1 a K14, aprovados em 20/12/2026).
--
--   1) O módulo de assinatura ganha dois públicos: FRANQUEADO e PARCEIRO
--      (K1). O modelo fica ligado ao tipo de documento (FRA-02…FRA-12) e o
--      texto passa a ter VERSÕES (`signature_template_versions`): só a
--      versão publicada vai para assinatura (DOC6b2, 5011). Os modelos de
--      paciente e de empresa NÃO mudam (DOC7).
--   2) Escrever e aprovar (K3): duas permissões novas, nascendo sem papel.
--      Quem escreveu, editou ou mandou para aprovação NÃO aprova, sem
--      exceção (como os POPs, 5004). Ao publicar, quem aprova diz se a
--      mudança exige nova assinatura (J14).
--   3) Os 7 modelos nascem em RASCUNHO, só com o esqueleto (K2): títulos e
--      campos. O sistema não escreve cláusula jurídica.
--   4) A qualificação do franqueado (K4): o bloco novo da ficha FQ-.
--   5) Os "campos do envio" (K5): declarados na versão; quem envia preenche.
--
-- ⚠️ Os modelos da franquia NÃO se editam pela tela de Assinaturas: o
-- gatilho `signature_templates_doc_models_guard` só deixa mudar com a marca
-- `risarte.doc_models` ligada pelas portas desta migração.
--
-- Idempotente. Não apaga dado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) OS PÚBLICOS NOVOS E A LIGAÇÃO COM O TIPO
-- -----------------------------------------------------------------------------
alter table public.signature_templates drop constraint if exists signature_templates_audience_check;
alter table public.signature_templates add constraint signature_templates_audience_check
  check (audience in ('patient', 'company', 'franchisee', 'partner'));

alter table public.signature_templates drop constraint if exists signature_templates_source_check;
alter table public.signature_templates add constraint signature_templates_source_check
  check (source is null or source in ('empresarial_contract_templates', 'doc_models'));

alter table public.signature_templates
  add column if not exists doc_type_id uuid references public.doc_types (id);
alter table public.signature_templates
  add column if not exists published_version_id uuid;

create unique index if not exists signature_templates_one_per_doc_type
  on public.signature_templates (doc_type_id) where doc_type_id is not null;

comment on column public.signature_templates.doc_type_id is
  'DOC6b (5010): o tipo de documento que este modelo produz (FRA-02…FRA-12). Só nos modelos da franquia e da parceria (source = doc_models).';

-- O modelo da franquia só muda pelas portas do módulo Documentos.
create or replace function public.signature_templates_doc_models_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.source = 'doc_models' then
      raise exception 'MODEL_IN_DOCUMENTS';
    end if;
    return old;
  end if;
  if (old.source = 'doc_models' or new.source = 'doc_models')
     and coalesce(current_setting('risarte.doc_models', true), '') <> 'on' then
    raise exception 'MODEL_IN_DOCUMENTS';
  end if;
  return new;
end;
$$;

drop trigger if exists signature_templates_doc_models_guard on public.signature_templates;
create trigger signature_templates_doc_models_guard
  before update or delete on public.signature_templates
  for each row execute function public.signature_templates_doc_models_guard();

-- -----------------------------------------------------------------------------
-- 2) AS VERSÕES DO TEXTO
-- -----------------------------------------------------------------------------
create table if not exists public.signature_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.signature_templates (id),
  version_no integer not null check (version_no >= 1),
  status text not null default 'rascunho'
    check (status in ('rascunho', 'aguardando_aprovacao', 'publicada', 'substituida', 'descartada')),
  -- { preamble, sections: [{ title, body }], closing } — o mesmo formato dos
  -- modelos de assinatura (`signature_templates.body`).
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  -- [{ "key": "taxa_de_franquia", "label": "Taxa de franquia" }] (K5)
  send_fields jsonb not null default '[]'::jsonb check (jsonb_typeof(send_fields) = 'array'),
  change_note text,
  return_note text,
  requires_resign boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  submitted_at timestamptz,
  submitted_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  superseded_at timestamptz,
  unique (template_id, version_no)
);

comment on table public.signature_template_versions is
  'DOC6b (5010): as versões do texto dos modelos da franquia e da parceria. Só a publicada vai para assinatura; versão nunca se apaga; publicada não muda de texto.';

-- Um rascunho (ou versão esperando aprovação) por modelo; uma publicada.
create unique index if not exists signature_template_versions_one_open
  on public.signature_template_versions (template_id)
  where status in ('rascunho', 'aguardando_aprovacao');
create unique index if not exists signature_template_versions_one_published
  on public.signature_template_versions (template_id)
  where status = 'publicada';

alter table public.signature_template_versions enable row level security;
-- Sem regra de leitura nem de escrita: tudo pelas portas `doc_model_*`.

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'signature_templates_published_version_fkey') then
    alter table public.signature_templates
      add constraint signature_templates_published_version_fkey
      foreign key (published_version_id) references public.signature_template_versions (id);
  end if;
end;
$$;

-- Versão nunca se apaga; publicada, substituída e descartada não mudam de
-- texto. A única passagem depois de publicada é "publicada → substituída".
create or replace function public.signature_template_versions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'VERSION_LOCKED';
  end if;
  if old.status in ('publicada', 'substituida', 'descartada') then
    if new.body is distinct from old.body
       or new.send_fields is distinct from old.send_fields
       or new.template_id is distinct from old.template_id
       or new.version_no is distinct from old.version_no
       or new.requires_resign is distinct from old.requires_resign then
      raise exception 'VERSION_LOCKED';
    end if;
    if new.status is distinct from old.status
       and not (old.status = 'publicada' and new.status = 'substituida') then
      raise exception 'VERSION_LOCKED';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists signature_template_versions_guard on public.signature_template_versions;
create trigger signature_template_versions_guard
  before update or delete on public.signature_template_versions
  for each row execute function public.signature_template_versions_guard();

-- -----------------------------------------------------------------------------
-- 3) A QUALIFICAÇÃO DO FRANQUEADO (K4)
-- -----------------------------------------------------------------------------
alter table public.doc_franchise_processes
  add column if not exists nationality text,
  add column if not exists marital_status text,
  add column if not exists profession text,
  add column if not exists rg text,
  add column if not exists address_zip text,
  add column if not exists address_street text,
  add column if not exists address_number text,
  add column if not exists address_complement text,
  add column if not exists address_district text,
  add column if not exists address_city text,
  add column if not exists address_state text,
  add column if not exists legal_name text,
  add column if not exists rep_name text,
  add column if not exists rep_cpf text,
  add column if not exists rep_role text;

-- -----------------------------------------------------------------------------
-- 4) QUEM ESCREVE E QUEM APROVA (K3): as permissões valem na franqueadora
-- -----------------------------------------------------------------------------
create or replace function public._doc_models_can(p_user uuid, p_capability text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public.clinics c
     where c.type = 'franchisor'
       and public._doc_user_can(p_user, p_capability, c.id));
$$;

revoke execute on function public._doc_models_can(uuid, text) from public, anon, authenticated;

-- Quem vê os modelos: quem escreve, quem aprova e quem gere a franquia.
create or replace function public._doc_models_can_see(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public._doc_models_can(p_user, 'acao.documentos.modelos_escrever')
      or public._doc_models_can(p_user, 'acao.documentos.modelos_aprovar')
      or public._doc_models_can(p_user, 'acao.documentos.franquia');
$$;

revoke execute on function public._doc_models_can_see(uuid) from public, anon, authenticated;

-- O corpo do texto e os campos do envio, conferidos no banco.
create or replace function public._doc_model_check(p_body jsonb, p_send_fields jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_keys text[] := '{}';
  v_f jsonb;
  v_key text;
begin
  -- `coalesce`: campo ausente dá tipo NULO, e NULO <> 'array' não é
  -- verdadeiro — a guarda deixaria passar (lição da 0308).
  if p_body is null or jsonb_typeof(p_body) <> 'object'
     or coalesce(jsonb_typeof(p_body->'sections'), '') <> 'array'
     or coalesce(jsonb_typeof(p_body->'preamble'), '') <> 'string'
     or coalesce(jsonb_typeof(p_body->'closing'), '') <> 'string' then
    raise exception 'BODY_INVALID';
  end if;
  if p_send_fields is null or jsonb_typeof(p_send_fields) <> 'array' then
    raise exception 'SEND_FIELDS_INVALID';
  end if;
  for v_f in select * from jsonb_array_elements(p_send_fields) loop
    v_key := v_f->>'key';
    if v_key is null or v_key !~ '^[a-z][a-z0-9_]{1,40}$'
       or coalesce(btrim(v_f->>'label'), '') = '' then
      raise exception 'SEND_FIELDS_INVALID';
    end if;
    if v_key = any (v_keys) then
      raise exception 'SEND_FIELDS_INVALID';
    end if;
    v_keys := v_keys || v_key;
  end loop;
end;
$$;

revoke execute on function public._doc_model_check(jsonb, jsonb) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5) OS 7 MODELOS, EM RASCUNHO SÓ COM O ESQUELETO (K2)
-- -----------------------------------------------------------------------------
do $seed$
declare
  r record;
  v_template uuid;
  v_type uuid;
  v_party text;
  v_preamble text;
begin
  perform set_config('risarte.doc_models', 'on', true);
  for r in
    select * from (values
      ('fra_recibo_cof',       'Recibo de entrega da COF',            'franchisee', 'other',    'FRA-02', 'simple', 0, 'none',
         array['Da entrega da Circular de Oferta de Franquia', 'Da data e da forma de entrega'],
         '[]'::jsonb, 10),
      ('fra_pre_contrato',     'Pré-contrato de franquia',            'franchisee', 'contract', 'FRA-03', 'strong', 2, 'role',
         array['Do objeto', 'Das condições até o contrato definitivo', 'Dos valores', 'Do prazo', 'Da desistência', 'Do foro'],
         '[{"key":"taxa_de_franquia","label":"Taxa de franquia"},{"key":"prazo_do_contrato","label":"Prazo do contrato"},{"key":"territorio","label":"Território"}]'::jsonb, 20),
      ('fra_contrato',         'Contrato de franquia',                'franchisee', 'contract', 'FRA-04', 'strong', 2, 'role',
         array['Do objeto', 'Do território', 'Da taxa de franquia e das taxas da rede', 'Das obrigações da franqueadora', 'Das obrigações do franqueado', 'Do prazo e da renovação', 'Da rescisão', 'Do foro'],
         '[{"key":"taxa_de_franquia","label":"Taxa de franquia"},{"key":"prazo_do_contrato","label":"Prazo do contrato"},{"key":"territorio","label":"Território"}]'::jsonb, 30),
      ('fra_anexo_lgpd',       'Anexo de proteção de dados',          'franchisee', 'contract', 'FRA-08', 'simple', 0, 'role',
         array['Dos papéis no tratamento de dados', 'Das obrigações das partes', 'Dos incidentes de segurança', 'Da vigência'],
         '[]'::jsonb, 40),
      ('fra_termo_asaas',      'Termo de autorização da conta Asaas', 'franchisee', 'contract', 'FRA-09', 'simple', 0, 'role',
         array['Da autorização', 'Da divisão dos recebimentos', 'Da vigência e do cancelamento'],
         '[]'::jsonb, 50),
      ('fra_confidencialidade','Termo de confidencialidade',          'franchisee', 'contract', 'FRA-11', 'simple', 0, 'role',
         array['Das informações confidenciais', 'Das obrigações', 'Do prazo', 'Das penalidades'],
         '[]'::jsonb, 60),
      ('fra_parceria',         'Contrato de parceria',                'partner',    'contract', 'FRA-12', 'simple', 0, 'role',
         array['Do objeto', 'Das obrigações das partes', 'Das condições comerciais', 'Do prazo', 'Da rescisão', 'Do foro'],
         '[]'::jsonb, 70)
    ) as t(code, name, audience, kind, type_code, auth_level, witnesses, signer_mode, sections, send_fields, sort_order)
  loop
    select id into v_type from public.doc_types where code = r.type_code;
    if v_type is null then
      continue;
    end if;

    insert into public.signature_templates
      (code, name, audience, kind, body, source, variables, auth_level, witness_count, witness_mode,
       risarte_signer_mode, risarte_signer_role, is_provisional_text, sort_order, doc_type_id)
    values
      (r.code, r.name, r.audience, r.kind, null, 'doc_models', '{}'::text[], r.auth_level, r.witnesses,
       'choose_at_send', r.signer_mode, null, false, r.sort_order, v_type)
    on conflict (code) do nothing;

    select id into v_template from public.signature_templates where code = r.code;

    if not exists (select 1 from public.signature_template_versions where template_id = v_template) then
      v_party := case when r.audience = 'partner'
        then '{{parceiro_razao_social}}, inscrita no CNPJ sob o nº {{parceiro_cnpj}}, com sede em {{parceiro_endereco}}, doravante PARCEIRA'
        else '{{franqueado_qualificacao}}, doravante FRANQUEADO' end;
      v_preamble :=
        'De um lado, {{franqueadora_razao_social}}, inscrita no CNPJ sob o nº {{franqueadora_cnpj}}, '
        || 'com sede em {{franqueadora_endereco}}, doravante FRANQUEADORA; e, de outro, ' || v_party || '.';
      insert into public.signature_template_versions (template_id, version_no, status, body, send_fields, change_note)
      values (
        v_template, 1, 'rascunho',
        jsonb_build_object(
          'preamble', v_preamble,
          'sections', (select jsonb_agg(jsonb_build_object('title', s, 'body', '[Escreva aqui o texto desta cláusula.]') order by o)
                         from unnest(r.sections) with ordinality as x(s, o)),
          'closing', '{{documento_data_extenso}}.'),
        r.send_fields,
        'Esqueleto criado pelo sistema (DOC6b): títulos e campos. O texto é do dono e do jurídico.');
    end if;
  end loop;
  -- Desliga a marca: na mesma transação, ela destravaria o modelo por fora.
  perform set_config('risarte.doc_models', 'off', true);
end;
$seed$;

-- -----------------------------------------------------------------------------
-- 6) LER OS MODELOS
-- -----------------------------------------------------------------------------
create or replace function public.doc_models_list()
returns table (
  template_id uuid,
  code text,
  name text,
  audience text,
  type_code text,
  type_name text,
  auth_level text,
  witness_count integer,
  risarte_signer_mode text,
  risarte_signer_role public.user_role,
  is_active boolean,
  published_no integer,
  published_at timestamptz,
  open_id uuid,
  open_no integer,
  open_status text,
  can_write boolean,
  can_approve boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if not public._doc_models_can_see(v_uid) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select t.id, t.code, t.name, t.audience, dt.code, dt.name, t.auth_level, t.witness_count,
         t.risarte_signer_mode, t.risarte_signer_role, t.is_active,
         pv.version_no, pv.approved_at,
         ov.id, ov.version_no, ov.status,
         public._doc_models_can(v_uid, 'acao.documentos.modelos_escrever'),
         public._doc_models_can(v_uid, 'acao.documentos.modelos_aprovar')
    from public.signature_templates t
    left join public.doc_types dt on dt.id = t.doc_type_id
    left join public.signature_template_versions pv on pv.template_id = t.id and pv.status = 'publicada'
    left join public.signature_template_versions ov on ov.template_id = t.id
                                                   and ov.status in ('rascunho', 'aguardando_aprovacao')
   where t.source = 'doc_models'
   order by t.sort_order, t.name;
end;
$$;

revoke execute on function public.doc_models_list() from public, anon, authenticated;
grant execute on function public.doc_models_list() to authenticated;

create or replace function public.doc_model_versions(p_code text)
returns table (
  id uuid,
  version_no integer,
  status text,
  body jsonb,
  send_fields jsonb,
  change_note text,
  return_note text,
  requires_resign boolean,
  created_at timestamptz,
  created_by_name text,
  updated_at timestamptz,
  updated_by_name text,
  submitted_at timestamptz,
  submitted_by_name text,
  approved_at timestamptz,
  approved_by_name text,
  superseded_at timestamptz,
  i_am_author boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if not public._doc_models_can_see(v_uid) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select v.id, v.version_no, v.status, v.body, v.send_fields, v.change_note, v.return_note, v.requires_resign,
         v.created_at, pc.full_name, v.updated_at, pu.full_name, v.submitted_at, ps.full_name,
         v.approved_at, pa.full_name, v.superseded_at,
         v_uid = any (array_remove(array[v.created_by, v.updated_by, v.submitted_by], null))
    from public.signature_template_versions v
    join public.signature_templates t on t.id = v.template_id
    left join public.profiles pc on pc.id = v.created_by
    left join public.profiles pu on pu.id = v.updated_by
    left join public.profiles ps on ps.id = v.submitted_by
    left join public.profiles pa on pa.id = v.approved_by
   where t.code = p_code and t.source = 'doc_models'
   order by v.version_no desc;
end;
$$;

revoke execute on function public.doc_model_versions(text) from public, anon, authenticated;
grant execute on function public.doc_model_versions(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) ESCREVER, MANDAR PARA APROVAÇÃO, DESCARTAR
-- -----------------------------------------------------------------------------
create or replace function public._doc_model_template(p_template_id uuid)
returns public.signature_templates
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_t public.signature_templates;
begin
  select * into v_t from public.signature_templates where id = p_template_id and source = 'doc_models';
  if not found then
    raise exception 'TEMPLATE_NOT_FOUND';
  end if;
  return v_t;
end;
$$;

revoke execute on function public._doc_model_template(uuid) from public, anon, authenticated;

-- Grava o rascunho do modelo: o aberto é atualizado (e volta a rascunho se
-- estava esperando aprovação); sem aberto, nasce a próxima versão.
create or replace function public.doc_model_save_draft(
  p_template_id uuid,
  p_body jsonb,
  p_send_fields jsonb,
  p_change_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_t public.signature_templates;
  v_open public.signature_template_versions;
  v_no integer;
  v_id uuid;
begin
  if not public._doc_models_can(v_uid, 'acao.documentos.modelos_escrever') then
    raise exception 'NOT_ALLOWED';
  end if;
  v_t := public._doc_model_template(p_template_id);
  perform public._doc_model_check(p_body, p_send_fields);

  select * into v_open from public.signature_template_versions
   where template_id = v_t.id and status in ('rascunho', 'aguardando_aprovacao')
   for update;

  if found then
    update public.signature_template_versions set
      body = p_body,
      send_fields = p_send_fields,
      change_note = nullif(btrim(coalesce(p_change_note, '')), ''),
      status = 'rascunho',
      submitted_at = null,
      submitted_by = null,
      updated_by = v_uid
    where id = v_open.id;
    return v_open.id;
  end if;

  select coalesce(max(version_no), 0) + 1 into v_no
    from public.signature_template_versions where template_id = v_t.id;
  insert into public.signature_template_versions
    (template_id, version_no, status, body, send_fields, change_note, created_by, updated_by)
  values
    (v_t.id, v_no, 'rascunho', p_body, p_send_fields,
     nullif(btrim(coalesce(p_change_note, '')), ''), v_uid, v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.doc_model_save_draft(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.doc_model_save_draft(uuid, jsonb, jsonb, text) to authenticated;

create or replace function public.doc_model_submit(p_version_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_v public.signature_template_versions;
  v_t public.signature_templates;
  v_users uuid[];
begin
  if not public._doc_models_can(v_uid, 'acao.documentos.modelos_escrever') then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_v from public.signature_template_versions where id = p_version_id for update;
  if not found then
    raise exception 'VERSION_NOT_FOUND';
  end if;
  v_t := public._doc_model_template(v_v.template_id);
  if v_v.status <> 'rascunho' then
    raise exception 'NOT_A_DRAFT';
  end if;
  -- O esqueleto não sai: cláusula com o aviso do sistema é texto não escrito.
  if exists (select 1 from jsonb_array_elements(v_v.body->'sections') s
              where coalesce(btrim(s->>'body'), '') = ''
                 or s->>'body' like '%[Escreva aqui%')
     or jsonb_array_length(v_v.body->'sections') = 0 then
    raise exception 'TEXT_NOT_WRITTEN';
  end if;

  update public.signature_template_versions
     set status = 'aguardando_aprovacao', submitted_at = now(), submitted_by = v_uid
   where id = v_v.id;

  -- Avisa quem pode aprovar (menos quem mandou).
  select array_agg(p.id) into v_users
    from public.profiles p
   where p.is_active and p.id <> v_uid
     and coalesce(p.kind, 'person') <> 'agent'
     and public._doc_models_can(p.id, 'acao.documentos.modelos_aprovar');
  perform public._doc_notify(
    'modelo_aprovar:' || v_v.id::text, 'modelo_aprovar', null, v_t.doc_type_id, v_users,
    'Modelo de contrato para aprovar',
    v_t.name || ', versão ' || v_v.version_no || ', espera a sua aprovação.',
    '/documentos/modelos/' || v_t.code);
end;
$$;

revoke execute on function public.doc_model_submit(uuid) from public, anon, authenticated;
grant execute on function public.doc_model_submit(uuid) to authenticated;

create or replace function public.doc_model_discard(p_version_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_v public.signature_template_versions;
begin
  if not public._doc_models_can(v_uid, 'acao.documentos.modelos_escrever') then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_v from public.signature_template_versions where id = p_version_id for update;
  if not found then
    raise exception 'VERSION_NOT_FOUND';
  end if;
  perform public._doc_model_template(v_v.template_id);
  if v_v.status not in ('rascunho', 'aguardando_aprovacao') then
    raise exception 'NOT_A_DRAFT';
  end if;
  update public.signature_template_versions
     set status = 'descartada', updated_by = v_uid
   where id = v_v.id;
end;
$$;

revoke execute on function public.doc_model_discard(uuid) from public, anon, authenticated;
grant execute on function public.doc_model_discard(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 8) APROVAR (publica) OU DEVOLVER — quem escreveu não aprova (K3)
-- -----------------------------------------------------------------------------
create or replace function public.doc_model_approve(
  p_version_id uuid,
  p_ok boolean,
  p_note text,
  p_requires_resign boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_v public.signature_template_versions;
  v_t public.signature_templates;
  v_prev uuid;
  v_who uuid;
begin
  if not public._doc_models_can(v_uid, 'acao.documentos.modelos_aprovar') then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_v from public.signature_template_versions where id = p_version_id for update;
  if not found then
    raise exception 'VERSION_NOT_FOUND';
  end if;
  v_t := public._doc_model_template(v_v.template_id);
  if v_v.status <> 'aguardando_aprovacao' then
    raise exception 'NOT_AWAITING_APPROVAL';
  end if;
  if coalesce(v_uid = any (array_remove(array[v_v.created_by, v_v.updated_by, v_v.submitted_by], null)), false) then
    raise exception 'AUTHOR_CANNOT_APPROVE';
  end if;

  v_who := coalesce(v_v.submitted_by, v_v.updated_by, v_v.created_by);

  if not coalesce(p_ok, false) then
    if length(btrim(coalesce(p_note, ''))) < 5 then
      raise exception 'NOTE_REQUIRED';
    end if;
    update public.signature_template_versions
       set status = 'rascunho', return_note = btrim(p_note), submitted_at = null, submitted_by = null
     where id = v_v.id;
    perform public._doc_notify(
      'modelo_devolvido:' || v_v.id::text || ':' || extract(epoch from now())::bigint::text,
      'modelo_devolvido', null, v_t.doc_type_id, array[v_who],
      'Modelo de contrato devolvido',
      v_t.name || ', versão ' || v_v.version_no || ', voltou com orientação.',
      '/documentos/modelos/' || v_t.code);
    return;
  end if;

  select id into v_prev from public.signature_template_versions
   where template_id = v_t.id and status = 'publicada'
   for update;
  if v_prev is not null then
    update public.signature_template_versions
       set status = 'substituida', superseded_at = now()
     where id = v_prev;
  end if;

  update public.signature_template_versions set
    status = 'publicada',
    approved_at = now(),
    approved_by = v_uid,
    return_note = null,
    -- A primeira versão publicada não tem o que re-assinar.
    requires_resign = case when v_prev is null then false else coalesce(p_requires_resign, false) end
  where id = v_v.id;

  perform set_config('risarte.doc_models', 'on', true);
  update public.signature_templates set published_version_id = v_v.id, updated_by = v_uid
   where id = v_t.id;
  perform set_config('risarte.doc_models', 'off', true);

  perform public._doc_notify(
    'modelo_publicado:' || v_v.id::text, 'modelo_publicado', null, v_t.doc_type_id, array[v_who],
    'Modelo de contrato publicado',
    v_t.name || ', versão ' || v_v.version_no || ', foi aprovado e publicado.',
    '/documentos/modelos/' || v_t.code);
end;
$$;

revoke execute on function public.doc_model_approve(uuid, boolean, text, boolean) from public, anon, authenticated;
grant execute on function public.doc_model_approve(uuid, boolean, text, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 9) AS REGRAS DO ENVIO (K6, K7): autenticação, testemunhas, quem assina
-- -----------------------------------------------------------------------------
create or replace function public.doc_model_save_rules(
  p_template_id uuid,
  p_auth_level text,
  p_witness_count integer,
  p_risarte_signer_mode text,
  p_risarte_signer_role public.user_role,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_t public.signature_templates;
begin
  if not public._doc_models_can(v_uid, 'acao.documentos.modelos_escrever') then
    raise exception 'NOT_ALLOWED';
  end if;
  v_t := public._doc_model_template(p_template_id);
  if p_auth_level not in ('simple', 'strong') then
    raise exception 'RULES_INVALID';
  end if;
  if p_witness_count is null or p_witness_count not between 0 and 2 then
    raise exception 'RULES_INVALID';
  end if;
  if p_risarte_signer_mode not in ('role', 'sender', 'none') then
    raise exception 'RULES_INVALID';
  end if;

  perform set_config('risarte.doc_models', 'on', true);
  update public.signature_templates set
    auth_level = p_auth_level,
    witness_count = p_witness_count,
    witness_mode = 'choose_at_send',
    risarte_signer_mode = p_risarte_signer_mode,
    risarte_signer_role = case when p_risarte_signer_mode = 'role' then p_risarte_signer_role end,
    risarte_signer_user_id = null,
    is_active = coalesce(p_is_active, is_active),
    updated_by = v_uid
  where id = v_t.id;
  perform set_config('risarte.doc_models', 'off', true);
end;
$$;

revoke execute on function public.doc_model_save_rules(uuid, text, integer, text, public.user_role, boolean) from public, anon, authenticated;
grant execute on function public.doc_model_save_rules(uuid, text, integer, text, public.user_role, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 10) A QUALIFICAÇÃO NA FICHA DO FRANQUEADO (K4)
-- -----------------------------------------------------------------------------
create or replace function public.doc_franchise_qualification(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_f public.doc_franchise_processes;
begin
  if not public._doc_can_see_franchise(v_uid, p_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_f from public.doc_franchise_processes where id = p_id;
  return jsonb_build_object(
    'nationality', v_f.nationality, 'marital_status', v_f.marital_status,
    'profession', v_f.profession, 'rg', v_f.rg,
    'address_zip', v_f.address_zip, 'address_street', v_f.address_street,
    'address_number', v_f.address_number, 'address_complement', v_f.address_complement,
    'address_district', v_f.address_district, 'address_city', v_f.address_city,
    'address_state', v_f.address_state, 'legal_name', v_f.legal_name,
    'rep_name', v_f.rep_name, 'rep_cpf', v_f.rep_cpf, 'rep_role', v_f.rep_role);
end;
$$;

revoke execute on function public.doc_franchise_qualification(uuid) from public, anon, authenticated;
grant execute on function public.doc_franchise_qualification(uuid) to authenticated;

create or replace function public.doc_franchise_save_qualification(p_id uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_f public.doc_franchise_processes;
  v_rep_cpf text;
  v_state text;
begin
  if not public._doc_can_manage_franchise(v_uid, p_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_f from public.doc_franchise_processes where id = p_id for update;
  if v_f.closed_at is not null then
    raise exception 'CLOSED';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'BAD_DATA';
  end if;
  v_rep_cpf := nullif(regexp_replace(coalesce(p_data->>'rep_cpf', ''), '\D', '', 'g'), '');
  if v_rep_cpf is not null and length(v_rep_cpf) <> 11 then
    raise exception 'BAD_DOCUMENT';
  end if;
  v_state := nullif(upper(btrim(coalesce(p_data->>'address_state', ''))), '');
  if v_state is not null and v_state !~ '^[A-Z]{2}$' then
    raise exception 'BAD_STATE';
  end if;

  update public.doc_franchise_processes set
    nationality = nullif(btrim(p_data->>'nationality'), ''),
    marital_status = nullif(btrim(p_data->>'marital_status'), ''),
    profession = nullif(btrim(p_data->>'profession'), ''),
    rg = nullif(btrim(p_data->>'rg'), ''),
    address_zip = nullif(regexp_replace(coalesce(p_data->>'address_zip', ''), '\D', '', 'g'), ''),
    address_street = nullif(btrim(p_data->>'address_street'), ''),
    address_number = nullif(btrim(p_data->>'address_number'), ''),
    address_complement = nullif(btrim(p_data->>'address_complement'), ''),
    address_district = nullif(btrim(p_data->>'address_district'), ''),
    address_city = nullif(btrim(p_data->>'address_city'), ''),
    address_state = v_state,
    legal_name = nullif(btrim(p_data->>'legal_name'), ''),
    rep_name = nullif(btrim(p_data->>'rep_name'), ''),
    rep_cpf = v_rep_cpf,
    rep_role = nullif(btrim(p_data->>'rep_role'), ''),
    updated_at = now(),
    updated_by = v_uid
  where id = p_id;
end;
$$;

revoke execute on function public.doc_franchise_save_qualification(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.doc_franchise_save_qualification(uuid, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 11) PERMISSÕES NOVAS (K3: nascem sem papel)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles) values
  ('acao.documentos.modelos_escrever', '{}'::public.user_role[]),
  ('acao.documentos.modelos_aprovar', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 12) AUDITORIA (0288): a tabela nova
-- -----------------------------------------------------------------------------
select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens). Esperado: 7 · 7 · 0 · 2 · true · 15
-- -----------------------------------------------------------------------------
select
  (select count(*) from public.signature_templates where source = 'doc_models') as modelos,
  (select count(*) from public.signature_template_versions where status = 'rascunho') as rascunhos,
  (select count(*) from public.signature_template_versions where status = 'publicada') as publicados,
  (select count(*) from public.permission_defaults
    where capability in ('acao.documentos.modelos_escrever', 'acao.documentos.modelos_aprovar')) as permissoes,
  (select not has_function_privilege('anon', 'public.doc_models_list()', 'execute')) as lista_sem_login,
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'doc_franchise_processes'
      and column_name in ('nationality', 'marital_status', 'profession', 'rg', 'address_zip', 'address_street',
                          'address_number', 'address_complement', 'address_district', 'address_city',
                          'address_state', 'legal_name', 'rep_name', 'rep_cpf', 'rep_role')) as qualificacao;
