import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/**
 * O cartão de uma ferramenta dentro de uma área do cockpit: título, uma linha
 * de contexto e o miolo.
 *
 * ⚠️ Fica FORA de arquivo "use client" de propósito: recebe o componente do
 * ícone, e função não atravessa a fronteira servidor → navegador (a lição de
 * 08/09/2026, quando a barra de cima derrubou todas as telas).
 */
export function Ferramenta({
  icone: Icone,
  titulo,
  linha,
  lateral,
  destaque = false,
  children,
}: {
  icone: LucideIcon;
  titulo: string;
  linha?: ReactNode;
  /** Um selo ou botão à direita do título. */
  lateral?: ReactNode;
  /** Borda dourada: a ferramenta que não pode passar despercebida. */
  destaque?: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      className={
        destaque
          ? "rounded-xl border border-gold/50 bg-card p-4"
          : "rounded-xl border bg-card p-4"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Icone className="size-4 shrink-0 text-gold-tinta" aria-hidden />
            {titulo}
          </h2>
          {linha && <p className="mt-0.5 text-xs text-muted-foreground">{linha}</p>}
        </div>
        {lateral}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}
