// O PAINEL DO COORDENADOR CLÍNICO (0439).
//
// Uma tela só com o que depende da decisão do Coordenador e os números da
// unidade. Quem decide o que entra em cada fila é o banco
// (`coordinator_panel`, `coordinator_panel_list`); este arquivo só dá nome,
// ordem, prioridade e a ação rápida de cada linha.
//
// ⚠️ Este arquivo entra no navegador (`painel.tsx`): nada de `@/lib/auth` aqui.
// A permissão fica em `painel-coordenador-access.ts`.

import type { JourneyPhase } from "@/lib/journey";

export type ChaveDaFila = "planos" | "decisoes" | "reavaliacoes" | "contatos" | "planejamento" | "riscos";

export type ItemDaFila = {
  ref: string;
  client_id: string;
  nome: string;
  desde: string | null;
  // planos
  quem?: string;
  dias_uteis?: number;
  complemento?: boolean;
  // decisões e reavaliações
  escopo?: string;
  notas?: string | null;
  tem_horario?: boolean;
  horario?: string | null;
  // contatos
  tipo?: "fim" | "abandono";
  tentativas?: number;
  // planejamento
  fase?: JourneyPhase;
  /** 0442 (OC-00034): a mensagem que o Centro de Planejamento deixou. */
  motivo?: string | null;
  // riscos
  codigo?: string | null;
};

export type Indicadores = {
  sem_horario: number;
  sem_horario_30: number;
  retorno_vencido: number;
  sem_proximo_passo: number;
  em_tratamento: number;
  aguardando_inicio: number;
  fecharam: number;
  atendimentos: number;
  avaliacoes_feitas: number;
  faltas: number;
  refacoes_abertas: number;
  satisfacao_respostas: number;
  satisfacao_satisfeitos: number;
  queixas: number;
  qualidade_total: number;
  qualidade_aprovados: number;
};

export type LinhaDoDentista = {
  id: string;
  nome: string;
  atendimentos: number;
  planos_esperando: number;
  refacoes: number;
  qualidade_total: number;
  qualidade_aprovados: number;
  satisfacao_respostas: number;
  satisfacao_satisfeitos: number;
};

export type DadosDoPainel = {
  hoje: string;
  de: string;
  ate: string;
  filas: Record<ChaveDaFila, ItemDaFila[]>;
  fases: Partial<Record<JourneyPhase, number>>;
  agora: { aguardando: number; minhas_avaliacoes: number; atendimentos_hoje: number };
  indicadores: Indicadores;
  dentistas: LinhaDoDentista[];
};

export type LinhaDaLista = {
  client_id: string;
  full_name: string;
  journey_phase: JourneyPhase;
  detail: string | null;
  ref_at: string | null;
  ref_date: string | null;
};

/** D: a tarefa parada há 3 dias úteis ou mais está atrasada (o mesmo prazo da 0427). */
export const DIAS_UTEIS_DE_ATRASO = 3;

export type Prioridade = "alta" | "atencao" | "rotina";

export const PRIORIDADE_LABEL: Record<Prioridade, string> = {
  alta: "Prioridade alta",
  atencao: "Atenção",
  rotina: "Rotina",
};

export type Fila = {
  chave: ChaveDaFila;
  rotulo: string;
  prioridade: Prioridade;
  /** A frase da lista quando a fila está vazia. */
  vazia: string;
};

/** A ordem da tela: o que trava outra pessoa vem primeiro. */
export const FILAS: Fila[] = [
  { chave: "planos", rotulo: "Planos para aprovar", prioridade: "alta", vazia: "Nenhum plano esperando a sua aprovação." },
  { chave: "decisoes", rotulo: "Decisões do fim", prioridade: "alta", vazia: "Nenhuma decisão do fim do tratamento esperando você." },
  { chave: "reavaliacoes", rotulo: "Reavaliações", prioridade: "atencao", vazia: "Nenhuma reavaliação em aberto." },
  { chave: "contatos", rotulo: "Contatos a fazer", prioridade: "atencao", vazia: "Nenhum cliente esperando o seu contato." },
  { chave: "planejamento", rotulo: "Centro de planejamento", prioridade: "rotina", vazia: "Nenhum caso devolvido pelo Centro de Planejamento." },
  { chave: "riscos", rotulo: "Riscos a registrar", prioridade: "rotina", vazia: "Nenhum cancelamento esperando o registro dos riscos." },
];

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** A linha de baixo de cada fila: o que mais importa saber antes de abrir. */
export function resumoDaFila(chave: ChaveDaFila, itens: ItemDaFila[]): string {
  if (itens.length === 0) return "tudo em dia";
  switch (chave) {
    case "planos": {
      const atrasados = itens.filter((i) => (i.dias_uteis ?? 0) >= DIAS_UTEIS_DE_ATRASO).length;
      return atrasados > 0 ? `${atrasados} há ${DIAS_UTEIS_DE_ATRASO} dias úteis ou mais` : "enviados pelo dentista planner";
    }
    case "decisoes":
      return "dentista não soube definir";
    case "reavaliacoes": {
      const sem = itens.filter((i) => !i.tem_horario).length;
      return sem > 0 ? `${sem} sem horário` : "todas com horário marcado";
    }
    case "contatos": {
      const ab = itens.filter((i) => i.tipo === "abandono").length;
      return ab > 0 ? `${ab} de abandono` : "feedback do fim do tratamento";
    }
    case "planejamento":
      return plural(itens.length, "caso devolvido a você", "casos devolvidos a você");
    case "riscos":
      return plural(itens.length, "cancelamento esperando", "cancelamentos esperando");
  }
}

