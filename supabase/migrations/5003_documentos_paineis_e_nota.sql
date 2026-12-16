-- =============================================================================
-- 5003 — DOCUMENTOS, DOC3: painéis e nota
-- -----------------------------------------------------------------------------
-- Plano: docs/documentos/DOC3-PLANO.md (F1–F7, aprovadas em 16/12/2026).
--
--   * a NOTA de conformidade (decisões 7 e 8 do plano geral): uma conta só,
--     `_doc_score_of`, sobre as linhas da mesma `_doc_checklist_raw` (5002);
--   * a FOTOGRAFIA diária (`doc_score_snapshots`) e o RETRATO de hoje por
--     unidade e tipo (`doc_status_cache`), gravados pela rotina das 8h: o
--     painel da rede LÊ, não recalcula;
--   * as portas do painel da unidade e do painel da rede (permissão nova
--     `acao.documentos.painel_rede`, sem papel: D2);
--   * "quem fiscaliza" cada tipo (`doc_types.inspected_by`, F7) e o índice do
--     dossiê de fiscalização (`doc_dossier_items`).
--
-- Idempotente: pode rodar duas vezes.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) QUEM FISCALIZA (F7)
-- -----------------------------------------------------------------------------
alter table public.doc_types add column if not exists inspected_by text[] not null default '{}'::text[];

alter table public.doc_types drop constraint if exists doc_types_inspected_by_check;
alter table public.doc_types add constraint doc_types_inspected_by_check check (
  inspected_by <@ array['vigilancia', 'cro', 'bombeiros', 'trabalho', 'prefeitura']::text[]);

-- Pela categoria-raiz; só onde ninguém escolheu ainda.
update public.doc_types t
   set inspected_by = case coalesce(parent.key, cat.key)
                        when 'sanitario' then array['vigilancia']
                        when 'radiologia' then array['vigilancia']
                        when 'cro' then array['cro']
                        when 'bombeiros' then array['bombeiros']
                        when 'pessoas' then array['trabalho']
                        when 'societario' then array['prefeitura']
                        else '{}'::text[] end
  from public.doc_categories cat
  left join public.doc_categories parent on parent.id = cat.parent_id
 where cat.id = t.category_id
   and t.inspected_by = '{}'::text[];

-- As três que a Vigilância costuma pedir junto (alvará, CNES, certidão de RT).
update public.doc_types
   set inspected_by = inspected_by || array['vigilancia']
 where code in ('SOC-04', 'SOC-11', 'CRO-03')
   and not ('vigilancia' = any (inspected_by));

create or replace function public.doc_set_inspected_by(p_type_id uuid, p_bodies text[])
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
  update public.doc_types
     set inspected_by = coalesce((select array_agg(distinct b order by b)
                                    from unnest(coalesce(p_bodies, '{}'::text[])) b
                                   where b is not null), '{}'::text[]),
         updated_at = now(),
         updated_by = v_uid
   where id = p_type_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end;
$$;

revoke execute on function public.doc_set_inspected_by(uuid, text[]) from public, anon, authenticated;
grant execute on function public.doc_set_inspected_by(uuid, text[]) to authenticated;

-- -----------------------------------------------------------------------------
-- 2) A FOTOGRAFIA E O RETRATO
-- -----------------------------------------------------------------------------
-- Uma linha por unidade por dia. Gravar de novo no mesmo dia substitui.
create table if not exists public.doc_score_snapshots (
  clinic_id uuid not null references public.clinics (id),
  day date not null,
  score numeric(5, 1),
  band text not null check (band in ('verde', 'amarelo', 'vermelho', 'sem_nota')),
  earned numeric(10, 1) not null default 0,
  possible integer not null default 0,
  counts jsonb not null default '{}'::jsonb,
  categories jsonb not null default '[]'::jsonb,
  critical jsonb not null default '[]'::jsonb,
  computed_at timestamptz not null default now(),
  primary key (clinic_id, day)
);

create index if not exists doc_score_snapshots_day_idx on public.doc_score_snapshots (day);

