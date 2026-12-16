import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { credencialDaConta, opcoesDaConta } from "./account";
import {
  WEBHOOK_EVENTS,
  WEBHOOK_EVENTS_VERSION,
  getBalance,
  getPayment,
  getWebhook,
  refundBankSlip,
  refundPayment,
  updateCustomer,
  updatePaymentSplit,
  updateWebhookEvents,
  type AsaasCredential,
} from "./api";
import { AsaasError, mensagemDoAsaas, type AsaasRequestOptions } from "./client";
import { VARIAVEL_DOS_PERMITIDOS, celularDoAsaas, lerPermitidos, travaForaDaProducao } from "./regua";
import { decidirSplitDoMed, splitDoMedAtrasado } from "./med";
import {
  comIdsDoAsaas,
  decidirSplit,
  mesmasEntradas,
  reduzirAoLiquido,
  repasseSimulado,
  splitsParaOAsaas,
  type EntradaParaGravar,
  type PlanoDoSplit,
} from "./split";

/**
 * A FILA DO SPLIT, O ESTORNO, O SALDO E O WEBHOOK (ASA3, entrega 2; 4009) —
 * só no servidor. O banco decide o que entra na fila e guarda o resultado;
 * aqui só se fala com o Asaas.
 */

export const COBRANCAS_POR_CONTA = 150;

type ItemDaFila = {
  charge_id: string;
  account_id: string;
  asaas_payment_id: string;
  billing_type: string;
  mode: "atualizar" | "remover";
  reasons: string[];
  plan: PlanoDoSplit;
  inputs: unknown;
  started_at: string;
};

export type ResultadoDaFilaDoSplit = { conferidas: number; alteradas: number; falharam: number; contasParadas: number };

const codigo = (e: unknown) => (e instanceof AsaasError ? e.code : e instanceof Error ? e.message.slice(0, 120) : "erro");

async function devolver(item: ItemDaFila, outcome: string, entradas: EntradaParaGravar[] | null, erro: string | null, actor: string | null) {
  const admin = createAdminClient();
  const { error } = await admin.rpc("_gateway_split_done", {
    p_charge_id: item.charge_id,
    p_outcome: outcome,
    p_entries: entradas ?? [],
    p_inputs: erro ? null : item.inputs,
    p_reasons: item.reasons,
    p_started_at: item.started_at,
    p_error: erro,
    p_actor: actor,
  });
  if (error) console.error("gateway split done failed:", error.message);
}

/** O split que está gravado hoje para a cobrança (para não chamar o Asaas à toa). */
async function splitGravado(chargeId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("charge_splits")
    .select("wallet_id, percentual_value, fixed_cents, status")
    .eq("charge_id", chargeId);
  return ((data ?? []) as { wallet_id: string; percentual_value: number; fixed_cents: number; status: string }[]).map((s) => ({
    walletId: s.wallet_id,
    percentualValue: Number(s.percentual_value),
    fixedCents: Number(s.fixed_cents),
  }));
}

/** Uma cobrança da fila. Devolve "alterada" | "igual" | "fora" | "teto". Lança o erro do Asaas. */
export async function aplicarItem(item: ItemDaFila, cred: AsaasCredential, opts: AsaasRequestOptions, actor: string | null) {
  if (item.mode === "remover") {
    // U4, exceção: todas as taxas em zero, CONFIRMADO pelo Financeiro ou Admin.
    await updatePaymentSplit(cred, item.asaas_payment_id, [], opts);
    await devolver(item, "removido", null, null, actor);
    return "alterada" as const;
  }
  const decisao = decidirSplit(item.plan);
  if (!decisao.vai) {
    // Teto: mantém o split que está; registra. Sem split possível: nada (U4).
    await devolver(item, decisao.motivo === "teto" ? "teto" : "igual", null, null, actor);
    return decisao.motivo === "teto" ? ("teto" as const) : ("igual" as const);
  }
  const atual = await splitGravado(item.charge_id);
  if (atual.length > 0 && mesmasEntradas(atual, decisao.entradas)) {
    await devolver(item, "igual", decisao.entradas, null, actor);
    return "igual" as const;
  }
  try {
    const p = await updatePaymentSplit(cred, item.asaas_payment_id, splitsParaOAsaas(decisao.entradas), opts);
    await devolver(item, atual.length ? "atualizado" : "acrescentado", comIdsDoAsaas(decisao.entradas, p?.split), null, actor);
    return "alterada" as const;
  } catch (e) {
    // U5: cartão confirmado fora da janela do Asaas — sai da fila (a S5 cobre).
    if (e instanceof AsaasError && e.code === "bad_request" && item.billing_type === "CREDIT_CARD") {
      await devolver(item, "fora_da_janela", null, null, actor);
      return "fora" as const;
    }
    throw e;
  }
}

