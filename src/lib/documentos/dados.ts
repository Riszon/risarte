import "server-only";
import { createClient } from "@/lib/supabase/server";
import { normalizarSituacao, type Situacao, type TipoDeValidade } from "./regras";
import type { CartaoDaPessoa, ConfiguracaoDePessoas, ContagemPorTipo, ItemDaPessoa, PessoaDaEquipe } from "./pessoas";
import { lerNota, type ItemDoDossie, type Nota, type Orgao, type Ponto, type UnidadeNoPainel } from "./nota";
import {
  lerNumeros,
  situacaoDoEquipamento,
  type CartaoDoEquipamento,
  type ContagemDeEquipamento,
  type EquipamentoDaLista,
  type ItemDoEquipamento,
  type LeituraDaSerie,
  type MudancaDeUnidade,
  type NumerosDaUnidade,
} from "./equipamentos";
import { corpoValido } from "@/lib/signatures/variables";
import {
  lerCamposDoEnvio,
  lerQualificacao,
  type ModeloDaLista,
  type Qualificacao,
  type VersaoDoModelo,
} from "./modelos";
import {
  etapaDoFranqueado,
  situacaoDoContrato,
  type CartaoDoFranqueado,
  type ContratoDaBiblioteca,
  type FranqueadoDaLista,
  type ItemDoFranqueado,
  type LinhaDaImplantacao,
} from "./franquia";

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
  // DOC5a (5007): documento de pessoa. Antes da migração o banco não os devolve.
  staff_code?: string | null;
  staff_name?: string | null;
  // DOC5b (5008): laudo de equipamento.
  equipment_code?: string | null;
  equipment_name?: string | null;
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
  painelRede: boolean;
};

/** O que a pessoa pode nesta unidade — perguntado ao banco (ele é quem decide). */
export async function poderesNaUnidade(clinicId: string | null): Promise<Poderes> {
  const supabase = await createClient();
  const pergunta = (cap: string, clinic: string | null) =>
    supabase.rpc("doc_can", { p_capability: cap, p_clinic_id: clinic }).then((r) => r.data === true);
  const [caracteristicas, pedirDispensa, aprovarDispensa, configurar, conferir, painelRede] = await Promise.all([
    clinicId ? pergunta("acao.documentos.caracteristicas", clinicId) : Promise.resolve(false),
    clinicId ? pergunta("acao.documentos.pedir_dispensa", clinicId) : Promise.resolve(false),
    pergunta("acao.documentos.aprovar_dispensa", clinicId),
    pergunta("acao.documentos.configurar", null),
    pergunta("acao.documentos.conferir", null),
    pergunta("acao.documentos.painel_rede", null),
  ]);
  return { caracteristicas, pedirDispensa, aprovarDispensa, configurar, conferir, painelRede };
}

// ---------------------------------------------------------------------------
// DOC3 (5003): a nota, os painéis e o dossiê. A CONTA é do banco
// (`_doc_score_of`); aqui só se lê.
// ---------------------------------------------------------------------------

/** A nota de AGORA de uma unidade (conta ao vivo, só ela). */
export async function notaAgora(clinicId: string): Promise<{ nota: Nota | null; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_score_now", { p_clinic_id: clinicId });
  if (error) console.error("documentos: nota:", error.message);
  const linha = Array.isArray(data) ? data[0] : data;
  return { nota: lerNota(linha as Record<string, unknown> | null), erro: Boolean(error) };
}

/** A evolução de uma unidade, das fotografias diárias. */
export async function historicoDaUnidade(clinicId: string, dias = 365): Promise<{ pontos: Ponto[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_score_history", { p_clinic_id: clinicId, p_days: dias });
  if (error) console.error("documentos: evolução:", error.message);
  const pontos = ((data ?? []) as { day: string; score: number | string | null }[]).map((p) => ({
    day: p.day,
    score: p.score === null ? null : Number(p.score),
  }));
  return { pontos, erro: Boolean(error) };
}

/** As unidades do alcance do painel da rede, cada uma com a fotografia mais recente. */
export async function painelDaRede(): Promise<{ unidades: UnidadeNoPainel[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_network_panel");
  if (error) console.error("documentos: painel da rede:", error.message);
  const unidades = ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    clinic_id: r.clinic_id as string,
    clinic_name: r.clinic_name as string,
    clinic_type: r.clinic_type as string,
    state: (r.state as string) ?? null,
    city: (r.city as string) ?? null,
    day: (r.day as string) ?? null,
    computed_at: (r.computed_at as string) ?? null,
    nota: r.day ? lerNota(r) : null,
  }));
  return { unidades, erro: Boolean(error) };
}

