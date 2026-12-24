"use server";

import { revalidatePath } from "next/cache";
import { fullAccessClinicIds, getSessionContext } from "@/lib/auth";
import type { SessionContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { formatCpf, formatPhone } from "@/lib/masks";
import { createClient } from "@/lib/supabase/server";
import { empresarialDb } from "@/lib/empresarial/db";
import { naoConseguiConferir } from "@/lib/contagem";
import { recusaDoDependente, vagasDisponiveis } from "@/lib/empresarial/excedente";
import { recusaDasVagas, vagasParaTitulares } from "@/lib/empresarial/vagas";
import {
  conferirPlanilha,
  recusaDaImportacao,
  resumoDaRecusa,
  type DependenteDaPlanilha,
  type LinhaComErro,
  type LinhaDaPlanilha,
} from "@/lib/empresarial/importacao";
import { lerPorLotes } from "@/lib/paginar";
import {
  canManageEmployees as podeCadastrarTitulares,
  isProgramManager,
} from "@/lib/empresarial/access";
import { LEFT_REASONS, RELATIONSHIPS } from "@/lib/empresarial/constants";
import { conferirPagador } from "@/lib/empresarial/pagador-dos-dependentes";
import { avisoDoVinculo, type VinculoDoDependente } from "@/lib/empresarial/vinculo-do-dependente";

export type ActionResult = { ok: boolean; error?: string; aviso?: string };

/**
 * Pode mexer nos titulares: gestor do programa, Consultor RisLife (só nas
 * empresas dele — a RLS confere, 1039), SDR, recepção ou gestão da unidade.
 * Levar à unidade ("completar cadastro", "vincular") passa também por
 * `canUseClinic`, que o consultor não tem.
 */
function canManageEmployees(session: SessionContext): boolean {
  // 1048: vem da matriz ("Cadastrar titulares e dependentes"); o alcance é do banco.
  return podeCadastrarTitulares(session);
}

function field(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v || null;
}

/**
 * Valida a unidade escolhida na "ponte". Admin, gestor do programa e SDR podem
 * registrar em qualquer unidade (regra do SDR — cliente pertence à unidade
 * escolhida); os demais só nas unidades do seu escopo.
 */
async function canUseClinic(
  session: SessionContext,
  clinicId: string
): Promise<boolean> {
  if (session.isAdminMaster || isProgramManager(session)) return true;
  const isSdr = Object.values(session.rolesByClinic).flat().includes("sdr");
  if (isSdr) return true;
  const scope = await fullAccessClinicIds();
  return scope.includes(clinicId);
}

export async function createEmployee(
  companyId: string,
  formData: FormData
): Promise<ActionResult & { employeeId?: string }> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão para cadastrar titulares." };
  }
  const cpf = (field(formData, "cpf") ?? "").replace(/\D/g, "");
  if (cpf.length !== 11) return { ok: false, error: "Informe o CPF completo." };
  const fullName = field(formData, "full_name");
  if (!fullName) return { ok: false, error: "Informe o nome do titular." };
  const phone = field(formData, "phone");
  if (!phone) return { ok: false, error: "Informe o telefone." };

  const db = await empresarialDb();

  // ⚠️ A TRAVA É PELA QUANTIDADE FECHADA NO CONTRATO (1020, I4). Decisão do
  // dono: "a empresa tem 100 colaboradores, e quando foi fazer o cadastro
  // enviou 120 nomes — o sistema não pode permitir cadastrar os 120".
  //
  // A conta mora em UM lugar (`vagasParaTitulares`, AP97): o limite é o
  // contratado MAIS os termos de inclusão aceitos (somado pelo banco), o
  // máximo da proposta é um teto separado, e leitura que falha é RECUSA
  // (AP11), nunca "sem trava". A importação de planilha pergunta à mesma
  // função — antes ela dizia que perguntava e não perguntava.
  const vagas = await vagasParaTitulares(db, companyId, 1);
  if (!vagas.ok) return { ok: false, error: vagas.motivo };

  const { data, error } = await db
    .from("employees")
    .insert({
      company_id: companyId,
      cpf: formatCpf(cpf),
      full_name: fullName,
      phone: formatPhone(phone),
      email: field(formData, "email"),
      // Plano de dependentes é CALCULADO pelo banco (gatilho da 1002).
      dependent_plan: "NONE",
      grace_period_days: field(formData, "grace_period_days")
        ? Number.parseInt(field(formData, "grace_period_days")!, 10)
        : null,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Este CPF já está cadastrado nesta empresa." };
    }
    // 1045: o banco confere a vaga também (corrida entre dois cadastros).
    const recusa = recusaDasVagas(error.message);
    if (recusa) return { ok: false, error: recusa };
    console.error("createEmployee failed:", error.message);
    return { ok: false, error: "Não foi possível cadastrar o titular." };
  }
  await logAudit({
    action: "create",
    entityType: "empresarial_employee",
    entityId: data.id,
  });
  revalidatePath(`/empresarial/${companyId}`);
  return { ok: true, employeeId: data.id };
}