/**
 * A rodada da fila (o cron de 10 em 10 minutos, ou "Atualizar agora" de uma
 * unidade). 150 por conta; vencidas e vencimento mais próximo primeiro (o
 * banco ordena). No limite de chamadas, a conta para até a próxima rodada.
 */
export async function rodarFilaDoSplit(args: { clinicId?: string | null; actorId?: string | null } = {}): Promise<ResultadoDaFilaDoSplit> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("_gateway_split_queue", {
    p_per_account: COBRANCAS_POR_CONTA,
    p_clinic_id: args.clinicId ?? null,
  });
  if (error) {
    if (/does not exist|schema cache/i.test(error.message)) return { conferidas: 0, alteradas: 0, falharam: 0, contasParadas: 0 };
    throw new Error(`gateway split queue failed: ${error.message}`);
  }
  const itens = (data ?? []) as ItemDaFila[];
  const r: ResultadoDaFilaDoSplit = { conferidas: itens.length, alteradas: 0, falharam: 0, contasParadas: 0 };
  const porConta = new Map<string, ItemDaFila[]>();
  for (const i of itens) porConta.set(i.account_id, [...(porConta.get(i.account_id) ?? []), i]);

  for (const [conta, lista] of porConta) {
    let cred: AsaasCredential;
    try {
      cred = await credencialDaConta(conta, "split_fila", args.actorId ?? null);
    } catch (e) {
      console.error("gateway split key read failed:", e instanceof Error ? e.message : e);
      r.contasParadas++;
      continue;
    }
    const opts = { ...opcoesDaConta(conta, "split_fila"), rateLimitRetries: 0 };
    for (const item of lista) {
      try {
        if ((await aplicarItem(item, cred, opts, args.actorId ?? null)) === "alterada") r.alteradas++;
      } catch (e) {
        await devolver(item, "atualizado", null, codigo(e), args.actorId ?? null);
        r.falharam++;
        if (e instanceof AsaasError && (e.code === "rate_limited" || e.code === "unauthorized")) {
          r.contasParadas++;
          break;
        }
      }
    }
  }
  return r;
}

// ---- 4026: O PAGAMENTO NO CARTÃO DE DÉBITO ---------------------------------------

type ItemDoDebito = {
  charge_id: string;
  account_id: string;
  asaas_payment_id: string;
  plan: PlanoDoSplit;
  current_entries: { walletId: string; percentualValue: number; fixedCents: number }[];
};

export type ResultadoDoDebito = { conferidas: number; corrigidas: number; recusadas: number; falharam: number };

async function debitoFeito(chargeId: string, outcome: "corrigido" | "sem_mudanca" | "recusado" | "erro",
  entradas: EntradaParaGravar[] | null, detalhe: { antesCents?: number; depoisCents?: number } | null, erro: string | null) {
  const { error } = await createAdminClient().rpc("_gateway_debit_fix_done", {
    p_charge_id: chargeId,
    p_outcome: outcome,
    p_entries: entradas ?? [],
    p_detail: detalhe ?? {},
    p_error: erro,
  });
  if (error) console.error("gateway debit fix done failed:", error.message);
}

/**
 * Pago no débito numa cobrança de cartão: o split da emissão foi calculado pela
 * tarifa do crédito e repassaria à rede MAIS do que o devido. Manda ao Asaas o
 * split com a tarifa do débito (as mesmas taxas da emissão). Roda quando o aviso
 * do pagamento chega (webhook) e a cada 10 minutos (cron), até o Asaas aceitar,
 * recusar ou o dinheiro cair — o banco tira da fila o que passou do prazo, e o
 * que não foi corrigido vira crédito da unidade (4026).
 */
