"use client";

import {
  AVISO_MEIO_DA_ENTRADA,
  MEIOS_DA_ENTRADA,
  aplicarMeioDaEntrada,
  faltaMeioDaEntrada,
  meioDaEntradaSalva,
  meiosDoContrato,
  type PassagemParaARegraNova,
} from "@/lib/fechamento-do-contrato";
import { comConfirmacaoDeBoletos } from "@/lib/confirmar-boletos";
import { dinheiroNoTexto } from "@/lib/dinheiro-no-texto";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  BadgePercent,
  CheckCircle2,
  CornerUpLeft,
  Handshake,
  Printer,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GutBadge } from "@/components/gut-badge";
import { PlanHistoryDialog } from "@/components/plan-history-dialog";
import { AvisoVendaCancelada } from "@/components/aviso-venda-cancelada";
import { OrthoAgreementBlock } from "./ortho-agreement-block";
import type { NegotiationOrthoBlock } from "./negotiation-loader";
import type { PlanEvent } from "@/lib/planning";
import { sortByGutDesc } from "@/lib/gut";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatBRL, parseBRLToCents } from "@/lib/pricing";
import {
  NEGOTIATION_STATUS_LABELS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  automaticDiscountPercent,
  minInstallmentCentsFor,
  negotiationViolations,
  type CommercialRule,
  type NegotiationStatus,
  type PaymentMethod,
} from "@/lib/commercial";
import { buildSchedule, type ScheduleEntry } from "@/lib/payments";
import { PaymentScheduleEditor } from "@/components/payment-schedule-editor";
import { CustoDoParcelado } from "@/components/commercial/custo-do-parcelado";
import { FlowSection } from "@/components/commercial/flow-section";
import { MoneySummary } from "@/components/commercial/money-summary";
import { MarginAlert } from "@/components/commercial/margin-alert";
import {
  custosDosItensAceitos,
  repasseDosItensAceitos,
  type CustosDaMargem,
} from "@/lib/finance/custos-da-margem";
import {
  PaymentFields,
  type PayMode,
} from "@/components/commercial/payment-fields";
import { savePaymentSchedule } from "@/app/(app)/comercial/payment-schedule-actions";
import {
  acceptNegotiation,
  aplicarPresente,
  returnToPlanning,
  reviewNegotiationAction,
  savePlanNegotiation,
  passarParaARegraNova,
} from "./negotiation-actions";
import { formatBrDate, todayInBrazil } from "@/lib/dates";
import { errosDoBlocoDoCartao } from "@/lib/bloco-do-cartao";
import {
  SITUACAO_DO_PRESENTE,
  presenteDoIndicadoCents,
  type PresenteDaNegociacao,
} from "@/lib/indica/presente";
import { pacotesAbaixoDoMinimo, procedimentosAbaixoDoMinimo } from "@/lib/procedimentos/grupos";
import { Odontograma } from "@/components/odontograma/odontograma";
import {
  alternarDente,
  localDoItem,
  marcasDoAceite,
  type OdontoDaApresentacao,
} from "@/lib/odontograma/aceite";

import type { ProjectedSession } from "@/lib/planning";
import { textoDosTotais, totaisDoTratamento } from "@/lib/sequencia-do-plano";
import { SequenciaDaOpcao } from "../../planejamento/[clientId]/session-join-planner";

export type NegotiationOption = {
  id: string;
  title: string;
  isPrimary: boolean;
  /** OC-00007: a sequência do Planner (vazia = sem acesso; contam os itens). */
  sessions: ProjectedSession[];
  items: {
    id: string;
    plannedSessions?: number | null;
    plannedMinutes?: number | null;
    description: string;
    quantity: number;
    unitPriceCents: number;
    /** Procedimento do catálogo — usado para saber se o plano já cobre. */
    procedureId?: string | null;
    /** J7: quanto o programa do cliente desconta NESTE item (0 = sem benefício). */
    programDiscountCents: number;
    gutGravity: number | null;
    gutUrgency: number | null;
    gutTendency: number | null;
    /** 0326 (GP7): o grupo de onde o item veio e o mínimo dele (nulo = sem mínimo). */
    pacote?: { id: string; nome: string; minimoPercent: number | null } | null;
    /** 0327: o mínimo do procedimento (nulo = sem mínimo). */
    minimo?: { id: string; nome: string; minimoCents: number } | null;
    /** 0325: o preço de tabela quando o pacote ajustou o preço. */
    precoDeTabelaCents?: number | null;
    /** OD3/OD4: o lugar do item — com um item por dente, o aceite é dente a dente. */
    toothCode?: string | null;
    faceCodes?: string[] | null;
    regionCode?: string | null;
  }[];
};

export type NegotiationData = {
  id: string;
  /** PT-00001 — nasce quando a venda fecha (FIN2.2). */
  code: string | null;
  optionId: string;
  status: NegotiationStatus;
  adjustmentCents: number;
  paymentMethod: PaymentMethod | null;
  installments: number;
  partialReason: string | null;
  clientIsDecider: boolean | null;
  deciderNotes: string | null;
  notes: string | null;
  ruleViolations: string | null;
  ruleAuthorized: boolean;
  authorizationNote: string | null;
  finalCents: number;
  /** J1: entrada já salva (para reabrir a tela no mesmo formato). */
  downPaymentCents: number;
  /** J1: cobranças (entrada + parcelas) já gravadas. */
  schedule: ScheduleEntry[];
  excludedItemIds: string[];
};

const selectClass =
  "h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm";
const inputClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

/**
 * 0205: plano de tratamento **não tem acréscimo** (decisão do dono,
 * 06/08/2026). O preço vem do orçamento aprovado pelo Coordenador; somar valor
 * por cima enfraquece a aprovação clínica. Só a venda direta soma — e lá é
 * restrito ao Gerente.
 */
type AdjustMode = "none" | "discount_percent" | "discount_amount";

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

const STATUS_PILL: Record<NegotiationStatus, string> = {
  em_negociacao: "border-primary/30 bg-primary/10 text-primary",
  aguardando_autorizacao: "border-amber-300 bg-amber-50 text-amber-800",
  aceita: "border-emerald-300 bg-emerald-50 text-emerald-800",
  devolvida: "border-border bg-muted text-muted-foreground",
  perdida: "border-rose-300 bg-rose-50 text-rose-800",
  cancelada: "border-border bg-muted text-muted-foreground",
  substituida: "border-border bg-muted text-muted-foreground",
};

