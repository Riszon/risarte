"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RICH_TEXT_CLASS } from "@/components/rich-text-editor";
import {
  FLOW_LABELS,
  stepsForFlow,
  type EvaluationFlowKind,
} from "@/lib/evaluation-steps";

/**
 * O ROTEIRO DA CONSULTA, PARA CONSULTAR (02/12/2026).
 *
 * Os 8 momentos da avaliação e da reavaliação continuam sendo a metodologia —
 * mas eram a ESTRUTURA da tela, com as ferramentas escondidas dentro de cada
 * passo. Agora as ferramentas moram nas áreas do cockpit e o roteiro fica a
 * um clique, junto das orientações da rede (editáveis em /admin/orientacoes).
 */
export function RoteiroDialog({
  kind,
  guidance,
}: {
  kind: EvaluationFlowKind;
  guidance: string | null;
}) {
  const [open, setOpen] = useState(false);
  const steps = stepsForFlow(kind);

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <BookOpen className="mr-1 size-3.5" />
        Roteiro
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Roteiro da {FLOW_LABELS[kind]}</DialogTitle>
            <DialogDescription>
              Os {steps.length} momentos da consulta, na ordem. É um guia de conversa: as
              ferramentas ficam nas áreas da tela.
            </DialogDescription>
          </DialogHeader>

          <ol className="space-y-2">
            {steps.map((step) => (
              <li key={step.n} className="flex gap-2.5 rounded-lg border p-2.5">
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-xs font-semibold text-gold-tinta"
                  aria-hidden
                >
                  {step.n}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{step.title}</span>
                  <span className="block text-sm text-muted-foreground">{step.description}</span>
                </span>
              </li>
            ))}
          </ol>

          <div className="space-y-1.5 border-t pt-3">
            <p className="text-sm font-semibold">Orientações da rede</p>
            {guidance?.trim() ? (
              <div className={RICH_TEXT_CLASS} dangerouslySetInnerHTML={{ __html: guidance }} />
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma orientação cadastrada ainda.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
