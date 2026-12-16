// 4031 (spec 19.41.6, itens 3 a 6): o prazo do estorno do cartão, o cartão recusado,
// a antecipação e a conta da mensageria.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WEBHOOK_EVENTS, WEBHOOK_EVENTS_VERSION } from "@/lib/asaas/api";
import { linhasDeEnvio, type ParcelaDaVenda } from "@/lib/asaas/cobrancas-da-venda";
import {
  MENSAGEM_DO_PRAZO_VENCIDO,
  cartaoForaDoPrazo,
  prazoDoEstornoNoCartao,
  textoDasRecusas,
} from "@/lib/asaas/prazo-do-cartao";
import { SITUACAO, DIVERGENCIA } from "@/lib/finance/repasses-franquia";

const SQL = readFileSync("supabase/migrations/4031_asa4_prazo_do_cartao_recusa_e_antecipacao.sql", "utf8");
const DESFAZER = readFileSync("docs/asaas/desfazer-4031.sql", "utf8");
const ler = (f: string) => readFileSync(f, "utf8");

describe("4031 — o prazo do estorno do cartão (365 dias)", () => {
  it("a data limite é a do pagamento no cartão de crédito + 365 dias; o débito e o Pix ficam de fora", () => {
    expect(SQL).toMatch(/coalesce\(c\.paid_billing_type, c\.billing_type\) = 'CREDIT_CARD' and c\.paid_on is not null\s+then c\.paid_on \+ 365/);
    expect(SQL).toContain("revoke execute on function public._card_refund_deadline(uuid) from public, anon, authenticated;");
  });
  it("as três portas do estorno recusam depois do prazo, e o distrato manda para o Pix", () => {
    expect(SQL).toContain("ANCORA_FALTANDO: charge_refund_check");
    expect(SQL).toContain("ANCORA_FALTANDO: card_block_refund_check");
    expect(SQL).toContain("ANCORA_FALTANDO: refund_request_create");
    expect(SQL.match(/raise exception 'CARD_REFUND_EXPIRED'/g)?.length).toBe(3);
    expect(SQL).toContain("raise exception 'CARTAO_FORA_DO_PRAZO_USE_O_PIX'");
  });
  it("a ficha e a prévia do parcelado leem a data limite", () => {
    expect(SQL).toContain("'cartaoEstornoAte', public._card_refund_deadline(c.id), -- 4031");
    expect(SQL).toContain("'estorno_ate', min(public._card_refund_deadline(c.id)), -- 4031");
  });
  it("na tela: no prazo nada; nos 30 últimos dias avisa; depois trava, com o Pix como saída", () => {
    expect(prazoDoEstornoNoCartao(null, "2026-12-04")).toEqual({ situacao: "sem_prazo" });
    expect(prazoDoEstornoNoCartao("2027-06-01", "2026-12-04")).toEqual({ situacao: "no_prazo", texto: null });
    const perto = prazoDoEstornoNoCartao("2026-12-30", "2026-12-04");
    expect(perto.situacao).toBe("perto");
    expect("texto" in perto && perto.texto).toContain("30/12/2026");
    expect(prazoDoEstornoNoCartao("2026-12-04", "2026-12-04").situacao).toBe("perto");
    const vencido = prazoDoEstornoNoCartao("2026-12-03", "2026-12-04");
    expect(vencido.situacao).toBe("vencido");
    expect("texto" in vencido && vencido.texto).toContain("Pix da conta da unidade");
    expect(MENSAGEM_DO_PRAZO_VENCIDO).toContain("365 dias");
  });
  it("no distrato, o cartão pago há mais de 365 dias sai da lista do Asaas", () => {
    expect(cartaoForaDoPrazo("CREDIT_CARD", "2025-12-03", "2026-12-04")).toBe(true);
    expect(cartaoForaDoPrazo("CREDIT_CARD", "2025-12-04", "2026-12-04")).toBe(false);
    expect(cartaoForaDoPrazo("PIX", "2020-01-01", "2026-12-04")).toBe(false);
    expect(cartaoForaDoPrazo("CREDIT_CARD", null, "2026-12-04")).toBe(false);
    expect(ler("src/app/(app)/financeiro/cobrancas-automaticas/distrato-actions.ts")).toContain("CARTAO_FORA_DO_PRAZO_USE_O_PIX");
  });
  it("as mensagens das três portas existem na tela", () => {
    expect(ler("src/app/(app)/prontuarios/[id]/estorno-actions.ts").match(/CARD_REFUND_EXPIRED/g)?.length).toBe(2);
    expect(ler("src/app/(app)/comercial/parcelado-actions.ts")).toContain("CARD_REFUND_EXPIRED");
  });
});

