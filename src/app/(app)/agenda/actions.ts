"use server";

import { contagemConfirmada } from "@/lib/contagem";
import { revalidatePath } from "next/cache";
import {
  getSessionContext,
  hasRoleInClinic,
  type SessionContext,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import {
  WEEKDAY_NAMES,
  effectiveDayHours,
  resolveAgendaSettings,
  resolveOnlineAgenda,
  timeToMinutes,
  type AgendaSettingRow,
  type OnlineAgendaRow,
  type OnlineAgendaSettings,
} from "@/lib/agenda-settings";
import { mapRoom, sortRooms, type Room, type RoomRow } from "@/lib/rooms";
import {
  closureBlocks,
  mapClosure,
  CLOSURE_REASON_LABELS,
  type AgendaClosureRow,
} from "@/lib/closures";
import { toIsoDate } from "@/lib/agenda-view";
// ⚠️ HORA DE NEGÓCIO É RELÓGIO DE PAREDE BRASILEIRO. Nunca `new Date("...T...")`
// sem fuso aqui: no servidor da Vercel (UTC) isso nasce 3 horas atrás, e a
// agenda passa a recusar remarcação dizendo "horário no passado". Ver o
// comentário grande em `src/lib/dates.ts`.
import {
  addDaysIso,
  formatInBrazil,
  instantFromBrazil,
  isoDateIn,
  monthRangeOf,
  startOfDayInBrazil,
  todayInBrazil,
  weekdayOf,
} from "@/lib/dates";
import {
  missingClientFields,
  missingSummary,
  type ClientRegistrationFields,
} from "@/lib/clients";
import {
  mapPlanItem,
  PLAN_ITEM_LABELS,
  type PlanItemRow,
  situacaoDoPlanoNoDia,
} from "@/lib/annual-plan";
import { holidayOn } from "@/lib/holidays";

// A conta dos próximos horários livres é PURA e mora em `@/lib/horarios-livres`
// (AP104): aqui só se lê o banco e se traduzem as linhas.
import {
  horariosLivres,
  janelaDosHorarios,
  minutesToHHMM,
  type AgendamentoOcupado,
} from "@/lib/horarios-livres";

/** Agenda config the scheduling dialog needs to offer only valid slots/rooms. */
export type AgendaFormConfig = {
  openTime: string;
  closeTime: string;
  weekdays: number[];
  rooms: Room[];
  coordinatorRoomId: string | null;
  lunchEnabled: boolean;
  lunchStart: string;
  lunchEnd: string;
};

/** Loads rooms + working hours + coordinator room for a unit's scheduling form. */
export async function getAgendaFormConfig(
  clinicId: string
): Promise<AgendaFormConfig> {
  const supabase = await createClient();
  const [{ data: settingRows }, { data: roomRows }, { data: coordRow }] =
    await Promise.all([
      supabase
        .from("clinic_agenda_settings")
        .select(
          "clinic_id, open_time, close_time, weekdays, chairs, lunch_enabled, lunch_start, lunch_end"
        )
        .returns<AgendaSettingRow[]>(),
      supabase
        .from("clinic_rooms")
        .select("id, clinic_id, name, sort_order, is_active")
        .eq("clinic_id", clinicId)
        .eq("is_active", true)
        .is("deleted_at", null)
        .returns<RoomRow[]>(),
      supabase
        .from("clinic_agenda_settings")
        .select("coordinator_room_id")
        .eq("clinic_id", clinicId)
        .maybeSingle(),
    ]);
  const cfg = resolveAgendaSettings(settingRows ?? [], clinicId);
  return {
    openTime: cfg.openTime,
    closeTime: cfg.closeTime,
    weekdays: cfg.weekdays,
    rooms: sortRooms((roomRows ?? []).map(mapRoom)),
    coordinatorRoomId:
      (coordRow as { coordinator_room_id: string | null } | null)
        ?.coordinator_room_id ?? null,
    lunchEnabled: cfg.lunchEnabled,
    lunchStart: cfg.lunchStart,
    lunchEnd: cfg.lunchEnd,
  };
}

/**
 * Edit permission: Recepcionista edits any appointment of her unit; an SDR
 * edits only the appointments she created; Admin edits anything.
 */
function canEditAppointment(
  session: SessionContext,
  clinicId: string,
  createdBy: string | null
): boolean {
  if (session.isAdminMaster) return true;
  if (hasRoleInClinic(session, clinicId, ["receptionist"])) return true;
  const isSdr = Object.values(session.rolesByClinic).some((r) =>
    r.includes("sdr")
  );
  return isSdr && createdBy === session.userId;
}
import { ROLE_LABELS } from "@/lib/roles";
import {
  TYPE_PROVIDER_ROLES,
  funcoesAtendemOTipo,
  APPOINTMENT_STATUSES,
  podeMarcarFaltou,
  APPOINTMENT_TYPES,
  conferirCancelamento,
  type AppointmentStatus,
  type Cancelamento,
  type AppointmentType,
  type StaffOption,
} from "@/lib/appointments";
import type { UserRole } from "@/lib/roles";
import type { JourneyPhase, JourneyStatus } from "@/lib/journey";
import type { OrtoNaAgenda } from "@/lib/ortodontia/agenda";
import { ocupaASala } from "@/lib/sala-ocupada";

export type ActionResult = { ok: boolean; error?: string; warning?: string };

type ParsedAppointment = {
  client_id: string;
  type: AppointmentType;
  starts_at: string;
  ends_at: string;
  provider_user_id: string | null;
  notes: string | null;
  room_id: string | null;
  is_online: boolean;
  /** VD3-4 (0424): encaixe — só vai no INSERT (`fit_in=1` no formulário). */
  is_fit_in?: boolean;
};

function parseAppointmentForm(
  formData: FormData
): { values: ParsedAppointment } | { error: string } {
  const clientId = String(formData.get("client_id") ?? "");
  const type = String(formData.get("type") ?? "") as AppointmentType;
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const durationMinutes = Number(formData.get("duration") ?? 60);
  const providerUserId = String(formData.get("provider_user_id") ?? "") || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  // The commercial consultant's appointment (apresentação comercial) is ONLINE:
  // it has no physical room. Everything else is attended in a room.
  const isOnline = type === "commercial_presentation";
  const roomId = isOnline ? null : String(formData.get("room_id") ?? "") || null;

  if (!clientId) return { error: "Escolha o cliente." };
  if (!APPOINTMENT_TYPES.includes(type)) {
    return { error: "Tipo de compromisso inválido." };
  }
  if (!date || !time) return { error: "Informe data e horário." };
  if (!Number.isFinite(durationMinutes) || durationMinutes < 15) {
    return { error: "Duração mínima de 15 minutos." };
  }
  if (!providerUserId) {
    return { error: "Escolha o profissional responsável." };
  }

  const startsAt = instantFromBrazil(date, time);
  if (Number.isNaN(startsAt.getTime())) {
    return { error: "Data ou horário inválido." };
  }
  if (startsAt.getTime() < Date.now()) {
    return { error: "Não é possível agendar em data/horário no passado." };
  }
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

  return {
    values: {
      client_id: clientId,
      type,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      provider_user_id: providerUserId,
      notes,
      room_id: roomId,
      is_online: isOnline,
      ...(String(formData.get("fit_in") ?? "") === "1" ? { is_fit_in: true } : {}),
    },
  };
}

// -----------------------------------------------------------------------------
// H4.7 — Atendimento conjunto (2+ profissionais no mesmo atendimento).
// -----------------------------------------------------------------------------

/** Profissionais adicionais desejados (campo participant_ids), sem duplicar o
 * responsável principal nem incluir vazios. */
function parseParticipantIds(
  formData: FormData,
  primaryId: string | null
): string[] {
  const set = new Set(
    String(formData.get("participant_ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
  if (primaryId) set.delete(primaryId);
  return [...set];
}

/** Nº de cadeiras configurado da unidade (cascata rede → unidade). */
async function getClinicChairs(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clinicId: string
): Promise<number> {
  const { data: rows } = await supabase
    .from("clinic_agenda_settings")
    .select(
      "clinic_id, open_time, close_time, weekdays, chairs, lunch_enabled, lunch_start, lunch_end"
    )
    .returns<AgendaSettingRow[]>();
  return resolveAgendaSettings(rows ?? [], clinicId).chairs;
}

/** Valida o limite "nº de profissionais no atendimento ≤ nº de cadeiras". O
 * total conta o responsável principal + os adicionais. */
async function chairLimitError(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clinicId: string,
  participantCount: number
): Promise<string | null> {
  if (participantCount === 0) return null;
  const chairs = await getClinicChairs(supabase, clinicId);
  const total = 1 + participantCount;
  if (total > chairs) {
    return `Atendimento conjunto com ${total} profissionais, mas a unidade tem só ${chairs} cadeira${chairs === 1 ? "" : "s"}. Reduza os profissionais ou ajuste as cadeiras em “Configurar agenda”.`;
  }
  return null;
}

/**
 * Sincroniza os profissionais adicionais e devolve os que foram INCLUÍDOS agora
 * (para notificar só esses) ou o aviso de erro.
 *
 * I2: vai por RPC (SECURITY DEFINER). A RLS de `appointment_participants` só
 * libera recepção/SDR/admin, então quando o coordenador ou o gerente agendava,
 * o insert era barrado em silêncio: nada era gravado, o card ficava sem os
 * dentistas adicionais e a agenda do outro profissional não mostrava nada.
 */
async function syncAppointmentParticipants(
  supabase: Awaited<ReturnType<typeof createClient>>,
  appointmentId: string,
  desired: string[]
): Promise<{ added: string[]; warning?: string }> {
  const { data, error } = await supabase.rpc("set_appointment_participants", {
    p_appointment_id: appointmentId,
    p_provider_ids: desired,
  });
  if (error) {
    console.error("set_appointment_participants failed:", error.message);
    const busy = error.message.match(/PARTICIPANT_TIME_CONFLICT:\s*(.+)$/);
    return {
      added: [],
      warning: busy
        ? `${busy[1].trim()} já tem outro atendimento neste horário e não entrou no atendimento conjunto.`
        : "Não foi possível registrar os profissionais adicionais deste atendimento.",
    };
  }
  return { added: (data ?? []) as string[] };
}

/** Profissionais adicionais de um agendamento (para o detalhe e a edição). */
export type QuemDesmarcou = {
  origem: string;
  motivo: string | null;
  quando: string | null;
  quem: string | null;
};

/**
 * AP227 (0447): quem desmarcou um agendamento cancelado. Leitura à parte, que
 * devolve nulo se a coluna ainda não existir no banco (a tela segue igual).
 */
export async function quemDesmarcou(appointmentId: string): Promise<QuemDesmarcou | null> {
  await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("cancel_origin, cancel_note, cancelled_at, cancelled_by")
    .eq("id", appointmentId)
    .maybeSingle();
  if (error || !data || !data.cancel_origin) return null;
  let quem: string | null = null;
  if (data.cancelled_by) {
    const { data: p } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", data.cancelled_by as string)
      .maybeSingle();
    quem = (p?.full_name as string | undefined) ?? null;
  }
  return {
    origem: data.cancel_origin as string,
    motivo: (data.cancel_note as string | null) ?? null,
    quando: (data.cancelled_at as string | null) ?? null,
    quem,
  };
}

export async function getAppointmentParticipants(
  appointmentId: string
): Promise<{ userId: string; name: string }[]> {
  if (!appointmentId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointment_participants")
    .select(
      "provider_user_id, profiles:profiles!appointment_participants_provider_user_id_fkey ( full_name )"
    )
    .eq("appointment_id", appointmentId)
    .returns<
      { provider_user_id: string; profiles: { full_name: string } | null }[]
    >();
  return (data ?? []).map((r) => ({
    userId: r.provider_user_id,
    name: r.profiles?.full_name ?? "—",
  }));
}

/** H4.7 Bloco 2: quais dos profissionais adicionais já estão ocupados no
 * horário escolhido (na mesma unidade), como responsável OU participante de
 * outro atendimento. Aviso suave (não bloqueia). Devolve os userIds ocupados. */
export async function checkParticipantsBusy(params: {
  clinicId: string;
  date: string;
  time: string;
  durationMin: number;
  participantIds: string[];
  excludeId?: string;
}): Promise<string[]> {
  await getSessionContext();
  const { clinicId, date, time, durationMin, participantIds, excludeId } = params;
  if (participantIds.length === 0 || !clinicId || !date || !time) return [];
  const start = instantFromBrazil(date, time);
  if (Number.isNaN(start.getTime())) return [];
  const end = new Date(start.getTime() + durationMin * 60_000);
  const supabase = await createClient();
  const dayStart = startOfDayInBrazil(date);
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);
  const active = (s: string) => s !== "cancelled" && s !== "no_show";
  const overlaps = (s: string, e: string) =>
    new Date(s).getTime() < end.getTime() &&
    new Date(e).getTime() > start.getTime();

  const { data: appts } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, status, provider_user_id")
    .eq("clinic_id", clinicId)
    .gte("starts_at", dayStart.toISOString())
    .lt("starts_at", dayEnd.toISOString());
  const dayAppts = (appts ?? []).filter(
    (a) =>
      a.id !== excludeId && active(a.status) && overlaps(a.starts_at, a.ends_at)
  );
  const overlappingIds = dayAppts.map((a) => a.id);

  let partRows: { provider_user_id: string }[] = [];
  if (overlappingIds.length > 0) {
    const { data: parts } = await supabase
      .from("appointment_participants")
      .select("provider_user_id")
      .in("appointment_id", overlappingIds);
    partRows = parts ?? [];
  }

  const busy = new Set<string>();
  for (const pid of participantIds) {
    if (
      dayAppts.some((a) => a.provider_user_id === pid) ||
      partRows.some((p) => p.provider_user_id === pid)
    ) {
      busy.add(pid);
    }
  }
  return [...busy];
}

/**
 * Per-unit agenda rules (G2): the slot must be within the unit's working hours
 * and on an open weekday; the chosen room must be free at that time (one client
 * per room). ONLINE appointments (apresentação comercial) don't take a room.
 * Urgência/Emergência bypass everything (encaixe). Returns `{ block }` when the
 * slot is not allowed, or `{ warn }` (AJ2) when it's allowed but extends past
 * the unit's hours/lunch — the caller keeps the appointment and alerts.
 */
async function checkAgendaRules(
  clinicId: string,
  formData: FormData,
  excludeId?: string
): Promise<{ block?: string; warn?: string }> {
  const type = String(formData.get("type") ?? "");
  // VD3-4 (0424): o encaixe é o tipo urgência/emergência OU a marca de encaixe
  // (o "Atender agora" do caixa da venda direta, como Avaliação ou Urgência).
  const isEncaixe =
    type === "urgency" || type === "emergency" || String(formData.get("fit_in") ?? "") === "1";
  const isOnline = type === "commercial_presentation";
  const roomId = isOnline ? "" : String(formData.get("room_id") ?? "");
  const providerId = String(formData.get("provider_user_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const durationMin = Number(formData.get("duration") ?? 60) || 60;
  if (!date || !time) return {};

  const supabase = await createClient();
  const startDate = instantFromBrazil(date, time);
  const startMs = startDate.getTime();
  const endMs = startMs + durationMin * 60000;
  // AJ2: acumula um alerta quando o atendimento é permitido mas extrapola.
  let warn: string | undefined;

  // Agenda closures (G4) block everyone, including encaixe.
  const { data: closureRows } = await supabase
    .from("agenda_closures")
    .select(
      "id, starts_at, ends_at, scope, reason, note, agenda_closure_rooms ( room_id ), agenda_closure_providers ( user_id )"
    )
    .eq("clinic_id", clinicId)
    .lt("starts_at", new Date(endMs).toISOString())
    .gt("ends_at", new Date(startMs).toISOString());
  for (const row of closureRows ?? []) {
    const closure = mapClosure(row as AgendaClosureRow);
    if (
      closureBlocks(closure, {
        startMs,
        endMs,
        roomId: roomId || null,
        providerId: providerId || null,
      })
    ) {
      return {
        block: `Agenda fechada neste período (${CLOSURE_REASON_LABELS[closure.reason]}). Escolha outro horário/sala.`,
      };
    }
  }

  // Holiday decided as "no attendance" blocks everyone (G5), like a closure.
  const { data: holidayDecision } = await supabase
    .from("clinic_holiday_decisions")
    .select("will_attend")
    .eq("clinic_id", clinicId)
    .eq("holiday_date", date)
    .maybeSingle();
  // 0268: o feriado é da UNIDADE (sala, cadeira, gente no balcão). A
  // apresentação online acontece fora dela — o consultor é remoto e atende
  // várias unidades, então o feriado de uma não pode calar a agenda dele.
  if (holidayDecision?.will_attend === false && !isOnline) {
    return { block: "Feriado sem atendimento nesta unidade." };
  }

  // A special open day for this date overrides annual-plan unit blocks (GR6).
  const { data: openDay } = await supabase
    .from("agenda_open_days")
    .select("id, start_time, end_time")
    .eq("clinic_id", clinicId)
    .eq("date", date)
    .maybeSingle();

  // Annual plan items (GR6) block everyone (including encaixe). Unit-wide types
  // are overridden by a special open day; individual vacation blocks only the
  // chosen professionals.
  // H4.8: inclui os itens da REDE (clinic_id NULL) além dos da unidade.
  const { data: planRows } = await supabase
    .from("agenda_plan_items")
    .select(
      "id, clinic_id, type, locked, starts_date, ends_date, title, note, agenda_plan_item_people ( user_id )"
    )
    .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
    .lte("starts_date", date)
    .gte("ends_date", date);
  const itensDoPlano = (planRows ?? []).map((r) => mapPlanItem(r as PlanItemRow));
  for (const item of itensDoPlano) {
    if (item.type === "campaign") continue; // campanha é informativa, não fecha.
    if (item.type === "individual_vacation") {
      if (providerId && item.userIds.includes(providerId)) {
        return {
          block:
            "O profissional está de férias neste período (planejamento anual).",
        };
      }
    } else if (isOnline) {
      // 0268: período fechado da unidade (ou da rede) não alcança o online.
      // O que alcança o consultor é o item INDIVIDUAL dele, tratado acima —
      // decisão do dono: "férias do próprio consultor" e "fechamento que
      // atinja o consultor" continuam bloqueando; o resto, não.
      continue;
    } else if (item.isNetwork && item.locked) {
      // Item da REDE travado: a unidade não pode abrir por cima (nem dia avulso).
      return {
        block: `Período de ${PLAN_ITEM_LABELS[item.type]} definido pela REDE — não pode ser aberto pela unidade.`,
      };
    } else if (!openDay) {
      return {
        block: `Período de ${PLAN_ITEM_LABELS[item.type]} (planejamento anual). Libere um dia avulso em “Configurar agenda” para atender.`,
      };
    }
  }

  // Encaixe ignores working hours and room capacity (but not closures/holidays/
  // annual-plan blocks above).
  if (isEncaixe) return {};

  // =========================================================================
  // 0268: QUAL AGENDA VALE — a da unidade ou a do consultor?
  // =========================================================================
  // A apresentação comercial é ONLINE. Ela já não usava sala, cadeira nem
  // almoço; faltava o horário. O consultor trabalha remoto e atende VÁRIAS
  // unidades: a unidade pode estar fechada no sábado enquanto ele trabalha
  // normalmente (relato OC-00072). Daqui em diante o online é medido pela
  // jornada dele — rede como padrão, exceção por pessoa.
  if (isOnline) {
    const { data: online } = await supabase
      .from("online_agenda_settings")
      .select("user_id, open_time, close_time, weekdays")
      .returns<OnlineAgendaRow[]>();
    const jornada = resolveOnlineAgenda(online ?? [], providerId || null);
    const diaDele = jornada.weekdays.includes(weekdayOf(date));
    if (!diaDele) {
      return {
        block: `O consultor não atende neste dia (${WEEKDAY_NAMES[weekdayOf(date)]}). Ajuste em Administração → Agenda do comercial.`,
      };
    }
    const abre = timeToMinutes(jornada.openTime);
    const fecha = timeToMinutes(jornada.closeTime);
    const comeca = timeToMinutes(time);
    if (comeca < abre) {
      return { block: `O consultor começa a atender às ${jornada.openTime}.` };
    }
    if (comeca >= fecha) {
      return { block: `O consultor encerra o atendimento às ${jornada.closeTime}.` };
    }
    if (comeca + durationMin > fecha) {
      warn = `Esta apresentação termina depois do fim da jornada do consultor (${jornada.closeTime}).`;
    }
    // Sala, cadeira e almoço nunca valeram para o online; o horário da unidade
    // deixou de valer agora. Sobram as travas de pessoa (férias e fechamento),
    // já conferidas acima — então o resto da função não se aplica.
    return warn ? { warn } : {};
  }

  const { data: rows } = await supabase
    .from("clinic_agenda_settings")
    .select(
      "clinic_id, open_time, close_time, weekdays, chairs, lunch_enabled, lunch_start, lunch_end"
    )
    .returns<AgendaSettingRow[]>();
  const cfg = resolveAgendaSettings(rows ?? [], clinicId);

  // A day is open for scheduling if it's a configured weekday, OR a special
  // open day (G5), OR a holiday the manager decided to attend.
  const weekday = weekdayOf(date);
  const dayOpen =
    cfg.weekdays.includes(weekday) ||
    Boolean(openDay) ||
    holidayDecision?.will_attend === true;
  if (!dayOpen) {
    return {
      block:
        "A unidade não atende neste dia. Libere o dia em “Configurar agenda”.",
    };
  }
  // AJ7: janela efetiva do dia — dia avulso num dia NORMAL estende o horário
  // (une); num dia fechado usa a janela própria.
  // ⚠️ AP41: dia FECHADO pelo Planejamento Anual (recesso, evento,
  // treinamento…) NÃO é dia normal, mesmo caindo num dia útil — com dia
  // avulso, vale só a janela do avulso (regra escrita; decisão do dono).
  const { fechaODia: fechadoPeloPlano } = situacaoDoPlanoNoDia(
    itensDoPlano,
    date,
    providerId || null,
    false
  );
  const isNormalDay =
    (cfg.weekdays.includes(weekday) || holidayDecision?.will_attend === true) &&
    !fechadoPeloPlano;
  const { open: openHHMM, close: closeHHMM } = effectiveDayHours(
    cfg.openTime,
    cfg.closeTime,
    openDay
      ? {
          start: (openDay.start_time as string).slice(0, 5),
          end: (openDay.end_time as string).slice(0, 5),
        }
      : null,
    isNormalDay
  );
  const openM = timeToMinutes(openHHMM);
  const closeM = timeToMinutes(closeHHMM);
  const startMin = timeToMinutes(time);
  const endMin = startMin + durationMin;

  // AJ2: o INÍCIO precisa estar dentro do horário (>= abertura e antes do
  // fechamento). O FIM pode passar do fechamento — permite, mas alerta.
  if (startMin < openM) {
    return {
      block: `O atendimento não pode começar antes da abertura (${openHHMM}).`,
    };
  }
  if (startMin >= closeM) {
    return {
      block: `O atendimento não pode começar após o fechamento (${closeHHMM}).`,
    };
  }
  if (endMin > closeM) {
    warn = `Este atendimento termina após o horário de fechamento (${closeHHMM}).`;
  }

  // Lunch break (GR4/AJ2): o início não pode cair DENTRO do almoço; mas pode
  // começar antes e avançar sobre o almoço — permite com alerta. ONLINE/
  // apresentação não usa sala física, então ignora o almoço.
  if (cfg.lunchEnabled && !isOnline) {
    const lunchStart = timeToMinutes(cfg.lunchStart);
    const lunchEnd = timeToMinutes(cfg.lunchEnd);
    if (startMin >= lunchStart && startMin < lunchEnd) {
      return {
        block: `O atendimento não pode começar no horário de almoço (${cfg.lunchStart} às ${cfg.lunchEnd}). Use Urgência/Emergência para encaixe.`,
      };
    }
    if (startMin < lunchStart && endMin > lunchStart) {
      const lunchWarn = `Este atendimento avança sobre o horário de almoço (${cfg.lunchStart} às ${cfg.lunchEnd}).`;
      warn = warn ? `${warn} ${lunchWarn}` : lunchWarn;
    }
  }

  // Room occupancy: a room attends one client at a time. ONLINE skips this.
  if (!isOnline && roomId) {
    const startDate = instantFromBrazil(date, time);
    const startISO = startDate.toISOString();
    const endISO = new Date(startDate.getTime() + durationMin * 60000).toISOString();
    const dayStartIso = startOfDayInBrazil(date).toISOString();
    const dayEndIso = new Date(
      startOfDayInBrazil(date).getTime() + 86400000
    ).toISOString();
    const { data: appts } = await supabase
      .from("appointments")
      .select("id, starts_at, ends_at, status, room_id, type, is_fit_in")
      .eq("clinic_id", clinicId)
      .eq("room_id", roomId)
      .gte("starts_at", dayStartIso)
      .lt("starts_at", dayEndIso);
    // AP234 (OC-00058): a mesma régua do banco (`check_appointment_conflict`,
    // 0424) — pelo INSTANTE, nunca pelo texto, e o encaixe não ocupa a sala.
    const overlapping = (appts ?? []).filter((a) =>
      ocupaASala(a, { inicio: startISO, fim: endISO, ignorar: excludeId })
    );
    if (overlapping.length > 0) {
      const { data: room } = await supabase
        .from("clinic_rooms")
        .select("name")
        .eq("id", roomId)
        .maybeSingle();
      const roomName = room?.name ?? "selecionada";
      return {
        block: `A sala ${roomName} já está ocupada neste horário. Escolha outra sala/horário (ou use Urgência/Emergência para encaixe).`,
      };
    }
  }
  return { warn };
}

/** A frase da recusa do BANCO (0378, `PROVIDER_ROLE_MISMATCH`). */
const PROFISSIONAL_NAO_ATENDE =
  "O profissional escolhido não atende este tipo de compromisso nesta unidade. Escolha outro profissional.";

/**
 * AP56 — o profissional escolhido tem, NESTA unidade, uma função que atende
 * aquele tipo? Devolve a frase da recusa, ou null quando pode.
 *
 * Lê pelas mesmas duas fontes da janela (a equipe da unidade e os Consultores
 * com acesso — o papel comercial mora na Franqueadora). Não conseguiu ler =
 * recusa: guarda que não consegue conferir fecha, não abre.
 */
async function recusaDoProfissional(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clinicId: string,
  type: AppointmentType,
  providerUserId: string
): Promise<string | null> {
  const naoConferiu =
    "Não foi possível conferir o profissional escolhido. Tente de novo.";
  const { data: equipe, error } = await supabase.rpc("unit_scheduling_staff", {
    p_clinic_id: clinicId,
  });
  if (error) return naoConferiu;
  const funcoes = ((equipe ?? []) as { user_id: string; role: UserRole }[])
    .filter((r) => r.user_id === providerUserId)
    .map((r) => r.role);
  if (TYPE_PROVIDER_ROLES[type].includes("commercial_consultant")) {
    const { data: consultores, error: erroDosConsultores } = await supabase.rpc(
      "providers_with_access",
      { p_clinic_id: clinicId, p_role: "commercial_consultant" }
    );
    if (erroDosConsultores) return naoConferiu;
    if (
      ((consultores ?? []) as { user_id: string }[]).some(
        (c) => c.user_id === providerUserId
      )
    ) {
      funcoes.push("commercial_consultant");
    }
  }
  if (funcoesAtendemOTipo(type, funcoes)) return null;
  const quem = TYPE_PROVIDER_ROLES[type].map((r) => ROLE_LABELS[r]).join(" ou ");
  return `O profissional escolhido não atende este tipo de compromisso nesta unidade. Escolha ${quem}.`;
}

/**
 * AP183 D1 (0432, decisão do dono E3): a instalação do aparelho (a sessão
 * ortodôntica do plano) só é agendada com a 1ª mensalidade paga. O banco
 * responde só sim ou não (`ortho_installation_block`) e tem a trava de
 * segurança nos gatilhos `ortho_installation_guard`.
 */
async function recusaDaInstalacao(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sessionIds: string[]
): Promise<string | null> {
  const ids = sessionIds.map((x) => x.trim()).filter(Boolean);
  if (ids.length === 0) return null;
  const { data, error } = await supabase.rpc("ortho_installation_block", { p_session_ids: ids });
  if (error) {
    // Sem a 0432 no banco a função não existe: segue (a trava do banco também não).
    if (!error.message.includes("Could not find the function")) console.error("ortho_installation_block:", error.message);
    return null;
  }
  return data === true
    ? "A 1ª mensalidade da ortodontia ainda não foi paga. Dê a baixa antes de agendar a instalação do aparelho."
    : null;
}

export async function createAppointment(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  // The SDR (at the matriz) picks the target unit in the form; the
  // receptionist schedules into her active clinic.
  const formClinicId = String(formData.get("clinic_id") ?? "");
  const clinicId = formClinicId || session.activeClinic?.id;
  if (!clinicId) return { ok: false, error: "Nenhuma clínica selecionada." };

  const isSdr = Object.values(session.rolesByClinic).some((r) =>
    r.includes("sdr")
  );
  const canSchedule =
    session.isAdminMaster ||
    hasRoleInClinic(session, clinicId, ["receptionist"]) ||
    isSdr; // RLS confirms the SDR actually has access to this unit
  if (!canSchedule) {
    return {
      ok: false,
      error: "Você não tem permissão para agendar nesta unidade.",
    };
  }

  const parsed = parseAppointmentForm(formData);
  if ("error" in parsed) return { ok: false, error: parsed.error };

  const rule = await checkAgendaRules(clinicId, formData);
  if (rule.block) return { ok: false, error: rule.block };

  const supabase = await createClient();

  const recusa = await recusaDoProfissional(
    supabase,
    clinicId,
    parsed.values.type,
    parsed.values.provider_user_id ?? ""
  );
  if (recusa) return { ok: false, error: recusa };

  // I4: cadastro incompleto não é agendado. A barreira de verdade é aqui, no
  // servidor — o aviso no formulário é só conforto. Vale para todos os
  // clientes (decisão do dono), não só os pré-cadastrados dos programas.
  const gaps = await getClientRegistrationGaps(parsed.values.client_id);
  if (gaps.length > 0) {
    return {
      ok: false,
      error: `Complete o cadastro do cliente antes de agendar. ${missingSummary(gaps, 4)}.`,
    };
  }

  // H4.7: atendimento conjunto — valida o limite pelo nº de cadeiras.
  const participantIds = parseParticipantIds(
    formData,
    parsed.values.provider_user_id
  );
  const chairErr = await chairLimitError(
    supabase,
    clinicId,
    participantIds.length
  );
  if (chairErr) return { ok: false, error: chairErr };

  // AP183 D1 (0432): a instalação do aparelho só depois da 1ª mensalidade
  // paga. Confere ANTES de gravar, para não sobrar agendamento sem a sessão.
  const instalacaoBarrada = await recusaDaInstalacao(supabase, [
    ...String(formData.get("treatment_session_ids") ?? "").split(","),
    String(formData.get("treatment_session_id") ?? ""),
  ]);
  if (instalacaoBarrada) return { ok: false, error: instalacaoBarrada };

  const { data, error } = await supabase
    .from("appointments")
    .insert({
      ...parsed.values,
      clinic_id: clinicId,
      created_by: session.userId,
    })
    .select("id")
    .single();

  if (error) {
    if (error.message.includes("CLIENT_TIME_CONFLICT")) {
      return {
        ok: false,
        error: "Este cliente já tem um agendamento neste horário.",
      };
    }
    if (error.message.includes("PROVIDER_TIME_CONFLICT")) {
      return {
        ok: false,
        error:
          "Este profissional já tem um agendamento neste horário. Escolha outro horário (ou use Urgência/Emergência para encaixe).",
      };
    }
    // 0378 (AP133): o banco confere a função do profissional do horário.
    if (error.message.includes("PROVIDER_ROLE_MISMATCH")) {
      return { ok: false, error: PROFISSIONAL_NAO_ATENDE };
    }
    // 0362 (AP103): a sala agora também é conferida no banco.
    if (error.message.includes("ROOM_TIME_CONFLICT")) {
      return {
        ok: false,
        error:
          "Esta sala já está ocupada neste horário. Escolha outra sala/horário (ou use Urgência/Emergência para encaixe).",
      };
    }
    console.error("createAppointment failed:", error.message);
    return { ok: false, error: "Não foi possível criar o agendamento." };
  }

  // E4b/E5: vincula o agendamento às sessões planejadas (uma ou várias — quando
  // o dentista executa mais de um procedimento no mesmo horário) e marca-as
  // como agendadas. O primeiro id fica em appointments.treatment_session_id
  // (referência principal); o vínculo completo vai em treatment_sessions.
  const sessionIds = String(formData.get("treatment_session_ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const legacyId = String(formData.get("treatment_session_id") ?? "").trim();
  if (sessionIds.length === 0 && legacyId) sessionIds.push(legacyId);
  let sessionWarning: string | undefined;
  if (sessionIds.length > 0) {
    // I1: o vínculo vai por RPC (SECURITY DEFINER) — a RLS de treatment_sessions
    // não libera a SDR, e o update direto falhava em silêncio, deixando a sessão
    // como "a agendar" e permitindo agendá-la de novo.
    const { error: linkErr } = await supabase.rpc("link_appointment_sessions", {
      p_appointment_id: data.id,
      p_session_ids: sessionIds,
    });
    if (linkErr) {
      console.error("link_appointment_sessions failed:", linkErr.message);
      sessionWarning = linkErr.message.includes("SESSION_ALREADY_SCHEDULED")
        ? "Agendamento criado, mas uma das sessões já tinha atendimento marcado e não foi vinculada. Confira o plano do cliente."
        : linkErr.message.includes("ORTHO_FIRST_FEE_UNPAID")
          ? "Agendamento criado sem a sessão do aparelho: a 1ª mensalidade da ortodontia ainda não foi paga."
          : "Agendamento criado, mas não foi possível vincular as sessões do plano.";
    }
  }

  // H4.7: registra os profissionais adicionais e avisa cada um (aviso forte).
  if (participantIds.length > 0) {
    const { added, warning } = await syncAppointmentParticipants(
      supabase,
      data.id,
      participantIds
    );
    if (warning) sessionWarning = sessionWarning ?? warning;
    if (added.length > 0) {
      const { error: partErr } = await supabase.rpc(
        "notify_appointment_participants",
        { p_appointment_id: data.id, p_provider_ids: added }
      );
      if (partErr) {
        console.error("notify_appointment_participants:", partErr.message);
      }
    }
  }

  // AJ2: atendimento que extrapola o horário — avisa o profissional (RPC
  // security-definer; sem função aplicada, não quebra o agendamento).
  if (rule.warn) {
    const { error: notifyErr } = await supabase.rpc("notify_appointment_overrun", {
      p_appointment_id: data.id,
    });
    if (notifyErr) console.error("notify_appointment_overrun:", notifyErr.message);
  }

  // AJ11: apresentação comercial agendada — avisa o Consultor/Assistente para
  // acompanhar o plano a tempo (inclui os da Franqueadora com escopo na unidade).
  if (String(formData.get("type") ?? "") === "commercial_presentation") {
    const { error: presErr } = await supabase.rpc("notify_commercial_presentation", {
      p_appointment_id: data.id,
    });
    if (presErr) console.error("notify_commercial_presentation:", presErr.message);
  }

  // H4.6 E2: se o dentista ficou com atendimento em mais de uma unidade neste
  // dia, avisa-o (aviso forte, não bloqueia). Fire-and-forget.
  const { error: crossErr } = await supabase.rpc("notify_provider_cross_unit", {
    p_appointment_id: data.id,
  });
  if (crossErr) console.error("notify_provider_cross_unit:", crossErr.message);

  await logAudit({
    action: "create",
    entityType: "appointment",
    entityId: data.id,
    clinicId,
  });
  revalidatePath("/agenda");
  return { ok: true, warning: sessionWarning ?? rule.warn };
}

/** H4.6 E2: na hora de agendar, checa se o dentista já tem atendimento em OUTRA
 * unidade no mesmo dia (aviso à Recepção) + se o dia é dia dele nesta unidade. */
export async function checkProviderCrossUnit(input: {
  providerUserId: string;
  clinicId: string;
  date: string;
}): Promise<{
  otherUnits: { clinic: string; time: string }[];
  scheduleKnown: boolean;
  isPriorityDay: boolean;
}> {
  const empty = { otherUnits: [], scheduleKnown: false, isPriorityDay: false };
  await getSessionContext();
  if (
    !input.providerUserId ||
    !input.clinicId ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date)
  ) {
    return empty;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("provider_cross_unit_check", {
    p_provider: input.providerUserId,
    p_clinic: input.clinicId,
    p_date: input.date,
  });
  if (error) {
    console.error("provider_cross_unit_check:", error.message);
    return empty;
  }
  const r = (data ?? {}) as {
    otherUnits?: { clinic: string; time: string }[];
    scheduleKnown?: boolean;
    isPriorityDay?: boolean;
  };
  return {
    otherUnits: r.otherUnits ?? [],
    scheduleKnown: Boolean(r.scheduleKnown),
    isPriorityDay: Boolean(r.isPriorityDay),
  };
}

/** H4.6 E4: no fim de semana, gera o aviso da próxima semana para o dentista
 * (a RPC só age no sáb/dom e deduplica por semana). Fire-and-forget. */
export async function notifyWeeklyForecast(): Promise<void> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("notify_weekly_forecast");
  if (error) console.error("notify_weekly_forecast:", error.message);
}

export type PendingSession = {
  id: string;
  label: string;
  minutes: number | null;
  procedureId: string | null;
};

/** Sessões planejadas ainda não agendadas de um cliente (E4b — sugestão na agenda). */
export async function getClientPendingSessions(
  clientId: string
): Promise<PendingSession[]> {
  if (!clientId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("treatment_sessions")
    .select(
      "id, procedure_id, procedure_name, session_index, session_total, name, planned_minutes"
    )
    .eq("client_id", clientId)
    .eq("status", "pending")
    // I1: sessão presa a um atendimento nunca volta a ser oferecida (mesmo que
    // o status tenha ficado desencontrado por algum motivo).
    .is("appointment_id", null)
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
      }[]
    >();
  return (data ?? []).map((r) => ({
    id: r.id,
    label: `${r.procedure_name} — ${r.name ?? `Sessão ${r.session_index} de ${r.session_total}`}`,
    minutes: r.planned_minutes,
    procedureId: r.procedure_id,
  }));
}

/** Sessões do tratamento de um agendamento (H1.5): as já vinculadas a ele +
 * as pendentes do mesmo cliente (para marcar/desmarcar ao editar). */
export async function getAppointmentSessionOptions(appointmentId: string): Promise<{
  linked: PendingSession[];
  pending: PendingSession[];
}> {
  if (!appointmentId) return { linked: [], pending: [] };
  const supabase = await createClient();
  const { data: appt } = await supabase
    .from("appointments")
    .select("client_id")
    .eq("id", appointmentId)
    .maybeSingle();
  if (!appt?.client_id) return { linked: [], pending: [] };

  const { data } = await supabase
    .from("treatment_sessions")
    .select(
      "id, procedure_id, procedure_name, session_index, session_total, name, planned_minutes, status, appointment_id"
    )
    .eq("client_id", appt.client_id)
    .not("status", "in", "(done,cancelled)")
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
        status: string;
        appointment_id: string | null;
      }[]
    >();
  const toOption = (r: NonNullable<typeof data>[number]): PendingSession => ({
    id: r.id,
    label: `${r.procedure_name} — ${r.name ?? `Sessão ${r.session_index} de ${r.session_total}`}`,
    minutes: r.planned_minutes,
    procedureId: r.procedure_id,
  });
  const rows = data ?? [];
  return {
    linked: rows.filter((r) => r.appointment_id === appointmentId).map(toOption),
    // I1: só entram as realmente livres — sessão de outro atendimento não pode
    // ser "roubada" por este formulário.
    pending: rows
      .filter((r) => r.status === "pending" && r.appointment_id === null)
      .map(toOption),
  };
}

export type DaySchedule = {
  /** Dia avulso liberado (G5): janela própria de atendimento. */
  openDay: { start: string; end: string } | null;
  /** Decisão de feriado da unidade: true=atende, false=não atende, null=sem decisão. */
  holidayAttend: boolean | null;
};

/** Situação especial de um dia (H1.6): dia avulso + decisão de feriado, para o
 * seletor de horário do formulário refletir as mesmas regras do servidor. */
export async function getDaySchedule(
  clinicId: string,
  date: string
): Promise<DaySchedule> {
  if (!clinicId || !date) return { openDay: null, holidayAttend: null };
  const supabase = await createClient();
  const [{ data: openDay }, { data: holiday }] = await Promise.all([
    supabase
      .from("agenda_open_days")
      .select("start_time, end_time")
      .eq("clinic_id", clinicId)
      .eq("date", date)
      .maybeSingle(),
    supabase
      .from("clinic_holiday_decisions")
      .select("will_attend")
      .eq("clinic_id", clinicId)
      .eq("holiday_date", date)
      .maybeSingle(),
  ]);
  return {
    openDay: openDay
      ? {
          start: (openDay.start_time as string).slice(0, 5),
          end: (openDay.end_time as string).slice(0, 5),
        }
      : null,
    holidayAttend:
      holiday == null ? null : Boolean(holiday.will_attend),
  };
}

/** Média REAL de minutos por sessão de um dentista, por procedimento (E5 —
 * sugestão ao escolher procedimento + dentista na agenda). */
export async function getProviderProcedureStats(
  providerUserId: string,
  procedureIds: string[]
): Promise<Record<string, { avgMinutes: number; sample: number }>> {
  const ids = procedureIds.filter(Boolean);
  if (!providerUserId || ids.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.rpc("provider_procedure_minutes", {
    p_provider_id: providerUserId,
    p_procedure_ids: ids,
  });
  const out: Record<string, { avgMinutes: number; sample: number }> = {};
  for (const r of (data ?? []) as {
    procedure_id: string;
    avg_minutes: number;
    sample: number;
  }[]) {
    out[r.procedure_id] = {
      avgMinutes: Math.round(Number(r.avg_minutes)),
      sample: Number(r.sample),
    };
  }
  return out;
}

/** Reschedule/change an appointment. Every change is recorded (LGPD audit). */
export async function updateAppointment(
  appointmentId: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("appointments")
    .select(
      "clinic_id, client_id, type, starts_at, ends_at, provider_user_id, notes, created_by, room_id, is_online"
    )
    .eq("id", appointmentId)
    .single();

  if (!existing) return { ok: false, error: "Agendamento não encontrado." };
  if (!canEditAppointment(session, existing.clinic_id, existing.created_by)) {
    return {
      ok: false,
      error:
        "Você só pode alterar agendamentos da sua unidade (ou, como Encantador(a), os que você mesmo criou).",
    };
  }
  if (new Date(existing.starts_at).getTime() < Date.now()) {
    return {
      ok: false,
      error:
        "Agendamento passado não pode ser editado — apenas o status pode ser ajustado.",
    };
  }

  // Keep the original client; only schedule details change.
  formData.set("client_id", existing.client_id);
  const parsed = parseAppointmentForm(formData);
  if ("error" in parsed) return { ok: false, error: parsed.error };

  const rule = await checkAgendaRules(
    existing.clinic_id,
    formData,
    appointmentId
  );
  if (rule.block) return { ok: false, error: rule.block };

  // AP56: só quando o profissional ou o tipo MUDAM — remarcar o horário de um
  // agendamento antigo não pode ser barrado porque a pessoa mudou de função.
  if (
    parsed.values.provider_user_id !== existing.provider_user_id ||
    parsed.values.type !== existing.type
  ) {
    const recusa = await recusaDoProfissional(
      supabase,
      existing.clinic_id,
      parsed.values.type,
      parsed.values.provider_user_id ?? ""
    );
    if (recusa) return { ok: false, error: recusa };
  }

  const changes: Record<string, { from: unknown; to: unknown }> = {};

  // H4.7: participantes adicionais — só sincroniza quando o campo veio (o
  // formulário já carregou a lista). Valida o limite pelo nº de cadeiras e
  // registra a mudança para não cair no early-return "sem alterações".
  const rawParticipants = formData.get("participant_ids");
  let participantSync: string[] | null = null;
  if (rawParticipants !== null) {
    const desired = parseParticipantIds(
      formData,
      parsed.values.provider_user_id
    );
    const chairErr = await chairLimitError(
      supabase,
      existing.clinic_id,
      desired.length
    );
    if (chairErr) return { ok: false, error: chairErr };
    const { data: currentPartRows } = await supabase
      .from("appointment_participants")
      .select("provider_user_id")
      .eq("appointment_id", appointmentId);
    const currentParts = (currentPartRows ?? []).map(
      (r) => r.provider_user_id as string
    );
    const changed =
      desired.length !== currentParts.length ||
      desired.some((id) => !currentParts.includes(id));
    if (changed) {
      participantSync = desired;
      changes["participants"] = { from: currentParts, to: desired };
    }
  }

  for (const key of [
    "type",
    "starts_at",
    "ends_at",
    "provider_user_id",
    "notes",
    "room_id",
    "is_online",
  ] as const) {
    if (existing[key] !== parsed.values[key]) {
      changes[key] = { from: existing[key], to: parsed.values[key] };
    }
  }

  // H1.5: sincroniza as sessões do tratamento vinculadas. O campo só vem
  // quando o formulário carregou as sessões (drag para remarcar não mexe).
  const rawSessionIds = formData.get("treatment_session_ids");
  let sessionSync: { desired: string[]; link: string[]; unlink: string[] } | null =
    null;
  if (rawSessionIds !== null) {
    const desired = String(rawSessionIds)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const { data: currentRows } = await supabase
      .from("treatment_sessions")
      .select("id")
      .eq("appointment_id", appointmentId)
      .not("status", "in", "(done,cancelled)");
    const currentIds = (currentRows ?? []).map((r) => r.id);
    const link = desired.filter((id) => !currentIds.includes(id));
    const unlink = currentIds.filter((id) => !desired.includes(id));
    if (link.length > 0 || unlink.length > 0) {
      sessionSync = { desired, link, unlink };
      changes["treatment_sessions"] = { from: currentIds, to: desired };
    }
    // AP183 D1 (0432): a instalação só depois da 1ª mensalidade paga.
    if (link.length > 0) {
      const barrada = await recusaDaInstalacao(supabase, link);
      if (barrada) return { ok: false, error: barrada };
    }
  }

  if (Object.keys(changes).length === 0) return { ok: true };

  const { error } = await supabase
    .from("appointments")
    .update({
      type: parsed.values.type,
      starts_at: parsed.values.starts_at,
      ends_at: parsed.values.ends_at,
      provider_user_id: parsed.values.provider_user_id,
      notes: parsed.values.notes,
      room_id: parsed.values.room_id,
      is_online: parsed.values.is_online,
      // A successful reschedule passes the closure check, so it's no longer
      // pending a reschedule due to a closure.
      needs_reschedule: false,
    })
    .eq("id", appointmentId);

  if (error) {
    if (error.message.includes("CLIENT_TIME_CONFLICT")) {
      return {
        ok: false,
        error: "Este cliente já tem um agendamento neste horário.",
      };
    }
    if (error.message.includes("PROVIDER_TIME_CONFLICT")) {
      return {
        ok: false,
        error:
          "Este profissional já tem um agendamento neste horário. Escolha outro horário (ou use Urgência/Emergência para encaixe).",
      };
    }
    // 0378 (AP133): o banco confere a função do profissional do horário.
    if (error.message.includes("PROVIDER_ROLE_MISMATCH")) {
      return { ok: false, error: PROFISSIONAL_NAO_ATENDE };
    }
    // 0362 (AP103): a sala agora também é conferida no banco.
    if (error.message.includes("ROOM_TIME_CONFLICT")) {
      return {
        ok: false,
        error:
          "Esta sala já está ocupada neste horário. Escolha outra sala/horário (ou use Urgência/Emergência para encaixe).",
      };
    }
    console.error("updateAppointment failed:", error.message);
    return { ok: false, error: "Não foi possível alterar o agendamento." };
  }

  // H1.5: aplica o vínculo das sessões (desmarcada volta a "a agendar").
  // I1: via RPC — vincular/desvincular numa transação só, com a checagem de
  // "esta sessão já pertence a outro atendimento".
  let sessionWarning: string | undefined;
  if (sessionSync) {
    const { error: linkErr } = await supabase.rpc("link_appointment_sessions", {
      p_appointment_id: appointmentId,
      p_session_ids: sessionSync.desired,
    });
    if (linkErr) {
      console.error("link_appointment_sessions failed:", linkErr.message);
      sessionWarning = linkErr.message.includes("SESSION_ALREADY_SCHEDULED")
        ? "Agendamento alterado, mas uma das sessões já tinha outro atendimento marcado e não foi vinculada."
        : "Agendamento alterado, mas não foi possível atualizar as sessões do plano.";
    }
  }

  // H4.7: sincroniza os profissionais adicionais e avisa os recém-incluídos.
  if (participantSync !== null) {
    const { added, warning } = await syncAppointmentParticipants(
      supabase,
      appointmentId,
      participantSync
    );
    if (warning) sessionWarning = sessionWarning ?? warning;
    if (added.length > 0) {
      const { error: partErr } = await supabase.rpc(
        "notify_appointment_participants",
        { p_appointment_id: appointmentId, p_provider_ids: added }
      );
      if (partErr) {
        console.error("notify_appointment_participants:", partErr.message);
      }
    }
  }

  // AJ2: se a alteração deixou o atendimento fora do horário, avisa o profissional.
  if (rule.warn) {
    const { error: notifyErr } = await supabase.rpc("notify_appointment_overrun", {
      p_appointment_id: appointmentId,
    });
    if (notifyErr) console.error("notify_appointment_overrun:", notifyErr.message);
  }

  await logAudit({
    action: "update",
    entityType: "appointment",
    entityId: appointmentId,
    clinicId: existing.clinic_id,
    details: { changes },
  });
  revalidatePath("/agenda");
  return { ok: true, warning: sessionWarning ?? rule.warn };
}

/** A 0447 ainda não rodou neste banco (as colunas de quem desmarcou não existem). */
function colunaDaOrigemAusente(error: { message?: string; code?: string }): boolean {
  const m = error.message ?? "";
  return (error.code === "PGRST204" || error.code === "42703") && /cancel_(origin|note)/.test(m);
}

export async function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
  /** AP227 (0447): quem desmarcou — obrigatório quando `status` é "cancelled". */
  cancelamento?: Cancelamento | null
): Promise<ActionResult> {
  if (!APPOINTMENT_STATUSES.includes(status)) {
    return { ok: false, error: "Status inválido." };
  }
  let camposDoCancelamento: { cancel_origin: string; cancel_note: string | null } | null = null;
  if (status === "cancelled") {
    const c = conferirCancelamento(cancelamento);
    if (!c.ok) return { ok: false, error: c.error };
    camposDoCancelamento = { cancel_origin: c.origem, cancel_note: c.motivo };
  }

  const session = await getSessionContext();
  const supabase = await createClient();

  const { data: appointment } = await supabase
    .from("appointments")
    .select("clinic_id, status, created_by, starts_at")
    .eq("id", appointmentId)
    .single();

  if (!appointment) return { ok: false, error: "Agendamento não encontrado." };
  // AP183 (item 5): "Faltou" só depois do horário de início.
  if (status === "no_show" && !podeMarcarFaltou(appointment.starts_at as string)) {
    return { ok: false, error: "Só dá para marcar \"Faltou\" depois do horário do atendimento." };
  }
  if (
    !canEditAppointment(session, appointment.clinic_id, appointment.created_by)
  ) {
    return {
      ok: false,
      error:
        "Você só pode alterar o status de agendamentos da sua unidade (ou, como Encantador(a), os que você mesmo criou).",
    };
  }

  let { error } = await supabase
    .from("appointments")
    .update({ status, ...(camposDoCancelamento ?? {}) })
    .eq("id", appointmentId);
  // ⚠️ Janela da publicação: o código pode chegar antes da 0447 no banco. Sem
  // as colunas, cancela como antes (sem a origem) em vez de recusar.
  if (error && camposDoCancelamento && colunaDaOrigemAusente(error)) {
    ({ error } = await supabase.from("appointments").update({ status }).eq("id", appointmentId));
  }

  if (error) {
    if (error.message.includes("CANCEL_ORIGIN_REQUIRED")) {
      return { ok: false, error: "Diga quem desmarcou: paciente, clínica ou comercial." };
    }
    console.error("updateAppointmentStatus failed:", error.message);
    return { ok: false, error: "Não foi possível alterar o status." };
  }

  // H2.11: cancelamento/falta devolve as sessões do tratamento vinculadas para
  // "a agendar" (senão ficariam presas a um agendamento cancelado).
  if (status === "cancelled" || status === "no_show") {
    await supabase
      .from("treatment_sessions")
      .update({ status: "pending", appointment_id: null })
      .eq("appointment_id", appointmentId)
      .not("status", "in", "(done,cancelled)");
    await supabase
      .from("appointments")
      .update({ treatment_session_id: null })
      .eq("id", appointmentId);
  }

  await logAudit({
    action: "update",
    entityType: "appointment",
    entityId: appointmentId,
    clinicId: appointment.clinic_id,
    details: {
      changes: { status: { from: appointment.status, to: status } },
      ...(camposDoCancelamento ? { origem: camposDoCancelamento.cancel_origin } : {}),
    },
  });
  revalidatePath("/agenda");
  return { ok: true };
}

export type SchedulingClient = {
  id: string;
  full_name: string;
  inactive: boolean;
};

export type UnitSchedulingData = {
  clients: SchedulingClient[];
  staff: StaffOption[];
  config: AgendaFormConfig;
};

/**
 * Clients and professionals available for scheduling at a given unit. Used by
 * the SDR (who works at the matriz) to schedule into the units she covers.
 */
export async function getUnitSchedulingData(
  clinicId: string
): Promise<UnitSchedulingData> {
  await getSessionContext();
  const supabase = await createClient();

  const [{ data: clientRows }, { data: staffRows }, { data: consultants }] =
    await Promise.all([
      // Include inactive clients (marked in the UI); skip only anonymized ones.
      supabase
        .from("clients")
        .select("id, full_name, status")
        .or(`clinic_id.eq.${clinicId},preferred_clinic_id.eq.${clinicId}`)
        .neq("status", "anonymized")
        .order("full_name")
        .limit(300)
        .returns<{ id: string; full_name: string; status: string }[]>(),
      // Definer function: lets the SDR (based at the matriz) read the unit's
      // staff, which the RLS on user_clinic_roles would otherwise hide.
      supabase.rpc("unit_scheduling_staff", { p_clinic_id: clinicId }),
      supabase.rpc("providers_with_access", {
        p_clinic_id: clinicId,
        p_role: "commercial_consultant",
      }),
    ]);

  const staffMap = new Map<string, StaffOption>();
  for (const row of (staffRows ?? []) as {
    user_id: string;
    role: string;
    full_name: string | null;
  }[]) {
    const entry = staffMap.get(row.user_id) ?? {
      userId: row.user_id,
      name: row.full_name ?? "—",
      roles: [],
    };
    entry.roles.push(row.role as UserRole);
    staffMap.set(row.user_id, entry);
  }
  for (const c of (consultants ?? []) as {
    user_id: string;
    full_name: string;
  }[]) {
    const entry = staffMap.get(c.user_id) ?? {
      userId: c.user_id,
      name: c.full_name ?? "—",
      roles: [],
    };
    if (!entry.roles.includes("commercial_consultant")) {
      entry.roles.push("commercial_consultant");
    }
    staffMap.set(c.user_id, entry);
  }

  const config = await getAgendaFormConfig(clinicId);

  return {
    clients: (clientRows ?? []).map((c) => ({
      id: c.id,
      full_name: c.full_name,
      inactive: c.status === "inactive",
    })),
    staff: [...staffMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    config,
  };
}

/** Reception registers the client's arrival (and the phase advances). */
export async function checkInAppointment(
  appointmentId: string
): Promise<ActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("check_in_appointment", {
    p_appointment_id: appointmentId,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Apenas a Recepção registra a chegada." };
    }
    console.error("check_in_appointment failed:", error.message);
    return { ok: false, error: "Não foi possível registrar a chegada." };
  }
  revalidatePath("/atendimento");
  revalidatePath("/agenda");
  revalidatePath("/jornada");
  return { ok: true };
}

/** Professional calls the client (in_service), finishes the attendance (done)
 * or records that the client gave up waiting (gave_up — H3.4). */
/**
 * OC-00091: a recusa "o profissional já está em atendimento" passou a dizer
 * QUAL atendimento está aberto e de que dia — antes, o atendimento aberto podia
 * ser de outro dia, fora do quadro, e ninguém achava onde concluir.
 *
 * Só lê o que a pessoa já enxerga (a regra do banco vale aqui também); se não
 * enxergar, a frase continua útil, sem o nome.
 */
async function qualAtendimentoEstaAberto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  appointmentId: string
): Promise<string> {
  const base =
    "Este profissional já está em atendimento não concluído. Conclua o atendimento atual antes de chamar outro cliente.";
  const { data: atual } = await supabase
    .from("appointments")
    .select("provider_user_id")
    .eq("id", appointmentId)
    .maybeSingle();
  if (!atual?.provider_user_id) return base;
  const { data: aberto } = await supabase
    .from("appointments")
    .select("starts_at, type, clients ( full_name ), clinics ( name )")
    .eq("provider_user_id", atual.provider_user_id)
    .eq("attendance", "in_service")
    .neq("id", appointmentId)
    .order("called_at", { ascending: false })
    .limit(1)
    .maybeSingle<{
      starts_at: string;
      type: string;
      clients: { full_name: string } | null;
      clinics: { name: string } | null;
    }>();
  if (!aberto) return base;
  const quando = formatInBrazil(aberto.starts_at, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const quem = aberto.clients?.full_name ?? "um cliente";
  const onde = aberto.clinics?.name ? ` (${aberto.clinics.name})` : "";
  return `Este profissional ainda está em atendimento com ${quem} — agendamento de ${quando}${onde}. Conclua esse atendimento (ele aparece em "Em atendimento") antes de chamar outro cliente.`;
}

/** O código que a tela Atendimento reconhece para abrir a escolha da sala. */
const SALA_OBRIGATORIA = "ROOM_REQUIRED: Escolha a sala de atendimento para chamar este cliente.";
const SALA_OCUPADA =
  "ROOM_BUSY: A sala marcada está ocupada por um atendimento não concluído. Escolha outra sala para chamar.";

export type SituacaoDaSala = "livre" | "em_atendimento" | "reservada";
export type SalaParaChamar = { id: string; name: string; situacao: SituacaoDaSala; atual: boolean };

/**
 * VD3-4 (0424, A4) e AP225 (0447): as salas ativas da unidade do atendimento,
 * cada uma com a situação AGORA — livre, em atendimento, ou reservada por
 * outro agendamento no mesmo horário. Lê pelo banco (`rooms_for_call`): o
 * dentista não enxerga os agendamentos dos outros pela regra da tabela, e a
 * régua de "reservada" é a do gatilho que recusaria a troca.
 */
export async function salasParaChamar(
  appointmentId: string
): Promise<{ ok: true; salas: SalaParaChamar[] } | { ok: false; error: string }> {
  await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rooms_for_call", { p_appointment_id: appointmentId });
  // ⚠️ Janela da publicação: sem a 0447, a leitura de antes (só "em atendimento").
  if (error && (error.code === "PGRST202" || /rooms_for_call/.test(error.message))) {
    return salasParaChamarSemAPorta(supabase, appointmentId);
  }
  if (error) {
    if (error.message.includes("NOT_PROVIDER")) {
      return { ok: false, error: "Apenas o profissional do agendamento pode chamar este cliente." };
    }
    console.error("rooms_for_call failed:", error.message);
    return { ok: false, error: "Não foi possível ler as salas." };
  }
  const linhas = (data ?? []) as { room_id: string; room_name: string; situacao: string; is_current: boolean }[];
  return {
    ok: true,
    salas: linhas.map((r) => ({
      id: r.room_id,
      name: r.room_name,
      situacao: (["livre", "em_atendimento", "reservada"].includes(r.situacao) ? r.situacao : "reservada") as SituacaoDaSala,
      atual: r.is_current,
    })),
  };
}

async function salasParaChamarSemAPorta(
  supabase: Awaited<ReturnType<typeof createClient>>,
  appointmentId: string
): Promise<{ ok: true; salas: SalaParaChamar[] } | { ok: false; error: string }> {
  const { data: appt } = await supabase
    .from("appointments")
    .select("clinic_id, room_id")
    .eq("id", appointmentId)
    .maybeSingle();
  if (!appt) return { ok: false, error: "Atendimento não encontrado." };
  const { data: salas, error } = await supabase
    .from("clinic_rooms")
    .select("id, name, sort_order")
    .eq("clinic_id", appt.clinic_id as string)
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("sort_order")
    .order("name");
  if (error) return { ok: false, error: "Não foi possível ler as salas." };
  const { data: emUso } = await supabase
    .from("appointments")
    .select("room_id")
    .eq("clinic_id", appt.clinic_id as string)
    .eq("attendance", "in_service")
    .neq("id", appointmentId)
    .not("room_id", "is", null);
  const ocupadas = new Set((emUso ?? []).map((a) => a.room_id as string));
  return {
    ok: true,
    salas: (salas ?? []).map((s) => ({
      id: s.id as string,
      name: s.name as string,
      situacao: ocupadas.has(s.id as string) ? "em_atendimento" : "livre",
      atual: s.id === appt.room_id,
    })),
  };
}

/** VD3-4 (0424, A4): grava a sala escolhida e chama, numa transação (o banco confere). */
export async function chamarComSala(appointmentId: string, roomId: string): Promise<ActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("call_attendance_with_room", {
    p_appointment_id: appointmentId,
    p_room_id: roomId,
  });
  if (error) {
    const m = error.message;
    if (m.includes("ROOM_BUSY")) return { ok: false, error: "Esta sala está com um atendimento em curso. Escolha outra." };
    if (m.includes("ROOM_TIME_CONFLICT")) return { ok: false, error: "Esta sala tem outro agendamento neste horário. Escolha outra." };
    if (m.includes("ROOM_INVALID")) return { ok: false, error: "Sala inválida para esta unidade." };
    if (m.includes("NOT_PROVIDER")) return { ok: false, error: "Apenas o profissional do agendamento pode chamar este cliente." };
    if (m.includes("CLIENT_BUSY")) return { ok: false, error: "Este cliente já está em atendimento com outro profissional." };
    if (m.includes("PROVIDER_BUSY")) return { ok: false, error: await qualAtendimentoEstaAberto(supabase, appointmentId) };
    console.error("call_attendance_with_room failed:", m);
    return { ok: false, error: "Não foi possível chamar. Tente de novo." };
  }
  revalidatePath("/atendimento");
  return { ok: true };
}

export async function updateAttendance(
  appointmentId: string,
  state: "in_service" | "done" | "gave_up"
): Promise<ActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_attendance", {
    p_appointment_id: appointmentId,
    p_state: state,
  });
  if (error) {
    if (error.message.includes("NOT_CALLER")) {
      return {
        ok: false,
        error: "Apenas quem chamou o cliente pode concluir o atendimento.",
      };
    }
    if (error.message.includes("NOT_PROVIDER")) {
      return {
        ok: false,
        error:
          "Apenas o profissional do agendamento pode chamar este cliente.",
      };
    }
    if (error.message.includes("CLIENT_BUSY")) {
      return {
        ok: false,
        error:
          "Este cliente já está em atendimento com outro profissional. Conclua o atendimento atual antes de chamar.",
      };
    }
    if (error.message.includes("PROVIDER_BUSY")) {
      return {
        ok: false,
        error: await qualAtendimentoEstaAberto(supabase, appointmentId),
      };
    }
    // AP225 (OC-00055): a sala marcada está ocupada — a tela abre a escolha
    // de outra sala (pelo prefixo), em vez de só recusar.
    if (error.message.includes("ROOM_BUSY")) {
      return { ok: false, error: SALA_OCUPADA };
    }
    // VD3-4 (0424, A4): presencial sem sala — quem chama escolhe a sala.
    if (error.message.includes("ROOM_REQUIRED")) {
      return { ok: false, error: SALA_OBRIGATORIA };
    }
    if (error.message.includes("NOT_WAITING")) {
      return {
        ok: false,
        error:
          "Só é possível registrar desistência de quem está na sala de espera.",
      };
    }
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sua função não permite esta ação." };
    }
    // OC-00181: concluir lança o consumo do material no Financeiro; se o mês
    // daquele lançamento já foi fechado, o banco recusa. A 0411 tira a
    // apresentação comercial e leva a baixa para o dia da conclusão — esta
    // frase é a rede de segurança para o que ainda escapar.
    if (error.message.includes("PERIOD_CLOSED")) {
      return {
        ok: false,
        error:
          "O mês deste lançamento já está fechado no Financeiro. Peça ao Financeiro para reabrir o mês ou fale com o administrador.",
      };
    }
    console.error("update_attendance failed:", error.message);
    return { ok: false, error: "Não foi possível atualizar o atendimento." };
  }
  revalidatePath("/atendimento");
  revalidatePath("/agenda");
  return { ok: true };
}

/**
 * J11: traduz o erro do banco ao concluir o atendimento. Antes tudo virava
 * "Não foi possível concluir o atendimento" e o dentista ficava sem saber o
 * que fazer — mensagem sem motivo é bug de produto, não detalhe.
 */
function concludeAttendanceError(message: string): string {
  if (message.includes("NOTE_REQUIRED")) {
    return "Descreva o atendimento no Desenvolvimento clínico antes de concluir.";
  }
  if (message.includes("NOT_ALLOWED")) {
    return "Apenas quem atendeu (o dentista ou o Coordenador do atendimento) pode dar baixa nas sessões.";
  }
  if (message.includes("APPOINTMENT_NOT_FOUND")) {
    return "Agendamento não encontrado — atualize a tela e tente de novo.";
  }
  // Nada mapeado: registra o detalhe técnico e mostra algo acionável.
  console.error("conclude_attendance_partial failed:", message);
  return "Não foi possível concluir o atendimento. Atualize a tela e tente de novo; se continuar, avise o suporte.";
}

/** H4.6 A1: o Dentista conclui o atendimento confirmando QUAIS sessões foram
 * feitas. As confirmadas são liquidadas (tempo real rateado só entre elas); as
 * não feitas voltam para "a agendar" (com motivo opcional) e a Recepção é
 * avisada. Quem confirma a baixa é quem atendeu — o Dentista ou, desde a OD5
 * (H4), o Coordenador — ou o titular (D6); o banco confere (0314). */
export async function concludeAttendancePartial(
  appointmentId: string,
  doneSessionIds: string[],
  reasons: Record<string, string>
): Promise<ActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  // J11: manda SEMPRE os 4 argumentos. Com 3, a chamada ficava ambígua entre a
  // versão antiga e a nova da função (ver migração 0183) e o erro chegava aqui
  // sem motivo nenhum.
  const { error } = await supabase.rpc("conclude_attendance_partial", {
    p_appointment_id: appointmentId,
    p_done_ids: doneSessionIds,
    p_reasons: reasons,
    p_extra_ids: [],
  });
  if (error) {
    return { ok: false, error: concludeAttendanceError(error.message) };
  }
  revalidatePath("/atendimento");
  revalidatePath("/agenda");
  revalidatePath("/jornada");
  return { ok: true };
}