-- O retrato de HOJE, unidade × tipo (só os itens que contam ou estão em
-- conferência). Trocado inteiro a cada apuração da unidade.
create table if not exists public.doc_status_cache (
  clinic_id uuid not null references public.clinics (id),
  type_id uuid not null references public.doc_types (id),
  type_code text not null,
  type_name text not null,
  root_category_id uuid,
  root_category_name text,
  criticality smallint not null,
  situacao text not null,
  valid_until date,
  computed_at timestamptz not null default now(),
  primary key (clinic_id, type_id)
);

alter table public.doc_score_snapshots enable row level security;
alter table public.doc_status_cache enable row level security;

-- Leitura: quem vê o módulo na unidade, ou o painel da rede. Nenhuma escrita.
drop policy if exists "doc_score_snapshots_select" on public.doc_score_snapshots;
create policy "doc_score_snapshots_select" on public.doc_score_snapshots
  for select to authenticated using (
    public.doc_can('modulo.documentos', clinic_id)
    or public.doc_can('acao.documentos.painel_rede', clinic_id)
  );

drop policy if exists "doc_status_cache_select" on public.doc_status_cache;
create policy "doc_status_cache_select" on public.doc_status_cache
  for select to authenticated using (
    public.doc_can('acao.documentos.painel_rede', clinic_id)
  );

-- -----------------------------------------------------------------------------
-- 3) A NOTA — uma conta só
-- -----------------------------------------------------------------------------
-- Peso que o item GANHA (numerador) e que ele PODE ganhar (denominador).
-- Em conferência, sem versão anterior valendo, fica fora das duas pontas (F1);
-- em renovação vale metade (decisão 8); não se aplica e fora não contam.
create or replace function public._doc_earned(p_situacao text, p_criticality integer)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_situacao in ('em_dia', 'a_vencer') then p_criticality::numeric
    when p_situacao = 'em_renovacao' then p_criticality::numeric / 2
    else 0::numeric
  end;
$$;

create or replace function public._doc_possible(p_situacao text, p_criticality integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_situacao in ('em_dia', 'a_vencer', 'em_renovacao', 'pendente', 'devolvido', 'vencido')
      then p_criticality
    else 0
  end;
$$;

-- A regra do vermelho (decisão 7, F2): peso 5 vencido, pendente ou devolvido,
-- ou nota abaixo de 70%. Verde: 90% ou mais e nenhum crítico falhando.
create or replace function public._doc_band(p_score numeric, p_possible integer, p_critical_failing boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p_possible, 0) = 0 then 'sem_nota'
    when p_critical_failing or p_score < 70 then 'vermelho'
    when p_score >= 90 then 'verde'
    else 'amarelo'
  end;
$$;

revoke execute on function public._doc_earned(text, integer) from public, anon, authenticated;
revoke execute on function public._doc_possible(text, integer) from public, anon, authenticated;
revoke execute on function public._doc_band(numeric, integer, boolean) from public, anon, authenticated;

-- A conta sobre as linhas do checklist (em jsonb, para a mesma passada servir
-- à fotografia e ao retrato).
create or replace function public._doc_score_of(p_rows jsonb)
returns table (
  score numeric,
  band text,
  earned numeric,
  possible integer,
  counts jsonb,
  categories jsonb,
  critical jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with x as (
    select r.*,
           public._doc_earned(r.situacao, r.criticality) as e,
           public._doc_possible(r.situacao, r.criticality) as p,
           (r.criticality = 5 and r.situacao in ('vencido', 'pendente', 'devolvido')) as falha
      from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as r(
        type_code text, type_name text, root_category_id uuid, root_category_name text,
        root_position integer, criticality integer, situacao text)
  ),
  tot as (
    select coalesce(sum(e), 0) as e, coalesce(sum(p), 0)::integer as p, coalesce(bool_or(falha), false) as falha
      from x
  ),
  cats as (
    select root_category_id, min(root_category_name) as nome, min(root_position) as pos,
           sum(e) as e, sum(p)::integer as p, bool_or(falha) as falha
      from x
     group by root_category_id
    having sum(p) > 0
  )
  select
    case when t.p = 0 then null else round(100 * t.e / t.p, 1) end,
    public._doc_band(case when t.p = 0 then null else round(100 * t.e / t.p, 1) end, t.p, t.falha),
    t.e,
    t.p,
    (select jsonb_build_object(
       'em_dia', count(*) filter (where situacao = 'em_dia'),
       'a_vencer', count(*) filter (where situacao = 'a_vencer'),
       'em_renovacao', count(*) filter (where situacao = 'em_renovacao'),
       'em_conferencia', count(*) filter (where situacao = 'em_conferencia'),
       'pendente', count(*) filter (where situacao = 'pendente'),
       'devolvido', count(*) filter (where situacao = 'devolvido'),
       'vencido', count(*) filter (where situacao = 'vencido'),
       'nao_se_aplica', count(*) filter (where situacao = 'nao_se_aplica'))
       from x),
    coalesce((select jsonb_agg(jsonb_build_object(
                'id', c.root_category_id, 'name', c.nome, 'position', c.pos,
                'score', round(100 * c.e / c.p, 1),
                'band', public._doc_band(round(100 * c.e / c.p, 1), c.p, c.falha),
                'earned', c.e, 'possible', c.p) order by c.pos, c.nome)
                from cats c), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
                'code', x.type_code, 'name', x.type_name, 'situacao', x.situacao)
                order by x.type_code)
                from x where x.falha), '[]'::jsonb)
  from tot t;
