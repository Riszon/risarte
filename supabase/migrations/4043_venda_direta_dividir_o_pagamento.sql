-- =============================================================================
-- 4043 — VENDA DIRETA v4, ENTREGA 2: DIVIDIR O PAGAMENTO (24/12/2026)
-- Plano e decisões do dono: docs/comercial/VENDA-DIRETA-V4-PLANO.md (§3, D3).
--
-- O banco já aceita uma forma por parcela (4011). Muda uma coisa:
--   D3: quem FECHA a venda direta (Recepção, SDR) pode MONTAR a parte em
--       permuta, junto com outra forma. RECEBER a permuta continua só do Gerente
--       ou do Admin (`payment_receipts_method_rule`), assim como a venda inteira
--       em permuta e a troca de uma parcela para permuta depois de gravada.
-- Idempotente. Não muda nenhuma venda existente ao rodar.
-- =============================================================================
create or replace function public.payment_installments_method_rule()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule text;
  v_main text;
begin
  if new.direct_sale_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.payment_method is not distinct from old.payment_method then return new; end if;
  select s.method_rule, s.payment_method into v_rule, v_main
    from public.direct_sales s where s.id = new.direct_sale_id;
  if v_rule is distinct from 'asa4' then return new; end if;
  if not public._direct_sale_method_ok(new.payment_method) then
    raise exception 'METHOD_NOT_ALLOWED';
  end if;
  if new.payment_method = 'permuta' and (select auth.uid()) is not null
     and not public._is_manager_or_admin(new.clinic_id)
     -- 4043: uma PARTE em permuta, ao gravar o pagamento da venda dividida.
     and not (tg_op = 'INSERT'
              and v_main is not null and v_main <> 'permuta'
              and coalesce(public.direct_sale_can_close(new.clinic_id), false)) then
    raise exception 'PERMUTA_NOT_ALLOWED';
  end if;
  return new;
end;
$$;
revoke execute on function public.payment_installments_method_rule() from public, anon, authenticated;

-- A lista da Central (uma linha a mais, depois da 4042) -------------------------
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure);
  a text := $v$('4042', 'Venda direta: trocar o pagamento', 'fn', '_sdr_reaches_clinic', 48)$v$;
begin
  if position($n$('4043',$n$ in d) = 0 then
    if position(a in d) = 0 then
      raise notice '4043: a lista da Central não tem a linha da 4042; a 4043 não entrou na lista';
    else
      execute replace(d, a, a || ',' || chr(10) ||
        $n$    ('4043', 'Venda direta: dividir o pagamento', 'fn', 'payment_installments_method_rule', 49)$n$);
    end if;
  end if;
end;
$do$;

notify pgrst, 'reload schema';

-- Conferência (esperado: true · true · false · true)
select
  position('4043' in pg_get_functiondef('public.payment_installments_method_rule()'::regprocedure)) > 0 as recepcao_monta_permuta,
  position('PERMUTA_NOT_ALLOWED' in pg_get_functiondef('public.payment_receipts_method_rule()'::regprocedure)) > 0 as receber_permuta_so_gerente,
  has_function_privilege('anon', 'public.payment_installments_method_rule()'::regprocedure, 'execute') as sem_login_executa,
  position('4043' in pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure)) > 0 as na_lista_da_central;
