import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { credencialDaConta, opcoesDaConta } from "@/lib/asaas/account";
import { AsaasError } from "@/lib/asaas/client";
import { deletePayment, getPayment, payWithCreditCardToken } from "@/lib/asaas/api";
import { ehRecusaDoCartao } from "@/lib/asaas/cartao-recorrente-regras";

/**
 * 4040 (ASA4B, o cartão de crédito recorrente; spec seção 29 e 29.10).
 *
 * O token do cartão mora no COFRE do banco; aqui ele só passa de mão: o banco
 * entrega (`_card_token_read`, porta só do servidor) e vai direto para o Asaas.
 * Nunca vai para a tela, para o registro nem para o log.
 *
 *  - `tentarCobrancaDoCartao`: paga a cobrança de cartão pendente com o token
 *    (`payWithCreditCard`). Recusa do cartão conta como tentativa (vencimento e
 *    dias 2, 4 e 6); falha do Asaas ou da rede NÃO conta (tenta na próxima rodada).
 *    Esgotado, cancela a cobrança do cartão no Asaas e emite o Pix de recurso.
 *  - `capturarTokensDoCartao`: depois do pagamento no cartão pelo link, lê no
 *    Asaas o token, a bandeira e os 4 últimos dígitos e guarda (`_card_token_store`).
 */

export type ResultadoDaTentativa = "paga" | "nova_tentativa" | "esgotado" | "adiada" | "sem_efeito";

export async function tentarCobrancaDoCartao(args: {
  chargeId: string;
  gatewayAccountId: string;
  asaasPaymentId: string;
}): Promise<ResultadoDaTentativa> {
  const admin = createAdminClient();
  const { data: token } = await admin.rpc("_card_token_read", { p_charge_id: args.chargeId });
  if (typeof token !== "string" || !token) return "sem_efeito";
  const purpose = "cartao_recorrente";
  let ok = false;
  let motivo: string | null = null;
  try {
    const cred = await credencialDaConta(args.gatewayAccountId, purpose, null);
    const p = await payWithCreditCardToken(cred, args.asaasPaymentId, token, opcoesDaConta(args.gatewayAccountId, purpose));
    ok = ["CONFIRMED", "RECEIVED"].includes(String(p?.status ?? ""));
    if (!ok) motivo = `situação ${String(p?.status ?? "desconhecida").slice(0, 30)}`;
  } catch (e) {
    if (!ehRecusaDoCartao(e)) {
      // O Asaas ou a rede falhou: não é recusa do cartão; a próxima rodada tenta.
      if (!(e instanceof AsaasError)) console.error("card token attempt failed:", e instanceof Error ? e.message : e);
      return "adiada";
    }
    motivo = e instanceof AsaasError ? (e.asaasCodes.join(", ") || e.messagePt).slice(0, 200) : "recusado";
  }
  const { data: r, error } = await admin.rpc("_card_attempt_record", { p_charge_id: args.chargeId, p_ok: ok, p_error: motivo });
  if (error) {
    console.error("card attempt record failed:", error.message);
    return "sem_efeito";
  }
  if (r === "esgotado") await recursoDoPix(args);
  return (r as ResultadoDaTentativa) ?? "sem_efeito";
}

/** Esgotado: cancela a cobrança do cartão no Asaas e manda o Pix pelo link. */
async function recursoDoPix(args: { chargeId: string; gatewayAccountId: string; asaasPaymentId: string }) {
  const admin = createAdminClient();
  const purpose = "cartao_recorrente_recurso";
  try {
    const cred = await credencialDaConta(args.gatewayAccountId, purpose, null);
    await deletePayment(cred, args.asaasPaymentId, opcoesDaConta(args.gatewayAccountId, purpose));
  } catch (e) {
    console.error("card fallback cancel failed:", e instanceof Error ? e.message : e);
    return; // a cobrança do cartão continua viva; o Pix não sai em dobro
  }
  await admin.rpc("_charge_mark_cancelled_system", {
    p_charge_id: args.chargeId,
    p_actor: null,
    p_reason: "cartão recorrente recusado 4 vezes: Pix de recurso",
  });
  const { data: c } = await admin.from("charges").select("source_type, source_id").eq("id", args.chargeId).maybeSingle();
  if (c?.source_type && c?.source_id) {
    const { criarCobrancasAutomaticas } = await import("@/lib/asaas/cobrancas-automaticas");
    await criarCobrancasAutomaticas({ origem: "gatilho", mensalidade: { tipo: c.source_type as string, id: c.source_id as string } }).catch(() => null);
  }
}

/** As tentativas do dia (a rotina das 7h e a de 9h30). */
export async function tentarCobrancasDoCartaoDoDia(): Promise<Record<ResultadoDaTentativa, number>> {
  const admin = createAdminClient();
  const conta: Record<ResultadoDaTentativa, number> = { paga: 0, nova_tentativa: 0, esgotado: 0, adiada: 0, sem_efeito: 0 };
  const { data, error } = await admin.rpc("_card_attempts_due", { p_limit: 200 });
  if (error) {
    if (!/does not exist|schema cache/i.test(error.message)) console.error("card attempts list failed:", error.message);
    return conta;
  }
  for (const x of (data ?? []) as { charge_id: string; gateway_account_id: string; asaas_payment_id: string }[]) {
    const r = await tentarCobrancaDoCartao({ chargeId: x.charge_id, gatewayAccountId: x.gateway_account_id, asaasPaymentId: x.asaas_payment_id });
    conta[r] += 1;
  }
  return conta;
}

/** Lê o token das cobranças de cartão pagas pelo link (uma, ou a varredura). */
export async function capturarTokensDoCartao(opts: { chargeId?: string } = {}): Promise<number> {
  const admin = createAdminClient();
  let lista: { charge_id: string; gateway_account_id: string; asaas_payment_id: string }[] = [];
  const { data, error } = await admin.rpc("_card_capture_pending", { p_limit: 50 });
  if (error) {
    if (!/does not exist|schema cache/i.test(error.message)) console.error("card capture list failed:", error.message);
    return 0;
  }
  lista = (data ?? []) as typeof lista;
  if (opts.chargeId) lista = lista.filter((x) => x.charge_id === opts.chargeId);
  let n = 0;
  for (const x of lista) {
    const purpose = "cartao_recorrente_token";
    try {
      const cred = await credencialDaConta(x.gateway_account_id, purpose, null);
      const p = await getPayment(cred, x.asaas_payment_id, opcoesDaConta(x.gateway_account_id, purpose));
      const { data: pago } = await admin.from("charges").select("paid_billing_type").eq("id", x.charge_id).maybeSingle();
      const cartao = p?.creditCard ?? null;
      const { error: e2 } = await admin.rpc("_card_token_store", {
        p_charge_id: x.charge_id,
        p_token: cartao?.creditCardToken ?? null,
        p_brand: cartao?.creditCardBrand ?? null,
        p_last4: cartao?.creditCardNumber ?? null,
        p_paid_billing_type: (pago?.paid_billing_type as string | null) ?? p?.billingType ?? null,
      });
      if (e2) console.error("card token store failed:", e2.message);
      else n += 1;
    } catch (e) {
      if (!(e instanceof AsaasError)) console.error("card token capture failed:", e instanceof Error ? e.message : e);
    }
  }
  return n;
}