export async function corrigirSplitsDoDebito(args: { accountId?: string | null; limite?: number } = {}): Promise<ResultadoDoDebito> {
  const admin = createAdminClient();
  const r: ResultadoDoDebito = { conferidas: 0, corrigidas: 0, recusadas: 0, falharam: 0 };
  const { data, error } = await admin.rpc("_gateway_debit_fix_queue", {
    p_account_id: args.accountId ?? null,
    p_limit: args.limite ?? 20,
  });
  if (error) {
    if (/does not exist|schema cache|Could not find the function/i.test(error.message)) return r;
    throw new Error(`gateway debit fix queue failed: ${error.message}`);
  }
  for (const item of (data ?? []) as ItemDoDebito[]) {
    r.conferidas++;
    const decisao = decidirSplit(item.plan);
    if (!decisao.vai) {
      // Sem a tarifa do débito na conta, ou o teto: não dá para corrigir — o crédito cobre.
      await debitoFeito(item.charge_id, "recusado", null, null, `sem_correcao:${decisao.motivo}`);
      r.recusadas++;
      continue;
    }
    const pago = item.plan.elegivel ? Number(item.plan.valorCents) : 0;
    const tarifa = { a: Number(decisao.entradas[0]?.tariffPercent ?? 0) / 100, bCents: Number(decisao.entradas[0]?.tariffFixedCents ?? 0) };
    const soma = (xs: { cents: number }[]) => xs.reduce((s, x) => s + x.cents, 0);
    const atual = (item.current_entries ?? []).map((e) => ({
      walletId: e.walletId, percent: 0, percentualValue: Number(e.percentualValue), fixedCents: Number(e.fixedCents),
    }));
    const detalhe = {
      antesCents: soma(repasseSimulado(atual, pago, tarifa)),
      depoisCents: soma(repasseSimulado(decisao.entradas, pago, tarifa)),
    };
    if (atual.length > 0 && mesmasEntradas(atual, decisao.entradas)) {
      await debitoFeito(item.charge_id, "sem_mudanca", decisao.entradas, detalhe, null);
      continue;
    }
    try {
      const cred = await credencialDaConta(item.account_id, "split_debito", null);
      const opts = { ...opcoesDaConta(item.account_id, "split_debito"), rateLimitRetries: 0 };
      const p = await updatePaymentSplit(cred, item.asaas_payment_id, splitsParaOAsaas(decisao.entradas), opts);
      await debitoFeito(item.charge_id, "corrigido", comIdsDoAsaas(decisao.entradas, p?.split), detalhe, null);
      r.corrigidas++;
    } catch (e) {
      // O Asaas RECUSOU (fora da janela, antecipada, liquidada): definitivo, o crédito cobre.
      // Qualquer outra falha (rede, limite, fora do ar): tenta de novo em 10 minutos.
      if (e instanceof AsaasError && (e.code === "bad_request" || e.code === "not_found")) {
        await debitoFeito(item.charge_id, "recusado", null, detalhe, `asaas:${e.asaasCodes.join(",") || e.code}`);
        r.recusadas++;
      } else {
        await debitoFeito(item.charge_id, "erro", null, null, codigo(e));
        r.falharam++;
      }
    }
  }
  return r;
}

// ---- 4034 (spec 25.3, item 5): o split depois da devolução pelo MED ----------

export type ResultadoDoMed = { conferidas: number; devolvidos: number; mantidos: number; esperando: number; atrasadas: number };

/**
 * As cobranças devolvidas pelo MED com o split a conferir: lê a cobrança no
 * Asaas e decide pelo que ele registrou. Split devolvido → a taxa da rede vai
 * "a cobrar" da unidade; split mantido → a taxa fica retida. Sem resposta em
 * 24 horas, o Financeiro é avisado (uma vez) para conferir à mão.
 */
