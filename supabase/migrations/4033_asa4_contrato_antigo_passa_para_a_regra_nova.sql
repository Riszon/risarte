-- =============================================================================
-- 4033 — ASA4: O CONTRATO ANTIGO AINDA NÃO ASSINADO PASSA PARA A REGRA NOVA
-- (AP201; relatos OC-00045 e OC-00046; decisão do dono em 11/12/2026)
-- -----------------------------------------------------------------------------
-- A 4032 deixou de fora, de propósito, o contrato que já estava com "cartão
-- parcelado na maquininha" (venda antiga segue como está). O contrato dos
-- relatos é um desses: aceito em 09/12/2026, sem contrato assinado e sem
-- nenhum recebimento. O dono pediu um caminho para trazê-lo.
--
-- UMA PORTA: negotiation_to_new_rule(negociação)
--   * só negociação na regra antiga, aceita ou aberta;
--   * sem contrato assinado, sem pagamento marcado, sem venda fechada;
--   * sem dinheiro recebido e sem cobrança viva no Asaas;
--   * sem documento em assinatura (o contrato enviado cita o meio antigo);
--   * quem pode: quem negocia (Consultor com alcance, Gerente, Admin Master).
-- O QUE ELA FAZ:
--   1. a negociação aceita volta a "em negociação" (as cobranças sem dinheiro
--      voltam a ser proposta, pelo gatilho da 0374);
--   2. a negociação ganha a marca da regra nova;
--   3. "cartão parcelado" (maquininha) vira "cartão parcelado pelo Asaas" na
--      negociação e nas parcelas da proposta; a ENTRADA que estava na
--      maquininha vira "cartão" (à vista, pelo link do Asaas): o parcelamento
--      do Asaas só aceita parcelas iguais, e a entrada tem outro valor.
-- O Consultor confere, salva e registra o aceite de novo.
--
-- E A MENSAGEM QUE FALTAVA: nada muda no banco para o aceite; a recusa do
-- parcelamento (PARCELADO_ASAAS_*) passa a ser traduzida na tela.
-- Não mexe em dado nenhum ao rodar. Roda duas vezes sem erro.
-- Desfazer: drop function public.negotiation_to_new_rule(uuid);
--           drop function public.negotiation_can_go_to_new_rule(uuid);
-- =============================================================================

