"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { caminhoDoArquivo, mensagemDoBanco, recusaDoArquivo } from "@/lib/documentos/regras";
import { extraDoContrato, type DadosDoContrato } from "@/lib/documentos/franquia";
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
  /** Contrato (DOC6a): início, renovação, aviso prévio, aditivo e contraparte. O fim é a validade. */
  contrato?: DadosDoContrato | null;
}): Promise<Resultado<{ codigo: string | null }>> {
  await getSessionContext();
  if (!UUID.test(input.documentId)) return { ok: false, error: "Pedido inválido." };
  let extra: Record<string, string | number | boolean> = {};
  if (input.contrato) {
    const c = extraDoContrato(input.contrato, data(input.validade));
    if (!c.ok) return { ok: false, error: c.erro };
    extra = c.extra;
  }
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
    p_extra: extra,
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
  // AP231: há DUAS ligações entre doc_versions e doc_documents (document_id e
  // current_version_id). Sem o nome da ligação o banco recusa (PGRST201) — e a
  // recusa ignorada virava "Arquivo não encontrado" para todo arquivo.
  const { data: v, error: eLeitura } = await supabase
    .from("doc_versions")
    .select("id, file_path, document_id, doc_documents!doc_versions_document_id_fkey ( clinic_id )")
    .eq("id", versionId)
    .maybeSingle<{ id: string; file_path: string | null; document_id: string; doc_documents: { clinic_id: string } | null }>();
  if (eLeitura) {
    console.error("documentos: leitura da versão falhou:", eLeitura.code);
    return { ok: false, error: "Não foi possível abrir o arquivo agora. Tente de novo em instantes." };
  }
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

// ---------------------------------------------------------------------------
// DOC2 (5002): CONFERÊNCIA, PROTOCOLO DE RENOVAÇÃO E RESPONSÁVEL
// ---------------------------------------------------------------------------

/** Aceitar ou devolver uma versão (só os tipos de peso 5 passam por aqui). */
export async function conferirVersao(versionId: string, aceitar: boolean, nota: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(versionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_review_version", {
    p_version_id: versionId,
    p_accept: aceitar,
    p_note: texto(nota),
  });
  if (error) return erro(error, "Não foi possível registrar a conferência.");
  await logAudit({ action: "update", entityType: "doc_version", entityId: versionId });
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/**
 * Passo 1 do protocolo: autoriza o navegador a mandar o arquivo para a pasta
 * do documento. A regra de leitura do documento (RLS) diz se a pessoa o vê;
 * quem pode anexar o banco decide no passo 2.
 */
export async function prepararProtocolo(input: {
  documentId: string;
  arquivo: { tipo: string; tamanho: number };
}): Promise<Resultado<{ path: string; token: string }>> {
  await getSessionContext();
  if (!UUID.test(input.documentId)) return { ok: false, error: "Pedido inválido." };
  const recusa = recusaDoArquivo({ size: input.arquivo.tamanho, type: input.arquivo.tipo });
  if (recusa) return { ok: false, error: recusa };
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("doc_documents")
    .select("id, clinic_id")
    .eq("id", input.documentId)
    .maybeSingle<{ id: string; clinic_id: string }>();
  if (!doc) return { ok: false, error: "Documento não encontrado." };
  const path = caminhoDoArquivo(doc.clinic_id, doc.id, randomUUID(), input.arquivo.tipo);
  const { data: assinado, error } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !assinado?.token) {
    console.error("documentos: upload url (protocolo) failed:", error?.message);
    return { ok: false, error: "Não foi possível preparar o envio do arquivo. Tente de novo em instantes." };
  }
  return { ok: true, path, token: assinado.token };
}

