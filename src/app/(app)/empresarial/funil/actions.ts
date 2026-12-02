"use server";

import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth";
import type { SessionContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { formatCnpj, formatPhone } from "@/lib/masks";
import { empresarialDb } from "@/lib/empresarial/db";
import { copiarPropostaParaEmpresa } from "@/lib/empresarial/fechamento";
import { naoConseguiConferir } from "@/lib/contagem";
import { isProgramManager, isRislifeConsultant } from "@/lib/empresarial/access";
import {
  CAPTURE_CHANNELS,
  CONTACT_CHANNELS,
  CONTACT_OUTCOMES,
  LEAD_STAGES,
  LEAD_STAGE_LABELS,
  type LeadStage,
} from "@/lib/empresarial/constants";
import {
  ENTRY_STAGES,
  impedimentoDaFase,
  recusaDoBanco,
} from "@/lib/empresarial/funnel";
import {
  camposDaEmpresa,
  type QualificacaoDoLead,
} from "@/lib/empresarial/proposta";
import { instantFromInputValue } from "@/lib/dates";

export type ActionResult = { ok: boolean; error?: string };

function canUseFunnel(session: SessionContext): boolean {
  return isProgramManager(session) || isRislifeConsultant(session);
}

function field(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v || null;
}

/** Canal da captação: só o que está na lista fechada entra (ver migração 1007). */
function captureChannel(formData: FormData): string | null {
  const v = field(formData, "capture_channel");
  return v && (CAPTURE_CHANNELS as readonly string[]).includes(v) ? v : null;
}

/**
 * O campo de data/hora chega como relógio de parede ("2026-09-14T14:00") e vira
 * instante NO FUSO DO BRASIL. Mandar o texto cru para o banco funcionava por
 * sorte (o banco está em America/Sao_Paulo desde a 0201) — e deixaria de
 * funcionar no dia em que alguém mudasse o fuso da conexão.
 */
function nextActionAt(formData: FormData): string | null {
  const v = field(formData, "next_action_at");
  if (!v) return null;
  return instantFromInputValue(v)?.toISOString() ?? null;
}

function reaisToCents(value: string | null): number | null {
  if (!value) return null;
  const n = Number.parseFloat(
    value.replace(/\s/g, "").replace(/\./g, "").replace(",", ".")
  );
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export async function createLead(formData: FormData): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canUseFunnel(session)) return { ok: false, error: "Sem permissão." };
  const companyName = field(formData, "company_name");
  if (!companyName) return { ok: false, error: "Informe o nome da empresa." };

  // Consultor "puro" assume o próprio lead; gestor pode escolher.
  let consultantId = field(formData, "consultant_id");
  if (!consultantId && isRislifeConsultant(session) && !isProgramManager(session)) {
    consultantId = session.userId;
  }

  // A fase de entrada é escolhida no cadastro; sem escolha, Captação.
  const pedida = field(formData, "stage");
  const stage =
    pedida && (ENTRY_STAGES as readonly string[]).includes(pedida)
      ? pedida
      : "CAPTURE";

  const db = await empresarialDb();
  const { data, error } = await db
    .from("commercial_leads")
    .insert({
      company_name: companyName,
      cnpj: (field(formData, "cnpj") ?? "").replace(/\D/g, "") || null,
      contact_name: field(formData, "contact_name"),
      contact_phone: field(formData, "contact_phone")
        ? formatPhone(field(formData, "contact_phone")!)
        : null,
      estimated_value_cents: reaisToCents(field(formData, "estimated_value")),
      next_action_at: nextActionAt(formData),
      next_action_note: field(formData, "next_action_note"),
      notes: field(formData, "notes"),
      capture_channel: captureChannel(formData),
      referral_name: field(formData, "referral_name"),
      referral_contact: field(formData, "referral_contact"),
      consultant_id: consultantId,
      stage,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createLead failed:", error.message);
    return { ok: false, error: "Não foi possível criar o lead." };
  }
  await logAudit({
    action: "create",
    entityType: "empresarial_lead",
    entityId: data.id,
  });
  revalidatePath("/empresarial/funil");
  return { ok: true };
}

export async function updateLead(
  leadId: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canUseFunnel(session)) return { ok: false, error: "Sem permissão." };
  const companyName = field(formData, "company_name");
  if (!companyName) return { ok: false, error: "Informe o nome da empresa." };

  const db = await empresarialDb();
  const { error } = await db
    .from("commercial_leads")
    .update({
      company_name: companyName,
      cnpj: (field(formData, "cnpj") ?? "").replace(/\D/g, "") || null,
      contact_name: field(formData, "contact_name"),
      contact_phone: field(formData, "contact_phone")
        ? formatPhone(field(formData, "contact_phone")!)
        : null,
      estimated_value_cents: reaisToCents(field(formData, "estimated_value")),
      next_action_at: nextActionAt(formData),
      next_action_note: field(formData, "next_action_note"),
      notes: field(formData, "notes"),
      capture_channel: captureChannel(formData),
      referral_name: field(formData, "referral_name"),
      referral_contact: field(formData, "referral_contact"),
    })
    .eq("id", leadId);
  if (error) {
    console.error("updateLead failed:", error.message);
    return { ok: false, error: "Não foi possível salvar." };
  }
  revalidatePath("/empresarial/funil");
  return { ok: true };
}

