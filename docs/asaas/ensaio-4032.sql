-- ENSAIO da 4032 (AP201). Roda DEPOIS da 4032, numa transação que se desfaz:
--   npm run treino:sql -- rodar docs/asaas/ensaio-4032.sql --conferir "select n, nome, esperado, veio, esperado = veio as ok from _r order by n"
-- (antes da 4032 aplicada no treino: junte o corpo da migração na frente).
-- Usa a PT-00058 (Londrina, unidade pronta) e as contas de teste. Não grava nada.
-- Não mede: a tela gravando como usuário logado (current_user = authenticated).

create temp table _r (n serial, nome text, esperado text, veio text) on commit drop;
do $t$
declare
  v_neg uuid := '0fc8dd0f-e1ce-4182-9ff5-13330e632c65';
  v_consultor uuid := '2dc3b86e-477f-4e69-bf4a-305a7df50c21';
  v_gerente uuid := 'b97272f1-adff-46a6-9e0c-c3222e1d58fe';
  v_admin uuid := 'f9ceb155-f306-46bd-b748-39b1e0838f4e';
  v_parc uuid; v_orig text := current_setting('request.jwt.claims', true); v_txt text; v_quem uuid;
begin
  perform set_config('request.jwt.claims', '', true);
  select id into v_parc from public.payment_installments where negotiation_id = v_neg and status = 'em_aberto' order by seq limit 1;
  insert into _r(nome, esperado, veio) select 'contrato antigo assinado ficou sem a marca', '<nulo>', coalesce(method_rule,'<nulo>') from public.plan_negotiations where id = v_neg;
  insert into _r(nome, esperado, veio) values ('boleto do contrato antigo segue BOLETO', 'BOLETO', coalesce(public._auto_charge_billing(v_parc),'<nulo>'));
  -- reabre a venda como sistema
  begin
    update public.commercial_sales set closed_at = null, payment_confirmed = false, payment_confirmed_at = null where negotiation_id = v_neg;
  exception when others then insert into _r(nome, esperado, veio) values ('reabrir venda (preparo)', 'ok', sqlerrm); end;
  begin
    update public.payment_installments set payment_method = 'cartao' where id = v_parc;
  exception when others then insert into _r(nome, esperado, veio) values ('parcela vira cartao (preparo)', 'ok', sqlerrm); end;
  insert into _r(nome, esperado, veio) values ('cartao em contrato ANTIGO nao e do Asaas', '<nulo>', coalesce(public._auto_charge_billing(v_parc),'<nulo>'));
  insert into _r(nome, esperado, veio) values ('contrato antigo: Asaas confirma?', 'false', public._negotiation_asaas_confirms(v_neg)::text);
  update public.plan_negotiations set method_rule = 'asa4', payment_method = 'cartao' where id = v_neg;
  insert into _r(nome, esperado, veio) values ('cartao em contrato NOVO e do Asaas', 'CREDIT_CARD', coalesce(public._auto_charge_billing(v_parc),'<nulo>'));
  insert into _r(nome, esperado, veio) values ('contrato novo: Asaas confirma?', 'true', public._negotiation_asaas_confirms(v_neg)::text);
  begin
    update public.plan_negotiations set payment_method = 'cartao_parcelado' where id = v_neg;
    v_txt := 'aceitou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('parcelado na maquininha no contrato novo', 'METHOD_NOT_ALLOWED', v_txt);
  v_gerente := null;
  for v_quem in select p.id from public.profiles p where not coalesce(p.is_admin_master,false) and p.is_active loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_quem, 'role', 'authenticated')::text, true);
    if public.commercial_can_close('9490e17e-2f0c-4a2d-838b-0990577a2ab7') then v_gerente := v_quem; exit; end if;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('achei quem fecha venda em Londrina sem ser admin', 'sim', case when v_gerente is null then 'NAO ACHEI' else 'sim' end);
  -- quem fecha, que nao seja admin
  foreach v_quem in array array[v_consultor, v_gerente] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_quem, 'role', 'authenticated')::text, true);
    begin
      perform public.commercial_close_step(v_neg, 'payment_confirmed', true);
      v_txt := 'aceitou';
    exception when others then v_txt := sqlerrm; end;
    insert into _r(nome, esperado, veio) values ('marcar pagamento a mao (' || case when v_quem = v_consultor then 'consultor sem alcance' else 'quem fecha' end || ')', case when v_quem = v_consultor then 'NOT_ALLOWED' else 'ASAAS_CONFIRMS' end, v_txt);
    insert into _r(nome, esperado, veio) values ('a tela pergunta (' || case when v_quem = v_consultor then 'consultor sem alcance' else 'quem fecha' end || ')', case when v_quem = v_consultor then '<nulo>' else 'true' end, coalesce(public.commercial_closing_mode(v_neg) ->> 'asaas_confirma', '<nulo>'));
    begin
      perform public.commercial_close_step(v_neg, 'payment_issued', true);
      v_txt := 'aceitou';
    exception when others then v_txt := sqlerrm; end;
    insert into _r(nome, esperado, veio) values ('marcar cobranca emitida segue livre', case when v_quem = v_consultor then 'NOT_ALLOWED' else 'aceitou' end, v_txt);
  end loop;
  -- sem login a tela nao recebe nada
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('sem login a pergunta nao responde', '<nulo>', coalesce(public.commercial_closing_mode(v_neg)::text, '<nulo>'));
  -- contrato antigo: a mao continua valendo
  update public.plan_negotiations set method_rule = null where id = v_neg;
  perform set_config('request.jwt.claims', json_build_object('sub', v_gerente, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_close_step(v_neg, 'payment_confirmed', true);
    v_txt := 'aceitou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('contrato antigo: marcar a mao (quem fecha)', 'aceitou', v_txt);
  -- admin no contrato novo
  perform set_config('request.jwt.claims', '', true);
  update public.commercial_sales set closed_at = null, payment_confirmed = false where negotiation_id = v_neg;
  update public.plan_negotiations set method_rule = 'asa4' where id = v_neg;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_close_step(v_neg, 'payment_confirmed', true);
    v_txt := 'aceitou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('contrato novo: Admin Master marca a mao', 'aceitou', v_txt);
  perform set_config('request.jwt.claims', coalesce(v_orig, ''), true);
end;
$t$;

do $t$
declare v_txt text; v_orig text := current_setting('request.jwt.claims', true); r record;
begin
  perform set_config('request.jwt.claims', '', true);
  -- regravar (insert ... on conflict) um contrato ANTIGO com parcelado na maquininha
  select * into r from public.plan_negotiations where method_rule is null and payment_method = 'cartao_parcelado' limit 1;
  if r.id is null then
    insert into _r(nome, esperado, veio) values ('regravar contrato antigo com maquininha', 'aceitou', 'NAO MEDI: nenhum contrato antigo com maquininha');
  else
    begin
      insert into public.plan_negotiations (plan_id, option_id, client_id, clinic_id, payment_method, installments)
      values (r.plan_id, r.option_id, r.client_id, r.clinic_id, 'cartao_parcelado', r.installments)
      on conflict (plan_id) do update set payment_method = excluded.payment_method, updated_at = now();
      v_txt := 'aceitou';
    exception when others then v_txt := sqlerrm; end;
    insert into _r(nome, esperado, veio) values ('regravar contrato antigo com maquininha', 'aceitou', v_txt);
    insert into _r(nome, esperado, veio) select 'e ele continua na regra antiga', '<nulo>', coalesce(method_rule, '<nulo>') from public.plan_negotiations where id = r.id;
  end if;
  -- regravar um contrato NOVO pedindo maquininha
  select * into r from public.plan_negotiations where method_rule = 'asa4' limit 1;
  begin
    insert into public.plan_negotiations (plan_id, option_id, client_id, clinic_id, payment_method, installments)
    values (r.plan_id, r.option_id, r.client_id, r.clinic_id, 'cartao_parcelado', 3)
    on conflict (plan_id) do update set payment_method = excluded.payment_method, updated_at = now();
    v_txt := 'aceitou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('regravar contrato novo com maquininha', 'METHOD_NOT_ALLOWED', v_txt);
  insert into _r(nome, esperado, veio) select 'negociacoes na regra nova / antiga', 'numeros', count(*) filter (where method_rule = 'asa4') || ' / ' || count(*) filter (where method_rule is null) from public.plan_negotiations;
  perform set_config('request.jwt.claims', coalesce(v_orig, ''), true);
end;
$t$;
