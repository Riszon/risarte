import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dividirImplantacao,
  lerListaDeCnpjs,
  problemasDosCnpjs,
  quantidadeDaParte,
  recusaDaSoma,
  recusaDosCnpjs,
  sobraDoPrincipal,
  textoDosCnpjsParticipantes,
  type ParteQuePaga,
} from "@/lib/empresarial/cnpjs-que-pagam";
import {
  montarContrato,
  numeroComExtenso,
  type DadosDaEmpresaNoContrato,
} from "@/lib/empresarial/contrato";
import { formatBRL } from "@/lib/pricing";

// 1052 — OS CNPJs QUE PAGAM JÁ NO FECHAMENTO (pedido do dono, 01/12/2026).
// D1: a divisão sugerida pela quantidade, com a soma fechando; D2: o selo só
// com todos pagos (no banco; o ensaio prova); D3: o contrato lista os CNPJs.

const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const SQL = ler("supabase/migrations/1052_cnpjs_que_pagam_no_fechamento.sql");

const PRINCIPAL = "11222333000181";
const A = "22333444000181";
const B = "33444555000181";
const lista = [
  { docNumber: A, nickname: "Filial A", holders: 3, dependents: 1 },
  { docNumber: B, nickname: "Filial B", holders: 2, dependents: 0 },
];
const proposta = { principal: "11.222.333/0001-81", titulares: 10, dependentes: 4 };
const partes: ParteQuePaga[] = [
  { leadDocumentId: null, isPrimary: true, docNumber: PRINCIPAL, nickname: "Matriz Ltda", holders: 5, dependents: 3, pays: true },
  { leadDocumentId: "a", isPrimary: false, docNumber: A, nickname: "Filial A", holders: 3, dependents: 1, pays: true },
  { leadDocumentId: "b", isPrimary: false, docNumber: B, nickname: "Filial B", holders: 2, dependents: 0, pays: true },
];

describe("a lista da proposta", () => {
  it("lê a tela: tira a linha vazia e a máscara do CNPJ", () => {
    expect(
      lerListaDeCnpjs([
        { doc: "22.333.444/0001-81", nome: " Filial A ", titulares: 3, dependentes: 1 },
        { doc: "", nome: "", titulares: null, dependentes: null },
      ])
    ).toEqual([lista[0]]);
  });

  it("lista certa não tem problema, e a principal fica com o que sobra", () => {
    expect(problemasDosCnpjs(lista, proposta)).toEqual([]);
    expect(sobraDoPrincipal(lista, proposta)).toEqual({ holders: 5, dependents: 3 });
  });

  it("acusa CNPJ curto, repetido, o principal na lista, sem nome e sem titular", () => {
    const p = (l: typeof lista) => problemasDosCnpjs(l, proposta).join(" | ");
    expect(p([{ ...lista[0], docNumber: "123" }])).toContain("14 dígitos");
    expect(p([lista[0], lista[0]])).toContain("repetido");
    expect(p([{ ...lista[0], docNumber: PRINCIPAL }])).toContain("CNPJ principal");
    expect(p([{ ...lista[0], nickname: "" }])).toContain("razão social ou o apelido");
    expect(p([{ ...lista[0], holders: 0 }])).toContain("pelo menos 1");
  });

  it("a soma dos CNPJs não passa da proposta", () => {
    expect(problemasDosCnpjs([{ ...lista[0], holders: 11 }], proposta).join(" ")).toContain(
      "somam 11 titulares, e a proposta tem 10"
    );
    expect(problemasDosCnpjs([{ ...lista[0], dependents: 5 }], proposta).join(" ")).toContain(
      "somam 5 dependentes, e a proposta tem 4"
    );
    // Sem a quantidade na proposta ainda não há com o que comparar.
    expect(problemasDosCnpjs([{ ...lista[0], holders: 99 }], { ...proposta, titulares: null })).toEqual([]);
  });

  it("toda recusa do banco tem frase", () => {
    for (const codigo of [...SQL.matchAll(/raise exception '([A-Z_]+)'/g)].map((m) => m[1])) {
      if (["NOT_ALLOWED", "LEAD_NOT_FOUND", "NO_COMPANY", "NO_PAYMENT", "IMPLANTATION_IN_FINANCE"].includes(codigo)) continue;
      expect(recusaDosCnpjs(codigo), codigo).toBeTruthy();
    }
  });
});

