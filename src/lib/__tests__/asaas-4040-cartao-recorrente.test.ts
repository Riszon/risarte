import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AsaasError } from "@/lib/asaas/client";
import { ehRecusaDoCartao, proximaTentativa } from "@/lib/asaas/cartao-recorrente-regras";

// 4040 (spec seção 29): o cartão de crédito recorrente no PPR+.

const erro = (code: ConstructorParameters<typeof AsaasError>[0]["code"]) =>
  new AsaasError({ code, messagePt: "x", logMessage: "x" });

describe("4040 — o que conta como recusa do cartão", () => {
  it("o 400 do Asaas (cartão recusado) conta como tentativa", () => {
    expect(ehRecusaDoCartao(erro("bad_request"))).toBe(true);
  });
  it("falha do Asaas, da rede ou da chave não conta (tenta na próxima rodada)", () => {
    for (const c of ["server_error", "rate_limited", "unauthorized", "forbidden", "not_found", "environment"] as const) {
      expect(ehRecusaDoCartao(erro(c))).toBe(false);
    }
    expect(ehRecusaDoCartao(new Error("timeout"))).toBe(false);
  });
});

describe("4040 — as novas tentativas nos dias 2, 4 e 6 depois do vencimento", () => {
  it("vencimento + 2, + 4 e + 6; fora disso, nenhuma", () => {
    expect(proximaTentativa("2027-01-10", 1)).toBe("2027-01-12");
    expect(proximaTentativa("2027-01-10", 2)).toBe("2027-01-14");
    expect(proximaTentativa("2027-01-30", 3)).toBe("2027-02-05");
    expect(proximaTentativa("2027-01-10", 4)).toBeNull();
    expect(proximaTentativa("2027-01-10", 0)).toBeNull();
  });
});

describe("4040 — o token nunca vai para a tela", () => {
  const telas: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (p.endsWith(".tsx")) telas.push(p);
    }
  };
  andar("src");
  it("nenhuma tela lê o token, o cofre ou a porta do token", () => {
    for (const t of telas) {
      const s = readFileSync(t, "utf8");
      expect(s, t).not.toMatch(/creditCardToken|_card_token_read|token_secret_id|decrypted_secret/);
    }
  });
  it("a porta do token só é chamada no servidor (src/lib/asaas)", () => {
    const quem: string[] = [];
    const andarTs = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) andarTs(p);
        else if (/\.(ts|tsx)$/.test(p) && !p.includes("__tests__") && readFileSync(p, "utf8").includes("_card_token_read")) quem.push(p.replace(/\\/g, "/"));
      }
    };
    andarTs("src");
    expect(quem).toEqual(["src/lib/asaas/cartao-recorrente.ts"]);
  });
});
