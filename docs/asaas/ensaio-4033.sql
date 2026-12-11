-- ENSAIO da 4033 (AP201). Numa transação que se desfaz:
--   cat supabase/migrations/4033_*.sql docs/asaas/ensaio-4033.sql > /tmp/e.sql   (antes da 4033 no treino)
--   npm run treino:sql -- rodar /tmp/e.sql --conferir "select n, nome, esperado, veio, esperado = veio as ok from _r order by n"
-- Usa um contrato antigo do treino (cartão parcelado na maquininha, 18 parcelas,
-- sem recebimento), reaberto como sistema dentro do ensaio. Não grava nada.
-- Não mede: a tela chamando como usuário logado pela API.

create temp table _r (n serial, nome text, esperado text, veio text) on commit drop;
do $t$
declare
  v_neg uuid := '771ab6fa-c5b9-47b4-86da-5563fc5ec0de';
  v_com_documento uuid := 'dac3fdee-8bcc-44bb-9ea7-994500b80d79';
  v_admin uuid := 'f9ceb155-f306-46bd-b748-39b1e0838f4e';
  v_clinic uuid; v_quem uuid; v_txt text; v_outro uuid; v_parc uuid;
begin
  perform set_config('request.jwt.claims', '', true);
  select clinic_id into v_clinic from public.plan_negotiations where id = v_neg;
  insert into _r(nome, esperado, veio) values ('contrato assinado nao passa', 'SALE_IN_PROGRESS', coalesce(public._negotiation_new_rule_block(v_neg), '<nulo>'));
  insert into _r(nome, esperado, veio) values ('negociacao inexistente', 'NOT_FOUND', coalesce(public._negotiation_new_rule_block(gen_random_uuid()), '<nulo>'));

  -- preparo, como sistema: a venda volta a "nao assinada" e a 1a parcela vira entrada
  update public.commercial_sales set closed_at = null, contract_signed = false, payment_confirmed = false where negotiation_id = v_neg;
  update public.payment_installments set kind = 'entrada', amount_cents = 9500, due_date = date '2026-12-09'
   where negotiation_id = v_neg and seq = 1;
  update public.payment_installments set amount_cents = 500, due_date = (date '2027-01-09' + make_interval(months => seq - 2))::date
   where negotiation_id = v_neg and seq > 1;
  update public.commercial_sales set closed_at = null, contract_signed = false, payment_confirmed = false where negotiation_id = v_com_documento;
  insert into _r(nome, esperado, veio) values ('com documento em assinatura nao passa', 'SIGNATURE_IN_PROGRESS', coalesce(public._negotiation_new_rule_block(v_com_documento), '<nulo>'));
  insert into _r(nome, esperado, veio) values ('sem assinatura e sem dinheiro: pode', '<nulo>', coalesce(public._negotiation_new_rule_block(v_neg), '<nulo>'));

  -- sem login
  begin perform public.negotiation_to_new_rule(v_neg); v_txt := 'passou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('sem login e recusado', 'NOT_ALLOWED', v_txt);
  insert into _r(nome, esperado, veio) values ('sem login a tela nao recebe resposta', '<nulo>', coalesce(public.negotiation_can_go_to_new_rule(v_neg)::text, '<nulo>'));

  -- alguem que nao negocia nesta unidade
  for v_quem in select p.id from public.profiles p where not coalesce(p.is_admin_master, false) and p.is_active loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_quem, 'role', 'authenticated')::text, true);
    if not public._negotiation_can_negotiate(v_clinic) then v_outro := v_quem; exit; end if;
  end loop;
  begin perform public.negotiation_to_new_rule(v_neg); v_txt := 'passou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('quem nao negocia e recusado', 'NOT_ALLOWED', case when v_outro is null then 'NAO MEDI: sem pessoa' else v_txt end);

  -- quem negocia (nao admin), se houver; senao o admin
  v_outro := null;
  for v_quem in select p.id from public.profiles p where not coalesce(p.is_admin_master, false) and p.is_active loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_quem, 'role', 'authenticated')::text, true);
    if public._negotiation_can_negotiate(v_clinic) then v_outro := v_quem; exit; end if;
  end loop;
  if v_outro is null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  end if;
  insert into _r(nome, esperado, veio) values ('quem passou foi consultor ou gerente (nao o admin)', 'true', (v_outro is not null)::text);
  insert into _r(nome, esperado, veio) values ('a tela recebe: pode', 'true', public.negotiation_can_go_to_new_rule(v_neg)->>'pode');
  begin perform public.negotiation_to_new_rule(v_neg); v_txt := 'passou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('quem negocia passa o contrato', 'passou', v_txt);

  insert into _r(nome, esperado, veio) select 'situacao / regra / meio', 'em_negociacao / asa4 / cartao_parcelado_asaas',
    status || ' / ' || coalesce(method_rule, '<nulo>') || ' / ' || payment_method from public.plan_negotiations where id = v_neg;
  insert into _r(nome, esperado, veio) select 'cobrancas em aberto voltaram a proposta', '0', count(*)::text
    from public.payment_installments where negotiation_id = v_neg and status = 'em_aberto';
  insert into _r(nome, esperado, veio) select 'proposta: entrada no cartao, 17 no parcelamento', '18 · cartao · 17',
    count(*)::text || ' · ' || max(e->>'payment_method') filter (where e->>'kind' = 'entrada') || ' · ' ||
    count(*) filter (where e->>'payment_method' = 'cartao_parcelado_asaas')::text
    from public.plan_negotiations n, jsonb_array_elements(n.proposed_schedule) e where n.id = v_neg;
  begin perform public.negotiation_to_new_rule(v_neg); v_txt := 'passou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('segunda vez e recusada', 'ALREADY_NEW_RULE', v_txt);

  -- o aceite de novo (como sistema: o gatilho da 0374 cria as cobrancas)
  perform set_config('request.jwt.claims', '', true);
  begin update public.plan_negotiations set status = 'aceita' where id = v_neg; v_txt := 'aceitou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('aceite de novo cria as cobrancas', 'aceitou', v_txt);
  select id into v_parc from public.payment_installments where negotiation_id = v_neg and kind = 'entrada' and status = 'em_aberto';
  insert into _r(nome, esperado, veio) values ('entrada vai pelo link do cartao do Asaas', 'CREDIT_CARD', coalesce(public._auto_charge_billing(v_parc), '<nulo>'));
  insert into _r(nome, esperado, veio) select 'parcelamento do Asaas com 17 parcelas', '17', count(*)::text from public._card_block_rows(v_neg, null);
  insert into _r(nome, esperado, veio) values ('quem confirma o pagamento e o Asaas (unidade pronta)', public.central_is_ready(v_clinic)::text, public._negotiation_asaas_confirms(v_neg)::text);

  -- a prova do porque da entrada: com a entrada DENTRO do parcelamento o aceite e recusado
  update public.plan_negotiations set status = 'em_negociacao' where id = v_neg;
  update public.plan_negotiations n set proposed_schedule = (
    select jsonb_agg(e || jsonb_build_object('payment_method', 'cartao_parcelado_asaas') order by ord)
      from jsonb_array_elements(n.proposed_schedule) with ordinality t(e, ord)) where n.id = v_neg;
  begin update public.plan_negotiations set status = 'aceita' where id = v_neg; v_txt := 'aceitou';
  exception when others then v_txt := sqlerrm; end;
  insert into _r(nome, esperado, veio) values ('entrada dentro do parcelamento: aceite recusado', 'PARCELADO_ASAAS_VALORES', v_txt);
end;
$t$;
