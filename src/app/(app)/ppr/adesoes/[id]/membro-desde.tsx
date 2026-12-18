"use client";

/**
 * 0448 (spec 30) — "Membro do PPR+ desde": quem já era do PPR+ antes do
 * riSZon. Marcar numa adesão (Gerente e Admin Master); mudar a data ou
 * desmarcar, só o Admin Master. O banco confere de novo e registra no histórico.
 */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { markPprBrought } from "../../actions";

export function MembroDesdeDaAdesao({
  membershipId,
  status,
  memberSince,
  canMark,
  isAdminMaster,
}: {
  membershipId: string;
  status: string;
  memberSince: string | null;
  canMark: boolean;
  isAdminMaster: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [aberto, setAberto] = useState<"marcar" | "mudar" | "desmarcar" | null>(null);
  const [data, setData] = useState(memberSince ?? "");
  const [motivo, setMotivo] = useState("");
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

  if (status === "cancelado") return null;
  const podeMarcar = canMark && !memberSince;
  const podeCorrigir = isAdminMaster && !!memberSince;
  if (!podeMarcar && !podeCorrigir) return null;

  function salvar() {
    startTransition(async () => {
      const r = await markPprBrought(membershipId, aberto === "desmarcar" ? null : data, motivo);
      if (!r.ok) {
        toast.error(r.error ?? "Não foi possível salvar.");
        return;
      }
      toast.success(
        aberto === "desmarcar"
          ? "\"Já era do PPR+\" desmarcado: a adesão volta a contar como venda."
          : "\"Membro do PPR+ desde\" registrado."
      );
      setAberto(null);
      setMotivo("");
      router.refresh();
    });
  }

  if (!aberto) {
    return (
      <div className="flex flex-wrap gap-2">
        {podeMarcar && (
          <Button size="sm" variant="outline" onClick={() => setAberto("marcar")}>
            Já era membro desde…
          </Button>
        )}
        {podeCorrigir && (
          <>
            <Button size="sm" variant="outline" onClick={() => setAberto("mudar")}>
              Mudar a data &quot;Membro desde&quot;
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAberto("desmarcar")}>
              Desmarcar &quot;já era do PPR+&quot;
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border p-3">
      <p className="text-sm font-medium">
        {aberto === "marcar"
          ? "Este cliente já era do PPR+ (adesão feita fora do riSZon)"
          : aberto === "mudar"
            ? "Mudar a data \"Membro do PPR+ desde\""
            : "Desmarcar \"já era do PPR+\""}
      </p>
      <p className="text-[11px] text-muted-foreground">
        {aberto === "desmarcar"
          ? "A carência volta a contar da ativação no riSZon e a adesão volta a contar como venda nova (Painel e meta do mês em que foi ativada)."
          : "A carência conta da data original, e a adesão sai das adesões novas do Painel e da meta \"Adesões ao PPR+\" do mês em que foi ativada (resultado de meta já fechado não muda)."}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {aberto !== "desmarcar" && (
          <label className="text-xs">
            <span className="text-muted-foreground">Membro do PPR+ desde</span>
            <Input type="date" max={hoje} value={data} onChange={(e) => setData(e.target.value)} />
          </label>
        )}
        <label className="text-xs">
          <span className="text-muted-foreground">Motivo</span>
          <Input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={aberto === "marcar" ? "ex.: assinatura do Asaas desde 2025" : "ex.: data errada no cadastro"}
          />
        </label>
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={salvar}
          disabled={isPending || !motivo.trim() || (aberto !== "desmarcar" && !data)}
        >
          {isPending ? "Salvando..." : "Salvar"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setAberto(null)} disabled={isPending}>
          Voltar
        </Button>
      </div>
    </div>
  );
}
