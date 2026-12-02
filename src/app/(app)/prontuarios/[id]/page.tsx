import type { AlertaDaAnamnese } from "@/lib/anamnesis";
import { outraVendaEmTratamento, type VendaDoCliente } from "@/lib/vendas-do-cliente";
import { planosVendidos, podeAbrirComplemento } from "@/lib/plano-complementar";
import type { Metadata } from "next";
import { idadeCurta, idadeDetalhada } from "@/lib/idade";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Baby,
  Building2,
  CalendarDays,
  Cake,
  ClipboardCheck,
  ClipboardList,
  HeartPulse,
  IdCard,
  Route,
  Sparkles,
  UserPen,
  Users,
  Wallet,
} from "lucide-react";
import { RisarteMark } from "@/components/risarte-logo";
import { cpfsInvalidosDaFicha } from "@/lib/cpf-invalido";
import { Odontograma } from "@/components/odontograma/odontograma";
import { PainelDoDiagnostico } from "@/components/odontograma/painel-do-diagnostico";
import { rodadasFinalizadas } from "@/lib/odontograma/rodadas-trancadas";
import { carregarOdontograma, carregarRegrasDoPlano } from "@/lib/odontograma/carregar";
import { itensDoPlanoVigente, marcasDoPlano } from "@/lib/odontograma/plano";
import { localDaSessao, rotuloDaSessao } from "@/lib/odontograma/execucao";
import { agruparAdendos, anotacaoTrancada } from "@/lib/prontuario/evolucao";
import { carregarLinhaDoTempo } from "@/lib/prontuario/carregar";
import { LinhaDoTempoClinica } from "@/components/prontuario/linha-do-tempo-clinica";
import { BotaoProntuarioCompleto } from "./prontuario-completo-botao";
import {
  marcasDoDesenho,
  pendentes,
  podeDefinirOdontograma,
  podeSugerirOdontograma,
} from "@/lib/odontograma/diagnostico";
import { phaseTintStyle } from "@/components/phase-badge";
import { cn } from "@/lib/utils";
import {
  getSessionContext,
  hasRoleInClinic,
  hasRoleWithScopeForClinic,
  isDentistRestricted,
  isSdrRestricted,
  pode,
  podeNaUnidadeOuNaRede,
  sdrAccessibleClientIds,
} from "@/lib/auth";
import { podeNoBanco } from "@/lib/signatures/acesso-no-banco";
import { EnviarParaAssinaturaDialog } from "@/app/(app)/assinaturas/enviar-dialog";
import { unidadeDoEnvio } from "@/lib/signatures/unidade-do-envio";
import { AssinaturasDoCliente } from "@/app/(app)/assinaturas/assinaturas-do-cliente";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { missingClientFields } from "@/lib/clients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ClientDataSection } from "./client-data-section";
import { ReceivablesSection } from "./receivables-section";
import { AvisosDeCobranca } from "./avisos-de-cobranca";
import { carregarContasDaUnidade } from "../../financeiro/contas-da-unidade";
import { CancelPlanCard } from "./cancel-plan-card";
import { DistratoDaVenda } from "@/components/commercial/distrato-da-venda";
import { PedidosDeEstorno } from "@/components/financeiro/pedidos-de-estorno";
import { loadClientReceivables } from "./receivables-loader";
import { viewInstallment } from "@/lib/finance/receivables";
import { corteDoAtraso, parcelaEmAtraso, selosDeAtraso } from "@/lib/finance/selo-atraso";
import { SeloEmAtraso } from "@/components/selo-em-atraso";
import {
  JourneySection,
  type ClientAppointment,
  type HistoryEntry,
} from "./journey-section";
import { FimDoTratamento } from "./fim-do-tratamento";
import { AbandonoNaFicha } from "./abandono";
import { RiscosDoCancelamento, type TermoComRiscosPendentes } from "./riscos-do-cancelamento";
import type { Abandono } from "@/lib/abandono";

type FechamentoRow = {
  id: string;
  scope: Fechamento["scope"];
  status: Fechamento["status"];
  answer: Fechamento["answer"];
  asked_user_id: string | null;
  auto_yes: boolean;
  treatment_end: boolean;
  changed_by_coordinator: boolean;
  created_at: string;
  treatment_closure_contacts: { reached: boolean }[] | null;
  // 0422: a decisão por cliente, as considerações e o horário ligado.
  grouped_into: string | null;
  dentist_notes: string | null;
  wait_choice: "manter" | "antecipar" | null;
  horario: { starts_at: string; status: string } | { starts_at: string; status: string }[] | null;
  /** A venda direta de origem (o código vai na frase da decisão). */
  direct_sale_id: string | null;
};
import { AppointmentFormDialog } from "../../agenda/appointment-form-dialog";
import { loadDirectSaleContext, loadClientDirectSales } from "./direct-sale-loader";
import { loadPprOffer } from "@/lib/ppr/offer-loader";
import { codigosDasVendas } from "@/lib/fim-do-tratamento-codigos";
import { PprOfferButton } from "@/components/ppr-offer-dialog";
import { loadPprClientBadge } from "@/lib/ppr/client-badge-loader";
import { carregarSugestoesDePpr } from "@/lib/ppr/sugestao-loader";
import { sugestaoDePprQueVale } from "@/lib/ppr/sugestao";
import { carregarIndicacaoDeOrtodontia } from "@/lib/ortodontia/indicacao-loader";
import { loadOrthoClientBadge } from "@/lib/ortodontia/client-badge-loader";
import { ProgramasFaixa } from "./programas-faixa";
import { AtencaoItem, AtencaoPainel } from "./atencao-painel";
import { abaInicialDoProntuario } from "@/lib/prontuario/aba-inicial";
import {
  BotaoContinuarVenda,
  BotaoVendaDireta,
  CaixaPeloEndereco,
} from "@/components/venda-direta/caixa";
import {
  SELO_DA_VENDA,
  etapaDoCaixa,
  oQueFalta,
} from "@/lib/venda-direta-caixa";
import { formatBRL } from "@/lib/pricing";
import { DirectSaleSessionsList } from "./direct-sale-sessions-list";
import {
  getUnitSchedulingData,
  type AgendaFormConfig,
} from "../../agenda/actions";
import {
  ClinicalSection,
  type ClinicalMediaItem,
  type ClinicalNoteItem,
  type ConsentInfo,
} from "./clinical-section";
import {
  ClinicalProgressSection,
  type ProgressNoteItem,
} from "./clinical-progress-section";
import {
  type ProcedureRow,
  type ProcedureSession,
} from "./client-procedures-section";
import {
  PlanSummarySection,
  type PlanSummaryStage,
} from "./plan-summary-section";
import { DocumentsSection } from "./documents-section";
import type {
  ClinicalDocumentItem,
  DocumentKind,
  DocumentTemplate,
} from "@/lib/documents";
import { RequestsSection } from "./requests-section";
import type {
  ClinicalRequestItem,
  ClinicalRequestKind,
  RequestMediaItem,
} from "@/lib/requests";
import { ProntuarioTabs, TabPanel } from "./prontuario-tabs";
import {
  ClinicalImagesSection,
  type ClinicalImageItem,
} from "./clinical-images-section";
import {
  AnamnesisFill,
  type AnamnesisTypeGroup,
  type FillTemplate,
} from "./anamnesis-fill";
import {
  evaluateAlerts,
  mapAnswer,
  mapQuestion,
  type AnamnesisAnswerRow,
  type AnamnesisQuestionRow,
  type AnamnesisTemplateRow,
} from "@/lib/anamnesis";
import {
  CLINICAL_BUCKET,
  type ClinicalMediaKind,
  type EvaluationRound,
} from "@/lib/clinical";
import { PlanEditorSwitcher } from "./plan-editor-switcher";
import { loadClientPlans } from "./plan-loader";
import { planosPelaPorta } from "./planos-pela-porta";
import { ContratosNoPapel } from "./contratos-no-papel";
import { carregarSequencias } from "./sequencias-loader";
import { planoQueAbre } from "@/lib/sequencia-do-plano";
import { SequenciaSomenteLeitura } from "../../planejamento/[clientId]/session-join-planner";
import { EmpresarialPanel } from "./empresarial-panel";
import { canIndicar } from "@/lib/indica/access";
import { IndicaNaFicha } from "../../indica-mais-risos/na-ficha";
import { AbaIndicaNaFicha } from "../../indica-mais-risos/aba-ficha";
import { loadClientUsage } from "@/lib/empresarial/benefits";
import { loadClientPrograms } from "@/lib/programs";
import type { TreatmentPlan } from "@/lib/planning";
import {
  resolveProcedurePrices,
  type PricedProcedure,
  type Procedure,
  type ProtocolRef,
  type RealStat,
  type UnitPrice,
} from "@/lib/pricing";
import { ClientShares, type ActiveShare } from "./client-shares";
import { BirthdayWhatsAppButton } from "../birthday-whatsapp";
import {
  PlanningSupplements,
  type PlanningSupplement,
} from "./planning-supplements";
import {
  ensureTreatmentSessions,
  topupTreatmentSessions,
} from "./treatment-actions";
import { type TreatmentSession } from "./treatment-sessions-panel";
import { TreatmentSection } from "./treatment-section";
import type {
  AppointmentStatus,
  AppointmentType,
  StaffOption,
} from "@/lib/appointments";
import { roomLabel } from "@/lib/rooms";
import { PHASE_LABELS, PILLAR_LABELS } from "@/lib/journey";
import { carregarGrupos } from "@/lib/procedimentos/grupos-db";
import type { Fechamento } from "@/lib/fim-do-tratamento";
import type {
  JourneyPhase,
  JourneyStatus,
  MethodologyPillar,
} from "@/lib/journey";
import {
  BRAZIL_TIME_ZONE,
  formatBrDateTime,
  formatIsoDateBr,
  isoDateIn,
  startOfTodayInBrazil,
  todayInBrazil,
} from "@/lib/dates";
import { contagemConfirmada } from "@/lib/contagem";

export const metadata: Metadata = { title: "Prontuário do cliente" };

type HistoryRow = {
  id: string;
  phase: JourneyPhase;
  entered_at: string;
  exited_at: string | null;
  profiles: { full_name: string } | null;
};

type ClinicHistoryRow = {
  id: string;
  clinic_id: string;
  started_at: string;
  ended_at: string | null;
  clinics: { name: string } | null;
  profiles: { full_name: string } | null;
};

type GuardianRow = {
  id: string;
  guardian_client_id: string | null;
  full_name: string;
  cpf: string | null;
  birth_date: string | null;
  relationship: string;
  phone: string | null;
  email: string | null;
};

type DependentRow = {
  id: string;
  relationship: string;
  clients: { id: string; full_name: string } | null;
};

type AppointmentChangeRow = {
  id: string;
  changed_at: string;
  description: string;
  profiles: { full_name: string } | null;
};

const STATUS_LABELS = {
  active: "Ativo",
  inactive: "Inativo",
  anonymized: "Anonimizado",
} as const;

/** Iniciais do cliente para o avatar do cabeçalho (1ª + última palavra). */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

// A idade saiu daqui para `@/lib/idade` (achado AP3): ela era calculada com
// o relógio da MÁQUINA, e no servidor em UTC a pessoa fazia aniversário na
// véspera, a partir das 21h.

/** Há quanto tempo é cliente, ex.: "há 6 meses", "há 1 ano e 2 meses". */
// O tempo de casa conta DIAS DO CALENDÁRIO de Brasília, não blocos de 24 horas
// (relato do dono, 12/11/2026: cadastrado na noite de 11/11, aparecia "hoje"
// na manhã de 12/11). O servidor roda em UTC; por isso as datas vêm do fuso.
function clientDuration(createdIso: string): string {
  const instante = new Date(createdIso);
  if (Number.isNaN(instante.getTime()) || instante.getTime() > Date.now()) return "";
  const diaBr = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: BRAZIL_TIME_ZONE });
  const [sy, sm, sd] = diaBr(instante).split("-").map(Number);
  const [ny, nm, nd] = diaBr(new Date()).split("-").map(Number);
  const start = new Date(Date.UTC(sy, sm - 1, sd));
  const now = new Date(Date.UTC(ny, nm - 1, nd));
  let years = ny - sy;
  let months = nm - sm;
  if (nd < sd) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const y = (n: number) => `${n} ${n === 1 ? "ano" : "anos"}`;
  const mo = (n: number) => `${n} ${n === 1 ? "mês" : "meses"}`;
  if (years > 0) {
    return months > 0 ? `há ${y(years)} e ${mo(months)}` : `há ${y(years)}`;
  }
  if (months > 0) return `há ${mo(months)}`;
  const days = Math.floor((now.getTime() - start.getTime()) / 86_400_000);
  if (days <= 0) return "hoje";
  return `há ${days} ${days === 1 ? "dia" : "dias"}`;
}

