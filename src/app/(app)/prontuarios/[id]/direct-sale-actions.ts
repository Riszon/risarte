"use server";

import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadClientPrograms } from "@/lib/programs";
import { applyBenefit } from "@/lib/empresarial/pricing";
import { funcoesNaVendaDireta } from "@/lib/venda-direta-acesso";
import { canLaunchDirectSaleProcedure } from "@/lib/direct-sale";

export type DirectSaleActionResult = { ok: boolean; error?: string };

function mapError(m: string): string {
  // AP139 (0394): o banco confere o preço, o procedimento e o benefício.
  // ⚠️ Antes do NOT_ALLOWED genérico: os dois códigos abaixo terminam nele.
  if (m.includes("PRICE_MISMATCH"))
    return "O preço de um procedimento mudou desde que a tela abriu. Atualize a página e lance de novo.";
  if (m.includes("PROCEDURE_NOT_ALLOWED"))
    return "Um dos procedimentos não pode ser lançado na venda direta pela sua função.";
  if (m.includes("PROGRAM_DISCOUNT_NOT_ALLOWED"))
    return "O desconto do programa não confere com o cadastro do cliente. Atualize a página e lance de novo.";
  if (m.includes("INVALID_QUANTITY")) return "Quantidade inválida.";
  if (m.includes("NOT_ALLOWED"))
    return "Você não tem permissão para lançar venda direta nesta unidade.";
  if (m.includes("APPOINTMENT_REQUIRED"))
    return "Vincule o atendimento: toda venda direta precisa de um agendamento.";
  if (m.includes("APPOINTMENT_INVALID"))
    return "O atendimento escolhido não é deste cliente.";
  if (m.includes("ITEMS_REQUIRED")) return "Lance ao menos um procedimento.";
  if (m.includes("SURCHARGE_MANAGER_ONLY"))
    return "Só o Gerente da unidade pode aplicar acréscimo no valor.";
  if (m.includes("ALREADY_CLOSED"))
    return "Venda já concluída — não é possível alterar.";
  if (m.includes("CLIENT_NOT_FOUND")) return "Cliente não encontrado.";
  return "Não foi possível concluir a ação.";
}

/**
 * Lança a venda direta a partir do prontuário (§7.6). Os preços e o desconto do
 * programa são RECALCULADOS aqui no servidor — o navegador nunca define valor.
 */
