import type { Situacao } from "./regras";

/**
 * A NOTA DE CONFORMIDADE (DOC3) — o que a TELA faz com ela.
 *
 * ⚠️ A CONTA NÃO MORA AQUI. Ela é do banco (`_doc_score_of`, 5003), sobre as
 * mesmas linhas do checklist: o painel da unidade, a fotografia diária e o
 * painel da rede leem a mesma função. Aqui ficam só a apresentação (cores,
 * frases), a ordem do "o que fazer agora", os pontos do gráfico e a decisão de
 * o que entra no dossiê.
 */

export type Banda = "verde" | "amarelo" | "vermelho" | "sem_nota";

export const BANDA_ROTULO: Record<Banda, string> = {
  verde: "Verde",
  amarelo: "Amarelo",
  vermelho: "Vermelho",
  sem_nota: "Sem nota",
};

export const BANDA_TOM: Record<Banda, string> = {
  verde: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  amarelo: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  vermelho: "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-200",
  sem_nota: "bg-muted text-muted-foreground",
};

/** A célula do mapa de calor: a mesma paleta, um pouco mais forte. */
export const BANDA_CELULA: Record<Banda, string> = {
  verde: "bg-emerald-200/70 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-100",
  amarelo: "bg-amber-200/70 text-amber-950 dark:bg-amber-500/25 dark:text-amber-100",
  vermelho: "bg-red-200/70 text-red-950 dark:bg-red-500/25 dark:text-red-100",
  sem_nota: "bg-muted/60 text-muted-foreground",
};

export function lerBanda(v: unknown): Banda {
  return v === "verde" || v === "amarelo" || v === "vermelho" ? v : "sem_nota";
}

export type Contagens = {
  em_dia: number;
  a_vencer: number;
  em_renovacao: number;
  em_conferencia: number;
  pendente: number;
  devolvido: number;
  vencido: number;
  nao_se_aplica: number;
};

export type NotaDaCategoria = {
  id: string | null;
  name: string;
  position: number;
  score: number;
  band: Banda;
  earned: number;
  possible: number;
};

export type Critico = { code: string; name: string; situacao: Situacao };

export type Nota = {
  score: number | null;
  band: Banda;
  earned: number;
  possible: number;
  counts: Contagens;
  categories: NotaDaCategoria[];
  critical: Critico[];
};

const ZERO: Contagens = {
  em_dia: 0,
  a_vencer: 0,
  em_renovacao: 0,
  em_conferencia: 0,
  pendente: 0,
  devolvido: 0,
  vencido: 0,
  nao_se_aplica: 0,
};

/** O que o banco devolve (numeric vira texto pela API) → números. */
export function lerNota(linha: Record<string, unknown> | null | undefined): Nota | null {
  if (!linha) return null;
  const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
  const counts = { ...ZERO, ...((linha.counts as Partial<Contagens>) ?? {}) };
  for (const k of Object.keys(counts) as (keyof Contagens)[]) counts[k] = Number(counts[k]) || 0;
  const categories = ((linha.categories as Record<string, unknown>[]) ?? []).map((c) => ({
    id: (c.id as string) ?? null,
    name: String(c.name ?? ""),
    position: Number(c.position ?? 0),
    score: Number(c.score ?? 0),
    band: lerBanda(c.band),
    earned: Number(c.earned ?? 0),
    possible: Number(c.possible ?? 0),
  }));
  return {
    score: num(linha.score),
    band: lerBanda(linha.band),
    earned: Number(linha.earned ?? 0),
    possible: Number(linha.possible ?? 0),
    counts,
    categories,
    critical: ((linha.critical as Critico[]) ?? []).map((c) => ({ code: c.code, name: c.name, situacao: c.situacao })),
  };
}