export async function conferirSplitsDoMed(limite = 50): Promise<ResultadoDoMed> {
  const admin = createAdminClient();
  const r: ResultadoDoMed = { conferidas: 0, devolvidos: 0, mantidos: 0, esperando: 0, atrasadas: 0 };
  const { data, error } = await admin.rpc("_charges_med_split_pending", { p_limit: limite });
  if (error) {
    if (/does not exist|schema cache|Could not find the function/i.test(error.message)) return r;
    throw new Error(`med split queue failed: ${error.message}`);
  }
  for (const item of (data ?? []) as { charge_id: string; account_id: string; asaas_payment_id: string; since: string }[]) {
    r.conferidas++;
    let decisao: "devolvido" | "mantido" | "esperar" = "esperar";
    try {
      const cred = await credencialDaConta(item.account_id, "med_split", null);
      const p = await getPayment(cred, item.asaas_payment_id, { ...opcoesDaConta(item.account_id, "med_split"), rateLimitRetries: 0 });
      decisao = decidirSplitDoMed(p?.split);
    } catch (e) {
      console.error("med split read failed:", codigo(e));
    }
    if (decisao === "esperar") {
      r.esperando++;
      if (splitDoMedAtrasado(item.since)) {
        const { data: n } = await admin.rpc("_charge_med_split_late", { p_charge_id: item.charge_id });
        if (Number(n ?? 0) > 0) r.atrasadas++;
      }
      continue;
    }
    const { error: e2 } = await admin.rpc("_charge_med_split_decide", { p_charge_id: item.charge_id, p_outcome: decisao });
    if (e2) {
      console.error("med split decide failed:", e2.message);
      continue;
    }
    if (decisao === "devolvido") r.devolvidos++;
    else r.mantidos++;
  }
  return r;
}

/** U7: as cobranças com split BLOQUEADO — reduz ao líquido real e reenvia. */
export async function corrigirBloqueios(): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("_gateway_split_blocked");
  if (error) {
    if (!/does not exist|schema cache/i.test(error.message)) console.error("gateway split blocked failed:", error.message);
    return 0;
  }
  let n = 0;
  for (const b of (data ?? []) as { charge_id: string; account_id: string; asaas_payment_id: string; plan: PlanoDoSplit; started_at: string }[]) {
    try {
      const cred = await credencialDaConta(b.account_id, "split_bloqueio", null);
      const opts = opcoesDaConta(b.account_id, "split_bloqueio");
      const p = await getPayment(cred, b.asaas_payment_id, opts);
      const liquido = Math.round(Number(p?.netValue ?? 0) * 100);
      const decisao = decidirSplit(b.plan);
      if (!decisao.vai || liquido <= 0) continue;
      const reduzidas = reduzirAoLiquido(decisao.entradas, liquido);
      const r = await updatePaymentSplit(cred, b.asaas_payment_id, splitsParaOAsaas(reduzidas), opts);
      await admin.rpc("_gateway_split_done", {
        p_charge_id: b.charge_id,
        p_outcome: "reduzido_bloqueio",
        p_entries: comIdsDoAsaas(reduzidas, r?.split),
        p_inputs: null,
        p_reasons: ["bloqueio"],
        p_started_at: b.started_at,
        p_error: null,
        p_actor: null,
      });
      n++;
    } catch (e) {
      console.error("gateway split block fix failed:", codigo(e));
    }
  }
  return n;
}

// ---- O ESTORNO (18.7.1, 18.7.4) ---------------------------------------------------

export type ResultadoDoEstorno =
  | { ok: true; estado: "aguardando_autorizacao" | "aguardando_pagador" | "concluido"; link: string | null }
  | { ok: false; error: string };

/**
 * Pede o estorno TOTAL ao Asaas. Quem pode e o motivo já foram conferidos pela
 * porta `charge_refund_check` (com a sessão da pessoa). O riSZon NUNCA pede,
 * recebe nem guarda o código de autorização.
 */
