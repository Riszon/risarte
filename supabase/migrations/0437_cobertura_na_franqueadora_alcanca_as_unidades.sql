-- =============================================================================
-- 0437 — OC-00027: a cobertura dada na Franqueadora alcança as unidades
-- -----------------------------------------------------------------------------
-- A regra de sempre (0013): quem está na FRANQUEADORA só alcança uma unidade
-- pelo alcance da função ("todas", "específicas" ou "nenhuma"). A cobertura
-- (0414, `_role_coverage_activate`) cria a linha de apoio SEM alcance — e
-- função sem alcance não chega a unidade nenhuma. Na produção, o Consultor
-- Comercial de apoio (CB-00004) não aparecia para agendar a apresentação em
-- Londrina nem em Cambé ("Nenhum usuário com a função Consultor Comercial").
--
-- Regra nova (aprovada pelo dono, 30/11/2026): a função de apoio na
-- Franqueadora HERDA o alcance da função principal da pessoa ali —
--   * principal "todas"      → apoio "todas";
--   * principal "específicas" → apoio "específicas", com as mesmas unidades;
--   * principal "nenhuma" ou sem alcance → apoio "todas" (cobrir uma função
--     que atende unidades sem alcançar nenhuma não serve para nada);
--   * Financeiro da Franqueadora → sempre "todas" (trava da 0380).
-- O alcance pode ser mudado depois pela tela, como qualquer função.
--
-- É gatilho (não recria `_role_coverage_activate`): vale para qualquer caminho
-- que crie linha de apoio. Corrige também as linhas de apoio que já existem
-- sem alcance. Idempotente.
-- =============================================================================

-- Conta única do alcance herdado (usada pelo gatilho e pela correção).
create or replace function public._coverage_apply_unit_scope(p_row_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.user_clinic_roles_all;
  v_principal public.user_clinic_roles_all;
  v_scope public.unit_scope;
begin
  select * into r from public.user_clinic_roles_all where id = p_row_id;
  if not found
     or r.assignment_kind <> 'apoio'
     or r.unit_scope is not null
     or not exists (select 1 from public.clinics c where c.id = r.clinic_id and c.type = 'franchisor')
  then
    return;
  end if;

  select * into v_principal
    from public.user_clinic_roles_all u
   where u.user_id = r.user_id and u.clinic_id = r.clinic_id
     and u.assignment_kind = 'principal'
   order by (u.unit_scope = 'all') desc nulls last, u.created_at
   limit 1;

  v_scope := case
    when r.role = 'finance_franchisor' then 'all'
    when v_principal.unit_scope in ('all', 'specific') then v_principal.unit_scope
    else 'all'
  end::public.unit_scope;

  -- "Específicas" sem nenhuma unidade na principal vira "todas" (não alcança nada).
  if v_scope = 'specific' and not exists (
    select 1 from public.role_unit_access a where a.user_clinic_role_id = v_principal.id
  ) then
    v_scope := 'all';
  end if;

  update public.user_clinic_roles_all set unit_scope = v_scope where id = r.id;

  if v_scope = 'specific' then
    insert into public.role_unit_access (user_clinic_role_id, clinic_id)
    select r.id, a.clinic_id
      from public.role_unit_access a
     where a.user_clinic_role_id = v_principal.id
       and not exists (
         select 1 from public.role_unit_access b
          where b.user_clinic_role_id = r.id and b.clinic_id = a.clinic_id
       );
  end if;
end;
$$;
revoke execute on function public._coverage_apply_unit_scope(uuid) from public, anon, authenticated;

create or replace function public._coverage_unit_scope_trg()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._coverage_apply_unit_scope(new.id);
  return null;
end;
$$;
revoke execute on function public._coverage_unit_scope_trg() from public, anon, authenticated;

drop trigger if exists user_clinic_roles_coverage_unit_scope on public.user_clinic_roles_all;
create trigger user_clinic_roles_coverage_unit_scope
  after insert on public.user_clinic_roles_all
  for each row
  when (new.assignment_kind = 'apoio' and new.unit_scope is null)
  execute function public._coverage_unit_scope_trg();

-- As linhas de apoio que já existem sem alcance (produção: CB-00004).
do $$
declare
  v_id uuid;
begin
  for v_id in
    select u.id
      from public.user_clinic_roles_all u
      join public.clinics c on c.id = u.clinic_id and c.type = 'franchisor'
     where u.assignment_kind = 'apoio' and u.unit_scope is null
  loop
    perform public._coverage_apply_unit_scope(v_id);
  end loop;
end $$;

-- Conferência (o dono roda e vê: true · 0):
--   select
--     exists (select 1 from pg_trigger
--              where tgname = 'user_clinic_roles_coverage_unit_scope') as gatilho_existe,
--     (select count(*) from public.user_clinic_roles_all u
--        join public.clinics c on c.id = u.clinic_id and c.type = 'franchisor'
--       where u.assignment_kind = 'apoio' and u.unit_scope is null) as apoio_sem_alcance;