describe("a divisão sugerida da implantação (D1)", () => {
  it("titulares pelos titulares, dependentes pelos dependentes, e a soma fecha", () => {
    // R$ 1.000,00: R$ 700,00 dos 10 titulares, R$ 300,00 dos 4 dependentes.
    const d = dividirImplantacao({ totalCents: 100000, titularesCents: 70000, partes });
    expect(d).toEqual([57500, 28500, 14000]);
    expect(d.reduce((a, b) => a + b, 0)).toBe(100000);
  });

  it("os centavos do arredondamento não somem nem sobram", () => {
    const tres = partes.map((p) => ({ ...p, holders: 1, dependents: 0 }));
    const d = dividirImplantacao({ totalCents: 100, titularesCents: 100, partes: tres });
    expect(d).toEqual([34, 33, 33]);
    for (const total of [1, 7, 99999, 123457]) {
      const x = dividirImplantacao({ totalCents: total, titularesCents: Math.floor(total * 0.61), partes });
      expect(x.reduce((a, b) => a + b, 0), String(total)).toBe(total);
    }
  });

  it("quem não paga fica com zero; valor fixo segue os titulares; sem quantidade, partes iguais", () => {
    const semPrincipal = [{ ...partes[0], holders: 0, dependents: 0, pays: false }, partes[1], partes[2]];
    expect(dividirImplantacao({ totalCents: 50000, titularesCents: 50000, partes: semPrincipal })).toEqual([0, 30000, 20000]);
    expect(dividirImplantacao({ totalCents: 100000, titularesCents: null, partes })).toEqual([50000, 30000, 20000]);
    const semNada = partes.map((p) => ({ ...p, holders: 0, dependents: 0 }));
    expect(dividirImplantacao({ totalCents: 90000, titularesCents: null, partes: semNada })).toEqual([30000, 30000, 30000]);
  });

  it("sem dependentes em nenhum CNPJ, a parte deles não fica sem dono", () => {
    const semDeps = partes.map((p) => ({ ...p, dependents: 0 }));
    const d = dividirImplantacao({ totalCents: 100000, titularesCents: 70000, partes: semDeps });
    expect(d.reduce((a, b) => a + b, 0)).toBe(100000);
  });
});

describe("a soma tem de fechar no último pagamento (D1)", () => {
  const comum = { partes, totalDaPropostaCents: 100000, formatar: formatBRL };
  const pagos = [
    { leadDocumentId: null, amountCents: 57500 },
    { leadDocumentId: "a", amountCents: 28500 },
  ];
  it("os primeiros pagamentos são livres", () => {
    expect(recusaDaSoma({ ...comum, pagamentos: [], novo: { leadDocumentId: null, amountCents: 1 } })).toBeNull();
    expect(recusaDaSoma({ ...comum, pagamentos: [pagos[0]], novo: { leadDocumentId: "a", amountCents: 99999 } })).toBeNull();
  });
  it("o último precisa fechar com a implantação da proposta", () => {
    expect(recusaDaSoma({ ...comum, pagamentos: pagos, novo: { leadDocumentId: "b", amountCents: 14000 } })).toBeNull();
    const falta = recusaDaSoma({ ...comum, pagamentos: pagos, novo: { leadDocumentId: "b", amountCents: 13000 } });
    expect(falta).toMatch(/faltam R\$\s10,00/);
    const sobra = recusaDaSoma({ ...comum, pagamentos: pagos, novo: { leadDocumentId: "b", amountCents: 15000 } });
    expect(sobra).toMatch(/sobram R\$\s10,00/);
  });
  it("corrigir um pagamento com todos já pagos também confere", () => {
    const todos = [...pagos, { leadDocumentId: "b", amountCents: 14000 }];
    expect(recusaDaSoma({ ...comum, pagamentos: todos, novo: { leadDocumentId: "a", amountCents: 28000 } })).toContain("faltam");
  });
  it("sem o valor da proposta não há com o que comparar; quem não paga não entra na conta", () => {
    expect(recusaDaSoma({ ...comum, totalDaPropostaCents: null, pagamentos: pagos, novo: { leadDocumentId: "b", amountCents: 1 } })).toBeNull();
    const semPrincipal = [{ ...partes[0], pays: false }, partes[1], partes[2]];
    expect(
      recusaDaSoma({
        ...comum,
        partes: semPrincipal,
        totalDaPropostaCents: 42500,
        pagamentos: [pagos[1]],
        novo: { leadDocumentId: "b", amountCents: 14000 },
      })
    ).toBeNull();
  });
});