export async function pedirEstornoNoAsaas(args: {
  chargeId: string;
  accountId: string;
  asaasPaymentId: string;
  billingType: string;
  actorId: string;
  reason: string;
}): Promise<ResultadoDoEstorno> {
  const admin = createAdminClient();
  // 4030: "DEBIT_CARD" é o meio USADO (a porta devolve o meio usado). O débito vai pelo link do pagador, como o boleto.
  const kind = args.billingType === "BOLETO" ? "boleto" : args.billingType === "PIX" ? "pix" : args.billingType === "DEBIT_CARD" ? "debito" : "cartao";
  const peloLink = kind === "boleto" || kind === "debito";
  const doQue = kind === "debito" ? "do pagamento no débito" : "do boleto";
  try {
    const cred = await credencialDaConta(args.accountId, "estorno", args.actorId);
    const opts = opcoesDaConta(args.accountId, "estorno");
    let status: string | null = null;
    let link: string | null = null;
    let celularEnviado = false;
    if (peloLink) {
      // 18.7.7: o Asaas só estorna boleto com o CELULAR e o E-MAIL do pagador
      // cadastrados (manda o link). Vão os da ficha; os avisos ficam como estavam.
      const { data: pg } = await admin.rpc("_charge_refund_payer", { p_charge_id: args.chargeId });
      const pagador = (Array.isArray(pg) ? pg[0] : pg) as {
        asaas_customer_id: string | null;
        mobile: string | null;
        email: string | null;
        avisos_ligados: boolean;
        regua_da_unidade: boolean;
        termo_declarado: boolean;
      } | null;
      const cel = celularDoAsaas(pagador?.mobile);
      if (!pagador?.asaas_customer_id || !cel) return { ok: false, error: `Falta o celular válido do pagador. Cadastre o celular na ficha antes de pedir o estorno ${doQue}.` };
      if (!pagador.email) return { ok: false, error: `Falta o e-mail válido do pagador. Cadastre o e-mail na ficha antes de pedir o estorno ${doQue}.` };
      if (!pagador.termo_declarado) return { ok: false, error: "Falta o Admin Master declarar o termo de privacidade. Faça este estorno no painel do Asaas." };
      // A trava fora da produção (D10): no sandbox, só número da lista de permitidos.
      const trava = travaForaDaProducao({
        ambiente: cred.environment,
        modo: "on",
        contato: { email: pagador.email, mobile: cel },
        permitidos: lerPermitidos(process.env[VARIAVEL_DOS_PERMITIDOS]),
      });
      if (!trava.contato.mobile || !trava.contato.email) {
        return {
          ok: false,
          error: `Ambiente de teste: ${!trava.contato.mobile && !trava.contato.email ? "o celular e o e-mail" : !trava.contato.mobile ? "o celular" : "o e-mail"} do pagador não está na lista de permitidos; nada foi enviado ao Asaas.`,
        };
      }
      await updateCustomer(
        cred,
        pagador.asaas_customer_id,
        { email: pagador.email, mobilePhone: cel, notificationDisabled: !pagador.avisos_ligados },
        opts
      );
      celularEnviado = true;
      try {
        if (kind === "debito") {
          const r = await pedirEstornoDoDebito(cred, args.asaasPaymentId, args.reason, opts);
          link = r.link;
          status = r.status;
        } else {
          link = await refundBankSlip(cred, args.asaasPaymentId, opts);
        }
      } catch (e) {
        // O pedido não saiu: com a régua desligada, o celular sai de novo do Asaas.
        if (!pagador.regua_da_unidade) {
          await updateCustomer(cred, pagador.asaas_customer_id, { email: "", mobilePhone: "", notificationDisabled: !pagador.avisos_ligados }, opts).catch(() => {});
        }
        throw e;
      }
      status = status ?? "AWAITING_CUSTOMER_EXTERNAL_AUTHORIZATION";
    } else {
      const p = await refundPayment(cred, args.asaasPaymentId, `Estorno pelo riSZon: ${args.reason}`, opts);
      const ultimo = (p?.refunds ?? []).at(-1);
      status = ultimo?.status ?? p?.status ?? null;
    }
    const { error } = await admin.rpc("_charge_refund_requested", {
      p_charge_id: args.chargeId,
      p_actor: args.actorId,
      p_reason: args.reason,
      p_kind: kind,
      p_asaas_status: status,
      p_request_url: link,
    });
    if (error) {
      console.error("charge refund record failed:", error.message);
      return { ok: false, error: "O Asaas recebeu o pedido, mas o riSZon não conseguiu gravar. Avise o Financeiro antes de pedir de novo." };
    }
    if (celularEnviado) await admin.rpc("_charge_refund_mobile_sent", { p_charge_id: args.chargeId, p_actor: args.actorId });
    return { ok: true, estado: status === "DONE" ? "concluido" : peloLink ? "aguardando_pagador" : "aguardando_autorizacao", link };
  } catch (e) {
    if (!(e instanceof AsaasError)) console.error("charge refund failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: mensagemDoAsaas(e) };
  }
}

/**
 * 4030 — o estorno de uma cobrança paga no DÉBITO. O Asaas (suporte, 01/12/2026)
 * diz que o pagador informa os dados bancários por um link, mas NÃO disse qual
 * chamada da API pede esse estorno, e a documentação só fala de cartão de
 * crédito, Pix e boleto. Por isso: primeiro a rota que devolve o link
 * (`bankSlip/refund`, a do boleto); se o Asaas recusar o PEDIDO (erro 4xx), a
 * rota geral (`payments/{id}/refund`). Erro de rede ou do servidor não tenta a
 * segunda (o primeiro pedido pode ter entrado). A rota que valeu fica no
 * `asaas_status` do pedido — o primeiro caso real responde a pergunta.
 */
async function pedirEstornoDoDebito(
  cred: Parameters<typeof refundBankSlip>[0],
  asaasPaymentId: string,
  reason: string,
  opts: Parameters<typeof refundBankSlip>[2]
): Promise<{ link: string | null; status: string }> {
  try {
    const link = await refundBankSlip(cred, asaasPaymentId, opts);
    return { link, status: "AWAITING_CUSTOMER_EXTERNAL_AUTHORIZATION" };
  } catch (e) {
    const recusaDoPedido = e instanceof AsaasError && e.httpStatus != null && e.httpStatus >= 400 && e.httpStatus < 500 && e.httpStatus !== 401 && e.httpStatus !== 429;
    if (!recusaDoPedido) throw e;
  }
  const p = await refundPayment(cred, asaasPaymentId, `Estorno pelo riSZon: ${reason}`, opts);
  const ultimo = (p?.refunds ?? []).at(-1);
  return { link: null, status: ultimo?.status ?? p?.status ?? "PENDING" };
}

/**
 * A rotina diária: cada pedido pendente consultado no Asaas (o Asaas não
 * avisa o cancelamento pelo webhook). Cancelado → volta a "Paga"; parado há
 * mais de 1 dia útil → aviso (uma vez).
 */
export async function conferirEstornos(): Promise<{ consultados: number; cancelados: number; parados: number }> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("_charge_refunds_open");
  if (error) {
    if (!/does not exist|schema cache/i.test(error.message)) console.error("charge refunds open failed:", error.message);
    return { consultados: 0, cancelados: 0, parados: 0 };
  }
  const r = { consultados: 0, cancelados: 0, parados: 0 };
  for (const p of (data ?? []) as { charge_id: string; account_id: string; asaas_payment_id: string; kind: string; late: boolean; late_notice_at: string | null }[]) {
    r.consultados++;
    try {
      const cred = await credencialDaConta(p.account_id, "estorno_consulta", null);
      const g = await getPayment(cred, p.asaas_payment_id, opcoesDaConta(p.account_id, "estorno_consulta"));
      const ultimo = (g?.refunds ?? []).at(-1);
      if (ultimo?.status === "CANCELLED") {
        await admin.rpc("_charge_refund_closed", { p_charge_id: p.charge_id, p_status: "cancelado", p_note: "cancelado no Asaas" });
        r.cancelados++;
        continue;
      }
      if (p.late && !p.late_notice_at) {
        await admin.rpc("_charge_refund_late", { p_charge_id: p.charge_id });
        r.parados++;
      }
    } catch (e) {
      console.error("charge refund check failed:", codigo(e));
    }
  }
  return r;
}

