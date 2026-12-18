// MÓDULO DOCUMENTOS — POPs e orientações (DOC4a, migração 5004).
//
// A verdade mora no BANCO: quem escreve, quem aprova, o público (uma regra,
// não uma lista de nomes), a confirmação de leitura e os marcos dos avisos.
// Aqui ficam os textos, os rótulos e as contas que a tela mostra ANTES de
// perguntar ao banco. Onde há espelho do banco (prazo de 15 dias, lembrete
// aos 10, caminho do arquivo), o teste prende os dois.

import { ROLE_LABELS, type UserRole } from "@/lib/roles";
import { TIPOS_DE_ARQUIVO, mensagemDoBanco } from "@/lib/documentos/regras";

/** Prazo para ler e confirmar, contado da publicação (ou de quando a pessoa chegou). G6. */
export const PRAZO_DE_LEITURA_DIAS = 15;
/** O lembrete sai aos 10 dias sem confirmar. G6. */
export const LEMBRETE_DE_LEITURA_DIAS = 10;

export type SituacaoDoNormativo =
  | "rascunho"
  | "em_revisao"
  | "aguardando_aprovacao"
  | "publicado"
  | "revisao_vencida"
  | "obsoleto";

const SITUACOES: SituacaoDoNormativo[] = [
  "rascunho", "em_revisao", "aguardando_aprovacao", "publicado", "revisao_vencida", "obsoleto",
];

/** Desconhecido vira "rascunho" (nunca "publicado"). */
export function normalizarSituacaoDoNormativo(valor: string | null | undefined): SituacaoDoNormativo {
  return (SITUACOES as string[]).includes(valor ?? "") ? (valor as SituacaoDoNormativo) : "rascunho";
}

export const SITUACAO_DO_NORMATIVO_ROTULO: Record<SituacaoDoNormativo, string> = {
  rascunho: "Rascunho",
  em_revisao: "Em revisão",
  aguardando_aprovacao: "Aguardando aprovação",
  publicado: "Publicado",
  revisao_vencida: "Revisão vencida",
  obsoleto: "Obsoleto",
};

export const SITUACAO_DO_NORMATIVO_TOM: Record<SituacaoDoNormativo, string> = {
  rascunho: "bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200",
  em_revisao: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200",
  aguardando_aprovacao: "bg-violet-100 text-violet-900 dark:bg-violet-500/20 dark:text-violet-200",
  publicado: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200",
  revisao_vencida: "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200",
  obsoleto: "bg-slate-100 text-slate-500 dark:bg-slate-500/10 dark:text-slate-400",
};

/**
 * A situação que a lista mostra. Um normativo publicado com uma revisão nova
 * em andamento continua "publicado" (a versão em vigor é a que vale); o
 * rascunho aparece ao lado.
 */
export function situacaoNaLista(situacao: string, rascunho: string | null): SituacaoDoNormativo {
  const s = normalizarSituacaoDoNormativo(situacao);
  if (s === "rascunho" && rascunho) return normalizarSituacaoDoNormativo(rascunho);
  return s;
}

/** "POP-ESTER-001 rev. 02". */
export function rotuloDaRevisao(codigoProprio: string, revisao: number | null | undefined): string {
  if (!revisao) return codigoProprio;
  return `${codigoProprio} rev. ${String(revisao).padStart(2, "0")}`;
}

/** A sigla do código próprio: 2 a 8 letras ou números, sem acento. */
export function normalizarSigla(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
}

export function siglaValida(valor: string): boolean {
  return /^[A-Z0-9]{2,8}$/.test(valor);
}

/** Soma dias a uma data "AAAA-MM-DD" (calendário, sem fuso). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const t = new Date(Date.UTC(a, m - 1, d + dias));
  return t.toISOString().slice(0, 10);
}

/** Dias entre duas datas "AAAA-MM-DD" (b − a). */
export function diasEntre(a: string, b: string): number {
  const [a1, a2, a3] = a.split("-").map(Number);
  const [b1, b2, b3] = b.split("-").map(Number);
  return Math.round((Date.UTC(b1, b2 - 1, b3) - Date.UTC(a1, a2 - 1, a3)) / 86_400_000);
}

