// 4030 — O ESTORNO DE COBRANÇA PAGA NO CARTÃO DE DÉBITO (spec 23.4 e 23.5).
//
// Puro e testado: os textos que a ficha mostra ANTES de a pessoa pedir. O Asaas
// (suporte, 01/12/2026): só estorna a cobrança "Recebida"; o pagador informa os
// dados bancários por um link; leva até 3 dias úteis; custa R$ 5,00, pagos pela
// unidade. O custo vem da Central (a API de tarifas do Asaas não informa).

const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/ /g, " ");

/** O aviso obrigatório antes de confirmar: o custo, quem paga e o prazo. */
export function avisoDoEstornoNoDebito(custoCents: number | null | undefined): { custo: string; prazo: string } {
  const c = Number(custoCents ?? 0);
  return {
    custo:
      c > 0
        ? `O Asaas cobra ${brl(c)} da unidade por este estorno. O valor entra como despesa da unidade (tarifa de estorno) quando o estorno concluir.`
        : "A Central está sem o custo deste estorno cadastrado: confira com o Admin Master se o Asaas cobra tarifa.",
    prazo:
      "O pagador recebe um link do Asaas para informar os dados bancários e o documento; depois disso, o dinheiro volta em até 3 dias úteis.",
  };
}

/**
 * Por que ainda não dá para pedir (ou nulo, se já dá): no débito o Asaas só
 * estorna depois de liberar o valor na conta da unidade (cobrança recebida).
 */
export function esperaDoEstornoNoDebito(d: { recebida: boolean; creditoEm: string | null }): string | null {
  if (d.recebida) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d.creditoEm ?? "");
  const quando = m ? `previsto para ${m[3]}/${m[2]}/${m[1]}` : "ainda sem data prevista";
  return `Pago no débito: o estorno só pode ser pedido depois que o Asaas liberar o valor na conta da unidade (${quando}).`;
}
