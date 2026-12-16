import "server-only";
import { createClient } from "@/lib/supabase/server";
import { normalizarSituacao, type Situacao, type TipoDeValidade } from "./regras";

/**
 * LEITURAS DO MÓDULO DOCUMENTOS. Todas pela sessão da pessoa: o banco (5001, 5002)
 * recorta o que ela vê pela matriz de permissões e pelo sigilo.
 */

export type Unidade = { id: string; name: string; type: "franchisor" | "franchise_unit"; state: string | null; city: string | null };

export type ItemDoChecklist = {
  type_id: string;
  type_code: string;
  type_name: string;
  category_id: string;
  category_name: string;
  root_category_id: string;
  root_category_name: string;
  root_position: number;
  is_clinical: boolean;
  family: string;
  criticality: 1 | 3 | 5;
  secrecy: string;
  validity_kind: TipoDeValidade;
  validity_days: number | null;
  is_proposal: boolean;
  requires_characteristic: string | null;
  characteristic_value: boolean | null;
  situacao: Situacao;
  motivo: string | null;
  document_id: string | null;
  document_code: string | null;
  version_no: number | null;
  issued_on: string | null;
  valid_until: string | null;
  waiver_id: string | null;
  waiver_status: "pedido" | "aprovado" | null;
  can_send: boolean;
  // DOC2 (5002). Opcionais: antes da migração o banco não os devolve.
  alert_days?: number[] | null;
  days_left?: number | null;
  review_version_id?: string | null;
  review_version_no?: number | null;
  review_state?: "em_conferencia" | "devolvida" | null;
  review_note?: string | null;
  renewal_id?: string | null;
  renewal_number?: string | null;
  renewal_requested_on?: string | null;
  renewal_expires_on?: string | null;
  assignee_id?: string | null;
  assignee_name?: string | null;
};

export async function unidadesVisiveis(): Promise<{ unidades: Unidade[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_visible_clinics");
  if (error) console.error("documentos: unidades:", error.message);
  return { unidades: (data ?? []) as Unidade[], erro: Boolean(error) };
}

/** A unidade pedida no endereço, se a pessoa a vê; senão a ativa; senão a 1ª. */
export function escolherUnidade(unidades: Unidade[], pedida: string | undefined, ativa: string | null | undefined): Unidade | null {
  return (
    unidades.find((u) => u.id === pedida) ??
    unidades.find((u) => u.id === ativa) ??
    unidades[0] ??
    null
  );
}

export async function checklist(clinicId: string): Promise<{ itens: ItemDoChecklist[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_checklist", { p_clinic_id: clinicId });
  if (error) console.error("documentos: checklist:", error.message);
  const itens = ((data ?? []) as (ItemDoChecklist & { situacao: string })[]).map((i) => ({
    ...i,
    situacao: normalizarSituacao(i.situacao),
  }));
  return { itens, erro: Boolean(error) };
}

export type VersaoParaConferir = {
  version_id: string;
  version_no: number;
  document_id: string;
  document_code: string;
  clinic_id: string;
  clinic_name: string;
  type_code: string;
  type_name: string;
  issued_on: string | null;
  valid_until: string | null;
  number: string | null;
  issuer: string | null;
  change_note: string | null;
  has_file: boolean;
  sent_by: string | null;
  sent_by_name: string | null;
  sent_at: string;
};

/** A fila "Para conferir" (5002): o banco recorta pelas unidades em que a pessoa confere. */
export async function filaDeConferencia(): Promise<{ itens: VersaoParaConferir[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_review_queue");
  if (error) console.error("documentos: fila de conferência:", error.message);
  return { itens: (data ?? []) as VersaoParaConferir[], erro: Boolean(error) };
}

export type Vencimento = {
  clinic_id: string;
  clinic_name: string;
  type_id: string;
  type_code: string;
  type_name: string;
  root_category_name: string;
  criticality: 1 | 3 | 5;
  situacao: Situacao;
  document_code: string | null;
  valid_until: string | null;
  days_left: number | null;
  renewal_expires_on: string | null;
  assignee_name: string | null;
};

/** O calendário (5002): os documentos com validade nos próximos meses e os vencidos. */
export async function vencimentos(clinicId: string | null, meses = 12): Promise<{ itens: Vencimento[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_upcoming", { p_clinic_id: clinicId, p_months: meses });
  if (error) console.error("documentos: vencimentos:", error.message);
  const itens = ((data ?? []) as (Vencimento & { situacao: string })[]).map((i) => ({
    ...i,
    situacao: normalizarSituacao(i.situacao),
  }));
  return { itens, erro: Boolean(error) };
}

export type Candidato = { user_id: string; full_name: string };

/** Quem pode ser responsável por um item nesta unidade (tem função nela e vê o módulo). */
export async function candidatosAResponsavel(clinicId: string): Promise<Candidato[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_assignee_candidates", { p_clinic_id: clinicId });
  if (error) console.error("documentos: candidatos:", error.message);
  return (data ?? []) as Candidato[];
}

export type Poderes = {
  caracteristicas: boolean;
  pedirDispensa: boolean;
  aprovarDispensa: boolean;
  configurar: boolean;
  conferir: boolean;
};

/** O que a pessoa pode nesta unidade — perguntado ao banco (ele é quem decide). */
export async function poderesNaUnidade(clinicId: string | null): Promise<Poderes> {
  const supabase = await createClient();
  const pergunta = (cap: string, clinic: string | null) =>
    supabase.rpc("doc_can", { p_capability: cap, p_clinic_id: clinic }).then((r) => r.data === true);
  const [caracteristicas, pedirDispensa, aprovarDispensa, configurar, conferir] = await Promise.all([
    clinicId ? pergunta("acao.documentos.caracteristicas", clinicId) : Promise.resolve(false),
    clinicId ? pergunta("acao.documentos.pedir_dispensa", clinicId) : Promise.resolve(false),
    pergunta("acao.documentos.aprovar_dispensa", clinicId),
    pergunta("acao.documentos.configurar", null),
    pergunta("acao.documentos.conferir", null),
  ]);
  return { caracteristicas, pedirDispensa, aprovarDispensa, configurar, conferir };
}
