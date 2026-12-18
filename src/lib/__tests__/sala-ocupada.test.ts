import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ocupaASala } from "@/lib/sala-ocupada";

// AP234 (OC-00058): "sala já está ocupada" com a sala livre. O banco devolve o
// horário com "+00:00"; a tela monta com ".000Z". Comparados como texto, a
// avaliação que termina quando a próxima começa virava conflito.
const outra = (inicio: string, fim: string, extra: Record<string, unknown> = {}) => ({
  id: "x",
  starts_at: inicio,
  ends_at: fim,
  status: "scheduled",
  ...extra,
});

describe("a sala está ocupada? (AP234)", () => {
  it("terminar exatamente quando a próxima começa NÃO é conflito", () => {
    const proxima = outra("2026-12-18T14:30:00+00:00", "2026-12-18T15:30:00+00:00");
    expect(
      ocupaASala(proxima, { inicio: "2026-12-18T14:00:00.000Z", fim: "2026-12-18T14:30:00.000Z" })
    ).toBe(false);
  });

  it("começar exatamente quando a anterior termina NÃO é conflito", () => {
    const anterior = outra("2026-12-18T13:00:00+00:00", "2026-12-18T14:00:00+00:00");
    expect(
      ocupaASala(anterior, { inicio: "2026-12-18T14:00:00.000Z", fim: "2026-12-18T14:30:00.000Z" })
    ).toBe(false);
  });

  it("um minuto de sobra É conflito", () => {
    const proxima = outra("2026-12-18T14:29:00+00:00", "2026-12-18T15:30:00+00:00");
    expect(
      ocupaASala(proxima, { inicio: "2026-12-18T14:00:00.000Z", fim: "2026-12-18T14:30:00.000Z" })
    ).toBe(true);
  });

  it("cancelado, falta, o próprio agendamento e o encaixe não ocupam (como o banco, 0424)", () => {
    const janela = { inicio: "2026-12-18T14:00:00.000Z", fim: "2026-12-18T15:00:00.000Z", ignorar: "eu" };
    const ini = "2026-12-18T14:00:00+00:00";
    const fim = "2026-12-18T15:00:00+00:00";
    expect(ocupaASala(outra(ini, fim, { status: "cancelled" }), janela)).toBe(false);
    expect(ocupaASala(outra(ini, fim, { status: "no_show" }), janela)).toBe(false);
    expect(ocupaASala(outra(ini, fim, { id: "eu" }), janela)).toBe(false);
    expect(ocupaASala(outra(ini, fim, { type: "urgency" }), janela)).toBe(false);
    expect(ocupaASala(outra(ini, fim, { is_fit_in: true }), janela)).toBe(false);
    expect(ocupaASala(outra(ini, fim), janela)).toBe(true);
  });

  it("horário ilegível grita em vez de responder 'livre'", () => {
    expect(() =>
      ocupaASala(outra("lixo", "2026-12-18T15:00:00+00:00"), {
        inicio: "2026-12-18T14:00:00.000Z",
        fim: "2026-12-18T15:00:00.000Z",
      })
    ).toThrow();
  });

  it("a agenda usa a régua, e não volta a comparar horário de agendamento como texto", () => {
    const t = readFileSync(join(process.cwd(), "src/app/(app)/agenda/actions.ts"), "utf8");
    expect(t).toContain("ocupaASala(");
    expect(t).not.toMatch(/\.(starts_at|ends_at)\s*[<>]=?\s*(start|end)ISO\b/);
  });
});
