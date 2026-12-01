import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { oQueTerminou } from "@/lib/fim-do-tratamento";

describe("a frase do fim do tratamento cita cada venda direta pelo código", () => {
  it("o caso do print (30/11/2026): duas vendas diretas do mesmo cliente", () => {
    // Antes: "venda direta e venda direta".
    expect(oQueTerminou(["venda_direta", "venda_direta"], ["VD-00002", "VD-00003"])).toBe(
      "as vendas diretas VD-00002 e VD-00003"
    );
  });
  it("uma venda direta com o código", () => {
    expect(oQueTerminou(["venda_direta"], ["VD-00001"])).toBe("a venda direta VD-00001");
  });
  it("tipos diferentes: cada um com o artigo; a venda com o código", () => {
    expect(oQueTerminou(["plano", "venda_direta"], [null, "VD-00002"])).toBe(
      "o plano de tratamento e a venda direta VD-00002"
    );
  });
  it("três vendas: lista com vírgula e 'e'", () => {
    expect(oQueTerminou(["venda_direta", "venda_direta", "venda_direta"], ["VD-1", "VD-2", "VD-3"])).toBe(
      "as vendas diretas VD-1, VD-2 e VD-3"
    );
  });
  it("sem código conhecido: não inventa — diz quantas", () => {
    expect(oQueTerminou(["venda_direta"])).toBe("a venda direta");
    expect(oQueTerminou(["venda_direta", "venda_direta"], ["VD-1", null])).toBe("as vendas diretas (2)");
  });
  it("o mesmo tipo nunca se repete na frase", () => {
    const f = oQueTerminou(["venda_direta", "plano", "venda_direta"], ["VD-1", null, "VD-2"]);
    expect(f).toBe("as vendas diretas VD-1 e VD-2 e o plano de tratamento");
    expect(f.match(/venda/g)?.length).toBe(1);
  });
});

describe("os códigos chegam às duas telas da decisão", () => {
  it("a ficha e a pergunta do Atendimento leem a venda de cada fechamento", () => {
    const ficha = readFileSync("src/app/(app)/prontuarios/[id]/page.tsx", "utf8");
    const acoes = readFileSync("src/app/(app)/prontuarios/[id]/fim-do-tratamento-actions.ts", "utf8");
    const dialogo = readFileSync("src/app/(app)/prontuarios/[id]/pergunta-do-fim-dialog.tsx", "utf8");
    expect(ficha).toMatch(/codigos: \[f, \.\.\.seguidores\]/);
    expect(acoes).toContain("codigos: todos.map(");
    expect(dialogo).toContain("pergunta.codigos)");
  });
});
