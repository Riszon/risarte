/**
 * 0451 — o motivo do cancelamento da venda direta é obrigatório.
 * A mesma régua na tela, no servidor e no banco
 * (`cancel_direct_sale_with_reason`: REASON_REQUIRED abaixo de 5 letras).
 */
export const MOTIVO_MINIMO = 5;

export function motivoDoCancelamentoVale(motivo: string | null | undefined): boolean {
  return (motivo ?? "").trim().length >= MOTIVO_MINIMO;
}
