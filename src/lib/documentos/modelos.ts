import { formatCnpj, formatCpf } from "@/lib/masks";
import type { TemplateBody } from "@/lib/signatures/types";
import { camposDoModelo, preencherModelo } from "@/lib/signatures/variables";

/**
 * OS MODELOS DE CONTRATO DA FRANQUIA E DA PARCERIA (DOC6b1, 5010).
 *
 * O texto mora em `signature_template_versions` (uma versão publicada por
 * modelo) e usa o mesmo formato dos modelos de assinatura: abertura,
 * cláusulas e fecho, com `{{campos}}`. Aqui ficam as regras puras: quais
 * campos o sistema sabe preencher, os "campos do envio" (K5), a qualificação
 * do franqueado (K4) e o exemplo da pré-visualização.
 *
 * ⚠️ ESTA LISTA É O CONTRATO ENTRE O TEXTO E O SISTEMA: campo fora dela (e
 * fora dos campos do envio da versão) sairia impresso como linha em branco
 * num contrato. A tela recusa salvar com campo desconhecido.
 */

export type PublicoDoModelo = "franchisee" | "partner";

export const PUBLICO_ROTULO: Record<PublicoDoModelo, string> = {
  franchisee: "franqueado",
  partner: "parceiro",
};

export type CampoDaFranquia = { chave: string; grupo: string; rotulo: string };

const FRANQUEADORA: CampoDaFranquia[] = [
  { chave: "franqueadora_razao_social", grupo: "Franqueadora", rotulo: "Razão social da franqueadora" },
  { chave: "franqueadora_cnpj", grupo: "Franqueadora", rotulo: "CNPJ da franqueadora, com a máscara" },
  { chave: "franqueadora_endereco", grupo: "Franqueadora", rotulo: "Endereço da franqueadora, em uma linha" },
  { chave: "franqueadora_cidade", grupo: "Franqueadora", rotulo: "Cidade da franqueadora" },
];

// L1 (DOC6b2): informados no envio do contrato de franquia e da parceria.
const VIGENCIA: CampoDaFranquia[] = [
  { chave: "contrato_inicio", grupo: "Vigência", rotulo: "Início da vigência (dd/mm/aaaa), informado no envio do contrato" },
  { chave: "contrato_fim", grupo: "Vigência", rotulo: "Fim da vigência (dd/mm/aaaa), informado no envio do contrato" },
];

const DOCUMENTO: CampoDaFranquia[] = [
  { chave: "documento_numero", grupo: "Documento", rotulo: "Número do envio de assinatura (ASS-000001)" },
  { chave: "documento_data", grupo: "Documento", rotulo: "Data do envio (dd/mm/aaaa)" },
  { chave: "documento_data_extenso", grupo: "Documento", rotulo: "Data do envio por extenso (20 de dezembro de 2026)" },
];

export const CAMPOS_DA_FRANQUIA: readonly CampoDaFranquia[] = [
  ...FRANQUEADORA,
  { chave: "franqueado_nome", grupo: "Franqueado", rotulo: "Nome do franqueado (pessoa) ou razão social (empresa)" },
  { chave: "franqueado_documento", grupo: "Franqueado", rotulo: "CPF ou CNPJ do franqueado, com a máscara" },
  { chave: "franqueado_qualificacao", grupo: "Franqueado", rotulo: "A qualificação completa, em um parágrafo (nacionalidade, estado civil, profissão, RG, CPF e endereço; na empresa, o CNPJ, a sede e quem a representa)" },
  { chave: "franqueado_endereco", grupo: "Franqueado", rotulo: "Endereço do franqueado, em uma linha" },
  { chave: "franqueado_email", grupo: "Franqueado", rotulo: "E-mail do franqueado" },
  { chave: "franqueado_telefone", grupo: "Franqueado", rotulo: "Celular do franqueado" },
  { chave: "franqueado_representante", grupo: "Franqueado", rotulo: "Representante legal da empresa franqueada (nome)" },
  { chave: "franqueado_representante_cpf", grupo: "Franqueado", rotulo: "CPF do representante legal" },
  { chave: "cidade_pretendida", grupo: "Franqueado", rotulo: "Cidade pretendida para a unidade" },
  { chave: "unidade_nome", grupo: "Unidade", rotulo: "Nome da unidade (quando o franqueado já está ligado a ela)" },
  { chave: "unidade_razao_social", grupo: "Unidade", rotulo: "Razão social da unidade" },
  { chave: "unidade_cnpj", grupo: "Unidade", rotulo: "CNPJ da unidade" },
  { chave: "unidade_endereco", grupo: "Unidade", rotulo: "Endereço da unidade, em uma linha" },
  { chave: "cof_data_entrega", grupo: "COF", rotulo: "Data da entrega da COF (dd/mm/aaaa)" },
  { chave: "cof_versao", grupo: "COF", rotulo: "Versão da COF entregue" },
  ...VIGENCIA,
  ...DOCUMENTO,
];

