import {
  mensalidadeNaTela,
  minimoDeTitularesNaTela,
} from "@/lib/empresarial/mensalidade-na-tela";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fullAccessClinicIds, getSessionContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { empresarialDb } from "@/lib/empresarial/db";
import {
  canViewEmpresarial,
  canWorkOnCompanies,
  isProgramFinance,
  isProgramManager,
  isRislifeConsultant, canManageEmployees } from "@/lib/empresarial/access";
import { VantagensDaEmpresa, type CompromissoView } from "./vantagens-da-empresa";
import type { Vantagem } from "@/lib/empresarial/vantagens";
import {
  ColaboradoresTab,
  type DependentView,
  type EmployeeView,
} from "./titulares-tab";
import { LimiteDeTitulares, type TermoDeInclusao } from "./limite-de-titulares";
import { MonthlySimulator, RemoveOverrideButton } from "./simulator";
import { AcordoDeCobranca, type AcordoView } from "./acordo-de-cobranca";
import {
  loadBenefits,
  loadPricing,
  loadProcedures,
  loadSplit,
} from "../configuracoes/data";
import { SplitRulesForm } from "../configuracoes/pricing-forms";
import { BenefitsEditor, type BenefitView } from "../configuracoes/benefits-editor";
import { SocialTab, type SocialView } from "./social-tab";
import {
  conquistasDasMetas,
  lerMetas,
  painelDasMetas,
} from "@/lib/empresarial/riso-social";
import type { PaymentModel } from "@/lib/empresarial/constants";
import { BillingTab, type BillingView } from "./billing-tab";
import { cobrancasDoAsaasDaEmpresa, type CobrancaDoAsaasNaTela } from "@/lib/asaas/empresarial";
import { ContratosTab, type ContractView } from "./contratos-tab";
import { RegrasCombinadas } from "./regras-combinadas";
import { AssinaturasDaEmpresa } from "@/app/(app)/assinaturas/assinaturas-da-empresa";
import {
  DocumentosTab,
  type CompanyDocumentView,
  type CompanyFileView,
} from "./documentos-tab";
import type { EmployeeFileView } from "./employee-files-dialog";
import {
  COMPANY_CATEGORY_LABELS,
  type BillingModel,
  type CompanyCategory,
  type DocType,
} from "@/lib/empresarial/documents";
import { carregarFaixasDaEmpresa } from "@/lib/empresarial/faixas-da-empresa";
import {
  computeMonthlyCents,
  DEFAULT_ADHESION_PRICING,
  ADHESION_PRICING_COLUMNS,
  escolherPricing,
  pricingFromRow,
  type AdhesionPricing,
  type AdhesionPricingRow,
  type SplitRules,
} from "@/lib/empresarial/pricing";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCnpj } from "@/lib/masks";
import { formatBRL } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { CabecalhoDeModulo, BOTAO_NO_CABECALHO } from "@/components/cabecalho-modulo";
import {
  COMPANY_STATUS_LABELS,
  PAYMENT_MODEL_LABELS,
  PAYMENT_METHOD_LABELS,
  type CompanyStatus,
  type DependentPlan,
  type PaymentMethod,
} from "@/lib/empresarial/constants";
import type { Company } from "@/lib/empresarial/types";
import { CompanyFormDialog } from "../company-form-dialog";
import { formatIsoDateBr, isoDateIn, todayInBrazil } from "@/lib/dates";

export const metadata: Metadata = { title: "Empresa · Risarte Empresarial" };

/**
 * A COR DA SITUAÇÃO NO CABEÇALHO COLORIDO.
 *
 * ⚠️ O selo comum não serve aqui. Ele é desenhado para fundo claro, e sobre o
 * bordô do Empresarial as cores de estado (verde, vermelho) perdem contraste e
 * ainda brigam com a marca. A saída é separar os papéis: o **ponto** carrega o
 * significado — verde é ativo, vermelho é suspenso — e o **rótulo** usa a cor
 * do próprio cabeçalho, então se lê sempre.
 *
 * Os tons são as versões claras das cores de situação, as mesmas que o modo
 * escuro já usa: sobre o bordô elas dão 3,8:1 ou mais, acima do mínimo de 3:1
 * que um elemento gráfico pede.
 */
const PONTO_DA_SITUACAO: Record<CompanyStatus, string> = {
  ACTIVE: "#4bbd8b",
  SUSPENDED: "#ef6b63",
  TERMINATED: "#c9c9c4",
};

const TABS = [
  { key: "geral", label: "Dados Gerais" },
  // Pedido do dono (18/11/2026): tudo o que foi combinado, num lugar só.
  { key: "regras", label: "Regras combinadas" },
  { key: "documentos", label: "Documentos" },
  { key: "colaboradores", label: "Titulares" },
  { key: "plano", label: "Plano & Benefícios" },
  { key: "financeiro", label: "Financeiro" },
  { key: "social", label: "Riso+ Social" },
  { key: "contratos", label: "Contratos" },
] as const;

type CompanyRow = {
  id: string;
  cnpj: string;
  legal_name: string;
  trade_name: string | null;
  state_registration: string | null;
  address: Company["address"];
  employee_count: number | null;
  status: CompanyStatus;
  payment_model: Company["paymentModel"];
  company_subsidy_type: "PERCENT" | "AMOUNT" | null;
  company_subsidy_value: number | null;
  due_day: number;
  assigned_consultant_id: string | null;
  payment_methods: PaymentMethod[];
  default_max_installments: number;
  contract_started_at: string | null;
  grace_period_days: number;
  employee_grace_period_days: number;
  notes: string | null;
  special_agreements: string | null;
  created_at: string;
  category: CompanyCategory;
  billing_model: BillingModel;
  responsible_name: string | null;
  responsible_role: string | null;
  responsible_cpf: string | null;
  responsible_email: string | null;
  responsible_phone: string | null;
};

function toCompany(r: CompanyRow): Company {
  return {
    id: r.id,
    cnpj: r.cnpj,
    legalName: r.legal_name,
    tradeName: r.trade_name,
    stateRegistration: r.state_registration,
    address: r.address,
    employeeCount: r.employee_count,
    status: r.status,
    paymentModel: r.payment_model,
    companySubsidyType: r.company_subsidy_type,
    companySubsidyValue: r.company_subsidy_value,
    dueDay: r.due_day,
    assignedConsultantId: r.assigned_consultant_id,
    paymentMethods: r.payment_methods ?? [],
    defaultMaxInstallments: r.default_max_installments,
    contractStartedAt: r.contract_started_at,
    gracePeriodDays: r.grace_period_days,
    employeeGracePeriodDays: r.employee_grace_period_days,
    notes: r.notes,
    specialAgreements: r.special_agreements,
    createdAt: r.created_at,
    category: r.category,
    billingModel: r.billing_model,
    responsibleName: r.responsible_name,
    responsibleRole: r.responsible_role,
    responsibleCpf: r.responsible_cpf,
    responsibleEmail: r.responsible_email,
    responsiblePhone: r.responsible_phone,
  };
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="text-sm">{value ?? "—"}</p>
    </div>
  );
}

