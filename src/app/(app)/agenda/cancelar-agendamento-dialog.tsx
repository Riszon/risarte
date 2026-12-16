"use client";

// AP227 (OC-00053, decisão do dono 16/12/2026): ao cancelar um agendamento,
// dizer QUEM desmarcou — paciente, clínica ou comercial (obrigatório) — e, se
// quiser, o motivo. É a mesma janela na Agenda (dia, semana, sala, detalhe) e
// no Atendimento. O banco recusa o cancelamento sem a origem (0447).

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  CANCEL_NOTE_MAX,
  CANCEL_ORIGINS,
  CANCEL_ORIGIN_LABELS,
  type CancelOrigin,
} from "@/lib/appointments";
import { updateAppointmentStatus } from "./actions";

export type AlvoDoCancelamento = {
  appointmentId: string;
  clientName: string | null;
};

export function CancelarAgendamentoDialog({
  alvo,
  onClose,
  onDone,
}: {
  alvo: AlvoDoCancelamento | null;
  onClose: () => void;
  /** Depois de cancelar (o padrão é recarregar a tela). */
  onDone?: () => void;
}) {
  return (
    <Dialog open={!!alvo} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        {alvo && (
          <Conteudo key={alvo.appointmentId} alvo={alvo} onClose={onClose} onDone={onDone} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Conteudo({
  alvo,
  onClose,
  onDone,
}: {
  alvo: AlvoDoCancelamento;
  onClose: () => void;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [origem, setOrigem] = useState<CancelOrigin | null>(null);
  const [motivo, setMotivo] = useState("");
  const [isPending, startTransition] = useTransition();

  function cancelar() {
    if (!origem) return;
    startTransition(async () => {
      const r = await updateAppointmentStatus(alvo.appointmentId, "cancelled", { origem, motivo });
      if (!r.ok) {
        toast.error(r.error ?? "Não foi possível cancelar.");
        return;
      }
      toast.success(
        alvo.clientName ? `${alvo.clientName}: agendamento cancelado.` : "Agendamento cancelado."
      );
      onClose();
      if (onDone) onDone();
      else router.refresh();
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Cancelar agendamento</DialogTitle>
        <DialogDescription>
          {alvo.clientName ? `${alvo.clientName}. ` : ""}Quem desmarcou?
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Quem desmarcou">
          {CANCEL_ORIGINS.map((o) => (
            <Button
              key={o}
              type="button"
              role="radio"
              aria-checked={origem === o}
              variant={origem === o ? "default" : "outline"}
              className={cn("h-10")}
              disabled={isPending}
              onClick={() => setOrigem(o)}
            >
              {CANCEL_ORIGIN_LABELS[o]}
            </Button>
          ))}
        </div>
        <div className="space-y-1">
          <Label htmlFor="cancel-note">Motivo (opcional)</Label>
          <textarea
            id="cancel-note"
            rows={3}
            maxLength={CANCEL_NOTE_MAX}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex.: o paciente viajou; o dentista teve um imprevisto."
            className="w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" disabled={isPending} onClick={onClose}>
          Voltar
        </Button>
        <Button variant="destructive" disabled={isPending || !origem} onClick={cancelar}>
          {isPending ? "Cancelando…" : "Cancelar agendamento"}
        </Button>
      </DialogFooter>
    </>
  );
}
