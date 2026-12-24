import "server-only";

import type { SessionContext } from "@/lib/auth";
import type { UserRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fechaComEstasFuncoes } from "@/lib/venda-direta-quem-fecha";

/**
 * AP253 (4042, decisão do dono em 24/12/2026): a SDR lança, fecha e cancela a
 * venda direta nas unidades do ALCANCE dela. A função da SDR mora na
 * Franqueadora, então `rolesByClinic[unidade]` nunca a mostra: aqui ela entra
 * como função da unidade, pela mesma regra do banco (`providers_with_access`).
 * O banco confere de novo (`direct_sale_can_close`).
 */
export async function funcoesNaVendaDireta(session: SessionContext, clinicId: string | null | undefined): Promise<UserRole[]> {
  if (!clinicId) return [];
  const daUnidade = (session.rolesByClinic[clinicId] ?? []) as UserRole[];
  if (daUnidade.includes("sdr")) return daUnidade;
  if (!Object.values(session.rolesByClinic).some((r) => r.includes("sdr"))) return daUnidade;
  const supabase = await createClient();
  const { data } = await supabase.rpc("providers_with_access", { p_clinic_id: clinicId, p_role: "sdr" });
  const alcanca = ((data ?? []) as { user_id: string }[]).some((p) => p.user_id === session.userId);
  return alcanca ? [...daUnidade, "sdr"] : daUnidade;
}

/** Quem FECHA (e cancela) a venda direta desta unidade. */
export async function fechaVendaDireta(session: SessionContext, clinicId: string | null | undefined): Promise<boolean> {
  return session.isAdminMaster || fechaComEstasFuncoes(await funcoesNaVendaDireta(session, clinicId));
}
