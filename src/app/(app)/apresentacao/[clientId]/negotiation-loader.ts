import { lerModoDoFechamento, type ModoDoFechamento, lerPassagem, type PassagemParaARegraNova } from "@/lib/fechamento-do-contrato";
import "server-only";
import { lerApresentacao } from "@/lib/complemento-comercial";
import { createClient } from "@/lib/supabase/server";
import {
  resolveCommercialRule,
  ruleWithProgramConditions,
  type CommercialRule,
  type CommercialRuleRow,
} from "@/lib/commercial";
import { effectiveRuleWithPpr } from "@/lib/ppr/rules";
import { loadEmpresarialConditions } from "@/lib/empresarial/conditions";
import type { PlanEvent } from "@/lib/planning";
import { projectOptionSessions } from "../../prontuarios/[id]/planning-actions";
import { loadClientPrograms } from "@/lib/programs";
import { applyBenefit } from "@/lib/empresarial/pricing";
import type { ScheduleEntry } from "@/lib/payments";
import {
  parcelamentoDaNegociacao,
  type LinhaDeCobranca,
} from "@/lib/proposta-de-pagamento";
import { carregarOdontoDaApresentacao } from "@/lib/odontograma/carregar";
import { pacoteDosItens } from "@/lib/procedimentos/grupos-db";
import { carregarCustosDaMargem } from "@/lib/finance/custos-da-margem-db";
import type { CustosDaMargem } from "@/lib/finance/custos-da-margem";
import { minutosPelaSequencia } from "@/lib/finance/custos-da-margem";
import { planoDaNegociacao, type OdontoDaApresentacao } from "@/lib/odontograma/aceite";
import { carregarPresente } from "@/lib/indica/presente-db";
import type { PresenteDaNegociacao } from "@/lib/indica/presente";
import type {
  NegotiationData,
  NegotiationOption,
} from "./negotiation-panel";

export type SaleData = {
  contractSigned: boolean;
  /** ZS3 (0343): 'manual' | 'assinatura_digital' | null, e quando. */
  contractSignedSource: string | null;
  contractSignedAt: string | null;
  /** OC-00171 (0392): o papel assinado anexado na marcação à mão. */
  hasPaper: boolean;
  contractPaperName: string | null;
  /** 0202: cobrança gerada — informativo; quem conclui é o pagamento. */
  paymentIssued: boolean;
  paymentConfirmed: boolean;
  closedAt: string | null;
};

/** ORTO8 (0334): o acordo ortodôntico fechado pelo Consultor nesta negociação. */
export type NegotiationOrthoData = {
  monthlyFeeCents: number;
  installmentsCount: number;
  billingMethod: string;
  billingDay: number;
  punctualityDiscountPercent: number;
  retainerCharged: boolean;
  retainerFeeCents: number;
  retainerTerms: string | null;
  notes: string | null;
  /** AP183 D1 (0432): o 1º vencimento combinado (AAAA-MM-DD); nulo = o próximo dia de vencimento depois do fechamento. */
  firstDueDate: string | null;
};

/** ORTO8: o que a tela da negociação precisa saber sobre ortodontia. */
export type NegotiationOrthoBlock = {
  /** Opções com a proposta ortodôntica do Planner (ORTO7). */
  proposalByOption: Record<
    string,
    { treatmentKind: string; plannedMonths: number; maintenanceIntervalDays: number; retainerKind: string }
  >;
  /** Opções com procedimento de Ortodontia (mesmo sem proposta). */
  orthoOptionIds: string[];
  agreement: NegotiationOrthoData | null;
  /** Padrões e limites da unidade (rede → unidade). */
  defaults: {
    monthlyFeeCents: number;
    billingDay: number;
    punctualityDiscountPercent: number;
    maxPunctualityDiscountPercent: number;
    minMonthlyFeeCents: number;
    retainerChargeEnabled: boolean;
    retainerFeeCents: number;
    retainerTerms: string | null;
  };
};

