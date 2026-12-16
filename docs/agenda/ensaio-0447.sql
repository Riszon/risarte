-- Ensaio da 0447 (AP225 e AP227) no treino, numa transação desfeita. Rodar com a
-- 0447 junto (concatenada) ou depois dela:
--   npm run treino:sql -- rodar <0447 + este arquivo> --conferir "select n, passo, ok, obs from r order by n"
-- Esperado: todas as linhas com ok = true. Usa a "Risarte Unidade Teste" (3 salas)
-- e clientes dela; nada fica gravado.
-- ⚠️ Não mede a cobrança da origem para quem cancela PELA API (current_user =
-- 'authenticated'): a porta do treino não troca de papel. Esse ramo é provado
-- pela régua e na tela.
create temp table r (n int, passo text, ok boolean, obs text);
do $e$
declare
  v_admin uuid := 'f9ceb155-f306-46bd-b748-39b1e0838f4e';
  v_clinic uuid := '73bea6c1-eaad-4e7f-adf5-6f2f8642d8dc';
  v_s1 uuid; v_s2 uuid; v_s3 uuid;
  v_c1 uuid; v_c2 uuid; v_c3 uuid;
  v_a uuid; v_b uuid; v_c uuid; v_x uuid;
  v_ini timestamptz := date_trunc('hour', now()) + interval '30 days 10 hours';
  ap record; v_sit text; v_err text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  select id into v_s1 from public.clinic_rooms where clinic_id = v_clinic and is_active and deleted_at is null order by sort_order, name limit 1;
  select id into v_s2 from public.clinic_rooms where clinic_id = v_clinic and is_active and deleted_at is null order by sort_order, name offset 1 limit 1;
  select id into v_s3 from public.clinic_rooms where clinic_id = v_clinic and is_active and deleted_at is null order by sort_order, name offset 2 limit 1;
  select id into v_c1 from public.clients where clinic_id = v_clinic and status <> 'anonymized' order by id limit 1;
  select id into v_c2 from public.clients where clinic_id = v_clinic and status <> 'anonymized' order by id offset 1 limit 1;
  select id into v_c3 from public.clients where clinic_id = v_clinic and status <> 'anonymized' order by id offset 2 limit 1;

  -- O atendimento do "Dr. Therlys", que atrasou, ocupa a sala 1.
  insert into public.appointments (clinic_id, client_id, type, starts_at, ends_at, room_id, attendance)
  values (v_clinic, v_c1, 'treatment_session', v_ini - interval '1 hour', v_ini, v_s1, 'in_service') returning id into v_a;
  -- O meu paciente, marcado na sala 1, logo depois.
  insert into public.appointments (clinic_id, client_id, type, starts_at, ends_at, room_id)
  values (v_clinic, v_c2, 'treatment_session', v_ini, v_ini + interval '1 hour', v_s1) returning id into v_b;
  -- A sala 2 tem outro paciente marcado no mesmo horário.
  insert into public.appointments (clinic_id, client_id, type, starts_at, ends_at, room_id)
  values (v_clinic, v_c3, 'treatment_session', v_ini + interval '30 minutes', v_ini + interval '90 minutes', v_s2) returning id into v_c;

  for ap in select * from public.rooms_for_call(v_b) loop
    if ap.room_id = v_s1 then
      insert into r values (1, 'sala 1 (a marcada): em atendimento', ap.situacao = 'em_atendimento' and ap.is_current, ap.situacao || ' ' || ap.is_current);
    elsif ap.room_id = v_s2 then
      insert into r values (2, 'sala 2: reservada no horário', ap.situacao = 'reservada' and not ap.is_current, ap.situacao);
    elsif ap.room_id = v_s3 then
      insert into r values (3, 'sala 3: livre', ap.situacao = 'livre', ap.situacao);
    end if;
  end loop;

  -- Chamar na sala 2 (reservada) o banco recusa; na sala 3 chama.
  begin
    perform public.call_attendance_with_room(v_b, v_s2);
    insert into r values (4, 'chamar na sala reservada recusa', false, 'passou');
  exception when others then
    insert into r values (4, 'chamar na sala reservada recusa', sqlerrm like '%ROOM_TIME_CONFLICT%', sqlerrm);
  end;
  perform public.call_attendance_with_room(v_b, v_s3);
  select room_id, attendance into ap from public.appointments where id = v_b;
  insert into r values (5, 'chamar na sala 3: vai para a sala 3, em atendimento', ap.room_id = v_s3 and ap.attendance::text = 'in_service', ap.attendance::text);

  -- Encaixe: a reserva da sala 2 não pesa.
  -- (a reserva da sala 2 passa para outro cliente, e o encaixe cai NO MESMO horário dela)
  update public.appointments set client_id = v_c1 where id = v_c;
  insert into public.appointments (clinic_id, client_id, type, starts_at, ends_at, is_fit_in)
  values (v_clinic, v_c3, 'urgency', v_ini + interval '20 minutes', v_ini + interval '60 minutes', true) returning id into v_x;
  select situacao into v_sit from public.rooms_for_call(v_x) where room_id = v_s2;
  insert into r values (6, 'encaixe no horário da reserva: a sala 2 aparece livre', v_sit = 'livre', v_sit);
  update public.appointments set is_fit_in = false, type = 'treatment_session' where id = v_x;
  select situacao into v_sit from public.rooms_for_call(v_x) where room_id = v_s2;
  insert into r values (12, 'o mesmo horário sem ser encaixe: reservada (o controle do passo 6)', v_sit = 'reservada', v_sit);

  -- Sem login, recusa.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform * from public.rooms_for_call(v_b);
    insert into r values (7, 'sem login: recusa', false, 'passou');
  exception when others then
    insert into r values (7, 'sem login: recusa', sqlerrm = 'NOT_ALLOWED', sqlerrm);
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  -- Quem desmarcou.
  update public.appointments set status = 'cancelled', cancel_origin = 'comercial', cancel_note = '  remarcou para a semana que vem  ' where id = v_c;
  select * into ap from public.appointments where id = v_c;
  insert into r values (8, 'cancelar grava origem, motivo, quem e quando',
    ap.cancel_origin = 'comercial' and ap.cancel_note = 'remarcou para a semana que vem' and ap.cancelled_by = v_admin and ap.cancelled_at is not null,
    coalesce(ap.cancel_origin, '-') || ' / ' || coalesce(ap.cancel_note, '-'));
  update public.appointments set status = 'scheduled' where id = v_c;
  select * into ap from public.appointments where id = v_c;
  insert into r values (9, 'voltar de cancelado apaga a origem',
    ap.cancel_origin is null and ap.cancel_note is null and ap.cancelled_at is null and ap.cancelled_by is null, coalesce(ap.cancel_origin, 'nulo'));
  begin
    update public.appointments set status = 'cancelled', cancel_origin = 'dentista' where id = v_c;
    insert into r values (10, 'origem fora da lista recusa', false, 'passou');
  exception when check_violation then
    insert into r values (10, 'origem fora da lista recusa', true, sqlerrm);
  end;
  -- O caminho do sistema (função do banco, sem pessoa pela API) cancela sem origem.
  update public.appointments set status = 'cancelled' where id = v_c;
  select * into ap from public.appointments where id = v_c;
  insert into r values (11, 'sistema cancela sem origem (fica sem registro)', ap.status::text = 'cancelled' and ap.cancel_origin is null, current_user::text);
end;
$e$;
