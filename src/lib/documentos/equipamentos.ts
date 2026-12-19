// MÓDULO DOCUMENTOS — documentos por EQUIPAMENTO (DOC5b, migração 5008).
//
// A verdade mora no BANCO: para qual equipamento cada tipo vale, o que a
// unidade tem de ter cadastrado (H12), a situação de cada laudo e a pior
// situação da linha do checklist. Aqui ficam os textos e os espelhos de que a
// tela precisa; o teste `documentos-doc5b.test.ts` prende os espelhos na
// migração.

import type { Contagem } from "./pessoas";
import type { Situacao, TipoDeValidade } from "./regras";

export type TipoDeEquipamento =
  | "autoclave"
  | "incubadora"
  | "raio_x_intraoral"
  | "raio_x_extraoral"
  | "avental"
  | "compressor"
  | "outro";

/** A lista fechada (I1), na ordem da tela. A mesma do `check` da 5008. */
export const TIPOS_DE_EQUIPAMENTO: TipoDeEquipamento[] = [
  "autoclave", "incubadora", "raio_x_intraoral", "raio_x_extraoral", "avental", "compressor", "outro",
];

/** O nome de cada um (espelho de `_doc_equipment_label`, com maiúscula). */
export const EQUIPAMENTO_ROTULO: Record<TipoDeEquipamento, string> = {
  autoclave: "Autoclave",
  incubadora: "Incubadora de indicador biológico",
  raio_x_intraoral: "Raio X intraoral",
  raio_x_extraoral: "Raio X extraoral ou tomógrafo",
  avental: "Avental e protetor de tireoide",
  compressor: "Compressor",
  outro: "Outro",
};

export function ehTipoDeEquipamento(v: string | null | undefined): v is TipoDeEquipamento {
  return (TIPOS_DE_EQUIPAMENTO as string[]).includes(v ?? "");
}

export function rotuloDoEquipamento(v: string | null | undefined): string {
  return ehTipoDeEquipamento(v) ? EQUIPAMENTO_ROTULO[v] : "Equipamento";
}

/** "Vale para qual equipamento" de um tipo, por extenso (nulo = todos). */
export function textoDosEquipamentos(kinds: string[] | null | undefined): string {
  if (!kinds?.length) return "Todo equipamento";
  return kinds.map((k) => rotuloDoEquipamento(k)).join(", ");
}

/** A situação de um equipamento na lista (a pior entre os laudos dele). */
export type SituacaoDoEquipamento = "em_dia" | "a_vencer" | "pendente" | "vencido" | "baixado" | "sem_exigencia";

export const SITUACAO_DO_EQUIPAMENTO_ROTULO: Record<SituacaoDoEquipamento, string> = {
  em_dia: "Em dia",
  a_vencer: "A vencer",
  pendente: "Pendente",
  vencido: "Vencido",
  baixado: "Baixado",
  sem_exigencia: "Nada exigido",
};

export function situacaoDoEquipamento(v: string | null | undefined): SituacaoDoEquipamento {
  return (Object.keys(SITUACAO_DO_EQUIPAMENTO_ROTULO) as string[]).includes(v ?? "")
    ? (v as SituacaoDoEquipamento)
    : "pendente";
}

export type EquipamentoDaLista = {
  equipment_id: string;
  equipment_code: string;
  clinic_id: string;
  clinic_name: string;
  kind: TipoDeEquipamento;
  name: string;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  anvisa_registration: string | null;
  room: string | null;
  fixed_asset_code: string | null;
  retired_on: string | null;
  retired_reason: string | null;
  total: number;
  em_dia: number;
  a_vencer: number;
  vencido: number;
  pendente: number;
  pior: SituacaoDoEquipamento;
  proxima: string | null;
};

export type CartaoDoEquipamento = {
  equipment_id: string;
  equipment_code: string;
  clinic_id: string;
  clinic_name: string;
  kind: TipoDeEquipamento;
  name: string;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  anvisa_registration: string | null;
  room: string | null;
  fixed_asset_id: string | null;
  fixed_asset_code: string | null;
  retired_on: string | null;
  retired_reason: string | null;
  can_manage: boolean;
  can_see_finance: boolean;
};

export type ItemDoEquipamento = {
  type_id: string;
  type_code: string;
  type_name: string;
  criticality: 1 | 3 | 5;
  secrecy: string;
  validity_kind: TipoDeValidade;
  validity_days: number | null;
  requires_file: boolean;
  how_to: string | null;
  /** "historico" = laudo guardado de equipamento baixado (ou de tipo que deixou de valer). */
  situacao: Situacao | "historico";
  document_id: string | null;
  document_code: string | null;
  version_no: number | null;
  version_id: string | null;
  has_file: boolean | null;
  number: string | null;
  issued_on: string | null;
  valid_until: string | null;
  days_left: number | null;
  review_version_id: string | null;
  review_state: "em_conferencia" | "devolvida" | null;
  review_note: string | null;
  review_has_file: boolean | null;
  can_send: boolean;
  can_review: boolean;
};

export type ContagemDeEquipamento = Contagem & {
  type_id: string;
  type_code: string;
  sem_cadastro: number;
  faltam: string | null;
  pior: Situacao;
  counting: boolean;
  can_manage: boolean;
  conflito: string | null;
};

export type MudancaDeUnidade = {
  moved_at: string;
  from_clinic: string;
  to_clinic: string;
  reason: string;
  moved_by: string | null;
};

