-- =============================================================================
-- SÓ NO TREINO — a porta de SQL das sessões na nuvem (09/12/2026)
-- =============================================================================
-- ⚠️ ESTE ARQUIVO NÃO É MIGRAÇÃO e fica FORA de `supabase/migrations/` de
-- propósito: ele NUNCA roda na produção. O primeiro comando confere que o
-- banco é o treino (`mirror_state.is_mirror`, 0260) e, se não for, para sem
-- criar nada.
--
-- PARA QUE SERVE: a sessão do Claude na nuvem não alcança o banco de treino
-- por conexão direta (a rede dela só fala HTTPS), então `npm run migrar:teste`
-- e os ensaios de migração não rodam lá. Esta porta deixa a sessão rodar SQL
-- no TREINO pela API, com o crachá do treino (0443) e um escopo novo,
-- `treino_sql`, que o dono liga à mão.
--
-- O QUE ELA ABRE — LER ANTES DE LIGAR: quem tem o crachá do treino com o
-- escopo `treino_sql` faz QUALQUER COISA no banco de TREINO (ler, criar,
-- alterar e apagar; inclusive ler os cadastros da equipe copiados da produção
-- e os logins do treino). Não é acesso restrito: é a chave do treino inteiro.
-- O que a segura: só existe no treino; só abre com o crachá + o escopo; cada
-- comando fica gravado (`agent_sql_log`); o dono desliga com uma linha.
-- Riscos e passo a passo: docs/backlog/ACESSO-DA-NUVEM.md, seção "SQL no treino".
--
-- Idempotente: pode rodar de novo. Nenhum comando aqui apaga dado.
-- =============================================================================

-- 0. A TRAVA: só o treino. Tem de ser o PRIMEIRO comando.
do $trava$
begin
  if to_regclass('public.mirror_state') is null then
    raise exception 'SO_NO_TREINO: este banco não é o treino. Nada foi criado.';
  end if;
  if not coalesce((select m.is_mirror from public.mirror_state m where m.id), false) then
    raise exception 'SO_NO_TREINO: este banco não é o treino. Nada foi criado.';
  end if;
  if to_regclass('public.agent_keys') is null then
    raise exception 'FALTA_A_0443: rode antes a migração 0443 neste banco.';
  end if;
end
$trava$;

-- 1. O escopo novo passa a caber no crachá (só neste banco).
alter table public.agent_keys drop constraint if exists agent_keys_scopes_ok;
alter table public.agent_keys add constraint agent_keys_scopes_ok check (
  cardinality(scopes) > 0
  and scopes <@ array['backlog', 'relatos', 'relatos_responder', 'treino_sql']::text[]
);

-- 2. O registro de cada comando — só cresce.
create table if not exists public.agent_sql_log (
  id bigint generated always as identity primary key,
  key_id uuid not null references public.agent_keys (id) on delete restrict,
  rotulo text,
  desfeito boolean not null,
  comando text,
  consulta text,
  ok boolean not null,
  erro text,
  ms integer,
  ran_at timestamptz not null default now()
);

comment on table public.agent_sql_log is
  'Só no treino: cada comando SQL que uma sessão na nuvem rodou pela porta agente_treino_sql (o texto, se foi desfeito, se deu certo, quando). Só cresce.';

alter table public.agent_sql_log enable row level security;
revoke all on table public.agent_sql_log from anon, authenticated;

create or replace function public.agent_sql_log_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'AGENT_SQL_LOG_APPEND_ONLY';
end;
$$;

revoke execute on function public.agent_sql_log_append_only()
  from public, anon, authenticated;

drop trigger if exists agent_sql_log_append_only on public.agent_sql_log;
create trigger agent_sql_log_append_only
  before update or delete on public.agent_sql_log
  for each row execute function public.agent_sql_log_append_only();

insert into public.audit_excluded_tables (schema_name, table_name, motivo)
values ('public', 'agent_sql_log',
        'Só no treino: registro técnico dos comandos SQL das sessões na nuvem; ele próprio é o histórico, só cresce.')
on conflict (schema_name, table_name) do nothing;

-- 3. A porta.
--    p_sql       comando(s) a rodar (uma migração inteira, um ensaio). Opcional.
--    p_consulta  UM select cujo resultado volta (roda depois do p_sql, na
--                mesma transação: é como se lê o efeito de um ensaio). Opcional.
--    p_desfazer  VERDADEIRO por padrão: tudo é desfeito no fim (ensaio). Só
--                grava quando vem FALSO, de propósito.
--    p_rotulo    nome do arquivo ou do ensaio, para o registro.
--
--    Roda como o SQL Editor: dono do banco, sem pessoa logada (a trava do
--    espelho, 0260, deixa passar como deixa o SQL Editor).
--    Erro do comando NÃO derruba a chamada: volta em `erro`, e fica no registro.
create or replace function public.agente_treino_sql(
  p_sql text default null,
  p_consulta text default null,
  p_desfazer boolean default true,
  p_rotulo text default null
)
returns json
language plpgsql
security definer
set search_path = public, extensions
set statement_timeout = '110s'
as $$
declare
  v_key public.agent_keys;
  v_sql text := nullif(btrim(coalesce(p_sql, '')), '');
  v_consulta text := nullif(regexp_replace(btrim(coalesce(p_consulta, '')), ';\s*$', ''), '');
  v_desfazer boolean := coalesce(p_desfazer, true);
  v_inicio timestamptz := clock_timestamp();
  v_linhas json;
  v_ok boolean := true;
  v_msg text;
  v_estado text;
  v_detalhe text;
  v_dica text;
  v_onde text;
  v_ms integer;
