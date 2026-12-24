import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  avisosDoCancelamento,
  erroDoCancelamento,
  pagamentoMudou,
  porqueDoDistrato,
  type PagamentoNoTermo,
} from "@/lib/venda-direta-cancelamento";

// Sem os comentários: régua que lê comentário passa com o código arrancado.
const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/4041_venda_direta_cancelar_e_maquininha.sql").replace(/--.*$/gm, "");
const semComentario = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const caixa = semComentario(ler("src/components/venda-direta/caixa.tsx"));
const caixaAcoes = semComentario(ler("src/app/(app)/comercial/venda-direta/caixa-actions.ts"));
const acoes = semComentario(ler("src/app/(app)/comercial/venda-direta/actions.ts"));
const lista = semComentario(ler("src/app/(app)/comercial/venda-direta/direct-sale-item.tsx"));
const termo = semComentario(ler("src/lib/venda-direta-termo.ts"));
const funcao = (nome: string) => {
  const i = sql.indexOf(`create or replace function public.${nome}(`);
  expect(i, nome).toBeGreaterThan(-1);
  return sql.slice(i, sql.indexOf("\n$$;", i));
};

describe("4041 — a regra no banco (ensaio: docs/comercial/ensaio-4041.sql)", () => {
  it("AP250: a maquininha fecha a venda, só na venda nova e na parcela dela", () => {
    expect(funcao("enforce_sale_closed_before_receipt")).toMatch(
      /new\.payment_method = 'cartao_parcelado'\s+and v_rule = 'asa4'\s+and v_inst\.payment_method = 'cartao_parcelado'/
    );
  });
  it("a porta trava a venda, exige motivo e usa a mesma regra que a tela lê", () => {
    const f = funcao("direct_sale_cancel");
    expect(f).toContain("for update");
    expect(f).toContain("raise exception 'REASON_REQUIRED'");
    expect(f).toContain("public._direct_sale_cancel_mode(p_sale_id)");
    expect(f).toContain("raise exception 'MANAGER_REQUIRED'");
    expect(f).toContain("public.reverse_payment_receipt(");
    expect(funcao("direct_sale_cancel_check")).toContain("public._direct_sale_cancel_mode(p_sale_id)");
  });
  it("a porta antiga não cancela venda concluída nem estorna", () => {
    const f = funcao("cancel_direct_sale");
    expect(f).toContain("raise exception 'ALREADY_CLOSED'");
    expect(f).toContain("raise exception 'DISTRATO_REQUIRED'");
  });
});

describe("os textos do cancelamento", () => {
  it("desfazer diz quanto é estornado", () => {
    const a = avisosDoCancelamento({ modo: "desfazer", pago: 30000, feitos: 0, concluida: true });
    expect(a[0]).toContain("R$ 300,00");
  });
  it("procedimento feito: o texto muda com a venda concluída ou aberta", () => {
    const base = { modo: "direto" as const, pago: 0, feitos: 1 };
    expect(avisosDoCancelamento({ ...base, concluida: true }).join()).toContain("continua como feito");
    expect(avisosDoCancelamento({ ...base, concluida: false }).join()).toContain("passa a cancelado");
  });
  it("cada motivo do distrato que o banco devolve tem frase própria", () => {
    const doBanco = [...funcao("_direct_sale_cancel_mode").matchAll(/'distrato'::text, '(\w+)'::text/g)].map((m) => m[1]);
    expect(doBanco.length).toBe(6);
    for (const p of doBanco) expect(porqueDoDistrato(p), p).not.toBe(porqueDoDistrato(null));
  });
  it("as recusas viram português e o distrato é marcado", () => {
    expect(erroDoCancelamento("DISTRATO_REQUIRED:outro_dia")).toMatchObject({ distrato: true });
    expect(erroDoCancelamento("DISTRATO_REQUIRED:outro_dia")!.texto).toContain("outro dia");
    expect(erroDoCancelamento("MANAGER_REQUIRED")!.texto).toContain("Gerente");
    expect(erroDoCancelamento("qualquer outra coisa")).toBeNull();
  });
});

describe("AP251 — o termo acompanha o pagamento", () => {
  const p: PagamentoNoTermo = {
    meio: "boleto",
    parcelas: 2,
    desconto: 0,
    acrescimo: 0,
    cobrancas: [
      { vencimento: "2026-12-23", valor: 5000, meio: "boleto" },
      { vencimento: "2027-01-23", valor: 5000, meio: "boleto" },
    ],
  };
  it("igual não muda (meio da parcela vazio = o da venda)", () => {
    expect(pagamentoMudou(p, { ...p, cobrancas: p.cobrancas.map((c) => ({ ...c, meio: null })) })).toBe(false);
  });
  it("meio, parcelas, desconto, data, valor ou meio de uma parcela mudam", () => {
    const troca = (c: object) => ({ ...p, cobrancas: [{ ...p.cobrancas[0], ...c }, p.cobrancas[1]] });
    for (const d of [
      { ...p, meio: "pix" },
      { ...p, parcelas: 3 },
      { ...p, desconto: 100 },
      { ...p, acrescimo: 100 },
      { ...p, cobrancas: p.cobrancas.slice(1) },
      troca({ vencimento: "2026-12-24" }),
      troca({ valor: 4999 }),
      troca({ meio: "dinheiro" }),
    ])
      expect(pagamentoMudou(p, d)).toBe(true);
  });
  it("o termo antigo é cancelado ANTES de gravar, e o novo sai depois", () => {
    const f = caixaAcoes.slice(caixaAcoes.indexOf("export async function salvarPagamentoDaVenda("));
    const cancela = f.indexOf('cancelarTermoDaVenda(saleId, "troca")');
    const grava = f.indexOf("const r = await gravarPagamento(");
    const envia = f.indexOf("await enviarTermo(saleId)");
    expect(cancela).toBeGreaterThan(-1);
    expect(grava).toBeGreaterThan(cancela);
    expect(envia).toBeGreaterThan(grava);
  });
  it("já assinado na ZapSign para a troca, sem mexer no pacote", () => {
    expect(termo).toMatch(/if \(jaAssinado && troca\)\s+return \{\s+ok: false/);
  });
  it("as duas telas salvam pela porta que troca o termo", () => {
    expect(lista).toContain("salvarPagamentoDaVenda(");
    expect(caixa).toContain("salvarPagamentoDaVenda(");
    expect(caixa).not.toContain("já foi enviado");
  });
});

describe("o Cancelar está à vista", () => {
  it("no caixa: definindo o pagamento, no fechamento e na concluída, fora do Mais", () => {
    expect(caixa.match(/<CancelarVenda\b/g)?.length).toBe(3);
    for (const d of caixa.split("<details").slice(1)) expect(d.split("</details>")[0]).not.toContain("<CancelarVenda");
  });
  it("na lista do Comercial também, e as duas telas passam pelo mesmo componente", () => {
    expect(lista).toContain("<CancelarVenda");
    expect(caixa + lista).not.toContain("cancelDirectSale(");
  });
  it("o servidor confere o caso ANTES de cancelar cobrança no Asaas", () => {
    const f = acoes.slice(acoes.indexOf("export async function cancelDirectSale("));
    const confere = f.indexOf("await situacaoDoCancelamento(saleId)");
    expect(confere).toBeGreaterThan(-1);
    expect(f.indexOf("cancelarLinksDoCartao(blocos")).toBeGreaterThan(confere);
    expect(f.indexOf("comBoletosCancelados<")).toBeGreaterThan(confere);
  });
});