export type PontoDaRede = { day: string; avg_score: number | null; verdes: number; amarelas: number; vermelhas: number };

export async function historicoDaRede(ids: string[] | null, dias = 365): Promise<{ pontos: PontoDaRede[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_network_history", { p_clinic_ids: ids, p_days: dias });
  if (error) console.error("documentos: evolução da rede:", error.message);
  const pontos = ((data ?? []) as Record<string, unknown>[]).map((p) => ({
    day: p.day as string,
    avg_score: p.avg_score === null ? null : Number(p.avg_score),
    verdes: Number(p.verdes ?? 0),
    amarelas: Number(p.amarelas ?? 0),
    vermelhas: Number(p.vermelhas ?? 0),
  }));
  return { pontos, erro: Boolean(error) };
}

export type AdesaoDoTipo = {
  type_id: string;
  type_code: string;
  type_name: string;
  root_category_name: string | null;
  criticality: number;
  units: number;
  units_ok: number;
  score: number | null;
};

export async function adesaoPorTipo(ids: string[] | null): Promise<{ tipos: AdesaoDoTipo[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_network_adherence", { p_clinic_ids: ids });
  if (error) console.error("documentos: adesão:", error.message);
  const tipos = ((data ?? []) as Record<string, unknown>[]).map((t) => ({
    type_id: t.type_id as string,
    type_code: t.type_code as string,
    type_name: t.type_name as string,
    root_category_name: (t.root_category_name as string) ?? null,
    criticality: Number(t.criticality),
    units: Number(t.units),
    units_ok: Number(t.units_ok),
    score: t.score === null ? null : Number(t.score),
  }));
  return { tipos, erro: Boolean(error) };
}

export type VencimentoDaRede = { month: string; type_id: string; type_code: string; type_name: string; units: number };

export async function vencimentosDaRede(ids: string[] | null, meses = 12): Promise<{ itens: VencimentoDaRede[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_network_upcoming", { p_clinic_ids: ids, p_months: meses });
  if (error) console.error("documentos: vencimentos da rede:", error.message);
  const itens = ((data ?? []) as Record<string, unknown>[]).map((v) => ({
    month: v.month as string,
    type_id: v.type_id as string,
    type_code: v.type_code as string,
    type_name: v.type_name as string,
    units: Number(v.units),
  }));
  return { itens, erro: Boolean(error) };
}

export type Regularizacao = {
  fila: number;
  fila_mais_antiga_dias: number | null;
  conferencia_media_dias: number | null;
  conferidas: number;
  regularizacao_media_dias: number | null;
  regularizadas_depois: number;
  renovadas_antes: number;
};

export async function estatisticasDaConferencia(ids: string[] | null): Promise<{ dados: Regularizacao | null; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_regularization_stats", { p_clinic_ids: ids });
  if (error) console.error("documentos: regularização:", error.message);
  if (!data) return { dados: null, erro: Boolean(error) };
  const d = data as Record<string, unknown>;
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    dados: {
      fila: Number(d.fila ?? 0),
      fila_mais_antiga_dias: n(d.fila_mais_antiga_dias),
      conferencia_media_dias: n(d.conferencia_media_dias),
      conferidas: Number(d.conferidas ?? 0),
      regularizacao_media_dias: n(d.regularizacao_media_dias),
      regularizadas_depois: Number(d.regularizadas_depois ?? 0),
      renovadas_antes: Number(d.renovadas_antes ?? 0),
    },
    erro: Boolean(error),
  };
}

/** O índice do dossiê (5003): o banco recorta pelo sigilo e nunca devolve o nível pessoal. */
export async function itensDoDossie(clinicId: string, orgao: Orgao): Promise<{ itens: ItemDoDossie[]; erro: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_dossier_items", { p_clinic_id: clinicId, p_body: orgao });
  if (error) console.error("documentos: dossiê:", error.message);
  const itens = ((data ?? []) as (ItemDoDossie & { situacao: string })[]).map((i) => ({
    ...i,
    situacao: normalizarSituacao(i.situacao),
    file_size: i.file_size === null ? null : Number(i.file_size),
    renewal_file_size: i.renewal_file_size === null ? null : Number(i.renewal_file_size),
  }));
  return { itens, erro: Boolean(error) };
}

// ---------------------------------------------------------------------------
// DOCUMENTOS POR PESSOA (DOC5a, 5007)
// ---------------------------------------------------------------------------
// Antes de a 5007 rodar num banco, as portas não existem (PGRST202): a tela
// trata como "ainda não disponível" em vez de quebrar.

type ErroDoBanco = { code?: string; message?: string } | null;
const semA5007 = (e: ErroDoBanco) => e?.code === "PGRST202" || /could not find the function/i.test(e?.message ?? "");

export type Leitura<T> = { dados: T; erro: boolean; semMigracao: boolean; recusado: boolean };

function leitura<T>(dados: T, error: ErroDoBanco, onde: string): Leitura<T> {
  const semMigracao = semA5007(error);
  const recusado = Boolean(error?.message?.includes("NOT_ALLOWED"));
  if (error && !semMigracao && !recusado) console.error(`documentos: ${onde}:`, error.message);
  return { dados, erro: Boolean(error) && !semMigracao && !recusado, semMigracao, recusado };
}

const situacaoOuNula = (s: string | null | undefined): Situacao | null => (s ? normalizarSituacao(s) : null);

/** A contagem por tipo de pessoa na unidade (só números). */
export async function contagemPorTipo(clinicId: string): Promise<Leitura<ContagemPorTipo[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_people_summary", { p_clinic_id: clinicId });
  const linhas = ((data ?? []) as (ContagemPorTipo & { pior: string })[]).map((l) => ({ ...l, pior: normalizarSituacao(l.pior) }));
  return leitura(linhas, error, "contagem por tipo");
}

/** A equipe da unidade (só para quem vê ou cuida dos documentos da equipe). */
export async function equipe(clinicId: string): Promise<Leitura<PessoaDaEquipe[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_people", { p_clinic_id: clinicId });
  return leitura((data ?? []) as PessoaDaEquipe[], error, "equipe");
}

export async function cartaoDaPessoa(codigo: string): Promise<Leitura<CartaoDaPessoa | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_person_card", { p_code: codigo });
  return leitura(((data ?? []) as CartaoDaPessoa[])[0] ?? null, error, "pessoa");
}

export async function itensDaPessoa(staffId: string): Promise<Leitura<ItemDaPessoa[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_person_items", { p_staff_id: staffId });
  const itens = ((data ?? []) as (ItemDaPessoa & { situacao: string | null })[]).map((i) => ({
    ...i,
    situacao: situacaoOuNula(i.situacao),
  }));
  return leitura(itens, error, "itens da pessoa");
}

/** A(s) ficha(s) de quem está logado, e se "Meus documentos" está liberado. */
export async function minhasFichas(): Promise<Leitura<{ staff_id: string; staff_code: string; is_open: boolean }[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_my_person");
  return leitura((data ?? []) as { staff_id: string; staff_code: string; is_open: boolean }[], error, "minha ficha");
}

export async function configuracaoDePessoas(): Promise<Leitura<ConfiguracaoDePessoas | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_settings_get");
  return leitura(((data ?? []) as ConfiguracaoDePessoas[])[0] ?? null, error, "configuração");
}

