import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  aplicarMeioDaEntrada,
  ehMeioDaEntrada,
  faltaMeioDaEntrada,
  lerPassagem,
  meioDaEntradaSalva,
  recusaDaPassagem,
} from "@/lib/fechamento-do-contrato";
import { lerProposta, parcelamentoDaNegociacao } from "@/lib/proposta-de-pagamento";
import type { ScheduleEntry } from "@/lib/payments";

// 4033 (AP201; relatos OC-00045 e OC-00046): o contrato antigo, sem assinatura
// e sem recebimento, passa para a regra nova; e a entrada do contrato novo tem
// meio próprio (o parcelamento do Asaas só aceita parcelas iguais).

const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const parcelas: ScheduleEntry[] = [
  { seq: 1, kind: "entrada", dueDate: "2026-12-09", amountCents: 300000 },
  { seq: 2, kind: "parcela", dueDate: "2027-01-09", amountCents: 43166, paymentMethod: "boleto" },
  { seq: 3, kind: "parcela", dueDate: "2027-02-09", amountCents: 43170 },
];

describe("o meio da entrada", () => {
  it("a entrada leva o meio escolhido; as outras seguem a venda", () => {
    const r = aplicarMeioDaEntrada(parcelas, "cartao");
    expect(r.map((e) => e.paymentMethod)).toEqual(["cartao", null, null]);
  });
  it("meio que o Asaas não cobra sozinho não entra", () => {
    expect(aplicarMeioDaEntrada(parcelas, "dinheiro")[0].paymentMethod).toBeNull();
    expect(aplicarMeioDaEntrada(parcelas, "cartao_parcelado")[0].paymentMethod).toBeNull();
    expect(ehMeioDaEntrada("pix")).toBe(true);
    expect(ehMeioDaEntrada("cartao_parcelado_asaas")).toBe(false);
  });
  it("sem meio escolhido, ninguém tem meio próprio (contrato antigo)", () => {
    expect(aplicarMeioDaEntrada(parcelas, null).every((e) => e.paymentMethod === null)).toBe(true);
  });
  it("no cartão parcelado pelo Asaas a entrada precisa de meio próprio", () => {
    const base = { regraNova: true, meioDaVenda: "cartao_parcelado_asaas", entradaCents: 300000, meioDaEntrada: "" };
    expect(faltaMeioDaEntrada(base)).toBe(true);
    expect(faltaMeioDaEntrada({ ...base, meioDaEntrada: "pix" })).toBe(false);
    expect(faltaMeioDaEntrada({ ...base, entradaCents: 0 })).toBe(false);
    expect(faltaMeioDaEntrada({ ...base, meioDaVenda: "boleto" })).toBe(false);
    expect(faltaMeioDaEntrada({ ...base, regraNova: false })).toBe(false);
  });
  it("a entrada salva volta para a tela com o meio dela", () => {
    expect(meioDaEntradaSalva(aplicarMeioDaEntrada(parcelas, "boleto"))).toBe("boleto");
    expect(meioDaEntradaSalva(parcelas)).toBe("");
    expect(meioDaEntradaSalva(null)).toBe("");
  });
});

describe("a proposta guarda o meio próprio", () => {
  const proposta = [
    { kind: "entrada", due_date: "2026-12-09", amount_cents: 300000, payment_method: "cartao" },
    { kind: "parcela", due_date: "2027-01-09", amount_cents: 43166, payment_method: "cartao_parcelado_asaas" },
  ];
  it("só é próprio o meio que difere do da venda", () => {
    const r = lerProposta(proposta, "cartao_parcelado_asaas");
    expect(r.map((e) => e.paymentMethod)).toEqual(["cartao", null]);
  });
  it("sem saber o meio da venda, ninguém tem meio próprio (orçamento impresso, leitura antiga)", () => {
    expect(lerProposta(proposta).every((e) => e.paymentMethod === null)).toBe(true);
  });
  it("as cobranças de verdade também trazem o meio próprio", () => {
    const r = parcelamentoDaNegociacao(
      [
        { seq: 1, kind: "entrada", due_date: "2026-12-09", amount_cents: 300000, status: "em_aberto", payment_method: "pix" },
        { seq: 2, kind: "parcela", due_date: "2027-01-09", amount_cents: 43166, status: "em_aberto", payment_method: "boleto" },
      ],
      null,
      "boleto"
    );
    expect(r.map((e) => e.paymentMethod)).toEqual(["pix", null]);
  });
});

