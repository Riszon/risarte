-- ENSAIO da 0445 (AP206, correção). Numa transação que se desfaz:
--   cat supabase/migrations/0445_*.sql docs/comercial/ensaio-0445.sql > /tmp/e.sql   (antes da 0445 no treino)
--   npm run treino:sql -- rodar /tmp/e.sql --conferir "select n, nome, esperado, veio, esperado = veio as ok from _r order by n"
-- Usa uma apresentação antiga do treino (já concluída), reaberta como sistema
-- dentro do ensaio. Não grava nada.
-- Não mede: o botão da tela; o resumo de plano complementar contando.

create temp table _r (n serial, nome text, esperado text, veio text) on commit drop;
do $t$
declare
  v_appt uuid := '58a0dff5-0a34-4741-847a-169199426370';
  v_neg uuid := 'b9bd57ad-9524-441b-804a-cbcf80d86dbf';
  v_admin uuid := 'f9ceb155-f306-46bd-b748-39b1e0838f4e';
  v_client uuid; v_clinic uuid; v_card uuid; v_txt text;
begin
  perform set_config('request.jwt.claims', '', true);
  select client_id into v_client from public.plan_negotiations where id = v_neg;
  select clinic_id into v_clinic from public.clients where id = v_client;

  -- preparo, como sistema: sem resumo, cartão "acontecendo agora", apresentação em atendimento
  update public.plan_negotiations set status = 'em_negociacao' where id = v_neg;
  insert into public.commercial_presentations (client_id, clinic_id, summary)
    values (v_client, v_clinic, null)
    on conflict (client_id) do update set summary = null;
  update public.plan_complement_presentations set summary = null where client_id = v_client;
  v_card := public.commercial_ensure_card(v_client);
  update public.commercial_cards set stage = 'acontecendo_agora', presenting_since = now() where id = v_card;
  update public.appointments set attendance = 'in_service', status = 'scheduled', done_at = null, done_by = null, called_by = v_admin where id = v_appt;
  insert into _r(nome, esperado, veio) select 'preparo: cartao acontecendo, em atendimento', 'acontecendo_agora/in_service',
    (select stage from public.commercial_cards where id = v_card) || '/' || (select attendance::text from public.appointments where id = v_appt);

  -- 1) finalizar SEM resumo: recusa, e nada muda
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_set_stage(v_client, 'apresentado', null);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('sem resumo: recusa com SUMMARY_REQUIRED', 'SUMMARY_REQUIRED', v_txt);
  insert into _r(nome, esperado, veio) select 'sem resumo: cartao e atendimento ficam como estavam', 'acontecendo_agora/in_service',
    (select stage from public.commercial_cards where id = v_card) || '/' || (select attendance::text from public.appointments where id = v_appt);

  -- 2) resumo só com espaços também não vale
  update public.commercial_presentations set summary = '   ' where client_id = v_client;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_set_stage(v_client, 'apresentado', null);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('resumo em branco: recusa', 'SUMMARY_REQUIRED', v_txt);

  -- 3) sem resumo, as outras etapas continuam passando (voltar para "a apresentar")
  begin
    update public.commercial_cards set stage = 'a_apresentar' where id = v_card;
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  insert into _r(nome, esperado, veio) values ('sem resumo: outra etapa passa', 'passou', v_txt);

  -- 4) outro caminho (mudança direta no cartão) também é recusado
  begin
    update public.commercial_cards set stage = 'apresentado' where id = v_card;
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  insert into _r(nome, esperado, veio) values ('mudanca direta para apresentado sem resumo: recusa', 'SUMMARY_REQUIRED', v_txt);

  -- 5) COM resumo: finaliza, o cartão vai para "apresentado" e o atendimento conclui
  update public.commercial_cards set stage = 'acontecendo_agora', presenting_since = now() where id = v_card;
  update public.commercial_presentations set summary = 'Resumo do ensaio (pode ignorar).' where client_id = v_client;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_set_stage(v_client, 'apresentado', null);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('com resumo: finaliza', 'passou', v_txt);
  insert into _r(nome, esperado, veio) select 'com resumo: cartao apresentado, atendimento concluido', 'apresentado/done',
    (select stage from public.commercial_cards where id = v_card) || '/' || (select attendance::text from public.appointments where id = v_appt);
  insert into _r(nome, esperado, veio) select 'a negociacao NAO foi aceita (finalizar nao depende do aceite)', 'em_negociacao', status from public.plan_negotiations where id = v_neg;

  -- 6) cartão que já está em "apresentado" não é tocado, mesmo sem resumo
  update public.commercial_presentations set summary = null where client_id = v_client;
  begin
    update public.commercial_cards set updated_at = now(), stage = 'apresentado' where id = v_card;
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  insert into _r(nome, esperado, veio) values ('ja apresentado: nao e tocado', 'passou', v_txt);
end $t$;
