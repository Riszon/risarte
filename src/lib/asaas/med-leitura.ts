/**
 * 4034: lê o MED das cobranças que a pessoa vê (`charges_med_read`). Banco sem a
 * 4034, ou erro: devolve vazio, e as telas seguem como antes.
 */
import type { MedDaCobranca } from "@/lib/asaas/med";

type Cliente = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

export async function lerMedDasCobrancas(supabase: Cliente, ids: string[]): Promise<Map<string, MedDaCobranca>> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (!unicos.length) return new Map();
  const { data, error } = await supabase.rpc("charges_med_read", { p_charge_ids: unicos });
  if (error || !Array.isArray(data)) return new Map();
  return new Map((data as { charge_id: string; med: MedDaCobranca | null }[]).filter((x) => x.med).map((x) => [x.charge_id, x.med!]));
}
