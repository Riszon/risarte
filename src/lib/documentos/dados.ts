import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Situacao, TipoDeValidade } from "./regras";

/**
 * LEITURAS DO MÓDULO DOCUMENTOS. Todas pela sessão da pessoa: o banco (5001)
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
  return { itens: (data ?? []) as ItemDoChecklist[], erro: Boolean(error) };
}

export type Poderes = {
  caracteristicas: boolean;
  pedirDispensa: boolean;
  aprovarDispensa: boolean;
  configurar: boolean;
};

/** O que a pessoa pode nesta unidade — perguntado ao banco (ele é quem decide). */
export async function poderesNaUnidade(clinicId: string | null): Promise<Poderes> {
  const supabase = await createClient();
  const pergunta = (cap: string, clinic: string | null) =>
    supabase.rpc("doc_can", { p_capability: cap, p_clinic_id: clinic }).then((r) => r.data === true);
  const [caracteristicas, pedirDispensa, aprovarDispensa, configurar] = await Promise.all([
    clinicId ? pergunta("acao.documentos.caracteristicas", clinicId) : Promise.resolve(false),
    clinicId ? pergunta("acao.documentos.pedir_dispensa", clinicId) : Promise.resolve(false),
    pergunta("acao.documentos.aprovar_dispensa", clinicId),
    pergunta("acao.documentos.configurar", null),
  ]);
  return { caracteristicas, pedirDispensa, aprovarDispensa, configurar };
}
