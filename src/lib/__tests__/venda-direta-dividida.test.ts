import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  completarAUltima,
  condicoesDaDivisao,
  daVezNaForma,
  ehDividida,
  errosDaDivisao,
  meiosDaDivisao,
  parcelasDaDivisao,
  partesQueFaltamHoje,
  resumoDaDivisao,
  vencimentoInicial,
  vezesDaParte,
  type ParcelaGravada,
  type ParteDaVenda,
} from "@/lib/venda-direta-dividida";
import { cobrancasDaVez, comprovanteDaVenda, fechoDaVenda } from "@/lib/venda-direta-caixa";
import { erroDoBloco } from "@/lib/asaas/parcelado";

// Venda direta v4, entrega 2 (docs/comercial/VENDA-DIRETA-V4-PLANO.md, §3).
const hoje = "2026-12-10";
const regra = { maxInstallments: 12, allowedMethods: null, minInstallmentByMethod: {} } as never;
const o = { cardMachine: true, hoje };
const parte = (meio: ParteDaVenda["meio"], valorCents: number, vezes = 1, vencimento = hoje): ParteDaVenda => ({ meio, valorCents, vezes, vencimento });
const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("montar a divisão", () => {
  it("oferece as seis formas que o dono pediu, e a permuta também para a Recepção (D3)", () => {
    const m = meiosDaDivisao(regra, true);
    for (const x of ["dinheiro", "pix", "cartao", "cartao_parcelado_asaas", "boleto", "permuta"]) expect(m).toContain(x);
    expect(meiosDaDivisao(regra, false)).not.toContain("cartao_parcelado");
  });
  it("o exemplo do plano: R$ 300 em dinheiro + R$ 700 em 3× no cartão", () => {
    const p = completarAUltima([parte("dinheiro", 30000), parte("cartao_parcelado_asaas", 1, 3)], 100000);
    expect(p[1].valorCents).toBe(70000);
    expect(errosDaDivisao(p, 100000, regra, o)).toEqual([]);
    const e = parcelasDaDivisao(p);
    expect(e.map((x) => [x.seq, x.paymentMethod, x.amountCents, x.dueDate])).toEqual([
      [1, "dinheiro", 30000, "2026-12-10"],
      [2, "cartao_parcelado_asaas", 23333, "2026-12-10"],
      [3, "cartao_parcelado_asaas", 23333, "2027-01-10"],
      [4, "cartao_parcelado_asaas", 23334, "2027-02-10"],
    ]);
    // O bloco do cartão passa na mesma conferência do banco (_card_block_check).
    expect(erroDoBloco(e.filter((x) => x.paymentMethod === "cartao_parcelado_asaas").map((x) => ({ due_date: x.dueDate, amount_cents: x.amountCents })))).toBeNull();
    expect(condicoesDaDivisao(p, hoje)).toEqual({ paymentMethod: "cartao_parcelado_asaas", installments: 3 });
  });
  it("D4: o desconto à vista automático só com tudo hoje, em Pix ou dinheiro", () => {
    expect(condicoesDaDivisao([parte("pix", 100), parte("dinheiro", 200)], hoje)).toEqual({ paymentMethod: "dinheiro", installments: 1 });
    expect(condicoesDaDivisao([parte("pix", 100), parte("cartao", 200)], hoje).installments).toBe(2);
    expect(condicoesDaDivisao([parte("pix", 100), parte("permuta", 200)], hoje)).toEqual({ paymentMethod: "pix", installments: 2 });
    expect(condicoesDaDivisao([parte("pix", 100), parte("dinheiro", 200, 1, "2027-01-10")], hoje).installments).toBe(2);
    expect(condicoesDaDivisao([parte("pix", 100), parte("dinheiro", 200, 2)], hoje).installments).toBe(2);
  });
  it("recusa o que não fecha", () => {
    const e = (p: ParteDaVenda[], total: number | null = null) => errosDaDivisao(p, total, regra, o).join(" ");
    expect(e([parte("pix", 100)])).toContain("pelo menos duas");
    expect(e([parte("pix", 100), parte("dinheiro", 0)])).toContain("já chegam ao total");
    expect(e([parte("pix", 100), parte("dinheiro", 100)], 300)).toContain("As partes somam R$ 2,00");
    expect(e([parte("cartao_parcelado_asaas", 100, 2), parte("cartao_parcelado_asaas", 100, 2)])).toContain("Só um cartão parcelado");
    expect(e([parte("cartao_parcelado_asaas", 100, 2, "2026-12-30"), parte("pix", 100)])).toContain("até o dia 28");
    expect(e([parte("pix", 100, 1, "2026-12-09"), parte("dinheiro", 100)])).toContain("antes de hoje");
    expect(e([parte("permuta", 100), parte("permuta", 100)])).toContain("Tudo em permuta");
    expect(e([parte("cartao", 100, 3), parte("pix", 100)])).toContain("3× não é aceito");
  });
  it("o máximo de parcelas e a parcela mínima valem para CADA parte", () => {
    const r = { maxInstallments: 4, allowedMethods: ["pix", "boleto"], minInstallmentByMethod: { boleto: 5000 } } as never;
    expect(vezesDaParte("boleto", 12000, r)).toEqual([1, 2]);
    expect(vezesDaParte("pix", 12000, r)).toEqual([1, 2, 3, 4]);
    expect(meiosDaDivisao(r, true)).not.toContain("cartao_parcelado_asaas");
  });
  it("no fim do mês o cartão parcelado começa no dia 1º do mês seguinte", () => {
    expect(vencimentoInicial("cartao_parcelado_asaas", "2026-12-30")).toBe("2027-01-01");
    expect(vencimentoInicial("cartao_parcelado_asaas", "2027-01-31")).toBe("2027-02-01");
    expect(vencimentoInicial("pix", "2026-12-30")).toBe("2026-12-30");
  });
});

