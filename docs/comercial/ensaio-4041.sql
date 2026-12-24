-- Ensaio da 4041 (só no TREINO, sempre desfeito). Rodar o arquivo da 4041 e este juntos:
--   cat supabase/migrations/4041*.sql docs/comercial/ensaio-4041.sql > /tmp/e.sql
--   npm run treino:sql -- rodar /tmp/e.sql --conferir "select * from res order by n"
-- Esperado: 27 linhas, todas com ok = true (usa vendas de teste VD-00822 a VD-00825 e VD-00839).
create temp table res(n int, caso text, ok boolean, obs text);
create or replace function pg_temp.como(u uuid) returns void language sql as $$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub',u,'role','authenticated')::text end, true); $$;
create or replace function pg_temp.tenta(q text) returns text language plpgsql as $$ declare r text; begin execute q into r; return 'OK:'||coalesce(r,''); exception when others then return sqlerrm; end; $$;
do $$
declare c uuid := '9490e17e-2f0c-4a2d-838b-0990577a2ab7'; rec uuid; ger uuid; fora uuid; sdr uuid;
 a uuid; b uuid; d uuid; g uuid; h uuid; i1 uuid; r text; j jsonb; x record;
begin
  select user_id into rec from user_clinic_roles_all where clinic_id=c and role='receptionist' and user_id not in (select id from profiles where is_admin_master) limit 1;
  select user_id into ger from user_clinic_roles_all where clinic_id=c and role='unit_manager' and user_id not in (select id from profiles where is_admin_master) limit 1;
  select u.user_id into fora from user_clinic_roles_all u where u.role='receptionist' and u.clinic_id<>c and not exists(select 1 from user_clinic_roles_all z where z.user_id=u.user_id and z.clinic_id=c) limit 1;
  -- papéis ausentes ou unidade fechada: abre a janela só nesta transação
  delete from system_closed_clinics where clinic_id=c;
  insert into res values (0,'usuarios', rec is not null and ger is not null and fora is not null, concat(rec is null,ger is null,fora is null));
  select id into a from direct_sales where code='VD-00822'; select id into b from direct_sales where code='VD-00823';
  select id into d from direct_sales where code='VD-00824'; select id into g from direct_sales where code='VD-00825'; select id into h from direct_sales where code='VD-00839';
  select id into i1 from payment_installments where direct_sale_id=a and status='em_aberto' order by seq limit 1;
  perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select register_payment_receipt(%L,100,today_br(),%L,null,null,gen_random_uuid())', i1,'cartao_parcelado'));
  insert into res values (1,'maquininha em parcela de dinheiro recusa', r like '%RECEIPT_METHOD%', r);
  perform pg_temp.como(null); update payment_installments set payment_method='cartao_parcelado' where id=i1; perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select register_payment_receipt(%L,(select amount_cents from payment_installments where id=%L)::int,today_br(),%L,null,null,gen_random_uuid())', i1,i1,'cartao_parcelado'));
  insert into res select 2,'maquininha conclui a venda', closed_at is not null and payment_confirmed and r like 'OK%', r from direct_sales where id=a;
  j := direct_sale_cancel_check(a);
  insert into res values (3,'check recepcao: desfazer, nao pode', j->>'modo'='desfazer' and not (j->>'pode')::boolean, j::text);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',a,'motivo teste')); insert into res values (4,'recepcao nao desfaz', r like '%MANAGER_REQUIRED%', r);
  perform pg_temp.como(ger);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',a,'abc')); insert into res values (5,'motivo curto', r like '%REASON_REQUIRED%', r);
  r := pg_temp.tenta(format('select cancel_direct_sale(%L)',a)); insert into res values (6,'porta antiga recusa concluida', r like '%ALREADY_CLOSED%', r);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',a,'venda lançada errada'));
  select * into x from direct_sales where id=a;
  insert into res values (7,'gerente desfaz', r='OK:desfazer' and x.cancelled and x.closed_at is null and not x.payment_confirmed and x.cancel_reason='venda lançada errada' and x.cancelled_by=ger, r);
  insert into res select 8,'parcelas canceladas', bool_and(status='cancelada' and coalesce(paid_amount_cents,0)=0), string_agg(status||':'||paid_amount_cents,',') from payment_installments where direct_sale_id=a;
  insert into res select 9,'caixa zera no razao', coalesce(sum(case when direction='inflow' then amount_cents else -amount_cents end),0)=0 and count(*)>=2, sum(case when direction='inflow' then amount_cents else -amount_cents end)::text||' em '||count(*) from financial_entries where source_type='receipt_cash' and source_id in (select pr.id from payment_receipts pr join payment_installments pi on pi.id=pr.installment_id where pi.direct_sale_id=a);
  insert into res select 10,'receita sai', count(*) filter (where status in ('open','settled'))=0 and count(*)>0, string_agg(status,',') from financial_entries where source_type='installment_accrual' and source_id in (select id from payment_installments where direct_sale_id=a);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',a,'de novo aqui')); insert into res values (11,'cancelar 2x', r like '%ALREADY_CANCELLED%', r);
  perform pg_temp.como(fora);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',b,'motivo teste')); insert into res values (12,'outra unidade', r like '%NOT_ALLOWED%' and direct_sale_cancel_check(b) is null, r);
  perform pg_temp.como(rec);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',b,'cliente desistiu')); insert into res select 13,'recepcao cancela aberta', r='OK:direto' and cancelled and cancel_reason='cliente desistiu', r from direct_sales where id=b;
  -- outro dia
  select id into i1 from payment_installments where direct_sale_id=d and status='em_aberto' order by seq limit 1;
  r := pg_temp.tenta(format('select register_payment_receipt(%L,(select amount_cents from payment_installments where id=%L)::int,today_br(),%L,null,null,gen_random_uuid())', i1,i1,'dinheiro'));
  insert into res values (14,'dinheiro segue entrando', r like 'OK%', r);
  perform pg_temp.como(null); update payment_receipts set created_at=now()-interval '1 day' where installment_id=i1; perform pg_temp.como(ger);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',d,'motivo teste')); insert into res values (15,'outro dia = distrato', r like '%DISTRATO_REQUIRED:outro_dia%', r);
  -- procedimento feito
  select id into i1 from payment_installments where direct_sale_id=g and status='em_aberto' order by seq limit 1;
  r := pg_temp.tenta(format('select register_payment_receipt(%L,(select amount_cents from payment_installments where id=%L)::int,today_br(),%L,null,null,gen_random_uuid())', i1,i1,'dinheiro'));
  perform pg_temp.como(null);
  insert into treatment_sessions(clinic_id,client_id,direct_sale_id,procedure_name,session_index,session_total,status,done_at) select clinic_id,client_id,id,'ensaio 4041',1,1,'done',now() from direct_sales where id=g;
  perform pg_temp.como(ger);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',g,'motivo teste')); insert into res values (16,'feito = distrato', r like '%DISTRATO_REQUIRED:procedimento_feito%', r);
  -- concluida sem dinheiro, com sessao feita
  perform pg_temp.como(null);
  insert into treatment_sessions(clinic_id,client_id,direct_sale_id,procedure_name,session_index,session_total,status,done_at) select clinic_id,client_id,id,'ensaio 4041',1,1,'done',now() from direct_sales where id=h;
  update direct_sales set payment_confirmed=true,status='concluida',closed_at=now() where id=h; perform pg_temp.como(rec);
  j := direct_sale_cancel_check(h);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',h,'concluida por engano'));
  insert into res select 17,'concluida sem dinheiro cancela direto', r='OK:direto' and cancelled and closed_at is null, r||j::text from direct_sales where id=h;
  insert into res select 18,'o feito continua feito', count(*) filter (where status='done')=2, string_agg(status::text,',') from treatment_sessions where direct_sale_id=h;
  -- 2a parte: porta antiga com dinheiro, SDR, Asaas, deposito, pedido de distrato, beneficio
  perform pg_temp.como(null);
  update payment_receipts set created_at=now() where installment_id in (select id from payment_installments where direct_sale_id=d);
  update direct_sales set closed_at=null where id=d; perform pg_temp.como(ger);
  r := pg_temp.tenta(format('select cancel_direct_sale(%L)',d)); insert into res values (19,'porta antiga nao estorna', r='DISTRATO_REQUIRED', r);
  j := direct_sale_cancel_check((select id from direct_sales where code='VD-00092'));
  insert into res values (20,'pago no Asaas = distrato', j->>'modo'='distrato' and j->>'porque'='pago_no_asaas', j::text);
  perform pg_temp.como(null);
  insert into cash_deposits(id,clinic_id,kind,bank_account_id,deposited_on,amount_cents,receipts_cents,proof_path,created_by) values ('00000000-0000-4000-8000-000000004041',c,'manual',(select id from bank_accounts where clinic_id=c limit 1),today_br(),1,1,'ensaio',ger);
  insert into cash_deposit_items(deposit_id,receipt_id,amount_cents) select '00000000-0000-4000-8000-000000004041',pr.id,pr.amount_cents from payment_receipts pr join payment_installments pi on pi.id=pr.installment_id where pi.direct_sale_id=d and not pr.reversed limit 1;
  perform pg_temp.como(ger);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',d,'motivo teste')); insert into res values (21,'depositado = distrato', r like '%:depositado%', r);
  perform pg_temp.como(null);
  select id into i1 from direct_sales where code='VD-00841';
  select user_id into sdr from user_clinic_roles_all where clinic_id<>c and role='sdr' and user_id not in (select id from profiles where is_admin_master) limit 1;
  update user_clinic_roles_all set unit_scope='all' where user_id=sdr and role='sdr'; delete from system_closed_clinics where user_id=sdr;
  insert into distrato_requests(clinic_id,client_id,direct_sale_id,origin,reason) select clinic_id,client_id,id,'pedido','ensaio' from direct_sales where id=i1;
  insert into empresarial.benefit_usage(client_id,clinic_id,procedure_id,source,source_ref) select s.client_id,s.clinic_id,it.procedure_id,'DIRECT_SALE',it.id from direct_sales s join direct_sale_items it on it.sale_id=s.id where s.id=i1 limit 1;
  get diagnostics r = row_count; insert into res values (22,'beneficio montado', r='1', r);
  perform pg_temp.como(sdr);
  r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',i1,'motivo da SDR')); insert into res values (23,'SDR: a mesma regra de quem fecha', (r='OK:direto')=direct_sale_can_close(c), r);
  perform pg_temp.como(rec); r := pg_temp.tenta(format('select direct_sale_cancel(%L,%L)',i1,'cliente desistiu')); insert into res values (26,'com pedido de distrato aberto cancela', r='OK:direto', r);
  perform pg_temp.como(null);
  insert into res select 24,'pedido de distrato encerra', bool_and(status<>'aberto'), string_agg(status,',') from distrato_requests where direct_sale_id=i1;
  insert into res select 25,'beneficio volta', count(*)=0, count(*)::text from empresarial.benefit_usage where source='DIRECT_SALE' and source_ref in (select id from direct_sale_items where sale_id=i1);
end $$;