export async function moveLeadStage(
  leadId: string,
  stage: LeadStage,
  lostReason?: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canUseFunnel(session)) return { ok: false, error: "Sem permissão." };
  if (!(LEAD_STAGES as readonly string[]).includes(stage)) {
    return { ok: false, error: "Etapa inválida." };
  }
  // Ordem do dono: perda SEMPRE com motivo escrito. Sem ele, seis meses depois
  // ninguém sabe por que a empresa não entrou — e é essa lista que diz o que
  // corrigir na oferta.
  if (stage === "CLOSED_LOST" && !lostReason?.trim()) {
    return { ok: false, error: "Escreva o motivo da perda." };
  }
  const db = await empresarialDb();

  // AP39 (dono, 13/10/2026): só é ganho com os dois selos, e a implantação só
  // começa pela conferência. O BANCO impõe (1028); aqui a tela pergunta antes,
  // para a recusa chegar com o motivo e o lugar de resolver.
  if (stage === "CLOSED_WON" || stage === "IMPLEMENTATION") {
    const [{ data: atual, error: erroDoLead }, { data: conferencia, error: erroDaConferencia }] =
      await Promise.all([
        db
          .from("commercial_leads")
          .select("company_id, contract_signed_at, implantation_paid_at")
          .eq("id", leadId)
          .maybeSingle<{
            company_id: string | null;
            contract_signed_at: string | null;
            implantation_paid_at: string | null;
          }>(),
        db
          .from("lead_closing_reviews")
          .select("everything_ok")
          .eq("lead_id", leadId)
          .maybeSingle<{ everything_ok: boolean }>(),
      ]);
    if (erroDoLead || erroDaConferencia || !atual) {
      return { ok: false, error: naoConseguiConferir("os selos e a conferência desta empresa") };
    }
    const impedimento = impedimentoDaFase(stage, {
      contractSignedAt: atual.contract_signed_at,
      implantationPaidAt: atual.implantation_paid_at,
      companyId: atual.company_id,
      conferidoOk: Boolean(conferencia?.everything_ok),
    });
    if (impedimento) return { ok: false, error: impedimento };
  }

  const patch: Record<string, unknown> = { stage };
  if (stage === "CLOSED_LOST") patch.lost_reason = lostReason!.trim();
  const { error } = await db
    .from("commercial_leads")
    .update(patch)
    .eq("id", leadId);
  if (error) {
    console.error("moveLeadStage failed:", error.message);
    return {
      ok: false,
      error: recusaDoBanco(error.message) ?? "Não foi possível mover o lead.",
    };
  }
  // O relógio da fase é gravado por GATILHO (migração 1007). Esta anotação é a
  // linha do tempo que a pessoa lê — e vai em português: "Movido para
  // PROPOSAL_SENT" era interface em inglês escapando para a tela.
  await db.from("commercial_lead_activities").insert({
    lead_id: leadId,
    author_id: session.userId,
    kind: "STAGE_CHANGE",
    note: `Movido para ${LEAD_STAGE_LABELS[stage]}${
      lostReason?.trim() ? ` — motivo: ${lostReason.trim()}` : ""
    }`,
  });
  revalidatePath("/empresarial/funil");
  return { ok: true };
}