export default async function ClientDetailPage(
  props: PageProps<"/prontuarios/[id]">
) {
  const session = await getSessionContext();
  const { id } = await props.params;
  // J8: ?editar=1 abre o cadastro já em edição — usado pelo botão "Completar o
  // cadastro" do agendamento (cliente com cadastro incompleto).
  const startEditing = (await props.searchParams)?.editar === "1";
  // OC-00093: ?aba=pedidos abre o prontuário na aba do assunto do aviso.
  const abaPedida = (await props.searchParams)?.aba;
  const initialTab = typeof abaPedida === "string" ? abaPedida : null;
  // VD3: ?venda=<id> abre o caixa da venda direta naquela venda (o "Continuar"
  // do painel "Precisa de atenção").
  const vendaPedidaRaw = (await props.searchParams)?.venda;
  const vendaPedida = typeof vendaPedidaRaw === "string" ? vendaPedidaRaw : null;
  const supabase = await createClient();

  const { data: client } = await supabase
    .from("clients")
    .select(
      "id, code, clinic_id, preferred_clinic_id, full_name, cpf, no_cpf, registration_complete, birth_date, gender, phone, email, no_email, address, address_number, complement, neighborhood, city, state, zip_code, notes, status, created_at, created_by, journey_phase, journey_status, phase_entered_at, methodology_pillar, staff_member_id, risartano_active, empresarial_company_id, empresarial_company_name, empresarial_active, creator:profiles!clients_created_by_fkey ( full_name ), clinic:clinics!clients_clinic_id_fkey ( name )"
    )
    .eq("id", id)
    .single();

  if (!client) {
    // The shared unit (B) loses access when its share ends — show a friendly
    // "compartilhamento encerrado" message (with the details) instead of a 404.
    const { data: endedShare } = await supabase
      .from("client_shares")
      .select(
        "ended_at, reason, clinics ( name ), ender:profiles!client_shares_ended_by_fkey ( full_name )"
      )
      .eq("client_id", id)
      .not("ended_at", "is", null)
      .order("ended_at", { ascending: false })
      .limit(1)
      .returns<
        {
          ended_at: string;
          reason: string | null;
          clinics: { name: string } | null;
          ender: { full_name: string } | { full_name: string }[] | null;
        }[]
      >();
    const es = endedShare?.[0];
    if (!es) {
      // H4.6 B2: o Dentista (executor) só acessa o prontuário dos pacientes que
      // ele atende — a RLS bloqueou; mostra a mensagem amigável.
      if (isDentistRestricted(session)) {
        return (
          <div className="mx-auto max-w-xl px-4 py-16">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Acesso restrito</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>
                  Você só tem acesso ao prontuário dos pacientes que você atende.
                  Este cliente não faz parte dos seus atendimentos.
                </p>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/meu-dia" />}
                >
                  Ir para Meu Dia
                </Button>
              </CardContent>
            </Card>
          </div>
        );
      }
      notFound();
    }
    const enderRaw = es.ender;
    const enderName = (Array.isArray(enderRaw) ? enderRaw[0] : enderRaw)
      ?.full_name;
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Compartilhamento encerrado
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              O compartilhamento deste cliente com a sua unidade
              {es.clinics?.name ? ` (${es.clinics.name})` : ""} foi encerrado em{" "}
              <span className="font-medium">
                {new Date(es.ended_at).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              {enderName ? (
                <>
                  {" "}
                  por <span className="font-medium">{enderName}</span>
                </>
              ) : null}
              . Sua unidade não tem mais acesso a este cliente.
            </p>
            <Button
              size="sm"
              nativeButton={false}
              render={<Link href="/prontuarios" />}
            >
              Voltar para Clientes
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // H3.7: a SDR "pura" só abre a ficha de clientes que ela tocou (cadastrou/
  // editou/agendou/transferiu). A RLS ainda deixa ver o nome na agenda; aqui
  // bloqueamos o acesso ao prontuário/cadastro completo.
  if (isSdrRestricted(session)) {
    const accessibleIds = await sdrAccessibleClientIds();
    if (!accessibleIds.includes(client.id)) {
      return (
        <div className="mx-auto max-w-xl px-4 py-16">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Acesso restrito</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                Você só tem acesso ao prontuário de clientes que você cadastrou,
                editou, agendou ou transferiu. Este cliente não faz parte do seu
                acompanhamento.
              </p>
              <Button
                size="sm"
                nativeButton={false}
                render={<Link href="/prontuarios" />}
              >
                Voltar para Prontuários
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }
  }

  const [
    { data: history },
    { data: appointments },
    { data: clinicHistory },
    { data: guardians },
    { data: dependents },
    { data: appointmentChanges },
    { data: fechamentoRows },
  ] = await Promise.all([
    supabase
      .from("journey_phase_history")
      .select("id, phase, entered_at, exited_at, profiles ( full_name )")
      .eq("client_id", id)
      .order("entered_at")
      .returns<HistoryRow[]>(),
    supabase
      .from("appointments")
      .select("id, type, status, starts_at")
      .eq("client_id", id)
      .order("starts_at")
      .returns<ClientAppointment[]>(),
    supabase
      .from("client_clinic_history")
      .select(
        "id, clinic_id, started_at, ended_at, clinics ( name ), profiles ( full_name )"
      )
      .eq("client_id", id)
      .order("started_at")
      .returns<ClinicHistoryRow[]>(),
    supabase
      .from("client_guardians")
      .select(
        "id, guardian_client_id, full_name, cpf, birth_date, relationship, phone, email"
      )
      .eq("client_id", id)
      .returns<GuardianRow[]>(),
    supabase
      .from("client_guardians")
      .select("id, relationship, clients ( id, full_name )")
      .eq("guardian_client_id", id)
      .returns<DependentRow[]>(),
    supabase
      .from("appointment_changes")
      .select("id, changed_at, description, profiles ( full_name )")
      .eq("client_id", id)
      .order("changed_at", { ascending: false })
      .limit(50)
      .returns<AppointmentChangeRow[]>(),
    // 0418: o fim do tratamento — as tarefas abertas do fechamento. Sem a
    // migração num banco, a leitura falha e o painel segue sem elas.
    supabase
      .from("treatment_closures")
      .select(
        "id, scope, status, answer, asked_user_id, auto_yes, treatment_end, changed_by_coordinator, created_at, treatment_closure_contacts ( reached ), grouped_into, dentist_notes, wait_choice, direct_sale_id, horario:appointments!treatment_closures_linked_appointment_id_fkey ( starts_at, status )"
      )
      .eq("client_id", id)
      .neq("status", "encerrado")
      .order("created_at")
      .returns<FechamentoRow[]>(),
  ]);

  // LGPD: every view of a client record is audited.
  await logAudit({
    action: "view",
    entityType: "client",
    entityId: client.id,
    clinicId: client.clinic_id,
  });

  const { data: clientChanges } = await supabase
    .from("client_changes")
    .select("id, fields, changed_at, profiles ( full_name )")
    .eq("client_id", id)
    .order("changed_at", { ascending: false })
    .limit(50)
    .returns<
      {
        id: string;
        fields: string;
        changed_at: string;
        profiles: { full_name: string } | null;
      }[]
    >();

  // ASA1 (4003): quem é o responsável financeiro. Lido À PARTE: antes da
  // 4003 a coluna não existe, e a ficha abre igual, só sem a marca.
  const pagadores = new Set<string>();
  if ((guardians ?? []).length > 0) {
    const { data: marcas } = await supabase
      .from("client_guardians")
      .select("id, is_financial")
      .eq("client_id", id)
      .returns<{ id: string; is_financial: boolean }[]>();
    for (const m of marcas ?? []) if (m.is_financial) pagadores.add(m.id);
  }

  // I6: quem mais está no Risarte Empresarial junto com este cliente
  // (titular ↔ dependentes). Vem por função com guarda de acesso (0175).
  type EmpFamily = {
    role: string;
    client_id: string | null;
    full_name: string;
    relationship: string | null;
    active: boolean;
  };
  let empresarialFamily: EmpFamily[] = [];
  if (client.empresarial_company_id) {
    const { data: fam } = await supabase.rpc("empresarial_client_family", {
      p_client_id: id,
    });
    empresarialFamily = (fam ?? []) as EmpFamily[];
  }

  // I4: o que falta no cadastro (mesma régua do formulário de novo cliente).
  const registrationGaps = missingClientFields({
    fullName: client.full_name,
    cpf: client.cpf,
    noCpf: client.no_cpf,
    birthDate: client.birth_date,
    phone: client.phone,
    email: client.email,
    noEmail: client.no_email,
    zipCode: client.zip_code,
    address: client.address,
    addressNumber: client.address_number,
    neighborhood: client.neighborhood,
    city: client.city,
    state: client.state,
    guardianCount: (guardians ?? []).length,
  });
  // AP90: CPF gravado com dígito errado só avisa — e o aviso fica até corrigir.
  const cpfsInvalidos = cpfsInvalidosDaFicha({
    cpf: client.cpf,
    noCpf: client.no_cpf,
    responsaveis: (guardians ?? []).map((g) => ({ nome: g.full_name, cpf: g.cpf })),
  });

  // FIN1: quem vê e quem mexe no financeiro do cliente. A recepção dá baixa
  // (recebe no balcão); o estorno é ato de conferência do gerente/financeiro.
  const financeRoles = session.rolesByClinic[client.clinic_id] ?? [];
  const isFinanceStaff =
    session.isAdminMaster ||
    Object.values(session.rolesByClinic).some((r) =>
      r.includes("finance_franchisor")
    );
  const canSeeReceivables =
    isFinanceStaff ||
    financeRoles.some((r) =>
      ["unit_manager", "receptionist", "franchisee"].includes(r)
    );
  const canReceivePayment =
    isFinanceStaff ||
    financeRoles.some((r) => ["unit_manager", "receptionist"].includes(r));
  const canReverseReceipt =
    isFinanceStaff || financeRoles.includes("unit_manager");
  // FIN2: renegociar é do Gerente, do Financeiro da Franqueadora e do Admin;
  // autorizar desconto acima do teto é só do Gerente/Admin.
  const canRenegotiate =
    isFinanceStaff || financeRoles.includes("unit_manager");
  const canAuthorizeRenegotiation =
    session.isAdminMaster || financeRoles.includes("unit_manager");
  // 4017 (19.28.10 ponto 3): a maquininha fica na renegociação enquanto a chave
  // da rede "maquininha na venda direta" estiver ligada.
  const { data: metodosDaRede } = await supabase
    .from("sale_method_settings")
    .select("card_machine_direct_sale")
    .eq("id", true)
    .maybeSingle();
  const maquininhaLigada = metodosDaRede?.card_machine_direct_sale ?? false;
  const receivables = canSeeReceivables
    ? await loadClientReceivables(client.id, client.clinic_id)
    : {
        installments: [],
        receipts: [],
        renegotiations: [],
        sales: [],
        maxDiscountPercent: null,
        receivedInPeriodCents: 0,
        periodStart: "",
        periodEnd: "",
        boletos: {},
        boletoIssuableIds: [] as string[],
        charges: [],
        waivers: [],
        unidadesProntas: {} as Record<string, boolean>,
        cobrancaDisponivel: false,
        surpluses: [],
        keptFeeReceiptIds: [] as string[],
      };
  const financeToday = todayInBrazil();
  // ASA2 (4006): uma regra só para "em atraso" (a tolerância de dias úteis) e o
  // selo, que o banco só devolve a quem pode vê-lo (spec 17.1).
  const [corteAtraso, selosDaFicha] = await Promise.all([
    corteDoAtraso(supabase),
    selosDeAtraso(supabase, [client.id]),
  ]);
  const diasDeAtraso = selosDaFicha.get(client.id) ?? null;
  // AP51: as contas da unidade de cada cobrança, para o "Entrou em" da baixa.
  const contasDoDinheiro = canReceivePayment
    ? await carregarContasDaUnidade(supabase, [
        client.clinic_id,
        ...receivables.installments.map((i) => i.clinicId ?? ""),
      ])
    : [];

  /**
   * 0207 — cancelar tratamento mora AQUI, não na tela de apresentação: quem
   * cancela é o Gerente, e ele está no prontuário quando decide.
   */
  const canCancelTreatment =
    session.isAdminMaster || financeRoles.includes("unit_manager");
  // Inclui a CANCELADA: o plano cancelado precisa continuar mostrando o código
  // da venda, o selo e o link do termo — senão o histórico do paciente some.
  // AP107 (0360, K1): um cancelamento POR VENDA — o plano original e cada
  // complemento vendido. Inclui a CANCELADA: o plano cancelado precisa
  // continuar mostrando o código da venda, o selo e o link do termo.
  // 4020: as vendas também servem ao "Pedir distrato", que quem atende registra
  // (Recepção, Coordenação, Comercial) — não só o Gerente. A regra de linha decide,
  // e o componente se esconde para quem não pode pedir nem decidir.
  const { data: vendasRows } = await supabase
        .from("plan_negotiations")
        .select(
          "id, code, status, plan_id, created_at, commercial_sales ( closed_at, cancelled_at ), plano:treatment_plans!plan_negotiations_plan_id_fkey ( complement_of_plan_id, complement_no )"
        )
        .eq("client_id", client.id)
        .in("status", ["aceita", "cancelada"])
        .order("created_at", { ascending: true });
  const umSo = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
  const vendasDoCliente: VendaDoCliente[] = ((vendasRows ?? []) as unknown as {
    id: string;
    code: string | null;
    status: string;
    plan_id: string | null;
    commercial_sales: { closed_at: string | null; cancelled_at: string | null } | { closed_at: string | null; cancelled_at: string | null }[] | null;
    plano: { complement_of_plan_id: string | null; complement_no: number | null } | { complement_of_plan_id: string | null; complement_no: number | null }[] | null;
  }[]).map((v) => {
    const venda = umSo(v.commercial_sales);
    const plano = umSo(v.plano);
    return {
      negociacaoId: v.id,
      planoId: v.plan_id,
      codigo: v.code,
      situacao: v.status,
      fechada: Boolean(venda?.closed_at),
      cancelada: Boolean(venda?.cancelled_at),
      rotulo: plano?.complement_of_plan_id ? `Complemento ${plano.complement_no ?? ""}`.trim() : "Plano original",
    };
  });
  const { data: termosRows } =
    vendasDoCliente.length > 0
      ? await supabase
          .from("plan_cancellations")
          .select("id, code, status, negotiation_id, created_at")
          .in("negotiation_id", vendasDoCliente.map((v) => v.negociacaoId))
          .neq("status", "descartado")
          .order("created_at", { ascending: false })
      : { data: null };
  const termoDaVenda = new Map<string, { id: string; code: string | null; status: string }>();
  for (const t of (termosRows ?? []) as { id: string; code: string | null; status: string; negotiation_id: string }[]) {
    if (!termoDaVenda.has(t.negotiation_id)) termoDaVenda.set(t.negotiation_id, { id: t.id, code: t.code, status: t.status });
  }
  const { data: sessoesAbertasRows } =
    vendasDoCliente.length > 1
      ? await supabase
          .from("treatment_sessions")
          .select("plan_id")
          .eq("client_id", client.id)
          .in("status", ["pending", "scheduled"])
      : { data: null };
  const planosComSessaoAberta = new Set(
    ((sessoesAbertasRows ?? []) as { plan_id: string | null }[]).map((r) => r.plan_id).filter((x): x is string => Boolean(x))
  );
  // 0208: o cabecalho de cada plano mostra o codigo da venda e se foi cancelado.
  const { data: allNegRows } = await supabase
    .from("plan_negotiations")
    .select("id, plan_id, option_id, code, status")
    .eq("client_id", client.id);
  // 0373: "Comprada pelo cliente" só com a venda FECHADA (contrato assinado).
  const { data: vendasFechadasRows } = await supabase
    .from("commercial_sales")
    .select("negotiation_id")
    .eq("client_id", client.id)
    .not("closed_at", "is", null);
  const negociacoesFechadas = new Set(
    ((vendasFechadasRows ?? []) as { negotiation_id: string }[]).map((v) => v.negotiation_id)
  );
  const commercialByPlan: Record<
    string,
    { code: string | null; status: string; optionId: string | null; closed: boolean }
  > = {};
  for (const n of allNegRows ?? []) {
    if (n.plan_id) {
      commercialByPlan[n.plan_id as string] = {
        code: (n.code as string | null) ?? null,
        status: n.status as string,
        optionId: (n.option_id as string | null) ?? null,
        closed: negociacoesFechadas.has(n.id as string),
      };
    }
  }

  // Selo vermelho na aba: o atraso aparece sem precisar abrir o Financeiro.
  // ASA2 (4006): o aviso e o número da aba seguem a tolerância do selo; a aba
  // continua mostrando cada parcela como VENCIDA desde o vencimento.
  const lateInstallmentCount = receivables.installments.filter(
    (i) =>
      i.dueDate != null &&
      parcelaEmAtraso(
        {
          dueDate: i.dueDate,
          emAberto: viewInstallment(i, financeToday).isOpen,
        },
        corteAtraso,
        financeToday
      )
  ).length;

  const canEdit =
    client.status !== "anonymized" &&
    (hasRoleInClinic(session, client.clinic_id, ["receptionist"]) ||
      Object.values(session.rolesByClinic).some((roles) =>
        roles.includes("sdr")
      ));

  const clinicRoles = session.rolesByClinic[client.clinic_id] ?? [];
  const isPlannerAnywhere = Object.values(session.rolesByClinic).some(
    (roles) => roles.includes("planner_dentist")
  );

  // 0418: o fim do tratamento (as tarefas abertas do fechamento).
  // 0422: uma decisão por cliente — o líder leva os escopos dos seguidores;
  // um seguidor só aparece sozinho na reavaliação fora do plano (o nível da
  // ortodontia ou da venda direta); a do plano é por procedimento, no cockpit.
  const hojeBr = todayInBrazil();
  const codigoDaVenda = await codigosDasVendas((fechamentoRows ?? []).map((f) => f.direct_sale_id));
  const todosFechamentos: Fechamento[] = (fechamentoRows ?? []).map((f) => {
    const contatos = f.treatment_closure_contacts ?? [];
    const ap = Array.isArray(f.horario) ? f.horario[0] : f.horario;
    const horarioValido = ap && (ap.status === "scheduled" || ap.status === "confirmed") ? ap : null;
    const seguidores = (fechamentoRows ?? []).filter((g) => g.grouped_into === f.id);
    return {
      id: f.id,
      scope: f.scope,
      status: f.status,
      answer: f.answer,
      askedUserId: f.asked_user_id,
      autoYes: f.auto_yes,
      treatmentEnd: f.treatment_end,
      changedByCoordinator: f.changed_by_coordinator,
      createdAt: f.created_at,
      tentativas: contatos.length,
      tentativasSemSucesso: contatos.filter((c) => !c.reached).length,
      groupedInto: f.grouped_into,
      escopos: [f.scope, ...seguidores.map((g) => g.scope)],
      codigos: [f, ...seguidores].map((g) => (g.direct_sale_id ? (codigoDaVenda.get(g.direct_sale_id) ?? null) : null)),
      dentistNotes: f.dentist_notes,
      horario: horarioValido
        ? {
            startsAt: horarioValido.starts_at,
            dias: Math.round(
              (Date.parse(isoDateIn(new Date(horarioValido.starts_at))) - Date.parse(hojeBr)) / 86_400_000
            ),
          }
        : null,
      waitChoice: f.wait_choice,
    };
  });
  const fechamentos = todosFechamentos.filter(
    (f) => f.groupedInto === null || (f.status === "reavaliacao" && f.scope !== "plano")
  );
  // F1: o horário com o Coordenador que já existe, para a decisão em aberto.
  const horarioAtual = fechamentos.some(
    (f) => f.groupedInto === null && (f.status === "pergunta" || f.status === "coordenador")
  )
    ? await supabase
        .rpc("closure_coordinator_slot", { p_client_id: client.id })
        .then(({ data }) => {
          const r = (Array.isArray(data) ? data[0] : data) as { starts_at: string; dias: number } | undefined;
          return r ? { startsAt: r.starts_at, dias: r.dias } : null;
        })
    : null;

  // 0423: o abandono de tratamento (a tarefa aberta, uma por cliente). Sem a
  // migração num banco, a leitura falha e o painel segue sem ela.
  const abandono: Abandono | null = await supabase
    .from("treatment_abandonments")
    .select(
      "id, status, origin, last_activity_at, risks_informed, risks_channel, risks_informed_on, registered_at, treatment_abandonment_attempts ( stage )"
    )
    .eq("client_id", client.id)
    .neq("status", "encerrado")
    .maybeSingle()
    .then(({ data, error }) => {
      if (error || !data) return null;
      const d = data as unknown as {
        id: string;
        status: Abandono["status"];
        origin: Abandono["origin"];
        last_activity_at: string | null;
        risks_informed: string | null;
        risks_channel: Abandono["risksChannel"];
        risks_informed_on: string | null;
        registered_at: string | null;
        treatment_abandonment_attempts: { stage: string }[] | null;
      };
      const tentativas = d.treatment_abandonment_attempts ?? [];
      return {
        id: d.id,
        status: d.status,
        origin: d.origin,
        lastActivityAt: d.last_activity_at,
        tentativasRecepcao: tentativas.filter((t) => t.stage === "reagendar").length,
        tentativasCoordenador: tentativas.filter((t) => t.stage === "contato").length,
        risksInformed: d.risks_informed,
        risksChannel: d.risks_channel,
        risksInformedOn: d.risks_informed_on,
        registeredAt: d.registered_at,
      };
    });
  // 0426 (D25): termo de cancelamento esperando o registro dos riscos.
  const termosComRiscos: TermoComRiscosPendentes[] = await supabase
    .from("plan_cancellations")
    .select("id, code")
    .eq("client_id", client.id)
    .eq("status", "rascunho")
    .eq("risks_required", true)
    .is("risks_registered_at", null)
    .then(({ data, error }) => (error ? [] : ((data ?? []) as TermoComRiscosPendentes[])));
  // O "agora" da página, para os dias desde a última atividade.
  const agoraDaFicha = Date.parse(hojeBr + "T12:00:00-03:00");

  // Was the client transferred away from the clinic the viewer belongs to?
  const currentClinicEntry = (clinicHistory ?? []).find((h) => !h.ended_at);
  const viewerIsFormerClinicOnly =
    !session.isAdminMaster &&
    !(client.clinic_id in session.rolesByClinic) &&
    (clinicHistory ?? []).some(
      (h) => h.ended_at && h.clinic_id in session.rolesByClinic
    );

  const historyEntries: HistoryEntry[] = (history ?? []).map((h) => ({
    id: h.id,
    phase: h.phase,
    entered_at: h.entered_at,
    exited_at: h.exited_at,
    moved_by_name: h.profiles?.full_name ?? null,
  }));

  const creatorRaw = (
    client as unknown as {
      creator?: { full_name: string } | { full_name: string }[] | null;
    }
  ).creator;
  const creator = Array.isArray(creatorRaw) ? creatorRaw[0] : creatorRaw;
  const creatorName = creator?.full_name ?? null;
  const clinicRaw = (
    client as unknown as {
      clinic?: { name: string } | { name: string }[] | null;
    }
  ).clinic;
  const clinicName =
    (Array.isArray(clinicRaw) ? clinicRaw[0] : clinicRaw)?.name ?? null;
  const ageText = client.birth_date
    ? idadeDetalhada(client.birth_date)
    : "";
  const shortAgeText = client.birth_date ? idadeCurta(client.birth_date) : "";
  const birthText = client.birth_date
    ? formatIsoDateBr(client.birth_date)
    : "";
  const clientTime = clientDuration(client.created_at);
  // H3.8: aniversário HOJE (compara mês/dia, sem fuso).
  const isBirthdayToday = (() => {
    if (!client.birth_date) return false;
    const [, bm, bd] = client.birth_date.split("-");
    const now = new Date();
    return (
      Number(bm) === now.getMonth() + 1 && Number(bd) === now.getDate()
    );
  })();

  // -- Compartilhamento entre unidades (E7) --
  const { data: shareRows } = await supabase
    .from("client_shares")
    .select(
      "id, clinic_id, reason, started_at, shared_by, clinics ( name ), profiles ( full_name )"
    )
    .eq("client_id", id)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .returns<
      {
        id: string;
        clinic_id: string;
        reason: string | null;
        started_at: string;
        shared_by: string | null;
        clinics: { name: string } | null;
        profiles: { full_name: string } | null;
      }[]
    >();
  const activeShares: ActiveShare[] = (shareRows ?? []).map((s) => ({
    id: s.id,
    clinicName: s.clinics?.name ?? "Unidade",
    reason: s.reason,
    startedAt: s.started_at,
    sharedByName: s.profiles?.full_name ?? null,
  }));
  const sharedClinicIds = (shareRows ?? []).map((s) => s.clinic_id);

  // Histórico de compartilhamento (todos, inclusive encerrados) — F2.
  const { data: shareHistoryRows } = await supabase
    .from("client_shares")
    .select(
      "id, started_at, ended_at, reason, clinics ( name ), profiles ( full_name )"
    )
    .eq("client_id", id)
    .order("started_at", { ascending: false })
    .returns<
      {
        id: string;
        started_at: string;
        ended_at: string | null;
        reason: string | null;
        clinics: { name: string } | null;
        profiles: { full_name: string } | null;
      }[]
    >();

  const canManageShare =
    session.isAdminMaster ||
    hasRoleInClinic(session, client.clinic_id, [
      "receptionist",
      "clinical_coordinator",
      "unit_manager",
    ]);
  // The shared unit (B) can also end the share from its side.
  const canEndShare =
    canManageShare ||
    sharedClinicIds.some((cid) =>
      hasRoleInClinic(session, cid, [
        "receptionist",
        "clinical_coordinator",
        "unit_manager",
      ])
    );
  let shareUnits: { id: string; name: string }[] = [];
  if (canManageShare) {
    const { data: units } = await supabase
      .from("clinics")
      .select("id, name")
      .eq("type", "franchise_unit")
      .eq("is_active", true)
      .neq("id", client.clinic_id)
      .order("name");
    shareUnits = units ?? [];
  }

  // "Novo agendamento" from the ficha. Schedule at the ACTIVE clinic when it is
  // the client's home OR a unit the client is currently shared with (E7);
  // otherwise fall back to the preferred unit (SDR) / home.
  const isSdr = Object.values(session.rolesByClinic).some((roles) =>
    roles.includes("sdr")
  );
  const activeClinicId = session.activeClinic?.id ?? null;
  const scheduleClinicId =
    activeClinicId &&
    (activeClinicId === client.clinic_id ||
      sharedClinicIds.includes(activeClinicId))
      ? activeClinicId
      : ((client as { preferred_clinic_id?: string | null })
          .preferred_clinic_id ?? client.clinic_id);
  // AP158 (item 1): a assinatura só sai pela unidade DO paciente (a de cadastro
  // ou a preferida) — é o que o banco aceita (`signature_create_package`).
  // Unidade só compartilhada (agenda, E7) mostrava o botão e o banco recusava
  // no fim, com a janela toda preenchida.
  const signatureClinicId = unidadeDoEnvio({
    ativa: scheduleClinicId,
    cadastro: client.clinic_id,
    preferida: (client as { preferred_clinic_id?: string | null }).preferred_clinic_id ?? null,
  });
  const canScheduleFromFicha =
    client.status !== "anonymized" &&
    (hasRoleInClinic(session, scheduleClinicId, ["receptionist"]) || isSdr);
  // Indica +Risos: "Pedir indicação", com as indicações dentro (módulo próprio).
  const podeIndicarNaFicha = client.status !== "anonymized" && canIndicar(session);
  let fichaStaff: StaffOption[] = [];
  let fichaConfig: AgendaFormConfig | undefined;
  if (canScheduleFromFicha) {
    const schedulingData = await getUnitSchedulingData(scheduleClinicId);
    fichaStaff = schedulingData.staff;
    fichaConfig = schedulingData.config;
  }

  // VD2: contexto da VENDA DIRETA (procedimentos que ESTE usuário pode lançar,
  // atendimentos para vincular e o desconto do programa já calculado).
  const directSale = await loadDirectSaleContext(client.id, scheduleClinicId);
  // PPR3: contexto do "Oferecer PPR+" (planos ativos + situação do cliente).
  const pprOffer = await loadPprOffer(client.id, scheduleClinicId, "venda_direta");
  // PPR4: selo do programa + família (titular/dependentes) + histórico.
  const ppr = await loadPprClientBadge(client.id);
  // 0441: a sugestão de PPR+ do Coordenador, enquanto o cliente não participar.
  // Lê pela regra de leitura da rodada: quem não vê a avaliação não vê o aviso.
  const sugestoesDePpr = (await carregarSugestoesDePpr(client.id)).sugestoes;
  const sugestaoDePpr = sugestaoDePprQueVale(sugestoesDePpr, Boolean(ppr.current));
  // 0.507.0: o resumo da aba Clínico diz o que o Coordenador indicou.
  const indicacaoDeOrtodontia = await carregarIndicacaoDeOrtodontia(client.id);
  // 0329: o caso de ortodontia do paciente (situação, próxima manutenção,
  // atalho para a ficha do caso). Lê à parte: sem a 0329 no banco, nada aparece.
  const ortho = await loadOrthoClientBadge(client.id);
  // VD (ajuste de fluxo): vendas diretas deste cliente para FECHAR no próprio
  // prontuário + os procedimentos avulsos (aberto/concluído).
  const clientDirectSales = await loadClientDirectSales(
    client.id,
    scheduleClinicId
  );

  // Sessões do tratamento a agendar (E4): gera na Fase 5 e carrega.
  let treatmentSessions: TreatmentSession[] = [];
  {
    // As sessões do PLANO só são geradas na Fase 5; mas a VENDA DIRETA cria
    // procedimentos em aberto em qualquer fase (urgência, consulta avulsa),
    // então a leitura das sessões acontece sempre.
    if (client.journey_phase === "treatment_start") {
      await ensureTreatmentSessions(id);
    }
    const { data: tsRows } = await supabase
      .from("treatment_sessions")
      .select(
        "id, procedure_id, procedure_name, session_index, session_total, name, planned_minutes, actual_minutes, status, planned_date, stage_name, stage_order, planner_provider_id, join_key, plan_order, appointment:appointments!treatment_sessions_appointment_id_fkey ( id, type, status, starts_at, ends_at, notes, provider_user_id, room_id, is_online, needs_reschedule, room:clinic_rooms ( name, deleted_at ), provider:profiles!appointments_provider_user_id_fkey ( full_name ) )"
      )
      .eq("client_id", id)
      .order("created_at")
      .returns<
        {
          id: string;
          procedure_id: string | null;
          procedure_name: string;
          session_index: number;
          session_total: number;
          name: string | null;
          planned_minutes: number | null;
          actual_minutes: number | null;
          status: "pending" | "scheduled" | "done";
          planned_date: string | null;
          stage_name: string | null;
          stage_order: number | null;
          planner_provider_id: string | null;
          join_key: string | null;
          plan_order: number | null;
          appointment: {
            id: string;
            type: string;
            status: string;
            starts_at: string;
            ends_at: string;
            notes: string | null;
            provider_user_id: string | null;
            room_id: string | null;
            is_online: boolean | null;
            needs_reschedule: boolean | null;
            room: { name: string | null; deleted_at: string | null } | null;
            provider: { full_name: string } | null;
          } | null;
        }[]
      >();
    treatmentSessions = (tsRows ?? []).map((r) => ({
      id: r.id,
      procedureId: r.procedure_id,
      procedureName: r.procedure_name,
      sessionIndex: r.session_index,
      sessionTotal: r.session_total,
      name: r.name,
      plannedMinutes: r.planned_minutes,
      actualMinutes: r.actual_minutes,
      status: r.status,
      plannedDate: r.planned_date,
      stageName: r.stage_name,
      stageOrder: r.stage_order,
      plannerProviderId: r.planner_provider_id,
      joinKey: r.join_key,
      planOrder: r.plan_order,
      // H4.5 Lote 3: preenchido logo abaixo (sugestão de profissional).
      suggestedProviderId: null as string | null,
      suggestedProviderName: null as string | null,
      suggestionReason: null as string | null,
      // H3.14: agendamento vinculado (quando/quem) para exibir e abrir os detalhes.
      appointment: r.appointment
        ? {
            id: r.appointment.id,
            type: r.appointment.type as AppointmentType,
            status: r.appointment.status as AppointmentStatus,
            starts_at: r.appointment.starts_at,
            ends_at: r.appointment.ends_at,
            notes: r.appointment.notes,
            provider_user_id: r.appointment.provider_user_id,
            provider: r.appointment.provider,
            room_id: r.appointment.room_id ?? null,
            room_name: roomLabel(r.appointment.room),
            is_online: r.appointment.is_online ?? false,
            needs_reschedule: r.appointment.needs_reschedule ?? false,
            clients: {
              id: client.id,
              full_name: client.full_name,
              journey_phase: client.journey_phase as JourneyPhase,
              methodology_pillar:
                client.methodology_pillar as MethodologyPillar | null,
            },
          }
        : null,
    }));

    // -- H4.5 Lote 3: sugere o profissional de cada sessão pendente --
    const pendingSessions = treatmentSessions.filter(
      (s) => s.status === "pending"
    );
    if (
      canScheduleFromFicha &&
      fichaStaff.length > 0 &&
      pendingSessions.length > 0
    ) {
      const staffIds = fichaStaff.map((s) => s.userId);
      const nameOf = (uid: string) =>
        fichaStaff.find((s) => s.userId === uid)?.name ?? null;

      const procIds = [
        ...new Set(
          treatmentSessions
            .map((s) => s.procedureId)
            .filter((x): x is string => Boolean(x))
        ),
      ];

      // Especialidade de cada procedimento.
      const specByProc = new Map<string, string | null>();
      // Especialidades de cada profissional da unidade (com login).
      const specByUser = new Map<string, string[]>();
      // Quem já executou cada procedimento na unidade (mais recente).
      const historyByProc = new Map<string, string>();

      const { data: staffSpecRows } = await supabase
        .from("staff_members")
        .select("user_id, specialties")
        .eq("clinic_id", scheduleClinicId)
        .in("user_id", staffIds);
      for (const r of (staffSpecRows ?? []) as {
        user_id: string | null;
        specialties: string[] | null;
      }[]) {
        if (r.user_id) specByUser.set(r.user_id, r.specialties ?? []);
      }

      if (procIds.length > 0) {
        const [{ data: procSpecRows }, { data: histRows }] = await Promise.all([
          supabase.from("procedures").select("id, specialty").in("id", procIds),
          supabase
            .from("treatment_sessions")
            .select(
              "procedure_id, done_at, appointment:appointments!treatment_sessions_appointment_id_fkey ( provider_user_id )"
            )
            .eq("clinic_id", scheduleClinicId)
            .eq("status", "done")
            .in("procedure_id", procIds)
            .order("done_at", { ascending: false })
            .limit(500),
        ]);
        for (const p of (procSpecRows ?? []) as {
          id: string;
          specialty: string | null;
        }[]) {
          specByProc.set(p.id, p.specialty);
        }
        for (const r of (histRows ?? []) as {
          procedure_id: string | null;
          appointment:
            | { provider_user_id: string | null }
            | { provider_user_id: string | null }[]
            | null;
        }[]) {
          const ap = Array.isArray(r.appointment)
            ? r.appointment[0]
            : r.appointment;
          const prov = ap?.provider_user_id ?? null;
          if (
            r.procedure_id &&
            prov &&
            staffIds.includes(prov) &&
            !historyByProc.has(r.procedure_id)
          ) {
            historyByProc.set(r.procedure_id, prov);
          }
        }
      }

      // Continuidade: dentista do agendamento mais recente deste cliente.
      let treatmentDentist: string | null = null;
      let bestTime = -1;
      for (const s of treatmentSessions) {
        const uid = s.appointment?.provider_user_id;
        if (uid && s.appointment && staffIds.includes(uid)) {
          const t = new Date(s.appointment.starts_at).getTime();
          if (t > bestTime) {
            bestTime = t;
            treatmentDentist = uid;
          }
        }
      }

      for (const s of pendingSessions) {
        const spec = s.procedureId
          ? (specByProc.get(s.procedureId) ?? null)
          : null;
        const specialists = spec
          ? staffIds.filter((uid) => (specByUser.get(uid) ?? []).includes(spec))
          : [];
        let pick: string | null = null;
        let reason: string | null = null;
        if (s.plannerProviderId && staffIds.includes(s.plannerProviderId)) {
          // Pedido 1: indicação do Planner tem prioridade — mas só vale se o
          // profissional atende a unidade ATUAL do cliente (staffIds).
          pick = s.plannerProviderId;
          reason = "indicado pelo Planner";
        } else if (
          spec &&
          treatmentDentist &&
          specialists.includes(treatmentDentist)
        ) {
          pick = treatmentDentist;
          reason = `especialista em ${spec} e já atende o cliente`;
        } else if (!spec && treatmentDentist) {
          pick = treatmentDentist;
          reason = "já atende este cliente";
        } else if (specialists.length > 0) {
          pick = specialists[0];
          reason = `especialista em ${spec}`;
        } else if (treatmentDentist) {
          pick = treatmentDentist;
          reason = "já atende este cliente";
        } else if (s.procedureId && historyByProc.has(s.procedureId)) {
          pick = historyByProc.get(s.procedureId) ?? null;
          reason = "já fez este procedimento na unidade";
        }
        if (pick) {
          s.suggestedProviderId = pick;
          s.suggestedProviderName = nameOf(pick);
          s.suggestionReason = reason;
        }
      }
    }
  }

  // -- Avaliação clínica (Etapa 4/E7): registra na unidade ATIVA quando ela é a
  // origem ou uma unidade compartilhada (a B mantém a avaliação dela, separada).
  const canEditClinical =
    session.isAdminMaster ||
    hasRoleInClinic(session, scheduleClinicId, ["clinical_coordinator"]);
  const canViewClinical =
    canEditClinical ||
    isPlannerAnywhere ||
    hasRoleInClinic(session, scheduleClinicId, ["unit_manager"]);

  let consentInfo: ConsentInfo | null = null;
  let clinicalNotes: ClinicalNoteItem[] = [];
  let clinicalMedia: ClinicalMediaItem[] = [];
  if (canViewClinical) {
    const [{ data: consentRows }, { data: noteRows }, { data: mediaRows }] =
      await Promise.all([
        supabase
          .from("client_consents")
          .select("granted_at, recorded_by")
          .eq("client_id", id)
          .is("revoked_at", null)
          .order("granted_at", { ascending: false })
          .limit(1),
        supabase
          .from("clinical_notes")
          .select(
            "id, body, created_at, created_by, updated_at, updated_by, evaluation_id, clinic:clinics ( name )"
          )
          .eq("client_id", id)
          .order("created_at", { ascending: false }),
        supabase
          .from("clinical_media")
          .select(
            "id, kind, original_name, display_name, note, storage_path, external_url, content_type, size_bytes, created_at, uploaded_by, evaluation_id"
          )
          .eq("client_id", id)
          .order("created_at", { ascending: false }),
      ]);

    const ids = [
      ...new Set(
        [
          consentRows?.[0]?.recorded_by,
          ...(noteRows ?? []).map((n) => n.created_by),
          ...(noteRows ?? []).map((n) => n.updated_by),
          ...(mediaRows ?? []).map((m) => m.uploaded_by),
        ].filter((x): x is string => Boolean(x))
      ),
    ];
    const nameById = new Map<string, string>();
    if (ids.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", ids);
      for (const p of people ?? []) nameById.set(p.id, p.full_name);
    }

    if (consentRows?.[0]) {
      consentInfo = {
        grantedAt: consentRows[0].granted_at,
        recordedByName: consentRows[0].recorded_by
          ? (nameById.get(consentRows[0].recorded_by) ?? null)
          : null,
      };
    }
    clinicalNotes = (noteRows ?? []).map((n) => {
      const cRaw = (
        n as { clinic?: { name: string } | { name: string }[] | null }
      ).clinic;
      return {
        id: n.id,
        body: n.body,
        createdAt: n.created_at,
        authorName: n.created_by ? (nameById.get(n.created_by) ?? null) : null,
        updatedAt: n.updated_at ?? null,
        editedByName: n.updated_by ? (nameById.get(n.updated_by) ?? null) : null,
        clinicName: (Array.isArray(cRaw) ? cRaw[0] : cRaw)?.name ?? null,
        evaluationId:
          (n as { evaluation_id?: string | null }).evaluation_id ?? null,
      };
    });
    clinicalMedia = await Promise.all(
      (mediaRows ?? []).map(async (m) => {
        // Only Storage-backed items get a signed URL; links use external_url.
        let url: string | null = null;
        if (m.storage_path) {
          // 1h so inline video/audio playback doesn't expire mid-stream.
          const { data: signed } = await supabase.storage
            .from(CLINICAL_BUCKET)
            .createSignedUrl(m.storage_path, 3600);
          url = signed?.signedUrl ?? null;
        }
        return {
          id: m.id,
          kind: m.kind as ClinicalMediaKind,
          originalName: m.original_name,
          displayName: (m as { display_name?: string | null }).display_name ?? null,
          note: (m as { note?: string | null }).note ?? null,
          url,
          externalUrl: m.external_url ?? null,
          contentType: m.content_type ?? null,
          createdAt: m.created_at,
          uploaderName: m.uploaded_by
            ? (nameById.get(m.uploaded_by) ?? null)
            : null,
          sizeBytes: m.size_bytes,
          evaluationId:
            (m as { evaluation_id?: string | null }).evaluation_id ?? null,
        };
      })
    );
  }

  // Fase 3 — rodadas de avaliação/reavaliação do cliente (mais nova primeiro).
  let evaluations: EvaluationRound[] = [];
  if (canViewClinical) {
    const { data: evalRows } = await supabase
      .from("clinical_evaluations")
      .select(
        "id, kind, seq, status, title, opened_at, closed_at, opened_by, clinic:clinics ( name )"
      )
      .eq("client_id", id)
      .order("opened_at", { ascending: false });
    const openerIds = [
      ...new Set(
        (evalRows ?? [])
          .map((e) => e.opened_by)
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const openerName = new Map<string, string>();
    if (openerIds.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", openerIds);
      for (const p of people ?? []) openerName.set(p.id, p.full_name);
    }
    evaluations = (evalRows ?? []).map((e) => {
      const cRaw = (
        e as { clinic?: { name: string } | { name: string }[] | null }
      ).clinic;
      return {
        id: e.id,
        kind: e.kind as EvaluationRound["kind"],
        seq: e.seq,
        status: e.status as "open" | "closed",
        title: e.title ?? null,
        openedAt: e.opened_at,
        closedAt: e.closed_at ?? null,
        openedByName: e.opened_by
          ? (openerName.get(e.opened_by) ?? null)
          : null,
        clinicName: (Array.isArray(cRaw) ? cRaw[0] : cRaw)?.name ?? null,
      };
    });
  }

  // OD2 (E1): rodada com o diagnóstico finalizado tranca o que é dela.
  if (clinicalNotes.length > 0 || clinicalMedia.length > 0 || evaluations.length > 0) {
    const finalizadas = await rodadasFinalizadas(id);
    const trancada = (r: string | null | undefined) => Boolean(r && finalizadas.has(r));
    clinicalNotes = clinicalNotes.map((n) => ({ ...n, locked: trancada(n.evaluationId) }));
    clinicalMedia = clinicalMedia.map((m) => ({ ...m, locked: trancada(m.evaluationId) }));
    evaluations = evaluations.map((e) => ({ ...e, diagnosisFinalizedAt: finalizadas.get(e.id) ?? null }));
  }

  // H3.11: informações complementares ao Centro de Planejamento.
  let planningSupplements: PlanningSupplement[] = [];
  if (canViewClinical) {
    const { data: supRows } = await supabase
      .from("planning_supplements")
      .select(
        "id, body, created_at, seen_at, author:profiles!planning_supplements_created_by_fkey ( full_name )"
      )
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          body: string;
          created_at: string;
          seen_at: string | null;
          author: { full_name: string } | { full_name: string }[] | null;
        }[]
      >();
    planningSupplements = (supRows ?? []).map((s) => {
      const a = Array.isArray(s.author) ? s.author[0] : s.author;
      return {
        id: s.id,
        body: s.body,
        createdAt: s.created_at,
        authorName: a?.full_name ?? null,
        seenAt: s.seen_at,
      };
    });
  }
  const canAddSupplement = canEditClinical;

  // -- Anamnese (A3): fichas configuráveis. Coordenador preenche; Dentista,
  // Planner, Gerente e Admin visualizam. Carrega as fichas ativas (perguntas da
  // rede + acréscimos desta unidade), o preenchimento atual e o histórico.
  const canViewAnamnesis =
    canViewClinical || hasRoleInClinic(session, scheduleClinicId, ["dentist"]);
  let anamnesisTemplates: FillTemplate[] = [];
  let anamnesisFills: AnamnesisTypeGroup[] = [];
  const anamnesisAlerts: AlertaDaAnamnese[] = [];
  if (canViewAnamnesis) {
    const [{ data: tplRows }, { data: qRows }, { data: fillRows }] =
      await Promise.all([
        supabase
          .from("anamnesis_templates")
          .select("id, name, description, is_active, is_default, sort_order")
          .eq("is_active", true)
          .order("sort_order")
          .order("name")
          .returns<AnamnesisTemplateRow[]>(),
        // Perguntas da rede (clinic_id null) + acréscimos desta unidade.
        supabase
          .from("anamnesis_questions")
          .select(
            "id, template_id, clinic_id, section, label, kind, options, detail_prompt, required, sort_order, alert_when, alert_message, gender, condition_question_id, condition_values"
          )
          .or(`clinic_id.is.null,clinic_id.eq.${scheduleClinicId}`)
          .order("sort_order")
          .returns<AnamnesisQuestionRow[]>(),
        // Sem filtro por clínica: um cliente transferido enxerga a anamnese
        // feita na unidade anterior (a RLS libera via histórico do cliente).
        supabase
          .from("anamnesis_fills")
          .select(
            "id, template_id, template_name, filled_at, filled_by, no_changes"
          )
          .eq("client_id", id)
          .order("filled_at", { ascending: false })
          .returns<
            {
              id: string;
              template_id: string | null;
              template_name: string | null;
              filled_at: string;
              filled_by: string | null;
              no_changes: boolean;
            }[]
          >(),
      ]);

    const qByTemplate = new Map<string, ReturnType<typeof mapQuestion>[]>();
    for (const r of qRows ?? []) {
      const list = qByTemplate.get(r.template_id) ?? [];
      list.push(mapQuestion(r));
      qByTemplate.set(r.template_id, list);
    }
    anamnesisTemplates = (tplRows ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      isDefault: t.is_default,
      questions: (qByTemplate.get(t.id) ?? []).sort(
        (a, b) => a.sortOrder - b.sortOrder
      ),
    }));

    const fills = fillRows ?? [];
    const fillerIds = [
      ...new Set(fills.map((f) => f.filled_by).filter((x): x is string => Boolean(x))),
    ];
    const fillerNames = new Map<string, string>();
    if (fillerIds.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", fillerIds);
      for (const p of people ?? []) fillerNames.set(p.id, p.full_name);
    }
    // Agrupa por TIPO de ficha: a versão mais recente de cada tipo é a "atual"
    // daquele tipo; as anteriores do mesmo tipo formam o histórico dele.
    const byTemplate = new Map<string, typeof fills>();
    for (const f of fills) {
      const key = f.template_id ?? "__none__";
      const arr = byTemplate.get(key) ?? [];
      arr.push(f);
      byTemplate.set(key, arr);
    }
    const groups = [...byTemplate.values()];
    const latestIds = groups.map((g) => g[0].id);
    const answersByFill = new Map<string, ReturnType<typeof mapAnswer>[]>();
    if (latestIds.length > 0) {
      const { data: ansRows } = await supabase
        .from("anamnesis_answers")
        .select(
          "id, fill_id, question_id, section, label, kind, value, detail, is_adhoc, sort_order, alert_when, alert_message"
        )
        .in("fill_id", latestIds)
        .order("sort_order")
        .returns<(AnamnesisAnswerRow & { fill_id: string })[]>();
      for (const r of ansRows ?? []) {
        const list = answersByFill.get(r.fill_id) ?? [];
        list.push(mapAnswer(r));
        answersByFill.set(r.fill_id, list);
      }
    }
    anamnesisFills = groups
      .map((arr) => {
        const latest = arr[0];
        return {
          templateId: latest.template_id,
          templateName: latest.template_name,
          current: {
            id: latest.id,
            templateId: latest.template_id,
            templateName: latest.template_name,
            filledAt: latest.filled_at,
            filledByName: latest.filled_by
              ? (fillerNames.get(latest.filled_by) ?? null)
              : null,
            answers: answersByFill.get(latest.id) ?? [],
          },
          history: arr.map((f) => ({
            id: f.id,
            filledAt: f.filled_at,
            filledByName: f.filled_by
              ? (fillerNames.get(f.filled_by) ?? null)
              : null,
            templateName: f.template_name,
            noChanges: f.no_changes,
          })),
        };
      })
      .sort(
        (a, b) =>
          new Date(b.current.filledAt).getTime() -
          new Date(a.current.filledAt).getTime()
      );
    for (const g of anamnesisFills) {
      anamnesisAlerts.push(...evaluateAlerts(g.current.answers));
    }
  }

  // -- H4.6 A2: Desenvolvimento Clínico (anotações do dentista) — visível aos
  // dentistas/coordenadores/planner; o dentista escreve (salvamento automático).
  // OD5 (D6): o Admin que não é o titular só VÊ a evolução. O Coordenador
  // (H4) escreve só no atendimento dele — decidido mais abaixo, com o
  // atendimento de hoje em mãos (`canWriteProgress`).
  const escreveEvolucaoPeloPapel =
    Boolean(session.isOwner) ||
    hasRoleInClinic(session, scheduleClinicId, ["dentist"]);
  const canViewProgress = canViewAnamnesis;
  let progressNotes: ProgressNoteItem[] = [];
  const outcomesByAppt = new Map<
    string,
    {
      label: string;
      stageName: string | null;
      done: boolean;
      unplanned: boolean;
      reason: string | null;
    }[]
  >();
  if (canViewProgress) {
    const { data: pnRows } = await supabase
      .from("clinical_progress_notes")
      .select(
        "id, body, author_id, appointment_id, created_at, updated_at, clinic:clinics ( name )"
      )
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          body: string;
          author_id: string;
          appointment_id: string | null;
          created_at: string;
          updated_at: string;
          clinic: { name: string } | { name: string }[] | null;
        }[]
      >();
    // I7b: o que foi (e não foi) feito em cada atendimento anotado.
    const noteApptIds = [
      ...new Set(
        (pnRows ?? [])
          .map((r) => (r as { appointment_id?: string | null }).appointment_id)
          .filter((x): x is string => Boolean(x))
      ),
    ];
    if (noteApptIds.length > 0) {
      const { data: outRows } = await supabase
        .from("attendance_session_outcomes")
        .select("appointment_id, label, stage_name, done, unplanned, reason")
        .in("appointment_id", noteApptIds)
        .order("done", { ascending: false })
        .returns<
          {
            appointment_id: string;
            label: string;
            stage_name: string | null;
            done: boolean;
            unplanned: boolean;
            reason: string | null;
          }[]
        >();
      for (const o of outRows ?? []) {
        const list = outcomesByAppt.get(o.appointment_id) ?? [];
        list.push({
          label: o.label,
          stageName: o.stage_name,
          done: o.done,
          unplanned: o.unplanned,
          reason: o.reason,
        });
        outcomesByAppt.set(o.appointment_id, list);
      }
    }

    const progressAuthorIds = [
      ...new Set(
        (pnRows ?? [])
          .map((r) => r.author_id)
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const progressAuthorNames = new Map<string, string>();
    if (progressAuthorIds.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", progressAuthorIds);
      for (const p of people ?? []) progressAuthorNames.set(p.id, p.full_name);
    }
    // OD6 (J1): o adendo e a tranca. Colunas da 0315 lidas À PARTE — sem a
    // migração, a lista segue como antes (sem adendo, nada trancado).
    const adendoDe = new Map<string, { of: string; reason: string | null }>();
    let com0315 = false;
    {
      const { data: adRows, error: adErro } = await supabase
        .from("clinical_progress_notes")
        .select("id, addendum_of, addendum_reason")
        .eq("client_id", id)
        .not("addendum_of", "is", null)
        .returns<{ id: string; addendum_of: string; addendum_reason: string | null }[]>();
      com0315 = !adErro;
      if (!adErro) for (const a of adRows ?? []) adendoDe.set(a.id, { of: a.addendum_of, reason: a.addendum_reason });
    }
    const concluidos = new Set<string>();
    if (noteApptIds.length > 0) {
      const { data: apRows } = await supabase
        .from("appointments")
        .select("id, attendance")
        .in("id", noteApptIds);
      for (const a of apRows ?? []) if (a.attendance === "done") concluidos.add(a.id as string);
    }
    const hojeBr = todayInBrazil();
    const linhas = (pnRows ?? []).map((r) => ({
      ...r,
      appointmentId: r.appointment_id,
      createdAt: r.created_at,
      addendumOf: adendoDe.get(r.id)?.of ?? null,
    }));
    const nomeDoAutor = (a: string | null) => (a ? (progressAuthorNames.get(a) ?? null) : null);
    progressNotes = agruparAdendos(linhas).map(({ original: r, adendos }) => {
      const cRaw = r.clinic;
      return {
        id: r.id,
        body: r.body,
        authorName: nomeDoAutor(r.author_id),
        clinicName: (Array.isArray(cRaw) ? cRaw[0] : cRaw)?.name ?? null,
        createdAt: r.created_at,
        updatedAt: r.updated_at ?? null,
        outcomes: r.appointment_id
          ? (outcomesByAppt.get(r.appointment_id) ?? [])
          : [],
        // Sem a 0315 nada tranca no banco — e o adendo não existe ainda.
        trancada: com0315 ? anotacaoTrancada(r, concluidos, hojeBr) : false,
        adendos: adendos.map((a) => ({
          id: a.id,
          body: a.body,
          reason: adendoDe.get(a.id)?.reason ?? null,
          authorName: nomeDoAutor(a.author_id),
          createdAt: a.created_at,
        })),
      };
    });
  }

  /**
   * I7: os procedimentos PROGRAMADOS para o atendimento de agora — o que o
   * dentista precisa ver antes de dar baixa. Pega o atendimento em curso
   * (cliente chamado) e, se não houver, o próximo/último de hoje.
   */
  type TodaySession = {
    id: string;
    label: string;
    stageName: string | null;
    plannedMinutes: number | null;
    status: string;
    providerName: string | null;
  };
  let todayAttendance: {
    appointmentId: string;
    startsAt: string;
    inService: boolean;
    concluded: boolean;
    providerName: string | null;
    roomName: string | null;
    sessions: TodaySession[];
  } | null = null;
  let extraSessionOptions: {
    id: string;
    label: string;
    stageName: string | null;
    plannedMinutes: number | null;
    providerName: string | null;
  }[] = [];
  let attendanceNote: { id: string; body: string } | null = null;
  let souQuemAtendeHoje = false;
  // I7c: cronômetro do atendimento + sala de espera.
  let attendanceClock: {
    calledAt: string | null;
    checkedInAt: string | null;
  } | null = null;
  let waitingRoom: {
    clientId: string | null;
    name: string;
    checkedInAt: string;
    providerName: string | null;
  }[] = [];
  let waitingAlertMinutes: number | null = null;
  if (canViewProgress) {
    // Dia BRASILEIRO: `setHours` no servidor (UTC) começava às 21h de ontem.
    const dayStart = startOfTodayInBrazil();
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const { data: todayAppts } = await supabase
      .from("appointments")
      .select(
        "id, starts_at, attendance, status, called_at, checked_in_at, provider_user_id, called_by, provider:profiles!appointments_provider_user_id_fkey ( full_name ), room:clinic_rooms ( name )"
      )
      .eq("client_id", id)
      // OC-00172: o atendimento EM ANDAMENTO vale de qualquer dia (a recepção
      // pode iniciar hoje o horário marcado para amanhã — o Atendimento já
      // mostra assim desde o OC-00091); sem isso o Desenvolvimento Clínico
      // não abria as sessões para dar baixa.
      .or(
        `and(starts_at.gte."${dayStart.toISOString()}",starts_at.lt."${dayEnd.toISOString()}"),attendance.eq.in_service`
      )
      .not("status", "in", "(cancelled,no_show)")
      .order("starts_at")
      .returns<
        {
          id: string;
          starts_at: string;
          attendance: string | null;
          status: string;
          called_at: string | null;
          checked_in_at: string | null;
          provider_user_id: string | null;
          called_by: string | null;
          provider: { full_name: string } | { full_name: string }[] | null;
          room: { name: string } | { name: string }[] | null;
        }[]
      >();
    const list = todayAppts ?? [];
    // Em atendimento vence; senão, o primeiro ainda não concluído do dia.
    const chosen =
      list.find((a) => a.attendance === "in_service") ??
      list.find((a) => a.attendance !== "done") ??
      list[0];
    if (chosen) {
      const { data: sessRows } = await supabase
        .from("treatment_sessions")
        .select(
          "id, procedure_name, name, session_index, session_total, planned_minutes, status, stage_name, provider:profiles!treatment_sessions_planner_provider_id_fkey ( full_name )"
        )
        .eq("appointment_id", chosen.id)
        .order("plan_order", { nullsFirst: false })
        .returns<
          {
            id: string;
            procedure_name: string;
            name: string | null;
            session_index: number;
            session_total: number;
            planned_minutes: number | null;
            status: string;
            stage_name: string | null;
            provider: { full_name: string } | { full_name: string }[] | null;
          }[]
        >();
      const one2 = <T,>(v: T | T[] | null | undefined): T | null =>
        Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
      // OD5 (H4): quem atendeu — a mesma régua da baixa (0314).
      souQuemAtendeHoje =
        chosen.called_by === session.userId ||
        (chosen.called_by === null && chosen.provider_user_id === session.userId);
      todayAttendance = {
        appointmentId: chosen.id,
        startsAt: chosen.starts_at,
        inService: chosen.attendance === "in_service",
        concluded: chosen.attendance === "done",
        providerName: one2(chosen.provider)?.full_name ?? null,
        roomName: one2(chosen.room)?.name ?? null,
        sessions: (sessRows ?? []).map((s) => ({
          id: s.id,
          label: `${s.procedure_name} — ${s.name ?? `Sessão ${s.session_index} de ${s.session_total}`}`,
          stageName: s.stage_name,
          plannedMinutes: s.planned_minutes,
          status: s.status,
          providerName: one2(s.provider)?.full_name ?? null,
        })),
      };

      // I7b: sessões do cliente que NÃO estão neste atendimento e que este
      // dentista pode executar agora (dele ou ainda sem dentista definido).
      const { data: extraRows } = await supabase
        .from("treatment_sessions")
        .select(
          "id, procedure_name, name, session_index, session_total, planned_minutes, stage_name, planner_provider_id, provider:profiles!treatment_sessions_planner_provider_id_fkey ( full_name )"
        )
        .eq("client_id", id)
        .not("status", "in", "(done,cancelled)")
        .is("appointment_id", null)
        .limit(30)
        .returns<
          {
            id: string;
            procedure_name: string;
            name: string | null;
            session_index: number;
            session_total: number;
            planned_minutes: number | null;
            stage_name: string | null;
            planner_provider_id: string | null;
            provider: { full_name: string } | { full_name: string }[] | null;
          }[]
        >();
      extraSessionOptions = (extraRows ?? [])
        .filter(
          (s) =>
            !s.planner_provider_id || s.planner_provider_id === session.userId
        )
        .map((s) => ({
          id: s.id,
          label: `${s.procedure_name} — ${s.name ?? `Sessão ${s.session_index} de ${s.session_total}`}`,
          stageName: s.stage_name,
          plannedMinutes: s.planned_minutes,
          providerName: one2(s.provider)?.full_name ?? null,
        }));

      // Anotação já existente deste atendimento (uma por atendimento).
      const { data: noteRow } = await supabase
        .from("clinical_progress_notes")
        .select("id, body")
        .eq("appointment_id", chosen.id)
        .maybeSingle<{ id: string; body: string }>();
      attendanceNote = noteRow ?? null;

      // I7c: cronômetro + quem está na sala de espera agora.
      attendanceClock = {
        calledAt: chosen.called_at,
        checkedInAt: chosen.checked_in_at,
      };
      const { data: waitRows } = await supabase
        .from("appointments")
        .select(
          "client_id, checked_in_at, clients ( full_name ), provider:profiles!appointments_provider_user_id_fkey ( full_name )"
        )
        .eq("clinic_id", scheduleClinicId)
        .eq("attendance", "waiting")
        .gte("starts_at", dayStart.toISOString())
        .lt("starts_at", dayEnd.toISOString())
        .order("checked_in_at")
        .returns<
          {
            client_id: string | null;
            checked_in_at: string | null;
            clients: { full_name: string } | { full_name: string }[] | null;
            provider: { full_name: string } | { full_name: string }[] | null;
          }[]
        >();
      const oneW = <T,>(v: T | T[] | null | undefined): T | null =>
        Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
      waitingRoom = (waitRows ?? [])
        .filter((w) => w.checked_in_at)
        .map((w) => ({
          clientId: w.client_id,
          name: oneW(w.clients)?.full_name ?? "Cliente",
          checkedInAt: w.checked_in_at as string,
          providerName: oneW(w.provider)?.full_name ?? null,
        }));

      const { data: agendaRows } = await supabase
        .from("clinic_agenda_settings")
        .select("clinic_id, waiting_alert_minutes")
        .returns<{ clinic_id: string | null; waiting_alert_minutes: number | null }[]>();
      const rows = agendaRows ?? [];
      waitingAlertMinutes =
        rows.find((r) => r.clinic_id === scheduleClinicId)
          ?.waiting_alert_minutes ??
        rows.find((r) => r.clinic_id === null)?.waiting_alert_minutes ??
        20;
    }
  }
  // OD5 (H4): o Coordenador escreve a evolução (e conclui) só no atendimento
  // em que ele é o profissional; o banco confere o mesmo (0314).
  const canWriteProgress =
    escreveEvolucaoPeloPapel ||
    (hasRoleInClinic(session, scheduleClinicId, ["clinical_coordinator"]) &&
      souQuemAtendeHoje &&
      todayAttendance !== null &&
      !todayAttendance.concluded);

  // -- H4.6 A3: Procedimentos do cliente (em aberto / agendados / finalizados) --
  const canViewProcedures =
    session.isAdminMaster ||
    isPlannerAnywhere ||
    isSdr ||
    hasRoleInClinic(session, scheduleClinicId, [
      "dentist",
      "clinical_coordinator",
      "unit_manager",
      "receptionist",
    ]);
  const canRequestScheduling =
    session.isAdminMaster ||
    hasRoleInClinic(session, scheduleClinicId, ["dentist"]);
  const procedureRows: ProcedureRow[] = [];
  // Entrega 3: há procedimentos para revisar/refazer pendentes? (indicador insistente)
  let qcRedoPending = false;
  // Entrega 4: planos 100% finalizados e aprovados (controle de qualidade).
  const finishedTreatments: { label: string; at: string | null; count: number }[] =
    [];
  if (canViewProcedures) {
    // Complementa as sessões de procedimentos incluídos após o início (idempotente).
    await topupTreatmentSessions(id);
    const { data: procSessRows } = await supabase
      .from("treatment_sessions")
      .select(
        "id, item_id, procedure_name, name, status, planned_date, done_at, executed_by, plan_order, session_index, appointment:appointments!treatment_sessions_appointment_id_fkey ( starts_at, status, provider:profiles!appointments_provider_user_id_fkey ( full_name ) )"
      )
      .eq("client_id", id)
      .order("plan_order", { nullsFirst: false })
      .order("session_index")
      .returns<
        {
          id: string;
          item_id: string | null;
          procedure_name: string;
          name: string | null;
          status: "pending" | "scheduled" | "done";
          planned_date: string | null;
          done_at: string | null;
          executed_by: string | null;
          appointment:
            | {
                starts_at: string;
                status: string;
                provider:
                  | { full_name: string }
                  | { full_name: string }[]
                  | null;
              }
            | {
                starts_at: string;
                status: string;
                provider:
                  | { full_name: string }
                  | { full_name: string }[]
                  | null;
              }[]
            | null;
        }[]
      >();
    const execIds = [
      ...new Set(
        (procSessRows ?? [])
          .map((r) => r.executed_by)
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const execNames = new Map<string, string>();
    if (execIds.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", execIds);
      for (const p of people ?? []) execNames.set(p.id, p.full_name);
    }
    // Entrega 2: status do controle de qualidade (Coordenador) por procedimento.
    const procItemIds = [
      ...new Set(
        (procSessRows ?? [])
          .map((r) => r.item_id)
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const qualityByItem = new Map<
      string,
      { status: string; note: string | null; resolution: string | null }
    >();
    if (procItemIds.length > 0) {
      const { data: qrows } = await supabase
        .from("plan_quality_reviews")
        .select("item_id, status, note, resolution")
        .in("item_id", procItemIds)
        .returns<
          {
            item_id: string;
            status: string;
            note: string | null;
            resolution: string | null;
          }[]
        >();
      for (const q of qrows ?? [])
        qualityByItem.set(q.item_id, {
          status: q.status,
          note: q.note,
          resolution: q.resolution,
        });
    }
    // Entrega 3: pendência de revisão/refação (não some até 100% aprovado).
    for (const q of qualityByItem.values()) {
      if (
        q.status === "revisao" ||
        (q.status === "reprovado" &&
          (q.resolution === "redo_same" || q.resolution === "redo_other"))
      ) {
        qcRedoPending = true;
      }
    }
    // Agrupa as sessões por procedimento (item do plano).
    const sessionsByItem = new Map<string, ProcedureSession[]>();
    for (const r of procSessRows ?? []) {
      if (!r.item_id) continue;
      const ap = Array.isArray(r.appointment) ? r.appointment[0] : r.appointment;
      const provRaw = ap?.provider ?? null;
      const prov = Array.isArray(provRaw) ? provRaw[0] : provRaw;
      const isScheduled =
        ap != null && (ap.status === "scheduled" || ap.status === "confirmed");
      const state: "open" | "scheduled" | "done" =
        r.status === "done" ? "done" : isScheduled ? "scheduled" : "open";
      const list = sessionsByItem.get(r.item_id) ?? [];
      list.push({
        id: r.id,
        name: r.name,
        state,
        plannedDate: r.planned_date,
        appointmentAt: ap?.starts_at ?? null,
        providerName: prov?.full_name ?? null,
        doneAt: r.done_at,
        executorName: r.executed_by
          ? (execNames.get(r.executed_by) ?? null)
          : null,
      });
      sessionsByItem.set(r.item_id, list);
    }

    // Procedimentos = itens dos planos APROVADOS (inclui os sem sessão gerada).
    const { data: planOptRows } = await supabase
      .from("treatment_plans")
      .select(
        "id, created_at, quality_locked, quality_locked_at, complement_of_plan_id, complement_no, treatment_plan_options ( id, is_primary, sort_order, title, treatment_plan_option_items ( id, description, sort_order ) )"
      )
      .eq("client_id", id)
      .eq("status", "approved")
      .order("created_at", { ascending: true })
      .returns<
        {
          id: string;
          created_at: string;
          complement_of_plan_id: string | null;
          complement_no: number | null;
          quality_locked: boolean;
          quality_locked_at: string | null;
          treatment_plan_options: {
            id: string;
            is_primary: boolean;
            sort_order: number;
            title: string;
            treatment_plan_option_items: {
              id: string;
              description: string;
              sort_order: number;
            }[];
          }[];
        }[]
      >();

    // OC-00172 (0388): o DENTISTA não lê os itens do plano pela regra da
    // tabela — a leitura acima volta vazia para ele, e a aba mostrava 0/0 com
    // as sessões ali. Sem plano legível e com sessões, lê pela porta do banco
    // (sem preço; mesmo portão do odontograma).
    const planosLidos =
      (planOptRows ?? []).length === 0 && (procSessRows ?? []).length > 0
        ? await planosPelaPorta(supabase, id)
        : (planOptRows ?? []);

    // AP64 (0358): o complemento entra depois de VENDIDO (negociação aceita),
    // com o nome dele; antes disso ele aparece só no próprio plano.
    const planosDosProcedimentos = planosLidos.filter(
      (pl) => !pl.complement_of_plan_id || commercialByPlan[pl.id]?.status === "aceita"
    );
    let numeroDoPlano = 0;
    planosDosProcedimentos.forEach((pl) => {
      const planNo = pl.complement_of_plan_id ? 0 : ++numeroDoPlano;
      const opts = pl.treatment_plan_options ?? [];
      // Opção executada: a que tem sessões; senão a principal; senão a primeira.
      const chosen =
        opts.find((o) =>
          (o.treatment_plan_option_items ?? []).some((i) =>
            sessionsByItem.has(i.id)
          )
        ) ??
        opts.find((o) => o.is_primary) ??
        [...opts].sort((a, b) => a.sort_order - b.sort_order)[0];
      if (!chosen) return;
      const planLabel = `${pl.complement_of_plan_id ? `Complemento ${pl.complement_no ?? ""}` : `Plano ${planNo}`}${chosen.title ? ` · ${chosen.title}` : ""}`;
      const items = [...(chosen.treatment_plan_option_items ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      );
      if (pl.quality_locked) {
        finishedTreatments.push({
          label: planLabel,
          at: pl.quality_locked_at,
          count: items.length,
        });
      }
      for (const it of items) {
        const sessions = sessionsByItem.get(it.id) ?? [];
        const state: ProcedureRow["state"] =
          sessions.length === 0
            ? "none"
            : sessions.every((s) => s.state === "done")
              ? "done"
              : sessions.some((s) => s.state === "scheduled")
                ? "scheduled"
                : "open";
        const q = qualityByItem.get(it.id);
        procedureRows.push({
          itemId: it.id,
          procedureName: it.description,
          planId: pl.id,
          planLabel,
          state,
          qualityStatus: (q?.status as ProcedureRow["qualityStatus"]) ?? null,
          qualityNote: q?.note ?? null,
          sessions,
          executorName: sessions.find((s) => s.executorName)?.executorName ?? null,
        });
      }
    });
  }

  // -- H4.6 C: documentos clínicos (prescrição/atestado/declaração/orientações) --
  const canEmitDocuments =
    session.isAdminMaster ||
    hasRoleInClinic(session, scheduleClinicId, [
      "dentist",
      "clinical_coordinator",
    ]);
  const canViewDocuments = canEmitDocuments || canViewClinical;
  // ZS2: assinatura digital — enviar e ver os pacotes do paciente (matriz).
  // AP178: perguntado ao banco (`signature_can`), que conta a função da
  // Franqueadora com acesso à unidade.
  const [podeEnviarNaUnidade, canSeeSignatures] = signatureClinicId
    ? await Promise.all([
        podeNoBanco(supabase, "acao.assinaturas.enviar", signatureClinicId),
        podeNoBanco(supabase, "acao.assinaturas.visualizar", signatureClinicId),
      ])
    : [false, false];
  const canSendSignature = client.status === "active" && podeEnviarNaUnidade;
  let documentItems: ClinicalDocumentItem[] = [];
  let documentTemplates: DocumentTemplate[] = [];
  if (canViewDocuments) {
    const { data: docRows } = await supabase
      .from("clinical_documents")
      .select("id, kind, title, created_at, author_id")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          kind: DocumentKind;
          title: string;
          created_at: string;
          author_id: string;
        }[]
      >();
    const docAuthorIds = [
      ...new Set(
        (docRows ?? [])
          .map((r) => r.author_id)
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const docAuthorNames = new Map<string, string>();
    if (docAuthorIds.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", docAuthorIds);
      for (const p of people ?? []) docAuthorNames.set(p.id, p.full_name);
    }
    documentItems = (docRows ?? []).map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      createdAt: r.created_at,
      authorName: r.author_id
        ? (docAuthorNames.get(r.author_id) ?? null)
        : null,
    }));

    if (canEmitDocuments) {
      const { data: tplRows } = await supabase
        .from("document_templates")
        .select("id, kind, title, body, clinic_id")
        .eq("is_active", true)
        .order("kind")
        .order("title")
        .returns<
          {
            id: string;
            kind: DocumentKind;
            title: string;
            body: string;
            clinic_id: string | null;
          }[]
        >();
      documentTemplates = (tplRows ?? []).map((t) => ({
        id: t.id,
        kind: t.kind,
        title: t.title,
        body: t.body,
        clinicId: t.clinic_id,
      }));
    }
  }

  // -- H4.6 D: pedidos ao coordenador (reavaliação / revisão do plano) --
  const canCreateRequest =
    session.isAdminMaster ||
    hasRoleInClinic(session, scheduleClinicId, ["dentist"]);
  const canResolveRequest =
    session.isAdminMaster ||
    hasRoleInClinic(session, scheduleClinicId, ["clinical_coordinator"]);
  const canViewRequests =
    canCreateRequest || canResolveRequest || isPlannerAnywhere || canViewClinical;
  let clinicalRequests: ClinicalRequestItem[] = [];
  if (canViewRequests) {
    const { data: reqRows } = await supabase
      .from("clinical_requests")
      .select(
        "id, kind, body, status, requested_by, resolved_by, resolved_at, resolution_note, created_at"
      )
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          kind: ClinicalRequestKind;
          body: string;
          status: "open" | "resolved";
          requested_by: string;
          resolved_by: string | null;
          resolved_at: string | null;
          resolution_note: string | null;
          created_at: string;
        }[]
      >();
    const reqIds = (reqRows ?? []).map((r) => r.id);
    const mediaByReq = new Map<string, RequestMediaItem[]>();
    if (reqIds.length > 0) {
      const { data: rmRows } = await supabase
        .from("clinical_request_media")
        .select("id, request_id, storage_path, original_name")
        .in("request_id", reqIds)
        .order("created_at")
        .returns<
          {
            id: string;
            request_id: string;
            storage_path: string;
            original_name: string | null;
          }[]
        >();
      for (const m of rmRows ?? []) {
        let url: string | null = null;
        if (m.storage_path) {
          const { data: signed } = await supabase.storage
            .from(CLINICAL_BUCKET)
            .createSignedUrl(m.storage_path, 3600);
          url = signed?.signedUrl ?? null;
        }
        const list = mediaByReq.get(m.request_id) ?? [];
        list.push({ id: m.id, name: m.original_name ?? "arquivo", url });
        mediaByReq.set(m.request_id, list);
      }
    }
    const reqPersonIds = [
      ...new Set(
        (reqRows ?? [])
          .flatMap((r) => [r.requested_by, r.resolved_by])
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const reqPersonNames = new Map<string, string>();
    if (reqPersonIds.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", reqPersonIds);
      for (const p of people ?? []) reqPersonNames.set(p.id, p.full_name);
    }
    clinicalRequests = (reqRows ?? []).map((r) => ({
      id: r.id,
      kind: r.kind,
      body: r.body,
      status: r.status,
      requesterName: reqPersonNames.get(r.requested_by) ?? null,
      createdAt: r.created_at,
      resolvedByName: r.resolved_by
        ? (reqPersonNames.get(r.resolved_by) ?? null)
        : null,
      resolvedAt: r.resolved_at,
      resolutionNote: r.resolution_note,
      media: mediaByReq.get(r.id) ?? [],
    }));
  }

  // -- H4.12: câmera intraoral — captura de imagem (Coordenador e Dentista) --
  const canCaptureImage =
    session.isAdminMaster ||
    hasRoleInClinic(session, scheduleClinicId, [
      "clinical_coordinator",
      "dentist",
    ]);
  // O Coordenador já vê a galeria completa na aba Clínico (ClinicalSection); o
  // Dentista não — então mostramos a galeria de imagens aqui só para ele.
  const showImagesGallery =
    !canViewClinical &&
    hasRoleInClinic(session, scheduleClinicId, ["dentist"]);
  let captureConsent = consentInfo != null;
  let clinicalImages: ClinicalImageItem[] = [];
  if (canCaptureImage && !canViewClinical) {
    const { data: consentRows } = await supabase
      .from("client_consents")
      .select("id")
      .eq("client_id", id)
      .is("revoked_at", null)
      .limit(1);
    captureConsent = (consentRows?.length ?? 0) > 0;
  }
  if (showImagesGallery) {
    const { data: imgRows } = await supabase
      .from("clinical_media")
      .select("id, kind, original_name, display_name, storage_path")
      .eq("client_id", id)
      .in("kind", ["photo", "radiograph", "scan"])
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          kind: string;
          original_name: string | null;
          display_name: string | null;
          storage_path: string | null;
        }[]
      >();
    clinicalImages = await Promise.all(
      (imgRows ?? []).map(async (m) => {
        let url: string | null = null;
        if (m.storage_path) {
          const { data: signed } = await supabase.storage
            .from(CLINICAL_BUCKET)
            .createSignedUrl(m.storage_path, 3600);
          url = signed?.signedUrl ?? null;
        }
        return {
          id: m.id,
          url,
          kind: m.kind,
          name: m.display_name ?? m.original_name ?? "Imagem",
        };
      })
    );
  }

  // -- Anamnese A4: obrigatória na 1ª consulta; na reavaliação (Fase 6), exige
  // atualização se a última versão tem mais de 12 meses.
  const anamnesisCutoff = new Date();
  anamnesisCutoff.setFullYear(anamnesisCutoff.getFullYear() - 1);
  const anamnesisMissing = canViewAnamnesis && anamnesisFills.length === 0;
  const latestAnamnesisAt = anamnesisFills.reduce(
    (max, g) => Math.max(max, new Date(g.current.filledAt).getTime()),
    0
  );
  const anamnesisOutdated =
    anamnesisFills.length > 0 && latestAnamnesisAt < anamnesisCutoff.getTime();
  const isReeval = client.journey_phase === "reevaluation";
  const isFirstConsult = client.journey_phase === "clinical_conversion";
  const anamnesisNudge =
    !canEditClinical
      ? null
      : anamnesisMissing && (isFirstConsult || isReeval)
        ? "A anamnese ainda não foi preenchida — é obrigatória nesta consulta."
        : isReeval && anamnesisOutdated
          ? "Reavaliação: a anamnese tem mais de 12 meses. Atualize-a com o paciente."
          : null;

  // -- Plano de tratamento (Etapa 5 — Centro de Planejamento). O plano pertence
  // à unidade de origem do cliente; o Planner edita, o Coordenador/Gerente leem.
  const canEditPlanning = session.isAdminMaster || isPlannerAnywhere;
  // D6 (0312): MONTAR o plano é do Planner e do titular. `canEditPlanning`
  // segue valendo para VER o plano e o cockpit (o Admin continua vendo tudo).
  const podeMontarPlano = Boolean(session.isOwner) || isPlannerAnywhere;
  const canViewPlanning =
    canEditPlanning ||
    hasRoleInClinic(session, client.clinic_id, [
      "clinical_coordinator",
      "unit_manager",
    ]);
  // The clinic's Coordenador (or Admin) approves/returns the submitted plan.
  const canReviewPlan =
    session.isAdminMaster ||
    hasRoleInClinic(session, client.clinic_id, ["clinical_coordinator"]);
  // Fase 2 — quem pode mover cada situação do ciclo de vida do plano.
  const lifecycleCaps = {
    presentation: canEditPlanning,
    commercial:
      session.isAdminMaster ||
      hasRoleInClinic(session, client.clinic_id, ["commercial_consultant"]),
    treatment:
      session.isAdminMaster ||
      hasRoleInClinic(session, client.clinic_id, [
        "dentist",
        "clinical_coordinator",
        "receptionist",
        "unit_manager",
      ]),
  };
  let plans: TreatmentPlan[] = [];
  const protocolByProcedure: Record<string, ProtocolRef> = {};
  const realStatsByProcedure: Record<string, RealStat> = {};
  if (canViewPlanning) {
    // Carrega TODOS os planos do cliente (nenhum é escondido/apagado).
    plans = await loadClientPlans(id);

    // Protocolos (Rede + unidade do cliente) — base de sessões/tempo (E3).
    const { data: protoRows } = await supabase
      .from("procedure_sessions")
      .select("procedure_id, clinic_id, estimated_minutes")
      .or(`clinic_id.is.null,clinic_id.eq.${client.clinic_id}`)
      .returns<
        {
          procedure_id: string;
          clinic_id: string | null;
          estimated_minutes: number;
        }[]
      >();
    const proto = new Map<
      string,
      { net: { count: number; minutes: number }; unit: { count: number; minutes: number } }
    >();
    for (const r of protoRows ?? []) {
      const e =
        proto.get(r.procedure_id) ??
        { net: { count: 0, minutes: 0 }, unit: { count: 0, minutes: 0 } };
      if (r.clinic_id === null) {
        e.net.count += 1;
        e.net.minutes += r.estimated_minutes;
      } else {
        e.unit.count += 1;
        e.unit.minutes += r.estimated_minutes;
      }
      proto.set(r.procedure_id, e);
    }
    for (const [pid, e] of proto) {
      protocolByProcedure[pid] = {
        network: e.net.count > 0 ? e.net : null,
        unit: e.unit.count > 0 ? e.unit : null,
      };
    }

    // Médias REALIZADAS por procedimento na unidade do cliente (E5).
    const { data: statRows } = await supabase.rpc("procedure_real_stats", {
      p_clinic_id: client.clinic_id,
      p_procedure_ids: null,
    });
    for (const r of (statRows ?? []) as {
      procedure_id: string;
      avg_sessions: number;
      avg_total_minutes: number;
      sample: number;
    }[]) {
      realStatsByProcedure[r.procedure_id] = {
        avgSessions: Number(r.avg_sessions),
        avgTotalMinutes: Number(r.avg_total_minutes),
        sample: Number(r.sample),
      };
    }
  }

  // -- H4.6 B2: resumo do plano SEM valores para o Dentista (que não vê a
  // PlanningSection com orçamento). Diagnóstico + procedimentos por etapa.
  const showPlanSummary =
    !canViewPlanning && hasRoleInClinic(session, scheduleClinicId, ["dentist"]);
  let planSummary: {
    diagnosis: string | null;
    objectives: string | null;
    optionTitle: string | null;
    stages: PlanSummaryStage[];
  } | null = null;
  if (showPlanSummary) {
    const { data: planRows } = await supabase
      .from("treatment_plans")
      .select("id, diagnosis, objectives")
      .eq("client_id", id)
      .eq("status", "approved")
      // AP64 (0355): o resumo é do plano do cliente, não do complemento.
      .is("complement_of_plan_id", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<{ id: string; diagnosis: string | null; objectives: string | null }[]>();
    const plan = planRows?.[0];
    if (plan) {
      const { data: optRows } = await supabase
        .from("treatment_plan_options")
        .select("id, is_primary, title, review_status, sort_order")
        .eq("plan_id", plan.id)
        .order("is_primary", { ascending: false })
        .order("sort_order")
        .returns<
          {
            id: string;
            is_primary: boolean;
            title: string;
            review_status: "pending" | "approved" | "rejected";
            sort_order: number;
          }[]
        >();
      const option =
        (optRows ?? []).find((o) => o.review_status === "approved") ??
        (optRows ?? [])[0];
      if (option) {
        const [{ data: sumItems }, { data: sumStages }] = await Promise.all([
          supabase
            .from("treatment_plan_option_items")
            .select(
              "id, description, quantity, planned_sessions, stage_id, suggested_provider_id, sort_order"
            )
            .eq("option_id", option.id)
            .order("sort_order")
            .returns<
              {
                id: string;
                description: string;
                quantity: number;
                planned_sessions: number | null;
                stage_id: string | null;
                suggested_provider_id: string | null;
                sort_order: number;
              }[]
            >(),
          supabase
            .from("treatment_plan_stages")
            .select("id, name, sort_order")
            .eq("option_id", option.id)
            .order("sort_order")
            .returns<{ id: string; name: string; sort_order: number }[]>(),
        ]);
        const provIds = [
          ...new Set(
            (sumItems ?? [])
              .map((i) => i.suggested_provider_id)
              .filter((x): x is string => Boolean(x))
          ),
        ];
        const provNames = new Map<string, string>();
        if (provIds.length > 0) {
          const { data: people } = await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", provIds);
          for (const p of people ?? []) provNames.set(p.id, p.full_name);
        }
        const stageMeta = new Map<string, { name: string; order: number }>();
        for (const st of sumStages ?? [])
          stageMeta.set(st.id, { name: st.name, order: st.sort_order });
        const groups = new Map<
          string,
          { name: string; order: number; items: PlanSummaryStage["items"] }
        >();
        for (const it of sumItems ?? []) {
          const key = it.stage_id ?? "__none__";
          const meta = it.stage_id ? stageMeta.get(it.stage_id) : undefined;
          const entry = groups.get(key) ?? {
            name: meta?.name ?? "",
            order: it.stage_id ? (meta?.order ?? 999) : 1000,
            items: [],
          };
          entry.items.push({
            description: it.description,
            quantity: it.quantity,
            sessions: it.planned_sessions,
            providerName: it.suggested_provider_id
              ? (provNames.get(it.suggested_provider_id) ?? null)
              : null,
          });
          groups.set(key, entry);
        }
        planSummary = {
          diagnosis: plan.diagnosis,
          objectives: plan.objectives,
          optionTitle: option.title,
          stages: [...groups.values()]
            .sort((a, b) => a.order - b.order)
            .map((g) => ({ name: g.name, items: g.items })),
        };
      }
    }
  }

  // SQ3: o Coordenador lê a sequência pelo plano; o Consultor, que não abre o
  // editor, lê a do plano que vale. Quem não tem acesso recebe vazio do banco.
  const sequencias = canViewPlanning ? await carregarSequencias(plans) : {};
  // O Consultor tem o papel na Franqueadora, com escopo de unidades (OC-00007).
  const ehConsultorDaUnidade =
    !canViewPlanning &&
    (await hasRoleWithScopeForClinic(session, client.clinic_id, ["commercial_consultant"]));
  const planosDoConsultor = ehConsultorDaUnidade ? await loadClientPlans(id) : [];
  const planoDoConsultor = planoQueAbre(planosDoConsultor);
  const sequenciaDoConsultor =
    planoDoConsultor?.status === "approved"
      ? ((await carregarSequencias([planoDoConsultor]))[planoDoConsultor.id] ?? []).filter(
          (o) => planoDoConsultor.options.find((p) => p.id === o.id)?.reviewStatus !== "rejected"
        )
      : [];

  // Catálogo de preços com o preço efetivo da unidade do cliente (para o Planner
  // montar o orçamento). Só carregado para quem edita o plano.
  let priceCatalog: PricedProcedure[] = [];
  if (canEditPlanning) {
    const [{ data: procRows }, { data: priceRows }] = await Promise.all([
      supabase
        .from("procedures")
        .select(
          "id, code, tuss_code, name, specialty, default_price_cents, min_price_cents, max_price_cents, pillar, estimated_minutes, is_active"
        )
        .eq("is_active", true)
        .order("specialty", { nullsFirst: true })
        .order("name")
        .returns<
          {
            id: string;
            code: string | null;
            tuss_code: string | null;
            name: string;
            specialty: string | null;
            default_price_cents: number;
            min_price_cents: number | null;
            max_price_cents: number | null;
            pillar: MethodologyPillar | null;
            estimated_minutes: number | null;
            is_active: boolean;
          }[]
        >(),
      supabase
        .from("clinic_procedure_prices")
        .select("procedure_id, price_cents")
        .eq("clinic_id", client.clinic_id)
        .returns<{ procedure_id: string; price_cents: number }[]>(),
    ]);
    const procedures: Procedure[] = (procRows ?? []).map((p) => ({
      id: p.id,
      code: p.code,
      tussCode: p.tuss_code,
      name: p.name,
      specialty: p.specialty,
      defaultPriceCents: p.default_price_cents,
      minPriceCents: p.min_price_cents,
      maxPriceCents: p.max_price_cents,
      pillar: p.pillar,
      estimatedMinutes: p.estimated_minutes,
      isActive: p.is_active,
    }));
    const overrides: UnitPrice[] = (priceRows ?? []).map((r) => ({
      procedureId: r.procedure_id,
      priceCents: r.price_cents,
    }));
    priceCatalog = resolveProcedurePrices(procedures, overrides);
  }

  // H4.5 Pedido 1: profissionais (dentistas) da unidade do cliente, para o
  // Planner indicar quem realiza cada procedimento.
  let planProviderOptions: { id: string; name: string }[] = [];
  if (canEditPlanning) {
    const sched = await getUnitSchedulingData(client.clinic_id);
    planProviderOptions = sched.staff
      .filter((s) => s.roles.includes("dentist"))
      .map((s) => ({ id: s.userId, name: s.name }));
  }

  // -- Apresentação do plano (entrada): Planner monta, Comercial apresenta --
  const canPresent =
    session.isAdminMaster ||
    isPlannerAnywhere ||
    (await hasRoleWithScopeForClinic(session, client.clinic_id, [
      "commercial_consultant",
      "clinical_coordinator",
      "unit_manager",
    ]));
  let hasApprovedPlan = plans.some((p) => p.status === "approved");
  let planoAprovadoNaoConferido = false;
  if (plans.length === 0 && canPresent) {
    const aprovados = contagemConfirmada(
      await supabase
        .from("treatment_plans")
        .select("id", { count: "exact", head: true })
        .eq("client_id", client.id)
        .eq("status", "approved")
    );
    hasApprovedPlan = (aprovados ?? 0) > 0;
    // AP136: não deu para conferir ≠ "não tem plano aprovado". O atalho da
    // apresentação aparece (a tela de destino confere de novo); o envio para
    // assinatura continua exigindo a confirmação.
    planoAprovadoNaoConferido = aprovados === null;
  }

  // -- Odontograma (OD1): quem vê = quem lida com o caso clínico ou o
  // apresenta (decisão do dono, D8: o Assistente comercial NÃO vê; recepção e
  // SDR também não). OD2: a aba mostra as marcas; sugerir e definir são nos
  // cockpits do Coordenador e do Planner.
  const canViewOdontograma = canViewAnamnesis || canPresent;
  // Leitura que falha não vira desenho vazio: `carregarOdontograma` devolve
  // nulo e a aba diz que não carregou.
  const odontograma = canViewOdontograma
    ? await carregarOdontograma(client.id, client.birth_date)
    : null;
  const odontogramaErro = canViewOdontograma && !odontograma;
  // OD6 (J2/J3): a linha do tempo clínica e quem gera o prontuário completo.
  const linhaDoTempo = canViewAnamnesis ? await carregarLinhaDoTempo(client.id, odontograma) : [];
  const podeGerarProntuario =
    session.isAdminMaster || hasRoleInClinic(session, client.clinic_id, ["unit_manager"]);
  // OD5: a sessão herda o dente do item (leitura própria, 0314 — o dentista
  // não lê os itens do plano). Vale no painel de sessões e no atendimento.
  if (odontograma) {
    const nomeDaRegiao = (c: string) => odontograma.regioes.find((r) => r.code === c)?.name;
    const localPorSessao = new Map(
      odontograma.sessoes.map((s) => [s.sessionId, localDaSessao(s, nomeDaRegiao)])
    );
    for (const s of treatmentSessions) s.local = localPorSessao.get(s.id) ?? null;
    if (todayAttendance) {
      for (const s of todayAttendance.sessions) s.label = rotuloDaSessao(s.label, localPorSessao.get(s.id) ?? null);
    }
    for (const s of extraSessionOptions) s.label = rotuloDaSessao(s.label, localPorSessao.get(s.id) ?? null);
  }
  // OD3: o plano por dente precisa das regras dos procedimentos (para o
  // Planner lançar com o dente e para o desenho de cada opção).
  const regrasDoPlano = odontograma && canViewPlanning ? await carregarRegrasDoPlano() : null;
  const odontoDoPlano =
    odontograma && regrasDoPlano ? { dados: odontograma, regras: regrasDoPlano } : undefined;
  // 0324: os grupos de procedimentos (o "+ Grupo" do plano) — só para quem
  // monta. Leitura que falha = sem o botão; o lançamento à mão segue igual.
  const gruposDoPlano =
    canViewPlanning && podeMontarPlano ? (await carregarGrupos(supabase, { soAtivos: true })).grupos : [];
  // OD3: o vermelho da aba Odontograma = o plano que VALE (D4). OD5: só o que
  // ainda FALTA — o item feito vira o efeito (azul) pelo `feitos`.
  const marcasDoPlanoVigente =
    odontograma && regrasDoPlano
      ? marcasDoPlano(
          itensDoPlanoVigente(plans)
            .filter((it) => !odontograma.feitos.some((f) => f.itemId === it.id))
            .map((it) => ({
            toothCode: it.toothCode ?? null,
            faceCodes: it.faceCodes ?? [],
            procedureId: it.procedureId,
            description: it.description,
          })),
          regrasDoPlano,
          odontograma.situacoes
        )
      : [];
  // D7 (decisão do dono): o Gerente vê o preço item a item; o Coordenador só
  // os totais (F4).
  const podeVerPrecosDoPlano =
    session.isAdminMaster || (await hasRoleWithScopeForClinic(session, client.clinic_id, ["unit_manager"]));
  const marcasDaMiniatura = odontograma
    ? marcasDoDesenho(odontograma.achados ?? [], odontograma.situacoes, "todos", odontograma.feitos)
    : [];
  const sugestoesPendentes = odontograma ? pendentes(odontograma.achados ?? []).length : 0;
  // Atos clínicos do odontograma (D6): Admin que não é o titular só vê.
  const podeSugerirNoOdontograma = podeSugerirOdontograma(session, [
    client.clinic_id,
    scheduleClinicId,
  ]);
  const podeDefinirNoOdontograma = podeDefinirOdontograma(session, isPlannerAnywhere);

  // Programas do cliente (Empresarial + PPR+): benefícios que entram no
  // orçamento. Vale o melhor dos dois, procedimento a procedimento.
  const isProgramMember =
    (Boolean(client.empresarial_company_id) &&
      client.empresarial_active !== false) ||
    Boolean(ppr.current);
  const program = isProgramMember ? await loadClientPrograms(client.id) : null;
  const usage = isProgramMember ? await loadClientUsage(client.id) : null;

  // A aba em que a ficha abre: o aviso (`?aba=`) manda; sem aviso, o papel
  // de quem abre decide (28/10/2026).
  const abaInicial = abaInicialDoProntuario({
    abaPedida: initialTab,
    isAdminMaster: session.isAdminMaster,
    rolesNaUnidade: session.rolesByClinic[scheduleClinicId] ?? clinicRoles,
    isPlannerAnywhere,
  });
  // VD3: venda direta aberta (falta pagamento, termo ou recebimento) aparece
  // no "Precisa de atenção" de quem pode fechar, com o Continuar.
  const situacaoDaVenda = (s: (typeof clientDirectSales.sales)[number]) => ({
    cancelled: s.cancelled,
    closed: s.status === "concluida",
    finalCents: s.finalCents,
    paymentMethod: s.paymentMethod,
    contractSigned: s.contractSigned,
    paymentConfirmed: s.paymentConfirmed,
  });
  const vendasDiretasAbertas = clientDirectSales.sales.filter((s) => {
    const etapa = etapaDoCaixa(situacaoDaVenda(s));
    return s.canClose && (etapa === "pagamento" || etapa === "fechamento");
  });
  // O painel "Precisa de atenção" conta o que vai mostrar.
  const avisosDaFicha =
    vendasDiretasAbertas.length +
    fechamentos.length +
    (abandono ? 1 : 0) +
    termosComRiscos.length +
    anamnesisAlerts.length +
    (anamnesisNudge ? 1 : 0) +
    (qcRedoPending ? 1 : 0) +
    (lateInstallmentCount > 0 ? 1 : 0) +
    (registrationGaps.length > 0 ? 1 : 0) +
    (cpfsInvalidos.length > 0 ? 1 : 0) +
    (sugestaoDePpr ? 1 : 0);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-8">
      <div className="relative overflow-hidden rounded-xl border bg-card p-4 sm:p-5">
        <RisarteMark className="pointer-events-none absolute -top-6 -right-4 h-28 text-gold/10" />
        <div className="relative flex flex-col gap-4">
          {/* Linha 1: identidade à esquerda, ações à direita. */}
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="flex min-w-0 items-start gap-3 sm:gap-4">
              <div
                className={cn(
                  "flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-gold-forte",
                  isBirthdayToday &&
                    "ring-2 ring-gold ring-offset-2 ring-offset-card"
                )}
                aria-hidden
              >
                {initialsOf(client.full_name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                    {client.full_name}
                  </h1>
                  {client.code && (
                    <span className="rounded-md bg-gold/15 px-2 py-0.5 font-mono text-xs font-medium text-gold-tinta">
                      {client.code}
                    </span>
                  )}
                  <Badge
                    variant={
                      client.status === "active" ? "secondary" : "outline"
                    }
                  >
                    {STATUS_LABELS[client.status as keyof typeof STATUS_LABELS]}
                  </Badge>
                  <SeloEmAtraso dias={diasDeAtraso} />
                  {client.staff_member_id &&
                    (client.risartano_active === false ? (
                      <Badge
                        variant="outline"
                        className="border-gold/50 text-muted-foreground"
                      >
                        ★ Ex-Risartano (inativo)
                      </Badge>
                    ) : (
                      <Badge className="bg-gold/20 text-gold-tinta">
                        ★ É um Risartano
                      </Badge>
                    ))}
                  {viewerIsFormerClinicOnly && (
                    <Badge variant="destructive">
                      Transferido para{" "}
                      {currentClinicEntry?.clinics?.name ?? "outra unidade"}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cliente desde{" "}
                  {new Date(client.created_at).toLocaleDateString("pt-BR", { timeZone: BRAZIL_TIME_ZONE })}
                  {clientTime && (
                    <span className="text-foreground/70"> ({clientTime})</span>
                  )}
                  {creatorName && <> · cadastrado por {creatorName}</>}
                </p>
              </div>
            </div>

            {(canScheduleFromFicha ||
              ((hasApprovedPlan || planoAprovadoNaoConferido) && canPresent) ||
              directSale.canLaunch ||
              (pprOffer.canSell && !pprOffer.membership) ||
              podeIndicarNaFicha ||
              canSendSignature) && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {podeIndicarNaFicha && (
                  <IndicaNaFicha
                    session={session}
                    cliente={{ id: client.id, nome: client.full_name, codigo: client.code ?? null }}
                    unidadeId={scheduleClinicId}
                  />
                )}
                {/* PPR3: oferecer o programa de prevenção. Quem já participa
                    tem o mini-cartão do PPR+ logo abaixo (com "Ver adesão"):
                    o botão não repete a situação no cabeçalho (28/10/2026). */}
                {!pprOffer.membership && (
                  <PprOfferButton
                    clientId={client.id}
                    clientName={client.full_name}
                    clinicId={scheduleClinicId}
                    origin="venda_direta"
                    context={pprOffer}
                  />
                )}
                {/* VD2: venda direta ao lado de "Novo agendamento". */}
                {directSale.canLaunch && (
                  <BotaoVendaDireta
                    clientId={client.id}
                    clientName={client.full_name}
                  />
                )}
                {canScheduleFromFicha && (
                  <AppointmentFormDialog
                    clients={[
                      {
                        id: client.id,
                        full_name: client.full_name,
                        inactive: client.status !== "active",
                      },
                    ]}
                    staff={fichaStaff}
                    config={fichaConfig}
                    initialClientId={client.id}
                    fixedClinicId={scheduleClinicId}
                    trigger={<Button size="sm">Novo agendamento</Button>}
                  />
                )}
                {(hasApprovedPlan || planoAprovadoNaoConferido) && canPresent && (
                  <Button
                    size="sm"
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={`/apresentacao/${client.id}`} />}
                  >
                    Apresentação
                  </Button>
                )}
                {/* ZS2: enviar documentos para assinatura digital (ZapSign). */}
                {canSendSignature && (
                  <EnviarParaAssinaturaDialog
                    clientId={client.id}
                    clinicId={signatureClinicId}
                    origin={{ type: "client", id: client.id }}
                  />
                )}
              </div>
            )}
          </div>

          {/* Linha 2: pílulas. Fase e Pilar (jornada) em destaque com cor; os
              dados pessoais ficam neutros mas com ícone colorido para diferenciar. */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
              style={phaseTintStyle(client.journey_phase as JourneyPhase)}
            >
              <Route className="size-3.5 shrink-0" />
              Fase: {PHASE_LABELS[client.journey_phase as JourneyPhase]}
            </span>
            {client.methodology_pillar && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold-tinta">
                <Sparkles className="size-3.5 shrink-0 text-gold-tinta" />
                Pilar:{" "}
                {PILLAR_LABELS[client.methodology_pillar as MethodologyPillar]}
              </span>
            )}
            {/* Miniatura do odontograma: abre a aba (OD1). */}
            {odontograma && (
              <Link
                href={`/prontuarios/${client.id}?aba=odontograma`}
                title="Abrir o odontograma"
                className="inline-flex items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-0.5 text-xs text-foreground/80 transition-colors hover:bg-muted"
              >
                <Odontograma
                  modo="compact"
                  denticaoInicial={odontograma.denticao}
                  nomes={odontograma.nomes}
                  faces={odontograma.faces}
                  marcas={marcasDaMiniatura}
                  className="w-16"
                />
                Odontograma
                {sugestoesPendentes > 0 && (
                  <span
                    className="rounded-full border border-dashed border-amber-400 bg-amber-50 px-1.5 text-[10px] font-medium text-amber-800"
                    title="Sugestões do Coordenador esperando o Planner definir"
                  >
                    {sugestoesPendentes} a definir
                  </span>
                )}
              </Link>
            )}
            <span className="mx-0.5 hidden h-4 w-px bg-border sm:block" />
            {clinicName && (
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-1 text-xs text-foreground/80">
                <Building2 className="size-3.5 shrink-0 text-sky-600" />
                {clinicName}
              </span>
            )}
            {birthText && (
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-1 text-xs text-foreground/80">
                <CalendarDays className="size-3.5 shrink-0 text-rose-500" />
                Nasc. {birthText}
              </span>
            )}
            {shortAgeText && (
              <span
                title={ageText || undefined}
                className="inline-flex items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-1 text-xs text-foreground/80"
              >
                <Cake className="size-3.5 shrink-0 text-emerald-600" />
                {shortAgeText}
              </span>
            )}
          </div>

          {isBirthdayToday && (
            <div className="flex items-center gap-2">
              <Badge className="bg-gold/20 text-gold-tinta">
                🎉 Aniversário hoje
              </Badge>
              <BirthdayWhatsAppButton
                fullName={client.full_name}
                phone={client.phone}
              />
            </div>
          )}
        </div>
      </div>

      {/* 28/10/2026: tudo o que pede ação num painel só, uma linha por aviso,
          com o botão da ação ao lado. Sem nada, o painel não aparece. */}
      {vendaPedida &&
        clientDirectSales.sales.some((s) => s.id === vendaPedida) && (
          <CaixaPeloEndereco
            key={vendaPedida}
            clientId={client.id}
            clientName={client.full_name}
            saleId={vendaPedida}
          />
        )}
      <AtencaoPainel quantos={avisosDaFicha}>
        {vendasDiretasAbertas.map((s) => (
          <AtencaoItem
            key={s.id}
            tom="ambar"
            titulo={`Venda direta ${s.code ?? ""} em aberto — ${oQueFalta(situacaoDaVenda(s))}`}
            acao={{ href: `/prontuarios/${client.id}?venda=${s.id}`, rotulo: "Continuar" }}
          >
            {formatBRL(s.finalCents)} · {s.items.length} procedimento(s). Só é
            venda com o termo assinado e o pagamento confirmado.
          </AtencaoItem>
        ))}
        <FimDoTratamento
          clientId={client.id}
          fechamentos={fechamentos}
          userId={session.userId}
          ehCoordenador={session.isAdminMaster || clinicRoles.includes("clinical_coordinator")}
          ehRecepcao={session.isAdminMaster || clinicRoles.includes("receptionist")}
          clienteNaFase5={client.journey_phase === "treatment_start"}
          hoje={hojeBr}
          horarioAtual={horarioAtual}
          clientName={client.full_name}
        />
        <AbandonoNaFicha
          clientId={client.id}
          abandono={abandono}
          agoraMs={agoraDaFicha}
          hoje={hojeBr}
          ehRecepcao={session.isAdminMaster || clinicRoles.includes("receptionist")}
          ehCoordenador={session.isAdminMaster || clinicRoles.includes("clinical_coordinator")}
          ehGerente={session.isAdminMaster || clinicRoles.includes("unit_manager")}
        />
        <RiscosDoCancelamento
          clientId={client.id}
          termos={termosComRiscos}
          ehCoordenador={session.isAdminMaster || clinicRoles.includes("clinical_coordinator")}
          hoje={hojeBr}
        />
        {/* OC-00062: o alerta diz O QUE foi marcado (ex.: "AIDS"). */}
        {anamnesisAlerts.map((a, i) => (
          <AtencaoItem
            key={i}
            icone={HeartPulse}
            titulo={a.message}
            acao={{ href: `/prontuarios/${client.id}?aba=clinico#anamnese`, rotulo: "Ver anamnese", aba: "clinico", secao: "anamnese" }}
          >
            {(a.itens.length > 0 || a.detalhe) && (
              <span className="flex flex-wrap items-center gap-1.5">
                {a.itens.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-destructive/40 bg-background px-2 py-0.5 text-xs font-medium text-destructive"
                  >
                    {item}
                  </span>
                ))}
                {a.detalhe && (
                  <span>
                    {a.itens.length > 0 ? "· " : ""}
                    {a.detalhe}
                  </span>
                )}
              </span>
            )}
          </AtencaoItem>
        ))}
        {anamnesisNudge && (
          <AtencaoItem
            icone={ClipboardList}
            tom="ambar"
            titulo="Anamnese"
            acao={{ href: `/prontuarios/${client.id}?aba=clinico`, rotulo: "Abrir o Clínico" }}
          >
            {anamnesisNudge}
          </AtencaoItem>
        )}
        {/* Entrega 3: indicador insistente do controle de qualidade — não some
            até todos os procedimentos serem refeitos/revistos e reaprovados. */}
        {qcRedoPending && (
          <AtencaoItem
            icone={ClipboardCheck}
            titulo="Controle de qualidade pendente"
            acao={{ href: `/prontuarios/${client.id}?aba=sessoes`, rotulo: "Ver sessões" }}
          >
            Há procedimento(s) para <strong>revisar/refazer</strong>. Finalize-os
            e peça ao Coordenador uma nova avaliação — este aviso só sai quando
            todos estiverem finalizados e aprovados.
          </AtencaoItem>
        )}
        {/* FIN1.1: o atraso fica acima das abas, sempre à vista. */}
        {lateInstallmentCount > 0 && (
          <AtencaoItem
            icone={Wallet}
            titulo={
              lateInstallmentCount === 1
                ? "1 cobrança em atraso"
                : `${lateInstallmentCount} cobranças em atraso`
            }
            acao={
              canSeeReceivables
                ? { href: `/prontuarios/${client.id}?aba=financeiro`, rotulo: "Ver financeiro" }
                : null
            }
          />
        )}
        {/* I4: enquanto faltar dado, este cliente não pode ser agendado. */}
        {registrationGaps.length > 0 && (
          <AtencaoItem
            icone={UserPen}
            tom="ambar"
            titulo="Cadastro incompleto — não dá para agendar"
            acao={{ href: `/prontuarios/${client.id}?aba=cadastro&editar=1`, rotulo: "Completar" }}
          >
            Falta preencher: <strong>{registrationGaps.join(", ")}</strong>.
          </AtencaoItem>
        )}
        {cpfsInvalidos.length > 0 && (
          <AtencaoItem
            icone={IdCard}
            tom="ambar"
            titulo="CPF inválido no cadastro"
            acao={{ href: `/prontuarios/${client.id}?aba=cadastro&editar=1`, rotulo: "Corrigir" }}
          >
            O CPF <strong>{cpfsInvalidos.join(", ")}</strong> não confere.
            Confira com o documento: enquanto estiver assim, não dá para enviar
            documento para assinatura digital.
          </AtencaoItem>
        )}
        {sugestaoDePpr && (
          <AtencaoItem tom="ambar" titulo="PPR+ sugerido pelo Coordenador — ainda não participa">
            Sugerido na {sugestaoDePpr.rodada}
            {sugestaoDePpr.em ? ` em ${formatBrDateTime(sugestaoDePpr.em)}` : ""}
            {sugestaoDePpr.por ? ` por ${sugestaoDePpr.por}` : ""}.
            {sugestaoDePpr.nota ? <> Observação: <i>{sugestaoDePpr.nota}</i>.</> : null}{" "}
            Quem pode oferecer usa o botão do PPR+ no alto da ficha.
          </AtencaoItem>
        )}
      </AtencaoPainel>

      {/* Programas e tratamentos: PPR+, Ortodontia e Empresarial lado a lado,
          a situação dita uma vez em cada (28/10/2026). */}
      <ProgramasFaixa
        ppr={ppr.current}
        pprPassado={ppr.past}
        ortho={ortho}
        empresarial={
          client.empresarial_company_id
            ? {
                companyName: client.empresarial_company_name ?? null,
                active: client.empresarial_active !== false,
                family: empresarialFamily,
              }
            : null
        }
      />

      {/* A chave refaz as abas só quando a aba pedida muda (outro aviso para o
          mesmo cliente); sem ela a aba ficaria presa na anterior. */}
      <ProntuarioTabs key={initialTab ?? ""} initialTab={abaInicial}>
        <TabPanel id="cadastro" label="Cadastro">
          {/* Dados do cliente primeiro (o principal da aba). */}
          <ClientDataSection
            client={client}
            canEdit={canEdit}
            startEditing={startEditing}
            initialGuardians={(guardians ?? []).map((g) => ({
              fullName: g.full_name,
              cpf: g.cpf,
              birthDate: g.birth_date,
              relationship: g.relationship,
              phone: g.phone,
              email: g.email,
              guardianClientId: g.guardian_client_id,
              id: g.id,
              isFinancial: pagadores.has(g.id),
            }))}
          />

          {/* Complementos abaixo. */}
          <ClientShares
            clientId={client.id}
            shares={activeShares}
            units={shareUnits}
            canShare={canManageShare}
            canEnd={canEndShare}
          />

          <EmpresarialPanel summary={usage} />

          {(guardians ?? []).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="size-4 text-gold-tinta" />
                  Responsáveis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {(guardians ?? []).map((guardian) => (
                    <li
                      key={guardian.id}
                      className="flex items-start gap-3 rounded-lg border p-3 text-sm"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                        {guardian.full_name
                          .split(" ")
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase() || "?"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-1.5 font-medium">
                          {guardian.guardian_client_id ? (
                            <a
                              href={`/prontuarios/${guardian.guardian_client_id}`}
                              className="hover:underline"
                            >
                              {guardian.full_name}
                            </a>
                          ) : (
                            guardian.full_name
                          )}
                          <span className="text-xs font-normal text-muted-foreground">
                            {guardian.relationship}
                          </span>
                          {guardian.guardian_client_id && (
                            <Badge className="bg-gold text-gold-foreground text-[10px]">
                              Cliente Risarte
                            </Badge>
                          )}
                          {pagadores.has(guardian.id) && (
                            <Badge variant="outline" className="text-[10px]">
                              Responsável financeiro
                            </Badge>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {[guardian.cpf, guardian.phone]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {(dependents ?? []).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Baby className="size-4 text-gold-tinta" />
                  Dependentes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5">
                  {(dependents ?? []).map(
                    (dependent) =>
                      dependent.clients && (
                        <li key={dependent.id} className="text-sm">
                          <a
                            href={`/prontuarios/${dependent.clients.id}`}
                            className="font-medium hover:underline"
                          >
                            {dependent.clients.full_name}
                          </a>{" "}
                          <span className="text-xs text-muted-foreground">
                            (este cliente é {dependent.relationship} do
                            dependente)
                          </span>
                        </li>
                      )
                  )}
                </ul>
              </CardContent>
            </Card>
          )}
        </TabPanel>

        <TabPanel id="jornada" label="Jornada">
          <JourneySection
            clientId={client.id}
            clientName={client.full_name}
            phase={client.journey_phase as JourneyPhase}
            phaseEnteredAt={client.phase_entered_at}
            pillar={client.methodology_pillar as MethodologyPillar | null}
            status={client.journey_status as JourneyStatus | null}
            history={historyEntries}
            appointments={appointments ?? []}
            isAdminMaster={session.isAdminMaster}
            clinicRoles={clinicRoles}
            isPlannerAnywhere={isPlannerAnywhere}
          />
        </TabPanel>

        {(canViewClinical || canViewProgress || canViewAnamnesis) && (
          <TabPanel id="clinico" label="Clínico">
            {/* 0.507.0: a avaliação se faz num lugar só, o cockpit. Aqui fica
                o RESUMO, para consulta: antes as mesmas ferramentas existiam
                nas duas telas, e o Coordenador não sabia em qual trabalhar. */}
            {canViewClinical && (
              <div className="mb-3 space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    <b className="text-foreground">Resumo da avaliação, só para consulta.</b>{" "}
                    {canEditClinical
                      ? "Consentimento, considerações, fotos e exames, ortodontia, PPR+ e o envio ao Planejamento se fazem na tela da avaliação."
                      : "Quem registra a avaliação é o Coordenador Clínico, na tela da avaliação."}
                  </p>
                  {canEditClinical && (
                    <Button
                      size="sm"
                      nativeButton={false}
                      render={<Link href={`/avaliacao/${client.id}`} />}
                    >
                      Abrir avaliação →
                    </Button>
                  )}
                </div>
                {(indicacaoDeOrtodontia || sugestoesDePpr.length > 0) && (
                  <ul className="space-y-1 text-sm">
                    {indicacaoDeOrtodontia && (
                      <li>
                        <b>Ortodontia indicada</b> na {indicacaoDeOrtodontia.rodada}
                        {indicacaoDeOrtodontia.em ? ` em ${formatBrDateTime(indicacaoDeOrtodontia.em)}` : ""}
                        {indicacaoDeOrtodontia.por ? ` por ${indicacaoDeOrtodontia.por}` : ""}.
                        {indicacaoDeOrtodontia.nota ? <> Observação: <i>{indicacaoDeOrtodontia.nota}</i>.</> : null}
                      </li>
                    )}
                    {sugestoesDePpr[0] && (
                      <li>
                        <b>PPR+ sugerido</b> na {sugestoesDePpr[0].rodada}
                        {sugestoesDePpr[0].em ? ` em ${formatBrDateTime(sugestoesDePpr[0].em)}` : ""}
                        {sugestoesDePpr[0].por ? ` por ${sugestoesDePpr[0].por}` : ""}.
                        {sugestoesDePpr[0].nota ? <> Observação: <i>{sugestoesDePpr[0].nota}</i>.</> : null}
                        {ppr.current ? " O cliente já participa do programa." : ""}
                      </li>
                    )}
                  </ul>
                )}
              </div>
            )}
            {canCaptureImage && (
              <ClinicalImagesSection
                clientId={client.id}
                clinicId={scheduleClinicId}
                canCapture={canCaptureImage}
                hasConsent={captureConsent}
                showGallery={showImagesGallery}
                images={clinicalImages}
              />
            )}
            {canViewClinical && (
              <ClinicalSection
                clientId={client.id}
                clientName={client.full_name}
                clinicId={scheduleClinicId}
                // Só leitura, para todos: quem edita, edita no cockpit.
                canEdit={false}
                consent={consentInfo}
                notes={clinicalNotes}
                media={clinicalMedia}
                evaluations={evaluations}
                canSendToPlanning={false}
              />
            )}
            {canViewAnamnesis && (
              // OC-00184: o alvo do "Ver anamnese" do painel Precisa de atenção.
              <div id="anamnese" className="scroll-mt-20" />
            )}
            {canViewAnamnesis && (
              <AnamnesisFill
                clientId={client.id}
                canEdit={canEditClinical}
                hasConsent={Boolean(consentInfo)}
                templates={anamnesisTemplates}
                fills={anamnesisFills}
                clientGender={client.gender}
              />
            )}
            {canViewClinical && (
              <PlanningSupplements
                clientId={client.id}
                canAdd={canAddSupplement}
                supplements={planningSupplements}
              />
            )}
          </TabPanel>
        )}

        {canViewOdontograma && (
          <TabPanel id="odontograma" label="Odontograma">
            {odontograma ? (
              <div className="space-y-3 rounded-xl border bg-card p-4">
                {/* Onde se marca: o Coordenador sugere no cockpit da avaliação;
                    o Planner define no Centro de Planejamento (OD2). */}
                {(podeSugerirNoOdontograma || podeDefinirNoOdontograma) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 p-2 text-sm">
                    <span className="text-muted-foreground">
                      Aqui é só leitura. Para marcar:
                    </span>
                    {podeSugerirNoOdontograma && (
                      <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/avaliacao/${client.id}`} />}>
                        Sugerir na avaliação →
                      </Button>
                    )}
                    {podeDefinirNoOdontograma && (
                      <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/planejamento/${client.id}`} />}>
                        Definir no Centro de Planejamento →
                      </Button>
                    )}
                  </div>
                )}
                <PainelDoDiagnostico
                  // OD5: quem não lê o plano (o dentista) vê o que falta pelas sessões.
                  marcasDoPlano={marcasDoPlanoVigente.length > 0 ? marcasDoPlanoVigente : odontograma.aFazer}
                  clientId={client.id}
                  modo="leitura"
                  dados={odontograma}
                  euId={session.userId}
                  podeMudarDenticao={false}
                />
              </div>
            ) : (
              <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                {odontogramaErro
                  ? "Não foi possível carregar os dentes agora. Recarregue a página; se continuar, avise o suporte."
                  : "O odontograma não está disponível."}
              </p>
            )}
          </TabPanel>
        )}

        {/* OD6 (J2): a linha do tempo clínica + o odontograma de um dia do
            passado; J3: o prontuário completo (Admin e Gerente, com motivo). */}
        {canViewAnamnesis && (
          <TabPanel id="linha-do-tempo" label="Linha do tempo">
            <div className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Tudo o que foi registrado no atendimento clínico deste paciente, do mais novo para o
                  mais antigo.
                </p>
                {podeGerarProntuario && <BotaoProntuarioCompleto clientId={client.id} />}
              </div>
              <LinhaDoTempoClinica eventos={linhaDoTempo} odonto={odontograma} />
            </div>
          </TabPanel>
        )}

        {/* Desenvolvimento Clínico (dentista executor) — Fase 4B: a execução do
            plano aprovado (referência) + a evolução clínica, separada da
            avaliação do Coordenador (aba Clínico). */}
        {canViewProgress && (
          <TabPanel id="desenvolvimento" label="Desenvolvimento Clínico">
            {/* I7: o que está programado para o atendimento de agora — é o que
                o dentista vai dar baixa no fim. */}
            {todayAttendance && todayAttendance.sessions.length > 0 && (
              <div className="mb-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-primary">
                  <Sparkles className="size-4 shrink-0" />
                  {todayAttendance.inService
                    ? "Procedimentos deste atendimento (em curso)"
                    : "Procedimentos programados para hoje"}
                  <span className="text-xs font-normal text-muted-foreground">
                    {new Date(todayAttendance.startsAt).toLocaleTimeString(
                      "pt-BR",
                      { timeZone: BRAZIL_TIME_ZONE, hour: "2-digit", minute: "2-digit" }
                    )}
                    {todayAttendance.providerName
                      ? ` · ${todayAttendance.providerName}`
                      : ""}
                    {todayAttendance.roomName
                      ? ` · ${todayAttendance.roomName}`
                      : ""}
                  </span>
                </p>
                <ul className="mt-2 space-y-1.5">
                  {todayAttendance.sessions.map((s) => (
                    <li
                      key={s.id}
                      className="flex flex-wrap items-center gap-2 rounded-md border bg-background p-2 text-sm"
                    >
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          s.status === "done" ? "bg-emerald-500" : "bg-primary"
                        )}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{s.label}</span>
                        {s.stageName && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            · {s.stageName}
                          </span>
                        )}
                        {s.plannedMinutes ? (
                          <span className="ml-1 text-xs text-muted-foreground">
                            · {s.plannedMinutes} min
                          </span>
                        ) : null}
                      </span>
                      {s.status === "done" ? (
                        <Badge className="bg-emerald-100 text-emerald-800">
                          Concluída
                        </Badge>
                      ) : (
                        <Badge variant="secondary">A executar</Badge>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  A baixa é confirmada ao concluir o atendimento, na tela{" "}
                  <Link
                    href="/atendimento"
                    className="font-medium text-primary hover:underline"
                  >
                    Atendimento
                  </Link>{" "}
                  — lá quem atendeu (o dentista, ou o Coordenador no atendimento
                  dele) marca o que foi feito; o que não foi volta para “a
                  agendar”. Também dá para concluir por aqui, embaixo.
                </p>
              </div>
            )}
            <ClinicalProgressSection
              clientId={client.id}
              clinicId={scheduleClinicId}
              canWrite={canWriteProgress}
              notes={progressNotes}
              // OD6: adendo — o titular, o dentista da unidade, o Coordenador
              // (no atendimento dele) ou o autor; o banco confere (0315).
              podeAdendo={
                escreveEvolucaoPeloPapel ||
                hasRoleInClinic(session, scheduleClinicId, ["clinical_coordinator"])
              }
              attendance={
                todayAttendance && !todayAttendance.concluded
                  ? {
                      appointmentId: todayAttendance.appointmentId,
                      startsAt: todayAttendance.startsAt,
                      providerName: todayAttendance.providerName,
                      roomName: todayAttendance.roomName,
                      inService: todayAttendance.inService,
                      noteId: attendanceNote?.id ?? null,
                      noteBody: attendanceNote?.body ?? "",
                      sessions: todayAttendance.sessions
                        .filter((s) => s.status !== "done")
                        .map((s) => ({
                          id: s.id,
                          label: s.label,
                          stageName: s.stageName,
                          plannedMinutes: s.plannedMinutes,
                          status: s.status,
                        })),
                      extraOptions: extraSessionOptions,
                      // Quem atendeu conclui (dentista ou, OD5, o Coordenador
                      // no atendimento dele; o titular) — o banco confere.
                      canConclude:
                        canWriteProgress && todayAttendance.inService,
                      clock: attendanceClock,
                      waitingRoom,
                      waitingAlertMinutes,
                    }
                  : null
              }
            />
            {/* OD5: o odontograma da execução — o que foi feito (azul), o que
                falta (vermelho) e, para quem atende, "sugerir achado" preso à
                sessão de hoje (H3: o Planner decide). Recolhido; já aberto
                para quem pode sugerir no atendimento de agora. */}
            {odontograma && todayAttendance && todayAttendance.sessions.length > 0 && (
              <details
                className="rounded-lg border p-3"
                open={canWriteProgress && !todayAttendance.concluded}
              >
                <summary className="cursor-pointer text-sm font-semibold">
                  Odontograma do atendimento
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    {canWriteProgress && !todayAttendance.concluded
                      ? "— viu algo novo na boca? Toque no dente e sugira; o Planner decide."
                      : "— feito em azul, a fazer em vermelho"}
                  </span>
                </summary>
                <div className="mt-3">
                  <PainelDoDiagnostico
                    clientId={client.id}
                    modo={canWriteProgress && !todayAttendance.concluded ? "sugerir" : "leitura"}
                    sessaoId={
                      canWriteProgress && !todayAttendance.concluded
                        ? todayAttendance.sessions[0].id
                        : undefined
                    }
                    dados={odontograma}
                    euId={session.userId}
                    podeMudarDenticao={false}
                    // O que FALTA pelas sessões (quem executa não lê o plano).
                    marcasDoPlano={odontograma.aFazer}
                  />
                </div>
              </details>
            )}
            {/* O plano aprovado é a referência da execução — recolhido, para a
                evolução de hoje ficar em primeiro (28/10/2026). */}
            {planSummary ? (
              <details className="rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  Plano liberado para apresentar (resumo)
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    — diagnóstico, objetivos e procedimentos por etapa, sem valores
                  </span>
                </summary>
                <div className="mt-3">
                  <PlanSummarySection
                    diagnosis={planSummary.diagnosis}
                    objectives={planSummary.objectives}
                    optionTitle={planSummary.optionTitle}
                    stages={planSummary.stages}
                  />
                </div>
              </details>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nenhum plano aprovado ainda — quando houver, o resumo aparece
                aqui como referência da execução.
              </p>
            )}
          </TabPanel>
        )}

        {(planSummary || canViewPlanning || sequenciaDoConsultor.length > 0) && (
          <TabPanel id="plano" label="Plano">
            {/* ZS2: o plano aprovado vai para assinatura (contrato + TCLE). */}
            {canSendSignature && hasApprovedPlan && (
              <div className="mb-3 flex justify-end">
                <EnviarParaAssinaturaDialog
                  clientId={client.id}
                  clinicId={signatureClinicId}
                  origin={{ type: "treatment_plan", id: plans.find((p) => p.status === "approved" && !p.complementOfPlanId)?.id ?? null }}
                  label="Enviar plano para assinatura"
                />
              </div>
            )}
            {sequenciaDoConsultor.length > 0 && (
              <div className="mb-3">
                <SequenciaSomenteLeitura opcoes={sequenciaDoConsultor} editavel={false} />
              </div>
            )}
            {planSummary && (
              <PlanSummarySection
                diagnosis={planSummary.diagnosis}
                objectives={planSummary.objectives}
                optionTitle={planSummary.optionTitle}
                stages={planSummary.stages}
              />
            )}
            {canViewPlanning && (
              <PlanEditorSwitcher
                clientId={client.id}
                clientName={client.full_name}
                plans={plans}
                sequencias={sequencias}
                odonto={odontoDoPlano}
                grupos={gruposDoPlano}
                podeVerPrecos={podeVerPrecosDoPlano}
                canEdit={podeMontarPlano}
                canReview={canReviewPlan}
                inPlanningPhase={client.journey_phase === "planning_center"}
                catalog={priceCatalog}
                protocols={protocolByProcedure}
                realStats={realStatsByProcedure}
                currentPillar={
                  client.methodology_pillar as MethodologyPillar | null
                }
                cockpitHref={
                  canEditPlanning ? `/planejamento/${client.id}` : undefined
                }
                providerOptions={planProviderOptions}
                programActive={program?.active ?? false}
                programCompanyName={program?.companyName ?? null}
                programBenefits={program?.byProcedure ?? {}}
                lifecycleCaps={lifecycleCaps}
                commercialByPlan={commercialByPlan}
                aberturaDoComplemento={(() => {
                  // AP64 (0355): o Coordenador abre o plano complementar na Fase 5.
                  const r = podeAbrirComplemento({
                    fase: client.journey_phase as JourneyPhase,
                    ehCoordenadorOuAdmin: canReviewPlan,
                    planos: plans,
                    vendidos: planosVendidos(commercialByPlan),
                  });
                  return r.pode || r.motivo ? r : null;
                })()}
              />
            )}
            {/* 4020 (19.35.3): quem atende e não cancela registra o pedido de distrato. */}
            {!canCancelTreatment &&
              vendasDoCliente
                .filter((v) => v.situacao !== "cancelada" && v.fechada)
                .map((v) => (
                  <div key={`distrato-${v.negociacaoId}`} className="mt-4">
                    <DistratoDaVenda clientId={client.id} negotiationId={v.negociacaoId} />
                  </div>
                ))}
            {canCancelTreatment &&
              vendasDoCliente.map((v) => (
                <div key={v.negociacaoId} className="mt-4">
                  <CancelPlanCard
                    clientId={client.id}
                    negotiationId={v.negociacaoId}
                    saleCode={v.codigo}
                    negotiationCancelled={v.situacao === "cancelada"}
                    wasClosed={v.fechada}
                    // AP107: só pede o destino de fase se não sobra outra venda em tratamento.
                    exigeDestino={v.fechada && !outraVendaEmTratamento(vendasDoCliente, v.negociacaoId, planosComSessaoAberta)}
                    // Com uma venda só, o cartão fica como sempre foi.
                    rotulo={vendasDoCliente.length > 1 ? v.rotulo : null}
                    openCancellation={termoDaVenda.get(v.negociacaoId) ?? null}
                  />
                </div>
              ))}
          </TabPanel>
        )}

        {(treatmentSessions.length > 0 ||
          procedureRows.length > 0 ||
          finishedTreatments.length > 0 ||
          clientDirectSales.sessions.length > 0 ||
          clientDirectSales.sales.length > 0) && (
          <TabPanel id="sessoes" label="Sessões & Procedimentos">
            {/* VD: procedimentos avulsos (venda direta) + fechamento aqui mesmo,
                sem precisar ir até a tela Comercial. Os procedimentos aparecem
                mesmo que a venda ainda não tenha sido carregada. */}
            {(clientDirectSales.sessions.length > 0 ||
              clientDirectSales.sales.length > 0) && (
              <div className="mb-4 space-y-2 rounded-xl border bg-muted/20 p-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <span className="text-gold-tinta">●</span> Vendas diretas deste cliente
                </p>
                <p className="text-xs text-muted-foreground">
                  Procedimentos vendidos direto na clínica. Cada procedimento
                  vira uma sessão (em aberto ou já concluído). O pagamento e o
                  fechamento ficam na janela da venda — botão ao lado de cada
                  uma.
                </p>
                <DirectSaleSessionsList sessions={clientDirectSales.sessions} />
                {clientDirectSales.sales.length > 0 && (
                  <ul className="divide-y rounded-lg border bg-card">
                    {clientDirectSales.sales.map((s) => {
                      const aberta =
                        !s.cancelled && s.status !== "concluida" && s.canClose;
                      return (
                        <li
                          key={s.id}
                          className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm"
                        >
                          {s.code && (
                            <span className="rounded border border-border bg-muted/60 px-1 font-mono text-[10px] text-muted-foreground">
                              {s.code}
                            </span>
                          )}
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                              SELO_DA_VENDA[s.status].estilo
                            )}
                          >
                            {SELO_DA_VENDA[s.status].rotulo}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                            {s.items
                              .map((i) =>
                                i.quantity > 1
                                  ? `${i.description} ×${i.quantity}`
                                  : i.description
                              )
                              .join(", ")}
                            {aberta ? ` — ${oQueFalta(situacaoDaVenda(s))}` : ""}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatBRL(s.finalCents)}
                          </span>
                          {s.clientId && (
                            <BotaoContinuarVenda
                              clientId={s.clientId}
                              clientName={client.full_name}
                              saleId={s.id}
                              rotulo={aberta ? "Continuar" : "Abrir"}
                              destaque={aberta}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
            <TreatmentSection
              clientId={client.id}
              clientName={client.full_name}
              clientInactive={client.status !== "active"}
              canSchedule={canScheduleFromFicha}
              staff={fichaStaff}
              config={fichaConfig}
              clinicId={scheduleClinicId}
              canRequest={canRequestScheduling}
              sessions={treatmentSessions}
              rows={procedureRows}
              finished={finishedTreatments}
            />
          </TabPanel>
        )}

        {(canViewDocuments || canSeeSignatures) && (
          <TabPanel id="documentos" label="Documentos">
            <div className="space-y-4">
              {/* ZS2 (plano §4.7): as assinaturas digitais no topo da aba. */}
              {canSeeSignatures && (
                <AssinaturasDoCliente
                  clientId={client.id}
                  clinicId={signatureClinicId}
                  canSend={canSendSignature}
                />
              )}
              {/* OC-00171 (0392): o papel assinado anexado no fechamento. */}
              <ContratosNoPapel clientId={client.id} />
              {canViewDocuments && (
                <DocumentsSection
                  clientId={client.id}
                  clinicId={scheduleClinicId}
                  canEmit={canEmitDocuments}
                  documents={documentItems}
                  templates={documentTemplates}
                />
              )}
            </div>
          </TabPanel>
        )}

        {canViewRequests && (
          <TabPanel id="pedidos" label="Pedidos">
            <RequestsSection
              clientId={client.id}
              clinicId={scheduleClinicId}
              canCreate={canCreateRequest}
              canResolve={canResolveRequest}
              requests={clinicalRequests}
            />
          </TabPanel>
        )}

        {/* FIN1: contas a receber do cliente. Recepção/Gerente/Financeiro. */}
        {canSeeReceivables && (
          <TabPanel
            id="financeiro"
            label="Financeiro"
            alertCount={lateInstallmentCount}
          >
            <AvisosDeCobranca clientId={client.id} />
            <PedidosDeEstorno clientId={client.id} />
            {/* 4020 (19.35.3): o pedido de distrato de cada contrato fechado, onde a
                Recepção trabalha (ela não tem a aba Plano). O Gerente abre o
                distrato do contrato pelo "Cancelar tratamento", na aba Plano. */}
            {vendasDoCliente
              .filter((v) => v.situacao !== "cancelada" && v.fechada)
              .map((v) => (
                <div key={`distrato-fin-${v.negociacaoId}`} className="mb-3">
                  <DistratoDaVenda clientId={client.id} negotiationId={v.negociacaoId} rotulo={vendasDoCliente.length > 1 ? v.codigo : null} />
                </div>
              ))}
            <ReceivablesSection
              clientId={client.id}
              installments={receivables.installments}
              receipts={receivables.receipts}
              renegotiations={receivables.renegotiations}
              sales={receivables.sales}
              maxDiscountPercent={receivables.maxDiscountPercent}
              today={financeToday}
              boletos={receivables.boletos}
              boletoIssuableIds={receivables.boletoIssuableIds}
              canReceive={canReceivePayment}
              canReverse={canReverseReceipt}
              canRenegotiate={canRenegotiate}
              canAuthorize={canAuthorizeRenegotiation}
              maquininhaLigada={maquininhaLigada}
              userId={session.userId}
              contas={contasDoDinheiro}
              clinicIdPadrao={client.clinic_id}
              charges={receivables.charges}
              unidadesProntas={receivables.cobrancaDisponivel ? receivables.unidadesProntas : null}
              waivers={receivables.waivers}
              cobranca={{
                ver: podeNaUnidadeOuNaRede(session, "acao.cobranca.ver", client.clinic_id, ["finance_franchisor", "franchisor_staff"]),
                emitir: podeNaUnidadeOuNaRede(session, "acao.cobranca.emitir", client.clinic_id),
                cancelar: podeNaUnidadeOuNaRede(session, "acao.cobranca.cancelar", client.clinic_id),
                receber: canReceivePayment && podeNaUnidadeOuNaRede(session, "acao.cobranca.ver", client.clinic_id, ["finance_franchisor", "franchisor_staff"]),
              }}
              canWaive={canAuthorizeRenegotiation}
              surpluses={receivables.surpluses}
              keptFeeReceiptIds={receivables.keptFeeReceiptIds}
              canResolveSurplus={canReverseReceipt}
              canWaiveNetworkFee={isFinanceStaff}
            />
          </TabPanel>
        )}

        {/* Indica +Risos: o cliente como Embaixador e como indicado (módulo). */}
        {podeIndicarNaFicha && (
          <TabPanel id="indica" label="Indica +Risos">
            <AbaIndicaNaFicha session={session} clienteId={client.id} />
          </TabPanel>
        )}

        {((shareHistoryRows ?? []).length > 0 ||
          (clinicHistory ?? []).length > 1 ||
          (appointmentChanges ?? []).length > 0 ||
          (clientChanges ?? []).length > 0) && (
          <TabPanel id="historico" label="Histórico">
            {(shareHistoryRows ?? []).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Histórico de compartilhamento
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {(shareHistoryRows ?? []).map((s) => (
                      <li key={s.id} className="text-sm">
                        <span className="font-medium">
                          {s.clinics?.name ?? "Unidade"}
                        </span>{" "}
                        <Badge
                          variant={s.ended_at ? "outline" : "secondary"}
                          className="text-[10px]"
                        >
                          {s.ended_at ? "Encerrado" : "Ativo"}
                        </Badge>
                        <div className="text-xs text-muted-foreground">
                          Início:{" "}
                          {new Date(s.started_at).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {s.ended_at
                            ? ` · Encerrado: ${new Date(
                                s.ended_at
                              ).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}`
                            : ""}
                          {s.profiles?.full_name
                            ? ` · por ${s.profiles.full_name}`
                            : ""}
                          {s.reason ? ` · ${s.reason}` : ""}
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {(clinicHistory ?? []).length > 1 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Histórico de unidades
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {(clinicHistory ?? []).map((entry) => (
                      <li key={entry.id} className="text-sm">
                        <span className="font-medium">
                          {entry.clinics?.name ?? "Unidade"}
                        </span>{" "}
                        <span className="text-xs text-muted-foreground">
                          — de{" "}
                          {new Date(entry.started_at).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {entry.ended_at
                            ? ` até ${new Date(entry.ended_at).toLocaleString(
                                "pt-BR",
                                { timeZone: BRAZIL_TIME_ZONE,
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}`
                            : " até hoje (unidade atual)"}
                          {entry.profiles?.full_name
                            ? ` · registrado por ${entry.profiles.full_name}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {(appointmentChanges ?? []).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Histórico de agendamentos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {(appointmentChanges ?? []).map((change) => (
                      <li key={change.id} className="text-sm">
                        <span>{change.description}</span>{" "}
                        <span className="text-xs text-muted-foreground">
                          —{" "}
                          {new Date(change.changed_at).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {change.profiles?.full_name
                            ? ` · por ${change.profiles.full_name}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {(clientChanges ?? []).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Histórico de alterações cadastrais
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {(clientChanges ?? []).map((change) => (
                      <li key={change.id} className="text-sm">
                        <span>Alterou: {change.fields}</span>{" "}
                        <span className="text-xs text-muted-foreground">
                          —{" "}
                          {new Date(change.changed_at).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {change.profiles?.full_name
                            ? ` · por ${change.profiles.full_name}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </TabPanel>
        )}
      </ProntuarioTabs>
    </div>
  );
}