export type PrazoDaLeitura = {
  ate: string;
  /** Dias que faltam; negativo = atrasada. */
  faltam: number;
  atrasada: boolean;
};

/** O prazo de quem precisa ler, a partir da data em que a leitura passou a contar. */
export function prazoDaLeitura(desde: string, hoje: string): PrazoDaLeitura {
  const ate = somarDias(desde, PRAZO_DE_LEITURA_DIAS);
  const faltam = diasEntre(hoje, ate);
  return { ate, faltam, atrasada: faltam < 0 };
}

export function textoDoPrazo(p: PrazoDaLeitura): string {
  if (p.atrasada) return p.faltam === -1 ? "Atrasada há 1 dia" : `Atrasada há ${-p.faltam} dias`;
  if (p.faltam === 0) return "Vence hoje";
  return p.faltam === 1 ? "Falta 1 dia" : `Faltam ${p.faltam} dias`;
}

/** O caminho do anexo na pasta: normativos / normativo / nome sorteado. O banco confere o começo. */
export function caminhoDoNormativo(normId: string, idSorteado: string, mime: string): string {
  const ext = TIPOS_DE_ARQUIVO[mime];
  if (!ext) throw new Error("Formato não aceito");
  return `normativos/${normId}/${idSorteado}.${ext}`;
}

// ---------------------------------------------------------------------------
// O PÚBLICO (uma regra: funções + lugares)
// ---------------------------------------------------------------------------

export type LugarDoPublico =
  | { level: "rede" }
  | { level: "estado"; state: string }
  | { level: "municipio"; state: string; city: string }
  | { level: "unidade"; clinic_id: string };

/** Os lugares como vêm do banco (`doc_norm_audience_units`). */
export function lerLugares(
  linhas: { level: string; state: string | null; city: string | null; clinic_id: string | null }[],
): LugarDoPublico[] {
  const out: LugarDoPublico[] = [];
  for (const l of linhas) {
    if (l.level === "rede") out.push({ level: "rede" });
    else if (l.level === "estado" && l.state) out.push({ level: "estado", state: l.state });
    else if (l.level === "municipio" && l.state && l.city) out.push({ level: "municipio", state: l.state, city: l.city });
    else if (l.level === "unidade" && l.clinic_id) out.push({ level: "unidade", clinic_id: l.clinic_id });
  }
  return out;
}

export function textoDoLugar(l: LugarDoPublico, nomeDaUnidade: (id: string) => string): string {
  switch (l.level) {
    case "rede":
      return "A rede toda";
    case "estado":
      return `Estado: ${l.state}`;
    case "municipio":
      return `${l.city} (${l.state})`;
    case "unidade":
      return nomeDaUnidade(l.clinic_id);
  }
}

/** "ASB e TSB · Risarte Unidade Teste" — o público numa linha. */
export function resumoDoPublico(
  funcoes: UserRole[],
  lugares: LugarDoPublico[],
  paraPacientes: boolean,
  nomeDaUnidade: (id: string) => string,
): string {
  if (lugares.length === 0) return "Público ainda não definido";
  const quem =
    funcoes.length === 0
      ? "Todas as funções"
      : funcoes.map((r) => rotuloCurtoDaFuncao(r)).join(", ").replace(/, ([^,]*)$/, " e $1");
  const onde = lugares.map((l) => textoDoLugar(l, nomeDaUnidade)).join(", ");
  return `${paraPacientes ? "Para pacientes (a equipe entrega) · " : ""}${quem} · ${onde}`;
}

/** O rótulo sem a explicação entre parênteses: "ASB", não "ASB (Auxiliar em Saúde Bucal)". */
export function rotuloCurtoDaFuncao(r: UserRole): string {
  return ROLE_LABELS[r].replace(/\s*\(.*\)\s*$/, "");
}

// ---------------------------------------------------------------------------
// A CONFIRMAÇÃO
// ---------------------------------------------------------------------------

/**
 * O botão "Li e entendi" só aparece depois de a pessoa abrir o documento
 * (decisão 10): no texto, ao rolar até o fim; no arquivo, ao abri-lo. Não
 * prova que leu, mas impede confirmar sem abrir.
 */
