import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// RÉGUA (5005): regra de leitura (policy) do módulo Documentos não chama
// função FECHADA para o usuário logado.
//
// Regra de linha roda com a permissão de quem lê. A 5004 escreveu as cinco
// regras das tabelas `doc_norm_*` chamando `_doc_norm_editor(uuid)`, que a
// própria migração fechou para `authenticated`: toda leitura direta dessas
// tabelas caía em "permission denied" e a ficha do normativo abria "página
// não encontrada". O ensaio da 5004 não pegou porque as funções rodam como
// donas do banco. Achado na tela do treino, 16/12/2026.
//
// A régua lê as migrações 5000+ em ordem, guarda a ÚLTIMA versão de cada
// regra e o último estado de permissão de cada função, e reprova a regra que
// chama uma função cuja última palavra é "fechada para authenticated".

const PASTA = "supabase/migrations";

type Estado = "aberta" | "fechada";

function lerMigracoes(): { nome: string; sql: string }[] {
  return readdirSync(PASTA)
    .filter((n) => /^5\d{3}[a-z]?_.*\.sql$/.test(n))
    .sort()
    .map((nome) => ({ nome, sql: readFileSync(join(PASTA, nome), "utf8").replace(/\r\n/g, "\n") }));
}

/** Tira comentários de linha, para o texto explicativo não contar. */
function semComentarios(sql: string): string {
  return sql.replace(/--[^\n]*/g, "");
}

function analisar(migracoes: { nome: string; sql: string }[]) {
  const permissao = new Map<string, Estado>();
  const regras = new Map<string, { origem: string; expressao: string }>();
  for (const { nome, sql } of migracoes) {
    const limpo = semComentarios(sql);
    // Eventos na ordem em que aparecem no arquivo.
    const eventos: { pos: number; aplicar: () => void }[] = [];
    for (const m of limpo.matchAll(/revoke\s+execute\s+on\s+function\s+public\.(\w+)\s*\([^)]*\)\s+from\s+([^;]+);/gi)) {
      const fn = m[1].toLowerCase();
      if (/\bauthenticated\b/i.test(m[2])) eventos.push({ pos: m.index!, aplicar: () => permissao.set(fn, "fechada") });
    }
    for (const m of limpo.matchAll(/grant\s+execute\s+on\s+function\s+public\.(\w+)\s*\([^)]*\)\s+to\s+([^;]+);/gi)) {
      const fn = m[1].toLowerCase();
      if (/\bauthenticated\b/i.test(m[2])) eventos.push({ pos: m.index!, aplicar: () => permissao.set(fn, "aberta") });
    }
    for (const m of limpo.matchAll(/create\s+policy\s+"?(\w+)"?\s+on\s+public\.(\w+)([\s\S]*?);/gi)) {
      const chave = `${m[2]}.${m[1]}`.toLowerCase();
      eventos.push({ pos: m.index!, aplicar: () => regras.set(chave, { origem: nome, expressao: m[3] }) });
    }
    eventos.sort((a, b) => a.pos - b.pos).forEach((e) => e.aplicar());
  }
  return { permissao, regras };
}

function problemas(migracoes: { nome: string; sql: string }[]): string[] {
  const { permissao, regras } = analisar(migracoes);
  const achados: string[] = [];
  for (const [chave, { origem, expressao }] of regras) {
    for (const m of expressao.matchAll(/public\.(\w+)\s*\(/gi)) {
      const fn = m[1].toLowerCase();
      if (permissao.get(fn) === "fechada") achados.push(`${chave} (${origem}) chama ${fn}, fechada para authenticated`);
    }
  }
  return achados;
}

describe("regra de linha do módulo Documentos não chama função fechada (5005)", () => {
  const migracoes = lerMigracoes();

  it("a régua mediu alguma coisa (não passa por ausência)", () => {
    const { regras, permissao } = analisar(migracoes);
    expect(migracoes.length).toBeGreaterThanOrEqual(6);
    expect(regras.size).toBeGreaterThanOrEqual(15);
    expect(permissao.get("_doc_norm_editor")).toBe("fechada");
    expect(permissao.get("doc_norm_i_edit")).toBe("aberta");
  });

  it("nenhuma regra de leitura vigente chama função fechada para o usuário logado", () => {
    expect(problemas(migracoes)).toEqual([]);
  });

  it("a régua reprova o defeito da 5004 (sem a 5005, as cinco regras caem)", () => {
    const sem5005 = migracoes.filter((m) => !m.nome.startsWith("5005"));
    const achados = problemas(sem5005);
    expect(achados.length).toBe(5);
    expect(achados.every((a) => a.includes("_doc_norm_editor"))).toBe(true);
  });
});
