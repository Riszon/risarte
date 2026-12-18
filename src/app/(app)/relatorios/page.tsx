import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  CircleCheck,
  Clock,
  FilePlus2,
  Send,
  Undo2,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import { fullAccessClinicIds, getSessionContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { lerTodasAsPaginas } from "@/lib/paginar";
import {
  addDaysIso,
  instantFromBrazil,
  startOfDayInBrazil,
  todayInBrazil,
  weekdayOf,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FilterForm } from "@/components/filter-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_TYPE_LABELS,
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  CANCEL_ORIGINS,
  CANCEL_ORIGIN_LABELS,
  contarPorQuemDesmarcou,
  type AppointmentStatus,
  type AppointmentType,
} from "@/lib/appointments";
import {
  JOURNEY_PHASES,
  PHASE_COLORS,
  PHASE_LABELS,
  type JourneyPhase,
} from "@/lib/journey";
import { phaseTintStyle } from "@/components/phase-badge";
import type { TreatmentPlanStatus } from "@/lib/planning";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { CampoDeBusca } from "@/components/campo-de-busca";

export const metadata: Metadata = { title: "Relatórios" };

const selectClass =
  "h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm";

/** Date range for the period filter. */
function periodRange(
  periodo: string,
  de: string,
  ate: string
): { from: string | null; to: string | null } {
  // ⚠️ Dia, semana e mês em datas BRASILEIRAS — ver o comentário grande em
  // `src/lib/dates.ts`. No servidor em UTC, "hoje" começava às 21h de ontem.
  const hoje = todayInBrazil();
  if (periodo === "dia") {
    return { from: startOfDayInBrazil(hoje).toISOString(), to: null };
  }
  if (periodo === "semana") {
    const desdeSegunda = (weekdayOf(hoje) + 6) % 7;
    return {
      from: startOfDayInBrazil(addDaysIso(hoje, -desdeSegunda)).toISOString(),
      to: null,
    };
  }
  if (periodo === "mes" || periodo === "") {
    return {
      from: startOfDayInBrazil(`${hoje.slice(0, 7)}-01`).toISOString(),
      to: null,
    };
  }
  if (periodo === "periodo") {
    return {
      // Dias BRASILEIROS: no servidor em UTC o período começava às 21h do dia
      // anterior e terminava às 21h do último dia — cortando a tarde dele.
      from: de ? instantFromBrazil(de, "00:00").toISOString() : null,
      to: ate ? instantFromBrazil(ate, "23:59:59").toISOString() : null,
    };
  }
  return { from: null, to: null };
}

function inRange(iso: string | null, from: string | null, to: string | null) {
  if (!iso) return false;
  if (from && iso < from) return false;
  if (to && iso > to) return false;
  return true;
}

/** Pontinho de cor por situação (mesma paleta da Agenda/Atendimento). */
const STATUS_DOT: Record<AppointmentStatus, string> = {
  scheduled: "bg-sky-500",
  confirmed: "bg-emerald-500",
  completed: "bg-zinc-400",
  cancelled: "bg-red-500",
  no_show: "bg-orange-500",
};

/** Linha com barra de proporção (peso relativo ao maior valor da lista). */
function BarRow({
  name,
  count,
  max,
}: {
  name: string;
  count: number;
  max: number;
}) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <li>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate text-muted-foreground">{name}</span>
        <span className="font-medium tabular-nums">{count}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/5">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${pct}%` }}
        />
      </div>
    </li>
  );
}

const METRIC_TONE = {
  neutral: { card: "border bg-muted/20", icon: "text-muted-foreground", val: "" },
  blue: { card: "border bg-muted/20", icon: "text-sky-700", val: "" },
  green: {
    card: "border-emerald-200 bg-emerald-50/60",
    icon: "text-emerald-700",
    val: "text-emerald-800",
  },
  amber: {
    card: "border-amber-200 bg-amber-50/60",
    icon: "text-amber-700",
    val: "text-amber-800",
  },
  navy: {
    card: "border-primary/20 bg-primary/5",
    icon: "text-primary",
    val: "text-primary",
  },
} as const;