export const CAMPOS_DA_PARCERIA: readonly CampoDaFranquia[] = [
  ...FRANQUEADORA,
  { chave: "parceiro_razao_social", grupo: "Parceiro", rotulo: "Razão social do parceiro (cadastro de fornecedores)" },
  { chave: "parceiro_cnpj", grupo: "Parceiro", rotulo: "CNPJ do parceiro, com a máscara" },
  { chave: "parceiro_endereco", grupo: "Parceiro", rotulo: "Endereço do parceiro, em uma linha" },
  { chave: "parceiro_representante", grupo: "Parceiro", rotulo: "Quem assina pelo parceiro (informado no envio)" },
  ...VIGENCIA,
  ...DOCUMENTO,
];

export function camposDoPublico(publico: PublicoDoModelo): readonly CampoDaFranquia[] {
  return publico === "partner" ? CAMPOS_DA_PARCERIA : CAMPOS_DA_FRANQUIA;
}

// ---------------------------------------------------------------------------
// OS CAMPOS DO ENVIO (K5): o que o sistema não sabe, quem envia preenche.
// ---------------------------------------------------------------------------

export type CampoDoEnvio = { key: string; label: string };

const CHAVE = /^[a-z][a-z0-9_]{1,40}$/;

/** Transforma um rótulo ("Taxa de franquia") numa chave (`taxa_de_franquia`). */
export function chaveDoRotulo(rotulo: string): string {
  return rotulo
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^[0-9_]+/, "")
    .slice(0, 41);
}

/** O que há de errado nos campos do envio; vazio = pode salvar. */
export function problemasDosCamposDoEnvio(campos: CampoDoEnvio[], publico: PublicoDoModelo): string[] {
  const out: string[] = [];
  const doSistema = new Set(camposDoPublico(publico).map((c) => c.chave));
  const vistas = new Set<string>();
  for (const c of campos) {
    if (!c.label.trim()) out.push("Campo do envio sem nome.");
    else if (!CHAVE.test(c.key)) out.push(`"${c.label}": a chave precisa começar por letra (letras minúsculas, números e _).`);
    else if (doSistema.has(c.key)) out.push(`"${c.label}": o sistema já preenche {{${c.key}}}; não precisa perguntar no envio.`);
    else if (vistas.has(c.key)) out.push(`"${c.label}": repetido.`);
    vistas.add(c.key);
  }
  return out;
}

/** Campos do texto que nem o sistema nem o envio sabem preencher. */
export function camposDesconhecidosDoModelo(
  body: TemplateBody | null,
  publico: PublicoDoModelo,
  campos: CampoDoEnvio[]
): string[] {
  const conhecidos = new Set([...camposDoPublico(publico).map((c) => c.chave), ...campos.map((c) => c.key)]);
  return camposDoModelo(body).filter((c) => !conhecidos.has(c));
}

/** O esqueleto do sistema ainda está no texto? (o banco recusa mandar para aprovação). */
export const AVISO_DO_ESQUELETO = "[Escreva aqui o texto desta cláusula.]";

export function clausulasSemTexto(body: TemplateBody | null): number {
  if (!body) return 0;
  return body.sections.filter((s) => !s.body.trim() || s.body.includes("[Escreva aqui")).length;
}

// ---------------------------------------------------------------------------
// A SITUAÇÃO DE UMA VERSÃO
// ---------------------------------------------------------------------------

export type SituacaoDaVersao = "rascunho" | "aguardando_aprovacao" | "publicada" | "substituida" | "descartada";