/** H3.6: troca o profissional de um atendimento de última hora (check-in/espera).
 * Recepção ou Gerente da unidade (ou Admin). Notifica os envolvidos. */
export async function swapAppointmentProvider(
  appointmentId: string,
  newProviderId: string,
  reason: string
): Promise<ActionResult> {
  await getSessionContext();
  if (!newProviderId) return { ok: false, error: "Escolha o novo profissional." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("swap_appointment_provider", {
    p_appointment_id: appointmentId,
    p_new_provider: newProviderId,
    p_reason: reason.trim() || null,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return {
        ok: false,
        error: "Apenas a Recepção ou a Gerente pode trocar o profissional.",
      };
    }
    if (error.message.includes("SAME_PROVIDER")) {
      return { ok: false, error: "Escolha um profissional diferente do atual." };
    }
    // 0378 (AP133): a troca confere o novo profissional pela mesma regra.
    if (error.message.includes("PROVIDER_ROLE_MISMATCH")) {
      return { ok: false, error: PROFISSIONAL_NAO_ATENDE };
    }
    if (error.message.includes("NOT_SWAPPABLE")) {
      return {
        ok: false,
        error:
          "Só é possível trocar o profissional antes de concluir o atendimento.",
      };
    }
    if (error.message.includes("PROVIDER_TIME_CONFLICT")) {
      return {
        ok: false,
        error:
          "O profissional escolhido já tem outro atendimento neste horário.",
      };
    }
    console.error("swap_appointment_provider failed:", error.message);
    return { ok: false, error: "Não foi possível trocar o profissional." };
  }
  await logAudit({
    action: "update",
    entityType: "appointment",
    entityId: appointmentId,
    details: { changes: { provider_swap: true } },
  });
  revalidatePath("/atendimento");
  revalidatePath("/agenda");
  return { ok: true };
}

export type SchedulingInfo = {
  phase: JourneyPhase;
  journeyStatus: JourneyStatus | null;
  lastAppointment: {
    type: AppointmentType;
    status: AppointmentStatus;
    starts_at: string;
  } | null;
  /** I4: cadastro incompleto trava o agendamento. */
  registrationComplete: boolean;
  missingFields: string[];
  /** AP176: caso ortodôntico em tratamento ou em acompanhamento (senão nulo). */
  orto: OrtoNaAgenda | null;
};

/**
 * AP176: o caso ortodôntico aberto do cliente, para a janela de agendamento
 * oferecer a "Manutenção ortodôntica" e sugerir os atendimentos seguidos. A
 * leitura obedece à regra de linha (`ortho_can_view`): quem não vê a
 * ortodontia recebe nulo e a janela fica como era.
 */
async function lerOrtoNaAgenda(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clientId: string
): Promise<OrtoNaAgenda | null> {
  const { data: caso, error } = await supabase
    .from("ortho_cases")
    .select("id, status, orthodontist_id, orthodontist:profiles!ortho_cases_orthodontist_id_fkey ( full_name )")
    .eq("client_id", clientId)
    .in("status", ["em_tratamento", "contencao"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !caso) return null;
  const desde = addDaysIso(todayInBrazil(), -7);
  const { data: previstas } = await supabase
    .from("ortho_maintenances")
    .select("planned_date")
    .eq("case_id", caso.id as string)
    .eq("status", "prevista")
    .is("appointment_id", null)
    .gte("planned_date", desde)
    .order("planned_date", { ascending: true })
    .limit(12);
  const orto = Array.isArray(caso.orthodontist) ? caso.orthodontist[0] : caso.orthodontist;
  return {
    status: caso.status as OrtoNaAgenda["status"],
    orthodontistId: (caso.orthodontist_id as string | null) ?? null,
    orthodontistName: (orto as { full_name?: string } | null)?.full_name ?? null,
    previstas: (previstas ?? [])
      .map((m) => m.planned_date as string | null)
      .filter((d): d is string => Boolean(d)),
  };
}

/** Campos que o cadastro precisa ter (I4) — mesma régua do formulário. */
const CLIENT_FIELDS_SELECT =
  "full_name, cpf, no_cpf, birth_date, phone, email, no_email, zip_code, address, address_number, neighborhood, city, state";

type ClientFieldsRow = {
  full_name: string | null;
  cpf: string | null;
  no_cpf: boolean | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  no_email: boolean | null;
  zip_code: string | null;
  address: string | null;
  address_number: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
};

function toRegistrationFields(
  row: ClientFieldsRow,
  guardianCount: number
): ClientRegistrationFields {
  return {
    fullName: row.full_name,
    cpf: row.cpf,
    noCpf: row.no_cpf,
    birthDate: row.birth_date,
    phone: row.phone,
    email: row.email,
    noEmail: row.no_email,
    zipCode: row.zip_code,
    address: row.address,
    addressNumber: row.address_number,
    neighborhood: row.neighborhood,
    city: row.city,
    state: row.state,
    guardianCount,
  };
}

/**
 * I4: o que falta no cadastro do cliente. Usada na trava do agendamento (aqui,
 * no servidor, é a barreira de verdade) e no aviso do formulário.
 */
export async function getClientRegistrationGaps(
  clientId: string
): Promise<string[]> {
  if (!clientId) return [];
  await getSessionContext();
  const supabase = await createClient();
  const [{ data: row }, { count, error: erroDaContagem }] = await Promise.all([
    supabase
      .from("clients")
      .select(CLIENT_FIELDS_SELECT)
      .eq("id", clientId)
      .maybeSingle<ClientFieldsRow>(),
    supabase
      .from("client_guardians")
      .select("id", { count: "exact", head: true })
      .eq("client_id", clientId),
  ]);
  if (!row) return [];
  // Falha FECHADA de propósito (AP11): sem conseguir contar os responsáveis,
  // o sistema os pede — pedir um dado a mais é o erro seguro; dispensar o
  // responsável de um menor não seria.
  return missingClientFields(
    toRegistrationFields(row, contagemConfirmada({ count, error: erroDaContagem }) ?? 0)
  );
}

/**
 * Scheduling follows the journey: tells the dialog the client's current
 * phase (drives the appointment type) and whether the last appointment was
 * cancelled / no-show (the client stays in the current phase — reschedule).
 */
export async function getClientSchedulingInfo(
  clientId: string
): Promise<SchedulingInfo | null> {
  await getSessionContext();
  const supabase = await createClient();

  const [{ data: client }, { data: lastAppointments }, contagemDosResponsaveis, orto] =
    await Promise.all([
      supabase
        .from("clients")
        .select(`journey_phase, journey_status, ${CLIENT_FIELDS_SELECT}`)
        .eq("id", clientId)
        .single(),
      supabase
        .from("appointments")
        .select("type, status, starts_at")
        .eq("client_id", clientId)
        .order("starts_at", { ascending: false })
        .limit(1),
      supabase
        .from("client_guardians")
        .select("id", { count: "exact", head: true })
        .eq("client_id", clientId),
      lerOrtoNaAgenda(supabase, clientId),
    ]);

  if (!client) return null;
  // Contagem que falhou vira ZERO de propósito: o cadastro passa a pedir o
  // responsável que falta — erra para o lado de PEDIR, nunca de liberar.
  const missing = missingClientFields(
    toRegistrationFields(
      client as unknown as ClientFieldsRow,
      contagemConfirmada(contagemDosResponsaveis) ?? 0
    )
  );
  return {
    phase: client.journey_phase as JourneyPhase,
    journeyStatus: (client.journey_status as JourneyStatus | null) ?? null,
    lastAppointment: lastAppointments?.[0] ?? null,
    registrationComplete: missing.length === 0,
    missingFields: missing,
    orto,
  };
}

export type BusyRange = { starts_at: string; ends_at: string };

/**
 * Busy time ranges on a given day, to suggest free slots in the dialog.
 * - clientBusy: the client cannot be in two places at once (any type).
 * - providerBusy: the professional's normal appointments (Urgência/Emergência
 *   allow encaixe, so they don't block — matching the DB conflict rule).
 */
export async function getDayBusyTimes(params: {
  providerUserId: string | null;
  clientId: string;
  date: string;
  roomId?: string | null;
  excludeId?: string;
}): Promise<{
  providerBusy: BusyRange[];
  clientBusy: BusyRange[];
  roomBusy: BusyRange[];
}> {
  await getSessionContext();
  const supabase = await createClient();

  const start = startOfDayInBrazil(params.date);
  if (Number.isNaN(start.getTime()))
    return { providerBusy: [], clientBusy: [], roomBusy: [] };
  // 24 horas exatas, não `setDate(+1)`: `setDate` anda no fuso da máquina, que
  // é justamente o que não pode mandar aqui.
  const end = new Date(start.getTime() + 86_400_000);

  const active = (s: string) => s !== "cancelled" && s !== "no_show";

  const { data: clientRows } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, status")
    .eq("client_id", params.clientId)
    .gte("starts_at", start.toISOString())
    .lt("starts_at", end.toISOString());
  const clientBusy = (clientRows ?? [])
    .filter((a) => a.id !== params.excludeId && active(a.status))
    .map((a) => ({ starts_at: a.starts_at, ends_at: a.ends_at }));

  let providerBusy: BusyRange[] = [];
  if (params.providerUserId) {
    const { data: provRows } = await supabase
      .from("appointments")
      .select("id, starts_at, ends_at, status, type")
      .eq("provider_user_id", params.providerUserId)
      .gte("starts_at", start.toISOString())
      .lt("starts_at", end.toISOString());
    providerBusy = (provRows ?? [])
      .filter(
        (a) =>
          a.id !== params.excludeId &&
          active(a.status) &&
          a.type !== "urgency" &&
          a.type !== "emergency"
      )
      .map((a) => ({ starts_at: a.starts_at, ends_at: a.ends_at }));

    // I2: o profissional também está ocupado quando entra como ADICIONAL num
    // atendimento conjunto — esses horários somem do seletor, poupando a
    // recepção de tentar (e levar erro do banco).
    const { data: jointRows } = await supabase
      .from("appointment_participants")
      .select(
        "appointment_id, appt:appointments!inner ( id, starts_at, ends_at, status, type )"
      )
      .eq("provider_user_id", params.providerUserId)
      .gte("appt.starts_at", start.toISOString())
      .lt("appt.starts_at", end.toISOString())
      .returns<
        {
          appointment_id: string;
          appt: {
            id: string;
            starts_at: string;
            ends_at: string;
            status: string;
            type: string;
          } | null;
        }[]
      >();
    for (const r of jointRows ?? []) {
      const a = r.appt;
      if (!a) continue;
      if (a.id === params.excludeId || !active(a.status)) continue;
      if (a.type === "urgency" || a.type === "emergency") continue;
      providerBusy.push({ starts_at: a.starts_at, ends_at: a.ends_at });
    }
  }

  let roomBusy: BusyRange[] = [];
  if (params.roomId) {
    const { data: roomRows } = await supabase
      .from("appointments")
      .select("id, starts_at, ends_at, status")
      .eq("room_id", params.roomId)
      .gte("starts_at", start.toISOString())
      .lt("starts_at", end.toISOString());
    roomBusy = (roomRows ?? [])
      .filter((a) => a.id !== params.excludeId && active(a.status))
      .map((a) => ({ starts_at: a.starts_at, ends_at: a.ends_at }));
  }

  return { providerBusy, clientBusy, roomBusy };
}

// ---------------------------------------------------------------------------
// Agenda closures (G4): close the agenda for a period (whole unit / specific
// rooms / specific providers). Create/remove go through SECURITY DEFINER RPCs
// that also flag affected appointments and notify the reception.
// ---------------------------------------------------------------------------
export async function createAgendaClosure(
  formData: FormData
): Promise<ActionResult> {
  const session = await getSessionContext();
  const formClinicId = String(formData.get("clinic_id") ?? "");
  const clinicId = formClinicId || session.activeClinic?.id;
  if (!clinicId) return { ok: false, error: "Nenhuma clínica selecionada." };

  const canClose =
    session.isAdminMaster ||
    hasRoleInClinic(session, clinicId, ["receptionist", "unit_manager"]);
  if (!canClose) {
    return { ok: false, error: "Você não tem permissão para fechar a agenda." };
  }

  const startStr = String(formData.get("starts_at") ?? "");
  const endStr = String(formData.get("ends_at") ?? "");
  const reason = String(formData.get("reason") ?? "other");
  const scope = String(formData.get("scope") ?? "unit");
  const note = String(formData.get("note") ?? "").trim() || null;
  const roomIds = formData.getAll("room_ids").map(String).filter(Boolean);
  const providerIds = formData
    .getAll("provider_ids")
    .map(String)
    .filter(Boolean);

  if (!startStr || !endStr) {
    return { ok: false, error: "Informe o início e o fim do fechamento." };
  }
  const startsAt = new Date(startStr);
  const endsAt = new Date(endStr);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return { ok: false, error: "Período inválido." };
  }
  if (endsAt.getTime() <= startsAt.getTime()) {
    return { ok: false, error: "O fim deve ser depois do início." };
  }
  if (endsAt.getTime() <= Date.now()) {
    return {
      ok: false,
      error: "Só é possível fechar a agenda em um período futuro.",
    };
  }
  if (scope === "rooms" && roomIds.length === 0) {
    return { ok: false, error: "Escolha ao menos uma sala." };
  }
  if (scope === "providers" && providerIds.length === 0) {
    return { ok: false, error: "Escolha ao menos um profissional." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_agenda_closure", {
    p_clinic_id: clinicId,
    p_starts_at: startsAt.toISOString(),
    p_ends_at: endsAt.toISOString(),
    p_reason: reason,
    p_scope: scope,
    p_note: note,
    p_room_ids: scope === "rooms" ? roomIds : [],
    p_provider_ids: scope === "providers" ? providerIds : [],
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sem permissão para fechar a agenda." };
    }
    console.error("create_agenda_closure failed:", error.message);
    return { ok: false, error: "Não foi possível fechar a agenda." };
  }

  await logAudit({
    action: "create",
    entityType: "agenda_closure",
    entityId: clinicId,
    clinicId,
  });
  revalidatePath("/agenda");
  return { ok: true };
}

export async function updateAgendaClosure(
  closureId: string,
  formData: FormData
): Promise<ActionResult> {
  await getSessionContext();

  const startStr = String(formData.get("starts_at") ?? "");
  const endStr = String(formData.get("ends_at") ?? "");
  const reason = String(formData.get("reason") ?? "other");
  const scope = String(formData.get("scope") ?? "unit");
  const note = String(formData.get("note") ?? "").trim() || null;
  const roomIds = formData.getAll("room_ids").map(String).filter(Boolean);
  const providerIds = formData
    .getAll("provider_ids")
    .map(String)
    .filter(Boolean);

  if (!startStr || !endStr) {
    return { ok: false, error: "Informe o início e o fim do fechamento." };
  }
  const startsAt = new Date(startStr);
  const endsAt = new Date(endStr);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return { ok: false, error: "Período inválido." };
  }
  if (endsAt.getTime() <= startsAt.getTime()) {
    return { ok: false, error: "O fim deve ser depois do início." };
  }
  if (endsAt.getTime() <= Date.now()) {
    return {
      ok: false,
      error: "Só é possível fechar a agenda em um período futuro.",
    };
  }
  if (scope === "rooms" && roomIds.length === 0) {
    return { ok: false, error: "Escolha ao menos uma sala." };
  }
  if (scope === "providers" && providerIds.length === 0) {
    return { ok: false, error: "Escolha ao menos um profissional." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_agenda_closure", {
    p_id: closureId,
    p_starts_at: startsAt.toISOString(),
    p_ends_at: endsAt.toISOString(),
    p_reason: reason,
    p_scope: scope,
    p_note: note,
    p_room_ids: scope === "rooms" ? roomIds : [],
    p_provider_ids: scope === "providers" ? providerIds : [],
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sem permissão para editar o fechamento." };
    }
    if (error.message.includes("PERIOD_IN_PAST")) {
      return { ok: false, error: "Não é possível mover o fechamento para o passado." };
    }
    console.error("update_agenda_closure failed:", error.message);
    return { ok: false, error: "Não foi possível editar o fechamento." };
  }
  await logAudit({
    action: "update",
    entityType: "agenda_closure",
    entityId: closureId,
  });
  revalidatePath("/agenda");
  return { ok: true };
}