describe("o contrato lista os CNPJs participantes (D3)", () => {
  const empresa: DadosDaEmpresaNoContrato = {
    companyName: "Grupo de Teste",
    cnpj: "11.222.333/0001-81",
    legalName: "Matriz Ltda",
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
    employeeCount: 10,
    holderFeeCents: 7000,
    includesDependents: true,
    dependentFeeCents: 3000,
    dependentMode: "PER_DEPENDENT",
    dependentFamilyFeeCents: null,
    dependentFamilyExtraFeeCents: null,
    dependentFamilySize: null,
  };
  const base = { faixas: [], contratada: null, unidades: [{ city: "Cambé", state: "PR" }], beneficios: 2, hoje: "2026-12-01", empresa };

  it("a frase: a CONTRATANTE e os outros, com CNPJ e quantidade por extenso", () => {
    const t = textoDosCnpjsParticipantes(partes, numeroComExtenso);
    expect(t).toContain("a cobrança emitida em separado para cada um deles");
    expect(t).toContain("a CONTRATANTE, CNPJ nº 11.222.333/0001-81, com 5 (cinco) Titulares e 3 (três) dependentes");
    expect(t).toContain("Filial A, CNPJ nº 22.333.444/0001-81, com 3 (três) Titulares e 1 (um) dependente");
    expect(t).toContain("Filial B, CNPJ nº 33.444.555/0001-81, com 2 (dois) Titulares");
  });

  it("um CNPJ só: nada muda; a principal que não paga não é listada", () => {
    expect(textoDosCnpjsParticipantes([], numeroComExtenso)).toBe("");
    expect(textoDosCnpjsParticipantes([partes[0]], numeroComExtenso)).toBe("");
    const t = textoDosCnpjsParticipantes([{ ...partes[0], pays: false }, partes[1]], numeroComExtenso);
    expect(t).not.toContain("a CONTRATANTE, CNPJ");
    expect(t).toContain("Filial A");
  });

  it("entra no fim da base de cobrança (cláusula quarta), e sem lista o campo é o de sempre", () => {
    const sem = montarContrato({ ...base, camposDoModelo: ["valores", "base_de_cobranca"] });
    const com = montarContrato({ ...base, participantes: partes, camposDoModelo: ["valores", "base_de_cobranca"] });
    expect(sem.valores.base_de_cobranca).not.toContain("participam do Programa");
    expect(com.valores.base_de_cobranca).toBe(
      `${sem.valores.base_de_cobranca}; ${textoDosCnpjsParticipantes(partes, numeroComExtenso)}`
    );
    expect(com.avisos.join(" ")).not.toContain("mais de um CNPJ");
  });

  it("modelo sem o campo: avisa que a lista NÃO sai no texto", () => {
    const antigo = montarContrato({ ...base, participantes: partes, camposDoModelo: ["valores"] });
    expect(antigo.avisos.join(" ")).toContain("mais de um CNPJ que paga");
  });

  it("a quantidade na tela", () => {
    expect(quantidadeDaParte({ holders: 1, dependents: 0 })).toBe("1 titular");
    expect(quantidadeDaParte({ holders: 5, dependents: 3 })).toBe("5 titulares e 3 dependentes");
  });
});

