/**
 * OS CNPJs QUE PAGAM JÁ NO FECHAMENTO (1052, pedido do dono 01/12/2026).
 *
 * A proposta de "conjunto de CNPJs" lista os OUTROS CNPJs que pagam; o CNPJ do
 * lead é o principal e fica com o que sobra da quantidade contratada. O 1º
 * pagamento é registrado por CNPJ, e o selo do lead só marca com todos pagos
 * (D2). Quem diz quais são as partes é o banco (`lead_paying_parts`); aqui
 * moram as contas da tela: a conferência da lista, a divisão sugerida (D1), a
 * soma que tem de fechar e a frase do contrato (D3).
 *
 * Funções puras, com teste (`cnpjs-que-pagam.test.ts`).
 */
import { formatCnpj } from "@/lib/masks";

/** Uma linha da lista, como a tela digita. */
export type CnpjDaLista = {
  docNumber: string;
  nickname: string;
  holders: number;
  dependents: number;
};

/** Uma parte que paga, como o banco devolve (`lead_paying_parts`). */
export type ParteQuePaga = {
  leadDocumentId: string | null;
  isPrimary: boolean;
  docNumber: string;
  nickname: string;
  holders: number;
  dependents: number;
  pays: boolean;
};

export const MAX_CNPJS_NA_LISTA = 40;

const soDigitos = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

/** Limpa o que veio da tela: tira linha vazia, deixa o CNPJ só com dígitos. */
export function lerListaDeCnpjs(
  bruto: readonly { doc: string | null; nome: string | null; titulares: number | null; dependentes: number | null }[]
): CnpjDaLista[] {
  return bruto
    .map((l) => ({
      docNumber: soDigitos(l.doc),
      nickname: (l.nome ?? "").trim(),
      holders: Math.max(0, Math.floor(l.titulares ?? 0)),
      dependents: Math.max(0, Math.floor(l.dependentes ?? 0)),
    }))
    .filter((l) => l.docNumber !== "" || l.nickname !== "" || l.holders > 0 || l.dependents > 0);
}

/**
 * O que está errado na lista. Vazio = pode gravar. É a mesma conferência do
 * banco (`save_lead_documents`), dita para quem está na tela.
 */
export function problemasDosCnpjs(
  lista: readonly CnpjDaLista[],
  proposta: {
    /** O CNPJ do lead (o principal). */
    principal: string | null;
    /** Titulares da proposta; nulo = ainda não informado. */
    titulares: number | null;
    /** Dependentes da proposta (0 quando não entram). */
    dependentes: number;
  }
): string[] {
  const problemas: string[] = [];
  const principal = soDigitos(proposta.principal);
  const vistos = new Set<string>();
  lista.forEach((l, i) => {
    const n = i + 1;
    if (l.docNumber.length !== 14) problemas.push(`linha ${n}: o CNPJ precisa ter 14 dígitos`);
    else if (l.docNumber === principal) {
      problemas.push(`linha ${n}: este é o CNPJ principal (o do lead); ele já entra sozinho`);
    } else if (vistos.has(l.docNumber)) problemas.push(`linha ${n}: CNPJ repetido`);
    vistos.add(l.docNumber);
    if (!l.nickname) problemas.push(`linha ${n}: informe a razão social ou o apelido`);
    if (l.holders < 1) problemas.push(`linha ${n}: informe quantos titulares (pelo menos 1)`);
  });
  if (lista.length > MAX_CNPJS_NA_LISTA) {
    problemas.push(`a lista vai até ${MAX_CNPJS_NA_LISTA} CNPJs`);
  }
  const titulares = lista.reduce((s, l) => s + l.holders, 0);
  const dependentes = lista.reduce((s, l) => s + l.dependents, 0);
  if (proposta.titulares != null && titulares > proposta.titulares) {
    problemas.push(
      `os CNPJs somam ${titulares} titulares, e a proposta tem ${proposta.titulares}`
    );
  }
  if (dependentes > 0 && dependentes > proposta.dependentes) {
    problemas.push(
      `os CNPJs somam ${dependentes} dependentes, e a proposta tem ${proposta.dependentes}`
    );
  }
  return problemas;
}