export type NegotiationBlock = {
  planId: string;
  options: NegotiationOption[];
  negotiation: NegotiationData | null;
  /** ORTO8 (0334): nulo quando nada de ortodontia (a tela nem mostra o bloco). */
  ortho: NegotiationOrthoBlock | null;
  /** AP24 (0363/2011): o presente de boas-vindas do Indica (nulo = não indicado). */
  presente: PresenteDaNegociacao | null;
  /** OD4: o desenho do aceite (nulo = não carregou; o painel segue sem ele). */
  odonto: OdontoDaApresentacao | null;
  rule: CommercialRule;
  /** Histórico do plano em negociação (para o Consultor e o Gerente). */
  planEvents: PlanEvent[];
  /** Fechamento (COM4) — existe quando a negociação foi aceita. */
  sale: SaleData | null;
  /** AP201 (4032): contrato na regra nova (sem parcelado na maquininha). */
  regraNovaDoContrato: boolean;
  /** 4033: o contrato antigo pode passar para a regra nova? (nulo = não é com esta pessoa, ou sem a 4033) */
  passagemParaARegraNova: PassagemParaARegraNova | null;
  /** AP201 (4032): quem confirma o pagamento (nulo = sem a 4032 ou sem permissão). */
  modoDoFechamento: ModoDoFechamento | null;
  /**
   * As cobranças desta venda já receberam (ou foram renegociadas): o plano de
   * cobrança não pode mais ser reescrito. A tela precisa DIZER isso — antes o
   * consultor só descobria pelo erro ao salvar.
   */
  scheduleLocked: boolean;
  /** FIN5: repasse estimado por opção + margem mínima da unidade. */
  payoutByOption: Record<string, number>;
  /**
   * AP81 (0376): o repasse item a item, por opção — a tela soma só os itens
   * aceitos. Opção ausente aqui = não deu para ler (banco sem a 0376): vale o
   * total de `payoutByOption`.
   */
  payoutByItem: Record<string, Record<string, number>>;
  minMarginPercent: number | null;
  /**
   * Os custos da unidade para a margem (pedido do dono, 27/10/2026: a mesma
   * conta da Precificação). Nulo = não deu para ler: a tela avisa.
   */
  custosDaMargem: CustosDaMargem | null;
  /** Descrições dos itens não aprovados pelo cliente (aprovação parcial). */
  excludedDescriptions: string[];
  /** Resumo da apresentação (vai no contrato do fechamento). */
  presentationSummary: string | null;
  /**
   * PPR5b: condições de pagamento do PROGRAMA do cliente (PPR+). Ficam acima da
   * regra da rede/unidade — o desconto sai da tabela do plano.
   */
  programConditions: {
    label: string;
    cashDiscountPercent: number;
    maxInstallments: number;
    minInstallmentCents: number;
    tiers: { upToInstallments: number; discountPercent: number }[];
    /** Procedimentos já cobertos pelo plano (sem desconto adicional). */
    coveredProcedureIds: string[];
  } | null;
};

/**
 * Carrega o bloco da negociação de um cliente (COM1/COM2): plano aprovado mais
 * recente, opções aprovadas pelo Coordenador (principal + secundários), a
 * negociação existente e a regra comercial efetiva da unidade. Null quando não
 * há plano aprovado com opções. Usado pela tela de apresentação e pelo cockpit
 * do Consultor.
 */