export async function updateEmployee(
  companyId: string,
  employeeId: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const fullName = field(formData, "full_name");
  if (!fullName) return { ok: false, error: "Informe o nome." };
  const phone = field(formData, "phone");

  const db = await empresarialDb();
  const { error } = await db
    .from("employees")
    .update({
      full_name: fullName,
      phone: phone ? formatPhone(phone) : null,
      email: field(formData, "email"),
      // dependent_plan não entra: o banco calcula pelos dependentes (1002).
      grace_period_days: field(formData, "grace_period_days")
        ? Number.parseInt(field(formData, "grace_period_days")!, 10)
        : null,
    })
    .eq("id", employeeId);
  if (error) {
    console.error("updateEmployee failed:", error.message);
    return { ok: false, error: "Não foi possível salvar." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_employee",
    entityId: employeeId,
  });
  revalidatePath(`/empresarial/${companyId}`);
  return { ok: true };
}

/** Ponte: cria/vincula o cliente do riSZon e completa o cadastro. */
export async function completeEmployee(
  companyId: string,
  employeeId: string,
  clinicId: string
): Promise<ActionResult & { clientId?: string }> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  if (!clinicId) return { ok: false, error: "Escolha a unidade do titular." };
  if (!(await canUseClinic(session, clinicId))) {
    return { ok: false, error: "Você não pode registrar nesta unidade." };
  }

  const db = await empresarialDb();
  const { data, error } = await db.rpc("complete_employee", {
    p_employee_id: employeeId,
    p_clinic_id: clinicId,
  });
  if (error) {
    console.error("completeEmployee failed:", error.message);
    return { ok: false, error: "Não foi possível completar o cadastro." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_employee",
    entityId: employeeId,
    clinicId,
    details: { linked_client: true },
  });
  revalidatePath(`/empresarial/${companyId}`);
  revalidatePath("/prontuarios");
  return { ok: true, clientId: (data as string) ?? undefined };
}

export async function setEmployeeStatus(
  companyId: string,
  employeeId: string,
  active: boolean,
  reason?: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const validReason =
    reason && (LEFT_REASONS as readonly string[]).includes(reason)
      ? reason
      : null;
  const db = await empresarialDb();
  const { error } = await db.rpc("set_employee_active", {
    p_employee_id: employeeId,
    p_active: active,
    p_reason: validReason,
  });
  if (error) {
    // 1045: reativar ocupa vaga — o banco recusa quando o contrato está
    // cheio (o caminho é o termo de inclusão, como no cadastro novo).
    const recusa = recusaDasVagas(error.message);
    if (recusa) return { ok: false, error: recusa };
    console.error("setEmployeeStatus failed:", error.message);
    return { ok: false, error: "Não foi possível atualizar a situação." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_employee",
    entityId: employeeId,
    details: { active },
  });
  revalidatePath(`/empresarial/${companyId}`);
  revalidatePath("/prontuarios");
  return { ok: true };
}

