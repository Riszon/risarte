import "server-only";
import { getSessionContext, hasRoleInClinic } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadClientPrograms } from "@/lib/programs";
import { effectiveRuleWithPpr } from "@/lib/ppr/rules";
import { applyBenefit } from "@/lib/empresarial/pricing";
import {
  resolveCommercialRule,
  ruleWithProgramConditions,
  type CommercialRule,
  type CommercialRuleRow,
  type PaymentMethod,
} from "@/lib/commercial";
import { loadEmpresarialConditions } from "@/lib/empresarial/conditions";
import {
  canLaunchDirectSaleProcedure,
  directSaleStatusOf,
  type DirectSaleFlags,
} from "@/lib/direct-sale";
import type { DirectSaleRow } from "../../comercial/venda-direta/direct-sale-item";
import type { UserRole } from "@/lib/roles";
import type { ScheduleEntry } from "@/lib/payments";

/** Um procedimento que ESTE usuário pode lançar, já com o benefício aplicado. */
export type SellableProcedure = {
  id: string;
  name: string;
  /** Preço que a venda vai usar (preço da unidade, se houver; senão o padrão). */
  unitPriceCents: number;
  /** Preço padrão da REDE (para transparência quando a unidade tem outro). */
  defaultPriceCents: number;
  /** Verdadeiro quando a unidade tem preço próprio (diferente do padrão). */
  isUnitPrice: boolean;
  /** Quanto o programa desconta neste procedimento (0 = sem benefício). */
  programDiscountCents: number;
  /** Motivo de o benefício estar indisponível (carência/limite), se houver. */
  benefitBlockedReason: string | null;
  /** Brinde que acompanha o benefício (ex.: escova nova a cada limpeza). */
  giftLabel: string | null;
  /** Nome do programa que está cobrindo (PPR+ / Empresarial). */
  benefitProgram: string | null;
};

export type ChartAppointment = {
  id: string;
  startsAt: string;
  type: string;
  status: string;
  providerName: string | null;
  /** Já passou do horário = o atendimento provavelmente já aconteceu. */
  isPast: boolean;
};

export type DirectSaleContext = {
  canLaunch: boolean;
  canClose: boolean;
  isManager: boolean;
  procedures: SellableProcedure[];
  appointments: ChartAppointment[];
  rule: CommercialRule;
  programActive: boolean;
  programName: string | null;
  /** VD3: faixas do plano do cliente (PPR+) — o desconto muda com as parcelas. */
  programConditions: DirectSaleRow["programConditions"];
  /** VD3: maquininha ainda permitida no cartão parcelado (chave da rede). */
  cardMachine: boolean;
};

/**
 * Contexto do pop-up de VENDA DIRETA no prontuário (docs/COMERCIAL.md §7.6):
 * só os procedimentos que ESTE usuário pode lançar, com o desconto do programa
 * já calculado, os atendimentos do cliente para vincular, e a regra comercial
 * da unidade (limita desconto/parcelas/meios no fechamento).
 */
