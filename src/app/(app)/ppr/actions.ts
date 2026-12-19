"use server";

import { cancelarCobrancasDasMensalidades, MENSAGEM_DA_TRAVA_DA_MENSALIDADE } from "@/lib/asaas/mensalidades";
import { contagemConfirmada, naoConseguiConferir } from "@/lib/contagem";
import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { formatCpf } from "@/lib/masks";
import {
  canManagePpr,
  canSellPpr,
  extraDependentCount,
  maxDependentsOf,
  pprMonthlyCents,
  type PprPlan,
} from "@/lib/ppr/rules";
import type { PprRecurringMethod, PprSaleOrigin } from "@/lib/ppr/constants";
import type { UserRole } from "@/lib/roles";

export type PprActionResult = {
  ok: boolean;
  error?: string;
  membershipId?: string;
  /**
   * Deu certo, MAS algo ficou para conferir. Hoje só existe um caso: o
   * dependente entrou (ou saiu), e a mensalidade não pôde ser recalculada.
   * Não é erro — o ato aconteceu — e por isso não vai em `error`.
   */
  aviso?: string;
};

/** Dependente: ou já é cliente, ou é cadastrado na hora (CPF opcional). */
export type PprDependentInput = {
  clientId?: string;
  fullName?: string;
  cpf?: string;
  birthDate?: string;
  phone?: string;
  relationship: string;
  /** Unidade do dependente — pode ser diferente da do titular (PPR5). */
  clinicId?: string;
};

type PlanRow = {
  id: string;
  name: string;
  monthly_cents: number;
  allows_dependents: boolean;
  included_dependents: number;
  allows_extra_dependents: boolean;
  extra_dependent_cents: number;
  max_dependents: number | null;
  is_active: boolean;
};

function toPlan(row: PlanRow): PprPlan {
  return {
    id: row.id,
    name: row.name,
    monthlyCents: row.monthly_cents,
    allowsDependents: row.allows_dependents,
    includedDependents: row.included_dependents,
    allowsExtraDependents: row.allows_extra_dependents,
    extraDependentCents: row.extra_dependent_cents,
    maxDependents: row.max_dependents,
    // Campos que não entram no cálculo da mensalidade.
    cashDiscountPercent: 0,
    maxInstallments: 1,
    minInstallmentCents: 0,
    gracePeriodDays: 0,
    socialEnabled: false,
    socialPointsPerCents: 5000,
  };
}

/** Código do cartão do beneficiário: PPR-XXXX-XXXX (sem letras ambíguas). */
function cardCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const block = () =>
    Array.from(
      { length: 4 },
      () => alphabet[Math.floor(Math.random() * alphabet.length)]
    ).join("");
  return `PPR-${block()}-${block()}`;
}

function rolesAt(
  session: Awaited<ReturnType<typeof getSessionContext>>,
  clinicId: string
): UserRole[] {
  return session.rolesByClinic[clinicId] ?? [];
}

function refresh(membershipId?: string, clientId?: string) {
  revalidatePath("/ppr");
  revalidatePath("/ppr/adesoes");
  if (membershipId) revalidatePath(`/ppr/adesoes/${membershipId}`);
  if (clientId) {
    revalidatePath(`/prontuarios/${clientId}`);
    revalidatePath(`/comercial/${clientId}`);
  }
}

async function logEvent(
  membershipId: string,
  clinicId: string,
  type: string,
  description: string
) {
  const session = await getSessionContext();
  const supabase = await createClient();
  await supabase.from("ppr_events").insert({
    membership_id: membershipId,
    clinic_id: clinicId,
    event_type: type,
    description,
    created_by: session.userId,
  });
}

// ---------------------------------------------------------------------------
// Busca do dependente por CPF (autopreenchimento + trava do PPR+)
// ---------------------------------------------------------------------------

export type PprCandidate = {
  found: boolean;
  clientId?: string;
  fullName?: string;
  birthDate?: string | null;
  clinicId?: string | null;
  clinicName?: string | null;
  /** Já é beneficiário de um plano vivo — não pode entrar em outro. */
  alreadyInPpr?: boolean;
  pprPlanName?: string | null;
  pprRole?: "titular" | "dependente" | null;
};

/**
 * Digitou o CPF do dependente: se já existe cliente na rede, devolve os dados
 * para autopreencher — e avisa se essa pessoa já faz parte de um plano do PPR+
 * (uma pessoa só pode estar em UM plano).
 */