export async function loadNegotiationBlock(
  clientId: string,
  clinicId: string,
  /** AP64 (0357): o plano complementar em negociação (modo complemento). */
  complementoId: string | null = null
): Promise<NegotiationBlock | null> {
  const supabase = await createClient();

  // OD4: o plano aprovado mais novo QUE VALE. Versão substituída só entra se
  // foi vendida — a negociação aberta dela a 0313 encerra ("substituída").
  const { data: planRows } = await supabase
    .from("treatment_plans")
    .select("id, created_at, superseded_at, plan_negotiations ( status )")
    .eq("client_id", clientId)
    .eq("status", "approved")
    // AP64 (0355): o complemento tem a negociação dele (passo 2), não esta.
    .is("complement_of_plan_id", null)
    .returns<
      {
        id: string;
        created_at: string;
        superseded_at: string | null;
        plan_negotiations: { status: string }[] | { status: string } | null;
      }[]
    >();
  const planId =
    planoDaNegociacao(
      (planRows ?? []).map((p) => {
        const n = Array.isArray(p.plan_negotiations) ? p.plan_negotiations[0] : p.plan_negotiations;
        return {
          id: p.id,
          createdAt: p.created_at,
          supersededAt: p.superseded_at,
          negociacao: n?.status ?? null,
        };
      })
    ) ?? undefined;
  // AP64: no modo complemento, a negociação é a do plano complementar.
  const planoNegociado = complementoId ?? planId;
  if (!planoNegociado) return null;

  const [{ data: optRows }, { data: negRows }, { data: ruleRows }] =
    await Promise.all([
      // Só opções APROVADAS pelo Coordenador (secundários = carta na manga).
      supabase
        .from("treatment_plan_options")
        .select(
          "id, is_primary, title, sort_order, treatment_plan_option_items ( id, description, quantity, unit_price_cents, procedure_id, sort_order, gut_gravity, gut_urgency, gut_tendency, tooth_code, face_codes, region_code, planned_sessions, planned_total_minutes )"
        )
        .eq("plan_id", planoNegociado)
        .eq("review_status", "approved")
        .order("is_primary", { ascending: false })
        .order("sort_order")
        .returns<
          {
            id: string;
            is_primary: boolean;
            title: string;
            sort_order: number;
            treatment_plan_option_items: {
              id: string;
              description: string;
              quantity: number;
              unit_price_cents: number;
              procedure_id: string | null;
              sort_order: number;
              gut_gravity: number | null;
              gut_urgency: number | null;
              gut_tendency: number | null;
              tooth_code: string | null;
              face_codes: string[] | null;
              region_code: string | null;
              planned_sessions: number | null;
              planned_total_minutes: number | null;
            }[];
          }[]
        >(),
      supabase
        .from("plan_negotiations")
        .select(
          "id, code, option_id, status, adjustment_cents, payment_method, installments, partial_reason, client_is_decider, decider_notes, notes, rule_violations, rule_authorized, authorization_note, final_cents, down_payment_cents, plan_negotiation_items ( item_id, included )"
        )
        .eq("plan_id", planoNegociado)
        .limit(1)
        .returns<
          {
            id: string;
            code: string | null;
            option_id: string;
            status: string;
            adjustment_cents: number;
            payment_method: string | null;
            installments: number;
            partial_reason: string | null;
            client_is_decider: boolean | null;
            decider_notes: string | null;
            notes: string | null;
            rule_violations: string | null;
            rule_authorized: boolean;
            authorization_note: string | null;
            final_cents: number;
            down_payment_cents: number;
            plan_negotiation_items: { item_id: string; included: boolean }[];
          }[]
        >(),
      supabase
        .from("commercial_rules")
        .select(
          "clinic_id, max_discount_percent, max_installments, allowed_methods, cash_discount_percent, min_installment_cents_by_method"
        )
        .returns<CommercialRuleRow[]>(),
    ]);

  // J7: benefício do programa por PROCEDIMENTO (Empresarial/PPR+) aplicado aos
  // itens do orçamento — é o desconto que o cliente tem direito, e ele tem de
  // aparecer no valor (antes o plano ia cheio para a negociação).
  const [programs, empresarialConditions] = await Promise.all([
    loadClientPrograms(clientId),
    loadEmpresarialConditions(clientId),
  ]);
  const benefitFor = (procedureId: string | null, lineFull: number): number => {
    if (!procedureId) return 0;
    const b = programs.byProcedure[procedureId];
    if (!b || !b.available) return 0;
    return applyBenefit(
      { benefitType: b.benefitType, benefitValue: b.benefitValue },
      lineFull
    ).savedCents;
  };

  // OC-00007: o Consultor vende com o tamanho real do tratamento. O plano aprovado
  // não recebe mais confirmação: vale a ordem gravada (`opcaoConfigurada`).
  const sessoesPorOpcao = new Map(
    await Promise.all(
      (optRows ?? []).map(async (o) => [o.id, await projectOptionSessions(o.id)] as const)
    )
  );

  const options: NegotiationOption[] = (optRows ?? []).map((o) => ({
    id: o.id,
    title: o.title,
    isPrimary: o.is_primary,
    sessions: sessoesPorOpcao.get(o.id) ?? [],
    items: [...(o.treatment_plan_option_items ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({
        id: i.id,
        description: i.description,
        quantity: i.quantity,
        unitPriceCents: i.unit_price_cents,
        procedureId: i.procedure_id ?? null,
        programDiscountCents: benefitFor(
          i.procedure_id ?? null,
          i.quantity * i.unit_price_cents
        ),
        gutGravity: i.gut_gravity,
        gutUrgency: i.gut_urgency,
        gutTendency: i.gut_tendency,
        toothCode: i.tooth_code ?? null,
        faceCodes: i.face_codes ?? [],
        regionCode: i.region_code ?? null,
        plannedSessions: i.planned_sessions,
        plannedMinutes: i.planned_total_minutes,
      })),
  }));
  if (options.length === 0) return null;

  // 0326 (GP7): de que grupo veio cada item, o preço de tabela e o MÍNIMO do
  // grupo — para o painel avisar antes de salvar (quem trava é o banco). À
  // parte: sem a 0325/0326, a leitura falha e o painel segue sem o aviso.
  {
    const pacoteDe = await pacoteDosItens(
      supabase,
      options.flatMap((o) => o.items.map((i) => i.id))
    );
    const grupoIds = [...new Set([...pacoteDe.values()].map((p) => p.grupo.id))];
    const minimoDe = new Map<string, number | null>();
    if (grupoIds.length > 0) {
      const { data: minRows, error: minErro } = await supabase
        .from("procedure_groups")
        .select("id, min_price_percent")
        .in("id", grupoIds)
        .returns<{ id: string; min_price_percent: number | string | null }[]>();
      if (minErro) console.error("negotiation-loader (mínimo do pacote) failed:", minErro.message);
      for (const m of minRows ?? []) {
        minimoDe.set(m.id, m.min_price_percent === null ? null : Number(m.min_price_percent));
      }
    }
    for (const o of options) {
      for (const i of o.items) {
        const p = pacoteDe.get(i.id);
        if (!p) continue;
        i.pacote = { id: p.grupo.id, nome: p.grupo.nome, minimoPercent: minimoDe.get(p.grupo.id) ?? null };
        i.precoDeTabelaCents = p.precoDeTabelaCents;
      }
    }
  }

  // 0327: o mínimo de cada PROCEDIMENTO — para o painel avisar antes de salvar
  // (quem trava é o banco). Leitura que falha deixa o painel sem o aviso.
  {
    const procIds = [
      ...new Set(options.flatMap((o) => o.items.map((i) => i.procedureId).filter((x): x is string => Boolean(x)))),
    ];
    if (procIds.length > 0) {
      const { data: minRows, error: minErro } = await supabase
        .from("procedures")
        .select("id, name, min_price_cents")
        .in("id", procIds)
        .not("min_price_cents", "is", null)
        .returns<{ id: string; name: string; min_price_cents: number }[]>();
      if (minErro) console.error("negotiation-loader (mínimo do procedimento) failed:", minErro.message);
      const minimoDoProc = new Map((minRows ?? []).map((m) => [m.id, m]));
      for (const o of options) {
        for (const i of o.items) {
          const m = i.procedureId ? minimoDoProc.get(i.procedureId) : undefined;
          if (m) i.minimo = { id: m.id, nome: m.name, minimoCents: m.min_price_cents };
        }
      }
    }
  }

  // OD4: o desenho do aceite (o mesmo da apresentação).
  const { data: cliRow } = await supabase
    .from("clients")
    .select("birth_date")
    .eq("id", clientId)
    .maybeSingle();
  const odonto = await carregarOdontoDaApresentacao(
    clientId,
    (cliRow?.birth_date as string | null) ?? null
  );

  // Histórico do plano em negociação (linha do tempo com autores) — o Gerente
  // usa para entender o plano ao autorizar uma negociação fora da regra.
  const { data: eventRows } = await supabase
    .from("treatment_plan_events")
    .select("id, event_type, description, actor_id, created_at")
    .eq("plan_id", planoNegociado)
    .order("created_at");
  const actorIds = [
    ...new Set(
      (eventRows ?? [])
        .map((e) => e.actor_id as string | null)
        .filter((x): x is string => Boolean(x))
    ),
  ];
  const actorNames = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: people } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", actorIds);
    for (const p of people ?? []) actorNames.set(p.id, p.full_name as string);
  }
  const planEvents: PlanEvent[] = (eventRows ?? []).map((e) => ({
    id: e.id as string,
    type: e.event_type as string,
    description: (e.description as string | null) ?? null,
    actorName: e.actor_id ? (actorNames.get(e.actor_id as string) ?? null) : null,
    at: e.created_at as string,
  }));

  const n = negRows?.[0];
  // J1: o parcelamento da negociação. 0374: com a negociação aberta ele é só a
  // PROPOSTA (`proposed_schedule`); as cobranças nascem no aceite. Proposta
  // lida À PARTE: sem a 0374 a coluna não existe e vale só o das cobranças.
  let schedule: ScheduleEntry[] = [];
  if (n) {
    const [{ data: instRows }, { data: propRow }] = await Promise.all([
      supabase
        .from("payment_installments")
        .select("seq, kind, due_date, amount_cents, status, payment_method")
        .eq("negotiation_id", n.id)
        .order("seq")
        .returns<LinhaDeCobranca[]>(),
      supabase
        .from("plan_negotiations")
        .select("proposed_schedule")
        .eq("id", n.id)
        .maybeSingle<{ proposed_schedule: unknown }>(),
    ]);
    // 4033: o meio próprio da parcela (a entrada do contrato novo).
    schedule = parcelamentoDaNegociacao(instRows ?? [], propRow?.proposed_schedule ?? null, n.payment_method);
  }
  const negotiation: NegotiationData | null = n
    ? {
        id: n.id,
        code: (n.code as string | null) ?? null,
        optionId: n.option_id,
        status: n.status as NegotiationData["status"],
        adjustmentCents: n.adjustment_cents,
        paymentMethod:
          (n.payment_method as NegotiationData["paymentMethod"]) ?? null,
        installments: n.installments,
        partialReason: n.partial_reason,
        clientIsDecider: n.client_is_decider,
        deciderNotes: n.decider_notes,
        notes: n.notes,
        ruleViolations: n.rule_violations,
        ruleAuthorized: n.rule_authorized,
        authorizationNote: n.authorization_note,
        finalCents: n.final_cents,
        downPaymentCents: n.down_payment_cents ?? 0,
        schedule,
        excludedItemIds: (n.plan_negotiation_items ?? [])
          .filter((i) => !i.included)
          .map((i) => i.item_id),
      }
    : null;

  // ORTO8 (0334): ortodontia na negociação — a proposta do Planner por opção,
  // as opções com procedimento de Ortodontia, o acordo já fechado e os
  // padrões/limites da unidade. Leitura tolerante: sem a 0334, nada sai.
  let ortho: NegotiationOrthoBlock | null = null;
  {
    const optionIds = options.map((o) => o.id);
    const [{ data: propRows }, { data: itemRows }, { data: cfgData }, agreementRes] = await Promise.all([
      optionIds.length > 0
        ? supabase
            .from("treatment_plan_ortho")
            .select("option_id, treatment_kind, planned_months, maintenance_interval_days, retainer_kind")
            .in("option_id", optionIds)
        : Promise.resolve({ data: null }),
      optionIds.length > 0
        ? supabase
            .from("treatment_plan_option_items")
            .select("option_id, procedure:procedures ( specialty )")
            .in("option_id", optionIds)
        : Promise.resolve({ data: null }),
      supabase.rpc("ortho_effective_settings", { p_clinic_id: clinicId }),
      n
        ? supabase
            .from("plan_negotiation_ortho")
            .select(
              "monthly_fee_cents, installments_count, billing_method, billing_day, punctuality_discount_percent, retainer_charged, retainer_fee_cents, retainer_terms, notes, first_due_date"
            )
            .eq("negotiation_id", n.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    const proposalByOption: NegotiationOrthoBlock["proposalByOption"] = {};
    for (const p of (propRows ?? []) as {
      option_id: string;
      treatment_kind: string;
      planned_months: number;
      maintenance_interval_days: number;
      retainer_kind: string;
    }[]) {
      proposalByOption[p.option_id] = {
        treatmentKind: p.treatment_kind,
        plannedMonths: Number(p.planned_months ?? 24),
        maintenanceIntervalDays: Number(p.maintenance_interval_days ?? 30),
        retainerKind: p.retainer_kind,
      };
    }
    const orthoOptionIds = [
      ...new Set(
        ((itemRows ?? []) as { option_id: string; procedure: { specialty: string | null } | { specialty: string | null }[] | null }[])
          .filter((i) => {
            const p = Array.isArray(i.procedure) ? i.procedure[0] : i.procedure;
            return /ortod/i.test(p?.specialty ?? "");
          })
          .map((i) => i.option_id)
      ),
    ];
    const cfg = (Array.isArray(cfgData) ? cfgData[0] : cfgData) as
      | {
          monthly_fee_cents: number;
          billing_day: number;
          punctuality_discount_percent: number | string;
          max_punctuality_discount_percent: number | string;
          min_monthly_fee_cents: number;
          retainer_charge_enabled: boolean;
          retainer_fee_cents: number;
          retainer_terms: string | null;
        }
      | null
      | undefined;
    const a = (agreementRes as { data: Record<string, unknown> | null }).data;
    if (cfg && (Object.keys(proposalByOption).length > 0 || orthoOptionIds.length > 0 || a)) {
      ortho = {
        proposalByOption,
        orthoOptionIds,
        agreement: a
          ? {
              monthlyFeeCents: Number(a.monthly_fee_cents ?? 0),
              installmentsCount: Number(a.installments_count ?? 12),
              billingMethod: String(a.billing_method ?? "boleto"),
              billingDay: Number(a.billing_day ?? 10),
              punctualityDiscountPercent: Number(a.punctuality_discount_percent ?? 0),
              retainerCharged: a.retainer_charged === true,
              retainerFeeCents: Number(a.retainer_fee_cents ?? 0),
              retainerTerms: (a.retainer_terms as string | null) ?? null,
              notes: (a.notes as string | null) ?? null,
              firstDueDate: (a.first_due_date as string | null) ?? null,
            }
          : null,
        defaults: {
          monthlyFeeCents: Number(cfg.monthly_fee_cents ?? 0),
          billingDay: Number(cfg.billing_day ?? 10),
          punctualityDiscountPercent: Number(cfg.punctuality_discount_percent ?? 0),
          maxPunctualityDiscountPercent: Number(cfg.max_punctuality_discount_percent ?? 10),
          minMonthlyFeeCents: Number(cfg.min_monthly_fee_cents ?? 0),
          retainerChargeEnabled: cfg.retainer_charge_enabled === true,
          retainerFeeCents: Number(cfg.retainer_fee_cents ?? 0),
          retainerTerms: cfg.retainer_terms ?? null,
        },
      };
    }
  }

  // Fechamento (COM4): existe quando a negociação foi aceita.
  let sale: SaleData | null = null;
  if (n) {
    const { data: saleRow } = await supabase
      .from("commercial_sales")
      .select("contract_signed, contract_signed_source, contract_signed_at, payment_issued, payment_confirmed, closed_at")
      .eq("negotiation_id", n.id)
      .maybeSingle();
    if (saleRow) {
      sale = {
        contractSigned: saleRow.contract_signed as boolean,
        contractSignedSource: (saleRow.contract_signed_source as string | null) ?? null,
        contractSignedAt: (saleRow.contract_signed_at as string | null) ?? null,
        hasPaper: false,
        contractPaperName: null,
        paymentIssued: Boolean(saleRow.payment_issued),
        paymentConfirmed: saleRow.payment_confirmed as boolean,
        closedAt: (saleRow.closed_at as string | null) ?? null,
      };
      // OC-00171: as colunas da 0392 À PARTE — sem a migração no banco, a
      // leitura acima não quebra e a tela só não mostra o papel.
      const { data: papel } = await supabase
        .from("commercial_sales")
        .select("contract_paper_path, contract_paper_name")
        .eq("negotiation_id", n.id)
        .maybeSingle<{ contract_paper_path: string | null; contract_paper_name: string | null }>();
      if (papel?.contract_paper_path) {
        sale.hasPaper = true;
        sale.contractPaperName = papel.contract_paper_name ?? null;
      }
    }
  }

  // AP201 (4032): lidos À PARTE — sem a migração no banco as leituras falham
  // caladas e a tela segue como antes (regra antiga, marcação à mão).
  let regraNovaDoContrato = false;
  let modoDoFechamento: ModoDoFechamento | null = null;
  let passagemParaARegraNova: PassagemParaARegraNova | null = null;
  {
    const marca = n
      ? await supabase.from("plan_negotiations").select("method_rule").eq("id", n.id).maybeSingle<{ method_rule: string | null }>()
      : await supabase.from("plan_negotiations").select("method_rule").limit(1).maybeSingle<{ method_rule: string | null }>();
    // Negociação ainda não gravada nasce na regra nova (padrão da coluna).
    if (!marca.error) regraNovaDoContrato = n ? marca.data?.method_rule === "asa4" : true;
    if (n && n.status === "aceita") {
      const { data: modo } = await supabase.rpc("commercial_closing_mode", { p_negotiation_id: n.id });
      modoDoFechamento = lerModoDoFechamento(modo);
    }
    // 4033: só se pergunta pelo contrato ANTIGO (a marca foi lida sem erro).
    if (n && !marca.error && !regraNovaDoContrato) {
      const { data: passagem } = await supabase.rpc("negotiation_can_go_to_new_rule", { p_negotiation_id: n.id });
      passagemParaARegraNova = lerPassagem(passagem);
    }
  }

  // A cobrança já andou? Mesma condição do SCHEDULE_LOCKED no banco.
  let scheduleLocked = false;
  if (n) {
    const { data: instRows } = await supabase
      .from("payment_installments")
      .select("id, status, paid_amount_cents")
      .eq("negotiation_id", n.id);
    scheduleLocked = (instRows ?? []).some(
      (i) =>
        ["paga", "parcial", "renegociada"].includes(i.status as string) ||
        Number(i.paid_amount_cents ?? 0) > 0
    );
  }

  // Itens não aprovados pelo cliente (aprovação parcial) — vão no contrato.
  const excludedSet = new Set(negotiation?.excludedItemIds ?? []);
  const excludedDescriptions = options
    .flatMap((o) => o.items)
    .filter((i) => excludedSet.has(i.id))
    .map((i) => i.description);

  // Resumo da apresentação (COM2) — embutido no contrato do fechamento.
  // AP64 (C1): no modo complemento, o resumo é o da apresentação DELE.
  const presRow = await lerApresentacao(supabase, clientId, complementoId);

  // J3: camada ÚNICA de programas do cliente (PPR+ E Risarte Empresarial) —
  // procedimento coberto por QUALQUER programa não recebe desconto manual de
  // novo, e o selo mostra o programa certo.
  const ppr = programs.ppr?.active ? programs.ppr : null;
  const coveredProcedureIds = Object.values(programs.byProcedure)
    .filter((b) => b.available && b.benefitType !== "NOT_COVERED")
    .map((b) => b.procedureId);
  const baseRule = resolveCommercialRule(ruleRows ?? [], clinicId);
  const programConditions =
    ppr && ppr.planName
      ? {
          label: `PPR+ ${ppr.planName}`,
          cashDiscountPercent: ppr.cashDiscountPercent,
          maxInstallments: ppr.maxInstallments,
          minInstallmentCents: ppr.minInstallmentCents,
          tiers: ppr.tiers.map((t) => ({
            upToInstallments: t.upToInstallments,
            discountPercent: t.discountPercent,
          })),
          coveredProcedureIds,
        }
      : programs.active
        ? {
            // Empresarial: o desconto é POR PROCEDIMENTO (não há faixas de
            // parcelamento), mas a empresa parceira define formas de pagamento
            // e parcelamento próprios (J5).
            label: programs.label ?? "Risarte Empresarial",
            cashDiscountPercent: 0,
            maxInstallments: empresarialConditions?.maxInstallments ?? 0,
            minInstallmentCents: 0,
            tiers: [] as { upToInstallments: number; discountPercent: number }[],
            coveredProcedureIds,
          }
        : null;

  // FIN5: quanto cada opção custa em repasse — base do alerta de margem.
  const payoutByOption: Record<string, number> = {};
  const payoutByItem: Record<string, Record<string, number>> = {};
  // AP84: os minutos de cadeira de cada item pela SEQUÊNCIA montada. Erro ou
  // sequência que a pessoa não pode ler = sem linha: vale o planejado do item.
  const minutosDaSequencia: Record<string, number> = {};
  for (const o of options) {
    const sequencia = await supabase.rpc("project_option_sessions", { p_option_id: o.id });
    if (!sequencia.error && Array.isArray(sequencia.data)) {
      Object.assign(
        minutosDaSequencia,
        minutosPelaSequencia(
          sequencia.data as { item_id: string; planned_minutes: number | null }[]
        )
      );
    }
    const { data } = await supabase.rpc("estimated_option_payout", {
      p_option_id: o.id,
      p_clinic_id: clinicId,
    });
    payoutByOption[o.id] = Number(data ?? 0);
    // AP81: o mesmo repasse, item a item. Erro (função ausente, leitura que
    // falhou) NÃO vira "zero de repasse": a opção fica de fora e a tela usa o
    // total acima.
    const porItem = await supabase.rpc("estimated_option_payout_by_item", {
      p_option_id: o.id,
      p_clinic_id: clinicId,
    });
    if (!porItem.error && Array.isArray(porItem.data)) {
      payoutByItem[o.id] = Object.fromEntries(
        (porItem.data as { item_id: string; payout_cents: number }[]).map((r) => [
          r.item_id,
          Number(r.payout_cents ?? 0),
        ])
      );
    }
  }
  const { data: minMargin } = await supabase.rpc("min_margin_percent", {
    p_clinic: clinicId,
  });

  // A margem com os custos da Precificação: cadeira (AP84: os minutos da
  // SEQUÊNCIA montada; sem ela, os planejados do item; sem eles, os do
  // cadastro × quantidade), material e laboratório.
  const custosDaMargem = await carregarCustosDaMargem(
    supabase,
    clinicId,
    (optRows ?? []).flatMap((o) =>
      (o.treatment_plan_option_items ?? []).map((i) => ({
        itemId: i.id,
        procedureId: i.procedure_id,
        quantidade: i.quantity,
        minutosPlanejados: minutosDaSequencia[i.id] ?? i.planned_total_minutes,
      }))
    )
  );

  return {
    planId: planoNegociado,
    options,
    negotiation,
    regraNovaDoContrato,
    passagemParaARegraNova,
    modoDoFechamento,
    odonto,
    payoutByOption,
    payoutByItem,
    minMarginPercent: minMargin === null ? null : Number(minMargin),
    custosDaMargem,
    // J4b/J5: MESMA regra da venda direta — o PPR+ amplia teto/parcelas e as
    // formas de pagamento pelo plano, e o Empresarial pela condição da empresa
    // parceira (boleto + parcelamento próprio).
    rule: ruleWithProgramConditions(
      effectiveRuleWithPpr(
        baseRule,
        ppr
          ? {
              cashDiscountPercent: ppr.cashDiscountPercent,
              maxInstallments: ppr.maxInstallments,
              allowedMethods: ppr.allowedMethods,
              tiers: ppr.tiers,
            }
          : null
      ),
      empresarialConditions
    ),
    planEvents,
    sale,
    scheduleLocked,
    excludedDescriptions,
    presentationSummary: (presRow?.summary as string | null) ?? null,
    programConditions,
    ortho,
    // AP24: só no PRIMEIRO tratamento — o complemento não leva presente.
    presente: complementoId ? null : await carregarPresente(clientId, negotiation?.id ?? null),
  };
}
