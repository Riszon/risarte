import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { cancelarParcelamentoNoAsaas } from "@/lib/asaas/parcelamento";

const VIVAS = ["emitindo", "emitida", "vencida", "erro_emissao"];

type Cobranca = {
  id: string;
  status: string;
  installment_block: string;
  gateway_account_id: string | null;
  asaas_installment_id: string | null;
};

/** Os links do cartão parcelado ainda não pagos desta venda direta. */
export async function linksVivosDoCartao(saleId: string): Promise<string[]> {
  const admin = createAdminClient();
  const { data: parcelas, error } = await admin.from("payment_installments").select("id").eq("direct_sale_id", saleId).neq("status", "cancelada");
  if (error) throw new Error(`installments read failed: ${error.message}`);
  const ids = (parcelas ?? []).map((p) => p.id as string);
  if (ids.length === 0) return [];
  const { data, error: e2 } = await admin
    .from("charges")
    .select("installment_block")
    .in("payment_installment_id", ids)
    .not("installment_block", "is", null)
    .in("status", VIVAS);
  if (e2) throw new Error(`blocks read failed: ${e2.message}`);
  return [...new Set((data ?? []).map((c) => c.installment_block as string))];
}

/**
 * Cancela os links do cartão parcelado como PARTE de outra operação (cancelar a
 * venda, trocar a forma de pagamento), como os boletos já são cancelados
 * (`comBoletosCancelados`). ⚠️ Quem chama já conferiu a permissão da OPERAÇÃO no
 * banco: o botão avulso "Cancelar parcelamento" continua só do Gerente.
 */
export async function cancelarLinksDoCartao(blocos: string[], actorId: string, motivo: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = createAdminClient();
  for (const blockId of blocos) {
    const { data, error } = await admin
      .from("charges")
      .select("id, status, installment_block, gateway_account_id, asaas_installment_id")
      .eq("installment_block", blockId);
    const cobrancas = (data ?? []) as Cobranca[];
    if (error || cobrancas.length === 0) return { ok: false, error: "Não foi possível ler o link do cartão. Tente de novo." };
    if (cobrancas.some((c) => !VIVAS.includes(c.status) && c.status !== "cancelada"))
      return { ok: false, error: "O cartão parcelado desta venda já foi pago: o caminho é o estorno do parcelamento." };
    const r = await cancelarParcelamentoNoAsaas({
      blockId,
      accountId: cobrancas.find((c) => c.gateway_account_id)?.gateway_account_id ?? null,
      asaasInstallmentId: cobrancas.find((c) => c.asaas_installment_id)?.asaas_installment_id ?? null,
      chargeIds: cobrancas.map((c) => c.id),
      actorId,
      reason: motivo,
    });
    if (!r.ok) return r;
  }
  return { ok: true };
}
