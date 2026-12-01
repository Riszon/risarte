import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CAMPOS_DO_CONTRATO,
  camposDesconhecidos,
  camposUsados,
  montarContrato,
  preencher,
  textoDaBaseDeCobranca,
  textoDaCarenciaDoPrograma,
  textoDosValores,
  textoInteiro,
  type DadosDaEmpresaNoContrato,
  type ModeloDeContrato,
} from "@/lib/empresarial/contrato";
import {
  comoSeraCobrado,
  condicoesDoContrato,
  fraseDaImplantacao,
} from "@/lib/empresarial/documento-da-proposta";

// 1051 — NOVAS ADESÕES PAGAM A IMPLANTAÇÃO + REVISÃO DO CONTRATO E DA PROPOSTA
// (pedido do dono, 30/11/2026). Decisões N1–N7 e D1–D3 em
// docs/risarte-empresarial/NOVAS-ADESOES-E-REVISAO-PLANO.md.

const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const SQL = ler("supabase/migrations/1051_novas_adesoes_e_revisao_do_contrato.sql");

/** O modelo da rede, como a 1051 grava. */
function modeloDaMigracao(): ModeloDeContrato {
  const m = SQL.match(/\$modelo\$([\s\S]*?)\$modelo\$/);
  if (!m) throw new Error("NÃO MEDI: a 1051 não tem o modelo entre $modelo$");
  const blocos = JSON.parse(m[1]) as { titulo: string; corpo: string }[];
  return { titulo: "x", preambulo: "", blocos, fecho: "" };
}

const empresa: DadosDaEmpresaNoContrato = {
  companyName: "Padaria do Zé",
  cnpj: "11.222.333/0001-81",
  legalName: "Padaria do Zé Ltda",
  category: "empresa_privada",
  address: { street: "Rua das Flores", number: "120", city: "Cambé", state: "PR" },
  responsibleName: "Maria de Teste",
  responsibleRole: "diretora",
  responsibleNationality: null,
  responsibleRg: null,
  responsibleCpf: "999.888.777-66",
  responsibleGender: "F",
  dueDay: 10,
  billingBasis: "PER_EMPLOYEE",
  fixedMonthlyCents: null,
  employeeCount: 20,
  holderFeeCents: 3500,
  includesDependents: true,
  dependentFeeCents: 3000,
  dependentMode: "FAMILY_PACKAGE",
  dependentFamilyFeeCents: 5000,
  dependentFamilyExtraFeeCents: 1500,
  dependentFamilySize: 3,
};
const base = { faixas: [], contratada: null, unidades: [{ city: "Cambé", state: "PR" }], beneficios: 2, hoje: "2026-11-30" };

