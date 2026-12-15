import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  lerModoDoFechamento,
  meiosDoContrato,
  passosDoPagamento,
  type ModoDoFechamento,
} from "@/lib/fechamento-do-contrato";
import { faltaGerarNaFicha, situacaoDaParcela, type ParcelaDaVenda } from "@/lib/asaas/cobrancas-da-venda";
import { PAYMENT_METHODS } from "@/lib/commercial";

// AP201 (4032; relatos OC-00045 e OC-00046): o cartão do contrato de
// tratamento vai pelo Asaas, e quem confirma o pagamento é o Asaas.

const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const modo = (m: Partial<ModoDoFechamento> = {}): ModoDoFechamento => ({
  regra: "asa4",
  asaasConfirma: true,
  cobrancaEmitida: false,
  automaticaDaUnidade: false,
  ...m,
});

describe("os meios do contrato", () => {
  it("contrato novo não oferece o parcelado na maquininha; o do Asaas fica", () => {
    const novos = meiosDoContrato(PAYMENT_METHODS, true);
    expect(novos).not.toContain("cartao_parcelado");
    expect(novos).toContain("cartao_parcelado_asaas");
    expect(novos).toContain("cartao");
  });
  it("contrato antigo segue com o que tinha", () => {
    expect(meiosDoContrato(PAYMENT_METHODS, false)).toContain("cartao_parcelado");
  });
});

describe("os passos do pagamento no fechamento", () => {
  const aberta = { paymentIssued: false, paymentConfirmed: false };
  it("sem resposta do banco (sem a 4032): à mão, como sempre", () => {
    const p = passosDoPagamento(aberta, null);
    expect(p.emitida.soLeitura).toBe(false);
    expect(p.confirmado.soLeitura).toBe(false);
  });
  it("quando o Asaas confirma, ninguém marca o pagamento à mão", () => {
    const p = passosDoPagamento(aberta, modo());
    expect(p.confirmado.soLeitura).toBe(true);
    expect(p.confirmado.feito).toBe(false);
    expect(p.confirmado.texto).toMatch(/Asaas/);
    expect(p.emitida.soLeitura).toBe(true);
    expect(p.emitida.texto).toMatch(/ficha do cliente/);
  });
  it("com a criação automática ligada, o texto não manda gerar na ficha", () => {
    const p = passosDoPagamento(aberta, modo({ automaticaDaUnidade: true }));
    expect(p.emitida.texto).toMatch(/nasce sozinha/);
  });
  it("cobrança criada no Asaas marca o passo sozinha", () => {
    const p = passosDoPagamento(aberta, modo({ cobrancaEmitida: true }));
    expect(p.emitida.feito).toBe(true);
    expect(p.emitida.soLeitura).toBe(true);
  });
  it("o Admin Master ainda marca à mão (o banco deixa)", () => {
    expect(passosDoPagamento(aberta, modo(), true).confirmado.soLeitura).toBe(false);
  });
  it("unidade sem Asaas ou contrato antigo: à mão", () => {
    const p = passosDoPagamento(aberta, modo({ asaasConfirma: false, regra: null }));
    expect(p.confirmado.soLeitura).toBe(false);
    expect(p.emitida.soLeitura).toBe(false);
  });
  it("pagamento já confirmado aparece como feito", () => {
    expect(passosDoPagamento({ paymentIssued: true, paymentConfirmed: true }, modo({ asaasConfirma: false })).confirmado.feito).toBe(true);
  });
  it("resposta do banco estranha não vira 'o Asaas confirma'", () => {
    expect(lerModoDoFechamento(null)).toBeNull();
    expect(lerModoDoFechamento({ asaas_confirma: "true" })?.asaasConfirma).toBe(false);
    expect(lerModoDoFechamento({ asaas_confirma: true, regra: "asa4" })?.asaasConfirma).toBe(true);
  });
});

describe("a parcela sem cobrança", () => {
  const base = {
    installment_id: "i1",
    seq: 1,
    vencimento: "2026-12-20",
    valor: 10000,
    situacao_parcela: "em_aberto",
    pelo_asaas: true,
    parcelado: false,
    agendada_para: "2026-12-15",
    cobranca: null,
    ultimo_envio: null,
  } as unknown as ParcelaDaVenda;
  it("com a criação automática, segue 'Agendada para'", () => {
    expect(situacaoDaParcela(base).rotulo).toBe("Agendada para 15/12");
  });
  it("sem a criação automática, não promete agendamento: manda gerar na ficha", () => {
    expect(situacaoDaParcela(base, false).rotulo).toMatch(/gere na ficha/);
    expect(faltaGerarNaFicha({ automatica: false, parcelas: [base] })).toBe(true);
    expect(faltaGerarNaFicha({ automatica: true, parcelas: [base] })).toBe(false);
  });
  it("parcela do balcão não pede para gerar", () => {
    expect(faltaGerarNaFicha({ automatica: false, parcelas: [{ ...base, pelo_asaas: false }] })).toBe(false);
  });
});

describe("a 4032 e a tela (régua)", () => {
  const sql = ler("supabase/migrations/4032_asa4_cartao_do_contrato_pelo_asaas.sql");
  it("o cartão do contrato novo vira CREDIT_CARD, só com a marca", () => {
    expect(sql).toMatch(/pn\.method_rule = 'asa4' and i\.payment_method = 'cartao' then 'CREDIT_CARD'/);
  });
  it("a recusa da marca à mão está no fechamento, só para a origem manual", () => {
    expect(sql).toMatch(/p_source = 'manual' and p_value and p_step in \('payment', 'payment_confirmed'\)[^\n]*ASAAS_CONFIRMS/);
  });
  it("as funções internas não respondem à API", () => {
    for (const f of ["plan_negotiations_method_rule()", "_negotiation_asaas_confirms(uuid)", "commercial_closing_mode(uuid)"]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
    }
  });
  it("não recria sale_charges_read (a 4031 mexeu nela)", () => {
    expect(sql).not.toMatch(/function public\.sale_charges_read/);
  });
  it("o painel da negociação usa a regra dos meios, e as ações traduzem as recusas", () => {
    const A = "src/app/(app)/apresentacao/[clientId]/";
    expect(ler(A + "negotiation-panel.tsx")).toMatch(/meiosDoContrato\(/);
    expect(ler(A + "closing-actions.ts")).toMatch(/ASAAS_CONFIRMS/);
    expect(ler(A + "negotiation-actions.ts")).toMatch(/METHOD_NOT_ALLOWED/);
    expect(ler(A + "closing-panel.tsx")).toMatch(/passosDoPagamento\(/);
    expect(ler(A + "closing-panel.tsx")).not.toMatch(/marcação manual por enquanto/);
  });
});
