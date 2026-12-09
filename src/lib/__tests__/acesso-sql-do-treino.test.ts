import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  acharMigracao,
  avisosDoArquivo,
  conferenciaDoArquivo,
  recusaProducao,
} from "../../../scripts/treino-sql-regras.mjs";

// RÉGUA DA PORTA DE SQL DO TREINO (supabase/so-no-treino, 09/12/2026).
//
// A porta `agente_treino_sql` roda QUALQUER comando como dona do banco. Ela só
// é aceitável porque existe só no treino. Esta régua reprova:
//   * o arquivo dentro de `supabase/migrations/` (iria para a produção);
//   * o arquivo sem a trava "só o treino" como PRIMEIRO comando;
//   * a função sem a guarda do crachá no primeiro comando, ou sem a segunda
//     trava do treino;
//   * gravar por padrão (o padrão é desfazer);
//   * ligar/desligar o escopo aberto a algum papel da API;
//   * o comando da sessão falando com a produção, ou lendo a chave de serviço.

const raiz = process.cwd();
const ARQUIVO = "supabase/so-no-treino/acesso_sql_do_treino.sql";
const bruto = readFileSync(path.join(raiz, ARQUIVO), "utf8").replace(/\r\n/g, "\n");
const sql = bruto.replace(/--[^\n]*/g, "");

function corpo(nome: string): string {
  const ini = sql.lastIndexOf(`create or replace function public.${nome}(`);
  if (ini < 0) return "";
  const abre = sql.indexOf("$$", ini);
  const fecha = sql.indexOf("$$", abre + 2);
  return abre < 0 || fecha < 0 ? "" : sql.slice(abre + 2, fecha);
}

/** O primeiro comando executado do arquivo é a trava do treino? */
export function comecaPelaTrava(texto: string): boolean {
  const primeiro = texto.trim();
  if (!/^do\s+\$trava\$/i.test(primeiro)) return false;
  const bloco = primeiro.slice(0, primeiro.indexOf("$trava$;"));
  return /mirror_state/.test(bloco) && /is_mirror/.test(bloco) && /raise\s+exception\s+'SO_NO_TREINO/i.test(bloco);
}

