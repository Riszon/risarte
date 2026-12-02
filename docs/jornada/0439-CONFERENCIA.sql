-- CONFERÊNCIA DA 0439 (Painel do Coordenador) — SÓ LEITURA.
-- Rodar no SQL Editor DEPOIS da migração. O esperado está no nome de cada coluna.
select
  to_regprocedure('public.coordinator_panel(uuid,date,date)') is not null            as painel_true,
  to_regprocedure('public.coordinator_panel_list(uuid,text,date,date)') is not null  as lista_true,
  (select bool_or(has_function_privilege('anon', p.oid, 'execute')) from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('coordinator_panel', 'coordinator_panel_list',
                         '_painel_coord_pode', '_painel_sem_horario'))                as anon_false,
  has_function_privilege('authenticated', 'public._painel_sem_horario(uuid)', 'execute') as interna_false,
  has_function_privilege('authenticated', 'public.coordinator_panel(uuid,date,date)', 'execute') as logados_true,
  (select count(*) from public.permission_matrix
     where capability = 'modulo.painel_coordenador')                                  as matriz_2;
