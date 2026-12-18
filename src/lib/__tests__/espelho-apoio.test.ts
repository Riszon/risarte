import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { coberturasParaOTreino, fimDaFuncaoDeApoio, type CoberturaDaProducao } from "@/lib/espelho-apoio";

// AP220 (OC-00050): a função de apoio nascia fechada na produção (até
// certificar) e NÃO ia ao treino — onde a missão é cumprida. A pessoa não
// tinha a função em lugar nenhum para praticar.
const cob = (extra: Partial<CoberturaDaProducao>): CoberturaDaProducao => ({
  id: "c1",
  code: "CB-00001",
  clinic_id: "londrina",
  role: "sdr",
  kind: "temporaria",
  starts_on: "2026-12-20",
  ends_on: "2026-12-31",
  reason_category: "ferias",
  reason: "férias",
  hiring_forecast: null,
  status: "ativa",
  ...extra,
});
const principais = [{ clinic_id: "londrina", role: "receptionist" }];

describe("a função de apoio vai ao treino (AP220)", () => {
  it("ativa e agendada vão; encerrada e cancelada não", () => {
    const r = coberturasParaOTreino(
      [
        cob({ id: "a", status: "ativa" }),
        cob({ id: "b", status: "agendada" }),
        cob({ id: "c", status: "encerrada" }),
        cob({ id: "d", status: "cancelada" }),
      ],
      principais
    ).map((c) => c.id);
    expect(r).toEqual(["a", "b"]);
  });

  it("sem função principal na unidade não vai (o banco recusaria)", () => {
    expect(coberturasParaOTreino([cob({ clinic_id: "cambe" })], principais)).toEqual([]);
  });

  it("a mesma função da principal na unidade não vai em dobro", () => {
    expect(coberturasParaOTreino([cob({ role: "receptionist" })], principais)).toEqual([]);
  });

  it("a função sai no começo do dia seguinte ao último dia, no relógio brasileiro", () => {
    expect(fimDaFuncaoDeApoio("2026-12-31")).toBe("2027-01-01T03:00:00.000Z");
    expect(fimDaFuncaoDeApoio(null)).toBeNull();
    expect(() => fimDaFuncaoDeApoio("lixo")).toThrow();
  });

  it("a cópia grava a função de apoio, e não filtra mais só a principal por esquecimento", () => {
    const t = readFileSync(join(process.cwd(), "src/lib/espelho-treino.ts"), "utf8");
    expect(t).toContain("espelharFuncoesDeApoio(ctx, idProd, local, funcoes)");
    expect(t).toMatch(/assignment_kind:\s*"apoio"/);
    expect(t).toContain("coberturasParaOTreino(");
  });

  it("dar, encerrar e cancelar a função de apoio avisam a cópia", () => {
    const t = readFileSync(join(process.cwd(), "src/app/(app)/risartanos/acesso-actions.ts"), "utf8");
    for (const fn of ["export async function darFuncaoDeApoio", "async function mexerNaCobertura"]) {
      const i = t.indexOf(fn);
      expect(i, fn).toBeGreaterThan(-1);
      const corpo = t.slice(i, t.indexOf("\n}\n", i));
      expect(corpo, fn).toContain("agendarEspelho(");
    }
  });
});