export function podeConfirmar(input: {
  precisaLer: boolean;
  jaLeu: boolean;
  temTexto: boolean;
  temArquivo: boolean;
  chegouAoFim: boolean;
  abriuOArquivo: boolean;
}): boolean {
  if (!input.precisaLer || input.jaLeu) return false;
  const textoOk = !input.temTexto || input.chegouAoFim;
  const arquivoOk = !input.temArquivo || input.abriuOArquivo;
  return textoOk && arquivoOk;
}

// ---------------------------------------------------------------------------
// MENSAGENS DO BANCO
// ---------------------------------------------------------------------------

const MENSAGENS_DO_NORMATIVO: Record<string, string> = {
  TYPE_NOT_NORMATIVE: "Escolha um tipo de documento normativo (POP, plano, protocolo, orientação…).",
  BAD_SIGLA: "A sigla precisa ter de 2 a 8 letras ou números, sem espaço.",
  TITLE_REQUIRED: "Escreva o título.",
  NOT_DRAFT: "Só o rascunho pode ser editado. Abra uma revisão nova.",
  NORM_RETIRED: "Este documento foi retirado (obsoleto).",
  NORM_NOT_FOUND: "Documento não encontrado, ou não foi publicado para você.",
  REVISION_NOT_FOUND: "Revisão não encontrada.",
  AUDIENCE_REQUIRED: "Defina o público (para quem o documento vale) antes de enviar.",
  BAD_AUDIENCE: "O público está incompleto.",
  BAD_REVIEWER: "O revisor precisa ser outra pessoa, que escreve ou aprova documentos.",
  NOT_IN_REVIEW: "Este documento não está em revisão.",
  NOTE_REQUIRED: "Escreva o motivo da devolução.",
  NOT_AWAITING_APPROVAL: "Este documento não está esperando aprovação.",
  AUTHOR_CANNOT_APPROVE: "Quem escreveu ou editou esta revisão não aprova: outra pessoa precisa aprovar.",
  NOT_PUBLISHED: "Este documento ainda não foi publicado.",
  DRAFT_EXISTS: "Já existe uma revisão em andamento.",
  REVISION_IMMUTABLE: "Revisão publicada não se edita: abra uma revisão nova.",
  NOT_CURRENT_REVISION: "Esta revisão não é mais a que está em vigor. Abra o documento de novo.",
  NOT_IN_AUDIENCE: "Este documento não pede confirmação de leitura para você.",
  REASON_REQUIRED: "Escreva o motivo (pelo menos 10 letras).",
  QUESTION_REQUIRED: "Este documento é crítico: cadastre a pergunta de verificação antes de enviar.",
  BAD_QUESTION: "A pergunta precisa de texto (5 a 500 letras), de 2 a 6 opções preenchidas e da resposta certa marcada.",
  ANSWER_REQUIRED: "Responda a pergunta de verificação para confirmar a leitura.",
  BAD_ANSWER: "Escolha uma das opções.",
  NOT_FOR_UNIT: "Este documento não foi publicado para esta unidade.",
  NOTE_TOO_LONG: "O complemento passa de 5 mil letras.",
};

/** Os códigos dos normativos primeiro; depois os do módulo. `null` quando não reconhece. */
export function mensagemDoNormativo(erro: string | null | undefined): string | null {
  if (!erro) return null;
  for (const [codigo, texto] of Object.entries(MENSAGENS_DO_NORMATIVO)) {
    if (erro.includes(codigo)) return texto;
  }
  return mensagemDoBanco(erro);
}

// ---------------------------------------------------------------------------
// A LINHA DO TEMPO E AS REVISÕES
// ---------------------------------------------------------------------------

export const EVENTO_DO_NORMATIVO_ROTULO: Record<string, string> = {
  criado: "Criado",
  enviado_revisao: "Enviado para revisão",
  enviado_aprovacao: "Enviado para aprovação",
  devolvido: "Devolvido para ajuste",
  publicado: "Aprovado e publicado",
  revisado_sem_mudanca: "Revisado, sem mudanças",
  retirado: "Retirado (obsoleto)",
  publico_alterado: "Público alterado",
  rascunho_descartado: "Rascunho descartado",
  nova_revisao: "Revisão nova aberta",
  adotado: "Adotado na unidade",
  complemento_alterado: "Complemento da unidade alterado",
};