export async function createDirectSaleFromChart(
  clientId: string,
  input: {
    appointmentId: string;
    attendanceDoneBefore: boolean;
    items: { procedureId: string; quantity: number }[];
    notes: string;
  }
): Promise<DirectSaleActionResult & { saleId?: string }> {
  const session = await getSessionContext();
  const supabase = await createClient();

  const { data: client } = await supabase
    .from("clients")
    .select("id, clinic_id")
    .eq("id", clientId)
    .single();
  if (!client) return { ok: false, error: "Cliente não encontrado." };
  const clinicId = client.clinic_id as string;
  // AP253: a SDR entra pelo alcance dela (4042).
  const roles = await funcoesNaVendaDireta(session, clinicId);

  if (
    !session.isAdminMaster &&
    !roles.some((r) => ["receptionist", "sdr", "clinical_coordinator", "unit_manager"].includes(r))
  ) {
    return { ok: false, error: "Sem permissão para lançar venda direta." };
  }
  if (!input.appointmentId) {
    return {
      ok: false,
      error: "Vincule o atendimento: toda venda direta precisa de um agendamento.",
    };
  }
  const wanted = input.items.filter((i) => i.procedureId && i.quantity > 0);
  if (wanted.length === 0) {
    return { ok: false, error: "Lance ao menos um procedimento." };
  }

  // Recalcula do banco: preço da unidade + flags de autorização + benefício.
  const ids = [...new Set(wanted.map((i) => i.procedureId))];
  const [{ data: procRows }, { data: unitPrices }, program] = await Promise.all([
    supabase
      .from("procedures")
      .select(
        "id, name, default_price_cents, direct_sale, direct_sale_reception, direct_sale_sdr"
      )
      .in("id", ids),
    supabase
      .from("clinic_procedure_prices")
      .select("procedure_id, price_cents")
      .eq("clinic_id", clinicId),
    loadClientPrograms(clientId),
  ]);

  const priceByProcedure = new Map<string, number>();
  for (const p of unitPrices ?? []) {
    priceByProcedure.set(p.procedure_id as string, p.price_cents as number);
  }
  const byId = new Map(
    ((procRows ?? []) as {
      id: string;
      name: string;
      default_price_cents: number;
      direct_sale: boolean | null;
      direct_sale_reception: boolean | null;
      direct_sale_sdr: boolean | null;
    }[]).map((p) => [p.id, p])
  );

  const payload: {
    procedure_id: string;
    description: string;
    quantity: number;
    unit_price_cents: number;
    program_discount_cents: number;
    final_cents: number;
  }[] = [];

  for (const item of wanted) {
    const p = byId.get(item.procedureId);
    if (!p) return { ok: false, error: "Procedimento não encontrado." };
    const allowed = canLaunchDirectSaleProcedure(roles, session.isAdminMaster, {
      directSale: Boolean(p.direct_sale),
      reception: Boolean(p.direct_sale_reception),
      sdr: Boolean(p.direct_sale_sdr),
    });
    if (!allowed) {
      return {
        ok: false,
        error: `Você não pode lançar "${p.name}" na venda direta.`,
      };
    }
    const unitPriceCents =
      priceByProcedure.get(p.id) ?? p.default_price_cents ?? 0;
    const lineFull = unitPriceCents * item.quantity;
    const benefit = program.byProcedure[p.id];
    const applied =
      benefit && benefit.available
        ? applyBenefit(
            { benefitType: benefit.benefitType, benefitValue: benefit.benefitValue },
            lineFull
          )
        : { chargedCents: lineFull, savedCents: 0 };
    payload.push({
      procedure_id: p.id,
      description: p.name,
      quantity: item.quantity,
      unit_price_cents: unitPriceCents,
      program_discount_cents: applied.savedCents,
      final_cents: applied.chargedCents,
    });
  }

  const { data, error } = await supabase.rpc("create_direct_sale_v2", {
    p_client_id: clientId,
    p_appointment_id: input.appointmentId,
    p_attendance_done_before: input.attendanceDoneBefore,
    p_items: payload,
    p_notes: input.notes.trim() || null,
  });
  if (error) {
    console.error("create_direct_sale_v2 failed:", error.message);
    return { ok: false, error: mapError(error.message) };
  }

  const saleId = (data as string | null) ?? null;

  // PPR5: procedimento coberto pelo PPR+ = benefício USADO. Isso é o que
  // controla a frequência (ex.: limpeza libera de novo daqui a 4 meses).
  if (saleId && program.ppr?.membershipId && program.ppr.beneficiaryId) {
    const usages = payload
      .filter(
        (line) =>
          program.sourceByProcedure[line.procedure_id] === "ppr" &&
          line.program_discount_cents > 0
      )
      .map((line) => {
        const b = program.ppr!.byProcedure[line.procedure_id];
        const now = new Date();
        const next =
          b?.frequencyMonths && b.frequencyMonths > 0
            ? new Date(
                new Date(now).setMonth(now.getMonth() + b.frequencyMonths)
              ).toISOString()
            : null;
        return {
          membership_id: program.ppr!.membershipId,
          beneficiary_id: program.ppr!.beneficiaryId,
          clinic_id: clinicId,
          client_id: clientId,
          procedure_id: line.procedure_id,
          benefit_id: b?.benefitId ?? null,
          appointment_id: input.appointmentId,
          direct_sale_id: saleId,
          used_at: now.toISOString(),
          next_available_at: next,
          gift_delivered: false,
          registered_by: session.userId,
        };
      });
    if (usages.length > 0) {
      const { error: uErr } = await supabase
        .from("ppr_benefit_usages")
        .insert(usages);
      // Não derruba a venda: o registro de uso é controle interno.
      if (uErr) console.error("ppr_benefit_usages insert failed:", uErr.message);
    }
  }

  revalidatePath(`/prontuarios/${clientId}`);
  revalidatePath("/comercial/venda-direta");
  revalidatePath("/notificacoes");
  return { ok: true, saleId: saleId ?? undefined };
}
