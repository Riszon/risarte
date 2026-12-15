-- 4032 — O cartão do contrato de tratamento pelo Asaas (AP201; relatos OC-00045 e OC-00046)
--
-- Decisões do dono (09/12/2026):
--   1. Cartão no contrato de tratamento vai pelo link do Asaas, como na venda
--      direta. Sem opção de maquininha.
--   2. "Cartão parcelado na maquininha" sai do contrato NOVO. Contrato antigo
--      segue como está até a última parcela.
--   3. A criação automática da unidade NÃO é ligada aqui.
--
-- O que muda no banco:
--   a) plan_negotiations.method_rule ('asa4' = regra nova). Contrato já
--      assinado, com algo recebido ou com parcelado na maquininha fica sem a
--      marca (regra antiga).
--   b) _auto_charge_billing: parcela 'cartao' de negociação com a marca passa
--      a ser do Asaas (CREDIT_CARD). Troca por âncora, linha a linha.
--   c) Negociação com a marca recusa 'cartao_parcelado' (METHOD_NOT_ALLOWED).
--   d) "Pagamento confirmado" marcado À MÃO é recusado (ASAAS_CONFIRMS) quando
--      quem confirma é o Asaas — mesma regra da venda direta (4029), agora no
--      banco. O Admin Master continua podendo.
--   e) commercial_closing_mode(): a tela pergunta quem confirma.
--
-- Não mexe em sale_charges_read (a 4031, da sessão do Asaas, mexeu).
-- Roda duas vezes sem erro. Desfazer: docs/asaas/desfazer-4032.sql.

-- a) A marca ------------------------------------------------------------------
alter table public.plan_negotiations add column if not exists method_rule text;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'plan_negotiations_method_rule_check') then
    alter table public.plan_negotiations
      add constraint plan_negotiations_method_rule_check check (method_rule is null or method_rule = 'asa4');
  end if;
end;
$do$;

comment on column public.plan_negotiations.method_rule is
  '4032: asa4 = contrato na regra nova (cartão pelo Asaas, sem parcelado na maquininha). Nulo = contrato antigo.';

-- As negociações ainda sem contrato assinado entram na regra nova. Uma a uma:
-- uma linha que algum gatilho recuse não derruba as outras.
do $do$
declare r record; v_ok integer := 0; v_fora integer := 0;
begin
  if (select column_default from information_schema.columns
       where table_schema = 'public' and table_name = 'plan_negotiations' and column_name = 'method_rule') is null then
    for r in
      select n.id from public.plan_negotiations n
       where n.method_rule is null
         and n.payment_method is distinct from 'cartao_parcelado'
         and not exists (select 1 from public.commercial_sales s
                          where s.negotiation_id = n.id and (s.contract_signed or s.closed_at is not null))
         and not exists (select 1 from public.payment_installments i
                          where i.negotiation_id = n.id and coalesce(i.paid_amount_cents, 0) > 0)
    loop
      begin
        update public.plan_negotiations set method_rule = 'asa4' where id = r.id;
        v_ok := v_ok + 1;
      exception when others then
        v_fora := v_fora + 1;
      end;
    end loop;
    raise notice '4032: % negociação(ões) na regra nova; % ficaram na antiga por recusa de gatilho', v_ok, v_fora;
  end if;
end;
$do$;

alter table public.plan_negotiations alter column method_rule set default 'asa4';

-- c) A regra do meio na negociação --------------------------------------------
-- Roda como quem chama (security invoker), para current_user dizer se é a tela.
-- A tela grava por INSERT ... ON CONFLICT (plan_id): o INSERT proposto passa
-- aqui antes de virar UPDATE. Por isso, havendo negociação ANTIGA do mesmo
-- plano, a linha proposta segue a regra antiga (senão regravar um contrato
-- antigo com parcelado na maquininha seria recusado).
create or replace function public.plan_negotiations_method_rule()
returns trigger language plpgsql set search_path = '' as $$
declare v_tela boolean := current_user in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public.plan_negotiations x
                where x.plan_id = new.plan_id and x.method_rule is null) then
      new.method_rule := null;
    elsif v_tela then
      new.method_rule := 'asa4';
    end if;
  elsif v_tela and old.method_rule is distinct from new.method_rule then
    new.method_rule := old.method_rule;
  end if;
  if new.method_rule = 'asa4' and new.payment_method = 'cartao_parcelado' then
    raise exception 'METHOD_NOT_ALLOWED';
  end if;
  return new;
end;
$$;
revoke execute on function public.plan_negotiations_method_rule() from public, anon, authenticated;

drop trigger if exists plan_negotiations_method_rule on public.plan_negotiations;
create trigger plan_negotiations_method_rule
  before insert or update of payment_method, method_rule on public.plan_negotiations
  for each row execute function public.plan_negotiations_method_rule();

