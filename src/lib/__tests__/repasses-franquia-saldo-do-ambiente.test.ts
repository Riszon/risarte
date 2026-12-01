// Relato do dono (30/11/2026): logado em Cambé, o Admin Master via o saldo da
// conta Asaas da FRANQUEADORA nos Repasses da franquia. O saldo é do ambiente:
// dentro de uma unidade, só o saldo dela; o da franqueadora, só no ambiente dela.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { saldoQueATelaMostra } from "@/lib/finance/repasses-franquia";

const HQ = { id: "hq", name: "Franqueadora", type: "franchisor", is_active: true } as const;
const CAMBE = { id: "cambe", name: "Cambé", type: "franchise_unit", is_active: true } as const;
type S = Parameters<typeof saldoQueATelaMostra>[0];
const sessao = (p: Partial<S>): S => ({ isAdminMaster: false, rolesByClinic: {}, activeClinic: null, ...p }) as S;

describe("qual saldo do Asaas os Repasses da franquia mostram", () => {
  it("Admin Master DENTRO de uma unidade vê o saldo da unidade, nunca o da franqueadora", () => {
    expect(saldoQueATelaMostra(sessao({ isAdminMaster: true, activeClinic: CAMBE as never }), true)).toBe("unidade");
  });
  it("Admin Master no ambiente da franqueadora vê o saldo da franqueadora", () => {
    expect(saldoQueATelaMostra(sessao({ isAdminMaster: true, activeClinic: HQ as never }), true)).toBe("franqueadora");
  });
  it("Financeiro da Franqueadora: o da franqueadora no ambiente dela; dentro de uma unidade, nenhum", () => {
    const fin = { rolesByClinic: { hq: ["finance_franchisor"] } } as Partial<S>;
    expect(saldoQueATelaMostra(sessao({ ...fin, activeClinic: HQ as never }), true)).toBe("franqueadora");
    expect(saldoQueATelaMostra(sessao({ ...fin, activeClinic: CAMBE as never }), true)).toBe("nenhum");
  });
  it("Gerente e Franqueado veem o saldo da PRÓPRIA unidade", () => {
    for (const papel of ["unit_manager", "franchisee"]) {
      const s = sessao({ rolesByClinic: { cambe: [papel] } as never, activeClinic: CAMBE as never });
      expect(saldoQueATelaMostra(s, false)).toBe("unidade");
    }
  });
  it("Gerente de OUTRA unidade não vê o saldo desta; a Recepção também não", () => {
    expect(saldoQueATelaMostra(sessao({ rolesByClinic: { outra: ["unit_manager"] } as never, activeClinic: CAMBE as never }), false)).toBe("nenhum");
    expect(saldoQueATelaMostra(sessao({ rolesByClinic: { cambe: ["receptionist"] } as never, activeClinic: CAMBE as never }), false)).toBe("nenhum");
  });
  it("no ambiente da franqueadora, quem não vê a rede não vê saldo; sem unidade ativa, nenhum", () => {
    expect(saldoQueATelaMostra(sessao({ activeClinic: HQ as never }), false)).toBe("nenhum");
    expect(saldoQueATelaMostra(sessao({ isAdminMaster: true }), true)).toBe("nenhum");
  });
});

describe("a tela e a ação usam a regra", () => {
  const PAGINA = readFileSync("src/app/(app)/financeiro/repasses-da-franquia/page.tsx", "utf8");
  const ACAO = readFileSync("src/app/(app)/financeiro/repasses-da-franquia/actions.ts", "utf8");
  const SERVIDOR = readFileSync("src/lib/asaas/split-servidor.ts", "utf8");
  it("o cartão da franqueadora só existe quando a regra diz 'franqueadora'", () => {
    expect(PAGINA).toContain('qualSaldo === "franqueadora" && r.rede && r.saldo');
    expect(PAGINA).not.toMatch(/\{r\.rede && r\.saldo && \(/);
  });
  it("o saldo da unidade só é lido quando a regra diz 'unidade', e da unidade ativa", () => {
    expect(PAGINA).toMatch(/qualSaldo === "unidade" && session\.activeClinic \? await saldoDaUnidade\(session\.activeClinic\.id\)/);
  });
  it("a ação decide pelo ambiente antes de falar com o Asaas", () => {
    expect(ACAO).toMatch(/saldoQueATelaMostra\(session,[\s\S]*atualizarSaldoDaUnidade\(session\.activeClinic!\.id, session\.userId\)[\s\S]*qual !== "franqueadora"[\s\S]*atualizarSaldoDaFranqueadora\(/);
  });
  it("a conta da unidade é a dela (owner_type unit + clinic_id), com o autor no uso da chave", () => {
    expect(SERVIDOR).toMatch(/contaDaUnidade[\s\S]*\.eq\("owner_type", "unit"\)\s*\.eq\("clinic_id", clinicId\)/);
    expect(SERVIDOR).toMatch(/atualizarSaldoDaUnidade[\s\S]*credencialDaConta\(c\.id, "balance_check_manual", actorId\)/);
  });
});
