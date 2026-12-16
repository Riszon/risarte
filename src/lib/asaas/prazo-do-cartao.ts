/**
 * 4031 (spec 19.41.6, item 4): o Asaas só estorna cartão até 365 dias da
 * confirmação. O banco recusa depois do prazo (CARD_REFUND_EXPIRED); a tela
 * avisa antes, a partir dos 30 últimos dias.
 */

export const PRAZO_DO_ESTORNO_NO_CARTAO_DIAS = 365;
export const AVISO_DO_PRAZO_DIAS = 30;

const dataBR = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
const diasEntre = (de: string, ate: string) =>
  Math.round((Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) -
    Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 86400000);

/**
 * O que a ficha mostra sobre o prazo do estorno de cartão.
 * `ate` é a data limite lida do banco (`cartaoEstornoAte`); `hoje` em AAAA-MM-DD.
 */
export function prazoDoEstornoNoCartao(ate: string | null | undefined, hoje: string):
  | { situacao: "sem_prazo" }
  | { situacao: "no_prazo"; texto: null }
  | { situacao: "perto"; texto: string }
  | { situacao: "vencido"; texto: string } {
  if (!ate) return { situacao: "sem_prazo" };
  const faltam = diasEntre(hoje, ate);
  if (faltam < 0) {
    return {
      situacao: "vencido",
      texto: `O Asaas só estorna cartão até 365 dias depois do pagamento (o prazo acabou em ${dataBR(ate)}). Devolva pelo Pix da conta da unidade.`,
    };
  }
  if (faltam <= AVISO_DO_PRAZO_DIAS) {
    return { situacao: "perto", texto: `Estorno pelo Asaas só até ${dataBR(ate)} (365 dias depois do pagamento no cartão).` };
  }
  return { situacao: "no_prazo", texto: null };
}

/** A mensagem da recusa do banco, igual nas três portas do estorno. */
export const MENSAGEM_DO_PRAZO_VENCIDO =
  "O Asaas só estorna cartão até 365 dias depois do pagamento, e esse prazo já passou. Devolva pelo Pix da conta da unidade.";

/** No distrato: a cobrança de cartão fora do prazo não vai pelo estorno do Asaas. */
export function cartaoForaDoPrazo(meio: string, pagaEm: string | null, hoje: string): boolean {
  if (meio !== "CREDIT_CARD" || !pagaEm) return false;
  return diasEntre(pagaEm.slice(0, 10), hoje) > PRAZO_DO_ESTORNO_NO_CARTAO_DIAS;
}

/** 4031 (item 6): o texto do cartão recusado na fatura, com o limite do Asaas. */
export function textoDasRecusas(recusas: number | null | undefined): string | null {
  const n = Number(recusas ?? 0);
  if (n < 1) return null;
  return `Cartão recusado ${n === 1 ? "1 vez" : `${n} vezes`} na fatura. O Asaas aceita até 2 tentativas por hora com o mesmo cartão e até 3 cartões diferentes a cada 2 horas.`;
}
