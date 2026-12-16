-- =============================================================================
-- 5004 — DOCUMENTOS (DOC4a): POPs e orientações — escrever, aprovar, publicar,
-- ler e revisar
-- -----------------------------------------------------------------------------
-- Plano aprovado pelo dono em 16/12/2026: docs/documentos/DOC4-PLANO.md
-- (G1 a G12). Esta é a primeira parte (G12); a segunda (5005) traz a adoção
-- pela unidade, a ligação com a Série no checklist, a pergunta de verificação
-- e a leitura nos painéis.
--
-- O que nasce aqui:
--   * os TIPOS normativos (POP, plano, protocolo, manifesto, regimento,
--     cartilha, orientação ao paciente, manual) — fora do checklist da
--     unidade: normativo não se "entrega", se publica e se lê;
--   * o NORMATIVO (código DOC-000123 do módulo + código próprio
--     POP-ESTER-001), as REVISÕES numeradas, o PÚBLICO (uma regra: funções +
--     lugares, nunca uma lista de nomes) e a CONFIRMAÇÃO DE LEITURA;
--   * a aprovação: quem escreveu não aprova (G2), revisor opcional;
--   * os avisos de leitura (publicado, 10 dias, 15 dias + Gerente: G6) e de
--     revisão periódica (60 e 30 dias, e o vencimento: G8) na rotina diária;
--   * o pacote inicial em RASCUNHO, só com o esqueleto (G10).
--
-- ⚠️ G1: a LEITURA chega a toda a equipe (a lista "Para ler" e a biblioteca
-- do que foi publicado para a pessoa) mesmo com o módulo escondido (D2). O
-- resto do módulo continua só com o Admin Master. Nada aparece para ninguém
-- até o primeiro normativo ser publicado.
--
-- ⚠️ Toda gravação passa pelas funções `doc_norm_*`; nenhuma policy de escrita.
-- Revisão publicada é imutável; confirmação de leitura não se desfaz; a linha
-- do tempo só cresce.
--
-- Idempotente. Não apaga dado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) O TIPO NORMATIVO ganha o prefixo do código próprio
-- -----------------------------------------------------------------------------
alter table public.doc_types add column if not exists norm_prefix text
  check (norm_prefix is null or norm_prefix ~ '^[A-Z]{2,4}$');
-- Orientação ao paciente nasce marcada "para pacientes" (G11).
alter table public.doc_types add column if not exists norm_for_patients boolean not null default false;

-- Os tipos do pacote. Revisão: POP e regimento 12 meses; a Série (planos e
-- protocolos) 24, o máximo da RDC 1.002, art. 111 (G8).
insert into public.doc_types
  (code, name, category_id, family, owner_kind, validity_kind, review_months,
   criticality, requires_file, secrecy, legal_basis, how_to, norm_prefix, norm_for_patients)
select v.code, v.name, c.id, 'normativo', 'franqueadora', 'sem_validade', v.months,
       3, false, 'equipe', v.legal, v.how_to, v.prefix, v.patients
  from (values
    ('POP-01', 'POP — Procedimento Operacional Padrão', 'pops', 12, 'POP', false,
     'RDC 1.002/2025, arts. 110 a 113', 'Escreva o passo a passo como ele é feito na clínica. O responsável técnico confere.'),
    ('POP-02', 'Plano da Série de Boas Práticas', 'pops', 24, 'PLA', false,
     'RDC 1.002/2025, arts. 110, 111 e 113', 'Um dos planos exigidos na Série de Documentos de Boas Práticas.'),
    ('POP-03', 'Protocolo da Série de Boas Práticas', 'pops', 24, 'PRT', false,
     'RDC 1.002/2025, arts. 110, 111 e 113', 'Um dos protocolos exigidos na Série de Documentos de Boas Práticas.'),
    ('ORI-01', 'Manifesto cultural', 'orientacoes', 24, 'MNF', false, null, null),
    ('ORI-02', 'Regimento interno', 'orientacoes', 12, 'REG', false, null, null),
    ('ORI-03', 'Cartilha', 'orientacoes', 24, 'CAR', false, null, null),
    ('ORI-04', 'Orientação ao paciente', 'orientacoes', 24, 'ORI', true, null,
     'Publicada para pacientes: não pede confirmação de leitura; a equipe imprime e entrega.'),
    ('ORI-05', 'Manual de operação', 'orientacoes', 12, 'MAN', false, null, null)
  ) as v(code, name, cat, months, prefix, patients, legal, how_to)
  join public.doc_categories c on c.key = v.cat and c.parent_id is null
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 2) AS TABELAS
-- -----------------------------------------------------------------------------
create table if not exists public.doc_norms (
  id uuid primary key default gen_random_uuid(),
  -- O mesmo contador dos documentos: DOC-000123 nunca se repete no módulo.
  code text not null unique
    default ('DOC-' || lpad(nextval('public.doc_documents_code_seq')::text, 6, '0')),
  own_code text not null unique check (own_code ~ '^[A-Z]{2,4}-[A-Z0-9]{2,8}-[0-9]{3}$'),
  type_id uuid not null references public.doc_types (id),
  title text not null check (length(btrim(title)) between 2 and 160),
  -- Qual dos 17 itens da Série (RDC 1.002, art. 113) ele é. A ligação com o
  -- checklist chega na 5005 (G9).
  serie_item smallint check (serie_item is null or serie_item between 1 and 17),
  for_patients boolean not null default false,
  -- O público (G1, seção 3.1): funções; vazio = todas. Os lugares ficam em
  -- `doc_norm_audience_units`.
  audience_roles public.user_role[] not null default '{}',
  current_revision_id uuid,
  -- Data da última revisão (publicação ou "revisado, sem mudanças": G8).
  reviewed_on date,
  retired_at timestamptz,
  retired_by uuid references public.profiles (id) on delete set null,
  retired_reason text,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null
);

create index if not exists doc_norms_type_idx on public.doc_norms (type_id);