export async function deleteAgendaClosure(
  closureId: string
): Promise<ActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_agenda_closure", {
    p_id: closureId,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sem permissão para remover o fechamento." };
    }
    console.error("delete_agenda_closure failed:", error.message);
    return { ok: false, error: "Não foi possível remover o fechamento." };
  }
  revalidatePath("/agenda");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Special open days + holiday decisions (G5). Only the Gerente de Unidade (or
// Admin) manages these. Go through SECURITY DEFINER RPCs.
// ---------------------------------------------------------------------------
export async function openSpecialDays(
  clinicId: string,
  dates: string[],
  startTime: string,
  endTime: string,
  staffIds: string[],
  note: string
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!hasRoleInClinic(session, clinicId, ["unit_manager"])) {
    return { ok: false, error: "Apenas a Gerente (ou Admin) libera dias." };
  }
  const cleanDates = [...new Set(dates.filter(Boolean))];
  if (cleanDates.length === 0) {
    return { ok: false, error: "Escolha ao menos um dia para liberar." };
  }
  if (!/^\d{2}:\d{2}$/.test(startTime)) {
    return { ok: false, error: "Informe o horário de início." };
  }

  const supabase = await createClient();
  const { data: settingRows } = await supabase
    .from("clinic_agenda_settings")
    .select("clinic_id, open_time, close_time, weekdays, chairs")
    .returns<AgendaSettingRow[]>();
  const cfg = resolveAgendaSettings(settingRows ?? [], clinicId);
  const normalOpen = timeToMinutes(cfg.openTime);
  const normalClose = timeToMinutes(cfg.closeTime);
  const startMin = timeToMinutes(startTime);

  // AJ7: fim opcional — sem fim, entende-se "até a abertura normal" (liberar
  // ANTES do expediente); nesse caso o início precisa ser antes da abertura.
  let end = endTime;
  if (!/^\d{2}:\d{2}$/.test(endTime)) {
    if (startMin >= normalOpen) {
      return {
        ok: false,
        error: `Sem horário de fim, o início precisa ser antes da abertura normal (${cfg.openTime}).`,
      };
    }
    end = cfg.openTime;
  }
  const endMin = timeToMinutes(end);
  if (endMin <= startMin) {
    return { ok: false, error: "O fim do atendimento deve ser depois do início." };
  }

  // AJ7: num dia NORMAL de atendimento, o período tem de EXTENDER além do
  // horário normal (começar antes ou terminar depois). Não adianta "liberar" o
  // que já é atendido normalmente.
  const noopDate = cleanDates.find((d) => {
    const wd = weekdayOf(d);
    return cfg.weekdays.includes(wd) && startMin >= normalOpen && endMin <= normalClose;
  });
  if (noopDate) {
    const [aa, mm, dia] = noopDate.split("-");
    const dd = `${dia}/${mm}/${aa}`;
    return {
      ok: false,
      error: `Em ${dd} esse horário já é atendido normalmente. Para estender, comece antes de ${cfg.openTime} ou termine depois de ${cfg.closeTime}.`,
    };
  }

  const { error } = await supabase.rpc("open_special_days", {
    p_clinic_id: clinicId,
    p_dates: cleanDates,
    p_start_time: startTime,
    p_end_time: end,
    p_staff_ids: staffIds.filter(Boolean),
    p_note: note.trim() || null,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sem permissão para liberar dias." };
    }
    console.error("open_special_days failed:", error.message);
    return { ok: false, error: "Não foi possível liberar o(s) dia(s)." };
  }
  await logAudit({
    action: "create",
    entityType: "agenda_open_day",
    entityId: clinicId,
    clinicId,
  });
  revalidatePath("/agenda");
  revalidatePath("/agenda/configuracao");
  return { ok: true };
}

