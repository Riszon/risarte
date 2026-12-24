-- Ensaio da 4043 (só no TREINO, sempre desfeito). Rodar junto com a migração:
--   cat supabase/migrations/4043*.sql docs/comercial/ensaio-4043.sql > <pasta temporária>/e.sql
--   npm run treino:sql -- rodar <pasta temporária>/e.sql --conferir "select * from res order by n"
-- Esperado: todas as linhas com ok = true (venda de teste VD-00837).
create temp table res(n int, caso text, ok boolean, obs text);
create or replace function pg_temp.como(u uuid) returns void language sql as $$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub',u,'role','authenticated')::text end, true); $$;
create or replace function pg_temp.tenta(q text) returns text language plpgsql as $$ declare r text; begin execute q into r; return 'OK:'||coalesce(r,''); exception when others then return sqlerrm; end; $$;
create or replace function pg_temp.p(m text, d date, v int) returns jsonb language sql as $$ select jsonb_build_object('kind','parcela','due_date',d,'amount_cents',v,'payment_method',m); $$;
create or replace function pg_temp.recebe(s uuid, m text) returns text language sql as $$ select pg_temp.tenta(format('select register_payment_receipt(%L,%s,today_br(),%L,null,%L,gen_random_uuid())', i.id, i.amount_cents - i.paid_amount_cents, m, 'ensaio')) from payment_installments i where i.direct_sale_id=s and i.payment_method=m and i.status in ('em_aberto','parcial') order by i.seq limit 1; $$;
do $$
declare c uuid; rec uuid; ger uuid; a uuid; v int; r text; d date := date_trunc('month', today_br())::date + interval '1 month'; k int;
begin
  delete from system_closed_clinics where true;
  select id, clinic_id into a, c from direct_sales where code='VD-00837';
  select user_id into rec from user_clinic_roles_all u where clinic_id=c and role='receptionist' and u.user_id not in (select id from profiles where is_admin_master) limit 1;
  select user_id into ger from user_clinic_roles_all u where clinic_id=c and role='unit_manager' limit 1;
  if ger is null then select id into ger from profiles where is_admin_master limit 1; end if;
  insert into res values (0,'usuarios', rec is not null and ger is not null, concat_ws(',',rec,ger));
  update sale_method_settings set card_machine_direct_sale = true where id;

  update treatment_sessions set status='cancelled' where direct_sale_id=a; -- a venda de teste já tinha procedimento feito
  perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select direct_sale_set_conditions(%L,''cartao_parcelado_asaas'',3,0,0)',a)); insert into res values (1,'condicoes da principal', r like 'OK%', r);
  select final_cents into v from direct_sales where id=a;
  -- As seis formas pedidas pelo dono, mais a maquininha.
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,%L::jsonb)',a, jsonb_build_array(
    pg_temp.p('dinheiro',today_br(),5000), pg_temp.p('pix',today_br(),6000), pg_temp.p('cartao',today_br(),7000),
    pg_temp.p('cartao_parcelado_asaas',d,10000), pg_temp.p('cartao_parcelado_asaas',(d+interval '1 month')::date,10000), pg_temp.p('cartao_parcelado_asaas',(d+interval '2 month')::date,10000),
    pg_temp.p('cartao_parcelado',today_br(),4000), pg_temp.p('boleto',d,8000), pg_temp.p('permuta',today_br(),v-60000))));
  select count(*) into k from payment_installments where direct_sale_id=a and status='em_aberto';
  insert into res values (2,'recepcao grava as formas todas', r like 'OK%' and k=9, r||' '||k);
  insert into res select 3,'o parcelamento do cartao confere', pg_temp.tenta(format('select _card_block_check(null,%L)',a)) like 'OK%', pg_temp.tenta(format('select _card_block_check(null,%L)',a));
  r := pg_temp.recebe(a,'permuta'); insert into res values (4,'recepcao nao recebe a permuta', r like '%PERMUTA_NOT_ALLOWED%', r);
  r := pg_temp.recebe(a,'pix'); insert into res values (5,'pix nao entra a mao', r not like 'OK%', r);
  r := pg_temp.recebe(a,'cartao_parcelado'); insert into res select 6,'a maquininha primeiro conclui a venda (qualquer ordem)', r like 'OK%' and closed_at is not null, r from direct_sales where id=a;
  r := pg_temp.recebe(a,'dinheiro'); insert into res values (7,'com a venda concluida, recebe o dinheiro', r like 'OK%', r);
  perform pg_temp.como(ger);
  r := pg_temp.recebe(a,'permuta'); insert into res values (8,'o gerente recebe a permuta', r like 'OK%', r);
  insert into res select 9,'pagas: as 3 do balcao; abertas: as do Asaas', count(*) filter (where status='paga')=3 and count(*) filter (where status='em_aberto')=6, count(*) filter (where status='paga')::text from payment_installments where direct_sale_id=a and status<>'cancelada';
  insert into res select 10,'a permuta fica fora do caixa', count(*)=1, count(*)::text from financial_entries e join bank_accounts b on b.id=e.bank_account_id where b.kind='permuta' and e.source_id in (select r2.id from payment_receipts r2 join payment_installments i on i.id=r2.installment_id where i.direct_sale_id=a);
  insert into res select 11,'desfazer no mesmo dia', modo='desfazer', concat_ws(' ',modo,porque) from _direct_sale_cancel_mode(a);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,''ensaio da 4043'')',a)); insert into res select 12,'o gerente desfaz as tres baixas', r like 'OK%' and cancelled, r from direct_sales where id=a;
  perform pg_temp.como(null);
end $$;
-- Outra venda: o que a Recepção NÃO pode.
do $$
declare a uuid; c uuid; rec uuid; v int; r text; i uuid;
begin
  select id, clinic_id into a, c from direct_sales where code='VD-00819';
  select user_id into rec from user_clinic_roles_all u where clinic_id=c and role='receptionist' and u.user_id not in (select id from profiles where is_admin_master) limit 1;
  perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select direct_sale_set_conditions(%L,''permuta'',1,0,0)',a)); insert into res values (13,'recepcao nao faz a venda inteira em permuta', r like '%PERMUTA_NOT_ALLOWED%', r);
  r := pg_temp.tenta(format('select direct_sale_set_conditions(%L,''dinheiro'',2,0,0)',a)); select final_cents into v from direct_sales where id=a;
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,%L::jsonb)',a,jsonb_build_array(pg_temp.p('dinheiro',today_br(),v/2),pg_temp.p('pix',today_br(),v-v/2)))); insert into res values (14,'dinheiro + pix', r like 'OK%', r);
  select id into i from payment_installments where direct_sale_id=a and payment_method='pix' and status='em_aberto';
  r := pg_temp.tenta(format('select installment_set_method(%L,''permuta'',''teste'')',i)); insert into res values (15,'recepcao nao troca parcela para permuta', r like '%PERMUTA_NOT_ALLOWED%', r);
end $$;