export function NegotiationPanel({
  clientId,
  planId,
  options,
  negotiation,
  rule,
  planEvents = [],
  canEdit,
  canAuthorize,
  scheduleLocked = false,
  programConditions = null,
  payoutByOption = {},
  payoutByItem = {},
  custosDaMargem = null,
  minMarginPercent = null,
  odonto = null,
  ortho = null,
  ehComplemento = false,
  presente = null,
  clinicId = null,
  regraNovaDoContrato = false,
  passagemParaARegraNova = null,
}: {
  /** 4033: o contrato antigo pode passar para a regra nova (nulo = não é com esta pessoa). */
  passagemParaARegraNova?: PassagemParaARegraNova | null;
  /** AP201 (4032): contrato na regra nova — sem "cartão parcelado na maquininha". */
  regraNovaDoContrato?: boolean;
  /** ASA4 (4013): a unidade do cliente (tabela de custo do cartão parcelado pelo Asaas). */
  clinicId?: string | null;
  /** AP24 (0363/2011): o presente de boas-vindas do Indica (nulo = não indicado). */
  presente?: PresenteDaNegociacao | null;
  /** AP64 (0357): negociação de plano complementar (cliente na Fase 5). */
  ehComplemento?: boolean;
  clientId: string;
  planId: string;
  options: NegotiationOption[];
  negotiation: NegotiationData | null;
  /** ORTO8 (0334): ortodontia na negociação (nulo = sem ortodontia no plano). */
  ortho?: NegotiationOrthoBlock | null;
  /** OD4: o desenho do aceite (tocar no dente marca/desmarca os itens dele). */
  odonto?: OdontoDaApresentacao | null;
  rule: CommercialRule;
  planEvents?: PlanEvent[];
  canEdit: boolean;
  canAuthorize: boolean;
  /** FIN5: repasse estimado por opção + margem mínima (alerta de margem). */
  payoutByOption?: Record<string, number>;
  /** AP81: repasse item a item, por opção (ausente = usa o total). */
  payoutByItem?: Record<string, Record<string, number>>;
  /** A mesma conta da Precificação (cadeira, material, imposto + taxa). */
  custosDaMargem?: CustosDaMargem | null;
  minMarginPercent?: number | null;
  /**
   * Já existe recebimento (ou renegociação) nas cobranças desta venda: o plano
   * de cobrança não pode mais ser reescrito. Antes a tela não dizia nada e o
   * consultor só descobria pelo erro ao salvar (achado do dono, 06/08/2026).
   */
  scheduleLocked?: boolean;
  /** PPR5b: condições do programa do cliente (acima da regra da rede). */
  programConditions?: {
    label: string;
    cashDiscountPercent: number;
    maxInstallments: number;
    minInstallmentCents: number;
    tiers: { upToInstallments: number; discountPercent: number }[];
    coveredProcedureIds?: string[];
  } | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const primary = options.find((o) => o.isPrimary) ?? options[0] ?? null;
  const [optionId, setOptionId] = useState(
    negotiation?.optionId ?? primary?.id ?? ""
  );
  const option = options.find((o) => o.id === optionId) ?? primary;

  // Marcações POR PLANO (opção): trocar de plano não perde o que foi assinalado
  // nos outros — tudo acompanha o plano na devolução ao planejamento.
  const [excludedByOption, setExcludedByOption] = useState<
    Record<string, string[]>
  >(() => {
    const saved = new Set(negotiation?.excludedItemIds ?? []);
    const map: Record<string, string[]> = {};
    for (const o of options) {
      map[o.id] = o.items.filter((i) => saved.has(i.id)).map((i) => i.id);
    }
    return map;
  });
  const excluded = useMemo(
    () => new Set(excludedByOption[optionId] ?? []),
    [excludedByOption, optionId]
  );
  // OC-00007: plano aprovado não recebe confirmação; vale a ordem gravada.
  const tamanhoDoTratamento = textoDosTotais(
    totaisDoTratamento(option.items, { confirmadaEm: null, sessions: option.sessions }, false, excluded)
  );
  const initialMode: AdjustMode = !negotiation
    ? "none"
    : negotiation.adjustmentCents < 0
      ? "discount_amount"
      : "none";
  const [adjustMode, setAdjustMode] = useState<AdjustMode>(initialMode);
  const [adjustValue, setAdjustValue] = useState(
    negotiation && negotiation.adjustmentCents !== 0
      ? (Math.abs(negotiation.adjustmentCents) / 100).toFixed(2).replace(".", ",")
      : ""
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">(
    negotiation?.paymentMethod ?? ""
  );
  const [installments, setInstallments] = useState(
    String(negotiation?.installments ?? 1)
  );
  // J1: formato do pagamento (mesma pergunta da venda direta).
  const initialPayMode: PayMode = (negotiation?.schedule ?? []).some(
    (e) => e.kind === "entrada"
  )
    ? "entrada"
    : (negotiation?.installments ?? 1) > 1
      ? "parcelado"
      : "avista";
  const initialDownCents = negotiation?.downPaymentCents ?? 0;
  const initialFirstDue =
    negotiation?.schedule?.[0]?.dueDate ??
    todayInBrazil();
  const [payMode, setPayMode] = useState<PayMode>(initialPayMode);
  const [downReais, setDownReais] = useState(
    initialDownCents ? centsToInput(initialDownCents) : ""
  );
  const [firstDue, setFirstDue] = useState(initialFirstDue);
  // 4033: como a ENTRADA é paga (contrato novo). Vazio = o mesmo da venda.
  const [downMethod, setDownMethod] = useState<string>(meioDaEntradaSalva(negotiation?.schedule));
  const [confirmandoPassagem, setConfirmandoPassagem] = useState(false);
  const downCents =
    payMode === "entrada" ? (parseBRLToCents(downReais) ?? 0) : 0;
  // J4b: as cobranças vivem NA TELA (antes de salvar), igual à venda direta —
  // derivadas das condições, com a personalização guardada pela "assinatura"
  // das condições em que ela valia.
  const [custom, setCustom] = useState<{
    sig: string;
    entries: ScheduleEntry[];
  } | null>(
    (negotiation?.schedule?.length ?? 0) > 0
      ? {
          sig: `${initialPayMode}|${initialDownCents}|${Math.max(1, negotiation?.installments ?? 1)}|${initialFirstDue}|${negotiation?.finalCents ?? 0}`,
          entries: negotiation?.schedule ?? [],
        }
      : null
  );
  const [partialReason, setPartialReason] = useState(
    negotiation?.partialReason ?? ""
  );
  const [decider, setDecider] = useState<"" | "sim" | "nao">(
    negotiation?.clientIsDecider === true
      ? "sim"
      : negotiation?.clientIsDecider === false
        ? "nao"
        : ""
  );
  const [deciderNotes, setDeciderNotes] = useState(
    negotiation?.deciderNotes ?? ""
  );
  const [notes, setNotes] = useState(negotiation?.notes ?? "");
  const [returnOpen, setReturnOpen] = useState(false);
  const [considerations, setConsiderations] = useState("");
  const [authNote, setAuthNote] = useState("");

  const status = negotiation?.status ?? null;
  // "devolvida" NÃO trava: se o painel está aberto, o cliente voltou à Fase 4
  // (replanejamento concluído) — o Consultor edita e salva a NOVA rodada.
  const locked = status === "aceita" || !canEdit;

  function toggleItem(id: string) {
    if (locked) return;
    setExcludedByOption((prev) => {
      const cur = new Set(prev[optionId] ?? []);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      return { ...prev, [optionId]: [...cur] };
    });
  }

  // OD4: tocar no dente do desenho marca/desmarca TODOS os itens dele.
  function toggleTooth(dente: string) {
    if (locked || !option) return;
    setExcludedByOption((prev) => ({
      ...prev,
      [optionId]: alternarDente(option.items, prev[optionId] ?? [], dente),
    }));
  }

  // Todos os itens/exclusões de TODAS as opções (vão juntos ao salvar/devolver).
  const allItemIds = useMemo(
    () => options.flatMap((o) => o.items.map((i) => i.id)),
    [options]
  );
  const allExcludedIds = useMemo(
    () => Object.values(excludedByOption).flat(),
    [excludedByOption]
  );

  // Totais ao vivo.
  const subtotalCents = useMemo(() => {
    if (!option) return 0;
    return option.items
      .filter((i) => !excluded.has(i.id))
      .reduce((s, i) => s + i.quantity * i.unitPriceCents, 0);
  }, [option, excluded]);

  // J7: BENEFÍCIO DO PROGRAMA — o desconto a que o cliente tem direito por
  // procedimento (Empresarial/PPR+). Entra no valor final automaticamente.
  const programDiscountCents = useMemo(() => {
    if (!option) return 0;
    return option.items
      .filter((i) => !excluded.has(i.id))
      .reduce((s, i) => s + (i.programDiscountCents ?? 0), 0);
  }, [option, excluded]);
  /** O que o cliente paga antes do ajuste manual. */
  const payableCents = Math.max(0, subtotalCents - programDiscountCents);

  // Base do DESCONTO manual: procedimento que já tem benefício do programa não
  // recebe desconto de novo (decisão do dono, 25/07/2026).
  const coveredCents = useMemo(() => {
    if (!option) return 0;
    return option.items
      .filter((i) => !excluded.has(i.id))
      .filter((i) => (i.programDiscountCents ?? 0) > 0)
      .reduce((s, i) => s + i.quantity * i.unitPriceCents, 0);
  }, [option, excluded]);
  const discountBaseCents = Math.max(0, subtotalCents - coveredCents);

  const adjustmentCents = useMemo(() => {
    if (adjustMode === "none") return 0;
    if (adjustMode === "discount_percent") {
      const pct = Number(adjustValue.replace(",", "."));
      if (!Number.isFinite(pct) || pct <= 0) return 0;
      return -Math.round((discountBaseCents * pct) / 100);
    }
    const cents = parseBRLToCents(adjustValue) ?? 0;
    return adjustMode === "discount_amount" ? -cents : cents;
  }, [adjustMode, adjustValue, discountBaseCents]);

  const installmentsNum = Math.max(1, Number.parseInt(installments, 10) || 1);

  // J3/J5: o Empresarial dá benefício POR PROCEDIMENTO (não tem faixas de
  // desconto por parcelamento como o PPR+) — o selo aparece, as faixas não.
  const programHasTerms =
    !!programConditions &&
    (programConditions.cashDiscountPercent > 0 ||
      programConditions.tiers.length > 0);
  /** Cliente de programa (Empresarial ou PPR+) = desconto AUTOMÁTICO. */
  const isProgramMember = !!programConditions;

  // PPR5b: desconto que o PLANO do cliente garante para a forma de pagamento
  // escolhida — à vista usa o percentual do plano, parcelado usa a faixa.
  const programDiscountPercent = useMemo(() => {
    if (!programConditions || !programHasTerms) return 0;
    if (installmentsNum <= 1) return programConditions.cashDiscountPercent;
    const tier = [...programConditions.tiers]
      .sort((a, b) => a.upToInstallments - b.upToInstallments)
      .find((t) => installmentsNum <= t.upToInstallments);
    return tier ? tier.discountPercent : 0;
  }, [programConditions, programHasTerms, installmentsNum]);

  /**
   * J7: o desconto do PROGRAMA é AUTOMÁTICO (pedido do dono, 29/07/2026) — do
   * mesmo jeito que já era na venda direta:
   *  • PPR+: a faixa do plano para o parcelamento ESCOLHIDO AGORA, sobre a base
   *    descontável (procedimento com benefício por procedimento não recebe
   *    desconto de novo);
   *  • Empresarial: o benefício por procedimento já está em programDiscountCents;
   *  • sem programa: desconto automático à vista da regra da unidade (I8), e o
   *    desconto manual MAIOR prevalece.
   * Cliente de programa não recebe desconto manual (§7.5).
   */
  const tierAutoCents = Math.round(
    (discountBaseCents * programDiscountPercent) / 100
  );
  const autoPct = !isProgramMember
    ? automaticDiscountPercent(rule, installmentsNum)
    : 0;
  const autoCents = Math.round((discountBaseCents * autoPct) / 100);
  const effectiveAdjustmentCents = isProgramMember
    ? -tierAutoCents
    : Math.min(adjustmentCents, -autoCents);
  const autoApplied =
    autoCents > 0 && effectiveAdjustmentCents === -autoCents;

  // AP24 (I2): o presente de boas-vindas do Indica sai do que o cliente
  // pagaria, POR FORA da regra comercial — a mesma conta do banco (0363).
  const presenteCents = presenteDoIndicadoCents(
    payableCents,
    presente?.aplicadoPercentual ?? null
  );

  // O que o cliente paga: orçamento − benefício do programa + ajuste − presente.
  const finalCents = Math.max(0, payableCents + effectiveAdjustmentCents - presenteCents);

  // Parcelas viram SELETOR: 1× (à vista) até o máximo liberado (plano/unidade).
  const maxInstallmentsAllowed = Math.max(
    1,
    rule.maxInstallments ??
      (programConditions && programConditions.maxInstallments > 0
        ? programConditions.maxInstallments
        : 18)
  );
  // À VISTA = 1×, e só em PIX ou depósito (regra do dono, 26/07/2026).
  const isCash = installmentsNum === 1;
  const methodOptions = useMemo(() => {
    const regra = rule.allowedMethods ?? [...PAYMENT_METHODS];
    // ASA4 (4013): a regra que libera o cartão parcelado libera também o pelo Asaas.
    // AP201 (4032): no contrato novo a maquininha sai; fica só o parcelado pelo Asaas.
    const allowed = meiosDoContrato(
      regra.includes("cartao_parcelado") && !regra.includes("cartao_parcelado_asaas")
        ? [...regra, "cartao_parcelado_asaas" as const]
        : regra,
      regraNovaDoContrato
    );
    return isCash
      ? allowed.filter((m) => m === "pix" || m === "deposito_avista")
      : allowed;
  }, [isCash, rule.allowedMethods, regraNovaDoContrato]);
  // Sem efeito colateral: a forma escolhida que não vale para o parcelamento
  // atual simplesmente "não conta" (o seletor volta para "Escolher...").
  const effectiveMethod: PaymentMethod | "" =
    paymentMethod && methodOptions.includes(paymentMethod) ? paymentMethod : "";

  /** Faixas do plano em texto claro (evita confundir com o "à vista"). */
  const tierLabels = useMemo(() => {
    if (!programConditions || !programHasTerms) return [] as string[];
    const sorted = [...programConditions.tiers].sort(
      (a, b) => a.upToInstallments - b.upToInstallments
    );
    const out = [`à vista (1×) ${programConditions.cashDiscountPercent}%`];
    let from = 2;
    for (const t of sorted) {
      if (t.upToInstallments < from) continue;
      out.push(
        from === t.upToInstallments
          ? `${from}× ${t.discountPercent}%`
          : `${from}× a ${t.upToInstallments}× ${t.discountPercent}%`
      );
      from = t.upToInstallments + 1;
    }
    if (from <= programConditions.maxInstallments) {
      out.push(
        from === programConditions.maxInstallments
          ? `${from}× sem desconto`
          : `${from}× a ${programConditions.maxInstallments}× sem desconto`
      );
    }
    return out;
  }, [programConditions, programHasTerms]);
  const isPartial = option
    ? option.items.some((i) => excluded.has(i.id))
    : false;

  // Pré-checagem da regra (o servidor revalida sempre).
  const liveViolations = useMemo(
    () => [
      ...negotiationViolations(
        {
          subtotalCents,
          adjustmentCents: effectiveAdjustmentCents,
          installments: installmentsNum,
          paymentMethod: effectiveMethod || null,
        },
        rule
      ),
      // 0326 (GP7): o pacote abaixo do mínimo — a mesma conta do banco.
      ...pacotesAbaixoDoMinimo(
        (option?.items ?? []).map((i) => ({
          pacote: i.pacote ?? null,
          quantidade: i.quantity,
          precoCents: i.unitPriceCents,
          precoDeTabelaCents: i.precoDeTabelaCents ?? null,
          beneficioCents: i.programDiscountCents ?? 0,
          incluido: !excluded.has(i.id),
        })),
        effectiveAdjustmentCents,
        discountBaseCents
      ),
      // 0327: o procedimento abaixo do mínimo — a mesma conta do banco. O item
      // que o GRUPO precificou responde ao grupo (PM1).
      ...procedimentosAbaixoDoMinimo(
        (option?.items ?? []).map((i) => ({
          procedimento: i.minimo ?? null,
          quantidade: i.quantity,
          precoCents: i.unitPriceCents,
          beneficioCents: i.programDiscountCents ?? 0,
          incluido: !excluded.has(i.id),
          isentoPeloGrupo: Boolean(
            i.pacote && (i.precoDeTabelaCents != null || i.pacote.minimoPercent != null)
          ),
        })),
        effectiveAdjustmentCents,
        discountBaseCents
      ),
    ],
    [
      subtotalCents,
      effectiveAdjustmentCents,
      installmentsNum,
      effectiveMethod,
      rule,
      option,
      excluded,
      discountBaseCents,
    ]
  );

  // J1: parcela mínima das cobranças — a maior entre a do meio de pagamento e a
  // do programa do cliente (quando houver).
  const minInstallmentCents = (() => {
    const ruleMin = minInstallmentCentsFor(rule, effectiveMethod || null) ?? 0;
    const programMin = programConditions?.minInstallmentCents ?? 0;
    const min = Math.max(ruleMin, programMin);
    return min > 0 ? min : null;
  })();

  // J4b: condições → cobranças ao vivo (respeitando a personalização feita).
  const sig = `${payMode}|${downCents}|${installmentsNum}|${firstDue}|${finalCents}`;
  const autoSchedule = useMemo(
    () =>
      finalCents > 0
        ? buildSchedule({
            totalCents: finalCents,
            downPaymentCents: downCents,
            installments: payMode === "avista" ? 1 : installmentsNum,
            firstDueDate: firstDue,
          })
        : [],
    [finalCents, downCents, payMode, installmentsNum, firstDue]
  );
  const scheduleDaTela = custom?.sig === sig ? custom.entries : autoSchedule;
  // 4033: no contrato novo a entrada leva o meio escolhido; o resto segue a venda.
  const schedule = useMemo(
    // No contrato antigo nenhuma parcela tem meio próprio (como sempre foi).
    () => aplicarMeioDaEntrada(scheduleDaTela, regraNovaDoContrato ? downMethod : null),
    [regraNovaDoContrato, scheduleDaTela, downMethod]
  );

  /**
   * Rodapé do resumo: parcelamento **e meio de pagamento**, igual à venda
   * direta (pedido do dono, 06/08/2026 — os dois fluxos têm de andar iguais).
   * O meio muda taxa, prazo de liquidação e risco do benefício; some do resumo
   * e a informação some da conversa com o cliente.
   */
  const paymentFooter =
    [
      finalCents <= 0
        ? null
        : payMode === "avista"
          ? "À vista"
          : `${
              payMode === "entrada" && downCents > 0
                ? `entrada ${formatBRL(downCents)} + `
                : ""
            }${installmentsNum}× de ${formatBRL(
              Math.round(Math.max(0, finalCents - downCents) / installmentsNum)
            )}`,
      effectiveMethod ? PAYMENT_METHOD_LABELS[effectiveMethod] : null,
    ]
      .filter(Boolean)
      .join(" · ") || null;

  const semMeioDaEntrada = faltaMeioDaEntrada({
    regraNova: regraNovaDoContrato,
    meioDaVenda: effectiveMethod || null,
    entradaCents: downCents,
    meioDaEntrada: downMethod,
  });

  function passarContrato() {
    if (!negotiation) return;
    startTransition(async () => {
      const r = await passarParaARegraNova(clientId, negotiation.id);
      setConfirmandoPassagem(false);
      if (!r.ok) {
        toast.error(r.error ?? "Algo deu errado.");
        return;
      }
      toast.success("Contrato na regra nova. Confira o pagamento, salve e registre o aceite de novo.");
      router.refresh();
    });
  }

  function save() {
    if (!option) return;
    if (semMeioDaEntrada) {
      toast.error(AVISO_MEIO_DA_ENTRADA);
      return;
    }
    // AP244: o parcelamento do cartão pelo Asaas que o banco recusaria no aceite.
    const doCartao = scheduleLocked ? [] : errosDoBlocoDoCartao(schedule, effectiveMethod || null);
    if (doCartao.length > 0) {
      toast.error(doCartao[0]);
      return;
    }
    startTransition(async () => {
      const r = await savePlanNegotiation(clientId, {
        planId,
        optionId: option.id,
        allItemIds,
        excludedItemIds: allExcludedIds,
        adjustmentCents: effectiveAdjustmentCents,
        paymentMethod: effectiveMethod || null,
        installments: installmentsNum,
        partialReason,
        clientIsDecider: decider === "" ? null : decider === "sim",
        deciderNotes,
        notes,
      });
      if (!r.ok) {
        toast.error(r.error ?? "Algo deu errado.");
        return;
      }
      // J4b: no mesmo clique grava as cobranças exatamente como estão na tela
      // (personalizadas ou não) — um botão só para finalizar.
      // 0203: cobrança que já recebeu não é reescrita — nem tentamos, para o
      // consultor não levar um erro que ele não pode resolver ali.
      if (
        !scheduleLocked &&
        r.negotiationId &&
        finalCents > 0 &&
        schedule.length > 0
      ) {
        // 4015: com boletos já entregues, a tela confirma antes de cancelá-los.
        const s = await comConfirmacaoDeBoletos((confirmar) =>
          savePaymentSchedule({
            negotiationId: r.negotiationId,
            entries: schedule.map((e, i) => ({ ...e, seq: i + 1 })),
            confirmarCancelamento: confirmar,
          })
        );
        if (!s.ok) {
          toast.warning(`Negociação salva. ${s.error ?? ""}`);
          router.refresh();
          return;
        }
      }
      if (r.violations && r.violations.length > 0) {
        toast.warning(
          "Fora da regra comercial — enviado ao Gerente da unidade para autorização."
        );
      } else {
        toast.success("Negociação salva.");
      }
      router.refresh();
    });
  }

  function mudarPresente(aplicar: boolean) {
    if (!negotiation) return;
    startTransition(async () => {
      const r = await aplicarPresente(clientId, negotiation.id, aplicar);
      if (!r.ok) {
        toast.error(r.error ?? "Algo deu errado.");
        return;
      }
      toast.success(
        aplicar
          ? "Presente aplicado. Salve a negociação para atualizar as parcelas."
          : "Presente retirado. Salve a negociação para atualizar as parcelas."
      );
      router.refresh();
    });
  }

  function accept() {
    if (!negotiation) return;
    startTransition(async () => {
      const r = await acceptNegotiation(clientId, negotiation.id);
      if (r.ok) {
        toast.success(
          "Aceite registrado! O Assistente Comercial foi avisado para o fechamento."
        );
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  function review(approve: boolean) {
    if (!negotiation) return;
    startTransition(async () => {
      const r = await reviewNegotiationAction(
        clientId,
        negotiation.id,
        approve,
        authNote
      );
      if (r.ok) {
        toast.success(approve ? "Negociação autorizada." : "Autorização negada.");
        setAuthNote("");
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  function doReturn() {
    startTransition(async () => {
      // 1º) Salva a negociação como está (os procedimentos assinalados/excluídos
      // acompanham o plano — não se perdem na devolução).
      if (canEdit && option && status !== "aceita") {
        const saved = await savePlanNegotiation(clientId, {
          planId,
          optionId: option.id,
          allItemIds,
          excludedItemIds: allExcludedIds,
          adjustmentCents: effectiveAdjustmentCents,
          paymentMethod: effectiveMethod || null,
          installments: installmentsNum,
          partialReason,
          clientIsDecider: decider === "" ? null : decider === "sim",
          deciderNotes,
          notes,
        });
        if (!saved.ok) {
          toast.error(saved.error ?? "Não foi possível salvar a negociação.");
          return;
        }
      }
      // 2º) Devolve com as considerações obrigatórias.
      const r = await returnToPlanning(clientId, considerations);
      if (r.ok) {
        toast.success("Devolvido ao Centro de Planejamento com suas considerações.");
        setReturnOpen(false);
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  if (!option) return null;

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-1.5 text-base">
            <Handshake className="size-4" />
            Negociação
            {/* FIN2.2: o código nasce no fechamento e amarra as cobranças. */}
            {negotiation?.code && (
              <span className="rounded border border-border bg-muted/60 px-1 font-mono text-[10px] font-normal text-muted-foreground">
                {negotiation.code}
              </span>
            )}
          </CardTitle>
          <div className="flex items-center gap-1.5">
            {/* Histórico do plano — o Consultor e o Gerente entendem o caminho
                do plano (quem criou/aprovou/devolveu) antes de decidir. */}
            <PlanHistoryDialog events={planEvents} />
            {/* OD4: o orçamento impresso lê o que está SALVO na negociação. */}
            {negotiation && (
              <a
                href={`/orcamentos/${negotiation.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium hover:bg-muted"
                title="Abre o orçamento com o que já foi salvo — salve antes, se mudou algo"
              >
                <Printer className="size-3.5" />
                Orçamento
              </a>
            )}
            {status && (
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  STATUS_PILL[status]
                )}
              >
                {NEGOTIATION_STATUS_LABELS[status]}
              </span>
            )}
          </div>
        </div>
        {/* AP63: a negociação nova mostra a venda cancelada antes dela. */}
        <AvisoVendaCancelada events={planEvents} />
        {/* Regra comercial vigente. */}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <BadgePercent className="size-3.5" />
          Regra da unidade:
          <span>
            desconto máx.{" "}
            {rule.maxDiscountPercent != null
              ? `${rule.maxDiscountPercent}%`
              : "sem limite"}
          </span>
          <span>
            parcelas máx.{" "}
            {rule.maxInstallments != null ? `${rule.maxInstallments}x` : "sem limite"}
          </span>
          <span>
            meios:{" "}
            {rule.allowedMethods
              ? rule.allowedMethods.map((m) => PAYMENT_METHOD_LABELS[m]).join(", ")
              : "todos"}
          </span>
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Autorização pendente — caixa do Gerente. */}
        {status === "aguardando_autorizacao" && (
          <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
              <ShieldAlert className="size-4" />
              Fora da regra comercial — aguardando autorização do Gerente
            </p>
            {negotiation?.ruleViolations && (
              <p className="text-xs text-amber-900">{dinheiroNoTexto(negotiation.ruleViolations)}</p>
            )}
            {canAuthorize && (
              <div className="space-y-2 border-t border-amber-200 pt-2">
                <textarea
                  value={authNote}
                  onChange={(e) => setAuthNote(e.target.value)}
                  placeholder="Observação (obrigatória ao negar)..."
                  className="min-h-16 w-full rounded-lg border border-input bg-white p-2 text-sm"
                />
                <div className="flex gap-2">
                  <Button size="sm" disabled={isPending} onClick={() => review(true)}>
                    Autorizar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => review(false)}
                  >
                    Negar
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4033: contrato ANTIGO, sem assinatura e sem recebimento — pode ir
            para a regra nova (cartão pelo Asaas). */}
        {negotiation && canEdit && !regraNovaDoContrato && passagemParaARegraNova?.pode && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
            <p>
              <strong>Contrato na regra antiga.</strong>{" "}
              {paymentMethod === "cartao_parcelado"
                ? "O cartão deste contrato está na maquininha (fora do Asaas)."
                : "O cartão deste contrato não é cobrado pelo Asaas."}{" "}
              Como ele ainda não foi assinado nem recebeu nada, dá para passá-lo para a regra nova: o cartão
              passa a ser cobrado pelo link do Asaas.
            </p>
            {confirmandoPassagem ? (
              <div className="mt-2 space-y-2">
                <p>
                  Ao confirmar: {status === "aceita" ? "a negociação volta a ficar aberta; " : ""}
                  {paymentMethod === "cartao_parcelado"
                    ? "o cartão parcelado vira \"Cartão parcelado pelo Asaas\" e a entrada, se houver, fica no cartão à vista (você pode trocar para Pix ou boleto); "
                    : ""}
                  você confere o pagamento, salva e clica em <strong>Cliente aceitou</strong> de novo. Não dá para voltar à regra antiga.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={isPending} onClick={passarContrato}>
                    {isPending ? "Passando…" : "Confirmar"}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setConfirmandoPassagem(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <Button size="sm" variant="outline" className="mt-2" disabled={isPending} onClick={() => setConfirmandoPassagem(true)}>
                Passar para a regra nova (cartão pelo Asaas)
              </Button>
            )}
          </div>
        )}

        {/* Nova rodada após a devolução (replanejamento concluído). */}
        {status === "devolvida" && canEdit && (
          <p className="flex items-start gap-1.5 rounded-md border border-primary/30 bg-primary/5 p-2 text-xs">
            <CornerUpLeft className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <span>
              <strong>Nova rodada de negociação:</strong> a anterior foi
              devolvida ao Centro de Planejamento e o plano foi reaprovado.
              Revise os procedimentos e as condições e <strong>salve</strong> —
              o aceite só fica disponível depois de salvar.
            </span>
          </p>
        )}

        {/* Resposta do Gerente (última decisão). */}
        {status === "em_negociacao" && negotiation?.authorizationNote && (
          <p className="rounded-md border bg-muted/40 p-2 text-xs text-muted-foreground">
            Observação do Gerente: {negotiation.authorizationNote}
          </p>
        )}

        {/* PASSO 1 — o que o cliente aprovou. */}
        <FlowSection
          step={1}
          title="O que o cliente aprovou"
          hint="Em ordem de prioridade (GUT) — desmarque o que ele NÃO aprovou"
          aside={
            <span className="text-xs text-muted-foreground">
              {option.items.length - excluded.size} de {option.items.length}
            </span>
          }
        >
          {/* Escolha do plano (principal × secundários aprovados). */}
          {options.length > 1 && (
            <label className="block text-sm">
              <span className="text-[11px] font-medium text-muted-foreground">
                Plano em negociação (secundários são a carta na manga)
              </span>
              <select
                value={optionId}
                onChange={(e) => setOptionId(e.target.value)}
                disabled={locked}
                className={cn(selectClass, "w-full")}
              >
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.isPrimary ? "★ Principal — " : "Secundário — "}
                    {o.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* OC-00007: o tamanho do tratamento — recalcula ao desmarcar. */}
          {tamanhoDoTratamento && (
            <p className="rounded-md border bg-muted/30 px-2.5 py-1.5 text-sm font-medium">
              {tamanhoDoTratamento}
            </p>
          )}
          <SequenciaDaOpcao
            opcao={{
              id: option.id,
              confirmadaEm: null,
              sessions: option.sessions.filter((s) => !excluded.has(s.itemId)),
              items: option.items.map((i) => ({
                ...i,
                procedureId: i.procedureId ?? null,
                plannedSessions: i.plannedSessions ?? null,
                plannedMinutes: i.plannedMinutes ?? null,
                faceCodes: i.faceCodes ?? [],
                stageId: null,
                suggestedProviderId: null,
              })),
            }}
            editavel={false}
            regioes={odonto?.regioes ?? []}
          />

          <ul className="space-y-1">
            {sortByGutDesc(option.items).map((i) => {
              const out = excluded.has(i.id);
              const onde = localDoItem(i, odonto?.regioes);
              return (
                <li
                  key={i.id}
                  className={cn(
                    "flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm",
                    out && "border-rose-200 bg-rose-50/60 dark:border-rose-500/40 dark:bg-rose-500/10"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={!out}
                    onChange={() => toggleItem(i.id)}
                    disabled={locked}
                    aria-label={`Incluir ${i.description}${onde ? ` — ${onde}` : ""}`}
                  />
                  <span className={cn("min-w-0 flex-1", out && "line-through opacity-70")}>
                    {i.description}
                    {onde && (
                      <span className="ml-1 text-xs font-medium text-muted-foreground">— {onde}</span>
                    )}
                    {i.quantity > 1 ? ` ×${i.quantity}` : ""}
                    {/* J7: benefício do programa neste procedimento. */}
                    {(i.programDiscountCents ?? 0) > 0 && (
                      <span className="ml-1 text-[11px] font-medium text-gold-tinta">
                        ★ −{formatBRL(i.programDiscountCents)}
                      </span>
                    )}
                  </span>
                  <GutBadge item={i} />
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {(i.programDiscountCents ?? 0) > 0 && (
                      <span className="mr-1 line-through opacity-70">
                        {formatBRL(i.quantity * i.unitPriceCents)}
                      </span>
                    )}
                    {formatBRL(
                      i.quantity * i.unitPriceCents - (i.programDiscountCents ?? 0)
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {/* OD4: o desenho do aceite — vermelho = aceito; cinza tracejado = o
              cliente não quis agora. Tocar no dente marca/desmarca os itens dele. */}
          {odonto && option.items.some((i) => i.toothCode) && (
            <details className="rounded-md border bg-muted/10 px-3 py-2" open>
              <summary className="cursor-pointer text-xs font-medium">
                Odontograma do aceite
                {!locked && (
                  <span className="ml-1 font-normal text-muted-foreground">
                    — toque no dente para marcar ou desmarcar o que ele aceitou
                  </span>
                )}
              </summary>
              <div className="mt-2">
                <Odontograma
                  key={optionId}
                  modo={locked ? "leitura" : "diagnostico"}
                  denticaoInicial={odonto.denticao}
                  nomes={odonto.nomes}
                  faces={odonto.faces}
                  marcas={marcasDoAceite(option.items, excluded, odonto)}
                  onDente={toggleTooth}
                />
              </div>
            </details>
          )}
          {isPartial && (
            <div>
              <label className="block text-[11px] font-medium text-rose-700">
                Motivo da aprovação parcial (obrigatório)
              </label>
              <textarea
                value={partialReason}
                onChange={(e) => setPartialReason(e.target.value)}
                disabled={locked}
                placeholder="Ex.: cliente optou por fazer primeiro os procedimentos prioritários por questões financeiras..."
                className="mt-1 min-h-16 w-full rounded-lg border border-input bg-transparent p-2 text-sm"
              />
            </div>
          )}
        </FlowSection>

        {/* PASSO 2 — o pagamento (mesma estrutura da venda direta). */}
        <FlowSection
          step={2}
          title="Como o cliente vai pagar"
          hint="Escolha o formato: os campos e as cobranças se ajustam sozinhos"
        >
        {/* PPR5b/J3: condições do programa do cliente — acima da regra da
            rede. Empresarial (benefício por procedimento) mostra só o selo e a
            trava do desconto. */}
        {programConditions && !programHasTerms && (
          <div className="rounded-lg border border-gold/40 bg-gold/5 p-3 text-xs">
            <p className="font-medium text-gold-foreground">
              {programConditions.label} — cliente do programa
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Os benefícios do programa são por procedimento e já entram no
              orçamento.
              {coveredCents > 0 && (
                <>
                  {" "}
                  Procedimentos cobertos ({formatBRL(coveredCents)}){" "}
                  <strong>não recebem desconto de novo</strong> — descontos
                  valem só sobre {formatBRL(discountBaseCents)}.
                </>
              )}
            </p>
            {/* J5: condição de pagamento diferenciada da empresa parceira. */}
            {programConditions.maxInstallments > 0 && (
              <p className="mt-1 text-muted-foreground">
                Condição de pagamento do programa:{" "}
                <strong>até {programConditions.maxInstallments}×</strong>
                {rule.allowedMethods && rule.allowedMethods.length > 0 && (
                  <>
                    {" "}
                    · formas liberadas:{" "}
                    {rule.allowedMethods
                      .map((m) => PAYMENT_METHOD_LABELS[m])
                      .join(", ")}
                  </>
                )}
                .
              </p>
            )}
          </div>
        )}
          {programConditions && programHasTerms && (
            <div className="rounded-lg border border-gold/40 bg-gold/5 p-2 text-[11px]">
              <p className="font-medium text-gold-foreground">
                ★ {programConditions.label}
              </p>
              <p className="text-muted-foreground">
                {tierLabels.join(" · ")}
                {programConditions.minInstallmentCents > 0 && (
                  <>
                    {" "}
                    · parcela mínima{" "}
                    {formatBRL(programConditions.minInstallmentCents)}
                  </>
                )}
              </p>
              <p className="mt-1">
                {isCash ? "À vista" : `Em ${installmentsNum}×`}, o cliente tem
                direito a <strong>{programDiscountPercent}%</strong>
                {coveredCents > 0 && <> sobre {formatBRL(discountBaseCents)}</>}{" "}
                —{" "}
                {programDiscountPercent > 0 ? (
                  <strong>
                    aplicado automaticamente (−{formatBRL(tierAutoCents)})
                  </strong>
                ) : (
                  "sem desconto nesta quantidade de parcelas"
                )}
                .
                {coveredCents > 0 && (
                  <>
                    {" "}
                    Procedimentos com benefício ({formatBRL(coveredCents)}) não
                    recebem desconto de novo.
                  </>
                )}
              </p>
            </div>
          )}

          {/* J6: os MESMOS campos da venda direta (componente único). */}
          <PaymentFields
            payMode={payMode}
            onPayModeChange={(mode) => {
              setPayMode(mode);
              if (mode === "avista") setInstallments("1");
              else if (installments === "1") setInstallments("2");
            }}
            downReais={downReais}
            onDownReaisChange={setDownReais}
            installments={installments}
            onInstallmentsChange={setInstallments}
            maxInstallments={maxInstallmentsAllowed}
            method={effectiveMethod}
            onMethodChange={setPaymentMethod}
            methodOptions={methodOptions}
            firstDue={firstDue}
            onFirstDueChange={setFirstDue}
            disabled={locked}
          />

          {/* J7: cliente de programa não recebe desconto manual — o do
              programa é automático (mesma regra da venda direta, §7.5). */}
          {isProgramMember ? (
            <p className="rounded-lg border border-gold/40 bg-gold/5 p-2 text-[11px] text-gold-tinta">
              ★ Cliente de programa — o desconto é aplicado automaticamente
              {programHasTerms
                ? " conforme as parcelas escolhidas"
                : " por procedimento"}
              . Sem desconto manual.
            </p>
          ) : (
            <div>
              <span className="text-[11px] font-medium text-muted-foreground">
                Ajuste
              </span>
              <div className="mt-0.5 flex gap-2">
                <select
                  value={adjustMode}
                  onChange={(e) => setAdjustMode(e.target.value as AdjustMode)}
                  disabled={locked}
                  className={selectClass}
                >
                  <option value="none">Sem ajuste</option>
                  <option value="discount_percent">Desconto (%)</option>
                  <option value="discount_amount">Desconto (R$)</option>
                </select>
                {adjustMode !== "none" && (
                  <input
                    value={adjustValue}
                    onChange={(e) => setAdjustValue(e.target.value)}
                    disabled={locked}
                    inputMode="decimal"
                    placeholder={adjustMode === "discount_percent" ? "%" : "R$"}
                    className={cn(inputClass, "flex-1")}
                  />
                )}
              </div>
              {rule.maxDiscountPercent != null &&
                (adjustMode === "discount_percent" ||
                  adjustMode === "discount_amount") && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Desconto máximo: {rule.maxDiscountPercent}% de{" "}
                    {formatBRL(discountBaseCents)} ={" "}
                    {formatBRL(
                      Math.round(
                        (discountBaseCents * rule.maxDiscountPercent) / 100
                      )
                    )}
                    .
                  </p>
                )}
            </div>
          )}

          {/* J1: à vista com desconto automático da regra comercial. */}
          {autoApplied && (
            <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-2 text-[11px] text-emerald-900">
              Desconto automático à vista ({autoPct}%):{" "}
              <strong>−{formatBRL(autoCents)}</strong> — já aplicado no total.
            </p>
          )}

          {/* AP24 (I1): o presente de boas-vindas do Indica +Risos — o
              Consultor aplica com um botão; o banco confere a validade. */}
          {presente && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
              <p>
                <strong>Presente de boas-vindas Indica +Risos</strong>:{" "}
                {presente.percentual.toLocaleString("pt-BR")}% ({presente.codigo})
                {presente.aplicadoPercentual !== null
                  ? " — aplicado"
                  : presente.situacao === "disponivel" && presente.validoAte
                    ? ` — válido até ${formatBrDate(presente.validoAte)}`
                    : ` — ${SITUACAO_DO_PRESENTE[presente.situacao]}`}
                {presente.situacao === "vencido" && presente.validoAte
                  ? ` em ${formatBrDate(presente.validoAte)}`
                  : ""}
              </p>
              {!locked && negotiation && presente.aplicadoPercentual === null && presente.situacao === "disponivel" && (
                <Button size="sm" variant="outline" disabled={isPending} onClick={() => mudarPresente(true)}>
                  Aplicar
                </Button>
              )}
              {!locked && negotiation && presente.aplicadoPercentual !== null && (
                <Button size="sm" variant="ghost" disabled={isPending} onClick={() => mudarPresente(false)}>
                  Tirar
                </Button>
              )}
              {!locked && !negotiation && presente.situacao === "disponivel" && (
                <span className="text-muted-foreground">Salve a negociação para aplicar.</span>
              )}
            </div>
          )}

          {/* UM resumo do dinheiro (mesmo formato da venda direta). */}
          <MoneySummary
            rows={[
              { label: "Procedimentos aprovados", cents: subtotalCents },
              {
                label: "Benefício do programa",
                cents: programDiscountCents,
                tone: "program",
                note: programConditions?.label ?? undefined,
              },
              {
                label: "Presente de boas-vindas Indica +Risos",
                cents: presenteCents,
                tone: "program",
                note: presente?.aplicadoPercentual
                  ? `${presente.aplicadoPercentual.toLocaleString("pt-BR")}%`
                  : undefined,
              },
              {
                label:
                  effectiveAdjustmentCents < 0
                    ? isProgramMember
                      ? "Desconto do programa"
                      : "Desconto"
                    : "Acréscimo",
                cents: Math.abs(effectiveAdjustmentCents),
                tone: effectiveAdjustmentCents < 0 ? "discount" : "surcharge",
                note:
                  isProgramMember && programDiscountPercent > 0
                    ? `${programDiscountPercent}% em ${installmentsNum}×`
                    : autoApplied
                      ? `${autoPct}% à vista`
                      : undefined,
              },
            ]}
            totalCents={finalCents}
            footer={paymentFooter}
          />

          {/* FIN5: o repasse é FIXO — cada real de desconto sai inteiro da
              margem da clínica. O consultor precisa ver isso ENQUANTO negocia. */}
          <MarginAlert
            priceCents={finalCents}
            // AP81: só o repasse dos itens ACEITOS, como os outros custos.
            payoutCents={repasseDosItensAceitos(
              payoutByItem[option.id],
              option.items.filter((i) => !excluded.has(i.id)).map((i) => i.id),
              payoutByOption[option.id] ?? 0
            )}
            // Só os itens ACEITOS (compra parcial tira o custo do que saiu).
            custos={custosDosItensAceitos(
              custosDaMargem,
              option.items.filter((i) => !excluded.has(i.id)).map((i) => i.id)
            )}
            minimumPercent={minMarginPercent}
          />

          {/* 0203: a tela DIZ que a cobrança já não pode ser reescrita — antes
              o consultor só descobria pelo erro ao salvar. */}
          {scheduleLocked && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
              <strong>Cobrança já em andamento.</strong> Esta venda já tem
              recebimento ou renegociação, então o plano de cobrança não pode
              mais ser reescrito — mexer nele apagaria o histórico do que já foi
              pago. Para mudar valores ou datas, use a{" "}
              <strong>renegociação</strong> na aba Financeiro da ficha do
              cliente.
            </p>
          )}

          {/* 4033: a entrada do contrato novo tem meio próprio. */}
          {regraNovaDoContrato && payMode === "entrada" && downCents > 0 && (
            <label className="block text-xs">
              <span className="font-medium">Como a entrada é paga</span>
              <select
                aria-label="Como a entrada é paga"
                className={cn(inputClass, "mt-1 w-full")}
                value={downMethod}
                disabled={locked || scheduleLocked}
                onChange={(e) => setDownMethod(e.target.value)}
              >
                <option value="">
                  {effectiveMethod === "cartao_parcelado_asaas" ? "Escolha…" : "Do mesmo jeito das parcelas"}
                </option>
                {MEIOS_DA_ENTRADA.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.rotulo}
                  </option>
                ))}
              </select>
              {semMeioDaEntrada && !locked && (
                <span className="mt-1 block text-amber-700 dark:text-amber-300">{AVISO_MEIO_DA_ENTRADA}</span>
              )}
            </label>
          )}

          {/* Cobranças AO VIVO (antes de salvar), em leitura compacta —
              "Personalizar" edita data e valor ali mesmo. */}
          {finalCents > 0 && schedule.length > 0 && (
            <PaymentScheduleEditor
              entries={schedule}
              onChange={(next) => setCustom({ sig, entries: next })}
              totalCents={finalCents}
              minInstallmentCents={minInstallmentCents}
              readOnly={locked || scheduleLocked}
              meioPadrao={effectiveMethod || null}
            />
          )}

          {/* ASA4 (4013): o custo do cartão parcelado pelo Asaas, antes de confirmar. */}
          {clinicId && finalCents > 0 && effectiveMethod === "cartao_parcelado_asaas" && (
            <CustoDoParcelado
              clinicId={clinicId}
              totalCents={schedule.filter((e) => (e.paymentMethod || effectiveMethod) === "cartao_parcelado_asaas").reduce((s, e) => s + e.amountCents, 0)}
              teto={maxInstallmentsAllowed}
              escolhido={installmentsNum}
            />
          )}

          {/* Aviso ao consultor: fora da regra (antes mesmo de salvar). */}
          {!locked && liveViolations.length > 0 && (
            <p className="flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Fora da regra comercial: {liveViolations.join("; ")}. Ao salvar,
                o Gerente da unidade será acionado para autorizar.
              </span>
            </p>
          )}
        </FlowSection>

        {/* ORTO8 (0334): o acordo ortodôntico — só quando a opção escolhida é de
            ortodontia (proposta do Planner ou procedimento de Ortodontia). */}
        {ortho && (ortho.proposalByOption[optionId] || ortho.orthoOptionIds.includes(optionId)) && (
          <OrthoAgreementBlock
            clientId={clientId}
            negotiationId={negotiation?.id ?? null}
            optionId={optionId}
            ortho={ortho}
            locked={locked}
          />
        )}

        {/* PASSO 3 — quem decide e o que ficou combinado. */}
        <FlowSection
          step={3}
          title="Quem decide e observações"
          hint="Informação que ajuda o follow-up e o replanejamento"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-[11px] font-medium text-muted-foreground">
                O cliente é o principal decisor?
              </span>
              <select
                value={decider}
                onChange={(e) =>
                  setDecider(e.target.value as "" | "sim" | "nao")
                }
                disabled={locked}
                className={cn(selectClass, "w-full")}
              >
                <option value="">Não informado</option>
                <option value="sim">Sim</option>
                <option value="nao">Não</option>
              </select>
            </label>
            {decider === "nao" && (
              <label className="block text-sm">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Quem decide? (nome/relação)
                </span>
                <input
                  value={deciderNotes}
                  onChange={(e) => setDeciderNotes(e.target.value)}
                  disabled={locked}
                  className={inputClass}
                />
              </label>
            )}
          </div>
          <label className="block text-sm">
            <span className="text-[11px] font-medium text-muted-foreground">
              Observações da negociação
            </span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={locked}
              className="mt-1 min-h-14 w-full rounded-lg border border-input bg-transparent p-2 text-sm"
            />
          </label>
        </FlowSection>

        {/* Ações — sempre no fim, com a principal em destaque. */}
        {status === "aceita" ? (
          <p className="flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 p-2 text-sm text-emerald-800">
            <CheckCircle2 className="size-4" />
            Cliente aceitou — aguardando o fechamento pelo Assistente Comercial
            (contrato + pagamento).
          </p>
        ) : (
          canEdit && (
            <div className="flex flex-wrap items-center gap-2 border-t pt-3">
              <Button disabled={isPending} onClick={save}>
                {isPending ? "Salvando…" : "Salvar negociação"}
              </Button>
              {negotiation && (
                <Button
                  variant="outline"
                  disabled={
                    isPending ||
                    status === "aguardando_autorizacao" ||
                    status === "devolvida"
                  }
                  onClick={accept}
                >
                  <CheckCircle2 className="mr-1 size-4" />
                  Cliente aceitou
                </Button>
              )}
              {/* AP64: o complemento não volta ao planejamento por aqui (o
                  cliente está em tratamento); a devolução é do Coordenador. */}
              {!ehComplemento && (
                <Button
                  variant="ghost"
                  className="ml-auto text-muted-foreground"
                  disabled={isPending}
                  onClick={() => setReturnOpen(true)}
                >
                  <CornerUpLeft className="mr-1 size-4" />
                  Devolver ao planejamento
                </Button>
              )}
            </div>
          )
        )}
      </CardContent>

      {/* Devolução ao Centro de Planejamento — considerações obrigatórias. */}
      <Dialog open={returnOpen} onOpenChange={setReturnOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Devolver ao Centro de Planejamento</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            O cliente volta à Fase 3 e o Dentista Planner recebe as suas
            considerações (obrigatórias) para refazer o planejamento.
          </p>
          <textarea
            value={considerations}
            onChange={(e) => setConsiderations(e.target.value)}
            placeholder="O que o cliente não aprovou e o que você sugere mudar no plano..."
            className="min-h-24 w-full rounded-lg border border-input bg-transparent p-2 text-sm"
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setReturnOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={isPending || !considerations.trim()}
              onClick={doReturn}
            >
              Devolver com considerações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
