import { startOfDayInBrazil } from "@/lib/dates";

/**
 * A FUNÇÃO DE APOIO TAMBÉM VAI AO TREINO (AP220, relato OC-00050).
 *
 * A 0414 deixou a função de apoio fora da cópia para o treino, com a ideia de
 * que lá "não tem tranca para praticar". Mas é no treino que a pessoa cumpre a
 * missão da certificação — e na produção a função de apoio nasce FECHADA até
 * ela certificar. Resultado: quem recebia uma função de apoio não a tinha em
 * lugar nenhum onde pudesse praticar (a colaboradora do relato não via o
 * "Novo cliente" que a própria missão pedia).
 *
 * Agora vão ao treino as coberturas ATIVAS e as AGENDADAS: a agendada só vira
 * função na produção no dia em que começa (rotina do banco, que não avisa a
 * cópia), e treinar antes de começar é exatamente o ponto.
 *
 * Regra pura; quem grava é `espelho-treino.ts`.
 */

export type CoberturaDaProducao = {
  id: string;
  code: string | null;
  clinic_id: string;
  role: string;
  kind: string;
  starts_on: string;
  ends_on: string | null;
  reason_category: string;
  reason: string;
  hiring_forecast: string | null;
  status: string;
};

export type FuncaoPrincipal = { clinic_id: string; role: string };

/**
 * As coberturas que viram função de apoio no treino. Fica de fora: a que já
 * encerrou ou foi cancelada; a de unidade sem função principal da pessoa (o
 * banco recusa, NO_PRINCIPAL_ROLE); e a da MESMA função da principal naquela
 * unidade (a pessoa já a tem no treino).
 */
export function coberturasParaOTreino(
  coberturas: CoberturaDaProducao[],
  principais: FuncaoPrincipal[]
): CoberturaDaProducao[] {
  return coberturas.filter((c) => {
    if (c.status !== "ativa" && c.status !== "agendada") return false;
    const principalAqui = principais.filter((p) => p.clinic_id === c.clinic_id);
    if (principalAqui.length === 0) return false;
    return !principalAqui.some((p) => p.role === c.role);
  });
}

/**
 * Quando a função de apoio sai no treino: o começo do dia SEGUINTE ao último
 * dia da cobertura, no relógio brasileiro — o mesmo instante da produção
 * (`_coverage_end_instant`, 0414). Acúmulo fixo (sem fim) não sai.
 */
export function fimDaFuncaoDeApoio(endsOn: string | null): string | null {
  if (!endsOn) return null;
  const inicio = startOfDayInBrazil(endsOn);
  if (Number.isNaN(inicio.getTime())) throw new Error(`data ilegível: ${endsOn}`);
  return new Date(inicio.getTime() + 24 * 60 * 60 * 1000).toISOString();
}