export async function lookupPprCandidate(cpf: string): Promise<PprCandidate> {
  await getSessionContext();
  const formatted = formatCpf(cpf ?? "");
  if (formatted.replace(/\D/g, "").length !== 11) return { found: false };

  const supabase = await createClient();
  const { data: dup } = await supabase.rpc("find_duplicate_client", {
    p_cpf: formatted,
    p_full_name: "",
    p_birth_date: null,
  });
  const hit = (dup ?? [])[0] as
    | { client_id: string; full_name: string; clinic_id: string; clinic_name: string }
    | undefined;
  if (!hit) return { found: false };

  const { data: client } = await supabase
    .from("clients")
    .select("id, full_name, birth_date, clinic_id")
    .eq("id", hit.client_id)
    .maybeSingle();

  const { data: benRows } = await supabase
    .from("ppr_beneficiaries")
    .select("role, membership:ppr_memberships ( status, plan:ppr_plans ( name ) )")
    .eq("client_id", hit.client_id)
    .is("left_at", null);
  let alreadyInPpr = false;
  let pprPlanName: string | null = null;
  let pprRole: "titular" | "dependente" | null = null;
  for (const r of (benRows ?? []) as {
    role: string;
    membership:
      | { status: string; plan: { name: string } | { name: string }[] | null }
      | { status: string; plan: { name: string } | { name: string }[] | null }[]
      | null;
  }[]) {
    const m = Array.isArray(r.membership) ? r.membership[0] : r.membership;
    if (!m || m.status === "cancelado") continue;
    const plan = Array.isArray(m.plan) ? m.plan[0] : m.plan;
    alreadyInPpr = true;
    pprPlanName = plan?.name ?? null;
    pprRole = r.role === "titular" ? "titular" : "dependente";
    break;
  }

  return {
    found: true,
    clientId: hit.client_id,
    fullName: client?.full_name ?? hit.full_name,
    birthDate: (client?.birth_date as string | null) ?? null,
    clinicId: (client?.clinic_id as string | null) ?? hit.clinic_id ?? null,
    clinicName: hit.clinic_name ?? null,
    alreadyInPpr,
    pprPlanName,
    pprRole,
  };
}