/**
 * Exclusão LÓGICA do titular: some das listas, mas o registro fica para
 * preservar o histórico (uso de benefício, período no programa, cobranças).
 * Dependentes saem junto e o selo do cliente é recalculado.
 */
export async function deleteEmployee(
  companyId: string,
  employeeId: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const db = await empresarialDb();
  const { error } = await db.rpc("delete_employee", {
    p_employee_id: employeeId,
  });
  if (error) {
    console.error("deleteEmployee failed:", error.message);
    return { ok: false, error: "Não foi possível excluir o titular." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_employee",
    entityId: employeeId,
    details: { deleted: true },
  });
  revalidatePath(`/empresarial/${companyId}`);
  revalidatePath("/prontuarios");
  return { ok: true };
}

/** Desfaz a exclusão — volta como INATIVO (reativar é decisão à parte). */
export async function restoreEmployee(
  companyId: string,
  employeeId: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const db = await empresarialDb();
  const { error } = await db.rpc("restore_employee", {
    p_employee_id: employeeId,
  });
  if (error) {
    console.error("restoreEmployee failed:", error.message);
    return { ok: false, error: "Não foi possível restaurar." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_employee",
    entityId: employeeId,
    details: { restored: true },
  });
  revalidatePath(`/empresarial/${companyId}`);
  return { ok: true };
}

export async function addDependent(
  companyId: string,
  employeeId: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const cpf = (field(formData, "cpf") ?? "").replace(/\D/g, "");
  if (cpf.length !== 11) return { ok: false, error: "Informe o CPF do dependente." };
  const relationship = field(formData, "relationship") ?? "";
  if (!(RELATIONSHIPS as readonly string[]).includes(relationship)) {
    return { ok: false, error: "Selecione o grau de parentesco." };
  }

  const db = await empresarialDb();

  // ⚠️ O TETO DE DEPENDENTES (1021, I4). A 1020 travou os TITULARES e deixou
  // esta metade de fora: o campo era gravado no fechamento e ninguém o lia —
  // o acordo dizia "até 50 dependentes" e o sistema aceitava 500, calado.
  //
  // Quem soma o limite é o BANCO (contratado + termos de inclusão aceitos),
  // como nos titulares: duas contas para a mesma pergunta divergem.
  // ⚠️ AP11: nulo aqui significa "sem trava" de propósito — por isso o ERRO
  // precisa ser lido antes, senão a falha vira "sem trava" (ver titulares).
  const { data: limiteRow, error: erroDoLimite } = await db.rpc("limite_de_dependentes", {
    p_company_id: companyId,
  });
  if (erroDoLimite) {
    return { ok: false, error: naoConseguiConferir("a quantidade de dependentes contratada") };
  }
  const limiteContratado =
    typeof limiteRow === "number" ? limiteRow : (limiteRow?.[0] ?? null);

  const { data: teto, error: erroDoTeto } = await db
    .from("companies")
    .select("max_adhesions, adhesion_limit_target")
    .eq("id", companyId)
    .maybeSingle<{
      max_adhesions: number | null;
      adhesion_limit_target: "HOLDERS" | "DEPENDENTS" | "BOTH" | null;
    }>();
  if (erroDoTeto) {
    return { ok: false, error: naoConseguiConferir("o limite combinado na proposta") };
  }
  // O máximo da proposta só vale para dependentes quando foi combinado para
  // eles. Marcado como "só titulares", ele não diz nada sobre dependentes.
  const tetoDaProposta =
    teto?.max_adhesions != null && teto.adhesion_limit_target !== "HOLDERS"
      ? teto.max_adhesions
      : null;

  if (limiteContratado != null || tetoDaProposta != null) {
    const { data: ativosRow, error: erroDosAtivos } = await db.rpc("dependentes_ativos", {
      p_company_id: companyId,
    });
    // ⚠️ AP11 — ESTE DEFEITO FOI ESCRITO JUNTO COM A 1021 (25/09), e a busca
    // do AP11 não o pegou porque procurava a forma `count ?? 0`. Aqui era
    // `?.[0] ?? 0`: a falha virava "zero dependentes ativos" e o teto deixava
    // passar. `dependentes_ativos` é uma contagem — sempre devolve um número —
    // então vazio aqui é sinal de problema, nunca zero.
    const atuais = erroDosAtivos
      ? null
      : typeof ativosRow === "number"
        ? ativosRow
        : (ativosRow?.[0] ?? null);
    if (atuais === null) {
      return { ok: false, error: naoConseguiConferir("quantos dependentes a empresa já tem ativos") };
    }

    const { semTrava, vagas } = vagasDisponiveis(limiteContratado, atuais);
    if (!semTrava && vagas <= 0) {
      return { ok: false, error: recusaDoDependente(limiteContratado!, atuais) };
    }
    if (tetoDaProposta != null && atuais >= tetoDaProposta) {
      return {
        ok: false,
        error: `Esta empresa já tem ${atuais} dependente(s) ativos, e o máximo combinado na proposta é ${tetoDaProposta}. Renegocie o limite antes de incluir mais.`,
      };
    }
  }

  const { error } = await db.from("dependents").insert({
    employee_id: employeeId,
    cpf: formatCpf(cpf),
    full_name: field(formData, "full_name"),
    phone: field(formData, "phone") ? formatPhone(field(formData, "phone")!) : null,
    relationship,
  });
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Este CPF já é dependente deste titular." };
    }
    const recusa = recusaDasVagas(error.message);
    if (recusa) return { ok: false, error: recusa };
    console.error("addDependent failed:", error.message);
    return { ok: false, error: "Não foi possível adicionar o dependente." };
  }
  await logAudit({
    action: "create",
    entityType: "empresarial_dependent",
    entityId: employeeId,
  });
  revalidatePath(`/empresarial/${companyId}`);
  return { ok: true };
}

