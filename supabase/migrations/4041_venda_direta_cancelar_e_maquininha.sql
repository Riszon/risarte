-- =============================================================================
-- 4041 — VENDA DIRETA V4, ENTREGA 1: CANCELAR EM QUALQUER PONTO E A MAQUININHA
-- =============================================================================
-- Pedido do dono, 23/12/2026 (docs/comercial/VENDA-DIRETA-V4-PLANO.md; AP250, AP252).
-- Fica na faixa 4000 porque as funções mexidas nasceram na 4011 e na 4020: numa
-- montagem do zero, uma migração do núcleo (04xx) seria desfeita por elas.
--
--   1. AP250: "Recebi na maquininha" era sempre recusado em venda aberta
--      (SALE_NOT_CLOSED): só dinheiro e permuta fechavam a venda na baixa.
--   2. `direct_sale_cancel(venda, motivo)`: o cancelamento com motivo. Decisão D1:
--        direto   = nenhum dinheiro registrado (aberta ou concluída): quem fecha;
--        desfazer = recebida só fora do Asaas, HOJE, sem procedimento feito:
--                   só o Gerente (ou o Admin Master); estorna e cancela junto;
--        distrato = todo o resto (4020).
--      `direct_sale_cancel_check` diz à tela em qual caso a venda está: é a
--      MESMA regra (`_direct_sale_cancel_mode`) que a porta usa.
--   3. A SDR passa a cancelar a venda que ela pode fechar.
--   4. `cancel_direct_sale(uuid)` (a de antes) vira porta para a nova, só para
--      venda não concluída: serve ao código antigo até a publicação.
-- Idempotente.
-- =============================================================================

alter table public.direct_sales add column if not exists cancel_reason text;
comment on column public.direct_sales.cancel_reason is
  '4041: o motivo do cancelamento da venda direta (obrigatório na porta direct_sale_cancel).';

-- -----------------------------------------------------------------------------
-- 1) A MAQUININHA FECHA A VENDA NA BAIXA, COMO O DINHEIRO
-- -----------------------------------------------------------------------------
create or replace function public.enforce_sale_closed_before_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst record;
  v_closed boolean;
  v_rule text;
begin
  if new.reversal_of is not null then return new; end if;

  select * into v_inst
  from public.payment_installments where id = new.installment_id;
  if v_inst.id is null then return new; end if;

  if v_inst.renegotiation_id is not null then return new; end if;

  if v_inst.direct_sale_id is not null then
    select s.closed_at is not null, s.method_rule into v_closed, v_rule
    from public.direct_sales s where s.id = v_inst.direct_sale_id;
  elsif v_inst.negotiation_id is not null then
    select cs.closed_at is not null into v_closed
    from public.commercial_sales cs
    where cs.negotiation_id = v_inst.negotiation_id;
  else
    return new;
  end if;

  if not coalesce(v_closed, false) then
    if (coalesce(new.payment_method, '') in ('dinheiro', 'permuta')
        -- 4041: a maquininha, só na venda direta nova e na parcela que é dela.
        or (new.payment_method = 'cartao_parcelado'
            and v_rule = 'asa4'
            and v_inst.payment_method = 'cartao_parcelado'))
       and coalesce(current_setting('risarte.baixa_do_asaas', true), '') <> '1' then
      perform public._counter_confirm_sale(
        new.installment_id,
        case when new.payment_method = 'permuta' then 'permuta' else 'balcao' end,
        (select auth.uid()));
      return new;
    end if;
    raise exception 'SALE_NOT_CLOSED';
  end if;

  return new;