-- O que impede a passagem (nulo = pode). Sem guarda de pessoa: interna.
create or replace function public._negotiation_new_rule_block(p_negotiation_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when n.id is null then 'NOT_FOUND'
    when n.method_rule = 'asa4' then 'ALREADY_NEW_RULE'
    when n.status not in ('aceita', 'em_negociacao', 'aguardando_autorizacao') then 'NEGOTIATION_CLOSED'
    when exists (select 1 from public.commercial_sales s
                  where s.negotiation_id = n.id
                    and (s.contract_signed or s.payment_confirmed or s.closed_at is not null)) then 'SALE_IN_PROGRESS'
    when exists (select 1 from public.payment_installments i
                  where i.negotiation_id = n.id
                    and (i.status in ('paga', 'parcial', 'renegociada')
                         or coalesce(i.paid_amount_cents, 0) > 0
                         or exists (select 1 from public.payment_receipts r where r.installment_id = i.id))) then 'HAS_PAYMENTS'
    when exists (select 1 from public.charges c
                   join public.payment_installments i on i.id = c.payment_installment_id
                  where i.negotiation_id = n.id and c.status not in ('cancelada', 'externa')) then 'CHARGE_ACTIVE'
    when exists (select 1 from public.signature_packages p
                  where p.origin_type = 'plan_negotiation' and p.origin_id = n.id
                    and p.status in ('sent', 'partially_signed', 'signed')) then 'SIGNATURE_IN_PROGRESS'
  end
  from (select p_negotiation_id as k) q
  left join public.plan_negotiations n on n.id = q.k;
$$;
revoke execute on function public._negotiation_new_rule_block(uuid) from public, anon, authenticated;

create or replace function public._negotiation_can_negotiate(p_clinic_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    public.is_admin_master()
    or coalesce(public.has_role_in_clinic(p_clinic_id, array['unit_manager']::public.user_role[]), false)
    or exists (select 1 from public.providers_with_access(p_clinic_id, 'commercial_consultant') p
                where p.user_id = (select auth.uid())));
$$;
revoke execute on function public._negotiation_can_negotiate(uuid) from public, anon, authenticated;

-- A tela pergunta: mostra o botão? (nulo = não é com esta pessoa)
create or replace function public.negotiation_can_go_to_new_rule(p_negotiation_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when not public._negotiation_can_negotiate(n.clinic_id) then null
              else jsonb_build_object(
                'pode', public._negotiation_new_rule_block(n.id) is null,
                'motivo', public._negotiation_new_rule_block(n.id)) end
    from public.plan_negotiations n where n.id = p_negotiation_id;
$$;
revoke execute on function public.negotiation_can_go_to_new_rule(uuid) from public, anon, authenticated;
grant execute on function public.negotiation_can_go_to_new_rule(uuid) to authenticated;

create or replace function public.negotiation_to_new_rule(p_negotiation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.plan_negotiations%rowtype;
  v_block text;
  v_user uuid := (select auth.uid());
  v_era_maquininha boolean;
begin
  select * into v from public.plan_negotiations where id = p_negotiation_id for update;
  if v.id is null then raise exception 'NOT_FOUND'; end if;
  if not public._negotiation_can_negotiate(v.clinic_id) then raise exception 'NOT_ALLOWED'; end if;
  v_block := public._negotiation_new_rule_block(p_negotiation_id);
  if v_block is not null then raise exception '%', v_block; end if;
  v_era_maquininha := v.payment_method = 'cartao_parcelado';

  -- 1) Aceita → em negociação: o gatilho da 0374 devolve as cobranças à proposta.
  if v.status = 'aceita' then
    update public.plan_negotiations set status = 'em_negociacao', updated_at = now()
     where id = p_negotiation_id;
  end if;
  -- Cobrança que tenha sobrado (negociação aberta antes da 0374) e as canceladas
  -- ficam: a proposta é o que vale a partir daqui.

  -- 2) e 3) A marca e o meio. Parcela da maquininha: a entrada vira cartão à
  -- vista (link do Asaas); as demais, o parcelamento do Asaas.
  update public.plan_negotiations n
     set method_rule = 'asa4',
         payment_method = case when v_era_maquininha then 'cartao_parcelado_asaas' else n.payment_method end,
         proposed_schedule = (
           select jsonb_agg(
                    case when coalesce(nullif(e->>'payment_method', ''), v.payment_method) = 'cartao_parcelado'
                         then e || jsonb_build_object('payment_method',
                                case when e->>'kind' = 'entrada' then 'cartao' else 'cartao_parcelado_asaas' end)
                         else e end
                    order by ord)
             from jsonb_array_elements(n.proposed_schedule) with ordinality as t(e, ord)),
         updated_at = now()
   where n.id = p_negotiation_id;

  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values (v_user, v.clinic_id, 'update', 'plan_negotiation_new_rule', p_negotiation_id::text,
          jsonb_build_object('situacao_antes', v.status, 'meio_antes', v.payment_method));
end;
$$;
revoke execute on function public.negotiation_to_new_rule(uuid) from public, anon, authenticated;
grant execute on function public.negotiation_to_new_rule(uuid) to authenticated;

-- A lista da Central (uma linha a mais, por âncora, logo depois da 4032).
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure); orig text;
begin
  orig := d;
  if position($n$('4033',$n$ in d) = 0 then
    if position($v$('4032', 'O cartão do contrato pelo Asaas', 'col', 'plan_negotiations.method_rule', 38)$v$ in d) = 0 then
      raise notice '4033: a lista da Central não tem a linha da 4032; a 4033 não entrou na lista';
    else
      d := replace(d,
        $v$('4032', 'O cartão do contrato pelo Asaas', 'col', 'plan_negotiations.method_rule', 38)$v$,
        $v$('4032', 'O cartão do contrato pelo Asaas', 'col', 'plan_negotiations.method_rule', 38),$v$ || chr(10) ||
        $n$    ('4033', 'O contrato antigo passa para a regra nova', 'fn', 'negotiation_to_new_rule', 39)$n$);
    end if;
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- Conferência (esperado: 2 · 0 · 0 · true)
select
  (select count(*) from pg_proc where oid in (
     'public.negotiation_to_new_rule(uuid)'::regprocedure,
     'public.negotiation_can_go_to_new_rule(uuid)'::regprocedure)) as portas,
  (select count(*) from pg_proc p where p.oid in (
     'public.negotiation_to_new_rule(uuid)'::regprocedure,
     'public.negotiation_can_go_to_new_rule(uuid)'::regprocedure,
     'public._negotiation_new_rule_block(uuid)'::regprocedure,
     'public._negotiation_can_negotiate(uuid)'::regprocedure)
     and has_function_privilege('anon', p.oid, 'execute')) as abertas_sem_login,
  (select count(*) from public.plan_negotiations
    where method_rule = 'asa4' and payment_method = 'cartao_parcelado') as fora_da_regra,
  exists (select 1 from public.gateway_asaas_migrations() g where g.code = '4033') as na_lista_da_central;
