-- =============================================================================
-- 0438 — VENDA DIRETA: O CÓDIGO NASCE AO LANÇAR
--
-- Decisão do dono (30/11/2026): "cada venda direta deve gerar um código,
-- inclusive nos textos para identificar a venda direta". Desde a 0191
-- (04/08/2026) o código VD só nascia no FECHAMENTO (para negociação perdida
-- não queimar número) — e a venda direta em aberto ficava sem código
-- justamente onde ele faz falta: o termo enviado à ZapSign, a fila "Para
-- receber", o caixa, os avisos.
--
-- O que muda (SÓ a venda direta; o plano de tratamento segue no fechamento):
--   1) o gatilho `direct_sales_assign_code` passa a dar o código ao INSERIR
--      (a mesma `assign_sale_code` da 0190, que usa o gerador que não trunca
--      da 0191). No UPDATE, preenche a venda que ainda estiver sem código;
--   2) toda venda direta que está sem código ganha um agora, pela ordem de
--      criação (inclusive as canceladas: o código identifica a venda, não diz
--      se ela fechou). A sequência é a mesma (`sale_code_seq`): os números
--      seguem de onde estão.
--
-- Custo aceito pelo dono: venda direta cancelada fica com o número dela.
-- Idempotente. Nada apaga dado.
-- =============================================================================

drop trigger if exists direct_sales_assign_code on public.direct_sales;
create trigger direct_sales_assign_code
  before insert or update on public.direct_sales
  for each row execute function public.assign_sale_code('VD');

-- As que ficaram sem código, pela ordem de criação.
do $$
declare
  r record;
begin
  for r in
    select id from public.direct_sales where code is null order by created_at, id
  loop
    update public.direct_sales set code = public.next_sale_code('VD') where id = r.id and code is null;
  end loop;
end $$;

-- Conferência (rodar depois; esperado: 0 · true):
-- select
--   (select count(*) from public.direct_sales where code is null) as sem_codigo,
--   (select pg_get_triggerdef(t.oid) like '%assign_sale_code(''VD'')%'
--      from pg_trigger t where t.tgname = 'direct_sales_assign_code') as gatilho_ao_lancar;