export async function updateDependent(
  companyId: string,
  dependentId: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const relationship = field(formData, "relationship") ?? "";
  if (!(RELATIONSHIPS as readonly string[]).includes(relationship)) {
    return { ok: false, error: "Selecione o grau de parentesco." };
  }
  const cpf = (field(formData, "cpf") ?? "").replace(/\D/g, "");
  if (cpf.length !== 11) return { ok: false, error: "Informe o CPF completo." };

  const db = await empresarialDb();
  // 1054 (AP248): ao mudar o CPF, o BANCO faz o vínculo seguir o CPF. A tela
  // só compara o antes e o depois para avisar quem salvou.
  const antes = await lerVinculoDoDependente(db, dependentId);
  const { error } = await db
    .from("dependents")
    .update({
      cpf: formatCpf(cpf),
      full_name: field(formData, "full_name"),
      phone: field(formData, "phone")
        ? formatPhone(field(formData, "phone")!)
        : null,
      relationship,
    })
    .eq("id", dependentId);
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Este CPF já é dependente deste titular." };
    }
    console.error("updateDependent failed:", error.message);
    return { ok: false, error: "Não foi possível salvar o dependente." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_dependent",
    entityId: dependentId,
  });
  const depois = await lerVinculoDoDependente(db, dependentId);
  const aviso = antes && depois ? avisoDoVinculo(antes, depois) : null;
  revalidatePath(`/empresarial/${companyId}`);
  if (aviso) revalidatePath("/prontuarios");
  return aviso ? { ok: true, aviso } : { ok: true };
}

/**
 * O prontuário ligado ao dependente (código e CPF), para o aviso da 1054.
 * Falhou a leitura → nulo: o aviso não aparece, e o salvar não é afetado.
 */