/** "2 de 2 em dia · 1 vencido · falta cadastrar: autoclave". */
export function resumoDosEquipamentos(c: {
  total: number;
  em_dia: number;
  a_vencer: number;
  vencidos: number;
  pendentes: number;
  sem_cadastro?: number;
}): string {
  if (c.total === 0) return "Nada exigido";
  const semCadastro = c.sem_cadastro ?? 0;
  const ok = c.em_dia + c.a_vencer;
  const partes = [`${ok} de ${c.total} em dia`];
  if (c.a_vencer > 0) partes.push(`${c.a_vencer} a vencer`);
  if (c.vencidos > 0) partes.push(`${c.vencidos} ${c.vencidos === 1 ? "vencido" : "vencidos"}`);
  const pendentesComDocumento = c.pendentes - semCadastro;
  if (pendentesComDocumento > 0) partes.push(`${pendentesComDocumento} ${pendentesComDocumento === 1 ? "pendente" : "pendentes"}`);
  if (semCadastro > 0) partes.push(`${semCadastro} sem cadastro`);
  return partes.join(" · ");
}

/** Os números de equipe e equipamentos de uma unidade (`_doc_people_equipment_counts`). */
export type NumerosDaUnidade = {
  equipe: { total: number; em_dia: number; a_vencer: number; vencidos: number; pendentes: number };
  equipamentos: { total: number; em_dia: number; a_vencer: number; vencidos: number; pendentes: number; sem_cadastro: number };
  cadastrados: number;
  equipe_conta: boolean;
  equipamentos_conta: boolean;
};

const n = (v: unknown) => Number(v) || 0;

/** Lê o jsonb do banco sem confiar no formato (campo faltando vira zero). */
export function lerNumeros(j: unknown): NumerosDaUnidade {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, Record<string, unknown> | unknown>;
  const eq = (o.equipe && typeof o.equipe === "object" ? o.equipe : {}) as Record<string, unknown>;
  const ap = (o.equipamentos && typeof o.equipamentos === "object" ? o.equipamentos : {}) as Record<string, unknown>;
  return {
    equipe: { total: n(eq.total), em_dia: n(eq.em_dia), a_vencer: n(eq.a_vencer), vencidos: n(eq.vencidos), pendentes: n(eq.pendentes) },
    equipamentos: {
      total: n(ap.total), em_dia: n(ap.em_dia), a_vencer: n(ap.a_vencer), vencidos: n(ap.vencidos),
      pendentes: n(ap.pendentes), sem_cadastro: n(ap.sem_cadastro),
    },
    cadastrados: n(o.cadastrados),
    equipe_conta: o.equipe_conta === true,
    equipamentos_conta: o.equipamentos_conta === true,
  };
}

/** O texto da data de entrada na nota dos equipamentos (I4). */
export function textoDaImplantacaoDosEquipamentos(
  cfg: { equipment_count_from: string | null; equipment_counting: boolean } | null,
  formatar: (iso: string) => string,
): string {
  if (!cfg) return "Não foi possível ler a configuração.";
  if (!cfg.equipment_count_from) return "Em implantação: os laudos dos equipamentos aparecem no checklist e ainda não contam na nota.";
  return cfg.equipment_counting
    ? `Contam na nota desde ${formatar(cfg.equipment_count_from)}.`
    : `Em implantação: passam a contar na nota em ${formatar(cfg.equipment_count_from)}.`;
}

/** Os tipos de documento de equipamento são os de dono "equipamento". */
export function ehTipoDeEquipamentoNoCatalogo(dono: string | null | undefined): boolean {
  return dono === "equipamento";
}

// ---------------------------------------------------------------------------
// COMPROVANTE DE CIÊNCIA DA SÉRIE (I7)
// ---------------------------------------------------------------------------

export type LeituraDaSerie = {
  user_id: string;
  full_name: string;
  role: string | null;
  norm_code: string;
  norm_title: string;
  serie_item: number | null;
  rev_no: number;
  since: string;
  has_read: boolean;
  read_at: string | null;
  atrasado: boolean;
};

export type CienciaDaPessoa = { nome: string; lidos: number; total: number; atrasados: number; leituras: LeituraDaSerie[] };

/** Agrupa as leituras por pessoa, na ordem do nome. */
export function cienciaPorPessoa(leituras: LeituraDaSerie[]): CienciaDaPessoa[] {
  const por = new Map<string, CienciaDaPessoa>();
  for (const l of leituras) {
    const p = por.get(l.user_id) ?? { nome: l.full_name, lidos: 0, total: 0, atrasados: 0, leituras: [] };
    p.total += 1;
    if (l.has_read) p.lidos += 1;
    if (l.atrasado) p.atrasados += 1;
    p.leituras.push(l);
    por.set(l.user_id, p);
  }
  return [...por.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** "Ciência da Série: 5 de 6 lidos · 1 atrasada". */
export function textoDaCiencia(c: { lidos: number; total: number; atrasados: number } | null): string {
  if (!c || c.total === 0) return "Nenhum documento da Série publicado para esta pessoa";
  const base = `Ciência da Série: ${c.lidos} de ${c.total} ${c.total === 1 ? "lido" : "lidos"}`;
  return c.atrasados > 0 ? `${base} · ${c.atrasados} ${c.atrasados === 1 ? "atrasada" : "atrasadas"}` : base;
}

/** A SAN-04 (ciência da equipe sobre a Série): cumprida pela leitura (H10). */
export const CIENCIA_NO_CHECKLIST = "SAN-04";

/**
 * A linha da SAN-04 está sendo cumprida pela LEITURA (há Série publicada para
 * a unidade)? O banco escreve o motivo começando assim (`_doc_checklist_raw`,
 * 5008); sem a Série, ela é documento comum e o motivo é outro.
 */
export function ehCienciaPelaLeitura(i: { type_code: string; motivo: string | null }): boolean {
  return i.type_code === CIENCIA_NO_CHECKLIST && (i.motivo ?? "").startsWith("Ciência pela leitura da Série");
}
