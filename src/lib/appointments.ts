import type { UserRole } from "@/lib/roles";
import type { JourneyPhase } from "@/lib/journey";

// Must stay in sync with the `appointment_type` / `appointment_status`
// enums in the database.
export const APPOINTMENT_TYPES = [
  "evaluation",
  "commercial_presentation",
  "treatment_start",
  "treatment_session",
  "reevaluation",
  "return_visit",
  "urgency",
  "emergency",
  "revision",
  "redo",
  // AP176 (0425): o único tipo que vira manutenção do caso ortodôntico.
  "ortho_maintenance",
] as const;

export type AppointmentType = (typeof APPOINTMENT_TYPES)[number];

export const APPOINTMENT_TYPE_LABELS: Record<AppointmentType, string> = {
  evaluation: "Avaliação",
  commercial_presentation: "Apresentação Comercial",
  treatment_start: "Início de Tratamento",
  treatment_session: "Sessão de Tratamento",
  reevaluation: "Reavaliação",
  return_visit: "Retorno",
  urgency: "Urgência",
  emergency: "Emergência",
  revision: "Revisão",
  redo: "Refação",
  ortho_maintenance: "Manutenção ortodôntica",
};

export const APPOINTMENT_STATUSES = [
  "scheduled",
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/**
 * AP183 (item 5, decisão do dono 18/11/2026): "Faltou" só depois do horário de
 * início — antes dele o paciente ainda pode chegar. Vale para a agenda inteira;
 * o servidor confere de novo (`updateAppointmentStatus`).
 */
export function podeMarcarFaltou(startsAt: string, agoraMs: number = Date.now()): boolean {
  const inicio = Date.parse(startsAt);
  return Number.isFinite(inicio) && inicio <= agoraMs;
}

/** As situações oferecidas para mudar um agendamento (sem a atual; "Faltou" só depois do início). */
export function situacoesParaMudar(
  atual: AppointmentStatus,
  startsAt: string,
  agoraMs: number = Date.now()
): AppointmentStatus[] {
  return APPOINTMENT_STATUSES.filter(
    (st) => st !== atual && (st !== "no_show" || podeMarcarFaltou(startsAt, agoraMs))
  );
}

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: "Agendado",
  confirmed: "Confirmado",
  completed: "Realizado",
  cancelled: "Cancelado",
  no_show: "Faltou",
};

/**
 * AP227 (OC-00053, decisão do dono 16/12/2026): quem desmarcou. Obrigatório
 * ao cancelar (o banco recusa sem: CANCEL_ORIGIN_REQUIRED, 0447); o motivo é
 * opcional. Os valores são os do `check` de `appointments.cancel_origin`.
 */
export const CANCEL_ORIGINS = ["paciente", "clinica", "comercial"] as const;
export type CancelOrigin = (typeof CANCEL_ORIGINS)[number];

export const CANCEL_ORIGIN_LABELS: Record<CancelOrigin, string> = {
  paciente: "Paciente",
  clinica: "Clínica",
  comercial: "Comercial",
};

export const CANCEL_NOTE_MAX = 500;

export type Cancelamento = { origem: CancelOrigin; motivo?: string | null };

/** Confere o cancelamento antes de gravar: a origem é obrigatória; o motivo, curto. */
export function conferirCancelamento(
  c: { origem?: string | null; motivo?: string | null } | null | undefined
): { ok: true; origem: CancelOrigin; motivo: string | null } | { ok: false; error: string } {
  const origem = c?.origem ?? null;
  if (!origem || !(CANCEL_ORIGINS as readonly string[]).includes(origem)) {
    return { ok: false, error: "Diga quem desmarcou: paciente, clínica ou comercial." };
  }
  const motivo = (c?.motivo ?? "").trim();
  if (motivo.length > CANCEL_NOTE_MAX) {
    return { ok: false, error: `O motivo pode ter até ${CANCEL_NOTE_MAX} caracteres.` };
  }
  return { ok: true, origem: origem as CancelOrigin, motivo: motivo || null };
}

/**
 * AP227: os cancelamentos contados por quem desmarcou. Os cancelados antes da
 * 0447 (ou pelo sistema, como a transferência) não têm origem: "sem registro".
 */
export function contarPorQuemDesmarcou(
  linhas: { cancel_origin: string | null }[]
): Record<CancelOrigin | "sem_registro", number> {
  const total: Record<CancelOrigin | "sem_registro", number> = {
    paciente: 0,
    clinica: 0,
    comercial: 0,
    sem_registro: 0,
  };
  for (const l of linhas) {
    const o = l.cancel_origin;
    if (o && (CANCEL_ORIGINS as readonly string[]).includes(o)) total[o as CancelOrigin] += 1;
    else total.sem_registro += 1;
  }
  return total;
}

/** Which roles may be the assigned professional for each appointment type. */
export const TYPE_PROVIDER_ROLES: Record<AppointmentType, UserRole[]> = {
  evaluation: ["clinical_coordinator"],
  commercial_presentation: ["commercial_consultant"],
  treatment_start: ["dentist"],
  treatment_session: ["dentist"],
  reevaluation: ["clinical_coordinator"],
  return_visit: ["clinical_coordinator", "dentist"],
  urgency: ["clinical_coordinator", "dentist"],
  emergency: ["clinical_coordinator", "dentist"],
  // Revisão/refação do controle de qualidade — feita por dentista.
  revision: ["dentist"],
  redo: ["dentist"],
  // AP176: como o retorno (decisão do dono, 17/11/2026).
  ortho_maintenance: ["clinical_coordinator", "dentist"],
};