/** 1033: as vantagens combinadas com a empresa e o catálogo da rede. */
async function carregarCompromissos(
  db: Awaited<ReturnType<typeof empresarialDb>>,
  companyId: string
): Promise<{ compromissos: CompromissoView[]; catalogoDeVantagens: Vantagem[] }> {
  const [{ data: linhas, error: e1 }, { data: catalogo, error: e2 }] = await Promise.all([
    db
      .from("company_perks")
      .select("id, name, detail, status, status_note, status_changed_at")
      .eq("company_id", companyId)
      .order("sort_order")
      .returns<
        {
          id: string;
          name: string;
          detail: string | null;
          status: CompromissoView["status"];
          status_note: string | null;
          status_changed_at: string | null;
        }[]
      >(),
    db
      .from("perks")
      .select("id, name, description, is_active")
      .order("name")
      .returns<{ id: string; name: string; description: string | null; is_active: boolean }[]>(),
  ]);
  if (e1) console.error("vantagens da empresa:", e1.message);
  if (e2) console.error("catálogo de vantagens:", e2.message);
  return {
    compromissos: (linhas ?? []).map((l) => ({
      id: l.id,
      name: l.name,
      detail: l.detail,
      status: l.status,
      statusNote: l.status_note,
      statusChangedAt: l.status_changed_at,
    })),
    catalogoDeVantagens: (catalogo ?? []).map((v) => ({
      id: v.id,
      name: v.name,
      description: v.description,
      isActive: v.is_active,
    })),
  };
}

