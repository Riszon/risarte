"use client";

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
import { decidirDispensa, desfazerDispensa, pedirDispensa } from "./actions";

/**
 * "NÃO SE APLICA" — nunca é ausência: é um pedido com motivo, que só vale
 * depois de aprovado pela franqueadora (plano, seção 3.3).
 */
export function DialogoDeMotivo({
  titulo,
  descricao,
  rotulo,
  minimo,
  confirmar,
  sucesso,
  variante = "default",
  aoConfirmar,
  children,
}: {
  titulo: string;
  descricao: string;
  rotulo: string;
  minimo: number;
  confirmar: string;
  /** O que aparece quando deu certo — diz o que aconteceu, nunca só "Feito". */
  sucesso: string;
  variante?: "default" | "destructive" | "outline";
  aoConfirmar: (motivo: string) => Promise<{ ok: boolean; error?: string }>;
  children: (abrir: () => void) => React.ReactNode;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [pendente, iniciar] = useTransition();

  function enviar() {
    if (motivo.trim().length < minimo) return void toast.error("Escreva o motivo.");
    iniciar(async () => {
      const r = await aoConfirmar(motivo.trim());
      if (!r.ok) return void toast.error(r.error ?? "Não foi possível.");
      toast.success(sucesso);
      setMotivo("");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      {children(() => setAberto(true))}
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            <DialogDescription>{descricao}</DialogDescription>
          </DialogHeader>
          <label className="grid gap-1.5 text-sm">
            {rotulo}
            <textarea
              className="min-h-24 rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </label>
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button variant={variante} disabled={pendente} onClick={enviar}>
              {pendente ? "Salvando…" : confirmar}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PedirDispensa({ clinicId, typeId, nomeDoTipo }: { clinicId: string; typeId: string; nomeDoTipo: string }) {
  return (
    <DialogoDeMotivo
      titulo={`Não se aplica: ${nomeDoTipo}`}
      descricao="Explique por que este documento não vale para a unidade. A franqueadora aprova ou recusa; até lá ele continua pendente."
      rotulo="Motivo (mínimo 10 letras)"
      minimo={10}
      confirmar="Pedir"
      sucesso="Pedido enviado: a franqueadora aprova ou recusa."
      aoConfirmar={(m) => pedirDispensa(clinicId, typeId, m)}
    >
      {(abrir) => (
        <Button size="xs" variant="ghost" onClick={abrir}>
          Não se aplica
        </Button>
      )}
    </DialogoDeMotivo>
  );
}

export function DecidirDispensa({ waiverId }: { waiverId: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        size="xs"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await decidirDispensa(waiverId, true, "");
            if (!r.ok) return void toast.error(r.error);
            toast.success("Aprovado: o documento deixa de ser exigido.");
            router.refresh();
          })
        }
      >
        Aprovar
      </Button>
      <DialogoDeMotivo
        titulo="Recusar o pedido"
        descricao="O documento continua exigido. A unidade vê o motivo na linha do tempo."
        rotulo="Motivo"
        minimo={5}
        confirmar="Recusar"
        sucesso="Pedido recusado: o documento continua exigido."
        variante="destructive"
        aoConfirmar={(m) => decidirDispensa(waiverId, false, m)}
      >
        {(abrir) => (
          <Button size="xs" variant="outline" disabled={pendente} onClick={abrir}>
            Recusar
          </Button>
        )}
      </DialogoDeMotivo>
    </div>
  );
}

export function DesfazerDispensa({ waiverId }: { waiverId: string }) {
  return (
    <DialogoDeMotivo
      titulo="Voltar a exigir o documento"
      descricao="A dispensa é desfeita e o documento volta ao checklist como pendente."
      rotulo="Motivo"
      minimo={5}
      confirmar="Desfazer"
      sucesso="Dispensa desfeita: o documento volta a ser exigido."
      aoConfirmar={(m) => desfazerDispensa(waiverId, m)}
    >
      {(abrir) => (
        <Button size="xs" variant="ghost" onClick={abrir}>
          Voltar a exigir
        </Button>
      )}
    </DialogoDeMotivo>
  );
}
