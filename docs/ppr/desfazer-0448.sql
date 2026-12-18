-- DESFAZER a 0448 ("Membro do PPR+ desde"). Volta a meta e a 1ª mensalidade ao
-- que eram, tira a função, a guarda, a regra e as 4 colunas.
-- ⚠️ Apaga as datas "Membro desde" já gravadas (a carência volta a contar da
-- ativação, e as adesões trazidas voltam a contar como venda nova na meta).
-- Idempotente.

do $do$
declare d text := pg_get_functiondef('public._goal_measure_raw'::regproc);
begin
  if position(' and m.member_since is null' in d) > 0 then
    execute replace(d, ' and m.member_since is null', '');
  end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public.ppr_memberships_first_fee()'::regprocedure);
begin
  if position(' and new.member_since is null' in d) > 0 then
    execute replace(d, ' and new.member_since is null', '');
  end if;
end;
$do$;

drop function if exists public.ppr_membership_mark_brought(uuid, date, text);
drop trigger if exists ppr_memberships_brought_guard on public.ppr_memberships;
drop function if exists public.ppr_memberships_brought_guard();
alter table public.ppr_memberships drop constraint if exists ppr_memberships_member_since_check;
alter table public.ppr_memberships
  drop column if exists member_since,
  drop column if exists brought_reason,
  drop column if exists brought_by,
  drop column if exists brought_at;

-- Conferência (esperado: 0 · false · false · false · false)
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'ppr_memberships'
      and column_name in ('member_since', 'brought_reason', 'brought_by', 'brought_at')) as colunas,
  exists (select 1 from pg_trigger where tgname = 'ppr_memberships_brought_guard') as guarda,
  exists (select 1 from pg_proc where proname = 'ppr_membership_mark_brought') as funcao,
  position('member_since' in pg_get_functiondef('public._goal_measure_raw'::regproc)) > 0 as meta,
  position('member_since' in pg_get_functiondef('public.ppr_memberships_first_fee()'::regprocedure)) > 0 as primeira_mensalidade;
