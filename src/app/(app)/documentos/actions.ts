"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { caminhoDoArquivo, mensagemDoBanco, recusaDoArquivo } from "@/lib/documentos/regras";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * AÇÕES DO MÓDULO DOCUMENTOS (DOC1). Quem decide é o BANCO (5001): cada ação
 * chama uma função `doc_*` com a sessão da pessoa, e a função confere a
 * permissão pela matriz. Aqui só se prepara o pedido e se traduz a resposta.
 */

type Resultado<T = undefined> = ({ ok: true } & (T extends undefined ? object : T)) | { ok: false; error: string };

const BUCKET = "documentos";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

function erro(e: { message?: string } | null, padrao: string): { ok: false; error: string } {
  const texto = mensagemDoBanco(e?.message);
  if (!texto) console.error("documentos:", e?.message);
  return { ok: false, error: texto ?? padrao };
}

const data = (v: unknown) => (typeof v === "string" && DATA.test(v) ? v : null);
const texto = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/**
 * Passo 1 do envio: o banco garante o documento (o código nasce aqui) e o
 * servidor devolve a autorização para o navegador mandar o arquivo direto à
 * pasta — ele não passa por aqui (a ação aceita no máximo 1 MB; o arquivo
 * pode ter 20).
 */
export async function prepararEnvio(input: {
  clinicId: string;
  typeId: string;
  arquivo: { tipo: string; tamanho: number } | null;
}): Promise<Resultado<{ documentId: string; path: string | null; token: string | null }>> {
  await getSessionContext();
  if (!UUID.test(input.clinicId) || !UUID.test(input.typeId)) return { ok: false, error: "Pedido inválido." };
  if (input.arquivo) {
    const recusa = recusaDoArquivo({ size: input.arquivo.tamanho, type: input.arquivo.tipo });
    if (recusa) return { ok: false, error: recusa };
  }

  const supabase = await createClient();
  const { data: documentId, error } = await supabase.rpc("doc_prepare_upload", {
    p_clinic_id: input.clinicId,
    p_type_id: input.typeId,
  });
  if (error || !documentId) return erro(error, "Não foi possível preparar o envio.");

  if (!input.arquivo) return { ok: true, documentId: documentId as string, path: null, token: null };

  const path = caminhoDoArquivo(input.clinicId, documentId as string, randomUUID(), input.arquivo.tipo);
  const { data: assinado, error: e2 } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (e2 || !assinado?.token) {
    console.error("documentos: upload url failed:", e2?.message);
    return { ok: false, error: "Não foi possível preparar o envio do arquivo. Tente de novo em instantes." };
  }
  return { ok: true, documentId: documentId as string, path, token: assinado.token };
}