describe("régua: o que não pode se perder", () => {
  const ACOES = ler("src/app/(app)/empresarial/funil/[leadId]/actions.ts");
  const FECHAR = ler("src/app/(app)/empresarial/funil/actions.ts");

  const trecho = (texto: string, inicio: string, fim: string) => {
    const i = texto.indexOf(inicio);
    if (i < 0) throw new Error(`NÃO MEDI: não achei "${inicio}"`);
    const f = texto.indexOf(fim, i + inicio.length);
    if (f < 0) throw new Error(`NÃO MEDI: não achei o fim "${fim}"`);
    return texto.slice(i, f);
  };

  it("o selo só marca com TODOS os CNPJs pagos (D2)", () => {
    const selo = trecho(SQL, "function empresarial._lead_sync_implantation_seal", "$fn$;");
    expect(selo).toContain("if v.pagas = v.partes then");
    expect(selo).toContain("set implantation_paid_at = null");
  });

  it("a lista trava com a proposta assinada e só grava pela porta", () => {
    expect(SQL).toContain(
      "create trigger lead_documents_proposta_travada\n  before insert or update or delete on empresarial.lead_documents\n  for each row execute function empresarial.guard_lead_proposal();"
    );
    expect(SQL).not.toMatch(/create policy \w+ on empresarial\.lead_(documents|implantation_payments)\s+for (all|insert|update|delete)/);
  });

  it("uma implantação viva por lead E por documento", () => {
    expect(SQL).toContain("create unique index if not exists adhesion_billing_implantacao_do_lead_por_doc");
    expect(SQL).toContain("(origin_lead_id, coalesce(company_document_id,");
  });

  it("função nova não responde sem login", () => {
    const criadas = [...SQL.matchAll(/create or replace function (empresarial\.\w+)\(/g)].map((m) => m[1]);
    expect(criadas.length).toBeGreaterThanOrEqual(9);
    for (const f of criadas) {
      expect(SQL, f).toMatch(new RegExp(`revoke execute on function ${f.replace(".", "\\.")}\\([^)]*\\) from public, anon, authenticated;`));
    }
  });

  it("o registro único recusa quando a proposta tem mais de um CNPJ", () => {
    const unico = trecho(ACOES, "export async function registerImplantationPayment", "\n}\n");
    expect(unico).toContain("partesQuePagam(db, leadId)");
    expect(unico.indexOf("partesQuePagam(db, leadId)")).toBeLessThan(unico.indexOf('.from("commercial_leads")'));
    const desfazer = trecho(ACOES, "export async function clearImplantationPayment", "\n}\n");
    expect(desfazer).toContain("partesQuePagam(db, leadId)");
  });

  it("o pagamento por CNPJ confere a soma ANTES de gravar e respeita o Asaas ligado", () => {
    const porCnpj = trecho(ACOES, "export async function registerDocumentPayment", "\n}\n");
    expect(porCnpj.indexOf("asaasDoEmpresarialLigado()")).toBeGreaterThan(0);
    expect(porCnpj.indexOf("recusaDaSoma(")).toBeLessThan(porCnpj.indexOf('"set_lead_document_payment"'));
  });

  it("a proposta confere a lista antes de gravar o levantamento", () => {
    const salvar = trecho(ACOES, "export async function saveProposal", "\n}\n");
    expect(salvar.indexOf("problemasDosCnpjs(")).toBeLessThan(salvar.indexOf("await gravarNoLevantamento("));
    expect(salvar).toContain('formData.has("cnpjs_na_tela")');
  });

  it("criar a empresa confere os CNPJs em uso ANTES de criar, e leva os documentos", () => {
    const fechar = trecho(FECHAR, "export async function convertLeadToCompany", "\n}\n");
    expect(fechar.indexOf('"lead_documents_in_use"')).toBeLessThan(fechar.indexOf('.from("companies")'));
    expect(fechar.indexOf('"lead_documents_to_company"')).toBeGreaterThan(fechar.indexOf('.from("companies")'));
    expect(fechar.indexOf('"lead_documents_to_company"')).toBeLessThan(fechar.indexOf('"post_lead_implantation"'));
  });
});
