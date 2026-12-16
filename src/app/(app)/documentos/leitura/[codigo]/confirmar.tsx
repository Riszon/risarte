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
 */
export function ConfirmarLeitura(props: {
  codigo: string;
  revisionId: string;
  precisaLer: boolean;
  jaLeu: boolean;
  temTexto: boolean;
  temArquivo: boolean;
  nomeDoArquivo: string | null;
}) {
  const fim = useRef<HTMLDivElement>(null);
  const [chegouAoFim, setChegouAoFim] = useState(false);
  const [abriuOArquivo, setAbriuOArquivo] = useState(false);
  const [confirmado, setConfirmado] = useState(props.jaLeu);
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
      const r = await confirmarLeitura({ codigo: props.codigo, revisionId: props.revisionId });
      if (!r.ok) return void toast.error(r.error);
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
      {props.precisaLer && !confirmado && (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!liberado || pendente} onClick={confirmar}>
            <CheckCircle2 className="size-4" />
            {pendente ? "Registrando…" : "Li e entendi"}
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