/**
 * REABRE UMA EMPRESA PERDIDA (AP36, decisão do dono em 13/10/2026).
 *
 * A mesma ficha volta ao funil, com tudo o que tinha: levantamento, proposta,
 * tentativas, e o motivo pelo qual foi perdida — que é o que mais vale numa
 * retomada. Antes, o único caminho era cadastrar um cartão novo à mão, sem
 * ligação com o anterior.
 *
 * - Volta para uma fase EM ABERTO (as mesmas do cadastro). Ganho e implantação
 *   têm caminho próprio — e o banco recusaria de qualquer jeito (1028).
 * - O MOTIVO DA RETOMADA é obrigatório, como o da perda: daqui a seis meses
 *   alguém vai querer saber por que a empresa voltou.
 * - `lost_reason` NÃO é apagado: é o último motivo de perda registrado, e o
 *   cartão só o mostra quando a empresa está perdida.
 * - A perda continua na estatística: o painel conta pelo histórico de fases
 *   (`perdasDoLead`), não pela fase atual.
 */
export async function reopenLead(
  leadId: string,
  stage: LeadStage,
  motivo: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canUseFunnel(session)) return { ok: false, error: "Sem permissão." };
  if (!ENTRY_STAGES.includes(stage)) {
    return { ok: false, error: "Escolha a fase em que a negociação recomeça." };
  }
  if (!motivo.trim()) {
    return { ok: false, error: "Escreva por que a negociação foi retomada." };
  }

  const db = await empresarialDb();
  const { data: lead, error: erroDaLeitura } = await db
    .from("commercial_leads")
    .select("stage")
    .eq("id", leadId)
    .maybeSingle<{ stage: LeadStage }>();
  if (erroDaLeitura) {
    return { ok: false, error: naoConseguiConferir("a fase desta empresa") };
  }
  if (!lead) return { ok: false, error: "Lead não encontrado." };
  if (lead.stage !== "CLOSED_LOST") {
    return { ok: false, error: "Só uma empresa perdida pode ser reaberta." };
  }

  const { error } = await db
    .from("commercial_leads")
    .update({ stage })
    .eq("id", leadId);
  if (error) {
    console.error("reopenLead failed:", error.message);
    return {
      ok: false,
      error: recusaDoBanco(error.message) ?? "Não foi possível reabrir a negociação.",
    };
  }
  // No formato que a linha do tempo já sabe ler ("Movido para X — motivo: …"):
  // a retomada aparece na linha da fase, com quem reabriu e por quê.
  await db.from("commercial_lead_activities").insert({
    lead_id: leadId,
    author_id: session.userId,
    kind: "STAGE_CHANGE",
    note: `Movido para ${LEAD_STAGE_LABELS[stage]} — motivo: negociação reaberta — ${motivo.trim()}`,
  });
  revalidatePath("/empresarial/funil");
  revalidatePath(`/empresarial/funil/${leadId}`);
  return { ok: true };
}

export async function addLeadActivity(
  leadId: string,
  kind: string,
  note: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canUseFunnel(session)) return { ok: false, error: "Sem permissão." };
  if (!note.trim()) return { ok: false, error: "Escreva a anotação." };
  const validKind = ["NOTE", "CALL", "MEETING", "PROPOSAL"].includes(kind)
    ? kind
    : "NOTE";
  const db = await empresarialDb();
  const { error } = await db.from("commercial_lead_activities").insert({
    lead_id: leadId,
    author_id: session.userId,
    kind: validKind,
    note: note.trim(),
  });
  if (error) {
    console.error("addLeadActivity failed:", error.message);
    return { ok: false, error: "Não foi possível registrar." };
  }
  revalidatePath("/empresarial/funil");
  return { ok: true };
}

