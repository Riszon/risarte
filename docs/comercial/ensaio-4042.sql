-- Ensaio da 4042 (só no TREINO, sempre desfeito). Rodar os dois arquivos juntos:
--   cat supabase/migrations/4042*.sql docs/comercial/ensaio-4042.sql > <pasta temporária>/e.sql
--   npm run treino:sql -- rodar <pasta temporária>/e.sql --conferir "select * from res order by n"
-- Esperado: todas as linhas com ok = true (vendas de teste VD-00837 e VD-00819).
create temp table res(n int, caso text, ok boolean, obs text);
create or replace function pg_temp.como(u uuid) returns void language sql as $$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub',u,'role','authenticated')::text end, true); $$;
create or replace function pg_temp.tenta(q text) returns text language plpgsql as $$ declare r text; begin execute q into r; return 'OK:'||coalesce(r,''); exception when others then return sqlerrm; end; $$;
do $$
declare c uuid := '9490e17e-2f0c-4a2d-838b-0990577a2ab7'; rec uuid; coord uuid; sdr uuid; fora uuid; a uuid; b uuid; v int; r text; ch uuid; cli uuid; ap uuid; pr uuid; uz uuid; k int;
begin
  delete from system_closed_clinics where true;
  select id into a from direct_sales where code='VD-00837'; select id into b from direct_sales where code='VD-00819';
  select user_id into rec from user_clinic_roles_all u where clinic_id=c and role='receptionist' and u.user_id not in (select id from profiles where is_admin_master) and user_id not in (select created_by from direct_sales where id in (a,b)) limit 1;
  select u.user_id into fora from user_clinic_roles_all u where u.role='receptionist' and u.clinic_id<>c and not exists(select 1 from user_clinic_roles_all z where z.user_id=u.user_id and z.clinic_id=c) limit 1;
  select user_id into coord from user_clinic_roles_all u where clinic_id=c and role='clinical_coordinator' and not exists(select 1 from user_clinic_roles_all z where z.user_id=u.user_id and z.role<>'clinical_coordinator') and u.user_id not in (select id from profiles where is_admin_master) limit 1;
  select u.user_id into sdr from user_clinic_roles_all u where u.role='sdr' and u.user_id not in (select id from profiles where is_admin_master) limit 1;
  insert into res values (0,'usuarios', rec is not null and fora is not null and sdr is not null, concat_ws(',',rec,fora,sdr,coord));
  update user_clinic_roles_all set unit_scope='all' where user_id=sdr and role='sdr';

  perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select jsonb_array_length(sale_charges_read(null,%L)->''parcelas'')',a)); insert into res values (1,'outra recepcionista le as cobrancas', r='OK:2', r);
  r := pg_temp.tenta(format('select direct_sale_set_conditions(%L,''dinheiro'',1,0,0)',a)); select final_cents into v from direct_sales where id=a;
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,%L::jsonb)',a,jsonb_build_array(jsonb_build_object('kind','parcela','due_date',today_br(),'amount_cents',v))));
  insert into res select 2,'troca para dinheiro com cobranca cancelada', r like 'OK%' and count(*) filter (where status='cancelada')=2 and count(*) filter (where status='em_aberto' and payment_method='dinheiro' and amount_cents=v)=1, r from payment_installments where direct_sale_id=a;
  insert into res select 3,'a cobranca antiga continua no historico', count(*)=2, count(*)::text from charges x join payment_installments i on i.id=x.payment_installment_id where i.direct_sale_id=a;
  r := pg_temp.tenta(format('select register_payment_receipt((select id from payment_installments where direct_sale_id=%L and status=''em_aberto''),%s,today_br(),''dinheiro'',null,null,gen_random_uuid())',a,v));
  insert into res select 4,'recebe em dinheiro e conclui', r like 'OK%' and closed_at is not null, r from direct_sales where id=a;

  -- b: sem cobrança, as parcelas saem de verdade; com cobrança viva, trava.
  r := pg_temp.tenta(format('select direct_sale_set_conditions(%L,''pix'',1,0,0)',b)); select final_cents into v from direct_sales where id=b;
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,%L::jsonb)',b,jsonb_build_array(jsonb_build_object('kind','parcela','due_date',today_br(),'amount_cents',v))));
  insert into res select 5,'sem cobranca, apaga as antigas', r like 'OK%' and count(*)=1, r from payment_installments where direct_sale_id=b;
  perform pg_temp.como(null);
  insert into charges (clinic_id, source_type, payment_installment_id, client_id, payer_kind, billing_type, value_cents, due_date, status)
    select i.clinic_id,'installment',i.id,i.client_id,'client','PIX',i.amount_cents,i.due_date,'emitida' from payment_installments i where i.direct_sale_id=b returning id into ch;
  perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,%L::jsonb)',b,jsonb_build_array(jsonb_build_object('kind','parcela','due_date',today_br(),'amount_cents',v))));
  insert into res values (6,'cobranca viva continua travando', r like '%CHARGE_ACTIVE%', r);
  perform pg_temp.como(null); update charges set status='cancelada' where id=ch;
  update payment_installments set benefit_discount_cents=700 where direct_sale_id=b;
  perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select direct_sale_set_conditions(%L,''boleto'',2,0,0)',b)); select final_cents into v from direct_sales where id=b;
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,%L::jsonb)',b,jsonb_build_array(jsonb_build_object('kind','parcela','due_date',today_br(),'amount_cents',v/2),jsonb_build_object('kind','parcela','due_date',today_br()+30,'amount_cents',v-v/2))));
  insert into res select 7,'rateio do beneficio ignora a cancelada', r like 'OK%' and count(*) filter (where status='em_aberto')=2 and coalesce(sum(benefit_discount_cents) filter (where status='em_aberto'),0)=sale_recoverable_benefit_cents(null,b), r from payment_installments where direct_sale_id=b;

  perform pg_temp.como(fora);
  r := pg_temp.tenta(format('select sale_charges_read(null,%L)',b)); insert into res values (8,'recepcao de outra unidade nao le', r like '%NOT_ALLOWED%', r);
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,''[]''::jsonb)',b)); insert into res values (9,'recepcao de outra unidade nao troca', r like '%NOT_ALLOWED%', r);
  if coord is not null then perform pg_temp.como(coord);
    r := pg_temp.tenta(format('select save_payment_schedule(null,%L,''[]''::jsonb)',b)); insert into res values (10,'coordenador nao fecha', r like '%NOT_ALLOWED%', r); end if;

  -- SDR com alcance "Todas": paga, lê, lança e cancela.
  perform pg_temp.como(sdr);
  r := pg_temp.tenta(format('select direct_sale_set_conditions(%L,''pix'',1,0,0)',b)); insert into res values (11,'sdr define o pagamento', r like 'OK%', r);
  select final_cents into v from direct_sales where id=b;
  r := pg_temp.tenta(format('select save_payment_schedule(null,%L,%L::jsonb)',b,jsonb_build_array(jsonb_build_object('kind','parcela','due_date',today_br(),'amount_cents',v)))); insert into res values (12,'sdr grava as parcelas', r like 'OK%', r);
  r := pg_temp.tenta(format('select sale_charges_read(null,%L) is not null',b)); insert into res values (13,'sdr le as cobrancas', r='OK:true', r);
  select x.client_id, x.appointment_id into cli, ap from direct_sales x where x.id=b; select procedure_id into pr from direct_sale_items where sale_id=b limit 1;
  perform pg_temp.como(null); update procedures set direct_sale=true, direct_sale_sdr=true, is_active=true where id=pr; select coalesce((select price_cents from clinic_procedure_prices where clinic_id=c and procedure_id=pr),(select default_price_cents from procedures where id=pr)) into k; perform pg_temp.como(sdr);
  r := pg_temp.tenta(format('select create_direct_sale_v2(%L,%L,false,%L::jsonb,null)',cli,ap,jsonb_build_array(jsonb_build_object('procedure_id',pr,'quantity',1,'unit_price_cents',k,'program_discount_cents',0,'final_cents',k))));
  insert into res values (14,'sdr lanca', r like 'OK%', r);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,''motivo teste'')',b)); insert into res values (15,'sdr cancela', r like 'OK%', r);
  -- SDR sem alcance: nada.
  perform pg_temp.como(null); update user_clinic_roles_all set unit_scope='specific' where user_id=sdr and role='sdr'; delete from role_unit_access where user_clinic_role_id in (select id from user_clinic_roles_all where user_id=sdr); perform pg_temp.como(sdr);
  r := pg_temp.tenta(format('select sale_charges_read(null,%L)',b)); insert into res values (16,'sdr fora do alcance nao le', r like '%NOT_ALLOWED%', r);
  insert into res values (17,'sdr fora do alcance nao fecha', not direct_sale_can_close(c), null);
  perform pg_temp.como(null);
  insert into res values (18,'sem login nao fecha', not coalesce(direct_sale_can_close(c),false), null);
end $$;
