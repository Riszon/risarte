"use client";

/**
 * 4030: o que o Asaas cobra da unidade por estorno de cobrança paga no cartão de
 * débito (R$ 5,00 em 01/12/2026). A API de tarifas do Asaas não informa esse
 * valor, por isso ele fica aqui. Só o Admin Master muda. É o valor que a ficha
 * mostra antes de pedir o estorno e o que entra como despesa da unidade (2.4.03)
 * quando o estorno conclui.
 */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { salvarCustoDoEstornoNoDebito } from "@/app/(app)/central/split-actions";

export function CustoDoEstornoNoDebito({ inicialCentavos, podeEditar }: { inicialCentavos: number; podeEditar: boolean }) {
  const router = useRouter();
  const [pendente, start] = useTransition();
  const [valor, setValor] = useState((inicialCentavos / 100).toFixed(2).replace(".", ","));
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">Estorno de pagamento no débito: quanto o Asaas cobra da unidade (R$)</span>
      <div className="flex gap-2">
        <Input className="max-w-40" value={valor} inputMode="decimal" disabled={!podeEditar || pendente} onChange={(e) => setValor(e.target.value)} />
        {podeEditar && (
          <Button
            variant="outline"
            disabled={pendente}
            onClick={() =>
              start(async () => {
                const t = valor.trim().replace(/\./g, "").replace(",", ".");
                const n = t ? Number(t) : NaN;
                if (!Number.isFinite(n) || n < 0) return void toast.error("Informe o valor, com vírgula para os centavos.");
                const r = await salvarCustoDoEstornoNoDebito(Math.round(n * 100));
                if (!r.ok) return void toast.error(r.error ?? "Não foi possível gravar.");
                toast.success("Gravado.");
                router.refresh();
              })
            }
          >
            Gravar
          </Button>
        )}
      </div>
      <span className="block text-xs text-muted-foreground">
        A ficha mostra este valor antes de alguém pedir o estorno, e ele entra como despesa da unidade (Tarifa de estorno,
        conta 2.4.03) quando o estorno conclui. O Asaas não informa este valor pela API: confira no extrato e ajuste aqui se
        mudar. Só o Admin Master altera.
      </span>
    </label>
  );
}