/** Este cliente já está em algum plano vivo do PPR+? */
async function livePprMembershipOf(
  clientId: string
): Promise<{ planName: string | null } | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ppr_beneficiaries")
    .select("membership:ppr_memberships ( status, plan:ppr_plans ( name ) )")
    .eq("client_id", clientId)
    .is("left_at", null);
  for (const r of (data ?? []) as {
    membership:
      | { status: string; plan: { name: string } | { name: string }[] | null }
      | { status: string; plan: { name: string } | { name: string }[] | null }[]
      | null;
  }[]) {
    const m = Array.isArray(r.membership) ? r.membership[0] : r.membership;
    if (!m || m.status === "cancelado") continue;
    const plan = Array.isArray(m.plan) ? m.plan[0] : m.plan;
    return { planName: plan?.name ?? null };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Venda / adesão
// ---------------------------------------------------------------------------

/**
 * Vende o PPR+ para um cliente: cria a adesão (aguardando ativação), o titular
 * e os dependentes. A adesão só vira ATIVA com contrato assinado + primeira
 * mensalidade confirmada (decisão 5).
 */
export async function createPprMembership(input: {
  clinicId: string;
  planId: string;
  holderClientId: string;
  origin: PprSaleOrigin;
  paymentMethod: PprRecurringMethod;
  billingDay: number;
  dependents: PprDependentInput[];
  notes?: string;
  /** Continuidade de um plano de outra unidade (transferência do titular). */
  transferredFromId?: string;
  /**
   * "Este cliente já era do PPR+" (0448, spec 30): adesão feita fora do
   * riSZon. Só Gerente e Admin Master. A carência conta de `memberSince`, não
   * é venda nova e a 1ª mensalidade fica marcada como paga fora.
   */
  brought?: { memberSince: string; reason: string };
}): Promise<PprActionResult> {
  const session = await getSessionContext();
  if (
    !canSellPpr(rolesAt(session, input.clinicId), input.origin, session.isAdminMaster)
  ) {
    return { ok: false, error: "Você não pode vender o PPR+ por este fluxo." };
  }
  if (input.brought) {
    if (!canManagePpr(rolesAt(session, input.clinicId), session.isAdminMaster))
      return { ok: false, error: "Só o Gerente da unidade e o Admin Master cadastram quem já era do PPR+." };
    if (input.transferredFromId)
      return { ok: false, error: "A continuidade de outra unidade não é adesão trazida de fora." };
    const problema = broughtInputProblem(input.brought.memberSince, input.brought.reason);
    if (problema) return { ok: false, error: problema };
  }

  const supabase = await createClient();
  const { data: planRow } = await supabase
    .from("ppr_plans")
    .select(
      "id, name, monthly_cents, allows_dependents, included_dependents, allows_extra_dependents, extra_dependent_cents, max_dependents, is_active"
    )
    .eq("id", input.planId)
    .maybeSingle();
  if (!planRow || !(planRow as PlanRow).is_active)
    return { ok: false, error: "Plano indisponível." };
  const plan = toPlan(planRow as PlanRow);

  const deps = input.dependents.filter(
    (d) => d.clientId || (d.fullName ?? "").trim()
  );
  if (deps.length > 0 && !plan.allowsDependents)
    return { ok: false, error: `O ${plan.name} é individual, sem dependentes.` };
  const max = maxDependentsOf(plan);
  if (max !== null && deps.length > max)
    return {
      ok: false,
      error: `O ${plan.name} aceita no máximo ${max} dependente(s).`,
    };

  // Um cliente não pode ter duas adesões vivas ao mesmo tempo.
  const { data: current } = await supabase
    .from("ppr_beneficiaries")
    .select("membership_id, membership:ppr_memberships ( status )")
    .eq("client_id", input.holderClientId)
    .is("left_at", null);
  const alive = (current ?? []).some((r) => {
    const m = Array.isArray(r.membership) ? r.membership[0] : r.membership;
    return m && (m as { status: string }).status !== "cancelado";
  });
  if (alive)
    return { ok: false, error: "Este cliente já participa de um plano do PPR+." };

  const extras = extraDependentCount(plan, deps.length);
  const monthly = pprMonthlyCents(plan, extras);

  const { data: created, error } = await supabase
    .from("ppr_memberships")
    .insert({
      clinic_id: input.clinicId,
      plan_id: input.planId,
      holder_client_id: input.holderClientId,
      status: "aguardando_ativacao",
      monthly_cents: monthly,
      extra_dependents: extras,
      payment_method: input.paymentMethod,
      billing_day: input.billingDay,
      sale_origin: input.origin,
      transferred_from_id: input.transferredFromId ?? null,
      sold_by: session.userId,
      notes: input.notes?.trim() || null,
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error || !created) {
    console.error("createPprMembership failed:", error?.message);
    return { ok: false, error: "Não foi possível registrar a adesão." };
  }
  const membershipId = created.id as string;

  // Titular. ATENÇÃO: num insert em lote, TODAS as linhas precisam ter as
  // mesmas colunas (o PostgREST recusa o lote inteiro se faltar uma) — por isso
  // o titular também leva relationship/is_extra explícitos.
  const rows: Record<string, unknown>[] = [
    {
      membership_id: membershipId,
      clinic_id: input.clinicId,
      client_id: input.holderClientId,
      role: "titular",
      relationship: null,
      card_code: cardCode(),
      is_extra: false,
    },
  ];

  // Dependentes: reaproveita o cliente que já existe (por CPF) e só cadastra
  // quem ainda não está na rede (decisão 8 — mesma unidade do titular).
  for (const [i, d] of deps.entries()) {
    let clientId = d.clientId ?? null;
    if (!clientId) {
      const cpf = d.cpf ? formatCpf(d.cpf) : "";
      if (cpf.replace(/\D/g, "").length === 11) {
        const { data: dup } = await supabase.rpc("find_duplicate_client", {
          p_cpf: cpf,
          p_full_name: "",
          p_birth_date: null,
        });
        if (dup && dup.length > 0) clientId = dup[0].client_id as string;
      }
      if (!clientId) {
        const depClinic = d.clinicId || input.clinicId;
        // Cliente que entra pelo PPR+ recebe código PPR-00000 (decisão do dono).
        const { data: codeData } = await supabase.rpc(
          "next_client_code_prefixed",
          { p_clinic_id: depClinic, p_prefix: "PPR" }
        );
        const { data: newClient, error: cErr } = await supabase
          .from("clients")
          .insert({
            clinic_id: depClinic,
            full_name: (d.fullName ?? "").trim(),
            cpf: cpf || null,
            birth_date: d.birthDate || null,
            phone: d.phone || null,
            code: typeof codeData === "string" ? codeData : null,
            // I5: fica registrado que este cadastro nasceu no PPR+.
            origin_program: "ppr",
            created_by: session.userId,
          })
          .select("id")
          .single();
        if (cErr || !newClient) {
          console.error("createPprMembership dependent failed:", cErr?.message);
          return {
            ok: false,
            error: `Não foi possível cadastrar o dependente ${d.fullName ?? ""}.`,
          };
        }
        clientId = newClient.id as string;
      }
    }
    // Uma pessoa, um plano: se o dependente já é beneficiário, não entra.
    const live = await livePprMembershipOf(clientId);
    if (live) {
      await supabase.from("ppr_memberships").delete().eq("id", membershipId);
      return {
        ok: false,
        error: `${d.fullName ?? "O dependente"} já faz parte do PPR+${live.planName ? ` (${live.planName})` : ""}. Cancele o plano atual para incluí-lo aqui.`,
      };
    }
    rows.push({
      membership_id: membershipId,
      // O dependente pode pertencer a OUTRA unidade (decisão PPR5); o plano e o
      // pagamento continuam com o titular.
      clinic_id: d.clinicId || input.clinicId,
      client_id: clientId,
      role: "dependente",
      relationship: d.relationship?.trim() || null,
      card_code: cardCode(),
      is_extra: i >= plan.includedDependents,
    });
  }

  const { error: bErr } = await supabase.from("ppr_beneficiaries").insert(rows);
  if (bErr) {
    // Sem beneficiários a adesão não serve para nada: desfaz para não deixar
    // registro solto na lista.
    console.error("ppr_beneficiaries insert failed:", bErr.message);
    await supabase.from("ppr_memberships").delete().eq("id", membershipId);
    return {
      ok: false,
      error: "Não foi possível registrar os beneficiários. Tente de novo.",
    };
  }

  await logEvent(
    membershipId,
    input.clinicId,
    "adesao",
    `Adesão ao ${plan.name} — ${deps.length} dependente(s)`
  );

  if (input.brought) {
    const { error: bErro } = await supabase.rpc("ppr_membership_mark_brought", {
      p_membership_id: membershipId,
      p_member_since: input.brought.memberSince,
      p_reason: input.brought.reason.trim(),
    });
    if (bErro) {
      console.error("ppr_membership_mark_brought failed:", bErro.message);
      await supabase.from("ppr_memberships").delete().eq("id", membershipId);
      return { ok: false, error: broughtErrorMessage(bErro.message) };
    }
  }

  // Avisa a unidade: recepção, gerente e coordenador precisam saber da adesão
  // para agendar a primeira limpeza e acompanhar o beneficiário.
  // ⚠️ AP58: pela porta do banco (0316). Gravar direto na tabela de avisos era
  // recusado em silêncio — ela não tem regra de gravar, de propósito. A adesão
  // já está registrada; se o aviso falhar, quem vendeu fica sabendo.
  const { error: avisoErro } = await supabase.rpc(
    "notify_ppr_membership_created",
    { p_membership_id: membershipId }
  );
  if (avisoErro) {
    console.error("notify_ppr_membership_created failed:", avisoErro.message);
  }
  await logAudit({
    action: "create",
    entityType: "ppr_membership",
    entityId: membershipId,
    clinicId: input.clinicId,
  });
  refresh(membershipId, input.holderClientId);
  return avisoErro
    ? {
        ok: true,
        membershipId,
        aviso:
          "A adesão foi registrada, mas o aviso à recepção, ao gerente e ao coordenador não foi entregue. Avise a unidade.",
      }
    : { ok: true, membershipId };
}

/**
 * Regra de ouro do PPR+: contrato assinado + 1ª mensalidade confirmada. Com os
 * dois marcados, a adesão vira ATIVA e a carência começa a contar.
 */
export async function pprCloseStep(
  membershipId: string,
  step: "contract" | "payment",
  value: boolean
): Promise<PprActionResult> {
  const session = await getSessionContext();
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("ppr_memberships")
    .select(
      "id, clinic_id, status, contract_signed, first_payment_confirmed, holder_client_id, member_since"
    )
    .eq("id", membershipId)
    .maybeSingle();
  if (!m) return { ok: false, error: "Adesão não encontrada." };
  if (m.status === "cancelado")
    return { ok: false, error: "Adesão cancelada." };

  const roles = rolesAt(session, m.clinic_id as string);
  const allowed =
    session.isAdminMaster ||
    canSellPpr(roles, "venda_direta") ||
    canSellPpr(roles, "comercial") ||
    canManagePpr(roles);
  if (!allowed) return { ok: false, error: "Você não pode alterar esta adesão." };
  if (step === "payment" && !value && m.member_since)
    return {
      ok: false,
      error:
        "A 1ª mensalidade desta adesão foi paga fora do riSZon (o cliente já era do PPR+). Para mudar, o Admin Master desmarca \"já era do PPR+\".",
    };

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: now };
  if (step === "contract") {
    patch.contract_signed = value;
    patch.contract_signed_at = value ? now : null;
    patch.contract_signed_by = value ? session.userId : null;
  } else {
    patch.first_payment_confirmed = value;
    patch.first_payment_at = value ? now : null;
    patch.first_payment_by = value ? session.userId : null;
  }

  const contract = step === "contract" ? value : (m.contract_signed as boolean);
  const paid = step === "payment" ? value : (m.first_payment_confirmed as boolean);
  const activating = contract && paid && m.status === "aguardando_ativacao";
  if (activating) {
    patch.status = "ativo";
    patch.activated_at = now;
  }

  const { error } = await supabase
    .from("ppr_memberships")
    .update(patch)
    .eq("id", membershipId);
  if (error) {
    console.error("pprCloseStep failed:", error.message);
    return { ok: false, error: "Não foi possível atualizar a adesão." };
  }

  await logEvent(
    membershipId,
    m.clinic_id as string,
    activating ? "ativacao" : step,
    activating
      ? m.member_since
        ? "Plano ATIVADO (contrato assinado; já era do PPR+, 1ª mensalidade paga fora)"
        : "Plano ATIVADO (contrato assinado + 1ª mensalidade confirmada)"
      : step === "contract"
        ? value
          ? "Contrato de adesão assinado"
          : "Assinatura do contrato desmarcada"
        : value
          ? "Primeira mensalidade confirmada"
          : "Pagamento desmarcado"
  );
  await logAudit({
    action: "update",
    entityType: "ppr_membership",
    entityId: membershipId,
    clinicId: m.clinic_id as string,
  });
  // 4018 (4a): assinada a adesão de boleto/Pix na unidade ligada, a 1ª
  // mensalidade já nasceu no banco; a cobrança sai na hora pelo Asaas.
  if (step === "contract" && value) {
    const { criarCobrancasAutomaticas } = await import("@/lib/asaas/cobrancas-automaticas");
    await criarCobrancasAutomaticas({ origem: "gatilho", ator: session.userId, clinicId: m.clinic_id as string, mensalidade: { tipo: "ppr_charge" } }).catch(() => null);
  }
  refresh(membershipId, m.holder_client_id as string);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// "Membro do PPR+ desde" — quem já era do PPR+ antes do riSZon (0448, spec 30)
// ---------------------------------------------------------------------------

function hojeNoBrasil(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** Confere a data e o motivo antes de ir ao banco (o banco confere de novo). */
function broughtInputProblem(memberSince: string, reason: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(memberSince)) return "Informe a data \"Membro do PPR+ desde\".";
  if (memberSince > hojeNoBrasil()) return "A data \"Membro do PPR+ desde\" não pode ser futura.";
  if (!reason.trim()) return "Informe o motivo (ex.: assinatura do Asaas desde 2025).";
  return null;
}

function broughtErrorMessage(msg: string): string {
  if (msg.includes("ONLY_ADMIN_MASTER")) return "Só o Admin Master muda a data ou desmarca \"já era do PPR+\".";
  if (msg.includes("NOT_ALLOWED")) return "Só o Gerente da unidade e o Admin Master marcam \"já era do PPR+\".";
  if (msg.includes("FUTURE_DATE")) return "A data \"Membro do PPR+ desde\" não pode ser futura.";
  if (msg.includes("AFTER_ACTIVATION")) return "A data \"Membro do PPR+ desde\" não pode ser depois da ativação no riSZon.";
  if (msg.includes("REASON_REQUIRED")) return "Informe o motivo.";
  if (msg.includes("MEMBERSHIP_CANCELLED")) return "Adesão cancelada.";
  if (msg.includes("NOT_BROUGHT")) return "Esta adesão não está marcada como \"já era do PPR+\".";
  return "Não foi possível registrar \"Membro do PPR+ desde\".";
}

/**
 * Marca, corrige ou desmarca (`memberSince = null`) "já era do PPR+" numa
 * adesão. Marcar: Gerente e Admin Master; mudar a data ou desmarcar: só o
 * Admin Master (o banco decide e registra no histórico).
 */
export async function markPprBrought(
  membershipId: string,
  memberSince: string | null,
  reason: string
): Promise<PprActionResult> {
  const session = await getSessionContext();
  if (memberSince) {
    const problema = broughtInputProblem(memberSince, reason);
    if (problema) return { ok: false, error: problema };
  } else if (!reason.trim()) return { ok: false, error: "Informe o motivo." };
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("ppr_memberships")
    .select("id, clinic_id, holder_client_id")
    .eq("id", membershipId)
    .maybeSingle();
  if (!m) return { ok: false, error: "Adesão não encontrada." };
  if (!canManagePpr(rolesAt(session, m.clinic_id as string), session.isAdminMaster))
    return { ok: false, error: broughtErrorMessage("NOT_ALLOWED") };
  const { error } = await supabase.rpc("ppr_membership_mark_brought", {
    p_membership_id: membershipId,
    p_member_since: memberSince,
    p_reason: reason.trim(),
  });
  if (error) {
    console.error("markPprBrought failed:", error.message);
    return { ok: false, error: broughtErrorMessage(error.message) };
  }
  await logAudit({
    action: "update",
    entityType: "ppr_membership",
    entityId: membershipId,
    clinicId: m.clinic_id as string,
  });
  refresh(membershipId, m.holder_client_id as string);
  return { ok: true };
}

/** Cancela a adesão: todos perdem os benefícios e o selo (fica no histórico). */
export async function cancelPprMembership(
  membershipId: string,
  reason: string
): Promise<PprActionResult> {
  const session = await getSessionContext();
  if (!reason.trim())
    return { ok: false, error: "Informe o motivo do cancelamento." };

  const supabase = await createClient();
  const { data: m } = await supabase
    .from("ppr_memberships")
    .select("id, clinic_id, holder_client_id, status")
    .eq("id", membershipId)
    .maybeSingle();
  if (!m) return { ok: false, error: "Adesão não encontrada." };
  if (!canManagePpr(rolesAt(session, m.clinic_id as string), session.isAdminMaster))
    return { ok: false, error: "Só o Gerente da unidade pode cancelar." };

  // 4018: os meses que ainda não venceram caem; as cobranças vivas deles são
  // canceladas no Asaas antes (as vencidas continuam como dívida).
  const { data: futuras } = await supabase
    .from("ppr_charges")
    .select("id")
    .eq("membership_id", membershipId)
    .in("status", ["em_aberto", "atrasada"])
    .gte("due_date", new Date().toISOString().slice(0, 10));
  const canc = await cancelarCobrancasDasMensalidades({ tipo: "ppr_charge", ids: (futuras ?? []).map((x) => x.id as string), actorId: session.userId, motivo: "cancelamento da adesão do PPR+" });
  if (!canc.ok) return { ok: false, error: canc.error };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("ppr_memberships")
    .update({
      status: "cancelado",
      cancelled_at: now,
      cancelled_by: session.userId,
      cancel_reason: reason.trim(),
      updated_at: now,
    })
    .eq("id", membershipId);
  if (error) return { ok: false, error: "Não foi possível cancelar." };

  await logEvent(
    membershipId,
    m.clinic_id as string,
    "cancelamento",
    `Cancelado — ${reason.trim()}`
  );
  await logAudit({
    action: "update",
    entityType: "ppr_membership_cancel",
    entityId: membershipId,
    clinicId: m.clinic_id as string,
  });
  refresh(membershipId, m.holder_client_id as string);
  return { ok: true };
}

/** Suspende/reativa manualmente (a suspensão automática vem no PPR6). */
export async function setPprStatus(
  membershipId: string,
  status: "ativo" | "suspenso"
): Promise<PprActionResult> {
  const session = await getSessionContext();
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("ppr_memberships")
    .select("id, clinic_id, holder_client_id, contract_signed, first_payment_confirmed")
    .eq("id", membershipId)
    .maybeSingle();
  if (!m) return { ok: false, error: "Adesão não encontrada." };
  if (!canManagePpr(rolesAt(session, m.clinic_id as string), session.isAdminMaster))
    return { ok: false, error: "Só o Gerente da unidade pode fazer isso." };
  if (status === "ativo" && !(m.contract_signed && m.first_payment_confirmed))
    return {
      ok: false,
      error: "Para ativar, o contrato precisa estar assinado e a 1ª mensalidade paga.",
    };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("ppr_memberships")
    .update({
      status,
      suspended_at: status === "suspenso" ? now : null,
      activated_at: status === "ativo" ? now : undefined,
      updated_at: now,
    })
    .eq("id", membershipId);
  if (error) return { ok: false, error: "Não foi possível alterar a situação." };

  await logEvent(
    membershipId,
    m.clinic_id as string,
    status,
    status === "suspenso" ? "Plano suspenso" : "Plano reativado"
  );
  refresh(membershipId, m.holder_client_id as string);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// PPR6 — mensalidades, inadimplência e pontos do Riso+ Social
// ---------------------------------------------------------------------------

/** Gera a mensalidade do mês para as adesões ativas da unidade. */
export async function generatePprCharges(
  clinicId: string,
  month?: string
): Promise<PprActionResult & { created?: number }> {
  const session = await getSessionContext();
  if (
    !session.isAdminMaster &&
    !canManagePpr(rolesAt(session, clinicId)) &&
    !canSellPpr(rolesAt(session, clinicId), "venda_direta")
  ) {
    return { ok: false, error: "Você não pode gerar as mensalidades." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ppr_generate_charges", {
    p_month: month ?? new Date().toISOString().slice(0, 8) + "01",
    p_clinic_id: clinicId,
  });
  if (error) {
    console.error("ppr_generate_charges failed:", error.message);
    return { ok: false, error: "Não foi possível gerar as mensalidades." };
  }
  await logAudit({
    action: "create",
    entityType: "ppr_charges",
    entityId: clinicId,
    clinicId,
  });
  revalidatePath("/ppr/mensalidades");
  return { ok: true, created: (data as number | null) ?? 0 };
}

/** Baixa (ou desfaz) o pagamento de uma mensalidade. */
export async function markPprChargePaid(
  chargeId: string,
  paid: boolean
): Promise<PprActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("ppr_mark_charge_paid", {
    p_charge_id: chargeId,
    p_paid: paid,
  });
  if (error) {
    const m = error.message;
    if (m.includes("NOT_ALLOWED"))
      return { ok: false, error: "Você não pode dar baixa nesta mensalidade." };
    if (m.includes("CHARGE_ACTIVE")) return { ok: false, error: MENSAGEM_DA_TRAVA_DA_MENSALIDADE };
    console.error("ppr_mark_charge_paid failed:", m);
    return { ok: false, error: "Não foi possível atualizar a mensalidade." };
  }
  revalidatePath("/ppr/mensalidades");
  revalidatePath("/ppr/adesoes");
  return { ok: true };
}

/** Aplica os prazos de inadimplência (suspende/cancela quem passou). */
export async function refreshPprDelinquency(
  clinicId: string
): Promise<PprActionResult & { changed?: number }> {
  const session = await getSessionContext();
  if (!canManagePpr(rolesAt(session, clinicId), session.isAdminMaster)) {
    return { ok: false, error: "Só o Gerente pode rodar a inadimplência." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ppr_refresh_delinquency", {
    p_clinic_id: clinicId,
  });
  if (error) {
    console.error("ppr_refresh_delinquency failed:", error.message);
    return { ok: false, error: "Não foi possível atualizar a inadimplência." };
  }
  revalidatePath("/ppr/mensalidades");
  revalidatePath("/ppr/adesoes");
  return { ok: true, changed: (data as number | null) ?? 0 };
}

// ---------------------------------------------------------------------------
// Dependentes depois da venda
// ---------------------------------------------------------------------------

/**
 * Recalcula a mensalidade pelo número de dependentes vivos na adesão.
 *
 * Devolve `false` quando NÃO recalculou — e, nesse caso, deixa a mensalidade
 * como estava. ⚠️ AP11: antes, uma contagem que falhava virava ZERO
 * dependentes, e a mensalidade era regravada SEM os extras — a adesão passava
 * a cobrar menos do que devia, em silêncio, até alguém perceber na fatura.
 */
async function recalcMonthly(membershipId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("ppr_memberships")
    .select("id, plan:ppr_plans ( * )")
    .eq("id", membershipId)
    .maybeSingle();
  if (!m) return false;
  const planRow = (Array.isArray(m.plan) ? m.plan[0] : m.plan) as PlanRow | null;
  if (!planRow) return false;
  const deps = contagemConfirmada(
    await supabase
      .from("ppr_beneficiaries")
      .select("id", { count: "exact", head: true })
      .eq("membership_id", membershipId)
      .eq("role", "dependente")
      .is("left_at", null)
  );
  // Mensalidade errada é pior que mensalidade velha: a velha está errada por
  // UM dependente; a de "zero dependentes" pode estar errada por todos.
  if (deps === null) return false;
  const plan = toPlan(planRow);
  const { error } = await supabase
    .from("ppr_memberships")
    .update({
      extra_dependents: extraDependentCount(plan, deps),
      monthly_cents: pprMonthlyCents(plan, extraDependentCount(plan, deps)),
      updated_at: new Date().toISOString(),
    })
    .eq("id", membershipId);
  return !error;
}

// ⚠️ A frase diz o que RESOLVE. Abrir a adesão de novo não recalcula nada —
// só a próxima inclusão ou retirada recalcula —, então mandar "conferir"
// deixaria a pessoa olhando um valor errado sem ter o que fazer com ele.
const AVISO_DA_MENSALIDADE =
  "O dependente foi registrado, mas a mensalidade não pôde ser recalculada e ficou com o valor anterior. Relate o problema (com o código da adesão) para o valor ser corrigido.";

export async function addPprDependent(
  membershipId: string,
  dependent: PprDependentInput
): Promise<PprActionResult> {
  const session = await getSessionContext();
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("ppr_memberships")
    .select("id, clinic_id, status, holder_client_id, plan:ppr_plans ( * )")
    .eq("id", membershipId)
    .maybeSingle();
  if (!m) return { ok: false, error: "Adesão não encontrada." };
  if (m.status === "cancelado")
    return { ok: false, error: "Adesão cancelada." };
  const roles = rolesAt(session, m.clinic_id as string);
  if (
    !session.isAdminMaster &&
    !canSellPpr(roles, "venda_direta") &&
    !canSellPpr(roles, "comercial") &&
    !canManagePpr(roles)
  )
    return { ok: false, error: "Você não pode alterar esta adesão." };

  const planRow = (Array.isArray(m.plan) ? m.plan[0] : m.plan) as PlanRow | null;
  if (!planRow) return { ok: false, error: "Plano não encontrado." };
  const plan = toPlan(planRow);
  const current = contagemConfirmada(
    await supabase
      .from("ppr_beneficiaries")
      .select("id", { count: "exact", head: true })
      .eq("membership_id", membershipId)
      .eq("role", "dependente")
      .is("left_at", null)
  );
  // ⚠️ AP11: sem contar, o limite de dependentes do plano deixava de valer.
  if (current === null) {
    return { ok: false, error: naoConseguiConferir("quantos dependentes a adesão já tem") };
  }
  const max = maxDependentsOf(plan);
  if (!plan.allowsDependents)
    return { ok: false, error: "Este plano é individual." };
  if (max !== null && current >= max)
    return { ok: false, error: `Este plano aceita no máximo ${max} dependente(s).` };

  let clientId = dependent.clientId ?? null;
  if (!clientId) {
    const cpf = dependent.cpf ? formatCpf(dependent.cpf) : "";
    if (cpf.replace(/\D/g, "").length === 11) {
      const { data: dup } = await supabase.rpc("find_duplicate_client", {
        p_cpf: cpf,
        p_full_name: "",
        p_birth_date: null,
      });
      if (dup && dup.length > 0) clientId = dup[0].client_id as string;
    }
    if (!clientId) {
      const { data: codeData } = await supabase.rpc("next_client_code_prefixed", {
        p_clinic_id: (dependent.clinicId || m.clinic_id) as string,
        p_prefix: "PPR",
      });
      const { data: newClient, error: cErr } = await supabase
        .from("clients")
        .insert({
          clinic_id: m.clinic_id,
          full_name: (dependent.fullName ?? "").trim(),
          cpf: cpf || null,
          birth_date: dependent.birthDate || null,
          phone: dependent.phone || null,
          code: typeof codeData === "string" ? codeData : null,
          // I5: fica registrado que este cadastro nasceu no PPR+.
          origin_program: "ppr",
          created_by: session.userId,
        })
        .select("id")
        .single();
      if (cErr || !newClient)
        return { ok: false, error: "Não foi possível cadastrar o dependente." };
      clientId = newClient.id as string;
    }
  }

  // Uma pessoa, um plano (a trava definitiva está no banco — migração 0166).
  const live = await livePprMembershipOf(clientId);
  if (live)
    return {
      ok: false,
      error: `Esta pessoa já faz parte do PPR+${live.planName ? ` (${live.planName})` : ""}. Cancele o plano atual para incluí-la como dependente.`,
    };

  const { error } = await supabase.from("ppr_beneficiaries").insert({
    membership_id: membershipId,
    clinic_id: dependent.clinicId || m.clinic_id,
    client_id: clientId,
    role: "dependente",
    relationship: dependent.relationship?.trim() || null,
    card_code: cardCode(),
    is_extra: current >= plan.includedDependents,
  });
  if (error) {
    console.error("addPprDependent failed:", error.message);
    return { ok: false, error: "Não foi possível incluir o dependente." };
  }

  const recalculou = await recalcMonthly(membershipId);
  await logEvent(
    membershipId,
    m.clinic_id as string,
    "dependente_incluido",
    `Dependente incluído (${dependent.relationship ?? "—"})`
  );
  refresh(membershipId, m.holder_client_id as string);
  return recalculou ? { ok: true } : { ok: true, aviso: AVISO_DA_MENSALIDADE };
}

/**
 * Muda a UNIDADE de um beneficiário (PPR5). Dependente que troca de unidade só
 * atualiza a informação — o plano e o pagamento continuam com o titular. Para o
 * titular, mudar a unidade significa transferir o plano: o caminho é cancelar
 * na unidade A e fazer a nova adesão na B (que puxa este plano).
 */
export async function setPprBeneficiaryClinic(
  beneficiaryId: string,
  clinicId: string
): Promise<PprActionResult> {
  const session = await getSessionContext();
  const supabase = await createClient();
  const { data: b } = await supabase
    .from("ppr_beneficiaries")
    .select("id, membership_id, clinic_id, client_id, role")
    .eq("id", beneficiaryId)
    .maybeSingle();
  if (!b) return { ok: false, error: "Beneficiário não encontrado." };
  if (b.role === "titular")
    return {
      ok: false,
      error:
        "A unidade do titular define a unidade do plano — use a transferência (cancelar e refazer a adesão na nova unidade).",
    };

  const rolesHere = rolesAt(session, b.clinic_id as string);
  const rolesThere = rolesAt(session, clinicId);
  const allowed =
    session.isAdminMaster ||
    canSellPpr(rolesHere, "venda_direta") ||
    canManagePpr(rolesHere) ||
    canSellPpr(rolesThere, "venda_direta") ||
    canManagePpr(rolesThere);
  if (!allowed)
    return { ok: false, error: "Você não pode alterar a unidade deste beneficiário." };

  const { error } = await supabase
    .from("ppr_beneficiaries")
    .update({ clinic_id: clinicId })
    .eq("id", beneficiaryId);
  if (error) {
    console.error("setPprBeneficiaryClinic failed:", error.message);
    return { ok: false, error: "Não foi possível alterar a unidade." };
  }

  await logEvent(
    b.membership_id as string,
    b.clinic_id as string,
    "dependente_unidade",
    "Dependente passou a pertencer a outra unidade"
  );
  refresh(b.membership_id as string, b.client_id as string);
  return { ok: true };
}

/** Tira um dependente do plano (o titular sai só cancelando a adesão). */
export async function removePprBeneficiary(
  beneficiaryId: string
): Promise<PprActionResult> {
  const session = await getSessionContext();
  const supabase = await createClient();
  const { data: b } = await supabase
    .from("ppr_beneficiaries")
    .select("id, membership_id, clinic_id, client_id, role")
    .eq("id", beneficiaryId)
    .maybeSingle();
  if (!b) return { ok: false, error: "Beneficiário não encontrado." };
  if (b.role === "titular")
    return { ok: false, error: "O titular sai apenas cancelando a adesão." };
  const roles = rolesAt(session, b.clinic_id as string);
  if (
    !session.isAdminMaster &&
    !canSellPpr(roles, "venda_direta") &&
    !canSellPpr(roles, "comercial") &&
    !canManagePpr(roles)
  )
    return { ok: false, error: "Você não pode alterar esta adesão." };

  const { error } = await supabase
    .from("ppr_beneficiaries")
    .update({ left_at: new Date().toISOString() })
    .eq("id", beneficiaryId);
  if (error) return { ok: false, error: "Não foi possível remover." };

  const recalculou = await recalcMonthly(b.membership_id as string);
  await logEvent(
    b.membership_id as string,
    b.clinic_id as string,
    "dependente_removido",
    "Dependente saiu do plano"
  );
  refresh(b.membership_id as string, b.client_id as string);
  return recalculou ? { ok: true } : { ok: true, aviso: AVISO_DA_MENSALIDADE };
}

/** 4018 (19.32.10): aos 90 dias de atraso, o Gerente decide "manter suspensa" (o aviso para). */
export async function keepPprSuspended(membershipId: string): Promise<PprActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("ppr_overdue_keep", { p_membership_id: membershipId });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Só o Gerente da unidade decide." };
    if (error.message.includes("NOT_SUSPENDED")) return { ok: false, error: "A adesão não está suspensa." };
    console.error("ppr_overdue_keep failed:", error.message);
    return { ok: false, error: "Não foi possível registrar a decisão." };
  }
  revalidatePath(`/ppr/adesoes/${membershipId}`);
  return { ok: true };
}

