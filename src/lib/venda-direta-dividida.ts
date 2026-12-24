// Venda direta v4, entrega 2 (docs/comercial/VENDA-DIRETA-V4-PLANO.md, §3):
// o cliente paga em MAIS DE UMA FORMA. Regra pura: nada aqui grava.
//
// Cada PARTE (forma, valor, vezes, 1º vencimento) vira parcelas com meio
// próprio (4011). A venda guarda a forma PRINCIPAL, a que manda na regra
// comercial (`condicoesDaDivisao`). A última parte completa o total.
import { minInstallmentCentsFor, type CommercialRule, type PaymentMethod } from "@/lib/commercial";
import { addMonths, buildSchedule, type ScheduleEntry } from "@/lib/payments";
import { meioParaARegra, meiosDaVendaNova, type MetodoVendaNova } from "@/lib/venda-direta-meios";

export type ParteDaVenda = {
  meio: MetodoVendaNova;
  valorCents: number;
  vezes: number;
  /** 'aaaa-mm-dd'. */
  vencimento: string;
};

type Regra = Pick<CommercialRule, "maxInstallments" | "allowedMethods" | "minInstallmentByMethod">;

export const NOME_DA_PARTE: Record<MetodoVendaNova, string> = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  cartao: "Cartão à vista",
  cartao_parcelado_asaas: "Cartão parcelado",
  cartao_parcelado: "Cartão na maquininha",
  boleto: "Boleto",
  permuta: "Permuta",
};
const ORDEM: MetodoVendaNova[] = ["dinheiro", "pix", "cartao", "cartao_parcelado_asaas", "cartao_parcelado", "boleto", "permuta"];

const reais = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");

/**
 * As formas de uma parte. A permuta aparece para todos que fecham a venda (D3:
 * a Recepção monta; só o Gerente confirma o recebimento dela).
 */
export function meiosDaDivisao(regra: Regra, cardMachine: boolean): MetodoVendaNova[] {
  const permitidos = meiosDaVendaNova({ installments: 2, isManager: true, cardMachine, allowed: regra.allowedMethods });
  return ORDEM.filter((m) => permitidos.includes(m));
}

/** Em quantas vezes a parte pode ser (o máximo e a parcela mínima valem por parte). */
export function vezesDaParte(meio: MetodoVendaNova, valorCents: number, regra: Regra): number[] {
  if (meio === "permuta" || meio === "cartao") return [1];
  const minimo = meio === "cartao_parcelado_asaas" || meio === "cartao_parcelado" ? 2 : 1;
  const teto = Math.min(Math.max(1, regra.maxInstallments ?? 12), meio === "cartao_parcelado_asaas" ? 21 : 48);
  const parcelaMinima = minInstallmentCentsFor(regra, meioParaARegra(meio) as PaymentMethod | null);
  const out: number[] = [];
  for (let n = minimo; n <= teto; n++) {
    if (n > 1 && parcelaMinima && valorCents > 0 && Math.ceil(valorCents / n) < parcelaMinima) break;
    out.push(n);
  }
  return out;
}

/** O 1º vencimento que já vem marcado: hoje; no cartão parcelado, até o dia 28. */
export function vencimentoInicial(meio: MetodoVendaNova, hoje: string): string {
  return meio === "cartao_parcelado_asaas" && Number(hoje.slice(8, 10)) > 28 ? `${addMonths(hoje, 1).slice(0, 7)}-01` : hoje;
}

/** Acerta a última parte para o total fechar (pode dar zero ou menos: é erro). */
export function completarAUltima<P extends ParteDaVenda>(partes: P[], totalCents: number): P[] {
  if (partes.length === 0) return partes;
  const outras = partes.slice(0, -1).reduce((s, p) => s + p.valorCents, 0);
  return [...partes.slice(0, -1), { ...partes[partes.length - 1], valorCents: totalCents - outras }];
}

/**
 * A forma principal e as vezes que a venda guarda.
 * D4: o desconto à vista automático (1×) só quando TUDO é hoje, em Pix ou
 * dinheiro. Fora disso a venda conta como parcelada (2× ou mais), que não tem
 * desconto automático. A permuta nunca é a principal: ela é do Gerente.
 */
export function condicoesDaDivisao(partes: ParteDaVenda[], hoje: string): { paymentMethod: MetodoVendaNova | null; installments: number } {
  const semPermuta = partes.filter((p) => p.meio !== "permuta");
  if (semPermuta.length === 0) return { paymentMethod: null, installments: 1 };
  const principal = [...semPermuta].sort((a, b) => b.vezes - a.vezes || b.valorCents - a.valorCents)[0];
  const tudoAVista = partes.every((p) => (p.meio === "pix" || p.meio === "dinheiro") && p.vezes === 1 && p.vencimento <= hoje);
  return { paymentMethod: principal.meio, installments: tudoAVista ? 1 : Math.max(2, principal.vezes) };
}

