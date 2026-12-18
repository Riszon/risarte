"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ORGAOS, ORGAO_ROTULO, type Orgao } from "@/lib/documentos/nota";
import { definirOrgaos } from "../../actions";

/**
 * QUEM FISCALIZA o tipo (DOC3, F7). É o que decide em que dossiê de
 * fiscalização ele entra. Nasceu preenchido pela categoria; aqui se ajusta.
 */
export function QuemFiscaliza({ typeId, inicial, podeEditar }: { typeId: string; inicial: Orgao[]; podeEditar: boolean }) {
  const router = useRouter();
  const [marcados, setMarcados] = useState<Set<Orgao>>(new Set(inicial));
  const [pendente, iniciar] = useTransition();
  const mudou = marcados.size !== inicial.length || inicial.some((o) => !marcados.has(o));

  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">O dossiê de fiscalização de cada órgão traz os tipos marcados aqui, na ordem do que mais pesa.</p>
      <div className="flex flex-wrap gap-4">
        {ORGAOS.map((o) => (
          <label key={o} className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={!podeEditar || pendente}
              checked={marcados.has(o)}
              onChange={(e) => {
                const n = new Set(marcados);
                if (e.target.checked) n.add(o);
                else n.delete(o);
                setMarcados(n);
              }}
            />
            {ORGAO_ROTULO[o]}
          </label>
        ))}
      </div>
      {podeEditar && (
        <Button
          size="sm"
          disabled={!mudou || pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await definirOrgaos(typeId, [...marcados]);
              if (!r.ok) return void toast.error(r.error);
              toast.success("Salvo: quem fiscaliza este tipo.");
              router.refresh();
            })
          }
        >
          {pendente ? "Salvando…" : "Salvar"}
        </Button>
      )}
    </div>
  );
}
