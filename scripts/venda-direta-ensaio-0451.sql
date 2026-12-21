-- Ensaio da 0451 no TREINO, DESFEITO. Exige a 0451 aplicada.
--   npm run treino:sql -- rodar scripts/venda-direta-ensaio-0451.sql --conferir "select * from _ensaio_0451 order by n"
create temp table _ensaio_0451 (n int, nome text, ok boolean, extra text) on commit drop;

do $ensaio$
declare
  v_admin uuid;
  v_clinic uuid;
  v_sale uuid;
  v_sale2 uuid;
  v_err text;
  r record;
begin
  select id into v_admin from public.profiles where is_admin_master and is_active order by created_at limit 1;
  select id into v_clinic from public.clinics order by created_at limit 1;
  insert into public.direct_sales (clinic_id) values (v_clinic) returning id into v_sale;
  insert into public.direct_sales (clinic_id) values (v_clinic) returning id into v_sale2;

  -- Sem login: recusa.
  perform set_config('request.jwt.claims', '', true);
  begin
    perform public.cancel_direct_sale_with_reason(v_sale, 'motivo de teste');
    v_err := null;
  exception when others then v_err := sqlerrm; end;
  insert into _ensaio_0451 values (1, 'sem login recusa', coalesce(v_err like '%NOT_ALLOWED%', false), v_err);

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- Motivo vazio ou curto: recusa e a venda fica como estava.
  begin
    perform public.cancel_direct_sale_with_reason(v_sale, '   ');
    v_err := null;
  exception when others then v_err := sqlerrm; end;
  insert into _ensaio_0451 values (2, 'motivo em branco recusa', coalesce(v_err like '%REASON_REQUIRED%', false), v_err);
  begin
    perform public.cancel_direct_sale_with_reason(v_sale, 'abc');
    v_err := null;
  exception when others then v_err := sqlerrm; end;
  insert into _ensaio_0451 values (3, 'motivo curto recusa', coalesce(v_err like '%REASON_REQUIRED%', false), v_err);
  select cancelled, cancel_reason into r from public.direct_sales where id = v_sale;
  insert into _ensaio_0451 values (4, 'recusada: a venda não foi cancelada', not coalesce(r.cancelled, false) and r.cancel_reason is null, null);

  -- Com motivo: cancela e grava.
  perform public.cancel_direct_sale_with_reason(v_sale, '  Lançada no cliente errado  ');
  select cancelled, status::text as status, cancel_reason, cancelled_by into r from public.direct_sales where id = v_sale;
  insert into _ensaio_0451 values (5, 'com motivo: cancelada', r.cancelled and r.status = 'cancelada', r.status);
  insert into _ensaio_0451 values (6, 'o motivo fica gravado (sem espaços nas pontas)', r.cancel_reason = 'Lançada no cliente errado', r.cancel_reason);
  insert into _ensaio_0451 values (7, 'quem cancelou fica gravado', r.cancelled_by = v_admin, null);

  -- A outra venda não foi tocada.
  select cancelled, cancel_reason into r from public.direct_sales where id = v_sale2;
  insert into _ensaio_0451 values (8, 'outra venda intocada', not coalesce(r.cancelled, false) and r.cancel_reason is null, null);

  perform set_config('request.jwt.claims', '', true);
end
$ensaio$;
