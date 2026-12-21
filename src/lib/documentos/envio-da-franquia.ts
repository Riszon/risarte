import { dataPorExtenso } from "@/lib/empresarial/contrato";
import { formatCnpj, formatCpf, formatPhone } from "@/lib/masks";
import { formatIsoDateBr } from "@/lib/dates";
import type { TemplateBody } from "@/lib/signatures/types";
import { camposDoModelo } from "@/lib/signatures/variables";
import { enderecoEmUmaLinha, qualificacaoEmTexto, type CampoDoEnvio, type ParteFranqueada, type Qualificacao } from "./modelos";

/**
 * O ENVIO DOS CONTRATOS DA FRANQUIA PELA ZAPSIGN (DOC6b2, 5011). Regras puras:
 * os valores de cada `{{campo}}`, o que falta para o texto sair inteiro, a
 * vigência (L1), as mensagens da porta do banco e a situação do envio na
 * ficha. O banco confere de novo (porta `doc_signature_create_package`).
 *
 * ⚠️ NENHUM CAMPO SAI EM BRANCO: o contrato não vai para assinatura com linha
 * vazia. `faltaNoTexto` diz o que falta; a tela recusa antes da ZapSign.
 */

/** Para quem vai o envio: um documento do franqueado, ou a parceria com um fornecedor. */
export type AlvoDoEnvio =
  | { tipo: "franqueado"; codigo: string; typeCode: string }
  | { tipo: "parceiro"; supplierId: string; clinicId: string };

/** Os tipos que pedem a vigência no envio (L1). */
export const TIPOS_COM_VIGENCIA = ["FRA-04", "FRA-12"] as const;

export function pedeVigencia(typeCode: string): boolean {
  return (TIPOS_COM_VIGENCIA as readonly string[]).includes(typeCode);
}

/** Os tipos com a trava da COF + 10 dias no envio (K9). */
export function temTravaDosDezDias(typeCode: string): boolean {
  return typeCode === "FRA-03" || typeCode === "FRA-04";
}

export type EnderecoDaClinica = {
  name: string;
  legal_name: string | null;
  cnpj: string | null;
  address: string | null;
  address_number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
};

export function enderecoDaClinica(c: EnderecoDaClinica): string | null {
  const rua = [c.address, c.address_number].map((x) => (x ?? "").trim()).filter(Boolean).join(", ");
  const cidade = [c.city, c.state].map((x) => (x ?? "").trim()).filter(Boolean).join("/");
  const partes = [rua, (c.complement ?? "").trim(), (c.neighborhood ?? "").trim(), cidade].filter(Boolean);
  if (!partes.length) return null;
  const cep = (c.zip_code ?? "").replace(/\D/g, "");
  return [...partes, cep.length === 8 ? `CEP ${cep.slice(0, 5)}-${cep.slice(5)}` : ""].filter(Boolean).join(", ");
}

export type FornecedorDoEnvio = {
  name: string;
  legal_name: string | null;
  document: string | null;
  address_zip: string | null;
  address_street: string | null;
  address_number: string | null;
  address_complement: string | null;
  address_district: string | null;
  address_city: string | null;
  address_state: string | null;
};

export function enderecoDoFornecedor(f: FornecedorDoEnvio): string | null {
  return enderecoEmUmaLinha({
    nationality: null,
    marital_status: null,
    profession: null,
    rg: null,
    address_zip: (f.address_zip ?? "").replace(/\D/g, "") || null,
    address_street: f.address_street,
    address_number: f.address_number,
    address_complement: f.address_complement,
    address_district: f.address_district,
    address_city: f.address_city,
    address_state: f.address_state,
    legal_name: null,
    rep_name: null,
    rep_cpf: null,
    rep_role: null,
  });
}

const vazio = (s: string | null | undefined) => {
  const t = (s ?? "").trim();
  return t ? t : null;
};

function documentoFormatado(doc: string | null, empresa: boolean): string | null {
  const d = (doc ?? "").replace(/\D/g, "");
  if (!d) return null;
  return empresa ? formatCnpj(d) : formatCpf(d);
}

export type FranqueadoDoEnvio = ParteFranqueada & {
  email: string | null;
  phone: string | null;
  intended_city: string | null;
  cof_delivered_on: string | null;
  cof_version_no: number | null;
};

/**
 * Os valores de cada campo do texto (os do sistema e os do envio). O número
 * do envio (`documento_numero`) o PDF preenche depois que o pacote nasce.
 */
