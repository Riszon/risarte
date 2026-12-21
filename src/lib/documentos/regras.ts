// MÓDULO DOCUMENTOS — as regras puras da tela (DOC1 e DOC2).
//
// A verdade mora no BANCO (migrações 5001 e 5002): quem pode, o checklist, a
// conta da validade e os marcos de aviso. Aqui ficam só o que a tela precisa
// ANTES de perguntar ao banco (mostrar a validade que vai ser calculada,
// recusar o arquivo grande antes de subir) e os textos. Onde há espelho do
// banco, o teste prende os dois.

/**
 * As situações do checklist (5002). "enviado" era o nome da DOC1 para "em
 * dia"; a tela aceita as duas (janela entre o código novo e a migração).
 */
export type Situacao =
  | "pendente"
  | "em_conferencia"
  | "devolvido"
  | "em_dia"
  | "a_vencer"
  | "em_renovacao"
  | "vencido"
  | "nao_se_aplica"
  | "fora"
  // DOC5a (5007, H9): linha de pessoa antes da data de entrada na nota.
  | "em_implantacao";

export const SITUACOES: Situacao[] = [
  "pendente", "em_conferencia", "devolvido", "em_dia", "a_vencer", "em_renovacao", "vencido", "nao_se_aplica", "fora", "em_implantacao",
];

/** O que o banco devolveu, no vocabulário da DOC2. Desconhecido vira "pendente" (nunca "em dia"). */
export function normalizarSituacao(valor: string | null | undefined): Situacao {
  if (valor === "enviado") return "em_dia";
  return (SITUACOES as string[]).includes(valor ?? "") ? (valor as Situacao) : "pendente";
}

export type TipoDeValidade = "sem_validade" | "informada" | "prazo_padrao" | "opcional";
export type Familia = "comprovante" | "normativo" | "contrato";
export type Dono =
  | "unidade" | "franqueadora" | "estabelecimento" | "profissional"
  | "trabalhador" | "equipamento" | "franqueado" | "parceiro";
export type Sigilo = "equipe" | "gestao" | "restrito" | "pessoal" | "franqueadora";

export const SITUACAO_ROTULO: Record<Situacao, string> = {
  pendente: "Pendente",
  em_conferencia: "Em conferência",
  devolvido: "Devolvido",
  em_dia: "Em dia",
  a_vencer: "A vencer",
  em_renovacao: "Em renovação",
  vencido: "Vencido",
  nao_se_aplica: "Não se aplica",
  fora: "Não exigido aqui",
  em_implantacao: "Em implantação",
};

/** Cor do selo (classes do tema; com modo escuro). */
export const SITUACAO_TOM: Record<Situacao, string> = {
  pendente: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  em_conferencia: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200",
  devolvido: "bg-orange-100 text-orange-900 dark:bg-orange-500/20 dark:text-orange-200",
  em_dia: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200",
  a_vencer: "bg-yellow-100 text-yellow-900 dark:bg-yellow-500/20 dark:text-yellow-200",
  em_renovacao: "bg-violet-100 text-violet-900 dark:bg-violet-500/20 dark:text-violet-200",
  vencido: "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200",
  nao_se_aplica: "bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200",
  fora: "bg-slate-100 text-slate-500 dark:bg-slate-500/10 dark:text-slate-400",
  em_implantacao: "bg-indigo-100 text-indigo-900 dark:bg-indigo-500/20 dark:text-indigo-200",
};

export const VALIDADE_ROTULO: Record<TipoDeValidade, string> = {
  sem_validade: "Sem validade",
  informada: "Validade escrita no documento (obrigatória)",
  prazo_padrao: "Prazo padrão a partir da emissão",
  opcional: "Validade opcional",
};

export const FAMILIA_ROTULO: Record<Familia, string> = {
  comprovante: "Comprovante",
  normativo: "Normativo (POP, orientação)",
  contrato: "Contrato ou termo",
};

export const DONO_ROTULO: Record<Dono, string> = {
  unidade: "Unidade",
  franqueadora: "Franqueadora",
  estabelecimento: "Unidade e franqueadora",
  profissional: "Profissional",
  trabalhador: "Trabalhador",
  equipamento: "Equipamento",
  franqueado: "Franqueado",
  parceiro: "Parceiro",
};

