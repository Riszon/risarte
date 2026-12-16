import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatIsoDateBr } from "@/lib/dates";
import { SITUACAO_ROTULO } from "./regras";
import type { Anexo, LinhaDoIndice } from "./nota";

/**
 * O PDF DO DOSSIÊ DE FISCALIZAÇÃO (DOC3). Capa, índice e, antes de cada
 * documento, uma folha de separação "Anexo N". O índice aponta o número do
 * anexo (não a página): assim ele é escrito antes de saber quantas páginas
 * cada arquivo tem.
 *
 * Fonte padrão do PDF (Helvetica): cobre o português; o que estiver fora dela
 * vira "?" em vez de derrubar a geração.
 */

const A4: [number, number] = [595.28, 841.89];
const MARGEM = 50;
const NAVY = rgb(0.043, 0.122, 0.227);
const CINZA = rgb(0.35, 0.35, 0.35);

// Helvetica (WinAnsi) não tem tudo: troca o que conhecemos e põe "?" no resto.
function limpar(t: string): string {
  return t
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/→/g, "->")
    .replace(/[^\x20-\x7E -ÿ–—•…]/g, "?");
}

function quebrar(texto: string, fonte: PDFFont, tamanho: number, largura: number): string[] {
  const linhas: string[] = [];
  for (const paragrafo of limpar(texto).split("\n")) {
    let atual = "";
    for (const palavra of paragrafo.split(/\s+/)) {
      const teste = atual ? `${atual} ${palavra}` : palavra;
      if (fonte.widthOfTextAtSize(teste, tamanho) <= largura || !atual) atual = teste;
      else {
        linhas.push(atual);
        atual = palavra;
      }
    }
    linhas.push(atual);
  }
  return linhas;
}

export type DadosDoDossie = {
  unidade: string;
  razaoSocial: string | null;
  endereco: string | null;
  orgao: string;
  geradoEm: string;
  geradoPor: string;
  linhas: LinhaDoIndice[];
  /** Os arquivos baixados, na ordem dos anexos. Nulo = não deu para baixar. */
  arquivos: Map<string, Uint8Array | null>;
  /** Passou do limite: sai só capa e índice. */
  semAnexos: boolean;
};

