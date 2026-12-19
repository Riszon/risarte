-- =============================================================================
-- 5008 — DOCUMENTOS (DOC5b): EQUIPAMENTOS, SAN-04 PELA LEITURA E PAINÉIS
-- (plano `docs/documentos/DOC5b-PLANO.md`; H10 a H13 e I1 a I9).
--
-- O que entra:
--   1. O CADASTRO DE EQUIPAMENTOS (H11, I1, I6): `doc_equipment` com código
--      `EQ-`, lista fechada do que é, baixa com motivo (nunca apagado),
--      mudança de unidade com histórico (`doc_equipment_moves`) e ligação
--      opcional com o bem do Financeiro.
--   2. DOCUMENTO POR EQUIPAMENTO: `doc_documents.equipment_id`
--      (`subject_key` = 'equipment:<id>'); o tipo diz para qual equipamento
--      vale (`doc_types.equipment_kinds`; nulo = todo equipamento).
--   3. NÃO CADASTRAR NÃO SOME COM A EXIGÊNCIA (H12, I2): raio X declarado sem
--      cadastro, autoclave em toda unidade e avental onde há raio X ficam
--      pendentes; o cadastro vence a resposta "não tenho".
--   4. CHECKLIST: uma linha por tipo, com a contagem; "em implantação" até
--      `doc_settings.equipment_count_from` (I4).
--   5. SAN-04 PELA LEITURA (H10, I5): com a Série publicada para a unidade,
--      fica pendente só quando alguém tem leitura atrasada (15 dias); sem a
--      Série, é documento comum. A SAN-04 passa a ser da UNIDADE.
--   6. PAINÉIS, DOSSIÊ (H13, I8) E COMPROVANTE DE CIÊNCIA (I7).
--   7. AVISOS: laudo a vencer e vencido; raio X declarado sem cadastro, uma
--      vez por semana ao Gerente (I9).
--
-- ⚠️ `_doc_checklist_raw` é recriada a partir da 5007 (quarta parte: as
-- linhas de equipamento; SAN-04 pela leitura). Ao recriar, partir DESTA.
-- ⚠️ `doc_daily_run`, `_doc_snapshot_clinic`, `doc_review_version`,
-- `doc_review_queue` e `doc_settings_get` são recriadas a partir da 5007.
-- ⚠️ A regra de linha chama só funções abertas a quem está logado (AP229).
--
-- Nada é apagado por esta migração. Idempotente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) ESTRUTURA
-- -----------------------------------------------------------------------------
create sequence if not exists public.doc_equipment_code_seq;

create table if not exists public.doc_equipment (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    default ('EQ-' || lpad(nextval('public.doc_equipment_code_seq')::text, 6, '0')),
  clinic_id uuid not null references public.clinics (id),
  kind text not null check (kind in (
    'autoclave', 'incubadora', 'raio_x_intraoral', 'raio_x_extraoral', 'avental', 'compressor', 'outro')),
  name text not null check (length(btrim(name)) between 2 and 120),
  brand text check (brand is null or length(brand) <= 80),
  model text check (model is null or length(model) <= 80),
  serial_number text check (serial_number is null or length(serial_number) <= 80),
  anvisa_registration text check (anvisa_registration is null or length(anvisa_registration) <= 40),
  room text check (room is null or length(room) <= 80),
  fixed_asset_id uuid references public.fixed_assets (id) on delete set null,
  retired_on date,
  retired_reason text,
  retired_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  check ((retired_on is null) = (retired_reason is null))
);

create index if not exists doc_equipment_clinic_idx on public.doc_equipment (clinic_id);

-- A mudança de unidade (I6): o equipamento vai com os laudos.
create table if not exists public.doc_equipment_moves (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.doc_equipment (id),
  from_clinic_id uuid not null references public.clinics (id),
  to_clinic_id uuid not null references public.clinics (id),
  reason text not null check (length(btrim(reason)) >= 5),
  moved_at timestamptz not null default now(),
  moved_by uuid references public.profiles (id) on delete set null
);

create index if not exists doc_equipment_moves_equipment_idx on public.doc_equipment_moves (equipment_id);

alter table public.doc_documents
  add column if not exists equipment_id uuid references public.doc_equipment (id);
create unique index if not exists doc_documents_one_per_equipment
  on public.doc_documents (type_id, equipment_id) where equipment_id is not null;
create index if not exists doc_documents_equipment_idx
  on public.doc_documents (equipment_id) where equipment_id is not null;

alter table public.doc_settings add column if not exists equipment_count_from date;

-- O retrato do dia guarda os números da equipe e dos equipamentos.
alter table public.doc_score_snapshots add column if not exists people_equipment jsonb;

alter table public.doc_equipment enable row level security;
alter table public.doc_equipment_moves enable row level security;

-- Leitura: quem vê o módulo ou cadastra equipamentos na unidade. Escrita só
-- pelas funções.
drop policy if exists "doc_equipment_select" on public.doc_equipment;
create policy "doc_equipment_select" on public.doc_equipment
  for select to authenticated using (
    public.doc_can('modulo.documentos', clinic_id)
    or public.doc_can('acao.documentos.equipamentos', clinic_id)
  );

drop policy if exists "doc_equipment_moves_select" on public.doc_equipment_moves;
create policy "doc_equipment_moves_select" on public.doc_equipment_moves
  for select to authenticated using (
    exists (select 1 from public.doc_equipment e where e.id = equipment_id)
  );

-- Para qual equipamento cada tipo vale (seção 3), o prazo da SAN-14 (I3) e a
-- SAN-04 passando a ser da unidade (I5). Só na primeira passada: rodar de
-- novo não desfaz o ajuste feito pela tela.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'doc_types'
                and column_name = 'equipment_kinds') then
    return;
  end if;

  alter table public.doc_types add column equipment_kinds text[];

  update public.doc_types set equipment_kinds = '{raio_x_intraoral}' where code in ('RAD-01', 'RAD-02', 'RAD-11');
  update public.doc_types set equipment_kinds = '{raio_x_extraoral}' where code = 'RAD-03';
  update public.doc_types set equipment_kinds = '{avental}' where code = 'RAD-04';
  update public.doc_types set equipment_kinds = '{autoclave}' where code = 'SAN-14';
  update public.doc_types set equipment_kinds = '{incubadora}' where code = 'SAN-15';

  update public.doc_types set validity_kind = 'prazo_padrao', validity_days = 365
   where code = 'SAN-14' and validity_kind = 'opcional';

  update public.doc_types set owner_kind = 'unidade' where code = 'SAN-04' and owner_kind = 'trabalhador';
end;
$$;

alter table public.doc_types drop constraint if exists doc_types_equipment_kinds_check;
alter table public.doc_types add constraint doc_types_equipment_kinds_check
  check (equipment_kinds is null or equipment_kinds <@ array[
    'autoclave', 'incubadora', 'raio_x_intraoral', 'raio_x_extraoral', 'avental', 'compressor', 'outro']::text[]);

