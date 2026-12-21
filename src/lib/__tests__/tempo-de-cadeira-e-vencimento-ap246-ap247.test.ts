import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (p: string) =>
  readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

// AP246 (OC-00063): salvar o cadastro do procedimento apagava o tempo de
// cadeira que o protocolo de sessões tinha acabado de gravar. O banco passou a
// manter a soma (0451) e a edição não grava mais o campo.
describe("tempo de cadeira pelas sessões (AP246)", () => {
  const sql = ler("supabase/migrations/0451_tempo_de_cadeira_pelas_sessoes.sql");

  it("um gatilho em procedures força a soma das sessões da rede", () => {
    expect(sql).toMatch(
      /create trigger procedures_minutes_from_sessions\s+before update of estimated_minutes on public\.procedures/
    );
    expect(sql).toContain("new.estimated_minutes := v_total;");
  });

  it("mudar sessão da rede recalcula o total", () => {
    expect(sql).toMatch(
      /create trigger procedure_sessions_sync_minutes\s+after insert or update or delete on public\.procedure_sessions/
    );
  });

  it("a soma é interna (não responde a quem está logado)", () => {
    expect(sql).toMatch(
      /revoke execute on function public\._procedure_network_minutes\(uuid\)\s+from public, anon, authenticated/
    );
  });

  it("a edição do procedimento não grava o tempo vindo do formulário", () => {
    const actions = ler("src/app/(app)/procedimentos/actions.ts");
    const corpo =
      actions.split("export async function editProcedure(")[1]?.split("\nexport async function")[0] ?? "";
    expect(corpo).toContain("const { estimated_minutes: _tempoIgnorado, ...colunas } = colunasDoForm;");
    expect(corpo).toContain('if (key === "estimated_minutes") continue;');
  });
});

// AP247: a conferência da data do 1º vencimento do acordo ortodôntico estava
// sem as barras invertidas e recusava qualquer data.
describe("1º vencimento do acordo ortodôntico (AP247)", () => {
  const src = ler("src/app/(app)/apresentacao/[clientId]/negotiation-actions.ts");
  const regex = /if \(primeiro && !\/(.+?)\/\.test\(primeiro\)\)/.exec(src)?.[1];

  it("a conferência existe", () => {
    expect(regex).toBeTruthy();
  });

  it("aceita uma data real e recusa texto que não é data", () => {
    const re = new RegExp(regex as string);
    expect(re.test("2026-12-21")).toBe(true);
    expect(re.test("21/12/2026")).toBe(false);
    expect(re.test("dddd-dd-dd")).toBe(false);
  });
});
