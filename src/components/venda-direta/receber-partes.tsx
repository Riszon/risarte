"use client";

// Venda direta v4, entrega 2: as partes que se recebem NA CLÍNICA (dinheiro,
// maquininha, permuta), cada uma com o seu botão, em qualquer ordem. As do
// Asaas ficam no bloco de baixo (`pagamento.tsx`).

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/pricing";
import { comConfirmacaoDeBoletos } from "@/lib/confirmar-boletos";
import { recebidoNoBalcao } from "@/lib/venda-direta-caixa";
import type { MetodoVendaNova } from "@/lib/venda-direta-meios";
import { NOME_DA_PARTE, daVezNaForma, porForma, type ParcelaGravada } from "@/lib/venda-direta-dividida";
import { receberNoBalcao } from "@/app/(app)/comercial/venda-direta/caixa-actions";

type Agir = (fazer: () => Promise<{ ok: boolean; error?: string; closed?: boolean }>, okMsg: string) => void;

const dia = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const ONDE: Record<string, string> = { dinheiro: "em dinheiro", permuta: "em permuta", cartao_parcelado: "na maquininha" };

export function PartesDaVenda({
  saleId,
  parcelas,
  termoAssinado,
  isManager,
  pronta,
  isPending,
  agir,
}: {
  saleId: string;
  parcelas: ParcelaGravada[];
  termoAssinado: boolean;
  isManager: boolean;
  /** A unidade cobra pelo Asaas. */
  pronta: boolean;
  isPending: boolean;
  agir: Agir;
}) {
  return (
    <ul className="space-y-2">
      {porForma(parcelas).map((g) => {
        const nome = NOME_DA_PARTE[g.meio as MetodoVendaNova] ?? g.meio;
        const total = g.parcelas.reduce((s, p) => s + p.valorCents, 0);
        const vez = daVezNaForma(g.parcelas);
        return (
          <li key={g.meio} className="space-y-1.5 rounded-lg border bg-background p-2">
            <p className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1.5 font-medium">
                {!vez && <CheckCircle2 className="size-4 text-emerald-600" />}
                {nome}
                {g.parcelas.length > 1 ? ` · ${g.parcelas.length}×` : ""}
              </span>
              <span className="tabular-nums">{formatBRL(total)}</span>
            </p>
            {!vez ? (
              <p className="text-[11px] text-muted-foreground">Recebido.</p>
            ) : recebidoNoBalcao(g.meio) ? (
              <Balcao key={vez.id} {...{ saleId, vez, meio: g.meio, termoAssinado, isManager, isPending, agir }} />
            ) : (
              <p className="text-[11px] text-muted-foreground">
                {!pronta
                  ? "Esta unidade não cobra pelo Asaas: a baixa desta parte é no Financeiro (Recebíveis)."
                  : termoAssinado
                    ? "Pelo link do Asaas, aqui embaixo. A baixa é automática."
                    : "O link aparece depois do termo assinado."}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Balcao({
  saleId,
  vez,
  meio,
  termoAssinado,
  isManager,
  isPending,
  agir,
}: {
  saleId: string;
  vez: ParcelaGravada;
  meio: string;
  termoAssinado: boolean;
  isManager: boolean;
  isPending: boolean;
  agir: Agir;
}) {
  // Um token por parcela: duplo clique não vira dois recebimentos.
  const [token] = useState(() => crypto.randomUUID());
  const [texto, setTexto] = useState("");
  const permuta = meio === "permuta";
  const falta = Math.max(0, vez.valorCents - vez.pagoCents);
  if (permuta && !isManager)
    return <p className="text-[11px] text-muted-foreground">Quem confirma a permuta é o Gerente da unidade.</p>;
  return (
    <>
      {permuta && (
        <input
          aria-label="Descrição da permuta"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Permuta: o que foi trocado e com quem"
          className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm"
        />
      )}
      <Button
        className="h-10 w-full"
        disabled={isPending || !termoAssinado || (permuta && !texto.trim())}
        onClick={() =>
          agir(
            () =>
              comConfirmacaoDeBoletos((confirmar) =>
                receberNoBalcao({ saleId, installmentId: vez.id, clientToken: token, notes: texto, confirmarCancelamento: confirmar })
              ),
            "Recebimento registrado."
          )
        }
      >
        Recebi {formatBRL(falta)} {ONDE[meio] ?? ""}
      </Button>
      <p className="text-[11px] text-muted-foreground">
        {termoAssinado ? `Vence em ${dia(vez.vencimento)}.` : "Libera depois do termo assinado."}
      </p>
    </>
  );
}
