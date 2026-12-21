import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formaDoOrcamento, linkDoOrcamento } from "@/lib/orcamento";

describe("AP215 (OC-00043): o que sai no orçamento impresso", () => {
  it("sem escolha, sai completo", () => {
    expect(formaDoOrcamento({})).toEqual({ odontograma: true, valores: true });
    expect(formaDoOrcamento(null)).toEqual({ odontograma: true, valores: true });
    expect(linkDoOrcamento("abc", { odontograma: true, valores: true })).toBe("/orcamentos/abc");
  });
  it("cada parte sai sozinha, e o endereço guarda a escolha", () => {
    expect(formaDoOrcamento({ odontograma: "nao" })).toEqual({ odontograma: false, valores: true });
    expect(formaDoOrcamento({ valores: ["nao"] })).toEqual({ odontograma: true, valores: false });
    const link = linkDoOrcamento("abc", { odontograma: false, valores: false });
    expect(link).toBe("/orcamentos/abc?odontograma=nao&valores=nao");
    const sp = Object.fromEntries(new URL(link, "http://x").searchParams);
    expect(formaDoOrcamento(sp)).toEqual({ odontograma: false, valores: false });
  });
  it("valor desconhecido não esconde nada", () => {
    expect(formaDoOrcamento({ odontograma: "sim", valores: "0" })).toEqual({ odontograma: true, valores: true });
  });
  it("a página tira só o valor de cada linha: os totais saem sempre (régua)", () => {
    const pagina = readFileSync("src/app/orcamentos/[id]/page.tsx", "utf8");
    expect(pagina).toMatch(/forma\.odontograma && odonto/);
    expect(pagina).toMatch(/forma\.valores && \(\s*<td/);
    expect(pagina).toMatch(/<td className="py-1 text-right tabular-nums">\{formatBRL\(conta\.totalCents\)\}<\/td>/);
    expect(pagina).not.toMatch(/forma\.valores && [^\n]*conta\./);
  });
});
