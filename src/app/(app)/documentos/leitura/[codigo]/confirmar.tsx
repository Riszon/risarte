"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { podeConfirmar } from "@/lib/documentos/normativos";
import { abrirAnexoDoNormativo, confirmarLeitura } from "../../normativos/actions";

/**
 * O fim do documento e o "Li e entendi" (decisão 10). O botão só aparece
 * depois de a pessoa chegar ao fim do texto (e abrir o arquivo, quando há):
 * não prova que leu, mas impede confirmar sem abrir.
 *
 * Com a pergunta de verificação (G7, 5006): a pessoa escolhe a resposta.
 * Errou, a tela volta ao começo do documento para reler, e a confirmação
 * fica bloqueada até ela chegar ao fim de novo. A resposta certa não vem
 * para o navegador: quem confere é o banco.
 */
export function ConfirmarLeitura(props: {
  codigo: string;
  revisionId: string;
  precisaLer: boolean;
  jaLeu: boolean;
  temTexto: boolean;
  temArquivo: boolean;
  nomeDoArquivo: string | null;
  pergunta: string | null;
  opcoes: string[] | null;
  tentativas: number;
}) {
  const fim = useRef<HTMLDivElement>(null);
  const [chegouAoFim, setChegouAoFim] = useState(false);
  const [abriuOArquivo, setAbriuOArquivo] = useState(false);
  const [confirmado, setConfirmado] = useState(props.jaLeu);
  const [resposta, setResposta] = useState<number | null>(null);
  const [tentativas, setTentativas] = useState(props.tentativas);
  const [errou, setErrou] = useState(false);
  const temPergunta = !!props.pergunta && (props.opcoes?.length ?? 0) >= 2;
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    const el = fim.current;
    if (!el || chegouAoFim) return;
    const obs = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) setChegouAoFim(true);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [chegouAoFim]);

  const liberado = podeConfirmar({
    precisaLer: props.precisaLer,
    jaLeu: confirmado,
    temTexto: props.temTexto,
    temArquivo: props.temArquivo,
    chegouAoFim,
    abriuOArquivo,
  });

  function abrir() {
    iniciar(async () => {
      const r = await abrirAnexoDoNormativo(props.revisionId);
      if (!r.ok) return void toast.error(r.error);
      setAbriuOArquivo(true);
      window.open(r.url, "_blank", "noopener,noreferrer");
    });
  }

  function confirmar() {
    iniciar(async () => {
      const r = await confirmarLeitura({
        codigo: props.codigo,
        revisionId: props.revisionId,
        resposta: temPergunta ? resposta : null,
      });
      if (!r.ok) return void toast.error(r.error);
      if (r.tentativas != null) setTentativas(r.tentativas);
      if (!r.certa) {
        // Sobe de uma vez ANTES de exigir o fim de novo: com a subida suave,
        // o observador renascia com o fim ainda à vista e liberava a pergunta
        // sem a pessoa reler (achado no teste da 0.522.0 no treino).
        window.scrollTo({ top: 0, behavior: "auto" });
        setErrou(true);
        setResposta(null);
        setChegouAoFim(false);
        toast.error("Resposta errada. Releia o documento e tente de novo.");
        return;
      }
      setErrou(false);
      setConfirmado(true);
      toast.success("Leitura confirmada.");
    });
  }

  return (
    <div className="space-y-3 border-t pt-4">
      {props.temArquivo && (
        <Button size="sm" variant="outline" disabled={pendente} onClick={abrir}>
          <ExternalLink className="size-4" />
          Abrir o arquivo{props.nomeDoArquivo ? ` (${props.nomeDoArquivo})` : ""}
        </Button>
      )}
      <div ref={fim} aria-hidden className="h-px" />
      {props.precisaLer && !confirmado && temPergunta && liberado && (
        <fieldset className="space-y-2 rounded-xl border p-4 text-sm">
          <legend className="px-1 font-medium">Pergunta de verificação</legend>
          {errou && (
            <p className="text-xs text-red-700 dark:text-red-300">
              A resposta anterior não estava certa. Releia o documento e escolha de novo.
            </p>
          )}
          <p>{props.pergunta}</p>
          <ul className="space-y-1.5">
            {(props.opcoes ?? []).map((o, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="radio"
                    name={`resposta-${props.revisionId}`}
                    checked={resposta === i + 1}
                    onChange={() => setResposta(i + 1)}
                    className="mt-1"
                  />
                  <span>{o}</span>
                </label>
              </li>
            ))}
          </ul>
          {tentativas > 0 && (
            <p className="text-xs text-muted-foreground">
              {tentativas === 1 ? "1 tentativa registrada." : `${tentativas} tentativas registradas.`}
            </p>
          )}
        </fieldset>
      )}
      {props.precisaLer && !confirmado && (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!liberado || pendente || (temPergunta && !resposta)} onClick={confirmar}>
            <CheckCircle2 className="size-4" />
            {pendente ? "Registrando…" : temPergunta ? "Responder e confirmar" : "Li e entendi"}
          </Button>
          {!liberado && (
            <span className="text-xs text-muted-foreground">
              {props.temArquivo && !abriuOArquivo
                ? "Abra o arquivo para liberar a confirmação."
                : "Role até o fim do texto para liberar a confirmação."}
            </span>
          )}
        </div>
      )}
      {props.precisaLer && confirmado && (
        <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-4" />
          Leitura confirmada.
        </p>
      )}
    </div>
  );
}