// ---------------------------------------------------------------------------
// EQUIPAMENTOS, CIÊNCIA DA SÉRIE E DOSSIÊ (DOC5b, 5008)
// ---------------------------------------------------------------------------

/** Os equipamentos de uma unidade, ou (unidade nula) da rede que a pessoa vê. */
export async function listaDeEquipamentos(clinicId: string | null, comBaixados = false): Promise<Leitura<EquipamentoDaLista[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_equipment_list", { p_clinic_id: clinicId, p_include_retired: comBaixados });
  const linhas = ((data ?? []) as (EquipamentoDaLista & { pior: string })[]).map((l) => ({ ...l, pior: situacaoDoEquipamento(l.pior) }));
  return leitura(linhas, error, "equipamentos");
}

export async function cartaoDoEquipamento(codigo: string): Promise<Leitura<CartaoDoEquipamento | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_equipment_card", { p_code: codigo });
  return leitura(((data ?? []) as CartaoDoEquipamento[])[0] ?? null, error, "equipamento");
}

export async function itensDoEquipamento(equipmentId: string): Promise<Leitura<ItemDoEquipamento[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_equipment_items", { p_equipment_id: equipmentId });
  const itens = ((data ?? []) as (ItemDoEquipamento & { situacao: string })[]).map((i) => ({
    ...i,
    situacao: i.situacao === "historico" ? ("historico" as const) : normalizarSituacao(i.situacao),
  }));
  return leitura(itens, error, "itens do equipamento");
}

