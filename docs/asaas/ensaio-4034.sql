-- Ensaio da 4034 (OC-00052) no treino. Rodar DEPOIS da 4034, numa transação desfeita:
--   npm run treino:sql -- rodar docs/asaas/ensaio-4034.sql --conferir "select n, passo, ok, obs from r order by n"
-- Esperado: 8 linhas com ok = true. Dados sintéticos (CNPJ/CAEPF/CPF de teste).
-- ===== ENSAIO (desfeito) =====
create temp table r (n int, passo text, ok boolean, obs text);
do $e$
declare
  v_admin uuid := 'f9ceb155-f306-46bd-b748-39b1e0838f4e';
  v_co uuid; v_doc uuid; v_b uuid; v_ch uuid; j jsonb; cc record; ch record; v_err text;
begin
  update public.corporate_gateway_settings set enabled_from = public.today_br() - 1 where id;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  insert into empresarial.companies (legal_name, cnpj, responsible_name, responsible_cpf, responsible_email)
  values ('ZZ Ensaio CAEPF 4034', '11222333000193', 'Responsável Ensaio', '12345678909', 'ensaio4034@example.com')
  returning id into v_co;
  insert into empresarial.company_documents (company_id, doc_type, doc_number, is_primary)
  values (v_co, 'CNPJ', '11222333000193', true) returning id into v_doc;
  insert into empresarial.adhesion_billing (company_id, company_document_id, billing_type, total_amount_cents, status, due_date, reference_month)
  values (v_co, v_doc, 'MONTHLY', 51890, 'PENDING', public.today_br() + 10, date_trunc('month', public.today_br())::date)
  returning id into v_b;

  j := public.corporate_charge_prepare(v_b, false);
  insert into r values (1, 'CAEPF com tipo CNPJ: preparo para com documento_invalido', j->>'motivo' = 'documento_invalido', j::text);

  insert into public.charges (clinic_id, source_type, source_id, payer_kind, billing_type, value_cents, discount_cents, fine_percent, fine_cents, interest_percent, due_date, description, status)
  values (public._franchise_hq(), 'corporate_monthly', v_b, 'company', 'BOLETO', 51890, 0, 0, 0, 0, public.today_br() + 10, 'Mensalidade — Risarte Empresarial', 'erro_emissao')
  returning id into v_ch;
  insert into public.corporate_charges (charge_id, billing_id, company_id, kind, payer_document, payer_name, payer_email, payer_source)
  values (v_ch, v_b, v_co, 'mensalidade', '11222333000193', 'ZZ Ensaio CAEPF 4034', 'ensaio4034@example.com', 'documento');

  begin
    perform public.corporate_charge_retry(v_ch);
    insert into r values (2, 'tentar de novo com o cadastro ainda errado recusa', false, 'passou');
  exception when others then
    insert into r values (2, 'tentar de novo com o cadastro ainda errado recusa', sqlerrm = 'PAYER_DOCUMENT_INVALID', sqlerrm);
  end;
  select status into ch from public.charges where id = v_ch;
  insert into r values (3, 'a recusa não muda a cobrança', ch.status = 'erro_emissao', ch.status);

  update empresarial.company_documents set doc_type = 'CAEPF', holder_cpf = '12345678909' where id = v_doc;
  perform public.corporate_charge_retry(v_ch);
  select * into cc from public.corporate_charges where charge_id = v_ch;
  select * into ch from public.charges where id = v_ch;
  insert into r values (4, 'corrigido: sai pelo CPF do responsável', cc.payer_document = '12345678909' and cc.payer_source = 'responsavel', cc.payer_document || ' ' || cc.payer_source);
  insert into r values (5, 'cobrança volta a emitindo', ch.status = 'emitindo', ch.status);
  insert into r values (6, 'descrição diz referente ao CAEPF', ch.description like '%referente ao CAEPF%', ch.description);

  update public.charges set status = 'erro_emissao' where id = v_ch;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform public.corporate_charge_retry(v_ch);
    insert into r values (7, 'sem usuário: recusa', false, 'passou');
  exception when others then
    insert into r values (7, 'sem usuário: recusa', sqlerrm = 'NOT_ALLOWED', sqlerrm);
  end;
end;
$e$;
do $x$ declare v jsonb; begin
  update empresarial.company_documents set doc_type = 'CNPJ', holder_cpf = null where doc_number = '11222333000193';
  v := public._corporate_pending_registrations();
  insert into r values (8, 'a Central lista o documento que não é CNPJ', exists (select 1 from jsonb_array_elements(v) e where e->>'problema' = 'documento_invalido' and e->>'empresa' = 'ZZ Ensaio CAEPF 4034'), (select count(*) from jsonb_array_elements(v) e where e->>'problema' = 'documento_invalido')::text);
end $x$;