/**
 * Registra uma tentativa de contato (fase 2 do funil).
 *
 * Canal e resultado são listas fechadas: é isto que permite contar depois
 * quantas ligações foram precisas até marcar a reunião — número que a anotação
 * livre da linha do tempo nunca daria.
 */
export async function registerContactAttempt(
  leadId: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canUseFunnel(session)) return { ok: false, error: "Sem permissão." };

  const canal = field(formData, "channel");
  const resultado = field(formData, "outcome");
  if (!canal || !(CONTACT_CHANNELS as readonly string[]).includes(canal)) {
    return { ok: false, error: "Escolha por onde tentou o contato." };
  }
  if (!resultado || !(CONTACT_OUTCOMES as readonly string[]).includes(resultado)) {
    return { ok: false, error: "Escolha no que deu a tentativa." };
  }

  // Sem data digitada, é agora — o normal é registrar logo após tentar.
  const quando = field(formData, "attempted_at");
  const attemptedAt = quando
    ? instantFromInputValue(quando)?.toISOString() ?? null
    : new Date().toISOString();
  if (!attemptedAt) return { ok: false, error: "Data ou hora inválida." };

  const db = await empresarialDb();
  const { error } = await db.from("lead_contact_attempts").insert({
    lead_id: leadId,
    channel: canal,
    outcome: resultado,
    note: field(formData, "note"),
    attempted_at: attemptedAt,
    author_id: session.userId,
  });
  if (error) {
    console.error("registerContactAttempt failed:", error.message);
    return { ok: false, error: "Não foi possível registrar a tentativa." };
  }
  revalidatePath("/empresarial/funil");
  return { ok: true };
}

