"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apurarRede } from "../actions";

/** "Apurar agora": refaz a fotografia de hoje das unidades do alcance. */
export function ApurarAgora() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await apurarRede();
          if (!r.ok) return void toast.error(r.error);
          toast.success(`Apurado: ${r.unidades} unidade(s).`);
          router.refresh();
        })
      }
    >
      <RefreshCw className={`size-4 ${pendente ? "animate-spin" : ""}`} /> {pendente ? "Apurando…" : "Apurar agora"}
    </Button>
  );
}