/**
 * AP56 — as funções de UMA pessoa atendem aquele tipo de compromisso?
 *
 * A janela de agendamento só oferece quem pode (`TYPE_PROVIDER_ROLES`), mas
 * um pedido montado à mão mandava qualquer pessoa como profissional do horário
 * — e o profissional do horário registra chegada e chama o paciente. O
 * servidor pergunta aqui antes de gravar.
 */
export function funcoesAtendemOTipo(
  type: AppointmentType,
  roles: readonly UserRole[]
): boolean {
  const permitidas = TYPE_PROVIDER_ROLES[type];
  return roles.some((r) => permitidas.includes(r));
}

export type StaffOption = {
  userId: string;
  name: string;
  roles: UserRole[];
};

// Waiting-room attendance flow. Must match the `attendance_status` enum.
export const ATTENDANCE_STATUSES = [
  "waiting",
  "in_service",
  "done",
  "gave_up",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  waiting: "Em espera",
  in_service: "Em atendimento",
  done: "Atendimento concluído",
  gave_up: "Desistiu da espera",
};

/**
 * Scheduling follows the journey: the appointment type is derived from the
 * client's current phase (owner rule: first time = Avaliação; a returning
 * client = Reavaliação; never rewrite past appointments).
 */
export const PHASE_APPOINTMENT_TYPE: Record<JourneyPhase, AppointmentType> = {
  acquisition: "evaluation",
  clinical_conversion: "evaluation",
  planning_center: "commercial_presentation",
  commercial_conversion: "commercial_presentation",
  treatment_start: "treatment_start",
  reevaluation: "reevaluation",
  follow_up: "return_visit",
};

/** Exceptional types that may always be chosen, regardless of the phase. */
export const EXCEPTIONAL_TYPES: AppointmentType[] = [
  "return_visit",
  "urgency",
  "emergency",
  // Revisão/refação de procedimentos reprovados/em revisão no controle de qualidade.
  "revision",
  "redo",
];

/** Options offered in the scheduling dialog for a client in a given phase. */
export function appointmentTypeOptions(
  phase: JourneyPhase | null,
  /** AP176: o cliente tem caso ortodôntico em tratamento ou em acompanhamento. */
  opts: { orthoOpen?: boolean } = {}
): AppointmentType[] {
  if (!phase) return [...APPOINTMENT_TYPES];
  const options = optionsForPhase(phase);
  // AP176: a manutenção ortodôntica só aparece para quem tem caso aberto, e
  // logo depois do tipo da fase — é o compromisso mais frequente desse paciente.
  if (opts.orthoOpen) options.splice(1, 0, "ortho_maintenance");
  return options;
}

function optionsForPhase(phase: JourneyPhase): AppointmentType[] {
  const auto = PHASE_APPOINTMENT_TYPE[phase];
  const options = [auto];
  if (phase === "treatment_start") options.push("treatment_session");
  // 0249 — REAVALIAÇÃO NA FASE 7, e é ela que fecha o círculo do resgate.
  //
  // O banco já sabia disto desde o check-in (0018/0032): `Fase 7 + Reavaliação
  // → move para a Fase 6`. A regra existia e a tela nunca ofereceu o tipo, então
  // a recepção só conseguia marcar "Retorno" — o cliente vinha e a jornada não
  // andava.
  //
  // Com o tipo na lista, quem foi dado por perdido no Comercial (e agora é
  // movido para cá) tem caminho de volta: agenda Reavaliação → o check-in leva à
  // Fase 6 → o Coordenador avalia → Planejamento → novo plano → Comercial.
  if (phase === "follow_up") options.push("reevaluation");
  // OC-00170 (recepção, 09/11/2026; decisão do dono, 10/11/2026): no Centro
  // de Planejamento pode faltar algo para montar o plano (foto, raio-X…) e o
  // cliente volta para o Coordenador complementar. O cliente CONTINUA no
  // Planejamento: o check-in da reavaliação só muda a fase a partir da Fase 7
  // (0032), e aqui não muda nada.
  if (phase === "planning_center") options.push("reevaluation");
  // 0418 (C1, decisão do dono, 16/11/2026): com outro tratamento ainda em
  // andamento, a reavaliação do fim de um plano acontece DENTRO da Fase 5. O
  // check-in dela não muda a fase; concluí-la encerra o fechamento do plano.
  if (phase === "treatment_start") options.push("reevaluation");
  for (const t of EXCEPTIONAL_TYPES) {
    if (!options.includes(t)) options.push(t);
  }
  return options;
}

/**
 * OC-00029: o selo "Pendente desde <dia>" do Atendimento marca o agendamento
 * de um dia anterior que AINDA está em aberto (marcado ou confirmado) — a
 * mesma regra do aviso "N pendências de dias anteriores". Depois de concluído
 * (ou de registrada a falta/desistência) ele continua no painel de hoje, na
 * coluna Concluídos, mas já não é pendência: sem selo e sem o card vermelho.
 * Devolve o dia (AAAA-MM-DD) para o selo, ou null.
 */
export function pendenteDesde(
  apptDate: string,
  todayIsoDate: string,
  status: string
): string | null {
  if (apptDate >= todayIsoDate) return null;
  return status === "scheduled" || status === "confirmed" ? apptDate : null;
}
