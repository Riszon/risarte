"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { caminhoDoNormativo, mensagemDoNormativo, normalizarSigla } from "@/lib/documentos/normativos";
import { recusaDoArquivo } from "@/lib/documentos/regras";
import { USER_ROLES, type UserRole } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * AÇÕES DOS NORMATIVOS (DOC4a, 5004). Quem decide é o BANCO: cada ação chama
 * uma função `doc_norm_*` com a sessão da pessoa, e a função confere a
 * permissão (escrever ou aprovar), o público e a regra "quem escreveu não
 * aprova". Aqui só se prepara o pedido e se traduz a resposta.
 */

type Resultado<T = undefined> = ({ ok: true } & (T extends undefined ? object : T)) | { ok: false; error: string };

const BUCKET = "documentos";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function erro(e: { message?: string } | null, padrao: string): { ok: false; error: string } {
  const texto = mensagemDoNormativo(e?.message);
  if (!texto) console.error("normativos:", e?.message);
  return { ok: false, error: texto ?? padrao };
}

const texto = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

function atualizar(codigo?: string | null) {
  revalidatePath("/documentos/normativos");
  revalidatePath("/documentos/leitura");
  if (codigo) revalidatePath(`/documentos/normativos/${codigo}`);
}

export async function criarNormativo(input: { typeId: string; titulo: string; sigla: string }): Promise<Resultado<{ codigo: string }>> {
  await getSessionContext();
  if (!UUID.test(input.typeId)) return { ok: false, error: "Escolha o tipo." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_norm_create", {
    p_type_id: input.typeId,
    p_title: texto(input.titulo, 160) ?? "",
    p_sigla: normalizarSigla(input.sigla ?? ""),
  });
  if (error || !data) return erro(error, "Não foi possível criar o documento.");
  await logAudit({ action: "create", entityType: "doc_norm", entityId: data as string });
  atualizar();
  return { ok: true, codigo: data as string };
}

export async function salvarRascunho(input: {
  codigo: string;
  revisionId: string;
  titulo: string;
  texto: string;
  nota: string;
  exigeLeitura: boolean;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  if ((input.texto ?? "").length > 100_000) return { ok: false, error: "O texto passa de 100 mil letras. Divida o documento." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_save_draft", {
    p_revision_id: input.revisionId,
    p_title: texto(input.titulo, 160) ?? "",
    p_body: input.texto ?? "",
    p_change_note: texto(input.nota, 500),
    p_requires_reading: input.exigeLeitura,
  });
  if (error) return erro(error, "Não foi possível salvar.");
  atualizar(input.codigo);
  return { ok: true };
}

/** Passo 1 do anexo: o banco confere o rascunho; o servidor devolve a autorização da pasta. */
export async function prepararAnexo(input: {
  normId: string;
  revisionId: string;
  arquivo: { tipo: string; tamanho: number };
}): Promise<Resultado<{ path: string; token: string }>> {
  await getSessionContext();
  if (!UUID.test(input.normId) || !UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  const recusa = recusaDoArquivo({ size: input.arquivo.tamanho, type: input.arquivo.tipo });
  if (recusa) return { ok: false, error: recusa };

  const supabase = await createClient();
  // A RLS só mostra o rascunho a quem escreve ou aprova: é a guarda do passo 1.
  const { data: rev } = await supabase
    .from("doc_norm_revisions")
    .select("id, norm_id, status")
    .eq("id", input.revisionId)
    .maybeSingle<{ id: string; norm_id: string; status: string }>();
  if (!rev || rev.norm_id !== input.normId) return { ok: false, error: "Revisão não encontrada." };
  if (rev.status !== "rascunho") return { ok: false, error: "Só o rascunho recebe arquivo." };

  const path = caminhoDoNormativo(input.normId, randomUUID(), input.arquivo.tipo);
  const { data: assinado, error } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !assinado?.token) {
    console.error("normativos: upload url failed:", error?.message);
    return { ok: false, error: "Não foi possível preparar o envio do arquivo. Tente de novo em instantes." };
  }
  return { ok: true, path, token: assinado.token };
}

