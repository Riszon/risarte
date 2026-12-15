"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { responderCaracteristica } from "../actions";

type Pergunta = { key: string; label: string; help: string | null; value: boolean | null };

/** As perguntas da unidade. Responder "não" tira do checklist o que depende daquilo. */
export function Respostas({ clinicId, perguntas, podeEditar }: { clinicId: string; perguntas: Pergunta[]; podeEditar: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [valores, setValores] = useState(() => new Map(perguntas.map((p) => [p.key, p.value])));

  function mudar(chave: string, texto: string) {
    const valor = texto === "sim" ? true : texto === "nao" ? false : null;
    const antes = valores.get(chave) ?? null;
    setValores(new Map(valores).set(chave, valor));
    iniciar(async () => {
      const r = await responderCaracteristica(clinicId, chave, valor);
      if (!r.ok) {
        setValores((v) => new Map(v).set(chave, antes));
        toast.error(r.error);
        return;
      }
      toast.success("Resposta salva. O checklist já foi refeito.");
      router.refresh();
    });
  }

  return (
    <ul className="divide-y">
      {perguntas.map((p) => {
        const v = valores.get(p.key) ?? null;
        return (
          <li key={p.key} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{p.label}</p>
              {p.help && <p className="text-xs text-muted-foreground">{p.help}</p>}
            </div>
            <select
              aria-label={p.label}
              disabled={!podeEditar || pendente}
              value={v === true ? "sim" : v === false ? "nao" : ""}
              onChange={(e) => mudar(p.key, e.target.value)}
              className="rounded-md border bg-background px-2 py-1.5"
            >
              <option value="">Não respondido</option>
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </select>
          </li>
        );
      })}
    </ul>
  );
}
