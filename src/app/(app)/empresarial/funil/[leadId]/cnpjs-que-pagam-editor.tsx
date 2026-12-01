"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCnpj } from "@/lib/masks";
import {
  MAX_CNPJS_NA_LISTA,
  lerListaDeCnpjs,
  problemasDosCnpjs,
  quantidadeDaParte,
  sobraDoPrincipal,
  type CnpjDaLista,
} from "@/lib/empresarial/cnpjs-que-pagam";
import { Campo, selectClass } from "./campos";

type Linha = { doc: string; nome: string; titulares: string; dependentes: string };

const paraLinha = (c: CnpjDaLista): Linha => ({
  doc: formatCnpj(c.docNumber),
  nome: c.nickname,
  titulares: String(c.holders),
  dependentes: c.dependents > 0 ? String(c.dependents) : "",
});
const VAZIA: Linha = { doc: "", nome: "", titulares: "", dependentes: "" };

/**
 * "UMA EMPRESA OU UM CONJUNTO DE CNPJs?" E A LISTA DOS CNPJs QUE PAGAM (1052,
 * pedido do dono 01/12/2026).
 *
 * A pergunta já existia, mas não havia onde dizer QUAIS CNPJs. A lista leva
 * os OUTROS: o CNPJ do lead é o principal e fica com o que sobra da
 * quantidade da proposta — assim a soma fecha sozinha. Vai no mesmo
 * formulário da proposta (campos `cnpj_*_i`), gravada junto com ela.
 */
export function CnpjsQuePagam({
  modeloInicial,
  listaInicial,
  cnpjPrincipal,
  titulares,
  dependentes,
}: {
  modeloInicial: "unico" | "por_cnpj";
  /** Nulo = a migração 1052 ainda não rodou neste banco: a lista não aparece. */
  listaInicial: CnpjDaLista[] | null;
  cnpjPrincipal: string | null;
  /** Os titulares da proposta, como estão na tela agora. */
  titulares: number | null;
  /** Os dependentes da proposta (0 quando não entram). */
  dependentes: number;
}) {
  const [modelo, setModelo] = useState(modeloInicial);
  const [linhas, setLinhas] = useState<Linha[]>(
    listaInicial && listaInicial.length > 0 ? listaInicial.map(paraLinha) : [{ ...VAZIA }]
  );
  const mudar = (i: number, campo: keyof Linha, valor: string) =>
    setLinhas((atual) => atual.map((l, k) => (k === i ? { ...l, [campo]: valor } : l)));

  const lista = lerListaDeCnpjs(
    linhas.map((l) => ({
      doc: l.doc,
      nome: l.nome,
      titulares: Number.parseInt(l.titulares || "0", 10) || 0,
      dependentes: Number.parseInt(l.dependentes || "0", 10) || 0,
    }))
  );
  const proposta = { principal: cnpjPrincipal, titulares, dependentes };
  const problemas = problemasDosCnpjs(lista, proposta);
  const sobra = sobraDoPrincipal(lista, proposta);
  const comLista = modelo === "por_cnpj" && listaInicial !== null;

  return (
    <>
      <Campo id="billing_model" rotulo="Uma empresa ou um conjunto de CNPJs?">
        <select
          id="billing_model"
          name="billing_model"
          value={modelo}
          onChange={(e) => setModelo(e.target.value as "unico" | "por_cnpj")}
          className={selectClass}
        >
          <option value="unico">Uma empresa (um CNPJ)</option>
          <option value="por_cnpj">Conjunto de CNPJs</option>
        </select>
      </Campo>

      {/* Marca que a lista estava na tela: sem ela, o salvar não toca na lista. */}
      {listaInicial !== null && <input type="hidden" name="cnpjs_na_tela" value="1" />}

      {comLista && (
        <div className="space-y-2 rounded-md border p-3 @md:col-span-2">
          <div>
            <p className="text-sm font-medium">CNPJs que pagam</p>
            <p className="text-xs text-muted-foreground">
              Liste os <strong>outros</strong> CNPJs do grupo que vão pagar, com quantos titulares e
              dependentes cada um tem. O CNPJ do lead é o principal e fica com o que sobrar. Cada
              CNPJ terá a sua cobrança, já no 1º pagamento.
            </p>
          </div>

          <div className="rounded-md bg-muted/40 px-2 py-1.5 text-xs">
            <strong>Principal:</strong>{" "}
            {cnpjPrincipal ? formatCnpj(cnpjPrincipal) : "CNPJ do lead ainda não preenchido"}
            {titulares != null ? (
              sobra.holders > 0 || sobra.dependents > 0 ? (
                <> · fica com {quantidadeDaParte(sobra)}</>
              ) : (
                <> · sem titulares (não terá cobrança)</>
              )
            ) : (
              <> · informe os titulares da proposta para ver o que sobra</>
            )}
          </div>

          <div className="space-y-2">
            {linhas.map((l, i) => (
              <div
                key={i}
                className="grid gap-2 @md:grid-cols-[11rem_1fr_6rem_6rem_auto] @md:items-end"
              >
                <div>
                  <label htmlFor={`cnpj_doc_${i}`} className="text-xs text-muted-foreground">
                    CNPJ
                  </label>
                  <Input
                    id={`cnpj_doc_${i}`}
                    name={`cnpj_doc_${i}`}
                    inputMode="numeric"
                    placeholder="00.000.000/0000-00"
                    value={l.doc}
                    onChange={(e) => mudar(i, "doc", formatCnpj(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor={`cnpj_nome_${i}`} className="text-xs text-muted-foreground">
                    Razão social ou apelido
                  </label>
                  <Input
                    id={`cnpj_nome_${i}`}
                    name={`cnpj_nome_${i}`}
                    maxLength={120}
                    value={l.nome}
                    onChange={(e) => mudar(i, "nome", e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`cnpj_tit_${i}`} className="text-xs text-muted-foreground">
                    Titulares
                  </label>
                  <Input
                    id={`cnpj_tit_${i}`}
                    name={`cnpj_tit_${i}`}
                    type="number"
                    min={0}
                    value={l.titulares}
                    onChange={(e) => mudar(i, "titulares", e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`cnpj_dep_${i}`} className="text-xs text-muted-foreground">
                    Dependentes
                  </label>
                  <Input
                    id={`cnpj_dep_${i}`}
                    name={`cnpj_dep_${i}`}
                    type="number"
                    min={0}
                    value={l.dependentes}
                    onChange={(e) => mudar(i, "dependentes", e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9"
                  aria-label={`Tirar o CNPJ da linha ${i + 1}`}
                  onClick={() =>
                    setLinhas((atual) =>
                      atual.length > 1 ? atual.filter((_, k) => k !== i) : [{ ...VAZIA }]
                    )
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            disabled={linhas.length >= MAX_CNPJS_NA_LISTA}
            onClick={() => setLinhas((atual) => [...atual, { ...VAZIA }])}
          >
            <Plus className="mr-1 size-3.5" />
            Adicionar CNPJ
          </Button>

          {problemas.length > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Confira antes de salvar: {problemas.join("; ")}.
            </p>
          )}
          {lista.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Sem nenhum CNPJ na lista, a proposta segue com um pagamento só, no CNPJ do lead.
            </p>
          )}
        </div>
      )}
    </>
  );
}