export async function updateSpecialDay(
  openDayId: string,
  date: string,
  startTime: string,
  endTime: string,
  staffIds: string[],
  note: string
): Promise<ActionResult> {
  await getSessionContext();
  if (!date) return { ok: false, error: "Informe a data." };
  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    return { ok: false, error: "O fim do atendimento deve ser depois do início." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_special_day", {
    p_id: openDayId,
    p_date: date,
    p_start_time: startTime,
    p_end_time: endTime,
    p_staff_ids: staffIds.filter(Boolean),
    p_note: note.trim() || null,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sem permissão para editar o dia." };
    }
    if (error.message.includes("PAST_DAY")) {
      return { ok: false, error: "Dias avulsos passados não podem ser editados." };
    }
    console.error("update_special_day failed:", error.message);
    return { ok: false, error: "Não foi possível editar o dia avulso." };
  }
  revalidatePath("/agenda");
  revalidatePath("/agenda/configuracao");
  return { ok: true };
}

/** Saves the unit's lunch break (Gerente/Admin). */
export async function saveLunchBreak(
  clinicId: string,
  input: { enabled: boolean; start: string; end: string; herdar?: boolean }
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!hasRoleInClinic(session, clinicId, ["unit_manager"])) {
    return { ok: false, error: "Apenas a Gerente (ou Admin) configura o almoço." };
  }
  const herdar = input.herdar === true;
  if (!herdar && input.enabled && timeToMinutes(input.end) <= timeToMinutes(input.start)) {
    return { ok: false, error: "O fim do almoço deve ser depois do início." };
  }
  const supabase = await createClient();
  // AP98: `lunch_enabled` nulo = a unidade segue o almoço da rede.
  const almoco = herdar
    ? { lunch_enabled: null }
    : { lunch_enabled: input.enabled, lunch_start: input.start, lunch_end: input.end };

  // A unidade já tem linha própria? Sem ela, criar uma só com o almoço faria o
  // HORÁRIO dela virar o padrão do banco (08–18) em vez do da rede: a linha
  // nasce com o horário que a rede tem agora, e nada muda além do almoço.
  const { data: linhas, error: erroDeLeitura } = await supabase
    .from("clinic_agenda_settings")
    .select("clinic_id, open_time, close_time, weekdays, chairs")
    .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
    .returns<
      { clinic_id: string | null; open_time: string; close_time: string; weekdays: number[]; chairs: number }[]
    >();
  if (erroDeLeitura) {
    console.error("saveLunchBreak (leitura) failed:", erroDeLeitura.message);
    return { ok: false, error: "Não foi possível salvar o horário de almoço." };
  }
  const propria = (linhas ?? []).find((l) => l.clinic_id === clinicId);
  const rede = (linhas ?? []).find((l) => l.clinic_id === null);
  if (!propria && herdar) {
    // Sem linha própria a unidade já herda tudo: não há o que gravar.
    return { ok: true };
  }
  const { error } = propria
    ? await supabase
        .from("clinic_agenda_settings")
        .update({ ...almoco, updated_at: new Date().toISOString() })
        .eq("clinic_id", clinicId)
    : await supabase.from("clinic_agenda_settings").insert({
        clinic_id: clinicId,
        ...(rede
          ? {
              open_time: rede.open_time,
              close_time: rede.close_time,
              weekdays: rede.weekdays,
              chairs: rede.chairs,
            }
          : {}),
        ...almoco,
        updated_at: new Date().toISOString(),
      });
  if (error) {
    console.error("saveLunchBreak failed:", error.message);
    return { ok: false, error: "Não foi possível salvar o horário de almoço." };
  }
  await logAudit({
    action: "update",
    entityType: "agenda_settings",
    entityId: clinicId,
    clinicId,
  });
  revalidatePath("/agenda");
  revalidatePath("/agenda/configuracao");
  return { ok: true };
}