/** A fila tem item atrasado? (o número fica em bordô) */
export function filaAtrasada(chave: ChaveDaFila, itens: ItemDaFila[]): boolean {
  if (itens.length === 0) return false;
  if (chave === "planos" || chave === "decisoes") return true;
  return false;
}

/** A primeira fila com pendência (é a que abre sozinha). */
export function filaInicial(filas: Record<ChaveDaFila, ItemDaFila[]>): ChaveDaFila {
  return FILAS.find((f) => (filas[f.chave]?.length ?? 0) > 0)?.chave ?? "planos";
}

export function totalDePendencias(filas: Record<ChaveDaFila, ItemDaFila[]>): { total: number; filas: number } {
  let total = 0;
  let n = 0;
  for (const f of FILAS) {
    const k = filas[f.chave]?.length ?? 0;
    total += k;
    if (k > 0) n += 1;
  }
  return { total, filas: n };
}

const ESCOPO: Record<string, string> = {
  plano: "plano de tratamento",
  venda_direta: "venda direta",
  ortodontia: "ortodontia",
  urgencia: "urgência",
  cancelamento: "plano cancelado",
};

export type Acao = {
  rotulo: string;
  href: string;
  principal?: boolean;
  /** OC-00194 (0440): em vez de abrir a Agenda, pede o horário à Recepção. */
  pedido?: { clientId: string; tipo: string | null };
};

/**
 * OC-00194: quem marca horário é a Recepção (e a SDR). Para quem vê o painel
 * e não agenda (Coordenador, Gerente), o "Agendar" vira "Pedir à recepção" —
 * abrir a Agenda não serviria: o formulário só aparece para quem agenda.
 */
export function acoesParaQuem(acoes: Acao[], podeAgendar: boolean): Acao[] {
  if (podeAgendar) return acoes;
  return acoes.map((a) => {
    const m = a.href.match(/^\/agenda\?cliente=([0-9a-f-]{36})(?:&tipo=([a-z_]+))?$/i);
    if (!m) return a;
    return { ...a, rotulo: "Pedir à recepção", pedido: { clientId: m[1], tipo: m[2] ?? null } };
  });
}

export type LinhaPronta = {
  detalhe: string;
  /** Selo em destaque (bordô quando `urgente`). */
  selo: string | null;
  urgente: boolean;
  acoes: Acao[];
};

/** "há 4 dias úteis", "ontem", "hoje". */
export function haDiasUteis(dias: number | undefined): string {
  const d = dias ?? 0;
  if (d <= 0) return "hoje";
  if (d === 1) return "há 1 dia útil";
  return `há ${d} dias úteis`;
}

/** Dias corridos desde uma data (para "há N dias"). */
export function haDias(iso: string | null, agoraMs: number): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const d = Math.max(0, Math.floor((agoraMs - t) / 86_400_000));
  return d === 0 ? "hoje" : d === 1 ? "há 1 dia" : `há ${d} dias`;
}