async function lerVinculoDoDependente(
  db: Awaited<ReturnType<typeof empresarialDb>>,
  dependentId: string
): Promise<VinculoDoDependente | null> {
  const { data, error } = await db
    .from("dependents")
    .select("client_id")
    .eq("id", dependentId)
    .maybeSingle<{ client_id: string | null }>();
  if (error || !data) return null;
  if (!data.client_id) return { clientId: null, clientCode: null, clientCpfDigits: null };
  const supabase = await createClient();
  const { data: cliente } = await supabase
    .from("clients")
    .select("code, cpf")
    .eq("id", data.client_id)
    .maybeSingle<{ code: string | null; cpf: string | null }>();
  return {
    clientId: data.client_id,
    clientCode: cliente?.code ?? null,
    clientCpfDigits: cliente?.cpf ? cliente.cpf.replace(/\D/g, "") : null,
  };
}

/** Ativa/inativa o dependente (o plano do titular recalcula sozinho). */
export async function setDependentStatus(
  companyId: string,
  dependentId: string,
  active: boolean
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const db = await empresarialDb();
  const { error } = await db
    .from("dependents")
    .update({ status: active ? "ACTIVE" : "INACTIVE" })
    .eq("id", dependentId);
  if (error) {
    // 1045: reativar dependente ocupa vaga do teto de dependentes.
    const recusa = recusaDasVagas(error.message);
    if (recusa) return { ok: false, error: recusa };
    console.error("setDependentStatus failed:", error.message);
    return { ok: false, error: "Não foi possível atualizar." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_dependent",
    entityId: dependentId,
    details: { active },
  });
  revalidatePath(`/empresarial/${companyId}`);
  return { ok: true };
}

export async function linkDependent(
  companyId: string,
  dependentId: string,
  clinicId: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  if (!clinicId) return { ok: false, error: "Escolha a unidade." };
  if (!(await canUseClinic(session, clinicId))) {
    return { ok: false, error: "Você não pode registrar nesta unidade." };
  }
  const db = await empresarialDb();
  const { error } = await db.rpc("link_dependent", {
    p_dependent_id: dependentId,
    p_clinic_id: clinicId,
  });
  if (error) {
    console.error("linkDependent failed:", error.message);
    return { ok: false, error: "Não foi possível vincular o dependente." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_dependent",
    entityId: dependentId,
    clinicId,
    details: { linked_client: true },
  });
  revalidatePath(`/empresarial/${companyId}`);
  revalidatePath("/prontuarios");
  return { ok: true };
}

export async function removeDependent(
  companyId: string,
  dependentId: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const db = await empresarialDb();
  const { error } = await db.from("dependents").delete().eq("id", dependentId);
  if (error) {
    console.error("removeDependent failed:", error.message);
    return { ok: false, error: "Não foi possível remover." };
  }
  revalidatePath(`/empresarial/${companyId}`);
  return { ok: true };
}

export type EmployeeImportRow = LinhaDaPlanilha;

/** I5b: dependentes vêm na 2ª aba da planilha, ligados pelo CPF do titular. */
export type DependentImportRow = DependenteDaPlanilha;

/** A 1042 ainda não rodou neste banco (a API não acha a função). */
function funcaoDaImportacaoAusente(e: { code?: string; message?: string }): boolean {
  return e.code === "PGRST202" || /could not find the function|schema cache/i.test(e.message ?? "");
}

type GravacaoAntiga =
  | { ok: true; inserted: number; dependentsInserted: number }
  | { ok: false; recusa: ImportResult };

/**
 * O CAMINHO DE ANTES DA 1042: duas gravações pela API, sem transação e sem o
 * teto de dependentes. Só roda no banco em que a função ainda não existe.
 * Se a segunda gravação falhar, a resposta diz exatamente isso (os titulares
 * entraram, os dependentes não) em vez de "importado com sucesso".
 */