const g = (seq: number, meio: string, status = "em_aberto", vencimento = hoje, valorCents = 10000): ParcelaGravada => ({
  id: `p${seq}`, seq, meio, valorCents, pagoCents: status === "paga" ? valorCents : 0, vencimento, status,
});

describe("a venda dividida depois de gravada", () => {
  it("D2: concluída, continua na fila só enquanto falta parte de hoje", () => {
    const v = [g(1, "dinheiro", "paga"), g(2, "pix"), g(3, "boleto", "em_aberto", "2027-01-10")];
    expect(partesQueFaltamHoje(v, hoje).map((p) => p.id)).toEqual(["p2"]);
    expect(partesQueFaltamHoje([g(1, "dinheiro", "paga"), g(3, "boleto", "em_aberto", "2027-01-10")], hoje)).toEqual([]);
    // Venda de uma forma só (boleto em 3×) nunca volta para a fila.
    expect(partesQueFaltamHoje([g(1, "boleto", "paga"), g(2, "boleto")], hoje)).toEqual([]);
  });
  it("o cartão parcelado falta até alguém passar o cartão, mesmo vencendo depois", () => {
    const c = (s: string) => [g(1, "dinheiro", "paga"), g(2, "cartao_parcelado_asaas", s, "2027-01-01"), g(3, "cartao_parcelado_asaas", "em_aberto", "2027-02-01")];
    expect(partesQueFaltamHoje(c("em_aberto"), hoje)).toHaveLength(2);
    expect(partesQueFaltamHoje(c("paga"), hoje)).toEqual([]);
  });
  it("a parcela da vez de cada forma e o resumo", () => {
    expect(daVezNaForma([g(2, "dinheiro"), g(1, "dinheiro", "paga")])?.id).toBe("p2");
    expect(ehDividida([{ meio: "pix" }, { meio: "pix" }])).toBe(false);
    expect(resumoDaDivisao([g(1, "dinheiro"), { ...g(2, "cartao_parcelado_asaas"), valorCents: 23333 }, { ...g(3, "cartao_parcelado_asaas"), valorCents: 23334 }]))
      .toBe("Dinheiro R$ 100,00 + Cartão parcelado 2× de R$ 233,33");
  });
  it("o Pix e o boleto aparecem juntos na janela", () => {
    const c = (seq: number, meio: string) => ({ seq, situacao_parcela: "em_aberto", cobranca: { status: "emitida", pix: null, link: null, linha: null, meio, valor: 1 } });
    expect(cobrancasDaVez([c(1, "PIX"), c(2, "BOLETO"), c(3, "BOLETO")]).map((p) => p.seq)).toEqual([1, 2]);
  });
  it("o comprovante e o quadro final não dizem que tudo entrou numa forma só", () => {
    const divisao = [g(1, "dinheiro", "paga"), g(2, "pix")];
    const t = comprovanteDaVenda({ nome: "Ana", unidade: "U", procedimentos: ["X"], totalCents: 20000, meio: "pix", parcelas: 2, data: hoje, codigo: "VD-1", divisao });
    expect(t).toContain("pagamento: Dinheiro R$ 100,00 + Pix R$ 100,00 (falta receber R$ 100,00)");
    expect(t).not.toContain("pago em");
    const f = fechoDaVenda({ finalCents: 20000, meio: "pix", pagamento: { escolhaDoCartao: null, recebidoCents: 10000, abertoCents: 10000, parcelasAbertas: 1, meioPagoNoAsaas: null, parcelas: divisao } });
    expect(f.texto).toBe("Venda concluída — R$ 100,00 recebidos. Faltam R$ 100,00 em 1 parcela, em Recebíveis.");
  });
});

describe("as réguas do servidor e do banco (ensaio: docs/comercial/ensaio-4043.sql)", () => {
  const acoes = ler("src/app/(app)/comercial/venda-direta/caixa-actions.ts");
  it("o servidor recusa partes que não fecham, sem remontar parcelas iguais", () => {
    expect(acoes).toContain("pagamento.partes && soma !== total");
    expect(ler("src/app/(app)/comercial/venda-direta/actions.ts")).toContain("errosDaDivisao(input.partes, null, rule");
  });
  it("com a venda concluída, só recebe quem diz qual parte", () => {
    expect(acoes).toContain('if (etapa === "concluida" && !input.installmentId) return');
  });
  it("4043: a Recepção monta a parte em permuta; trocar depois e receber, só o Gerente", () => {
    const sql = readFileSync("supabase/migrations/4043_venda_direta_dividir_o_pagamento.sql", "utf8").replace(/--.*$/gm, "");
    expect(sql).toMatch(/and not \(tg_op = 'INSERT'\s+and v_main is not null and v_main <> 'permuta'\s+and coalesce\(public\.direct_sale_can_close/);
    expect(sql).not.toContain("create or replace function public.payment_receipts_method_rule");
  });
});
