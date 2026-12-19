"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EQUIPAMENTO_ROTULO, TIPOS_DE_EQUIPAMENTO, textoDosEquipamentos } from "@/lib/documentos/equipamentos";
import { salvarEquipamentosDoTipo } from "../../actions";

/**
 * PARA QUAL EQUIPAMENTO O TIPO VALE (DOC5b): só nos tipos de equipamento.
 * Nada marcado = todo equipamento (o manual e a nota fiscal, por exemplo).
 */
export function ValeParaQualEquipamento({
  typeId,
  inicial,
  podeEditar,
}: {
  typeId: string;
  inicial: string[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [kinds, setKinds] = useState<Set<string>>(new Set(inicial));
  const [pendente, iniciar] = useTransition();

  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">Hoje: {textoDosEquipamentos([...kinds])}. Sem nada marcado, vale para todo equipamento cadastrado.</p>
      <fieldset className="flex flex-wrap gap-4" disabled={!podeEditar || pendente}>
        {TIPOS_DE_EQUIPAMENTO.map((k) => (
          <label key={k} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={kinds.has(k)}
              onChange={(e) => {
                const n = new Set(kinds);
                if (e.target.checked) n.add(k);
                else n.delete(k);
                setKinds(n);
              }}
            />
            {EQUIPAMENTO_ROTULO[k]}
          </label>
        ))}
      </fieldset>
      {podeEditar && (
        <Button
          size="sm"
          disabled={pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await salvarEquipamentosDoTipo(typeId, [...kinds]);
              if (!r.ok) return void toast.error(r.error);
              toast.success("Salvo: para qual equipamento este tipo vale.");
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
