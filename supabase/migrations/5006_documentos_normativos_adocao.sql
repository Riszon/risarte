-- =============================================================================
-- 5006 — DOCUMENTOS (DOC4b): a unidade adota, a pergunta de verificação, a
-- Série no checklist e a leitura nos painéis
-- (plano `docs/documentos/DOC4-PLANO.md`, seções 4.2, 6, 7 e 8; G4, G7, G9).
--
-- O que entra:
--   1. ADOÇÃO (G4): o responsável da unidade clica "Adoto este documento na
--      unidade". Uma adoção por unidade e por revisão; revisão nova que exige
--      leitura pede adoção nova (correção, não). A unidade pode escrever a
--      seção "Na unidade" (complemento), sem editar o texto da rede.
--   2. PERGUNTA DE VERIFICAÇÃO (G7): múltipla escolha, com a resposta certa.
--      Obrigatória no normativo crítico (peso 5 do tipo); opcional nos outros.
--      Errou: tenta de novo, sem limite; cada tentativa fica registrada; a
--      leitura só conta depois do acerto.
--   3. SAN-03 PELOS NORMATIVOS (G9): a Série fica em dia quando os normativos
--      da Série estão publicados para a unidade, adotados e com a revisão em
--      dia. O papel anexado vale até a data dele.
--   4. A REVISÃO VENCIDA ENTRA NA NOTA (G9): uma linha por TIPO normativo com
--      algo publicado para a unidade ("em dia" ou "vencido", com o peso do
--      tipo). Leitura pendente não entra na nota.
--   5. PAINÉIS (seção 8): leitura por função e atrasados na unidade; leitura
--      por unidade e por documento na rede; adoção e leitura por unidade na
--      ficha do normativo; as colunas de leitura na fotografia diária.
--
-- ⚠️ `_doc_checklist_raw` é recriada a partir da 5004 (o filtro da família
-- continua; as linhas normativas entram por um segundo `return query`).
-- Ao recriar, partir DESTA.
-- ⚠️ A regra de linha das tabelas novas chama só `doc_norm_i_edit()` (5005),
-- aberta a quem está logado (AP229).
--
-- Idempotente. Não apaga dado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) A PERGUNTA DE VERIFICAÇÃO na revisão
-- -----------------------------------------------------------------------------
alter table public.doc_norm_revisions add column if not exists check_question text;
alter table public.doc_norm_revisions add column if not exists check_options text[];
alter table public.doc_norm_revisions add column if not exists check_answer smallint;

alter table public.doc_norm_revisions drop constraint if exists doc_norm_revisions_check_question;
alter table public.doc_norm_revisions add constraint doc_norm_revisions_check_question check (
  (check_question is null and check_options is null and check_answer is null)
  or (check_question is not null
      and length(btrim(check_question)) between 5 and 500
      and cardinality(check_options) between 2 and 6
      and check_answer between 1 and cardinality(check_options))
);

-- A revisão publicada não muda (5004) — agora também a pergunta.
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
       and new.published_at is not distinct from old.published_at
       and new.check_question is not distinct from old.check_question
       and new.check_options is not distinct from old.check_options
       and new.check_answer is not distinct from old.check_answer then
      return new;
    end if;
    raise exception 'REVISION_IMMUTABLE';
  end if;
  return new;
end;
$$;

