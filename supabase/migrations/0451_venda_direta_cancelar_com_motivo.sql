-- 0451 — CANCELAR A VENDA DIRETA EXIGE O MOTIVO
--
-- Pedido do dono (21/12/2026): o "Cancelar venda" ficava escondido em "Mais"
-- e não pedia motivo. A tela ganhou o botão à vista; aqui o motivo passa a ser
-- gravado na venda.
--
-- `cancel_direct_sale(uuid)` é da faixa do Asaas (recriada na 4017a e na 4020)
-- e NÃO é recriada aqui: a porta nova confere o motivo, chama a função de
-- sempre (mesmas travas: quem pode, distrato quando há algo pago, acordo em
-- aberto) e grava o motivo, tudo na mesma transação. Se o cancelamento for
-- recusado, nada é gravado.
--
-- Limite declarado: a função antiga continua respondendo a quem chama direto
-- pela API (as telas usam só a porta nova). O distrato tem o motivo dele.
--
-- Idempotente. Não cria tabela.

alter table public.direct_sales
  add column if not exists cancel_reason text;

comment on column public.direct_sales.cancel_reason is
  'Motivo do cancelamento da venda direta (0451), informado por quem cancelou.';

create or replace function public.cancel_direct_sale_with_reason(
  p_sale_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if length(v_reason) < 5 then
    raise exception 'REASON_REQUIRED';
  end if;

  -- As travas de sempre (quem pode, distrato, acordo) moram aqui.
  perform public.cancel_direct_sale(p_sale_id);

  update public.direct_sales
     set cancel_reason = left(v_reason, 500)
   where id = p_sale_id;
end;
$fn$;

revoke execute on function public.cancel_direct_sale_with_reason(uuid, text) from public, anon, authenticated;
grant execute on function public.cancel_direct_sale_with_reason(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- Conferência (só leitura): esperado 1 · false · true
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'direct_sales'
      and column_name = 'cancel_reason') as coluna,
  has_function_privilege('anon', 'public.cancel_direct_sale_with_reason(uuid, text)', 'execute') as sem_login,
  has_function_privilege('authenticated', 'public.cancel_direct_sale_with_reason(uuid, text)', 'execute') as logado;
