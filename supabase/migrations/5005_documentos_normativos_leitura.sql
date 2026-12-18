-- =============================================================================
-- 5005 — DOCUMENTOS (DOC4a, correção): a ficha do normativo abria "página não
-- encontrada" para quem escreve e aprova.
--
-- A causa (achada testando no treino, 16/12/2026): as cinco regras de leitura
-- das tabelas da 5004 chamavam `_doc_norm_editor(uuid)`, uma função interna
-- FECHADA para o usuário logado. Regra de linha roda com a permissão de quem
-- lê; sem o EXECUTE, toda leitura direta dessas tabelas caía em "permission
-- denied for function" e a tela entendia "não existe". As funções `doc_norm_*`
-- (que rodam como donas do banco) não eram afetadas: por isso o ensaio da 5004
-- passou.
--
-- A correção: uma porta SEM parâmetro, `doc_norm_i_edit()`, que só responde
-- sobre quem está logado, aberta a `authenticated`; as cinco regras passam a
-- usá-la. A interna continua fechada (ela aceita qualquer pessoa como
-- parâmetro e não deve responder sobre os outros).
--
-- Quem lê continua o mesmo: quem tem "Escrever" ou "Aprovar e publicar" os
-- documentos normativos (o Admin Master sempre). A equipe continua lendo só
-- pelas funções da leitura, que conferem o público.
--
-- Idempotente. Não apaga dado. Nenhuma tabela nova.
-- =============================================================================

create or replace function public.doc_norm_i_edit()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public._doc_norm_editor((select auth.uid()));
$$;

revoke execute on function public.doc_norm_i_edit() from public, anon, authenticated;
grant execute on function public.doc_norm_i_edit() to authenticated;

drop policy if exists doc_norms_select on public.doc_norms;
create policy doc_norms_select on public.doc_norms
  for select to authenticated
  using (public.doc_norm_i_edit());

drop policy if exists doc_norm_audience_units_select on public.doc_norm_audience_units;
create policy doc_norm_audience_units_select on public.doc_norm_audience_units
  for select to authenticated
  using (public.doc_norm_i_edit());

drop policy if exists doc_norm_revisions_select on public.doc_norm_revisions;
create policy doc_norm_revisions_select on public.doc_norm_revisions
  for select to authenticated
  using (public.doc_norm_i_edit());

drop policy if exists doc_norm_reads_select on public.doc_norm_reads;
create policy doc_norm_reads_select on public.doc_norm_reads
  for select to authenticated
  using (user_id = (select auth.uid()) or public.doc_norm_i_edit());

drop policy if exists doc_norm_events_select on public.doc_norm_events;
create policy doc_norm_events_select on public.doc_norm_events
  for select to authenticated
  using (public.doc_norm_i_edit());

-- Conferência: a porta aberta a logados e fechada a anônimos; nenhuma regra
-- de leitura do módulo chamando a interna; as cinco regras usando a porta.
-- Esperado: true | false | 0 | 5
select
  has_function_privilege('authenticated', 'public.doc_norm_i_edit()', 'execute') as porta_logado,
  has_function_privilege('anon', 'public.doc_norm_i_edit()', 'execute') as porta_anonimo,
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename like 'doc_norm%'
      and qual like '%_doc_norm_editor%') as regras_com_a_interna,
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename like 'doc_norm%'
      and qual like '%doc_norm_i_edit%') as regras_com_a_porta;
