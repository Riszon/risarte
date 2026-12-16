"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { acoesDoNormativo } from "@/lib/documentos/normativos";
import {
  aprovarNormativo,
  descartarRascunho,
  enviarNormativo,
  novaRevisao,
  retirarNormativo,
  revisadoSemMudancas,
  revisarNormativo,
} from "../actions";

type Acoes = ReturnType<typeof acoesDoNormativo>;

/**
 * O caminho da aprovação (G2): rascunho → (revisor, opcional) → aprovação →
 * publicado. Quem escreveu ou editou não aprova. Os botões mostram só o que
 * quem está olhando pode fazer; o banco confere tudo de novo.
 */
export function Fluxo(props: {
  codigo: string;
  normId: string;
  revisionId: string | null;
  acoes: Acoes;
  revisores: { id: string; full_name: string }[];
  revisorAtual: string | null;
}) {
  const router = useRouter();
  const [revisor, setRevisor] = useState("");
  const [nota, setNota] = useState("");
  const [motivo, setMotivo] = useState("");
  const [retirando, setRetirando] = useState(false);
  const [pendente, iniciar] = useTransition();
  const a = props.acoes;

  function rodar(fn: () => Promise<{ ok: boolean; error?: string }>, sucesso: string) {
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error ?? "Não foi possível.");
      toast.success(sucesso);
      setNota("");
      router.refresh();
    });
  }

  const rev = props.revisionId;

  return (
    <div className="space-y-4 border-t pt-4">
      {a.enviar && rev && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-xs text-muted-foreground">Revisor (opcional)</span>
            <select className="h-9 rounded-md border bg-transparent px-2 text-sm" value={revisor} onChange={(e) => setRevisor(e.target.value)}>
              <option value="">Sem revisor: direto para a aprovação</option>
              {props.revisores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </label>
          <Button
            disabled={pendente}
            onClick={() =>
              rodar(
                () => enviarNormativo({ codigo: props.codigo, revisionId: rev, revisorId: revisor || null }),
                revisor ? "Enviado para revisão." : "Enviado para aprovação.",
              )
            }
          >
            {revisor ? "Enviar para revisão" : "Enviar para aprovação"}
          </Button>
          <span className="text-xs text-muted-foreground">Salve o rascunho antes de enviar.</span>
        </div>
      )}

      {(a.revisar || a.aprovar) && rev && (
        <div className="space-y-2">
          {a.revisar && props.revisorAtual && <p className="text-sm">Você foi escolhido como revisor.</p>}
          <Input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Observação (obrigatória para devolver)" maxLength={1000} />
          <div className="flex flex-wrap gap-2">
            {a.revisar ? (
              <Button
                disabled={pendente}
                onClick={() => rodar(() => revisarNormativo({ codigo: props.codigo, revisionId: rev, aprovado: true, nota }), "Enviado para aprovação.")}
              >
                Revisado: seguir para aprovação
              </Button>
            ) : (
              <Button
                disabled={pendente}
                onClick={() => {
                  if (!window.confirm("Aprovar e publicar? O público recebe o aviso para ler agora.")) return;
                  rodar(() => aprovarNormativo({ codigo: props.codigo, revisionId: rev, aprovado: true, nota }), "Aprovado e publicado.");
                }}
              >
                Aprovar e publicar
              </Button>
            )}
            <Button
              variant="outline"
              disabled={pendente}
              onClick={() =>
                rodar(
                  () =>
                    a.revisar
                      ? revisarNormativo({ codigo: props.codigo, revisionId: rev, aprovado: false, nota })
                      : aprovarNormativo({ codigo: props.codigo, revisionId: rev, aprovado: false, nota }),
                  "Devolvido para ajuste.",
                )
              }
            >
              Devolver para ajuste
            </Button>
          </div>
        </div>
      )}

      {a.autorNaoAprova && (
        <p className="text-sm text-muted-foreground">
          Esperando aprovação. Você escreveu ou editou esta revisão: outra pessoa com a permissão de aprovar precisa aprovar.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {a.novaRevisao && (
          <Button variant="secondary" disabled={pendente} onClick={() => rodar(() => novaRevisao({ codigo: props.codigo, normId: props.normId }), "Revisão nova aberta.")}>
            Abrir revisão nova
          </Button>
        )}
        {a.revisadoSemMudancas && (
          <Button
            variant="outline"
            disabled={pendente}
            onClick={() => {
              if (!window.confirm("Registrar que o documento foi revisado e nada mudou? A data da próxima revisão recomeça; ninguém precisa ler de novo.")) return;
              rodar(() => revisadoSemMudancas({ codigo: props.codigo, normId: props.normId, nota }), "Revisão registrada.");
            }}
          >
            Revisado, sem mudanças
          </Button>
        )}
        {a.descartar && rev && (
          <Button
            variant="ghost"
            disabled={pendente}
            onClick={() => {
              if (!window.confirm("Descartar este rascunho? A revisão publicada continua valendo.")) return;
              rodar(() => descartarRascunho({ codigo: props.codigo, revisionId: rev }), "Rascunho descartado.");
            }}
          >
            Descartar o rascunho
          </Button>
        )}
        {a.retirar && !retirando && (
          <Button variant="ghost" disabled={pendente} onClick={() => setRetirando(true)}>
            Retirar (obsoleto)
          </Button>
        )}
      </div>

      {retirando && (
        <div className="space-y-2 rounded-lg border p-3">
          <p className="text-sm">
            Retirar tira o documento da biblioteca e da lista &ldquo;Para ler&rdquo;. O histórico fica. Não dá para desfazer.
          </p>
          <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (pelo menos 10 letras)" maxLength={500} />
          <div className="flex gap-2">
            <Button
              variant="destructive"
              disabled={pendente}
              onClick={() => rodar(() => retirarNormativo({ codigo: props.codigo, normId: props.normId, motivo }), "Documento retirado.")}
            >
              Retirar
            </Button>
            <Button variant="ghost" onClick={() => setRetirando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
