/**
 * O valor que o cartão do quadro Comercial mostra (AP240, relato OC-00061).
 *
 * O cartão lê o valor GRAVADO da negociação mais recente. Quando ela foi
 * devolvida ao Centro de Planejamento e o plano voltou reaprovado, a tela da
 * negociação já calcula a rodada nova, mas ela só vale depois de salva — até
 * lá o número gravado é o da rodada ANTERIOR. Decisão do dono (19/12/2026):
 * o cartão continua mostrando esse número, com o aviso de que falta salvar,
 * em vez de mostrar um valor que ninguém negociou ainda.
 */
export type ValorDoCartao = {
  cents: number;
  /** Texto curto ao lado do valor, ou nulo quando o valor é o vigente. */
  aviso: string | null;
};

export function valorDoCartao(
  status: string | null | undefined,
  finalCents: number | null | undefined
): ValorDoCartao | null {
  if (finalCents == null || finalCents <= 0) return null;
  if (status === "devolvida") {
    return { cents: finalCents, aviso: "rodada anterior · falta salvar" };
  }
  return { cents: finalCents, aviso: null };
}