export function valoresDoEnvio(input: {
  franqueadora: EnderecoDaClinica;
  unidade: EnderecoDaClinica | null;
  franqueado: FranqueadoDoEnvio | null;
  qualificacao: Qualificacao | null;
  parceiro: (FornecedorDoEnvio & { representante: string | null }) | null;
  camposDoEnvio: Record<string, string>;
  vigencia: { inicio: string | null; fim: string | null } | null;
  hoje: string;
}): Record<string, string | null> {
  const fr = input.franqueadora;
  const v: Record<string, string | null> = {
    franqueadora_razao_social: vazio(fr.legal_name),
    franqueadora_cnpj: documentoFormatado(fr.cnpj, true),
    franqueadora_endereco: enderecoDaClinica(fr),
    franqueadora_cidade: vazio(fr.city),
    documento_data: formatIsoDateBr(input.hoje),
    documento_data_extenso: dataPorExtenso(input.hoje),
    contrato_inicio: input.vigencia?.inicio ? formatIsoDateBr(input.vigencia.inicio) : null,
    contrato_fim: input.vigencia?.fim ? formatIsoDateBr(input.vigencia.fim) : null,
  };
  const f = input.franqueado;
  if (f) {
    const q = input.qualificacao;
    const empresa = f.party_kind === "empresa";
    v.franqueado_nome = empresa ? vazio(q?.legal_name) ?? f.name : f.name;
    v.franqueado_documento = documentoFormatado(f.document, empresa);
    v.franqueado_qualificacao = q ? qualificacaoEmTexto(f, q) : null;
    v.franqueado_endereco = q ? enderecoEmUmaLinha(q) : null;
    v.franqueado_email = vazio(f.email);
    v.franqueado_telefone = f.phone ? formatPhone(f.phone) : null;
    v.franqueado_representante = empresa ? vazio(q?.rep_name) : f.name;
    v.franqueado_representante_cpf = empresa ? (q?.rep_cpf ? formatCpf(q.rep_cpf) : null) : documentoFormatado(f.document, false);
    v.cidade_pretendida = vazio(f.intended_city);
    v.cof_data_entrega = f.cof_delivered_on ? formatIsoDateBr(f.cof_delivered_on) : null;
    v.cof_versao = f.cof_version_no ? `versão ${f.cof_version_no}` : null;
  }
  const u = input.unidade;
  if (u) {
    v.unidade_nome = vazio(u.name);
    v.unidade_razao_social = vazio(u.legal_name);
    v.unidade_cnpj = documentoFormatado(u.cnpj, true);
    v.unidade_endereco = enderecoDaClinica(u);
  }
  const p = input.parceiro;
  if (p) {
    v.parceiro_razao_social = vazio(p.legal_name) ?? p.name;
    v.parceiro_cnpj = documentoFormatado(p.document, (p.document ?? "").replace(/\D/g, "").length === 14);
    v.parceiro_endereco = enderecoDoFornecedor(p);
    v.parceiro_representante = vazio(p.representante);
  }
  for (const [k, val] of Object.entries(input.camposDoEnvio)) v[k] = vazio(val);
  return v;
}

/** O que o sistema preenche e quem é: rótulo de cada campo, para a mensagem. */
const ROTULO_DO_CAMPO: Record<string, string> = {
  franqueadora_razao_social: "a razão social da franqueadora (Administração → Clínicas)",
  franqueadora_cnpj: "o CNPJ da franqueadora",
  franqueadora_endereco: "o endereço da franqueadora",
  franqueadora_cidade: "a cidade da franqueadora",
  franqueado_documento: "o CPF ou CNPJ do franqueado",
  franqueado_qualificacao: "a qualificação do franqueado",
  franqueado_endereco: "o endereço do franqueado",
  franqueado_email: "o e-mail do franqueado",
  franqueado_telefone: "o celular do franqueado",
  franqueado_representante: "o representante legal da empresa franqueada",
  franqueado_representante_cpf: "o CPF do representante legal",
  cidade_pretendida: "a cidade pretendida",
  unidade_nome: "a unidade (o franqueado ainda não está ligado a uma)",
  unidade_razao_social: "a razão social da unidade",
  unidade_cnpj: "o CNPJ da unidade",
  unidade_endereco: "o endereço da unidade",
  cof_data_entrega: "a data da entrega da COF",
  cof_versao: "a versão da COF entregue",
  parceiro_razao_social: "a razão social do parceiro",
  parceiro_cnpj: "o CNPJ do parceiro (cadastro de fornecedores)",
  parceiro_endereco: "o endereço do parceiro (cadastro de fornecedores)",
  parceiro_representante: "quem assina pelo parceiro",
  contrato_inicio: "o início da vigência",
  contrato_fim: "o fim da vigência",
};

/**
 * Os campos do texto que ficariam em branco. `documento_numero` não conta: o
 * número nasce com o pacote. Campo do envio sem valor aparece pelo rótulo.
 */
export function faltaNoTexto(body: TemplateBody, valores: Record<string, string | null>, camposDoEnvio: CampoDoEnvio[]): string[] {
  const doEnvio = new Map(camposDoEnvio.map((c) => [c.key, c.label]));
  const out: string[] = [];
  for (const chave of camposDoModelo(body)) {
    if (chave === "documento_numero") continue;
    if (vazio(valores[chave] ?? null)) continue;
    out.push(doEnvio.get(chave) ?? ROTULO_DO_CAMPO[chave] ?? `{{${chave}}}`);
  }
  return out;
}

