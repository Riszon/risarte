"use client";

// AP226 (OC-00054, decisão do dono 16/12/2026): o sinal de que o arquivo está
// sendo enviado, e o aviso do que foi escolhido e ainda não foi salvo. Vale
// para a avaliação e para todos os lugares que enviam arquivo.

import { useEffect } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { avisoDeNaoEnviados, percentualDoEnvio, textoDoAndamento } from "@/lib/envio-de-arquivos";

export type AndamentoDoEnvio = { atual: number; total: number; nome?: string | null } | null;

/** Barra + "Enviando 2 de 5 · foto.jpg", com o ícone girando. */
export function AndamentoDoEnvioView({ andamento }: { andamento: AndamentoDoEnvio }) {
  if (!andamento) return null;
  const pct = percentualDoEnvio(andamento.atual - 1, andamento.total);
  return (
    <div className="space-y-1" role="status" aria-live="polite">
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Loader2 className="size-4 shrink-0 animate-spin" />
        <span className="min-w-0 truncate">{textoDoAndamento(andamento.atual, andamento.total, andamento.nome)}</span>
      </p>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-all" style={{ width: `${Math.max(pct, 4)}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">Não feche esta tela até terminar.</p>
    </div>
  );
}

/** "Os 3 arquivos escolhidos ainda não foram salvos. Clique em …" */
export function AvisoDeNaoEnviados({ quantidade, botao }: { quantidade: number; botao: string }) {
  const texto = avisoDeNaoEnviados(quantidade, botao);
  if (!texto) return null;
  return (
    <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      {texto}
    </p>
  );
}

/** Conteúdo do botão de enviar: o ícone girando e "Enviando…" enquanto envia. */
export function RotuloDoEnvio({ enviando, children }: { enviando: boolean; children: React.ReactNode }) {
  if (!enviando) return <>{children}</>;
  return (
    <>
      <Loader2 className="mr-1 size-3.5 animate-spin" />
      Enviando…
    </>
  );
}

/**
 * Enquanto houver arquivo escolhido e não salvo (ou um envio em curso), o
 * navegador pergunta antes de fechar ou recarregar a página.
 */
export function useAvisoAoSair(ativo: boolean) {
  useEffect(() => {
    if (!ativo) return;
    const aviso = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [ativo]);
}