describe("a passagem para a regra nova", () => {
  it("lê a resposta do banco; lixo vira nulo", () => {
    expect(lerPassagem({ pode: true, motivo: null })).toEqual({ pode: true, motivo: null });
    expect(lerPassagem({ pode: false, motivo: "HAS_PAYMENTS" })).toEqual({ pode: false, motivo: "HAS_PAYMENTS" });
    expect(lerPassagem(null)).toBeNull();
  });
  it("cada recusa do banco tem a sua frase", () => {
    const codigos = ["ALREADY_NEW_RULE", "SALE_IN_PROGRESS", "HAS_PAYMENTS", "CHARGE_ACTIVE", "SIGNATURE_IN_PROGRESS", "NEGOTIATION_CLOSED", "NOT_ALLOWED", "NOT_FOUND"];
    const frases = codigos.map((c) => recusaDaPassagem(c));
    expect(new Set(frases).size).toBe(codigos.length);
    for (const f of frases) expect(f).not.toMatch(/^Não foi possível/);
    expect(recusaDaPassagem("outro erro")).toMatch(/^Não foi possível/);
  });
});

describe("a 4033 e a tela (régua)", () => {
  const sql = ler("supabase/migrations/4033_asa4_contrato_antigo_passa_para_a_regra_nova.sql");
  const A = "src/app/(app)/apresentacao/[clientId]/";
  it("todo código de recusa do banco tem frase na tela", () => {
    const codigos = [...sql.matchAll(/then '([A-Z_]+)'/g)].map((m) => m[1]);
    expect(codigos.length).toBeGreaterThanOrEqual(7);
    for (const c of codigos) expect(recusaDaPassagem(c), c).not.toMatch(/^Não foi possível/);
  });
  it("as quatro funções fecham a porta de quem não está logado", () => {
    for (const f of ["_negotiation_new_rule_block", "_negotiation_can_negotiate", "negotiation_can_go_to_new_rule", "negotiation_to_new_rule"]) {
      expect(sql).toContain(`revoke execute on function public.${f}(uuid) from public, anon, authenticated;`);
    }
  });
  it("a porta confere quem chama e o que impede, antes de mexer", () => {
    const corpo = sql.slice(sql.indexOf("function public.negotiation_to_new_rule"));
    const guarda = corpo.indexOf("_negotiation_can_negotiate(v.clinic_id)");
    const impede = corpo.indexOf("_negotiation_new_rule_block(p_negotiation_id)");
    const mexe = corpo.indexOf("update public.plan_negotiations");
    expect(guarda).toBeGreaterThan(0);
    expect(impede).toBeGreaterThan(guarda);
    expect(mexe).toBeGreaterThan(impede);
  });
  it("a entrada da maquininha vira cartão à vista; as outras, o parcelamento do Asaas", () => {
    expect(sql).toMatch(/when e->>'kind' = 'entrada' then 'cartao' else 'cartao_parcelado_asaas'/);
  });
  it("o painel aplica o meio da entrada e barra o salvar sem ele; o aceite traduz a recusa", () => {
    const painel = ler(A + "negotiation-panel.tsx");
    expect(painel).toMatch(/aplicarMeioDaEntrada\(scheduleDaTela, regraNovaDoContrato \? downMethod : null\)/);
    expect(painel).toMatch(/if \(semMeioDaEntrada\) \{\s*toast\.error\(AVISO_MEIO_DA_ENTRADA\)/);
    expect(painel).toMatch(/passagemParaARegraNova\?\.pode/);
    const acoes = ler(A + "negotiation-actions.ts");
    expect(acoes).toMatch(/rpc\("negotiation_to_new_rule"/);
    expect(acoes).toMatch(/PARCELADO_ASAAS_/);
  });
  it("o servidor só aceita meio próprio na entrada do contrato", () => {
    expect(ler("src/app/(app)/comercial/payment-schedule-actions.ts")).toMatch(
      /input\.negotiationId && input\.entries\.some\(\(e\) => e\.paymentMethod && !\(e\.kind === "entrada" && ehMeioDaEntrada\(e\.paymentMethod\)\)\)/
    );
  });
});
