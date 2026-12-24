"use client";

// Venda direta v4, entrega 1: o CANCELAR à vista, em toda etapa, com o motivo.
// Em qual caso a venda está (cancela direto, o Gerente desfaz, ou só pelo
// distrato) quem diz é o banco (4041); aqui a tela mostra e pergunta.

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AcordosDaVenda } from "@/components/commercial/acordos-da-venda";
import { formatBRL } from "@/lib/pricing";
import { comConfirmacaoDeBoletos } from "@/lib/confirmar-boletos";
import {
  avisosDoCancelamento,
  porqueDoDistrato,
  type SituacaoDoCancelamento,
} from "@/lib/venda-direta-cancelamento";
import { cancelDirectSale, situacaoDoCancelamento } from "@/app/(app)/comercial/venda-direta/actions";

/** Banco sem a 4041: a venda aberta se cancela como antes (o banco decide). */
const SEM_A_MIGRACAO: SituacaoDoCancelamento = { modo: "direto", porque: null, pago: 0, pode: true, feitos: 0 };

export function CancelarVenda({
  saleId,
  clientId,
  concluida,
  aoCancelar,
}: {
  saleId: string;
  clientId: string | null;
  concluida: boolean;
  aoCancelar: () => void | Promise<void>;
}) {
  const [s, setS] = useState<SituacaoDoCancelamento | null>(null);
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [comAcordo, setComAcordo] = useState(false);
  const [ocupado, start] = useTransition();

  useEffect(() => {
    let vivo = true;
    situacaoDoCancelamento(saleId)
      .catch(() => ({ ok: false as const }))
      .then((r) => {
        if (!vivo) return;
        if (r.ok) setS(r.situacao);
        // Não deu para ler: na venda aberta o botão continua (o banco confere).
        else setS(concluida ? null : SEM_A_MIGRACAO);
      });
    return () => {
      vivo = false;
    };
  }, [saleId, concluida]);

  if (!s || s.modo === "cancelada") return null;
  if (s.modo === "distrato") return <p className="text-xs text-muted-foreground">{porqueDoDistrato(s.porque)}</p>;
  if (!s.pode)
    return s.modo === "desfazer" ? (
      <p className="text-xs text-muted-foreground">
        O cliente já pagou {formatBRL(s.pago)}: hoje, só o Gerente (ou o Admin Master) desfaz esta venda.
      </p>
    ) : null;

  const rotulo = s.modo === "desfazer" ? "Desfazer a venda" : "Cancelar venda";

  function cancelar() {
    start(async () => {
      const r = await comConfirmacaoDeBoletos((confirmar) => cancelDirectSale(saleId, motivo, confirmar));
      if (r.ok) {
        toast.success(s?.modo === "desfazer" ? "Venda desfeita e recebimento estornado." : "Venda cancelada.");
        setAberto(false);
        await aoCancelar();
        return;
      }
      if ("acordo" in r && r.acordo) setComAcordo(true);
      toast.error(r.error ?? "Não foi possível cancelar a venda.");
    });
  }

  return (
    <div className="space-y-2">
      {!aberto ? (
        <Button
          type="button"
          variant="outline"
          className="h-9 border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/15"
          onClick={() => setAberto(true)}
        >
          {rotulo}
        </Button>
      ) : (
        <div className="space-y-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <TriangleAlert className="size-4 shrink-0" />
            {rotulo}?
          </p>
          <ul className="list-disc space-y-0.5 pl-5 text-xs">
            {avisosDoCancelamento({ modo: s.modo, pago: s.pago, feitos: s.feitos, concluida }).map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <input
            aria-label="Motivo do cancelamento"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={300}
            placeholder="Motivo (obrigatório)"
            className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-foreground"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="text-foreground" disabled={ocupado} onClick={() => setAberto(false)}>
              Voltar
            </Button>
            <Button type="button" variant="destructive" disabled={ocupado || motivo.trim().length < 5} onClick={cancelar}>
              {ocupado ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
              {s.modo === "desfazer" ? `Desfazer e estornar ${formatBRL(s.pago)}` : "Sim, cancelar a venda"}
            </Button>
          </div>
        </div>
      )}
      {comAcordo && clientId && <AcordosDaVenda clientId={clientId} directSaleId={saleId} />}
    </div>
  );
}