/** Passo 2: com o arquivo na pasta, o banco registra no rascunho. `path` nulo tira o arquivo. */
export async function registrarAnexo(input: {
  codigo: string;
  revisionId: string;
  path: string | null;
  nome: string | null;
  tipo: string | null;
  tamanho: number | null;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_set_file", {
    p_revision_id: input.revisionId,
    p_path: input.path,
    p_name: texto(input.nome, 200),
    p_mime: input.tipo,
    p_size: input.tamanho,
  });
  if (error) return erro(error, "Não foi possível registrar o arquivo.");
  atualizar(input.codigo);
  return { ok: true };
}

export type LugarEnviado =
  | { level: "rede" }
  | { level: "estado"; state: string }
  | { level: "municipio"; state: string; city: string }
  | { level: "unidade"; clinic_id: string };

export async function salvarPublico(input: {
  codigo: string;
  normId: string;
  funcoes: string[];
  lugares: LugarEnviado[];
  paraPacientes: boolean;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.normId)) return { ok: false, error: "Pedido inválido." };
  const funcoes = input.funcoes.filter((r): r is UserRole => (USER_ROLES as readonly string[]).includes(r));
  const lugares = input.lugares
    .map((l) => {
      if (l.level === "rede") return { level: "rede" };
      if (l.level === "estado" && /^[A-Za-z]{2}$/.test(l.state)) return { level: "estado", state: l.state.toUpperCase() };
      if (l.level === "municipio" && /^[A-Za-z]{2}$/.test(l.state) && texto(l.city, 80))
        return { level: "municipio", state: l.state.toUpperCase(), city: texto(l.city, 80) };
      if (l.level === "unidade" && UUID.test(l.clinic_id)) return { level: "unidade", clinic_id: l.clinic_id };
      return null;
    })
    .filter(Boolean);
  if (lugares.length === 0) return { ok: false, error: "Escolha pelo menos um lugar (a rede, um estado, um município ou uma unidade)." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_set_audience", {
    p_norm_id: input.normId,
    p_roles: funcoes,
    p_units: lugares,
    p_for_patients: input.paraPacientes,
  });
  if (error) return erro(error, "Não foi possível salvar o público.");
  atualizar(input.codigo);
  return { ok: true };
}

export async function enviarNormativo(input: { codigo: string; revisionId: string; revisorId: string | null }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  if (input.revisorId && !UUID.test(input.revisorId)) return { ok: false, error: "Escolha o revisor de novo." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_submit", {
    p_revision_id: input.revisionId,
    p_reviewer: input.revisorId,
  });
  if (error) return erro(error, "Não foi possível enviar.");
  atualizar(input.codigo);
  return { ok: true };
}

export async function revisarNormativo(input: { codigo: string; revisionId: string; aprovado: boolean; nota: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_review", {
    p_revision_id: input.revisionId,
    p_ok: input.aprovado,
    p_note: texto(input.nota, 1000),
  });
  if (error) return erro(error, "Não foi possível registrar a revisão.");
  atualizar(input.codigo);
  return { ok: true };
}

export async function aprovarNormativo(input: { codigo: string; revisionId: string; aprovado: boolean; nota: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_approve", {
    p_revision_id: input.revisionId,
    p_ok: input.aprovado,
    p_note: texto(input.nota, 1000),
  });
  if (error) return erro(error, input.aprovado ? "Não foi possível aprovar." : "Não foi possível devolver.");
  await logAudit({ action: "update", entityType: "doc_norm_revision", entityId: input.revisionId, details: { aprovado: input.aprovado } });
  atualizar(input.codigo);
  return { ok: true };
}

