import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { esperandoOParcelado, pagamentoIncompleto } from "@/lib/venda-direta-caixa";
import { fechaComEstasFuncoes } from "@/lib/venda-direta-quem-fecha";

// Relato do dono, 24/12/2026: a venda com o termo assinado não tinha link, Pix
// nem como receber em dinheiro. Régua sem os comentários (senão ela lê o texto
// que explica a correção e passa com o código arrancado).
const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const codigo = (p: string) => ler(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const sql = ler("supabase/migrations/4042_venda_direta_trocar_pagamento_e_sdr.sql").replace(/--.*$/gm, "");
const funcao = (nome: string) => {
  const i = sql.indexOf(`create or replace function public.${nome}(`);
  expect(i, nome).toBeGreaterThan(-1);
  return sql.slice(i, sql.indexOf("\n$$;", i));
};
const janela = codigo("src/components/venda-direta/pagamento.tsx");
const caixa = codigo("src/components/venda-direta/caixa.tsx");
const acoes = codigo("src/app/(app)/comercial/venda-direta/caixa-actions.ts");

describe("4042 — trocar o pagamento (ensaio: docs/comercial/ensaio-4042.sql)", () => {
  it("a parcela que já teve cobrança é cancelada; só a sem cobrança é apagada", () => {
    const f = funcao("save_payment_schedule");
    const apagar = f.slice(f.lastIndexOf("delete from public.payment_installments"));
    expect(apagar.slice(0, apagar.indexOf(";"))).toContain("not exists (select 1 from public.charges c where c.payment_installment_id = i.id)");
    expect(f.match(/set status = 'cancelada'/g)?.length).toBe(2); // a negociação aberta e a venda
  });
  it("o rateio do benefício não conta a parcela cancelada", () => {
    expect(funcao("apply_sale_benefit_risk").match(/and status <> 'cancelada'/g)?.length).toBe(3);
  });
  it("quem fecha a venda direta lê as cobranças dela, e a SDR fecha pelo alcance", () => {
    expect(funcao("_sale_charges_can")).toContain("public.direct_sale_can_close(");
    expect(funcao("direct_sale_can_close")).toContain("public._sdr_reaches_clinic(p_clinic_id)");
    expect(funcao("_sdr_reaches_clinic")).toContain("providers_with_access(p_clinic_id, 'sdr')");
  });
});

describe("a janela nunca fica muda", () => {
  const viva = { situacao_parcela: "em_aberto", meio: "pix" };
  it("diz o que falta: leitura, parcelas ou forma que não bate", () => {
    expect(pagamentoIncompleto(null, "pix")).toBe("nao_li");
    expect(pagamentoIncompleto([], "cartao_parcelado_asaas")).toBe("sem_parcelas");
    expect(pagamentoIncompleto([{ ...viva, situacao_parcela: "cancelada" }], "pix")).toBe("sem_parcelas");
    expect(pagamentoIncompleto([viva], "cartao_parcelado_asaas")).toBe("nao_batem");
    expect(pagamentoIncompleto([viva], "pix")).toBeNull();
    expect(pagamentoIncompleto([{ ...viva, meio: "dinheiro" }, { ...viva, meio: "boleto" }], "boleto")).toBeNull();
  });
  it("o cartão parcelado: espera nascer só com a criação automática ligada", () => {
    const e = { pronta: true, automatica: true, voltas: 0, maxVoltas: 24 };
    expect(esperandoOParcelado("sem_parcelamento", e)).toBe(true);
    expect(esperandoOParcelado("sem_parcelamento", { ...e, automatica: false })).toBe(false);
    expect(esperandoOParcelado("sem_parcelamento", { ...e, voltas: 24 })).toBe(false);
    expect(esperandoOParcelado("aguardando", { ...e, automatica: false })).toBe(true);
    expect(esperandoOParcelado("pago", e)).toBe(false);
    expect(esperandoOParcelado(null, e)).toBe(false);
  });
  it("o link do parcelado aparece direto na caixa Pagamento, fora do 'Todas as cobranças'", () => {
    const bloco = janela.indexOf("<ParcelamentoDaVendaBloco");
    expect(bloco).toBeGreaterThan(-1);
    expect(bloco).toBeLessThan(janela.indexOf("<details"));
    expect(janela).not.toContain("parcelas.length === 0) return null");
  });
  it("trocar a forma de pagamento está à vista, antes do '⋯ Mais'", () => {
    const f = caixa.slice(caixa.indexOf("function Fechamento("));
    const i = f.indexOf("/> Trocar a forma de pagamento");
    expect(i).toBeGreaterThan(-1);
    expect(i).toBeLessThan(f.indexOf("⋯ Mais</summary>"));
  });
  it("parcelas que não entram devolvem a forma anterior", () => {
    const f = acoes.slice(acoes.indexOf("async function gravarPagamento("), acoes.indexOf("export async function finalizarVendaDireta"));
    expect(f.indexOf("if (!plano.ok)")).toBeGreaterThan(-1);
    expect(f.indexOf('rpc("direct_sale_set_conditions"')).toBeGreaterThan(f.indexOf("if (!plano.ok)"));
  });
  it("trocar com o link do cartão vivo pede confirmação e confere a permissão antes", () => {
    const f = acoes.slice(acoes.indexOf("export async function salvarPagamentoDaVenda"), acoes.indexOf("export async function receberNoBalcao"));
    const pode = f.indexOf("if (pode !== true)");
    const cancela = f.indexOf("await cancelarLinksDoCartao(");
    expect(pode).toBeGreaterThan(-1);
    expect(cancela).toBeGreaterThan(pode);
    expect(f.slice(pode, cancela)).toContain("if (!confirmarCancelamento)");
  });
});

describe("AP253 — quem fecha a venda direta", () => {
  it("a lista da tela é a do banco", () => {
    const doBanco = funcao("direct_sale_can_close").match(/array\[([^\]]+)\]/)![1].split(",").map((s) => s.trim().replace(/'/g, ""));
    for (const f of doBanco) expect(fechaComEstasFuncoes([f as never]), f).toBe(true);
    for (const f of ["clinical_coordinator", "dentist", "commercial_consultant"]) expect(fechaComEstasFuncoes([f as never]), f).toBe(false);
  });
});