describe("o modelo de contrato que a 1051 grava", () => {
  const modelo = modeloDaMigracao();
  const texto = textoInteiro(modelo);

  it("tem 16 cláusulas e só campos que o sistema conhece", () => {
    expect(modelo.blocos).toHaveLength(16);
    expect(camposDesconhecidos(modelo)).toEqual([]);
    expect(modelo.blocos.at(-1)!.corpo).toContain("foro");
  });

  it("usa os três campos novos", () => {
    const usados = camposUsados(texto);
    for (const c of ["valores", "base_de_cobranca", "carencia_do_programa"]) {
      expect(usados, c).toContain(c);
      expect(CAMPOS_DO_CONTRATO.some((x) => x.chave === c), c).toBe(true);
    }
  });

  it("toda nova adesão paga primeiro a implantação (pedido do dono)", () => {
    const quarta = modelo.blocos[3].corpo;
    expect(quarta).toContain("é devida a taxa de implantação, em pagamento único");
    expect(quarta).toContain("de Titulares e de dependentes");
    expect(quarta).toContain("paga primeiro a taxa de implantação");
    expect(quarta).toContain("e somente depois as mensalidades");
    // N5: quem não muda o valor do pacote não paga.
    expect(quarta).toContain("sem alteração do valor do pacote familiar já contratado não paga nova implantação");
  });

  it("uma regra só de atraso (D2) e a cobrança à parte atinge só os dependentes dela (N6)", () => {
    const quarta = modelo.blocos[3].corpo;
    expect(quarta).toContain("atraso superior a 15 (quinze) dias");
    expect(quarta).not.toContain("segunda parcela");
    expect(quarta).toContain("somente os dependentes a que ela se refere");
    expect(modelo.blocos[12].corpo).toContain("superior a 30 (trinta) dias");
  });

  it("saíram a ANS e os 30 dias de antecedência do Titular (D3)", () => {
    expect(texto).not.toContain("Agência Nacional de Saúde");
    expect(modelo.blocos[4].corpo).not.toContain("30 (trinta) dias de antecedência, sem multa");
    expect(modelo.blocos[14].corpo).toContain("LGPD");
  });

  it("preenchido, não sobra campo com chaves", () => {
    const { valores } = montarContrato({ ...base, empresa, camposDoModelo: camposUsados(texto) });
    const cheio = modelo.blocos.map((b) => preencher(b.corpo, valores)).join("\n");
    expect(cheio).not.toMatch(/\{\{/);
    expect(cheio).toContain("contrata o Programa para 20 (vinte) Titulares");
  });
});

describe("a frase dos valores (D1)", () => {
  const comum = {
    fixo: false,
    fixedMonthlyCents: null,
    holderCents: 3500,
    includesDependents: true,
    dependentMode: "FAMILY_PACKAGE" as const,
    dependentCents: 3000,
    familyCents: 5000,
    familyExtraCents: 1500,
    familySize: 3,
    faixas: [],
  };
  it("por titular, com o pacote familiar", () => {
    const t = textoDosValores(comum);
    expect(t).toContain("é de R$ 35,00 (trinta e cinco reais) por Titular");
    expect(t).toContain("até 3 dependentes");
    expect(t).not.toContain("faixa");
  });
  it("por dependente, sem citar pacote; sem dependentes, diz que não inclui", () => {
    expect(textoDosValores({ ...comum, dependentMode: "PER_DEPENDENT" })).not.toContain("adesão familiar");
    const sem = textoDosValores({ ...comum, includesDependents: false });
    expect(sem).toContain("não inclui dependentes");
    expect(sem).not.toContain("acréscimo");
  });
  it("preço por quantidade lista as faixas em ordem", () => {
    const t = textoDosValores({
      ...comum,
      faixas: [
        { minQuantity: 50, priceCents: 3000 },
        { minQuantity: 20, priceCents: 3300 },
      ],
    });
    expect(t.indexOf("a partir de 20 (vinte) Titulares")).toBeGreaterThan(0);
    expect(t.indexOf("a partir de 20 (vinte)")).toBeLessThan(t.indexOf("a partir de 50 (cinquenta)"));
  });
  it("valor fixo; sem o valor, linha em branco e aviso", () => {
    expect(textoDosValores({ ...comum, fixo: true, fixedMonthlyCents: 500000 })).toContain("é fixo, de R$ 5.000,00");
    const { valores, avisos } = montarContrato({
      ...base,
      empresa: { ...empresa, billingBasis: "FIXED_PER_COMPANY", fixedMonthlyCents: null },
      camposDoModelo: ["valores"],
    });
    expect(valores.valores).toContain("________________");
    expect(avisos.join(" ")).toContain("sem o valor preenchido");
  });
  it("com o campo no modelo, somem os avisos de 'personalize o texto'; modelo antigo continua avisando", () => {
    const fixa = { ...empresa, billingBasis: "FIXED_PER_COMPANY" as const, fixedMonthlyCents: 500000 };
    expect(montarContrato({ ...base, empresa: fixa, camposDoModelo: ["valores"] }).avisos.join(" ")).not.toContain("Personalize");
    expect(montarContrato({ ...base, empresa: fixa }).avisos.join(" ")).toContain("Personalize");
  });
});

describe("a quantidade contratada e a carência", () => {
  it("o contratado é o mínimo; os dependentes pelos cadastrados; os limites", () => {
    const t = textoDaBaseDeCobranca({
      fixo: false,
      employeeCount: 20,
      includesDependents: true,
      minAdhesions: 10,
      maxAdhesions: 50,
      adhesionLimitTarget: "BOTH",
    });
    expect(t).toContain("maior quantidade entre os Titulares contratados e os efetivamente cadastrados");
    expect(t).toContain("os dependentes são cobrados pelos efetivamente cadastrados");
    expect(t).toContain("o mínimo de 10 (dez) e o máximo de 50 (cinquenta) adesões, contadas sobre os Titulares e os dependentes");
  });
  it("valor fixo e proposta sem quantidade", () => {
    expect(textoDaBaseDeCobranca({ fixo: true, employeeCount: 20, includesDependents: true })).toContain("devido integralmente");
    expect(textoDaBaseDeCobranca({ fixo: false, employeeCount: null, includesDependents: false })).toBe(
      "a mensalidade é calculada pelos Titulares efetivamente cadastrados"
    );
  });
  it("carência: nenhuma, uma ou as duas", () => {
    expect(textoDaCarenciaDoPrograma(null, null)).toContain("não há carência geral");
    expect(textoDaCarenciaDoPrograma(0, null)).toBe("o Programa pode ser utilizado desde o início do contrato");
    expect(textoDaCarenciaDoPrograma(30, 15)).toContain("valendo sempre a data mais distante");
  });
});

describe("a proposta", () => {
  it("a implantação diz que quem entra depois também paga primeiro", () => {
    for (const d of ["estimados", "sem_estimativa", "so_titulares", "nao_ha"] as const) {
      expect(fraseDaImplantacao(d), d).toContain("Quem entrar depois também paga primeiro a implantação");
    }
    expect(fraseDaImplantacao("estimados")).toContain("titulares e dependentes estimados");
    expect(fraseDaImplantacao("so_titulares")).toContain("como combinado");
  });
  it("a mensalidade é por titular e por dependente (correção do dono)", () => {
    const t = comoSeraCobrado("unico", "PER_EMPLOYEE", true);
    expect(t).toContain("por titular e por dependente");
    expect(t).toContain("os dependentes, pelos efetivamente cadastrados");
    expect(comoSeraCobrado(null, "PER_EMPLOYEE")).not.toContain("dependente");
    expect(comoSeraCobrado(null, "FIXED_PER_COMPANY", true)).toContain("Valor fixo");
  });
  it("as condições do contrato batem com o modelo da rede", () => {
    const c = condicoesDoContrato(10);
    expect(c.map((x) => x.rotulo)).toEqual(["Vigência", "Vencimento", "Reajuste", "Atraso"]);
    expect(c[1].texto).toContain("dia 10");
    const modelo = textoInteiro(modeloDaMigracao());
    expect(modelo).toContain("12 (doze) meses");
    expect(modelo).toContain("acrescida de 3% (três por cento)");
  });
  it("a página usa as frases puras e não oferece mais 'só os titulares'", () => {
    const pagina = ler("src/app/(app)/empresarial/funil/[leadId]/proposta/page.tsx");
    expect(pagina).toContain("fraseDaImplantacao(");
    expect(pagina).toContain("condicoesDoContrato(");
    expect(pagina).not.toContain("Os dependentes começam a pagar na mensalidade");
    const ficha = ler("src/app/(app)/empresarial/funil/[leadId]/ficha-proposta.tsx");
    expect(ficha).not.toContain('name="implantation_includes_dependents"');
    const acoes = ler("src/app/(app)/empresarial/funil/[leadId]/actions.ts");
    expect(acoes).toContain("implantation_includes_dependents: true");
    expect(acoes).not.toContain('triBooleano(formData, "implantation_includes_dependents")');
  });
});

describe("o banco (1051) e o atraso da cobrança à parte", () => {
  it("só a proposta NÃO assinada muda (N3)", () => {
    expect(SQL).toMatch(/update empresarial\.lead_qualification q[\s\S]*?l\.contract_signed_at is null[\s\S]*?implantation_includes_dependents is distinct from true;/);
  });
  it("a cobrança à parte não suspende a empresa: as três rotinas filtram employee_id", () => {
    const marca = SQL.slice(SQL.indexOf("function empresarial.mark_overdue_and_suspend"));
    expect(marca.slice(0, marca.indexOf("revoke"))).toContain("and b.employee_id is null");
    const refaz = SQL.slice(SQL.indexOf("function empresarial.refresh_company_suspension"));
    expect(refaz.slice(0, refaz.indexOf("revoke"))).toContain("and b.employee_id is null");
    expect(SQL).toContain("âncora do estorno não encontrada em reverse_billing");
  });
  it("a função interna não responde à API", () => {
    expect(SQL).toMatch(/revoke execute on function empresarial\._sync_dependents_suspension\(uuid, int\) from public, anon, authenticated/);
  });
  it("o modelo só entra se não foi editado depois da aprovação", () => {
    expect(SQL).toContain("sections::text not like '%{{valores}}%'");
    expect(SQL).toContain("updated_at < timestamptz '2026-12-01 00:00:00-03'");
  });
  it("o orçamento do dependente lê a suspensão; a lista de titulares mostra", () => {
    const b = ler("src/lib/empresarial/benefits.ts");
    expect(b).toContain("dependents_suspended_at");
    expect(b).toContain("blockedReason = MOTIVO_DEPENDENTES_SUSPENSOS");
    expect(ler("src/app/(app)/empresarial/[companyId]/titulares-tab.tsx")).toContain("Dependentes suspensos");
  });
});
