/**
 * FRANQUIA E CONTRATOS (DOC6a, 5009). Regras puras, sem banco: a tela usa
 * para mostrar e o teste prende. Quem decide de verdade é o banco
 * (`_doc_franchise_guard`, `doc_franchise_*`, `doc_contract_*`).
 */

// ---------------------------------------------------------------------------
// O PROCESSO DE FRANQUIA (J2)
// ---------------------------------------------------------------------------

export const ETAPAS_DO_FRANQUEADO = [
  "candidato",
  "cof_entregue",
  "pre_contrato",
  "contrato",
  "implantacao",
  "em_operacao",
  "encerrado",
] as const;
export type EtapaDoFranqueado = (typeof ETAPAS_DO_FRANQUEADO)[number];

export const ETAPA_DO_FRANQUEADO_ROTULO: Record<EtapaDoFranqueado, string> = {
  candidato: "Candidato",
  cof_entregue: "COF entregue",
  pre_contrato: "Pré-contrato",
  contrato: "Contrato assinado",
  implantacao: "Implantação",
  em_operacao: "Em operação",
  encerrado: "Encerrado",
};

export function etapaDoFranqueado(s: string | null | undefined): EtapaDoFranqueado {
  return (ETAPAS_DO_FRANQUEADO as readonly string[]).includes(s ?? "") ? (s as EtapaDoFranqueado) : "candidato";
}

export const ENCERRAMENTO_ROTULO: Record<"desistiu" | "rescindido" | "encerrado", string> = {
  desistiu: "Desistiu",
  rescindido: "Rescindido",
  encerrado: "Encerrado",
};

export type FranqueadoDaLista = {
  id: string;
  code: string;
  party_kind: "pessoa" | "empresa";
  name: string;
  intended_city: string | null;
  franchisor_clinic_id: string;
  clinic_id: string | null;
  clinic_name: string | null;
  stage: EtapaDoFranqueado;
  cof_delivered_on: string | null;
  earliest_signing_on: string | null;
  precontract_signed_on: string | null;
  contract_signed_on: string | null;
  first_payment_on: string | null;
  legacy: boolean;
  cof_outdated: boolean;
  closed_kind: "desistiu" | "rescindido" | "encerrado" | null;
  closed_on: string | null;
  can_manage: boolean;
};

export type CartaoDoFranqueado = Omit<FranqueadoDaLista, "cof_outdated"> & {
  document: string | null;
  email: string | null;
  phone: string | null;
  franchisor_name: string;
  cof_means: string | null;
  cof_version_no: number | null;
  cof_current_no: number | null;
  legacy_note: string | null;
  legacy_at: string | null;
  closed_reason: string | null;
};

export type ItemDoFranqueado = {
  type_id: string;
  type_code: string;
  type_name: string;
  criticality: number;
  family: string;
  document_id: string | null;
  document_code: string | null;
  version_no: number | null;
  issued_on: string | null;
  valid_until: string | null;
  situacao: SituacaoDoContrato;
};

/** A data mais cedo para assinar ou pagar: COF + 10 dias corridos (espelho do banco). */
export function dataMaisCedo(entregaDaCof: string | null | undefined): string | null {
  if (!entregaDaCof || !/^\d{4}-\d{2}-\d{2}$/.test(entregaDaCof)) return null;
  const [a, m, d] = entregaDaCof.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + 10));
  return dt.toISOString().slice(0, 10);
}

/**
 * A recusa da trava dos 10 dias vem como `COF_10_DAYS:AAAA-MM-DD`. Devolve a
 * frase para a pessoa, com a data por extenso; `null` se não for essa recusa.
 */
export function recusaDos10Dias(mensagem: string | null | undefined, formatar: (iso: string) => string): string | null {
  const m = /COF_10_DAYS:(\d{4}-\d{2}-\d{2})/.exec(mensagem ?? "");
  if (!m) return null;
  return (
    `A lei da franquia exige entregar a COF pelo menos 10 dias antes de assinar o pré-contrato ou o contrato ` +
    `e de receber qualquer pagamento. A data mais cedo permitida é ${formatar(m[1])}.`
  );
}

/** O texto da data de início da contagem dos documentos do franqueado (J11). */
export function textoDaImplantacaoDaFranquia(
  cfg: { franchise_count_from: string | null; franchise_counting: boolean } | null,
  formatar: (iso: string) => string,
): string {
  if (!cfg) return "";
  if (cfg.franchise_counting && cfg.franchise_count_from) {
    return `Os documentos do franqueado contam na nota desde ${formatar(cfg.franchise_count_from)}.`;
  }
  if (cfg.franchise_count_from) {
    return `Os documentos do franqueado entram na nota em ${formatar(cfg.franchise_count_from)}. Até lá aparecem como "em implantação".`;
  }
  return 'Os documentos do franqueado ainda não contam na nota (aparecem como "em implantação"). A data de início é definida em Documentos, Tipos de documento.';
}