/** O que cada linha de fila mostra e os botões de ação rápida. */
export function linhaDaFila(chave: ChaveDaFila, i: ItemDaFila, agoraMs: number): LinhaPronta {
  const ficha: Acao = { rotulo: "Ficha", href: `/prontuarios/${i.client_id}` };
  switch (chave) {
    case "planos": {
      const urgente = (i.dias_uteis ?? 0) >= DIAS_UTEIS_DE_ATRASO;
      return {
        detalhe: i.quem ?? "Planner",
        selo: `enviado ${haDiasUteis(i.dias_uteis)}${i.complemento ? " · complemento" : ""}`,
        urgente,
        acoes: [{ rotulo: "Abrir plano", href: `/prontuarios/${i.client_id}?aba=plano`, principal: true }, ficha],
      };
    }
    case "decisoes": {
      const urgente = (i.dias_uteis ?? 0) >= DIAS_UTEIS_DE_ATRASO;
      return {
        detalhe: `Terminou: ${ESCOPO[i.escopo ?? ""] ?? "tratamento"}${i.notas ? ` · “${i.notas}”` : ""}`,
        selo: `esperando ${haDiasUteis(i.dias_uteis)}`,
        urgente,
        acoes: [{ rotulo: "Decidir", href: `/prontuarios/${i.client_id}`, principal: true }],
      };
    }
    case "reavaliacoes": {
      const porProcedimento = i.escopo === "plano";
      return {
        detalhe: `Terminou: ${ESCOPO[i.escopo ?? ""] ?? "tratamento"}`,
        selo: i.tem_horario ? "com horário marcado" : "sem horário",
        urgente: !i.tem_horario,
        acoes: [
          porProcedimento
            ? { rotulo: "Avaliar", href: `/avaliacao/${i.client_id}`, principal: true }
            : { rotulo: "Registrar", href: `/prontuarios/${i.client_id}`, principal: true },
          ...(i.tem_horario ? [] : [{ rotulo: "Agendar", href: `/agenda?cliente=${i.client_id}&tipo=reevaluation` }]),
          ficha,
        ],
      };
    }
    case "contatos": {
      const t = i.tentativas ?? 0;
      return {
        detalhe: i.tipo === "abandono" ? "Possível abandono de tratamento" : "Feedback do fim do tratamento",
        selo: t > 0 ? `${t} tentativa(s)` : (haDias(i.desde, agoraMs) ?? null),
        urgente: i.tipo === "abandono",
        acoes: [{ rotulo: "Registrar contato", href: `/prontuarios/${i.client_id}`, principal: true }],
      };
    }
    case "planejamento":
      return {
        detalhe: i.fase === "reevaluation" ? "Devolvido para a Reavaliação" : "Devolvido para a Avaliação",
        selo: haDias(i.desde, agoraMs),
        urgente: false,
        acoes: [{ rotulo: "Abrir avaliação", href: `/avaliacao/${i.client_id}`, principal: true }, ficha],
      };
    case "riscos":
      return {
        detalhe: `Cancelamento ${i.codigo ?? ""}: procedimento começado e não terminado`,
        selo: haDias(i.desde, agoraMs),
        urgente: true,
        acoes: [
          { rotulo: "Registrar riscos", href: `/prontuarios/${i.client_id}`, principal: true },
          { rotulo: "Ver termo", href: `/cancelamentos/${i.ref}/termo` },
        ],
      };
  }
}

/** As fases sob a responsabilidade do Coordenador (JORNADA.md §1). */
export const FASES_DO_COORDENADOR: JourneyPhase[] = ["clinical_conversion", "treatment_start", "reevaluation", "follow_up"];

export const NOME_CURTO_DA_FASE: Record<JourneyPhase, string> = {
  acquisition: "Aquisição",
  clinical_conversion: "Avaliação",
  planning_center: "Planejamento",
  commercial_conversion: "Comercial",
  treatment_start: "Tratamento",
  reevaluation: "Reavaliação",
  follow_up: "Acompanhamento",
};

/** Percentual inteiro, ou null quando não há base (mostra "—", nunca 0%). */
export function pct(parte: number, total: number): number | null {
  if (!total || total <= 0) return null;
  return Math.round((parte / total) * 100);
}

export const MOTIVO_DA_LISTA: Record<string, string> = {
  sessoes_sem_horario: "sessões pendentes sem horário",
  ortodontia_suspensa: "ortodontia suspensa",
  ortodontia_sem_inicio: "ortodontia aguardando início",
  complemento_parado: "plano complementar parado",
  reavaliacao_sem_horario: "reavaliação sem horário",
  sem_tratamento_pendente: "nada pendente, ainda na Fase 5",
};

/** A ação rápida de uma linha das listas de fase e de indicador. */
export function acoesDaLista(chave: string, l: LinhaDaLista): Acao[] {
  const ficha: Acao = { rotulo: "Ficha", href: `/prontuarios/${l.client_id}` };
  const tipo =
    l.journey_phase === "clinical_conversion" ? "evaluation"
    : l.journey_phase === "reevaluation" ? "reevaluation"
    : l.journey_phase === "follow_up" ? "return_visit"
    : "treatment_session";
  const agendar: Acao = { rotulo: "Agendar", href: `/agenda?cliente=${l.client_id}&tipo=${tipo}`, principal: true };
  if (chave === "fecharam") return [ficha];
  if (chave === "fase:clinical_conversion" || chave === "fase:reevaluation")
    return [{ rotulo: "Abrir avaliação", href: `/avaliacao/${l.client_id}`, principal: true }, ficha];
  if (chave.startsWith("fase:") && l.detail === "com horário marcado") return [ficha];
  if (chave === "em_tratamento" && l.detail === "com horário marcado") return [ficha];
  return [agendar, ficha];
}

/** O período do painel: hoje, o mês corrente ou o intervalo escolhido. */
export function periodoDoPainel(
  modo: string | undefined,
  de: string | undefined,
  ate: string | undefined,
  hoje: string
): { modo: "hoje" | "mes" | "periodo"; de: string; ate: string; rotulo: string } {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (modo === "hoje") return { modo: "hoje", de: hoje, ate: hoje, rotulo: "hoje" };
  if (modo === "periodo" && de && ate && iso.test(de) && iso.test(ate) && de <= ate) {
    const br = (d: string) => d.split("-").reverse().join("/");
    return { modo: "periodo", de, ate: ate > hoje ? hoje : ate, rotulo: `${br(de)} a ${br(ate)}` };
  }
  return { modo: "mes", de: hoje.slice(0, 8) + "01", ate: hoje, rotulo: "no mês" };
}
