"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, ShieldPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBrDateTime } from "@/lib/dates";
import type { EstadoDoQuadroDePpr, SugestaoDePprNaRodada } from "@/lib/ppr/sugestao";
import { setPprSuggestion } from "../../prontuarios/[id]/clinical-actions";

/**
 * "Sugerir PPR+" (0441) — o irmão do "Indicar ortodontia". O Coordenador
 * marca, na rodada aberta, que o paciente é um bom candidato ao programa de
 * prevenção. O Consultor vê no cockpit da apresentação e a ficha mostra em
 * "Precisa de atenção". Quem já participa só vê isso dito.
 */
export function PprSuggestionBlock({
  clientId,
  estado,
  atual,
  planoAtual,
}: {
  clientId: string;
  estado: EstadoDoQuadroDePpr;
  /** A sugestão guardada na rodada em que o Coordenador escreve, se houver. */
  atual: SugestaoDePprNaRodada | null;
  /** O plano de quem já participa, para a frase "Já participa". */
  planoAtual: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const sugeridoAntes = estado.tipo !== "ja_participa" && estado.sugerido;
  const [sugerido, setSugerido] = useState(sugeridoAntes);
  const [nota, setNota] = useState(atual?.nota ?? "");
  const mudou = sugerido !== sugeridoAntes || (sugerido && nota.trim() !== (atual?.nota ?? "").trim());

  function salvar() {
    startTransition(async () => {
      const r = await setPprSuggestion(clientId, sugerido, nota);
      if (r.ok) {
        toast.success(sugerido ? "Sugestão de PPR+ registrada." : "Sugestão de PPR+ desfeita.");
        router.refresh();
      } else {
        toast.error(r.error ?? "Não foi possível salvar.");
      }
    });
  }

  return (
    <div className="rounded-xl border border-emerald-300/70 bg-card p-4 dark:border-emerald-800">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <ShieldPlus className="size-4 text-emerald-700 dark:text-emerald-300" />
        PPR+ — sugerir o programa de prevenção?
      </p>
      {estado.tipo === "ja_participa" ? (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="size-3.5 shrink-0" />
          Já participa{planoAtual ? ` (${planoAtual})` : ""}. Não há o que sugerir.
        </p>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted-foreground">
            A sua sugestão vai para o Consultor, que oferece o programa na apresentação, e aparece na ficha do
            cliente. Não é venda e não impede o envio.
          </p>
          {atual && (
            <p className="mb-2 rounded-md border border-emerald-300/70 bg-emerald-50 px-2 py-1 text-xs dark:border-emerald-800 dark:bg-emerald-950/40">
              Sugerido na {atual.rodada}
              {atual.em ? ` em ${formatBrDateTime(atual.em)}` : ""}
              {atual.por ? ` por ${atual.por}` : ""}.
            </p>
          )}
          {estado.tipo === "trancada" ? (
            <p className="text-xs text-muted-foreground">
              O diagnóstico desta rodada já foi finalizado: a sugestão não muda mais. Numa nova rodada você sugere de
              novo.
            </p>
          ) : (
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={sugerido}
                  onChange={(e) => setSugerido(e.target.checked)}
                  disabled={isPending}
                />
                Sugerir o PPR+ para este paciente
              </label>
              {sugerido && (
                <div className="space-y-1">
                  <Label htmlFor="ppr-suggestion-note" className="text-xs">
                    Por quê / o que você observou (opcional)
                  </Label>
                  <Input
                    id="ppr-suggestion-note"
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    placeholder="Ex.: gengivite recorrente, muitas restaurações, precisa de acompanhamento"
                    disabled={isPending}
                  />
                </div>
              )}
              <Button size="sm" onClick={salvar} disabled={isPending || !mudou}>
                {isPending ? "Salvando…" : "Salvar sugestão"}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