export async function historicoDoEquipamento(equipmentId: string): Promise<Leitura<MudancaDeUnidade[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_equipment_history", { p_equipment_id: equipmentId });
  return leitura((data ?? []) as MudancaDeUnidade[], error, "histórico do equipamento");
}

/** O cartão "Equipamentos" do painel e as linhas do checklist (só números). */
export async function contagemDeEquipamentos(clinicId: string): Promise<Leitura<ContagemDeEquipamento[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_equipment_summary", { p_clinic_id: clinicId });
  const linhas = ((data ?? []) as (ContagemDeEquipamento & { pior: string })[]).map((l) => ({ ...l, pior: normalizarSituacao(l.pior) }));
  return leitura(linhas, error, "contagem de equipamentos");
}

/** Equipe e equipamentos por unidade, para o painel da rede (só números). */
export async function equipeEEquipamentosDaRede(ids: string[] | null): Promise<Leitura<{ clinic_id: string; clinic_name: string; numeros: NumerosDaUnidade }[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_network_people_equipment", { p_clinic_ids: ids });
  const linhas = ((data ?? []) as { clinic_id: string; clinic_name: string; counts: unknown }[]).map((l) => ({
    clinic_id: l.clinic_id,
    clinic_name: l.clinic_name,
    numeros: lerNumeros(l.counts),
  }));
  return leitura(linhas, error, "equipe e equipamentos da rede");
}

/** As leituras da Série: da unidade (staff nulo) ou de uma pessoa. */
export async function leiturasDaSerie(clinicId: string | null, staffId: string | null): Promise<Leitura<LeituraDaSerie[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_serie_reads", { p_clinic_id: clinicId, p_staff_id: staffId });
  return leitura((data ?? []) as LeituraDaSerie[], error, "ciência da Série");
}

export type PessoaNoDossie = {
  staff_code: string;
  staff_name: string;
  category: string;
  type_code: string;
  type_name: string;
  secrecy: string;
  situacao: Situacao;
  number: string | null;
  valid_until: string | null;
  visible: boolean;
  document_code: string | null;
  file_path: string | null;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
};

export type EquipamentoNoDossie = {
  equipment_code: string;
  equipment_name: string;
  equipment_kind: string;
  room: string | null;
  serial_number: string | null;
  type_code: string;
  type_name: string;
  situacao: Situacao;
  number: string | null;
  issued_on: string | null;
  valid_until: string | null;
  visible: boolean;
  document_code: string | null;
  file_path: string | null;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
};

/** A relação da equipe e os laudos por equipamento do dossiê (H13). */
export async function dossieDaEquipe(clinicId: string, orgao: Orgao, incluirPessoais: boolean): Promise<Leitura<PessoaNoDossie[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_dossier_people", {
    p_clinic_id: clinicId,
    p_body: orgao,
    p_include_personal: incluirPessoais,
  });
  const linhas = ((data ?? []) as (PessoaNoDossie & { situacao: string })[]).map((l) => ({
    ...l,
    situacao: normalizarSituacao(l.situacao),
    file_size: l.file_size === null ? null : Number(l.file_size),
  }));
  return leitura(linhas, error, "dossiê da equipe");
}

export async function dossieDosEquipamentos(clinicId: string, orgao: Orgao): Promise<Leitura<EquipamentoNoDossie[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_dossier_equipment", { p_clinic_id: clinicId, p_body: orgao });
  const linhas = ((data ?? []) as (EquipamentoNoDossie & { situacao: string })[]).map((l) => ({
    ...l,
    situacao: normalizarSituacao(l.situacao),
    file_size: l.file_size === null ? null : Number(l.file_size),
  }));
  return leitura(linhas, error, "dossiê dos equipamentos");
}

// ---------------------------------------------------------------------------
// FRANQUIA E CONTRATOS (DOC6a, 5009)
// ---------------------------------------------------------------------------

export async function listaDeFranqueados(): Promise<Leitura<FranqueadoDaLista[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_franchise_list");
  const linhas = ((data ?? []) as (FranqueadoDaLista & { stage: string })[]).map((l) => ({ ...l, stage: etapaDoFranqueado(l.stage) }));
  return leitura(linhas, error, "franqueados");
}

export async function cartaoDoFranqueado(codigo: string): Promise<Leitura<CartaoDoFranqueado | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_franchise_card", { p_code: codigo });
  const c = ((data ?? []) as (CartaoDoFranqueado & { stage: string })[])[0] ?? null;
  return leitura(c ? { ...c, stage: etapaDoFranqueado(c.stage) } : null, error, "franqueado");
}

