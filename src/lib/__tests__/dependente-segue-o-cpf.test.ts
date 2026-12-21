import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { avisoDoVinculo } from "@/lib/empresarial/vinculo-do-dependente";

/**
 * AP248 (1054): corrigir o CPF do dependente tem de levar o vínculo junto.
 * O relato: dependente incluída com o CPF errado ficou presa ao prontuário
 * criado por engano; o prontuário certo ficou sem o selo e sem o desconto.
 */
const raiz = join(__dirname, "..", "..", "..");
const ler = (p: string) => readFileSync(join(raiz, p), "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/1054_dependente_segue_o_cpf.sql");
const semComentario = sql.replace(/--[^\n]*/g, "");

describe("1054 — o vínculo do dependente segue o CPF", () => {
  it("o gatilho ouve a mudança do CPF do dependente", () => {
    expect(semComentario).toMatch(
      /create trigger dependents_follow_cpf\s+after update of cpf on empresarial\.dependents/
    );
  });

  it("a troca grava client_id no SET (é o que refaz o selo dos dois prontuários)", () => {
    expect(semComentario).toMatch(/update empresarial\.dependents\s+set client_id = v_alvo/);
  });

  it("encerra o histórico do antigo e abre o do novo", () => {
    expect(semComentario).toMatch(/set ended_at = now\(\)\s+where client_id = v_dep\.client_id/);
    expect(semComentario).toMatch(/insert into empresarial\.membership_history/);
  });

  it("nunca apaga prontuário", () => {
    expect(semComentario).not.toMatch(/delete\s+from\s+public\.clients/i);
  });

  it("as funções internas não respondem à API", () => {
    expect(semComentario).toContain(
      "revoke execute on function empresarial._dependent_follow_cpf(uuid, text) from public, anon, authenticated"
    );
    expect(semComentario).toContain(
      "revoke execute on function empresarial.dependents_follow_cpf_trg() from public, anon, authenticated"
    );
  });

  it("a tela avisa quando o vínculo mudou", () => {
    const acoes = ler("src/app/(app)/empresarial/[companyId]/employee-actions.ts");
    expect(acoes).toContain("avisoDoVinculo(antes, depois)");
    const tela = ler("src/app/(app)/empresarial/[companyId]/titulares-tab.tsx");
    expect(tela).toContain("r.aviso");
  });
});

describe("avisoDoVinculo", () => {
  const de = (clientId: string | null, clientCode: string | null, cpf: string | null) => ({
    clientId,
    clientCode,
    clientCpfDigits: cpf,
  });

  it("vínculo trocado: diz para onde foi e quem ficou sem", () => {
    const a = avisoDoVinculo(de("a", "PRE-00092", "111"), de("b", "CBE-00023", "222"));
    expect(a).toContain("CBE-00023");
    expect(a).toContain("PRE-00092");
  });

  it("mesmo prontuário com o CPF corrigido: avisa a correção", () => {
    expect(avisoDoVinculo(de("a", "PRE-00001", "111"), de("a", "PRE-00001", "222"))).toContain(
      "corrigido"
    );
  });

  it("nada mudou, ou não havia vínculo: sem aviso", () => {
    expect(avisoDoVinculo(de("a", "X", "111"), de("a", "X", "111"))).toBeNull();
    expect(avisoDoVinculo(de(null, null, null), de(null, null, null))).toBeNull();
    expect(avisoDoVinculo(de("a", "X", null), de("a", "X", null))).toBeNull();
  });
});
