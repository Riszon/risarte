import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * O Next recusa dois parâmetros de NOMES DIFERENTES no mesmo nível da rota
 * ("You cannot use different slug names for the same dynamic path"). A pasta
 * de grupo, `(app)`, não entra no endereço: `src/app/documentos/[id]` e
 * `src/app/(app)/documentos/[codigo]` caem os dois em `/documentos/[…]`.
 *
 * O build, os tipos e os testes passavam com o conflito (18/12/2026, relato
 * da sessão do Asaas): só o `next dev` e o `next start` recusam, e a Vercel
 * publica normal. Desde 15/12/2026 ninguém conseguia subir o servidor local.
 * Esta régua pega o conflito antes de ele chegar a alguém.
 */
const APP = join(__dirname, "..", "..", "app");

type Parametro = { nome: string; pasta: string };

/** O segmento da URL que a pasta vira: nulo = não entra no endereço. */
function segmento(nome: string): string | null {
  if (nome.startsWith("(") && nome.endsWith(")")) return null; // grupo
  if (nome.startsWith("@")) return null; // slot paralelo
  if (nome.startsWith("_")) return null; // pasta privada
  return nome;
}

function nomeDoParametro(nome: string): string | null {
  const m = /^\[{1,2}(?:\.\.\.)?([^\]]+)\]{1,2}$/.exec(nome);
  return m ? m[1] : null;
}

/** Mapa: nó da rota (com os parâmetros trocados por `[]`) → parâmetros filhos. */
function parametrosPorNivel(raiz: string): Map<string, Parametro[]> {
  const mapa = new Map<string, Parametro[]>();
  (function varrer(pasta: string, no: string) {
    for (const nome of readdirSync(pasta)) {
      const caminho = join(pasta, nome);
      if (!statSync(caminho).isDirectory()) continue;
      const seg = segmento(nome);
      if (seg === null) {
        varrer(caminho, no);
        continue;
      }
      const param = nomeDoParametro(seg);
      if (param) {
        const lista = mapa.get(no) ?? [];
        lista.push({ nome: param, pasta: relative(raiz, caminho) });
        mapa.set(no, lista);
      }
      varrer(caminho, `${no}/${param ? "[]" : seg}`);
    }
  })(raiz, "");
  return mapa;
}

function conflitos(mapa: Map<string, Parametro[]>): string[] {
  const achados: string[] = [];
  for (const [no, lista] of mapa) {
    const nomes = new Set(lista.map((p) => p.nome));
    if (nomes.size > 1) {
      achados.push(
        `${no || "/"}: ${lista.map((p) => `${p.pasta} (${p.nome})`).join(" × ")}`
      );
    }
  }
  return achados;
}

describe("parâmetros dinâmicos no mesmo nível da rota", () => {
  it("a régua acha parâmetros (não passa por ausência)", () => {
    const mapa = parametrosPorNivel(APP);
    const total = [...mapa.values()].reduce((n, l) => n + l.length, 0);
    expect(total).toBeGreaterThan(20);
    // O caso do relato tem de estar na conta: as duas pastas em /documentos.
    expect(mapa.get("/documentos")?.length ?? 0).toBeGreaterThanOrEqual(2);
  });

  it("a régua reprova nomes diferentes no mesmo nível, ignorando o grupo", () => {
    const mapa = new Map<string, Parametro[]>([
      [
        "/documentos",
        [
          { nome: "id", pasta: "documentos/[id]" },
          { nome: "codigo", pasta: "(app)/documentos/[codigo]" },
        ],
      ],
      ["/clientes", [{ nome: "id", pasta: "(app)/clientes/[id]" }, { nome: "id", pasta: "clientes/[id]" }]],
    ]);
    expect(conflitos(mapa)).toHaveLength(1);
    expect(nomeDoParametro("[...slug]")).toBe("slug");
    expect(nomeDoParametro("[[...slug]]")).toBe("slug");
    expect(segmento("(app)")).toBeNull();
  });

  it("nenhum nível do sistema tem dois nomes de parâmetro", () => {
    expect(conflitos(parametrosPorNivel(APP))).toEqual([]);
  });

  it("duas páginas nunca caem no mesmo endereço", () => {
    // A impressão clínica (/documentos/[codigo]/imprimir) mora FORA do grupo;
    // se o módulo Documentos criar `(app)/documentos/[codigo]/imprimir`, as
    // duas disputam o mesmo endereço.
    const porEndereco = new Map<string, string[]>();
    (function varrer(pasta: string, url: string) {
      for (const nome of readdirSync(pasta)) {
        const caminho = join(pasta, nome);
        if (statSync(caminho).isDirectory()) {
          const seg = segmento(nome);
          const parte = seg === null ? "" : nomeDoParametro(seg) ? "/[]" : `/${seg}`;
          varrer(caminho, url + parte);
        } else if (/^(page|route)\.(tsx|ts)$/.test(nome)) {
          const chave = url || "/";
          porEndereco.set(chave, [...(porEndereco.get(chave) ?? []), relative(APP, caminho)]);
        }
      }
    })(APP, "");
    expect(porEndereco.size).toBeGreaterThan(100);
    expect(porEndereco.get("/documentos/[]/imprimir")).toHaveLength(1);
    const repetidos = [...porEndereco].filter(([, l]) => l.length > 1);
    expect(repetidos).toEqual([]);
  });
});
