-- ENSAIO da 0446 (AP207). Numa transação que se desfaz:
--   cat supabase/migrations/0446_*.sql docs/comercial/ensaio-0446.sql > /tmp/e.sql   (antes da 0446 no treino)
--   npm run treino:sql -- rodar /tmp/e.sql --conferir "select n, nome, esperado, veio, esperado = veio as ok from _r order by n"
-- Rodado SÓ com este arquivo, antes da 0446, as conferências 2 e 3 falham: é a prova do defeito.
-- Usa uma apresentação antiga do treino (já concluída), reaberta como sistema
-- dentro do ensaio. Não grava nada.
-- Não mede: o botão da tela; a tela de Atendimento da recepção.

create temp table _r (n serial, nome text, esperado text, veio text) on commit drop;
do $t$
declare
  v_appt uuid := '58a0dff5-0a34-4741-847a-169199426370';
  v_neg uuid := 'b9bd57ad-9524-441b-804a-cbcf80d86dbf';
  v_admin uuid := 'f9ceb155-f306-46bd-b748-39b1e0838f4e';
  v_recep uuid := '8991ff21-b4ba-481f-96da-70cc4a74e5a6';
  v_outro uuid := '3d010ba9-569f-4e5f-bd50-1eff6f0aba67';
  v_client uuid; v_clinic uuid; v_card uuid; v_txt text;
begin
  perform set_config('request.jwt.claims', '', true);
  select client_id into v_client from public.plan_negotiations where id = v_neg;
  select clinic_id into v_clinic from public.clients where id = v_client;
  v_card := public.commercial_ensure_card(v_client);

  -- preparo, como sistema: SEM resumo, cartão "acontecendo agora", em atendimento
  insert into public.commercial_presentations (client_id, clinic_id, summary)
    values (v_client, v_clinic, null)
    on conflict (client_id) do update set summary = null;
  update public.commercial_cards set stage = 'acontecendo_agora', presenting_since = now() where id = v_card;
  update public.appointments set attendance = 'in_service', status = 'scheduled', done_at = null, done_by = null, called_by = v_admin where id = v_appt;

  -- 1) iniciar follow-up, por quem chamou, sem resumo: passa e encerra
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_start_followup(v_client);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('follow-up sem resumo: passa', 'passou', v_txt);
  insert into _r(nome, esperado, veio) select 'cartao em follow-up, atendimento concluido', 'follow_up/done',
    (select stage from public.commercial_cards where id = v_card) || '/' || (select attendance::text from public.appointments where id = v_appt);
  insert into _r(nome, esperado, veio) select 'quem concluiu ficou registrado', v_admin::text,
    (select done_by::text from public.appointments where id = v_appt);
  insert into _r(nome, esperado, veio) select 'follow-up com prazo e proxima tentativa', 'true',
    (select (followup_deadline is not null and next_attempt_at is not null and presenting_since is null)::text from public.commercial_cards where id = v_card);

  -- 2) cliente só EM ESPERA: o follow-up começa e a espera não é tocada
  update public.commercial_cards set stage = 'a_apresentar' where id = v_card;
  update public.appointments set attendance = 'waiting', done_at = null, done_by = null, called_by = null where id = v_appt;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_start_followup(v_client);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('em espera: follow-up passa', 'passou', v_txt);
  insert into _r(nome, esperado, veio) select 'em espera: a espera nao e tocada', 'follow_up/waiting',
    (select stage from public.commercial_cards where id = v_card) || '/' || (select attendance::text from public.appointments where id = v_appt);

  -- 3) sem login: recusa
  update public.commercial_cards set stage = 'acontecendo_agora' where id = v_card;
  update public.appointments set attendance = 'in_service', called_by = v_admin where id = v_appt;
  begin
    perform public.commercial_start_followup(v_client);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  insert into _r(nome, esperado, veio) values ('sem pessoa logada: recusa', 'NOT_ALLOWED', v_txt);

  -- 4) recepção (não é do comercial): recusa, e nada muda
  perform set_config('request.jwt.claims', json_build_object('sub', v_recep, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_start_followup(v_client);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('recepcao: recusa', 'NOT_ALLOWED', v_txt);
  insert into _r(nome, esperado, veio) select 'recusa: cartao e atendimento como estavam', 'acontecendo_agora/in_service',
    (select stage from public.commercial_cards where id = v_card) || '/' || (select attendance::text from public.appointments where id = v_appt);

  -- 5) consultor que NÃO chamou o cliente: recusa, e o cartão não muda
  --    (conta de teste do agente, reativada só dentro do ensaio)
  update public.profiles set is_active = true where id = v_outro;
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated')::text, true);
  begin
    perform public.commercial_start_followup(v_client);
    v_txt := 'passou';
  exception when others then v_txt := sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) values ('consultor que nao chamou: recusa', 'NOT_CALLER', v_txt);
  insert into _r(nome, esperado, veio) select 'nao chamou: cartao e atendimento como estavam', 'acontecendo_agora/in_service',
    (select stage from public.commercial_cards where id = v_card) || '/' || (select attendance::text from public.appointments where id = v_appt);
end $t$;
