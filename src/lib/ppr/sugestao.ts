/**
 * A SUGESTÃO DE PPR+ DO COORDENADOR (0441, 02/12/2026).
 *
 * Na avaliação ou na reavaliação, o Coordenador marca que o paciente é um bom
 * candidato ao programa de prevenção. É só uma sugestão: não vende, não cobra,
 * não avisa no sino e nunca impede o envio ao Centro de Planejamento.
 *
 * Quem vê: o Consultor, no cockpit da apresentação, e a ficha do cliente, em
 * "Precisa de atenção" — as duas pela MESMA regra abaixo. Regra pura, sem
 * banco: o carregador mora em `sugestao-loader.ts`.
 */

/** A sugestão guardada numa rodada da avaliação. */
export type SugestaoDePprNaRodada = {
  evaluationId: string;
  /** "Avaliação 1", "Reavaliação 2"… */
  rodada: string;
  nota: string | null;
  /** ISO. */
  em: string | null;
  por: string | null;
};

/**
 * A sugestão que ainda pede ação: a mais recente, e só enquanto o cliente NÃO
 * participa do PPR+. Quem entrou no programa não tem mais o que oferecer; a
 * marca fica na rodada, como histórico, e para de aparecer.
 */
export function sugestaoDePprQueVale(
  sugestoes: SugestaoDePprNaRodada[],
  participaDoPpr: boolean
): SugestaoDePprNaRodada | null {
  if (participaDoPpr || sugestoes.length === 0) return null;
  return [...sugestoes].sort((a, b) => (b.em ?? "").localeCompare(a.em ?? ""))[0];
}

/** O estado do quadro "Sugerir PPR+" no cockpit do Coordenador. */
export type EstadoDoQuadroDePpr =
  | { tipo: "ja_participa" }
  | { tipo: "trancada"; sugerido: boolean }
  | { tipo: "editavel"; sugerido: boolean };

/**
 * O quadro: quem já participa só vê "Já participa"; rodada com o diagnóstico
 * finalizado não muda mais (a mesma regra da indicação de ortodontia).
 */
export function estadoDoQuadroDePpr(e: {
  participaDoPpr: boolean;
  sugeridoNaRodada: boolean;
  rodadaTrancada: boolean;
}): EstadoDoQuadroDePpr {
  if (e.participaDoPpr) return { tipo: "ja_participa" };
  if (e.rodadaTrancada) return { tipo: "trancada", sugerido: e.sugeridoNaRodada };
  return { tipo: "editavel", sugerido: e.sugeridoNaRodada };
}