$$;

revoke execute on function public._doc_score_of(jsonb) from public, anon, authenticated;

-- As linhas do checklist de uma unidade, prontas para a conta.
create or replace function public._doc_score_rows(p_clinic_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'type_id', r.type_id, 'type_code', r.type_code, 'type_name', r.type_name,
           'root_category_id', r.root_category_id, 'root_category_name', r.root_category_name,
           'root_position', r.root_position, 'criticality', r.criticality,
           'situacao', r.situacao, 'valid_until', r.valid_until)), '[]'::jsonb)
    from public._doc_checklist_raw(p_clinic_id) r;
$$;

revoke execute on function public._doc_score_rows(uuid) from public, anon, authenticated;

-- A nota de AGORA de uma unidade (a porta do painel da unidade).
create or replace function public.doc_score_now(p_clinic_id uuid)
returns table (
  score numeric,
  band text,
  earned numeric,
  possible integer,
  counts jsonb,
  categories jsonb,
  critical jsonb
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
  return query select * from public._doc_score_of(public._doc_score_rows(p_clinic_id));
end;
$$;

revoke execute on function public.doc_score_now(uuid) from public, anon, authenticated;
grant execute on function public.doc_score_now(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4) APURAR — a fotografia e o retrato de uma unidade (uma passada só)
-- -----------------------------------------------------------------------------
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
   where r.situacao not in ('fora', 'nao_se_aplica');
end;
$$;

revoke execute on function public._doc_snapshot_clinic(uuid, date) from public, anon, authenticated;

-- Todas as unidades ativas (ou só as da lista). Erro de uma não para as outras.
create or replace function public._doc_snapshot_all(p_day date, p_clinic_ids uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c record;
  v_n integer := 0;
begin
  for v_c in
    select c.id from public.clinics c
     where c.is_active and (p_clinic_ids is null or c.id = any (p_clinic_ids))
     order by c.name
  loop
    begin
      perform public._doc_snapshot_clinic(v_c.id, p_day);
      v_n := v_n + 1;
    exception when others then
      raise warning 'doc snapshot unidade %: %', v_c.id, sqlerrm;
    end;
  end loop;
  return v_n;
end;
$$;

revoke execute on function public._doc_snapshot_all(date, uuid[]) from public, anon, authenticated;

-- O botão "Apurar agora" do painel da rede: só as unidades do alcance.
create or replace function public.doc_network_snapshot_now()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if (select auth.uid()) is null or not public.doc_can('acao.documentos.painel_rede', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  select array_agg(x) into v_ids from public.doc_clinic_ids('acao.documentos.painel_rede') x;
  return public._doc_snapshot_all(public.today_br(), coalesce(v_ids, '{}'::uuid[]));
end;
$$;

revoke execute on function public.doc_network_snapshot_now() from public, anon, authenticated;
grant execute on function public.doc_network_snapshot_now() to authenticated;

-- -----------------------------------------------------------------------------
-- 5) AS PORTAS DE LEITURA
-- -----------------------------------------------------------------------------
-- A evolução de uma unidade (painel da unidade).
create or replace function public.doc_score_history(p_clinic_id uuid, p_days integer default 365)
returns table (day date, score numeric, band text)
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
  select s.day, s.score, s.band
    from public.doc_score_snapshots s
   where s.clinic_id = p_clinic_id
     and s.day >= public.today_br() - least(greatest(coalesce(p_days, 365), 1), 730)
   order by s.day;
end;
$$;

revoke execute on function public.doc_score_history(uuid, integer) from public, anon, authenticated;
grant execute on function public.doc_score_history(uuid, integer) to authenticated;

-- As unidades do alcance, com a fotografia mais recente de cada uma.
create or replace function public.doc_network_panel()
returns table (
  clinic_id uuid,
  clinic_name text,
  clinic_type text,
  state text,
  city text,
  day date,
  score numeric,
  band text,
  earned numeric,
  possible integer,
  counts jsonb,
  categories jsonb,
  critical jsonb,
  computed_at timestamptz
)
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
  select c.id, c.name, c.type::text, c.state, c.city,
         s.day, s.score, s.band, s.earned, s.possible, s.counts, s.categories, s.critical, s.computed_at
    from public.clinics c
    left join lateral (
      select * from public.doc_score_snapshots x
       where x.clinic_id = c.id
       order by x.day desc limit 1
    ) s on true
   where c.is_active
     and c.id in (select public.doc_clinic_ids('acao.documentos.painel_rede'))
   order by c.name;
end;
$$;

revoke execute on function public.doc_network_panel() from public, anon, authenticated;
grant execute on function public.doc_network_panel() to authenticated;

-- O alcance pedido ∩ o alcance da permissão (nulo = todas do alcance).
create or replace function public._doc_network_scope(p_clinic_ids uuid[])
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(x), '{}'::uuid[])
    from public.doc_clinic_ids('acao.documentos.painel_rede') x
   where p_clinic_ids is null or x = any (p_clinic_ids);
$$;

revoke execute on function public._doc_network_scope(uuid[]) from public, anon, authenticated;

-- A evolução da rede: nota média e quantas em cada cor, por dia.
create or replace function public.doc_network_history(p_clinic_ids uuid[] default null, p_days integer default 365)
returns table (day date, avg_score numeric, verdes integer, amarelas integer, vermelhas integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if (select auth.uid()) is null or not public.doc_can('acao.documentos.painel_rede', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_ids := public._doc_network_scope(p_clinic_ids);
  return query
  select s.day, round(avg(s.score), 1),
         (count(*) filter (where s.band = 'verde'))::integer,
         (count(*) filter (where s.band = 'amarelo'))::integer,
         (count(*) filter (where s.band = 'vermelho'))::integer
    from public.doc_score_snapshots s
   where s.clinic_id = any (v_ids)
     and s.day >= public.today_br() - least(greatest(coalesce(p_days, 365), 1), 730)
   group by s.day
   order by s.day;
end;
$$;

revoke execute on function public.doc_network_history(uuid[], integer) from public, anon, authenticated;
grant execute on function public.doc_network_history(uuid[], integer) to authenticated;

-- Adesão por tipo (do retrato): a mesma conta da nota, tipo a tipo.
create or replace function public.doc_network_adherence(p_clinic_ids uuid[] default null)
returns table (
  type_id uuid,
  type_code text,
  type_name text,
  root_category_name text,
  criticality smallint,
  units integer,
  units_ok integer,
  score numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if (select auth.uid()) is null or not public.doc_can('acao.documentos.painel_rede', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_ids := public._doc_network_scope(p_clinic_ids);
  return query
  select c.type_id, min(c.type_code), min(c.type_name), min(c.root_category_name), max(c.criticality),
         (count(*) filter (where public._doc_possible(c.situacao, c.criticality) > 0))::integer,
         (count(*) filter (where c.situacao in ('em_dia', 'a_vencer')))::integer,
         round(100 * sum(public._doc_earned(c.situacao, c.criticality))
               / nullif(sum(public._doc_possible(c.situacao, c.criticality)), 0), 1)
    from public.doc_status_cache c
   where c.clinic_id = any (v_ids)
   group by c.type_id
  having sum(public._doc_possible(c.situacao, c.criticality)) > 0;
end;
$$;

revoke execute on function public.doc_network_adherence(uuid[]) from public, anon, authenticated;
grant execute on function public.doc_network_adherence(uuid[]) to authenticated;

-- Vencimentos previstos por mês na rede (do retrato), por tipo.
create or replace function public.doc_network_upcoming(p_clinic_ids uuid[] default null, p_months integer default 12)
returns table (
  month date,
  type_id uuid,
  type_code text,
  type_name text,
  units integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_hoje date := public.today_br();
  v_limite date := (public.today_br() + make_interval(months => least(greatest(coalesce(p_months, 12), 1), 24)))::date;
begin
  if (select auth.uid()) is null or not public.doc_can('acao.documentos.painel_rede', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_ids := public._doc_network_scope(p_clinic_ids);
  return query
  select date_trunc('month', c.valid_until)::date, c.type_id, min(c.type_code), min(c.type_name),
         count(distinct c.clinic_id)::integer
    from public.doc_status_cache c
   where c.clinic_id = any (v_ids)
     and c.valid_until is not null
     and c.valid_until >= v_hoje
     and c.valid_until <= v_limite
     and c.situacao in ('em_dia', 'a_vencer', 'em_renovacao')
   group by 1, c.type_id
   order by 1, 3;
end;
$$;

revoke execute on function public.doc_network_upcoming(uuid[], integer) from public, anon, authenticated;
grant execute on function public.doc_network_upcoming(uuid[], integer) to authenticated;

-- A conferência e a regularização (F6). Sai das versões, não do retrato.
--   * fila: versões de peso 5 esperando, e há quantos dias a mais antiga;
--   * conferência: dias entre o envio e a decisão, nos últimos 90 dias;
--   * regularização: dias entre o vencimento de uma versão que valia e a
--     chegada da versão nova que vale, nos últimos 12 meses (só as que
--     chegaram DEPOIS de vencer; as que chegaram antes contam à parte).
create or replace function public.doc_regularization_stats(p_clinic_ids uuid[] default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_hoje date := public.today_br();
  v_out jsonb;
begin
  if (select auth.uid()) is null or not public.doc_can('acao.documentos.painel_rede', null) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_ids := public._doc_network_scope(p_clinic_ids);

  with docs as (
    select d.id from public.doc_documents d where d.clinic_id = any (v_ids)
  ),
  fila as (
    select v.created_at
      from public.doc_versions v
      join docs d on d.id = v.document_id
     where v.needs_review
       and not exists (select 1 from public.doc_version_reviews r where r.version_id = v.id)
       and not exists (select 1 from public.doc_versions x
                        where x.document_id = v.document_id and x.version_no > v.version_no)
  ),
  conferidas as (
    select extract(epoch from (r.reviewed_at - v.created_at)) / 86400.0 as dias
      from public.doc_versions v
      join docs d on d.id = v.document_id
      join public.doc_version_reviews r on r.version_id = v.id
     where r.reviewed_at >= now() - interval '90 days'
  ),
  validas as (
    -- Versão que valeu: não precisava de conferência, ou foi aceita.
    select v.document_id, v.version_no, v.valid_until,
           coalesce(r.reviewed_at, v.created_at)::date as passou_a_valer
      from public.doc_versions v
      join docs d on d.id = v.document_id
      left join public.doc_version_reviews r on r.version_id = v.id
     where not v.needs_review or r.decision = 'aceita'
  ),
  trocas as (
    select n.passou_a_valer - p.valid_until as dias
      from validas n
      join lateral (
        select a.valid_until from validas a
         where a.document_id = n.document_id and a.version_no < n.version_no
         order by a.version_no desc limit 1
      ) p on true
     where p.valid_until is not null
       and n.passou_a_valer >= v_hoje - 365
  )
  select jsonb_build_object(
    'fila', (select count(*) from fila),
    'fila_mais_antiga_dias', (select max(v_hoje - created_at::date) from fila),
    'conferencia_media_dias', (select round(avg(dias)::numeric, 1) from conferidas),
    'conferidas', (select count(*) from conferidas),
    'regularizacao_media_dias', (select round(avg(dias)::numeric, 1) from trocas where dias > 0),
    'regularizadas_depois', (select count(*) from trocas where dias > 0),
    'renovadas_antes', (select count(*) from trocas where dias <= 0)
  ) into v_out;
  return v_out;
end;
$$;

revoke execute on function public.doc_regularization_stats(uuid[]) from public, anon, authenticated;
grant execute on function public.doc_regularization_stats(uuid[]) to authenticated;

-- -----------------------------------------------------------------------------
-- 6) O DOSSIÊ DE FISCALIZAÇÃO — o índice e os arquivos que podem entrar
-- -----------------------------------------------------------------------------
-- Só o que quem pede pode ver; o nível "pessoal" nunca entra (aparece no
-- índice como sob guarda da unidade). Ordem: peso (5, 3, 1) e código.
create or replace function public.doc_dossier_items(p_clinic_id uuid, p_body text)
returns table (
  type_id uuid,
  type_code text,
  type_name text,
  criticality smallint,
  situacao text,
  motivo text,
  document_code text,
  version_no integer,
  issued_on date,
  valid_until date,
  number text,
  issuer text,
  visible boolean,
  file_path text,
  file_name text,
  file_mime text,
  file_size bigint,
  has_text boolean,
  renewal_number text,
  renewal_requested_on date,
  renewal_file_path text,
  renewal_file_name text,
  renewal_file_mime text,
  renewal_file_size bigint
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
    select ck.*, t.inspected_by,
           (ck.secrecy <> 'pessoal' and public.doc_can_see_secrecy(ck.secrecy, p_clinic_id)) as vis
      from public._doc_checklist_raw(p_clinic_id) ck
      join public.doc_types t on t.id = ck.type_id
     where ck.situacao <> 'fora'
       and p_body = any (t.inspected_by)
  )
  select r.type_id, r.type_code, r.type_name, r.criticality, r.situacao, r.motivo,
         r.document_code, r.version_no, r.issued_on, r.valid_until,
         case when r.vis then v.number end,
         case when r.vis then v.issuer end,
         r.vis,
         case when r.vis then v.file_path end,
         case when r.vis then v.file_name end,
         case when r.vis then v.file_mime end,
         case when r.vis then v.file_size end,
         (r.vis and nullif(btrim(v.body_text), '') is not null),
         case when r.vis then rn.number end,
         case when r.vis then rn.requested_on end,
         case when r.vis then rn.file_path end,
         case when r.vis then rn.file_name end,
         case when r.vis then rn.file_mime end,
         case when r.vis then rn.file_size end
    from r
    left join public.doc_documents d on d.id = r.document_id
    left join public.doc_versions v on v.id = d.current_version_id
    left join public.doc_renewals rn on rn.id = r.renewal_id
   order by r.criticality desc, r.type_code;
end;
$$;

revoke execute on function public.doc_dossier_items(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_dossier_items(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) A ROTINA DIÁRIA — recriada a partir da 5002, com a fotografia no começo
-- -----------------------------------------------------------------------------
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

  return jsonb_build_object('avisos', v_avisos, 'erros', v_erros, 'dia', v_hoje, 'fotos', v_fotos);
end;
$$;


revoke execute on function public.doc_daily_run(date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 8) PERMISSÃO NOVA (D2: nasce sem papel)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles)
values ('acao.documentos.painel_rede', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 9) AUDITORIA (0288): as duas tabelas novas são derivadas
-- -----------------------------------------------------------------------------
insert into public.audit_excluded_tables (schema_name, table_name, motivo) values
  ('public', 'doc_score_snapshots', 'Fotografia diária da nota de conformidade (derivada do checklist; refeita pela rotina).'),
  ('public', 'doc_status_cache', 'Retrato de hoje do checklist por unidade e tipo (derivado; trocado a cada apuração).')
on conflict (schema_name, table_name) do nothing;

select public.audit_attach_all();

-- A primeira fotografia: hoje, todas as unidades ativas.
select public._doc_snapshot_all(public.today_br());

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from pg_tables where schemaname = 'public' and tablename like 'doc\_%') as tabelas,
  (select count(*) from public.doc_types where inspected_by <> '{}') as tipos_com_orgao,
  (select count(*) from public.doc_types where 'vigilancia' = any (inspected_by)) as tipos_da_vigilancia,
  (select count(*) from public.doc_score_snapshots where day = public.today_br())
    = (select count(*) from public.clinics where is_active) as fotografia_de_hoje,
  (select count(*) from public.permission_defaults where capability = 'acao.documentos.painel_rede') as permissao,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'doc\_%' and cmd <> 'SELECT') as policies_de_escrita;
