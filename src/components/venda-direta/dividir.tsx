"use client";

// Venda direta v4, entrega 2: montar o pagamento em MAIS DE UMA FORMA. Cada
// linha é uma parte; a última completa o total sozinha. As regras são de
// `src/lib/venda-direta-dividida.ts` (o servidor confere de novo).

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { formatBRL, parseBRLToCents } from "@/lib/pricing";
import { ONDE_RECEBE, ROTULO_DE_ONDE_RECEBE } from "@/lib/venda-direta-caixa";
import type { MetodoVendaNova } from "@/lib/venda-direta-meios";
import { NOME_DA_PARTE, meiosDaDivisao, vencimentoInicial, vezesDaParte, type ParteDaVenda } from "@/lib/venda-direta-dividida";
import type { CommercialRule } from "@/lib/commercial";

/** A parte na tela: a `chave` mantém o texto digitado na linha certa ao tirar outra. */
export type ParteNaTela = ParteDaVenda & { chave: number };

const campo = "h-9 rounded-lg border border-input bg-background px-2 text-sm";

export function novaParte(meio: MetodoVendaNova, regra: CommercialRule, hoje: string, chave: number): ParteNaTela {
  return { chave, meio, valorCents: 0, vezes: vezesDaParte(meio, 0, regra)[0] ?? 1, vencimento: vencimentoInicial(meio, hoje) };
}

function Valor({ rotulo, valorCents, mudar }: { rotulo: string; valorCents: number; mudar: (c: number) => void }) {
  const [texto, setTexto] = useState(valorCents > 0 ? (valorCents / 100).toFixed(2).replace(".", ",") : "");
  return (
    <input
      aria-label={rotulo}
      inputMode="decimal"
      placeholder="R$"
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        mudar(Math.max(0, parseBRLToCents(e.target.value) ?? 0));
      }}
      className={`${campo} w-28 text-right tabular-nums`}
    />
  );
}

export function DividirPagamento({
  partes,
  mudar,
  regra,
  cardMachine,
  isManager,
  hoje,
  totalCents,
  erros,
}: {
  /** Já com a última completada. */
  partes: ParteNaTela[];
  mudar: (partes: ParteNaTela[]) => void;
  regra: CommercialRule;
  cardMachine: boolean;
  isManager: boolean;
  hoje: string;
  totalCents: number;
  erros: string[];
}) {
  const meios = meiosDaDivisao(regra, cardMachine);
  const trocar = (i: number, x: Partial<ParteDaVenda>) => mudar(partes.map((p, k) => (k === i ? { ...p, ...x } : p)));

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Cada linha é uma parte do pagamento. A última completa o total de <strong>{formatBRL(totalCents)}</strong> sozinha.
      </p>
      <ul className="space-y-2">
        {partes.map((p, i) => {
          const ultima = i === partes.length - 1;
          const vezes = vezesDaParte(p.meio, p.valorCents, regra);
          const n = i + 1;
          return (
            <li key={p.chave} className="flex flex-wrap items-center gap-2 rounded-lg border p-2">
              <select
                aria-label={`Forma da ${n}ª parte`}
                value={p.meio}
                onChange={(e) => {
                  const meio = e.target.value as MetodoVendaNova;
                  trocar(i, { meio, vezes: vezesDaParte(meio, p.valorCents, regra)[0] ?? 1, vencimento: vencimentoInicial(meio, hoje) });
                }}
                className={`${campo} min-w-0 flex-1 basis-40`}
              >
                {meios.map((m) => (
                  <option key={m} value={m}>
                    {NOME_DA_PARTE[m]} ({ROTULO_DE_ONDE_RECEBE[ONDE_RECEBE[m]]})
                  </option>
                ))}
              </select>
              {ultima ? (
                <span aria-label={`Valor da ${n}ª parte`} className="w-28 text-right text-sm font-semibold tabular-nums">
                  {formatBRL(Math.max(0, p.valorCents))}
                </span>
              ) : (
                <Valor rotulo={`Valor da ${n}ª parte`} valorCents={p.valorCents} mudar={(c) => trocar(i, { valorCents: c })} />
              )}
              {vezes.length > 1 || !vezes.includes(p.vezes) ? (
                <select
                  aria-label={`Vezes da ${n}ª parte`}
                  value={p.vezes}
                  onChange={(e) => trocar(i, { vezes: Number(e.target.value) })}
                  className={campo}
                >
                  {!vezes.includes(p.vezes) && <option value={p.vezes}>{p.vezes}× (não aceito)</option>}
                  {vezes.map((v) => (
                    <option key={v} value={v}>
                      {v === 1 ? "1×" : `${v}× de ${formatBRL(Math.floor(Math.max(0, p.valorCents) / v))}`}
                    </option>
                  ))}
                </select>
              ) : null}
              <input
                type="date"
                aria-label={`${p.vezes > 1 ? "1º vencimento" : "Vencimento"} da ${n}ª parte`}
                value={p.vencimento}
                min={hoje}
                onChange={(e) => trocar(i, { vencimento: e.target.value })}
                className={campo}
              />
              {partes.length > 2 && (
                <button
                  type="button"
                  aria-label={`Tirar a ${n}ª parte`}
                  onClick={() => mudar(partes.filter((_, k) => k !== i))}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              )}
              {p.meio === "permuta" && !isManager && (
                <p className="basis-full text-[11px] text-muted-foreground">Só o Gerente confirma o recebimento da permuta.</p>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
        onClick={() => {
          const usadas = partes.map((p) => p.meio);
          const meio = meios.find((m) => !usadas.includes(m)) ?? meios[0];
          mudar([...partes, novaParte(meio, regra, hoje, Math.max(...partes.map((p) => p.chave)) + 1)]);
        }}
      >
        <Plus className="size-3.5" /> Adicionar outra forma
      </button>
      {erros.length > 0 && (
        <ul className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {erros.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