export const SITUACAO_DA_VERSAO_ROTULO: Record<SituacaoDaVersao, string> = {
  rascunho: "Rascunho",
  aguardando_aprovacao: "Esperando aprovação",
  publicada: "Publicada",
  substituida: "Substituída",
  descartada: "Descartada",
};

// ---------------------------------------------------------------------------
// A QUALIFICAÇÃO DO FRANQUEADO (K4)
// ---------------------------------------------------------------------------

export type Qualificacao = {
  nationality: string | null;
  marital_status: string | null;
  profession: string | null;
  rg: string | null;
  address_zip: string | null;
  address_street: string | null;
  address_number: string | null;
  address_complement: string | null;
  address_district: string | null;
  address_city: string | null;
  address_state: string | null;
  legal_name: string | null;
  rep_name: string | null;
  rep_cpf: string | null;
  rep_role: string | null;
};

export const QUALIFICACAO_VAZIA: Qualificacao = {
  nationality: null,
  marital_status: null,
  profession: null,
  rg: null,
  address_zip: null,
  address_street: null,
  address_number: null,
  address_complement: null,
  address_district: null,
  address_city: null,
  address_state: null,
  legal_name: null,
  rep_name: null,
  rep_cpf: null,
  rep_role: null,
};

export function lerQualificacao(raw: unknown): Qualificacao {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const q = { ...QUALIFICACAO_VAZIA };
  for (const k of Object.keys(q) as (keyof Qualificacao)[]) {
    const v = o[k];
    q[k] = typeof v === "string" && v.trim() ? v.trim() : null;
  }
  return q;
}

export function enderecoEmUmaLinha(q: Qualificacao): string | null {
  const rua = [q.address_street, q.address_number].filter(Boolean).join(", ");
  const partes = [rua, q.address_complement, q.address_district, [q.address_city, q.address_state].filter(Boolean).join("/")]
    .map((p) => (p ?? "").trim())
    .filter(Boolean);
  if (!partes.length) return null;
  const cep = q.address_zip && q.address_zip.length === 8 ? `CEP ${q.address_zip.slice(0, 5)}-${q.address_zip.slice(5)}` : null;
  return [...partes, cep].filter(Boolean).join(", ");
}

export type ParteFranqueada = { party_kind: "pessoa" | "empresa"; name: string; document: string | null };

function documentoFormatado(p: ParteFranqueada): string | null {
  if (!p.document) return null;
  const d = p.document.replace(/\D/g, "");
  return p.party_kind === "empresa" ? formatCnpj(d) : formatCpf(d);
}

/** O que falta na qualificação para o texto sair completo (o envio recusa). */
export function faltaNaQualificacao(p: ParteFranqueada, q: Qualificacao): string[] {
  const falta: string[] = [];
  if (!p.document) falta.push(p.party_kind === "empresa" ? "CNPJ" : "CPF");
  if (!enderecoEmUmaLinha(q) || !q.address_street || !q.address_city) falta.push("endereço (rua e cidade)");
  if (p.party_kind === "pessoa") {
    if (!q.nationality) falta.push("nacionalidade");
    if (!q.marital_status) falta.push("estado civil");
    if (!q.profession) falta.push("profissão");
    if (!q.rg) falta.push("RG");
  } else {
    if (!q.rep_name) falta.push("nome do representante legal");
    if (!q.rep_cpf) falta.push("CPF do representante legal");
    if (!q.rep_role) falta.push("cargo do representante legal");
  }
  return falta;
}

/** A qualificação em um parágrafo, como vai no contrato (`{{franqueado_qualificacao}}`). */
export function qualificacaoEmTexto(p: ParteFranqueada, q: Qualificacao): string {
  const doc = documentoFormatado(p) ?? "________________";
  const endereco = enderecoEmUmaLinha(q) ?? "________________";
  if (p.party_kind === "empresa") {
    const nome = q.legal_name ?? p.name;
    const rep = q.rep_name ?? "________________";
    const cargo = q.rep_role ? `, ${q.rep_role}` : "";
    const cpfRep = q.rep_cpf ? formatCpf(q.rep_cpf) : "________________";
    return `${nome}, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${doc}, com sede em ${endereco}, neste ato representada por ${rep}${cargo}, inscrito(a) no CPF sob o nº ${cpfRep}`;
  }
  const partes = [p.name, q.nationality, q.marital_status, q.profession].filter(Boolean).join(", ");
  const rg = q.rg ? `portador(a) do RG nº ${q.rg} e ` : "";
  return `${partes}, ${rg}inscrito(a) no CPF sob o nº ${doc}, residente e domiciliado(a) em ${endereco}`;
}

