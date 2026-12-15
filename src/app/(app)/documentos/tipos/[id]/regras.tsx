"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { prazoPorExtenso } from "@/lib/documentos/regras";
import { apagarRegra, salvarRegra } from "../../actions";

type Nivel = "rede" | "estado" | "municipio" | "unidade";
export type Regra = {
  id: string;
  level: Nivel;
  state: string | null;
  city: string | null;
  clinic_id: string | null;
  applies: boolean;
  validity_days: number | null;
  note: string | null;
};

const NIVEL: Record<Nivel, string> = { rede: "Rede toda", estado: "Estado", municipio: "Município", unidade: "Unidade" };
const CAMPO = "h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm";

/**
 * ONDE O TIPO VALE — a cascata rede → estado → município → unidade. A regra
 * mais específica que casa com a unidade decide se vale; o prazo é o do nível
 * mais específico que o informou.
 */
export function Regras({
  typeId,
  regras,
  unidades,
  podeEditar,
}: {
  typeId: string;
  regras: Regra[];
  unidades: { id: string; name: string }[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [nivel, setNivel] = useState<Nivel>("estado");
  const [estado, setEstado] = useState("PR");
  const [cidade, setCidade] = useState("");
  const [unidade, setUnidade] = useState(unidades[0]?.id ?? "");
  const [vale, setVale] = useState(true);
  const [dias, setDias] = useState("");
  const [nota, setNota] = useState("");
  const nomeDaUnidade = new Map(unidades.map((u) => [u.id, u.name]));

  function onde(r: Regra) {
    if (r.level === "rede") return "Rede toda";
    if (r.level === "estado") return r.state;
    if (r.level === "municipio") return `${r.city}/${r.state}`;
    return nomeDaUnidade.get(r.clinic_id ?? "") ?? "Unidade";
  }

  function salvar() {
    iniciar(async () => {
      const r = await salvarRegra({
        typeId,
        nivel,
        estado: estado.toUpperCase(),
        cidade,
        clinicId: unidade || null,
        vale,
        dias: dias ? Number(dias) : null,
        nota: nota || null,
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Regra salva.");
      setDias("");
      setNota("");
      router.refresh();
    });
  }

  function apagar(id: string) {
    iniciar(async () => {
      const r = await apagarRegra(id);
      if (!r.ok) return void toast.error(r.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 text-sm">
      {regras.length === 0 ? (
        <p className="text-muted-foreground">Sem regras: vale em toda unidade, com o prazo do tipo.</p>
      ) : (
        <ul className="divide-y">
          {regras.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="text-xs text-muted-foreground">{NIVEL[r.level]}:</span> <strong>{onde(r)}</strong> ·{" "}
                {r.applies ? "vale" : "não vale"}
                {r.validity_days ? ` · prazo ${prazoPorExtenso(r.validity_days)}` : ""}
                {r.note && <span className="block text-xs text-muted-foreground">{r.note}</span>}
              </span>
              {podeEditar && (
                <Button size="xs" variant="ghost" disabled={pendente} onClick={() => apagar(r.id)}>
                  Apagar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {podeEditar && (
        <div className="grid gap-2 rounded-lg bg-muted/40 p-3 sm:grid-cols-3">
          <select aria-label="Nível" className={CAMPO} value={nivel} onChange={(e) => setNivel(e.target.value as Nivel)}>
            {Object.entries(NIVEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {(nivel === "estado" || nivel === "municipio") && (
            <Input aria-label="UF" maxLength={2} value={estado} onChange={(e) => setEstado(e.target.value)} placeholder="UF" />
          )}
          {nivel === "municipio" && <Input aria-label="Cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Cidade" />}
          {nivel === "unidade" && (
            <select aria-label="Unidade" className={CAMPO} value={unidade} onChange={(e) => setUnidade(e.target.value)}>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
          <select aria-label="Vale?" className={CAMPO} value={vale ? "sim" : "nao"} onChange={(e) => setVale(e.target.value === "sim")}>
            <option value="sim">Vale aqui</option>
            <option value="nao">Não vale aqui</option>
          </select>
          <Input aria-label="Prazo em dias" type="number" min={1} max={7300} value={dias} onChange={(e) => setDias(e.target.value)} placeholder="Prazo (dias), se diferente" />
          <Input aria-label="Base ou observação" className="sm:col-span-2" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Base legal ou observação" />
          <Button size="sm" disabled={pendente} onClick={salvar}>
            Salvar regra
          </Button>
        </div>
      )}
    </div>
  );
}
