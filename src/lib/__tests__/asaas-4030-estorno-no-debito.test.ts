// 4030 — o estorno de cobrança paga no cartão de débito, com o custo (spec 23.4 e 23.5).
// Decisão do dono (01/12/2026): o custo de R$ 5,00 tem de ficar claro ANTES de pedir,
// e tem de aparecer no financeiro.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { avisoDoEstornoNoDebito, esperaDoEstornoNoDebito } from "@/lib/asaas/estorno-debito";

const ler = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const SQL = ler("supabase/migrations/4030_asa4_estorno_no_debito_com_custo.sql");
const TELA = ler("src/app/(app)/prontuarios/[id]/split-da-cobranca.tsx");
const SERVIDOR = ler("src/lib/asaas/split-servidor.ts");
const ACOES = ler("src/app/(app)/prontuarios/[id]/estorno-actions.ts");
const CENTRAL = ler("src/app/(app)/central/split-actions.ts");
const DISTRATO = ler("src/app/(app)/financeiro/cobrancas-automaticas/distrato-actions.ts");

describe("o aviso antes de pedir o estorno no débito", () => {
  it("diz o custo, quem paga e que vira despesa da unidade", () => {
    const a = avisoDoEstornoNoDebito(500);
    expect(a.custo).toContain("R$ 5,00");
    expect(a.custo).toContain("da unidade");
    expect(a.custo).toContain("despesa");
  });
  it("usa o valor da Central, não um valor fixo", () => {
    expect(avisoDoEstornoNoDebito(650).custo).toContain("R$ 6,50");
  });
  it("sem o custo cadastrado, não inventa: manda conferir", () => {
    expect(avisoDoEstornoNoDebito(null).custo).toMatch(/sem o custo/);
    expect(avisoDoEstornoNoDebito(0).custo).not.toContain("R$");
  });
  it("diz o link do pagador e o prazo de até 3 dias úteis", () => {
    const a = avisoDoEstornoNoDebito(500);
    expect(a.prazo).toContain("link");
    expect(a.prazo).toContain("3 dias úteis");
  });
});

describe("só depois de recebida", () => {
  it("recebida: pode pedir", () => {
    expect(esperaDoEstornoNoDebito({ recebida: true, creditoEm: "2026-12-01" })).toBeNull();
  });
  it("ainda não recebida: explica e diz quando", () => {
    expect(esperaDoEstornoNoDebito({ recebida: false, creditoEm: "2026-12-03" })).toContain("03/12/2026");
  });
  it("sem data do crédito: explica sem inventar a data", () => {
    expect(esperaDoEstornoNoDebito({ recebida: false, creditoEm: null })).toContain("sem data prevista");
  });
});

describe("a tela da ficha", () => {
  it("mostra o custo dentro da janela de confirmação, antes do botão", () => {
    const janela = TELA.slice(TELA.indexOf("<DialogTitle>Pedir o estorno total</DialogTitle>"));
    expect(janela.indexOf("avisoDoEstornoNoDebito(debito.custoCents).custo")).toBeGreaterThan(0);
    expect(janela.indexOf("avisoDoEstornoNoDebito(debito.custoCents).custo")).toBeLessThan(janela.indexOf("Pedir estorno"));
  });
  it("antes de recebida o botão fica travado, com a explicação", () => {
    expect(TELA).toMatch(/const boletoBloqueado =[\s\S]{0,160}\|\| !!debitoEspera/); // 4031 quebrou a linha (o prazo do cartão)
    expect(TELA).toContain("{debitoEspera && <span");
  });
  it("no débito não oferece o estorno com valor (parcial)", () => {
    expect(TELA).toContain("{!peloLink && prazo.situacao !== \"vencido\" && <EstornoComValor"); // 4031: fora do prazo, também não
  });
  it("mostra a tarifa lançada quando o estorno conclui", () => {
    expect(TELA).toContain("dados.refund.fee_cents");
  });
});

describe("o servidor", () => {
  it("o débito segue o caminho do link do pagador (celular e e-mail), como o boleto", () => {
    expect(SERVIDOR).toMatch(/args\.billingType === "DEBIT_CARD" \? "debito"/);
    expect(SERVIDOR).toContain('const peloLink = kind === "boleto" || kind === "debito";');
  });
  it("tenta a rota do link e, só se o Asaas RECUSAR o pedido, a rota geral — nunca depois de erro de rede", () => {
    const f = SERVIDOR.slice(SERVIDOR.indexOf("async function pedirEstornoDoDebito"), SERVIDOR.indexOf("A rotina diária: cada pedido pendente"));
    expect(f.indexOf("refundBankSlip(")).toBeLessThan(f.indexOf("refundPayment("));
    expect(f).toMatch(/httpStatus >= 400 && e\.httpStatus < 500/);
    expect(f).toContain("if (!recusaDoPedido) throw e;");
  });
  it("as mensagens novas existem", () => {
    expect(ACOES).toContain("DEBIT_NOT_RECEIVED");
    expect(ACOES).toContain("DEBITO_PELO_ESTORNO_TOTAL");
    expect(DISTRATO).toContain("DEBITO_USE_O_PIX");
  });
  it("o distrato não oferece para estorno a cobrança paga no débito", () => {
    expect(DISTRATO).toContain('.filter((c) => c.paid_billing_type !== "DEBIT_CARD")');
  });
  it("só o Admin Master muda o custo na Central", () => {
    const f = CENTRAL.slice(CENTRAL.indexOf("export async function salvarCustoDoEstornoNoDebito"));
    expect(f.indexOf("session.isAdminMaster")).toBeLessThan(f.indexOf('rpc("debit_refund_fee_save"'));
  });
});

describe("a migração 4030", () => {
  it("o custo nasce preenchido com R$ 5,00", () => {
    expect(SQL).toMatch(/add column if not exists debit_refund_fee_cents bigint not null default 500/);
  });
  it("só o Admin Master grava; anônimo não executa", () => {
    expect(SQL).toMatch(/function public\.debit_refund_fee_save[\s\S]*?if not public\.is_admin_master\(\) then raise exception 'NOT_ALLOWED'/);
    expect(SQL).toContain("revoke execute on function public.debit_refund_fee_save(bigint) from public, anon, authenticated;");
  });
  it("o pedido decide pelo meio USADO e só aceita o débito já recebido", () => {
    expect(SQL).toContain("v_meio := coalesce(c.paid_billing_type, c.billing_type);");
    expect(SQL).toContain("if v_meio = 'DEBIT_CARD' and c.status <> 'liquidada' then raise exception 'DEBIT_NOT_RECEIVED'; end if;");
  });
  it("a tarifa entra na 2.4.03, como saída, uma vez por cobrança, só no débito", () => {
    expect(SQL).toContain("('2.4.03', 'Tarifa de estorno (Asaas)', '2.4', 'expense'");
    expect(SQL).toMatch(/new\.status = 'estornada' and old\.status is distinct from 'estornada' and new\.paid_billing_type = 'DEBIT_CARD'/);
    expect(SQL).toMatch(/not exists \(select 1 from public\.financial_entries f where f\.source_type = 'debit_refund_fee' and f\.source_id = new\.id\)/);
    expect(SQL).toMatch(/'2\.4\.03', v_on, v_on, v_on, v_fee, 'outflow', 'settled', 'debit_refund_fee'/);
  });
  it("está na lista das migrações do Asaas, na posição 36", () => {
    expect(SQL).toContain("('4030', 'O estorno no débito, com o custo', 'col', 'gateway_split_settings.debit_refund_fee_cents', 36)");
  });
});