async function gravarEmDuasEtapas(
  db: Awaited<ReturnType<typeof empresarialDb>>,
  companyId: string,
  conferida: ReturnType<typeof conferirPlanilha>
): Promise<GravacaoAntiga> {
  const payload = conferida.titulares.map((t) => ({
    company_id: companyId,
    cpf: t.cpfFormatado,
    full_name: t.fullName,
    phone: t.phone,
    email: t.email,
    // O plano vem dos dependentes importados (gatilho da 1002), não da coluna.
    dependent_plan: "NONE",
  }));
  // upsert por (company_id, cpf) — reimportar não duplica.
  const { error } = await db
    .from("employees")
    .upsert(payload, { onConflict: "company_id,cpf", ignoreDuplicates: true });
  if (error) {
    console.error("importEmployees failed:", error.message);
    return {
      ok: false,
      recusa: { ok: false, error: "Não foi possível importar a planilha. Nada foi gravado." },
    };
  }
  const inserted = conferida.cpfsNovos.length;
  const pelaMetade = (motivo: string): GravacaoAntiga => ({
    ok: false,
    recusa: { ok: false, error: motivo, inserted, jaCadastrados: conferida.jaCadastrados },
  });

  let dependentsInserted = 0;
  if (conferida.dependentes.length > 0) {
    const holderCpfs = [...new Set(conferida.dependentes.map((d) => formatCpf(d.holderCpf)))];
    const holders = await lerPorLotes<{ id: string; cpf: string }>(
      holderCpfs,
      (lote, de, ate) =>
        db
          .from("employees")
          .select("id, cpf")
          .eq("company_id", companyId)
          .in("cpf", lote)
          .range(de, ate)
    );
    if (!holders.ok) {
      console.error("importEmployees holders failed:", holders.error.message);
      return pelaMetade(
        `Os ${inserted} titular(es) novo(s) foram gravados, mas não foi possível ler os titulares para ligar os dependentes. Importe de novo só a aba Dependentes.`
      );
    }
    const idByCpf = new Map(holders.linhas.map((h) => [h.cpf.replace(/\D/g, ""), h.id]));
    const depPayload = conferida.dependentes.map((d) => ({
      employee_id: idByCpf.get(d.holderCpf) ?? null,
      cpf: d.cpfFormatado,
      full_name: d.fullName,
      phone: d.phone,
      relationship: d.relationship,
    }));
    const semTitular = depPayload.filter((d) => d.employee_id === null).length;
    if (semTitular > 0) {
      return pelaMetade(
        `Os ${inserted} titular(es) novo(s) foram gravados, mas ${semTitular} dependente(s) ficaram sem titular na empresa. Importe de novo só a aba Dependentes.`
      );
    }
    const { error: depErr } = await db
      .from("dependents")
      .upsert(depPayload, { onConflict: "employee_id,cpf", ignoreDuplicates: true });
    if (depErr) {
      console.error("importEmployees dependents failed:", depErr.message);
      return pelaMetade(
        `Os ${inserted} titular(es) novo(s) foram gravados, mas os dependentes não. Importe de novo só a aba Dependentes.`
      );
    }
    dependentsInserted = depPayload.length;
  }
  return { ok: true, inserted, dependentsInserted };
}

export type ImportResult = ActionResult & {
  inserted?: number;
  dependentsInserted?: number;
  /** Titulares da planilha que já estavam na empresa (não gravam, não ocupam vaga). */
  jaCadastrados?: number;
  /** Quando a planilha foi recusada: cada linha com problema e o motivo. */
  linhasComErro?: LinhaComErro[];
};

/**
 * IMPORTAÇÃO TUDO OU NADA (AP97, item 6 do plano da Rita, 03/11/2026).
 *
 * A ordem é: conferir cada linha → conferir as VAGAS do contrato para os CPFs
 * novos → só então gravar. Qualquer linha inválida (CPF incompleto, sem nome,
 * SEM TELEFONE, CPF repetido, dependente sem titular ou com parentesco
 * desconhecido) recusa a planilha inteira e devolve a lista de erros para a
 * tela. Nada é gravado antes de a conferência passar limpa.
 *
 * ⚠️ POR QUE NÃO IMPORTAR "ATÉ A VAGA" E LISTAR QUEM SOBROU: a lista some com
 * a tela, e o RH fica sem saber quem ficou de fora. Recusar inteiro é menos
 * cômodo e muito mais seguro (decisão do dono, 03/11/2026).
 *
 * AP111 (1042): as duas abas são gravadas JUNTAS, por uma função do banco
 * (`importar_titulares`), numa transação só — e é ela que confere o teto de
 * DEPENDENTES do contrato. Qualquer recusa desfaz tudo.
 *
 * Enquanto a 1042 não rodou num banco, vale o caminho antigo
 * (`gravarEmDuasEtapas`): duas gravações, sem o teto de dependentes.
 */
