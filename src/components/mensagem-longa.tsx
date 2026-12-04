"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { mensagemPrecisaAbrir } from "@/lib/mensagem-longa";

/**
 * Texto que pode ser longo: fechado mostra até duas linhas; "Ver mensagem
 * completa" abre o texto inteiro, com as quebras de linha de quem escreveu
 * (OC-00034).
 */
export function MensagemLonga({ texto, className }: { texto: string; className?: string }) {
  const [aberta, setAberta] = useState(false);
  const longa = mensagemPrecisaAbrir(texto);
  return (
    <div className={cn("min-w-0 text-sm text-muted-foreground", className)}>
      <p className={cn("break-words whitespace-pre-line", longa && !aberta && "line-clamp-2")}>{texto}</p>
      {longa && (
        <button
          type="button"
          onClick={() => setAberta((v) => !v)}
          aria-expanded={aberta}
          className="mt-0.5 text-xs font-semibold text-foreground underline underline-offset-4"
        >
          {aberta ? "Mostrar menos" : "Ver mensagem completa"}
        </button>
      )}
    </div>
  );
}