/** A função começa pela guarda do crachá com o escopo certo? */
export function portaGuardada(body: string): boolean {
  const depois = body.split(/\bbegin\b/i)[1];
  if (!depois) return false;
  const primeiro = depois.trim().split(";")[0].replace(/\s+/g, " ");
  return /^v_key\s*:=\s*public\._agent_require\('treino_sql',/i.test(primeiro);
}

describe("porta de SQL do treino", () => {
  it("o arquivo existe e a régua enxerga a função (não passa por não achar nada)", () => {
    expect(corpo("agente_treino_sql").length).toBeGreaterThan(200);
    expect(corpo("agente_treino_sql_ligar").length).toBeGreaterThan(50);
  });

  it("nada disso mora em supabase/migrations (não vai para a produção)", () => {
    const pasta = path.join(raiz, "supabase/migrations");
    const arquivos = readdirSync(pasta).filter((f) => f.endsWith(".sql"));
    expect(arquivos.length).toBeGreaterThan(400);
    const culpados = arquivos.filter((f) => {
      const t = readFileSync(path.join(pasta, f), "utf8");
      return /agente_treino_sql|'treino_sql'/.test(t);
    });
    expect(culpados, "a porta de SQL do treino apareceu numa migração").toEqual([]);
  });

  it("o primeiro comando do arquivo é a trava 'só o treino'", () => {
    expect(comecaPelaTrava(sql)).toBe(true);
    // provada quebrando: sem a trava, ou com ela depois de outro comando.
    expect(comecaPelaTrava("create table x(); " + sql)).toBe(false);
    expect(comecaPelaTrava(sql.replace(/SO_NO_TREINO/g, "OUTRA"))).toBe(false);
    expect(comecaPelaTrava(sql.replace(/is_mirror/g, "outra_coisa"))).toBe(false);
  });

  it("a função começa pela guarda do crachá, com o escopo treino_sql", () => {
    const body = corpo("agente_treino_sql");
    expect(portaGuardada(body)).toBe(true);
    // provada quebrando
    expect(portaGuardada(body.replace("'treino_sql'", "'relatos'"))).toBe(false);
    expect(portaGuardada(body.replace(/begin/i, "begin perform 1;"))).toBe(false);
  });

  it("a função confere a cada chamada que o banco é o treino, antes de rodar qualquer coisa", () => {
    const body = corpo("agente_treino_sql");
    const trava = body.indexOf("raise exception 'SO_NO_TREINO'");
    const roda = body.indexOf("execute v_sql");
    expect(trava).toBeGreaterThan(0);
    expect(roda).toBeGreaterThan(trava);
    expect(body.slice(0, trava)).toMatch(/mirror_state[\s\S]*is_mirror|is_mirror[\s\S]*mirror_state/);
  });

  it("o padrão é DESFAZER; gravar só de propósito", () => {
    expect(sql).toMatch(/p_desfazer\s+boolean\s+default\s+true/i);
    expect(corpo("agente_treino_sql")).toMatch(/v_desfazer\s+boolean\s*:=\s*coalesce\(p_desfazer,\s*true\)/i);
  });

  it("cada comando fica no registro, que não abre para a API", () => {
    expect(corpo("agente_treino_sql")).toMatch(/insert\s+into\s+public\.agent_sql_log/i);
    expect(sql).toMatch(/revoke\s+all\s+on\s+table\s+public\.agent_sql_log\s+from\s+anon,\s*authenticated/i);
    expect(sql).toMatch(/before\s+update\s+or\s+delete\s+on\s+public\.agent_sql_log/i);
  });

  it("só a porta vai para o anon; ligar e desligar ficam fechados para todos os papéis da API", () => {
    const concedidas = [...sql.matchAll(/grant\s+execute\s+on\s+function\s+public\.(\w+)\s*\([^)]*\)\s+to\s+([^;]+);/gi)].map((m) => m[1]);
    expect(concedidas).toEqual(["agente_treino_sql"]);
    const tabelas = [...sql.matchAll(/grant\s+[^;]*\s+on\s+(?:table\s+)?public\.(\w+)\s+to\s+[^;]+;/gi)].filter(
      (m) => !/\bfunction\b/i.test(m[0])
    );
    expect(tabelas.map((m) => m[1]), "tabela concedida pela porta de SQL").toEqual([]);
    for (const nome of ["agente_treino_sql_ligar", "agente_treino_sql_desligar"]) {
      expect(sql, nome).toMatch(
        new RegExp(`revoke\\s+execute\\s+on\\s+function\\s+public\\.${nome}\\(text\\)\\s+from\\s+public,\\s*anon,\\s*authenticated,\\s*service_role`, "i")
      );
    }
    expect(corpo("agente_treino_sql_ligar")).toMatch(/SO_NO_TREINO/);
  });

  it("o comando da sessão só fala com o treino e nunca lê a chave de serviço", () => {
    for (const f of ["scripts/treino-sql.mjs", "scripts/treino-sql-regras.mjs"]) {
      const txt = readFileSync(path.join(raiz, f), "utf8");
      expect(txt, f).not.toMatch(/SERVICE_ROLE/);
      expect(txt, f).not.toMatch(/readFileSync\([^)]*\.env/);
      expect(txt, f).not.toMatch(/clienteDoAgente\(\s*["']producao["']\s*\)/);
    }
    const cmd = readFileSync(path.join(raiz, "scripts/treino-sql.mjs"), "utf8");
    expect([...cmd.matchAll(/clienteDoAgente\(([^)]*)\)/g)].map((m) => m[1])).toEqual(['"treino"']);
    expect(cmd).toMatch(/recusaProducao\(/);
    expect(recusaProducao("https://hvhbijctanrrkxhemlza.supabase.co")).toBe(true);
    expect(recusaProducao("https://bsnptybalszjjbhxeejo.supabase.co")).toBe(false);
    expect(recusaProducao(undefined)).toBe(false);
  });

  it("acha a migração pelo número e recusa o número repetido", () => {
    const lista = ["0411_a.sql", "0411_b.sql", "0443_acesso.sql"];
    expect(acharMigracao("0443", lista)).toEqual({ arquivo: "0443_acesso.sql" });
    expect(acharMigracao("supabase/migrations/0411_b.sql", lista)).toEqual({ arquivo: "0411_b.sql" });
    expect(acharMigracao("0411", lista).erro).toMatch(/2 arquivos/);
    expect(acharMigracao("0999", lista).erro).toMatch(/nenhuma/);
  });

  it("a conferência do fim do arquivo só é usada quando é um select único", () => {
    expect(conferenciaDoArquivo("create table x();\n-- Conferência (só leitura): esperado 1\nselect\n  1 as um;\n")).toBe("select\n  1 as um");
    expect(conferenciaDoArquivo("create table x();\nselect 1;")).toBeNull();
    expect(conferenciaDoArquivo("-- Conferência\nselect 1; select 2;")).toBeNull();
    expect(conferenciaDoArquivo("-- Conferência\nupdate x set a = 1;")).toBeNull();
    // A da 0443 de verdade é achada (a régua não passa por não achar nada).
    const m0443 = readdirSync(path.join(raiz, "supabase/migrations")).find((f) => f.startsWith("0443_"));
    const t = readFileSync(path.join(raiz, "supabase/migrations", m0443 ?? ""), "utf8");
    expect(conferenciaDoArquivo(t)).toMatch(/^select[\s\S]*internas_fechadas_0$/);
  });

  it("avisa o que a porta não roda", () => {
    expect(avisosDoArquivo("begin;\nupdate x set a=1 where true;\ncommit;").length).toBe(1);
    expect(avisosDoArquivo("set local role authenticated;").length).toBe(1);
    expect(avisosDoArquivo("-- begin;\ncreate table x();")).toEqual([]);
    // `begin` de corpo de função não é transação solta.
    expect(avisosDoArquivo("create function f() returns int language plpgsql as $$\nbegin\n  return 1;\nend $$;")).toEqual([]);
  });
});