-- b) O cartão do contrato é do Asaas ------------------------------------------
do $do$
declare d text := pg_get_functiondef('public._auto_charge_billing(uuid)'::regprocedure); orig text;
begin
  orig := d;
  if position($n$pn.method_rule = 'asa4'$n$ in d) = 0 then
    if position($v$    when i.negotiation_id is not null and i.payment_method = 'boleto' then 'BOLETO'$v$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _auto_charge_billing (1)';
    end if;
    if position($v$    left join public.direct_sales ds on ds.id = i.direct_sale_id$v$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _auto_charge_billing (2)';
    end if;
    d := replace(d,
      $v$    when i.negotiation_id is not null and i.payment_method = 'boleto' then 'BOLETO'$v$,
      $v$    when i.negotiation_id is not null and i.payment_method = 'boleto' then 'BOLETO'$v$ || chr(10) ||
      $n$    when i.negotiation_id is not null and pn.method_rule = 'asa4' and i.payment_method = 'cartao' then 'CREDIT_CARD' -- 4032: o cartão do contrato novo$n$);
    d := replace(d,
      $v$    left join public.direct_sales ds on ds.id = i.direct_sale_id$v$,
      $v$    left join public.direct_sales ds on ds.id = i.direct_sale_id$v$ || chr(10) ||
      $n$    left join public.plan_negotiations pn on pn.id = i.negotiation_id -- 4032$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- d) Quem confirma o pagamento ------------------------------------------------
-- Verdadeiro = o Asaas confirma: contrato na regra nova, com valor, unidade
-- pronta, nada recebido, nenhuma cobrança dada como paga por fora, e a parcela
-- da vez é do Asaas.
create or replace function public._negotiation_asaas_confirms(p_negotiation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select n.method_rule = 'asa4'
       and coalesce(n.final_cents, 0) > 0
       and public.central_is_ready(n.clinic_id)
       and not exists (select 1 from public.payment_installments i
                        where i.negotiation_id = n.id and coalesce(i.paid_amount_cents, 0) > 0)
       and not exists (select 1 from public.charges c
                         join public.payment_installments i on i.id = c.payment_installment_id
                        where i.negotiation_id = n.id and c.status = 'externa')
       and coalesce((select public._auto_charge_billing(i.id) is not null
                         or i.payment_method = 'cartao_parcelado_asaas'
                       from public.payment_installments i
                      where i.negotiation_id = n.id and i.status in ('em_aberto', 'parcial')
                      order by i.seq limit 1), false)
      from public.plan_negotiations n where n.id = p_negotiation_id), false);
$$;
revoke execute on function public._negotiation_asaas_confirms(uuid) from public, anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public._commercial_close_step_raw(uuid,text,boolean,uuid,text,uuid)'::regprocedure); orig text;
begin
  orig := d;
  if position('ASAAS_CONFIRMS' in d) = 0 then
    if position($v$  if v_neg.status <> 'aceita' then raise exception 'NOT_ACCEPTED'; end if;$v$ in d) = 0 then
      raise exception 'ANCORA_FALTANDO: _commercial_close_step_raw (1)';
    end if;
    d := replace(d,
      $v$  if v_neg.status <> 'aceita' then raise exception 'NOT_ACCEPTED'; end if;$v$,
      $v$  if v_neg.status <> 'aceita' then raise exception 'NOT_ACCEPTED'; end if;$v$ || chr(10) ||
      $n$  if p_source = 'manual' and p_value and p_step in ('payment', 'payment_confirmed') and not public.is_admin_master() and public._negotiation_asaas_confirms(p_negotiation_id) then raise exception 'ASAAS_CONFIRMS'; end if; -- 4032$n$);
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- e) A tela pergunta ----------------------------------------------------------
create or replace function public.commercial_closing_mode(p_negotiation_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null then null
              when not (public._sale_charges_can(p_negotiation_id, null) or public.commercial_can_close(n.clinic_id)) then null
              else jsonb_build_object(
                'regra', n.method_rule,
                'asaas_confirma', public._negotiation_asaas_confirms(n.id),
                'unidade_pronta', public.central_is_ready(n.clinic_id),
                'automatica_da_unidade', public._auto_charge_unit_on(n.clinic_id),
                'cobranca_emitida', exists (
                  select 1 from public.charges c
                    join public.payment_installments i on i.id = c.payment_installment_id
                   where i.negotiation_id = n.id
                     and c.status not in ('emitindo', 'cancelada', 'externa')))
         end
    from public.plan_negotiations n where n.id = p_negotiation_id;
$$;
revoke execute on function public.commercial_closing_mode(uuid) from public, anon, authenticated;
grant execute on function public.commercial_closing_mode(uuid) to authenticated;

-- A lista da Central (uma linha a mais, por âncora: a 4031 pode ou não estar).
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure); orig text;
begin
  orig := d;
  if position($n$('4032',$n$ in d) = 0 then
    if position($v$'gateway_split_settings.debit_refund_fee_cents', 36)$v$ in d) = 0 then
      raise notice '4032: a lista da Central não tem a linha da 4030; a 4032 não entrou na lista';
    else
      d := replace(d,
        $v$'gateway_split_settings.debit_refund_fee_cents', 36)$v$,
        $v$'gateway_split_settings.debit_refund_fee_cents', 36),$v$ || chr(10) ||
        $n$    ('4032', 'O cartão do contrato pelo Asaas', 'col', 'plan_negotiations.method_rule', 38)$n$);
    end if;
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- Conferência (esperado: true · true · true · true · 0)
select
  exists (select 1 from information_schema.columns where table_schema = 'public'
           and table_name = 'plan_negotiations' and column_name = 'method_rule') as coluna,
  position('pn.method_rule' in (select prosrc from pg_proc where oid = 'public._auto_charge_billing(uuid)'::regprocedure)) > 0 as cartao_do_contrato,
  position('ASAAS_CONFIRMS' in (select prosrc from pg_proc
     where oid = 'public._commercial_close_step_raw(uuid,text,boolean,uuid,text,uuid)'::regprocedure)) > 0 as recusa_a_mao,
  exists (select 1 from pg_trigger where tgname = 'plan_negotiations_method_rule' and not tgisinternal) as gatilho,
  (select count(*) from public.plan_negotiations
    where method_rule = 'asa4' and payment_method = 'cartao_parcelado') as fora_da_regra;
