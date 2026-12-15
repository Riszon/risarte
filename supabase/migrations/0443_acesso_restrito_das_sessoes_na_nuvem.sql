-- =============================================================================
-- 0443 — ACESSO RESTRITO DAS SESSÕES NA NUVEM AO BACKLOG E AOS RELATOS
--        (08/12/2026; pedido do dono)
--
-- O QUE O DONO PEDIU: as sessões do Claude que rodam na nuvem precisam ler e
-- atualizar o backlog (itens AP) e os relatos da equipe (OC). Elas não têm o
-- `.env.local` do PC, e o dono NÃO quer a chave de serviço na nuvem (ela passa
-- por cima de toda regra do banco: clientes, financeiro, prontuários).
--
-- O DESENHO (aprovado pelo dono em 08/12/2026):
--
--   * Uma CHAVE PRÓPRIA DO AGENTE, gerada aqui no SQL Editor e mostrada UMA
--     vez. O banco guarda só a impressão digital dela (sha256), nunca o texto.
--   * A sessão chama a API do Supabase com a chave PÚBLICA (a mesma que o
--     navegador de qualquer visitante já usa; papel `anon`) e mais um cabeçalho
--     `x-riszon-agente-key` com a chave do agente. Na nuvem, quem acrescenta o
--     cabeçalho é o proxy do ambiente ("network secret"): a chave não entra na
--     máquina da sessão.
--   * O papel `anon` NÃO ganha acesso a tabela nenhuma. Ganha EXECUTE só nas
--     funções `agente_*` abaixo, e toda uma delas começa por
--     `_agent_require(escopo)`: sem a chave certa, ou sem o escopo, recusa
--     com NOT_ALLOWED antes de ler qualquer coisa.
--   * Cada chave tem ESCOPOS: 'backlog' (ler e mudar itens AP), 'relatos'
--     (ler relatos, mudar a situação) e 'relatos_responder' (responder, em nome
--     do Admin Master indicado em `answer_as` — a resposta aparece para quem
--     relatou e acende o aviso dele).
--   * Os ANEXOS dos relatos (prints) ficam de fora, e quem relatou aparece só
--     pela FUNÇÃO e pela UNIDADE, sem nome (decisão do dono, 08/12/2026).
--   * Cada chamada aceita fica registrada em `agent_calls` (qual chave, qual
--     função, quando). Desligar a chave = `agente_desligar_chave('nome')`.
--
-- VALE PARA OS DOIS BANCOS: a produção (backlog + relatos) e o treino (onde a
-- equipe relata quase tudo; lá a chave leva só os escopos dos relatos).
--
-- Nenhum comando aqui apaga dado. Idempotente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. As chaves. Só o dono do banco (SQL Editor) lê e grava.
-- -----------------------------------------------------------------------------
create table if not exists public.agent_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- sha256 da chave, em hexadecimal. O texto da chave nunca é guardado.
  key_hash text not null,
  scopes text[] not null,
  -- Em nome de quem o agente RESPONDE um relato (tem de ser Admin Master;
  -- `answer_system_report_como` confere). Só vale com 'relatos_responder'.
  answer_as uuid references public.profiles (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint agent_keys_name_ok check (btrim(name) <> '' and char_length(name) <= 60),
  constraint agent_keys_hash_ok check (key_hash ~ '^[0-9a-f]{64}$'),
  constraint agent_keys_scopes_ok check (
    cardinality(scopes) > 0
    and scopes <@ array['backlog', 'relatos', 'relatos_responder']::text[]
  ),
  constraint agent_keys_revoked_ok check (active = (revoked_at is null))
);

create unique index if not exists agent_keys_hash_key on public.agent_keys (key_hash);
create unique index if not exists agent_keys_name_key on public.agent_keys (lower(btrim(name)));

comment on table public.agent_keys is
  '0443: chaves de acesso das sessões do Claude na nuvem (backlog e relatos). Guarda só o sha256 da chave. Ninguém lê pela API; o dono cria e desliga pelo SQL Editor.';

alter table public.agent_keys enable row level security;
-- Sem política nenhuma, e sem o acesso que o Supabase dá por padrão a toda
-- tabela nova: nem anon, nem authenticated tocam nesta tabela.
revoke all on table public.agent_keys from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. O registro das chamadas aceitas — só cresce.
-- -----------------------------------------------------------------------------
create table if not exists public.agent_calls (
  id bigint generated always as identity primary key,
  key_id uuid not null references public.agent_keys (id) on delete restrict,
  fn text not null,
  called_at timestamptz not null default now()
);

