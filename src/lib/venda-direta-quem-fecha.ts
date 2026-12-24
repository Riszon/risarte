import type { UserRole } from "@/lib/roles";

/** Quem fecha a venda direta (espelho de `direct_sale_can_close`, 4042). */
export const FUNCOES_QUE_FECHAM: readonly UserRole[] = ["receptionist", "unit_manager", "sdr"];

export const fechaComEstasFuncoes = (funcoes: readonly UserRole[]) => funcoes.some((f) => FUNCOES_QUE_FECHAM.includes(f));
