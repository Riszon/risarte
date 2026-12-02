import type { Metadata } from "next";
import { selosDeAtraso } from "@/lib/finance/selo-atraso";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Camera,
  FileText,
  HeartPulse,
  History,
  Info,
  Layers,
  ListChecks,
  MessageSquareText,
  Mic,
  RefreshCw,
  Smile,
  Stethoscope,
} from "lucide-react";
import { getSessionContext, hasRoleInClinic } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RisarteMark } from "@/components/risarte-logo";
import { Badge } from "@/components/ui/badge";
import { PhaseBadge } from "@/components/phase-badge";
import { Button } from "@/components/ui/button";
import {
  PHASE_COLORS,
  PHASE_LABELS,
  PILLAR_LABELS,
  STATUS_LABELS,
  allowedNextPhases,
  type JourneyPhase,
  type JourneyStatus,
  type MethodologyPillar,
} from "@/lib/journey";
import type { UserRole } from "@/lib/roles";
import { loadClientPrograms } from "@/lib/programs";
import { getUnitSchedulingData } from "../../agenda/actions";
import { type EvaluationFlowKind } from "@/lib/evaluation-steps";
import { AnamnesisFill } from "../../prontuarios/[id]/anamnesis-fill";
import { loadEvaluationWorkspace } from "../../prontuarios/[id]/evaluation-loader";
import { loadAnamnesisWorkspace } from "../../prontuarios/[id]/anamnesis-loader";
import { loadClientPlans } from "../../prontuarios/[id]/plan-loader";
import { carregarSequencias } from "../../prontuarios/[id]/sequencias-loader";
import { PlanEditorSwitcher } from "../../prontuarios/[id]/plan-editor-switcher";
import { RoteiroDialog } from "./roteiro-dialog";
import { CockpitAreas } from "./cockpit-areas";
import { Ferramenta } from "./ferramenta";
import { ProgramasDoCliente } from "./programas-do-cliente";
import { carregarIndicaDoCliente } from "./programas-loader";
import {
  areaInicial,
  lerArea,
  pendenciasDaAvaliacao,
  type EstadoDaAvaliacao,
} from "@/lib/avaliacao-pendencias";
import { evaluateAlerts } from "@/lib/anamnesis";
import { loadPprClientBadge } from "@/lib/ppr/client-badge-loader";
import { loadOrthoClientBadge } from "@/lib/ortodontia/client-badge-loader";
import { canIndicar } from "@/lib/indica/access";
import { OrthoIndicationBlock, type OrthoIndicationState } from "./ortho-indication-block";
import { evaluationLabel } from "@/lib/clinical";
import { PprSuggestionBlock } from "./ppr-suggestion-block";
import { carregarSugestoesDePpr } from "@/lib/ppr/sugestao-loader";
import { estadoDoQuadroDePpr } from "@/lib/ppr/sugestao";
import {
  ConsentGate,
  ConsiderationsBlock,
  MediaCollectionBlock,
  RoundsBlock,
  SendToPlanningBlock,
} from "./clinical-tools";
import { QualityChecklist, type QualityItem } from "./quality-checklist";
import { ClientStatusPanel } from "./client-status-panel";
import {
  HistoryDialogs,
  type ApptHistory,
  type PlanHistory,
  type ProgressHistory,
} from "./history-dialogs";
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_TYPE_LABELS,
  type AppointmentStatus,
  type AppointmentType,
} from "@/lib/appointments";
import { PLAN_STAGE_LABELS, planStage } from "@/lib/planning";
import { carregarOdontograma, carregarRegrasDoPlano } from "@/lib/odontograma/carregar";
import { podeSugerirOdontograma } from "@/lib/odontograma/diagnostico";
import { BotaoDeGravacao } from "@/components/botao-de-gravacao";
import { PainelDoDiagnostico } from "@/components/odontograma/painel-do-diagnostico";

export const metadata: Metadata = { title: "Cockpit de Avaliação" };

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}

