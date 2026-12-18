import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// AP235 (OC-00042): o "Abrir" do termo de inclusão aparece para todos que veem
// a empresa, e a página mandava embora quem não era gestor nem carteira (o
// Financeiro da Franqueadora caía na tela do Empresarial). Ler o termo segue o
// banco (`company_inclusion_terms_select`, 1020): quem vê a empresa lê.
// Aceitar e cancelar continuam só para quem trabalha a empresa.
const raiz = process.cwd();
const ler = (p: string) => readFileSync(join(raiz, p), "utf8");

describe("termo de inclusão: quem vê a empresa lê o termo (AP235)", () => {
  const pagina = ler("src/app/(app)/empresarial/[companyId]/termo/[termId]/page.tsx");
  const acoes = ler("src/app/(app)/empresarial/[companyId]/inclusion-actions.ts");

  it("a página do termo deixa entrar quem vê o Empresarial", () => {
    expect(pagina).toContain("canViewEmpresarial(session)");
  });

  it("a página do termo não exige gestor nem carteira para LER", () => {
    expect(pagina).not.toMatch(/isProgramManager\s*\(/);
    expect(pagina).not.toMatch(/isRislifeConsultant\s*\(/);
    expect(pagina).not.toMatch(/canWorkOnCompanies\s*\(/);
  });

  it("criar, aceitar e cancelar o termo continuam só para quem trabalha a empresa", () => {
    for (const fn of ["criarTermoDeInclusao", "aceitarTermoDeInclusao", "cancelarTermoDeInclusao"]) {
      const corpo = acoes.slice(acoes.indexOf(`export async function ${fn}`));
      expect(corpo.length, `${fn} existe`).toBeGreaterThan(0);
      expect(corpo.slice(0, 800)).toContain("canWorkOnCompanies(session)");
    }
  });
});
