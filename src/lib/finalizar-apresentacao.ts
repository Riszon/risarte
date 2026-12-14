import type { CommercialColumn } from "@/lib/commercial";

/**
 * FINALIZAR A APRESENTAÇÃO COMERCIAL (AP206, correção de 14/12/2026).
 *
 * Decisão do dono: o cliente sai de "Em atendimento" quando a apresentação
 * TERMINA, não só quando ele aceita o plano (ele pode demorar a aceitar, e o
 * lugar precisa ficar livre). E finalizar exige SEMPRE o resumo preenchido:
 * "deixar para depois é fácil ninguém preencher mais o resumo".
 *
 * Finalizar = o cartão do funil vai para "Apresentados"; o banco conclui o
 * atendimento (`commercial_set_stage`, 0293) e recusa sem resumo (gatilho da
 * 0445, `SUMMARY_REQUIRED`). Esta é a regra da tela, pura e com teste.
 */

export const ROTULO_FINALIZAR = "Finalizar apresentação";

export const SEM_RESUMO =
  "Escreva o resumo da apresentação antes de finalizar. Ele é obrigatório e vai no contrato do cliente.";

export const SEM_RESUMO_NO_QUADRO =
  "Falta o resumo da apresentação. Abra o cliente, escreva o resumo na aba Apresentação e finalize por lá.";

/** O resumo conta? Espaço em branco não é resumo (mesma régua do banco). */
export function resumoPreenchido(resumo: string | null | undefined): boolean {
  return (resumo ?? "").trim() !== "";
}

/** O botão aparece enquanto a apresentação está acontecendo, para quem edita. */
export function podeFinalizarApresentacao(coluna: CommercialColumn, podeEditar: boolean): boolean {
  return podeEditar && coluna === "acontecendo_agora";
}

/** Traduz a recusa do banco ao finalizar. Nulo = não é uma recusa conhecida. */
export function recusaDaFinalizacao(erro: string, ondeEsta: "cockpit" | "quadro" = "cockpit"): string | null {
  if (erro.includes("SUMMARY_REQUIRED")) return ondeEsta === "quadro" ? SEM_RESUMO_NO_QUADRO : SEM_RESUMO;
  if (erro.includes("NOT_CALLER"))
    return "Quem chamou o cliente é quem finaliza a apresentação. Peça a quem iniciou, ou ao Admin.";
  return null;
}
