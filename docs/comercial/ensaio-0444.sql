-- ENSAIO da 0444 (AP206). Numa transação que se desfaz:
--   cat supabase/migrations/0444_*.sql docs/comercial/ensaio-0444.sql > /tmp/e.sql   (antes da 0444 no treino)
--   npm run treino:sql -- rodar /tmp/e.sql --conferir "select n, nome, esperado, veio, esperado = veio as ok from _r order by n"
-- Usa uma apresentação antiga do treino (já concluída), reaberta como sistema
-- dentro do ensaio. Não grava nada.
-- Não mede: o aceite pela tela (accept_negotiation chamado pela API).

create temp table _r (n serial, nome text, esperado text, veio text) on commit drop;
do $t$
declare
  v_appt uuid := '58a0dff5-0a34-4741-847a-169199426370';
  v_neg uuid := 'b9bd57ad-9524-441b-804a-cbcf80d86dbf';
  v_caller uuid := '50ce7446-87ce-4222-bc61-789107688838';
  v_admin uuid := 'f9ceb155-f306-46bd-b748-39b1e0838f4e';
  v_client uuid; v_outro uuid; v_txt text;
begin
  perform set_config('request.jwt.claims', '', true);
  select client_id into v_client from public.plan_negotiations where id = v_neg;
  select a.id into v_outro from public.appointments a
   where a.client_id = v_client and a.type <> 'commercial_presentation' order by a.starts_at desc limit 1;

  -- preparo, como sistema: a negociação volta a "em negociação" e a apresentação a "em atendimento"
  update public.plan_negotiations set status = 'em_negociacao' where id = v_neg;
  update public.appointments set attendance = 'in_service', status = 'scheduled', done_at = null, done_by = null, called_by = v_caller where id = v_appt;
  update public.appointments set attendance = 'in_service', status = 'scheduled', done_at = null, done_by = null where id = v_outro;
  insert into _r(nome, esperado, veio) select 'preparo: apresentacao em atendimento', 'in_service', attendance::text from public.appointments where id = v_appt;

  -- 1) mudança que não é aceite não encerra
  update public.plan_negotiations set status = 'aguardando_autorizacao' where id = v_neg;
  insert into _r(nome, esperado, veio) select 'aguardando autorizacao nao encerra', 'in_service', attendance::text from public.appointments where id = v_appt;

  -- 2) aceite por quem NÃO chamou (o Admin): encerra mesmo assim
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  update public.plan_negotiations set status = 'aceita' where id = v_neg;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) select 'aceite de quem nao chamou encerra', 'done', attendance::text from public.appointments where id = v_appt;
  insert into _r(nome, esperado, veio) select 'fica concluido, com hora', 'completed/true', status::text || '/' || (done_at is not null)::text from public.appointments where id = v_appt;
  insert into _r(nome, esperado, veio) select 'outro atendimento do cliente nao e tocado', 'in_service', attendance::text from public.appointments where id = v_outro;

  -- 3) voltar para "em negociação" não reabre
  update public.plan_negotiations set status = 'em_negociacao' where id = v_neg;
  insert into _r(nome, esperado, veio) select 'voltar a negociar nao reabre', 'done', attendance::text from public.appointments where id = v_appt;

  -- 4) aceite por quem chamou: encerra pelo caminho normal
  update public.appointments set attendance = 'in_service', status = 'scheduled', done_at = null, done_by = null where id = v_appt;
  perform set_config('request.jwt.claims', json_build_object('sub', v_caller, 'role', 'authenticated')::text, true);
  update public.plan_negotiations set status = 'aceita' where id = v_neg;
  perform set_config('request.jwt.claims', '', true);
  insert into _r(nome, esperado, veio) select 'aceite de quem chamou encerra', 'done', attendance::text from public.appointments where id = v_appt;
  insert into _r(nome, esperado, veio) select 'quem concluiu fica gravado', v_caller::text, coalesce(done_by::text, '<nulo>') from public.appointments where id = v_appt;

  -- 5) gravar de novo "aceita" (sem mudar) não mexe em atendimento reaberto
  update public.appointments set attendance = 'in_service', status = 'scheduled', done_at = null, done_by = null where id = v_appt;
  update public.plan_negotiations set status = 'aceita', updated_at = now() where id = v_neg;
  insert into _r(nome, esperado, veio) select 'aceita que continua aceita nao encerra', 'in_service', attendance::text from public.appointments where id = v_appt;

  -- 6) o aceite nunca é derrubado: a negociação ficou aceita em todos os passos
  insert into _r(nome, esperado, veio) select 'a negociacao segue aceita', 'aceita', status from public.plan_negotiations where id = v_neg;
end $t$;
