-- Ensaio da 1054 (AP248) no TREINO, DESFEITO. Exige a 1054 aplicada.
--   npm run treino:sql -- rodar scripts/empresarial-ensaio-1054.sql --conferir "select * from _ensaio_1054 order by n"
-- Todas as linhas têm de sair com ok = true.
create temp table _ensaio_1054 (n int, nome text, ok boolean, extra text) on commit drop;

do $ensaio$
declare
  v_clinic uuid;
  v_company uuid;
  v_emp uuid;
  v_certo uuid;      -- prontuário que já existia, com o CPF certo
  v_engano uuid;     -- prontuário criado com o CPF errado
  v_dep uuid;
  v_dep2 uuid;
  v_sozinho uuid;
  v_dep3 uuid;
  v_outro uuid;
  v_dep4 uuid;
  r record;
begin
  select id into v_clinic from public.clinics order by created_at limit 1;
  insert into empresarial.companies (cnpj, legal_name) values ('99000000105401', 'Ensaio 1054 (desfeito)') returning id into v_company;
  insert into empresarial.employees (company_id, cpf, full_name, phone, status, dependent_plan)
    values (v_company, '990.105.400-01', 'Titular ensaio', '(43) 99999-0000', 'ACTIVE', 'NONE') returning id into v_emp;

  -- CASO 1 (o do relato): existe o prontuário certo; a dependente entra com o CPF errado.
  insert into public.clients (clinic_id, full_name, cpf, code)
    values (v_clinic, 'Ensaio 1054 certo', '990.105.400-02', public.next_client_code_prefixed(v_clinic, 'PRE')) returning id into v_certo;
  insert into public.clients (clinic_id, full_name, cpf, code)
    values (v_clinic, 'Ensaio 1054 engano', '990.105.400-03', public.next_client_code_prefixed(v_clinic, 'PRE')) returning id into v_engano;
  insert into empresarial.dependents (employee_id, cpf, full_name, relationship, client_id, clinic_id)
    values (v_emp, '990.105.400-03', 'Ensaio 1054 dep', 'PARENT', v_engano, v_clinic) returning id into v_dep;
  insert into empresarial.membership_history (client_id, clinic_id, company_id, member_role, started_at)
    values (v_engano, v_clinic, v_company, 'DEPENDENT', now());

  select empresarial_company_id, empresarial_active into r from public.clients where id = v_engano;
  insert into _ensaio_1054 values (1, 'antes: o prontuário do engano tem o selo', r.empresarial_company_id = v_company and r.empresarial_active, null);

  update empresarial.dependents set cpf = '990.105.400-02' where id = v_dep;

  insert into _ensaio_1054 select 2, 'caso 1: o vínculo passa para o prontuário certo', d.client_id = v_certo, d.client_id::text from empresarial.dependents d where d.id = v_dep;
  select empresarial_company_id, empresarial_active into r from public.clients where id = v_certo;
  insert into _ensaio_1054 values (3, 'caso 1: o prontuário certo ganha o selo ativo', r.empresarial_company_id = v_company and coalesce(r.empresarial_active, false), null);
  select empresarial_company_id, empresarial_active into r from public.clients where id = v_engano;
  insert into _ensaio_1054 values (4, 'caso 1: o do engano perde o selo', r.empresarial_company_id is null and r.empresarial_active is null, null);
  insert into _ensaio_1054 select 5, 'caso 1: histórico do engano encerrado', count(*) = 0, count(*)::text
    from empresarial.membership_history where client_id = v_engano and company_id = v_company and ended_at is null;
  insert into _ensaio_1054 select 6, 'caso 1: histórico do certo aberto (um só)', count(*) = 1, count(*)::text
    from empresarial.membership_history where client_id = v_certo and company_id = v_company and member_role = 'DEPENDENT' and ended_at is null;
  insert into _ensaio_1054 select 7, 'caso 1: o prontuário do engano continua existindo (nada apagado)', count(*) = 1, null from public.clients where id = v_engano;

  -- Salvar de novo sem mudar o CPF (só o nome): nada muda.
  update empresarial.dependents set cpf = '990.105.400-02', full_name = 'Ensaio 1054 dep (2)' where id = v_dep;
  insert into _ensaio_1054 select 8, 'salvar sem mudar o CPF não mexe no vínculo', d.client_id = v_certo, null from empresarial.dependents d where d.id = v_dep;
  insert into _ensaio_1054 select 9, 'salvar sem mudar o CPF não duplica o histórico', count(*) = 1, count(*)::text
    from empresarial.membership_history where client_id = v_certo and company_id = v_company and ended_at is null;

  -- CASO 2: ninguém tem o CPF novo e o prontuário ligado carrega o mesmo CPF errado.
  insert into public.clients (clinic_id, full_name, cpf, code)
    values (v_clinic, 'Ensaio 1054 sozinho', '990.105.400-04', public.next_client_code_prefixed(v_clinic, 'PRE')) returning id into v_sozinho;
  insert into empresarial.dependents (employee_id, cpf, full_name, relationship, client_id, clinic_id)
    values (v_emp, '990.105.400-04', 'Ensaio 1054 dep2', 'CHILD', v_sozinho, v_clinic) returning id into v_dep2;
  update empresarial.dependents set cpf = '990.105.400-05' where id = v_dep2;
  insert into _ensaio_1054 select 10, 'caso 2: o vínculo fica no mesmo prontuário', d.client_id = v_sozinho, null from empresarial.dependents d where d.id = v_dep2;
  insert into _ensaio_1054 select 11, 'caso 2: o CPF do prontuário é corrigido junto', public.cpf_digits(c.cpf) = '99010540005', c.cpf from public.clients c where c.id = v_sozinho;

  -- CASO 3: ninguém tem o CPF novo e o prontuário ligado tem OUTRO CPF: nada muda.
  insert into public.clients (clinic_id, full_name, cpf, code)
    values (v_clinic, 'Ensaio 1054 outro', '990.105.400-06', public.next_client_code_prefixed(v_clinic, 'PRE')) returning id into v_outro;
  insert into empresarial.dependents (employee_id, cpf, full_name, relationship, client_id, clinic_id)
    values (v_emp, '990.105.400-07', 'Ensaio 1054 dep3', 'CHILD', v_outro, v_clinic) returning id into v_dep3;
  update empresarial.dependents set cpf = '990.105.400-08' where id = v_dep3;
  insert into _ensaio_1054 select 12, 'caso 3: vínculo mantido', d.client_id = v_outro, null from empresarial.dependents d where d.id = v_dep3;
  insert into _ensaio_1054 select 13, 'caso 3: CPF do prontuário intocado', public.cpf_digits(c.cpf) = '99010540006', c.cpf from public.clients c where c.id = v_outro;

  -- Dependente sem vínculo: mudar o CPF não liga ninguém sozinho.
  insert into empresarial.dependents (employee_id, cpf, full_name, relationship)
    values (v_emp, '990.105.400-09', 'Ensaio 1054 dep4', 'CHILD') returning id into v_dep4;
  update empresarial.dependents set cpf = '990.105.400-06' where id = v_dep4;
  insert into _ensaio_1054 select 14, 'sem vínculo: continua sem vínculo', d.client_id is null, null from empresarial.dependents d where d.id = v_dep4;

  -- Dependente INATIVO que troca de prontuário: não abre histórico no novo.
  update empresarial.dependents set status = 'INACTIVE' where id = v_dep3;
  update empresarial.dependents set cpf = '990.105.400-03' where id = v_dep3;
  insert into _ensaio_1054 select 15, 'inativo: o vínculo troca', d.client_id = v_engano, null from empresarial.dependents d where d.id = v_dep3;
  insert into _ensaio_1054 select 16, 'inativo: não abre histórico no novo', count(*) = 0, count(*)::text
    from empresarial.membership_history where client_id = v_engano and company_id = v_company and ended_at is null;
end
$ensaio$;