/** Quem entra no checklist da DOC1 (os demais chegam na DOC5/DOC6). */
export const DONOS_NO_CHECKLIST: Dono[] = ["unidade", "franqueadora", "estabelecimento"];

export const SIGILO_ROTULO: Record<Sigilo, string> = {
  equipe: "Equipe",
  gestao: "Gestão da unidade",
  restrito: "Restrito",
  pessoal: "Pessoal",
  franqueadora: "Só franqueadora",
};

export const PESO_ROTULO: Record<1 | 3 | 5, string> = {
  5: "Impede funcionar",
  3: "Autuação provável",
  1: "Boa prática",
};

export const CERTEZA_ROTULO: Record<"T" | "P" | "A" | "V", string> = {
  T: "Lido no texto da norma",
  P: "Lido em parte",
  A: "Em aberto",
  V: "Varia por lugar",
};

// ---------------------------------------------------------------------------
// VALIDADE — espelho de `doc_register_version` (5001)
// ---------------------------------------------------------------------------

/** Soma dias a uma data `aaaa-mm-dd`, sem fuso (data civil). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const t = Date.UTC(a, m - 1, d) + dias * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export type ResultadoDaValidade =
  | { ok: true; validade: string | null; origem: "informada" | "calculada" | null }
  | { ok: false; erro: "VALID_UNTIL_REQUIRED" | "ISSUED_ON_REQUIRED" | "VALID_BEFORE_ISSUED" | "ISSUED_IN_FUTURE" };

/**
 * A validade que o banco vai gravar. `dias` é o da regra que vale na unidade
 * (a cascata é do banco; a tela recebe o número pronto do checklist).
 */
export function validadeDoEnvio(args: {
  tipo: TipoDeValidade;
  dias: number | null;
  emissao: string | null;
  informada: string | null;
  hoje: string;
}): ResultadoDaValidade {
  const { tipo, dias, emissao, informada, hoje } = args;
  if (emissao && emissao > hoje) return { ok: false, erro: "ISSUED_IN_FUTURE" };
  if (tipo === "sem_validade") return { ok: true, validade: null, origem: null };
  let validade = informada;
  let origem: "informada" | "calculada" | null = informada ? "informada" : null;
  if (!validade) {
    if (tipo === "informada") return { ok: false, erro: "VALID_UNTIL_REQUIRED" };
    if (tipo === "prazo_padrao") {
      if (!emissao) return { ok: false, erro: "ISSUED_ON_REQUIRED" };
      if (dias == null) return { ok: true, validade: null, origem: null };
      validade = somarDias(emissao, dias);
      origem = "calculada";
    }
  }
  if (validade && emissao && validade < emissao) return { ok: false, erro: "VALID_BEFORE_ISSUED" };
  return { ok: true, validade: validade ?? null, origem };
}