-- -----------------------------------------------------------------------------
-- 2) O QUE CADA EQUIPAMENTO DEVE (seções 3 e 3.1)
-- -----------------------------------------------------------------------------
create or replace function public._doc_equipment_label(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'autoclave' then 'autoclave'
    when 'incubadora' then 'incubadora'
    when 'raio_x_intraoral' then 'raio X intraoral'
    when 'raio_x_extraoral' then 'raio X extraoral ou tomógrafo'
    when 'avental' then 'avental e protetor de tireoide'
    when 'compressor' then 'compressor'
    else 'outro equipamento'
  end;
$$;

revoke execute on function public._doc_equipment_label(text) from public, anon, authenticated;

-- I4: as linhas de equipamento já contam na nota?
create or replace function public._doc_equipment_counting()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select st.equipment_count_from <= public.today_br() from public.doc_settings st), false);
$$;

revoke execute on function public._doc_equipment_counting() from public, anon, authenticated;

-- Uma linha por equipamento em uso × tipo que vale para ele, com a situação
-- do documento. O cadastro vence a resposta da unidade (I2): a
-- característica não tira o tipo de um equipamento cadastrado.
create or replace function public._doc_equipment_rows(p_clinic_ids uuid[] default null, p_equipment uuid default null)
returns table (
  clinic_id uuid,
  equipment_id uuid,
  equipment_code text,
  equipment_name text,
  equipment_kind text,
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
  with req as (
    select e.clinic_id, e.id as eq_id, e.code as eq_code, e.name as eq_name, e.kind,
           t.id as type_id, t.code, t.name, t.criticality, t.secrecy, t.alert_days,
           (select max(x) from unnest(t.alert_days) x) as max_alert
      from public.doc_equipment e
      join public.doc_types t
        on t.active
       and t.family <> 'normativo'
       and t.owner_kind = 'equipamento'
       and (t.equipment_kinds is null or e.kind = any (t.equipment_kinds))
      cross join lateral public._doc_rule_for(t.id, e.clinic_id) r
     where e.retired_on is null
       and r.applies
       and (p_equipment is null or e.id = p_equipment)
       and (p_clinic_ids is null or e.clinic_id = any (p_clinic_ids))
  )
  select q.clinic_id, q.eq_id, q.eq_code, q.eq_name, q.kind, q.type_id, q.code, q.name,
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
    left join public.doc_documents d on d.type_id = q.type_id and d.equipment_id = q.eq_id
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

revoke execute on function public._doc_equipment_rows(uuid[], uuid) from public, anon, authenticated;

-- O que a unidade TEM de ter cadastrado e não tem (H12): autoclave em toda
-- unidade; raio X quando ela diz ter; avental onde há raio X (declarado ou
-- cadastrado).
create or replace function public._doc_equipment_missing(p_clinic_id uuid)
returns table (kind text)
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select cl.type,
           coalesce((select cc.value from public.doc_clinic_characteristics cc
                      where cc.clinic_id = cl.id and cc.key = 'raio_x'), false) as raio_x,
           coalesce((select cc.value from public.doc_clinic_characteristics cc
                      where cc.clinic_id = cl.id and cc.key = 'raio_x_extraoral'), false) as raio_x_ext,
           exists (select 1 from public.doc_equipment e
                    where e.clinic_id = cl.id and e.retired_on is null
                      and e.kind in ('raio_x_intraoral', 'raio_x_extraoral')) as tem_raio_x
      from public.clinics cl
     where cl.id = p_clinic_id
  ),
  precisa as (
    select 'autoclave'::text as kind from c where c.type = 'franchise_unit'
    union all select 'raio_x_intraoral' from c where c.raio_x
    union all select 'raio_x_extraoral' from c where c.raio_x_ext
    union all select 'avental' from c where c.raio_x or c.raio_x_ext or c.tem_raio_x
  )
  select p.kind
    from precisa p
   where not exists (select 1 from public.doc_equipment e
                      where e.clinic_id = p_clinic_id and e.retired_on is null and e.kind = p.kind);
$$;

revoke execute on function public._doc_equipment_missing(uuid) from public, anon, authenticated;

-- A contagem por TIPO numa unidade, com o que falta cadastrar (cada
-- equipamento faltando conta como um pendente) e a pior situação.
create or replace function public._doc_equipment_by_type(p_clinic_id uuid)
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
  sem_cadastro integer,
  faltam text,
  pior text,
  proxima date
)
language sql
stable
security definer
set search_path = ''
as $$
  with linhas as (
    select r.type_id, r.type_code, r.situacao, r.valid_until, null::text as falta
      from public._doc_equipment_rows(array[p_clinic_id]) r
    union all
    select t.id, t.code, 'pendente', null::date, m.kind
      from public._doc_equipment_missing(p_clinic_id) m
      join public.doc_types t
        on t.active and t.family <> 'normativo' and t.owner_kind = 'equipamento'
       and t.equipment_kinds is not null and m.kind = any (t.equipment_kinds)
      cross join lateral public._doc_rule_for(t.id, p_clinic_id) r
     where r.applies
  ),
  c as (
    select l.type_id, min(l.type_code) as code,
           count(*)::integer as total,
           count(*) filter (where l.situacao = 'em_dia')::integer as em_dia,
           count(*) filter (where l.situacao = 'a_vencer')::integer as a_vencer,
           count(*) filter (where l.situacao = 'em_renovacao')::integer as em_renovacao,
           count(*) filter (where l.situacao = 'em_conferencia')::integer as em_conferencia,
           count(*) filter (where l.situacao = 'devolvido')::integer as devolvido,
           count(*) filter (where l.situacao = 'pendente' and l.falta is null)::integer as pendente,
           count(*) filter (where l.situacao = 'vencido')::integer as vencido,
           count(*) filter (where l.falta is not null)::integer as sem_cadastro,
           string_agg(distinct public._doc_equipment_label(l.falta), ', ') filter (where l.falta is not null) as faltam,
           min(l.valid_until) as proxima
      from linhas l
     group by l.type_id
  )
  select c.type_id, c.code, c.total, c.em_dia, c.a_vencer, c.em_renovacao, c.em_conferencia,
         c.devolvido, c.pendente, c.vencido, c.sem_cadastro, c.faltam,
         case
           when c.vencido > 0 then 'vencido'
           when c.pendente > 0 or c.sem_cadastro > 0 then 'pendente'
           when c.devolvido > 0 then 'devolvido'
           when c.em_conferencia > 0 then 'em_conferencia'
           when c.em_renovacao > 0 then 'em_renovacao'
           when c.a_vencer > 0 then 'a_vencer'
           else 'em_dia'
         end,
         c.proxima
    from c;
$$;

revoke execute on function public._doc_equipment_by_type(uuid) from public, anon, authenticated;