create index if not exists agent_calls_key_idx on public.agent_calls (key_id, called_at desc);

comment on table public.agent_calls is
  '0443: cada chamada aceita de uma chave de agente (qual chave, qual função, quando). Só cresce.';

alter table public.agent_calls enable row level security;
revoke all on table public.agent_calls from anon, authenticated;

create or replace function public.agent_calls_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'AGENT_CALLS_APPEND_ONLY';
end;
$$;

revoke execute on function public.agent_calls_append_only()
  from public, anon, authenticated;

drop trigger if exists agent_calls_append_only on public.agent_calls;
create trigger agent_calls_append_only
  before update or delete on public.agent_calls
  for each row execute function public.agent_calls_append_only();

-- -----------------------------------------------------------------------------
-- 3. A guarda. Lê o cabeçalho da requisição (o PostgREST põe todos em
--    `request.headers`, com o nome em minúsculas), calcula o sha256 e procura
--    uma chave ATIVA com aquele escopo.
-- -----------------------------------------------------------------------------
create or replace function public._agent_key_from_request()
returns public.agent_keys
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_headers json;
  v_raw text;
  v_key public.agent_keys;
begin
  begin
    v_headers := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    return null;
  end;
  v_raw := lower(btrim(coalesce(v_headers ->> 'x-riszon-agente-key', '')));
  -- Formato errado nem chega a procurar (a chave gerada aqui tem 64 hex).
  if v_raw !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  select * into v_key
    from public.agent_keys k
   where k.key_hash = encode(sha256(convert_to(v_raw, 'UTF8')), 'hex')
     and k.active;
  return v_key;
end;
$$;

revoke execute on function public._agent_key_from_request()
  from public, anon, authenticated;

-- Exige a chave com o escopo; registra a chamada; devolve a chave.
create or replace function public._agent_require(p_scope text, p_fn text)
returns public.agent_keys
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.agent_keys;
begin
  v_key := public._agent_key_from_request();
  if v_key.id is null or not (p_scope = any (v_key.scopes)) then
    raise exception 'NOT_ALLOWED';
  end if;
  insert into public.agent_calls (key_id, fn) values (v_key.id, p_fn);
  return v_key;
end;
$$;

revoke execute on function public._agent_require(text, text)
  from public, anon, authenticated;

create or replace function public._agent_label(p_key public.agent_keys)
returns text
language sql
immutable
set search_path = ''
as $$
  select left('Sessão na nuvem · ' || coalesce(p_key.name, '?'), 120);
$$;

revoke execute on function public._agent_label(public.agent_keys)
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. O backlog passa a aceitar também a chave do agente com o escopo
--    'backlog'. Mesma assinatura e mesmo retorno da 0366; as funções de
--    escrita do backlog continuam SEM grant para anon — o agente só chega
--    nelas pelas portas `agente_backlog_*`.
-- -----------------------------------------------------------------------------
create or replace function public._backlog_can_write()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.is_admin_master(), false)
      or coalesce((select auth.role()) = 'service_role', false)
      or coalesce('backlog' = any ((public._agent_key_from_request()).scopes), false);
$$;

revoke execute on function public._backlog_can_write()
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Portas do BACKLOG (escopo 'backlog').
-- -----------------------------------------------------------------------------
create or replace function public.agente_quem_sou()
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.agent_keys;
begin
  v_key := public._agent_key_from_request();
  if v_key.id is null then
    raise exception 'NOT_ALLOWED';
  end if;
  insert into public.agent_calls (key_id, fn) values (v_key.id, 'agente_quem_sou');
  return json_build_object(
    'nome', v_key.name,
    'escopos', v_key.scopes,
    'responde_como_definido', v_key.answer_as is not null
  );
end;
$$;

