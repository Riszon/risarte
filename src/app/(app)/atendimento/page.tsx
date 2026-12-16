import type { Metadata } from "next";
import { getSessionContext, hasRoleInClinic } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FilterForm } from "@/components/filter-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  AppointmentStatus,
  AppointmentType,
  AttendanceStatus,
} from "@/lib/appointments";
import { pendenteDesde } from "@/lib/appointments";
import {
  resolveAgendaSettings,
  type AgendaSettingRow,
} from "@/lib/agenda-settings";
import type { JourneyPhase } from "@/lib/journey";
import { ListaComBusca } from "@/components/ui/lista-com-busca";
import { localDaSessao } from "@/lib/odontograma/execucao";
import {
  FilaParaReceber,
  carregarFilaParaReceber,
} from "@/components/venda-direta/fila-para-receber";
import {
  AttendancePanel,
  type PanelAppointment,
  type SwapStaff,
} from "./attendance-panel";
import {
  AttendanceIndicators,
  type AttendanceMetrics,
  type MetricPerson,
} from "./attendance-indicators";
import {
  BRAZIL_TIME_ZONE,
  addDaysIso,
  formatBrDate,
  formatInBrazil,
  startOfDayInBrazil,
  startOfTodayInBrazil,
  todayInBrazil,
  weekdayOf,
} from "@/lib/dates";

export const metadata: Metadata = { title: "Atendimento" };

type Row = {
  id: string;
  type: AppointmentType;
  status: AppointmentStatus;
  starts_at: string;
  attendance: AttendanceStatus | null;
  checked_in_at: string | null;
  called_at: string | null;
  done_at: string | null;
  checked_in_by: string | null;
  called_by: string | null;
  done_by: string | null;
  provider_user_id: string | null;
  clinic_id: string;
  is_online: boolean | null;
  provider: { full_name: string } | null;
  clinics: { name: string } | null;
  room: { name: string } | null;
  clients: { id: string; full_name: string; journey_phase: JourneyPhase } | null;
};

type Period = "dia" | "semana" | "mes";

const PERIOD_LABELS: Record<Period, string> = {
  dia: "Dia",
  semana: "Semana",
  mes: "Mês",
};

// ⚠️ PERÍODO EM DIAS BRASILEIROS. `setHours(0,0,0,0)` zerava o relógio da
// máquina — UTC no servidor —, então "hoje" começava às 21h de ontem.
function startOfWeekIso(iso: string): string {
  const dia = weekdayOf(iso);
  return addDaysIso(iso, dia === 0 ? -6 : 1 - dia);
}

function periodRange(period: Period): { start: Date; end: Date; label: string } {
  const hoje = todayInBrazil();
  const meiaNoite = (iso: string) => startOfDayInBrazil(iso);

  if (period === "semana") {
    const inicio = startOfWeekIso(hoje);
    const ultimo = addDaysIso(inicio, 6);
    const curto = (iso: string) =>
      formatInBrazil(meiaNoite(iso), { day: "2-digit", month: "2-digit" });
    return {
      start: meiaNoite(inicio),
      end: meiaNoite(addDaysIso(inicio, 7)),
      label: `semana de ${curto(inicio)} a ${curto(ultimo)}`,
    };
  }
  if (period === "mes") {
    const primeiro = `${hoje.slice(0, 7)}-01`;
    const proximo = `${addDaysIso(primeiro, 31).slice(0, 7)}-01`;
    return {
      start: meiaNoite(primeiro),
      end: meiaNoite(proximo),
      label: formatInBrazil(meiaNoite(primeiro), {
        month: "long",
        year: "numeric",
      }),
    };
  }
  return {
    start: meiaNoite(hoje),
    end: meiaNoite(addDaysIso(hoje, 1)),
    label: `hoje, ${formatBrDate(meiaNoite(hoje))}`,
  };
}

type MetricsRow = {
  id: string;
  status: AppointmentStatus;
  starts_at: string;
  attendance: AttendanceStatus | null;
  checked_in_at: string | null;
  called_at: string | null;
  done_at: string | null;
  provider_user_id: string | null;
  clients: { id: string; full_name: string } | null;
};

/** Calcula os indicadores do Atendimento para uma ou VÁRIAS unidades (consolidado).
 * scopeProviderId != null limita a um profissional (dentista ou filtro). */
