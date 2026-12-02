import { describe, expect, it } from "vitest";
import { descricaoDaCentral } from "@/lib/central/central";

describe("o texto do alto da Central", () => {
  it("sem conta de teste, não fala em teste nem em sandbox", () => {
    const t = descricaoDaCentral(false);
    expect(t).toBe("A configuração comercial e financeira da rede e de cada unidade, num lugar só.");
    expect(t).not.toMatch(/teste|sandbox/i);
  });

  it("com conta de teste, avisa que a marcada com (teste) é do sandbox", () => {
    const t = descricaoDaCentral(true);
    expect(t).toContain('"(teste)"');
    expect(t).toContain("sandbox");
    expect(t).toContain("nenhum dinheiro de verdade");
  });
});