begin
  v_key := public._agent_require('treino_sql', 'agente_treino_sql');
  -- Segunda trava, a cada chamada: se esta função um dia for parar noutro
  -- banco (cópia, restauração), ela não roda.
  if not coalesce((select m.is_mirror from public.mirror_state m where m.id), false) then
    raise exception 'SO_NO_TREINO';
  end if;
  if v_sql is null and v_consulta is null then
    raise exception 'NOTHING_TO_RUN';
  end if;

  -- Como o SQL Editor: sem pessoa logada.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claim.sub', '', true);

  begin
    if v_sql is not null then
      execute v_sql;
    end if;
    if v_consulta is not null then
      execute 'select coalesce(json_agg(row_to_json(_linha)), ''[]''::json) from (' || v_consulta || ') as _linha'
        into v_linhas;
    end if;
    if v_desfazer then
      -- Sair do bloco com erro desfaz tudo o que ele fez; o resultado já lido
      -- fica na variável.
      raise exception using errcode = 'RZ001', message = 'ENSAIO_DESFEITO';
    end if;
  exception
    when sqlstate 'RZ001' then
      null;
    when others then
      get stacked diagnostics
        v_msg = message_text,
        v_estado = returned_sqlstate,
        v_detalhe = pg_exception_detail,
        v_dica = pg_exception_hint,
        v_onde = pg_exception_context;
      v_ok := false;
      v_linhas := null;
  end;

  v_ms := (extract(epoch from clock_timestamp() - v_inicio) * 1000)::integer;
  insert into public.agent_sql_log (key_id, rotulo, desfeito, comando, consulta, ok, erro, ms)
  values (v_key.id, left(p_rotulo, 200), v_desfazer or not v_ok, v_sql, v_consulta, v_ok,
          case when v_ok then null else left(v_estado || ': ' || v_msg, 2000) end, v_ms);

  return json_build_object(
    'ok', v_ok,
    'desfeito', v_desfazer or not v_ok,
    'linhas', v_linhas,
    'erro', case when v_ok then null else json_build_object(
      'mensagem', v_msg, 'sqlstate', v_estado, 'detalhe', nullif(v_detalhe, ''),
      'dica', nullif(v_dica, ''), 'onde', nullif(v_onde, '')) end,
    'ms', v_ms
  );
end;
$$;

revoke execute on function public.agente_treino_sql(text, text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.agente_treino_sql(text, text, boolean, text) to anon;

-- 4. Ligar e desligar o escopo num crachá — SÓ pelo SQL Editor (dono do
--    banco). Nenhum papel da API executa estas duas.
create or replace function public.agente_treino_sql_ligar(p_nome text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_escopos text[];
begin
  if not coalesce((select m.is_mirror from public.mirror_state m where m.id), false) then
    raise exception 'SO_NO_TREINO';
  end if;
  update public.agent_keys k
     set scopes = array(select distinct e from unnest(k.scopes || array['treino_sql']) as e order by e)
   where lower(btrim(k.name)) = lower(btrim(p_nome)) and k.active
  returning k.scopes into v_escopos;
  if v_escopos is null then
    raise exception 'KEY_NOT_FOUND';
  end if;
  return v_escopos;
end;
$$;

create or replace function public.agente_treino_sql_desligar(p_nome text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_escopos text[];
begin
  update public.agent_keys k
     set scopes = array_remove(k.scopes, 'treino_sql')
   where lower(btrim(k.name)) = lower(btrim(p_nome))
     and 'treino_sql' = any (k.scopes)
     and cardinality(k.scopes) > 1
  returning k.scopes into v_escopos;
  if v_escopos is null then
    raise exception 'KEY_NOT_FOUND_OR_ONLY_SCOPE';
  end if;
  return v_escopos;
end;
$$;

revoke execute on function public.agente_treino_sql_ligar(text)
  from public, anon, authenticated, service_role;
revoke execute on function public.agente_treino_sql_desligar(text)
  from public, anon, authenticated, service_role;

notify pgrst, 'reload schema';

-- Conferência (só leitura): esperado  true · 1 · 0 · 1 · 0 · 0
select
  (select m.is_mirror from public.mirror_state m where m.id) as e_o_treino_true,
  (select count(*) from information_schema.tables
    where table_schema = 'public' and table_name = 'agent_sql_log') as registro_1,
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public' and table_name = 'agent_sql_log'
      and grantee in ('anon', 'authenticated')) as registro_aberto_0,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'agente_treino_sql'
      and has_function_privilege('anon', p.oid, 'execute')) as porta_1,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('agente_treino_sql_ligar', 'agente_treino_sql_desligar', 'agent_sql_log_append_only')
      and (has_function_privilege('anon', p.oid, 'execute')
        or has_function_privilege('authenticated', p.oid, 'execute'))) as ligar_fechado_0,
  (select count(*) from public.agent_keys
    where 'treino_sql' = any (scopes)) as crachas_com_o_escopo_0;
