"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { normalizarSigla, siglaValida } from "@/lib/documentos/normativos";
import { criarNormativo } from "./actions";

type Tipo = { id: string; code: string; name: string; norm_prefix: string; category_name: string };

/** Criar um normativo: tipo, título e a sigla do código próprio (POP-ESTER-001). */
export function NovoNormativo({ tipos }: { tipos: Tipo[] }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [tipoId, setTipoId] = useState(tipos[0]?.id ?? "");
  const [titulo, setTitulo] = useState("");
  const [sigla, setSigla] = useState("");
  const [pendente, iniciar] = useTransition();
  const tipo = tipos.find((t) => t.id === tipoId);
  const s = normalizarSigla(sigla);

  if (!aberto) {
    return (
      <Button onClick={() => setAberto(true)} disabled={tipos.length === 0}>
        <Plus className="size-4" />
        Novo documento
      </Button>
    );
  }

  function criar() {
    if (titulo.trim().length < 2) return void toast.error("Escreva o título.");
    if (!siglaValida(s)) return void toast.error("A sigla precisa ter de 2 a 8 letras ou números.");
    iniciar(async () => {
      const r = await criarNormativo({ typeId: tipoId, titulo, sigla: s });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Rascunho criado.");
      router.push(`/documentos/normativos/${r.codigo}`);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Novo documento</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-muted-foreground">Tipo</span>
          <select
            className="h-9 rounded-md border bg-transparent px-2 text-sm"
            value={tipoId}
            onChange={(e) => setTipoId(e.target.value)}
          >
            {tipos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.category_name})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-muted-foreground">Sigla do código (2 a 8 letras ou números)</span>
          <Input value={sigla} onChange={(e) => setSigla(e.target.value)} placeholder="Ex.: ESTER" maxLength={12} />
          <span className="text-xs text-muted-foreground">
            O código fica {tipo?.norm_prefix ?? "POP"}-{s || "SIGLA"}-001 (o número segue a ordem).
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-xs text-muted-foreground">Título</span>
          <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} />
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <Button onClick={criar} disabled={pendente}>
            {pendente ? "Criando…" : "Criar rascunho"}
          </Button>
          <Button variant="ghost" onClick={() => setAberto(false)} disabled={pendente}>
            Cancelar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
