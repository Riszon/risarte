import { describe, expect, it } from "vitest";
import { pendenteDesde } from "@/lib/appointments";

// OC-00029: o card concluído hoje de um agendamento de 30/11 seguia com o
// selo vermelho "Pendente desde 30/11" — sem pendência nenhuma.
describe("pendenteDesde (OC-00029)", () => {
  const hoje = "2026-12-02";

  it("dia anterior ainda em aberto é pendência", () => {
    expect(pendenteDesde("2026-11-30", hoje, "scheduled")).toBe("2026-11-30");
    expect(pendenteDesde("2026-11-30", hoje, "confirmed")).toBe("2026-11-30");
  });

  it("dia anterior já resolvido não é pendência", () => {
    for (const s of ["completed", "cancelled", "no_show"]) {
      expect(pendenteDesde("2026-11-30", hoje, s)).toBeNull();
    }
  });

  it("hoje e dias futuros nunca são pendência", () => {
    expect(pendenteDesde(hoje, hoje, "scheduled")).toBeNull();
    expect(pendenteDesde("2026-12-03", hoje, "confirmed")).toBeNull();
  });
});
