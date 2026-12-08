import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// RÉGUA DO ACESSO RESTRITO DAS SESSÕES NA NUVEM (0443).
//
// O acesso do agente abre funções ao papel `anon` — o papel de QUALQUER
// visitante da internet. A única coisa que separa o visitante do agente é a
// guarda `_agent_require` (ou, em `agente_quem_sou`, a chave lida e recusada
// na mão). Esta régua reprova:
//   * função concedida a anon cujo corpo não começa pela guarda;
//   * tabela concedida a anon ou authenticated;
//   * criar/desligar chave aberto a qualquer papel da API;
//   * os scripts do agente encostando na chave de serviço.

const raiz = process.cwd();
const migracao = readdirSync(path.join(raiz, "supabase/migrations")).find((f) =>
  f.startsWith("0443_")
);

function semComentarios(sql: string) {
  return sql.replace(/--[^\n]*/g, "");
}

const sql = semComentarios(
  readFileSync(path.join(raiz, "supabase/migrations", migracao ?? "inexistente"), "utf8")
);

/** Nomes das funções concedidas a anon na migração. */
function concedidasAoAnon(texto: string): string[] {
  return [
    ...texto.matchAll(/grant\s+execute\s+on\s+function\s+public\.(\w+)\s*\([^)]*\)\s+to\s+([^;]+);/gi),
  ]
    .filter((m) => /\banon\b/i.test(m[2]))
    .map((m) => m[1]);
}

/** O corpo (entre `begin` e o fim) da função, na ÚLTIMA definição do arquivo. */
function corpo(texto: string, nome: string): string | null {
  const ini = texto.lastIndexOf(`create or replace function public.${nome}(`);
  if (ini < 0) return null;
  const abre = texto.indexOf("$$", ini);
  const fecha = texto.indexOf("$$", abre + 2);
  if (abre < 0 || fecha < 0) return null;
  return texto.slice(abre + 2, fecha);
}

/** O primeiro comando depois do `begin` começa pela guarda? */
export function comecaPelaGuarda(body: string): boolean {
  const depois = body.split(/\bbegin\b/i)[1];
  if (!depois) return false;
  const primeiro = depois.trim().split(";")[0].replace(/\s+/g, " ");
  if (/^(perform|v_key\s*:=)\s+public\._agent_require\(/i.test(primeiro)) return true;
  // agente_quem_sou: lê a chave e recusa na mão, sem exigir escopo.
  return (
    /^v_key\s*:=\s*public\._agent_key_from_request\(\)/i.test(primeiro) &&
    /if\s+v_key\.id\s+is\s+null\s+then\s+raise\s+exception\s+'NOT_ALLOWED'/i.test(
      depois.replace(/\s+/g, " ")
    )
  );
}

describe("acesso do agente (0443)", () => {
  it("a migração existe e a régua enxerga as portas (não passa por não achar nada)", () => {
    expect(migracao).toBeTruthy();
    expect(concedidasAoAnon(sql).length).toBe(11);
  });

  it("toda função aberta ao anon começa pela guarda da chave", () => {
    const semGuarda = concedidasAoAnon(sql).filter((n) => {
      const b = corpo(sql, n);
      return !b || !comecaPelaGuarda(b);
    });
    expect(semGuarda, "função aberta à internet sem a guarda _agent_require").toEqual([]);
  });

  it("a régua da guarda reprova um corpo sem ela (provada quebrando)", () => {
    expect(comecaPelaGuarda("declare x int; begin return 1; end;")).toBe(false);
    expect(
      comecaPelaGuarda("begin select 1; perform public._agent_require('backlog','x'); end;")
    ).toBe(false);
    expect(comecaPelaGuarda("begin perform public._agent_require('backlog','x'); end;")).toBe(true);
  });

  it("só portas agente_* vão para o anon; nenhuma interna", () => {
    for (const n of concedidasAoAnon(sql)) expect(n, n).toMatch(/^agente_/);
    expect(concedidasAoAnon(sql)).not.toContain("agente_criar_chave");
    expect(concedidasAoAnon(sql)).not.toContain("agente_desligar_chave");
  });

  it("nenhuma tabela é concedida a anon ou authenticated", () => {
    const tabelas = [...sql.matchAll(/grant\s+[^;]*\s+on\s+(?:table\s+)?public\.(\w+)\s+to\s+([^;]+);/gi)]
      .filter((m) => !/\bfunction\b/i.test(m[0]))
      .filter((m) => /\b(anon|authenticated)\b/i.test(m[2]));
    expect(tabelas.map((m) => m[1])).toEqual([]);
    // E as duas tabelas novas tiram o acesso que o Supabase dá por padrão.
    expect(sql).toMatch(/revoke\s+all\s+on\s+table\s+public\.agent_keys\s+from\s+anon,\s*authenticated/i);
    expect(sql).toMatch(/revoke\s+all\s+on\s+table\s+public\.agent_calls\s+from\s+anon,\s*authenticated/i);
  });

  it("criar e desligar chave ficam fechados para todos os papéis da API", () => {
    for (const nome of ["agente_criar_chave", "agente_desligar_chave"]) {
      const re = new RegExp(
        `revoke\\s+execute\\s+on\\s+function\\s+public\\.${nome}\\([^)]*\\)\\s+from\\s+public,\\s*anon,\\s*authenticated,\\s*service_role`,
        "i"
      );
      expect(sql, nome).toMatch(re);
      expect(sql, nome).not.toMatch(new RegExp(`grant\\s+execute\\s+on\\s+function\\s+public\\.${nome}\\b`, "i"));
    }
  });

  it("o banco guarda só o hash da chave", () => {
    const criar = corpo(sql, "agente_criar_chave") ?? "";
    expect(criar).toMatch(/sha256\(/);
    // A tabela não tem coluna para a chave em texto.
    const tabela = sql.slice(sql.indexOf("create table if not exists public.agent_keys"));
    expect(tabela.slice(0, tabela.indexOf(");"))).not.toMatch(/\bkey_text\b|\bsecret\b|\bplain/i);
  });

  it("os scripts do agente nunca encostam na chave de serviço", () => {
    for (const f of ["scripts/agente-conexao.mjs", "scripts/relatos.mjs", "scripts/agente-conferir.mjs"]) {
      const txt = readFileSync(path.join(raiz, f), "utf8");
      expect(txt, f).not.toMatch(/SERVICE_ROLE/);
      // Nem lê arquivo .env (o do PC tem a chave de serviço).
      expect(txt, f).not.toMatch(/readFileSync\([^)]*\.env/);
    }
  });

  it("o cabeçalho do script é o mesmo que o banco lê", () => {
    const conexao = readFileSync(path.join(raiz, "scripts/agente-conexao.mjs"), "utf8");
    const nome = conexao.match(/CABECALHO\s*=\s*"([^"]+)"/)?.[1];
    expect(nome).toBe("x-riszon-agente-key");
    expect(sql).toContain(`->> '${nome}'`);
  });
});
