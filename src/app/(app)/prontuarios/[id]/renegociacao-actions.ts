"use server";

/**
 * 4017 (19.28) — as ações do termo de renegociação, na ficha:
 * enviar o termo pela ZapSign, confirmar as cobranças externas canceladas no
 * painel do Asaas, cancelar o acordo que ainda não vale e anexar o termo
 * assinado (a exceção: Gerente ou Admin Master).
 */
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { caminhoNaPasta, erroDoArquivo, extensaoDoTipo, type ArquivoAEnviar, type AutorizacaoDeEnvio } from "@/lib/envio-direto";
import { enviarTermoDeRenegociacao } from "@/lib/renegociacao/termo";
import { aplicarRenegociacaoAssinada } from "@/lib/asaas/renegociacao";

type Resultado = { ok: true } | { ok: false; error: string };

export async function enviarTermo(input: { clientId: string; renegotiationId: string }) {
  const session = await getSessionContext();
  const r = await enviarTermoDeRenegociacao(session, input.renegotiationId);
  revalidatePath(`/prontuarios/${input.clientId}`);
  return r;
}

export async function confirmarCobrancasExternas(input: { clientId: string; renegotiationId: string; chargeIds: string[] }): Promise<Resultado> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("renegotiation_confirm_external", { p_id: input.renegotiationId, p_charge_ids: input.chargeIds });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Só o Gerente da unidade ou o Admin Master confirma o cancelamento no painel do Asaas." };
    if (error.message.includes("NOT_PENDING")) return { ok: false, error: "Esta renegociação não está mais esperando." };
    console.error("renegotiation_confirm_external failed:", error.message);
    return { ok: false, error: "Não foi possível registrar a confirmação." };
  }
  revalidatePath(`/prontuarios/${input.clientId}`);
  return { ok: true };
}

export async function cancelarRenegociacaoPendente(input: { clientId: string; renegotiationId: string; motivo: string }): Promise<Resultado> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("renegotiation_cancel_pending", { p_id: input.renegotiationId, p_reason: input.motivo });
  if (error) {
    if (error.message.includes("REASON_REQUIRED")) return { ok: false, error: "Escreva o motivo." };
    if (error.message.includes("NOT_PENDING")) return { ok: false, error: "Esta renegociação não está mais esperando." };
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Quem cancela é quem negociou, o Gerente, o Financeiro da Franqueadora ou o Admin Master." };
    console.error("renegotiation_cancel_pending failed:", error.message);
    return { ok: false, error: "Não foi possível cancelar." };
  }
  // O termo na ZapSign é cancelado pela rotina (ou já, se der).
  const { rotinaDasRenegociacoes } = await import("@/lib/asaas/renegociacao");
  await rotinaDasRenegociacoes().catch(() => null);
  revalidatePath(`/prontuarios/${input.clientId}`);
  return { ok: true };
}

/** A renegociação que ainda espera assinatura, ou o motivo de não poder anexar. */
async function renegociacaoAguardando(supabase: Awaited<ReturnType<typeof createClient>>, id: string) {
  const { data: r } = await supabase.from("payment_renegotiations").select("clinic_id, status").eq("id", id).maybeSingle();
  if (!r) return { ok: false as const, error: "Renegociação não encontrada." };
  if (r.status !== "aguardando_assinatura") return { ok: false as const, error: "Esta renegociação não está aguardando assinatura." };
  return { ok: true as const, pasta: `${r.clinic_id}/${id}` };
}

/**
 * AP249: a autorização para o navegador mandar o termo direto à pasta privada.
 * Pedida com a sessão da pessoa: quem não pode gravar na pasta (só o Gerente
 * da unidade e o Admin Master podem) não recebe a autorização.
 */
export async function pedirEnvioDoTermoAssinado(input: { renegotiationId: string } & ArquivoAEnviar): Promise<AutorizacaoDeEnvio> {
  await getSessionContext();
  const erro = erroDoArquivo(input);
  if (erro) return { ok: false, error: erro };
  const supabase = await createClient();
  const r = await renegociacaoAguardando(supabase, input.renegotiationId);
  if (!r.ok) return r;
  const path = `${r.pasta}/${randomUUID()}.${extensaoDoTipo(input.tipo)}`;
  const { data, error } = await supabase.storage.from("renegociacoes").createSignedUploadUrl(path);
  if (error || !data?.token) {
    console.error("renegotiation upload url failed:", error?.message);
    return { ok: false, error: "Não foi possível preparar o envio. Só o Gerente da unidade ou o Admin Master anexa o termo assinado." };
  }
  return { ok: true, path, token: data.token };
}

/** A exceção (19.28.9, 2a): o termo impresso, assinado, anexado pelo Gerente ou pelo Admin Master. */
export async function anexarTermoAssinado(input: { clientId: string; renegotiationId: string; path: string }): Promise<Resultado & { cobrancas?: number }> {
  const session = await getSessionContext();
  const { clientId, renegotiationId, path } = input;
  const supabase = await createClient();
  const r = await renegociacaoAguardando(supabase, renegotiationId);
  if (!r.ok) return r;
  if (!caminhoNaPasta(path, r.pasta)) return { ok: false, error: "Anexe o termo assinado (PDF ou foto)." };
  const { error } = await supabase.rpc("renegotiation_attach_signed", { p_id: renegotiationId, p_path: path });
  if (error) {
    if (error.message.includes("EXTERNAL_NOT_CONFIRMED")) return { ok: false, error: "Há cobrança emitida fora do riSZon: confirme que cancelou no painel do Asaas antes." };
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Só o Gerente da unidade ou o Admin Master anexa o termo assinado." };
    if (error.message.includes("FILE_REQUIRED")) return { ok: false, error: "O arquivo não chegou. Escolha o termo de novo." };
    console.error("renegotiation_attach_signed failed:", error.message);
    return { ok: false, error: "Não foi possível anexar o termo." };
  }
  const a = await aplicarRenegociacaoAssinada(renegotiationId, "termo_anexado", session.userId);
  await logAudit({ action: "update", entityType: "payment_renegotiation", entityId: renegotiationId, details: { what: "termo_anexado" } });
  revalidatePath(`/prontuarios/${clientId}`);
  if (!a.ok) return { ok: false, error: a.error };
  return { ok: true, cobrancas: a.cobrancas };
}

/** Antes de enviar: quantos boletos serão cancelados na assinatura e as cobranças externas. */
export async function lerEnvioDoTermo(input: { renegotiationId: string }) {
  await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("renegotiation_send_check", { p_id: input.renegotiationId });
  if (error || !data) return { ok: false as const, error: "Não foi possível ler a renegociação." };
  return {
    ok: true as const,
    ...(data as {
      status: string;
      prazo: string | null;
      vencido: boolean;
      boletos_vivos: number;
      externas: { charge_id: string; seq: number; vencimento: string; valor: number; nota: string | null }[];
    }),
  };
}
