-- 1054 — O VÍNCULO DO DEPENDENTE SEGUE O CPF (AP248)
--
-- Relato do dono (21/12/2026, produção): incluiu uma dependente com o CPF
-- digitado errado. O sistema não achou ninguém com aquele CPF, criou um
-- prontuário novo e ligou a dependente a ele. Ao corrigir o CPF no
-- Empresarial, só o número mudou: a ligação continuou no prontuário criado
-- por engano, e o prontuário certo (que já existia) ficou sem o selo do
-- programa e sem o desconto na venda.
--
-- Causa: `updateDependent` grava o CPF e `link_dependent` (1048) mantém o
-- `client_id` quando ele já existe. Nada refazia o vínculo.
--
-- Regra nova, no BANCO (vale para qualquer caminho que mude o CPF):
--   1. existe OUTRO prontuário com o CPF novo  → o vínculo passa para ele;
--      o histórico de vínculo do antigo é encerrado, o do novo é aberto e o
--      selo dos dois é refeito (pelo gatilho `dependents_badge`, 0098);
--   2. ninguém tem o CPF novo e o prontuário ligado carrega o MESMO CPF
--      errado (nasceu da mesma digitação) → é a mesma pessoa: o CPF do
--      prontuário é corrigido junto, e o vínculo fica onde está;
--   3. qualquer outro caso → nada muda (não há como saber quem está certo).
--
-- O prontuário criado por engano NÃO é apagado: fica sem vínculo com o
-- programa. O destino dele é decisão de gente.
--
-- O CPF do TITULAR não é editável pela tela (`updateEmployee` não grava
-- cpf): esta migração trata só o dependente.
--
-- O acerto do fim corrige quem já está preso no caso 1 (inclusive o do
-- relato). Não apaga nada. Idempotente. Não cria tabela.

create or replace function empresarial._dependent_follow_cpf(
  p_dependent_id uuid,
  p_old_cpf text
)
returns text
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_dep record;
  v_alvo uuid;
  v_alvo_clinic uuid;
  v_cpf_do_prontuario text;
begin
  select d.*, e.company_id as company_id into v_dep
  from empresarial.dependents d
  join empresarial.employees e on e.id = d.employee_id
  where d.id = p_dependent_id;
  if not found or v_dep.client_id is null then
    return 'sem_vinculo';
  end if;
  if length(public.cpf_digits(v_dep.cpf)) <> 11 then
    return 'nada';
  end if;

  select c.id, c.clinic_id into v_alvo, v_alvo_clinic
  from public.clients c
  where public.cpf_digits(c.cpf) = public.cpf_digits(v_dep.cpf)
  order by c.created_at asc
  limit 1;

  if v_alvo = v_dep.client_id then
    return 'nada';
  end if;

  if v_alvo is null then
    -- Ninguém tem o CPF novo. Se o prontuário ligado carrega o mesmo CPF
    -- errado, ele nasceu da mesma digitação: é a mesma pessoa.
    select public.cpf_digits(c.cpf) into v_cpf_do_prontuario
    from public.clients c where c.id = v_dep.client_id;
    if p_old_cpf is not null
       and v_cpf_do_prontuario is not null
       and v_cpf_do_prontuario = public.cpf_digits(p_old_cpf) then
      update public.clients
         set cpf = empresarial.format_cpf(v_dep.cpf)
       where id = v_dep.client_id;
      return 'cpf_do_prontuario_corrigido';
    end if;
    return 'nada';
  end if;

  -- Existe outro prontuário com o CPF novo: o vínculo passa para ele.
  -- (`client_id` no SET dispara o `dependents_badge`, que refaz o selo dos dois.)
  update empresarial.dependents
     set client_id = v_alvo,
         clinic_id = v_alvo_clinic
   where id = p_dependent_id;

  -- Encerra o histórico do antigo, se ele não tem outro vínculo de
  -- dependente nesta empresa.
  if not exists (
    select 1 from empresarial.dependents d2
      join empresarial.employees e2 on e2.id = d2.employee_id
     where d2.client_id = v_dep.client_id
       and e2.company_id = v_dep.company_id
       and d2.id <> p_dependent_id
  ) then
    update empresarial.membership_history
       set ended_at = now()
     where client_id = v_dep.client_id and company_id = v_dep.company_id
       and member_role = 'DEPENDENT' and ended_at is null;
  end if;

  if v_dep.status = 'ACTIVE' and not exists (
    select 1 from empresarial.membership_history
     where client_id = v_alvo and company_id = v_dep.company_id
       and member_role = 'DEPENDENT' and ended_at is null
  ) then
    insert into empresarial.membership_history
      (client_id, clinic_id, company_id, member_role, started_at)
    values (v_alvo, v_alvo_clinic, v_dep.company_id, 'DEPENDENT', now());
  end if;

  return 'vinculo_trocado';