export const STATUS_DA_REVISAO_ROTULO: Record<string, string> = {
  rascunho: "Rascunho",
  em_revisao: "Em revisão",
  aguardando_aprovacao: "Aguardando aprovação",
  publicada: "Em vigor",
  substituida: "Substituída",
  descartada: "Descartada",
};

/** A revisão em andamento (rascunho, em revisão ou aguardando aprovação), se houver. */
export function revisaoEmAndamento<T extends { status: string }>(revisoes: T[]): T | null {
  return revisoes.find((r) => ["rascunho", "em_revisao", "aguardando_aprovacao"].includes(r.status)) ?? null;
}

/**
 * O que quem está olhando pode fazer agora. A regra de verdade é do banco
 * (quem escreveu não aprova, só o revisor escolhido revisa); aqui é para
 * mostrar só os botões que fazem sentido.
 */
export function acoesDoNormativo(input: {
  usuario: string;
  podeEscrever: boolean;
  podeAprovar: boolean;
  publicado: boolean;
  retirado: boolean;
  andamento: { status: string; revisorId: string | null; autores: (string | null)[] } | null;
}): {
  editar: boolean;
  enviar: boolean;
  descartar: boolean;
  revisar: boolean;
  aprovar: boolean;
  autorNaoAprova: boolean;
  novaRevisao: boolean;
  revisadoSemMudancas: boolean;
  retirar: boolean;
  publico: boolean;
} {
  const a = input.andamento;
  const nada = {
    editar: false, enviar: false, descartar: false, revisar: false, aprovar: false, autorNaoAprova: false,
    novaRevisao: false, revisadoSemMudancas: false, retirar: false, publico: false,
  };
  if (input.retirado) return nada;
  const ehAutor = !!a && a.autores.includes(input.usuario);
  return {
    editar: !!a && a.status === "rascunho" && input.podeEscrever,
    enviar: !!a && a.status === "rascunho" && input.podeEscrever,
    descartar: !!a && a.status === "rascunho" && input.podeEscrever && input.publicado,
    revisar: !!a && a.status === "em_revisao" && a.revisorId === input.usuario,
    aprovar: !!a && a.status === "aguardando_aprovacao" && input.podeAprovar && !ehAutor,
    autorNaoAprova: !!a && a.status === "aguardando_aprovacao" && input.podeAprovar && ehAutor,
    novaRevisao: !a && input.publicado && input.podeEscrever,
    revisadoSemMudancas: input.publicado && input.podeAprovar,
    retirar: input.podeAprovar,
    publico: input.publicado ? input.podeAprovar : input.podeEscrever,
  };
}

// ---------------------------------------------------------------------------
// DOC4b (5006): A PERGUNTA, A ADOÇÃO E A LEITURA NOS PAINÉIS
// ---------------------------------------------------------------------------

/** Os limites da pergunta de verificação — os mesmos do banco (`doc_norm_set_question`). */
export const PERGUNTA_MIN_LETRAS = 5;
export const PERGUNTA_MAX_LETRAS = 500;
export const OPCOES_MIN = 2;
export const OPCOES_MAX = 6;

export type PerguntaDeVerificacao = { pergunta: string; opcoes: string[]; certa: number | null };

/**
 * O que falta na pergunta (ou `null` se está pronta). A pergunta vazia é
 * "sem pergunta" e é válida (o banco só exige no crítico, ao enviar).
 * `certa` é a posição da opção, contando de 1, como no banco.
 */
export function problemaDaPergunta(p: PerguntaDeVerificacao): string | null {
  const pergunta = p.pergunta.trim();
  if (!pergunta) return null;
  if (pergunta.length < PERGUNTA_MIN_LETRAS) return "Escreva a pergunta.";
  if (pergunta.length > PERGUNTA_MAX_LETRAS) return `A pergunta passa de ${PERGUNTA_MAX_LETRAS} letras.`;
  const opcoes = p.opcoes.map((o) => o.trim());
  if (opcoes.some((o) => !o)) return "Preencha todas as opções ou tire a que sobrou.";
  if (opcoes.length < OPCOES_MIN || opcoes.length > OPCOES_MAX) return `Use de ${OPCOES_MIN} a ${OPCOES_MAX} opções.`;
  if (!p.certa || p.certa < 1 || p.certa > opcoes.length) return "Marque qual opção é a certa.";
  return null;
}

