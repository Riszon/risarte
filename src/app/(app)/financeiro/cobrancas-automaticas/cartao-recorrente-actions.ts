"use server";

/**
 * 4040 (ASA4B, o cartão recorrente; spec 29.2 itens 2 e 7): a chave "Cartão
 * recorrente a partir de…" da unidade, o item "Tokenização liberada" (Admin
 * Master) e a confirmação "Cancelei a cobrança recorrente fora do riSZon".
 */
import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type EstadoDoCartao = {
  account_id: string | null;
  tokenization: boolean;
  tokenization_at: string | null;
  fees_from: string | null;
  card_from: string | null;
  outside: number;
};
export type ContratoPorFora = {
  membership_id: string;
  holder_name: string;
  plan_name: string;
  monthly_cents: number;
  billing_day: number | null;
  status: string;
};

const NAO_PODE = "Só o Gerente da unidade ou o Admin Master mexe no cartão recorrente.";

export async function lerCartaoRecorrente(clinicId: string) {
  const session = await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("card_switch_state", { p_clinic_id: clinicId });
  if (error) return { ok: false as const, error: error.message.includes("NOT_ALLOWED") ? NAO_PODE : "Não foi possível ler." };
  const estado = ((data ?? []) as EstadoDoCartao[])[0] ?? null;
  const { data: lista } = await supabase.rpc("ppr_card_outside_list", { p_clinic_id: clinicId });
  return { ok: true as const, estado, porFora: (lista ?? []) as ContratoPorFora[], adminMaster: session.isAdminMaster };
}

export async function marcarTokenizacao(accountId: string, liberada: boolean) {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("gateway_declare_tokenization", { p_account_id: accountId, p_on: liberada });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) return { ok: false as const, error: "Só o Admin Master marca a tokenização." };
    console.error("gateway_declare_tokenization failed:", error.message);
    return { ok: false as const, error: "Não foi possível salvar." };
  }
  revalidatePath("/financeiro/cobrancas-automaticas");
  return { ok: true as const };
}

export async function ligarCartaoRecorrente(clinicId: string, aPartirDe: string | null) {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("card_switch_set", { p_clinic_id: clinicId, p_from: aPartirDe });
  if (error) {
    const m = error.message;
    if (m.includes("TOKENIZATION_NOT_DECLARED")) return { ok: false as const, error: "Falta a \"Tokenização liberada\": o Admin Master marca quando o Asaas liberar a conta." };
    if (m.includes("FEES_OFF")) return { ok: false as const, error: "Ligue antes as Mensalidades pelo Asaas desta unidade." };
    if (m.includes("DATE_IN_PAST")) return { ok: false as const, error: "A data não pode ser no passado." };
    if (m.includes("NOT_ALLOWED")) return { ok: false as const, error: NAO_PODE };
    console.error("card_switch_set failed:", m);
    return { ok: false as const, error: "Não foi possível salvar." };
  }
  revalidatePath("/financeiro/cobrancas-automaticas");
  return { ok: true as const };
}

export async function confirmarCanceladoPorFora(ids: string[]) {
  await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ppr_card_confirm_outside", { p_membership_ids: ids });
  if (error) {
    if (error.message.includes("CARD_SWITCH_OFF")) return { ok: false as const, error: "Ligue antes o cartão recorrente da unidade." };
    if (error.message.includes("NOT_ALLOWED")) return { ok: false as const, error: NAO_PODE };
    console.error("ppr_card_confirm_outside failed:", error.message);
    return { ok: false as const, error: "Não foi possível salvar." };
  }
  revalidatePath("/financeiro/cobrancas-automaticas");
  return { ok: true as const, n: Number(data ?? 0) };
}