// ---- O SALDO DE QUEM RECEBE O SPLIT (18.7.4) ----------------------------------

type ContaDoSaldo = { account_id: string; label: string; min_balance_cents: number | null };

/**
 * Lê o saldo de UMA conta no Asaas, grava e avisa o Financeiro se ficou
 * negativo ou abaixo do mínimo (uma vez por dia por conta: a chave é `hoje`).
 * Devolve o saldo em centavos (null se o Asaas não respondeu) e se avisou.
 */
async function conferirSaldoDaConta(
  c: ContaDoSaldo,
  hoje: string,
  purpose: string,
  actorId: string | null
): Promise<{ cents: number | null; avisou: boolean }> {
  const admin = createAdminClient();
  const cred = await credencialDaConta(c.account_id, purpose, actorId);
  const saldo = await getBalance(cred, opcoesDaConta(c.account_id, purpose));
  if (saldo == null) return { cents: null, avisou: false };
  const cents = Math.round(saldo * 100);
  await admin.rpc("_gateway_save_balance", { p_account_id: c.account_id, p_balance_cents: cents });
  const negativo = cents < 0;
  const abaixo = c.min_balance_cents != null && cents < Number(c.min_balance_cents);
  if (!negativo && !abaixo) return { cents, avisou: false };
  await admin.rpc("_gateway_notify", {
    p_account_id: c.account_id,
    p_kind: negativo ? "saldo_negativo" : "saldo_abaixo_do_minimo",
    p_key: hoje,
    p_clinic_id: null,
    p_managers: false,
    p_finance: true,
    p_admins: true,
    p_title: negativo ? `Asaas: saldo NEGATIVO em ${c.label}` : `Asaas: saldo abaixo do mínimo em ${c.label}`,
    p_body: negativo
      ? "A conta que recebe o split ficou com saldo negativo (provavelmente um estorno devolveu o split). Cubra o saldo no Asaas."
      : "O saldo da conta que recebe o split está abaixo do mínimo definido na aba Taxas da franquia. Estornos devolvem o split dessa conta.",
    p_link: "/central/rede/taxas",
  });
  return { cents, avisou: true };
}