create or replace function public.agente_backlog_listar(
  p_todos boolean default false,
  p_resolvidos boolean default false
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._agent_require('backlog', 'agente_backlog_listar');
  return coalesce((
    select json_agg(json_build_object(
             'code', i.code, 'title', i.title, 'priority', i.priority,
             'status', i.status, 'module', i.module, 'category', c.name,
             'found_on', i.found_on
           ) order by substr(i.code, 3)::integer)
      from public.backlog_items i
      join public.backlog_categories c on c.id = i.category_id
     where case
             when coalesce(p_resolvidos, false) then i.status in ('resolvido', 'descartado')
             when coalesce(p_todos, false) then true
             else i.status not in ('resolvido', 'descartado')
           end
  ), '[]'::json);
end;
$$;

create or replace function public.agente_backlog_ver(p_code text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.backlog_items;
begin
  perform public._agent_require('backlog', 'agente_backlog_ver');
  select * into v_item from public.backlog_items where code = upper(btrim(p_code));
  if v_item.id is null then
    raise exception 'ITEM_NOT_FOUND';
  end if;
  return json_build_object(
    'code', v_item.code,
    'title', v_item.title,
    'detail', v_item.detail,
    'category', (select name from public.backlog_categories where id = v_item.category_id),
    'module', v_item.module,
    'priority', v_item.priority,
    'status', v_item.status,
    'origin', v_item.origin,
    'found_on', v_item.found_on,
    'resolved_at', v_item.resolved_at,
    'resolved_version', v_item.resolved_version,
    'resolution', v_item.resolution,
    -- Linha do tempo: o rótulo de quem fez, nunca o id de pessoa.
    'events', coalesce((
      select json_agg(json_build_object(
               'kind', e.kind, 'from', e.from_value, 'to', e.to_value,
               'note', e.note, 'by', coalesce(e.author_label,
                 case when e.author_id is not null then 'Admin Master' end),
               'at', e.created_at) order by e.id)
        from public.backlog_item_events e where e.item_id = v_item.id
    ), '[]'::json),
    'reports', coalesce((
      select json_agg(json_build_object(
               'ambiente', r.ambiente, 'code', r.report_code,
               'title', r.report_title, 'linked_at', r.linked_at)
             order by r.linked_at)
        from public.backlog_item_reports r where r.item_id = v_item.id
    ), '[]'::json)
  );
end;
$$;

create or replace function public.agente_backlog_categorias()
returns json
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._agent_require('backlog', 'agente_backlog_categorias');
  return coalesce((
    select json_agg(json_build_object('name', name, 'sort_order', sort_order, 'active', active)
                    order by sort_order, name)
      from public.backlog_categories
  ), '[]'::json);
end;
$$;

create or replace function public.agente_backlog_novo(
  p_title text,
  p_detail text,
  p_category text,
  p_priority text default 'media',
  p_module text default null,
  p_status text default 'aberto'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.agent_keys;
begin
  v_key := public._agent_require('backlog', 'agente_backlog_novo');
  return public.backlog_create_item(
    p_title, p_detail, p_category, p_priority, p_module, p_status,
    'sessao', public._agent_label(v_key)
  );
end;
$$;

create or replace function public.agente_backlog_mudar(
  p_code text,
  p_title text default null,
  p_detail text default null,
  p_category text default null,
  p_module text default null,
  p_priority text default null,
  p_status text default null,
  p_resolved_version text default null,
  p_resolution text default null,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.agent_keys;
begin
  v_key := public._agent_require('backlog', 'agente_backlog_mudar');
  perform public.backlog_update_item(
    p_code, p_title, p_detail, p_category, p_module, p_priority, p_status,
    p_resolved_version, p_resolution, p_note, public._agent_label(v_key)
  );
end;
$$;

create or replace function public.agente_backlog_ligar_relato(
  p_code text,
  p_ambiente text,
  p_report_id uuid,
  p_report_code text,
  p_report_title text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.agent_keys;
begin
  v_key := public._agent_require('backlog', 'agente_backlog_ligar_relato');
  return public.backlog_link_report(
    p_code, p_ambiente, p_report_id, p_report_code, p_report_title,
    public._agent_label(v_key)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Portas dos RELATOS (escopos 'relatos' e 'relatos_responder').
--    Fora de propósito: nome, e-mail e navegador de quem relatou; anexos.
-- -----------------------------------------------------------------------------
create or replace function public.agente_relatos_listar(
  p_situacoes text[] default null,
  p_limite integer default 200
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._agent_require('relatos', 'agente_relatos_listar');
  return coalesce((
    select json_agg(x order by x.created_at desc)
      from (
        select r.id, r.code, r.title, r.kind::text as kind, r.severity,
               r.status::text as status, r.module, r.screen, r.app_version,
               r.reporter_role, c.name as unidade, r.created_at,
               r.first_response_at, r.closed_at,
               (select count(*) from public.system_report_messages m
                 where m.report_id = r.id and m.kind <> 'situacao') as mensagens
          from public.system_reports r
          join public.clinics c on c.id = r.clinic_id
         where r.status::text = any (coalesce(p_situacoes, array['aberto', 'em_analise']))
         order by r.created_at desc
         limit least(greatest(coalesce(p_limite, 200), 1), 500)
      ) x
  ), '[]'::json);
end;
$$;

create or replace function public.agente_relato_ver(p_codigo text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.system_reports;
begin
  perform public._agent_require('relatos', 'agente_relato_ver');
  select * into v from public.system_reports where code = upper(btrim(p_codigo));
  if v.id is null then
    raise exception 'REPORT_NOT_FOUND';
  end if;
  return json_build_object(
    'id', v.id,
    'code', v.code,
    'title', v.title,
    'kind', v.kind::text,
    'severity', v.severity,
    'status', v.status::text,
    'module', v.module,
    'what_happened', v.what_happened,
    'expected', v.expected,
    'screen', v.screen,
    'app_version', v.app_version,
    'error_digest', v.error_digest,
    'reporter_role', v.reporter_role,
    'unidade', (select name from public.clinics where id = v.clinic_id),
    'resolved_version', v.resolved_version,
    'created_at', v.created_at,
    'anexos', (select count(*) from public.system_report_attachments a
                where a.report_id = v.id and a.removed_at is null),
    -- A conversa, sem nome de ninguém: "quem relatou" ou "equipe".
    'mensagens', coalesce((
      select json_agg(json_build_object(
               'kind', m.kind, 'body', m.body,
               'status_from', m.status_from::text, 'status_to', m.status_to::text,
               'autor', case when m.author_id is null then 'sistema'
                             when m.author_id = v.reporter_id then 'quem relatou'
                             else 'equipe' end,
               'at', m.created_at) order by m.seq)
        from public.system_report_messages m where m.report_id = v.id
    ), '[]'::json),
    'backlog', coalesce((
      select json_agg(i.code order by i.code)
        from public.backlog_item_reports br
        join public.backlog_items i on i.id = br.item_id
       where br.report_id = v.id and br.ambiente = 'sistema'
    ), '[]'::json)
  );
end;
$$;

-- Mudar a situação sem responder (ex.: "Em análise"). Encerrar exige resposta
-- (a mesma regra da tela): para isso, `agente_relato_responder`.
create or replace function public.agente_relato_situacao(p_codigo text, p_situacao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public._agent_require('relatos', 'agente_relato_situacao');
  if p_situacao is null or p_situacao not in ('aberto', 'em_analise') then
    raise exception 'ANSWER_REQUIRED';
  end if;
  select id into v_id from public.system_reports where code = upper(btrim(p_codigo));
  if v_id is null then
    raise exception 'REPORT_NOT_FOUND';
  end if;
  update public.system_reports
     set status = p_situacao::public.system_report_status
   where id = v_id
     and status::text is distinct from p_situacao;
end;
$$;

-- Responder: aparece para quem relatou e acende o aviso dele. Assina o Admin
-- Master indicado na chave (`answer_as`); `answer_system_report_como` confere
-- que ele É Admin Master e aplica as regras de sempre.
create or replace function public.agente_relato_responder(
  p_codigo text,
  p_resposta text,
  p_situacao text default null,
  p_versao text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.agent_keys;
  v_id uuid;
  v_status public.system_report_status;
begin
  v_key := public._agent_require('relatos_responder', 'agente_relato_responder');
  if v_key.answer_as is null then
    raise exception 'ANSWER_AS_NOT_SET';
  end if;
  if nullif(btrim(coalesce(p_resposta, '')), '') is null then
    raise exception 'ANSWER_REQUIRED';
  end if;
  select id, status into v_id, v_status
    from public.system_reports where code = upper(btrim(p_codigo));
  if v_id is null then
    raise exception 'REPORT_NOT_FOUND';
  end if;
  return public.answer_system_report_como(
    v_id,
    coalesce(nullif(btrim(p_situacao), '')::public.system_report_status, v_status),
    p_resposta, p_versao, v_key.answer_as
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Quem executa o quê. As portas: anon (é o papel da chave pública; a
--    guarda é a chave do agente). Ninguém logado precisa delas.
-- -----------------------------------------------------------------------------
revoke execute on function public.agente_quem_sou() from public, anon, authenticated;
revoke execute on function public.agente_backlog_listar(boolean, boolean) from public, anon, authenticated;
revoke execute on function public.agente_backlog_ver(text) from public, anon, authenticated;
revoke execute on function public.agente_backlog_categorias() from public, anon, authenticated;
revoke execute on function public.agente_backlog_novo(text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.agente_backlog_mudar(text, text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.agente_backlog_ligar_relato(text, text, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.agente_relatos_listar(text[], integer) from public, anon, authenticated;
revoke execute on function public.agente_relato_ver(text) from public, anon, authenticated;
revoke execute on function public.agente_relato_situacao(text, text) from public, anon, authenticated;
revoke execute on function public.agente_relato_responder(text, text, text, text) from public, anon, authenticated;

grant execute on function public.agente_quem_sou() to anon;
grant execute on function public.agente_backlog_listar(boolean, boolean) to anon;
grant execute on function public.agente_backlog_ver(text) to anon;
grant execute on function public.agente_backlog_categorias() to anon;
grant execute on function public.agente_backlog_novo(text, text, text, text, text, text) to anon;
grant execute on function public.agente_backlog_mudar(text, text, text, text, text, text, text, text, text, text) to anon;
grant execute on function public.agente_backlog_ligar_relato(text, text, uuid, text, text) to anon;
grant execute on function public.agente_relatos_listar(text[], integer) to anon;
grant execute on function public.agente_relato_ver(text) to anon;
grant execute on function public.agente_relato_situacao(text, text) to anon;
grant execute on function public.agente_relato_responder(text, text, text, text) to anon;

-- -----------------------------------------------------------------------------
-- 8. Criar e desligar chaves — SÓ pelo SQL Editor (dono do banco). Nenhum
--    papel da API executa estas duas.
-- -----------------------------------------------------------------------------
create or replace function public.agente_criar_chave(
  p_nome text,
  p_escopos text[],
  p_responde_como uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Dois uuid aleatórios sem os traços: 64 hexadecimais, 244 bits de acaso.
  v_chave text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if 'relatos_responder' = any (p_escopos) then
    if p_responde_como is null then
      raise exception 'ANSWER_AS_REQUIRED';
    end if;
    if not coalesce((select is_admin_master from public.profiles where id = p_responde_como), false) then
      raise exception 'ANSWER_AS_NOT_ADMIN_MASTER';
    end if;
  end if;
  insert into public.agent_keys (name, key_hash, scopes, answer_as)
  values (btrim(p_nome), encode(sha256(convert_to(v_chave, 'UTF8')), 'hex'),
          p_escopos, p_responde_como);
  -- Mostrada UMA vez. O banco não tem como mostrar de novo.
  return v_chave;
end;
$$;

create or replace function public.agente_desligar_chave(p_nome text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  update public.agent_keys
     set active = false, revoked_at = now()
   where lower(btrim(name)) = lower(btrim(p_nome)) and active;
  get diagnostics v_n = row_count;
  return v_n > 0;
end;
$$;

revoke execute on function public.agente_criar_chave(text, text[], uuid)
  from public, anon, authenticated, service_role;
revoke execute on function public.agente_desligar_chave(text)
  from public, anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 9. Auditoria (regra 7 do CLAUDE.md): as chaves são cadastro (auditadas; o
--    hash sai como "[oculto]"); o registro de chamadas já É o histórico.
-- -----------------------------------------------------------------------------
insert into public.audit_excluded_tables (schema_name, table_name, motivo)
values ('public', 'agent_calls',
        'Registro técnico das chamadas das chaves de agente: ele próprio é o histórico, só cresce (0443).')
on conflict (schema_name, table_name) do nothing;

select public.audit_attach_all();

notify pgrst, 'reload schema';

-- Conferência (só leitura): esperado 2 · 0 · 11 · 0 · 0
select
  (select count(*) from information_schema.tables
    where table_schema = 'public' and table_name in ('agent_keys', 'agent_calls')) as tabelas_2,
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public' and table_name in ('agent_keys', 'agent_calls')
      and grantee in ('anon', 'authenticated')) as acesso_de_fora_0,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'agente\_%'
      and p.proname not in ('agente_criar_chave', 'agente_desligar_chave')
      and has_function_privilege('anon', p.oid, 'execute')) as portas_11,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('agente_criar_chave', 'agente_desligar_chave')
      and (has_function_privilege('anon', p.oid, 'execute')
        or has_function_privilege('authenticated', p.oid, 'execute')
        or has_function_privilege('service_role', p.oid, 'execute'))) as criar_chave_fechado_0,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('backlog_create_item', 'backlog_update_item', 'backlog_link_report',
                        'answer_system_report_como', '_agent_require', '_agent_key_from_request')
      and has_function_privilege('anon', p.oid, 'execute')) as internas_fechadas_0;
