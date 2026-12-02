import type { CompanyAddress } from "@/lib/empresarial/types";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { moveParaFollowUp } from "@/lib/empresarial/envio";
import { ClipboardList } from "lucide-react";
import { getSessionContext } from "@/lib/auth";
import { empresarialDb } from "@/lib/empresarial/db";
import {
  canViewEmpresarial,
  isProgramManager,
  isRislifeConsultant,
} from "@/lib/empresarial/access";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { DEFAULT_ADHESION_PRICING } from "@/lib/empresarial/pricing";
import { loadPricing } from "../../configuracoes/data";
import {
  mensagemDoPedido,
  pendenciasDoPedido,
} from "@/lib/empresarial/pedido-de-informacoes";
import {
  implantacaoDaPropostaGravada,
  valorDaPropostaGravada,
} from "@/lib/empresarial/valor-da-proposta";
import {
  propostaTravada,
  situacaoDaProposta,
  type FormaDaImplantacao,
} from "@/lib/empresarial/alteracao-da-proposta";
import { AvisoDaProposta } from "./alteracao-da-proposta";
import { AtalhosDaEmpresa } from "./atalhos-da-empresa";
import { createClient } from "@/lib/supabase/server";
import type {
  DispatchChannel,
  DispatchItem,
  LeadStage,
  PaymentModel,
} from "@/lib/empresarial/constants";
import {
  faltaParaContrato,
  faltaParaProposta,
  type BillingBasis,
  type InterestLevel,
} from "@/lib/empresarial/proposta";
import {
  LEAD_STAGE_LABELS,
  type BenefitType,
  type CaptureChannel,
  type ContactChannel,
  type ContactOutcome,
  type MeetingMode,
  type MeetingStatus,
} from "@/lib/empresarial/constants";
import {
  FASE_SIGNIFICA,
  linhaDoTempo,
  proximaAcao,
  proximaReuniao,
  proximoPasso,
  situacaoDoHistorico,
} from "@/lib/empresarial/ficha-do-funil";
import { tempoNaFaseAtual, type StagePeriod } from "@/lib/empresarial/funnel";
import { isoDateIn, todayInBrazil } from "@/lib/dates";
import type { LeadView } from "../lead-board";
import { ResumoDaEmpresa } from "./resumo-da-empresa";
import { HistoricoDaEmpresa } from "./historico-da-empresa";
import {
  etapaInicial,
  situacaoDasEtapas,
} from "@/lib/empresarial/etapas-do-funil";
import { AbasDaFicha, type AbaDaFicha } from "./abas-da-ficha";
import type { CompanyCategory } from "@/lib/empresarial/documents";
import { FichaDoLead, type QualificacaoView } from "./ficha-lead";
import { FichaDaProposta } from "./ficha-proposta";
import {
  carregarPagamentoPorCnpj,
  cnpjsDaProposta,
} from "@/lib/empresarial/cnpjs-que-pagam-servidor";
import type { CondicoesView } from "./condicoes-editor";
import { lerQuadro } from "@/lib/empresarial/dependentes-da-proposta";
import {
  progressoDaImplantacao,
  type ImplementationStep,
  type PassoRegistrado,
} from "@/lib/empresarial/implantacao";
import { ApresentacaoEditor } from "./apresentacao-editor";
import type { Vantagem, VantagemEscolhida } from "@/lib/empresarial/vantagens";
import { lerMetas } from "@/lib/empresarial/riso-social";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/empresarial/constants";
import { EnvioESelos, type EnvioView } from "./envio-e-selos";
import { AssinaturasDaEmpresa } from "@/app/(app)/assinaturas/assinaturas-da-empresa";
import { FechamentoEImplantacao } from "./fechamento-e-implantacao";
import { medidasDaImplantacao } from "@/lib/empresarial/implantacao-db";

// A tela deixou de ser só o levantamento quando virou abas (OC-00083).
export const metadata: Metadata = { title: "Empresa no funil · Risarte Empresarial" };

type LeadRow = {
  id: string;
  company_name: string;
  cnpj: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  stage: LeadStage;
  consultant_id: string | null;
  company_id: string | null;
  contract_signed_at: string | null;
  implantation_paid_at: string | null;
  lost_reason: string | null;
  estimated_value_cents: number | null;
  next_action_at: string | null;
  next_action_note: string | null;
  notes: string | null;
  capture_channel: CaptureChannel | null;
  referral_name: string | null;
  referral_contact: string | null;
};

// O HISTÓRICO da empresa (3ª volta do OC-00083) — as mesmas quatro leituras
// que o quadro do funil já faz para o cartão, aqui para UMA empresa.
type ActivityRow = {
  id: string;
  author_id: string | null;
  kind: string;
  note: string | null;
  created_at: string;
};

type HistoryRow = {
  stage: LeadStage;
  entered_at: string;
  left_at: string | null;
  is_initial: boolean;
};

type ContactAttemptRow = {
  id: string;
  channel: ContactChannel;
  outcome: ContactOutcome;
  note: string | null;
  attempted_at: string;
  author_id: string | null;
};

type MeetingRow = {
  id: string;
  title: string | null;
  mode: MeetingMode;
  location: string | null;
  starts_at: string;
  ends_at: string;
  status: MeetingStatus;
  status_note: string | null;
};

type ReviewRow = {
  confirmed_at: string;
  confirmed_by: string | null;
  everything_ok: boolean;
  considerations: string | null;
  special_agreements: string | null;
};

type StepRow = {
  step: ImplementationStep;
  done_at: string | null;
  done_by: string | null;
  not_applicable: boolean;
  note: string | null;
};

type TemplateRow = {
  lead_id: string | null;
  title: string;
  subtitle: string | null;
  sections: { titulo: string; corpo: string }[];
};

/** Uma linha de benefício — a mesma forma na proposta e no grupo (1016). */
type BeneficioRow = {
  procedure_id: string;
  benefit_type: BenefitType;
  benefit_value: number | null;
  usage_limit_count: number | null;
  usage_period_months: number | null;
  grace_period_months: number;
  max_installments: number | null;
  for_holder: boolean;
  for_dependent: boolean;
  clinic_ids: string[] | null;
};