export async function conferirSaldosDoSplit(hoje: string): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("_gateway_split_balance_accounts");
  if (error) {
    if (!/does not exist|schema cache/i.test(error.message)) console.error("split balance accounts failed:", error.message);
    return 0;
  }
  let avisos = 0;
  for (const c of (data ?? []) as ContaDoSaldo[]) {
    try {
      if ((await conferirSaldoDaConta(c, hoje, "balance_check", null)).avisou) avisos++;
    } catch (e) {
      console.error("split balance check failed:", codigo(e));
    }
  }
  return avisos;
}

/**
 * O botão "Atualizar saldo" dos Repasses da franquia: lê AGORA o saldo da conta
 * da franqueadora (a mesma que a tela mostra). Quem pode já foi conferido pelo
 * banco na ação; aqui a chave sai do Vault com o autor registrado.
 */
export async function atualizarSaldoDaFranqueadora(
  actorId: string,
  hoje: string
): Promise<{ ok: true; cents: number } | { ok: false; motivo: "sem_conta" | "sem_resposta" | "erro" }> {
  const admin = createAdminClient();
  const { data: conta } = await admin
    .from("gateway_accounts")
    .select("id, label")
    .eq("owner_type", "franchisor")
    .is("disabled_at", null)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!conta) return { ok: false, motivo: "sem_conta" };
  const { data: cfg } = await admin.from("gateway_split_settings").select("min_balance_cents").eq("id", true).maybeSingle();
  try {
    const r = await conferirSaldoDaConta(
      { account_id: conta.id, label: conta.label, min_balance_cents: cfg?.min_balance_cents ?? null },
      hoje,
      "balance_check_manual",
      actorId
    );
    return r.cents == null ? { ok: false, motivo: "sem_resposta" } : { ok: true, cents: r.cents };
  } catch (e) {
    console.error("franchisor balance refresh failed:", codigo(e));
    return { ok: false, motivo: "erro" };
  }
}

/** A conta Asaas da UNIDADE (a dela, nunca a da franqueadora). */
async function contaDaUnidade(clinicId: string) {
  const { data } = await createAdminClient()
    .from("gateway_accounts")
    .select("id, label, balance_cents, balance_checked_at")
    .eq("owner_type", "unit")
    .eq("clinic_id", clinicId)
    .is("disabled_at", null)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  return data;
}

export type SaldoDaUnidade = { conta: string; saldo_cents: number | null; conferido_em: string | null } | null;

/**
 * O saldo guardado da conta Asaas da unidade (Repasses da franquia, dentro da
 * unidade). Quem pode ver é decidido ANTES, por `saldoQueATelaMostra`.
 */
export async function saldoDaUnidade(clinicId: string): Promise<SaldoDaUnidade> {
  const c = await contaDaUnidade(clinicId);
  if (!c) return null;
  return { conta: c.label, saldo_cents: c.balance_cents ?? null, conferido_em: c.balance_checked_at ?? null };
}

/** Lê AGORA no Asaas o saldo da conta da unidade, com o autor no uso da chave. Só lê e guarda: sem aviso de mínimo. */
export async function atualizarSaldoDaUnidade(
  clinicId: string,
  actorId: string
): Promise<{ ok: true; cents: number } | { ok: false; motivo: "sem_conta" | "sem_resposta" | "erro" }> {
  const c = await contaDaUnidade(clinicId);
  if (!c) return { ok: false, motivo: "sem_conta" };
  try {
    const cred = await credencialDaConta(c.id, "balance_check_manual", actorId);
    const saldo = await getBalance(cred, opcoesDaConta(c.id, "balance_check_manual"));
    if (saldo == null) return { ok: false, motivo: "sem_resposta" };
    const cents = Math.round(saldo * 100);
    await createAdminClient().rpc("_gateway_save_balance", { p_account_id: c.id, p_balance_cents: cents });
    return { ok: true, cents };
  } catch (e) {
    console.error("unit balance refresh failed:", codigo(e));
    return { ok: false, motivo: "erro" };
  }
}