export async function novaRevisao(input: { codigo: string; normId: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.normId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_new_revision", { p_norm_id: input.normId });
  if (error) return erro(error, "Não foi possível abrir a revisão nova.");
  atualizar(input.codigo);
  return { ok: true };
}

export async function descartarRascunho(input: { codigo: string; revisionId: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_discard_draft", { p_revision_id: input.revisionId });
  if (error) return erro(error, "Não foi possível descartar o rascunho.");
  atualizar(input.codigo);
  return { ok: true };
}

export async function revisadoSemMudancas(input: { codigo: string; normId: string; nota: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.normId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_confirm_review", { p_norm_id: input.normId, p_note: texto(input.nota, 500) });
  if (error) return erro(error, "Não foi possível registrar a revisão.");
  atualizar(input.codigo);
  return { ok: true };
}

export async function retirarNormativo(input: { codigo: string; normId: string; motivo: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.normId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_retire", { p_norm_id: input.normId, p_reason: texto(input.motivo, 500) ?? "" });
  if (error) return erro(error, "Não foi possível retirar o documento.");
  await logAudit({ action: "update", entityType: "doc_norm", entityId: input.normId, details: { retirado: true } });
  atualizar(input.codigo);
  return { ok: true };
}

/**
 * "Li e entendi" (decisão 10), com a resposta da pergunta de verificação
 * quando há (G7, 5006). Resposta errada não é erro: o banco registra a
 * tentativa e devolve `certa: false`; a tela pede para reler.
 */
export async function confirmarLeitura(input: {
  codigo: string;
  revisionId: string;
  resposta?: number | null;
}): Promise<Resultado<{ certa: boolean; em: string | null; tentativas: number | null }>> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  const resposta = Number.isInteger(input.resposta) ? (input.resposta as number) : null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_norm_confirm_reading", {
    p_revision_id: input.revisionId,
    p_answer: resposta,
  });
  if (error || !data) return erro(error, "Não foi possível registrar a leitura.");
  const r = data as { ok: boolean; read_at?: string | null; attempts?: number | null };
  if (r.ok) {
    revalidatePath("/documentos/leitura");
    revalidatePath(`/documentos/leitura/${input.codigo}`);
    revalidatePath("/");
  }
  return { ok: true, certa: r.ok, em: r.read_at ?? null, tentativas: r.attempts ?? null };
}

/** A pergunta de verificação do rascunho (G7). Pergunta vazia tira a pergunta. */
export async function salvarPergunta(input: {
  codigo: string;
  revisionId: string;
  pergunta: string;
  opcoes: string[];
  certa: number | null;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.revisionId)) return { ok: false, error: "Pedido inválido." };
  const opcoes = (Array.isArray(input.opcoes) ? input.opcoes : []).slice(0, 6).map((o) => String(o ?? "").slice(0, 300));
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_set_question", {
    p_revision_id: input.revisionId,
    p_question: texto(input.pergunta, 500),
    p_options: opcoes,
    p_answer: Number.isInteger(input.certa) ? input.certa : null,
  });
  if (error) return erro(error, "Não foi possível salvar a pergunta.");
  atualizar(input.codigo);
  return { ok: true };
}

function atualizarUnidade() {
  revalidatePath("/documentos/normativos/unidade");
  revalidatePath("/documentos");
  revalidatePath("/documentos/painel");
}

/** "Adoto este documento na unidade" (G4). O banco confere a permissão na unidade. */
export async function adotarNormativo(input: { normId: string; clinicId: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.normId) || !UUID.test(input.clinicId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_adopt", { p_norm_id: input.normId, p_clinic_id: input.clinicId });
  if (error) return erro(error, "Não foi possível registrar a adoção.");
  await logAudit({ action: "update", entityType: "doc_norm", entityId: input.normId, details: { adotado: true } });
  atualizarUnidade();
  return { ok: true };
}

/** A seção "Na unidade" (G4). Texto vazio tira a seção. */
export async function salvarComplemento(input: { normId: string; clinicId: string; texto: string }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.normId) || !UUID.test(input.clinicId)) return { ok: false, error: "Pedido inválido." };
  if ((input.texto ?? "").length > 5000) return { ok: false, error: "O complemento passa de 5 mil letras." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_norm_set_unit_note", {
    p_norm_id: input.normId,
    p_clinic_id: input.clinicId,
    p_text: input.texto ?? "",
  });
  if (error) return erro(error, "Não foi possível salvar o complemento.");
  await logAudit({ action: "update", entityType: "doc_norm", entityId: input.normId, details: { complemento: true } });
  atualizarUnidade();
  revalidatePath("/documentos/leitura");
  return { ok: true };
}

/** O link temporário (5 minutos) do anexo. O banco decide quem pode abrir. */
export async function abrirAnexoDoNormativo(revisionId: string): Promise<Resultado<{ url: string }>> {
  await getSessionContext();
  if (!UUID.test(revisionId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("doc_norm_file_path", { p_revision_id: revisionId });
  if (error || !path) return { ok: false, error: "Você não tem acesso a este arquivo." };
  const { data: link, error: e2 } = await createAdminClient().storage.from(BUCKET).createSignedUrl(path as string, 300);
  if (e2 || !link?.signedUrl) return { ok: false, error: "Não foi possível abrir o arquivo agora." };
  await logAudit({ action: "view", entityType: "doc_norm_revision", entityId: revisionId });
  return { ok: true, url: link.signedUrl };
}