export async function loadDirectSaleContext(
  clientId: string,
  clinicId: string
): Promise<DirectSaleContext> {
  const session = await getSessionContext();
  const supabase = await createClient();
  const roles = (session.rolesByClinic[clinicId] ?? []) as UserRole[];

  const isManager =
    session.isAdminMaster || hasRoleInClinic(session, clinicId, ["unit_manager"]);
  // Quem FECHA: recepção, gerente ou SDR (a SDR é revalidada item a item).
  const canClose =
    session.isAdminMaster ||
    hasRoleInClinic(session, clinicId, ["receptionist", "unit_manager", "sdr"]);

  const [
    { data: procRows },
    { data: unitPrices },
    { data: ruleRows },
    program,
    empresarial,
  ] = await Promise.all([
      supabase
        .from("procedures")
        .select(
          "id, name, default_price_cents, direct_sale, direct_sale_reception, direct_sale_sdr"
        )
        .eq("direct_sale", true)
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("clinic_procedure_prices")
        .select("procedure_id, price_cents")
        .eq("clinic_id", clinicId),
      supabase
        .from("commercial_rules")
        .select("clinic_id, max_discount_percent, max_installments, allowed_methods, cash_discount_percent, min_installment_cents_by_method")
        .returns<CommercialRuleRow[]>(),
      loadClientPrograms(clientId),
      // J5: condição de pagamento da empresa parceira (boleto, parcelas).
      loadEmpresarialConditions(clientId),
    ]);

  const priceByProcedure = new Map<string, number>();
  for (const p of unitPrices ?? []) {
    priceByProcedure.set(p.procedure_id as string, p.price_cents as number);
  }

  const procedures: SellableProcedure[] = [];
  for (const p of (procRows ?? []) as {
    id: string;
    name: string;
    default_price_cents: number;
    direct_sale: boolean | null;
    direct_sale_reception: boolean | null;
    direct_sale_sdr: boolean | null;
  }[]) {
    const flags: DirectSaleFlags = {
      directSale: Boolean(p.direct_sale),
      reception: Boolean(p.direct_sale_reception),
      sdr: Boolean(p.direct_sale_sdr),
    };
    if (!canLaunchDirectSaleProcedure(roles, session.isAdminMaster, flags)) {
      continue;
    }
    const defaultPriceCents = p.default_price_cents ?? 0;
    const override = priceByProcedure.get(p.id);
    const unitPriceCents = override ?? defaultPriceCents;
    const benefit = program.byProcedure[p.id];
    const applied =
      benefit && benefit.available
        ? applyBenefit(
            { benefitType: benefit.benefitType, benefitValue: benefit.benefitValue },
            unitPriceCents
          )
        : { chargedCents: unitPriceCents, savedCents: 0 };
    procedures.push({
      id: p.id,
      name: p.name,
      unitPriceCents,
      defaultPriceCents,
      isUnitPrice: override != null && override !== defaultPriceCents,
      programDiscountCents: applied.savedCents,
      benefitBlockedReason:
        benefit && !benefit.available ? benefit.blockedReason : null,
      // Brinde do PPR+ (escova a cada limpeza) — só quando o benefício vale.
      giftLabel:
        benefit?.available && program.sourceByProcedure[p.id] === "ppr"
          ? (program.ppr?.byProcedure[p.id]?.giftLabel ?? null)
          : null,
      benefitProgram: benefit ? (program.label ?? null) : null,
    });
  }

  // Atendimentos do cliente para VINCULAR (obrigatório — decisão §7.8).
  // Cancelados/faltas são descartados no JS (evita comparar o enum com um
  // rótulo inválido, que derrubaria a query e deixaria a lista vazia).
  const { data: apptRows, error: apptError } = await supabase
    .from("appointments")
    .select(
      "id, starts_at, type, status, provider:profiles!appointments_provider_user_id_fkey ( full_name )"
    )
    .eq("client_id", clientId)
    .order("starts_at", { ascending: false })
    .limit(50);
  if (apptError) {
    console.error("loadDirectSaleContext appointments failed:", apptError.message);
  }

  const now = Date.now();
  const appointments: ChartAppointment[] = (
    (apptRows ?? []) as {
      id: string;
      starts_at: string;
      type: string;
      status: string;
      provider: { full_name: string } | { full_name: string }[] | null;
    }[]
  )
    .filter((a) => a.status !== "cancelled" && a.status !== "no_show")
    .map((a) => {
    const prov = Array.isArray(a.provider) ? a.provider[0] : a.provider;
    return {
      id: a.id,
      startsAt: a.starts_at,
      type: a.type,
      status: a.status,
      providerName: prov?.full_name ?? null,
      isPast: new Date(a.starts_at).getTime() < now,
    };
  });

  return {
    canLaunch: procedures.length > 0,
    canClose,
    isManager,
    procedures,
    appointments,
    // Programas são superiores à regra da rede/unidade: ampliam parcelas e
    // formas de pagamento — PPR+ pelo plano, Empresarial pela empresa (J5).
    rule: ruleWithProgramConditions(
      effectiveRuleWithPpr(
        resolveCommercialRule(ruleRows ?? [], clinicId),
        program.ppr
          ? {
              cashDiscountPercent: program.ppr.cashDiscountPercent,
              maxInstallments: program.ppr.maxInstallments,
              allowedMethods: program.ppr.allowedMethods,
              tiers: program.ppr.tiers,
            }
          : null
      ) as CommercialRule,
      empresarial
    ),
    programActive: program.active,
    // Mostra de qual programa veio o benefício (PPR+ ou Empresarial).
    programName: program.label ?? program.companyName,
    programConditions: program.ppr?.planName
      ? {
          planName: program.ppr.planName,
          cashDiscountPercent: program.ppr.cashDiscountPercent,
          maxInstallments: program.ppr.maxInstallments,
          minInstallmentCents: program.ppr.minInstallmentCents,
          tiers: program.ppr.tiers,
        }
      : null,
    cardMachine: await maquininhaLigada(supabase),
  };
}