/** Passo 2: com o arquivo na pasta, o banco registra o protocolo (para os avisos por até 90 dias). */
export async function registrarProtocolo(input: {
  documentId: string;
  path: string;
  nomeDoArquivo: string | null;
  tipoDoArquivo: string | null;
  tamanho: number | null;
  numero: string;
  orgao: string | null;
  dataDoPedido: string;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.documentId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("doc_attach_renewal", {
    p_document_id: input.documentId,
    p_number: texto(input.numero, 80),
    p_issuer: texto(input.orgao, 120),
    p_requested_on: data(input.dataDoPedido),
    p_file_path: input.path,
    p_file_name: texto(input.nomeDoArquivo, 200),
    p_file_mime: input.tipoDoArquivo,
    p_file_size: input.tamanho,
  });
  if (error || !id) return erro(error, "Não foi possível registrar o protocolo.");
  await logAudit({ action: "create", entityType: "doc_renewal", entityId: id as string });
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** O link temporário (5 minutos) do arquivo do protocolo. */
export async function abrirProtocolo(renewalId: string): Promise<Resultado<{ url: string }>> {
  await getSessionContext();
  if (!UUID.test(renewalId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("doc_renewals")
    .select("id, file_path, clinic_id")
    .eq("id", renewalId)
    .maybeSingle<{ id: string; file_path: string; clinic_id: string }>();
  if (!r?.file_path) return { ok: false, error: "Arquivo não encontrado." };
  const { data: link, error } = await supabase.storage.from(BUCKET).createSignedUrl(r.file_path, 300);
  if (error || !link?.signedUrl) return { ok: false, error: "Você não tem acesso a este arquivo." };
  await logAudit({ action: "view", entityType: "doc_renewal", entityId: r.id, clinicId: r.clinic_id });
  return { ok: true, url: link.signedUrl };
}

/** Define (ou tira, com `userId` nulo) a pessoa que recebe os avisos do item. */
export async function definirResponsavel(clinicId: string, typeId: string, userId: string | null): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(clinicId) || !UUID.test(typeId) || (userId !== null && !UUID.test(userId))) {
    return { ok: false, error: "Pedido inválido." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_set_assignee", {
    p_clinic_id: clinicId,
    p_type_id: typeId,
    p_user_id: userId,
  });
  if (error) return erro(error, "Não foi possível definir o responsável.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// DOC3 (5003): apurar a nota da rede e quem fiscaliza cada tipo
// ---------------------------------------------------------------------------

/** "Apurar agora" do painel da rede: o banco confere a permissão e o alcance. */
export async function apurarRede(): Promise<Resultado<{ unidades: number }>> {
  await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_network_snapshot_now");
  if (error) return erro(error, "Não foi possível apurar agora.");
  revalidatePath("/documentos/rede");
  return { ok: true, unidades: Number(data ?? 0) };
}

const ORGAOS_VALIDOS = new Set(["vigilancia", "cro", "bombeiros", "trabalho", "prefeitura"]);

/** Quem fiscaliza o tipo (o dossiê de fiscalização usa esta lista). */
export async function definirOrgaos(typeId: string, orgaos: string[]): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(typeId)) return { ok: false, error: "Pedido inválido." };
  const lista = [...new Set(orgaos.filter((o) => ORGAOS_VALIDOS.has(o)))];
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_set_inspected_by", { p_type_id: typeId, p_bodies: lista });
  if (error) return erro(error, "Não foi possível salvar quem fiscaliza.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// DOC5a (5007): documentos por pessoa
// ---------------------------------------------------------------------------

/**
 * Passo 1 do envio de um documento de PESSOA. O banco confere quem envia (a
 * própria pessoa, quando "Meus documentos" está liberado, ou quem cuida da
 * equipe) e garante o documento; a pasta é a da unidade da ficha.
 */
export async function prepararEnvioDaPessoa(input: {
  staffId: string;
  typeId: string;
  arquivo: { tipo: string; tamanho: number } | null;
}): Promise<Resultado<{ documentId: string; path: string | null; token: string | null }>> {
  await getSessionContext();
  if (!UUID.test(input.staffId) || !UUID.test(input.typeId)) return { ok: false, error: "Pedido inválido." };
  if (input.arquivo) {
    const recusa = recusaDoArquivo({ size: input.arquivo.tamanho, type: input.arquivo.tipo });
    if (recusa) return { ok: false, error: recusa };
  }

  const supabase = await createClient();
  const { data: documentId, error } = await supabase.rpc("doc_person_prepare_upload", {
    p_staff_id: input.staffId,
    p_type_id: input.typeId,
  });
  if (error || !documentId) return erro(error, "Não foi possível preparar o envio.");
  if (!input.arquivo) return { ok: true, documentId: documentId as string, path: null, token: null };

  // A unidade da pasta vem do documento (lido com a sessão da pessoa).
  const { data: doc } = await supabase
    .from("doc_documents")
    .select("clinic_id")
    .eq("id", documentId as string)
    .maybeSingle<{ clinic_id: string }>();
  if (!doc?.clinic_id) return { ok: false, error: "Não foi possível preparar o envio do arquivo." };

  const path = caminhoDoArquivo(doc.clinic_id, documentId as string, randomUUID(), input.arquivo.tipo);
  const { data: assinado, error: e2 } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (e2 || !assinado?.token) {
    console.error("documentos: upload url failed:", e2?.message);
    return { ok: false, error: "Não foi possível preparar o envio do arquivo. Tente de novo em instantes." };
  }
  return { ok: true, documentId: documentId as string, path, token: assinado.token };
}

const CATEGORIAS_VALIDAS = new Set(["dentista", "tsb", "asb", "outro"]);
const VINCULOS_VALIDOS = new Set(["clt", "pj", "freelancer", "intern", "other"]);

/** A categoria profissional corrigida à mão; `null` volta à sugerida pela função. */
export async function definirCategoria(staffId: string, categoria: string | null): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(staffId) || (categoria !== null && !CATEGORIAS_VALIDAS.has(categoria))) {
    return { ok: false, error: "Pedido inválido." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_person_set_category", { p_staff_id: staffId, p_category: categoria });
  if (error) return erro(error, "Não foi possível salvar a categoria.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** Liga ou desliga um documento "só quando informado" para a pessoa. */
export async function ligarDocumentoDaPessoa(staffId: string, typeId: string, ligado: boolean): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(staffId) || !UUID.test(typeId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_person_set_item", { p_staff_id: staffId, p_type_id: typeId, p_active: ligado });
  if (error) return erro(error, "Não foi possível salvar.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** "Vale para quem" de um tipo de pessoa (H2). Lista vazia = todos. */
export async function salvarPublicoDoTipo(input: {
  typeId: string;
  categorias: string[];
  vinculos: string[];
  soQuandoInformado: boolean;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.typeId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_set_type_audience", {
    p_type_id: input.typeId,
    p_categories: [...new Set(input.categorias.filter((c) => CATEGORIAS_VALIDAS.has(c)))],
    p_contracts: [...new Set(input.vinculos.filter((v) => VINCULOS_VALIDOS.has(v)))],
    p_on_demand: input.soQuandoInformado,
  });
  if (error) return erro(error, "Não foi possível salvar para quem o tipo vale.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** A data de entrada na nota (H9) e a liberação de "Meus documentos" (D2). */
export async function salvarConfiguracaoDePessoas(contaDesde: string | null, liberarMeus: boolean): Promise<Resultado> {
  await getSessionContext();
  if (contaDesde !== null && !DATA.test(contaDesde)) return { ok: false, error: "Data inválida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_save_people_settings", {
    p_count_from: contaDesde,
    p_self_service: liberarMeus,
  });
  if (error) return erro(error, "Não foi possível salvar a configuração.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// EQUIPAMENTOS (DOC5b, 5008). Quem decide é o banco (`doc_equipment_*`).
// ---------------------------------------------------------------------------
const TIPOS_DE_EQUIPAMENTO_VALIDOS = new Set([
  "autoclave", "incubadora", "raio_x_intraoral", "raio_x_extraoral", "avental", "compressor", "outro",
]);

/** Passo 1 do envio de um laudo: o banco garante o documento do equipamento. */
export async function prepararEnvioDoEquipamento(input: {
  equipmentId: string;
  typeId: string;
  arquivo: { tipo: string; tamanho: number } | null;
}): Promise<Resultado<{ documentId: string; path: string | null; token: string | null }>> {
  await getSessionContext();
  if (!UUID.test(input.equipmentId) || !UUID.test(input.typeId)) return { ok: false, error: "Pedido inválido." };
  if (input.arquivo) {
    const recusa = recusaDoArquivo({ size: input.arquivo.tamanho, type: input.arquivo.tipo });
    if (recusa) return { ok: false, error: recusa };
  }

  const supabase = await createClient();
  const { data: documentId, error } = await supabase.rpc("doc_equipment_prepare_upload", {
    p_equipment_id: input.equipmentId,
    p_type_id: input.typeId,
  });
  if (error || !documentId) return erro(error, "Não foi possível preparar o envio.");
  if (!input.arquivo) return { ok: true, documentId: documentId as string, path: null, token: null };

  // A unidade da pasta é a do documento (a do equipamento hoje).
  const { data: doc } = await supabase
    .from("doc_documents")
    .select("clinic_id")
    .eq("id", documentId as string)
    .maybeSingle<{ clinic_id: string }>();
  if (!doc?.clinic_id) return { ok: false, error: "Não foi possível preparar o envio do arquivo." };

  const path = caminhoDoArquivo(doc.clinic_id, documentId as string, randomUUID(), input.arquivo.tipo);
  const { data: assinado, error: e2 } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (e2 || !assinado?.token) {
    console.error("documentos: upload url failed:", e2?.message);
    return { ok: false, error: "Não foi possível preparar o envio do arquivo. Tente de novo em instantes." };
  }
  return { ok: true, documentId: documentId as string, path, token: assinado.token };
}

export type EquipamentoParaSalvar = {
  kind: string;
  name: string;
  brand: string;
  model: string;
  serial: string;
  anvisa: string;
  room: string;
  fixedAssetId: string | null;
};

/** Cadastra (id nulo) ou altera um equipamento. */
export async function salvarEquipamento(
  id: string | null,
  clinicId: string,
  e: EquipamentoParaSalvar,
): Promise<Resultado<{ codigo: string | null }>> {
  await getSessionContext();
  if ((id !== null && !UUID.test(id)) || !UUID.test(clinicId)) return { ok: false, error: "Pedido inválido." };
  if (!TIPOS_DE_EQUIPAMENTO_VALIDOS.has(e.kind)) return { ok: false, error: "Escolha o que é o equipamento na lista." };
  if (e.fixedAssetId !== null && !UUID.test(e.fixedAssetId)) return { ok: false, error: "Bem inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_equipment_save", {
    p_id: id,
    p_clinic_id: clinicId,
    p_kind: e.kind,
    p_name: texto(e.name, 120),
    p_brand: texto(e.brand, 80),
    p_model: texto(e.model, 80),
    p_serial: texto(e.serial, 80),
    p_anvisa: texto(e.anvisa, 40),
    p_room: texto(e.room, 80),
    p_fixed_asset_id: e.fixedAssetId,
  });
  if (error || !data) return erro(error, "Não foi possível salvar o equipamento.");
  const { data: eq } = await supabase.from("doc_equipment").select("code").eq("id", data as string).maybeSingle<{ code: string }>();
  await logAudit({ action: id ? "update" : "create", entityType: "doc_equipment", entityId: data as string, clinicId });
  revalidatePath("/documentos", "layout");
  return { ok: true, codigo: eq?.code ?? null };
}

/** Dá baixa (nunca apaga) ou desfaz a baixa. */
export async function baixarEquipamento(id: string, data: string | null, motivo: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(id) || (data !== null && !DATA.test(data))) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_equipment_retire", { p_id: id, p_on: data, p_reason: texto(motivo) });
  if (error) return erro(error, "Não foi possível dar baixa no equipamento.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

export async function desfazerBaixaDoEquipamento(id: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(id)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_equipment_reactivate", { p_id: id });
  if (error) return erro(error, "Não foi possível desfazer a baixa.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** Muda o equipamento de unidade, com os laudos (I6). */
export async function mudarEquipamentoDeUnidade(id: string, paraClinicId: string, motivo: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(id) || !UUID.test(paraClinicId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_equipment_move", { p_id: id, p_to_clinic_id: paraClinicId, p_reason: texto(motivo) });
  if (error) return erro(error, "Não foi possível mudar o equipamento de unidade.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** "Vale para qual equipamento" de um tipo (vazio = todo equipamento). */
export async function salvarEquipamentosDoTipo(typeId: string, kinds: string[]): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(typeId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_set_type_equipment", {
    p_type_id: typeId,
    p_kinds: [...new Set(kinds.filter((k) => TIPOS_DE_EQUIPAMENTO_VALIDOS.has(k)))],
  });
  if (error) return erro(error, "Não foi possível salvar para qual equipamento o tipo vale.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** A data em que os equipamentos passam a contar na nota (I4). */
export async function salvarConfiguracaoDeEquipamentos(contaDesde: string | null): Promise<Resultado> {
  await getSessionContext();
  if (contaDesde !== null && !DATA.test(contaDesde)) return { ok: false, error: "Data inválida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_save_equipment_settings", { p_count_from: contaDesde });
  if (error) return erro(error, "Não foi possível salvar a configuração.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// FRANQUIA E CONTRATOS (DOC6a, 5009)
// ---------------------------------------------------------------------------

/** Envio de um documento do franqueado: na unidade ligada, ou na franqueadora. */
export async function prepararEnvioDoFranqueado(input: {
  franchiseId: string;
  typeId: string;
  arquivo: { tipo: string; tamanho: number } | null;
}): Promise<Resultado<{ documentId: string; path: string | null; token: string | null }>> {
  await getSessionContext();
  if (!UUID.test(input.franchiseId) || !UUID.test(input.typeId)) return { ok: false, error: "Pedido inválido." };
  if (input.arquivo) {
    const recusa = recusaDoArquivo({ size: input.arquivo.tamanho, type: input.arquivo.tipo });
    if (recusa) return { ok: false, error: recusa };
  }
  const supabase = await createClient();
  const { data: documentId, error } = await supabase.rpc("doc_franchise_prepare_upload", {
    p_id: input.franchiseId,
    p_type_id: input.typeId,
  });
  if (error || !documentId) return erro(error, "Não foi possível preparar o envio.");
  if (!input.arquivo) return { ok: true, documentId: documentId as string, path: null, token: null };

  const { data: doc } = await supabase
    .from("doc_documents")
    .select("clinic_id")
    .eq("id", documentId as string)
    .maybeSingle<{ clinic_id: string }>();
  if (!doc?.clinic_id) return { ok: false, error: "Não foi possível preparar o envio do arquivo." };
  const path = caminhoDoArquivo(doc.clinic_id, documentId as string, randomUUID(), input.arquivo.tipo);
  const { data: assinado, error: e2 } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (e2 || !assinado?.token) {
    console.error("documentos: upload url failed:", e2?.message);
    return { ok: false, error: "Não foi possível preparar o envio do arquivo. Tente de novo em instantes." };
  }
  return { ok: true, documentId: documentId as string, path, token: assinado.token };
}

/** Encerrar ou rescindir a versão em vigor de um contrato (J7). */
export async function encerrarContrato(
  documentId: string,
  tipo: "encerrado" | "rescindido",
  dataDoFim: string,
  motivo: string,
): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(documentId) || !DATA.test(dataDoFim) || !["encerrado", "rescindido"].includes(tipo)) {
    return { ok: false, error: "Pedido inválido." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_contract_close", {
    p_document_id: documentId,
    p_kind: tipo,
    p_on: dataDoFim,
    p_reason: texto(motivo),
  });
  if (error) return erro(error, "Não foi possível encerrar o contrato.");
  await logAudit({ action: "update", entityType: "doc_contract", entityId: documentId, details: { encerramento: tipo } });
  revalidatePath("/documentos", "layout");
  return { ok: true };
}

/** A data de início da contagem dos documentos do franqueado (J11). */
export async function salvarConfiguracaoDaFranquia(dataDeInicio: string | null): Promise<Resultado> {
  await getSessionContext();
  if (dataDeInicio !== null && !DATA.test(dataDeInicio)) return { ok: false, error: "Data inválida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_save_franchise_settings", { p_count_from: dataDeInicio });
  if (error) return erro(error, "Não foi possível salvar a data.");
  revalidatePath("/documentos", "layout");
  return { ok: true };
}
