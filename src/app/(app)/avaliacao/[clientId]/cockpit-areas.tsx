"use client";

import { useState, type ReactNode } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Lock,
  Layers,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AREAS_DA_AVALIACAO,
  type AreaDaAvaliacao,
  type Pendencia,
} from "@/lib/avaliacao-pendencias";

const ICONE: Record<AreaDaAvaliacao, LucideIcon> = {
  anamnese: ClipboardList,
  exame: Stethoscope,
  arquivos: Camera,
  plano: Layers,
};

/**
 * AS QUATRO ÁREAS DO COCKPIT (02/12/2026).
 *
 * Anamnese, exame clínico, fotos e exames, plano de tratamento.
 *
 * Antes as ferramentas moravam dentro de 8 passos de um roteiro, todos
 * recolhidos: o Coordenador não achava o odontograma nem o "indicar
 * ortodontia" sem saber em qual passo abrir. Agora cada área é um lugar de
 * trabalho, sempre a um clique, e a barra de baixo diz o que falta.
 *
 * As quatro ficam MONTADAS (a inativa só é escondida): o que foi digitado
 * numa área não se perde ao olhar outra — a mesma regra das abas da ficha.
 */
export function CockpitAreas({
  inicial,
  pendencias,
  anamnese,
  exame,
  arquivos,
  plano,
  enviar,
}: {
  inicial: AreaDaAvaliacao;
  pendencias: Pendencia[];
  anamnese: ReactNode;
  exame: ReactNode;
  arquivos: ReactNode;
  plano: ReactNode;
  /** O botão de envio (e o de concluir a reavaliação), na barra de baixo. */
  enviar: ReactNode;
}) {
  const [ativa, setAtiva] = useState<AreaDaAvaliacao>(inicial);
  const paineis: Record<AreaDaAvaliacao, ReactNode> = { anamnese, exame, arquivos, plano };

  function abrir(area: AreaDaAvaliacao, ancora?: string) {
    setAtiva(area);
    // Guarda a área no endereço sem navegar: recarregar a página volta para
    // onde a pessoa estava.
    const url = new URL(window.location.href);
    url.searchParams.set("area", area);
    window.history.replaceState(null, "", url);
    // O painel só existe na tela depois do próximo desenho.
    requestAnimationFrame(() => {
      const alvo = (ancora && document.getElementById(ancora)) || document.getElementById("cockpit-areas");
      alvo?.scrollIntoView({ block: ancora ? "center" : "nearest", behavior: "smooth" });
    });
  }

  const faltaNa = (area: AreaDaAvaliacao) =>
    pendencias.filter((p) => p.area === area && p.situacao !== "feito");

  return (
    <div id="cockpit-areas" className="flex min-w-0 flex-col gap-3 xl:min-h-0">
      <div
        role="tablist"
        aria-label="Áreas da avaliação"
        className="flex shrink-0 gap-1 overflow-x-auto rounded-xl border bg-card p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {AREAS_DA_AVALIACAO.map((a) => {
          const Icone = ICONE[a.id];
          const falta = faltaNa(a.id);
          const trava = falta.some((p) => p.situacao === "trava");
          const selecionada = ativa === a.id;
          return (
            <button
              key={a.id}
              type="button"
              role="tab"
              id={`area-${a.id}`}
              aria-selected={selecionada}
              aria-controls={`painel-${a.id}`}
              onClick={() => abrir(a.id)}
              className={cn(
                "flex min-w-fit flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                selecionada
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icone className="size-4 shrink-0" aria-hidden />
              {a.rotulo}
              {a.id !== "plano" &&
                (falta.length === 0 ? (
                  <CheckCircle2
                    aria-label="feito"
                    className={cn("size-4 shrink-0", selecionada ? "text-primary-foreground" : "text-emerald-600")}
                  />
                ) : (
                  <span
                    aria-label={trava ? "falta, e impede o envio" : "falta"}
                    className={cn("size-2 shrink-0 rounded-full", trava ? "bg-destructive" : "bg-amber-500")}
                  />
                ))}
            </button>
          );
        })}
      </div>

      <div className="xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pr-1">
      {AREAS_DA_AVALIACAO.map((a) => (
        <div
          key={a.id}
          role="tabpanel"
          id={`painel-${a.id}`}
          aria-labelledby={`area-${a.id}`}
          hidden={ativa !== a.id}
          className="space-y-4"
        >
          {paineis[a.id]}
        </div>
      ))}
      </div>

      {/* A barra de conclusão: o que falta, sempre à vista. */}
      <div className="shrink-0 rounded-xl border bg-card px-3 py-2.5">
        <div className="flex flex-col gap-2 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <ul className="flex min-w-0 flex-wrap items-center gap-1.5" aria-label="Situação da avaliação">
            {pendencias.map((p) => (
              <li key={p.chave}>
                <button
                  type="button"
                  onClick={() => abrir(p.area, p.ancora)}
                  title="Abrir a área onde isto se resolve"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium hover:brightness-95",
                    p.situacao === "feito" &&
                      "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200",
                    p.situacao === "lembrete" &&
                      "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200",
                    p.situacao === "trava" &&
                      "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200"
                  )}
                >
                  {p.situacao === "feito" ? (
                    <CheckCircle2 className="size-3.5" aria-hidden />
                  ) : p.situacao === "trava" ? (
                    <Lock className="size-3.5" aria-hidden />
                  ) : (
                    <AlertCircle className="size-3.5" aria-hidden />
                  )}
                  {p.rotulo}
                </button>
              </li>
            ))}
          </ul>
          <div className="shrink-0">{enviar}</div>
        </div>
      </div>
    </div>
  );
}