/**
 * 4011: a chave da rede "maquininha no cartão parcelado da venda direta".
 * Banco sem a 4011 (ou leitura recusada): vale como sempre foi — ligada.
 */
async function maquininhaLigada(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<boolean> {
  const { data } = await supabase
    .from("sale_method_settings")
    .select("card_machine_direct_sale")
    .maybeSingle();
  return data
    ? Boolean((data as { card_machine_direct_sale: boolean }).card_machine_direct_sale)
    : true;
}

/** Procedimento avulso (venda direta) no prontuário: em aberto ou concluído. */
export type DirectSaleSession = {
  id: string;
  procedureName: string;
  state: "open" | "scheduled" | "done" | "cancelled";
  doneAt: string | null;
  executorName: string | null;
  providerName: string | null;
  appointmentAt: string | null;
};

/**
 * Vendas diretas DESTE cliente (para fechar no próprio prontuário) + os
 * procedimentos avulsos (sessões sem plano) com o estado (aberto/concluído).
 */
export async function loadClientDirectSales(
  clientId: string,
  clinicId: string
): Promise<{ sales: DirectSaleRow[]; sessions: DirectSaleSession[] }> {
  const session = await getSessionContext();
  const supabase = await createClient();

  const [saleRes, sessRes, ruleRes, program, empresarial] =
    await Promise.all([
    supabase
      .from("direct_sales")
      .select(
        "id, code, clinic_id, client_id, client_name, subtotal_cents, discount_cents, program_discount_cents, surcharge_cents, final_cents, installments, payment_method, contract_signed, contract_signed_by, payment_issued, payment_confirmed, payment_confirmed_by, cancelled, status, attendance_done_before, created_by, created_at, closed_at"
      )
      .eq("client_id", clientId)
      .order("created_at", { ascending: false }),
    supabase
      .from("treatment_sessions")
      .select(
        "id, procedure_name, status, done_at, executed_by, appointment:appointments!treatment_sessions_appointment_id_fkey ( starts_at, status, provider:profiles!appointments_provider_user_id_fkey ( full_name ) )"
      )
      .eq("client_id", clientId)
      .is("plan_id", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("commercial_rules")
      .select("clinic_id, max_discount_percent, max_installments, allowed_methods, cash_discount_percent, min_installment_cents_by_method")
      .returns<CommercialRuleRow[]>(),
    loadClientPrograms(clientId),
    loadEmpresarialConditions(clientId),
  ]);
  if (saleRes.error)
    console.error("loadClientDirectSales sales failed:", saleRes.error.message);
  if (sessRes.error)
    console.error("loadClientDirectSales sessions failed:", sessRes.error.message);
  const saleRows = saleRes.data;
  // VD3: os itens SÓ das vendas deste cliente. A leitura era de TODOS os itens
  // que a pessoa enxerga, sem filtro — a API corta em 1.000 linhas, e a venda
  // aparecia sem procedimento nenhum quando a rede passava disso (visto no
  // treino, 16/11/2026).
  const itemRes =
    (saleRows ?? []).length > 0
      ? await supabase
          .from("direct_sale_items")
          .select(
            "id, sale_id, procedure_id, description, quantity, unit_price_cents, program_discount_cents, final_cents"
          )
          .in(
            "sale_id",
            (saleRows ?? []).map((s) => s.id as string)
          )
      : { data: [], error: null };
  if (itemRes.error)
    console.error("loadClientDirectSales items failed:", itemRes.error.message);
  const sessRows = sessRes.data;
  const ruleRows = ruleRes.data;
  // VD3-3: o nome da unidade de cada venda (o comprovante diz onde comprou).
  const unidadesIds = [...new Set((saleRows ?? []).map((s) => s.clinic_id as string))];
  const { data: unidades } = unidadesIds.length
    ? await supabase.from("clinics").select("id, name").in("id", unidadesIds)
    : { data: [] as { id: string; name: string }[] };
  const nomeDaUnidade = new Map((unidades ?? []).map((u) => [u.id as string, u.name as string]));

  // Itens agrupados por venda (busca separada — embeds são o ponto frágil).
  const itemsBySale = new Map<
    string,
    {
      procedure_id: string | null;
      description: string;
      quantity: number;
      unit_price_cents: number;
      program_discount_cents: number;
      final_cents: number;
    }[]
  >();
  for (const it of (itemRes.data ?? []) as {
    sale_id: string;
    procedure_id: string | null;
    description: string;
    quantity: number;
    unit_price_cents: number;
    program_discount_cents: number;
    final_cents: number;
  }[]) {
    const list = itemsBySale.get(it.sale_id) ?? [];
    list.push({
      procedure_id: it.procedure_id ?? null,
      description: it.description,
      quantity: it.quantity,
      unit_price_cents: it.unit_price_cents,
      program_discount_cents: it.program_discount_cents,
      final_cents: it.final_cents,
    });
    itemsBySale.set(it.sale_id, list);
  }
  const isProgramMember = program.active;

  const canClose =
    session.isAdminMaster ||
    hasRoleInClinic(session, clinicId, ["receptionist", "unit_manager", "sdr"]);
  const isManager =
    session.isAdminMaster || hasRoleInClinic(session, clinicId, ["unit_manager"]);
  // Regra do fechamento: a da unidade AMPLIADA pelos programas do cliente —
  // plano do PPR+ e/ou condição da empresa parceira (J5).
  const rule = ruleWithProgramConditions(
    effectiveRuleWithPpr(
      resolveCommercialRule(ruleRows ?? [], clinicId),
      program.ppr
        ? {
            cashDiscountPercent: program.ppr.cashDiscountPercent,
            maxInstallments: program.ppr.maxInstallments,
            allowedMethods: program.ppr.allowedMethods,
            tiers: program.ppr.tiers,
          }
        : null
    ) as CommercialRule,
    empresarial
  );

  // VD3: a venda do prontuário chegava SEM a regra do meio (4011), sem a chave
  // da maquininha e sem as parcelas salvas — a tela oferecia os meios da venda
  // antiga para uma venda nova. As três leituras são à parte: banco sem a
  // 4011 segue como era.
  const saleIds = (saleRows ?? []).map((s) => s.id as string);
  const methodRuleBySale = new Map<string, string | null>();
  const cancelReasonBySale = new Map<string, string | null>();
  const scheduleBySale = new Map<string, ScheduleEntry[]>();
  const nextDueBySale = new Map<string, NonNullable<DirectSaleRow["nextDue"]>>();
  let cardMachine = true;
  if (saleIds.length > 0) {
    const { data: regras, error: semRegra } = await supabase
      .from("direct_sales")
      .select("id, method_rule")
      .in("id", saleIds);
    if (!semRegra)
      for (const r of (regras ?? []) as { id: string; method_rule: string | null }[])
        methodRuleBySale.set(r.id, r.method_rule);
    // 0451: o motivo do cancelamento, lido à parte (banco sem a 0451 segue como era).
    const { data: motivos, error: semMotivo } = await supabase
      .from("direct_sales")
      .select("id, cancel_reason")
      .in("id", saleIds)
      .not("cancel_reason", "is", null);
    if (!semMotivo)
      for (const r of (motivos ?? []) as { id: string; cancel_reason: string | null }[])
        cancelReasonBySale.set(r.id, r.cancel_reason);
    cardMachine = await maquininhaLigada(supabase);
    const { data: instRows } = await supabase
      .from("payment_installments")
      .select(
        "direct_sale_id, seq, kind, due_date, amount_cents, paid_amount_cents, payment_method, status"
      )
      .in("direct_sale_id", saleIds)
      .order("seq")
      .returns<
        {
          direct_sale_id: string;
          seq: number;
          kind: string;
          due_date: string;
          amount_cents: number;
          paid_amount_cents: number | null;
          payment_method: string | null;
          status: string;
        }[]
      >();
    for (const r of instRows ?? []) {
      const list = scheduleBySale.get(r.direct_sale_id) ?? [];
      list.push({
        seq: r.seq,
        kind: r.kind === "entrada" ? "entrada" : "parcela",
        dueDate: r.due_date,
        amountCents: r.amount_cents,
        paymentMethod: r.payment_method,
      });
      scheduleBySale.set(r.direct_sale_id, list);
      // A primeira parcela ainda em aberto: é o que o balcão recebe agora.
      if (
        !nextDueBySale.has(r.direct_sale_id) &&
        (r.status === "em_aberto" || r.status === "parcial")
      ) {
        nextDueBySale.set(r.direct_sale_id, {
          seq: r.seq,
          amountCents: Math.max(0, r.amount_cents - (r.paid_amount_cents ?? 0)),
          paymentMethod: r.payment_method,
          dueDate: r.due_date,
        });
      }
    }
  }

  const idsForNames = [
    ...new Set(
      [
        ...(saleRows ?? []).flatMap((s) => [
          s.created_by as string | null,
          s.contract_signed_by as string | null,
          s.payment_confirmed_by as string | null,
        ]),
        ...(sessRows ?? []).map(
          (r) => (r as { executed_by: string | null }).executed_by
        ),
      ].filter((x): x is string => Boolean(x))
    ),
  ];
  const names = new Map<string, string>();
  if (idsForNames.length > 0) {
    const { data: people } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", idsForNames);
    for (const p of people ?? []) names.set(p.id, p.full_name as string);
  }

  const sales: DirectSaleRow[] = (saleRows ?? []).map((s) => ({
    id: s.id as string,
    code: (s.code as string | null) ?? null,
    clinicId: s.clinic_id as string,
    clinicName: nomeDaUnidade.get(s.clinic_id as string) ?? null,
    closedAt: (s.closed_at as string | null) ?? null,
    clientId: s.client_id as string | null,
    clientName: s.client_name as string | null,
    subtotalCents: s.subtotal_cents as number,
    discountCents: s.discount_cents as number,
    programDiscountCents: (s.program_discount_cents as number) ?? 0,
    surchargeCents: s.surcharge_cents as number,
    finalCents: s.final_cents as number,
    installments: s.installments as number,
    paymentMethod: (s.payment_method as PaymentMethod | null) ?? null,
    contractSigned: s.contract_signed as boolean,
    paymentIssued: s.payment_issued as boolean,
    paymentConfirmed: s.payment_confirmed as boolean,
    cancelled: s.cancelled as boolean,
    status: s.cancelled
      ? "cancelada"
      : directSaleStatusOf({
          contractSigned: s.contract_signed as boolean,
          paymentIssued: s.payment_issued as boolean,
          paymentConfirmed: s.payment_confirmed as boolean,
        }),
    attendanceDoneBefore: s.attendance_done_before as boolean,
    createdByName: s.created_by
      ? (names.get(s.created_by as string) ?? null)
      : null,
    createdAt: s.created_at as string,
    items: (itemsBySale.get(s.id as string) ?? []).map((i) => {
      // Avisos do PPR+ no fechamento: brinde a entregar e benefício bloqueado
      // (ex.: "Já utilizado. Libera em 25/11/2026").
      const ppr = i.procedure_id
        ? (program.ppr?.byProcedure[i.procedure_id] ?? null)
        : null;
      return {
        description: i.description,
        quantity: i.quantity,
        unitPriceCents: i.unit_price_cents,
        programDiscountCents: i.program_discount_cents,
        finalCents: i.final_cents,
        giftLabel:
          ppr && i.program_discount_cents > 0 ? (ppr.giftLabel ?? null) : null,
        benefitNote:
          ppr && !ppr.available && i.program_discount_cents === 0
            ? `Benefício do PPR+ não liberado: ${ppr.blockedReason ?? ""}`
            : null,
      };
    }),
    rule,
    // Condições do plano do cliente para o fechamento (faixas de desconto).
    programConditions: program.ppr?.planName
      ? {
          planName: program.ppr.planName,
          cashDiscountPercent: program.ppr.cashDiscountPercent,
          maxInstallments: program.ppr.maxInstallments,
          minInstallmentCents: program.ppr.minInstallmentCents,
          tiers: program.ppr.tiers,
        }
      : null,
    canClose,
    isManager,
    isProgramMember,
    methodRule: methodRuleBySale.get(s.id as string) ?? null,
    cancelReason: cancelReasonBySale.get(s.id as string) ?? null,
    cardMachine,
    schedule: scheduleBySale.get(s.id as string) ?? [],
    nextDue: nextDueBySale.get(s.id as string) ?? null,
    contractSignedByName: s.contract_signed_by
      ? (names.get(s.contract_signed_by as string) ?? null)
      : null,
    paymentConfirmedByName: s.payment_confirmed_by
      ? (names.get(s.payment_confirmed_by as string) ?? null)
      : null,
  }));

  type SessProvider = { full_name: string } | { full_name: string }[] | null;
  const sessions: DirectSaleSession[] = (
    (sessRows ?? []) as {
      id: string;
      procedure_name: string;
      status: "pending" | "scheduled" | "done" | "cancelled";
      done_at: string | null;
      executed_by: string | null;
      appointment:
        | { starts_at: string; status: string; provider: SessProvider }
        | { starts_at: string; status: string; provider: SessProvider }[]
        | null;
    }[]
  ).map((r) => {
    const ap = Array.isArray(r.appointment) ? r.appointment[0] : r.appointment;
    const provRaw = ap?.provider ?? null;
    const prov = Array.isArray(provRaw) ? provRaw[0] : provRaw;
    const isScheduled =
      ap != null && (ap.status === "scheduled" || ap.status === "confirmed");
    return {
      id: r.id,
      procedureName: r.procedure_name,
      state:
        // J4a: procedimento de venda cancelada não conta como feito.
        r.status === "cancelled"
          ? "cancelled"
          : r.status === "done"
            ? "done"
            : isScheduled
              ? "scheduled"
              : "open",
      doneAt: r.done_at,
      executorName: r.executed_by ? (names.get(r.executed_by) ?? null) : null,
      providerName: prov?.full_name ?? null,
      appointmentAt: ap?.starts_at ?? null,
    };
  });

  return { sales, sessions };
}