/** 4018 (19.32.10): passar de recorrência para boleto/Pix, com a concordância do cliente. */
export async function switchPprMethod(membershipId: string, method: "boleto" | "pix", consent: boolean): Promise<PprActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("ppr_membership_switch_method", { p_membership_id: membershipId, p_method: method, p_consent: consent });
  if (error) {
    if (error.message.includes("CONSENT_REQUIRED")) return { ok: false, error: "Registre que o cliente concordou com o boleto ou o Pix." };
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Você não pode mudar o meio desta adesão." };
    console.error("ppr_membership_switch_method failed:", error.message);
    return { ok: false, error: "Não foi possível mudar o meio." };
  }
  revalidatePath(`/ppr/adesoes/${membershipId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// 4040 — o cartão de crédito recorrente pelo Asaas (spec seção 29)
// ---------------------------------------------------------------------------

/** "Mandar o link para trocar o cartão": a próxima mensalidade sai pelo link do cartão. */
export async function pprCardRelink(membershipId: string): Promise<PprActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { data: m } = await supabase.from("ppr_memberships").select("holder_client_id").eq("id", membershipId).maybeSingle();
  const { error } = await supabase.rpc("ppr_card_relink", { p_membership_id: membershipId });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Você não pode pedir a troca do cartão." };
    if (error.message.includes("NOT_CARD_VIA_ASAAS")) return { ok: false, error: "Esta adesão não está no cartão recorrente pelo Asaas." };
    console.error("ppr_card_relink failed:", error.message);
    return { ok: false, error: "Não foi possível pedir a troca do cartão." };
  }
  refresh(membershipId, (m?.holder_client_id as string | undefined) ?? undefined);
  return { ok: true };
}

/** Na adesão: "Cancelei a cobrança recorrente fora do riSZon" (Gerente e Admin Master). */
export async function pprCardConfirmOutside(membershipId: string): Promise<PprActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("ppr_card_confirm_outside", { p_membership_ids: [membershipId] });
  if (error) {
    if (error.message.includes("CARD_SWITCH_OFF")) return { ok: false, error: "O cartão recorrente pelo Asaas não está ligado nesta unidade." };
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Só o Gerente da unidade e o Admin Master confirmam." };
    console.error("ppr_card_confirm_outside failed:", error.message);
    return { ok: false, error: "Não foi possível confirmar." };
  }
  refresh(membershipId);
  return { ok: true };
}