export async function importEmployees(
  companyId: string,
  rows: EmployeeImportRow[],
  dependents: DependentImportRow[] = []
): Promise<ImportResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  if (rows.length === 0) {
    return { ok: false, error: "Nenhuma linha na planilha." };
  }
  const db = await empresarialDb();

  // Quem já está na empresa (qualquer situação: o upsert por (company_id,
  // cpf) não grava de novo) — lido em lotes, porque a lista de CPFs vai no
  // endereço e a API corta em 1.000 linhas (AP47).
  const cpfsDaPlanilha = [
    ...new Set(
      rows
        .map((r) => String(r.cpf ?? "").replace(/\D/g, ""))
        .filter((c) => c.length === 11)
        .map((c) => formatCpf(c))
    ),
  ];
  const existentes = await lerPorLotes<{ cpf: string }>(cpfsDaPlanilha, (lote, de, ate) =>
    db
      .from("employees")
      .select("cpf")
      .eq("company_id", companyId)
      .in("cpf", lote)
      .range(de, ate)
  );
  // ⚠️ AP11: sem conseguir ler quem já está, a conta de vagas sairia errada
  // (todo mundo pareceria novo) — recusa, nada gravado.
  if (!existentes.ok) {
    return {
      ok: false,
      error: naoConseguiConferir("quais titulares da planilha já estão na empresa"),
    };
  }
  const cpfsJaNaEmpresa = new Set(existentes.linhas.map((e) => e.cpf.replace(/\D/g, "")));

  const conferida = conferirPlanilha(rows, dependents, cpfsJaNaEmpresa);
  if (conferida.erros.length > 0) {
    return {
      ok: false,
      error: resumoDaRecusa(conferida.erros),
      linhasComErro: conferida.erros,
    };
  }

  // As VAGAS do contrato, pela mesma conta do cadastro um a um — para os CPFs
  // NOVOS: quem já está não ocupa vaga de novo.
  if (conferida.cpfsNovos.length > 0) {
    const vagas = await vagasParaTitulares(db, companyId, conferida.cpfsNovos.length);
    if (!vagas.ok) return { ok: false, error: vagas.motivo };
  }

  let inserted: number;
  let dependentsInserted: number;
  const juntas = await db.rpc("importar_titulares", {
    p_company_id: companyId,
    p_titulares: conferida.titulares.map((t) => ({
      cpf: t.cpfFormatado,
      full_name: t.fullName,
      phone: t.phone,
      email: t.email,
      // 1049: "Quem paga os dependentes" da planilha (Empresa / Titular).
      dependents_payer: t.dependentsPayer,
    })),
    p_dependentes: conferida.dependentes.map((d) => ({
      holder_cpf: formatCpf(d.holderCpf),
      cpf: d.cpfFormatado,
      full_name: d.fullName,
      phone: d.phone,
      relationship: d.relationship,
    })),
  });
  if (!juntas.error) {
    const gravado = (juntas.data ?? {}) as { titulares?: number; dependentes?: number };
    inserted = Number(gravado.titulares ?? 0);
    dependentsInserted = Number(gravado.dependentes ?? 0);
  } else if (funcaoDaImportacaoAusente(juntas.error)) {
    const antigo = await gravarEmDuasEtapas(db, companyId, conferida);
    if (!antigo.ok) return antigo.recusa;
    inserted = antigo.inserted;
    dependentsInserted = antigo.dependentsInserted;
  } else {
    console.error("importEmployees failed:", juntas.error.message);
    return { ok: false, error: recusaDaImportacao(juntas.error.message) };
  }

  await logAudit({
    action: "create",
    entityType: "empresarial_employee_import",
    entityId: companyId,
    details: {
      rows: conferida.titulares.length,
      inserted,
      already: conferida.jaCadastrados,
      dependents: dependentsInserted,
    },
  });
  revalidatePath(`/empresarial/${companyId}`);
  return {
    ok: true,
    inserted,
    dependentsInserted,
    jaCadastrados: conferida.jaCadastrados,
  };
}

