import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// OC-00027 (0437): a cobertura dada na Franqueadora nascia SEM alcance nas
// unidades (`unit_scope` nulo) e não chegava a unidade nenhuma — o Consultor
// Comercial de apoio não aparecia para agendar a apresentação em Londrina.
// A função de apoio passa a herdar o alcance da função principal da pessoa.

const sql = readFileSync(
  join(process.cwd(), "supabase", "migrations", "0437_cobertura_na_franqueadora_alcanca_as_unidades.sql"),
  "utf8",
).replace(/\r\n/g, "\n");

describe("OC-00027 — cobertura na Franqueadora alcança as unidades", () => {
  it("é gatilho na tabela de verdade, só para a linha de apoio sem alcance", () => {
    expect(sql).toContain("after insert on public.user_clinic_roles_all");
    expect(sql).toContain("when (new.assignment_kind = 'apoio' and new.unit_scope is null)");
  });

  it("herda o alcance da principal; 'nenhuma' ou vazio vira 'todas'; Financeiro sempre 'todas'", () => {
    expect(sql).toContain("when r.role = 'finance_franchisor' then 'all'");
    expect(sql).toContain("when v_principal.unit_scope in ('all', 'specific') then v_principal.unit_scope");
    expect(sql).toMatch(/else 'all'\s+end::public\.unit_scope;/);
    expect(sql).toContain("insert into public.role_unit_access (user_clinic_role_id, clinic_id)");
  });

  it("corrige as linhas de apoio que já existem sem alcance", () => {
    expect(sql).toMatch(/where u\.assignment_kind = 'apoio' and u\.unit_scope is null\s+loop/);
  });

  it("as funções internas não respondem à API", () => {
    expect(sql).toContain(
      "revoke execute on function public._coverage_apply_unit_scope(uuid) from public, anon, authenticated;",
    );
    expect(sql).toContain(
      "revoke execute on function public._coverage_unit_scope_trg() from public, anon, authenticated;",
    );
  });
});