/** Fecha o lead (ganho) criando a empresa a partir dos dados do lead. */
export async function convertLeadToCompany(
  leadId: string
): Promise<ActionResult & { companyId?: string }> {
  const session = await getSessionContext();
  if (!canUseFunnel(session)) return { ok: false, error: "Sem permissão." };
  const db = await empresarialDb();

  const { data: lead } = await db
    .from("commercial_leads")
    .select(
      "company_name, cnpj, consultant_id, company_id, contract_signed_at, implantation_paid_at, implantation_paid_cents"
    )
    .eq("id", leadId)
    .maybeSingle();
  if (!lead) return { ok: false, error: "Lead não encontrado." };
  if (lead.company_id) {
    return { ok: false, error: "Este lead já virou empresa." };
  }
  // ⚠️ AP39 (dono, 13/10/2026): O CADASTRO SÓ NASCE DE NEGÓCIO GANHO — com os
  // dois selos. Este botão criava a empresa ATIVA (com cobrança e benefício
  // valendo) a partir de qualquer fase, sem contrato e sem pagamento. A
  // conferência vem ANTES de criar: depois, a empresa já existiria.
  const semSelos = impedimentoDaFase("CLOSED_WON", {
    contractSignedAt: lead.contract_signed_at,
    implantationPaidAt: lead.implantation_paid_at,
    companyId: null,
    conferidoOk: false,
  });
  if (semSelos) return { ok: false, error: semSelos };
  const cnpj = (lead.cnpj ?? "").replace(/\D/g, "");
  if (cnpj.length !== 14) {
    return {
      ok: false,
      error: "Preencha um CNPJ válido no lead antes de fechar (14 dígitos).",
    };
  }

  // 1052: PROPOSTA COM MAIS DE UM CNPJ. Se algum CNPJ da lista já é de outra
  // empresa, para ANTES de criar: depois, a empresa existiria sem ele.
  // (Sem a migração a porta não existe, e o fechamento segue como antes.)
  const { data: emUso, error: erroDoUso } = await db.rpc("lead_documents_in_use", {
    p_lead_id: leadId,
  });
  if (erroDoUso && erroDoUso.code !== "PGRST202") {
    return { ok: false, error: naoConseguiConferir("os CNPJs que pagam desta proposta") };
  }
  if (Array.isArray(emUso) && emUso.length > 0) {
    return {
      ok: false,
      error: `${emUso.length === 1 ? "Este CNPJ da lista já é" : "Estes CNPJs da lista já são"} de outra empresa cadastrada: ${(emUso as string[])
        .map((d) => formatCnpj(d))
        .join(", ")}. Confira a lista dos CNPJs que pagam (a proposta precisa ser alterada) ou o cadastro da outra empresa.`,
    };
  }

  // O LEVANTAMENTO VIAJA PARA A EMPRESA. Sem isto, o consultor digitaria tudo
  // de novo — razão social, quem assina, quem paga, quantos titulares — e a
  // segunda digitação é onde os dados divergem.
  // `select("*")` desde a H4: a lista nomeada já tinha ficado para trás duas
  // vezes quando a proposta ganhou campos novos, e campo que fica para trás
  // aqui vira preço que o cliente combinou e o sistema não cobra.
  // ⚠️ AP13/AP18: sem conseguir ler a proposta, NÃO fecha. Antes a falha era
  // ignorada e a empresa nascia sem quantidade contratada, sem preço e sem o
  // acordo de valor fixo — cobrada pelo padrão, e ninguém saberia.
  const { data: qual, error: erroDaProposta } = await db
    .from("lead_qualification")
    .select("*")
    .eq("lead_id", leadId)
    .maybeSingle<QualificacaoDoLead>();
  const { data: faixasDoLead, error: erroDasFaixas } = await db
    .from("lead_price_tiers")
    .select("min_quantity, price_cents")
    .eq("lead_id", leadId)
    .returns<{ min_quantity: number; price_cents: number }[]>();
  if (erroDaProposta || erroDasFaixas) {
    return { ok: false, error: naoConseguiConferir("a proposta deste lead") };
  }
  // Valor fixo sem o valor não é acordo: fechar assim cobraria por titular.
  if (qual?.billing_basis === "FIXED_PER_COMPANY" && qual.fixed_monthly_cents == null) {
    return {
      ok: false,
      error: "A proposta é de valor fixo por empresa, mas o valor fixo mensal não foi preenchido. Complete a proposta antes de fechar.",
    };
  }

  // A regra de como o levantamento vira cadastro mora em `camposDaEmpresa`,
  // pura e com teste. Aqui só se liga o resultado ao banco: regra dentro da
  // action só seria exercitada por um clique.
  const { data: company, error: cErr } = await db
    .from("companies")
    .insert({
      ...camposDaEmpresa(
        qual,
        { company_name: lead.company_name, cnpj },
        (faixasDoLead ?? []).map((f) => ({ minQuantity: f.min_quantity, priceCents: f.price_cents }))
      ),
      status: "ACTIVE",
      assigned_consultant_id: lead.consultant_id,
      // H4 (1018): os limites combinados, e de onde este cadastro veio.
      min_adhesions: qual?.min_adhesions ?? null,
      max_adhesions: qual?.max_adhesions ?? null,
      adhesion_limit_target: qual?.adhesion_limit_target ?? null,
      main_clinic_id: qual?.main_clinic_id ?? null,
      // I4 (1020): a quantidade FECHADA no contrato e o que acontece ao passar
      // dela. Campo próprio, separado do "quantos colaboradores a empresa
      // tem" — aquele é editável à mão na ficha, e o limite de um contrato não
      // pode mudar sozinho quando alguém corrige o cadastro.
      contracted_holders: qual?.employee_count ?? null,
      contracted_dependents: qual?.includes_dependents
        ? (qual?.dependents_estimate ?? null)
        : null,
      excess_mode: qual?.excess_mode ?? null,
      excess_fixed_cents: qual?.excess_fixed_cents ?? null,
      excess_holder_fee_cents: qual?.excess_holder_fee_cents ?? null,
      excess_dependent_fee_cents: qual?.excess_dependent_fee_cents ?? null,
      origin_lead_id: leadId,
    })
    .select("id")
    .single();
  if (cErr) {
    if (cErr.code === "23505") {
      return { ok: false, error: "Já existe uma empresa com este CNPJ." };
    }
    console.error("convertLeadToCompany failed:", cErr.message);
    return { ok: false, error: "Não foi possível criar a empresa." };
  }

  // H4 (1018): o que foi vendido vira o que será cobrado. A regra mora em
  // `copiarPropostaParaEmpresa` para poder ser conferida sem fechar um
  // negócio de verdade — dentro desta action ela só rodaria por um clique.
  const { naoCopiado } = await copiarPropostaParaEmpresa(
    db,
    leadId,
    company.id,
    qual as unknown as Record<string, unknown> | null
  );

  // O resultado desta gravação era ignorado. Com a regra no banco (1028) ela
  // pode ser recusada — e empresa criada sem o cartão apontar para ela é
  // cadastro órfão que ninguém acha pelo funil. A empresa JÁ existe; a tela
  // precisa saber que o vínculo não foi feito.
  const { error: erroDoVinculo } = await db
    .from("commercial_leads")
    .update({ stage: "CLOSED_WON", company_id: company.id })
    .eq("id", leadId);
  if (erroDoVinculo) {
    console.error("convertLeadToCompany (vínculo) failed:", erroDoVinculo.message);
    revalidatePath("/empresarial");
    return {
      ok: true,
      companyId: company.id,
      error: `A empresa foi criada, mas o cartão do funil NÃO foi ligado a ela (${recusaDoBanco(erroDoVinculo.message) ?? "erro ao gravar"}). Avise o suporte antes de seguir.`,
    };
  }
  // 1052: os CNPJs que pagam viram os documentos da empresa (o principal e
  // os outros, com a quantidade contratada de cada um). Lead de um CNPJ só
  // não tem lista, e a porta não faz nada.
  const { error: erroDosCnpjs } = await db.rpc("lead_documents_to_company", {
    p_lead_id: leadId,
  });
  if (erroDosCnpjs && erroDosCnpjs.code !== "PGRST202") {
    console.error("convertLeadToCompany (CNPJs) failed:", erroDosCnpjs.message);
    naoCopiado.push("os CNPJs que pagam (cadastre-os na aba Documentos da empresa)");
  }
  // 1041: o 1º pagamento registrado no funil vira a cobrança de Implantação
  // JÁ PAGA da empresa. 1052: com pagamento por CNPJ, uma cobrança por CNPJ. Selo antigo (caixinha, sem valor) não tem o que lançar:
  // o funil pede o valor depois.
  if (lead.implantation_paid_cents) {
    const { error: erroDoPagamento } = await db.rpc("post_lead_implantation", {
      p_lead_id: leadId,
    });
    if (erroDoPagamento) {
      console.error("convertLeadToCompany (pagamento) failed:", erroDoPagamento.message);
      naoCopiado.push(
        "o 1º pagamento para as cobranças (use \"Lançar nas cobranças da empresa\" no funil)"
      );
    }
  }
  await db.from("commercial_lead_activities").insert({
    lead_id: leadId,
    author_id: session.userId,
    kind: "STAGE_CHANGE",
    note:
      naoCopiado.length === 0
        ? "Fechado (ganho) — empresa criada com os preços, faixas e benefícios da proposta."
        : `Fechado (ganho) — empresa criada, mas NÃO foi possível copiar: ${naoCopiado.join(", ")}. Confira no cadastro.`,
  });
  await logAudit({
    action: "create",
    entityType: "empresarial_company",
    entityId: company.id,
    details: { from_lead: leadId },
  });
  revalidatePath("/empresarial/funil");
  revalidatePath("/empresarial");
  // O erro vai JUNTO com o sucesso: a empresa existe (é verdade) e algo não
  // foi copiado (também é). Dizer só a primeira metade faria alguém descobrir
  // a segunda na primeira fatura.
  return {
    ok: true,
    companyId: company.id,
    error:
      naoCopiado.length > 0
        ? `A empresa foi criada, mas não copiei: ${naoCopiado.join(", ")}. Confira no cadastro dela.`
        : undefined,
  };
}
