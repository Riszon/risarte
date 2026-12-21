// AP244 (OC-00062): o CARTÃO PARCELADO PELO ASAAS na tela, antes do banco.
//
// O banco confere o parcelamento em `_card_block_check` (4013): de 2 a 21
// parcelas, a 1ª até o dia 28, mês a mês no mesmo dia, valores iguais com a
// sobra na última. No contrato essa conferência só roda no ACEITE, e a tela
// deixava montar um parcelamento que ele ia recusar, sem aviso (o relato
// descreveu a recusa como "não deixa passar de 7 dias": era o dia 28).
//
// O espelho dessa conferência já existia (`erroDoBloco`, asaas/parcelado.ts),
// mas só aparecia como um aviso dentro do quadro de custo, sem impedir o
// salvar. Aqui ele vira erro do parcelamento, e a data da 1ª parcela do
// cartão leva as outras junto. Quem decide continua sendo o banco.

import { erroDoBloco, mesesDepois } from "@/lib/asaas/parcelado";
import type { ScheduleEntry } from "@/lib/payments";

export const MEIO_DO_BLOCO = "cartao_parcelado_asaas";

/** A parcela faz parte do parcelamento do cartão pelo Asaas? */
export function noBlocoDoCartao(e: Pick<ScheduleEntry, "paymentMethod">, meioDaVenda: string | null | undefined): boolean {
  return (e.paymentMethod || meioDaVenda || "") === MEIO_DO_BLOCO;
}

/**
 * O que o banco recusaria no parcelamento do cartão pelo Asaas, na voz de
 * quem opera. Vazio = o parcelamento passa (ou não há cartão parcelado).
 * A conta é UMA só: `erroDoBloco` (o espelho de `_card_block_check`).
 */
export function errosDoBlocoDoCartao(entries: readonly ScheduleEntry[], meioDaVenda: string | null | undefined): string[] {
  const bloco = entries.filter((e) => noBlocoDoCartao(e, meioDaVenda));
  // Data ainda em branco: quem acusa é a regra geral do parcelamento.
  if (bloco.some((e) => !/^\d{4}-\d{2}-\d{2}$/.test(e.dueDate))) return [];
  const erro = erroDoBloco(bloco.map((e) => ({ due_date: e.dueDate, amount_cents: e.amountCents })));
  return erro ? [erro] : [];
}

/** A posição (na lista) da 1ª parcela do bloco, ou -1. */
export function inicioDoBloco(entries: readonly ScheduleEntry[], meioDaVenda: string | null | undefined): number {
  return entries.findIndex((e) => noBlocoDoCartao(e, meioDaVenda));
}

/**
 * Mudou a data da 1ª parcela do cartão: as outras parcelas do cartão
 * acompanham, mês a mês. O que não é do cartão (a entrada) fica como está.
 */
export function mudarInicioDoBloco(
  entries: readonly ScheduleEntry[],
  meioDaVenda: string | null | undefined,
  novaData: string
): ScheduleEntry[] {
  let k = 0;
  return entries.map((e) => (noBlocoDoCartao(e, meioDaVenda) ? { ...e, dueDate: mesesDepois(novaData, k++) } : { ...e }));
}