export async function itensDoFranqueado(id: string): Promise<Leitura<ItemDoFranqueado[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_franchise_items", { p_id: id });
  const itens = ((data ?? []) as (ItemDoFranqueado & { situacao: string })[]).map((i) => ({ ...i, situacao: situacaoDoContrato(i.situacao) }));
  return leitura(itens, error, "documentos do franqueado");
}

export async function implantacao(clinicId: string | null): Promise<Leitura<LinhaDaImplantacao[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_implantation", { p_clinic_id: clinicId });
  return leitura((data ?? []) as LinhaDaImplantacao[], error, "implantação");
}

export async function bibliotecaDeContratos(clinicId: string | null): Promise<Leitura<ContratoDaBiblioteca[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_contracts_list", { p_clinic_id: clinicId });
  const linhas = ((data ?? []) as (ContratoDaBiblioteca & { situacao: string })[]).map((l) => ({ ...l, situacao: situacaoDoContrato(l.situacao) }));
  return leitura(linhas, error, "contratos");
}

/** O FRA-09 em vigor da unidade, para o atalho da Central (J10). */
export async function termoDoAsaasNoModulo(clinicId: string): Promise<{ codigo: string; versao: number; emissao: string | null } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_central_term_document", { p_clinic_id: clinicId });
  if (error) return null;
  const d = ((data ?? []) as { document_code: string; version_no: number; issued_on: string | null }[])[0];
  return d ? { codigo: d.document_code, versao: d.version_no, emissao: d.issued_on } : null;
}

// ---------------------------------------------------------------------------
// MODELOS DE CONTRATO (DOC6b1, 5010)
// ---------------------------------------------------------------------------

export async function listaDeModelos(): Promise<Leitura<ModeloDaLista[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_models_list");
  return leitura((data ?? []) as ModeloDaLista[], error, "modelos de contrato");
}

export async function versoesDoModelo(codigo: string): Promise<Leitura<VersaoDoModelo[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_model_versions", { p_code: codigo });
  const versoes = ((data ?? []) as (Omit<VersaoDoModelo, "body" | "send_fields"> & { body: unknown; send_fields: unknown })[]).map((v) => ({
    ...v,
    body: corpoValido(v.body) ? v.body : { preamble: "", sections: [], closing: "" },
    send_fields: lerCamposDoEnvio(v.send_fields),
  }));
  return leitura(versoes, error, "versões do modelo");
}

export async function qualificacaoDoFranqueado(id: string): Promise<Leitura<Qualificacao>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_franchise_qualification", { p_id: id });
  return leitura(lerQualificacao(data), error, "qualificação do franqueado");
}

// ---------------------------------------------------------------------------
// O ENVIO PELA ZAPSIGN (DOC6b2, 5011). Sem a 5011 as portas não existem: a
// tela trata como "ainda não disponível" (o botão não aparece).
// ---------------------------------------------------------------------------

export type EnvioDoFranqueado = {
  type_id: string;
  type_code: string;
  model_published_no: number | null;
  document_id: string | null;
  open_package_id: string | null;
  open_package_number: string | null;
  open_package_status: string | null;
  signed_model_no: number | null;
  resign_no: number | null;
  can_send: boolean;
};

export async function envioDoFranqueado(id: string): Promise<Leitura<EnvioDoFranqueado[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_franchise_signing", { p_id: id });
  return leitura((data ?? []) as EnvioDoFranqueado[], error, "envio do franqueado");
}

export type ContratoDeParceria = {
  document_id: string;
  document_code: string;
  clinic_id: string;
  clinic_name: string;
  supplier_id: string;
  supplier_name: string;
  version_no: number | null;
  starts_on: string | null;
  ends_on: string | null;
  auto_renew: boolean;
  situacao: string;
  open_package_id: string | null;
  open_package_number: string | null;
  open_package_status: string | null;
  resign_no: number | null;
  can_manage: boolean;
};

export async function contratosDeParceria(): Promise<Leitura<ContratoDeParceria[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_partner_contracts");
  return leitura((data ?? []) as ContratoDeParceria[], error, "contratos de parceria");
}

export type QuemAssinouAAnterior = {
  document_id: string;
  document_code: string;
  who: string;
  franchise_code: string | null;
  signed_model_no: number;
  published_no: number;
  open_package_number: string | null;
};

export async function quemAssinouAAnterior(templateId: string): Promise<Leitura<QuemAssinouAAnterior[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_model_resign_list", { p_template_id: templateId });
  return leitura((data ?? []) as QuemAssinouAAnterior[], error, "quem assinou a versão anterior");
}
