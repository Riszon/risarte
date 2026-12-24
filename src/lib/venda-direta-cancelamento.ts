// Venda direta v4, entrega 1 (docs/comercial/VENDA-DIRETA-V4-PLANO.md): os
// textos do cancelamento e a comparação do pagamento com o termo. Regra pura.
//
// Em qual caso a venda está quem diz é o BANCO (`_direct_sale_cancel_mode`,
// 4041): a tela só mostra. Não repetir a regra aqui.

export type ModoDoCancelamento = "direto" | "desfazer" | "distrato" | "cancelada";

export type SituacaoDoCancelamento = {
  modo: ModoDoCancelamento;
  /** Por que só o distrato: distrato_aberto | pago_no_asaas | acordo | procedimento_feito | outro_dia | depositado. */
  porque: string | null;
  /** O que já foi recebido, em centavos. */
  pago: number;
  /** Esta pessoa pode cancelar (ou desfazer) agora. */
  pode: boolean;
  /** Procedimentos da venda já feitos. */
  feitos: number;
};

const reais = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");

const PORQUE: Record<string, string> = {
  distrato_aberto: "Já existe um distrato aberto para esta venda.",
  pago_no_asaas: "O pagamento foi feito pelo Asaas.",
  acordo: "O cliente já pagou parte de um acordo de renegociação desta venda.",
  procedimento_feito: "O cliente já pagou e já há procedimento feito.",
  outro_dia: "O pagamento foi recebido em outro dia.",
  depositado: "O dinheiro desta venda já saiu do Caixa num depósito.",
};

/** A frase de por que a venda só se cancela pelo distrato. */
export function porqueDoDistrato(porque: string | null | undefined): string {
  return `${PORQUE[porque ?? ""] ?? "Esta venda já tem pagamento."} O cancelamento é pelo distrato, com o acerto (Gerente ou Admin Master).`;
}

/** O que vai acontecer, dito antes de confirmar. */
export function avisosDoCancelamento(e: {
  modo: ModoDoCancelamento;
  pago: number;
  feitos: number;
  concluida: boolean;
}): string[] {
  const out: string[] = [];
  if (e.modo === "desfazer") out.push(`O recebimento de ${reais(e.pago)} é estornado no Financeiro. Devolva o dinheiro ao cliente (ou cancele a venda na maquininha).`);
  out.push("O termo que ainda não foi assinado é cancelado na ZapSign, e as cobranças em aberto deixam de valer.");
  if (e.feitos > 0)
    out.push(
      e.concluida
        ? "O procedimento já feito continua como feito no prontuário."
        : "Atenção: já há procedimento marcado como feito nesta venda. Ele passa a cancelado no prontuário."
    );
  return out;
}

/** As recusas da porta `direct_sale_cancel`, em português (nulo = não é dela). */
export function erroDoCancelamento(m: string): { texto: string; distrato?: boolean } | null {
  const d = m.match(/DISTRATO_REQUIRED(?::(\w+))?/);
  if (d) return { texto: porqueDoDistrato(d[1]), distrato: true };
  if (m.includes("ALREADY_CLOSED"))
    return { texto: "Venda já concluída: o cancelamento é pelo distrato, com o acerto do que foi feito e do que foi pago (Gerente ou Admin Master).", distrato: true };
  if (m.includes("MANAGER_REQUIRED")) return { texto: "O cliente já pagou: só o Gerente da unidade ou o Admin Master desfaz esta venda." };
  if (m.includes("REASON_REQUIRED")) return { texto: "Escreva o motivo do cancelamento (pelo menos 5 letras)." };
  if (m.includes("ALREADY_CANCELLED")) return { texto: "Esta venda já está cancelada." };
  if (m.includes("GATEWAY_RECEIPT")) return { texto: porqueDoDistrato("pago_no_asaas"), distrato: true };
  if (m.includes("PERIOD_CLOSED")) return { texto: "O mês desta venda já foi fechado no Financeiro. Peça à Franqueadora para reabrir o mês, ou use o distrato." };
  if (m.includes("NOT_ALLOWED")) return { texto: "Você não pode cancelar esta venda direta." };
  return null;
}

// ---------------------------------------------------------------------------
// AP251 — o termo enviado diz como o cliente paga. Mudou o pagamento antes da
// assinatura, o termo antigo é cancelado e sai um novo.
// ---------------------------------------------------------------------------

type Parcela = { vencimento: string; valor: number; meio: string | null };
export type PagamentoNoTermo = {
  meio: string | null;
  parcelas: number;
  desconto: number;
  acrescimo: number;
  cobrancas: Parcela[];
};

/** O que o cliente leria no termo mudou? (Na dúvida, mudou: sai um termo novo.) */
export function pagamentoMudou(antes: PagamentoNoTermo, depois: PagamentoNoTermo): boolean {
  if (
    (antes.meio ?? "") !== (depois.meio ?? "") ||
    antes.parcelas !== depois.parcelas ||
    antes.desconto !== depois.desconto ||
    antes.acrescimo !== depois.acrescimo ||
    antes.cobrancas.length !== depois.cobrancas.length
  )
    return true;
  return antes.cobrancas.some((a, i) => {
    const d = depois.cobrancas[i];
    return (
      a.vencimento.slice(0, 10) !== d.vencimento.slice(0, 10) ||
      a.valor !== d.valor ||
      (a.meio ?? antes.meio ?? "") !== (d.meio ?? depois.meio ?? "")
    );
  });
}