// ---------------------------------------------------------------------------
// A IMPLANTAÇÃO (J9)
// ---------------------------------------------------------------------------

export const ETAPAS_DA_IMPLANTACAO: Record<number, { nome: string; onde: string }> = {
  1: { nome: "COF e 10 dias", onde: "Documentos, Franquia" },
  2: { nome: "Contrato de franquia", onde: "checklist da unidade" },
  3: { nome: "Ponto", onde: "checklist da unidade" },
  4: { nome: "Licenças para abrir", onde: "checklist da unidade" },
  5: { nome: "Equipe", onde: "Risartanos e documentos da equipe" },
  6: { nome: "Asaas", onde: "Central de Configuração" },
  7: { nome: "Inauguração", onde: "cadastro da unidade" },
};

export type LinhaDaImplantacao = {
  clinic_id: string;
  clinic_name: string;
  ownership: string;
  franchise_code: string | null;
  step: number;
  ok: boolean;
  manual: boolean;
  detail: string;
};

export type UnidadeNaImplantacao = {
  clinicId: string;
  nome: string;
  propria: boolean;
  franqueado: string | null;
  etapas: LinhaDaImplantacao[];
  prontas: number;
  percentual: number;
};

/** Junta as linhas por unidade e conta o percentual (7 etapas). */
export function implantacaoPorUnidade(linhas: LinhaDaImplantacao[]): UnidadeNaImplantacao[] {
  const mapa = new Map<string, UnidadeNaImplantacao>();
  for (const l of linhas) {
    let u = mapa.get(l.clinic_id);
    if (!u) {
      u = {
        clinicId: l.clinic_id,
        nome: l.clinic_name,
        propria: l.ownership !== "franchised",
        franqueado: l.franchise_code,
        etapas: [],
        prontas: 0,
        percentual: 0,
      };
      mapa.set(l.clinic_id, u);
    }
    u.etapas.push(l);
  }
  for (const u of mapa.values()) {
    u.etapas.sort((a, b) => a.step - b.step);
    u.prontas = u.etapas.filter((e) => e.ok).length;
    u.percentual = u.etapas.length ? Math.round((u.prontas / u.etapas.length) * 100) : 0;
  }
  return [...mapa.values()];
}

// ---------------------------------------------------------------------------
// OS CONTRATOS COM VIGÊNCIA (J7, J8, J13)
// ---------------------------------------------------------------------------

export const SITUACOES_DO_CONTRATO = [
  "em_dia",
  "a_vencer",
  "vencido",
  "pendente",
  "em_conferencia",
  "devolvido",
  "encerrado",
] as const;
export type SituacaoDoContrato = (typeof SITUACOES_DO_CONTRATO)[number];

export const SITUACAO_DO_CONTRATO_ROTULO: Record<SituacaoDoContrato, string> = {
  em_dia: "Vigente",
  a_vencer: "A vencer",
  vencido: "Vencido",
  pendente: "Pendente",
  em_conferencia: "Em conferência",
  devolvido: "Devolvido",
  encerrado: "Encerrado",
};

export function situacaoDoContrato(s: string | null | undefined): SituacaoDoContrato {
  return (SITUACOES_DO_CONTRATO as readonly string[]).includes(s ?? "") ? (s as SituacaoDoContrato) : "pendente";
}