-- I2: a unidade respondeu "não tenho raio X" e há um cadastrado.
create or replace function public._doc_equipment_answer_conflict(p_clinic_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(concat_ws(' ',
    case when exists (select 1 from public.doc_clinic_characteristics cc
                       where cc.clinic_id = p_clinic_id and cc.key = 'raio_x' and cc.value is false)
              and exists (select 1 from public.doc_equipment e
                           where e.clinic_id = p_clinic_id and e.retired_on is null and e.kind = 'raio_x_intraoral')
         then 'A unidade respondeu que não tem raio X, mas há um cadastrado: corrija a resposta em Características.' end,
    case when exists (select 1 from public.doc_clinic_characteristics cc
                       where cc.clinic_id = p_clinic_id and cc.key = 'raio_x_extraoral' and cc.value is false)
              and exists (select 1 from public.doc_equipment e
                           where e.clinic_id = p_clinic_id and e.retired_on is null and e.kind = 'raio_x_extraoral')
         then 'A unidade respondeu que não tem raio X extraoral, mas há um cadastrado: corrija a resposta em Características.' end
  ), '');
$$;

revoke execute on function public._doc_equipment_answer_conflict(uuid) from public, anon, authenticated;

-- A ciência da Série numa unidade (H10): quantas pessoas devem ler e quantas
-- estão com leitura atrasada (a régua de 15 dias da DOC4).
create or replace function public._doc_serie_reading(p_clinic_id uuid)
returns table (publicados integer, pessoas integer, atrasadas integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::integer from public.doc_norms n
      where n.retired_at is null and n.current_revision_id is not null
        and n.serie_item is not null and not n.for_patients
        and public._doc_norm_in_audience(n.id, p_clinic_id)),
    count(distinct a.user_id)::integer,
    (count(distinct a.user_id) filter (where a.atrasado))::integer
    from public._doc_norm_all_targets(array[p_clinic_id]) a
    join public.doc_norms n on n.id = a.norm_id
   where n.serie_item is not null;
$$;

revoke execute on function public._doc_serie_reading(uuid) from public, anon, authenticated;

-- Os números da equipe e dos equipamentos de uma unidade (painéis e retrato).
create or replace function public._doc_people_equipment_counts(p_clinic_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'equipe', (select jsonb_build_object(
        'total', coalesce(sum(b.total), 0),
        'em_dia', coalesce(sum(b.em_dia + b.em_renovacao), 0),
        'a_vencer', coalesce(sum(b.a_vencer), 0),
        'vencidos', coalesce(sum(b.vencido), 0),
        'pendentes', coalesce(sum(b.pendente + b.devolvido + b.em_conferencia), 0))
      from public._doc_people_by_type(p_clinic_id) b),
    'equipamentos', (select jsonb_build_object(
        'total', coalesce(sum(b.total), 0),
        'em_dia', coalesce(sum(b.em_dia + b.em_renovacao), 0),
        'a_vencer', coalesce(sum(b.a_vencer), 0),
        'vencidos', coalesce(sum(b.vencido), 0),
        'pendentes', coalesce(sum(b.pendente + b.devolvido + b.em_conferencia + b.sem_cadastro), 0),
        'sem_cadastro', coalesce(sum(b.sem_cadastro), 0))
      from public._doc_equipment_by_type(p_clinic_id) b),
    'cadastrados', (select count(*) from public.doc_equipment e
                     where e.clinic_id = p_clinic_id and e.retired_on is null),
    'equipe_conta', public._doc_people_counting(),
    'equipamentos_conta', public._doc_equipment_counting());
$$;

revoke execute on function public._doc_people_equipment_counts(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3) O CHECKLIST E O RETRATO
-- -----------------------------------------------------------------------------
-- Recriada a partir da 5007: a SAN-04 pela leitura (H10) e a quarta parte,
-- as linhas de equipamento. Ao recriar, partir DESTA.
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
begin
  select c.type into v_type from public.clinics c where c.id = p_clinic_id;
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
    f.sit_final,
    case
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

-- Recriada a partir da 5007: o retrato guarda também equipe e equipamentos.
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
    (clinic_id, day, score, band, earned, possible, counts, categories, critical, computed_at, people_equipment)
  select p_clinic_id, p_day, s.score, s.band, s.earned, s.possible, s.counts, s.categories, s.critical, now(),
         public._doc_people_equipment_counts(p_clinic_id)
    from public._doc_score_of(v_rows) s
  on conflict (clinic_id, day) do update
    set score = excluded.score, band = excluded.band, earned = excluded.earned,
        possible = excluded.possible, counts = excluded.counts,
        categories = excluded.categories, critical = excluded.critical,
        computed_at = excluded.computed_at, people_equipment = excluded.people_equipment;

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
-- 4) O CADASTRO DE EQUIPAMENTOS (portas)
-- -----------------------------------------------------------------------------
create or replace function public._doc_can_manage_equipment(p_user uuid, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and public._doc_user_can(p_user, 'acao.documentos.equipamentos', p_clinic_id);
$$;

revoke execute on function public._doc_can_manage_equipment(uuid, uuid) from public, anon, authenticated;

create or replace function public._doc_can_open_equipment(p_user uuid, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and (
    public._doc_user_can(p_user, 'modulo.documentos', p_clinic_id)
    or public._doc_user_can(p_user, 'acao.documentos.equipamentos', p_clinic_id));
$$;

revoke execute on function public._doc_can_open_equipment(uuid, uuid) from public, anon, authenticated;

-- Cria (p_id nulo) ou altera. A unidade não muda aqui (é a mudança de
-- unidade); o "que é" não muda depois que há documento.
create or replace function public.doc_equipment_save(
  p_id uuid,
  p_clinic_id uuid,
  p_kind text,
  p_name text,
  p_brand text,
  p_model text,
  p_serial text,
  p_anvisa text,
  p_room text,
  p_fixed_asset_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_eq public.doc_equipment;
  v_clinic uuid;
  v_id uuid;
  v_clinic_type public.clinic_type;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_id is not null then
    select * into v_eq from public.doc_equipment where id = p_id for update;
    if v_eq.id is null then
      raise exception 'NOT_FOUND';
    end if;
    v_clinic := v_eq.clinic_id;
  else
    v_clinic := p_clinic_id;
  end if;
  select type into v_clinic_type from public.clinics where id = v_clinic;
  if v_clinic_type is null then
    raise exception 'NOT_FOUND';
  end if;
  if not public._doc_can_manage_equipment(v_uid, v_clinic) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_kind is null or p_kind not in ('autoclave', 'incubadora', 'raio_x_intraoral', 'raio_x_extraoral',
                                       'avental', 'compressor', 'outro') then
    raise exception 'BAD_KIND';
  end if;
  if length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'NAME_REQUIRED';
  end if;
  if p_fixed_asset_id is not null then
    if not public.can_see_clinic_finance(v_clinic) then
      raise exception 'FINANCE_REQUIRED';
    end if;
    if not exists (select 1 from public.fixed_assets a where a.id = p_fixed_asset_id and a.clinic_id = v_clinic) then
      raise exception 'ASSET_OTHER_CLINIC';
    end if;
  end if;

  if v_eq.id is null then
    insert into public.doc_equipment
      (clinic_id, kind, name, brand, model, serial_number, anvisa_registration, room, fixed_asset_id,
       created_by, updated_by)
    values (v_clinic, p_kind, btrim(p_name), nullif(btrim(p_brand), ''), nullif(btrim(p_model), ''),
            nullif(btrim(p_serial), ''), nullif(btrim(p_anvisa), ''), nullif(btrim(p_room), ''),
            p_fixed_asset_id, v_uid, v_uid)
    returning id into v_id;
    return v_id;
  end if;

  if p_kind <> v_eq.kind and exists (select 1 from public.doc_documents d where d.equipment_id = v_eq.id) then
    raise exception 'KIND_LOCKED';
  end if;
  update public.doc_equipment
     set kind = p_kind, name = btrim(p_name),
         brand = nullif(btrim(p_brand), ''), model = nullif(btrim(p_model), ''),
         serial_number = nullif(btrim(p_serial), ''), anvisa_registration = nullif(btrim(p_anvisa), ''),
         room = nullif(btrim(p_room), ''),
         -- Quem não vê o Financeiro não mexe na ligação com o bem.
         fixed_asset_id = case when public.can_see_clinic_finance(v_clinic) then p_fixed_asset_id
                               else fixed_asset_id end,
         updated_at = now(), updated_by = v_uid
   where id = v_eq.id;
  return v_eq.id;
end;
$$;

revoke execute on function public.doc_equipment_save(uuid, uuid, text, text, text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.doc_equipment_save(uuid, uuid, text, text, text, text, text, text, text, uuid) to authenticated;

-- Baixa (nunca apaga): sai do checklist; os laudos ficam no histórico.
create or replace function public.doc_equipment_retire(p_id uuid, p_on date, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_eq public.doc_equipment;
begin
  select * into v_eq from public.doc_equipment where id = p_id for update;
  if v_eq.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if not public._doc_can_manage_equipment(v_uid, v_eq.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_eq.retired_on is not null then
    raise exception 'ALREADY_RETIRED';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;
  if p_on is not null and p_on > public.today_br() then
    raise exception 'DATE_IN_FUTURE';
  end if;
  update public.doc_equipment
     set retired_on = coalesce(p_on, public.today_br()), retired_reason = btrim(p_reason),
         retired_by = v_uid, updated_at = now(), updated_by = v_uid
   where id = v_eq.id;
end;
$$;

revoke execute on function public.doc_equipment_retire(uuid, date, text) from public, anon, authenticated;
grant execute on function public.doc_equipment_retire(uuid, date, text) to authenticated;

-- Desfaz uma baixa feita por engano.
create or replace function public.doc_equipment_reactivate(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_eq public.doc_equipment;
begin
  select * into v_eq from public.doc_equipment where id = p_id for update;
  if v_eq.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if not public._doc_can_manage_equipment(v_uid, v_eq.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_eq.retired_on is null then
    raise exception 'NOT_RETIRED';
  end if;
  update public.doc_equipment
     set retired_on = null, retired_reason = null, retired_by = null,
         updated_at = now(), updated_by = v_uid
   where id = v_eq.id;
end;
$$;

revoke execute on function public.doc_equipment_reactivate(uuid) from public, anon, authenticated;
grant execute on function public.doc_equipment_reactivate(uuid) to authenticated;

-- Mudança de unidade (I6): exige poder cadastrar nas DUAS; os documentos vão
-- junto (os arquivos antigos continuam no lugar; o caminho guarda o
-- documento, e a leitura segue o documento).
create or replace function public.doc_equipment_move(p_id uuid, p_to_clinic_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_eq public.doc_equipment;
begin
  select * into v_eq from public.doc_equipment where id = p_id for update;
  if v_eq.id is null or not exists (select 1 from public.clinics where id = p_to_clinic_id) then
    raise exception 'NOT_FOUND';
  end if;
  if not public._doc_can_manage_equipment(v_uid, v_eq.clinic_id)
     or not public._doc_can_manage_equipment(v_uid, p_to_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_to_clinic_id = v_eq.clinic_id then
    raise exception 'SAME_CLINIC';
  end if;
  if v_eq.retired_on is not null then
    raise exception 'ALREADY_RETIRED';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;

  insert into public.doc_equipment_moves (equipment_id, from_clinic_id, to_clinic_id, reason, moved_by)
  values (v_eq.id, v_eq.clinic_id, p_to_clinic_id, btrim(p_reason), v_uid);
  update public.doc_equipment
     set clinic_id = p_to_clinic_id, updated_at = now(), updated_by = v_uid
   where id = v_eq.id;
  update public.doc_documents set clinic_id = p_to_clinic_id where equipment_id = v_eq.id;
  update public.doc_renewals rn set clinic_id = p_to_clinic_id
    from public.doc_documents d
   where d.id = rn.document_id and d.equipment_id = v_eq.id and rn.status = 'aberto';
end;
$$;

revoke execute on function public.doc_equipment_move(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.doc_equipment_move(uuid, uuid, text) to authenticated;

-- A lista: de uma unidade, ou (unidade nula) de toda a rede que a pessoa vê
-- no painel da rede — é a planilha do inventário.
create or replace function public.doc_equipment_list(p_clinic_id uuid, p_include_retired boolean default false)
returns table (
  equipment_id uuid,
  equipment_code text,
  clinic_id uuid,
  clinic_name text,
  kind text,
  name text,
  brand text,
  model text,
  serial_number text,
  anvisa_registration text,
  room text,
  fixed_asset_code text,
  retired_on date,
  retired_reason text,
  total integer,
  em_dia integer,
  a_vencer integer,
  vencido integer,
  pendente integer,
  pior text,
  proxima date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ids uuid[];
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_clinic_id is null then
    if not public.doc_can('acao.documentos.painel_rede', null) then
      raise exception 'NOT_ALLOWED';
    end if;
    v_ids := public._doc_network_scope(null);
  else
    if not public._doc_can_open_equipment(v_uid, p_clinic_id) then
      raise exception 'NOT_ALLOWED';
    end if;
    v_ids := array[p_clinic_id];
  end if;

  return query
  with r as (
    select x.equipment_id, x.situacao, x.valid_until
      from public._doc_equipment_rows(v_ids) x
     where public.doc_can_see_secrecy(x.secrecy, x.clinic_id)
  ),
  c as (
    select r.equipment_id,
           count(*)::integer as total,
           count(*) filter (where r.situacao in ('em_dia', 'em_renovacao'))::integer as em_dia,
           count(*) filter (where r.situacao = 'a_vencer')::integer as a_vencer,
           count(*) filter (where r.situacao = 'vencido')::integer as vencido,
           count(*) filter (where r.situacao in ('pendente', 'devolvido', 'em_conferencia'))::integer as pendente,
           min(r.valid_until) as proxima
      from r
     group by r.equipment_id
  )
  select e.id, e.code, e.clinic_id, cl.name, e.kind, e.name, e.brand, e.model, e.serial_number,
         e.anvisa_registration, e.room,
         case when public.can_see_clinic_finance(e.clinic_id) then fa.code end,
         e.retired_on, e.retired_reason,
         coalesce(c.total, 0), coalesce(c.em_dia, 0), coalesce(c.a_vencer, 0),
         coalesce(c.vencido, 0), coalesce(c.pendente, 0),
         case
           when e.retired_on is not null then 'baixado'
           when coalesce(c.vencido, 0) > 0 then 'vencido'
           when coalesce(c.pendente, 0) > 0 then 'pendente'
           when coalesce(c.a_vencer, 0) > 0 then 'a_vencer'
           when coalesce(c.total, 0) = 0 then 'sem_exigencia'
           else 'em_dia'
         end,
         c.proxima
    from public.doc_equipment e
    join public.clinics cl on cl.id = e.clinic_id
    left join c on c.equipment_id = e.id
    left join public.fixed_assets fa on fa.id = e.fixed_asset_id
   where e.clinic_id = any (v_ids)
     and (coalesce(p_include_retired, false) or e.retired_on is null)
   order by cl.name, e.retired_on nulls first, e.kind, e.name;
end;
$$;

revoke execute on function public.doc_equipment_list(uuid, boolean) from public, anon, authenticated;
grant execute on function public.doc_equipment_list(uuid, boolean) to authenticated;

-- A ficha de um equipamento, pelo código.
create or replace function public.doc_equipment_card(p_code text)
returns table (
  equipment_id uuid,
  equipment_code text,
  clinic_id uuid,
  clinic_name text,
  kind text,
  name text,
  brand text,
  model text,
  serial_number text,
  anvisa_registration text,
  room text,
  fixed_asset_id uuid,
  fixed_asset_code text,
  retired_on date,
  retired_reason text,
  can_manage boolean,
  can_see_finance boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_eq public.doc_equipment;
begin
  select * into v_eq from public.doc_equipment where code = upper(btrim(p_code));
  if v_eq.id is null or not public._doc_can_open_equipment(v_uid, v_eq.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select v_eq.id, v_eq.code, v_eq.clinic_id, cl.name, v_eq.kind, v_eq.name, v_eq.brand, v_eq.model,
         v_eq.serial_number, v_eq.anvisa_registration, v_eq.room,
         case when public.can_see_clinic_finance(v_eq.clinic_id) then v_eq.fixed_asset_id end,
         case when public.can_see_clinic_finance(v_eq.clinic_id) then fa.code end,
         v_eq.retired_on, v_eq.retired_reason,
         public._doc_can_manage_equipment(v_uid, v_eq.clinic_id),
         public.can_see_clinic_finance(v_eq.clinic_id)
    from public.clinics cl
    left join public.fixed_assets fa on fa.id = v_eq.fixed_asset_id
   where cl.id = v_eq.clinic_id;
end;
$$;

revoke execute on function public.doc_equipment_card(text) from public, anon, authenticated;
grant execute on function public.doc_equipment_card(text) to authenticated;

-- Os documentos de um equipamento: em uso, o que ele deve; baixado, o que
-- ficou no histórico.
create or replace function public.doc_equipment_items(p_equipment_id uuid)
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
  v_eq public.doc_equipment;
begin
  select * into v_eq from public.doc_equipment where id = p_equipment_id;
  if v_eq.id is null or not public._doc_can_open_equipment(v_uid, v_eq.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  with x as (
    select r.type_id, r.situacao, r.document_id, r.document_code, r.version_no, r.version_id, r.has_file,
           r.number, r.issued_on, r.valid_until, r.review_version_id, r.review_state, r.review_note,
           r.review_has_file
      from public._doc_equipment_rows(null, v_eq.id) r
    union all
    -- Baixado (ou tipo que deixou de valer): o documento fica no histórico.
    select d.type_id, 'historico'::text, d.id, d.code, cur.version_no, cur.id, cur.file_path is not null,
           cur.number, cur.issued_on, cur.valid_until, null::uuid, null::text, null::text, null::boolean
      from public.doc_documents d
      left join public.doc_versions cur on cur.id = d.current_version_id
     where d.equipment_id = v_eq.id
       and not exists (select 1 from public._doc_equipment_rows(null, v_eq.id) r2 where r2.type_id = d.type_id)
  )
  select t.id, t.code, t.name, t.criticality, t.secrecy, t.validity_kind,
         (select rr.validity_days from public._doc_rule_for(t.id, v_eq.clinic_id) rr),
         t.requires_file, t.how_to, x.situacao,
         x.document_id, x.document_code, x.version_no, x.version_id, x.has_file, x.number,
         x.issued_on, x.valid_until,
         case when x.valid_until is null then null else x.valid_until - public.today_br() end,
         x.review_version_id, x.review_state, x.review_note, x.review_has_file,
         (x.situacao <> 'historico' and v_eq.retired_on is null
          and public.doc_can_send(t.id, v_eq.clinic_id)),
         (x.review_state = 'em_conferencia' and x.document_id is not null
          and public._doc_can_review_doc(v_uid, x.document_id))
    from x
    join public.doc_types t on t.id = x.type_id
   where public.doc_can_see_secrecy(t.secrecy, v_eq.clinic_id)
   order by (x.situacao = 'historico'), t.criticality desc, t.code;
end;
$$;

revoke execute on function public.doc_equipment_items(uuid) from public, anon, authenticated;
grant execute on function public.doc_equipment_items(uuid) to authenticated;

-- O histórico de unidade de um equipamento.
create or replace function public.doc_equipment_history(p_equipment_id uuid)
returns table (moved_at timestamptz, from_clinic text, to_clinic text, reason text, moved_by text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_clinic uuid;
begin
  select clinic_id into v_clinic from public.doc_equipment where id = p_equipment_id;
  if v_clinic is null or not public._doc_can_open_equipment(v_uid, v_clinic) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select m.moved_at, cf.name, ct.name, m.reason, p.full_name
    from public.doc_equipment_moves m
    join public.clinics cf on cf.id = m.from_clinic_id
    join public.clinics ct on ct.id = m.to_clinic_id
    left join public.profiles p on p.id = m.moved_by
   where m.equipment_id = p_equipment_id
   order by m.moved_at desc;
end;
$$;

revoke execute on function public.doc_equipment_history(uuid) from public, anon, authenticated;
grant execute on function public.doc_equipment_history(uuid) to authenticated;

-- Passo 1 do envio de um laudo: garante o documento do equipamento. Quem
-- envia é quem já envia os documentos da unidade (a mesma permissão).
create or replace function public.doc_equipment_prepare_upload(p_equipment_id uuid, p_type_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_eq public.doc_equipment;
  v_type public.doc_types;
  v_doc uuid;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_eq from public.doc_equipment where id = p_equipment_id;
  select * into v_type from public.doc_types where id = p_type_id;
  if v_eq.id is null or v_type.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if not public.doc_can_send(p_type_id, v_eq.clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_eq.retired_on is not null then
    raise exception 'ALREADY_RETIRED';
  end if;
  if not v_type.active then
    raise exception 'TYPE_INACTIVE';
  end if;
  if not exists (select 1 from public._doc_equipment_rows(null, v_eq.id) r where r.type_id = p_type_id) then
    raise exception 'TYPE_NOT_FOR_EQUIPMENT';
  end if;

  select id into v_doc from public.doc_documents where type_id = p_type_id and equipment_id = v_eq.id;
  if v_doc is null then
    insert into public.doc_documents (clinic_id, type_id, subject_key, equipment_id, created_by)
    values (v_eq.clinic_id, p_type_id, 'equipment:' || v_eq.id, v_eq.id, v_uid)
    on conflict (type_id, equipment_id) where equipment_id is not null do nothing
    returning id into v_doc;
    if v_doc is null then
      select id into v_doc from public.doc_documents where type_id = p_type_id and equipment_id = v_eq.id;
    else
      insert into public.doc_events (clinic_id, type_id, document_id, kind, actor)
      values (v_eq.clinic_id, p_type_id, v_doc, 'criado', v_uid);
    end if;
  end if;
  return v_doc;
end;
$$;

revoke execute on function public.doc_equipment_prepare_upload(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_equipment_prepare_upload(uuid, uuid) to authenticated;

-- "Vale para qual equipamento" de um tipo (vazio = todo equipamento).
create or replace function public.doc_set_type_equipment(p_type_id uuid, p_kinds text[])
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
  if v_kind <> 'equipamento' then
    raise exception 'NOT_AN_EQUIPMENT_TYPE';
  end if;
  if not (coalesce(p_kinds, '{}') <@ array['autoclave', 'incubadora', 'raio_x_intraoral', 'raio_x_extraoral',
                                            'avental', 'compressor', 'outro']::text[]) then
    raise exception 'BAD_KIND';
  end if;
  update public.doc_types
     set equipment_kinds = case when cardinality(coalesce(p_kinds, '{}')) = 0 then null else p_kinds end,
         updated_at = now(), updated_by = v_uid
   where id = p_type_id;
end;
$$;

revoke execute on function public.doc_set_type_equipment(uuid, text[]) from public, anon, authenticated;
grant execute on function public.doc_set_type_equipment(uuid, text[]) to authenticated;

-- I4: a data em que os equipamentos passam a contar na nota.
create or replace function public.doc_save_equipment_settings(p_count_from date)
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
     set equipment_count_from = p_count_from, updated_at = now(), updated_by = v_uid
   where id;
end;
$$;

revoke execute on function public.doc_save_equipment_settings(date) from public, anon, authenticated;
grant execute on function public.doc_save_equipment_settings(date) to authenticated;

-- Recriada a partir da 5007: a data dos equipamentos (I4).
drop function if exists public.doc_settings_get();
create or replace function public.doc_settings_get()
returns table (people_count_from date, people_self_service boolean, people_counting boolean,
               equipment_count_from date, equipment_counting boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select st.people_count_from, st.people_self_service, public._doc_people_counting(),
         st.equipment_count_from, public._doc_equipment_counting()
    from public.doc_settings st
   where (select auth.uid()) is not null;
$$;

revoke execute on function public.doc_settings_get() from public, anon, authenticated;
grant execute on function public.doc_settings_get() to authenticated;

-- -----------------------------------------------------------------------------
-- 5) PAINÉIS
-- -----------------------------------------------------------------------------
-- O cartão "Equipamentos" do painel da unidade: a contagem por tipo.
create or replace function public.doc_equipment_summary(p_clinic_id uuid)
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
  sem_cadastro integer,
  faltam text,
  pior text,
  counting boolean,
  can_manage boolean,
  conflito text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.doc_can('modulo.documentos', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select b.type_id, b.type_code, b.total, b.em_dia, b.a_vencer, b.em_renovacao, b.em_conferencia,
         b.devolvido, b.pendente, b.vencido, b.sem_cadastro, b.faltam, b.pior,
         public._doc_equipment_counting(),
         public._doc_can_manage_equipment(v_uid, p_clinic_id),
         public._doc_equipment_answer_conflict(p_clinic_id)
    from public._doc_equipment_by_type(p_clinic_id) b;
end;
$$;

revoke execute on function public.doc_equipment_summary(uuid) from public, anon, authenticated;
grant execute on function public.doc_equipment_summary(uuid) to authenticated;

-- O painel da rede: equipe e equipamentos por unidade, só números.
create or replace function public.doc_network_people_equipment(p_clinic_ids uuid[] default null)
returns table (clinic_id uuid, clinic_name text, counts jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.doc_can('acao.documentos.painel_rede', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select c.id, c.name, public._doc_people_equipment_counts(c.id)
    from public.clinics c
   where c.id = any (public._doc_network_scope(p_clinic_ids))
     and c.is_active
   order by c.name;
end;
$$;

revoke execute on function public.doc_network_people_equipment(uuid[]) from public, anon, authenticated;
grant execute on function public.doc_network_people_equipment(uuid[]) to authenticated;

-- -----------------------------------------------------------------------------
-- 6) COMPROVANTE DE CIÊNCIA DA SÉRIE (I7)
-- -----------------------------------------------------------------------------
-- Uma unidade inteira (quem vê o módulo ali) ou uma pessoa (a própria, quem
-- vê ou cuida dos documentos da equipe dela). Leitura não é dado de saúde:
-- nome, função e datas.
create or replace function public.doc_serie_reads(p_clinic_id uuid, p_staff_id uuid default null)
returns table (
  user_id uuid,
  full_name text,
  role text,
  norm_code text,
  norm_title text,
  serie_item smallint,
  rev_no integer,
  since date,
  has_read boolean,
  read_at timestamptz,
  atrasado boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_staff public.staff_members;
  v_ids uuid[];
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_staff_id is null then
    if p_clinic_id is null or not public.doc_can('modulo.documentos', p_clinic_id) then
      raise exception 'NOT_ALLOWED';
    end if;
    v_ids := array[p_clinic_id];
  else
    select * into v_staff from public.staff_members where id = p_staff_id;
    if v_staff.id is null then
      raise exception 'NOT_FOUND';
    end if;
    if not (public._doc_is_self(v_uid, p_staff_id)
            or public._doc_user_can_person(v_uid, 'acao.documentos.pessoas_ver', p_staff_id)
            or public._doc_user_can_person(v_uid, 'acao.documentos.pessoas_enviar', p_staff_id)
            or public._doc_is_admin(v_uid)) then
      raise exception 'NOT_ALLOWED';
    end if;
    if v_staff.user_id is null then
      return;
    end if;
    v_ids := array(select public._doc_person_units(p_staff_id));
  end if;

  return query
  with t as (
    select a.norm_id, a.user_id, min(a.since) as since, bool_and(a.has_read) as has_read,
           bool_or(a.atrasado) as atrasado,
           min(a.clinic_id::text)::uuid as clinic_id
      from public._doc_norm_all_targets(v_ids) a
      join public.doc_norms n on n.id = a.norm_id
     where n.serie_item is not null
       and (p_staff_id is null or a.user_id = v_staff.user_id)
     group by a.norm_id, a.user_id
  )
  select t.user_id, p.full_name, public._doc_norm_role_in(t.user_id, t.clinic_id)::text,
         n.own_code, n.title, n.serie_item, rv.rev_no, t.since, t.has_read,
         case when t.has_read then
           (select max(r.read_at) from public.doc_norm_reads r
             where r.user_id = t.user_id and r.norm_id = n.id) end,
         t.atrasado
    from t
    join public.doc_norms n on n.id = t.norm_id
    join public.doc_norm_revisions rv on rv.id = n.current_revision_id
    join public.profiles p on p.id = t.user_id
   order by p.full_name, n.serie_item, n.own_code;
end;
$$;

revoke execute on function public.doc_serie_reads(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_serie_reads(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) O DOSSIÊ: a relação da equipe e os laudos por equipamento (H13, I8)
-- -----------------------------------------------------------------------------
-- Documento de nível Pessoal só sai quando quem gera marca e pode vê-lo.
create or replace function public.doc_dossier_people(p_clinic_id uuid, p_body text, p_include_personal boolean)
returns table (
  staff_code text,
  staff_name text,
  category text,
  type_code text,
  type_name text,
  secrecy text,
  situacao text,
  number text,
  valid_until date,
  visible boolean,
  document_code text,
  file_path text,
  file_name text,
  file_mime text,
  file_size bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.doc_can('modulo.documentos', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_body is null or p_body not in ('vigilancia', 'cro', 'bombeiros', 'trabalho', 'prefeitura') then
    raise exception 'BAD_BODY';
  end if;
  return query
  with r as (
    select x.*, s.code as s_code, s.full_name as s_name,
           public._doc_user_sees_person(v_uid, x.staff_member_id, x.secrecy) as vis
      from public._doc_people_rows(array[p_clinic_id]) x
      join public.doc_types t on t.id = x.type_id
      join public.staff_members s on s.id = x.staff_member_id
     where p_body = any (t.inspected_by)
       and (x.secrecy <> 'pessoal' or coalesce(p_include_personal, false))
  )
  select r.s_code, r.s_name, public._doc_person_category(r.staff_member_id),
         r.type_code, r.type_name, r.secrecy, r.situacao,
         case when r.vis then r.number end, r.valid_until, r.vis, r.document_code,
         case when r.vis then v.file_path end,
         case when r.vis then v.file_name end,
         case when r.vis then v.file_mime end,
         case when r.vis then v.file_size end
    from r
    left join public.doc_versions v on v.id = r.version_id
   order by r.s_name, r.type_code;
end;
$$;

revoke execute on function public.doc_dossier_people(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.doc_dossier_people(uuid, text, boolean) to authenticated;

create or replace function public.doc_dossier_equipment(p_clinic_id uuid, p_body text)
returns table (
  equipment_code text,
  equipment_name text,
  equipment_kind text,
  room text,
  serial_number text,
  type_code text,
  type_name text,
  situacao text,
  number text,
  issued_on date,
  valid_until date,
  visible boolean,
  document_code text,
  file_path text,
  file_name text,
  file_mime text,
  file_size bigint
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
  if p_body is null or p_body not in ('vigilancia', 'cro', 'bombeiros', 'trabalho', 'prefeitura') then
    raise exception 'BAD_BODY';
  end if;
  return query
  with r as (
    select x.*, e.room as e_room, e.serial_number as e_serial,
           public.doc_can_see_secrecy(x.secrecy, x.clinic_id) as vis
      from public._doc_equipment_rows(array[p_clinic_id]) x
      join public.doc_types t on t.id = x.type_id
      join public.doc_equipment e on e.id = x.equipment_id
     where p_body = any (t.inspected_by)
  )
  select r.equipment_code, r.equipment_name, r.equipment_kind, r.e_room, r.e_serial,
         r.type_code, r.type_name, r.situacao,
         case when r.vis then r.number end, r.issued_on, r.valid_until, r.vis, r.document_code,
         case when r.vis then v.file_path end,
         case when r.vis then v.file_name end,
         case when r.vis then v.file_mime end,
         case when r.vis then v.file_size end
    from r
    left join public.doc_versions v on v.id = r.version_id
   order by r.equipment_kind, r.equipment_code, r.type_code;
end;
$$;

revoke execute on function public.doc_dossier_equipment(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_dossier_equipment(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 8) CONFERIR (o aviso de devolvida cita o equipamento) E A FILA
-- -----------------------------------------------------------------------------
-- Recriada a partir da 5007: o aviso de devolvida diz de qual equipamento é.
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
  v_eq text;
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
    select e.code || ' ' || e.name into v_eq from public.doc_equipment e where e.id = v_doc.equipment_id;
    perform public._doc_notify(
      'devolvida:' || v_v.id, 'devolvida', v_doc.clinic_id, v_doc.type_id,
      public._doc_unit_recipients(v_doc.clinic_id, v_doc.type_id,
        array['unit_manager']::public.user_role[], array[v_v.created_by]),
      'Documento devolvido pela franqueadora',
      v_type.name || coalesce(' — ' || v_eq, '') || ' (' || v_unit || '), versão ' || v_v.version_no || ': ' || btrim(p_note),
      '/documentos/' || v_doc.code);
  end if;
end;
$$;

revoke execute on function public.doc_review_version(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.doc_review_version(uuid, boolean, text) to authenticated;

-- Recriada a partir da 5007: a fila mostra o equipamento do laudo.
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
  staff_name text,
  equipment_code text,
  equipment_name text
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
         s.code, s.full_name, e.code, e.name
    from public.doc_versions v
    join public.doc_documents d on d.id = v.document_id
    join public.doc_types t on t.id = d.type_id
    join public.clinics c on c.id = d.clinic_id
    left join public.profiles p on p.id = v.created_by
    left join public.staff_members s on s.id = d.staff_member_id
    left join public.doc_equipment e on e.id = d.equipment_id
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
-- 9) AVISOS
-- -----------------------------------------------------------------------------
create or replace function public._doc_equipment_daily(p_today date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoje date := coalesce(p_today, public.today_br());
  v_r record;
  v_c record;
  v_marco integer;
  v_min integer;
  v_roles public.user_role[];
  v_avisos integer := 0;
  v_tipo uuid;
begin
  -- Laudo a vencer (um aviso por marco) e vencido, como os da unidade.
  for v_r in
    select r.*, c.name as clinic_name
      from public._doc_equipment_rows(null) r
      join public.clinics c on c.id = r.clinic_id and c.is_active
     where r.document_id is not null and r.valid_until is not null
       and r.situacao in ('a_vencer', 'vencido')
  loop
    begin
      if v_r.situacao = 'a_vencer' then
        select min(x) into v_marco from unnest(v_r.alert_days) x where v_r.valid_until - v_hoje <= x;
        select min(x) into v_min from unnest(v_r.alert_days) x;
        continue when v_marco is null;
        v_roles := case when v_marco = v_min
                        then array['unit_manager', 'franchisee']::public.user_role[]
                        else array['unit_manager']::public.user_role[] end;
        v_avisos := v_avisos + public._doc_notify(
          'equip-marco:' || v_r.document_id || ':' || v_r.valid_until || ':' || v_marco,
          'a_vencer', v_r.clinic_id, v_r.type_id,
          public._doc_unit_recipients(v_r.clinic_id, v_r.type_id, v_roles),
          'Laudo de equipamento vence em ' || (v_r.valid_until - v_hoje) || ' dias',
          v_r.type_name || ' — ' || v_r.equipment_code || ' ' || v_r.equipment_name || ' (' || v_r.clinic_name ||
            ') vence em ' || to_char(v_r.valid_until, 'DD/MM/YYYY') || '.',
          '/documentos/equipamentos/' || v_r.equipment_code);
      else
        v_avisos := v_avisos + public._doc_notify(
          'equip-vencido:' || v_r.document_id || ':' || v_r.valid_until,
          'vencido', v_r.clinic_id, v_r.type_id,
          public._doc_unit_recipients(v_r.clinic_id, v_r.type_id,
            array['unit_manager', 'franchisee']::public.user_role[],
            case when v_r.criticality = 5 then public._doc_conferers(v_r.clinic_id) else '{}'::uuid[] end),
          case when v_r.criticality = 5 then 'Laudo que impede funcionar venceu' else 'Laudo de equipamento venceu' end,
          v_r.type_name || ' — ' || v_r.equipment_code || ' ' || v_r.equipment_name || ' (' || v_r.clinic_name ||
            ') venceu em ' || to_char(v_r.valid_until, 'DD/MM/YYYY') || '.',
          '/documentos/equipamentos/' || v_r.equipment_code);
      end if;
    exception when others then
      raise warning '_doc_equipment_daily documento %: %', v_r.document_id, sqlerrm;
    end;
  end loop;

  -- I9: raio X declarado e não cadastrado: um aviso por semana ao Gerente.
  select id into v_tipo from public.doc_types where code = 'RAD-01';
  for v_c in select c.id, c.name from public.clinics c where c.is_active loop
    begin
      if exists (select 1 from public._doc_equipment_missing(v_c.id) m
                  where m.kind in ('raio_x_intraoral', 'raio_x_extraoral')) then
        v_avisos := v_avisos + public._doc_notify(
          'equip-sem-cadastro:' || v_c.id || ':' || to_char(v_hoje, 'IYYY-IW'),
          'pendente', v_c.id, v_tipo,
          public._doc_unit_recipients(v_c.id, v_tipo, array['unit_manager']::public.user_role[]),
          'Cadastre o raio X da unidade',
          v_c.name || ' respondeu que tem raio X, mas não há raio X cadastrado. Cadastre em Documentos, Equipamentos: sem o cadastro, os laudos ficam pendentes.',
          '/documentos/equipamentos?unidade=' || v_c.id);
      end if;
    exception when others then
      raise warning '_doc_equipment_daily raio X %: %', v_c.id, sqlerrm;
    end;
  end loop;

  return v_avisos;
end;
$$;

revoke execute on function public._doc_equipment_daily(date) from public, anon, authenticated;

-- A rotina diária, recriada a partir da 5007: ganha a passada dos
-- equipamentos no fim. Ao recriar, partir DESTA.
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

  return jsonb_build_object('avisos', v_avisos, 'erros', v_erros, 'dia', v_hoje, 'fotos', v_fotos);
end;
$$;


revoke execute on function public.doc_daily_run(date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 10) O CATÁLOGO: dois tipos novos (I3)
-- -----------------------------------------------------------------------------
insert into public.doc_types
  (code, name, category_id, family, owner_kind, validity_kind, validity_days, criticality, requires_file,
   secrecy, legal_basis, how_to, certainty, is_proposal, equipment_kinds, inspected_by)
select v.code, v.name, c.id, 'comprovante', 'equipamento', v.validity_kind, v.validity_days, 1, true,
       'equipe', v.legal_basis, v.how_to, 'A', true, v.kinds, '{vigilancia}'::text[]
  from (values
    ('EQP-01', 'Manual e nota fiscal do equipamento', 'sem_validade', null::integer,
     'Boa prática (levantamento de 08/12/2026); RDC 63/2011 (manutenção conforme o fabricante)',
     'Guarde o manual do fabricante e a nota fiscal de compra de cada equipamento. Servem para a manutenção, a garantia e a fiscalização.',
     null::text[]),
    ('EQP-02', 'Manutenção do compressor', 'prazo_padrao', 365,
     'Boa prática; NR-13 quando o vaso de pressão se enquadra (confirmar com o responsável técnico)',
     'Laudo ou ordem de serviço da manutenção preventiva do compressor (drenagem, filtros, válvula de segurança).',
     '{compressor}'::text[])
  ) as v(code, name, validity_kind, validity_days, legal_basis, how_to, kinds)
  join public.doc_categories c on c.key = 'sanitario'
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 11) PERMISSÃO NOVA (D2: nasce sem papel)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles) values
  ('acao.documentos.equipamentos', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 12) AUDITORIA (0288): as duas tabelas novas
-- -----------------------------------------------------------------------------
select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from information_schema.tables
    where table_schema = 'public' and table_name in ('doc_equipment', 'doc_equipment_moves')) as tabelas_novas,
  (select count(*) from public.doc_types where owner_kind = 'equipamento' and equipment_kinds is not null) as tipos_com_equipamento,
  (select count(*) from public.doc_types where code in ('EQP-01', 'EQP-02')) as tipos_novos,
  (select owner_kind from public.doc_types where code = 'SAN-04') as dono_da_san04,
  (select count(*) from public.permission_defaults where capability = 'acao.documentos.equipamentos') as permissao,
  (select equipment_count_from is null from public.doc_settings) as em_implantacao,
  has_function_privilege('anon', 'public.doc_equipment_list(uuid, boolean)', 'execute') as lista_sem_login;