export default async function CompanyDetailPage(props: {
  params: Promise<{ companyId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getSessionContext();
  if (!canViewEmpresarial(session)) redirect("/");
  // Gestor (a rede toda) × quem cuida desta empresa (também o Consultor
  // RisLife responsável — a RLS só mostra a ele as dele, 1039).
  const canManage = isProgramManager(session);
  const canEdit = canWorkOnCompanies(session);
  // OC-00105: cobrar é do financeiro do programa (gestor OU Financeiro da
  // Franqueadora) — mais largo que gerir a empresa.
  const podeCobrar = isProgramFinance(session);

  const { companyId } = await props.params;
  const searchParams = await props.searchParams;
  const abaParam = typeof searchParams.aba === "string" ? searchParams.aba : "geral";
  const aba = TABS.some((t) => t.key === abaParam) ? abaParam : "geral";

  const db = await empresarialDb();
  const { data: row } = await db
    .from("companies")
    .select(
      "id, cnpj, legal_name, trade_name, state_registration, address, employee_count, status, payment_model, company_subsidy_type, company_subsidy_value, due_day, assigned_consultant_id, payment_methods, default_max_installments, contract_started_at, grace_period_days, employee_grace_period_days, notes, special_agreements, created_at, category, billing_model, responsible_name, responsible_role, responsible_cpf, responsible_email, responsible_phone, implantation_includes_dependents"
    )
    .eq("id", companyId)
    .maybeSingle<CompanyRow & { implantation_includes_dependents: boolean | null }>();
  if (!row) notFound();
  const company = toCompany(row);

  // OC-00090: O CONTRATADO É O MÍNIMO DA MENSALIDADE. Lido uma vez, para todas
  // as abas: entra na conta que a tela mostra (igual ao boleto) e no alerta de
  // "faltam cadastros", que fica no alto da ficha até a empresa mandar os
  // dados. Tolerante: se não der para ler, não há alerta e a conta mostra os
  // cadastrados — quem cobra lê do jeito rigoroso.
  const [minimoDaMensalidade, contagemDeAtivos] = await Promise.all([
    minimoDeTitularesNaTela(db, companyId),
    db
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "ACTIVE"),
  ]);
  const cadastradosAtivos =
    contagemDeAtivos.error || typeof contagemDeAtivos.count !== "number"
      ? null
      : contagemDeAtivos.count;
  // Só para quem gere o programa: a unidade enxerga apenas os titulares DELA
  // (RLS), então a contagem dela seria menor que a real e o alerta acusaria
  // cadastro que existe. E é o gestor quem cobra a empresa.
  const cadastrosPendentes =
    podeCobrar &&
    minimoDaMensalidade != null &&
    cadastradosAtivos != null &&
    cadastradosAtivos < minimoDaMensalidade
      ? {
          cadastrados: cadastradosAtivos,
          contratados: minimoDaMensalidade,
          faltam: minimoDaMensalidade - cadastradosAtivos,
        }
      : null;

  let consultantName: string | null = null;
  if (row.assigned_consultant_id) {
    const supabase = await createClient();
    const { data: prof } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", row.assigned_consultant_id)
      .maybeSingle();
    consultantName = prof?.full_name || prof?.email || null;
  }

  const addr = company.address;
  const addrText = addr
    ? [
        [addr.street, addr.number].filter(Boolean).join(", "),
        addr.complement,
        addr.neighborhood,
        [addr.city, addr.state].filter(Boolean).join(" - "),
        addr.zipCode,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  const subsidyText =
    company.paymentModel === "COMPANY_PARTIAL" && company.companySubsidyValue
      ? company.companySubsidyType === "PERCENT"
        ? `${company.companySubsidyValue}%`
        : formatBRL(company.companySubsidyValue)
      : null;

  // Aba Titulares: carrega titulares + dependentes + unidades do seletor.
  const allRoles = Object.values(session.rolesByClinic).flat();
  // 1048: "Cadastrar titulares e dependentes" vem da matriz.
  const canManageEmp = canManageEmployees(session);
  // Extrato de benefícios tem dado clínico por pessoa (sessões/pilar): só gestão.
  // O Consultor RisLife abre a MESMA rota e vê o resumo do uso, sem dado
  // clínico (a página decide; o banco só responde para as empresas dele, 1039).
  const canViewBenefitsReport =
    isRislifeConsultant(session) ||
    session.isAdminMaster ||
    allRoles.some((r) =>
      [
        "franchisor_staff",
        "unit_manager",
        "franchisee",
        "clinical_coordinator",
      ].includes(r)
    );
  let employees: EmployeeView[] = [];
  let units: { id: string; name: string }[] = [];
  let companyDocuments: { id: string; label: string }[] = [];
  let employeeFiles: EmployeeFileView[] = [];
  // I4 (1020): a quantidade contratada, o limite efetivo e os termos.
  let contratadoDeTitulares: number | null = null;
  let limiteDeTitulares: number | null = null;
  let titularesAtivos = 0;
  let termosDeInclusao: TermoDeInclusao[] = [];
  // I4 / 1021: o teto de DEPENDENTES, que a 1020 gravava e ninguém conferia.
  let contratadoDeDependentes: number | null = null;
  let limiteDeDependentes: number | null = null;
  let dependentesAtivos = 0;

  if (aba === "colaboradores") {
    // I4 (1020): quem decide o limite é o banco — a mesma resposta precisa
    // valer para esta tela, para o cadastro e para a importação de planilha.
    const [
      { data: limiteRpc },
      { data: contratoRow },
      { data: termosRows },
      { data: limiteDepRpc },
      { data: depsAtivosRpc },
    ] = await Promise.all([
        db.rpc("limite_de_titulares", { p_company_id: companyId }),
        db
          .from("companies")
          .select("contracted_holders, contracted_dependents")
          .eq("id", companyId)
          .maybeSingle<{
            contracted_holders: number | null;
            contracted_dependents: number | null;
          }>(),
        db
          .from("company_inclusion_terms")
          .select(
            "id, code, holders, dependents, monthly_delta_cents, implantation_cents, status, accepted_at, created_at, base_holders"
          )
          .eq("company_id", companyId)
          .order("created_at", { ascending: false })
          .returns<
            {
              id: string;
              code: string;
              holders: number;
              dependents: number;
              monthly_delta_cents: number;
              implantation_cents: number;
              status: "RASCUNHO" | "ACEITO" | "CANCELADO";
              accepted_at: string | null;
              created_at: string;
              base_holders: number | null;
            }[]
          >(),
        db.rpc("limite_de_dependentes", { p_company_id: companyId }),
        db.rpc("dependentes_ativos", { p_company_id: companyId }),
      ]);
    contratadoDeTitulares = contratoRow?.contracted_holders ?? null;
    limiteDeTitulares =
      typeof limiteRpc === "number" ? limiteRpc : (limiteRpc?.[0] ?? null);
    contratadoDeDependentes = contratoRow?.contracted_dependents ?? null;
    limiteDeDependentes =
      typeof limiteDepRpc === "number" ? limiteDepRpc : (limiteDepRpc?.[0] ?? null);
    dependentesAtivos =
      typeof depsAtivosRpc === "number" ? depsAtivosRpc : (depsAtivosRpc?.[0] ?? 0);
    termosDeInclusao = (termosRows ?? []).map((t) => ({
      id: t.id,
      code: t.code,
      holders: t.holders,
      dependents: t.dependents,
      monthlyDeltaCents: t.monthly_delta_cents,
      implantationCents: t.implantation_cents,
      pelaTabela: t.base_holders != null,
      status: t.status,
      acceptedAt: t.accepted_at,
      createdAt: t.created_at,
    }));

    type EmpRow = {
      id: string;
      cpf: string;
      full_name: string;
      phone: string;
      email: string | null;
      status: "ACTIVE" | "INACTIVE";
      registration_stage: "PRE_REGISTERED" | "COMPLETED";
      dependent_plan: string;
      client_id: string | null;
      company_document_id: string | null;
      dependents_payer: string | null;
      dependents_payer_name: string | null;
      dependents_payer_document: string | null;
      dependents_payer_email: string | null;
      dependents_payer_phone: string | null;
      dependents_suspended_at: string | null;
      dependents: {
        id: string;
        cpf: string;
        full_name: string | null;
        phone: string | null;
        relationship: DependentView["relationship"];
        status: "ACTIVE" | "INACTIVE";
        client_id: string | null;
      }[];
    };
    const supabase = await createClient();
    const [{ data: empRows }, { data: unitRows }, { data: docRows }, { data: fileRows }] =
      await Promise.all([
        db
          .from("employees")
          .select(
            "id, cpf, full_name, phone, email, status, registration_stage, dependent_plan, client_id, company_document_id, dependents_payer, dependents_payer_name, dependents_payer_document, dependents_payer_email, dependents_payer_phone, dependents_suspended_at, dependents ( id, cpf, full_name, phone, relationship, status, client_id )"
          )
          .eq("company_id", companyId)
          .order("full_name")
          .returns<EmpRow[]>(),
        supabase
          .from("clinics")
          .select("id, name")
          .eq("type", "franchise_unit")
          .eq("is_active", true)
          .order("name"),
        db
          .from("company_documents")
          .select("id, doc_type, doc_formatted, nickname, is_primary")
          .eq("company_id", companyId)
          .order("is_primary", { ascending: false })
          .returns<
            {
              id: string;
              doc_type: DocType;
              doc_formatted: string;
              nickname: string | null;
              is_primary: boolean;
            }[]
          >(),
        db
          .from("employee_files")
          .select(
            "id, employee_id, dependent_id, file_type, file_name, storage_path, created_at, employees!inner ( company_id )"
          )
          .eq("employees.company_id", companyId)
          .order("created_at", { ascending: false })
          .returns<
            {
              id: string;
              employee_id: string;
              dependent_id: string | null;
              file_type: string;
              file_name: string;
              storage_path: string;
              created_at: string;
            }[]
          >(),
      ]);

    companyDocuments = (docRows ?? []).map((d) => ({
      id: d.id,
      label: `${d.nickname ? `${d.nickname} — ` : ""}${d.doc_type} ${d.doc_formatted}${d.is_primary ? " ★" : ""}`,
    }));
    employeeFiles = (fileRows ?? []).map((f) => ({
      id: f.id,
      employeeId: f.employee_id,
      dependentId: f.dependent_id,
      fileType: f.file_type,
      fileName: f.file_name,
      storagePath: f.storage_path,
      createdAt: f.created_at,
    }));
    // Só ATIVO conta para o limite: quem saiu não ocupa vaga.
    titularesAtivos = (empRows ?? []).filter((e) => e.status === "ACTIVE").length;
    employees = (empRows ?? []).map((e) => ({
      id: e.id,
      cpf: e.cpf,
      fullName: e.full_name,
      phone: e.phone,
      email: e.email,
      status: e.status,
      registrationStage: e.registration_stage,
      dependentPlan: e.dependent_plan,
      clientId: e.client_id,
      companyDocumentId: e.company_document_id,
      dependentsPayer: (e.dependents_payer ?? "EMPRESA") as EmployeeView["dependentsPayer"],
      dependentsPayerName: e.dependents_payer_name,
      dependentsPayerDocument: e.dependents_payer_document,
      dependentsPayerEmail: e.dependents_payer_email,
      dependentsPayerPhone: e.dependents_payer_phone,
      dependentsSuspended: Boolean(e.dependents_suspended_at),
      dependents: (e.dependents ?? []).map((d) => ({
        id: d.id,
        cpf: d.cpf,
        fullName: d.full_name,
        phone: d.phone,
        relationship: d.relationship,
        status: d.status,
        clientId: d.client_id,
      })),
    }));
    units = unitRows ?? [];
    const privileged =
      session.isAdminMaster ||
      isProgramManager(session) ||
      allRoles.includes("sdr");
    if (!privileged) {
      const scope = await fullAccessClinicIds();
      units = units.filter((u) => scope.includes(u.id));
    }
  }

  // Aba Plano & Benefícios: preços/split/benefícios efetivos + mensalidade.
  let plano: {
    effectivePricing: AdhesionPricing;
    hasPricingOverride: boolean;
    effectiveSplit: SplitRules;
    hasSplitOverride: boolean;
    benefits: BenefitView[];
    procedures: { id: string; name: string; priceCents: number | null; specialty: string | null }[];
    monthly: ReturnType<typeof computeMonthlyCents>;
    /** AP18: o que a empresa paga de verdade (fixo + termos, ou por titular). */
    mensalidade: Awaited<ReturnType<typeof mensalidadeNaTela>>;
    /** 1033: as outras vantagens combinadas (compromissos) e o catálogo. */
    compromissos: CompromissoView[];
    catalogoDeVantagens: Vantagem[];
  } | null = null;
  if (aba === "plano") {
    const procedures = await loadProcedures();
    const procNames = new Map(procedures.map((p) => [p.id, p.name]));
    const [comp, net, compSplit, netSplit, benefits, empRes] = await Promise.all([
      loadPricing(db, companyId),
      loadPricing(db, null),
      loadSplit(db, companyId),
      loadSplit(db, null),
      loadBenefits(db, companyId, procNames),
      db
        .from("employees")
        .select("dependent_plan, status, dependents ( status )")
        .eq("company_id", companyId)
        .eq("status", "ACTIVE"),
    ]);
    const effectivePricing = comp.hasOverride ? comp.pricing : net.pricing;
    const effectiveSplit = compSplit.hasOverride ? compSplit.split : netSplit.split;
    const empList = (empRes.data ?? []) as {
      dependent_plan: string;
      status: "ACTIVE" | "INACTIVE";
      dependents: { status: string }[];
    }[];
    const monthly = computeMonthlyCents(
      effectivePricing,
      empList.map((e) => ({
        status: e.status,
        dependentPlan: e.dependent_plan as DependentPlan,
        activeDependentCount: (e.dependents ?? []).filter(
          (d) => d.status === "ACTIVE"
        ).length,
      })),
      await carregarFaixasDaEmpresa(db, companyId),
      minimoDaMensalidade
    );
    plano = {
      effectivePricing,
      hasPricingOverride: comp.hasOverride,
      effectiveSplit,
      hasSplitOverride: compSplit.hasOverride,
      benefits,
      procedures,
      monthly,
      mensalidade: await mensalidadeNaTela(db, companyId, monthly.totalCents),
      ...(await carregarCompromissos(db, companyId)),
    };
  }

  // Dados Gerais: resumo do programa nesta empresa (pessoas, mensalidade, economia).
  let resumo: {
    holders: number;
    dependents: number;
    total: number;
    monthlyCents: number;
    savedCents: number;
  } | null = null;
  // AP19: o acordo de cobrança (base, fixo, contratado, excedente). Nulo = não
  // deu para ler — o cartão não oferece editar às cegas.
  let acordo: AcordoView | null = null;
  if (aba === "geral") {
    const [{ data: pricingRows }, { data: emps }, { data: deps }, { data: usage }] =
      await Promise.all([
        db
          .from("adhesion_pricing")
          .select(ADHESION_PRICING_COLUMNS)
          .or(`company_id.eq.${companyId},company_id.is.null`)
          .returns<AdhesionPricingRow[]>(),
        db
          .from("employees")
          .select("id, dependent_plan, status")
          .eq("company_id", companyId)
          .eq("status", "ACTIVE")
          .returns<
            { id: string; dependent_plan: DependentPlan; status: "ACTIVE" }[]
          >(),
        db
          .from("dependents")
          .select("employee_id, status, employees!inner ( company_id )")
          .eq("status", "ACTIVE")
          .eq("employees.company_id", companyId)
          .returns<{ employee_id: string; status: string }[]>(),
        db
          .from("benefit_usage")
          .select("amount_saved_cents")
          .eq("company_id", companyId)
          .returns<{ amount_saved_cents: number | null }[]>(),
      ]);

    const chosen = escolherPricing(pricingRows, companyId);
    const pricing: AdhesionPricing = chosen
      ? pricingFromRow(chosen)
      : DEFAULT_ADHESION_PRICING;

    const depCount = new Map<string, number>();
    for (const d of deps ?? [])
      depCount.set(d.employee_id, (depCount.get(d.employee_id) ?? 0) + 1);

    const monthly = computeMonthlyCents(
      pricing,
      (emps ?? []).map((e) => ({
        status: "ACTIVE" as const,
        dependentPlan: e.dependent_plan,
        activeDependentCount: depCount.get(e.id) ?? 0,
      })),
      await carregarFaixasDaEmpresa(db, companyId),
      minimoDaMensalidade
    );
    const holders = (emps ?? []).length;
    const dependentsCount = (deps ?? []).length;
    const mensalidadeGeral = await mensalidadeNaTela(db, companyId, monthly.totalCents);
    const { data: ac, error: erroDoAcordo } = await db
      .from("companies")
      .select(
        "billing_basis, fixed_monthly_cents, contracted_holders, contracted_dependents, excess_mode, excess_fixed_cents, excess_holder_fee_cents, excess_dependent_fee_cents"
      )
      .eq("id", companyId)
      .maybeSingle<{
        billing_basis: string | null;
        fixed_monthly_cents: number | null;
        contracted_holders: number | null;
        contracted_dependents: number | null;
        excess_mode: "NEW_FIXED" | "PER_ADHESION" | null;
        excess_fixed_cents: number | null;
        excess_holder_fee_cents: number | null;
        excess_dependent_fee_cents: number | null;
      }>();
    if (erroDoAcordo) console.error("acordo de cobrança:", erroDoAcordo.message);
    acordo = ac
      ? {
          base: ac.billing_basis === "FIXED_PER_COMPANY" ? "FIXED_PER_COMPANY" : "PER_EMPLOYEE",
          fixoCents: ac.fixed_monthly_cents,
          titularesContratados: ac.contracted_holders,
          dependentesContratados: ac.contracted_dependents,
          modoDoExcedente: ac.excess_mode,
          excedenteFixoCents: ac.excess_fixed_cents,
          excedenteTitularCents: ac.excess_holder_fee_cents,
          excedenteDependenteCents: ac.excess_dependent_fee_cents,
          termosCents: mensalidadeGeral.valorFixo?.termosCents ?? 0,
        }
      : null;
    resumo = {
      holders,
      dependents: dependentsCount,
      total: holders + dependentsCount,
      monthlyCents: mensalidadeGeral.totalCents,
      savedCents: (usage ?? []).reduce(
        (a, u) => a + (u.amount_saved_cents ?? 0),
        0
      ),
    };
  }

  // Aba Documentos: documentos da empresa (CNPJ/CPF/CAEPF/CNO/NIF) + arquivos.
  let docsTab: {
    documents: CompanyDocumentView[];
    files: CompanyFileView[];
  } | null = null;
  if (aba === "documentos") {
    const supabase = await createClient();
    const [{ data: docRows }, { data: fileRows }, { data: empDocCounts }] =
      await Promise.all([
        db
          .from("company_documents")
          .select(
            "id, doc_type, doc_number, doc_formatted, holder_cpf, is_primary, nickname"
          )
          .eq("company_id", companyId)
          .order("is_primary", { ascending: false })
          .order("created_at")
          .returns<
            {
              id: string;
              doc_type: DocType;
              doc_number: string;
              doc_formatted: string;
              holder_cpf: string | null;
              is_primary: boolean;
              nickname: string | null;
            }[]
          >(),
        db
          .from("company_files")
          .select("id, file_type, file_name, storage_path, created_at, uploaded_by")
          .eq("company_id", companyId)
          .order("created_at", { ascending: false })
          .returns<
            {
              id: string;
              file_type: string;
              file_name: string;
              storage_path: string;
              created_at: string;
              uploaded_by: string | null;
            }[]
          >(),
        db
          .from("employees")
          .select("company_document_id")
          .eq("company_id", companyId)
          .returns<{ company_document_id: string | null }[]>(),
      ]);

    const countByDoc = new Map<string, number>();
    for (const e of empDocCounts ?? []) {
      if (e.company_document_id) {
        countByDoc.set(
          e.company_document_id,
          (countByDoc.get(e.company_document_id) ?? 0) + 1
        );
      }
    }

    const uploaderIds = [
      ...new Set(
        (fileRows ?? [])
          .map((f) => f.uploaded_by)
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const uploaderName = new Map<string, string>();
    if (uploaderIds.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", uploaderIds);
      for (const p of profs ?? [])
        uploaderName.set(p.id, p.full_name || p.email || "—");
    }

    docsTab = {
      documents: (docRows ?? []).map((d) => ({
        id: d.id,
        docType: d.doc_type,
        docNumber: d.doc_number,
        docFormatted: d.doc_formatted,
        holderCpf: d.holder_cpf,
        isPrimary: d.is_primary,
        nickname: d.nickname,
        employeeCount: countByDoc.get(d.id) ?? 0,
      })),
      files: (fileRows ?? []).map((f) => ({
        id: f.id,
        fileType: f.file_type,
        fileName: f.file_name,
        storagePath: f.storage_path,
        createdAt: f.created_at,
        uploaderName: f.uploaded_by
          ? uploaderName.get(f.uploaded_by) ?? null
          : null,
      })),
    };
  }

  // Aba Riso+ Social (1034): participação, metas, o que cada meta conquistou,
  // as fichas liberadas e as indicações.
  let social: SocialView | null = null;
  if (aba === "social") {
    const [
      { data: emp },
      { count: ativos, error: eAtivos },
      { data: metricas, error: eMetricas },
      { data: tokenRows },
      { data: indRows },
      { count: dependentes, error: eDependentes },
      { count: vencidas, error: eVencidas },
    ] = await Promise.all([
      db
        .from("companies")
        .select("payment_model, social_participates, social_goals, contract_started_at, created_at")
        .eq("id", companyId)
        .maybeSingle<{
          payment_model: PaymentModel;
          social_participates: boolean;
          social_goals: unknown;
          contract_started_at: string | null;
          created_at: string;
        }>(),
      db
        .from("employees")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("status", "ACTIVE"),
      db.rpc("social_metrics", { p_company_id: companyId }),
      db
        .from("social_tokens")
        .select("id, trigger_type, goal_id, is_pool, status, beneficiary_client_id, created_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false })
        .returns<
          {
            id: string;
            trigger_type: string;
            goal_id: string | null;
            is_pool: boolean;
            status: "AVAILABLE" | "ASSIGNED" | "USED";
            beneficiary_client_id: string | null;
            created_at: string;
          }[]
        >(),
      db
        .from("social_referrals")
        .select("id, full_name, phone, cpf, reason, status, decision_note, token_id, client_id, created_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false })
        .returns<
          {
            id: string;
            full_name: string;
            phone: string | null;
            cpf: string | null;
            reason: string | null;
            status: "IN_REVIEW" | "APPROVED" | "REJECTED";
            decision_note: string | null;
            token_id: string | null;
            client_id: string | null;
            created_at: string;
          }[]
        >(),
      // Dependentes ativos de titulares ativos (1035).
      db
        .from("dependents")
        .select("id, employees!inner(company_id, status)", { count: "exact", head: true })
        .eq("employees.company_id", companyId)
        .eq("employees.status", "ACTIVE")
        .eq("status", "ACTIVE"),
      // Mensalidades vencidas e não pagas (1035): passou da data e está em
      // aberto — a situação OVERDUE só existe depois da checagem de
      // inadimplência, então contar só por ela mostraria menos atraso.
      db
        .from("adhesion_billing")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("billing_type", "MONTHLY")
        .in("status", ["PENDING", "OVERDUE"])
        .lt("due_date", todayInBrazil()),
    ]);
    const metas = lerMetas(emp?.social_goals);
    // ⚠️ Medida que falhou NÃO vira zero (AP11): o painel diz que não mediu.
    const medido =
      !eAtivos && !eMetricas && !eDependentes && !eVencidas && ativos != null && dependentes != null && vencidas != null;
    if (eMetricas) console.error("social_metrics:", eMetricas.message);
    if (eDependentes) console.error("social dependentes:", eDependentes.message);
    if (eVencidas) console.error("social mensalidades:", eVencidas.message);
    const conquistas = medido
      ? conquistasDasMetas(metas, {
          titularesAtivos: ativos ?? 0,
          dependentesAtivos: dependentes ?? 0,
          mensalidadesVencidas: vencidas ?? 0,
          inicio:
            emp?.contract_started_at ??
            (emp?.created_at ? isoDateIn(new Date(emp.created_at)) : todayInBrazil()),
          hoje: todayInBrazil(),
          meses: ((metricas ?? []) as {
            mes: string;
            avaliacoes: number;
            comparecimentos: number;
            gasto_cents: number;
          }[]).map((m) => ({
            mes: m.mes,
            avaliacoes: m.avaliacoes,
            comparecimentos: m.comparecimentos,
            gastoCents: Number(m.gasto_cents),
          })),
        })
      : [];
    const fichas = (tokenRows ?? []).map((t) => ({
      metaId: t.goal_id,
      dia: isoDateIn(new Date(t.created_at)),
    }));
    const numeroDaMeta = new Map(metas.map((m, i) => [m.id, i + 1]));
    const nomePorFicha = new Map(
      (indRows ?? []).filter((r) => r.token_id).map((r) => [r.token_id!, r.full_name])
    );
    social = {
      paymentModel: emp?.payment_model ?? "EMPLOYEE_PAYS",
      participa: emp?.social_participates ?? true,
      metas,
      medido,
      painel: painelDasMetas(conquistas, fichas),
      tokens: (tokenRows ?? []).map((t) => ({
        id: t.id,
        triggerType: t.trigger_type,
        metaNumero: t.goal_id ? (numeroDaMeta.get(t.goal_id) ?? null) : null,
        isPool: t.is_pool,
        status: t.status,
        beneficiaryName: nomePorFicha.get(t.id) ?? null,
      })),
      indicacoes: (indRows ?? []).map((r) => ({
        id: r.id,
        nome: r.full_name,
        telefone: r.phone,
        cpf: r.cpf,
        motivo: r.reason,
        status: r.status,
        motivoDaDecisao: r.decision_note,
        tokenId: r.token_id,
        vinculado: r.client_id != null,
        criadaEm: r.created_at,
      })),
    };
  }

  // Aba Contratos: contratos da empresa (ZapSign) + proposta (Gamma).
  let contracts: ContractView[] | null = null;
  if (aba === "contratos") {
    const { data } = await db
      .from("contracts")
      .select(
        "id, title, status, signer_name, signer_email, sent_at, signed_at, zapsign_url, package_id"
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          title: string;
          status: ContractView["status"];
          signer_name: string | null;
          signer_email: string | null;
          sent_at: string | null;
          signed_at: string | null;
          zapsign_url: string | null;
          package_id: string | null;
        }[]
      >();
    contracts = (data ?? []).map((c) => ({
      id: c.id,
      title: c.title,
      status: c.status,
      signerName: c.signer_name,
      signerEmail: c.signer_email,
      sentAt: c.sent_at,
      signedAt: c.signed_at,
      zapsignUrl: c.zapsign_url,
      packageId: c.package_id ?? null,
    }));
  }

  // ZS5: o lead de origem — a empresa acha por ele os pacotes de assinatura
  // nascidos no funil (o pacote assinado não muda depois de criado).
  let leadDeOrigem: string | null = null;
  if (aba === "contratos" || aba === "documentos") {
    const { data } = await db
      .from("companies")
      .select("origin_lead_id")
      .eq("id", companyId)
      .maybeSingle<{ origin_lead_id: string | null }>();
    leadDeOrigem = data?.origin_lead_id ?? null;
  }

  // Aba Financeiro: economia gerada + cobranças (ASAAS).
  let financeiro: {
    savedTotal: number;
    usageCount: number;
    billings: BillingView[];
    /** ASA5 (4023): as cobranças do Asaas de cada linha e se a rede está ligada. */
    asaas: { ligado: boolean; porLinha: Record<string, CobrancaDoAsaasNaTela> };
  } | null = null;
  if (aba === "financeiro") {
    const [{ data: usage }, { data: billRows }, asaas] = await Promise.all([
      db
        .from("benefit_usage")
        .select("amount_saved_cents")
        .eq("company_id", companyId)
        .returns<{ amount_saved_cents: number | null }[]>(),
      db
        .from("adhesion_billing")
        .select(
          "id, billing_type, reference_month, total_amount_cents, status, due_date, paid_at, split_risarte_cents, split_rislife_cents, description, cancel_reason, company_document_id, company_documents ( doc_type, doc_formatted, nickname )"
        )
        .eq("company_id", companyId)
        .order("created_at", { ascending: false })
        .returns<
          {
            id: string;
            billing_type: BillingView["billingType"];
            reference_month: string | null;
            total_amount_cents: number;
            status: BillingView["status"];
            due_date: string | null;
            paid_at: string | null;
            split_risarte_cents: number | null;
            split_rislife_cents: number | null;
            description: string | null;
            cancel_reason: string | null;
            company_document_id: string | null;
            company_documents: {
              doc_type: string;
              doc_formatted: string;
              nickname: string | null;
            } | null;
          }[]
        >(),
      cobrancasDoAsaasDaEmpresa(companyId),
    ]);
    financeiro = {
      asaas,
      savedTotal: (usage ?? []).reduce(
        (a, u) => a + (u.amount_saved_cents ?? 0),
        0
      ),
      usageCount: usage?.length ?? 0,
      billings: (billRows ?? []).map((b) => ({
        id: b.id,
        billingType: b.billing_type,
        referenceMonth: b.reference_month,
        totalCents: b.total_amount_cents,
        status: b.status,
        dueDate: b.due_date,
        paidAt: b.paid_at,
        splitRisarteCents: b.split_risarte_cents,
        splitRislifeCents: b.split_rislife_cents,
        description: b.description,
        cancelReason: b.cancel_reason,
        payerLabel: b.company_documents
          ? `${b.company_documents.nickname ? `${b.company_documents.nickname} · ` : ""}${b.company_documents.doc_type} ${b.company_documents.doc_formatted}`
          : null,
      })),
    };
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Empresa parceira"
        icone={Building2}
        voltar={{ href: "/empresarial", rotulo: "Empresas" }}
        descricao={formatCnpj(company.cnpj)}
        titulo={
          <>
            {company.tradeName || company.legalName}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/12 px-2.5 py-1 text-xs font-medium">
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: PONTO_DA_SITUACAO[company.status] }}
              />
              {COMPANY_STATUS_LABELS[company.status]}
            </span>
          </>
        }
      >
          {/* Ficha completa da empresa, pronta para imprimir/PDF. */}
          <Button
            variant="outline"
            size="sm"
            className={BOTAO_NO_CABECALHO}
            nativeButton={false}
            render={<Link href={`/empresarial/${company.id}/ficha`} />}
          >
            <FileText className="mr-1 size-4" />
            Ficha em PDF
          </Button>
          {canEdit && (
            <CompanyFormDialog
              noCabecalho
              company={company}
              consultants={
                row.assigned_consultant_id && consultantName
                  ? [{ id: row.assigned_consultant_id, label: consultantName }]
                  : []
              }
            />
          )}
      </CabecalhoDeModulo>

      <div className="flex flex-wrap gap-1 border-b">
        {TABS.map((t) => (
          <Button
            key={t.key}
            variant="ghost"
            size="sm"
            nativeButton={false}
            className={cn(
              "rounded-b-none border-b-2 border-transparent",
              aba === t.key && "border-gold font-medium text-gold-tinta"
            )}
            render={
              <Link
                href={{
                  pathname: `/empresarial/${company.id}`,
                  query: { aba: t.key },
                }}
              />
            }
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* OC-00090: FALTAM CADASTROS. A mensalidade combinada é cobrada do mesmo
          jeito; este alerta existe para alguém cobrar os dados da empresa — e
          fica em todas as abas até a lista chegar. */}
      {cadastrosPendentes && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm">
          <span>
            <strong>Faltam cadastros de colaboradores:</strong>{" "}
            {cadastrosPendentes.cadastrados === 0
              ? `nenhum dos ${cadastrosPendentes.contratados} titulares contratados está cadastrado`
              : cadastrosPendentes.cadastrados === 1
                ? `só 1 dos ${cadastrosPendentes.contratados} titulares contratados está cadastrado`
                : `só ${cadastrosPendentes.cadastrados} dos ${cadastrosPendentes.contratados} titulares contratados estão cadastrados`}
            . A mensalidade é cobrada
            pelo combinado mesmo assim — cobre da empresa os dados{" "}
            {cadastrosPendentes.faltam === 1
              ? "do titular que falta"
              : `dos ${cadastrosPendentes.faltam} que faltam`}
            .
          </span>
          {aba !== "colaboradores" && (
            <Link
              href={{ pathname: `/empresarial/${company.id}`, query: { aba: "colaboradores" } }}
              className="font-medium text-primary hover:underline"
            >
              Ver titulares
            </Link>
          )}
        </div>
      )}

      {aba === "regras" && <RegrasCombinadas companyId={companyId} podeRevisar={canEdit} />}

      {aba === "geral" && resumo && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] uppercase text-muted-foreground">
                Pessoas no programa
              </p>
              <p className="mt-0.5 text-2xl font-semibold">{resumo.total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] uppercase text-muted-foreground">
                Titulares
              </p>
              <p className="mt-0.5 text-2xl font-semibold">{resumo.holders}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] uppercase text-muted-foreground">
                Dependentes
              </p>
              <p className="mt-0.5 text-2xl font-semibold">{resumo.dependents}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] uppercase text-muted-foreground">
                Mensalidade
              </p>
              <p className="mt-0.5 text-xl font-semibold">
                {formatBRL(resumo.monthlyCents)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] uppercase text-muted-foreground">
                Economia gerada
              </p>
              <p className="mt-0.5 text-xl font-semibold text-gold-tinta">
                {formatBRL(resumo.savedCents)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {aba === "geral" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cadastro</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <Info label="Razão social" value={company.legalName} />
              <Info label="Nome fantasia" value={company.tradeName} />
              <Info
                label="Categoria"
                value={COMPANY_CATEGORY_LABELS[company.category]}
              />
              <Info
                label="Inscrição estadual"
                value={company.stateRegistration}
              />
              <Info
                label="Titulares (estimado)"
                value={company.employeeCount}
              />
              <div className="col-span-2">
                <Info label="Endereço" value={addrText} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Responsável pela empresa
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              {company.responsibleName ? (
                <>
                  <Info label="Nome" value={company.responsibleName} />
                  <Info label="Cargo" value={company.responsibleRole} />
                  <Info label="CPF" value={company.responsibleCpf} />
                  <Info label="Telefone" value={company.responsiblePhone} />
                  <div className="col-span-2">
                    <Info label="E-mail" value={company.responsibleEmail} />
                  </div>
                </>
              ) : (
                <p className="col-span-2 text-sm text-muted-foreground">
                  Nenhum responsável informado. Use{" "}
                  <strong>Editar</strong> para cadastrar quem assina e trata os
                  assuntos com o Risarte Empresarial.
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Programa e pagamento</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <Info
                label="Modelo"
                value={PAYMENT_MODEL_LABELS[company.paymentModel]}
              />
              {subsidyText && (
                <Info label="Subsídio da empresa" value={subsidyText} />
              )}
              <Info label="Consultor RisLife" value={consultantName} />
              <Info label="Dia de vencimento" value={company.dueDay} />
              <Info
                label="Parcelamento máximo"
                value={`${company.defaultMaxInstallments}x`}
              />
              <Info
                label="Meios de pagamento"
                value={
                  company.paymentMethods
                    .map((m) => PAYMENT_METHOD_LABELS[m])
                    .join(", ") || "—"
                }
              />
              <Info
                label="Início do contrato"
                value={
                  company.contractStartedAt
                    ? formatIsoDateBr(company.contractStartedAt)
                    : "—"
                }
              />
              <Info
                label="Carência da empresa"
                value={`${company.gracePeriodDays} dias`}
              />
              <Info
                label="Carência do titular"
                value={`${company.employeeGracePeriodDays} dias`}
              />
              {/* O combinado feito na VENDA, trazido do funil pelo gatilho da
                  1011. Fica em destaque de propósito: quem vendeu não é quem
                  atende, e é justamente este acerto que costuma se perder. */}
              {company.specialAgreements && (
                <div className="col-span-2 rounded-md border border-gold/40 bg-gold/5 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-gold-tinta">
                    Combinado na venda — não esquecer
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {company.specialAgreements}
                  </p>
                </div>
              )}
              {company.notes && (
                <div className="col-span-2">
                  <Info label="Observações" value={company.notes} />
                </div>
              )}
            </CardContent>
          </Card>
          {/* 1050 (R1): o acordo de cobrança é regra combinada — muda pela
              revisão do contrato (aba Regras combinadas). */}
          <AcordoDeCobranca
            companyId={companyId}
            acordo={acordo}
            podeEditar={false}
          />
        </div>
      )}

      {aba === "documentos" && docsTab && (
        <div className="space-y-4">
          <AssinaturasDaEmpresa
            companyId={company.id}
            leadId={leadDeOrigem}
            origin={{ type: "company", id: company.id }}
            mostrarEnvio={false}
          />
          <DocumentosTab
            companyId={company.id}
            documents={docsTab.documents}
            files={docsTab.files}
            billingModel={company.billingModel}
            canManage={canEdit}
          />
        </div>
      )}

      {/* I4: a trava não pode ser surpresa — o número aparece ANTES de
          alguém ser recusado no cadastro, e o caminho também. */}
      {aba === "colaboradores" && (
        <LimiteDeTitulares
          companyId={company.id}
          contratado={contratadoDeTitulares}
          limite={limiteDeTitulares}
          ativos={titularesAtivos}
          contratadoDeDependentes={contratadoDeDependentes}
          limiteDeDependentes={limiteDeDependentes}
          dependentesAtivos={dependentesAtivos}
          termos={termosDeInclusao}
          podeGerenciar={isProgramManager(session)}
        />
      )}

      {aba === "colaboradores" && (
        <ColaboradoresTab
          companyId={company.id}
          employees={employees}
          units={units}
          canManage={canManageEmp}
          canViewBenefitsReport={canViewBenefitsReport}
          companyDocuments={companyDocuments}
          employeeFiles={employeeFiles}
          companyName={company.tradeName || company.legalName}
        />
      )}

      {aba === "plano" && plano && (
        <div className="space-y-4">
          <VantagensDaEmpresa
            companyId={companyId}
            compromissos={plano.compromissos}
            catalogo={plano.catalogoDeVantagens}
            podeEditar={canEdit}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mensalidade atual</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold text-gold-tinta">
                  {formatBRL(plano.mensalidade.totalCents)}
                </p>
                {plano.mensalidade.valorFixo ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Acordo de <strong>valor fixo</strong>:{" "}
                    {formatBRL(plano.mensalidade.valorFixo.fixoCents)}
                    {plano.mensalidade.valorFixo.termosCents > 0 &&
                      ` + ${formatBRL(plano.mensalidade.valorFixo.termosCents)} dos termos de inclusão aceitos`}
                    . Não depende de quantos titulares estão cadastrados (
                    {plano.monthly.holdersCount} hoje).
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {plano.monthly.titularesCobrados} titular(es) ·{" "}
                    {formatBRL(plano.monthly.holdersCents)} + dependentes{" "}
                    {formatBRL(plano.monthly.dependentsCents)}
                    {/* OC-00090: a conta é pelo contratado — dizer isso faz
                        parte do número. */}
                    {plano.monthly.faltamCadastrar > 0 && (
                      <>
                        {" "}
                        — cobrada pelo <strong>contratado</strong>:{" "}
                        {plano.monthly.holdersCount} cadastrado(s),{" "}
                        {plano.monthly.faltamCadastrar} ainda sem cadastro
                      </>
                    )}
                  </p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  Split mensal:{" "}
                  {plano.effectiveSplit.recurringRisartePct}% Risarte /{" "}
                  {plano.effectiveSplit.recurringRislifePct}% RisLife.
                </p>
              </CardContent>
            </Card>
            <MonthlySimulator
              pricing={plano.effectivePricing}
              valorFixo={plano.mensalidade.valorFixo !== null}
            />
          </div>

          {canEdit && (
            <>
              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle className="text-base">
                    Preços de adesão{" "}
                    {plano.hasPricingOverride ? "(próprios desta empresa)" : "(padrão da rede)"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm">
                  {/* 1050 (R1): o preço é regra combinada — muda pela revisão do contrato. */}
                  <p>
                    Titular {formatBRL(plano.effectivePricing.holderFeeCents)} · 1 dependente{" "}
                    {formatBRL(plano.effectivePricing.dependentIndividualFeeCents)} · pacote familiar{" "}
                    {formatBRL(plano.effectivePricing.dependentFamilyFeeCents)} · extra{" "}
                    {formatBRL(plano.effectivePricing.dependentFamilyExtraFeeCents)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    O preço é uma regra combinada: muda pela aba{" "}
                    <Link href={`/empresarial/${company.id}?aba=regras`} className="underline">
                      Regras combinadas → Revisar contrato
                    </Link>
                    , com o aditivo assinado.
                  </p>
                </CardContent>
              </Card>

              {canManage && (
              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle className="text-base">
                    Split{" "}
                    {plano.hasSplitOverride ? "(próprio desta empresa)" : "(padrão da rede)"}
                  </CardTitle>
                  {plano.hasSplitOverride && (
                    <RemoveOverrideButton
                      table="split_rules"
                      companyId={company.id}
                      label="Voltar ao padrão da rede"
                    />
                  )}
                </CardHeader>
                <CardContent>
                  <SplitRulesForm
                    companyId={company.id}
                    split={plano.effectiveSplit}
                  />
                </CardContent>
              </Card>
              )}

              <BenefitsEditor
                companyId={company.id}
                procedures={plano.procedures}
                benefits={plano.benefits}
                scopeLabel="específicos desta empresa (o que não tiver aqui usa o padrão da rede)"
              />
            </>
          )}
        </div>
      )}

      {aba === "financeiro" && financeiro && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs uppercase text-muted-foreground">
                  Economia gerada aos titulares
                </p>
                <p className="mt-1 text-2xl font-semibold text-gold-tinta">
                  {formatBRL(financeiro.savedTotal)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs uppercase text-muted-foreground">
                  Benefícios utilizados
                </p>
                <p className="mt-1 text-2xl font-semibold">
                  {financeiro.usageCount}
                </p>
              </CardContent>
            </Card>
          </div>
          <BillingTab
            companyId={company.id}
            companyStatus={company.status}
            billings={financeiro.billings}
            asaas={financeiro.asaas}
            isAdminMaster={session.isAdminMaster}
            podeCobrar={podeCobrar}
            implantacaoComDependentes={row.implantation_includes_dependents === true}
          />
        </div>
      )}

      {aba === "social" && social && (
        <SocialTab
          companyId={company.id}
          social={social}
          podeEditar={canManage}
          podeCuidarDaEmpresa={canEdit}
        />
      )}

      {aba === "contratos" && contracts && (
        <ContratosTab
          companyId={company.id}
          contracts={contracts}
          gammaConfigured={Boolean(process.env.GAMMA_API_KEY)}
          assinaturas={
            <AssinaturasDaEmpresa
              companyId={company.id}
              leadId={leadDeOrigem}
              origin={{ type: "company", id: company.id }}
            />
          }
        />
      )}
    </div>
  );
}