// ---- O WEBHOOK QUE SE CORRIGE SOZINHO (18.7.5) ----------------------------------

/** Confere os avisos assinados de UMA conta e corrige pela API. */
export async function conferirWebhookDaConta(accountId: string): Promise<"ok" | "corrigido" | "falhou"> {
  const admin = createAdminClient();
  const { data: conta } = await admin.from("gateway_accounts").select("id, webhook_id").eq("id", accountId).single();
  if (!conta?.webhook_id) return "falhou";
  try {
    const cred = await credencialDaConta(accountId, "webhook_conferencia", null);
    const opts = opcoesDaConta(accountId, "webhook_conferencia");
    const w = await getWebhook(cred, conta.webhook_id, opts);
    const tem = new Set(w?.events ?? []);
    const falta = WEBHOOK_EVENTS.some((e) => !tem.has(e));
    if (!falta && w?.enabled !== false) {
      await admin.rpc("_gateway_webhook_events_mark", { p_account_id: accountId, p_ok: true, p_version: WEBHOOK_EVENTS_VERSION });
      return "ok";
    }
    await updateWebhookEvents(cred, conta.webhook_id, WEBHOOK_EVENTS, opts);
    const de_novo = await getWebhook(cred, conta.webhook_id, opts);
    const ok = WEBHOOK_EVENTS.every((e) => (de_novo?.events ?? []).includes(e));
    await admin.rpc("_gateway_webhook_events_mark", { p_account_id: accountId, p_ok: ok, p_version: WEBHOOK_EVENTS_VERSION });
    return ok ? "corrigido" : "falhou";
  } catch (e) {
    console.error("webhook events check failed:", codigo(e));
    await admin.rpc("_gateway_webhook_events_mark", { p_account_id: accountId, p_ok: false, p_version: WEBHOOK_EVENTS_VERSION });
    return "falhou";
  }
}

/** As contas com a lista desatualizada (versão nova) ou sem conferência há uma semana. */
export async function conferirWebhooks(): Promise<{ ok: number; corrigidos: number; falharam: number }> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("_gateway_webhook_accounts", { p_version: WEBHOOK_EVENTS_VERSION });
  if (error) {
    if (!/does not exist|schema cache/i.test(error.message)) console.error("webhook accounts failed:", error.message);
    return { ok: 0, corrigidos: 0, falharam: 0 };
  }
  const r = { ok: 0, corrigidos: 0, falharam: 0 };
  for (const c of (data ?? []) as { account_id: string }[]) {
    const x = await conferirWebhookDaConta(c.account_id);
    if (x === "ok") r.ok++;
    else if (x === "corrigido") r.corrigidos++;
    else r.falharam++;
  }
  return r;
}

/**
 * 18.7.7: o estorno de boleto terminou (concluído, negado, cancelado) com a
 * régua da unidade DESLIGADA: o celular e o e-mail enviados só para ele saem
 * do Asaas (o método da D6: `email: ""` e `mobilePhone: ""`). Roda na rotina de 10 minutos.
 */
export async function limparCelularesDeEstorno(): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("_charge_refund_mobiles_to_clear");
  if (error) {
    if (!/does not exist|schema cache/i.test(error.message)) console.error("refund mobiles to clear failed:", error.message);
    return 0;
  }
  let n = 0;
  for (const r of (data ?? []) as { refund_id: string; account_id: string; asaas_customer_id: string }[]) {
    try {
      const cred = await credencialDaConta(r.account_id, "estorno_limpeza", null);
      await updateCustomer(cred, r.asaas_customer_id, { email: "", mobilePhone: "", notificationDisabled: true }, opcoesDaConta(r.account_id, "estorno_limpeza"));
      await admin.rpc("_charge_refund_mobile_cleared", { p_refund_id: r.refund_id });
      n++;
    } catch (e) {
      console.error("refund mobile clear failed:", codigo(e));
    }
  }
  return n;
}