revoke execute on function public._doc_norm_revision_guard() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2) AS TABELAS NOVAS
-- -----------------------------------------------------------------------------
-- Cada resposta à pergunta (certa ou errada). Só cresce.
create table if not exists public.doc_norm_read_attempts (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.doc_norm_revisions (id),
  norm_id uuid not null references public.doc_norms (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  answer smallint not null,
  correct boolean not null,
  at timestamptz not null default now()
);

create index if not exists doc_norm_read_attempts_idx on public.doc_norm_read_attempts (revision_id, user_id);

-- A adoção pela unidade: por revisão. Só cresce.
create table if not exists public.doc_norm_adoptions (
  revision_id uuid not null references public.doc_norm_revisions (id),
  clinic_id uuid not null references public.clinics (id),
  norm_id uuid not null references public.doc_norms (id),
  adopted_by uuid references public.profiles (id) on delete set null,
  adopted_at timestamptz not null default now(),
  primary key (revision_id, clinic_id)
);

create index if not exists doc_norm_adoptions_norm_idx on public.doc_norm_adoptions (norm_id, clinic_id);

-- A seção "Na unidade" (complemento). Uma por normativo e unidade.
create table if not exists public.doc_norm_unit_notes (
  norm_id uuid not null references public.doc_norms (id),
  clinic_id uuid not null references public.clinics (id),
  body_text text not null check (length(btrim(body_text)) between 1 and 5000),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (norm_id, clinic_id)
);

drop trigger if exists doc_norm_read_attempts_append_only on public.doc_norm_read_attempts;
create trigger doc_norm_read_attempts_append_only
  before update or delete on public.doc_norm_read_attempts
  for each row execute function public._doc_norm_append_only();

drop trigger if exists doc_norm_adoptions_append_only on public.doc_norm_adoptions;
create trigger doc_norm_adoptions_append_only
  before update or delete on public.doc_norm_adoptions
  for each row execute function public._doc_norm_append_only();

-- Os eventos novos na linha do tempo.
alter table public.doc_norm_events drop constraint if exists doc_norm_events_kind_check;
alter table public.doc_norm_events add constraint doc_norm_events_kind_check check (kind in (
  'criado', 'enviado_revisao', 'enviado_aprovacao', 'devolvido', 'publicado',
  'revisado_sem_mudanca', 'retirado', 'publico_alterado', 'rascunho_descartado',
  'nova_revisao', 'adotado', 'complemento_alterado'));

-- Leitura direta: só quem escreve ou aprova (a mesma porta da 5005). A unidade
-- e a equipe leem pelas funções, que conferem a permissão e o público.
alter table public.doc_norm_read_attempts enable row level security;
alter table public.doc_norm_adoptions enable row level security;
alter table public.doc_norm_unit_notes enable row level security;

drop policy if exists doc_norm_read_attempts_select on public.doc_norm_read_attempts;
create policy doc_norm_read_attempts_select on public.doc_norm_read_attempts
  for select to authenticated
  using (user_id = (select auth.uid()) or public.doc_norm_i_edit());

drop policy if exists doc_norm_adoptions_select on public.doc_norm_adoptions;
create policy doc_norm_adoptions_select on public.doc_norm_adoptions
  for select to authenticated
  using (public.doc_norm_i_edit());

drop policy if exists doc_norm_unit_notes_select on public.doc_norm_unit_notes;
create policy doc_norm_unit_notes_select on public.doc_norm_unit_notes
  for select to authenticated
  using (public.doc_norm_i_edit());

-- -----------------------------------------------------------------------------
-- 3) AS REGRAS DE APOIO (internas)
-- -----------------------------------------------------------------------------
-- A revisão do normativo passou do prazo?
create or replace function public._doc_norm_review_overdue(p_norm_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select t.review_months is not null and n.reviewed_on is not null
           and (n.reviewed_on + make_interval(months => t.review_months))::date < public.today_br()
      from public.doc_norms n join public.doc_types t on t.id = n.type_id
     where n.id = p_norm_id), false);
$$;

revoke execute on function public._doc_norm_review_overdue(uuid) from public, anon, authenticated;

-- A unidade adotou a revisão que vale? A revisão que pede leitura também pede
-- adoção (G4: correção não pede).
create or replace function public._doc_norm_adopted(p_norm_id uuid, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.doc_norm_adoptions a
      join public.doc_norm_revisions ar on ar.id = a.revision_id
     where a.norm_id = p_norm_id and a.clinic_id = p_clinic_id
       and ar.rev_no >= coalesce(
         (select q.rev_no from public._doc_norm_required_rev(p_norm_id) q),
         (select r.rev_no from public.doc_norms n
            join public.doc_norm_revisions r on r.id = n.current_revision_id
           where n.id = p_norm_id), 1)
  );
$$;

revoke execute on function public._doc_norm_adopted(uuid, uuid) from public, anon, authenticated;

