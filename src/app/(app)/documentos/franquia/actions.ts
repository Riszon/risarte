"use server";

import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { recusaDos10Dias } from "@/lib/documentos/franquia";
import { mensagemDoBanco } from "@/lib/documentos/regras";
import { createClient } from "@/lib/supabase/server";

/**
 * AÇÕES DA FRANQUIA (DOC6a, 5009). Quem decide é o banco: cada ação chama uma
 * função `doc_franchise_*` / `doc_implantation_*` com a sessão da pessoa. A
 * trava dos 10 dias (`COF_10_DAYS:data`) volta com a data mais cedo permitida.
 */

type Resultado<T = undefined> = ({ ok: true } & (T extends undefined ? object : T)) | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const data = (v: unknown) => (typeof v === "string" && DATA.test(v) ? v : null);
const texto = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

function erro(e: { message?: string } | null, padrao: string): { ok: false; error: string } {
  const texto10 = recusaDos10Dias(e?.message, formatIsoDateBr);
  if (texto10) return { ok: false, error: texto10 };
  const t = mensagemDoBanco(e?.message);
  if (!t) console.error("documentos/franquia:", e?.message);
  return { ok: false, error: t ?? padrao };
}

function revalidar() {
  revalidatePath("/documentos", "layout");
}

export async function salvarFranqueado(input: {
  id: string | null;
  franqueadoraId: string;
  tipo: "pessoa" | "empresa";
  nome: string;
  documento: string;
  email: string;
  telefone: string;
  cidade: string;
}): Promise<Resultado<{ codigo: string | null }>> {
  await getSessionContext();
  if ((input.id && !UUID.test(input.id)) || !UUID.test(input.franqueadoraId) || !["pessoa", "empresa"].includes(input.tipo)) {
    return { ok: false, error: "Pedido inválido." };
  }
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("doc_franchise_save", {
    p_id: input.id,
    p_franchisor_clinic_id: input.franqueadoraId,
    p_party_kind: input.tipo,
    p_name: texto(input.nome, 160),
    p_document: texto(input.documento, 30),
    p_email: texto(input.email, 160),
    p_phone: texto(input.telefone, 30),
    p_intended_city: texto(input.cidade, 120),
  });
  if (error || !id) return erro(error, "Não foi possível salvar o franqueado.");
  await logAudit({ action: input.id ? "update" : "create", entityType: "doc_franchise", entityId: id as string });
  const { data: linha } = await supabase.rpc("doc_franchise_list");
  const codigo = ((linha ?? []) as { id: string; code: string }[]).find((l) => l.id === id)?.code ?? null;
  revalidar();
  return { ok: true, codigo };
}

export async function registrarDatasDaFranquia(input: {
  id: string;
  entregaDaCof: string | null;
  meioDaEntrega: string | null;
  preContrato: string | null;
  contrato: string | null;
  primeiroPagamento: string | null;
}): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.id)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_franchise_set_dates", {
    p_id: input.id,
    p_cof_delivered_on: data(input.entregaDaCof),
    p_cof_means: texto(input.meioDaEntrega, 120),
    p_precontract_signed_on: data(input.preContrato),
    p_contract_signed_on: data(input.contrato),
    p_first_payment_on: data(input.primeiroPagamento),
  });
  if (error) return erro(error, "Não foi possível registrar as datas.");
  await logAudit({ action: "update", entityType: "doc_franchise", entityId: input.id, details: { datas: true } });
  revalidar();
  return { ok: true };
}

export async function marcarAnteriorAoSistema(id: string, motivo: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(id)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_franchise_mark_legacy", { p_id: id, p_note: texto(motivo) });
  if (error) return erro(error, "Não foi possível marcar como anterior ao sistema.");
  await logAudit({ action: "update", entityType: "doc_franchise", entityId: id, details: { anterior_ao_sistema: true } });
  revalidar();
  return { ok: true };
}

export async function ligarFranqueadoAUnidade(id: string, clinicId: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(id) || !UUID.test(clinicId)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_franchise_link_unit", { p_id: id, p_clinic_id: clinicId });
  if (error) return erro(error, "Não foi possível ligar à unidade.");
  await logAudit({ action: "update", entityType: "doc_franchise", entityId: id, clinicId, details: { ligado: true } });
  revalidar();
  return { ok: true };
}

export async function encerrarFranqueado(
  id: string,
  tipo: "desistiu" | "rescindido" | "encerrado",
  dataDoFim: string,
  motivo: string,
): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(id) || !DATA.test(dataDoFim) || !["desistiu", "rescindido", "encerrado"].includes(tipo)) {
    return { ok: false, error: "Pedido inválido." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_franchise_close", { p_id: id, p_kind: tipo, p_on: dataDoFim, p_reason: texto(motivo) });
  if (error) return erro(error, "Não foi possível encerrar.");
  await logAudit({ action: "update", entityType: "doc_franchise", entityId: id, details: { encerrado: tipo } });
  revalidar();
  return { ok: true };
}

export async function marcarEtapaDaImplantacao(clinicId: string, etapa: number, motivo: string): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(clinicId) || !Number.isInteger(etapa) || etapa < 1 || etapa > 7) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_implantation_mark", { p_clinic_id: clinicId, p_step: etapa, p_reason: texto(motivo) });
  if (error) return erro(error, "Não foi possível dar a etapa como pronta.");
  await logAudit({ action: "update", entityType: "doc_implantation", entityId: clinicId, clinicId, details: { etapa } });
  revalidar();
  return { ok: true };
}

export async function desmarcarEtapaDaImplantacao(clinicId: string, etapa: number): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(clinicId) || !Number.isInteger(etapa) || etapa < 1 || etapa > 7) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_implantation_unmark", { p_clinic_id: clinicId, p_step: etapa });
  if (error) return erro(error, "Não foi possível desfazer.");
  await logAudit({ action: "update", entityType: "doc_implantation", entityId: clinicId, clinicId, details: { etapa, desfeito: true } });
  revalidar();
  return { ok: true };
}

/** A qualificação do franqueado (DOC6b1, 5010, K4): o que o contrato pede de cada parte. */
export async function salvarQualificacao(input: { id: string; dados: Record<string, string> }): Promise<Resultado> {
  await getSessionContext();
  if (!UUID.test(input.id) || !input.dados || typeof input.dados !== "object") return { ok: false, error: "Pedido inválido." };
  const CAMPOS = [
    "nationality", "marital_status", "profession", "rg", "address_zip", "address_street", "address_number",
    "address_complement", "address_district", "address_city", "address_state", "legal_name", "rep_name", "rep_cpf", "rep_role",
  ];
  const dados: Record<string, string | null> = {};
  for (const c of CAMPOS) dados[c] = texto(input.dados[c], 200);
  const supabase = await createClient();
  const { error } = await supabase.rpc("doc_franchise_save_qualification", { p_id: input.id, p_data: dados });
  if (error) return erro(error, "Não foi possível salvar a qualificação.");
  await logAudit({ action: "update", entityType: "doc_franchise", entityId: input.id, details: { qualificacao: true } });
  revalidar();
  return { ok: true };
}
