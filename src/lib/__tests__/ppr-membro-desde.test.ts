import { describe, expect, it } from "vitest";
import {
  benefitAvailability,
  pprDayLabel,
  pprGraceStart,
  pprIsNewSale,
  type PprBenefit,
  type PprPlan,
} from "@/lib/ppr/rules";

// 0448 (spec 30): "Membro do PPR+ desde" — quem já era do PPR+ antes do riSZon.

const plan = (grace = 90): PprPlan => ({
  id: "p",
  name: "Plano Standard",
  monthlyCents: 9990,
  allowsDependents: true,
  includedDependents: 1,
  allowsExtraDependents: false,
  extraDependentCents: 0,
  maxDependents: 1,
  cashDiscountPercent: 0,
  maxInstallments: 1,
  minInstallmentCents: 0,
  gracePeriodDays: grace,
  socialEnabled: false,
  socialPointsPerCents: 5000,
});
const benefit: PprBenefit = {
  benefitType: "free",
  benefitValue: null,
  gracePeriodDays: 0,
  frequencyMonths: null,
  giftLabel: null,
};
const ativadoHoje = new Date("2026-12-18T15:00:00-03:00");
const agora = new Date("2026-12-19T10:00:00-03:00");

describe("PPR+ — de quando conta a carência (Membro desde)", () => {
  it("sem Membro desde, conta da ativação (como sempre)", () => {
    expect(pprGraceStart({ activatedAt: ativadoHoje, memberSince: null })).toEqual(ativadoHoje);
  });

  it("com Membro desde, conta da data original", () => {
    const d = pprGraceStart({ activatedAt: ativadoHoje, memberSince: "2025-03-10" });
    expect(d?.toISOString()).toBe("2025-03-10T03:00:00.000Z");
  });

  it("o dependente que entrou junto também conta da data original", () => {
    const d = pprGraceStart({
      activatedAt: ativadoHoje,
      memberSince: "2025-03-10",
      joinedAt: new Date("2026-12-18T14:00:00-03:00"),
    });
    expect(d?.toISOString()).toBe("2025-03-10T03:00:00.000Z");
  });

  it("o dependente incluído depois da ativação segue a regra comum", () => {
    const d = pprGraceStart({
      activatedAt: ativadoHoje,
      memberSince: "2025-03-10",
      joinedAt: new Date("2026-12-20T09:00:00-03:00"),
    });
    expect(d).toEqual(ativadoHoje);
  });

  it("sem ativação não há carência a contar", () => {
    expect(pprGraceStart({ activatedAt: null, memberSince: "2025-03-10" })).toBeNull();
  });

  it("data inválida não quebra: usa a ativação", () => {
    expect(pprGraceStart({ activatedAt: ativadoHoje, memberSince: "lixo" })).toEqual(ativadoHoje);
  });

  it("na adesão trazida, o benefício não fica em carência", () => {
    const comum = benefitAvailability({
      status: "ativo",
      plan: plan(90),
      benefit,
      activatedAt: pprGraceStart({ activatedAt: ativadoHoje, memberSince: null }),
      lastUsedAt: null,
      now: agora,
    });
    expect(comum.available).toBe(false);
    expect(comum.reason).toContain("carência");

    const trazida = benefitAvailability({
      status: "ativo",
      plan: plan(90),
      benefit,
      activatedAt: pprGraceStart({ activatedAt: ativadoHoje, memberSince: "2025-03-10" }),
      lastUsedAt: null,
      now: agora,
    });
    expect(trazida.available).toBe(true);
  });

  it("membro há pouco tempo: a carência termina antes, mas ainda vale", () => {
    const r = benefitAvailability({
      status: "ativo",
      plan: plan(90),
      benefit,
      activatedAt: pprGraceStart({ activatedAt: ativadoHoje, memberSince: "2026-11-01" }),
      lastUsedAt: null,
      now: agora,
    });
    expect(r.available).toBe(false);
    expect(r.reason).toContain("30/01/2027");
  });
});

describe("PPR+ — venda nova (Painel e meta)", () => {
  it("a adesão comum é venda nova", () => {
    expect(pprIsNewSale({ transferred_from_id: null, member_since: null })).toBe(true);
  });
  it("a transferência de unidade não é", () => {
    expect(pprIsNewSale({ transferred_from_id: "x", member_since: null })).toBe(false);
  });
  it("a adesão trazida de fora do riSZon não é", () => {
    expect(pprIsNewSale({ transferred_from_id: null, member_since: "2025-03-10" })).toBe(false);
  });
});

describe("PPR+ — a data do dia", () => {
  it("mostra a data sem passar por fuso", () => {
    expect(pprDayLabel("2025-03-10")).toBe("10/03/2025");
    expect(pprDayLabel(null)).toBeNull();
  });
});