-- Os normativos publicados para a unidade, com a adoção e o complemento.
create or replace function public._doc_norm_unit_norms(p_clinic_id uuid)
returns table (
  norm_id uuid, code text, own_code text, title text, type_id uuid, type_name text,
  serie_item smallint, for_patients boolean, rev_no integer,
  adopted boolean, adopted_rev_no integer, adopted_at timestamptz, adopted_by uuid,
  review_overdue boolean, next_review_on date,
  unit_note text, unit_note_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.code, n.own_code, n.title, n.type_id, t.name, n.serie_item, n.for_patients, cur.rev_no,
         (not n.for_patients and public._doc_norm_adopted(n.id, p_clinic_id)),
         ad.rev_no, ad.adopted_at, ad.adopted_by,
         public._doc_norm_review_overdue(n.id),
         case when t.review_months is not null and n.reviewed_on is not null
              then (n.reviewed_on + make_interval(months => t.review_months))::date end,
         un.body_text, un.updated_at
    from public.doc_norms n
    join public.doc_types t on t.id = n.type_id
    join public.doc_norm_revisions cur on cur.id = n.current_revision_id
    left join lateral (
      select ar.rev_no, a.adopted_at, a.adopted_by
        from public.doc_norm_adoptions a
        join public.doc_norm_revisions ar on ar.id = a.revision_id
       where a.norm_id = n.id and a.clinic_id = p_clinic_id
       order by ar.rev_no desc limit 1
    ) ad on true
    left join public.doc_norm_unit_notes un on un.norm_id = n.id and un.clinic_id = p_clinic_id
   where n.retired_at is null
     and public._doc_norm_in_audience(n.id, p_clinic_id);
$$;

revoke execute on function public._doc_norm_unit_norms(uuid) from public, anon, authenticated;

-- A Série na unidade (G9): quantos normativos da Série existem na rede e
-- quantos estão publicados para a unidade, adotados e com a revisão em dia.
create or replace function public._doc_norm_serie_summary(p_clinic_id uuid)
returns table (total integer, ok integer, vencidos integer, faltam text, next_review_on date)
language sql
stable
security definer
set search_path = ''
as $$
  with s as (
    select n.id, n.own_code, n.serie_item,
           n.current_revision_id is not null as publicado,
           n.current_revision_id is not null and public._doc_norm_in_audience(n.id, p_clinic_id) as no_publico,
           public._doc_norm_adopted(n.id, p_clinic_id) as adotado,
           public._doc_norm_review_overdue(n.id) as vencido,
           case when t.review_months is not null and n.reviewed_on is not null
                then (n.reviewed_on + make_interval(months => t.review_months))::date end as proxima
      from public.doc_norms n
      join public.doc_types t on t.id = n.type_id
     where n.retired_at is null and n.serie_item is not null and not n.for_patients
  )
  select count(*)::integer,
         (count(*) filter (where no_publico and adotado and not vencido))::integer,
         (count(*) filter (where no_publico and adotado and vencido))::integer,
         string_agg(own_code || case when not publicado then ' (não publicado)'
                                     when not no_publico then ' (não publicado para a unidade)'
                                     else ' (falta adotar)' end, ', ' order by serie_item, own_code)
           filter (where not (no_publico and adotado)),
         min(proxima) filter (where no_publico and adotado)
    from s;
$$;

revoke execute on function public._doc_norm_serie_summary(uuid) from public, anon, authenticated;

-- A função da pessoa na unidade (a principal primeiro), para o painel.
create or replace function public._doc_norm_role_in(p_user uuid, p_clinic_id uuid)
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select ucr.role
    from public.user_clinic_roles_all ucr
   where ucr.user_id = p_user and ucr.clinic_id = p_clinic_id
     and (ucr.ends_at is null or ucr.ends_at > now())
   order by (ucr.assignment_kind = 'principal') desc, ucr.created_at
   limit 1;
$$;

revoke execute on function public._doc_norm_role_in(uuid, uuid) from public, anon, authenticated;

-- Todos os pares pessoa × normativo de hoje (normativos publicados, para a
-- equipe), com "leu" e "atrasada". Uma passada por normativo: é o que os
-- painéis e a fotografia somam. O prazo é o da 5004 (15 dias).
create or replace function public._doc_norm_all_targets(p_clinic_ids uuid[] default null)
returns table (norm_id uuid, user_id uuid, clinic_id uuid, since date, has_read boolean, atrasado boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, t.user_id, t.clinic_id, t.since, t.has_read,
         (not t.has_read and public.today_br() - t.since >= 15)
    from public.doc_norms n
    cross join lateral public._doc_norm_targets(n.id) t
   where n.retired_at is null and n.current_revision_id is not null and not n.for_patients
     and (p_clinic_ids is null or t.clinic_id = any (p_clinic_ids));
$$;

revoke execute on function public._doc_norm_all_targets(uuid[]) from public, anon, authenticated;

-- Quem vê a tela "POPs na unidade": quem vê o módulo, quem adota ou quem
-- escreve/aprova os normativos.
create or replace function public._doc_norm_unit_viewer(p_user uuid, p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and (
    public._doc_user_can(p_user, 'modulo.documentos', p_clinic_id)
    or public._doc_user_can(p_user, 'acao.documentos.normativos_adotar', p_clinic_id)
    or public._doc_norm_editor(p_user));
$$;

revoke execute on function public._doc_norm_unit_viewer(uuid, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4) A PERGUNTA: gravar no rascunho, exigir no envio, levar para a revisão nova
-- -----------------------------------------------------------------------------
create or replace function public.doc_norm_set_question(
  p_revision_id uuid,
  p_question text,
  p_options text[],
  p_answer integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._doc_norm_require('acao.documentos.normativos_escrever');
  v_rev public.doc_norm_revisions := public._doc_norm_open_draft(p_revision_id);
  v_opts text[];
begin
  if v_rev.status <> 'rascunho' then
    raise exception 'NOT_DRAFT';
  end if;
  if nullif(btrim(coalesce(p_question, '')), '') is null then
    update public.doc_norm_revisions
       set check_question = null, check_options = null, check_answer = null,
           updated_at = now(), updated_by = v_uid
     where id = v_rev.id;
    return;
  end if;
  select coalesce(array_agg(left(btrim(o), 300) order by i), '{}'::text[]) into v_opts
    from unnest(coalesce(p_options, '{}'::text[])) with ordinality as x(o, i)
   where nullif(btrim(o), '') is not null;
  if length(btrim(p_question)) not between 5 and 500
     or cardinality(v_opts) not between 2 and 6
     or cardinality(v_opts) <> cardinality(coalesce(p_options, '{}'::text[]))
     or p_answer is null or p_answer not between 1 and cardinality(v_opts) then
    raise exception 'BAD_QUESTION';
  end if;
  update public.doc_norm_revisions
     set check_question = btrim(p_question), check_options = v_opts, check_answer = p_answer,
         updated_at = now(), updated_by = v_uid
   where id = v_rev.id;
end;
$$;

revoke execute on function public.doc_norm_set_question(uuid, text, text[], integer) from public, anon, authenticated;
grant execute on function public.doc_norm_set_question(uuid, text, text[], integer) to authenticated;

-- Enviar (5004) + a pergunta é obrigatória no crítico (peso 5 do tipo).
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
  if v_rev.check_question is null and exists (
       select 1 from public.doc_norms n join public.doc_types t on t.id = n.type_id
        where n.id = v_rev.norm_id and t.criticality = 5 and not n.for_patients) then
    raise exception 'QUESTION_REQUIRED';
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

-- Revisão nova (5004) + leva a pergunta junto.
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
    (norm_id, rev_no, body_text, file_path, file_name, file_mime, file_size,
     check_question, check_options, check_answer, created_by, updated_by)
  values (p_norm_id, (select max(rev_no) + 1 from public.doc_norm_revisions where norm_id = p_norm_id),
          v_cur.body_text, v_cur.file_path, v_cur.file_name, v_cur.file_mime, v_cur.file_size,
          v_cur.check_question, v_cur.check_options, v_cur.check_answer, v_uid, v_uid)
  returning id into v_id;
  insert into public.doc_norm_events (norm_id, revision_id, kind, actor) values (p_norm_id, v_id, 'nova_revisao', v_uid);
  return v_id;
end;
$$;

revoke execute on function public.doc_norm_new_revision(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_new_revision(uuid) to authenticated;

-- A pergunta do rascunho (para quem escreve; a resposta certa não sai daqui
-- para quem só lê).
create or replace function public.doc_norm_draft_question(p_revision_id uuid)
returns table (check_question text, check_options text[], check_answer smallint, critical boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.check_question, r.check_options, r.check_answer, t.criticality = 5
    from public.doc_norm_revisions r
    join public.doc_norms n on n.id = r.norm_id
    join public.doc_types t on t.id = n.type_id
   where r.id = p_revision_id and public._doc_norm_editor((select auth.uid()));
$$;

revoke execute on function public.doc_norm_draft_question(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_draft_question(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5) CONFIRMAR A LEITURA com a pergunta
-- -----------------------------------------------------------------------------
-- A porta antiga (5004) continua para o documento SEM pergunta; com pergunta,
-- pede a resposta (a tela nova usa `doc_norm_confirm_reading`).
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
  if v_rev.check_question is not null then
    raise exception 'ANSWER_REQUIRED';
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

-- "Li e entendi", com a resposta quando há pergunta. Resposta errada NÃO é
-- erro (o registro da tentativa precisa ficar): devolve ok = false.
create or replace function public.doc_norm_confirm_reading(p_revision_id uuid, p_answer integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_rev public.doc_norm_revisions;
  v_norm public.doc_norms;
  v_at timestamptz;
  v_certa boolean;
  v_tent integer;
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

  select read_at into v_at from public.doc_norm_reads where revision_id = v_rev.id and user_id = v_uid;
  if v_at is not null then
    return jsonb_build_object('ok', true, 'read_at', v_at);
  end if;

  if v_rev.check_question is not null then
    if p_answer is null then
      raise exception 'ANSWER_REQUIRED';
    end if;
    if p_answer not between 1 and cardinality(v_rev.check_options) then
      raise exception 'BAD_ANSWER';
    end if;
    v_certa := p_answer = v_rev.check_answer;
    insert into public.doc_norm_read_attempts (revision_id, norm_id, user_id, answer, correct)
    values (v_rev.id, v_norm.id, v_uid, p_answer, v_certa);
    select count(*)::integer into v_tent from public.doc_norm_read_attempts
     where revision_id = v_rev.id and user_id = v_uid;
    if not v_certa then
      return jsonb_build_object('ok', false, 'attempts', v_tent);
    end if;
  end if;

  insert into public.doc_norm_reads (revision_id, user_id, norm_id)
  values (v_rev.id, v_uid, v_norm.id)
  on conflict (revision_id, user_id) do nothing;
  select read_at into v_at from public.doc_norm_reads where revision_id = v_rev.id and user_id = v_uid;
  return jsonb_build_object('ok', true, 'read_at', v_at, 'attempts', v_tent);
end;
$$;

revoke execute on function public.doc_norm_confirm_reading(uuid, integer) from public, anon, authenticated;
grant execute on function public.doc_norm_confirm_reading(uuid, integer) to authenticated;

-- Abrir para ler (5004) + a pergunta (sem a resposta certa), as tentativas e
-- a seção "Na unidade" da unidade da pessoa.
drop function if exists public.doc_norm_read_view(text);
create or replace function public.doc_norm_read_view(p_code text)
returns table (
  norm_id uuid, code text, own_code text, title text, type_name text,
  revision_id uuid, rev_no integer, body_text text, file_name text, file_mime text, has_file boolean,
  change_note text, published_on date, approved_by_name text, author_name text, reviewer_name text,
  reviewed_on date, next_review_on date, for_patients boolean,
  must_read boolean, li boolean, read_at timestamptz, since date,
  check_question text, check_options text[], attempts integer,
  unit_name text, unit_note text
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
         coalesce(v_target.has_read, false), v_target.read_at, v_target.since,
         r.check_question, r.check_options,
         (select count(*)::integer from public.doc_norm_read_attempts x
           where x.revision_id = r.id and x.user_id = v_uid),
         c.name, un.body_text
    from public.doc_norm_revisions r
    join public.doc_types t on t.id = v_norm.type_id
    left join public.profiles pa on pa.id = r.approved_by
    left join public.profiles pc on pc.id = coalesce(r.submitted_by, r.created_by)
    left join public.profiles pr on pr.id = r.reviewed_by
    left join public.clinics c on c.id = v_target.clinic_id
    left join public.doc_norm_unit_notes un on un.norm_id = v_norm.id and un.clinic_id = v_target.clinic_id
   where r.id = v_norm.current_revision_id;
end;
$$;

revoke execute on function public.doc_norm_read_view(text) from public, anon, authenticated;
grant execute on function public.doc_norm_read_view(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 6) A UNIDADE ADOTA E ESCREVE O COMPLEMENTO (G4)
-- -----------------------------------------------------------------------------
create or replace function public.doc_norm_adopt(p_norm_id uuid, p_clinic_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_norm public.doc_norms;
  v_at timestamptz;
  v_clinic text;
begin
  if v_uid is null or not public._doc_user_can(v_uid, 'acao.documentos.normativos_adotar', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_norm from public.doc_norms where id = p_norm_id for update;
  if v_norm.id is null or v_norm.current_revision_id is null or v_norm.retired_at is not null then
    raise exception 'NOT_PUBLISHED';
  end if;
  if v_norm.for_patients or not public._doc_norm_in_audience(v_norm.id, p_clinic_id) then
    raise exception 'NOT_FOR_UNIT';
  end if;
  select name into v_clinic from public.clinics where id = p_clinic_id and is_active;
  if v_clinic is null then
    raise exception 'CLINIC_NOT_FOUND';
  end if;

  insert into public.doc_norm_adoptions (revision_id, clinic_id, norm_id, adopted_by)
  values (v_norm.current_revision_id, p_clinic_id, v_norm.id, v_uid)
  on conflict (revision_id, clinic_id) do nothing;
  if found then
    insert into public.doc_norm_events (norm_id, revision_id, kind, note, actor)
    values (v_norm.id, v_norm.current_revision_id, 'adotado', v_clinic, v_uid);
  end if;
  select adopted_at into v_at from public.doc_norm_adoptions
   where revision_id = v_norm.current_revision_id and clinic_id = p_clinic_id;
  return v_at;
end;
$$;

revoke execute on function public.doc_norm_adopt(uuid, uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_adopt(uuid, uuid) to authenticated;

-- A seção "Na unidade". Texto vazio tira a seção.
create or replace function public.doc_norm_set_unit_note(p_norm_id uuid, p_clinic_id uuid, p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_norm public.doc_norms;
  v_clinic text;
  v_txt text := nullif(btrim(coalesce(p_text, '')), '');
begin
  if v_uid is null or not public._doc_user_can(v_uid, 'acao.documentos.normativos_adotar', p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_norm from public.doc_norms where id = p_norm_id;
  if v_norm.id is null or v_norm.current_revision_id is null or v_norm.retired_at is not null then
    raise exception 'NOT_PUBLISHED';
  end if;
  if not public._doc_norm_in_audience(v_norm.id, p_clinic_id) then
    raise exception 'NOT_FOR_UNIT';
  end if;
  if length(coalesce(v_txt, '')) > 5000 then
    raise exception 'NOTE_TOO_LONG';
  end if;
  select name into v_clinic from public.clinics where id = p_clinic_id;

  if v_txt is null then
    delete from public.doc_norm_unit_notes where norm_id = p_norm_id and clinic_id = p_clinic_id;
  else
    insert into public.doc_norm_unit_notes (norm_id, clinic_id, body_text, updated_by)
    values (p_norm_id, p_clinic_id, v_txt, v_uid)
    on conflict (norm_id, clinic_id) do update
      set body_text = excluded.body_text, updated_at = now(), updated_by = v_uid;
  end if;
  insert into public.doc_norm_events (norm_id, revision_id, kind, note, actor)
  values (p_norm_id, v_norm.current_revision_id, 'complemento_alterado', v_clinic, v_uid);
end;
$$;

revoke execute on function public.doc_norm_set_unit_note(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.doc_norm_set_unit_note(uuid, uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) AS PORTAS DOS PAINÉIS
-- -----------------------------------------------------------------------------
-- As unidades que a pessoa pode abrir na tela "POPs na unidade".
create or replace function public.doc_norm_unit_choices()
returns table (id uuid, name text, can_adopt boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name,
         public._doc_user_can((select auth.uid()), 'acao.documentos.normativos_adotar', c.id)
    from public.clinics c
   where c.is_active and public._doc_norm_unit_viewer((select auth.uid()), c.id)
   order by c.type desc, c.name;
$$;

revoke execute on function public.doc_norm_unit_choices() from public, anon, authenticated;
grant execute on function public.doc_norm_unit_choices() to authenticated;

-- Os normativos da unidade, com a adoção, o complemento e a leitura da equipe.
create or replace function public.doc_norm_unit_view(p_clinic_id uuid)
returns table (
  norm_id uuid, code text, own_code text, title text, type_name text,
  serie_item smallint, for_patients boolean, rev_no integer,
  adopted boolean, adopted_rev_no integer, adopted_at timestamptz, adopted_by_name text,
  review_overdue boolean, next_review_on date, unit_note text, unit_note_at timestamptz,
  publico integer, leram integer, atrasados integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public._doc_norm_unit_viewer((select auth.uid()), p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  with alvo as (
    select * from public._doc_norm_all_targets(array[p_clinic_id])
  )
  select u.norm_id, u.code, u.own_code, u.title, u.type_name, u.serie_item, u.for_patients, u.rev_no,
         u.adopted, u.adopted_rev_no, u.adopted_at, p.full_name,
         u.review_overdue, u.next_review_on, u.unit_note, u.unit_note_at,
         (select count(*)::integer from alvo a where a.norm_id = u.norm_id),
         (select count(*)::integer from alvo a where a.norm_id = u.norm_id and a.has_read),
         (select count(*)::integer from alvo a where a.norm_id = u.norm_id and a.atrasado)
    from public._doc_norm_unit_norms(p_clinic_id) u
    left join public.profiles p on p.id = u.adopted_by
   order by u.serie_item nulls last, u.own_code;
end;
$$;

revoke execute on function public.doc_norm_unit_view(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_unit_view(uuid) to authenticated;

-- A leitura da equipe da unidade por função ("ASB: 3 de 4"), contando pares
-- pessoa × documento.
create or replace function public.doc_norm_unit_reading(p_clinic_id uuid)
returns table (role public.user_role, pessoas integer, publico integer, leram integer, atrasados integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public._doc_norm_unit_viewer((select auth.uid()), p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select r.role, count(distinct a.user_id)::integer, count(*)::integer,
         (count(*) filter (where a.has_read))::integer,
         (count(*) filter (where a.atrasado))::integer
    from public._doc_norm_all_targets(array[p_clinic_id]) a
    cross join lateral (select public._doc_norm_role_in(a.user_id, p_clinic_id) as role) r
   group by r.role
   order by r.role;
end;
$$;

revoke execute on function public.doc_norm_unit_reading(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_unit_reading(uuid) to authenticated;

-- Quem está com a leitura atrasada na unidade (nome, função e documento).
create or replace function public.doc_norm_unit_late(p_clinic_id uuid)
returns table (user_name text, role public.user_role, code text, own_code text, title text, since date, dias integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public._doc_norm_unit_viewer((select auth.uid()), p_clinic_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select p.full_name, public._doc_norm_role_in(a.user_id, p_clinic_id), n.code, n.own_code, n.title,
         a.since, (public.today_br() - a.since)::integer
    from public._doc_norm_all_targets(array[p_clinic_id]) a
    join public.doc_norms n on n.id = a.norm_id
    join public.profiles p on p.id = a.user_id
   where a.atrasado
   order by a.since, p.full_name, n.own_code;
end;
$$;

revoke execute on function public.doc_norm_unit_late(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_unit_late(uuid) to authenticated;

-- Na rede: a leitura e a adoção por unidade (alcance do painel da rede).
create or replace function public.doc_norm_network_by_unit(p_clinic_ids uuid[] default null)
returns table (
  clinic_id uuid, clinic_name text, publico integer, leram integer, atrasados integer,
  documentos integer, adotados integer, serie_total integer, serie_ok integer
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
  with alvo as (select * from public._doc_norm_all_targets(v_ids))
  select c.id, c.name,
         (select count(*)::integer from alvo a where a.clinic_id = c.id),
         (select count(*)::integer from alvo a where a.clinic_id = c.id and a.has_read),
         (select count(*)::integer from alvo a where a.clinic_id = c.id and a.atrasado),
         (select count(*)::integer from public._doc_norm_unit_norms(c.id) u where not u.for_patients),
         (select count(*)::integer from public._doc_norm_unit_norms(c.id) u where u.adopted),
         s.total, s.ok
    from public.clinics c
    cross join lateral public._doc_norm_serie_summary(c.id) s
   where c.is_active and c.id = any (v_ids)
   order by c.name;
end;
$$;

revoke execute on function public.doc_norm_network_by_unit(uuid[]) from public, anon, authenticated;
grant execute on function public.doc_norm_network_by_unit(uuid[]) to authenticated;

-- Na rede: cada normativo publicado — leitura, adoção e revisão.
create or replace function public.doc_norm_network_by_norm(p_clinic_ids uuid[] default null)
returns table (
  code text, own_code text, title text, serie_item smallint, for_patients boolean,
  publico integer, leram integer, atrasados integer,
  unidades integer, adotaram integer, review_overdue boolean, next_review_on date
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
  with alvo as (select * from public._doc_norm_all_targets(v_ids)),
  uni as (
    select n.id as norm_id, c.id as clinic_id
      from public.doc_norms n
      join public.clinics c on c.is_active and c.id = any (v_ids)
     where n.retired_at is null and n.current_revision_id is not null
       and public._doc_norm_in_audience(n.id, c.id)
  )
  select n.code, n.own_code, n.title, n.serie_item, n.for_patients,
         (select count(*)::integer from alvo a where a.norm_id = n.id),
         (select count(*)::integer from alvo a where a.norm_id = n.id and a.has_read),
         (select count(*)::integer from alvo a where a.norm_id = n.id and a.atrasado),
         (select count(*)::integer from uni u where u.norm_id = n.id),
         (select count(*)::integer from uni u where u.norm_id = n.id and public._doc_norm_adopted(n.id, u.clinic_id)),
         public._doc_norm_review_overdue(n.id),
         case when t.review_months is not null and n.reviewed_on is not null
              then (n.reviewed_on + make_interval(months => t.review_months))::date end
    from public.doc_norms n
    join public.doc_types t on t.id = n.type_id
   where n.retired_at is null and n.current_revision_id is not null
   order by n.own_code;
end;
$$;

revoke execute on function public.doc_norm_network_by_norm(uuid[]) from public, anon, authenticated;
grant execute on function public.doc_norm_network_by_norm(uuid[]) to authenticated;

-- Na ficha do normativo: cada unidade do público, com a adoção e a leitura.
create or replace function public.doc_norm_units(p_norm_id uuid)
returns table (
  clinic_id uuid, clinic_name text, publico integer, leram integer, atrasados integer,
  adopted boolean, adopted_rev_no integer, adopted_at timestamptz, adopted_by_name text, has_note boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with alvo as (
    select t.clinic_id, t.has_read, (not t.has_read and public.today_br() - t.since >= 15) as atrasado
      from public._doc_norm_targets(p_norm_id) t
  )
  select c.id, c.name,
         (select count(*)::integer from alvo a where a.clinic_id = c.id),
         (select count(*)::integer from alvo a where a.clinic_id = c.id and a.has_read),
         (select count(*)::integer from alvo a where a.clinic_id = c.id and a.atrasado),
         public._doc_norm_adopted(p_norm_id, c.id),
         ad.rev_no, ad.adopted_at, p.full_name,
         exists (select 1 from public.doc_norm_unit_notes un where un.norm_id = p_norm_id and un.clinic_id = c.id)
    from public.clinics c
    left join lateral (
      select ar.rev_no, a.adopted_at, a.adopted_by
        from public.doc_norm_adoptions a
        join public.doc_norm_revisions ar on ar.id = a.revision_id
       where a.norm_id = p_norm_id and a.clinic_id = c.id
       order by ar.rev_no desc limit 1
    ) ad on true
    left join public.profiles p on p.id = ad.adopted_by
   where public._doc_norm_editor((select auth.uid()))
     and c.is_active
     and exists (select 1 from public.doc_norms n where n.id = p_norm_id and n.current_revision_id is not null)
     and public._doc_norm_in_audience(p_norm_id, c.id)
   order by c.name;
$$;

revoke execute on function public.doc_norm_units(uuid) from public, anon, authenticated;
grant execute on function public.doc_norm_units(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 8) O CHECKLIST: a Série pelos normativos e a revisão vencida na nota (G9)
-- -----------------------------------------------------------------------------
-- Recriada a partir da 5004. Muda: (a) a linha SAN-03 olha os normativos da
-- Série quando o papel não vale; (b) um segundo `return query` traz uma linha
-- por TIPO normativo com algo publicado para a unidade.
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
end;
$$;

revoke execute on function public._doc_checklist_raw(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 9) A FOTOGRAFIA GANHA AS COLUNAS DE LEITURA (seção 8)
-- -----------------------------------------------------------------------------
alter table public.doc_score_snapshots add column if not exists reading_total integer;
alter table public.doc_score_snapshots add column if not exists reading_done integer;
alter table public.doc_score_snapshots add column if not exists reading_late integer;
alter table public.doc_score_snapshots add column if not exists adoptions_missing integer;

-- Recriada a partir da 5003: depois das notas, uma passada só pelos pares
-- pessoa × normativo preenche a leitura de cada unidade do dia. Erro aqui não
-- desfaz as notas.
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

  begin
    with alvo as (select * from public._doc_norm_all_targets(p_clinic_ids)),
    soma as (
      select c.id as clinic_id,
             (select count(*)::integer from alvo a where a.clinic_id = c.id) as total,
             (select count(*)::integer from alvo a where a.clinic_id = c.id and a.has_read) as done,
             (select count(*)::integer from alvo a where a.clinic_id = c.id and a.atrasado) as late,
             (select count(*)::integer from public._doc_norm_unit_norms(c.id) u
               where not u.for_patients and not u.adopted) as faltam
        from public.clinics c
       where c.is_active and (p_clinic_ids is null or c.id = any (p_clinic_ids))
    )
    update public.doc_score_snapshots s
       set reading_total = soma.total, reading_done = soma.done,
           reading_late = soma.late, adoptions_missing = soma.faltam
      from soma
     where s.clinic_id = soma.clinic_id and s.day = p_day;
  exception when others then
    raise warning 'doc snapshot leitura: %', sqlerrm;
  end;
  return v_n;
end;
$$;

revoke execute on function public._doc_snapshot_all(date, uuid[]) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 10) PERMISSÃO NOVA (D2: nasce sem papel; o plano sugere Gerente e Franqueado)
-- -----------------------------------------------------------------------------
insert into public.permission_defaults (capability, roles) values
  ('acao.documentos.normativos_adotar', '{}'::public.user_role[])
on conflict (capability) do nothing;

-- -----------------------------------------------------------------------------
-- 11) AUDITORIA (0288)
-- -----------------------------------------------------------------------------
insert into public.audit_excluded_tables (schema_name, table_name, motivo) values
  ('public', 'doc_norm_read_attempts', 'Tentativas da pergunta de verificação (registro próprio, só cresce).'),
  ('public', 'doc_norm_adoptions', 'Adoção dos normativos pela unidade (registro próprio, só cresce).')
on conflict (schema_name, table_name) do nothing;

select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens)
-- -----------------------------------------------------------------------------
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'doc_norm_revisions' and column_name like 'check\_%') as colunas_da_pergunta,
  (select count(*) from information_schema.tables
    where table_schema = 'public' and table_name in ('doc_norm_read_attempts', 'doc_norm_adoptions', 'doc_norm_unit_notes')) as tabelas_novas,
  (select count(*) from pg_policies where schemaname = 'public'
    and tablename in ('doc_norm_read_attempts', 'doc_norm_adoptions', 'doc_norm_unit_notes')
    and qual like '%\_doc\_norm\_editor%') as regras_com_a_interna,
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'doc_score_snapshots' and column_name like 'reading\_%') as colunas_de_leitura,
  (select count(*) from public.permission_defaults where capability = 'acao.documentos.normativos_adotar') as permissao_adotar,
  has_function_privilege('anon', 'public.doc_norm_adopt(uuid, uuid)', 'execute') as adotar_sem_login;