/** H4.8 Bloco 2: almoço padrão da REDE (linha clinic_id NULL). Só a franqueadora
 * (Admin ou gestor da franqueadora) define; as unidades herdam por cascata. */
export async function saveNetworkLunch(input: {
  enabled: boolean;
  start: string;
  end: string;
}): Promise<ActionResult> {
  const session = await getSessionContext();
  const canNetwork =
    session.isAdminMaster ||
    session.clinics.some(
      (c) =>
        c.type === "franchisor" &&
        (session.rolesByClinic[c.id] ?? []).some(
          (r) => r === "unit_manager" || r === "franchisee"
        )
    );
  if (!canNetwork) {
    return {
      ok: false,
      error: "Apenas a franqueadora (ou Admin) define o padrão da rede.",
    };
  }
  if (input.enabled && timeToMinutes(input.end) <= timeToMinutes(input.start)) {
    return { ok: false, error: "O fim do almoço deve ser depois do início." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("clinic_agenda_settings").upsert(
    {
      clinic_id: null,
      lunch_enabled: input.enabled,
      lunch_start: input.start,
      lunch_end: input.end,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "clinic_id" }
  );
  if (error) {
    console.error("saveNetworkLunch failed:", error.message);
    return {
      ok: false,
      error: "Não foi possível salvar o almoço padrão da rede.",
    };
  }
  await logAudit({
    action: "update",
    entityType: "agenda_settings_network",
    entityId: "network",
  });
  revalidatePath("/agenda");
  revalidatePath("/agenda/configuracao");
  return { ok: true };
}

export async function removeSpecialDay(openDayId: string): Promise<ActionResult> {
  await getSessionContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_special_day", {
    p_id: openDayId,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sem permissão para remover o dia." };
    }
    if (error.message.includes("PAST_DAY")) {
      return { ok: false, error: "Dias avulsos passados viram histórico (não removem)." };
    }
    console.error("remove_special_day failed:", error.message);
    return { ok: false, error: "Não foi possível remover o dia avulso." };
  }
  revalidatePath("/agenda");
  revalidatePath("/agenda/configuracao");
  return { ok: true };
}

