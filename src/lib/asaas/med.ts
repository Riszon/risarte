/**
 * 4034 (spec seção 25): o MED do Pix — as regras puras e os textos das telas.
 */

export type MedDaCobranca = {
  bloqueadaEm: string;
  valorCents: number | null;
  liberadaEm: string | null;
  splitAConferir: boolean;
  splitResultado: "devolvido" | "mantido" | null;
};

/**
 * Depois da devolução pelo MED, o que aconteceu com o split, lido na cobrança do
 * Asaas (`split[].status`): voltou de quem recebeu ("devolvido": a taxa da rede
 * vai "a cobrar" da unidade) ou ficou com quem recebeu ("mantido": a taxa fica
 * retida). Sem split lido, ou ainda em andamento, espera.
 */
export function decidirSplitDoMed(splits: { status?: string | null }[] | null | undefined): "devolvido" | "mantido" | "esperar" {
  const s = (splits ?? []).map((x) => String(x.status ?? "").toUpperCase()).filter(Boolean);
  if (!s.length) return "esperar";
  if (s.some((x) => x === "REFUNDED" || x === "CANCELLED" || x === "REFUSED")) return "devolvido";
  if (s.every((x) => x === "DONE")) return "mantido";
  return "esperar";
}

/** 24 horas sem conseguir ler: o Financeiro confere à mão. */
export function splitDoMedAtrasado(desde: string, agora: Date = new Date()): boolean {
  return agora.getTime() - new Date(desde).getTime() >= 24 * 60 * 60 * 1000;
}

const dataBR = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const reais = (c: number | null) =>
  ((c ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** O selo e a explicação, iguais em todas as telas. */
export function seloDoMed(m: MedDaCobranca | null | undefined): { aberto: boolean; rotulo: string; texto: string } | null {
  if (!m) return null;
  if (m.liberadaEm) {
    return {
      aberto: false,
      rotulo: `MED encerrado: valor liberado em ${dataBR(m.liberadaEm)}`,
      texto: `O pagador tinha contestado este Pix no banco dele (MED). O Asaas liberou os ${reais(m.valorCents)} que estavam bloqueados.`,
    };
  }
  const split =
    m.splitAConferir
      ? " A devolução foi efetivada; o riSZon confere no Asaas o que aconteceu com o split antes de lançar a taxa da rede."
      : m.splitResultado === "devolvido"
        ? " A devolução foi efetivada; o split voltou, e a taxa da rede foi para a conta a pagar da unidade."
        : m.splitResultado === "mantido"
          ? " A devolução foi efetivada; o split ficou com a franqueadora, e a taxa da rede ficou retida."
          : " Se a devolução for confirmada, o valor volta ao pagador e a baixa é desfeita; se não, o valor é liberado.";
  return {
    aberto: true,
    rotulo: "Bloqueada pelo MED",
    texto: `O pagador contestou este Pix no banco dele (MED). O Asaas reteve ${reais(m.valorCents)} na conta da unidade em ${dataBR(m.bloqueadaEm)} enquanto analisa.${split}`,
  };
}

/** O nome de cada tipo de bloqueio de saldo, para o Painel de cobranças. */
export const TIPO_DO_BLOQUEIO: Record<string, string> = {
  PIX_INFRACTION: "Contestação de Pix (MED)",
  JUDICIAL: "Processo judicial",
  ADMINISTRATIVE: "Bloqueio administrativo do Asaas",
  CONTRACTUAL_EFFECT: "Efeito contratual (reserva de recebíveis)",
};
