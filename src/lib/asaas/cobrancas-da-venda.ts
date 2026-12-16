// 4012 (spec 19.3): as Cobranças da venda — tipos e textos puros.
import type { BoletosDaVenda } from "@/lib/asaas/forma-dos-boletos";
import { textoDasRecusas } from "@/lib/asaas/prazo-do-cartao";
import type { MedDaCobranca } from "@/lib/asaas/med";

export type CobrancaDaParcela = {
  id: string;
  status: string;
  meio: string;
  valor: number;
  link: string | null;
  boleto: string | null;
  pix: string | null;
  linha: string | null;
  criada_em: string | null;
  origem: string | null;
  enviada_pelo_asaas_em: string | null;
  aberta_em: string | null;
  paga_em: string | null;
  /** 4015: o boleto da forma 2 (cadastro do carnê). */
  via_carne?: boolean;
  /** 4031: quantas vezes o cartão foi recusado na fatura. */
  recusas_cartao?: number;
  /** 4034: o MED do Pix, quando houve. */
  med?: MedDaCobranca | null;
};

export type ParcelaDaVenda = {
  installment_id: string;
  seq: number;
  tipo: string;
  vencimento: string;
  valor: number;
  pago: number;
  meio: string | null;
  situacao_parcela: string;
  pelo_asaas: boolean;
  /** 4013: parcela do cartão parcelado pelo Asaas (faz parte de UM parcelamento). */
  parcelado?: boolean;
  agendada_para: string | null;
  cobranca: CobrancaDaParcela | null;
  ultimo_envio: { canal: string; quem: string | null; quando: string } | null;
};

/** 4013: o parcelamento no cartão da venda (`_card_block_summary`). */
export type ParcelamentoDaVenda = {
  block: string | null;
  parcelas: number;
  total: number;
  situacao: "sem_parcelamento" | "emitindo" | "erro" | "aguardando" | "vencido" | "pago" | "cancelado" | "estornado" | "estorno_pedido" | "em_contestacao";
  link: string | null;
  primeira: string | null;
  creditadas: number;
  pode_gerar: boolean;
  /** 4027 (OC-00183): cancelado À MÃO — não se reemite o mesmo parcelamento. */
  cancelado_a_mao?: boolean;
  pode_tentar_de_novo: boolean;
  pode_cancelar: boolean;
  pode_estornar: boolean;
  gerar_permitido: boolean;
  cancelar_permitido: boolean;
  estornar_permitido: boolean;
  /** 4014: a unidade (pasta do termo), a contestação e a devolução por Pix. */
  clinic?: string | null;
  contestacao_prazo?: string | null;
  pago_cents?: number;
  pode_pedir_devolucao?: boolean;
  pode_decidir_devolucao?: boolean;
  devolucoes?: DevolucaoDoParcelamento[];
};

/** 4014 (19.20, 1a): a devolução por Pix ao paciente, com o termo assinado. */
export type DevolucaoDoParcelamento = {
  id: string;
  valor: number;
  motivo: string;
  situacao: "pedida" | "autorizada" | "negada";
  termo: string;
  termo_nome: string | null;
  pedida_em: string;
  quem_pediu: string | null;
  decidida_em: string | null;
  nota: string | null;
  conta_a_pagar: string | null;
};

export const ROTULO_DA_DEVOLUCAO: Record<DevolucaoDoParcelamento["situacao"], string> = {
  pedida: "Esperando a autorização",
  autorizada: "Autorizada: conta a pagar da unidade",
  negada: "Negada",
};

/** O quanto ainda dá para devolver (o pago menos o já pedido ou autorizado). */
export function saldoParaDevolver(p: { pago_cents?: number; devolucoes?: DevolucaoDoParcelamento[] }): number {
  const ja = (p.devolucoes ?? []).filter((d) => d.situacao !== "negada").reduce((s, d) => s + Number(d.valor), 0);
  return Math.max(0, Number(p.pago_cents ?? 0) - ja);
}

export type CobrancasDaVenda = {
  automatica: boolean;
  prazo: number;
  venda_fechada_em: string | null;
  parcelamento?: ParcelamentoDaVenda | null;
  /** 4015: a forma dos boletos e a lista. */
  boletos?: BoletosDaVenda | null;
  parcelas: ParcelaDaVenda[];
};

export const ROTULO_DO_PARCELAMENTO: Record<ParcelamentoDaVenda["situacao"], string> = {
  sem_parcelamento: "Ainda não criado no Asaas",
  emitindo: "Sendo criado no Asaas",
  erro: "Erro ao criar no Asaas",
  aguardando: "Aguardando o pagamento no cartão",
  vencido: "Vencido sem pagamento",
  pago: "Pago no cartão",
  cancelado: "Cancelado",
  estornado: "Estornado",
  estorno_pedido: "Estorno pedido",
  em_contestacao: "Em contestação pelo titular do cartão",
};

