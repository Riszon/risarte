"use client";

import { SeloEmAtraso } from "@/components/selo-em-atraso";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShoppingCart, Users } from "lucide-react";
import { CaixaVendaDireta, type AlvoDoCaixa } from "@/components/venda-direta/caixa";
import { CancelarAgendamentoDialog, type AlvoDoCancelamento } from "./cancelar-agendamento-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  APPOINTMENT_STATUSES,
  situacoesParaMudar,
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_TYPE_LABELS,
  CANCEL_ORIGIN_LABELS,
  type AppointmentStatus,
  type CancelOrigin,
} from "@/lib/appointments";
import { PILLAR_LABELS, displayedPillar } from "@/lib/journey";
import { PhaseBadge } from "@/components/phase-badge";
import { cn } from "@/lib/utils";
import {
  getAppointmentParticipants,
  getAppointmentSessionOptions,
  updateAppointmentStatus,
  type PendingSession,
  quemDesmarcou,
  type QuemDesmarcou,
} from "./actions";
import { STATUS_DOT, type AgendaAppointment } from "./week-grid";
import { BRAZIL_TIME_ZONE } from "@/lib/dates";

// Cada situação com sua cor (borda + texto), consistente com os blocos da agenda.
const STATUS_BTN: Record<AppointmentStatus, string> = {
  scheduled: "border-sky-300 text-sky-700 hover:bg-sky-50",
  confirmed: "border-emerald-300 text-emerald-700 hover:bg-emerald-50",
  completed: "border-zinc-300 text-zinc-700 hover:bg-zinc-100",
  cancelled: "border-red-300 text-red-700 hover:bg-red-50",
  no_show: "border-orange-300 text-orange-700 hover:bg-orange-50",
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

/**
 * Read-only details of an appointment (GR2): opened from a card's info icon,
 * so the user can see everything without entering edit mode.
 */
export function AppointmentInfoDialog({
  appointment,
  trigger,
  canManage = false,
}: {
  appointment: AgendaAppointment;
  trigger: React.ReactElement<Record<string, unknown>>;
  /** H2.11: Recepção/Gerente/Admin podem alterar a situação por aqui. */
  canManage?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // H1.5/H2.12: sessões do tratamento vinculadas — carregadas ao abrir.
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<PendingSession[] | null>(null);
  // H4.7: profissionais adicionais (atendimento conjunto).
  const [participants, setParticipants] = useState<
    { userId: string; name: string }[] | null
  >(null);
  // VD3 (plano §2, a 2ª porta): o caixa da venda direta a partir da Agenda.
  const [vender, setVender] = useState<AlvoDoCaixa | null>(null);
  // AP227: cancelar pergunta quem desmarcou.
  const [cancelando, setCancelando] = useState<AlvoDoCancelamento | null>(null);
  const [desmarcou, setDesmarcou] = useState<QuemDesmarcou | null>(null);
  const podeVender =
    canManage &&
    !!appointment.clients &&
    appointment.type !== "commercial_presentation" &&
    appointment.status !== "cancelled" &&
    appointment.status !== "no_show";

  function changeStatus(status: AppointmentStatus) {
    if (status === "cancelled") {
      setOpen(false);
      setCancelando({ appointmentId: appointment.id, clientName: appointment.clients?.full_name ?? null });
      return;
    }
    startTransition(async () => {
      const result = await updateAppointmentStatus(appointment.id, status);
      if (result.ok) {
        toast.success(
          `Situação alterada para "${APPOINTMENT_STATUS_LABELS[status]}".`
        );
        setOpen(false);
        router.refresh();
      } else {
        toast.error(result.error ?? "Algo deu errado.");
      }
    });
  }
  useEffect(() => {
    if (!open || sessions !== null) return;
    let cancelled = false;
    getAppointmentSessionOptions(appointment.id).then((r) => {
      if (!cancelled) setSessions(r.linked);
    });
    getAppointmentParticipants(appointment.id).then((r) => {
      if (!cancelled) setParticipants(r);
    });
    return () => {
      cancelled = true;
    };
  }, [open, sessions, appointment.id]);
  // AP227: quem desmarcou, num efeito PRÓPRIO. No efeito de cima a resposta se
  // perdia: quando as sessões chegam, ele roda de novo e descarta o que ainda
  // estava a caminho (visto na tela do treino em 16/12/2026).
  useEffect(() => {
    if (!open || appointment.status !== "cancelled") return;
    let vivo = true;
    quemDesmarcou(appointment.id)
      .then((r) => {
        if (vivo) setDesmarcou(r);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [open, appointment.id, appointment.status]);

  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
      hour: "2-digit",
      minute: "2-digit",
    });
  const date = new Date(appointment.starts_at).toLocaleDateString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const local = appointment.is_online
    ? "ONLINE"
    : (appointment.room_name ?? "—");
  // I2b: usa os nomes que a agenda já trouxe enquanto o carregamento do
  // pop-up não volta (e mesmo se ele falhar) — o selo de atendimento
  // conjunto nunca depende de uma segunda consulta.
  const jointNames =
    participants && participants.length > 0
      ? participants.map((p) => p.name)
      : (appointment.participantNames ?? []);
  const pillar = appointment.clients
    ? displayedPillar(
        appointment.clients.journey_phase,
        appointment.clients.methodology_pillar
      )
    : null;

  return (
    <>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {appointment.clients?.full_name ?? "Agendamento"} <SeloEmAtraso dias={appointment.clientOverdueDays} className="ml-1 align-middle" />
          </DialogTitle>
        </DialogHeader>
        <div className="text-sm">
          <Row label="Data" value={<span className="capitalize">{date}</span>} />
          <Row
            label="Horário"
            value={`${time(appointment.starts_at)} – ${time(appointment.ends_at)}`}
          />
          <Row label="Tipo" value={APPOINTMENT_TYPE_LABELS[appointment.type]} />
          <Row label="Local" value={local} />
          <Row
            label={
              jointNames.length > 0 ? "Responsável principal" : "Profissional"
            }
            value={appointment.provider?.full_name ?? "—"}
          />
          {jointNames.length > 0 && (
            <Row
              label="Atendimento conjunto"
              value={
                <span className="flex items-center justify-end gap-1 text-right font-medium text-amber-700">
                  <Users className="size-3.5 shrink-0" />
                  {jointNames.join(", ")}
                </span>
              }
            />
          )}
          <Row
            label="Situação"
            value={
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    STATUS_DOT[appointment.status]
                  )}
                />
                {APPOINTMENT_STATUS_LABELS[appointment.status]}
              </span>
            }
          />
          {desmarcou && (
            <Row
              label="Quem desmarcou"
              value={
                <span className="text-right">
                  {CANCEL_ORIGIN_LABELS[desmarcou.origem as CancelOrigin] ?? desmarcou.origem}
                  {desmarcou.motivo && (
                    <span className="block text-xs text-muted-foreground">{desmarcou.motivo}</span>
                  )}
                  {(desmarcou.quem || desmarcou.quando) && (
                    <span className="block text-xs text-muted-foreground">
                      {[
                        desmarcou.quem ? `por ${desmarcou.quem}` : null,
                        desmarcou.quando
                          ? new Date(desmarcou.quando).toLocaleString("pt-BR", {
                              timeZone: BRAZIL_TIME_ZONE,
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </span>
              }
            />
          )}
          {appointment.clients && (
            <Row
              label="Fase / Pilar"
              value={
                <span className="inline-flex flex-wrap items-center justify-end gap-1">
                  <PhaseBadge phase={appointment.clients.journey_phase} />
                  {pillar && (
                    <span className="text-muted-foreground">
                      · {PILLAR_LABELS[pillar]}
                    </span>
                  )}
                </span>
              }
            />
          )}
          {appointment.needs_reschedule && (
            <p className="mt-1 rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
              Precisa ser remarcado (agenda fechada no período).
            </p>
          )}
          {sessions !== null && sessions.length > 0 && (
            <div className="mt-2 border-t pt-2">
              <p className="text-xs text-muted-foreground">
                Sessões do tratamento neste agendamento
              </p>
              <ul className="mt-1 space-y-0.5">
                {sessions.map((s) => (
                  <li key={s.id} className="text-sm">
                    {s.label}
                    {s.minutes ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {s.minutes} min
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {appointment.notes && (
            <div className="mt-2 border-t pt-2">
              <p className="text-xs text-muted-foreground">Observações</p>
              <p className="text-sm">{appointment.notes}</p>
            </div>
          )}
          {podeVender && appointment.clients && (
            <div className="mt-2 border-t pt-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-gold-tinta"
                onClick={() => {
                  // O caixa abre por cima da agenda, já com este atendimento.
                  setOpen(false);
                  setVender({
                    clientId: appointment.clients!.id,
                    clientName: appointment.clients!.full_name,
                    appointmentId: appointment.id,
                  });
                }}
              >
                <ShoppingCart className="size-3.5" />
                Vender (venda direta)
              </Button>
            </div>
          )}
          {canManage && (
            <div className="mt-2 border-t pt-2">
              <p className="mb-1 text-xs text-muted-foreground">
                Alterar situação (ex.: cancelar, faltou)
              </p>
              <div className="flex flex-wrap gap-1">
                {situacoesParaMudar(appointment.status, appointment.starts_at).map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant="outline"
                    className={cn("h-7 gap-1.5 px-2 text-xs", STATUS_BTN[st])}
                    disabled={isPending}
                    onClick={() => changeStatus(st)}
                  >
                    <span
                      className={cn("size-2 rounded-full", STATUS_DOT[st])}
                    />
                    {APPOINTMENT_STATUS_LABELS[st]}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
    <CaixaVendaDireta alvo={vender} onClose={() => setVender(null)} />
    <CancelarAgendamentoDialog alvo={cancelando} onClose={() => setCancelando(null)} />
    </>
  );
}