/** O modelo de TEXTO da proposta (1014). Mesma cascata da apresentação. */
type PropostaTemplateRow = {
  lead_id: string | null;
  sections: { titulo: string; corpo: string }[];
  valid_days: number;
};

type DispatchRow = {
  id: string;
  channel: DispatchChannel;
  items: DispatchItem[];
  note: string | null;
  sent_at: string;
  sent_by: string | null;
};

type QualRow = {
  has_dental_plan: boolean | null;
  dental_plan_name: string | null;
  dental_plan_monthly_cents: number | null;
  other_benefits: string | null;
  social_projects: boolean | null;
  social_projects_note: string | null;
  interest_level: InterestLevel | null;
  success_chance: number | null;
  payment_model: PaymentModel | null;
  subsidy_type: "PERCENT" | "AMOUNT" | null;
  subsidy_value: number | null;
  employee_count: number | null;
  includes_dependents: boolean | null;
  dependents_estimate: number | null;
  billing_model: "unico" | "por_cnpj" | null;
  billing_basis: BillingBasis | null;
  holder_fee_cents: number | null;
  dependent_fee_cents: number | null;
  fixed_monthly_cents: number | null;
  implantation_per_employee_cents: number | null;
  legal_name: string | null;
  category: CompanyCategory | null;
  responsible_name: string | null;
  responsible_role: string | null;
  responsible_cpf: string | null;
  responsible_email: string | null;
  responsible_phone: string | null;
  // 1027 — só o contrato usa; o pedido pelo WhatsApp pergunta por eles.
  address?: CompanyAddress | null;
  responsible_rg?: string | null;
  responsible_nationality?: string | null;
  due_day?: number | null;
  notes: string | null;
  proposal_valid_days: number | null;
  company_grace_days: number | null;
  employee_grace_days: number | null;
  // H3 (1017)
  min_adhesions: number | null;
  max_adhesions: number | null;
  adhesion_limit_target: "HOLDERS" | "DEPENDENTS" | "BOTH" | null;
  min_proposal_cents: number | null;
  implantation_mode: "PER_ADHESION" | "FIXED" | null;
  implantation_fixed_cents: number | null;
  dependent_mode: "PER_DEPENDENT" | "FAMILY_PACKAGE" | null;
  dependent_family_fee_cents: number | null;
  dependent_family_extra_fee_cents: number | null;
  dependent_family_size: number | null;
  holders_with_dependents: number | null;
  // 1032: o quadro dos dependentes e a regra da implantação
  dependents_calc_mode: "DISTRIBUTION" | "AS_INDIVIDUAL" | "NONE" | null;
  dependents_distribution: unknown;
  implantation_includes_dependents: boolean | null;
  // 1034: pagamento do tratamento e Riso+ Social
  treatment_payment_methods: string[] | null;
  treatment_max_installments: number | null;
  social_participates: boolean | null;
  social_goals: unknown;
  // I3 (1019)
  main_clinic_id: string | null;
  // I4 (1020)
  excess_mode: "NEW_FIXED" | "PER_ADHESION" | null;
  excess_fixed_cents: number | null;
  excess_holder_fee_cents: number | null;
  excess_dependent_fee_cents: number | null;
  // 1036: ausente = a migração ainda não rodou neste banco.
  show_standard_comparison?: boolean;
  // 1037
  min_term_months?: number | null;
  early_exit_fee_cents?: number | null;
};