/**
 * I5b: busca do cliente pelo CPF para AUTOPREENCHER o cadastro do titular
 * ou do dependente. Mesma ideia do cadastro do prontuário (H1.9) e do PPR+:
 * quem já é cliente da Risarte não é digitado de novo.
 */
export type EmpresarialCandidate = {
  found: boolean;
  clientId?: string;
  fullName?: string;
  phone?: string | null;
  email?: string | null;
  birthDate?: string | null;
  clinicName?: string | null;
  code?: string | null;
};

export async function lookupClientByCpf(
  cpf: string
): Promise<EmpresarialCandidate> {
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
    | { client_id: string; clinic_name?: string }
    | undefined;
  if (!hit) return { found: false };

  const { data: client } = await supabase
    .from("clients")
    .select("id, code, full_name, phone, email, birth_date")
    .eq("id", hit.client_id)
    .maybeSingle<{
      id: string;
      code: string | null;
      full_name: string;
      phone: string | null;
      email: string | null;
      birth_date: string | null;
    }>();
  if (!client) return { found: false };

  return {
    found: true,
    clientId: client.id,
    code: client.code,
    fullName: client.full_name,
    phone: client.phone,
    email: client.email,
    birthDate: client.birth_date,
    clinicName: hit.clinic_name ?? null,
  };
}

/**
 * 1049 — QUEM PAGA OS DEPENDENTES deste titular (pedido do dono, 18/11/2026):
 * a empresa (junto com o titular), o próprio titular (no CPF dele) ou outro
 * pagador (nome + CPF ou CNPJ). Vale para todos os dependentes dele, a partir
 * da próxima mensalidade gerada. O banco confere de novo (regra da 1049).
 */
export async function salvarPagadorDosDependentes(
  companyId: string,
  employeeId: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!canManageEmployees(session)) {
    return { ok: false, error: "Sem permissão." };
  }
  const conferido = conferirPagador({
    pagador: formData.get("dependents_payer"),
    nome: formData.get("dependents_payer_name"),
    documento: formData.get("dependents_payer_document"),
    email: formData.get("dependents_payer_email"),
    celular: formData.get("dependents_payer_phone"),
  });
  if (!conferido.ok) return { ok: false, error: conferido.motivo };
  const v = conferido.valor;

  const db = await empresarialDb();
  const { data, error } = await db
    .from("employees")
    .update({
      dependents_payer: v.pagador,
      dependents_payer_name: v.nome,
      dependents_payer_document: v.documento,
      // ASA5 (4023, decisão 12a): o contato do outro pagador (avisos do Asaas).
      dependents_payer_email: v.email,
      dependents_payer_phone: v.celular,
    })
    .eq("id", employeeId)
    .eq("company_id", companyId)
    .select("id");
  if (error) {
    console.error("salvarPagadorDosDependentes failed:", error.message);
    return { ok: false, error: "Não foi possível salvar quem paga os dependentes." };
  }
  if (!data || data.length === 0) {
    return { ok: false, error: "Titular não encontrado nesta empresa. Nada foi salvo." };
  }
  await logAudit({
    action: "update",
    entityType: "empresarial_employee",
    entityId: employeeId,
    details: { dependents_payer: v.pagador },
  });
  revalidatePath(`/empresarial/${companyId}`);
  return { ok: true };
}