/** Passo 2: com o arquivo já na pasta, o banco registra a versão. */
export async function registrarVersao(input: {
  documentId: string;
  path: string | null;
  nomeDoArquivo: string | null;
  tipoDoArquivo: string | null;
  tamanho: number | null;
  texto: string | null;
  emissao: string | null;
  validade: string | null;
  numero: string | null;
  orgao: string | null;
  nota: string | null;
}): Promise<Resultado<{ codigo: string | null }>> {
  await getSessionContext();
  if (!UUID.test(input.documentId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { data: versao, error } = await supabase.rpc("doc_register_version", {
    p_document_id: input.documentId,
    p_file_path: input.path,
    p_file_name: texto(input.nomeDoArquivo, 200),
    p_file_mime: input.tipoDoArquivo,
    p_file_size: input.tamanho,
    p_body_text: texto(input.texto, 20000),
    p_issued_on: data(input.emissao),
    p_valid_until: data(input.validade),
    p_number: texto(input.numero, 80),
    p_issuer: texto(input.orgao, 120),
    p_extra: {},
    p_change_note: texto(input.nota),
  });
  if (error || !versao) return erro(error, "Não foi possível registrar a versão.");

  const { data: doc } = await supabase.from("doc_documents").select("code, clinic_id").eq("id", input.documentId).maybeSingle();
  await logAudit({
    action: "create",
    entityType: "doc_version",
    entityId: versao as string,
    clinicId: doc?.clinic_id ?? undefined,
  });
  revalidatePath("/documentos", "layout");
  return { ok: true, codigo: doc?.code ?? null };
}

/** O link temporário (5 minutos) para abrir um arquivo. A RLS da pasta decide. */
export async function abrirArquivo(versionId: string): Promise<Resultado<{ url: string }>> {
  await getSessionContext();
  if (!UUID.test(versionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { data: v } = await supabase
    .from("doc_versions")
    .select("id, file_path, document_id, doc_documents ( clinic_id )")
    .eq("id", versionId)
    .maybeSingle<{ id: string; file_path: string | null; document_id: string; doc_documents: { clinic_id: string } | null }>();
  if (!v?.file_path) return { ok: false, error: "Arquivo não encontrado." };
  const { data: link, error } = await supabase.storage.from(BUCKET).createSignedUrl(v.file_path, 300);
  if (error || !link?.signedUrl) return { ok: false, error: "Você não tem acesso a este arquivo." };
  await logAudit({
    action: "view",
    entityType: "doc_version",
    entityId: v.id,
    clinicId: v.doc_documents?.clinic_id,
  });
  return { ok: true, url: link.signedUrl };
}

// ---------------------------------------------------------------------------
// "NÃO SE APLICA"
// ---------------------------------------------------------------------------

export async function pedirDispensa(clinicId: string, typeId: string, motivo: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(clinicId) || !UUID.test(typeId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_request_waiver", {
    p_clinic_id: clinicId,
    p_type_id: typeId,
    p_reason: motivo,
  });
  if (error) return erro(error, "Não foi possível registrar o pedido.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

export async function decidirDispensa(waiverId: string, aprovar: boolean, nota: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(waiverId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_decide_waiver", {
    p_waiver_id: waiverId,
    p_approve: aprovar,
    p_note: nota,
  });
  if (error) return erro(error, "Não foi possível registrar a decisão.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

export async function desfazerDispensa(waiverId: string, motivo: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(waiverId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_revoke_waiver", { p_waiver_id: waiverId, p_reason: motivo });
  if (error) return erro(error, "Não foi possível desfazer.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// CARACTERÍSTICAS DA UNIDADE
// ---------------------------------------------------------------------------

export async function responderCaracteristica(clinicId: string, chave: string, valor: boolean | null): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(clinicId) || !/^[a-z][a-z0-9_]{1,40}$/.test(chave)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_set_characteristic", {
    p_clinic_id: clinicId,
    p_key: chave,
    p_value: valor,
  });
  if (error) return erro(error, "Não foi possível salvar a resposta.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// CONFIGURAR (franqueadora)
// ---------------------------------------------------------------------------

export type TipoParaSalvar = {
  code: string;
  name: string;
  category_id: string;
  family: string;
  owner_kind: string;
  validity_kind: string;
  validity_days: number | null;
  validity_note: string | null;
  alert_days: number[];
  criticality: number;
  requires_file: boolean;
  secrecy: string;
  legal_basis: string | null;
  how_to: string | null;
  certainty: string | null;
  requires_characteristic: string | null;
  active: boolean;
};

export async function salvarTipo(id: string | null, tipo: TipoParaSalvar): Promise<Resultado<{ id: string }>> {
  await getSessionContext();
  if (id && !UUID.test(id)) return { ok: false, error: "Pedido inválido." };
  if (!tipo.name?.trim()) return { ok: false, error: "Dê um nome ao tipo." };
  if (!id && !/^[A-Z]{2,5}-[0-9]{2,4}$/.test(tipo.code?.trim().toUpperCase() ?? "")) {
    return { ok: false, error: "O código segue o padrão LETRAS-NÚMERO, como SAN-22." };
  }
  if (tipo.validity_kind === "prazo_padrao" && !tipo.validity_days) {
    return { ok: false, error: "Prazo padrão precisa do número de dias." };
  }
  const supabase = await createClient();
  const { data: novoId, error } = await supabase.rpc("doc_save_type", {
    p_id: id,
    p_payload: { ...tipo, code: tipo.code?.trim().toUpperCase(), is_proposal: false },
  });
  if (error || !novoId) return erro(error, "Não foi possível salvar o tipo.");
  revalidatePath("/documentos", "layout");
  return { ok: true, id: novoId as string };
}

export async function salvarRegra(input: {
  typeId: string;
  nivel: "rede" | "estado" | "municipio" | "unidade";
  estado: string | null;
  cidade: string | null;
  clinicId: string | null;
  vale: boolean;
  dias: number | null;
  nota: string | null;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.typeId)) return { ok: false, error: "Pedido inválido." };
  if (input.nivel === "estado" && !/^[A-Za-z]{2}$/.test(input.estado ?? "")) return { ok: false, error: "Informe a UF (duas letras)." };
  if (input.nivel === "municipio" && (!input.cidade?.trim() || !/^[A-Za-z]{2}$/.test(input.estado ?? ""))) {
    return { ok: false, error: "Informe a cidade e a UF." };
  }
  if (input.nivel === "unidade" && !UUID.test(input.clinicId ?? "")) return { ok: false, error: "Escolha a unidade." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_save_type_rule", {
    p_type_id: input.typeId,
    p_level: input.nivel,
    p_state: input.nivel === "estado" || input.nivel === "municipio" ? input.estado : null,
    p_city: input.nivel === "municipio" ? input.cidade : null,
    p_clinic_id: input.nivel === "unidade" ? input.clinicId : null,
    p_applies: input.vale,
    p_validity_days: input.dias,
    p_note: input.nota,
  });
  if (error) return erro(error, "Não foi possível salvar a regra.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

export async function apagarRegra(ruleId: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(ruleId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_delete_type_rule", { p_rule_id: ruleId });
  if (error) return erro(error, "Não foi possível apagar a regra.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

export async function salvarSubcategoria(id: string | null, mae: string | null, nome: string, ativa: boolean): Promise<Resultado> {
  await getSessionContext();
  if (!nome.trim()) return { ok: false, error: "Dê um nome à subcategoria." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_save_category", {
    p_id: id,
    p_parent_id: mae,
    p_name: nome,
    p_active: ativa,
  });
  if (error) return erro(error, "Não foi possível salvar a subcategoria.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}
