"use client";

// VD3-4 (0424, decisão A4): ao CHAMAR um atendimento presencial sem sala (o
// encaixe do caixa, ou um agendamento antigo sem sala), quem atende escolhe a
// sala — obrigatório, numa unidade com salas cadastradas. A sala com alguém em
// atendimento agora não serve.
//
// AP225 (OC-00055, dono 16/12/2026): a MESMA janela serve para chamar em OUTRA
// sala — quando a marcada está ocupada (o atendimento anterior atrasou) ou em
// manutenção. A sala reservada por outro agendamento no mesmo horário também
// não serve: o banco recusa (ROOM_TIME_CONFLICT, AP103).

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  chamarComSala,
  salasParaChamar,
  type SalaParaChamar,
  type SituacaoDaSala,
} from "../agenda/actions";

/** Por que a janela abriu: sem sala marcada, a marcada ocupada, ou troca pedida. */
export type MotivoDaSala = "sem_sala" | "ocupada" | "trocar";

export type ChamarSemSala = {
  appointmentId: string;
  clientName: string;
  depois: () => void;
  motivo?: MotivoDaSala;
};

const DESCRICAO: Record<MotivoDaSala, (nome: string) => string> = {
  sem_sala: (nome) => `${nome} não tem sala marcada. Escolha a sala para chamar.`,
  ocupada: (nome) =>
    `A sala marcada para ${nome} está ocupada por um atendimento que ainda não terminou. Escolha outra sala para chamar agora.`,
  trocar: (nome) => `Escolha a sala em que ${nome} vai ser atendido(a) agora.`,
};

const ROTULO_DA_SITUACAO: Record<SituacaoDaSala, string | null> = {
  livre: null,
  em_atendimento: "em atendimento",
  reservada: "reservada neste horário",
};

export function SalaAoChamarDialog({
  alvo,
  onClose,
}: {
  alvo: ChamarSemSala | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!alvo} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {alvo && <Conteudo key={alvo.appointmentId} alvo={alvo} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Conteudo({ alvo, onClose }: { alvo: ChamarSemSala; onClose: () => void }) {
  const [salas, setSalas] = useState<SalaParaChamar[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let vivo = true;
    salasParaChamar(alvo.appointmentId)
      .then((r) => {
        if (!vivo) return;
        if (r.ok) setSalas(r.salas);
        else setErro(r.error);
      })
      .catch(() => vivo && setErro("Não foi possível ler as salas."));
    return () => {
      vivo = false;
    };
  }, [alvo.appointmentId]);

  function escolher(roomId: string) {
    startTransition(async () => {
      const r = await chamarComSala(alvo.appointmentId, roomId);
      if (!r.ok) {
        toast.error(r.error ?? "Não foi possível chamar.");
        return;
      }
      toast.success(`${alvo.clientName} chamado(a).`);
      onClose();
      alvo.depois();
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Em qual sala?</DialogTitle>
        <DialogDescription>{DESCRICAO[alvo.motivo ?? "sem_sala"](alvo.clientName)}</DialogDescription>
      </DialogHeader>
      {erro ? (
        <p className="text-sm text-rose-700">{erro}</p>
      ) : !salas ? (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Lendo as salas…
        </p>
      ) : salas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Esta unidade não tem salas ativas cadastradas.</p>
      ) : (
        <div className="grid gap-1.5">
          {salas.map((s) => {
            const rotulo = ROTULO_DA_SITUACAO[s.situacao];
            const livre = s.situacao === "livre";
            return (
              <Button
                key={s.id}
                variant={livre ? "default" : "outline"}
                className="h-10 justify-between"
                disabled={isPending || !livre}
                onClick={() => escolher(s.id)}
              >
                <span>
                  {s.name}
                  {s.atual && <span className="ml-1.5 text-xs opacity-80">(marcada)</span>}
                </span>
                {rotulo && <span className="text-xs">{rotulo}</span>}
              </Button>
            );
          })}
          {!salas.some((s) => s.situacao === "livre") && (
            <p className="text-xs text-muted-foreground">
              Nenhuma sala livre agora. Aguarde uma sala terminar o atendimento.
            </p>
          )}
        </div>
      )}
    </>
  );
}
