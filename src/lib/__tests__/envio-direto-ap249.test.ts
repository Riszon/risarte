import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { caminhoNaPasta, erroDoArquivo, extensaoDoTipo, LIMITE_DO_ENVIO, TIPOS_SEM_WEBP } from "@/lib/envio-direto";

const raiz = process.cwd();
const ler = (p: string) => readFileSync(join(raiz, p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");

function arquivosDe(dir: string): string[] {
  return readdirSync(join(raiz, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? arquivosDe(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []
  );
}

/** Marcas de que uma ação de servidor recebe o ARQUIVO (e não o caminho dele). */
const RECEBE_ARQUIVO = /instanceof File\b|\bas File\b|\.arrayBuffer\(\)|:\s*File\b/;

describe("arquivo não passa por ação de servidor (AP249)", () => {
  const acoes = arquivosDe("src/app")
    .filter((p) => !p.includes("__tests__"))
    .map((p) => ({ p, s: ler(p) }))
    .filter((x) => /^\s*["']use server["']/.test(x.s));

  it("a régua acha as ações (senão não mediu nada)", () => {
    expect(acoes.length).toBeGreaterThan(50);
    expect(RECEBE_ARQUIVO.test("if (!(arquivo instanceof File)) return")).toBe(true);
  });

  it("nenhuma ação recebe o arquivo no pedido: o Next recusa acima de 1 MB", () => {
    expect(acoes.filter((x) => RECEBE_ARQUIVO.test(semComentarios(x.s))).map((x) => x.p)).toEqual([]);
  });

  it("as três telas mandam o arquivo direto ao armazenamento", () => {
    for (const p of [
      "src/app/(app)/prontuarios/[id]/termo-da-renegociacao.tsx",
      "src/app/(app)/financeiro/cobranca-da-rede/cobranca-da-rede.tsx",
      "src/components/central/pecas-do-piloto.tsx",
    ])
      expect(ler(p), p).toMatch(/await enviarDireto\(/);
  });
});

describe("regras do arquivo", () => {
  it("aceita até 10 MB e recusa vazio, grande e tipo errado", () => {
    expect(erroDoArquivo({ tipo: "application/pdf", tamanho: 5_000_000 })).toBeNull();
    expect(erroDoArquivo({ tipo: "application/pdf", tamanho: LIMITE_DO_ENVIO })).toBeNull();
    expect(erroDoArquivo({ tipo: "application/pdf", tamanho: LIMITE_DO_ENVIO + 1 })).toMatch(/10 MB/);
    expect(erroDoArquivo({ tipo: "application/pdf", tamanho: 0 })).toMatch(/vazio/);
    expect(erroDoArquivo({ tipo: "text/html", tamanho: 10 })).toMatch(/PDF/);
    expect(erroDoArquivo({ tipo: "image/webp", tamanho: 10 }, TIPOS_SEM_WEBP)).toMatch(/PNG ou JPG/);
    expect(extensaoDoTipo("image/jpeg")).toBe("jpg");
  });

  it("só vale caminho da pasta esperada", () => {
    expect(caminhoNaPasta("u1/r1/abc-1.pdf", "u1/r1")).toBe(true);
    expect(caminhoNaPasta("u1/r2/abc-1.pdf", "u1/r1")).toBe(false);
    expect(caminhoNaPasta("u1/r1/../r2/abc.pdf", "u1/r1")).toBe(false);
    expect(caminhoNaPasta("u1/r1/abc.exe", "u1/r1")).toBe(false);
    expect(caminhoNaPasta(null, "u1/r1")).toBe(false);
    expect(caminhoNaPasta("/abc.pdf", "")).toBe(false);
  });
});