export async function decideHoliday(
  clinicId: string,
  dateIso: string,
  willAttend: boolean
): Promise<ActionResult> {
  const session = await getSessionContext();
  if (!hasRoleInClinic(session, clinicId, ["unit_manager"])) {
    return { ok: false, error: "Apenas a Gerente (ou Admin) confirma feriados." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_holiday", {
    p_clinic_id: clinicId,
    p_date: dateIso,
    p_will_attend: willAttend,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) {
      return { ok: false, error: "Sem permissão para confirmar feriados." };
    }
    console.error("decide_holiday failed:", error.message);
    return { ok: false, error: "Não foi possível salvar a decisão do feriado." };
  }
  revalidatePath("/agenda");
  return { ok: true };
}

/** Fire-and-forget: notify the manager about pending (undecided) holidays. */
export async function notifyPendingHolidays(
  clinicId: string,
  dates: string[],
  names: string[]
): Promise<void> {
  if (dates.length === 0) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("notify_pending_holidays", {
    p_clinic_id: clinicId,
    p_dates: dates,
    p_names: names,
  });
  if (error) console.error("notify_pending_holidays failed:", error.message);
}

// ---------------------------------------------------------------------------
// Smart scheduling (GR1): next available slots and per-day counts for the
// "Ver agenda" picker.
// ---------------------------------------------------------------------------
// O mesmo formato de `@/lib/horarios-livres` — declarado aqui porque um
// módulo "use server" não pode REEXPORTAR (o Turbopack trata como valor).
export type AvailableSlot = { date: string; time: string };

