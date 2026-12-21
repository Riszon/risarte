"use server";

import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { USER_ROLES, type UserRole } from "@/lib/roles";
import {
  camposDesconhecidosDoModelo,
  problemasDosCamposDoEnvio,
  type CampoDoEnvio,
  type PublicoDoModelo,
} from "@/lib/documentos/modelos";
import { mensagemDoBanco } from "@/lib/documentos/regras";
import type { TemplateBody } from "@/lib/signatures/types";
import { corpoValido } from "@/lib/signatures/variables";
import { createClient } from "@/lib/supabase/server";

/**
 * AÇÕES DOS MODELOS DE CONTRATO (DOC6b1, 5010). Quem decide é o banco: cada
 * ação chama uma função `doc_model_*` com a sessão da pessoa. Aqui só se
 * confere a forma do pedido e o campo `{{…}}` que ninguém sabe preencher.
 */

type Resultado = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function erro(e: { message?: string } | null, padrao: string): { ok: false; error: string } {
  const t = mensagemDoBanco(e?.message);
  if (!t) console.error("documentos/modelos:", e?.message);
  return { ok: false, error: t ?? padrao };
}

function revalidar() {
  revalidatePath("/documentos/modelos", "layout");
}

function limparCorpo(body: TemplateBody): TemplateBody {
  return {
    preamble: body.preamble.slice(0, 20000),
    sections: body.sections
      .slice(0, 80)
      .map((s) => ({ title: s.title.trim().slice(0, 300), body: s.body.slice(0, 30000) })),
    closing: body.closing.slice(0, 5000),
  };
}

export async function salvarRascunhoDoModelo(input: {
  templateId: string;
  publico: PublicoDoModelo;
  body: TemplateBody;
  camposDoEnvio: CampoDoEnvio[];
  nota: string;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.templateId) || !corpoValido(input.body) || !["franchisee", "partner"].includes(input.publico)) {
    return { ok: false, error: "Pedido inválido." };
  }
  const campos = (input.camposDoEnvio ?? []).map((c) => ({ key: String(c.key).trim(), label: String(c.label).trim().slice(0, 120) }));
  const problemas = problemasDosCamposDoEnvio(campos, input.publico);
  if (problemas.length) return { ok: false, error: problemas[0] };
  const body = limparCorpo(input.body);
  const desconhecidos = camposDesconhecidosDoModelo(body, input.publico, campos);
  if (desconhecidos.length) {
    return {
      ok: false,
      error: `O sistema não sabe preencher ${desconhecidos.map((c) => `{{${c}}}`).join(", ")}. Use um campo da lista ou crie um campo do envio.`,
    };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_model_save_draft", {
    p_template_id: input.templateId,
    p_body: body,
    p_send_fields: campos,
    p_change_note: (input.nota ?? "").trim().slice(0, 500) || null,
  });
  if (error || !data) return erro(error, "Não foi possível salvar o rascunho.");
  await logAudit({ action: "update", entityType: "doc_model", entityId: data as string });
  revalidar();
  return { ok: true };
}

export async function mandarModeloParaAprovacao(versionId: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(versionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_model_submit", { p_version_id: versionId });
  if (error) return erro(error, "Não foi possível mandar para aprovação.");
  await logAudit({ action: "update", entityType: "doc_model", entityId: versionId, details: { para_aprovacao: true } });
  revalidar();
  return { ok: true };
}

export async function descartarRascunhoDoModelo(versionId: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(versionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_model_discard", { p_version_id: versionId });
  if (error) return erro(error, "Não foi possível descartar o rascunho.");
  await logAudit({ action: "update", entityType: "doc_model", entityId: versionId, details: { descartada: true } });
  revalidar();
  return { ok: true };
}

export async function decidirVersaoDoModelo(input: {
  versionId: string;
  aprovar: boolean;
  orientacao: string;
  exigeNovaAssinatura: boolean;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.versionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_model_approve", {
    p_version_id: input.versionId,
    p_ok: input.aprovar,
    p_note: (input.orientacao ?? "").trim().slice(0, 2000) || null,
    p_requires_resign: input.exigeNovaAssinatura,
  });
  if (error) return erro(error, input.aprovar ? "Não foi possível aprovar." : "Não foi possível devolver.");
  await logAudit({
    action: "update",
    entityType: "doc_model",
    entityId: input.versionId,
    details: { decisao: input.aprovar ? "publicada" : "devolvida", nova_assinatura: input.exigeNovaAssinatura },
  });
  revalidar();
  return { ok: true };
}

export async function salvarRegrasDoModelo(input: {
  templateId: string;
  autenticacao: "simple" | "strong";
  testemunhas: number;
  quemAssina: "role" | "sender" | "none";
  papel: string | null;
  ativo: boolean;
}): Promise<Resultado> {
  await getSessionContext();
  const papel = input.papel && (USER_ROLES as readonly string[]).includes(input.papel) ? (input.papel as UserRole) : null;
  if (!UUID.test(input.templateId) || !["simple", "strong"].includes(input.autenticacao) || !["role", "sender", "none"].includes(input.quemAssina)) {
    return { ok: false, error: "Pedido inválido." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_model_save_rules", {
    p_template_id: input.templateId,
    p_auth_level: input.autenticacao,
    p_witness_count: Math.max(0, Math.min(2, Math.trunc(input.testemunhas))),
    p_risarte_signer_mode: input.quemAssina,
    p_risarte_signer_role: input.quemAssina === "role" ? papel : null,
    p_is_active: input.ativo,
  });
  if (error) return erro(error, "Não foi possível salvar as regras.");
  await logAudit({ action: "update", entityType: "doc_model", entityId: input.templateId, details: { regras: true } });
  revalidar();
  return { ok: true };
}