export function textoDaNota(score: number | null): string {
  return score === null ? "—" : `${score.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

const SITUACAO_CRITICA: Partial<Record<Situacao, string>> = {
  vencido: "vencido",
  pendente: "pendente",
  devolvido: "devolvido",
};

/** A frase do porquê da cor (a mesma regra do banco, dita em palavras). */
export function fraseDaCor(nota: Nota): string {
  if (nota.band === "sem_nota") return "Nenhum documento exigido nesta unidade ainda.";
  if (nota.critical.length > 0) {
    const [primeiro, ...resto] = nota.critical;
    const um = `${primeiro.name} ${SITUACAO_CRITICA[primeiro.situacao] ?? primeiro.situacao}`;
    return resto.length === 0
      ? `Vermelho: ${um}. Documento que impede a unidade de funcionar.`
      : `Vermelho: ${um} e mais ${resto.length} documento(s) que impedem a unidade de funcionar.`;
  }
  if (nota.band === "vermelho") return "Vermelho: a nota está abaixo de 70%.";
  if (nota.band === "amarelo") return "Amarelo: entre 70% e 90%, sem documento crítico falhando.";
  return "Verde: 90% ou mais, sem documento crítico falhando.";
}

// ---------------------------------------------------------------------------
// O QUE FAZER AGORA
// ---------------------------------------------------------------------------

/** Dentro do mesmo peso: vencido, devolvido, pendente, a vencer. */
const ORDEM_DA_SITUACAO: Partial<Record<Situacao, number>> = {
  vencido: 0,
  devolvido: 1,
  pendente: 2,
  a_vencer: 3,
};

type ItemDeAcao = { criticality: number; situacao: Situacao; days_left?: number | null; type_name: string };

/** Os itens que estão tirando (ou vão tirar) nota, do que mais pesa ao que menos. */
export function oQueFazerAgora<T extends ItemDeAcao>(itens: T[], limite = 15): T[] {
  return itens
    .filter((i) => ORDEM_DA_SITUACAO[i.situacao] !== undefined)
    .sort(
      (a, b) =>
        b.criticality - a.criticality ||
        (ORDEM_DA_SITUACAO[a.situacao] ?? 9) - (ORDEM_DA_SITUACAO[b.situacao] ?? 9) ||
        (a.days_left ?? 99999) - (b.days_left ?? 99999) ||
        a.type_name.localeCompare(b.type_name, "pt-BR"),
    )
    .slice(0, limite);
}

// ---------------------------------------------------------------------------
// A EVOLUÇÃO: um ponto por semana
// ---------------------------------------------------------------------------

export type Ponto = { day: string; score: number | null };

/** Da fotografia diária, um ponto por semana (o último dia de cada semana). */
export function pontosSemanais(serie: Ponto[]): Ponto[] {
  const porSemana = new Map<string, Ponto>();
  for (const p of [...serie].sort((a, b) => a.day.localeCompare(b.day))) {
    const d = new Date(`${p.day}T12:00:00Z`);
    const dow = (d.getUTCDay() + 6) % 7; // segunda = 0
    const segunda = new Date(d.getTime() - dow * 86_400_000).toISOString().slice(0, 10);
    porSemana.set(segunda, p);
  }
  return [...porSemana.values()];
}

// ---------------------------------------------------------------------------
// O DOSSIÊ DE FISCALIZAÇÃO
// ---------------------------------------------------------------------------

export const ORGAOS = ["vigilancia", "cro", "bombeiros", "trabalho", "prefeitura"] as const;
export type Orgao = (typeof ORGAOS)[number];

export const ORGAO_ROTULO: Record<Orgao, string> = {
  vigilancia: "Vigilância Sanitária",
  cro: "CRO",
  bombeiros: "Bombeiros",
  trabalho: "Fiscalização do Trabalho",
  prefeitura: "Prefeitura",
};

export function lerOrgao(v: unknown): Orgao | null {
  return typeof v === "string" && (ORGAOS as readonly string[]).includes(v) ? (v as Orgao) : null;
}

/** Acima disso, o dossiê sai só com capa e índice (limite de memória da nuvem). */
export const LIMITE_DO_DOSSIE = 40 * 1024 * 1024;

/** Formatos que entram no PDF: PDF inteiro; JPG e PNG viram página. */
export function formatoQueEntra(mime: string | null | undefined): "pdf" | "jpg" | "png" | null {
  const m = (mime ?? "").toLowerCase();
  if (m === "application/pdf") return "pdf";
  if (m === "image/jpeg" || m === "image/jpg") return "jpg";
  if (m === "image/png") return "png";
  return null;
}

export type ItemDoDossie = {
  type_code: string;
  type_name: string;
  criticality: number;
  situacao: Situacao;
  motivo: string | null;
  document_code: string | null;
  valid_until: string | null;
  visible: boolean;
  file_path: string | null;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
  has_text: boolean;
  renewal_number: string | null;
  renewal_file_path: string | null;
  renewal_file_mime: string | null;
  renewal_file_size: number | null;
};

export type Anexo = { path: string; formato: "pdf" | "jpg" | "png"; tamanho: number; titulo: string };

export type LinhaDoIndice = {
  code: string;
  name: string;
  situacao: Situacao;
  valid_until: string | null;
  /** A validade já passou (comparada com o dia do dossiê). Em renovação pode
   *  estar dos dois jeitos: o protocolo pode vir antes do vencimento. */
  ja_venceu: boolean;
  /** Os anexos que entram por este item (vazio = só no índice). */
  anexos: Anexo[];
  /** Por que não entrou (ou o que acompanha). Nulo quando entrou sem ressalva. */
  nota: string | null;
};

/**
 * O que entra no dossiê, item a item. Vencido NÃO entra como se valesse; em
 * renovação entra o protocolo junto com a versão atual (vencida ou ainda em
 * vigor, conforme a data — `hoje` é o dia do dossiê, no relógio do Brasil); o que a pessoa não
 * pode ver (e o nível pessoal) fica sob guarda da unidade.
 */
export function planoDoDossie(itens: ItemDoDossie[], hoje: string): { linhas: LinhaDoIndice[]; total: number } {
  let total = 0;
  const linhas = itens.map((i): LinhaDoIndice => {
    const jaVenceu = !!i.valid_until && i.valid_until < hoje;
    const base = { code: i.type_code, name: i.type_name, situacao: i.situacao, valid_until: i.valid_until, ja_venceu: jaVenceu };
    if (!i.visible) return { ...base, anexos: [], nota: "Sob guarda da unidade (documento com acesso restrito)." };
    if (i.situacao === "nao_se_aplica") return { ...base, anexos: [], nota: `Motivo: ${i.motivo ?? "dispensa aprovada"}.` };
    // DOC5a: linha de pessoa em implantação traz só a contagem (o motivo).
    if (i.situacao === "em_implantacao") return { ...base, anexos: [], nota: i.motivo ?? "Documentos por pessoa, em implantação." };
    if (i.situacao === "pendente") return { ...base, anexos: [], nota: "Ainda não enviado." };
    if (i.situacao === "devolvido") return { ...base, anexos: [], nota: "A versão enviada foi devolvida pela franqueadora; falta a nova." };
    if (i.situacao === "em_conferencia") return { ...base, anexos: [], nota: "Enviado, aguardando a conferência da franqueadora." };
    if (i.situacao === "vencido") return { ...base, anexos: [], nota: "Não incluído no dossiê." };

    const anexos: Anexo[] = [];
    const notas: string[] = [];
    if (i.situacao === "em_renovacao" && i.renewal_file_path) {
      const f = formatoQueEntra(i.renewal_file_mime);
      if (f) anexos.push({ path: i.renewal_file_path, formato: f, tamanho: i.renewal_file_size ?? 0, titulo: `Protocolo de renovação ${i.renewal_number ?? ""}`.trim() });
      else notas.push("Protocolo de renovação em formato que não entra no PDF: consultar na ficha.");
    }
    const f = formatoQueEntra(i.file_mime);
    if (i.file_path && f) anexos.push({ path: i.file_path, formato: f, tamanho: i.file_size ?? 0, titulo: i.situacao !== "em_renovacao" ? "Documento" : jaVenceu ? "Versão anterior (vencida)" : "Versão em vigor" });
    else if (i.file_path) notas.push(`Arquivo em formato que não entra no PDF (${i.file_name ?? "Word"}): consultar na ficha ${i.document_code ?? ""}.`.replace(" .", "."));
    else if (i.has_text) notas.push(`Texto escrito no sistema: consultar na ficha ${i.document_code ?? ""}.`.replace(" .", "."));
    else notas.push("Sem arquivo anexado.");
    for (const a of anexos) total += a.tamanho;
    return { ...base, anexos, nota: notas.length ? notas.join(" ") : null };
  });
  return { linhas, total };
}

// ---------------------------------------------------------------------------
// PAINEL DA REDE: filtros e colunas do mapa
// ---------------------------------------------------------------------------

export type UnidadeNoPainel = {
  clinic_id: string;
  clinic_name: string;
  clinic_type: string;
  state: string | null;
  city: string | null;
  day: string | null;
  computed_at: string | null;
  nota: Nota | null;
};

export function filtrarUnidades(
  unidades: UnidadeNoPainel[],
  f: { estado?: string | null; cidade?: string | null; cor?: Banda | null },
): UnidadeNoPainel[] {
  return unidades.filter(
    (u) =>
      (!f.estado || u.state === f.estado) &&
      (!f.cidade || u.city === f.cidade) &&
      (!f.cor || (u.nota?.band ?? "sem_nota") === f.cor),
  );
}

/** As colunas do mapa: as categorias que aparecem em alguma unidade, na ordem do catálogo. */
export function colunasDoMapa(unidades: UnidadeNoPainel[]): { id: string | null; name: string }[] {
  const vistas = new Map<string, { id: string | null; name: string; position: number }>();
  for (const u of unidades) for (const c of u.nota?.categories ?? []) vistas.set(c.id ?? c.name, { id: c.id, name: c.name, position: c.position });
  return [...vistas.values()].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "pt-BR"));
}

/** A ordem do mapa: pior primeiro (quem precisa de atenção), ou por nome. */
export function ordenarUnidades(unidades: UnidadeNoPainel[], ordem: "pior" | "melhor" | "nome"): UnidadeNoPainel[] {
  const nota = (u: UnidadeNoPainel) => u.nota?.score ?? null;
  const peso = (u: UnidadeNoPainel) => ({ vermelho: 0, amarelo: 1, verde: 2, sem_nota: 3 })[u.nota?.band ?? "sem_nota"];
  return [...unidades].sort((a, b) => {
    if (ordem === "nome") return a.clinic_name.localeCompare(b.clinic_name, "pt-BR");
    const na = nota(a);
    const nb = nota(b);
    if (na === null && nb === null) return a.clinic_name.localeCompare(b.clinic_name, "pt-BR");
    if (na === null) return 1;
    if (nb === null) return -1;
    if (ordem === "melhor") return nb - na || a.clinic_name.localeCompare(b.clinic_name, "pt-BR");
    return peso(a) - peso(b) || na - nb || a.clinic_name.localeCompare(b.clinic_name, "pt-BR");
  });
}

/** A distribuição por cor e a média (das unidades com nota). */
export function resumoDaRede(unidades: UnidadeNoPainel[]): { media: number | null; verde: number; amarelo: number; vermelho: number; sem_nota: number } {
  const r = { verde: 0, amarelo: 0, vermelho: 0, sem_nota: 0 };
  const notas: number[] = [];
  for (const u of unidades) {
    r[u.nota?.band ?? "sem_nota"]++;
    if (u.nota?.score !== null && u.nota?.score !== undefined) notas.push(u.nota.score);
  }
  const media = notas.length ? Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10 : null;
  return { media, ...r };
}

// ---------------------------------------------------------------------------
// DOSSIÊ: a relação da equipe e os laudos por equipamento (DOC5b, H13)
// ---------------------------------------------------------------------------

export type DocumentoDoDossie = {
  rotulo: string;
  type_code: string;
  type_name: string;
  situacao: Situacao;
  valid_until: string | null;
  visible: boolean;
  document_code: string | null;
  file_path: string | null;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
};

/**
 * Uma linha do índice por documento de pessoa ou de equipamento, com o MESMO
 * critério dos documentos da unidade: só o que está em vigor entra como
 * anexo; o que quem gera não pode ver fica sob guarda da unidade.
 */
export function planoDoDossieExtra(itens: DocumentoDoDossie[], hoje: string): { linhas: LinhaDoIndice[]; total: number } {
  let total = 0;
  const linhas = itens.map((i): LinhaDoIndice => {
    const jaVenceu = !!i.valid_until && i.valid_until < hoje;
    const base = {
      code: i.type_code,
      name: `${i.type_name} — ${i.rotulo}`,
      situacao: i.situacao,
      valid_until: i.valid_until,
      ja_venceu: jaVenceu,
    };
    if (!i.visible) return { ...base, anexos: [], nota: "Sob guarda da unidade (documento com acesso restrito)." };
    if (i.situacao === "pendente") return { ...base, anexos: [], nota: "Ainda não enviado." };
    if (i.situacao === "devolvido") return { ...base, anexos: [], nota: "A versão enviada foi devolvida; falta a nova." };
    if (i.situacao === "em_conferencia") return { ...base, anexos: [], nota: "Enviado, aguardando a conferência." };
    if (i.situacao === "vencido") return { ...base, anexos: [], nota: "Não incluído no dossiê." };
    const f = formatoQueEntra(i.file_mime);
    if (i.file_path && f) {
      total += i.file_size ?? 0;
      return { ...base, anexos: [{ path: i.file_path, formato: f, tamanho: i.file_size ?? 0, titulo: "Documento" }], nota: null };
    }
    if (i.file_path) return { ...base, anexos: [], nota: `Arquivo em formato que não entra no PDF: consultar na ficha ${i.document_code ?? ""}.`.replace(" .", ".") };
    return { ...base, anexos: [], nota: "Sem arquivo anexado." };
  });
  return { linhas, total };
}
