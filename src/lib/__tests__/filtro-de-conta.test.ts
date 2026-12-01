import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  contaDentroDoFiltro,
  opcoesDoFiltroDeConta,
  rotuloDaContaDoFiltro,
} from "@/lib/finance/filtro-de-conta";
import { relatorioDeContasPagas, type PagamentoDeConta } from "@/lib/finance/contas-pagas";

// AP191 (relato OC-00021): filtrar Contas a pagar e o relatório de contas
// pagas por conta do plano de contas.

describe("contaDentroDoFiltro", () => {
  it("sem filtro, toda conta passa", () => {
    expect(contaDentroDoFiltro("2.3.01", "")).toBe(true);
    expect(contaDentroDoFiltro("2.3.01", null)).toBe(true);
  });

  it("o grupo pega a própria conta e as de baixo", () => {
    expect(contaDentroDoFiltro("2.3", "2.3")).toBe(true);
    expect(contaDentroDoFiltro("2.3.01", "2.3")).toBe(true);
    expect(contaDentroDoFiltro("2.3.01.04", "2.3")).toBe(true);
  });

  it("'2.3' não pega '2.30', '2.31' nem a conta irmã", () => {
    expect(contaDentroDoFiltro("2.30", "2.3")).toBe(false);
    expect(contaDentroDoFiltro("2.31.01", "2.3")).toBe(false);
    expect(contaDentroDoFiltro("2.4.01", "2.3")).toBe(false);
    expect(contaDentroDoFiltro("2", "2.3")).toBe(false);
  });

  it("a conta analítica escolhida pega só ela", () => {
    expect(contaDentroDoFiltro("2.3.01", "2.3.01")).toBe(true);
    expect(contaDentroDoFiltro("2.3.02", "2.3.01")).toBe(false);
  });
});

describe("opcoesDoFiltroDeConta", () => {
  const nomes = new Map([
    ["2", "Custos"],
    ["2.3", "Laboratório"],
    ["2.3.01", "Prótese"],
    ["2.10", "Outros"],
    ["2.10.01", "Diversos"],
  ]);

  it("as contas usadas e os grupos acima, sem repetir, na ordem do plano", () => {
    const op = opcoesDoFiltroDeConta(["2.10.01", "2.3.01", "2.3.01"], nomes);
    expect(op.map((o) => o.value)).toEqual(["2", "2.3", "2.3.01", "2.10", "2.10.01"]);
  });

  it("conta sem lançamento não entra", () => {
    const op = opcoesDoFiltroDeConta(["2.3.01"], nomes);
    expect(op.map((o) => o.value)).not.toContain("2.10");
  });

  it("o rótulo traz código e nome; sem nome, só o código", () => {
    const op = opcoesDoFiltroDeConta(["2.3.01", "9.9"], nomes);
    expect(op.find((o) => o.value === "2.3")!.label.trim()).toBe("2.3 · Laboratório");
    expect(op.find((o) => o.value === "9")!.label.trim()).toBe("9");
    expect(op.find((o) => o.value === "2.3")!.busca).toContain("Laboratório");
  });

  it("nada usado = nenhuma opção (a tela esconde o filtro)", () => {
    expect(opcoesDoFiltroDeConta([], nomes)).toEqual([]);
  });
});

describe("relatório de contas pagas com a conta", () => {
  const pagamento = (accountCode: string): PagamentoDeConta => ({
    paidAt: "2026-11-10",
    supplierName: "Lab",
    description: "Prótese",
    documentNumber: null,
    accountCode,
    accountName: null,
    dueDate: "2026-11-10",
    amountCents: 10000,
    chargesCents: 0,
    discountCents: 0,
    paymentMethod: "pix",
    reconciled: false,
  });

  it("o cabeçalho diz a conta filtrada", () => {
    const r = relatorioDeContasPagas({
      pagamentos: [pagamento("2.3.01")],
      unidade: "Cambé",
      de: "2026-11-01",
      ate: "2026-11-30",
      quem: null,
      conta: rotuloDaContaDoFiltro("2.3", new Map([["2.3", "Laboratório"]])),
    });
    expect(r.metadados).toContainEqual({
      rotulo: "Conta",
      valor: "2.3 · Laboratório (e as contas abaixo dela)",
    });
    expect(r.nomeDoArquivo).toContain("conta-2-3");
  });

  it("sem conta, o cabeçalho não ganha a linha", () => {
    const r = relatorioDeContasPagas({
      pagamentos: [pagamento("2.3.01")],
      unidade: "Cambé",
      de: "2026-11-01",
      ate: "2026-11-30",
      quem: null,
    });
    expect(r.metadados.some((m) => m.rotulo === "Conta")).toBe(false);
  });
});

describe("régua: a lista e o relatório usam a MESMA regra", () => {
  const ler = (p: string) =>
    readFileSync(join(process.cwd(), "src/app/(app)/financeiro/contas-a-pagar", p), "utf8");

  it("a lista filtra por contaDentroDoFiltro", () => {
    expect(ler("payables-board.tsx")).toMatch(/contaDentroDoFiltro\(v\.accountCode, contaFiltro\)/);
  });

  it("o relatório (tela, PDF e planilha) filtra por contaDentroDoFiltro", () => {
    expect(ler("pagas/dados.ts")).toMatch(/contaDentroDoFiltro\(p\.accountCode, conta\)/);
  });
});