describe("4031 — o cartão recusado na fatura", () => {
  it("o riSZon passa a assinar os dois avisos, e a versão da lista sobe", () => {
    expect(WEBHOOK_EVENTS).toContain("PAYMENT_CREDIT_CARD_CAPTURE_REFUSED");
    expect(WEBHOOK_EVENTS).toContain("PAYMENT_REPROVED_BY_RISK_ANALYSIS");
    expect(WEBHOOK_EVENTS_VERSION).toBeGreaterThanOrEqual(4); // a 4034 subiu para 5
  });
  it("a partir da 2ª recusa avisa o Gerente e quem fechou a venda, no máximo a cada 2 horas", () => {
    expect(SQL).toContain("if v_n < 2 then return 'cartao_recusado'; end if;");
    expect(SQL).toContain("public._sale_closer(v_neg, v_ds)");
    expect(SQL).toContain("floor(extract(epoch from now()) / 7200)");
    expect(SQL).toContain("até 2 tentativas por hora com o mesmo cartão e até 3 cartões diferentes a cada 2 horas");
    expect(SQL).toContain("revoke execute on function public._charge_card_refused(uuid) from public, anon, authenticated;");
  });
  it("as cobranças da venda mostram as recusas, só enquanto a cobrança está aberta", () => {
    expect(SQL).toContain("'recusas_cartao', public._charge_card_refusals(ch.id)) end, -- 4031");
    const p = (status: string, recusas: number) =>
      ({
        installment_id: "x", seq: 1, tipo: "parcela", vencimento: "2026-12-10", valor: 10000, pago: 0, meio: "cartao",
        situacao_parcela: "em_aberto", parcelado: false, pelo_asaas: true, agendada_para: null, ultimo_envio: null,
        cobranca: { id: "c", status, meio: "CREDIT_CARD", valor: 10000, link: null, boleto: null, pix: null, linha: null, criada_em: null,
          origem: null, enviada_pelo_asaas_em: null, aberta_em: null, paga_em: null, recusas_cartao: recusas },
      }) as unknown as ParcelaDaVenda;
    expect(linhasDeEnvio(p("emitida", 2)).join(" ")).toContain("Cartão recusado 2 vezes");
    expect(linhasDeEnvio(p("paga", 2)).join(" ")).not.toContain("recusado");
    expect(linhasDeEnvio(p("emitida", 0)).join(" ")).not.toContain("recusado");
    expect(textoDasRecusas(1)).toContain("1 vez");
    expect(textoDasRecusas(0)).toBeNull();
  });
});

describe("4031 — a antecipação e a mensageria", () => {
  it("o aviso da antecipação marca a cobrança", () => {
    expect(SQL).toContain("elsif e.event = 'PAYMENT_ANTICIPATED' then -- 4031");
    expect(SQL).toContain("update public.charges set paid_anticipated = true, last_event_at = now() where id = c.id;");
  });
  it("as parcelas do parcelado saem da conta da mensageria", () => {
    expect(SQL).toContain("and ch.installment_block is null)::integer -- 4031: o parcelado vai sem avisos");
    expect(ler("src/app/(app)/central/aba-cobranca.tsx")).not.toContain("descontada na compensação");
  });
  it("o Painel deixa de chamar a falta pequena de mensageria", () => {
    expect(SITUACAO.mensageria).toBe("diferença pequena");
    expect(DIVERGENCIA.mensageria).toContain("arredondamento ou antecipação");
    expect(ler("src/app/(app)/financeiro/repasses-da-franquia/page.tsx")).not.toContain("Provável mensageria");
  });
});

describe("4031 — a migração e o desfazer", () => {
  it("é idempotente, para na âncora faltando e entra na lista", () => {
    expect(SQL.match(/raise exception 'ANCORA_FALTANDO: /g)?.length).toBe(10);
    expect(SQL).toContain("('4031', 'O prazo do cartão, o cartão recusado e a antecipação', 'fn', '_card_refund_deadline', 37)");
  });
  it("a lista ganha só a linha da 4031: as da 4032 e da 4033 ficam (não reescreve a lista)", () => {
    expect(SQL).not.toContain("create or replace function public.gateway_asaas_migrations()");
    expect(SQL).toContain("ANCORA_FALTANDO: gateway_asaas_migrations (a linha da 4030)");
    expect(SQL).toContain("as vizinhas_mantidas");
  });
  it("o desfazer tira cada trecho (também com quebra de linha do Windows) e só a linha da 4031", () => {
    expect(DESFAZER).toContain("replace(d, replace(replace(p_novo, E'\\r\\n', E'\\n'), E'\\n', E'\\r\\n'), p_velho)");
    expect(DESFAZER.match(/select public\._desfazer_4031_troca\(/g)?.length).toBe(10);
    expect(DESFAZER).not.toContain("create or replace function public.gateway_asaas_migrations()");
  });
});