/** O que impede gravar a divisão (vazio = pode). `totalCents` nulo = não confere a soma. */
export function errosDaDivisao(
  partes: ParteDaVenda[],
  totalCents: number | null,
  regra: Regra,
  o: { cardMachine: boolean; hoje: string }
): string[] {
  const erros: string[] = [];
  if (partes.length < 2) return ["Escolha pelo menos duas formas de pagamento, ou volte para uma forma só."];
  const meios = meiosDaDivisao(regra, o.cardMachine);
  partes.forEach((p, i) => {
    const nome = `${i + 1}ª parte (${NOME_DA_PARTE[p.meio] ?? p.meio})`;
    if (!meios.includes(p.meio)) erros.push(`${nome}: esta forma não é aceita na unidade.`);
    if (!Number.isInteger(p.valorCents) || p.valorCents <= 0)
      erros.push(i === partes.length - 1 ? "As outras partes já chegam ao total: diminua uma delas ou tire a última." : `${nome}: informe o valor.`);
    else if (!vezesDaParte(p.meio, p.valorCents, regra).includes(p.vezes))
      erros.push(`${nome}: ${p.vezes}× não é aceito para este valor (confira o máximo de parcelas e a parcela mínima).`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.vencimento) || p.vencimento < o.hoje) erros.push(`${nome}: o vencimento não pode ser antes de hoje.`);
    else if (p.meio === "cartao_parcelado_asaas" && Number(p.vencimento.slice(8, 10)) > 28)
      erros.push(`${nome}: o 1º vencimento tem de ser até o dia 28.`);
  });
  if (partes.filter((p) => p.meio === "cartao_parcelado_asaas").length > 1)
    erros.push("Só um cartão parcelado pelo Asaas por venda. O segundo cartão vai à vista ou na maquininha.");
  if (partes.every((p) => p.meio === "permuta")) erros.push("Tudo em permuta não é divisão: escolha Permuta como forma única (Gerente).");
  const soma = partes.reduce((s, p) => s + p.valorCents, 0);
  if (totalCents !== null && soma !== totalCents) erros.push(`As partes somam ${reais(soma)} e a venda é de ${reais(totalCents)}.`);
  return erros;
}

/** As parcelas das partes, na ordem em que foram montadas. */
export function parcelasDaDivisao(partes: ParteDaVenda[]): ScheduleEntry[] {
  return partes
    .flatMap((p) =>
      buildSchedule({ totalCents: p.valorCents, downPaymentCents: 0, installments: p.vezes, firstDueDate: p.vencimento }).map((e) => ({
        ...e,
        paymentMethod: p.meio as string,
      }))
    )
    .map((e, i) => ({ ...e, seq: i + 1 }));
}

// --- a venda já gravada -----------------------------------------------------

export type ParcelaGravada = {
  id: string;
  seq: number;
  meio: string | null;
  valorCents: number;
  pagoCents: number;
  vencimento: string;
  /** em_aberto | parcial | paga (as canceladas ficam fora). */
  status: string;
};

/** A venda tem mais de uma forma de pagamento? */
export function ehDividida(parcelas: { meio: string | null }[] | null | undefined): boolean {
  return new Set((parcelas ?? []).map((p) => p.meio ?? "")).size > 1;
}

const aberta = (p: ParcelaGravada) => p.status === "em_aberto" || p.status === "parcial";

/** As parcelas de cada forma, na ordem da venda. */
export function porForma(parcelas: ParcelaGravada[]): { meio: string; parcelas: ParcelaGravada[] }[] {
  const out: { meio: string; parcelas: ParcelaGravada[] }[] = [];
  for (const p of [...parcelas].sort((a, b) => a.seq - b.seq)) {
    const g = out.find((x) => x.meio === (p.meio ?? ""));
    if (g) g.parcelas.push(p);
    else out.push({ meio: p.meio ?? "", parcelas: [p] });
  }
  return out;
}

/** "Dinheiro R$ 300,00 + Cartão parcelado 3× de R$ 233,33". */
export function resumoDaDivisao(parcelas: { seq: number; meio: string | null; valorCents: number }[]): string {
  const grupos = porForma(parcelas.map((p) => ({ ...p, id: "", pagoCents: 0, vencimento: "", status: "em_aberto" })));
  return grupos
    .map((g) => {
      const nome = NOME_DA_PARTE[g.meio as MetodoVendaNova] ?? g.meio;
      const valores = g.parcelas.map((p) => p.valorCents);
      const total = valores.reduce((s, v) => s + v, 0);
      if (valores.length === 1) return `${nome} ${reais(total)}`;
      const iguais = Math.max(...valores) - Math.min(...valores) < valores.length;
      return iguais ? `${nome} ${valores.length}× de ${reais(valores[0])}` : `${nome} ${reais(total)} em ${valores.length}×`;
    })
    .join(" + ");
}

/**
 * D2: a venda dividida conclui no 1º recebimento, mas continua em "Para
 * receber" enquanto falta alguma parte que vence até hoje. `[]` = nada falta.
 * O cartão parcelado pelo Asaas é UM pagamento só (o link): enquanto ninguém
 * passou o cartão, ele falta, mesmo com o 1º vencimento no mês que vem.
 */
export function partesQueFaltamHoje(parcelas: ParcelaGravada[], hoje: string): ParcelaGravada[] {
  if (!ehDividida(parcelas)) return [];
  const doCartao = parcelas.filter((p) => p.meio === "cartao_parcelado_asaas");
  const cartaoNaoPassou = doCartao.length > 0 && doCartao.every(aberta);
  return parcelas
    .filter((p) => (p.meio === "cartao_parcelado_asaas" ? cartaoNaoPassou : aberta(p) && p.vencimento <= hoje))
    .sort((a, b) => a.seq - b.seq);
}

/** A parcela que se recebe AGORA de uma forma: a primeira em aberto. */
export function daVezNaForma(parcelas: ParcelaGravada[]): ParcelaGravada | null {
  return [...parcelas].sort((a, b) => a.seq - b.seq).find(aberta) ?? null;
}