/**
 * Next available start times for a unit, respecting working days/hours, special
 * open days, holiday-closed days, agenda closures and the busy times of the
 * chosen provider / room / client. Used to suggest slots in the dialog.
 */
export async function getNextAvailableSlots(params: {
  clinicId: string;
  providerUserId: string | null;
  roomId: string | null;
  clientId: string | null;
  isOnline: boolean;
  durationMin: number;
  limit: number;
}): Promise<AvailableSlot[]> {
  await getSessionContext();
  const { clinicId, providerUserId, roomId, clientId, isOnline } = params;
  const durationMin = Math.max(15, params.durationMin || 60);
  const limit = Math.max(1, Math.min(30, params.limit || 3));
  if (!clinicId) return [];

  // AP104: a janela é o dia civil BRASILEIRO de hoje até 45 dias à frente
  // (antes nascia na meia-noite da MÁQUINA — em UTC, a lista oferecia domingo
  // e pulava a sexta). O banco é filtrado pelos mesmos limites da conta.
  const agora = new Date();
  const janela = janelaDosHorarios(agora);
  const startIso = janela.inicioIso;
  const endIso = janela.fimIso;
  const hojeIso = janela.hojeIso;
  const fimIso = toIsoDate(janela.fim);

  const supabase = await createClient();
  const [
    { data: settingRows },
    { data: closureRows },
    { data: openDayRows },
    { data: holidayRows },
    { data: apptRows },
    { data: planRows },
  ] = await Promise.all([
    supabase
      .from("clinic_agenda_settings")
      .select(
        "clinic_id, open_time, close_time, weekdays, chairs, lunch_enabled, lunch_start, lunch_end"
      )
      .returns<AgendaSettingRow[]>(),
    supabase
      .from("agenda_closures")
      .select(
        "id, starts_at, ends_at, scope, reason, note, agenda_closure_rooms ( room_id ), agenda_closure_providers ( user_id )"
      )
      .eq("clinic_id", clinicId)
      .lt("starts_at", endIso)
      .gt("ends_at", startIso),
    supabase
      .from("agenda_open_days")
      .select("date, start_time, end_time")
      .eq("clinic_id", clinicId)
      .gte("date", hojeIso)
      .lt("date", fimIso),
    supabase
      .from("clinic_holiday_decisions")
      .select("holiday_date, will_attend")
      .eq("clinic_id", clinicId)
      .gte("holiday_date", hojeIso)
      .lt("holiday_date", fimIso),
    supabase
      .from("appointments")
      .select("provider_user_id, room_id, client_id, starts_at, ends_at, status, type")
      .eq("clinic_id", clinicId)
      .gte("starts_at", startIso)
      .lt("starts_at", endIso)
      .returns<AgendamentoOcupado[]>(),
    // AP41: o Planejamento Anual da unidade E da rede, na janela — sem ele, a
    // lista oferecia horários num dia de recesso que o agendamento recusava.
    supabase
      .from("agenda_plan_items")
      .select(
        "id, clinic_id, type, locked, starts_date, ends_date, title, note, agenda_plan_item_people ( user_id )"
      )
      .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
      .lte("starts_date", fimIso)
      .gte("ends_date", hojeIso),
  ]);
  const itensDoPlano = (planRows ?? []).map((r) => mapPlanItem(r as PlanItemRow));

  const cfg = resolveAgendaSettings(settingRows ?? [], clinicId);
  // 0268: para o ONLINE, quem manda é a jornada do consultor — senão a tela
  // ofereceria só os horários da unidade e o sábado dele nunca apareceria,
  // mesmo o servidor aceitando.
  const { data: onlineRows } = isOnline
    ? await supabase
        .from("online_agenda_settings")
        .select("user_id, open_time, close_time, weekdays")
        .returns<OnlineAgendaRow[]>()
    : { data: null };
  const jornadaOnline = isOnline
    ? resolveOnlineAgenda(onlineRows ?? [], providerUserId || null)
    : null;
  const closures = (closureRows ?? []).map((r) => mapClosure(r as AgendaClosureRow));
  const openDayHours = new Map<string, { open: number; close: number }>();
  for (const r of (openDayRows ?? []) as {
    date: string;
    start_time: string;
    end_time: string;
  }[]) {
    openDayHours.set(r.date, {
      open: timeToMinutes(r.start_time.slice(0, 5)),
      close: timeToMinutes(r.end_time.slice(0, 5)),
    });
  }
  const holidayDecision = new Map<string, boolean>();
  for (const r of (holidayRows ?? []) as {
    holiday_date: string;
    will_attend: boolean;
  }[]) {
    holidayDecision.set(r.holiday_date, r.will_attend);
  }

  return horariosLivres({
    agora,
    cfg,
    jornadaOnline,
    isOnline,
    providerUserId,
    roomId,
    clientId,
    durationMin,
    limit,
    closures,
    openDayHours,
    holidayDecision,
    appts: apptRows ?? [],
    itensDoPlano,
  });
}

// H3.2: situação de cada dia no pop-up "Ver agenda".
export type PeekDay = {
  /** Agendamentos ativos no dia (a unidade toda). */
  count: number;
  /** Horários livres p/ o contexto do formulário; null = dia sem atendimento. */
  free: number | null;
  /** Estado do dia (dirige a cor/rótulo da célula). */
  state:
    | "normal"
    | "closed"
    | "holiday_closed"
    | "holiday_pending"
    | "holiday_open"
    | "open_day"
    | "plan_block";
  /** Rótulo curto (nome do feriado, motivo do bloqueio, janela do dia avulso). */
  note: string | null;
};

/**
 * H3.2 — "Ver agenda" rica: por dia do mês, devolve nº de agendamentos, nº de
 * horários LIVRES para o contexto escolhido (profissional/sala/duração) e a
 * situação do dia (fechado, feriado, dia avulso, bloqueio do planejamento
 * anual), usando as MESMAS regras do servidor de agendamento.
 */