async function computeAttendanceMetrics(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clinicIds: string[],
  scopeProviderId: string | null,
  start: Date,
  end: Date
): Promise<AttendanceMetrics> {
  const empty: AttendanceMetrics = {
    scheduled: 0,
    attended: 0,
    completed: 0,
    attendanceRate: null,
    completionRate: null,
    productivity: 0,
    avgWaitMin: null,
    avgServiceMin: null,
    noShows: [],
    cancellations: [],
    giveUps: [],
    swaps: [],
  };
  if (clinicIds.length === 0) return empty;

  let apptQ = supabase
    .from("appointments")
    .select(
      "id, status, starts_at, attendance, checked_in_at, called_at, done_at, provider_user_id, clients ( id, full_name )"
    )
    .in("clinic_id", clinicIds)
    .gte("starts_at", start.toISOString())
    .lt("starts_at", end.toISOString());
  if (scopeProviderId) apptQ = apptQ.eq("provider_user_id", scopeProviderId);
  const { data } = await apptQ.returns<MetricsRow[]>();
  const rows = data ?? [];

  const person = (r: MetricsRow): MetricPerson => ({
    id: r.clients?.id ?? null,
    name: r.clients?.full_name ?? "—",
    detail: new Date(r.starts_at).toLocaleTimeString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
      hour: "2-digit",
      minute: "2-digit",
    }),
  });
  const completed = rows.filter((r) => r.attendance === "done");
  const noShows = rows.filter((r) => r.status === "no_show");
  const cancellations = rows.filter(
    (r) => r.status === "cancelled" && r.attendance !== "gave_up"
  );
  const giveUps = rows.filter((r) => r.attendance === "gave_up");
  const attended = rows.filter((r) => r.checked_in_at).length;
  const avg = (a: number[]) =>
    a.length > 0 ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  const waitVals = rows
    .filter((r) => r.checked_in_at && r.called_at)
    .map(
      (r) =>
        (new Date(r.called_at as string).getTime() -
          new Date(r.checked_in_at as string).getTime()) /
        60000
    )
    .filter((m) => m >= 0);
  const svcVals = rows
    .filter((r) => r.called_at && r.done_at)
    .map(
      (r) =>
        (new Date(r.done_at as string).getTime() -
          new Date(r.called_at as string).getTime()) /
        60000
    )
    .filter((m) => m >= 0);

  let prodQ = supabase
    .from("treatment_sessions")
    .select("id", { count: "exact", head: true })
    .in("clinic_id", clinicIds)
    .eq("status", "done")
    .gte("done_at", start.toISOString())
    .lt("done_at", end.toISOString());
  if (scopeProviderId) prodQ = prodQ.eq("executed_by", scopeProviderId);
  const { count: productivity } = await prodQ;

  let swapQ = supabase
    .from("appointment_provider_swaps")
    .select("id, appointment_id, from_provider, to_provider, created_at")
    .in("clinic_id", clinicIds)
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString())
    .order("created_at", { ascending: false });
  if (scopeProviderId)
    swapQ = swapQ.or(
      `from_provider.eq.${scopeProviderId},to_provider.eq.${scopeProviderId}`
    );
  const { data: swapRows } = await swapQ.returns<
    {
      id: string;
      appointment_id: string;
      from_provider: string | null;
      to_provider: string;
    }[]
  >();
  const swapList = swapRows ?? [];
  const apptIds = [...new Set(swapList.map((s) => s.appointment_id))];
  const clientByAppt = new Map<string, { id: string; name: string }>();
  if (apptIds.length > 0) {
    const { data: apps } = await supabase
      .from("appointments")
      .select("id, clients ( id, full_name )")
      .in("id", apptIds)
      .returns<
        { id: string; clients: { id: string; full_name: string } | null }[]
      >();
    for (const a of apps ?? []) {
      if (a.clients)
        clientByAppt.set(a.id, { id: a.clients.id, name: a.clients.full_name });
    }
  }
  const provIds = [
    ...new Set(
      swapList
        .flatMap((s) => [s.from_provider, s.to_provider])
        .filter((x): x is string => Boolean(x))
    ),
  ];
  const provName = new Map<string, string>();
  if (provIds.length > 0) {
    const { data: people } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", provIds);
    for (const p of people ?? []) provName.set(p.id, p.full_name);
  }
  const swaps: MetricPerson[] = swapList.map((s) => {
    const c = clientByAppt.get(s.appointment_id);
    const from = s.from_provider ? (provName.get(s.from_provider) ?? "—") : "—";
    const to = provName.get(s.to_provider) ?? "—";
    return { id: c?.id ?? null, name: c?.name ?? "Cliente", detail: `${from} → ${to}` };
  });

  return {
    scheduled: rows.length,
    attended,
    completed: completed.length,
    attendanceRate:
      rows.length > 0 ? Math.round((attended / rows.length) * 100) : null,
    completionRate:
      rows.length > 0
        ? Math.round((completed.length / rows.length) * 100)
        : null,
    productivity: productivity ?? 0,
    avgWaitMin: avg(waitVals),
    avgServiceMin: avg(svcVals),
    noShows: noShows.map(person),
    cancellations: cancellations.map(person),
    giveUps: giveUps.map(person),
    swaps,
  };
}