export default async function ReportsPage(props: PageProps<"/relatorios">) {
  const session = await getSessionContext();

  // O papel de gestão vale na CLÍNICA ATIVA (trocar de unidade troca o chapéu):
  // Admin = tudo; Franqueadora (staff/planner/consultor) = escopo de unidades;
  // Gerente = a unidade ativa; Franqueado = as unidades que possui.
  const active = session.activeClinic;
  const activeRoles = active ? (session.rolesByClinic[active.id] ?? []) : [];
  const FRANCHISOR_REPORT_ROLES = [
    "franchisor_staff",
    "planner_dentist",
    "commercial_consultant",
  ];
  let scopeIds: string[] | null = null; // null = sem restrição (Admin Master)
  if (!session.isAdminMaster) {
    if (
      active?.type === "franchisor" &&
      activeRoles.some((r) => FRANCHISOR_REPORT_ROLES.includes(r))
    ) {
      scopeIds = await fullAccessClinicIds();
    } else if (activeRoles.includes("franchisee")) {
      scopeIds = Object.entries(session.rolesByClinic)
        .filter(([, roles]) => roles.includes("franchisee"))
        .map(([id]) => id);
    } else if (active && activeRoles.includes("unit_manager")) {
      scopeIds = [active.id];
    } else {
      redirect("/");
    }
    if (scopeIds !== null && scopeIds.length === 0) redirect("/");
  }

  const sp = await props.searchParams;
  const periodo = typeof sp.periodo === "string" ? sp.periodo : "mes";
  const de = typeof sp.de === "string" ? sp.de : "";
  const ate = typeof sp.ate === "string" ? sp.ate : "";
  const unidadeParam = typeof sp.unidade === "string" ? sp.unidade : "";
  // Só aceita o filtro de unidade dentro do escopo permitido.
  const unidade =
    unidadeParam && (scopeIds === null || scopeIds.includes(unidadeParam))
      ? unidadeParam
      : "";
  const range = periodRange(periodo, de, ate);

  const supabase = await createClient();

  // ⚠️ AP47: as três leituras abaixo pediam até 5.000 linhas, e a API devolve
  // no máximo 1.000 por resposta (AP35) — sem erro. Os quadros SOMAM o que
  // vem, então o total sairia menor, sem aviso, quando a rede crescesse.
  // Agora cada uma é lida em PÁGINAS, na ordem estável por id (sem ela, a
  // mesma linha poderia cair em duas páginas ou em nenhuma), e uma leitura
  // que falha DIZ isso na tela em vez de mostrar zero.

  // -- Agendamentos no período (escopo aplicado explicitamente, além da RLS) --
  const consultaDeAgendamentos = () => {
    let q = supabase
      .from("appointments")
      .select(
        "type, status, provider_user_id, clinic_id, clinics ( name ), provider:profiles!appointments_provider_user_id_fkey ( full_name )"
      );
    if (range.from) q = q.gte("starts_at", range.from);
    if (range.to) q = q.lte("starts_at", range.to);
    if (scopeIds) q = q.in("clinic_id", scopeIds);
    if (unidade) q = q.eq("clinic_id", unidade);
    return q;
  };

  // B5: clientes por unidade/fase (somente contagens, sem nomes).
  const consultaDeClientes = () => {
    let q = supabase
      .from("clients")
      .select("journey_phase, clinic_id, clinics!clients_clinic_id_fkey ( name )")
      .neq("status", "anonymized");
    if (scopeIds) q = q.in("clinic_id", scopeIds);
    return q;
  };

  // B6: planos do Planner.
  const consultaDePlanos = () => {
    let q = supabase
      .from("treatment_plans")
      .select("status, created_at, submitted_at, reviewed_at");
    if (scopeIds) q = q.in("clinic_id", scopeIds);
    if (unidade) q = q.eq("clinic_id", unidade);
    return q;
  };

  // Opções do filtro de unidade: só as unidades do escopo.
  let unitsQuery = supabase
    .from("clinics")
    .select("id, name")
    .eq("type", "franchise_unit")
    .eq("is_active", true)
    .order("name");
  if (scopeIds) unitsQuery = unitsQuery.in("id", scopeIds);

  type LinhaDeAgendamento = {
    type: AppointmentType;
    status: AppointmentStatus;
    provider_user_id: string | null;
    clinic_id: string;
    clinics: { name: string } | null;
    provider: { full_name: string } | null;
  };
  type LinhaDeCliente = {
    journey_phase: JourneyPhase;
    clinic_id: string;
    clinics: { name: string } | null;
  };
  type LinhaDePlano = {
    status: TreatmentPlanStatus;
    created_at: string;
    submitted_at: string | null;
    reviewed_at: string | null;
  };

  // AP227 (0447): os cancelados do período, por quem desmarcou. Leitura à
  // parte: se o banco ainda não tem a coluna, o quadro simplesmente não aparece.
  const consultaDeCancelados = () => {
    let q = supabase
      .from("appointments")
      .select("cancel_origin")
      .eq("status", "cancelled");
    if (range.from) q = q.gte("starts_at", range.from);
    if (range.to) q = q.lte("starts_at", range.to);
    if (scopeIds) q = q.in("clinic_id", scopeIds);
    if (unidade) q = q.eq("clinic_id", unidade);
    return q;
  };

  const [leituraAg, leituraCli, leituraPla, { data: units }, leituraCanc] = await Promise.all([
    lerTodasAsPaginas<LinhaDeAgendamento>((de, ate) =>
      consultaDeAgendamentos().order("id").range(de, ate).returns<LinhaDeAgendamento[]>()
    ),
    lerTodasAsPaginas<LinhaDeCliente>((de, ate) =>
      consultaDeClientes().order("id").range(de, ate).returns<LinhaDeCliente[]>()
    ),
    lerTodasAsPaginas<LinhaDePlano>((de, ate) =>
      consultaDePlanos().order("id").range(de, ate).returns<LinhaDePlano[]>()
    ),
    unitsQuery,
    lerTodasAsPaginas<{ cancel_origin: string | null }>((de, ate) =>
      consultaDeCancelados()
        .order("id")
        .range(de, ate)
        .returns<{ cancel_origin: string | null }[]>()
    ),
  ]);
  const porQuemDesmarcou = leituraCanc.ok ? contarPorQuemDesmarcou(leituraCanc.linhas) : null;
  const appts = leituraAg.ok ? leituraAg.linhas : null;
  const clientRows = leituraCli.ok ? leituraCli.linhas : null;
  const planRows = leituraPla.ok ? leituraPla.linhas : null;
  const leituraFalhou = !appts || !clientRows || !planRows;
  for (const l of [leituraAg, leituraCli, leituraPla]) {
    if (!l.ok) console.error("relatórios — leitura:", l.error.message);
  }

  // ---- B4: quadros-resumo de agendamentos ----
  const byStatus = {} as Record<AppointmentStatus, number>;
  for (const s of APPOINTMENT_STATUSES) byStatus[s] = 0;
  const byType = {} as Record<AppointmentType, number>;
  for (const t of APPOINTMENT_TYPES) byType[t] = 0;
  const byProvider = new Map<string, { name: string; count: number }>();
  const byUnit = new Map<string, { name: string; count: number }>();
  for (const a of appts ?? []) {
    byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
    byType[a.type] = (byType[a.type] ?? 0) + 1;
    const pid = a.provider_user_id ?? "—";
    const pe = byProvider.get(pid) ?? {
      name: a.provider?.full_name ?? "Sem profissional",
      count: 0,
    };
    pe.count += 1;
    byProvider.set(pid, pe);
    const ue = byUnit.get(a.clinic_id) ?? {
      name: a.clinics?.name ?? "—",
      count: 0,
    };
    ue.count += 1;
    byUnit.set(a.clinic_id, ue);
  }
  const totalAppts = (appts ?? []).length;
  const typeMax = Math.max(1, ...APPOINTMENT_TYPES.map((t) => byType[t]));
  const provList = [...byProvider.values()].sort((a, b) => b.count - a.count);
  const unitList = [...byUnit.values()].sort((a, b) => b.count - a.count);
  const provMax = Math.max(1, ...provList.map((p) => p.count));
  const unitMax = Math.max(1, ...unitList.map((u) => u.count));

  // ---- B5: rede por unidade/fase (contagens, sem nomes) ----
  const phaseByUnit = new Map<string, { name: string; counts: Record<string, number> }>();
  const phaseTotals = {} as Record<string, number>;
  for (const p of JOURNEY_PHASES) phaseTotals[p] = 0;
  for (const c of clientRows ?? []) {
    if (unidade && c.clinic_id !== unidade) continue;
    const e = phaseByUnit.get(c.clinic_id) ?? {
      name: c.clinics?.name ?? "—",
      counts: {},
    };
    e.counts[c.journey_phase] = (e.counts[c.journey_phase] ?? 0) + 1;
    phaseByUnit.set(c.clinic_id, e);
    phaseTotals[c.journey_phase] = (phaseTotals[c.journey_phase] ?? 0) + 1;
  }
  const phaseUnitList = [...phaseByUnit.values()].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const rowTotal = (u: { counts: Record<string, number> }) =>
    JOURNEY_PHASES.reduce((s, p) => s + (u.counts[p] ?? 0), 0);
  const grandTotal = JOURNEY_PHASES.reduce((s, p) => s + (phaseTotals[p] ?? 0), 0);
  // Mapa de calor: intensidade da célula pelo maior valor da tabela.
  const maxCell = Math.max(
    1,
    ...phaseUnitList.flatMap((u) => JOURNEY_PHASES.map((p) => u.counts[p] ?? 0))
  );

  // ---- B6: contadores do Planner ----
  const plans = planRows ?? [];
  const plansCreated = plans.filter((p) =>
    inRange(p.created_at, range.from, range.to)
  ).length;
  const plansSubmitted = plans.filter((p) =>
    inRange(p.submitted_at, range.from, range.to)
  ).length;
  const plansApproved = plans.filter(
    (p) => p.status === "approved" && inRange(p.reviewed_at, range.from, range.to)
  );
  const plansReturned = plans.filter(
    (p) => p.status === "returned" && inRange(p.reviewed_at, range.from, range.to)
  ).length;
  const avgDays =
    plansApproved.length > 0
      ? plansApproved.reduce((sum, p) => {
          const d =
            (new Date(p.reviewed_at!).getTime() -
              new Date(p.created_at).getTime()) /
            86400000;
          return sum + Math.max(0, d);
        }, 0) / plansApproved.length
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <CabecalhoDeModulo
        chapeu="Rede Risarte"
        icone={BarChart3}
        titulo="Relatórios"
        descricao="Agenda, rede por fase e produtividade do Centro de Planejamento."
      />

      {leituraFalhou && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          Não foi possível ler todos os dados agora — os números abaixo podem
          estar incompletos. Recarregue a página; se continuar, avise pelo
          Relatar um problema.
        </p>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          A visão da rede por fase{" "}
          <strong className="text-foreground">não mostra nomes</strong> de
          pacientes.
        </div>
        <FilterForm className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 px-3 py-2">
        <label className="text-sm text-muted-foreground">Período:</label>
        <select name="periodo" defaultValue={periodo} className={selectClass}>
          <option value="dia">Hoje</option>
          <option value="semana">Esta semana</option>
          <option value="mes">Este mês</option>
          <option value="periodo">Período específico</option>
          <option value="tudo">Tudo</option>
        </select>
        {periodo === "periodo" && (
          <>
            <CampoDeBusca type="date" name="de" valorDoEndereco={de} className="w-auto" />
            <span className="text-sm text-muted-foreground">até</span>
            <CampoDeBusca type="date" name="ate" valorDoEndereco={ate} className="w-auto" />
          </>
        )}
        <select name="unidade" defaultValue={unidade} className={selectClass}>
          <option value="">Todas as unidades</option>
          {(units ?? []).map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        </FilterForm>
      </div>

      {/* B4 — agendamentos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Agendamentos no período</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Situação: total + barra segmentada colorida + legenda. */}
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums">
                {totalAppts}
              </span>
              <span className="text-sm text-muted-foreground">
                agendamentos no período
              </span>
            </div>
            <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-muted">
              {totalAppts > 0 &&
                APPOINTMENT_STATUSES.filter((s) => byStatus[s] > 0).map((s) => (
                  <div
                    key={s}
                    className={STATUS_DOT[s]}
                    style={{ width: `${(byStatus[s] / totalAppts) * 100}%` }}
                    title={`${APPOINTMENT_STATUS_LABELS[s]}: ${byStatus[s]}`}
                  />
                ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
              {APPOINTMENT_STATUSES.map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", STATUS_DOT[s])} />
                  <span className="text-muted-foreground">
                    {APPOINTMENT_STATUS_LABELS[s]}
                  </span>
                  <span className="font-medium tabular-nums">{byStatus[s]}</span>
                </span>
              ))}
            </div>
            {porQuemDesmarcou && byStatus.cancelled > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Cancelados, por quem desmarcou:{" "}
                {CANCEL_ORIGINS.map((o) => (
                  <span key={o} className="mr-3">
                    {CANCEL_ORIGIN_LABELS[o]}{" "}
                    <span className="font-medium tabular-nums text-foreground">
                      {porQuemDesmarcou[o]}
                    </span>
                  </span>
                ))}
                {porQuemDesmarcou.sem_registro > 0 && (
                  <span>
                    Sem registro{" "}
                    <span className="font-medium tabular-nums text-foreground">
                      {porQuemDesmarcou.sem_registro}
                    </span>
                  </span>
                )}
              </p>
            )}
          </div>

          {/* Tipo / profissional / unidade em barras (peso relativo). */}
          <div className="grid gap-5 border-t pt-4 sm:grid-cols-3">
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                Por tipo
              </h3>
              <ul className="space-y-2">
                {APPOINTMENT_TYPES.filter((t) => byType[t] > 0).map((t) => (
                  <BarRow
                    key={t}
                    name={APPOINTMENT_TYPE_LABELS[t]}
                    count={byType[t]}
                    max={typeMax}
                  />
                ))}
                {APPOINTMENT_TYPES.every((t) => byType[t] === 0) && (
                  <p className="text-sm text-muted-foreground">—</p>
                )}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                Por profissional
              </h3>
              <ul className="space-y-2">
                {provList.map((p, i) => (
                  <BarRow key={i} name={p.name} count={p.count} max={provMax} />
                ))}
                {provList.length === 0 && (
                  <p className="text-sm text-muted-foreground">—</p>
                )}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                Por unidade
              </h3>
              <ul className="space-y-2">
                {unitList.map((u, i) => (
                  <BarRow key={i} name={u.name} count={u.count} max={unitMax} />
                ))}
                {unitList.length === 0 && (
                  <p className="text-sm text-muted-foreground">—</p>
                )}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* B5 — rede por fase, sem nomes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Rede por fase da jornada (clientes, sem nomes)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs">
                <th className="px-2 py-2 text-left font-medium text-muted-foreground">
                  Unidade
                </th>
                {JOURNEY_PHASES.map((p, i) => (
                  <th key={p} className="px-1.5 py-2 text-center font-medium">
                    <span className="flex flex-col items-center gap-1">
                      <span
                        className="inline-flex size-6 items-center justify-center rounded-full border text-xs font-semibold"
                        style={phaseTintStyle(p)}
                      >
                        {i + 1}
                      </span>
                      <span className="max-w-20 leading-tight text-muted-foreground">
                        {PHASE_LABELS[p]}
                      </span>
                    </span>
                  </th>
                ))}
                <th className="px-2 py-2 text-center font-medium text-muted-foreground">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {phaseUnitList.map((u, i) => (
                <tr key={i} className="border-t">
                  <td className="px-2 py-1.5 font-medium whitespace-nowrap">
                    {u.name}
                  </td>
                  {JOURNEY_PHASES.map((p) => {
                    const n = u.counts[p] ?? 0;
                    return (
                      <td
                        key={p}
                        className="px-1.5 py-1.5 text-center tabular-nums"
                        style={
                          n > 0
                            ? {
                                backgroundColor: `color-mix(in oklab, ${
                                  PHASE_COLORS[p]
                                } ${Math.round(
                                  10 + (n / maxCell) * 45
                                )}%, transparent)`,
                              }
                            : undefined
                        }
                      >
                        <span className={n === 0 ? "text-muted-foreground/40" : ""}>
                          {n}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-2 py-1.5 text-center font-semibold tabular-nums">
                    {rowTotal(u)}
                  </td>
                </tr>
              ))}
              {phaseUnitList.length === 0 && (
                <tr>
                  <td
                    colSpan={JOURNEY_PHASES.length + 2}
                    className="px-2 py-3 text-center text-sm text-muted-foreground"
                  >
                    Sem clientes no escopo.
                  </td>
                </tr>
              )}
              <tr className="border-t-2 bg-muted/40 font-semibold">
                <td className="px-2 py-1.5">Total</td>
                {JOURNEY_PHASES.map((p) => (
                  <td key={p} className="px-1.5 py-1.5 text-center tabular-nums">
                    {phaseTotals[p] ?? 0}
                  </td>
                ))}
                <td className="px-2 py-1.5 text-center tabular-nums">
                  {grandTotal}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="text-[11px] text-muted-foreground">
            Célula mais escura = mais clientes naquela fase. Número na bolinha = a
            fase da jornada.
          </p>
        </CardContent>
      </Card>

      {/* B6 — produtividade do Planner */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Produtividade do Centro de Planejamento (no período)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Metric
            label="Planos criados"
            value={plansCreated}
            icon={FilePlus2}
            tone="neutral"
          />
          <Metric
            label="Enviados para aprovação"
            value={plansSubmitted}
            icon={Send}
            tone="blue"
          />
          <Metric
            label="Aprovados"
            value={plansApproved.length}
            icon={CircleCheck}
            tone="green"
          />
          <Metric
            label="Devolvidos"
            value={plansReturned}
            icon={Undo2}
            tone="amber"
          />
          <Metric
            label="Tempo médio (criação → aprovação)"
            value={avgDays === null ? "—" : `${avgDays.toFixed(1)} dias`}
            icon={Clock}
            tone="navy"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone: keyof typeof METRIC_TONE;
}) {
  const t = METRIC_TONE[tone];
  return (
    <div className={cn("rounded-lg p-3.5", t.card)}>
      <div className="flex items-center gap-2">
        <Icon className={cn("size-5 shrink-0", t.icon)} />
        <span
          className={cn(
            "text-3xl leading-none font-semibold tabular-nums",
            t.val
          )}
        >
          {value}
        </span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