export async function getMonthAgendaPeek(params: {
  clinicId: string;
  monthRefIso: string;
  providerUserId: string | null;
  roomId: string | null;
  isOnline: boolean;
  durationMin: number;
}): Promise<Record<string, PeekDay>> {
  await getSessionContext();
  const { clinicId, providerUserId, roomId, isOnline } = params;
  const durationMin = Math.max(15, params.durationMin || 60);
  const ref = new Date(params.monthRefIso);
  if (!clinicId || Number.isNaN(ref.getTime())) return {};
  // O mês é o do CALENDÁRIO BRASILEIRO (AP109): montar o dia com o relógio da
  // máquina errava um dia no servidor em UTC, como no AP104.
  const mes = monthRangeOf(isoDateIn(ref));
  const monthStartIsoDate = mes.from;
  const monthEndIsoDate = addDaysIso(mes.to, 1);
  const startIso = startOfDayInBrazil(monthStartIsoDate).toISOString();
  const endIso = startOfDayInBrazil(monthEndIsoDate).toISOString();

  const supabase = await createClient();
  const [
    { data: settingRows },
    { data: apptRows },
    { data: closureRows },
    { data: openDayRows },
    { data: holidayRows },
    { data: planRows },
  ] = await Promise.all([
    supabase
      .from("clinic_agenda_settings")
      .select(
        "clinic_id, open_time, close_time, weekdays, chairs, lunch_enabled, lunch_start, lunch_end"
      )
      .returns<AgendaSettingRow[]>(),
    supabase
      .from("appointments")
      .select("provider_user_id, room_id, starts_at, ends_at, status, type")
      .eq("clinic_id", clinicId)
      .gte("starts_at", startIso)
      .lt("starts_at", endIso),
    supabase
      .from("agenda_closures")
      .select(
        "id, starts_at, ends_at, scope, reason, note, agenda_closure_rooms ( room_id ), agenda_closure_providers ( user_id )"
      )
      .eq("clinic_id", clinicId)
      .lt("starts_at", endIso)
      .gt("ends_at", startIso),
    supabase
      .from("agenda_open_days")
      .select("date, start_time, end_time")
      .eq("clinic_id", clinicId)
      .gte("date", monthStartIsoDate)
      .lt("date", monthEndIsoDate),
    supabase
      .from("clinic_holiday_decisions")
      .select("holiday_date, will_attend")
      .eq("clinic_id", clinicId)
      .gte("holiday_date", monthStartIsoDate)
      .lt("holiday_date", monthEndIsoDate),
    supabase
      .from("agenda_plan_items")
      .select(
        "id, type, starts_date, ends_date, title, note, agenda_plan_item_people ( user_id )"
      )
      .eq("clinic_id", clinicId)
      .lte("starts_date", monthEndIsoDate)
      .gte("ends_date", monthStartIsoDate),
  ]);

  const cfg = resolveAgendaSettings(settingRows ?? [], clinicId);
  const closures = (closureRows ?? []).map((r) =>
    mapClosure(r as AgendaClosureRow)
  );
  const openDayHours = new Map<
    string,
    { open: number; close: number; label: string }
  >();
  for (const r of (openDayRows ?? []) as {
    date: string;
    start_time: string;
    end_time: string;
  }[]) {
    const start = r.start_time.slice(0, 5);
    const end = r.end_time.slice(0, 5);
    openDayHours.set(r.date, {
      open: timeToMinutes(start),
      close: timeToMinutes(end),
      label: `Dia avulso ${start}–${end}`,
    });
  }
  const holidayDecision = new Map<string, boolean>();
  for (const r of (holidayRows ?? []) as {
    holiday_date: string;
    will_attend: boolean;
  }[]) {
    holidayDecision.set(r.holiday_date, r.will_attend);
  }
  const planItems = (planRows ?? []).map((r) => mapPlanItem(r as PlanItemRow));
  const activeAppt = (s: string) => s !== "cancelled" && s !== "no_show";
  const appts = (apptRows ?? []).filter((a) => activeAppt(a.status));

  const lunchStart = cfg.lunchEnabled ? timeToMinutes(cfg.lunchStart) : -1;
  const lunchEnd = cfg.lunchEnabled ? timeToMinutes(cfg.lunchEnd) : -1;
  const nowMs = Date.now();
  const daysInMonth = Number(mes.to.slice(8, 10));

  const out: Record<string, PeekDay> = {};
  for (let d = 1; d <= daysInMonth; d++) {
    const dateOnly = `${mes.from.slice(0, 8)}${String(d).padStart(2, "0")}`;
    const count = appts.filter(
      (a) => isoDateIn(new Date(a.starts_at)) === dateOnly
    ).length;

    const holiday = holidayOn(dateOnly);
    const hd = holidayDecision.get(dateOnly);
    const special = openDayHours.get(dateOnly);
    const isWeekdayOpen = cfg.weekdays.includes(weekdayOf(dateOnly));
    const dayPlanItems = planItems.filter(
      (i) => i.startsDate <= dateOnly && i.endsDate >= dateOnly
    );
    const unitBlock = dayPlanItems.find((i) => i.type !== "individual_vacation");
    const providerVacation = Boolean(
      providerUserId &&
        dayPlanItems.some(
          (i) =>
            i.type === "individual_vacation" &&
            i.userIds.includes(providerUserId)
        )
    );

    // Estado do dia — mesma precedência do checkAgendaRules.
    let state: PeekDay["state"] = "normal";
    let note: string | null = null;
    if (hd === false) {
      state = "holiday_closed";
      note = holiday?.name ?? "Feriado sem atendimento";
    } else if (unitBlock && !special) {
      state = "plan_block";
      note = unitBlock.title || PLAN_ITEM_LABELS[unitBlock.type];
    } else if (special) {
      state = "open_day";
      note = special.label;
    } else if (!isWeekdayOpen && hd !== true) {
      state = "closed";
      note = "Não atende";
    } else if (holiday && hd === true) {
      state = "holiday_open";
      note = `${holiday.name} (atende)`;
    } else if (holiday && hd === undefined) {
      state = "holiday_pending";
      note = `${holiday.name} — a confirmar`;
    }

    const dayOpen =
      state === "normal" ||
      state === "open_day" ||
      state === "holiday_open" ||
      state === "holiday_pending";
    let free: number | null = null;
    if (dayOpen) {
      free = 0;
      if (!providerVacation) {
        const openMin =
          special && !isWeekdayOpen ? special.open : timeToMinutes(cfg.openTime);
        const closeMin =
          special && !isWeekdayOpen
            ? special.close
            : timeToMinutes(cfg.closeTime);
        const overlap = (s: string, e: string, startMs: number, endMs: number) =>
          startMs < new Date(e).getTime() && endMs > new Date(s).getTime();
        for (let m = openMin; m + durationMin <= closeMin; m += 15) {
          if (
            cfg.lunchEnabled &&
            !isOnline &&
            m < lunchEnd &&
            m + durationMin > lunchStart
          ) {
            continue;
          }
          const startMs = instantFromBrazil(
            dateOnly,
            minutesToHHMM(m)
          ).getTime();
          const endMs = startMs + durationMin * 60_000;
          if (startMs < nowMs) continue;
          if (
            closures.some((c) =>
              closureBlocks(c, {
                startMs,
                endMs,
                roomId: isOnline ? null : roomId,
                providerId: providerUserId,
              })
            )
          ) {
            continue;
          }
          if (
            providerUserId &&
            appts.some(
              (a) =>
                a.provider_user_id === providerUserId &&
                a.type !== "urgency" &&
                a.type !== "emergency" &&
                overlap(a.starts_at, a.ends_at, startMs, endMs)
            )
          ) {
            continue;
          }
          if (
            !isOnline &&
            roomId &&
            appts.some(
              (a) =>
                a.room_id === roomId &&
                overlap(a.starts_at, a.ends_at, startMs, endMs)
            )
          ) {
            continue;
          }
          free += 1;
        }
      } else {
        note = note ? `${note} · Profissional de férias` : "Profissional de férias";
      }
    }

    out[dateOnly] = { count, free, state, note };
  }
  return out;
}

/** Um cliente como o agendamento precisa dele: nome, código e se está inativo. */
export type ClienteParaAgendar = {
  id: string;
  fullName: string;
  code: string | null;
  inactive: boolean;
};

/**
 * PROCURAR O CLIENTE NA HORA DE AGENDAR (relato OC-00063, 21/09/2026).
 *
 * A recepção só tinha uma lista pronta para rolar, e ela vinha **cortada em
 * 300 nomes** pela tela da agenda. Numa unidade com mil cadastros, o paciente
 * procurado podia simplesmente não estar ali — e nada na tela dizia isso. O
 * silêncio é a pior parte: a recepcionista conclui que a pessoa não tem
 * cadastro e cadastra de novo.
 *
 * Aqui não há lista: há busca, e ela alcança a unidade inteira.
 *
 * ⚠️ O TERMO NÃO PASSA PELO ENDEREÇO — é ação de servidor pelo mesmo motivo da
 * busca rápida: nome e CPF de paciente não entram em URL (vai para histórico,
 * registro de servidor e print de grupo).
 *
 * Reusa o `search_clients` (0251), que já sabe procurar por nome, código e CPF
 * e já é filtrado pela RLS — escrever uma segunda busca aqui seria criar duas
 * réguas que um dia discordam. O que esta acrescenta é o recorte por UNIDADE:
 * agendamento é da unidade, e oferecer cliente de outra seria oferecer erro.
 */
export async function buscarClientesParaAgendar(
  termo: string,
  clinicId: string
): Promise<ClienteParaAgendar[]> {
  const session = await getSessionContext();
  if (!session.userId) return [];

  const texto = termo.trim();
  if (texto.length < 2) return [];

  const supabase = await createClient();
  // Pede mais do que vai mostrar: o recorte por unidade acontece depois, e sem
  // folga uma busca por "Silva" poderia voltar só nomes de outra unidade.
  const { data, error } = await supabase.rpc("search_clients", {
    p_term: texto,
    p_limit: 40,
  });
  if (error) {
    // Nunca o termo na mensagem: ele é dado de paciente.
    console.error("search_clients (agendar) falhou:", error.message);
    return [];
  }

  const encontrados = (data ?? []) as { id: string; full_name: string; code: string | null }[];
  if (encontrados.length === 0) return [];
  const ordem = new Map(encontrados.map((c, i) => [c.id, i]));

  // A segunda consulta é quem garante a unidade e diz se o cliente está
  // inativo — a função de busca é da rede inteira, de propósito.
  const { data: daUnidade } = await supabase
    .from("clients")
    .select("id, full_name, code, status")
    .in("id", [...ordem.keys()])
    .eq("clinic_id", clinicId)
    .neq("status", "anonymized")
    .returns<{ id: string; full_name: string; code: string | null; status: string }[]>();

  return (daUnidade ?? [])
    // Mantém a ordem da busca (quem começa com o que foi digitado vem antes).
    .sort((a, b) => (ordem.get(a.id) ?? 0) - (ordem.get(b.id) ?? 0))
    .slice(0, 12)
    .map((c) => ({
      id: c.id,
      fullName: c.full_name,
      code: c.code,
      inactive: c.status === "inactive",
    }));
}

/**
 * O ATENDIMENTO AINDA ESTÁ ABERTO? (relato OC-00060, 21/09/2026)
 *
 * A gravação da consulta para sozinha quando o atendimento termina — mas o
 * "concluir" pode ser clicado no painel de Atendimento, em outra aba ou por
 * outra pessoa, e nada disso chega à aba que está gravando. De minuto em
 * minuto ela pergunta aqui.
 *
 * Devolve `true` em caso de dúvida (registro não encontrado, erro de rede):
 * parar uma gravação por engano perde consulta; continuar gravando um minuto a
 * mais só gasta um minuto — e o teto de 2 horas fecha o pior caso.
 */
/**
 * A fase do cliente, para a rede da gravação (OC-00086): mudou de fase desde
 * que a gravação começou = a avaliação acabou. `null` quando não dá para ler
 * (a gravação segue — parar por engano cortaria a consulta).
 */
export async function faseDoCliente(clientId: string): Promise<string | null> {
  await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("journey_phase")
    .eq("id", clientId)
    .maybeSingle<{ journey_phase: string }>();
  if (error || !data) return null;
  return data.journey_phase;
}

/**
 * ENCERRAR A AVALIAÇÃO SEM ENVIAR (OC-00085, decisão do dono 27/09/2026).
 *
 * Avaliação e reavaliação não se concluem mais no painel — terminam no cockpit.
 * Esta é a saída de quando ela é INTERROMPIDA (o paciente passou mal, precisou
 * sair): fecha o atendimento, o motivo vai para o histórico do agendamento, e
 * o cliente continua aguardando o envio para terminar depois (0285).
 */
export async function encerrarAvaliacaoSemEnviar(
  appointmentId: string,
  motivo: string
): Promise<ActionResult> {
  await getSessionContext();
  const texto = motivo.trim();
  if (texto.length < 5) {
    return { ok: false, error: "Escreva o motivo (pelo menos 5 letras)." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("encerrar_avaliacao_sem_enviar", {
    p_appointment_id: appointmentId,
    p_motivo: texto,
  });
  if (error) {
    const m = error.message ?? "";
    if (m.includes("NOT_CALLER")) {
      return { ok: false, error: "Só quem chamou o paciente (ou o Admin) pode encerrar esta avaliação." };
    }
    if (m.includes("NAO_ESTA_EM_ATENDIMENTO")) {
      return { ok: false, error: "Esta avaliação não está mais em atendimento." };
    }
    if (m.includes("MOTIVO_OBRIGATORIO")) {
      return { ok: false, error: "Escreva o motivo (pelo menos 5 letras)." };
    }
    console.error("encerrarAvaliacaoSemEnviar:", m);
    return { ok: false, error: "Não foi possível encerrar a avaliação." };
  }
  revalidatePath("/atendimento");
  return { ok: true };
}

export async function atendimentoAindaAberto(appointmentId: string): Promise<boolean> {
  await getSessionContext();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("attendance")
    .eq("id", appointmentId)
    .maybeSingle<{ attendance: string | null }>();
  if (error || !data) return true;
  return data.attendance === "in_service";
}

/**
 * A JORNADA ONLINE DE UM CONSULTOR (0268) — para a TELA oferecer os horários
 * certos, e não só o servidor recusar os errados.
 *
 * Sem isto a tela continuaria montando a lista de horários com a agenda da
 * unidade: o sábado do consultor nunca apareceria para escolher, e o servidor
 * aceitaria um horário que a tela não oferece. Régua da tela e régua do
 * servidor têm de ser a MESMA — quando divergem, quem usa aprende a não
 * confiar em nenhuma das duas.
 */
export async function getJornadaOnline(
  providerUserId: string | null
): Promise<OnlineAgendaSettings> {
  await getSessionContext();
  const supabase = await createClient();
  const { data } = await supabase
    .from("online_agenda_settings")
    .select("user_id, open_time, close_time, weekdays")
    .returns<OnlineAgendaRow[]>();
  return resolveOnlineAgenda(data ?? [], providerUserId);
}