/** "2 anos", "12 meses", "180 dias" — para o texto da tela. */
export function prazoPorExtenso(dias: number | null): string {
  if (dias == null) return "—";
  if (dias % 365 === 0 || dias === 730 || dias === 1461) {
    const anos = Math.round(dias / 365.25);
    if (anos >= 1 && Math.abs(anos * 365.25 - dias) < 2) return anos === 1 ? "1 ano" : `${anos} anos`;
  }
  if (dias >= 28 && dias % 30 <= 2 && dias < 365) {
    const meses = Math.round(dias / 30.4);
    return meses === 1 ? "1 mês" : `${meses} meses`;
  }
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

// ---------------------------------------------------------------------------
// ARQUIVO — espelho da pasta `documentos` (5001, D4)
// ---------------------------------------------------------------------------

export const TAMANHO_MAXIMO = 20 * 1024 * 1024;

export const TIPOS_DE_ARQUIVO: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

export function recusaDoArquivo(arquivo: { size: number; type: string }): string | null {
  if (arquivo.size <= 0) return "O arquivo está vazio.";
  if (arquivo.size > TAMANHO_MAXIMO) return "O arquivo passa de 20 MB. Reduza a resolução da digitalização ou divida o documento.";
  if (!TIPOS_DE_ARQUIVO[arquivo.type]) return "Formato não aceito. Envie PDF, imagem (JPG, PNG, WEBP, HEIC) ou Word.";
  return null;
}

/**
 * O caminho na pasta: unidade / documento / nome sorteado. O nome do arquivo
 * NÃO vai no caminho (LGPD: pode ter nome de pessoa). O banco confere o
 * começo do caminho (`BAD_PATH`).
 */
export function caminhoDoArquivo(clinicId: string, documentId: string, idSorteado: string, mime: string): string {
  const ext = TIPOS_DE_ARQUIVO[mime];
  if (!ext) throw new Error("Formato não aceito");
  return `${clinicId}/${documentId}/${idSorteado}.${ext}`;
}

// ---------------------------------------------------------------------------
// CHECKLIST — o resumo da tela (contagens; a nota chega na DOC3)
// ---------------------------------------------------------------------------

export type ResumoDoChecklist = Record<Situacao, number> & { exigidos: number };

/** "Exigidos" = tudo o que a unidade precisa ter (fora e "não se aplica" saem da conta). */
export function resumoDoChecklist(itens: { situacao: Situacao }[]): ResumoDoChecklist {
  const r = Object.fromEntries(SITUACOES.map((s) => [s, 0])) as ResumoDoChecklist;
  r.exigidos = 0;
  for (const i of itens) {
    r[i.situacao] += 1;
    // "Em implantação" (DOC5a, H9) aparece, mas ainda não é cobrado.
    if (i.situacao !== "fora" && i.situacao !== "nao_se_aplica" && i.situacao !== "em_implantacao") r.exigidos += 1;
  }
  return r;
}

// ---------------------------------------------------------------------------
// AVISOS — espelho de `doc_daily_run` (5002)
// ---------------------------------------------------------------------------

/**
 * O marco de aviso de agora: o MENOR da lista que já foi alcançado. Com 50
 * dias para vencer e avisos em 90, 60 e 30, o marco é 60 (o de 90 já passou
 * sem aviso se o documento chegou tarde: não se avisa duas vezes no mesmo dia).
 * Nulo = ainda não é hora de avisar.
 */
export function marcoDeAviso(antecedencias: number[], diasParaVencer: number): number | null {
  const alcancados = antecedencias.filter((m) => diasParaVencer <= m);
  return alcancados.length ? Math.min(...alcancados) : null;
}

/** O último marco (o menor) também avisa o Franqueado (plano, 5.3). */
export function ehUltimoMarco(antecedencias: number[], marco: number): boolean {
  return antecedencias.length > 0 && marco === Math.min(...antecedencias);
}

/** Lê a lista de antecedências digitada ("120, 90, 60"): números de 1 a 365, sem repetir, do maior para o menor. */
export function lerAntecedencias(texto: string): number[] {
  const nums = texto
    .split(/[^0-9]+/)
    .map((x) => Number(x))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 365);
  return [...new Set(nums)].sort((a, b) => b - a);
}

// ---------------------------------------------------------------------------
// VENCIMENTOS — o filtro do checklist e o calendário
// ---------------------------------------------------------------------------

export type FiltroDeVencimento = "vencidos" | "mes" | "90";

export const FILTRO_DE_VENCIMENTO_ROTULO: Record<FiltroDeVencimento, string> = {
  vencidos: "Vencidos",
  mes: "Vencem este mês",
  "90": "Vencem em 90 dias",
};

export function lerFiltroDeVencimento(valor: string | undefined): FiltroDeVencimento | null {
  return valor === "vencidos" || valor === "mes" || valor === "90" ? valor : null;
}

