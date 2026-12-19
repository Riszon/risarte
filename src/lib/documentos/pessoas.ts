// MÓDULO DOCUMENTOS — documentos por PESSOA (DOC5a, migração 5007).
//
// A verdade mora no BANCO: para quem cada tipo vale, a situação de cada
// documento, a pior situação da linha do checklist e quem vê o quê. Aqui
// ficam os textos e os espelhos de que a tela precisa; o teste
// `documentos-doc5a.test.ts` prende os espelhos na migração.

import type { Situacao, TipoDeValidade } from "./regras";

export type Categoria = "dentista" | "tsb" | "asb" | "outro";
export type Vinculo = "clt" | "pj" | "freelancer" | "intern" | "other";

/** As categorias que o banco aceita (`doc_types_person_categories_check`). */
export const CATEGORIAS: Categoria[] = ["dentista", "tsb", "asb", "outro"];
/** Os vínculos da ficha do Risartano (`doc_types_person_contracts_check`). */
export const VINCULOS: Vinculo[] = ["clt", "pj", "freelancer", "intern", "other"];

export const CATEGORIA_ROTULO: Record<Categoria, string> = {
  dentista: "Dentista",
  tsb: "TSB",
  asb: "ASB",
  outro: "Não é da odontologia",
};

export const VINCULO_ROTULO: Record<Vinculo, string> = {
  clt: "CLT",
  pj: "PJ",
  freelancer: "Autônomo",
  intern: "Estagiário",
  other: "Outro",
};

/** Os donos que são "de pessoa" (os mesmos da 5007). */
export const DONOS_DE_PESSOA = ["profissional", "trabalhador"] as const;

export function ehTipoDePessoa(dono: string | null | undefined): boolean {
  return (DONOS_DE_PESSOA as readonly string[]).includes(dono ?? "");
}

/** A linha "vínculo informado na ficha" (H3): contada pelas fichas, sem documento. */
export const VINCULO_NA_FICHA = "PES-19";

export function rotuloDoVinculo(v: string | null | undefined): string {
  return v && (VINCULOS as string[]).includes(v) ? VINCULO_ROTULO[v as Vinculo] : "Não informado";
}

export function rotuloDaCategoria(c: string | null | undefined): string {
  return c && (CATEGORIAS as string[]).includes(c) ? CATEGORIA_ROTULO[c as Categoria] : "Não informada";
}

/**
 * A PIOR situação entre as pessoas (H8), na MESMA ordem de
 * `_doc_people_by_type` (5007). Uma vencida deixa a linha vencida; uma
 * faltando, pendente.
 */
export const ORDEM_DA_PIOR: Situacao[] = [
  "vencido", "pendente", "devolvido", "em_conferencia", "em_renovacao", "a_vencer", "em_dia",
];

export type Contagem = {
  total: number;
  em_dia: number;
  a_vencer: number;
  em_renovacao?: number;
  em_conferencia: number;
  devolvido: number;
  pendente: number;
  vencido: number;
};

export function piorSituacao(c: Contagem): Situacao {
  for (const s of ORDEM_DA_PIOR) {
    if ((c[s as keyof Contagem] ?? 0) > 0) return s;
  }
  return "em_dia";
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "3 de 5 em dia · 1 vencido · 1 pendente". Sem nada pedido: texto próprio. */
export function resumoDaContagem(c: Contagem): string {
  if (c.total === 0) return "Nenhum documento pedido";
  const ok = c.em_dia + c.a_vencer + (c.em_renovacao ?? 0);
  const partes = [`${ok} de ${c.total} em dia`];
  if (c.a_vencer > 0) partes.push(`${c.a_vencer} a vencer`);
  if (c.vencido > 0) partes.push(plural(c.vencido, "vencido", "vencidos"));
  if (c.pendente > 0) partes.push(plural(c.pendente, "pendente", "pendentes"));
  if (c.em_conferencia > 0) partes.push(`${c.em_conferencia} em conferência`);
  if (c.devolvido > 0) partes.push(plural(c.devolvido, "devolvido", "devolvidos"));
  return partes.join(" · ");
}

/** "Vale para quem" de um tipo, por extenso. */
export function textoDoPublico(input: {
  categorias: string[] | null;
  vinculos: string[] | null;
  soQuandoInformado: boolean;
}): string {
  const partes: string[] = [];
  partes.push(
    input.categorias?.length
      ? input.categorias.map((c) => rotuloDaCategoria(c)).join(", ")
      : "Toda a equipe",
  );
  if (input.vinculos?.length) partes.push(`vínculo ${input.vinculos.map((v) => rotuloDoVinculo(v)).join(", ")}`);
  if (input.soQuandoInformado) partes.push("só quando informado para a pessoa");
  return partes.join(" · ");
}

export type PessoaDaEquipe = Contagem & {
  staff_id: string;
  staff_code: string;
  staff_name: string;
  category: Categoria;
  category_auto: boolean;
  contract_type: string | null;
  is_self: boolean;
};

export type CartaoDaPessoa = {
  staff_id: string;
  staff_code: string;
  staff_name: string;
  category: Categoria;
  category_auto: boolean;
  contract_type: string | null;
  home_clinic_id: string;
  units: string | null;
  is_self: boolean;
  can_manage: boolean;
};

export type ItemDaPessoa = {
  type_id: string;
  type_code: string;
  type_name: string;
  criticality: 1 | 3 | 5;
  secrecy: string;
  validity_kind: TipoDeValidade;
  validity_days: number | null;
  requires_file: boolean;
  how_to: string | null;
  on_demand: boolean;
  required: boolean;
  situacao: Situacao | null;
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

export type ContagemPorTipo = Contagem & {
  type_id: string;
  type_code: string;
  pior: Situacao;
  counting: boolean;
  can_open: boolean;
};

export type ConfiguracaoDePessoas = {
  people_count_from: string | null;
  people_self_service: boolean;
  people_counting: boolean;
  // DOC5b (5008): a data dos equipamentos (I4). Antes da 5008, ausente.
  equipment_count_from?: string | null;
  equipment_counting?: boolean;
  franchise_count_from?: string | null;
  franchise_counting?: boolean;
};

/**
 * Onde vale a versão na fila "Para conferir" (AP237). O documento de pessoa
 * vale em todas as unidades dela, mas o banco guarda UMA unidade
 * (`doc_documents.clinic_id`, a do primeiro envio): mostrar essa unidade
 * fazia parecer que o documento era só dela.
 */
export function ondeValeNaFila(v: {
  clinic_name: string;
  staff_code?: string | null;
  staff_name?: string | null;
  equipment_code?: string | null;
  equipment_name?: string | null;
}): string {
  if (v.equipment_code) return `${v.clinic_name} · equipamento ${v.equipment_code} ${v.equipment_name ?? ""}`.trim();
  if (!v.staff_code) return v.clinic_name;
  return `Documento de ${v.staff_name ?? "uma pessoa da equipe"} (${v.staff_code}) · vale em todas as unidades onde a pessoa trabalha`;
}

/** O texto da data de entrada na nota (H9). */
export function textoDaImplantacao(cfg: ConfiguracaoDePessoas | null, formatar: (iso: string) => string): string {
  if (!cfg) return "Não foi possível ler a configuração.";
  if (!cfg.people_count_from) return "Em implantação: os documentos da equipe aparecem no checklist e ainda não contam na nota.";
  return cfg.people_counting
    ? `Contam na nota desde ${formatar(cfg.people_count_from)}.`
    : `Em implantação: passam a contar na nota em ${formatar(cfg.people_count_from)}.`;
}
