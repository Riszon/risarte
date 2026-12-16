"use client";

import { useTransition } from "react";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { abrirArquivo } from "./actions";

/** Abre o arquivo da versão por um link temporário (5 minutos). */
export function AbrirArquivo({ versionId, rotulo = "Abrir arquivo" }: { versionId: string; rotulo?: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await abrirArquivo(versionId);
          if (!r.ok) return void toast.error(r.error);
          window.open(r.url, "_blank", "noopener,noreferrer");
        })
      }
    >
      <ExternalLink className="size-3.5" />
      {pendente ? "Abrindo…" : rotulo}
    </Button>
  );
}
