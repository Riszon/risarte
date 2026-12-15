"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { salvarSubcategoria } from "../actions";

/** As subcategorias de uma categoria principal (o primeiro nível é fixo). */
export function Subcategorias({
  maeId,
  subcategorias,
  podeEditar,
}: {
  maeId: string;
  subcategorias: { id: string; name: string; active: boolean }[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [nova, setNova] = useState("");
  const [pendente, iniciar] = useTransition();

  function salvar(id: string | null, nome: string, ativa: boolean) {
    iniciar(async () => {
      const r = await salvarSubcategoria(id, id ? null : maeId, nome, ativa);
      if (!r.ok) return void toast.error(r.error);
      setNova("");
      router.refresh();
    });
  }

  return (
    <div className="rounded-lg bg-muted/40 p-2.5 text-sm">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">Subcategorias</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {subcategorias.length === 0 && <span className="text-xs text-muted-foreground">Nenhuma.</span>}
        {subcategorias.map((s) => (
          <span key={s.id} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${s.active ? "" : "opacity-60"}`}>
            {s.name}
            {podeEditar && (
              <button type="button" className="text-muted-foreground hover:underline" disabled={pendente} onClick={() => salvar(s.id, s.name, !s.active)}>
                {s.active ? "desativar" : "reativar"}
              </button>
            )}
          </span>
        ))}
      </div>
      {podeEditar && (
        <div className="mt-2 flex gap-1.5">
          <Input className="h-8 max-w-64" placeholder="Nova subcategoria" value={nova} onChange={(e) => setNova(e.target.value)} />
          <Button size="sm" variant="outline" disabled={pendente || !nova.trim()} onClick={() => salvar(null, nova.trim(), true)}>
            Acrescentar
          </Button>
        </div>
      )}
    </div>
  );
}