/** O item entra no filtro? Vencido conta pela situação (o protocolo tira); os outros pela data. */
export function noFiltroDeVencimento(
  item: { situacao: Situacao; valid_until: string | null },
  filtro: FiltroDeVencimento,
  hoje: string,
): boolean {
  if (filtro === "vencidos") return item.situacao === "vencido";
  if (!item.valid_until || item.valid_until < hoje) return false;
  if (item.situacao === "nao_se_aplica" || item.situacao === "fora") return false;
  if (filtro === "mes") return item.valid_until.slice(0, 7) === hoje.slice(0, 7);
  return item.valid_until <= somarDias(hoje, 90);
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "2027-03" → "março de 2027". */
export function mesPorExtenso(anoMes: string): string {
  const [a, m] = anoMes.split("-").map(Number);
  return `${MESES[m - 1] ?? "?"} de ${a}`;
}

/** Agrupa por mês da validade (aaaa-mm), na ordem; os vencidos vão à parte. */
export function porMes<T extends { valid_until: string | null; situacao: Situacao }>(
  itens: T[],
): { vencidos: T[]; meses: { mes: string; itens: T[] }[] } {
  const vencidos = itens.filter((i) => i.situacao === "vencido");
  const resto = itens
    .filter((i) => i.situacao !== "vencido" && i.valid_until)
    .sort((a, b) => (a.valid_until! < b.valid_until! ? -1 : a.valid_until! > b.valid_until! ? 1 : 0));
  const meses: { mes: string; itens: T[] }[] = [];
  for (const i of resto) {
    const mes = i.valid_until!.slice(0, 7);
    const ult = meses[meses.length - 1];
    if (ult?.mes === mes) ult.itens.push(i);
    else meses.push({ mes, itens: [i] });
  }
  return { vencidos, meses };
}

// ---------------------------------------------------------------------------
// ERROS DO BANCO → texto
// ---------------------------------------------------------------------------

const MENSAGENS: Record<string, string> = {
  NOT_ALLOWED: "Você não tem permissão para isto nesta unidade.",
  NOT_FOUND: "Não encontrado.",
  TYPE_INACTIVE: "Este tipo de documento está desativado.",
  TYPE_NOT_FOR_CLINIC: "Este tipo de documento não é desta unidade.",
  CONTENT_REQUIRED: "Anexe o arquivo ou escreva o texto do documento.",
  FILE_REQUIRED: "Este tipo de documento exige o arquivo.",
  BAD_PATH: "O arquivo não foi para a pasta certa. Tente enviar de novo.",
  FILE_NOT_UPLOADED: "O arquivo não chegou à pasta. Tente enviar de novo.",
  ISSUED_IN_FUTURE: "A data de emissão não pode ser no futuro.",
  VALID_UNTIL_REQUIRED: "Informe a validade escrita no documento.",
  ISSUED_ON_REQUIRED: "Informe a data de emissão: a validade é calculada a partir dela.",
  VALID_BEFORE_ISSUED: "A validade não pode ser antes da emissão.",
  REASON_REQUIRED: "Escreva o motivo.",
  WAIVER_EXISTS: "Já existe um pedido de \"não se aplica\" para este documento.",
  OWN_REQUEST: "Quem pediu o \"não se aplica\" não aprova o próprio pedido.",
  ALREADY_DECIDED: "Este pedido já foi decidido.",
  NOT_APPROVED: "Só uma dispensa aprovada pode ser desfeita.",
  CLINIC_NOT_FOUND: "Unidade não encontrada.",
  PARENT_REQUIRED: "Escolha a categoria principal.",
  CATEGORY_TOO_DEEP: "Subcategoria só dentro de uma categoria principal.",
  DOC_IMMUTABLE: "Versão enviada não se edita nem se apaga: envie uma versão nova.",
  NOT_IN_REVIEW: "Esta versão não precisa de conferência.",
  SUPERSEDED: "Já existe uma versão mais nova deste documento: confira a mais nova.",
  OWN_VERSION: "Quem enviou a versão não confere a própria versão.",
  RENEWAL_NOT_NEEDED: "O protocolo de renovação é para documento a vencer ou vencido.",
  RENEWAL_EXISTS: "Este documento já tem um protocolo de renovação aberto.",
  NUMBER_REQUIRED: "Informe o número do protocolo.",
  REQUESTED_ON_REQUIRED: "Informe a data do pedido de renovação.",
  REQUESTED_IN_FUTURE: "A data do pedido não pode ser no futuro.",
  ASSIGNEE_NOT_ALLOWED: "Esta pessoa não tem acesso ao módulo Documentos nesta unidade.",
  // DOC5a (5007)
  TYPE_NOT_FOR_PERSON: "Este documento não é pedido desta pessoa.",
  NOT_A_PERSON_TYPE: "Só os tipos de profissional e de trabalhador têm \"vale para quem\".",
  BAD_AUDIENCE: "Categoria ou vínculo inválido.",
  BAD_CATEGORY: "Categoria inválida.",
  NOT_ON_DEMAND: "Este tipo é pedido de todos do grupo: não se liga pessoa a pessoa.",
  // DOC5b (5008)
  BAD_KIND: "Escolha o que é o equipamento na lista.",
  NAME_REQUIRED: "Dê um nome ao equipamento (por exemplo, \"Autoclave da sala 2\").",
  FINANCE_REQUIRED: "Só quem vê o Financeiro da unidade liga o equipamento a um bem.",
  ASSET_OTHER_CLINIC: "Este bem é de outra unidade.",
  KIND_LOCKED: "Este equipamento já tem documentos: o que ele é não muda. Dê baixa e cadastre outro.",
  ALREADY_RETIRED: "Este equipamento já foi baixado.",
  NOT_RETIRED: "Este equipamento está em uso.",
  DATE_IN_FUTURE: "A data não pode ser no futuro.",
  SAME_CLINIC: "Escolha outra unidade.",
  TYPE_NOT_FOR_EQUIPMENT: "Este documento não é pedido deste equipamento.",
  NOT_AN_EQUIPMENT_TYPE: "Só os tipos de equipamento têm \"vale para qual equipamento\".",
  // Franquia e contratos (DOC6a, 5009). ALREADY_CLOSED antes de CLOSED: a
  // busca é por pedaço do texto e o primeiro que casa vence.
  COF_REQUIRED: "Registre primeiro a entrega da COF: sem ela não há pré-contrato, contrato nem pagamento.",
  COF_NOT_PUBLISHED: "A COF da rede ainda não tem versão em vigor (envie o FRA-01 na franqueadora) para registrar a entrega.",
  LEGACY_LOCKED: "\"Anterior ao sistema\" não volta atrás.",
  ALREADY_LEGACY: "Este franqueado já está marcado como anterior ao sistema.",
  ALREADY_CLOSED: "Este contrato já foi encerrado.",
  CLOSED: "Este franqueado está encerrado.",
  ALREADY_LINKED: "Este franqueado já está ligado a uma unidade.",
  UNIT_NOT_FRANCHISED: "Só unidade franqueada recebe franqueado (unidade própria não tem contrato de franquia).",
  UNIT_HAS_PROCESS: "Esta unidade já tem um franqueado em aberto.",
  TYPE_NOT_FOR_FRANCHISE: "Este documento não é do franqueado.",
  BAD_DOCUMENT: "CPF com 11 dígitos, CNPJ com 14.",
  NOT_A_CONTRACT: "Só contrato se encerra.",
  NO_CURRENT_VERSION: "Este contrato ainda não tem versão em vigor.",
  BAD_STEP: "Etapa inválida.",
  // Modelos de contrato (DOC6b1, 5010).
  MODEL_IN_DOCUMENTS: "Este modelo é da franquia: ele se edita em Documentos, Modelos de contrato.",
  TEXT_NOT_WRITTEN: "Escreva o texto de todas as cláusulas antes de mandar para aprovação (o esqueleto do sistema não sai).",
  BODY_INVALID: "O texto do modelo não está no formato esperado. Recarregue a tela e tente de novo.",
  SEND_FIELDS_INVALID: "Cada campo do envio precisa de nome e de chave únicos (letras minúsculas, números e _).",
  NOT_A_DRAFT: "Só o rascunho muda.",
  NOT_AWAITING_APPROVAL: "Esta versão não está esperando aprovação.",
  AUTHOR_CANNOT_APPROVE: "Quem escreveu, editou ou mandou esta versão para aprovação não a aprova: peça a outra pessoa.",
  NOTE_REQUIRED: "Escreva a orientação para quem escreveu.",
  RULES_INVALID: "Regra do envio inválida.",
  VERSION_LOCKED: "Versão publicada não muda: escreva uma versão nova.",
  BAD_STATE: "UF com duas letras (por exemplo, PR).",
  BAD_DATA: "Dados inválidos.",
};

/** Traduz o código do banco; `null` quando não reconhece (nunca inventa). */
export function mensagemDoBanco(erro: string | null | undefined): string | null {
  if (!erro) return null;
  const conflito = /UNIT_HAS_DOCUMENT:([A-Z0-9, -]+)/.exec(erro);
  if (conflito) {
    return `A unidade já tem documento deste tipo enviado sem franqueado (${conflito[1].trim()}). Fale com quem cuida dos documentos da rede antes de ligar.`;
  }
  for (const [codigo, texto] of Object.entries(MENSAGENS)) {
    if (erro.includes(codigo)) return texto;
  }
  if (/duplicate key/.test(erro) && /doc_types_code/.test(erro)) return "Já existe um tipo com esse código.";
  return null;
}
