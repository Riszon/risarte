"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { rotuloCurtoDaFuncao, textoDoLugar, type LugarDoPublico } from "@/lib/documentos/normativos";
import { USER_ROLES, type UserRole } from "@/lib/roles";
import { salvarPublico } from "../actions";

type Unidade = { id: string; name: string; state: string | null; city: string | null; is_franchisor: boolean };

/**
 * O público é uma REGRA (seção 3.1): funções + lugares. Quem ganhar a função
 * depois recebe o documento para ler sozinho. Depois de publicado, só quem
 * aprova muda (muda quem precisa ler).
 */
export function Publico(props: {
  codigo: string;
  normId: string;
  resumo: string;
  funcoes: UserRole[];
  lugares: LugarDoPublico[];
  paraPacientes: boolean;
  unidades: Unidade[];
  podeMudar: boolean;
  publicado: boolean;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [funcoes, setFuncoes] = useState<UserRole[]>(props.funcoes);
  const [lugares, setLugares] = useState<LugarDoPublico[]>(props.lugares);
  const [paraPacientes, setParaPacientes] = useState(props.paraPacientes);
  const [nivel, setNivel] = useState<"rede" | "estado" | "municipio" | "unidade">("unidade");
  const [uf, setUf] = useState("PR");
  const [cidade, setCidade] = useState("");
  const [unidade, setUnidade] = useState(props.unidades[0]?.id ?? "");
  const [pendente, iniciar] = useTransition();
  const nome = (id: string) => props.unidades.find((u) => u.id === id)?.name ?? "Unidade";

  if (!editando) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">{props.resumo}</p>
        {props.podeMudar && (
          <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
            Definir o público
          </Button>
        )}
      </div>
    );
  }

  function acrescentar() {
    let novo: LugarDoPublico | null = null;
    if (nivel === "rede") novo = { level: "rede" };
    if (nivel === "estado" && /^[A-Za-z]{2}$/.test(uf)) novo = { level: "estado", state: uf.toUpperCase() };
    if (nivel === "municipio" && /^[A-Za-z]{2}$/.test(uf) && cidade.trim())
      novo = { level: "municipio", state: uf.toUpperCase(), city: cidade.trim() };
    if (nivel === "unidade" && unidade) novo = { level: "unidade", clinic_id: unidade };
    if (!novo) return void toast.error("Complete o lugar.");
    const chave = JSON.stringify(novo);
    if (lugares.some((l) => JSON.stringify(l) === chave)) return;
    setLugares([...lugares, novo]);
  }

  function salvar() {
    if (lugares.length === 0) return void toast.error("Escolha pelo menos um lugar.");
    if (props.publicado && !window.confirm("Mudar o público muda quem precisa ler este documento. Confirmar?")) return;
    iniciar(async () => {
      const r = await salvarPublico({ codigo: props.codigo, normId: props.normId, funcoes, lugares, paraPacientes });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Público salvo.");
      setEditando(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">Funções</p>
        <p className="text-xs text-muted-foreground">Nenhuma marcada = todas as funções.</p>
        <div className="grid gap-1 sm:grid-cols-3">
          {USER_ROLES.map((r) => (
            <label key={r} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={funcoes.includes(r)}
                onChange={(e) => setFuncoes(e.target.checked ? [...funcoes, r] : funcoes.filter((x) => x !== r))}
              />
              {rotuloCurtoDaFuncao(r)}
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Lugares</p>
        <ul className="flex flex-wrap gap-2">
          {lugares.map((l, i) => (
            <li key={i} className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs">
              {textoDoLugar(l, nome)}
              <button type="button" aria-label="Tirar" onClick={() => setLugares(lugares.filter((_, j) => j !== i))}>
                <X className="size-3" />
              </button>
            </li>
          ))}
          {lugares.length === 0 && <li className="text-xs text-muted-foreground">Nenhum lugar ainda.</li>}
        </ul>
        <div className="flex flex-wrap items-end gap-2">
          <select
            className="h-9 rounded-md border bg-transparent px-2 text-sm"
            value={nivel}
            onChange={(e) => setNivel(e.target.value as typeof nivel)}
          >
            <option value="rede">A rede toda</option>
            <option value="estado">Um estado</option>
            <option value="municipio">Um município</option>
            <option value="unidade">Uma unidade</option>
          </select>
          {(nivel === "estado" || nivel === "municipio") && (
            <Input className="w-16" value={uf} onChange={(e) => setUf(e.target.value)} maxLength={2} placeholder="UF" />
          )}
          {nivel === "municipio" && (
            <Input className="w-48" value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Município" />
          )}
          {nivel === "unidade" && (
            <select
              className="h-9 max-w-xs rounded-md border bg-transparent px-2 text-sm"
              value={unidade}
              onChange={(e) => setUnidade(e.target.value)}
            >
              {props.unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                  {u.is_franchisor ? " (Franqueadora)" : ""}
                </option>
              ))}
            </select>
          )}
          <Button size="sm" variant="outline" onClick={acrescentar}>
            <Plus className="size-4" />
            Acrescentar
          </Button>
        </div>
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={paraPacientes} onChange={(e) => setParaPacientes(e.target.checked)} />
        <span>
          Orientação para pacientes
          <span className="block text-xs text-muted-foreground">
            Não pede confirmação de leitura: a equipe do público acima imprime e entrega ao paciente.
          </span>
        </span>
      </label>

      <div className="flex gap-2">
        <Button onClick={salvar} disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar o público"}
        </Button>
        <Button variant="ghost" disabled={pendente} onClick={() => setEditando(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
