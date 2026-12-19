import { segredoConfere } from "@/lib/segredo-de-webhook";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import { lerEventoDoAsaas } from "@/lib/asaas/webhook";

/**
 * O WEBHOOK DO ASAAS (ASA0: a rota mínima). Pública no `proxy.ts`
 * (`/api/webhooks/`). Uma URL por conta: `/api/webhooks/asaas/<ref>`, onde
 * `<ref>` é um trecho opaco gravado na conta — diz DE QUAL conta veio antes
 * de comparar o token.
 *
 * O que ela faz, e só isto:
 *   1. acha a conta pelo `<ref>` e compara o cabeçalho `asaas-access-token`
 *      com o token daquela conta, guardado no Vault (tempo constante);
 *   2. grava o evento BRUTO em `gateway_webhook_events` (repetido não entra
 *      duas vezes: o identificador do evento é único por conta);
 *   3. responde **200**.
 * ASA2 (4005): depois de gravar, PROCESSA os avisos pendentes desta conta, na
 * ordem em que chegaram (`_gateway_process_pending`). Erro ou demora no
 * processamento NUNCA muda a resposta: o aviso já está gravado e é tentado de
 * novo (próximo aviso, rotina diária, botão Reprocessar). Só o 200 conta para
 * o Asaas, e 15 falhas seguidas pausam a fila.
 *
 * ⚠️ O ASAAS SÓ CONTA O 200 COMO SUCESSO, espera no máximo 10 segundos, não
 * segue redirecionamento e pausa a fila depois de 15 falhas seguidas. Por
 * isso: token errado ou conta desconhecida → 401 (sem ler o corpo); corpo que
 * não é um evento → 400; banco fora do ar → 500 (o Asaas tenta de novo).
 * Nada do corpo vai para o log.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const REF = /^[0-9a-f]{32}$/;

export async function POST(request: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const recebido = request.headers.get("asaas-access-token");

  if (!isAdminClientConfigured()) {
    console.error("asaas webhook: service role key is not configured");
    return new Response(null, { status: 500 });
  }

  let conta: { account_id: string; token: string } | null = null;
  if (REF.test(ref)) {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("_gateway_webhook_secret", { p_ref: ref });
    if (error) {
      console.error("asaas webhook: secret lookup failed:", error.message);
      return new Response(null, { status: 500 });
    }
    conta = (Array.isArray(data) ? data[0] : data) ?? null;
  }

  // A comparação roda SEMPRE (mesmo sem conta), para o tempo de resposta não
  // dizer se o endereço existe. Segredo ausente nunca confere.
  const confere = segredoConfere(recebido, conta?.token ?? null);
  if (!conta || !confere) return new Response(null, { status: 401 });

  const body = await request.json().catch(() => null);
  const evento = lerEventoDoAsaas(body);
  if (!evento) return Response.json({ ok: false, error: "not_an_event" }, { status: 400 });

  const admin = createAdminClient();
  const { data: novo, error } = await admin.rpc("_gateway_record_event", {
    p_account_id: conta.account_id,
    p_event_id: evento.id,
    p_event: evento.event,
    p_payload: body,
  });
  if (error) {
    console.error("asaas webhook: record failed:", error.message);
    return new Response(null, { status: 500 });
  }

  // ASA2: processa o que estiver pendente nesta conta. Qualquer falha aqui é
  // engolida — a resposta é 200 porque o aviso já está guardado.
  try {
    const { error: erroDoProcesso } = await admin.rpc("_gateway_process_pending", {
      p_account_id: conta.account_id,
      p_limit: 20,
    });
    if (erroDoProcesso) console.error("asaas webhook: processing failed:", erroDoProcesso.message);
  } catch (e) {
    console.error("asaas webhook: processing threw:", e instanceof Error ? e.message : e);
  }

  // 4040: pago no cartão recorrente pelo link → o token é lido NA HORA (no máximo
  // 3 segundos; o que faltar, o cron de 10 em 10 minutos lê).
  if (/^PAYMENT_(CONFIRMED|RECEIVED)$/.test(evento.event)) {
    try {
      const { capturarTokensDoCartao } = await import("@/lib/asaas/cartao-recorrente");
      await Promise.race([capturarTokensDoCartao(), new Promise((ok) => setTimeout(ok, 3000))]);
    } catch (e) {
      console.error("asaas webhook: card token capture threw:", e instanceof Error ? e.message : e);
    }
  }

  // 4026: pago no cartão de débito → a correção do split sai NA HORA (o split só
  // muda até 1 dia útil antes do crédito). No máximo 3 por aviso e 4 segundos,
  // para a resposta não passar dos 10 do Asaas; o que faltar, o cron de 10 em
  // 10 minutos tenta de novo.
  try {
    const { corrigirSplitsDoDebito } = await import("@/lib/asaas/split-servidor");
    await Promise.race([
      corrigirSplitsDoDebito({ accountId: conta.account_id, limite: 3 }),
      new Promise((ok) => setTimeout(ok, 4000)),
    ]);
  } catch (e) {
    console.error("asaas webhook: debit split fix threw:", e instanceof Error ? e.message : e);
  }

  return Response.json({ ok: true, duplicate: novo !== true }, { status: 200 });
}
