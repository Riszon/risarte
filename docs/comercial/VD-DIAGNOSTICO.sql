-- Só LÊ. Por que a caixa Pagamento da venda ficou sem link (24/12/2026).
-- Sem nome, CPF nem contato do cliente. Trocar o código, se for outra venda.
select s.code as venda, s.payment_method as forma, s.installments as vezes, s.final_cents as total,
  (select string_agg(i.seq || ': ' || coalesce(i.payment_method, '-') || ' ' || i.amount_cents || ' ' || i.due_date || ' ' || i.status, ' | ' order by i.seq)
     from public.payment_installments i where i.direct_sale_id = s.id) as parcelas,
  (select string_agg(c.billing_type || ' ' || c.status || ' ' || coalesce(c.error_code, '-') || ' ' || (c.installment_block is not null), ' | ' order by c.created_at)
     from public.charges c join public.payment_installments i on i.id = c.payment_installment_id where i.direct_sale_id = s.id) as cobrancas,
  public.central_is_ready(s.clinic_id) as unidade_pronta,
  public._auto_charge_unit_on(s.clinic_id) as cria_sozinha,
  public._card_block_summary(null, s.id) ->> 'situacao' as parcelado
from public.direct_sales s where s.code = 'VD-00030';