/** O que sobra para o CNPJ principal — o mesmo que o banco calcula. */
export function sobraDoPrincipal(
  lista: readonly CnpjDaLista[],
  proposta: { titulares: number | null; dependentes: number }
): { holders: number; dependents: number } {
  const titulares = lista.reduce((s, l) => s + l.holders, 0);
  const dependentes = lista.reduce((s, l) => s + l.dependents, 0);
  return {
    holders: Math.max(0, (proposta.titulares ?? 0) - titulares),
    dependents: Math.max(0, proposta.dependentes - dependentes),
  };
}

/** As recusas do banco da 1052, ditas para quem está na tela. */
export function recusaDosCnpjs(mensagem: string | null | undefined): string | null {
  const m = mensagem ?? "";
  if (m.includes("DOC_HAS_PAYMENT")) {
    return "Um CNPJ que saiu da lista já tem pagamento registrado. Desfaça o pagamento dele (aba Envio e selos) antes de tirá-lo.";
  }
  if (m.includes("DOC_IS_PRIMARY")) return "O CNPJ do lead é o principal: ele não entra na lista dos outros CNPJs.";
  if (m.includes("DOC_DUPLICATED")) return "Há CNPJ repetido na lista.";
  if (m.includes("DOC_NAME_REQUIRED")) return "Informe a razão social ou o apelido de cada CNPJ.";
  if (m.includes("DOC_HOLDERS_REQUIRED")) return "Cada CNPJ da lista precisa de pelo menos 1 titular.";
  if (m.includes("DOCS_ABOVE_HOLDERS")) return "Os CNPJs somam mais titulares do que a proposta tem.";
  if (m.includes("DOCS_ABOVE_DEPENDENTS")) return "Os CNPJs somam mais dependentes do que a proposta tem.";
  if (m.includes("DOC_INVALID") || m.includes("DOCS_INVALID")) return "Confira os CNPJs da lista: cada um precisa ter 14 dígitos.";
  if (m.includes("PART_NOT_FOUND")) return "Este CNPJ não está mais entre os que pagam nesta proposta. Atualize a tela.";
  if (m.includes("VALUE_REQUIRED")) return "Informe o valor pago.";
  if (m.includes("PAID_ON_INVALID")) return "A data do pagamento não pode ser no futuro.";
  if (m.includes("METHOD_INVALID")) return "Escolha a forma de pagamento.";
  if (m.includes("DOCUMENT_NOT_FOUND")) return "Não achei o documento deste CNPJ na empresa. Avise o suporte.";
  return null;
}

/**
 * D1 — A DIVISÃO SUGERIDA. A implantação é uma mensalidade de cada adesão: a
 * parte dos titulares se divide pelos titulares de cada CNPJ, e a dos
 * dependentes pelos dependentes. Os centavos que sobram do arredondamento vão
 * para quem tem o maior resto, e a soma fecha SEMPRE com o total.
 *
 * Sem quantidade nenhuma (valor fixo sem titulares), divide em partes iguais.
 */
export function dividirImplantacao(entrada: {
  totalCents: number;
  /** Quanto do total é dos titulares; nulo = tudo (valor fixo). */
  titularesCents: number | null;
  partes: readonly Pick<ParteQuePaga, "holders" | "dependents" | "pays">[];
}): number[] {
  const { partes } = entrada;
  const total = Math.max(0, Math.round(entrada.totalCents));
  const pagam = partes.map((p) => p.pays);
  const titulares = partes.map((p, i) => (pagam[i] ? p.holders : 0));
  const dependentes = partes.map((p, i) => (pagam[i] ? p.dependents : 0));
  const somaT = titulares.reduce((a, b) => a + b, 0);
  const somaD = dependentes.reduce((a, b) => a + b, 0);

  let parteT = Math.min(total, Math.max(0, Math.round(entrada.titularesCents ?? total)));
  let parteD = total - parteT;
  // Sem dependentes para receber a parte deles, ela segue os titulares (e
  // vice-versa): nada do total pode ficar sem dono.
  if (somaD === 0) {
    parteT = total;
    parteD = 0;
  } else if (somaT === 0) {
    parteD = total;
    parteT = 0;
  }

  // O peso exato de cada parte, em centavos (fração).
  let pesos: number[];
  if (somaT === 0 && somaD === 0) {
    const n = pagam.filter(Boolean).length;
    pesos = pagam.map((p) => (p && n > 0 ? total / n : 0));
  } else {
    pesos = partes.map(
      (_, i) =>
        (somaT > 0 ? (parteT * titulares[i]) / somaT : 0) +
        (somaD > 0 ? (parteD * dependentes[i]) / somaD : 0)
    );
  }

  const base = pesos.map((p) => Math.floor(p));
  let falta = total - base.reduce((a, b) => a + b, 0);
  const ordem = pesos
    .map((p, i) => ({ i, resto: p - Math.floor(p) }))
    .filter((x) => pagam[x.i])
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (let k = 0; falta > 0 && ordem.length > 0; k = (k + 1) % ordem.length) {
    base[ordem[k].i] += 1;
    falta -= 1;
  }
  return base;
}

