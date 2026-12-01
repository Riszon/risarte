// FILTRO POR CONTA DO PLANO DE CONTAS (AP191, relato OC-00021).
//
// "Filtrar as contas a pagar por conta (ex.: 2.3 Laboratório) em vez de
// fornecedor por fornecedor." A conta escolhida pode ser SINTÉTICA (um grupo,
// como 2.3): ela pega as contas dela e de todas as que estão abaixo dela.
//
// Uma regra só para a lista de Contas a pagar e para o relatório de contas
// pagas (tela, PDF e planilha) — os dois têm de concordar sobre o que é
// "da conta 2.3". Puro e testado: nada de banco, nada de React.

import { compareAccountCodes, parentAccountCode } from "@/lib/finance/accounts";

/**
 * A conta `codigo` está dentro do filtro `filtro`? Vazio = sem filtro.
 * ⚠️ Pelo código com o ponto: "2.3" pega "2.3.01", mas NÃO "2.30" nem "2.31".
 */
export function contaDentroDoFiltro(codigo: string, filtro: string | null | undefined): boolean {
  const f = (filtro ?? "").trim();
  if (!f) return true;
  return codigo === f || codigo.startsWith(`${f}.`);
}

export type OpcaoDeConta = { value: string; label: string; busca: string };

/**
 * As opções do filtro: as contas que APARECEM nos lançamentos e os grupos
 * acima delas, na ordem do plano de contas. Conta sem lançamento nenhum não
 * entra — filtrar por ela daria sempre uma lista vazia.
 *
 * `nomes` vem do plano de contas (código → nome). Grupo sem nome conhecido
 * aparece só com o código, para nunca sumir da lista.
 */
export function opcoesDoFiltroDeConta(
  codigosUsados: Iterable<string>,
  nomes: ReadonlyMap<string, string>
): OpcaoDeConta[] {
  const todos = new Set<string>();
  for (const bruto of codigosUsados) {
    let c: string | null = (bruto ?? "").trim() || null;
    while (c) {
      todos.add(c);
      c = parentAccountCode(c);
    }
  }
  return [...todos].sort(compareAccountCodes).map((code) => {
    const nome = nomes.get(code);
    // O recuo mostra a árvore: o grupo à esquerda, as contas dele abaixo.
    const recuo = "  ".repeat(code.split(".").length - 1);
    return {
      value: code,
      label: nome ? `${recuo}${code} · ${nome}` : `${recuo}${code}`,
      busca: `${code} ${nome ?? ""}`,
    };
  });
}

/** O texto da conta escolhida, para o cabeçalho do relatório ("2.3 · Laboratório"). */
export function rotuloDaContaDoFiltro(
  filtro: string,
  nomes: ReadonlyMap<string, string>
): string {
  const nome = nomes.get(filtro);
  return `${nome ? `${filtro} · ${nome}` : filtro} (e as contas abaixo dela)`;
}
