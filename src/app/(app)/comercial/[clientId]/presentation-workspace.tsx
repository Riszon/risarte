"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Mic, Save, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROTULO_FINALIZAR, SEM_RESUMO, resumoPreenchido } from "@/lib/finalizar-apresentacao";
import { finishPresentation, saveCommercialPresentation } from "./actions";

export type PresentationData = {
  meetLink: string | null;
  recordingUrl: string | null;
  summary: string | null;
  notes: string | null;
};

const inputClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

/**
 * COM2 — mesa de apresentação do Consultor: videochamada, gravação (início ao
 * fim, via gravação do Meet — manual-primeiro: colar o link), RESUMO (vai no
 * contrato do cliente no fechamento) e considerações.
 *
 * OC-00158 (0348): o resumo é OBRIGATÓRIO para registrar o aceite, e entra no
 * contrato pelo campo `{{apresentacao_resumo}}` quando já existe no envio
 * (0349: o contrato pode sair antes dele). Depois do aceite ele pode ser
 * corrigido, não apagado (`saveCommercialPresentation`).
 */
export function PresentationWorkspace({
  clientId,
  data,
  canEdit,
  complementoId = null,
  podeFinalizar = false,
}: {
  clientId: string;
  data: PresentationData | null;
  canEdit: boolean;
  /** AP64 (0357, C1): salva na apresentação PRÓPRIA do plano complementar. */
  complementoId?: string | null;
  /**
   * AP206 (0445): a apresentação está acontecendo agora. Mostra o botão que a
   * finaliza (o cartão vai para "Apresentados" e o atendimento conclui).
   */
  podeFinalizar?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [meetLink, setMeetLink] = useState(data?.meetLink ?? "");
  const [recordingUrl, setRecordingUrl] = useState(data?.recordingUrl ?? "");
  const [summary, setSummary] = useState(data?.summary ?? "");
  const [notes, setNotes] = useState(data?.notes ?? "");

  function save() {
    startTransition(async () => {
      const r = await saveCommercialPresentation(
        clientId,
        {
          meetLink,
          recordingUrl,
          summary,
          notes,
        },
        complementoId
      );
      if (r.ok) {
        toast.success("Apresentação salva.");
        router.refresh();
      } else {
        toast.error(r.error ?? "Algo deu errado.");
      }
    });
  }

  function finalizar() {
    if (!resumoPreenchido(summary)) {
      toast.error(SEM_RESUMO);
      return;
    }
    startTransition(async () => {
      const r = await finishPresentation(clientId, { meetLink, recordingUrl, summary, notes });
      if (r.ok) {
        toast.success("Apresentação finalizada. O atendimento foi concluído.");
        router.refresh();
      } else {
        toast.error(r.error ?? "Algo deu errado.");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-base">
          <Video className="size-4" />
          Apresentação
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Grave a apresentação <strong>do início ao fim</strong> pelo Meet e cole
          o link da gravação aqui. O resumo é <strong>obrigatório</strong> para
          registrar o aceite e entra no contrato que o cliente assina.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-xs text-muted-foreground">
              Link da videochamada (Google Meet)
            </span>
            <div className="flex gap-2">
              <input
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                disabled={!canEdit}
                placeholder="https://meet.google.com/..."
                className={inputClass}
              />
              {meetLink.trim() && (
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={meetLink.trim()}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  Abrir
                </Button>
              )}
            </div>
          </label>
          <label className="block text-sm">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Mic className="size-3" /> Link da gravação (início ao fim)
            </span>
            <div className="flex gap-2">
              <input
                value={recordingUrl}
                onChange={(e) => setRecordingUrl(e.target.value)}
                disabled={!canEdit}
                placeholder="link da gravação do Meet/Drive"
                className={inputClass}
              />
              {recordingUrl.trim() && (
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={recordingUrl.trim()}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  Abrir
                </Button>
              )}
            </div>
          </label>
        </div>

        <label className="block text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Resumo da apresentação <span className="text-amber-700 dark:text-amber-300">(obrigatório — vai no contrato)</span>
          </span>
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            disabled={!canEdit}
            placeholder="O que foi apresentado, o que o cliente entendeu e aceitou, condições combinadas..."
            className="mt-1 min-h-24 w-full rounded-lg border border-input bg-transparent p-2 text-sm"
          />
          {!(data?.summary ?? "").trim() && (
            <span className="mt-1 block text-xs text-amber-700 dark:text-amber-300">
              Ainda não salvo. Sem ele, o aceite do cliente não é registrado e o
              contrato não é enviado.
            </span>
          )}
        </label>

        <label className="block text-sm">
          <span className="text-xs text-muted-foreground">
            Considerações do Consultor sobre a apresentação
          </span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={!canEdit}
            placeholder="Percepções, objeções, próximos passos..."
            className="mt-1 min-h-16 w-full rounded-lg border border-input bg-transparent p-2 text-sm"
          />
        </label>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={podeFinalizar ? "outline" : "default"}
              disabled={isPending}
              onClick={save}
            >
              <Save className="mr-1 size-3.5" />
              {isPending ? "Salvando..." : "Salvar apresentação"}
            </Button>
            {podeFinalizar && (
              <Button size="sm" disabled={isPending} onClick={finalizar}>
                <CheckCircle2 className="mr-1 size-3.5" />
                {ROTULO_FINALIZAR}
              </Button>
            )}
          </div>
        )}
        {canEdit && podeFinalizar && (
          <p className="text-xs text-muted-foreground">
            Terminou de apresentar? Clique em <strong>{ROTULO_FINALIZAR}</strong>: o
            resumo é salvo, o cliente sai de &quot;Em atendimento&quot; e você fica
            livre para o próximo. Não precisa esperar o aceite do cliente.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
