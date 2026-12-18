"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  CATEGORIAS,
  CATEGORIA_ROTULO,
  VINCULOS,
  VINCULO_ROTULO,
  textoDoPublico,
} from "@/lib/documentos/pessoas";
import { salvarPublicoDoTipo } from "../../actions";

/**
 * PARA QUEM O TIPO VALE (DOC5a, H2): só nos tipos de profissional e de
 * trabalhador. Nada marcado numa lista = vale para todos daquela lista.
 * "Só quando informado": o documento só é pedido de quem for marcado na tela
 * Equipe (especialidade, sedação, dosímetro).
 */
export function ValeParaQuem({
  typeId,
  categorias,
  vinculos,
  soQuandoInformado,
  podeEditar,
}: {
  typeId: string;
  categorias: string[];
  vinculos: string[];
  soQuandoInformado: boolean;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [cats, setCats] = useState<Set<string>>(new Set(categorias));
  const [vins, setVins] = useState<Set<string>>(new Set(vinculos));
  const [sob, setSob] = useState(soQuandoInformado);
  const [pendente, iniciar] = useTransition();

  const alternar = (conjunto: Set<string>, definir: (s: Set<string>) => void, chave: string, marcado: boolean) => {
    const n = new Set(conjunto);
    if (marcado) n.add(chave);
    else n.delete(chave);
    definir(n);
  };

  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        Hoje: {textoDoPublico({ categorias: [...cats], vinculos: [...vins], soQuandoInformado: sob })}. Sem nada marcado numa linha, vale para
        todos daquela linha.
      </p>
      <fieldset className="flex flex-wrap gap-4" disabled={!podeEditar || pendente}>
        <legend className="mb-1 text-xs text-muted-foreground">Categoria profissional</legend>
        {CATEGORIAS.map((c) => (
          <label key={c} className="flex items-center gap-2">
            <input type="checkbox" checked={cats.has(c)} onChange={(e) => alternar(cats, setCats, c, e.target.checked)} />
            {CATEGORIA_ROTULO[c]}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-4" disabled={!podeEditar || pendente}>
        <legend className="mb-1 text-xs text-muted-foreground">Vínculo (da ficha em Risartanos)</legend>
        {VINCULOS.map((v) => (
          <label key={v} className="flex items-center gap-2">
            <input type="checkbox" checked={vins.has(v)} onChange={(e) => alternar(vins, setVins, v, e.target.checked)} />
            {VINCULO_ROTULO[v]}
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2">
        <input type="checkbox" disabled={!podeEditar || pendente} checked={sob} onChange={(e) => setSob(e.target.checked)} />
        Só quando informado para a pessoa (nem todos têm)
      </label>
      {podeEditar && (
        <Button
          size="sm"
          disabled={pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await salvarPublicoDoTipo({ typeId, categorias: [...cats], vinculos: [...vins], soQuandoInformado: sob });
              if (!r.ok) return void toast.error(r.error);
              toast.success("Salvo: para quem este tipo vale.");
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