/** O pagamento de uma parte, como a tela conhece. */
export type PagamentoDaParte = {
  leadDocumentId: string | null;
  amountCents: number;
};

/**
 * D1 — A SOMA TEM DE FECHAR. Vale no ÚLTIMO pagamento: os primeiros são
 * livres (o valor pode ser ajustado entre os CNPJs), e ao registrar o que
 * falta a soma precisa bater com a implantação da proposta.
 *
 * Devolve a frase da recusa, ou `null` quando pode registrar. Sem o valor da
 * proposta (preço não gravado) não há com o que comparar, e passa.
 */
export function recusaDaSoma(entrada: {
  partes: readonly Pick<ParteQuePaga, "leadDocumentId" | "pays">[];
  pagamentos: readonly PagamentoDaParte[];
  /** O pagamento que está sendo registrado agora. */
  novo: PagamentoDaParte;
  /** A implantação da proposta; nulo = desconhecida. */
  totalDaPropostaCents: number | null;
  formatar: (cents: number) => string;
}): string | null {
  if (entrada.totalDaPropostaCents == null) return null;
  const valores = new Map<string | null, number>();
  for (const p of entrada.pagamentos) valores.set(p.leadDocumentId, p.amountCents);
  valores.set(entrada.novo.leadDocumentId, entrada.novo.amountCents);
  const quePagam = entrada.partes.filter((p) => p.pays);
  if (!quePagam.every((p) => valores.has(p.leadDocumentId))) return null; // ainda falta CNPJ
  const soma = quePagam.reduce((s, p) => s + (valores.get(p.leadDocumentId) ?? 0), 0);
  if (soma === entrada.totalDaPropostaCents) return null;
  const diferenca = soma - entrada.totalDaPropostaCents;
  return `Com este valor, os CNPJs somam ${entrada.formatar(soma)}, e a implantação da proposta é ${entrada.formatar(
    entrada.totalDaPropostaCents
  )} (${diferenca > 0 ? "sobram" : "faltam"} ${entrada.formatar(Math.abs(diferenca))}). Ajuste este valor, ou corrija o pagamento de outro CNPJ.`;
}

/** "N titulares e M dependentes", para a tela e a proposta impressa. */
export function quantidadeDaParte(p: Pick<ParteQuePaga, "holders" | "dependents">): string {
  const t = `${p.holders} ${p.holders === 1 ? "titular" : "titulares"}`;
  if (p.dependents <= 0) return t;
  return `${t} e ${p.dependents} ${p.dependents === 1 ? "dependente" : "dependentes"}`;
}

/**
 * D3 — A FRASE DO CONTRATO. Entra no fim do campo `{{base_de_cobranca}}`
 * (cláusula quarta), escrita pelo sistema. Sem lista, devolve vazio e o
 * contrato sai como sempre saiu.
 */
export function textoDosCnpjsParticipantes(
  partes: readonly ParteQuePaga[],
  porExtenso: (n: number) => string
): string {
  const quePagam = partes.filter((p) => p.pays);
  if (partes.length < 2 || quePagam.length === 0) return "";
  const item = (p: ParteQuePaga) => {
    const quem = p.isPrimary ? "a CONTRATANTE" : p.nickname;
    const t = `${porExtenso(p.holders)} ${p.holders === 1 ? "Titular" : "Titulares"}`;
    const d =
      p.dependents > 0
        ? ` e ${porExtenso(p.dependents)} ${p.dependents === 1 ? "dependente" : "dependentes"}`
        : "";
    return `${quem}, CNPJ nº ${formatCnpj(p.docNumber)}, com ${t}${d}`;
  };
  return `participam do Programa, por este instrumento, os seguintes CNPJs, sendo a cobrança emitida em separado para cada um deles, pelas adesões a ele vinculadas: ${quePagam
    .map(item)
    .join("; ")}`;
}