export async function pdfDoDossie(d: DadosDoDossie): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpar(`Dossiê de fiscalização — ${d.unidade} — ${d.orgao}`));
  pdf.setCreator("riSZon");
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  const largura = A4[0] - 2 * MARGEM;

  let pagina: PDFPage = pdf.addPage(A4);
  let y = A4[1] - MARGEM;
  const escrever = (texto: string, opcoes: { tamanho?: number; fonte?: PDFFont; cor?: ReturnType<typeof rgb>; recuo?: number } = {}) => {
    const tamanho = opcoes.tamanho ?? 10;
    const fonte = opcoes.fonte ?? normal;
    const recuo = opcoes.recuo ?? 0;
    for (const linha of quebrar(texto, fonte, tamanho, largura - recuo)) {
      if (y < MARGEM + tamanho) {
        pagina = pdf.addPage(A4);
        y = A4[1] - MARGEM;
      }
      pagina.drawText(linha, { x: MARGEM + recuo, y: y - tamanho, size: tamanho, font: fonte, color: opcoes.cor ?? rgb(0, 0, 0) });
      y -= tamanho * 1.35;
    }
  };

  // ---- capa ----------------------------------------------------------------
  escrever("DOSSIÊ DE FISCALIZAÇÃO", { tamanho: 20, fonte: negrito, cor: NAVY });
  y -= 6;
  escrever(d.orgao, { tamanho: 14, fonte: negrito });
  y -= 10;
  escrever(d.razaoSocial ? `${d.razaoSocial} (${d.unidade})` : d.unidade, { tamanho: 12 });
  if (d.endereco) escrever(d.endereco, { tamanho: 10, cor: CINZA });
  y -= 6;
  escrever(`Gerado em ${d.geradoEm} por ${d.geradoPor}, pelo riSZon.`, { tamanho: 9, cor: CINZA });
  escrever(
    "Os documentos anexados são os que estavam em vigor no momento da geração. Documento vencido, pendente ou de acesso restrito aparece só no índice, com o motivo.",
    { tamanho: 9, cor: CINZA },
  );
  if (d.semAnexos) {
    y -= 4;
    escrever(
      "Os arquivos somados passam do limite de tamanho deste dossiê: ele saiu só com o índice. Baixe cada documento pela ficha, no módulo Documentos.",
      { tamanho: 10, fonte: negrito, cor: rgb(0.6, 0.1, 0.1) },
    );
  }

  // ---- índice --------------------------------------------------------------
  y -= 14;
  escrever("ÍNDICE", { tamanho: 12, fonte: negrito, cor: NAVY });
  y -= 4;
  let n = 0;
  const numeros = new Map<Anexo, number>();
  for (const l of d.linhas) {
    const anexos = d.semAnexos ? [] : l.anexos.filter((a) => d.arquivos.get(a.path));
    for (const a of anexos) numeros.set(a, ++n);
    const validade = !l.valid_until ? "" : l.situacao === "vencido" || l.situacao === "em_renovacao" ? ` · venceu em ${formatIsoDateBr(l.valid_until)}` : ` · válido até ${formatIsoDateBr(l.valid_until)}`;
    escrever(`${l.code} — ${l.name}`, { tamanho: 10, fonte: negrito });
    const partes = [`${SITUACAO_ROTULO[l.situacao]}${validade}`];
    if (anexos.length) partes.push(anexos.map((a) => `${a.titulo}: anexo ${numeros.get(a)}`).join("; "));
    const falhou = d.semAnexos ? [] : l.anexos.filter((a) => !d.arquivos.get(a.path));
    if (falhou.length) partes.push("Arquivo não pôde ser lido: consultar na ficha.");
    if (l.nota) partes.push(l.nota);
    escrever(partes.join(". "), { tamanho: 9, cor: CINZA, recuo: 10 });
    y -= 3;
  }

  // ---- anexos --------------------------------------------------------------
  if (!d.semAnexos) {
    for (const l of d.linhas) {
      for (const a of l.anexos) {
        const bytes = d.arquivos.get(a.path);
        const num = numeros.get(a);
        if (!bytes || !num) continue;
        const sep = pdf.addPage(A4);
        sep.drawText(limpar(`ANEXO ${num}`), { x: MARGEM, y: A4[1] - MARGEM - 24, size: 24, font: negrito, color: NAVY });
        let ys = A4[1] - MARGEM - 60;
        for (const linha of quebrar(`${l.code} — ${l.name}`, negrito, 13, largura)) {
          sep.drawText(linha, { x: MARGEM, y: ys, size: 13, font: negrito });
          ys -= 18;
        }
        sep.drawText(limpar(a.titulo), { x: MARGEM, y: ys - 4, size: 11, font: normal, color: CINZA });

        try {
          if (a.formato === "pdf") {
            const origem = await PDFDocument.load(bytes, { ignoreEncryption: true });
            const copias = await pdf.copyPages(origem, origem.getPageIndices());
            for (const p of copias) pdf.addPage(p);
          } else {
            const img = a.formato === "png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
            const p = pdf.addPage(A4);
            const escala = Math.min(largura / img.width, (A4[1] - 2 * MARGEM) / img.height, 1);
            const w = img.width * escala;
            const h = img.height * escala;
            p.drawImage(img, { x: (A4[0] - w) / 2, y: (A4[1] - h) / 2, width: w, height: h });
          }
        } catch {
          sep.drawText("O arquivo não pôde ser incorporado: consultar na ficha.", {
            x: MARGEM,
            y: ys - 30,
            size: 11,
            font: negrito,
            color: rgb(0.6, 0.1, 0.1),
          });
        }
      }
    }
  }

  return pdf.save();
}