export default async function EvaluationCockpitPage(
  props: PageProps<"/avaliacao/[clientId]">
) {
  const session = await getSessionContext();
  const { clientId } = await props.params;
  const areaPedida = lerArea((await props.searchParams).area);
  const supabase = await createClient();

  const { data: client } = await supabase
    .from("clients")
    .select(
      "id, full_name, code, status, gender, birth_date, clinic_id, journey_phase, journey_status, methodology_pillar, empresarial_company_id, empresarial_company_name, empresarial_active, ppr_membership_id, ppr_active, clinic:clinics!clients_clinic_id_fkey ( name )"
    )
    .eq("id", clientId)
    .single();
  if (!client) notFound();

  // -- Resolve a unidade onde o Coordenador atua (origem ou compartilhada). ----
  const { data: shares } = await supabase
    .from("client_shares")
    .select("clinic_id")
    .eq("client_id", clientId)
    .is("ended_at", null);
  const sharedIds = (shares ?? []).map((s) => s.clinic_id as string);
  const candidates = [client.clinic_id as string, ...sharedIds];
  const canActIn = (cid: string) =>
    session.isAdminMaster ||
    hasRoleInClinic(session, cid, ["clinical_coordinator"]);
  const active = session.activeClinic?.id ?? null;
  let actClinicId: string | null = null;
  if (active && candidates.includes(active) && canActIn(active)) {
    actClinicId = active;
  } else if (canActIn(client.clinic_id as string)) {
    actClinicId = client.clinic_id as string;
  } else {
    for (const cid of sharedIds) {
      if (canActIn(cid)) {
        actClinicId = cid;
        break;
      }
    }
  }
  // Só o Coordenador (ou Admin) usa este cockpit; os demais voltam à ficha.
  if (!actClinicId) redirect(`/prontuarios/${clientId}`);
  const clinicId = actClinicId;

  const phase = client.journey_phase as JourneyPhase;
  // Fase 2 = Avaliação; Fase 6 = Reavaliação; nas demais, sem roteiro guiado.
  const flowKind: EvaluationFlowKind | null =
    phase === "clinical_conversion"
      ? "avaliacao"
      : phase === "reevaluation"
        ? "reavaliacao"
        : null;
  const clinicRaw = (
    client as unknown as { clinic?: { name: string } | { name: string }[] | null }
  ).clinic;
  const clinicName =
    (Array.isArray(clinicRaw) ? clinicRaw[0] : clinicRaw)?.name ?? null;

  // -- Espaço de avaliação (consent, considerações, mídias, rodadas) + planos --
  const [{ consent, notes, media, evaluations }, plans, odontograma] = await Promise.all([
    loadEvaluationWorkspace(clientId),
    loadClientPlans(clientId),
    carregarOdontograma(clientId, (client.birth_date as string | null) ?? null),
  ]);

  // SQ3: o Coordenador vê a sequência que o Planner sugere.
  const sequencias = await carregarSequencias(plans);
  // OC-00006: e aprova vendo o odontograma de cada opção.
  const regrasDoPlano = odontograma ? await carregarRegrasDoPlano() : null;
  const odontoDoPlano =
    odontograma && regrasDoPlano ? { dados: odontograma, regras: regrasDoPlano } : undefined;

  // -- Bloco A: painel de status do cliente (topo do cockpit). ----------------
  const nowIso = new Date().toISOString();
  const [
    { data: statusSessions },
    { data: statusAppts },
    { data: statusPlans },
    { data: progressRows },
  ] = await Promise.all([
    supabase
      .from("treatment_sessions")
      .select("item_id, status")
      .eq("client_id", clientId)
      .returns<{ item_id: string | null; status: string }[]>(),
    supabase
      .from("appointments")
      .select(
        "id, starts_at, status, type, provider:profiles!appointments_provider_user_id_fkey ( full_name )"
      )
      .eq("client_id", clientId)
      .order("starts_at", { ascending: false })
      .returns<
        {
          id: string;
          starts_at: string;
          status: string;
          type: string;
          provider: { full_name: string } | { full_name: string }[] | null;
        }[]
      >(),
    supabase
      .from("treatment_plans")
      .select("lifecycle")
      .eq("client_id", clientId)
      .returns<{ lifecycle: string | null }[]>(),
    supabase
      .from("clinical_progress_notes")
      .select("id, body, author_id, created_at, clinic:clinics ( name )")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          body: string;
          author_id: string | null;
          created_at: string;
          clinic: { name: string } | { name: string }[] | null;
        }[]
      >(),
  ]);
  const sess = statusSessions ?? [];
  const sessTotal = sess.length;
  const sessDone = sess.filter((s) => s.status === "done").length;
  // Procedimentos (item do plano): finalizado = todas as sessões concluídas.
  const byItem = new Map<string, { total: number; done: number }>();
  for (const s of sess) {
    if (!s.item_id) continue;
    const a = byItem.get(s.item_id) ?? { total: 0, done: 0 };
    a.total += 1;
    if (s.status === "done") a.done += 1;
    byItem.set(s.item_id, a);
  }
  let procDone = 0;
  let procOpen = 0;
  for (const a of byItem.values()) {
    if (a.total > 0 && a.done === a.total) procDone += 1;
    else procOpen += 1;
  }
  const appts = statusAppts ?? [];
  const completedPast = appts
    .filter((a) => a.status === "completed")
    .map((a) => a.starts_at)
    .sort();
  const upcoming = appts
    .filter(
      (a) =>
        a.starts_at >= nowIso &&
        (a.status === "scheduled" || a.status === "confirmed")
    )
    .map((a) => a.starts_at)
    .sort();
  const clientStatus = {
    treatmentPct: sessTotal > 0 ? Math.round((sessDone / sessTotal) * 100) : null,
    procDone,
    procOpen,
    lastVisit: completedPast.length ? completedPast[completedPast.length - 1] : null,
    nextVisit: upcoming.length ? upcoming[0] : null,
    upcomingCount: upcoming.length,
    plansOngoing: (statusPlans ?? []).filter((p) => p.lifecycle === "em_tratamento")
      .length,
    // ASA2 (4006): o selo "Em atraso", sem valor; o banco só devolve a quem pode vê-lo.
    overdueDays: (await selosDeAtraso(supabase, [clientId])).get(clientId) ?? null,
  };

  // -- Bloco F: histórico completo em pop-ups (desenvolvimento, atendimentos, planos).
  const progress = progressRows ?? [];
  const progAuthorIds = [
    ...new Set(
      progress.map((p) => p.author_id).filter((x): x is string => Boolean(x))
    ),
  ];
  const progAuthorNames = new Map<string, string>();
  if (progAuthorIds.length > 0) {
    const { data: people } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", progAuthorIds);
    for (const p of people ?? []) progAuthorNames.set(p.id, p.full_name);
  }
  const progressHistory: ProgressHistory[] = progress.map((p) => {
    const cRaw = p.clinic;
    return {
      id: p.id,
      body: p.body,
      authorName: p.author_id ? (progAuthorNames.get(p.author_id) ?? null) : null,
      clinicName: (Array.isArray(cRaw) ? cRaw[0] : cRaw)?.name ?? null,
      createdAt: p.created_at,
    };
  });
  const apptStatusKind = (
    s: string,
    startsAt: string
  ): ApptHistory["statusKind"] => {
    if (s === "completed") return "done";
    if (s === "cancelled" || s === "no_show") return "cancelled";
    if ((s === "scheduled" || s === "confirmed") && startsAt >= nowIso)
      return "future";
    return "other";
  };
  const apptHistory: ApptHistory[] = (statusAppts ?? []).map((a) => {
    const provRaw = a.provider;
    return {
      id: a.id,
      startsAt: a.starts_at,
      typeLabel:
        APPOINTMENT_TYPE_LABELS[a.type as AppointmentType] ?? a.type,
      statusLabel:
        APPOINTMENT_STATUS_LABELS[a.status as AppointmentStatus] ?? a.status,
      statusKind: apptStatusKind(a.status, a.starts_at),
      providerName:
        (Array.isArray(provRaw) ? provRaw[0] : provRaw)?.full_name ?? null,
    };
  });
  const planHistory: PlanHistory[] = plans.map((p) => {
    const primary = p.options.find((o) => o.isPrimary) ?? p.options[0] ?? null;
    return {
      id: p.id,
      label: p.diagnosis?.trim() || "Plano de tratamento",
      stageLabel: PLAN_STAGE_LABELS[planStage(p)],
      createdAt: p.createdAt,
      optionTitle: primary?.title ?? null,
      itemCount: primary?.items.length ?? 0,
    };
  });

  // Orientação da rede (editável pelo Admin) sobre este momento do fluxo.
  let guidance: string | null = null;
  if (flowKind) {
    const { data: g } = await supabase
      .from("clinical_guidance")
      .select("content")
      .eq("kind", flowKind)
      .maybeSingle();
    guidance = (g?.content as string | null) ?? null;
  }

  // A anamnese mora na primeira área do cockpit, em qualquer fase; os alertas
  // dela (alergia, condição de saúde) sobem para o cabeçalho, sempre à vista.
  // Os programas do cliente vêm dos MESMOS carregadores da ficha.
  const [anamnesis, ppr, ortho, indica, sugestoesDePpr] = await Promise.all([
    loadAnamnesisWorkspace(clientId, clinicId),
    loadPprClientBadge(clientId),
    loadOrthoClientBadge(clientId),
    canIndicar(session) ? carregarIndicaDoCliente(clientId) : Promise.resolve(null),
    carregarSugestoesDePpr(clientId),
  ]);
  const alertasDaAnamnese = anamnesis.fills.flatMap((g) => evaluateAlerts(g.current.answers));

  // Bloco D — o CONTROLE DE QUALIDADE (0421). Um checklist por plano cujo fim
  // espera a reavaliação do Coordenador (fechamento em "reavaliacao"), em
  // QUALQUER fase: com outro tratamento em andamento, a reavaliação acontece
  // dentro da Fase 5 (C1). Na Reavaliação, também o plano marcado à mão como
  // "Concluído" antes da 0418 e ainda sem a trava de 100% aprovado.
  type Checklist = {
    planId: string;
    planTitle: string;
    locked: boolean;
    items: QualityItem[];
    dentists: { id: string; name: string }[];
  };
  const qualityChecklists: Checklist[] = [];
  {
    const { data: closureRows } = await supabase
      .from("treatment_closures")
      .select("plan_id")
      .eq("client_id", clientId)
      .eq("scope", "plano")
      .eq("status", "reavaliacao")
      .returns<{ plan_id: string | null }[]>();
    const planIds = new Set(
      (closureRows ?? []).map((r) => r.plan_id).filter((x): x is string => Boolean(x))
    );
    if (flowKind === "reavaliacao") {
      for (const p of plans) if (p.lifecycle === "concluido") planIds.add(p.id);
    }
    const alvo = plans.filter((p) => planIds.has(p.id));
    if (alvo.length > 0) {
      // A opção VENDIDA (e os itens excluídos na negociação); sem venda, a principal.
      const { data: negRows } = await supabase
        .from("plan_negotiations")
        .select(
          "id, plan_id, option_id, commercial_sales ( closed_at, cancelled_at ), plan_negotiation_items ( item_id, included )"
        )
        .in("plan_id", alvo.map((p) => p.id))
        .eq("status", "aceita")
        .returns<
          {
            id: string;
            plan_id: string;
            option_id: string;
            commercial_sales:
              | { closed_at: string | null; cancelled_at: string | null }[]
              | { closed_at: string | null; cancelled_at: string | null }
              | null;
            plan_negotiation_items: { item_id: string; included: boolean }[] | null;
          }[]
        >();
      const vendida = new Map<string, { optionId: string; excluidos: Set<string> }>();
      for (const n of negRows ?? []) {
        const vendas = Array.isArray(n.commercial_sales)
          ? n.commercial_sales
          : n.commercial_sales
            ? [n.commercial_sales]
            : [];
        if (!vendas.some((v) => v.closed_at && !v.cancelled_at)) continue;
        vendida.set(n.plan_id, {
          optionId: n.option_id,
          excluidos: new Set(
            (n.plan_negotiation_items ?? []).filter((x) => !x.included).map((x) => x.item_id)
          ),
        });
      }
      const escolhas = alvo
        .map((p) => {
          const v = vendida.get(p.id);
          const opcao =
            (v ? p.options.find((o) => o.id === v.optionId) : null) ??
            p.options.find((o) => o.isPrimary) ??
            p.options[0] ??
            null;
          if (!opcao) return null;
          const itens = opcao.items.filter((i) => !v?.excluidos.has(i.id));
          return itens.length > 0 ? { plano: p, opcao, itens } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      const itemIds = escolhas.flatMap((e) => e.itens.map((i) => i.id));
      if (itemIds.length > 0) {
        const [{ data: reviews }, { data: planRows }, { data: sessRows }, scheduling] =
          await Promise.all([
            supabase
              .from("plan_quality_reviews")
              .select(
                "item_id, status, level, note, executor_dentist_id, resolution, assigned_dentist_id"
              )
              .in("item_id", itemIds)
              .returns<
                {
                  item_id: string;
                  status: string;
                  level: string | null;
                  note: string | null;
                  executor_dentist_id: string | null;
                  resolution: string | null;
                  assigned_dentist_id: string | null;
                }[]
              >(),
            supabase
              .from("treatment_plans")
              .select("id, quality_locked")
              .in("id", escolhas.map((e) => e.plano.id))
              .returns<{ id: string; quality_locked: boolean }[]>(),
            // Sessões dos procedimentos: estado (aberto/agendado/finalizado) +
            // sugestão do dentista executor (profissional das sessões realizadas).
            supabase
              .from("treatment_sessions")
              .select(
                "item_id, status, done_at, appointment:appointments!treatment_sessions_appointment_id_fkey ( provider_user_id )"
              )
              .in("item_id", itemIds)
              .order("done_at", { ascending: false, nullsFirst: false }),
            getUnitSchedulingData(clinicId),
          ]);

        const byItem = new Map((reviews ?? []).map((r) => [r.item_id, r]));
        const suggestedByItem = new Map<string, string>();
        const agg = new Map<string, { total: number; open: number; scheduled: number }>();
        for (const s of (sessRows ?? []) as {
          item_id: string;
          status: string;
          appointment:
            | { provider_user_id: string | null }
            | { provider_user_id: string | null }[]
            | null;
        }[]) {
          const a = agg.get(s.item_id) ?? { total: 0, open: 0, scheduled: 0 };
          a.total += 1;
          if (s.status !== "done") a.open += 1;
          if (s.status === "scheduled") a.scheduled += 1;
          agg.set(s.item_id, a);
          if (s.status === "done" && !suggestedByItem.has(s.item_id)) {
            const appt = Array.isArray(s.appointment) ? s.appointment[0] : s.appointment;
            if (appt?.provider_user_id) suggestedByItem.set(s.item_id, appt.provider_user_id);
          }
        }
        const procStateOf = (itemId: string): "open" | "scheduled" | "done" => {
          const a = agg.get(itemId);
          if (a && a.total > 0 && a.open === 0) return "done";
          if (a && a.scheduled > 0) return "scheduled";
          return "open";
        };
        const dentists = scheduling.staff
          .filter((s) => s.roles.includes("dentist"))
          .map((s) => ({ id: s.userId, name: s.name }));
        const travado = new Map((planRows ?? []).map((r) => [r.id, r.quality_locked]));
        const esperando = new Set((closureRows ?? []).map((r) => r.plan_id));

        for (const e of escolhas) {
          const locked = Boolean(travado.get(e.plano.id));
          // Já 100% aprovado e sem fechamento esperando: não precisa aparecer.
          if (locked && !esperando.has(e.plano.id)) continue;
          qualityChecklists.push({
            planId: e.plano.id,
            planTitle: e.opcao.title,
            locked,
            dentists,
            items: e.itens.map((i) => {
              const r = byItem.get(i.id);
              return {
                id: i.id,
                description: i.description,
                status: (r?.status as QualityItem["status"]) ?? null,
                level: (r?.level as QualityItem["level"]) ?? null,
                note: r?.note ?? null,
                executorId: r?.executor_dentist_id ?? null,
                resolution: r?.resolution ?? null,
                assignedId: r?.assigned_dentist_id ?? null,
                suggestedExecutorId: suggestedByItem.get(i.id) ?? null,
                procState: procStateOf(i.id),
              };
            }),
          });
        }
      }
    }
  }
  const blocoDaQualidade = qualityChecklists.length > 0 && (
    <div className="space-y-3">
      {qualityChecklists.map((q) => (
        <QualityChecklist
          key={q.planId}
          clientId={client.id}
          planId={q.planId}
          planTitle={q.planTitle}
          items={q.items}
          locked={q.locked}
          dentists={q.dentists}
        />
      ))}
    </div>
  );

  // -- Envio ao Centro de Planejamento (mesma regra da ficha). ----------------
  const clinicRoles = (session.rolesByClinic[client.clinic_id as string] ??
    []) as UserRole[];
  const isPlannerAnywhere = Object.values(session.rolesByClinic).some((roles) =>
    roles.includes("planner_dentist")
  );
  const canSendToPlanning = allowedNextPhases(phase, {
    isAdminMaster: session.isAdminMaster,
    clinicRoles,
    isPlannerAnywhere,
  }).includes("planning_center");

  // Anamnese: bloqueia o envio se estiver ausente (ou desatualizada na reaval.).
  const { data: fillRows } = await supabase
    .from("anamnesis_fills")
    .select("filled_at")
    .eq("client_id", clientId)
    .order("filled_at", { ascending: false });
  const fills = fillRows ?? [];
  const anamnesisMissing = fills.length === 0;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 12);
  const latestAt = fills.length > 0 ? new Date(fills[0].filled_at).getTime() : 0;
  const anamnesisOutdated = fills.length > 0 && latestAt < cutoff.getTime();
  const isReeval = phase === "reevaluation";
  const anamnesisBlocksPlanning =
    anamnesisMissing || (isReeval && anamnesisOutdated);
  const anamnesisBlockMessage = anamnesisMissing
    ? "Preencha a anamnese do cliente antes de enviar ao Centro de Planejamento."
    : "A anamnese tem mais de 12 meses. Atualize-a antes de enviar ao planejamento.";

  // -- Situação do ciclo de vida do plano (Fase 2). ---------------------------
  const lifecycleCaps = {
    presentation: isPlannerAnywhere || session.isAdminMaster,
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

  // PPR5: o painel do programa vale para o Empresarial E para o PPR+.
  const isProgramMember =
    (Boolean(client.empresarial_company_id) &&
      client.empresarial_active !== false) ||
    Boolean(client.ppr_membership_id);
  const program = isProgramMember ? await loadClientPrograms(client.id) : null;
  const pillar = client.methodology_pillar as MethodologyPillar | null;

  // Ferramentas embutidas em cada passo do roteiro (Fases 2/6): cada momento da
  // consulta traz a ferramenta certa — considerações, coleta de mídia, gravação
  // e envio ao planejamento. Os demais passos são só orientação.
  const evalById = new Map(evaluations.map((e) => [e.id, e]));
  const hasConsent = Boolean(consent);

  // OD2: o Coordenador SUGERE no desenho, na avaliação e na reavaliação; o
  // Planner define. Admin que não é o titular só vê (D6).
  const podeSugerir = Boolean(flowKind) && podeSugerirOdontograma(session, [clinicId]);
  const blocoDoOdontograma = (
    <div id="odontograma">
      <Ferramenta
        icone={Smile}
        titulo="Odontograma — o que você encontrou em cada dente"
        linha={
          podeSugerir
            ? "A sua marca é uma SUGESTÃO (aparece tracejada): o Planner define. Dá para desfazer enquanto ele não decidiu."
            : "Só leitura aqui: quem sugere é o Coordenador, na avaliação ou na reavaliação; quem define é o Planner."
        }
      >
        {podeSugerir && (
          <ol className="mb-3 grid gap-1.5 text-xs sm:grid-cols-4">
            {[
              "Toque no dente (ou escolha uma região)",
              "Escolha a face, se for o caso",
              "Escolha a situação",
              "Clique em Sugerir",
            ].map((passo, i) => (
              <li key={passo} className="flex items-center gap-1.5 rounded-lg bg-muted/50 px-2 py-1.5">
                <span
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground"
                  aria-hidden
                >
                  {i + 1}
                </span>
                {passo}
              </li>
            ))}
          </ol>
        )}
        {odontograma ? (
          <PainelDoDiagnostico
            clientId={client.id}
            modo={podeSugerir ? "sugerir" : "leitura"}
            clinicId={clinicId}
            dados={odontograma}
            euId={session.userId}
            podeMudarDenticao={podeSugerir}
          />
        ) : (
          <p className="text-sm text-destructive">
            Não foi possível carregar os dentes agora. Recarregue a página; se continuar, avise o suporte.
          </p>
        )}
      </Ferramenta>
    </div>
  );
  // ORTO7 (R3): a indicação de ortodontia vive na rodada ABERTA desta unidade
  // (é nela que o Coordenador escreve); se não houver, a mais recente marcada.
  const rodadaAberta = evaluations.find((e) => e.status === "open" && e.clinicName === clinicName) ?? evaluations.find((e) => e.status === "open");
  const rodadaIndicada = evaluations.find((e) => e.orthoIndicated);
  const rodadaDaIndicacao = rodadaAberta ?? rodadaIndicada ?? null;
  const orthoIndication: OrthoIndicationState = {
    indicated: rodadaDaIndicacao?.orthoIndicated === true,
    note: rodadaDaIndicacao?.orthoIndicationNote ?? null,
    at: rodadaDaIndicacao?.orthoIndicatedAt ?? null,
    byName: rodadaDaIndicacao?.orthoIndicatedByName ?? null,
    roundLabel: rodadaDaIndicacao ? evaluationLabel(rodadaDaIndicacao) : null,
    locked: Boolean(rodadaDaIndicacao?.diagnosisFinalizedAt),
  };
  const blocoDaIndicacao = <OrthoIndicationBlock clientId={client.id} current={orthoIndication} />;

  // 0441: "Sugerir PPR+" — o irmão da indicação, na mesma rodada. Sem a 0441
  // no banco (`disponivel` falso), o quadro não aparece.
  const sugestaoNaRodada = rodadaDaIndicacao
    ? sugestoesDePpr.sugestoes.find((x) => x.evaluationId === rodadaDaIndicacao.id) ?? null
    : null;
  const quadroDePpr = estadoDoQuadroDePpr({
    participaDoPpr: Boolean(ppr.current),
    sugeridoNaRodada: Boolean(sugestaoNaRodada),
    rodadaTrancada: Boolean(rodadaDaIndicacao?.diagnosisFinalizedAt),
  });
  const mostraQuadroDePpr = Boolean(flowKind) && sugestoesDePpr.disponivel;
  const blocoDoPpr = (
    <PprSuggestionBlock
      clientId={client.id}
      estado={quadroDePpr}
      atual={sugestaoNaRodada}
      planoAtual={ppr.current?.planName ?? null}
    />
  );

  // -- O que falta (a barra de baixo) e a área em que a tela abre. ------------
  const marcasMinhas =
    podeSugerir && odontograma?.achados && rodadaAberta
      ? odontograma.achados.filter(
          (a) =>
            a.evaluationId === rodadaAberta.id &&
            a.origem === "suggestion" &&
            a.criadoPor === session.userId
        ).length
      : null;
  const qualidadeAberta = qualityChecklists.filter((q) => !q.locked);
  const estado: EstadoDaAvaliacao = {
    temConsentimento: hasConsent,
    anamneseFalta: anamnesisMissing,
    anamneseVencida: anamnesisOutdated,
    ehReavaliacao: isReeval,
    marcasNoOdontograma: marcasMinhas,
    arquivos: media.length,
    ortodontiaIndicada: flowKind && !orthoIndication.locked ? orthoIndication.indicated : null,
    pprSugerido: mostraQuadroDePpr && quadroDePpr.tipo === "editavel" ? quadroDePpr.sugerido : null,
    qualidadeSemResposta:
      qualidadeAberta.length > 0
        ? qualidadeAberta.reduce((n, q) => n + q.items.filter((i) => !i.status).length, 0)
        : null,
  };
  const pendencias = pendenciasDaAvaliacao(estado);
  // Fora da avaliação e da reavaliação, o que traz o Coordenador aqui costuma
  // ser o plano (aprovar a opção): com plano, a tela abre nele.
  const inicial =
    areaPedida ?? (!flowKind && plans.length > 0 ? "plano" : areaInicial(estado));

  const foraDoFluxo = !flowKind && (
    <p className="flex items-start gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-100">
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        Este cliente está na fase <b>{PHASE_LABELS[phase]}</b>. Marcar o odontograma e indicar
        ortodontia é da <b>avaliação</b> (Fase 2) e da <b>reavaliação</b> (Fase 6): aqui o
        odontograma é só leitura. Anamnese, considerações, fotos e exames continuam liberados.
      </span>
    </p>
  );

  return (
    // Em tela grande o cockpit ocupa a altura que sobra abaixo da barra de
    // cima e NÃO rola inteiro: o cabeçalho do paciente e a barra de conclusão
    // ficam parados, e cada coluna rola por dentro. (O `<main>` do sistema não
    // é quem rola, então `sticky` aqui não prenderia nada.)
    <div className="mx-auto max-w-[96rem] space-y-4 px-4 py-4 xl:flex xl:h-[calc(100dvh-3.5rem-var(--faixa-treino,0px))] xl:flex-col xl:gap-4 xl:space-y-0 xl:overflow-hidden">
      <header className="relative shrink-0 overflow-hidden rounded-xl border bg-card">
        <div
          className="h-1 w-full"
          style={{ backgroundColor: PHASE_COLORS[phase] }}
          aria-hidden
        />
        <RisarteMark className="pointer-events-none absolute top-2 -right-4 h-20 text-gold/10" />
        <div className="relative space-y-2.5 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-gold-forte"
                aria-hidden
              >
                {initialsOf(client.full_name)}
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Stethoscope className="size-3" />
                  {flowKind === "reavaliacao"
                    ? "Reavaliação"
                    : flowKind === "avaliacao"
                      ? "Avaliação"
                      : "Cockpit de Avaliação"}{" "}
                  · Coordenador Clínico{clinicName ? ` · ${clinicName}` : ""}
                </p>
                <h1 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-semibold tracking-tight sm:text-xl">
                  {client.full_name}
                  {client.code && (
                    <span className="rounded-md bg-gold/15 px-2 py-0.5 font-mono text-xs font-medium text-gold-tinta">
                      {client.code}
                    </span>
                  )}
                </h1>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <BotaoDeGravacao
                clientId={client.id}
                clinicId={clinicId}
                clientName={client.full_name}
              />
              {flowKind && <RoteiroDialog kind={flowKind} guidance={guidance} />}
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href={`/prontuarios/${clientId}`} />}
              >
                <FileText className="mr-1 size-3.5" />
                Ficha completa
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <PhaseBadge phase={phase} showNumber />
            {rodadaAberta && (
              <Badge variant="outline">{evaluationLabel(rodadaAberta)} · aberta</Badge>
            )}
            {client.journey_status && (
              <Badge variant="outline" className="border-primary text-primary">
                {STATUS_LABELS[client.journey_status as JourneyStatus]}
              </Badge>
            )}
            <Badge className="bg-gold text-gold-foreground">
              {pillar ? PILLAR_LABELS[pillar] : "Pilar a definir"}
            </Badge>
            <span
              className={
                hasConsent
                  ? "inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200"
                  : "inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
              }
            >
              {hasConsent ? "Consentimento registrado" : "Sem consentimento (LGPD)"}
            </span>
            {/* OC-00062: o alerta diz O QUE foi marcado na anamnese. */}
            {alertasDaAnamnese.map((a, i) => (
              <span
                key={i}
                title={a.label}
                className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive"
              >
                <HeartPulse className="size-3.5 shrink-0" aria-hidden />
                {a.itens.length > 0 ? a.itens.join(", ") : a.message}
                {a.detalhe ? ` · ${a.detalhe}` : ""}
              </span>
            ))}
          </div>

          <ProgramasDoCliente
            ppr={ppr.current}
            jaFoiDoPpr={ppr.past.length > 0}
            ortho={ortho}
            empresarial={
              client.empresarial_company_id
                ? {
                    companyName:
                      (client as { empresarial_company_name?: string | null })
                        .empresarial_company_name ?? null,
                    active: client.empresarial_active !== false,
                  }
                : null
            }
            indica={indica}
          />
        </div>
      </header>

      <div className="grid items-start gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-stretch">
        <CockpitAreas
          inicial={inicial}
          pendencias={pendencias}
          anamnese={
            <>
              {/* Consentimento (LGPD) — pré-requisito da anamnese e dos arquivos. */}
              <ConsentGate clientId={client.id} consent={consent} canEdit />
              <AnamnesisFill
                clientId={client.id}
                canEdit
                hasConsent={hasConsent}
                templates={anamnesis.templates}
                fills={anamnesis.fills}
                clientGender={client.gender as string | null}
              />
            </>
          }
          exame={
            <>
              {foraDoFluxo}
              {/* 0421: o controle de qualidade de cada plano que terminou
                  (na Fase 5, a reavaliação do fim de um plano acontece aqui). */}
              {blocoDaQualidade}
              {/* ORTO7 (R3): a indicação nasce no exame clínico — e fica no
                  alto da área, à vista, não dentro de um passo recolhido. */}
              {flowKind && (
                <div className={mostraQuadroDePpr ? "grid gap-4 lg:grid-cols-2" : undefined}>
                  <div id="indicar-ortodontia">{blocoDaIndicacao}</div>
                  {mostraQuadroDePpr && <div id="sugerir-ppr">{blocoDoPpr}</div>}
                </div>
              )}
              {/* OD2: o exame dos dentes. */}
              {blocoDoOdontograma}
            </>
          }
          arquivos={
            <Ferramenta
              icone={Camera}
              titulo="Fotos, radiografias e exames"
              linha="Envie os arquivos da consulta ou cole o link do escaneamento. Tudo fica guardado de forma privada, na rodada atual."
            >
              {!hasConsent && (
                <p className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                  Registre o consentimento do paciente (área Anamnese) para enviar arquivos.
                </p>
              )}
              <MediaCollectionBlock
                clientId={client.id}
                clinicId={clinicId}
                media={media}
                canEdit
                hasConsent={hasConsent}
              />
            </Ferramenta>
          }
          plano={
            <Ferramenta
              icone={Layers}
              titulo="Plano de tratamento"
              linha="O plano é criado pelo Planner no Centro de Planejamento. Aqui você acompanha e aprova cada opção."
            >
              <PlanEditorSwitcher
                clientId={client.id}
                clientName={client.full_name}
                plans={plans}
                sequencias={sequencias}
                odonto={odontoDoPlano}
                canEdit={false}
                canReview
                inPlanningPhase={phase === "planning_center"}
                catalog={[]}
                protocols={{}}
                realStats={{}}
                currentPillar={pillar}
                lifecycleCaps={lifecycleCaps}
                programActive={program?.active ?? false}
                programCompanyName={program?.companyName ?? null}
                programBenefits={program?.byProcedure ?? {}}
              />
            </Ferramenta>
          }
          enviar={
            <SendToPlanningBlock
              clientId={client.id}
              clientName={client.full_name}
              canSend={canSendToPlanning}
              blocked={anamnesisBlocksPlanning}
              blockMessage={anamnesisBlockMessage}
              // 0266: na REAVALIAÇÃO há duas saídas, e as duas são atos — não
              // precisa de novo plano, conclui aqui mesmo (o cartão anda para o
              // Acompanhamento sozinho).
              podeConcluirReavaliacao={phase === "reevaluation" && canSendToPlanning}
            />
          }
        />

        {/* Coluna de apoio: o que o Coordenador consulta em qualquer área. */}
        <aside className="space-y-4 xl:min-h-0 xl:overflow-y-auto xl:pr-1">
          <Ferramenta
            icone={MessageSquareText}
            titulo="Considerações clínicas"
            linha="Queixa principal, relatos e observações. O Planner e o Comercial leem o que você escrever aqui."
          >
            <ConsiderationsBlock
              clientId={client.id}
              notes={notes}
              canEdit
              evalById={evalById}
            />
          </Ferramenta>

          {(flowKind === "reavaliacao" || (!flowKind && evaluations.length > 0)) && (
            <Ferramenta icone={RefreshCw} titulo="Rodada">
              <RoundsBlock clientId={client.id} evaluations={evaluations} canEdit />
            </Ferramenta>
          )}

          <Ferramenta icone={ListChecks} titulo="Resumo do cliente">
            <ClientStatusPanel status={clientStatus} compacto />
          </Ferramenta>

          <Ferramenta icone={History} titulo="Histórico">
            <HistoryDialogs
              progress={progressHistory}
              appointments={apptHistory}
              plans={planHistory}
            />
          </Ferramenta>

          <p className="flex items-start gap-1.5 px-1 text-xs text-muted-foreground">
            <Mic className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            A gravação começa sozinha ao chamar o paciente e para ao concluir o atendimento. Fica
            guardada de forma privada, junto dos demais arquivos.
          </p>
        </aside>
      </div>
    </div>
  );
}