/** A mensagem pronta do WhatsApp do parcelamento (um link só, para todas as parcelas). */
export function mensagemDoParcelamento(p: ParcelamentoDaVenda): string {
  const valor = (p.total / 100).toFixed(2).replace(".", ",");
  return `Olá! Segue o link para pagar no cartão de crédito, em ${p.parcelas}x, o total de R$ ${valor}: ${p.link ?? ""}`;
}

const dm = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}`;
};

/** A situação de cada parcela na linguagem da tela (19.3). */
export function situacaoDaParcela(
  p: ParcelaDaVenda,
  /** AP201: a venda tem a criação automática? Sem ela, nada está "agendado". */
  automatica = true
): { rotulo: string; tom: "neutro" | "aguardando" | "paga" | "vencida" | "erro" } {
  if (p.situacao_parcela === "paga") return { rotulo: "Paga", tom: "paga" };
  if (p.situacao_parcela === "cancelada" || p.situacao_parcela === "renegociada") return { rotulo: "Cancelada", tom: "neutro" };
  const c = p.cobranca;
  if (!c) {
    if (p.parcelado) return { rotulo: "No parcelamento do cartão", tom: "neutro" };
    if (!p.pelo_asaas) return { rotulo: "Fora do Asaas (balcão)", tom: "neutro" };
    // AP201: sem a criação automática a cobrança nasce pelo botão, na ficha.
    if (!automatica) return { rotulo: "Sem cobrança: gere na ficha", tom: "aguardando" };
    return p.agendada_para ? { rotulo: `Agendada para ${dm(p.agendada_para)}`, tom: "neutro" } : { rotulo: "Sem cobrança", tom: "neutro" };
  }
  if (c.status === "paga" || c.status === "liquidada") return { rotulo: "Paga", tom: "paga" };
  if (c.status === "vencida") return { rotulo: "Vencida", tom: "vencida" };
  if (c.status === "erro_emissao") return { rotulo: "Erro ao criar no Asaas", tom: "erro" };
  if (c.status === "emitindo") return { rotulo: "Sendo criada", tom: "aguardando" };
  if (c.status === "externa") return { rotulo: "Cobrada fora do riSZon", tom: "neutro" };
  return { rotulo: "Aguardando pagamento", tom: "aguardando" };
}

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const CANAL: Record<string, string> = {
  copiar_link: "link copiado",
  whatsapp: "WhatsApp",
  copiar_pix: "Pix copiado",
  linha_digitavel: "linha digitável copiada",
  lista_copiada: "link da lista copiado",
  lista_whatsapp: "lista pelo WhatsApp",
};

/** As linhas de envio: Asaas (não é confirmação de entrega), riSZon e abertura. */
export function linhasDeEnvio(p: ParcelaDaVenda): string[] {
  const out: string[] = [];
  const c = p.cobranca;
  if (!c) return out;
  if (c.enviada_pelo_asaas_em) out.push(`Enviada pelo Asaas (e-mail/SMS) em ${quando(c.enviada_pelo_asaas_em)} — não é confirmação de entrega`);
  if (p.ultimo_envio)
    out.push(`Enviada pelo riSZon por ${p.ultimo_envio.quem ?? "—"} (${CANAL[p.ultimo_envio.canal] ?? p.ultimo_envio.canal}) em ${quando(p.ultimo_envio.quando)}`);
  if (c.aberta_em) out.push(`Aberta pelo pagador em ${quando(c.aberta_em)}`);
  const recusas = ["emitida", "vencida"].includes(c.status) ? textoDasRecusas(c.recusas_cartao) : null;
  if (recusas) out.push(recusas);
  if (!c.enviada_pelo_asaas_em && !p.ultimo_envio && ["emitida", "vencida"].includes(c.status)) out.push("Link ainda não enviado");
  return out;
}

/** A mensagem pronta do WhatsApp (o paciente abre o link do Asaas). */
export function mensagemDoWhatsApp(p: ParcelaDaVenda): string {
  const valor = ((p.cobranca?.valor ?? p.valor) / 100).toFixed(2).replace(".", ",");
  return `Olá! Segue o link da sua parcela de R$ ${valor}, com vencimento em ${dm(p.vencimento)}: ${p.cobranca?.link ?? ""}`;
}

/**
 * AP201: a venda tem parcela do Asaas ainda sem cobrança e a criação automática
 * está desligada — a tela precisa dizer onde gerar.
 */
export function faltaGerarNaFicha(d: Pick<CobrancasDaVenda, "automatica" | "parcelas">): boolean {
  return (
    !d.automatica &&
    d.parcelas.some(
      (p) => !p.cobranca && !p.parcelado && p.pelo_asaas && !["paga", "cancelada", "renegociada"].includes(p.situacao_parcela)
    )
  );
}