end;
$fn$;
revoke execute on function empresarial._dependent_follow_cpf(uuid, text) from public, anon, authenticated;

create or replace function empresarial.dependents_follow_cpf_trg()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if new.client_id is null
     or new.client_id is distinct from old.client_id
     or public.cpf_digits(new.cpf) = public.cpf_digits(old.cpf) then
    return null;
  end if;
  perform empresarial._dependent_follow_cpf(new.id, old.cpf);
  return null;
end;
$fn$;
revoke execute on function empresarial.dependents_follow_cpf_trg() from public, anon, authenticated;

drop trigger if exists dependents_follow_cpf on empresarial.dependents;
create trigger dependents_follow_cpf
  after update of cpf on empresarial.dependents
  for each row execute function empresarial.dependents_follow_cpf_trg();

comment on function empresarial._dependent_follow_cpf(uuid, text) is
  'Interna (1054, AP248): faz o vínculo do dependente seguir o CPF dele. '
  'Outro prontuário com o CPF → o vínculo passa para ele; ninguém com o CPF '
  'e o prontuário ligado com o mesmo CPF antigo → corrige o CPF do prontuário; '
  'senão, nada. Nunca apaga prontuário.';

-- Acerto de quem já está preso: dependente ligado a um prontuário enquanto
-- OUTRO prontuário tem o CPF dele (o caso do relato). Só o caso 1; não apaga.
do $acerto$
declare
  r record;
begin
  for r in
    select d.id
      from empresarial.dependents d
      join public.clients atual on atual.id = d.client_id
     where length(public.cpf_digits(d.cpf)) = 11
       and public.cpf_digits(atual.cpf) is distinct from public.cpf_digits(d.cpf)
       and exists (
         select 1 from public.clients c
          where c.id <> d.client_id
            and public.cpf_digits(c.cpf) = public.cpf_digits(d.cpf)
       )
  loop
    perform empresarial._dependent_follow_cpf(r.id, null);
  end loop;
end
$acerto$;

notify pgrst, 'reload schema';

-- Conferência (só leitura): esperado 1 · true · true · 0
select
  (select count(*) from pg_trigger
    where tgname = 'dependents_follow_cpf' and not tgisinternal) as gatilho,
  not has_function_privilege('anon', 'empresarial._dependent_follow_cpf(uuid, text)', 'execute') as sem_login_fechada,
  not has_function_privilege('authenticated', 'empresarial._dependent_follow_cpf(uuid, text)', 'execute') as logado_fechada,
  (select count(*)
     from empresarial.dependents d
     join public.clients atual on atual.id = d.client_id
    where length(public.cpf_digits(d.cpf)) = 11
      and public.cpf_digits(atual.cpf) is distinct from public.cpf_digits(d.cpf)
      and exists (select 1 from public.clients c
                   where c.id <> d.client_id
                     and public.cpf_digits(c.cpf) = public.cpf_digits(d.cpf))) as presos_no_prontuario_errado;