// ---------------------------------------------------------------------------
// A PRÉ-VISUALIZAÇÃO: o texto com um exemplo no lugar de cada campo
// ---------------------------------------------------------------------------

export const EXEMPLO_DA_PRE_VISUALIZACAO: Record<string, string> = {
  franqueadora_razao_social: "RISARTE FRANCHISING LTDA",
  franqueadora_cnpj: "00.000.000/0001-00",
  franqueadora_endereco: "Rua Exemplo, 100, Centro, Londrina/PR",
  franqueadora_cidade: "Londrina",
  franqueado_nome: "Maria Exemplo",
  franqueado_documento: "000.000.000-00",
  franqueado_qualificacao:
    "Maria Exemplo, brasileira, casada, cirurgiã-dentista, portadora do RG nº 0.000.000-0 e inscrita no CPF sob o nº 000.000.000-00, residente e domiciliada em Rua Exemplo, 200, Centro, Maringá/PR",
  franqueado_endereco: "Rua Exemplo, 200, Centro, Maringá/PR",
  franqueado_email: "maria@exemplo.com",
  franqueado_telefone: "(43) 90000-0000",
  franqueado_representante: "Maria Exemplo",
  franqueado_representante_cpf: "000.000.000-00",
  cidade_pretendida: "Maringá",
  unidade_nome: "Risarte Maringá",
  unidade_razao_social: "RISARTE MARINGÁ LTDA",
  unidade_cnpj: "00.000.000/0002-00",
  unidade_endereco: "Avenida Exemplo, 300, Zona 1, Maringá/PR",
  cof_data_entrega: "01/12/2026",
  cof_versao: "versão 3",
  parceiro_razao_social: "PARCEIRA EXEMPLO LTDA",
  parceiro_cnpj: "00.000.000/0003-00",
  parceiro_endereco: "Rua Exemplo, 400, Centro, Londrina/PR",
  parceiro_representante: "João Exemplo",
  contrato_inicio: "01/01/2027",
  contrato_fim: "31/12/2031",
  documento_numero: "ASS-000000",
  documento_data: "20/12/2026",
  documento_data_extenso: "20 de dezembro de 2026",
};

export function preVisualizar(body: TemplateBody, campos: CampoDoEnvio[]): TemplateBody {
  const valores: Record<string, string> = { ...EXEMPLO_DA_PRE_VISUALIZACAO };
  for (const c of campos) valores[c.key] = `[${c.label}]`;
  return preencherModelo(body, valores);
}

export function lerCamposDoEnvio(raw: unknown): CampoDoEnvio[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is { key: unknown; label: unknown } => !!c && typeof c === "object")
    .map((c) => ({ key: String(c.key ?? ""), label: String(c.label ?? "") }));
}

// ---------------------------------------------------------------------------
// O QUE AS PORTAS DEVOLVEM
// ---------------------------------------------------------------------------

export type ModeloDaLista = {
  template_id: string;
  code: string;
  name: string;
  audience: PublicoDoModelo;
  type_code: string | null;
  type_name: string | null;
  auth_level: "simple" | "strong" | "by_amount";
  witness_count: number;
  risarte_signer_mode: "role" | "sender" | "user" | "none";
  risarte_signer_role: string | null;
  is_active: boolean;
  published_no: number | null;
  published_at: string | null;
  open_id: string | null;
  open_no: number | null;
  open_status: SituacaoDaVersao | null;
  can_write: boolean;
  can_approve: boolean;
};

export type VersaoDoModelo = {
  id: string;
  version_no: number;
  status: SituacaoDaVersao;
  body: TemplateBody;
  send_fields: CampoDoEnvio[];
  change_note: string | null;
  return_note: string | null;
  requires_resign: boolean;
  created_at: string;
  created_by_name: string | null;
  updated_at: string;
  updated_by_name: string | null;
  submitted_at: string | null;
  submitted_by_name: string | null;
  approved_at: string | null;
  approved_by_name: string | null;
  superseded_at: string | null;
  i_am_author: boolean;
};