export default async function AtendimentoPage(
  props: PageProps<"/atendimento">
) {
  const session = await getSessionContext();
  const searchParams = await props.searchParams;
  const supabase = await createClient();

  // A Consultor Comercial (franchisor context) sees only their own scheduled
  // clients across the units they cover.
  const activeIsUnit = session.activeClinic?.type === "franchise_unit";
  const isConsultant = Object.values(session.rolesByClinic).some((r) =>
    r.includes("commercial_consultant")
  );
  const consultantView = !activeIsUnit && isConsultant;

  const period: Period =
    searchParams.periodo === "semana" || searchParams.periodo === "mes"
      ? searchParams.periodo
      : "dia";
  const providerFilter =
    typeof searchParams.profissional === "string"
      ? searchParams.profissional
      : "";
  const unitParam =
    typeof searchParams.unidade === "string" ? searchParams.unidade : "";
  const { start, end, label: periodLabel } = periodRange(period);

  // #4/#5: Admin (e quem acessa >1 unidade) escolhe a unidade NA TELA (?unidade)
  // e pode ver o consolidado ("todas"). Quem só tem 1 unidade segue igual.
  let accessibleUnits: { id: string; name: string }[] = [];
  if (!consultantView) {
    if (session.isAdminMaster) {
      const { data: us } = await supabase
        .from("clinics")
        .select("id, name")
        .eq("type", "franchise_unit")
        .eq("is_active", true)
        .order("name")
        .returns<{ id: string; name: string }[]>();
      accessibleUnits = us ?? [];
    } else {
      accessibleUnits = session.clinics
        .filter((c) => c.type === "franchise_unit")
        .map((c) => ({ id: c.id, name: c.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
  }
  const isMultiUnit = accessibleUnits.length > 1;
  const consolidated = !consultantView && isMultiUnit && unitParam === "todas";
  const pickedUnitId = accessibleUnits.find((u) => u.id === unitParam)?.id;
  // Unidade-alvo (modo por unidade): escolhida no seletor, senão a ativa, senão
  // a única acessível.
  const clinicId = consolidated
    ? undefined
    : (pickedUnitId ??
      (activeIsUnit ? session.activeClinic?.id : undefined) ??
      (accessibleUnits.length === 1 ? accessibleUnits[0].id : undefined));
  // Filtro de unidade do Consultor (mantém o comportamento antigo do ?unidade).
  const unitFilter = consultantView ? unitParam : "";

  // Seletor de unidade (Admin/multi-unidade) — reaproveitado nos cabeçalhos.
  const unitPicker = isMultiUnit ? (
    <select
      name="unidade"
      defaultValue={consolidated ? "todas" : (clinicId ?? "")}
      className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
    >
      <option value="todas">Todas as unidades</option>
      {accessibleUnits.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name}
        </option>
      ))}
    </select>
  ) : null;

  // Sem unidade resolvida (não é consolidado nem consultor): pede pra escolher.
  if (!consultantView && !consolidated && !clinicId) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Atendimento</h1>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Selecione uma unidade</CardTitle>
            <CardDescription>
              O painel de atendimento (sala de espera) é por unidade.
              {isMultiUnit
                ? " Escolha a unidade abaixo."
                : " Use o seletor no menu lateral para entrar em uma unidade."}
            </CardDescription>
          </CardHeader>
          {isMultiUnit && (
            <CardContent>
              <FilterForm className="flex flex-wrap items-center gap-2">
                {unitPicker}
              </FilterForm>
            </CardContent>
          )}
        </Card>
      </div>
    );
  }

  // Modo consolidado: só os indicadores de TODAS as unidades (painel é por unidade).
  if (consolidated) {
    const metrics = await computeAttendanceMetrics(
      supabase,
      accessibleUnits.map((u) => u.id),
      null,
      start,
      end
    );
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Atendimento
            </h1>
            <p className="text-sm text-muted-foreground">
              Indicadores consolidados — todas as unidades — {periodLabel}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AttendanceIndicators
              metrics={metrics}
              periodLabel={periodLabel}
              scopeNote="Consolidado — todas as unidades."
            />
            <FilterForm className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 px-3 py-2">
              {unitPicker}
              <select
                name="periodo"
                defaultValue={period}
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                  <option key={p} value={p}>
                    {PERIOD_LABELS[p]}
                  </option>
                ))}
              </select>
            </FilterForm>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Sala de espera por unidade
            </CardTitle>
            <CardDescription>
              A sala de espera é operacional de uma unidade. Escolha uma unidade
              no seletor acima para acompanhar a fila; aqui você vê os
              indicadores consolidados de todas as unidades.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const SELECT =
    "id, type, status, starts_at, attendance, checked_in_at, called_at, done_at, checked_in_by, called_by, done_by, provider_user_id, clinic_id, is_online, provider:profiles!appointments_provider_user_id_fkey ( full_name ), clinics ( name ), room:clinic_rooms ( name ), clients ( id, full_name, journey_phase )";

  const todayStart = startOfTodayInBrazil();

  // H3.4: dispara os alertas de espera longa / pendências de dias anteriores
  // (idempotente — dedupe no banco) e resolve o limite de espera da unidade.
  let waitingAlertMinutes = 20;
  if (!consultantView && clinicId) {
    const { data: settingRows } = await supabase
      .from("clinic_agenda_settings")
      .select(
        "clinic_id, open_time, close_time, weekdays, chairs, lunch_enabled, lunch_start, lunch_end, waiting_alert_minutes"
      )
      .returns<AgendaSettingRow[]>();
    await supabase.rpc("notify_attendance_alerts", { p_clinic_id: clinicId });
    waitingAlertMinutes = resolveAgendaSettings(
      settingRows ?? [],
      clinicId
    ).waitingAlertMinutes;
  }

  let query = supabase
    .from("appointments")
    .select(SELECT)
    .gte("starts_at", start.toISOString())
    .lt("starts_at", end.toISOString())
    .order("starts_at");
  if (consultantView) {
    query = query.eq("provider_user_id", session.userId);
  } else {
    query = query.eq("clinic_id", clinicId!);
  }
  const { data } = await query.returns<Row[]>();
  let rows = data ?? [];

  // OC-00091: o que está EM ATENDIMENTO aparece no quadro, seja de que dia for.
  // Uma apresentação de AMANHÃ iniciada hoje pelo funil ficava "em
  // atendimento" sem aparecer em lugar nenhum — e o profissional ficava preso
  // ("já está em atendimento não concluído") sem ter onde concluir.
  {
    let abertos = supabase
      .from("appointments")
      .select(SELECT)
      .eq("attendance", "in_service")
      .order("starts_at");
    abertos = consultantView
      ? abertos.eq("provider_user_id", session.userId)
      : abertos.eq("clinic_id", clinicId!);
    const { data: emAndamento } = await abertos.returns<Row[]>();
    const jaNaLista = new Set(rows.map((r) => r.id));
    rows = [...rows, ...(emAndamento ?? []).filter((r) => !jaNaLista.has(r.id))];
  }

  // OC-00190: quem CHEGOU no período para um horário de OUTRO dia (adiantou a
  // consulta) aparece em espera no dia da chegada. Antes ficava invisível na
  // visão do dia até alguém chamar — só aí entrava pela regra do OC-00091.
  {
    let chegaram = supabase
      .from("appointments")
      .select(SELECT)
      .eq("attendance", "waiting")
      .gte("checked_in_at", start.toISOString())
      .lt("checked_in_at", end.toISOString())
      .order("starts_at");
    chegaram = consultantView
      ? chegaram.eq("provider_user_id", session.userId)
      : chegaram.eq("clinic_id", clinicId!);
    const { data: emEspera } = await chegaram.returns<Row[]>();
    const jaNaLista = new Set(rows.map((r) => r.id));
    rows = [...rows, ...(emEspera ?? []).filter((r) => !jaNaLista.has(r.id))];
  }

  // H3.4b: pendências de dias anteriores (a chegar / em espera / em atendimento)
  // são CARREGADAS para o painel de hoje até serem resolvidas — sem precisar
  // caçar em que dia ficaram. (Só na visão da unidade.)
  let carriedCount = 0;
  if (!consultantView && clinicId) {
    // Pendências de dias anteriores: as que continuam EM ABERTO
    // (scheduled/confirmed) + as CONCLUÍDAS HOJE (done_at de hoje) — estas para
    // o card não "sumir" da coluna Concluídos logo após concluir/resolver.
    const { data: carried } = await supabase
      .from("appointments")
      .select(SELECT)
      .eq("clinic_id", clinicId)
      .lt("starts_at", todayStart.toISOString())
      .or(
        `status.in.(scheduled,confirmed),done_at.gte.${todayStart.toISOString()}`
      )
      .order("starts_at")
      .returns<Row[]>();
    const seen = new Set(rows.map((r) => r.id));
    const extra = (carried ?? []).filter((r) => !seen.has(r.id));
    // O aviso conta só as que ainda estão EM ABERTO (não as já resolvidas hoje).
    carriedCount = extra.filter(
      (r) => r.status === "scheduled" || r.status === "confirmed"
    ).length;
    rows = [...extra, ...rows];
  }

  // Resolve the names of everyone who moved a client (and the providers, for
  // the professional filter) in a single query.
  const userIds = [
    ...new Set(
      rows.flatMap((r) =>
        [r.checked_in_by, r.called_by, r.done_by, r.provider_user_id].filter(
          (x): x is string => Boolean(x)
        )
      )
    ),
  ];
  const nameById = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: people } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", userIds);
    for (const p of people ?? []) nameById.set(p.id, p.full_name);
  }
  const nameOf = (id: string | null, fallback?: string | null) =>
    (id ? nameById.get(id) : null) ?? fallback ?? null;

  // Professional filter options (unit view): distinct providers in the period.
  const providerOptions = consultantView
    ? []
    : [
        ...new Map(
          rows
            .filter((r) => r.provider_user_id)
            .map((r) => [
              r.provider_user_id as string,
              nameOf(r.provider_user_id, r.provider?.full_name) ?? "—",
            ])
        ).entries(),
      ]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name));

  // Unit options for the Consultor view (their clients spread across units).
  const consultantUnits = consultantView
    ? [
        ...new Map(
          rows
            .filter((r) => r.clinic_id)
            .map((r) => [r.clinic_id, r.clinics?.name ?? "—"])
        ).entries(),
      ]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  let shown = rows;
  if (consultantView) {
    if (unitFilter) shown = rows.filter((r) => r.clinic_id === unitFilter);
  } else if (providerFilter) {
    shown = rows.filter((r) => r.provider_user_id === providerFilter);
  }

  const todayIsoDate = `${todayStart.getFullYear()}-${String(todayStart.getMonth() + 1).padStart(2, "0")}-${String(todayStart.getDate()).padStart(2, "0")}`;
  const localDate = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  // H4.6 A1: sessões de tratamento ainda em aberto ligadas a cada atendimento
  // mostrado — usadas na confirmação "O que foi feito hoje?" (baixa parcial).
  const sessionsByAppt = new Map<
    string,
    { id: string; label: string; plannedMinutes: number | null }[]
  >();
  const shownIds = shown.map((a) => a.id);
  if (shownIds.length > 0) {
    const { data: sessRows } = await supabase
      .from("treatment_sessions")
      .select(
        "id, appointment_id, client_id, procedure_name, name, planned_minutes, plan_order, session_index, session_total, stage_name"
      )
      .in("appointment_id", shownIds)
      .not("status", "in", "(done,cancelled)")
      .order("plan_order", { nullsFirst: false })
      .order("session_index")
      .returns<
        {
          id: string;
          appointment_id: string;
          client_id: string;
          procedure_name: string;
          name: string | null;
          planned_minutes: number | null;
          plan_order: number | null;
          session_index: number;
          session_total: number;
          stage_name: string | null;
        }[]
      >();
    // OD5: o dente de cada sessão (leitura própria, 0314 — o dentista não lê
    // os itens do plano). Uma leitura por cliente com sessão hoje; sem a 0314
    // ou sem acesso, a sessão segue sem o dente, como antes.
    const localPorSessao = new Map<string, string | null>();
    const clientesComSessao = [...new Set((sessRows ?? []).map((s) => s.client_id))];
    if (clientesComSessao.length > 0) {
      const { data: regioes } = await supabase.from("dental_regions").select("code, name");
      const nomeDaRegiao = (c: string) => regioes?.find((r) => r.code === c)?.name?.trim();
      const leituras = await Promise.all(
        clientesComSessao.map((c) => supabase.rpc("odontogram_sessions", { p_client: c }))
      );
      for (const r of leituras) {
        if (r.error) continue;
        for (const s of (r.data ?? []) as {
          session_id: string;
          tooth_code: string | null;
          face_codes: string[] | null;
          region_code: string | null;
        }[]) {
          localPorSessao.set(
            s.session_id,
            localDaSessao(
              { toothCode: s.tooth_code, faceCodes: s.face_codes ?? [], regionCode: s.region_code },
              nomeDaRegiao
            )
          );
        }
      }
    }
    for (const s of sessRows ?? []) {
      const list = sessionsByAppt.get(s.appointment_id) ?? [];
      // I7: o dentista precisa saber QUAL sessão é (nome do protocolo quando
      // existe, senão "Sessão X de Y") e de que etapa ela vem. OD5: e o dente.
      const which = s.name ?? `Sessão ${s.session_index} de ${s.session_total}`;
      const onde = localPorSessao.get(s.id);
      list.push({
        id: s.id,
        label: `${s.procedure_name}${onde ? ` — ${onde}` : ""} — ${which}${s.stage_name ? ` · ${s.stage_name}` : ""}`,
        plannedMinutes: s.planned_minutes,
      });
      sessionsByAppt.set(s.appointment_id, list);
    }
  }

  const appointments: PanelAppointment[] = shown.map((a) => {
    const apptDate = localDate(a.starts_at);
    return {
      id: a.id,
      type: a.type,
      status: a.status,
      starts_at: a.starts_at,
      attendance: a.attendance,
      clientId: a.clients?.id ?? null,
      clientName: a.clients?.full_name ?? "—",
      providerName: nameOf(a.provider_user_id, a.provider?.full_name),
      providerUserId: a.provider_user_id,
      calledBy: a.called_by,
      clinicName: consultantView ? (a.clinics?.name ?? null) : null,
      // A gravação da consulta precisa saber em que unidade guardar o áudio.
      clinicId: a.clinic_id ?? null,
      roomName: a.is_online ? "ONLINE" : (a.room?.name ?? null),
      isOnline: Boolean(a.is_online),
      // H3.4b: carregado de um dia anterior ainda sem resolução.
      // OC-00029: só enquanto em aberto (o concluído hoje não é pendência).
      pendingSinceIso: pendenteDesde(apptDate, todayIsoDate, a.status),
      // OC-00091: iniciado ANTES do dia marcado (o funil chama a apresentação
      // de amanhã). O card diz de que dia é, para ninguém achar que é de hoje.
      scheduledForIso: apptDate > todayIsoDate ? apptDate : null,
      checkedInAt: a.checked_in_at,
      calledAt: a.called_at,
      doneAt: a.done_at,
      checkedInByName: nameOf(a.checked_in_by),
      calledByName: nameOf(a.called_by),
      doneByName: nameOf(a.done_by),
      sessions: sessionsByAppt.get(a.id) ?? [],
    };
  });

  // Reception registers arrival; in the Consultor view the Consultor handles
  // all steps of their own presentations (arrival, call, conclude).
  const canCheckIn =
    consultantView || hasRoleInClinic(session, clinicId, ["receptionist", "sdr"]);
  const canCall =
    consultantView ||
    hasRoleInClinic(session, clinicId, [
      "clinical_coordinator",
      "dentist",
      "commercial_consultant",
    ]);
  // H4.6 A1: quem atendeu confirma a baixa das sessões — o Dentista e, desde
  // a OD5 (H4), o Coordenador, no atendimento dele.
  const isDentist =
    !consultantView && hasRoleInClinic(session, clinicId, ["dentist"]);
  const isCoordinator =
    !consultantView && hasRoleInClinic(session, clinicId, ["clinical_coordinator"]);

  // VD3: a venda direta começa no Atendimento. "Vender" para quem lança;
  // a fila "Para receber" para quem fecha (o banco confere de novo).
  const canSell =
    !consultantView &&
    Boolean(clinicId) &&
    (session.isAdminMaster ||
      hasRoleInClinic(session, clinicId, [
        "receptionist",
        "sdr",
        "clinical_coordinator",
        "unit_manager",
      ]));
  const canCloseSales =
    !consultantView &&
    Boolean(clinicId) &&
    (session.isAdminMaster ||
      hasRoleInClinic(session, clinicId, ["receptionist", "sdr", "unit_manager"]));
  const filaParaReceber =
    canCloseSales && clinicId
      ? await carregarFilaParaReceber(supabase, clinicId)
      : [];

  // H3.6: Recepção ou Gerente troca o profissional de última hora. Carrega a
  // equipe da unidade para o seletor do novo profissional.
  const canSwapProvider =
    !consultantView &&
    Boolean(clinicId) &&
    hasRoleInClinic(session, clinicId, ["receptionist", "unit_manager"]);
  let swapStaff: SwapStaff[] = [];
  if (canSwapProvider && clinicId) {
    const [{ data: roleRows }, { data: consultants }] = await Promise.all([
      supabase
        .from("user_clinic_roles")
        .select("user_id, role, profiles ( full_name )")
        .eq("clinic_id", clinicId)
        .returns<
          { user_id: string; role: string; profiles: { full_name: string } | null }[]
        >(),
      supabase.rpc("providers_with_access", {
        p_clinic_id: clinicId,
        p_role: "commercial_consultant",
      }),
    ]);
    const map = new Map<string, SwapStaff>();
    for (const r of roleRows ?? []) {
      const e = map.get(r.user_id) ?? {
        userId: r.user_id,
        name: r.profiles?.full_name ?? "—",
        roles: [],
      };
      e.roles.push(r.role);
      map.set(r.user_id, e);
    }
    for (const c of (consultants ?? []) as {
      user_id: string;
      full_name: string;
    }[]) {
      const e = map.get(c.user_id) ?? {
        userId: c.user_id,
        name: c.full_name ?? "—",
        roles: [],
      };
      if (!e.roles.includes("commercial_consultant")) {
        e.roles.push("commercial_consultant");
      }
      map.set(c.user_id, e);
    }
    swapStaff = [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  // -- H4.15: indicadores do Atendimento (popup). Dentista vê só os seus; a
  // Recepção/Coordenador/Gerente (e Admin) veem todos. Sempre no PERÍODO acima.
  const canSeeAllMetrics =
    !consultantView &&
    (session.isAdminMaster ||
      hasRoleInClinic(session, clinicId, [
        "receptionist",
        "clinical_coordinator",
        "unit_manager",
      ]));
  const canViewMetrics = canSeeAllMetrics || isDentist;
  // Escopo dos indicadores: dentista = só os SEUS; gestão = todos os profissionais
  // ou o profissional escolhido no filtro acima (quando houver).
  const scopeProviderId = !canSeeAllMetrics
    ? session.userId
    : providerFilter || null;
  const metricsScopeNote = !canSeeAllMetrics
    ? "Somente os seus atendimentos."
    : providerFilter
      ? `Profissional: ${
          providerOptions.find((p) => p.id === providerFilter)?.name ?? "—"
        }`
      : "Todos os profissionais da unidade.";
  let metrics: AttendanceMetrics | null = null;
  if (canViewMetrics && clinicId) {
    const periodRows = (data ?? []).filter((r) =>
      scopeProviderId ? r.provider_user_id === scopeProviderId : true
    );
    const person = (r: Row): MetricPerson => ({
      id: r.clients?.id ?? null,
      name: r.clients?.full_name ?? "—",
      detail: new Date(r.starts_at).toLocaleTimeString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
    const completed = periodRows.filter((r) => r.attendance === "done");
    const noShows = periodRows.filter((r) => r.status === "no_show");
    const cancellations = periodRows.filter(
      (r) => r.status === "cancelled" && r.attendance !== "gave_up"
    );
    const giveUps = periodRows.filter((r) => r.attendance === "gave_up");
    const waits = periodRows
      .filter((r) => r.checked_in_at && r.called_at)
      .map(
        (r) =>
          (new Date(r.called_at as string).getTime() -
            new Date(r.checked_in_at as string).getTime()) /
          60000
      )
      .filter((m) => m >= 0);
    const avgWaitMin =
      waits.length > 0
        ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length)
        : null;
    // Compareceram = quem fez check-in (apareceu na clínica).
    const attended = periodRows.filter((r) => r.checked_in_at).length;
    // Tempo de atendimento = do "chamar" ao "concluir".
    const services = periodRows
      .filter((r) => r.called_at && r.done_at)
      .map(
        (r) =>
          (new Date(r.done_at as string).getTime() -
            new Date(r.called_at as string).getTime()) /
          60000
      )
      .filter((m) => m >= 0);
    const avgServiceMin =
      services.length > 0
        ? Math.round(services.reduce((a, b) => a + b, 0) / services.length)
        : null;

    // Produtividade: sessões finalizadas no período (dentista = só as dele).
    let productivityQ = supabase
      .from("treatment_sessions")
      .select("id", { count: "exact", head: true })
      .eq("clinic_id", clinicId)
      .eq("status", "done")
      .gte("done_at", start.toISOString())
      .lt("done_at", end.toISOString());
    if (scopeProviderId)
      productivityQ = productivityQ.eq("executed_by", scopeProviderId);
    const { count: productivity } = await productivityQ;

    // Trocas de profissional no período (de → para).
    let swapsQ = supabase
      .from("appointment_provider_swaps")
      .select("id, appointment_id, from_provider, to_provider, created_at")
      .eq("clinic_id", clinicId)
      .gte("created_at", start.toISOString())
      .lt("created_at", end.toISOString())
      .order("created_at", { ascending: false });
    if (scopeProviderId)
      swapsQ = swapsQ.or(
        `from_provider.eq.${scopeProviderId},to_provider.eq.${scopeProviderId}`
      );
    const { data: swapRows } = await swapsQ.returns<
      {
        id: string;
        appointment_id: string;
        from_provider: string | null;
        to_provider: string;
      }[]
    >();
    const swapList = swapRows ?? [];
    const swapApptIds = [...new Set(swapList.map((s) => s.appointment_id))];
    const clientByAppt = new Map<string, { id: string; name: string }>();
    if (swapApptIds.length > 0) {
      const { data: apps } = await supabase
        .from("appointments")
        .select("id, clients ( id, full_name )")
        .in("id", swapApptIds)
        .returns<
          { id: string; clients: { id: string; full_name: string } | null }[]
        >();
      for (const a of apps ?? []) {
        if (a.clients)
          clientByAppt.set(a.id, { id: a.clients.id, name: a.clients.full_name });
      }
    }
    const swapProvIds = [
      ...new Set(
        swapList
          .flatMap((s) => [s.from_provider, s.to_provider])
          .filter((x): x is string => Boolean(x))
      ),
    ];
    const provName = new Map<string, string>();
    for (const id of swapProvIds) {
      const n = nameById.get(id);
      if (n) provName.set(id, n);
    }
    const missingProv = swapProvIds.filter((id) => !provName.has(id));
    if (missingProv.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", missingProv);
      for (const p of people ?? []) provName.set(p.id, p.full_name);
    }
    const swaps: MetricPerson[] = swapList.map((s) => {
      const c = clientByAppt.get(s.appointment_id);
      const from = s.from_provider ? (provName.get(s.from_provider) ?? "—") : "—";
      const to = provName.get(s.to_provider) ?? "—";
      return {
        id: c?.id ?? null,
        name: c?.name ?? "Cliente",
        detail: `${from} → ${to}`,
      };
    });

    metrics = {
      scheduled: periodRows.length,
      attended,
      completed: completed.length,
      attendanceRate:
        periodRows.length > 0
          ? Math.round((attended / periodRows.length) * 100)
          : null,
      completionRate:
        periodRows.length > 0
          ? Math.round((completed.length / periodRows.length) * 100)
          : null,
      productivity: productivity ?? 0,
      avgWaitMin,
      avgServiceMin,
      noShows: noShows.map(person),
      cancellations: cancellations.map(person),
      giveUps: giveUps.map(person),
      swaps,
    };
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Atendimento</h1>
          <p className="text-sm text-muted-foreground">
            {consultantView
              ? `Seus atendimentos — ${periodLabel}.`
              : `Sala de espera de ${session.activeClinic?.name} — ${periodLabel}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {metrics && (
            <AttendanceIndicators
              metrics={metrics}
              periodLabel={periodLabel}
              scopeNote={metricsScopeNote}
            />
          )}
          <FilterForm className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 px-3 py-2">
          {unitPicker}
          <select
            name="periodo"
            defaultValue={period}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          >
            {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABELS[p]}
              </option>
            ))}
          </select>
          {/* AP45: com busca; escolheu, o filtro aplica (como o <select>). */}
          {!consultantView && providerOptions.length > 0 && (
            <ListaComBusca
              name="profissional"
              defaultValue={providerFilter}
              aplicaAoEscolher
              aria-label="Profissional"
              className="h-8 w-56"
              options={[
                { value: "", label: "Todos os profissionais" },
                ...providerOptions.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
          )}
          {consultantView && consultantUnits.length > 0 && (
            <select
              name="unidade"
              defaultValue={unitFilter}
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
            >
              <option value="">Todas as unidades</option>
              {consultantUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
          </FilterForm>
        </div>
      </div>
      {carriedCount > 0 && (
        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          ⚠ <strong>{carriedCount}</strong> pendência
          {carriedCount === 1 ? "" : "s"} de dias anteriores (marcada
          {carriedCount === 1 ? "" : "s"} <strong>“Pendente desde…”</strong>).
          Conclua ou registre falta/desistência para liberar a cadeira.
        </p>
      )}
      <FilaParaReceber vendas={filaParaReceber} />
      <AttendancePanel
        canSell={canSell}
        appointments={appointments}
        canCheckIn={canCheckIn}
        canCall={canCall}
        currentUserId={session.userId}
        isAdmin={session.isAdminMaster}
        isDentist={isDentist}
        isCoordinator={isCoordinator}
        isOwner={Boolean(session.isOwner)}
        waitingAlertMinutes={waitingAlertMinutes}
        canSwapProvider={canSwapProvider}
        swapStaff={swapStaff}
      />
    </div>
  );
}