export type VigenciaDoEnvio = { inicio: string; fim: string | null; renovaSozinho: boolean; avisoPrevioDias: number | null };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A vigência que vai para a porta (L1), ou o motivo da recusa. Espelho da 5011. */
export function vigenciaDoEnvio(d: {
  inicio: string;
  fim: string;
  renovaSozinho: boolean;
  avisoPrevio: string;
}): { ok: true; contrato: Record<string, string | number | boolean> } | { ok: false; erro: string } {
  if (!ISO.test(d.inicio)) return { ok: false, erro: "Informe o início da vigência." };
  const fim = d.fim.trim() ? d.fim.trim() : null;
  if (fim && !ISO.test(fim)) return { ok: false, erro: "Data do fim inválida." };
  if (fim && fim < d.inicio) return { ok: false, erro: "O fim da vigência não pode ser antes do início." };
  if (d.renovaSozinho && !fim) return { ok: false, erro: "Contrato que renova sozinho precisa da data do fim do período." };
  const contrato: Record<string, string | number | boolean> = { inicio: d.inicio };
  if (fim) contrato.fim = fim;
  if (d.renovaSozinho) contrato.renovacao_automatica = true;
  if (d.avisoPrevio.trim()) {
    const n = Number(d.avisoPrevio);
    if (!Number.isInteger(n) || n < 0 || n > 3650) return { ok: false, erro: "O aviso prévio vai de 0 a 3650 dias." };
    if (!d.renovaSozinho) return { ok: false, erro: "O aviso prévio só vale para contrato que renova sozinho." };
    contrato.aviso_previo_dias = n;
  }
  return { ok: true, contrato };
}

/** As recusas da porta do banco, nas palavras da tela. */
export function recusaDoEnvioDaFranquia(msg: string | null | undefined, formatar: (iso: string) => string = formatIsoDateBr): string {
  const m = msg ?? "";
  if (m.includes("COF_10_DAYS:")) {
    const iso = m.split("COF_10_DAYS:")[1]?.slice(0, 10) ?? "";
    return `Pela Lei de Franquias, o pré-contrato e o contrato só saem 10 dias depois da entrega da COF: a partir de ${ISO.test(iso) ? formatar(iso) : "a data permitida"}.`;
  }
  if (m.includes("COF_REQUIRED")) return "Registre a entrega da COF antes: o pré-contrato e o contrato só saem 10 dias depois dela.";
  if (m.includes("QUALIFICATION_INCOMPLETE:")) return `A qualificação do franqueado está incompleta. Falta: ${m.split("QUALIFICATION_INCOMPLETE:")[1]?.split("\n")[0] ?? ""}.`;
  if (m.includes("SEND_FIELD_MISSING:")) return `Preencha o campo "${m.split("SEND_FIELD_MISSING:")[1]?.split("\n")[0] ?? ""}".`;
  if (m.includes("CONTRACT_START_REQUIRED")) return "Informe o início da vigência do contrato.";
  if (m.includes("CONTRACT_INVALID")) return "A vigência do contrato não está certa: confira início, fim, renovação e aviso prévio.";
  if (m.includes("OPEN_PACKAGE_EXISTS:")) {
    const numero = m.match(/ASS-\d+/)?.[0] ?? "";
    return `Este documento já está aguardando assinatura (${numero}). Cancele aquele envio antes de mandar outro.`;
  }
  if (m.includes("MODEL_NOT_PUBLISHED")) return "O modelo deste documento não tem versão publicada (Documentos → Modelos de contrato).";
  if (m.includes("CLOSED")) return "Este franqueado está encerrado: os contratos não saem mais para assinatura.";
  if (m.includes("SUPPLIER_NOT_FOUND")) return "O parceiro não está ativo no cadastro de fornecedores.";
  if (m.includes("TYPE_NOT_FOR")) return "Este modelo não serve para este envio.";
  if (m.includes("SIGNERS")) return "Confira quem assina: falta alguém ou há alguém em lugar errado.";
  if (m.includes("NOT_ALLOWED")) return "Você não tem permissão para enviar os contratos da franquia.";
  if (/does not exist|Could not find the function/i.test(m)) return "O envio pela ZapSign ainda não está instalado neste banco (falta a atualização 5011).";
  return "Não foi possível preparar o envio. Tente de novo em instantes.";
}

/** A situação do envio aberto, nas palavras da ficha. */
export function situacaoDoEnvio(status: string | null | undefined): string | null {
  switch (status) {
    case "draft":
      return "rascunho seu, ainda não enviado";
    case "sent":
      return "aguardando assinatura";
    case "partially_signed":
      return "assinado em parte";
    default:
      return null;
  }
}

/** O nome do arquivo assinado guardado no documento. */
export function caminhoDoAssinado(clinicId: string, documentId: string, numero: string): string {
  return `${clinicId}/${documentId}/${numero.replace(/[^A-Za-z0-9-]/g, "")}-assinado.pdf`;
}