end;
$$;
revoke execute on function public.enforce_sale_closed_before_receipt() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2) EM QUAL CASO A VENDA ESTÁ (a regra única da tela e da porta)
-- -----------------------------------------------------------------------------
create or replace function public._direct_sale_cancel_mode(p_sale_id uuid)
returns table (modo text, porque text, pago_cents bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.direct_sales%rowtype;
  v_pago bigint;
  v_balcao bigint;
begin
  select * into v_s from public.direct_sales where id = p_sale_id;
  if v_s.id is null then return; end if;
  v_pago := public._distrato_paid_now(null, p_sale_id);
  if coalesce(v_s.cancelled, false) then
    return query select 'cancelada'::text, null::text, v_pago; return;
  end if;
  if exists (select 1 from public.plan_cancellations pc
              where pc.direct_sale_id = p_sale_id and pc.status in ('rascunho', 'assinado')) then
    return query select 'distrato'::text, 'distrato_aberto'::text, v_pago; return;
  end if;
  -- Pago no Asaas (mesmo que a baixa ainda não tenha entrado): só pelo distrato.
  if exists (select 1 from public.charges c
               join public.payment_installments i on i.id = c.payment_installment_id
              where i.direct_sale_id = p_sale_id and not c.is_external
                and c.status in ('paga', 'liquidada', 'em_contestacao')) then
    return query select 'distrato'::text, 'pago_no_asaas'::text, v_pago; return;
  end if;
  if v_pago <= 0 then
    return query select 'direto'::text, null::text, 0::bigint; return;
  end if;

  select coalesce(sum(r.amount_cents), 0)::bigint into v_balcao
    from public.payment_receipts r
    join public.payment_installments i on i.id = r.installment_id
   where i.direct_sale_id = p_sale_id and not r.reversed and r.reversal_of is null;
  if v_balcao <> v_pago then
    return query select 'distrato'::text, 'acordo'::text, v_pago; return;
  end if;
  if exists (select 1 from public.treatment_sessions t
              where t.direct_sale_id = p_sale_id and t.status = 'done') then
    return query select 'distrato'::text, 'procedimento_feito'::text, v_pago; return;
  end if;
  if exists (select 1 from public.payment_receipts r
               join public.payment_installments i on i.id = r.installment_id
              where i.direct_sale_id = p_sale_id and not r.reversed and r.reversal_of is null
                and (r.created_at at time zone 'America/Sao_Paulo')::date <> public.today_br()) then
    return query select 'distrato'::text, 'outro_dia'::text, v_pago; return;
  end if;
  -- O dinheiro já saiu do Caixa num depósito: desfazer deixaria o depósito errado.
  if exists (select 1 from public.cash_deposit_items d
               join public.payment_receipts r on r.id = d.receipt_id
               join public.payment_installments i on i.id = r.installment_id
              where i.direct_sale_id = p_sale_id and d.active and not r.reversed) then
    return query select 'distrato'::text, 'depositado'::text, v_pago; return;
  end if;
  return query select 'desfazer'::text, null::text, v_pago;
end;
$$;
revoke execute on function public._direct_sale_cancel_mode(uuid) from public, anon, authenticated;

create or replace function public.direct_sale_cancel_check(p_sale_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_clinic uuid;
  m record;
begin
  select clinic_id into v_clinic from public.direct_sales where id = p_sale_id;
  if v_clinic is null or not public.direct_sale_can_close(v_clinic) then return null; end if;
  select * into m from public._direct_sale_cancel_mode(p_sale_id);
  return jsonb_build_object(
    'modo', m.modo, 'porque', m.porque, 'pago', m.pago_cents,
    'pode', case m.modo when 'direto' then true
                        when 'desfazer' then public._is_manager_or_admin(v_clinic)
                        else false end,
    'feitos', (select count(*) from public.treatment_sessions t
                where t.direct_sale_id = p_sale_id and t.status = 'done'));
end;
$$;
revoke execute on function public.direct_sale_cancel_check(uuid) from public, anon, authenticated;
grant execute on function public.direct_sale_cancel_check(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) A PORTA DO CANCELAMENTO
-- -----------------------------------------------------------------------------
create or replace function public.direct_sale_cancel(p_sale_id uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.direct_sales%rowtype;
  v_user uuid := (select auth.uid());
  v_reason text := btrim(coalesce(p_reason, ''));
  v_concluida boolean;
  v_exc uuid;
  v_rec uuid;
  m record;
begin
  -- `for update`: a baixa que chega junto (o webhook, o balcão) espera a vez.
  select * into v_s from public.direct_sales where id = p_sale_id for update;
  if v_s.id is null then raise exception 'NOT_FOUND'; end if;
  if not public.direct_sale_can_close(v_s.clinic_id) then raise exception 'NOT_ALLOWED'; end if;
  if length(v_reason) < 5 then raise exception 'REASON_REQUIRED'; end if;
  if coalesce(v_s.cancelled, false) then raise exception 'ALREADY_CANCELLED'; end if;

  select * into m from public._direct_sale_cancel_mode(p_sale_id);
  if m.modo = 'distrato' then raise exception 'DISTRATO_REQUIRED:%', m.porque; end if;
  if m.modo = 'desfazer' and not coalesce(public._is_manager_or_admin(v_s.clinic_id), false) then
    raise exception 'MANAGER_REQUIRED';
  end if;
  v_concluida := v_s.closed_at is not null;

  -- D1: o estorno de cada recebimento, pela porta de sempre (contra-lançamento).
  if m.modo = 'desfazer' then
    for v_rec in
      select r.id from public.payment_receipts r
        join public.payment_installments i on i.id = r.installment_id
       where i.direct_sale_id = p_sale_id and not r.reversed and r.reversal_of is null
       order by r.created_at desc
    loop
      perform public.reverse_payment_receipt(v_rec, 'Venda direta desfeita: ' || v_reason);
    end loop;
  end if;

  -- 4017a: a exceção autorizada (lida antes de a venda mudar).
  v_exc := public._sale_cancel_exception_valid(null, p_sale_id);

  update public.direct_sales set
    cancelled = true,
    status = 'cancelada',
    cancelled_at = now(),
    cancelled_by = v_user,
    cancel_reason = v_reason,
    -- A venda desfeita deixa de contar como concluída e como paga.
    closed_at = null,
    payment_confirmed = false,
    updated_at = now()
  where id = p_sale_id;

  if v_concluida then
    -- Venda que chegou a concluir: o que já foi feito continua feito.
    update public.treatment_sessions set status = 'cancelled', appointment_id = null
     where direct_sale_id = p_sale_id and status not in ('cancelled', 'done');
  else
    -- Venda nunca concluída: os procedimentos dela deixam de valer (J4a).
    update public.treatment_sessions set
      status = 'cancelled', done_at = null, executed_by = null, appointment_id = null
     where direct_sale_id = p_sale_id and status <> 'cancelled';
  end if;

  -- O benefício do programa volta, menos quando o procedimento foi feito.
  if not exists (select 1 from public.treatment_sessions t
                  where t.direct_sale_id = p_sale_id and t.status = 'done') then
    delete from public.ppr_benefit_usages where direct_sale_id = p_sale_id;
    delete from empresarial.benefit_usage u
     using public.direct_sale_items i
     where i.sale_id = p_sale_id and u.source = 'DIRECT_SALE' and u.source_ref = i.id;
  end if;

  update public.payment_installments set status = 'cancelada'
   where direct_sale_id = p_sale_id and status in ('em_aberto', 'parcial');

  if v_exc is not null then
    perform public._sale_agreements_close(null, p_sale_id, v_exc, v_user);
  end if;

  -- O pedido de distrato em aberto perde o sentido: a venda acabou aqui.
  update public.distrato_requests
     set status = 'distrato', decided_by = v_user, decided_at = now(),
         decision_reason = 'Venda cancelada sem distrato: ' || v_reason
   where direct_sale_id = p_sale_id and status = 'aberto';

  insert into public.audit_logs
    (user_id, clinic_id, action, entity_type, entity_id, details)
  values (v_user, v_s.clinic_id, 'update', 'direct_sale_cancel', p_sale_id::text,
          jsonb_build_object('modo', m.modo, 'estava_concluida', v_concluida,
                             'estornado_cents', case when m.modo = 'desfazer' then m.pago_cents else 0 end));
  return m.modo;
end;
$$;
revoke execute on function public.direct_sale_cancel(uuid, text) from public, anon, authenticated;
grant execute on function public.direct_sale_cancel(uuid, text) to authenticated;

-- 4) A porta de antes (o código antigo, até a publicação): nunca mexe em venda
-- concluída, que é o que ela sempre fez.
create or replace function public.cancel_direct_sale(p_sale_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.direct_sales s where s.id = p_sale_id and s.closed_at is not null) then
    raise exception 'ALREADY_CLOSED';
  end if;
  -- Nem estorna: quem usa esta porta não viu o aviso do estorno.
  if public._distrato_paid_now(null, p_sale_id) > 0 then raise exception 'DISTRATO_REQUIRED'; end if;
  perform public.direct_sale_cancel(p_sale_id, 'Cancelada sem motivo informado (tela anterior à 4041)');
end;
$$;
revoke execute on function public.cancel_direct_sale(uuid) from public, anon, authenticated;
grant execute on function public.cancel_direct_sale(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5) A lista da Central (uma linha a mais, por âncora, depois da 4040)
-- -----------------------------------------------------------------------------
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure); orig text;
begin
  orig := d;
  if position($n$('4041',$n$ in d) = 0 then
    if position($v$('4040', 'O cartão recorrente (PPR+)', 'table', 'gateway_card_tokens', 46)$v$ in d) = 0 then
      raise notice '4041: a lista da Central não tem a linha da 4040; a 4041 não entrou na lista';
    else
      d := replace(d,
        $v$('4040', 'O cartão recorrente (PPR+)', 'table', 'gateway_card_tokens', 46)$v$,
        $v$('4040', 'O cartão recorrente (PPR+)', 'table', 'gateway_card_tokens', 46),$v$ || chr(10) ||
        $n$    ('4041', 'Venda direta: cancelar e maquininha', 'fn', 'direct_sale_cancel', 47)$n$);
    end if;
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

select public.audit_attach_all();
notify pgrst, 'reload schema';

-- Conferência (esperado: 1 · 3 · true · false · true)
select
  (select count(*) from information_schema.columns where table_schema = 'public'
     and table_name = 'direct_sales' and column_name = 'cancel_reason') as coluna_do_motivo,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
     and proname in ('direct_sale_cancel', 'direct_sale_cancel_check', '_direct_sale_cancel_mode')) as funcoes,
  position('4041' in pg_get_functiondef('public.enforce_sale_closed_before_receipt()'::regprocedure)) > 0 as maquininha_fecha,
  has_function_privilege('anon', 'public.direct_sale_cancel(uuid, text)', 'execute') as sem_login_executa,
  exists (select 1 from public.gateway_asaas_migrations() g where g.code = '4041' and g.applied) as na_lista_da_central;
