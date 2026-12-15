// MÓDULO DOCUMENTOS — as regras puras da tela (DOC1).
//
// A verdade mora no BANCO (migração 5001): quem pode, o checklist e a conta da
// validade. Aqui ficam só o que a tela precisa ANTES de perguntar ao banco
// (mostrar a validade que vai ser calculada, recusar o arquivo grande antes de
// subir) e os textos. Onde há espelho do banco, o teste prende os dois.

export type Situacao = "pendente" | "enviado" | "vencido" | "nao_se_aplica" | "fora";
export type TipoDeValidade = "sem_validade" | "informada" | "prazo_padrao" | "opcional";
export type Familia = "comprovante" | "normativo" | "contrato";
export type Dono =
  | "unidade" | "franqueadora" | "estabelecimento" | "profissional"
  | "trabalhador" | "equipamento" | "franqueado" | "parceiro";
export type Sigilo = "equipe" | "gestao" | "restrito" | "pessoal" | "franqueadora";

export const SITUACAO_ROTULO: Record<Situacao, string> = {
  pendente: "Pendente",
  enviado: "Enviado",
  vencido: "Vencido",
  nao_se_aplica: "Não se aplica",
  fora: "Não exigido aqui",
};

/** Cor do selo (classes do tema; com modo escuro). */
export const SITUACAO_TOM: Record<Situacao, string> = {
  pendente: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  enviado: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200",
  vencido: "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200",
  nao_se_aplica: "bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200",
  fora: "bg-slate-100 text-slate-500 dark:bg-slate-500/10 dark:text-slate-400",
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

export function resumoDoChecklist(itens: { situacao: Situacao }[]): ResumoDoChecklist {
  const r: ResumoDoChecklist = { pendente: 0, enviado: 0, vencido: 0, nao_se_aplica: 0, fora: 0, exigidos: 0 };
  for (const i of itens) {
    r[i.situacao] += 1;
    if (i.situacao === "pendente" || i.situacao === "enviado" || i.situacao === "vencido") r.exigidos += 1;
  }
  return r;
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
};

/** Traduz o código do banco; `null` quando não reconhece (nunca inventa). */
export function mensagemDoBanco(erro: string | null | undefined): string | null {
  if (!erro) return null;
  for (const [codigo, texto] of Object.entries(MENSAGENS)) {
    if (erro.includes(codigo)) return texto;
  }
  if (/duplicate key/.test(erro) && /doc_types_code/.test(erro)) return "Já existe um tipo com esse código.";
  return null;
}