/** O que a pessoa preenche no envio de um contrato. */
export type DadosDoContrato = {
  inicio: string | null;
  renovaSozinho: boolean;
  avisoPrevioDias: number | null;
  aditivo: boolean;
  /** Fornecedor do cadastro do Financeiro (J13). */
  fornecedorId: string | null;
  /** Quando a contraparte não está no cadastro. */
  contraparteNome: string | null;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Monta o `extra` da versão do contrato (o fim da vigência é a validade da
 * versão). Recusa o que não faz sentido: início depois do fim, aviso prévio
 * sem renovação automática, aviso fora de 0 a 3650 dias.
 */
export function extraDoContrato(
  d: DadosDoContrato,
  fim: string | null,
): { ok: true; extra: Record<string, string | number | boolean> } | { ok: false; erro: string } {
  const extra: Record<string, string | number | boolean> = {};
  if (d.inicio) {
    if (!ISO.test(d.inicio)) return { ok: false, erro: "Data de início inválida." };
    if (fim && ISO.test(fim) && d.inicio > fim) return { ok: false, erro: "O início da vigência não pode ser depois do fim." };
    extra.inicio = d.inicio;
  }
  if (d.renovaSozinho) {
    if (!fim) return { ok: false, erro: "Contrato que renova sozinho precisa da data do fim do período atual." };
    extra.renovacao_automatica = true;
  }
  if (d.avisoPrevioDias !== null) {
    if (!Number.isInteger(d.avisoPrevioDias) || d.avisoPrevioDias < 0 || d.avisoPrevioDias > 3650) {
      return { ok: false, erro: "O aviso prévio vai de 0 a 3650 dias." };
    }
    if (!d.renovaSozinho) return { ok: false, erro: "O aviso prévio só vale para contrato que renova sozinho." };
    extra.aviso_previo_dias = d.avisoPrevioDias;
  }
  if (d.aditivo) extra.aditivo = true;
  if (d.fornecedorId) {
    if (!UUID.test(d.fornecedorId)) return { ok: false, erro: "Fornecedor inválido." };
    extra.contraparte_tipo = "fornecedor";
    extra.contraparte_id = d.fornecedorId;
  } else if (d.contraparteNome && d.contraparteNome.trim()) {
    extra.contraparte_tipo = "outro";
    extra.contraparte_nome = d.contraparteNome.trim().slice(0, 160);
  }
  return { ok: true, extra };
}

/** Lê o `extra` de uma versão de contrato (o que veio do banco). */
export function lerContrato(extra: unknown): {
  inicio: string | null;
  renovaSozinho: boolean;
  avisoPrevioDias: number | null;
  aditivo: boolean;
  contraparteNome: string | null;
  fornecedorId: string | null;
} {
  const e = (extra && typeof extra === "object" ? extra : {}) as Record<string, unknown>;
  const aviso = e.aviso_previo_dias;
  return {
    inicio: typeof e.inicio === "string" && ISO.test(e.inicio) ? e.inicio : null,
    renovaSozinho: e.renovacao_automatica === true || e.renovacao_automatica === "true",
    avisoPrevioDias: typeof aviso === "number" && Number.isInteger(aviso) ? aviso : null,
    aditivo: e.aditivo === true || e.aditivo === "true",
    contraparteNome: typeof e.contraparte_nome === "string" ? e.contraparte_nome : null,
    fornecedorId: e.contraparte_tipo === "fornecedor" && typeof e.contraparte_id === "string" ? e.contraparte_id : null,
  };
}

/** Data menos N meses, como o Postgres: 31/08 − 6 meses = 28/02 (fica no último dia). */
function menosMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const total = a * 12 + (m - 1) - meses;
  const ano = Math.floor(total / 12);
  const mes = total % 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

/** A janela da ação renovatória da locação (Lei 8.245/1991, art. 51, §5º), espelho do checklist. */
export function janelaDaRenovatoria(
  fim: string | null,
  hoje: string,
): { situacao: "futura" | "aberta" | "perdida" | "vencido" | "sem_fim"; abre: string | null; fecha: string | null } {
  if (!fim || !ISO.test(fim)) return { situacao: "sem_fim", abre: null, fecha: null };
  const abre = menosMeses(fim, 12);
  const fecha = menosMeses(fim, 6);
  if (fim < hoje) return { situacao: "vencido", abre, fecha };
  if (abre > hoje) return { situacao: "futura", abre, fecha };
  if (fecha >= hoje) return { situacao: "aberta", abre, fecha };
  return { situacao: "perdida", abre, fecha };
}

export type ContratoDaBiblioteca = {
  document_id: string;
  document_code: string;
  clinic_id: string;
  clinic_name: string;
  type_code: string;
  type_name: string;
  criticality: number;
  secrecy: string;
  version_no: number;
  aditivos: number;
  counterpart: string | null;
  counterpart_kind: string | null;
  starts_on: string | null;
  ends_on: string | null;
  auto_renew: boolean;
  notice_days: number | null;
  situacao: SituacaoDoContrato;
  closed_kind: "encerrado" | "rescindido" | null;
  closed_on: string | null;
  franchise_code: string | null;
  staff_code: string | null;
};

export const CONTRAPARTE_ROTULO: Record<string, string> = {
  franqueado: "Franqueado",
  pessoa: "Pessoa da equipe",
  fornecedor: "Fornecedor",
  outro: "Outro",
};

/** O texto da vigência numa linha. */
export function textoDaVigencia(c: Pick<ContratoDaBiblioteca, "starts_on" | "ends_on" | "auto_renew">, formatar: (iso: string) => string): string {
  const ini = c.starts_on ? formatar(c.starts_on) : null;
  const fim = c.ends_on ? formatar(c.ends_on) : null;
  const base = ini && fim ? `${ini} a ${fim}` : fim ? `até ${fim}` : ini ? `desde ${ini}, sem prazo` : "sem prazo";
  return c.auto_renew ? `${base} (renova sozinho)` : base;
}
