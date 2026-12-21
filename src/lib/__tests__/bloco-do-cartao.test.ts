import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildSchedule, type ScheduleEntry } from "@/lib/payments";
import { errosDoBlocoDoCartao, inicioDoBloco, mudarInicioDoBloco } from "@/lib/bloco-do-cartao";
import { aplicarMeioDaEntrada } from "@/lib/fechamento-do-contrato";

const CARTAO = "cartao_parcelado_asaas";

/** O parcelamento como a tela monta: entrada (com meio próprio) + parcelas no meio da venda. */
function contrato(primeiro: string, entradaCents = 0, parcelas = 3): ScheduleEntry[] {
  return aplicarMeioDaEntrada(
    buildSchedule({ totalCents: 90000 + entradaCents, downPaymentCents: entradaCents, installments: parcelas, firstDueDate: primeiro }),
    entradaCents > 0 ? "pix" : null
  );
}

describe("AP244 (OC-00062): o cartão parcelado pelo Asaas avisado na tela", () => {
  it("passa quando a 1ª parcela vence até o dia 28", () => {
    expect(errosDoBlocoDoCartao(contrato("2026-12-28"), CARTAO)).toEqual([]);
    expect(errosDoBlocoDoCartao(contrato("2027-01-01"), CARTAO)).toEqual([]);
  });

  it("o caso do relato: em 21/12, mais de 7 dias cai no dia 29 e é recusado, com o caminho", () => {
    const erros = errosDoBlocoDoCartao(contrato("2026-12-29"), CARTAO);
    expect(erros).toHaveLength(1);
    expect(erros[0]).toMatch(/até o dia 28/);
    expect(erros[0]).toMatch(/dia 1º do mês seguinte/);
  });

  it("a entrada no Pix não entra na conta: quem manda é a 1ª parcela do cartão", () => {
    // Entrada em 21/12 (Pix), parcelas do cartão a partir de 21/01: passa.
    expect(errosDoBlocoDoCartao(contrato("2026-12-21", 10000), CARTAO)).toEqual([]);
    // Entrada no dia 30: a 1ª do cartão cai em 30/01 e é recusada.
    expect(errosDoBlocoDoCartao(contrato("2026-12-30", 10000), CARTAO)[0]).toMatch(/dia 28/);
  });

  it("outro meio de pagamento não tem essa regra", () => {
    expect(errosDoBlocoDoCartao(contrato("2026-12-31"), "boleto")).toEqual([]);
    expect(errosDoBlocoDoCartao(contrato("2026-12-31"), null)).toEqual([]);
  });

  it("data de uma parcela fora do mês a mês é recusada (o 'Só esta cobrança')", () => {
    const p = contrato("2026-12-10");
    const mexido = p.map((e, i) => (i === 1 ? { ...e, dueDate: "2027-01-15" } : e));
    expect(errosDoBlocoDoCartao(mexido, CARTAO)[0]).toMatch(/mês a mês/);
  });

  it("valor diferente entre as parcelas é recusado", () => {
    const p = contrato("2026-12-10");
    const mexido = p.map((e, i) => (i === 0 ? { ...e, amountCents: e.amountCents + 100 } : i === 1 ? { ...e, amountCents: e.amountCents - 100 } : e));
    expect(errosDoBlocoDoCartao(mexido, CARTAO)[0]).toMatch(/mesmo valor/);
  });

  it("data em branco não vira erro do cartão (a regra geral já acusa)", () => {
    expect(errosDoBlocoDoCartao(contrato(""), CARTAO)).toEqual([]);
  });

  it("mudar a 1ª parcela do cartão leva as outras, e a entrada fica onde está", () => {
    const p = contrato("2026-12-21", 10000);
    const i = inicioDoBloco(p, CARTAO);
    expect(i).toBe(1);
    const novo = mudarInicioDoBloco(p, CARTAO, "2027-02-05");
    expect(novo.map((e) => e.dueDate)).toEqual(["2026-12-21", "2027-02-05", "2027-03-05", "2027-04-05"]);
    expect(errosDoBlocoDoCartao(novo, CARTAO)).toEqual([]);
  });

  it("a tela e o servidor usam a conferência (régua)", () => {
    const painel = readFileSync("src/app/(app)/apresentacao/[clientId]/negotiation-panel.tsx", "utf8");
    expect(painel).toMatch(/errosDoBlocoDoCartao\(schedule, effectiveMethod/);
    expect(painel).toMatch(/meioPadrao=\{effectiveMethod \|\| null\}/);
    const acao = readFileSync("src/app/(app)/comercial/payment-schedule-actions.ts", "utf8");
    expect(acao).toMatch(/errosDoBlocoDoCartao\(input\.entries/);
    const editor = readFileSync("src/components/payment-schedule-editor.tsx", "utf8");
    expect(editor).toMatch(/errosDoBlocoDoCartao\(entries, meioPadrao\)/);
  });
});

describe("AP245: expressão de data sem as barras não volta", () => {
  // `/^d{4}-d{2}-d{2}$/` não casa com data nenhuma: o acordo ortodôntico com o
  // 1º vencimento preenchido era sempre recusado.
  function arquivos(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) return n === "__tests__" ? [] : arquivos(p);
      return /\.(ts|tsx)$/.test(n) ? [p] : [];
    });
  }
  it("nenhum arquivo de src confere data com d{4} sem a barra", () => {
    const todos = arquivos("src");
    expect(todos.length).toBeGreaterThan(100);
    const ruins = todos.filter((p) => /[\^(/]d\{\d\}/.test(readFileSync(p, "utf8")));
    expect(ruins).toEqual([]);
  });
  it("a ação do acordo ortodôntico aceita uma data de verdade", () => {
    const acao = readFileSync("src/app/(app)/apresentacao/[clientId]/negotiation-actions.ts", "utf8");
    const m = /primeiro && !(\/[^/]+\/)\.test\(primeiro\)/.exec(acao);
    expect(m).not.toBeNull();
    const re = new RegExp(m![1].slice(1, -1));
    expect(re.test("2027-01-10")).toBe(true);
    expect(re.test("10/01/2027")).toBe(false);
  });
});
