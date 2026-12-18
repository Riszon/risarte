"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CATEGORIAS, CATEGORIA_ROTULO, type Categoria } from "@/lib/documentos/pessoas";
import { definirCategoria, ligarDocumentoDaPessoa } from "../actions";

/** Liga ou desliga um documento "só quando informado" para a pessoa (5007). */
export function LigarDocumento({ staffId, typeId, ligado, nome }: { staffId: string; typeId: string; ligado: boolean; nome: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={pendente}
      onClick={() => {
        if (ligado && !window.confirm(`Deixar de pedir "${nome}" desta pessoa? O que já foi enviado continua guardado.`)) return;
        iniciar(async () => {
          const r = await ligarDocumentoDaPessoa(staffId, typeId, !ligado);
          if (!r.ok) return void toast.error(r.error);
          toast.success(ligado ? "Deixou de ser pedido desta pessoa." : "Passa a ser pedido desta pessoa.");
          router.refresh();
        });
      }}
    >
      {ligado ? "Não tem mais" : "Esta pessoa tem"}
    </Button>
  );
}

/**
 * A categoria profissional (H1). O sistema sugere pela função; quem cuida da
 * equipe corrige (exemplo: Gerente que também é dentista).
 */
export function CategoriaDaPessoa({ staffId, atual, sugerida }: { staffId: string; atual: Categoria; sugerida: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const salvar = (valor: string | null) =>
    iniciar(async () => {
      const r = await definirCategoria(staffId, valor);
      if (!r.ok) return void toast.error(r.error);
      toast.success(valor ? "Categoria salva." : "Voltou a categoria sugerida pela função.");
      router.refresh();
    });
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <select
        aria-label="Categoria profissional"
        className="rounded-md border bg-background px-2 py-1 text-sm"
        disabled={pendente}
        value={atual}
        onChange={(e) => salvar(e.target.value)}
      >
        {CATEGORIAS.map((c) => (
          <option key={c} value={c}>
            {CATEGORIA_ROTULO[c]}
          </option>
        ))}
      </select>
      {sugerida ? (
        <span className="text-xs text-muted-foreground">sugerida pela função</span>
      ) : (
        <Button size="xs" variant="ghost" disabled={pendente} onClick={() => salvar(null)}>
          Voltar à sugerida
        </Button>
      )}
    </span>
  );
}