export default async function FichaDoLeadPage({
  params,
}: {
  params: Promise<{ leadId: string }>;
}) {
  const { leadId } = await params;

  const session = await getSessionContext();
  if (!canViewEmpresarial(session)) redirect("/");
  if (!isProgramManager(session) && !isRislifeConsultant(session)) {
    redirect("/empresarial");
  }

  const db = await empresarialDb();
  const { data: lead } = await db
    .from("commercial_leads")
    .select(
      "id, company_name, cnpj, contact_name, contact_phone, stage, consultant_id, company_id, contract_signed_at, implantation_paid_at, lost_reason, estimated_value_cents, next_action_at, next_action_note, notes, capture_channel, referral_name, referral_contact"
    )
    .eq("id", leadId)
    .maybeSingle<LeadRow>();
  // A RLS já decide o que este consultor enxerga; aqui "não achou" é
  // "não é seu" ou "não existe" — nos dois casos, a porta é a mesma.
  if (!lead) notFound();

  const { data: qual, error } = await db
    .from("lead_qualification")
    .select("*")
    .eq("lead_id", leadId)
    .maybeSingle<QualRow>();
  if (error) {
    console.error("levantamento do lead:", error.message);
    throw new Error(
      "Não foi possível ler o levantamento. Confirme se a migração 1009 foi aplicada neste banco."
    );
  }

  // C2: a apresentação (cascata rede → empresa) e o que já foi enviado.
  const [{ data: templates }, { data: dispatches }] = await Promise.all([
    db
      .from("presentation_templates")
      .select("lead_id, title, subtitle, sections")
      .or(`lead_id.eq.${leadId},lead_id.is.null`)
      .returns<TemplateRow[]>(),
    db
      .from("lead_dispatches")
      .select("id, channel, items, note, sent_at, sent_by")
      .eq("lead_id", leadId)
      .order("sent_at", { ascending: false })
      .returns<DispatchRow[]>(),
  ]);

  // C3: a conferência do fechamento e os passos da implantação.
  const [{ data: review }, { data: stepRows }] = await Promise.all([
    db
      .from("lead_closing_reviews")
      .select(
        "confirmed_at, confirmed_by, everything_ok, considerations, special_agreements"
      )
      .eq("lead_id", leadId)
      .maybeSingle<ReviewRow>(),
    db
      .from("lead_implementation_steps")
      .select("step, done_at, done_by, not_applicable, note")
      .eq("lead_id", leadId)
      .returns<StepRow[]>(),
  ]);

  // O histórico: anotações, relógio das fases, tentativas e reuniões.
  //
  // ⚠️ LEITURA QUE FALHA NÃO VIRA "SEM HISTÓRICO". Lista vazia e leitura que
  // não respondeu dão a mesma tela se ninguém separar — e "nenhuma tentativa
  // registrada" sobre uma empresa com dez ligações é a ficha mentindo. A aba
  // avisa quando não conseguiu ler.
  const [
    { data: actRows, error: erroNotas },
    { data: histRows, error: erroFases },
    { data: attemptRows, error: erroTentativas },
    { data: meetingRows, error: erroReunioes },
  ] = await Promise.all([
    db
      .from("commercial_lead_activities")
      .select("id, author_id, kind, note, created_at")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false })
      .returns<ActivityRow[]>(),
    db
      .from("commercial_lead_stage_history")
      .select("stage, entered_at, left_at, is_initial")
      .eq("lead_id", leadId)
      .order("entered_at", { ascending: true })
      .returns<HistoryRow[]>(),
    db
      .from("lead_contact_attempts")
      .select("id, channel, outcome, note, attempted_at, author_id")
      .eq("lead_id", leadId)
      .order("attempted_at", { ascending: false })
      .returns<ContactAttemptRow[]>(),
    db
      .from("lead_meetings")
      .select("id, title, mode, location, starts_at, ends_at, status, status_note")
      .eq("lead_id", leadId)
      .order("starts_at", { ascending: false })
      .returns<MeetingRow[]>(),
  ]);
  const naoLidoDoHistorico = [
    erroNotas && "as anotações",
    erroFases && "as mudanças de fase",
    erroTentativas && "as tentativas de contato",
    erroReunioes && "as reuniões",
  ].filter((x): x is string => Boolean(x));
  for (const e of [erroNotas, erroFases, erroTentativas, erroReunioes]) {
    if (e) console.error("histórico do lead:", e.message);
  }

  const daEmpresa = templates?.find((t) => t.lead_id === leadId);
  const daRede = templates?.find((t) => !t.lead_id);
  const template = daEmpresa ?? daRede;

  // O modelo de TEXTO da proposta (1014), na mesma cascata.
  //
  // ⚠️ A MIGRAÇÃO VIAJA À MÃO E O CÓDIGO VIAJA SOZINHO (CLAUDE.md §0b): entre
  // o deploy e o dia em que a 1014 for rodada, esta tabela pode não existir.
  // Derrubar a ficha inteira por isso deixaria o funil fora do ar sem que
  // ninguém soubesse por quê — a tela segue funcionando com o padrão e DIZ o
  // que está faltando, como já se faz com a matriz de permissões.
  const { data: propTemplates, error: erroProposta } = await db
    .from("proposal_templates")
    .select("lead_id, sections, valid_days")
    .or(`lead_id.eq.${leadId},lead_id.is.null`)
    .returns<PropostaTemplateRow[]>();
  if (erroProposta) console.error("modelo da proposta:", erroProposta.message);
  const semMigracao = Boolean(erroProposta);
  const propostaDaEmpresa = propTemplates?.find((t) => t.lead_id === leadId);
  const propostaDaRede = propTemplates?.find((t) => !t.lead_id);

  // H2 (1016): os benefícios combinados nesta proposta, os grupos prontos da
  // rede e o catálogo de procedimentos. Mesma janela da 1014: sem a migração,
  // a seção some e a aba avisa, em vez de derrubar a ficha.
  const [
    { data: beneficiosRows, error: erroBeneficios },
    { data: gruposRows },
    { data: itensRows },
    { data: vantagensRows },
    { data: vantagensDaPropostaRows },
    { data: vantagensDosGruposRows },
  ] = await Promise.all([
    db
      .from("lead_benefits")
      .select(
        "procedure_id, benefit_type, benefit_value, usage_limit_count, usage_period_months, grace_period_months, max_installments, for_holder, for_dependent, clinic_ids"
      )
      .eq("lead_id", leadId)
      .returns<BeneficioRow[]>(),
    db
      .from("benefit_groups")
      .select("id, name, description")
      .eq("is_active", true)
      .order("name")
      .returns<{ id: string; name: string; description: string | null }[]>(),
    // ⚠️ O GRUPO NÃO GUARDA UNIDADE, de propósito: ele é da REDE e as
    // unidades são de CADA parceria. Um grupo que restringisse unidade só
    // serviria para a empresa em que foi criado — e estragaria as outras em
    // silêncio. A restrição de unidade é sempre da proposta.
    db
      .from("benefit_group_items")
      .select(
        "group_id, procedure_id, benefit_type, benefit_value, usage_limit_count, usage_period_months, grace_period_months, max_installments, for_holder, for_dependent"
      )
      .returns<(BeneficioRow & { group_id: string })[]>(),
    // 1033: as outras vantagens — o catálogo, as desta proposta e as dos grupos.
    db
      .from("perks")
      .select("id, name, description, is_active")
      .order("name")
      .returns<{ id: string; name: string; description: string | null; is_active: boolean }[]>(),
    db
      .from("lead_perks")
      .select("perk_id, detail")
      .eq("lead_id", leadId)
      .order("sort_order")
      .returns<{ perk_id: string; detail: string | null }[]>(),
    db
      .from("benefit_group_perks")
      .select("group_id, perk_id, detail")
      .returns<{ group_id: string; perk_id: string; detail: string | null }[]>(),
  ]);
  if (erroBeneficios) console.error("benefícios do lead:", erroBeneficios.message);
  const vantagens: Vantagem[] = (vantagensRows ?? []).map((v) => ({
    id: v.id,
    name: v.name,
    description: v.description,
    isActive: v.is_active,
  }));
  const vantagensDaProposta: VantagemEscolhida[] = (vantagensDaPropostaRows ?? []).map(
    (v) => ({ perkId: v.perk_id, detail: v.detail })
  );

  // ⚠️ O QUE A REDE CONFIGURA PRECISA CHEGAR NA PROPOSTA (relato do dono,
  // 24/09/2026: "os benefícios por procedimentos que são criados em
  // configurações não aparecem no momento da elaboração das propostas").
  //
  // O defeito era real e silencioso: a aba lia SÓ `lead_benefits`, então o
  // trabalho feito em Configurações → Benefícios não alcançava negociação
  // nenhuma, e toda proposta começava do zero. A cascata é a mesma que a
  // apresentação e o texto já usam — o padrão da rede é o ponto de partida.
  const { data: beneficiosDaRedeRows } = await db
    .from("procedure_benefits")
    .select(
      "procedure_id, benefit_type, benefit_value, usage_limit_count, usage_period_months, grace_period_months, max_installments, for_holder, for_dependent, clinic_ids"
    )
    .is("company_id", null)
    .returns<BeneficioRow[]>();
  const semBeneficios = semMigracao || Boolean(erroBeneficios);

  // H3 (1017): as faixas de preço desta proposta.
  const { data: faixasRows, error: erroFaixas } = await db
    .from("lead_price_tiers")
    .select("min_quantity, price_cents")
    .eq("lead_id", leadId)
    .order("min_quantity")
    .returns<{ min_quantity: number; price_cents: number }[]>();
  if (erroFaixas) console.error("faixas do lead:", erroFaixas.message);
  const semCondicoes = semMigracao || Boolean(erroFaixas);

  const condicoes: CondicoesView = {
    minAdhesions: qual?.min_adhesions ?? null,
    maxAdhesions: qual?.max_adhesions ?? null,
    adhesionLimitTarget: qual?.adhesion_limit_target ?? null,
    minProposalCents: qual?.min_proposal_cents ?? null,
    dependentMode: qual?.dependent_mode ?? null,
    dependentFamilyFeeCents: qual?.dependent_family_fee_cents ?? null,
    dependentFamilyExtraFeeCents: qual?.dependent_family_extra_fee_cents ?? null,
    dependentFamilySize: qual?.dependent_family_size ?? null,
    dependentsCalcMode: qual?.dependents_calc_mode ?? null,
    dependentsDistribution: lerQuadro(qual?.dependents_distribution),
    implantationIncludesDependents: qual?.implantation_includes_dependents ?? null,
    faixas: (faixasRows ?? []).map((f) => ({
      minQuantity: f.min_quantity,
      priceCents: f.price_cents,
    })),
    excessMode: qual?.excess_mode ?? null,
    excessFixedCents: qual?.excess_fixed_cents ?? null,
    excessHolderFeeCents: qual?.excess_holder_fee_cents ?? null,
    excessDependentFeeCents: qual?.excess_dependent_fee_cents ?? null,
  };

  // 1036: o preço padrão da rede, para a proposta mostrar quanto economiza.
  const { pricing: precoPadrao } = await loadPricing(db, null);

  // I3 (1019): as unidades do sistema e as desta parceria.
  const { data: unidadesRows } = await (await createClient())
    .from("clinics")
    .select("id, name")
    .order("name")
    .returns<{ id: string; name: string }[]>();
  const { data: parceriaRows, error: erroUnidades } = await db
    .from("lead_clinics")
    .select("clinic_id")
    .eq("lead_id", leadId)
    .returns<{ clinic_id: string }[]>();
  if (erroUnidades) console.error("unidades da parceria:", erroUnidades.message);
  const semUnidades = semMigracao || Boolean(erroUnidades);

  const supabaseCatalogo = await createClient();
  const { data: procs } = await supabaseCatalogo
    .from("procedures")
    .select("id, name")
    .eq("is_active", true)
    .order("name")
    .returns<{ id: string; name: string }[]>();

  const paraBeneficio = (b: BeneficioRow) => ({
    procedureId: b.procedure_id,
    benefitType: b.benefit_type,
    benefitValue: b.benefit_value,
    usageLimitCount: b.usage_limit_count,
    usagePeriodMonths: b.usage_period_months,
    gracePeriodMonths: b.grace_period_months,
    maxInstallments: b.max_installments,
    forHolder: b.for_holder,
    forDependent: b.for_dependent,
    clinicIds: b.clinic_ids ?? [],
  });
  const daRedeComoGrupo = (beneficiosDaRedeRows ?? []).map(paraBeneficio);
  const grupos = (gruposRows ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    itens: (itensRows ?? [])
      .filter((i) => i.group_id === g.id)
      .map(paraBeneficio),
    vantagens: (vantagensDosGruposRows ?? [])
      .filter((v) => v.group_id === g.id)
      .map((v) => ({ perkId: v.perk_id, detail: v.detail })),
  }));

  // 1041: o 1º pagamento com valor, a última alteração da proposta e a
  // cobrança que o pagamento gerou. Leituras À PARTE: sem a 1041 no banco as
  // colunas e a tabela não existem, e a ficha abre como antes.
  const [{ data: pagamentoRow }, { data: reaberturaRow }, { data: cobrancaRow }] =
    await Promise.all([
      db
        .from("commercial_leads")
        .select("implantation_paid_cents, implantation_payment_method, implantation_paid_by")
        .eq("id", leadId)
        .maybeSingle<{
          implantation_paid_cents: number | null;
          implantation_payment_method: FormaDaImplantacao | null;
          implantation_paid_by: string | null;
        }>(),
      db
        .from("lead_proposal_reopenings")
        .select("id, reason, reopened_at, reopened_by, previous_signed_at, applied_to_company_at")
        .eq("lead_id", leadId)
        .order("reopened_at", { ascending: false })
        .limit(1)
        .maybeSingle<{
          id: string;
          reason: string;
          reopened_at: string;
          reopened_by: string | null;
          previous_signed_at: string;
          applied_to_company_at: string | null;
        }>(),
      db
        .from("adhesion_billing")
        .select("id, status, paid_at")
        .eq("origin_lead_id", leadId)
        .eq("billing_type", "IMPLANTATION")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ id: string; status: string; paid_at: string | null }>(),
    ]);

  // 1052: os CNPJs que pagam e o 1º pagamento de cada um. Sem a migração as
  // leituras voltam vazias e a ficha segue com o pagamento único.
  const [porCnpj, cnpjsQuePagam] = await Promise.all([
    carregarPagamentoPorCnpj(db, leadId),
    cnpjsDaProposta(db, leadId),
  ]);
  const situacaoDaCobranca = new Map<string, string>();
  const cobrancasDosCnpjs = porCnpj.pagamentos
    .map((p) => p.billingId)
    .filter((x): x is string => Boolean(x));
  if (cobrancasDosCnpjs.length > 0) {
    const { data: cobr } = await db
      .from("adhesion_billing")
      .select("id, status")
      .in("id", cobrancasDosCnpjs)
      .returns<{ id: string; status: string }[]>();
    for (const c of cobr ?? []) situacaoDaCobranca.set(c.id, c.status);
  }

  // Nomes de quem enviou e do consultor responsável.
  const userIds = [
    ...new Set(
      [
        lead.consultant_id,
        review?.confirmed_by ?? null,
        ...(dispatches ?? []).map((d) => d.sent_by),
        ...(stepRows ?? []).map((s) => s.done_by),
        ...(actRows ?? []).map((a) => a.author_id),
        ...(attemptRows ?? []).map((a) => a.author_id),
        pagamentoRow?.implantation_paid_by ?? null,
        ...porCnpj.pagamentos.map((p) => p.paidBy),
        reaberturaRow?.reopened_by ?? null,
      ].filter((x): x is string => Boolean(x))
    ),
  ];
  const nomePorId = new Map<string, string>();
  if (userIds.length) {
    const supabase = await createClient();
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", userIds);
    for (const p of profs ?? [])
      nomePorId.set(p.id, p.full_name || p.email || "—");
  }

  const envios: EnvioView[] = (dispatches ?? []).map((d) => ({
    id: d.id,
    channel: d.channel,
    items: d.items,
    note: d.note,
    sentAt: d.sent_at,
    authorName: d.sent_by ? nomePorId.get(d.sent_by) ?? null : null,
  }));

  // Valores de partida quando ainda não há levantamento: os preços padrão da
  // rede. É sugestão declarada, não número inventado — a tela diz de onde vêm.
  const view: QualificacaoView = {
    hasDentalPlan: qual?.has_dental_plan ?? null,
    dentalPlanName: qual?.dental_plan_name ?? null,
    dentalPlanMonthlyCents: qual?.dental_plan_monthly_cents ?? null,
    otherBenefits: qual?.other_benefits ?? null,
    socialProjects: qual?.social_projects ?? null,
    socialProjectsNote: qual?.social_projects_note ?? null,
    interestLevel: qual?.interest_level ?? null,
    successChance: qual?.success_chance ?? null,
    paymentModel: qual?.payment_model ?? null,
    subsidyType: qual?.subsidy_type ?? null,
    subsidyValue: qual?.subsidy_value ?? null,
    employeeCount: qual?.employee_count ?? null,
    includesDependents: qual?.includes_dependents ?? null,
    dependentsEstimate: qual?.dependents_estimate ?? null,
    billingModel: qual?.billing_model ?? null,
    billingBasis: qual?.billing_basis ?? null,
    holderFeeCents:
      qual?.holder_fee_cents ?? DEFAULT_ADHESION_PRICING.holderFeeCents,
    dependentFeeCents:
      qual?.dependent_fee_cents ??
      DEFAULT_ADHESION_PRICING.dependentIndividualFeeCents,
    fixedMonthlyCents: qual?.fixed_monthly_cents ?? null,
    legalName: qual?.legal_name ?? lead.company_name,
    category: qual?.category ?? null,
    responsibleName: qual?.responsible_name ?? lead.contact_name,
    responsibleRole: qual?.responsible_role ?? null,
    responsibleCpf: qual?.responsible_cpf ?? null,
    responsibleEmail: qual?.responsible_email ?? null,
    responsiblePhone: qual?.responsible_phone ?? lead.contact_phone,
    notes: qual?.notes ?? null,
    proposalValidDays: qual?.proposal_valid_days ?? null,
    companyGraceDays: qual?.company_grace_days ?? null,
    employeeGraceDays: qual?.employee_grace_days ?? null,
    temLevantamento: Boolean(qual),
  };

  // A SITUAÇÃO DE CADA ABA, pelas réguas que já existem (OC-00083).
  const dadosDaProposta = {
    employeeCount: view.employeeCount,
    paymentModel: view.paymentModel,
    billingBasis: view.billingBasis,
    legalName: view.legalName,
    responsibleName: view.responsibleName,
    responsibleCpf: view.responsibleCpf,
    responsibleEmail: view.responsibleEmail,
    cnpj: lead.cnpj,
  };
  const passos = (stepRows ?? []).map(
    (s): PassoRegistrado => ({
      step: s.step,
      doneAt: s.done_at,
      notApplicable: s.not_applicable,
      note: s.note,
      doneByName: s.done_by ? nomePorId.get(s.done_by) ?? null : null,
    })
  );
  // ⚠️ A MESMA conta que a aba mostra ("2 de 5 passos"). Contar as linhas
  // gravadas dava "0 de 0" para quem ainda não marcou passo nenhum — e o selo
  // dizia "implantação concluída".
  // 1046: o que o sistema mede (titulares, boas-vindas, agendamentos,
  // orientações, apresentação). Leitura que falha = sem medidas, nunca zero.
  const medidaDoLead =
    lead.stage === "IMPLEMENTATION"
      ? (await medidasDaImplantacao(db, [lead.id])).get(lead.id) ?? null
      : null;
  const medidas = medidaDoLead?.medidas ?? null;
  const progresso = progressoDaImplantacao(passos, medidas);
  const situacao = situacaoDasEtapas({
    stage: lead.stage,
    empresaCriada: Boolean(lead.company_id),
    // "Ainda não começou" é uma resposta diferente de "falta um campo", e a
    // aba precisa das duas: a linha vazia vem com os padrões da rede
    // preenchidos e pareceria quase pronta.
    temLevantamento: view.temLevantamento,
    sabeOConvenioAtual: view.dentalPlanMonthlyCents != null,
    faltaProposta: faltaParaProposta(dadosDaProposta),
    faltaContrato: faltaParaContrato(dadosDaProposta),
    propostaPersonalizada: Boolean(propostaDaEmpresa),
    apresentacaoPersonalizada: Boolean(daEmpresa),
    envios: envios.length,
    propostaEnviada: envios.some((e) => moveParaFollowUp(e.items)),
    contratoAssinadoEm: lead.contract_signed_at,
    implantacaoPagaEm: lead.implantation_paid_at,
    conferido: Boolean(review),
    passosFeitos: progresso.concluidos,
    passosTotal: progresso.total,
  });
  const aberta = etapaInicial(lead.stage);

  // ------------------------------------------------------------------------
  // 3ª volta do OC-00083: QUEM é a empresa, O QUE FAZER agora, e o HISTÓRICO.
  // ------------------------------------------------------------------------
  const agora = new Date();
  const fases: StagePeriod[] = (histRows ?? []).map((h) => ({
    stage: h.stage,
    enteredAt: h.entered_at,
    leftAt: h.left_at,
    isInitial: h.is_initial,
  }));
  const nome = (id: string | null) => (id ? nomePorId.get(id) ?? null : null);

  // 1041: a proposta travada depois da assinatura, e o 1º pagamento.
  const situacaoDaPropostaAgora = situacaoDaProposta({
    contractSignedAt: lead.contract_signed_at,
    companyId: lead.company_id,
    ultima: reaberturaRow
      ? {
          id: reaberturaRow.id,
          motivo: reaberturaRow.reason,
          reabertaEm: reaberturaRow.reopened_at,
          reabertaPor: nome(reaberturaRow.reopened_by),
          assinadaAntesEm: reaberturaRow.previous_signed_at,
          levadaParaEmpresaEm: reaberturaRow.applied_to_company_at,
        }
      : null,
  });
  const faixasDaProposta = (faixasRows ?? []).map((f) => ({
    minQuantity: f.min_quantity,
    priceCents: f.price_cents,
  }));
  const pagamentoDaImplantacao = {
    pagoEm: lead.implantation_paid_at,
    valorCents: pagamentoRow?.implantation_paid_cents ?? null,
    forma: pagamentoRow?.implantation_payment_method ?? null,
    registradoPor: nome(pagamentoRow?.implantation_paid_by ?? null),
    sugeridoCents: implantacaoDaPropostaGravada(qual, faixasDaProposta),
    companyId: lead.company_id,
    cobranca: cobrancaRow ? { status: cobrancaRow.status, pagaEm: cobrancaRow.paid_at } : null,
    ...(await asaasDaImplantacao(lead.company_id, cobrancaRow?.id ?? null)),
    // 1052: uma linha por CNPJ que paga (proposta de "conjunto de CNPJs").
    porCnpj:
      porCnpj.partes.length > 0
        ? {
            totalDaPropostaCents: porCnpj.totalDaPropostaCents,
            principalSemCobranca: porCnpj.partes.some((p) => p.isPrimary && !p.pays),
            linhas: porCnpj.partes
              .map((p, i) => ({ p, sugeridoCents: porCnpj.sugeridos[i] ?? 0 }))
              .filter(({ p }) => p.pays)
              .map(({ p, sugeridoCents }) => {
                const pago = porCnpj.pagamentos.find((x) => x.leadDocumentId === p.leadDocumentId);
                return {
                  parte: p.leadDocumentId ?? "principal",
                  isPrimary: p.isPrimary,
                  docNumber: p.docNumber,
                  nickname: p.nickname,
                  holders: p.holders,
                  dependents: p.dependents,
                  sugeridoCents,
                  pago: pago
                    ? {
                        valorCents: pago.amountCents,
                        pagoEm: pago.paidAt,
                        forma: pago.method,
                        registradoPor: nome(pago.paidBy),
                        cobranca: pago.billingId
                          ? (situacaoDaCobranca.get(pago.billingId) ?? null)
                          : null,
                      }
                    : null,
                };
              }),
          }
        : null,
  };

  // 09/11/2026: o que pedir à empresa pelo WhatsApp — a régua da proposta e
  // do contrato, mais os campos que só o contrato usa.
  const pendencias = pendenciasDoPedido({
    ...dadosDaProposta,
    responsibleRole: qual?.responsible_role ?? null,
    address: qual?.address ?? null,
    responsibleRg: qual?.responsible_rg ?? null,
    responsibleNationality: qual?.responsible_nationality ?? null,
    dueDay: qual?.due_day ?? null,
  });
  const pedidoDeInformacoes = {
    perguntas: pendencias.daEmpresa,
    nossas: pendencias.nossas,
    telefone: qual?.responsible_phone || lead.contact_phone,
    mensagem: mensagemDoPedido({
      contato: qual?.responsible_name || lead.contact_name,
      empresa: qual?.legal_name || lead.company_name,
      consultor: nome(lead.consultant_id),
      perguntas: pendencias.daEmpresa,
    }),
  };

  // A MESMA forma que o cartão do quadro usa (`LeadView`): é o que deixa a
  // ficha reusar as peças dele (editar dados, registrar tentativa, marcar
  // reunião) em vez de ter cópias.
  const leadView: LeadView = {
    id: lead.id,
    companyName: lead.company_name,
    cnpj: lead.cnpj,
    contactName: lead.contact_name,
    contactPhone: lead.contact_phone,
    stage: lead.stage,
    consultantId: lead.consultant_id,
    consultantName: nome(lead.consultant_id),
    lostReason: lead.lost_reason,
    companyId: lead.company_id,
    estimatedValueCents: lead.estimated_value_cents,
    // OC-00011: a mesma conta do documento da proposta.
    valorDaPropostaCents: valorDaPropostaGravada(
      qual,
      (faixasRows ?? []).map((f) => ({ minQuantity: f.min_quantity, priceCents: f.price_cents }))
    ),
    nextActionAt: lead.next_action_at,
    nextActionNote: lead.next_action_note,
    notes: lead.notes,
    captureChannel: lead.capture_channel,
    referralName: lead.referral_name,
    referralContact: lead.referral_contact,
    tempoNaFase: tempoNaFaseAtual(fases, agora),
    // A janela de edição não mostra o selo nem a barra (são do cartão).
    ganhoEm: medidaDoLead?.ganhoEm ?? null,
    implantacao: null,
    activities: (actRows ?? []).map((a) => ({
      id: a.id,
      kind: a.kind,
      note: a.note,
      createdAt: a.created_at,
      authorName: nome(a.author_id),
    })),
    contactAttempts: (attemptRows ?? []).map((a) => ({
      id: a.id,
      channel: a.channel,
      outcome: a.outcome,
      note: a.note,
      attemptedAt: a.attempted_at,
      authorName: nome(a.author_id),
    })),
    meetings: (meetingRows ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      mode: m.mode,
      location: m.location,
      startsAt: m.starts_at,
      endsAt: m.ends_at,
      status: m.status,
      statusNote: m.status_note,
    })),
  };

  const eventos = linhaDoTempo(
    {
      fases,
      tentativas: leadView.contactAttempts,
      reunioes: leadView.meetings,
      envios,
      notas: leadView.activities,
      contratoAssinadoEm: lead.contract_signed_at,
      implantacaoPagaEm: lead.implantation_paid_at,
      conferidoEm: review?.confirmed_at ?? null,
      conferidoPor: nome(review?.confirmed_by ?? null),
    },
    agora
  );

  const proximo = proximoPasso({
    stage: lead.stage,
    motivoDaPerda: lead.lost_reason,
    temLevantamento: view.temLevantamento,
    // A mesma conta do selo da aba Proposta (`situacaoDasEtapas`).
    faltaProposta: new Set([
      ...faltaParaProposta(dadosDaProposta),
      ...faltaParaContrato(dadosDaProposta),
    ]).size,
    propostaEnviada: envios.some((e) => moveParaFollowUp(e.items)),
    contratoAssinado: Boolean(lead.contract_signed_at),
    implantacaoPaga: Boolean(lead.implantation_paid_at),
    conferido: Boolean(review),
    empresaCriada: Boolean(lead.company_id),
    passosFeitos: progresso.concluidos,
    passosTotal: progresso.total,
    tentativasDeContato: leadView.contactAttempts.length,
    proximaReuniao: proximaReuniao(leadView.meetings, agora),
  });

  // A próxima ação é comparada com HOJE em dias de calendário de Brasília —
  // no servidor, que é onde o fuso está resolvido (`@/lib/dates`).
  const acao = proximaAcao(
    lead.next_action_at ? isoDateIn(new Date(lead.next_action_at)) : null,
    todayInBrazil()
  );

  // A ficha ficou larga em `xl` por causa das três colunas da Proposta. As
  // demais abas são formulário de coluna única: sem esta trava elas virariam
  // linhas de 1200px, que ninguém lê com conforto.
  const LARGURA_DE_LEITURA = "max-w-4xl";

  const abas: AbaDaFicha[] = [
    {
      id: "levantamento",
      situacao: situacao.levantamento,
      agora: aberta === "levantamento",
      painel: (
        <div className={LARGURA_DE_LEITURA}>
          {/* 1041: o levantamento mora na mesma linha da proposta, e trava junto. */}
          <fieldset
            disabled={propostaTravada(situacaoDaPropostaAgora)}
            className="min-w-0 disabled:opacity-80"
          >
            <FichaDoLead leadId={lead.id} qualificacao={view} />
          </fieldset>
        </div>
      ),
    },
    {
      id: "proposta",
      situacao: situacao.proposta,
      agora: aberta === "proposta",
      painel: (
        <FichaDaProposta
          leadId={lead.id}
          cnpj={lead.cnpj}
          qualificacao={view}
          prazoPadraoDaRede={propostaDaRede?.valid_days ?? 15}
          blocos={(propostaDaEmpresa ?? propostaDaRede)?.sections ?? []}
          textoPersonalizado={Boolean(propostaDaEmpresa)}
          semMigracao={semMigracao || semBeneficios || semCondicoes || semUnidades}
          procedimentos={procs ?? []}
          grupos={grupos}
          beneficios={
            // Proposta que ainda não tem benefício nenhum COMEÇA com o padrão
            // da rede, já preenchido para conferir e salvar. Depois do
            // primeiro salvar, quem manda é a proposta — inclusive quando ela
            // ficou vazia de propósito.
            (beneficiosRows ?? []).length > 0
              ? (beneficiosRows ?? []).map(paraBeneficio)
              : daRedeComoGrupo
          }
          beneficiosVieramDaRede={(beneficiosRows ?? []).length === 0 && daRedeComoGrupo.length > 0}
          beneficiosDaRede={daRedeComoGrupo}
          podeCriarGrupo={isProgramManager(session)}
          vantagens={vantagens}
          vantagensDaProposta={vantagensDaProposta}
          pagamentoESocial={{
            metodos:
              qual?.treatment_payment_methods == null
                ? null
                : qual.treatment_payment_methods.filter((m): m is PaymentMethod =>
                    (PAYMENT_METHODS as readonly string[]).includes(m)
                  ),
            parcelas: qual?.treatment_max_installments ?? null,
            participa: qual?.social_participates ?? null,
            metas: lerMetas(qual?.social_goals),
          }}
          condicoes={condicoes}
          precoPadrao={precoPadrao}
          pedidoDeInformacoes={pedidoDeInformacoes}
          travada={propostaTravada(situacaoDaPropostaAgora)}
          fidelidade={
            // Sem a coluna (migração 1037 pendente) ou sem levantamento, o
            // bloco não aparece — e salvar não grava onde não existe.
            qual && "min_term_months" in qual
              ? {
                  meses: qual.min_term_months ?? null,
                  multaCents: qual.early_exit_fee_cents ?? null,
                }
              : null
          }
          mostrarPadrao={
            // Sem a coluna (migração 1036 pendente) ou sem levantamento, a
            // caixa não aparece — e salvar não tenta gravar onde não existe.
            qual && typeof qual.show_standard_comparison === "boolean"
              ? qual.show_standard_comparison
              : null
          }
          unidades={unidadesRows ?? []}
          unidadePrincipal={qual?.main_clinic_id ?? null}
          cnpjsQuePagam={cnpjsQuePagam}
          unidadesDaParceria={(parceriaRows ?? []).map((c) => c.clinic_id)}
        />
      ),
    },
    {
      id: "apresentacao",
      situacao: situacao.apresentacao,
      agora: aberta === "apresentacao",
      painel: (
        <div className={LARGURA_DE_LEITURA}>
      {template ? (
        <ApresentacaoEditor
          leadId={lead.id}
          title={template.title}
          subtitle={template.subtitle}
          blocos={template.sections}
          personalizada={Boolean(daEmpresa)}
        />
      ) : (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          Ainda não há modelo de apresentação cadastrado para a rede. Peça ao
          Admin Master para criar um em Risarte Empresarial → Configurações.
        </p>
      )}
        </div>
      ),
    },
    {
      id: "envio",
      situacao: situacao.envio,
      agora: aberta === "envio",
      painel: (
        <div className={LARGURA_DE_LEITURA}>
        <EnvioESelos
          leadId={lead.id}
          empresa={lead.company_name}
          contato={lead.contact_name}
          telefone={lead.contact_phone}
          consultor={
            lead.consultant_id ? nomePorId.get(lead.consultant_id) ?? null : null
          }
          envios={envios}
          contractSignedAt={lead.contract_signed_at}
          implantationPaidAt={lead.implantation_paid_at}
          pagamento={pagamentoDaImplantacao}
          hoje={todayInBrazil()}
          assinatura={
            <AssinaturasDaEmpresa
              companyId={lead.company_id}
              leadId={lead.id}
              origin={{ type: "commercial_lead", id: lead.id }}
              titulo="Contrato por assinatura digital"
            />
          }
        />
        </div>
      ),
    },
    {
      id: "fechamento",
      situacao: situacao.fechamento,
      agora: aberta === "fechamento",
      painel: (
        <div className={LARGURA_DE_LEITURA}>
        <FechamentoEImplantacao
          leadId={lead.id}
          stage={lead.stage}
          companyId={lead.company_id}
          contractSignedAt={lead.contract_signed_at}
          implantationPaidAt={lead.implantation_paid_at}
          lostReason={lead.lost_reason}
          medidas={medidas}
          conferencia={
            review
              ? {
                  confirmedAt: review.confirmed_at,
                  confirmedByName: review.confirmed_by
                    ? nomePorId.get(review.confirmed_by) ?? null
                    : null,
                  everythingOk: review.everything_ok,
                  considerations: review.considerations,
                  specialAgreements: review.special_agreements,
                }
              : null
          }
          passos={passos}
        />
        </div>
      ),
    },
    {
      id: "historico",
      situacao: situacaoDoHistorico(eventos.length),
      agora: false,
      painel: (
        <>
          {naoLidoDoHistorico.length > 0 && (
            <p className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              Não foi possível ler {naoLidoDoHistorico.join(", ")} desta
              empresa agora. O que aparece abaixo está incompleto — recarregue
              a página antes de concluir que não há registro.
            </p>
          )}
          <HistoricoDaEmpresa lead={leadView} eventos={eventos} />
        </>
      ),
    },
  ];

  return (
    // ⚠️ LARGA SÓ A PARTIR DE `xl`, e por um motivo só: a aba Proposta tem
    // TRÊS colunas (trilha, trabalho, simulação). Em `max-w-4xl` elas dividiam
    // 896px e tudo ficava amontoado — o dono mandou a foto. As outras abas são
    // formulário de coluna única e se seguram sozinhas em `max-w-4xl`
    // (`LARGURA_DE_LEITURA`): linha comprida demais é ruim de ler.
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 xl:max-w-7xl">
      <CabecalhoDeModulo
        /* A FASE DE VERDADE, das nove que existem. Estava escrito "fase 4" na
           mão, e uma empresa em Captação mostrava o mesmo que uma em
           Implantação (OC-00083). */
        chapeu={`Funil comercial · ${LEAD_STAGE_LABELS[lead.stage]}`}
        icone={ClipboardList}
        titulo={lead.company_name}
        /* O QUE ESTA FASE QUER DIZER — era uma frase de ajuda igual para
           todas as empresas, e não dizia nada sobre aquela. */
        descricao={FASE_SIGNIFICA[lead.stage]}
        voltar={{ href: "/empresarial/funil", rotulo: "Funil" }}
      />

      <ResumoDaEmpresa lead={leadView} acao={acao} />

      {lead.company_id && (
        <AtalhosDaEmpresa companyId={lead.company_id} stage={lead.stage} />
      )}

      <AvisoDaProposta
        leadId={lead.id}
        situacao={situacaoDaPropostaAgora}
        podeDestravar={isProgramManager(session)}
        temEmpresa={Boolean(lead.company_id)}
      />

      {/* As abas montam os formulários todos de uma vez e escondem os
          inativos — aninhar <form> dentro de <form> não funciona, e
          desmontar apagaria o que ainda não foi salvo. */}
      <AbasDaFicha abas={abas} inicial={aberta} proximo={proximo} />
    </div>
  );
}

/**
 * ASA5 (4023, decisão 8): se a rede cobra o Empresarial pelo Asaas e, havendo a
 * cobrança da implantação do lead, a fatura dela no Asaas (a conta da RisLife).
 */
async function asaasDaImplantacao(
  companyId: string | null,
  billingId: string | null
): Promise<{ asaasLigado: boolean; faturaAsaas: string | null; situacaoAsaas: string | null }> {
  const supabase = await createClient();
  const { data: cfg, error } = await supabase.rpc("corporate_settings_read");
  const asaasLigado = !error && Boolean((cfg as { ligado?: boolean } | null)?.ligado);
  if (!companyId || !billingId) return { asaasLigado, faturaAsaas: null, situacaoAsaas: null };
  const { data } = await supabase.rpc("corporate_billing_charges", { p_company_id: companyId });
  const c = ((data ?? []) as { billing_id: string; invoice_url: string | null; status: string }[]).find((x) => x.billing_id === billingId);
  return { asaasLigado, faturaAsaas: c?.invoice_url ?? null, situacaoAsaas: c?.status ?? null };
}
