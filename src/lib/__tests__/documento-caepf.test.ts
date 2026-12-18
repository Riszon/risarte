import { describe, expect, it } from "vitest";
import { isValidCnpj, isValidCpf } from "@/lib/masks";
import { isValidCaepf, validateDocument } from "@/lib/empresarial/documents";

// OC-00052: um CAEPF cadastrado com o tipo CNPJ passava (só o tamanho era
// conferido) e o Asaas recusava a cobrança. Números sintéticos, nunca de cliente.

/** O par de dígitos que faz `base` (12 dígitos) virar um CNPJ válido. */
function sufixoDoCnpj(base: string): string {
  for (let i = 0; i < 100; i++) {
    const s = String(i).padStart(2, "0");
    if (isValidCnpj(base + s)) return s;
  }
  throw new Error("nenhum sufixo de CNPJ: a régua não mediu");
}

const BASE = "123456789001"; // CPF sintético + estabelecimento 001
const CNPJ = BASE + sufixoDoCnpj(BASE);
const CAEPF = BASE + String((Number(sufixoDoCnpj(BASE)) + 12) % 100).padStart(2, "0");

describe("CAEPF pelos dígitos verificadores", () => {
  it("o CAEPF é o CNPJ da mesma base com 12 somado aos dígitos", () => {
    expect(isValidCaepf(CAEPF)).toBe(true);
    expect(isValidCnpj(CAEPF)).toBe(false);
    expect(isValidCaepf(CNPJ)).toBe(false);
  });

  it("passando de 99 volta a contar do zero", () => {
    // procura uma base em que o par do CNPJ seja >= 88
    let base = "";
    for (let n = 100000000001; n < 100000009999; n++) {
      const b = String(n);
      if (Number(sufixoDoCnpj(b)) >= 88) { base = b; break; }
    }
    expect(base).not.toBe("");
    const par = String((Number(sufixoDoCnpj(base)) + 12) % 100).padStart(2, "0");
    expect(isValidCaepf(base + par)).toBe(true);
  });

  it("recusa repetido e tamanho errado", () => {
    expect(isValidCaepf("11111111111111")).toBe(false);
    expect(isValidCaepf("123")).toBe(false);
  });
});

describe("validateDocument confere os dígitos", () => {
  it("CAEPF com o tipo CNPJ: manda trocar para CAEPF", () => {
    expect(validateDocument("CNPJ", CAEPF)).toMatch(/Troque o tipo do documento para CAEPF/);
  });
  it("CNPJ com o tipo CAEPF: manda trocar para CNPJ", () => {
    expect(validateDocument("CAEPF", CNPJ)).toMatch(/Troque o tipo do documento para CNPJ/);
  });
  it("número que não confere em nenhum dos dois", () => {
    const ruim = ["00", "01", "02", "03"].map((s) => BASE + s).find((n) => !isValidCnpj(n) && !isValidCaepf(n))!;
    if (isValidCnpj(ruim) || isValidCaepf(ruim)) throw new Error("escolha outro número de teste");
    expect(validateDocument("CNPJ", ruim)).toMatch(/CNPJ não confere/);
    expect(validateDocument("CAEPF", ruim)).toMatch(/CAEPF não confere/);
  });
  it("aceita os válidos, com ou sem máscara", () => {
    expect(validateDocument("CNPJ", CNPJ)).toBeNull();
    expect(validateDocument("CAEPF", CAEPF)).toBeNull();
    expect(validateDocument("CNPJ", CNPJ.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5"))).toBeNull();
  });
  it("CPF confere os dígitos", () => {
    expect(validateDocument("CPF", "12345678900")).toMatch(/CPF não confere/);
    const cpf = Array.from({ length: 100 }, (_, i) => "123456789" + String(i).padStart(2, "0")).find(isValidCpf)!;
    expect(validateDocument("CPF", cpf)).toBeNull();
  });
  it("o tamanho continua conferido antes", () => {
    expect(validateDocument("CNPJ", "123")).toBe("O CNPJ deve ter 14 dígitos.");
  });
});

describe("Tentar de novo diz por que recusou (4035)", async () => {
  const { recusaDoTentarDeNovo, MOTIVO_DO_EMPRESARIAL } = await import("@/lib/asaas/empresarial");
  it("documento que não é CNPJ manda trocar o tipo para CAEPF", () => {
    expect(recusaDoTentarDeNovo("PAYER_DOCUMENT_INVALID")).toMatch(/troque o tipo do documento para CAEPF/);
    expect(MOTIVO_DO_EMPRESARIAL.documento_invalido).toBe(recusaDoTentarDeNovo("PAYER_DOCUMENT_INVALID"));
  });
  it("sem documento e sem contato têm as mensagens da preparação", () => {
    expect(recusaDoTentarDeNovo("PAYER_NO_DOCUMENT")).toBe(MOTIVO_DO_EMPRESARIAL.sem_documento_aceito);
    expect(recusaDoTentarDeNovo("PAYER_NO_CONTACT")).toBe(MOTIVO_DO_EMPRESARIAL.sem_contato);
    expect(recusaDoTentarDeNovo("CHARGE_NOT_RETRYABLE")).toMatch(/não pode ser tentada de novo/);
  });
});

describe("a 4035 no banco", () => {
  it("o preparo e o Tentar de novo conferem o CNPJ e o Tentar de novo lê de novo quem paga", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/4035_asa5_caepf_do_empresarial_no_asaas.sql", "utf8").replace(/\r\n/g, "\n");
    const retry = sql.slice(sql.indexOf("create or replace function public.corporate_charge_retry"));
    expect(retry).toMatch(/_corporate_payer_of\(cc\.billing_id\)/);
    expect(retry).toMatch(/_cnpj_ok\(py\.doc\)/);
    expect(retry).toMatch(/update public\.corporate_charges\s+set payer_document = py\.doc/);
    expect(sql).toMatch(/return jsonb_build_object\('motivo', 'documento_invalido'\)/);
  });
});