create table if not exists public.doc_norm_audience_units (
  id uuid primary key default gen_random_uuid(),
  norm_id uuid not null references public.doc_norms (id) on delete cascade,
  level text not null check (level in ('rede', 'estado', 'municipio', 'unidade')),
  state text check (state is null or state ~ '^[A-Z]{2}$'),
  city text,
  clinic_id uuid references public.clinics (id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  check (
    (level = 'rede' and state is null and city is null and clinic_id is null)
    or (level = 'estado' and state is not null and city is null and clinic_id is null)
    or (level = 'municipio' and state is not null and city is not null and clinic_id is null)
    or (level = 'unidade' and clinic_id is not null and state is null and city is null)
  )
);

create unique index if not exists doc_norm_audience_units_unique
  on public.doc_norm_audience_units (norm_id, level, coalesce(state, ''), public.doc_norm(city),
    coalesce(clinic_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists public.doc_norm_revisions (
  id uuid primary key default gen_random_uuid(),
  norm_id uuid not null references public.doc_norms (id),
  rev_no integer not null check (rev_no >= 1),
  status text not null default 'rascunho' check (status in (
    'rascunho', 'em_revisao', 'aguardando_aprovacao', 'publicada', 'substituida', 'descartada')),
  body_text text check (body_text is null or length(body_text) <= 100000),
  file_path text,
  file_name text,
  file_mime text,
  file_size bigint check (file_size is null or file_size > 0),
  change_note text,
  -- G5: quem publica escolhe; o padrão é exigir nova leitura.
  requires_reading boolean not null default true,
  reviewer_id uuid references public.profiles (id) on delete set null,
  submitted_by uuid references public.profiles (id) on delete set null,
  submitted_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  unique (norm_id, rev_no)
);

-- Um rascunho aberto por normativo.
create unique index if not exists doc_norm_revisions_one_open
  on public.doc_norm_revisions (norm_id) where status in ('rascunho', 'em_revisao', 'aguardando_aprovacao');

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'doc_norms_current_revision_fkey') then
    alter table public.doc_norms
      add constraint doc_norms_current_revision_fkey
      foreign key (current_revision_id) references public.doc_norm_revisions (id);
  end if;
end;
$$;

-- A confirmação de leitura: por pessoa e revisão. Só cresce.
create table if not exists public.doc_norm_reads (
  revision_id uuid not null references public.doc_norm_revisions (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  norm_id uuid not null references public.doc_norms (id),
  read_at timestamptz not null default now(),
  primary key (revision_id, user_id)
);

create index if not exists doc_norm_reads_user_idx on public.doc_norm_reads (user_id, norm_id);

create table if not exists public.doc_norm_events (
  id uuid primary key default gen_random_uuid(),
  norm_id uuid not null references public.doc_norms (id),
  revision_id uuid references public.doc_norm_revisions (id),
  kind text not null check (kind in (
    'criado', 'enviado_revisao', 'enviado_aprovacao', 'devolvido', 'publicado',
    'revisado_sem_mudanca', 'retirado', 'publico_alterado', 'rascunho_descartado',
    'nova_revisao')),
  note text,
  actor uuid references public.profiles (id) on delete set null,
  at timestamptz not null default now()
);

create index if not exists doc_norm_events_norm_idx on public.doc_norm_events (norm_id, at);

-- -----------------------------------------------------------------------------
-- 3) BLINDAGENS
-- -----------------------------------------------------------------------------
-- A revisão publicada (ou substituída) não muda; só passa de publicada a
-- substituída. Nada se apaga.
create or replace function public._doc_norm_revision_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'REVISION_IMMUTABLE';
  end if;
  if old.status in ('publicada', 'substituida', 'descartada') then
    if old.status = 'publicada' and new.status = 'substituida'
       and new.body_text is not distinct from old.body_text
       and new.file_path is not distinct from old.file_path
       and new.rev_no = old.rev_no
       and new.requires_reading = old.requires_reading
       and new.approved_by is not distinct from old.approved_by
       and new.published_at is not distinct from old.published_at then
      return new;
    end if;
    raise exception 'REVISION_IMMUTABLE';
  end if;
  return new;
end;
$$;

drop trigger if exists doc_norm_revisions_guard on public.doc_norm_revisions;
create trigger doc_norm_revisions_guard
  before update or delete on public.doc_norm_revisions
  for each row execute function public._doc_norm_revision_guard();

create or replace function public._doc_norm_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'APPEND_ONLY';
end;
$$;

drop trigger if exists doc_norm_reads_append_only on public.doc_norm_reads;
create trigger doc_norm_reads_append_only
  before update or delete on public.doc_norm_reads
  for each row execute function public._doc_norm_append_only();

drop trigger if exists doc_norm_events_append_only on public.doc_norm_events;
create trigger doc_norm_events_append_only
  before update or delete on public.doc_norm_events
  for each row execute function public._doc_norm_append_only();

-- O normativo nunca se apaga (retira-se: obsoleto).
drop trigger if exists doc_norms_no_delete on public.doc_norms;
create trigger doc_norms_no_delete
  before delete on public.doc_norms
  for each row execute function public._doc_norm_append_only();

revoke execute on function public._doc_norm_revision_guard() from public, anon, authenticated;
revoke execute on function public._doc_norm_append_only() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4) QUEM LÊ — o público é uma regra (seção 3.1)
-- -----------------------------------------------------------------------------
-- A unidade está no público do normativo?
create or replace function public._doc_norm_in_audience(p_norm_id uuid, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.doc_norm_audience_units a
      join public.clinics c on c.id = p_clinic_id
     where a.norm_id = p_norm_id
       and (a.level = 'rede'
            or (a.level = 'estado' and a.state = upper(btrim(c.state)))
            or (a.level = 'municipio' and a.state = upper(btrim(c.state))
                and public.doc_norm(btrim(a.city)) = public.doc_norm(btrim(c.city)))
            or (a.level = 'unidade' and a.clinic_id = c.id))
  );
$$;

revoke execute on function public._doc_norm_in_audience(uuid, uuid) from public, anon, authenticated;

-- A revisão que precisa ser lida: a publicada mais nova que exige leitura.
create or replace function public._doc_norm_required_rev(p_norm_id uuid)
returns table (revision_id uuid, rev_no integer, published_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rev_no, (r.published_at at time zone 'America/Sao_Paulo')::date
    from public.doc_norm_revisions r
   where r.norm_id = p_norm_id
     and r.status in ('publicada', 'substituida')
     and r.requires_reading
   order by r.rev_no desc
   limit 1;
$$;

revoke execute on function public._doc_norm_required_rev(uuid) from public, anon, authenticated;

-- Quem está no público hoje, com a data a partir da qual a leitura conta
-- (a publicação, ou o dia em que a pessoa ganhou a função, o que vier
-- depois) e se já leu. Quem perdeu a função ou saiu deixa de aparecer.
-- Modo portal (sistema fechado pela certificação) também lê.
-- `p_user` (opcional) recorta para UMA pessoa: é o que a lista "Para ler"
-- pergunta a cada abertura, e não pode custar o público inteiro de cada
-- normativo (1.000 unidades).
drop function if exists public._doc_norm_targets(uuid);
create or replace function public._doc_norm_targets(p_norm_id uuid, p_user uuid default null)
returns table (user_id uuid, clinic_id uuid, since date, has_read boolean, read_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with n as (
    select * from public.doc_norms where id = p_norm_id
       and retired_at is null and current_revision_id is not null
  ),
  req as (select * from public._doc_norm_required_rev(p_norm_id)),
  pub as (
    select (r.published_at at time zone 'America/Sao_Paulo')::date as d
      from n join public.doc_norm_revisions r on r.id = n.current_revision_id
  ),
  cand as (
    select distinct on (ucr.user_id)
           ucr.user_id, ucr.clinic_id,
           greatest(coalesce((select published_on from req), (select d from pub)),
                    (ucr.created_at at time zone 'America/Sao_Paulo')::date) as since
      from n
      join public.user_clinic_roles_all ucr on true
      join public.clinics c on c.id = ucr.clinic_id and c.is_active
      join public.profiles p on p.id = ucr.user_id and p.is_active
     where (ucr.ends_at is null or ucr.ends_at > now())
       and (p_user is null or ucr.user_id = p_user)
       and p.kind is distinct from 'agent'
       and (cardinality(n.audience_roles) = 0 or ucr.role = any (n.audience_roles))
       and public._doc_norm_in_audience(n.id, c.id)
     order by ucr.user_id, (ucr.created_at at time zone 'America/Sao_Paulo')::date, ucr.clinic_id
  )
  select c.user_id, c.clinic_id, c.since,
         rd.read_at is not null,
         rd.read_at
    from cand c
    left join lateral (
      select max(x.read_at) as read_at
        from public.doc_norm_reads x
        join public.doc_norm_revisions xr on xr.id = x.revision_id
       where x.norm_id = p_norm_id and x.user_id = c.user_id
         and xr.rev_no >= coalesce((select rev_no from req), 1)
    ) rd on true;
$$;

revoke execute on function public._doc_norm_targets(uuid, uuid) from public, anon, authenticated;

-- Esta pessoa está no público (hoje)?
create or replace function public._doc_norm_is_target(p_norm_id uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public._doc_norm_targets(p_norm_id, p_user) t where t.user_id = p_user
  );
$$;

revoke execute on function public._doc_norm_is_target(uuid, uuid) from public, anon, authenticated;

-- Quem escreve ou aprova (em alguma unidade: os normativos são da rede).
create or replace function public._doc_norm_editor(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public._doc_user_can(p_user, 'acao.documentos.normativos_escrever', null)
      or public._doc_user_can(p_user, 'acao.documentos.normativos_aprovar', null);
$$;

revoke execute on function public._doc_norm_editor(uuid) from public, anon, authenticated;

-- Quem aprova (para os avisos), menos as pessoas indicadas.
create or replace function public._doc_norm_approvers(p_except uuid[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(p.id), '{}'::uuid[])
    from public.profiles p
   where p.is_active and p.kind is distinct from 'agent'
     and not (p.id = any (coalesce(p_except, '{}'::uuid[])))
     and public._doc_user_can(p.id, 'acao.documentos.normativos_aprovar', null);
$$;

revoke execute on function public._doc_norm_approvers(uuid[]) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5) LEITURA (RLS) — só quem escreve ou aprova lê as tabelas direto. A equipe
--    lê pelas funções `doc_my_reading`, `doc_norm_library` e
--    `doc_norm_read_view`, que conferem o público.
-- -----------------------------------------------------------------------------
alter table public.doc_norms enable row level security;
alter table public.doc_norm_audience_units enable row level security;
alter table public.doc_norm_revisions enable row level security;
alter table public.doc_norm_reads enable row level security;
alter table public.doc_norm_events enable row level security;

drop policy if exists doc_norms_select on public.doc_norms;
create policy doc_norms_select on public.doc_norms
  for select to authenticated
  using (public._doc_norm_editor((select auth.uid())));

drop policy if exists doc_norm_audience_units_select on public.doc_norm_audience_units;
create policy doc_norm_audience_units_select on public.doc_norm_audience_units
  for select to authenticated
  using (public._doc_norm_editor((select auth.uid())));

drop policy if exists doc_norm_revisions_select on public.doc_norm_revisions;
create policy doc_norm_revisions_select on public.doc_norm_revisions
  for select to authenticated
  using (public._doc_norm_editor((select auth.uid())));

drop policy if exists doc_norm_reads_select on public.doc_norm_reads;
create policy doc_norm_reads_select on public.doc_norm_reads
  for select to authenticated
  using (user_id = (select auth.uid()) or public._doc_norm_editor((select auth.uid())));

drop policy if exists doc_norm_events_select on public.doc_norm_events;
create policy doc_norm_events_select on public.doc_norm_events
  for select to authenticated
  using (public._doc_norm_editor((select auth.uid())));

-- -----------------------------------------------------------------------------
-- 6) O ESQUELETO DO TEXTO (seção 2.3)
-- -----------------------------------------------------------------------------
create or replace function public._doc_norm_skeleton(p_prefix text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_prefix in ('POP', 'PLA', 'PRT') then
      '## 1. Objetivo' || chr(10) || chr(10) || '> A preencher pelo responsável técnico.' || chr(10) || chr(10) ||
      '## 2. Onde se aplica' || chr(10) || chr(10) || '> A preencher.' || chr(10) || chr(10) ||
      '## 3. Responsáveis' || chr(10) || chr(10) || '> A preencher.' || chr(10) || chr(10) ||
      '## 4. Materiais' || chr(10) || chr(10) || '> A preencher.' || chr(10) || chr(10) ||
      '## 5. Passo a passo' || chr(10) || chr(10) || '1. A preencher.' || chr(10) || chr(10) ||
      '## 6. Registros' || chr(10) || chr(10) || '> O que fica anotado, onde e por quanto tempo.' || chr(10) || chr(10) ||
      '## 7. Referências' || chr(10) || chr(10) || '- A preencher.'
    else
      '## Apresentação' || chr(10) || chr(10) || '> A preencher.'
  end;
$$;

revoke execute on function public._doc_norm_skeleton(text) from public, anon, authenticated;

-- O próximo código próprio: PREFIXO-SIGLA-NNN.
create or replace function public._doc_norm_next_code(p_prefix text, p_sigla text)
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select p_prefix || '-' || p_sigla || '-' || lpad((coalesce(max(substring(n.own_code from '([0-9]{3})$')::integer), 0) + 1)::text, 3, '0')
    from public.doc_norms n
   where n.own_code like p_prefix || '-' || p_sigla || '-%';
$$;

revoke execute on function public._doc_norm_next_code(text, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7) AVISOS DE LEITURA — um por pessoa, revisão e marco (G6)
-- -----------------------------------------------------------------------------
-- marco: 'publicado' (desde o primeiro dia), 'lembrete' (10 dias),
-- 'atraso' (15 dias: a pessoa e, por unidade, o Gerente).
create or replace function public._doc_norm_notify_reads(p_norm_id uuid, p_today date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n record;
  v_req record;
  v_total integer := 0;
  v_k integer;
begin
  select n.*, t.name as type_name into v_n
    from public.doc_norms n join public.doc_types t on t.id = n.type_id
   where n.id = p_norm_id;
  if v_n.id is null or v_n.retired_at is not null or v_n.current_revision_id is null or v_n.for_patients then
    return 0;
  end if;
  select * into v_req from public._doc_norm_required_rev(p_norm_id);
  if v_req.revision_id is null then
    return 0;
  end if;

  with pend as (
    select t.user_id, t.clinic_id, t.since, p_today - t.since as dias
      from public._doc_norm_targets(p_norm_id) t
     where not t.has_read and t.since <= p_today
  ),
  marcos as (
    select pend.*, m.marco
      from pend
      cross join lateral (values ('publicado', 0), ('lembrete', 10), ('atraso', 15)) as m(marco, dia)
     where pend.dias >= m.dia
  ),
  ultimo as (
    -- Só o marco mais recente de cada pessoa (quem chega atrasado não recebe
    -- três avisos no mesmo dia).
    select distinct on (user_id) * from marcos
     order by user_id, case marco when 'atraso' then 3 when 'lembrete' then 2 else 1 end desc
  ),
  ins as (
    insert into public.doc_notices (key, kind, clinic_id, type_id, recipients)
    select 'ler:' || u.marco || ':' || v_req.revision_id || ':' || u.user_id, 'ler_' || u.marco,
           u.clinic_id, v_n.type_id, 1
      from ultimo u
    on conflict (key) do nothing
    returning key, clinic_id
  ),
  envio as (
    insert into public.notifications (user_id, clinic_id, title, body, link)
    select u.user_id, u.clinic_id,
           case u.marco when 'publicado' then 'Documento para ler'
                        when 'lembrete' then 'Lembrete: documento para ler'
                        else 'Leitura atrasada' end,
           v_n.own_code || ' rev. ' || lpad(v_req.rev_no::text, 2, '0') || ' — ' || v_n.title ||
             case u.marco when 'atraso' then '. O prazo de 15 dias passou: leia e confirme.'
                          else '. Leia e confirme até ' || to_char(u.since + 15, 'DD/MM/YYYY') || '.' end,
           '/documentos/leitura/' || v_n.code
      from ultimo u
      join ins on ins.key = 'ler:' || u.marco || ':' || v_req.revision_id || ':' || u.user_id
    returning 1
  )
  select count(*) into v_k from envio;
  v_total := v_total + v_k;

  -- O Gerente de cada unidade com gente atrasada: um aviso por unidade e
  -- revisão (a franqueadora acompanha no painel, não no sino).
  with atraso as (
    select t.clinic_id, count(*) as n
      from public._doc_norm_targets(p_norm_id) t
     where not t.has_read and p_today - t.since >= 15
     group by t.clinic_id
  ),
  ins as (
    insert into public.doc_notices (key, kind, clinic_id, type_id)
    select 'ler:gerente:' || v_req.revision_id || ':' || a.clinic_id, 'ler_gerente', a.clinic_id, v_n.type_id
      from atraso a
    on conflict (key) do nothing
    returning clinic_id
  ),
  envio as (
    insert into public.notifications (user_id, clinic_id, title, body, link)
    select distinct ucr.user_id, a.clinic_id, 'Leitura atrasada na equipe',
           a.n || case when a.n = 1 then ' pessoa da unidade ainda não leu ' else ' pessoas da unidade ainda não leram ' end ||
             v_n.own_code || ' — ' || v_n.title || ' (prazo de 15 dias vencido).',
           '/documentos/leitura/' || v_n.code
      from atraso a
      join ins on ins.clinic_id = a.clinic_id
      join public.user_clinic_roles_all ucr
        on ucr.clinic_id = a.clinic_id and ucr.role = 'unit_manager'
       and (ucr.ends_at is null or ucr.ends_at > now())
      join public.profiles p on p.id = ucr.user_id and p.is_active
    returning 1
  )
  select count(*) into v_k from envio;
  return v_total + v_k;
end;
$$;

revoke execute on function public._doc_norm_notify_reads(uuid, date) from public, anon, authenticated;

-- Avisos de revisão periódica (G8): 60 e 30 dias antes e no vencimento, a
-- quem elaborou e a quem aprovou a revisão em vigor.
create or replace function public._doc_norm_notify_review(p_norm_id uuid, p_today date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n record;
  v_due date;
  v_marco text;
  v_users uuid[];
begin
  select n.*, t.review_months, r.created_by as autor, r.submitted_by, r.approved_by
    into v_n
    from public.doc_norms n
    join public.doc_types t on t.id = n.type_id
    join public.doc_norm_revisions r on r.id = n.current_revision_id
   where n.id = p_norm_id and n.retired_at is null;
  if v_n.id is null or v_n.review_months is null or v_n.reviewed_on is null then
    return 0;
  end if;
  v_due := (v_n.reviewed_on + make_interval(months => v_n.review_months))::date;
  v_marco := case
    when v_due <= p_today then 'vencida'
    when v_due - p_today <= 30 then '30'
    when v_due - p_today <= 60 then '60'
  end;
  if v_marco is null then
    return 0;
  end if;
  v_users := array_remove(array[v_n.autor, v_n.submitted_by, v_n.approved_by], null);
  if cardinality(v_users) = 0 then
    v_users := public._doc_norm_approvers('{}');
  end if;
  return public._doc_notify(
    'revisao:' || v_n.id || ':' || v_due || ':' || v_marco, 'revisao_normativo', null, v_n.type_id,
    v_users,
    case v_marco when 'vencida' then 'Revisão do documento venceu'
                 else 'Revisão do documento vence em ' || (v_due - p_today) || ' dias' end,
    v_n.own_code || ' — ' || v_n.title || ': revisar até ' || to_char(v_due, 'DD/MM/YYYY') ||
      '. Se nada mudou, registre "Revisado, sem mudanças".',
    '/documentos/normativos/' || v_n.code);
end;
$$;

revoke execute on function public._doc_norm_notify_review(uuid, date) from public, anon, authenticated;

-- Os dois, para todos os normativos publicados (a rotina diária chama).
create or replace function public._doc_norm_daily(p_today date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in
    select n.id from public.doc_norms n
     where n.retired_at is null and n.current_revision_id is not null
  loop
    begin
      v_total := v_total + public._doc_norm_notify_reads(v_id, p_today)
                         + public._doc_norm_notify_review(v_id, p_today);
    exception when others then
      raise warning '_doc_norm_daily %: %', v_id, sqlerrm;
    end;
  end loop;
  return v_total;
end;
$$;

revoke execute on function public._doc_norm_daily(date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 8) AS PORTAS DE QUEM ESCREVE E APROVA
-- -----------------------------------------------------------------------------
create or replace function public._doc_norm_require(p_capability text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public._doc_user_can(v_uid, p_capability, null) then
    raise exception 'NOT_ALLOWED';
  end if;
  return v_uid;
end;
$$;

revoke execute on function public._doc_norm_require(text) from public, anon, authenticated;

-- Criar: o normativo e o rascunho da rev. 01, com o esqueleto.
create or replace function public.doc_norm_create(p_type_id uuid, p_title text, p_sigla text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_escrever');
  v_type record;
  v_sigla text := upper(btrim(coalesce(p_sigla, '')));
  v_norm public.doc_norms;
begin
  select * into v_type from public.doc_types where id = p_type_id and active;
  if v_type.id is null or v_type.family <> 'normativo' or v_type.norm_prefix is null then
    raise exception 'TYPE_NOT_NORMATIVE';
  end if;
  if v_sigla !~ '^[A-Z0-9]{2,8}$' then
    raise exception 'BAD_SIGLA';
  end if;
  if length(btrim(coalesce(p_title, ''))) < 2 then
    raise exception 'TITLE_REQUIRED';
  end if;

  perform pg_advisory_xact_lock(hashtext('doc_norm_code:' || v_type.norm_prefix || '-' || v_sigla));
  insert into public.doc_norms (own_code, type_id, title, for_patients, created_by)
  values (public._doc_norm_next_code(v_type.norm_prefix, v_sigla), v_type.id, btrim(p_title),
          v_type.norm_for_patients, v_uid)
  returning * into v_norm;

  insert into public.doc_norm_revisions (norm_id, rev_no, body_text, created_by, updated_by)
  values (v_norm.id, 1, public._doc_norm_skeleton(v_type.norm_prefix), v_uid, v_uid);

  insert into public.doc_norm_events (norm_id, kind, actor) values (v_norm.id, 'criado', v_uid);
  return v_norm.code;
end;
$$;

revoke execute on function public.doc_norm_create(uuid, text, text) from public, anon, authenticated;
grant execute on function public.doc_norm_create(uuid, text, text) to authenticated;

-- O rascunho aberto (ou nada).
create or replace function public._doc_norm_open_draft(p_revision_id uuid)
returns public.doc_norm_revisions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rev public.doc_norm_revisions;
begin
  select * into v_rev from public.doc_norm_revisions where id = p_revision_id for update;
  if v_rev.id is null then
    raise exception 'REVISION_NOT_FOUND';
  end if;
  if exists (select 1 from public.doc_norms n where n.id = v_rev.norm_id and n.retired_at is not null) then
    raise exception 'NORM_RETIRED';
  end if;
  return v_rev;
end;
$$;

revoke execute on function public._doc_norm_open_draft(uuid) from public, anon, authenticated;

-- Salvar o rascunho: título, texto, nota e "exige nova leitura".
create or replace function public.doc_norm_save_draft(
  p_revision_id uuid,
  p_title text,
  p_body text,
  p_change_note text,
  p_requires_reading boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_escrever');
  v_rev public.doc_norm_revisions := public._doc_norm_open_draft(p_revision_id);
begin
  if v_rev.status <> 'rascunho' then
    raise exception 'NOT_DRAFT';
  end if;
  if length(btrim(coalesce(p_title, ''))) < 2 then
    raise exception 'TITLE_REQUIRED';
  end if;
  update public.doc_norm_revisions
     set body_text = nullif(btrim(coalesce(p_body, '')), ''),
         change_note = nullif(btrim(coalesce(p_change_note, '')), ''),
         -- A primeira revisão sempre exige leitura.
         requires_reading = case when v_rev.rev_no = 1 then true else coalesce(p_requires_reading, true) end,
         updated_at = now(), updated_by = v_uid
   where id = v_rev.id;
  update public.doc_norms set title = btrim(p_title)
   where id = v_rev.norm_id and current_revision_id is null;
end;
$$;

revoke execute on function public.doc_norm_save_draft(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.doc_norm_save_draft(uuid, text, text, text, boolean) to authenticated;

-- Pôr ou tirar o arquivo do rascunho (o servidor já mandou o arquivo à pasta).
create or replace function public.doc_norm_set_file(
  p_revision_id uuid,
  p_path text,
  p_name text,
  p_mime text,
  p_size bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_escrever');
  v_rev public.doc_norm_revisions := public._doc_norm_open_draft(p_revision_id);
begin
  if v_rev.status <> 'rascunho' then
    raise exception 'NOT_DRAFT';
  end if;
  if p_path is not null then
    if p_path not like ('normativos/' || v_rev.norm_id::text || '/%') then
      raise exception 'BAD_PATH';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'documentos' and o.name = p_path) then
      raise exception 'FILE_NOT_UPLOADED';
    end if;
  end if;
  update public.doc_norm_revisions
     set file_path = p_path,
         file_name = case when p_path is null then null else left(p_name, 200) end,
         file_mime = case when p_path is null then null else p_mime end,
         file_size = case when p_path is null then null else p_size end,
         updated_at = now(), updated_by = v_uid
   where id = v_rev.id;
end;
$$;

revoke execute on function public.doc_norm_set_file(uuid, text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.doc_norm_set_file(uuid, text, text, text, bigint) to authenticated;

-- O público. Antes da primeira publicação, quem escreve define; depois, só
-- quem aprova muda (muda quem precisa ler).
create or replace function public.doc_norm_set_audience(
  p_norm_id uuid,
  p_roles public.user_role[],
  p_units jsonb,
  p_for_patients boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_norm public.doc_norms;
  v_u jsonb;
  v_level text;
begin
  select * into v_norm from public.doc_norms where id = p_norm_id for update;
  if v_norm.id is null then
    raise exception 'NORM_NOT_FOUND';
  end if;
  if v_norm.retired_at is not null then
    raise exception 'NORM_RETIRED';
  end if;
  perform public._doc_norm_require(case when v_norm.current_revision_id is null
    then 'acao.documentos.normativos_escrever' else 'acao.documentos.normativos_aprovar' end);
  if jsonb_typeof(coalesce(p_units, '[]'::jsonb)) <> 'array' then
    raise exception 'BAD_AUDIENCE';
  end if;

  delete from public.doc_norm_audience_units where norm_id = v_norm.id;
  for v_u in select * from jsonb_array_elements(coalesce(p_units, '[]'::jsonb)) loop
    v_level := v_u ->> 'level';
    insert into public.doc_norm_audience_units (norm_id, level, state, city, clinic_id, created_by)
    values (v_norm.id, v_level,
            case when v_level in ('estado', 'municipio') then upper(btrim(v_u ->> 'state')) end,
            case when v_level = 'municipio' then btrim(v_u ->> 'city') end,
            case when v_level = 'unidade' then (v_u ->> 'clinic_id')::uuid end,
            v_uid)
    on conflict do nothing;
  end loop;

  update public.doc_norms
     set audience_roles = coalesce(p_roles, '{}'),
         for_patients = coalesce(p_for_patients, false)
   where id = v_norm.id;

  if v_norm.current_revision_id is not null then
    insert into public.doc_norm_events (norm_id, kind, actor) values (v_norm.id, 'publico_alterado', v_uid);
  end if;
end;
$$;

revoke execute on function public.doc_norm_set_audience(uuid, public.user_role[], jsonb, boolean) from public, anon, authenticated;
grant execute on function public.doc_norm_set_audience(uuid, public.user_role[], jsonb, boolean) to authenticated;

-- Enviar: para o revisor (opcional) ou direto para a aprovação.
create or replace function public.doc_norm_submit(p_revision_id uuid, p_reviewer uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_escrever');
  v_rev public.doc_norm_revisions := public._doc_norm_open_draft(p_revision_id);
  v_norm record;
  v_quem uuid[];
begin
  if v_rev.status <> 'rascunho' then
    raise exception 'NOT_DRAFT';
  end if;
  if v_rev.file_path is null and nullif(btrim(coalesce(v_rev.body_text, '')), '') is null then
    raise exception 'CONTENT_REQUIRED';
  end if;
  if not exists (select 1 from public.doc_norm_audience_units a where a.norm_id = v_rev.norm_id) then
    raise exception 'AUDIENCE_REQUIRED';
  end if;
  if p_reviewer is not null then
    if p_reviewer = v_uid or p_reviewer is not distinct from v_rev.created_by
       or not public._doc_norm_editor(p_reviewer) then
      raise exception 'BAD_REVIEWER';
    end if;
  end if;
  select n.code, n.own_code, n.title into v_norm from public.doc_norms n where n.id = v_rev.norm_id;

  update public.doc_norm_revisions
     set status = case when p_reviewer is null then 'aguardando_aprovacao' else 'em_revisao' end,
         reviewer_id = p_reviewer,
         submitted_by = v_uid, submitted_at = now(),
         reviewed_by = null, reviewed_at = null
   where id = v_rev.id;

  insert into public.doc_norm_events (norm_id, revision_id, kind, actor)
  values (v_rev.norm_id, v_rev.id,
          case when p_reviewer is null then 'enviado_aprovacao' else 'enviado_revisao' end, v_uid);

  v_quem := case when p_reviewer is not null then array[p_reviewer]
                 else public._doc_norm_approvers(array_remove(array[v_uid, v_rev.created_by, v_rev.updated_by], null)) end;
  perform public._doc_notify(
    'norm_envio:' || v_rev.id || ':' || extract(epoch from now())::bigint,
    'normativo_envio', null, null, v_quem,
    case when p_reviewer is null then 'Documento para aprovar' else 'Documento para revisar' end,
    v_norm.own_code || ' rev. ' || lpad(v_rev.rev_no::text, 2, '0') || ' — ' || v_norm.title,
    '/documentos/normativos/' || v_norm.code);
end;
$$;

revoke execute on function public.doc_norm_submit(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_submit(uuid, uuid) to authenticated;

-- Devolver para o rascunho, com motivo (revisor ou aprovador).
create or replace function public._doc_norm_return(p_rev public.doc_norm_revisions, p_uid uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_norm record;
begin
  if length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'NOTE_REQUIRED';
  end if;
  select n.code, n.own_code, n.title into v_norm from public.doc_norms n where n.id = p_rev.norm_id;
  update public.doc_norm_revisions set status = 'rascunho' where id = p_rev.id;
  insert into public.doc_norm_events (norm_id, revision_id, kind, note, actor)
  values (p_rev.norm_id, p_rev.id, 'devolvido', btrim(p_note), p_uid);
  perform public._doc_notify(
    'norm_devolvido:' || p_rev.id || ':' || extract(epoch from now())::bigint,
    'normativo_devolvido', null, null,
    array_remove(array[p_rev.created_by, p_rev.submitted_by, p_rev.updated_by], null),
    'Documento devolvido para ajuste',
    v_norm.own_code || ' — ' || v_norm.title || ': ' || left(btrim(p_note), 300),
    '/documentos/normativos/' || v_norm.code);
end;
$$;

revoke execute on function public._doc_norm_return(public.doc_norm_revisions, uuid, text) from public, anon, authenticated;

-- O revisor: segue para a aprovação, ou devolve.
create or replace function public.doc_norm_review(p_revision_id uuid, p_ok boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_rev public.doc_norm_revisions := public._doc_norm_open_draft(p_revision_id);
  v_norm record;
begin
  if v_uid is null or v_rev.reviewer_id is distinct from v_uid then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_rev.status <> 'em_revisao' then
    raise exception 'NOT_IN_REVIEW';
  end if;
  if not coalesce(p_ok, false) then
    perform public._doc_norm_return(v_rev, v_uid, p_note);
    return;
  end if;
  select n.code, n.own_code, n.title into v_norm from public.doc_norms n where n.id = v_rev.norm_id;
  update public.doc_norm_revisions
     set status = 'aguardando_aprovacao', reviewed_by = v_uid, reviewed_at = now()
   where id = v_rev.id;
  insert into public.doc_norm_events (norm_id, revision_id, kind, note, actor)
  values (v_rev.norm_id, v_rev.id, 'enviado_aprovacao', nullif(btrim(coalesce(p_note, '')), ''), v_uid);
  perform public._doc_notify(
    'norm_aprovar:' || v_rev.id || ':' || extract(epoch from now())::bigint,
    'normativo_envio', null, null,
    public._doc_norm_approvers(array_remove(array[v_rev.created_by, v_rev.submitted_by, v_rev.updated_by], null)),
    'Documento para aprovar',
    v_norm.own_code || ' rev. ' || lpad(v_rev.rev_no::text, 2, '0') || ' — ' || v_norm.title,
    '/documentos/normativos/' || v_norm.code);
end;
$$;

revoke execute on function public.doc_norm_review(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.doc_norm_review(uuid, boolean, text) to authenticated;

-- O aprovador: aprova e publica, ou devolve. Quem escreveu não aprova (G2).
create or replace function public.doc_norm_approve(p_revision_id uuid, p_ok boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_aprovar');
  v_rev public.doc_norm_revisions := public._doc_norm_open_draft(p_revision_id);
begin
  if v_rev.status <> 'aguardando_aprovacao' then
    raise exception 'NOT_AWAITING_APPROVAL';
  end if;
  if v_uid = any (array_remove(array[v_rev.created_by, v_rev.submitted_by, v_rev.updated_by], null)) then
    raise exception 'AUTHOR_CANNOT_APPROVE';
  end if;
  if not coalesce(p_ok, false) then
    perform public._doc_norm_return(v_rev, v_uid, p_note);
    return;
  end if;
  if not exists (select 1 from public.doc_norm_audience_units a where a.norm_id = v_rev.norm_id) then
    raise exception 'AUDIENCE_REQUIRED';
  end if;

  update public.doc_norm_revisions set status = 'substituida'
   where norm_id = v_rev.norm_id and status = 'publicada';
  update public.doc_norm_revisions
     set status = 'publicada', approved_by = v_uid, approved_at = now(), published_at = now()
   where id = v_rev.id;
  update public.doc_norms
     set current_revision_id = v_rev.id, reviewed_on = public.today_br()
   where id = v_rev.norm_id;
  insert into public.doc_norm_events (norm_id, revision_id, kind, note, actor)
  values (v_rev.norm_id, v_rev.id, 'publicado', nullif(btrim(coalesce(p_note, '')), ''), v_uid);

  -- O aviso de leitura sai na hora para o público (o mesmo caminho da rotina).
  perform public._doc_norm_notify_reads(v_rev.norm_id, public.today_br());
end;
$$;

revoke execute on function public.doc_norm_approve(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.doc_norm_approve(uuid, boolean, text) to authenticated;

-- Abrir a próxima revisão a partir da publicada.
create or replace function public.doc_norm_new_revision(p_norm_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_escrever');
  v_norm public.doc_norms;
  v_cur public.doc_norm_revisions;
  v_id uuid;
begin
  select * into v_norm from public.doc_norms where id = p_norm_id for update;
  if v_norm.id is null then
    raise exception 'NORM_NOT_FOUND';
  end if;
  if v_norm.retired_at is not null then
    raise exception 'NORM_RETIRED';
  end if;
  if v_norm.current_revision_id is null then
    raise exception 'NOT_PUBLISHED';
  end if;
  if exists (select 1 from public.doc_norm_revisions r where r.norm_id = p_norm_id
              and r.status in ('rascunho', 'em_revisao', 'aguardando_aprovacao')) then
    raise exception 'DRAFT_EXISTS';
  end if;
  select * into v_cur from public.doc_norm_revisions where id = v_norm.current_revision_id;
  insert into public.doc_norm_revisions
    (norm_id, rev_no, body_text, file_path, file_name, file_mime, file_size, created_by, updated_by)
  values (p_norm_id, (select max(rev_no) + 1 from public.doc_norm_revisions where norm_id = p_norm_id),
          v_cur.body_text, v_cur.file_path, v_cur.file_name, v_cur.file_mime, v_cur.file_size, v_uid, v_uid)
  returning id into v_id;
  insert into public.doc_norm_events (norm_id, revision_id, kind, actor) values (p_norm_id, v_id, 'nova_revisao', v_uid);
  return v_id;
end;
$$;

revoke execute on function public.doc_norm_new_revision(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_new_revision(uuid) to authenticated;

-- Descartar o rascunho de uma revisão nova (a publicada continua valendo).
create or replace function public.doc_norm_discard_draft(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_escrever');
  v_rev public.doc_norm_revisions := public._doc_norm_open_draft(p_revision_id);
begin
  if v_rev.status <> 'rascunho' then
    raise exception 'NOT_DRAFT';
  end if;
  if not exists (select 1 from public.doc_norms n where n.id = v_rev.norm_id and n.current_revision_id is not null) then
    -- Nunca publicado: o caminho é retirar o normativo.
    raise exception 'NOT_PUBLISHED';
  end if;
  update public.doc_norm_revisions set status = 'descartada', updated_at = now(), updated_by = v_uid
   where id = v_rev.id;
  insert into public.doc_norm_events (norm_id, revision_id, kind, actor)
  values (v_rev.norm_id, v_rev.id, 'rascunho_descartado', v_uid);
end;
$$;

revoke execute on function public.doc_norm_discard_draft(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_discard_draft(uuid) to authenticated;

-- "Revisado, sem mudanças" (G8): nova data de revisão, sem nova leitura.
create or replace function public.doc_norm_confirm_review(p_norm_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_aprovar');
  v_norm public.doc_norms;
begin
  select * into v_norm from public.doc_norms where id = p_norm_id for update;
  if v_norm.id is null or v_norm.current_revision_id is null then
    raise exception 'NOT_PUBLISHED';
  end if;
  if v_norm.retired_at is not null then
    raise exception 'NORM_RETIRED';
  end if;
  update public.doc_norms set reviewed_on = public.today_br() where id = p_norm_id;
  insert into public.doc_norm_events (norm_id, revision_id, kind, note, actor)
  values (p_norm_id, v_norm.current_revision_id, 'revisado_sem_mudanca', nullif(btrim(coalesce(p_note, '')), ''), v_uid);
end;
$$;

revoke execute on function public.doc_norm_confirm_review(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_norm_confirm_review(uuid, text) to authenticated;

-- Retirar (obsoleto): sai da biblioteca e da lista "Para ler"; o histórico fica.
create or replace function public.doc_norm_retire(p_norm_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_aprovar');
begin
  if length(btrim(coalesce(p_reason, ''))) < 10 then
    raise exception 'REASON_REQUIRED';
  end if;
  update public.doc_norms
     set retired_at = now(), retired_by = v_uid, retired_reason = btrim(p_reason)
   where id = p_norm_id and retired_at is null;
  if not found then
    raise exception 'NORM_NOT_FOUND';
  end if;
  update public.doc_norm_revisions set status = 'descartada', updated_at = now(), updated_by = v_uid
   where norm_id = p_norm_id and status in ('rascunho', 'em_revisao', 'aguardando_aprovacao');
  insert into public.doc_norm_events (norm_id, kind, note, actor)
  values (p_norm_id, 'retirado', btrim(p_reason), v_uid);
end;
$$;

revoke execute on function public.doc_norm_retire(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_norm_retire(uuid, text) to authenticated;

-- A lista de quem escreve e aprova: todos os normativos, com a situação.
create or replace function public.doc_norm_admin_list()
returns table (
  id uuid, code text, own_code text, title text, type_name text, category_key text,
  serie_item smallint, for_patients boolean, situacao text,
  rev_no integer, draft_status text, draft_rev_no integer,
  reviewed_on date, next_review_on date, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.code, n.own_code, n.title, t.name, coalesce(pc.key, c.key),
         n.serie_item, n.for_patients,
         case
           when n.retired_at is not null then 'obsoleto'
           when n.current_revision_id is null then coalesce(d.status, 'rascunho')
           when t.review_months is not null and n.reviewed_on is not null
                and (n.reviewed_on + make_interval(months => t.review_months))::date < public.today_br() then 'revisao_vencida'
           else 'publicado'
         end,
         cur.rev_no, d.status, d.rev_no, n.reviewed_on,
         case when t.review_months is not null and n.reviewed_on is not null
              then (n.reviewed_on + make_interval(months => t.review_months))::date end,
         n.created_at
    from public.doc_norms n
    join public.doc_types t on t.id = n.type_id
    join public.doc_categories c on c.id = t.category_id
    left join public.doc_categories pc on pc.id = c.parent_id
    left join public.doc_norm_revisions cur on cur.id = n.current_revision_id
    left join lateral (
      select r.status, r.rev_no from public.doc_norm_revisions r
       where r.norm_id = n.id and r.status in ('rascunho', 'em_revisao', 'aguardando_aprovacao')
       limit 1
    ) d on true
   where public._doc_norm_editor((select auth.uid()))
   order by n.own_code;
$$;

revoke execute on function public.doc_norm_admin_list() from public, anon, authenticated;
grant execute on function public.doc_norm_admin_list() to authenticated;

-- Quem pode ser escolhido como revisor: quem escreve ou aprova, menos quem pede.
create or replace function public.doc_norm_reviewers()
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name
    from public.profiles p
   where public._doc_norm_editor((select auth.uid()))
     and p.is_active and p.kind is distinct from 'agent'
     and p.id is distinct from (select auth.uid())
     and public._doc_norm_editor(p.id)
   order by p.full_name;
$$;

revoke execute on function public.doc_norm_reviewers() from public, anon, authenticated;
grant execute on function public.doc_norm_reviewers() to authenticated;

-- As leituras da tela de quem escreve e aprova. Quem tem só a permissão de
-- escrever pode não ter o módulo Documentos (D2): por isso estas leituras
-- conferem a permissão do normativo, não a do módulo.
create or replace function public.doc_norm_types()
returns table (id uuid, code text, name text, norm_prefix text, norm_for_patients boolean, review_months integer, category_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.code, t.name, t.norm_prefix, t.norm_for_patients, t.review_months, c.name
    from public.doc_types t
    join public.doc_categories c on c.id = t.category_id
   where public._doc_norm_editor((select auth.uid()))
     and t.family = 'normativo' and t.active and t.norm_prefix is not null
   order by c.position, t.code;
$$;

revoke execute on function public.doc_norm_types() from public, anon, authenticated;
grant execute on function public.doc_norm_types() to authenticated;

create or replace function public.doc_norm_places()
returns table (id uuid, name text, state text, city text, is_franchisor boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, upper(btrim(c.state)), btrim(c.city), c.type = 'franchisor'
    from public.clinics c
   where public._doc_norm_editor((select auth.uid())) and c.is_active
   order by c.type desc, c.name;
$$;

revoke execute on function public.doc_norm_places() from public, anon, authenticated;
grant execute on function public.doc_norm_places() to authenticated;

-- As revisões, com os nomes de quem fez cada passo.
create or replace function public.doc_norm_revisions_list(p_norm_id uuid)
returns table (
  id uuid, rev_no integer, status text, change_note text, requires_reading boolean,
  has_file boolean, file_name text, created_at timestamptz,
  author_name text, submitted_name text, reviewer_id uuid, reviewer_name text, reviewed_name text,
  approved_name text, approved_at timestamptz, published_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rev_no, r.status, r.change_note, r.requires_reading,
         r.file_path is not null, r.file_name, r.created_at,
         pc.full_name, ps.full_name, r.reviewer_id, prv.full_name, prd.full_name,
         pa.full_name, r.approved_at, r.published_at
    from public.doc_norm_revisions r
    left join public.profiles pc on pc.id = r.created_by
    left join public.profiles ps on ps.id = r.submitted_by
    left join public.profiles prv on prv.id = r.reviewer_id
    left join public.profiles prd on prd.id = r.reviewed_by
    left join public.profiles pa on pa.id = r.approved_by
   where public._doc_norm_editor((select auth.uid())) and r.norm_id = p_norm_id
   order by r.rev_no desc;
$$;

revoke execute on function public.doc_norm_revisions_list(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_revisions_list(uuid) to authenticated;

create or replace function public.doc_norm_events_list(p_norm_id uuid)
returns table (id uuid, kind text, note text, rev_no integer, actor_name text, at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.kind, e.note, r.rev_no, p.full_name, e.at
    from public.doc_norm_events e
    left join public.doc_norm_revisions r on r.id = e.revision_id
    left join public.profiles p on p.id = e.actor
   where public._doc_norm_editor((select auth.uid())) and e.norm_id = p_norm_id
   order by e.at desc;
$$;

revoke execute on function public.doc_norm_events_list(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_events_list(uuid) to authenticated;

-- Quem leu (para a ficha do normativo): contagens do público de hoje.
create or replace function public.doc_norm_reading_counts(p_norm_id uuid)
returns table (publico integer, leram integer, atrasados integer)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer,
         count(*) filter (where t.has_read)::integer,
         count(*) filter (where not t.has_read and public.today_br() - t.since >= 15)::integer
    from public._doc_norm_targets(p_norm_id) t
   where public._doc_norm_editor((select auth.uid()));
$$;

revoke execute on function public.doc_norm_reading_counts(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_reading_counts(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 9) AS PORTAS DE QUEM LÊ (G1: toda a equipe, mesmo sem o módulo)
-- -----------------------------------------------------------------------------
-- A lista "Para ler": o que foi publicado para mim e eu ainda não confirmei.
create or replace function public.doc_my_reading()
returns table (
  code text, own_code text, title text, type_name text, rev_no integer,
  since date, due_on date, atrasada boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.code, n.own_code, n.title, t.name, req.rev_no, tg.since, tg.since + 15,
         public.today_br() > tg.since + 15
    from public.doc_norms n
    join public.doc_types t on t.id = n.type_id
    cross join lateral public._doc_norm_required_rev(n.id) req
    cross join lateral public._doc_norm_targets(n.id, (select auth.uid())) tg
   where (select auth.uid()) is not null
     and n.retired_at is null and n.current_revision_id is not null and not n.for_patients
     and tg.user_id = (select auth.uid()) and not tg.has_read
   order by tg.since, n.own_code;
$$;

revoke execute on function public.doc_my_reading() from public, anon, authenticated;
grant execute on function public.doc_my_reading() to authenticated;

-- A biblioteca: o que está publicado para mim (ou tudo, para quem escreve e
-- aprova), com busca no título, no código e no texto.
create or replace function public.doc_norm_library(p_q text)
returns table (
  code text, own_code text, title text, type_name text, category_key text, category_name text,
  rev_no integer, published_on date, for_patients boolean, revisao_vencida boolean,
  li boolean, read_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with eu as (select (select auth.uid()) as uid),
  base as (
    select n.*, t.name as type_name, t.review_months,
           coalesce(pc.key, c.key) as cat_key, coalesce(pc.name, c.name) as cat_name,
           cur.rev_no as cur_rev, cur.published_at, cur.body_text
      from public.doc_norms n
      join public.doc_types t on t.id = n.type_id
      join public.doc_categories c on c.id = t.category_id
      left join public.doc_categories pc on pc.id = c.parent_id
      join public.doc_norm_revisions cur on cur.id = n.current_revision_id
     where n.retired_at is null
  )
  select b.code, b.own_code, b.title, b.type_name, b.cat_key, b.cat_name, b.cur_rev,
         (b.published_at at time zone 'America/Sao_Paulo')::date, b.for_patients,
         b.review_months is not null and b.reviewed_on is not null
           and (b.reviewed_on + make_interval(months => b.review_months))::date < public.today_br(),
         coalesce(tg.has_read, false), tg.read_at
    from base b
    cross join eu
    left join lateral (
      select t.has_read, t.read_at from public._doc_norm_targets(b.id, eu.uid) t where t.user_id = eu.uid
    ) tg on true
   where eu.uid is not null
     and (tg.has_read is not null or public._doc_norm_editor(eu.uid))
     and (coalesce(btrim(p_q), '') = ''
          or public.doc_norm(b.title || ' ' || b.own_code || ' ' || b.code || ' ' || coalesce(b.body_text, ''))
             like '%' || public.doc_norm(btrim(p_q)) || '%')
   order by b.cat_name, b.own_code;
$$;

revoke execute on function public.doc_norm_library(text) from public, anon, authenticated;
grant execute on function public.doc_norm_library(text) to authenticated;

-- Abrir para ler: a revisão publicada, se a pessoa está no público (ou
-- escreve/aprova). Devolve também o que ela precisa confirmar.
create or replace function public.doc_norm_read_view(p_code text)
returns table (
  norm_id uuid, code text, own_code text, title text, type_name text,
  revision_id uuid, rev_no integer, body_text text, file_name text, file_mime text, has_file boolean,
  change_note text, published_on date, approved_by_name text, author_name text, reviewer_name text,
  reviewed_on date, next_review_on date, for_patients boolean,
  must_read boolean, li boolean, read_at timestamptz, since date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_norm public.doc_norms;
  v_target record;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_norm from public.doc_norms n where n.code = p_code;
  if v_norm.id is null or v_norm.current_revision_id is null or v_norm.retired_at is not null then
    raise exception 'NORM_NOT_FOUND';
  end if;
  select * into v_target from public._doc_norm_targets(v_norm.id, v_uid) t where t.user_id = v_uid;
  if v_target.user_id is null and not public._doc_norm_editor(v_uid) then
    raise exception 'NORM_NOT_FOUND';
  end if;

  return query
  select v_norm.id, v_norm.code, v_norm.own_code, v_norm.title, t.name,
         r.id, r.rev_no, r.body_text, r.file_name, r.file_mime, r.file_path is not null,
         r.change_note, (r.published_at at time zone 'America/Sao_Paulo')::date,
         pa.full_name, pc.full_name, pr.full_name,
         v_norm.reviewed_on,
         case when t.review_months is not null and v_norm.reviewed_on is not null
              then (v_norm.reviewed_on + make_interval(months => t.review_months))::date end,
         v_norm.for_patients,
         v_target.user_id is not null and not v_norm.for_patients,
         coalesce(v_target.has_read, false), v_target.read_at, v_target.since
    from public.doc_norm_revisions r
    join public.doc_types t on t.id = v_norm.type_id
    left join public.profiles pa on pa.id = r.approved_by
    left join public.profiles pc on pc.id = coalesce(r.submitted_by, r.created_by)
    left join public.profiles pr on pr.id = r.reviewed_by
   where r.id = v_norm.current_revision_id;
end;
$$;

revoke execute on function public.doc_norm_read_view(text) from public, anon, authenticated;
grant execute on function public.doc_norm_read_view(text) to authenticated;

-- "Li e entendi" (decisão 10): por revisão, não se desfaz.
create or replace function public.doc_norm_confirm_read(p_revision_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_rev public.doc_norm_revisions;
  v_norm public.doc_norms;
  v_at timestamptz;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_rev from public.doc_norm_revisions where id = p_revision_id;
  select * into v_norm from public.doc_norms where id = v_rev.norm_id;
  if v_rev.id is null or v_norm.current_revision_id is distinct from v_rev.id or v_norm.retired_at is not null then
    raise exception 'NOT_CURRENT_REVISION';
  end if;
  if v_norm.for_patients or not public._doc_norm_is_target(v_norm.id, v_uid) then
    raise exception 'NOT_IN_AUDIENCE';
  end if;
  insert into public.doc_norm_reads (revision_id, user_id, norm_id)
  values (v_rev.id, v_uid, v_norm.id)
  on conflict (revision_id, user_id) do nothing;
  select read_at into v_at from public.doc_norm_reads where revision_id = v_rev.id and user_id = v_uid;
  return v_at;
end;
$$;

revoke execute on function public.doc_norm_confirm_read(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_confirm_read(uuid) to authenticated;

-- O caminho do arquivo da revisão publicada, para quem pode abrir. O servidor
-- gera o link temporário depois desta resposta.
create or replace function public.doc_norm_file_path(p_revision_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_rev public.doc_norm_revisions;
  v_norm public.doc_norms;
begin
  select * into v_rev from public.doc_norm_revisions where id = p_revision_id;
  if v_uid is null or v_rev.id is null or v_rev.file_path is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if public._doc_norm_editor(v_uid) then
    return v_rev.file_path;
  end if;
  select * into v_norm from public.doc_norms where id = v_rev.norm_id;
  if v_norm.current_revision_id is distinct from v_rev.id or v_norm.retired_at is not null
     or not public._doc_norm_is_target(v_norm.id, v_uid) then
    raise exception 'NOT_ALLOWED';
  end if;
  return v_rev.file_path;
end;
$$;

revoke execute on function public.doc_norm_file_path(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_file_path(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 10) O CHECKLIST NÃO LEVA NORMATIVO
-- -----------------------------------------------------------------------------
-- Recriada a partir da 5002, com uma linha só: `and t.family <> 'normativo'`.
-- Normativo não se entrega: se publica e se lê. A ligação da Série com o
-- checklist é a 5005 (G9).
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

-- -----------------------------------------------------------------------------
-- 11) A ROTINA DIÁRIA
-- -----------------------------------------------------------------------------
-- Recriada a partir da 5003, com o passo 5 (leitura e revisão dos
-- normativos), protegido: erro nele não para o resto.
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

  return jsonb_build_object('avisos', v_avisos, 'erros', v_erros, 'dia', v_hoje, 'fotos', v_fotos);
end;
$$;


revoke execute on function public.doc_daily_run(date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 12) PERMISSÕES NOVAS (D2: nascem sem papel)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles) values
  ('acao.documentos.normativos_escrever', '{}'::public.user_role[]),
  ('acao.documentos.normativos_aprovar', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 13) O PACOTE INICIAL (G10): rascunhos só com o esqueleto
-- -----------------------------------------------------------------------------
-- Os itens da Série que são texto escrito pela rede. Ficam de fora: o 1
-- (projeto de arquitetura aprovado), o 4 (contratos dos terceirizados) e o 17
-- (outros) — são papéis que a unidade junta, já no checklist.
do $$
declare
  v record;
  v_type uuid;
  v_norm uuid;
begin
  for v in
    select * from (values
      (2,  'POP-02', 'PLA', 'PESSOAS', 'Gestão de pessoas: cargos, fichas, formação, saúde ocupacional e capacitações'),
      (3,  'POP-02', 'PLA', 'EDUCA',   'Plano anual de educação permanente'),
      (5,  'POP-02', 'PLA', 'AGUA',    'Plano de monitoramento e controle da água'),
      (6,  'POP-01', 'POP', 'PRAGAS',  'Controle de vetores e pragas'),
      (7,  'POP-02', 'PLA', 'PREDIO',  'Plano anual de manutenção do prédio e das instalações'),
      (8,  'POP-02', 'PLA', 'TECNO',   'Plano de Gerenciamento de Tecnologias em Saúde'),
      (9,  'POP-02', 'PLA', 'RESID',   'Plano de Gerenciamento de Resíduos (PGRSS)'),
      (10, 'POP-01', 'POP', 'ESTER',   'Processamento dos instrumentais: limpeza, esterilização e rastreabilidade'),
      (11, 'POP-03', 'PRT', 'LIMPE',   'Limpeza e desinfecção de superfícies, ambientes e equipamentos'),
      (12, 'POP-02', 'PLA', 'SEGPA',   'Plano de Segurança do Paciente'),
      (13, 'POP-03', 'PRT', 'MAOS',    'Higiene das mãos, precauções e isolamento'),
      (14, 'POP-03', 'PRT', 'PERFU',   'Acidente com material perfurocortante'),
      (15, 'POP-03', 'PRT', 'URGEN',   'Atendimento e encaminhamento em urgências e emergências'),
      (16, 'POP-02', 'PLA', 'INFEC',   'Plano de prevenção e controle de infecções'),
      (null, 'ORI-01', 'MNF', 'CULT',  'Manifesto cultural da Risarte'),
      (null, 'ORI-02', 'REG', 'INTER', 'Regimento interno')
    ) as x(item, type_code, prefix, sigla, title)
  loop
    if exists (select 1 from public.doc_norms n
                where n.own_code = v.prefix || '-' || v.sigla || '-001') then
      continue;
    end if;
    select id into v_type from public.doc_types where code = v.type_code;
    insert into public.doc_norms (own_code, type_id, title, serie_item)
    values (v.prefix || '-' || v.sigla || '-001', v_type, v.title, v.item)
    returning id into v_norm;
    insert into public.doc_norm_revisions (norm_id, rev_no, body_text)
    values (v_norm, 1, public._doc_norm_skeleton(v.prefix));
    insert into public.doc_norm_events (norm_id, kind, note)
    values (v_norm, 'criado', 'Pacote inicial (G10): esqueleto para o responsável técnico preencher');
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 14) AUDITORIA (0288)
-- -----------------------------------------------------------------------------
insert into public.audit_excluded_tables (schema_name, table_name, motivo) values
  ('public', 'doc_norm_reads', 'Confirmação de leitura (registro próprio, só cresce; o histórico é a própria tabela).'),
  ('public', 'doc_norm_events', 'Linha do tempo dos normativos (registro próprio, só cresce).')
on conflict (schema_name, table_name) do nothing;

select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from public.doc_types where family = 'normativo') as tipos_normativos,
  (select count(*) from public.doc_norms) as normativos,
  (select count(*) from public.doc_norm_revisions where status = 'rascunho') as rascunhos,
  (select count(*) from public.permission_defaults
    where capability in ('acao.documentos.normativos_escrever', 'acao.documentos.normativos_aprovar')) as permissoes,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'doc\_norm%' and cmd <> 'SELECT') as policies_de_escrita,
  (select count(*) from public._doc_checklist_raw((select id from public.clinics where is_active limit 1)) r
    where r.family = 'normativo') as normativo_no_checklist;