/** "3 de 4 leram" — e "ninguém precisa ler" quando o público é zero. */
export function textoDaLeitura(leram: number, publico: number): string {
  if (publico <= 0) return "ninguém precisa ler";
  if (publico === 1) return leram >= 1 ? "1 de 1 leu" : "0 de 1 leu";
  return `${leram} de ${publico} leram`;
}

/** Percentual inteiro, para o selo. `null` quando ninguém precisa ler (nunca "0%"). */
export function percentualDaLeitura(leram: number, publico: number): number | null {
  if (publico <= 0) return null;
  return Math.floor((100 * leram) / publico);
}

/** O tom do percentual: verde a partir de 90%, âmbar de 70%, vermelho abaixo. A régua da nota (5003). */
export function tomDaLeitura(pct: number | null): "verde" | "amarelo" | "vermelho" | "neutro" {
  if (pct === null) return "neutro";
  if (pct >= 90) return "verde";
  if (pct >= 70) return "amarelo";
  return "vermelho";
}

/**
 * A ciência da equipe sobre a Série (SAN-04, G9): o percentual de leitura dos
 * normativos da Série na unidade. Até a DOC5, ela não entra na nota.
 */
export function cienciaDaSerie(
  linhas: { serie_item: number | null; for_patients: boolean; publico: number; leram: number }[],
): { publico: number; leram: number; pct: number | null } {
  const serie = linhas.filter((l) => l.serie_item != null && !l.for_patients);
  const publico = serie.reduce((s, l) => s + l.publico, 0);
  const leram = serie.reduce((s, l) => s + l.leram, 0);
  return { publico, leram, pct: percentualDaLeitura(leram, publico) };
}

/** A situação da adoção de um documento na unidade, em palavras. */
export function textoDaAdocao(l: {
  for_patients: boolean;
  adopted: boolean;
  adopted_rev_no: number | null;
  rev_no: number;
}): { texto: string; falta: boolean } {
  if (l.for_patients) return { texto: "Orientação para pacientes: não se adota", falta: false };
  if (l.adopted) return { texto: `Adotado (rev. ${String(l.adopted_rev_no ?? l.rev_no).padStart(2, "0")})`, falta: false };
  if (l.adopted_rev_no) {
    return { texto: `Adotada a rev. ${String(l.adopted_rev_no).padStart(2, "0")}: a revisão nova pede adoção`, falta: true };
  }
  return { texto: "Falta adotar", falta: true };
}

/**
 * O item do checklist que a Série de Boas Práticas cumpre pelos normativos
 * (G9, 5006). O mesmo código que a `_doc_checklist_raw` olha.
 */
export const SERIE_NO_CHECKLIST = "SAN-03";

/**
 * Os documentos com pior leitura (painel da rede): revisão vencida primeiro,
 * depois o menor percentual e o maior número de atrasados. Orientação para
 * pacientes e documento sem ninguém para ler ficam no fim.
 */
export function piorLeitura<
  T extends { publico: number; leram: number; atrasados: number; review_overdue: boolean; for_patients: boolean; own_code: string },
>(docs: T[], limite = 10): T[] {
  const pct = (d: T) => (d.for_patients ? null : percentualDaLeitura(d.leram, d.publico));
  return [...docs]
    .sort((a, b) => {
      if (a.review_overdue !== b.review_overdue) return a.review_overdue ? -1 : 1;
      const pa = pct(a);
      const pb = pct(b);
      if ((pa === null) !== (pb === null)) return pa === null ? 1 : -1;
      return (pa ?? 0) - (pb ?? 0) || b.atrasados - a.atrasados || a.own_code.localeCompare(b.own_code, "pt-BR");
    })
    .slice(0, limite);
}
