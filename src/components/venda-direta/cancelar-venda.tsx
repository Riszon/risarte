"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MOTIVO_MINIMO, motivoDoCancelamentoVale } from "@/lib/venda-direta-cancelamento";

/**
 * 0451 — CANCELAR A VENDA DIRETA, À VISTA E COM MOTIVO.
 *
 * O "Cancelar venda" ficava escondido em "⋯ Mais" e não pedia motivo (pedido
 * do dono, 21/12/2026). Este é o botão das duas telas (caixa e lista do
 * Comercial): abre o campo do motivo e só confirma com ele preenchido. O
 * servidor e o banco conferem de novo.
 */
export function CancelarVendaComMotivo({
  isPending,
  onConfirm,
}: {
  isPending: boolean;
  /** Recebe o motivo já conferido. */
  onConfirm: (motivo: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const vale = motivoDoCancelamentoVale(motivo);

  if (!aberto) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() => setAberto(true)}
        className="text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
      >
        Cancelar venda
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-rose-300 bg-rose-50/60 p-3 text-sm dark:border-rose-900 dark:bg-rose-950/30">
      <label className="block font-medium text-foreground" htmlFor="motivo-do-cancelamento">
        Por que esta venda está sendo cancelada?
      </label>
      <textarea
        id="motivo-do-cancelamento"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        rows={2}
        maxLength={500}
        placeholder="Motivo (obrigatório). Fica gravado na venda."
        className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground"
      />
      {!vale && motivo.trim().length > 0 && (
        <p className="text-xs text-muted-foreground">Escreva pelo menos {MOTIVO_MINIMO} letras.</p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => {
            setAberto(false);
            setMotivo("");
          }}
        >
          Voltar
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={isPending || !vale}
          onClick={() => onConfirm(motivo.trim())}
        >
          Cancelar a venda
        </Button>
      </div>
    </div>
  );
}
