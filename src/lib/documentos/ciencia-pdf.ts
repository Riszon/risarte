import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatBrDateTime, formatIsoDateBr } from "@/lib/dates";
import { cienciaPorPessoa, textoDaCiencia, type LeituraDaSerie } from "./equipamentos";

/**
 * O COMPROVANTE DE CIÊNCIA DA SÉRIE (DOC5b, H10/I7): para cada pessoa, os
 * documentos da Série publicados para ela, a revisão e a data da leitura
 * confirmada. É o papel que o fiscal pede, sem colher assinatura em folha.
 * Leitura não é dado de saúde: nome, função e datas.
 */

const A4: [number, number] = [595.28, 841.89];
const MARGEM = 50;
const NAVY = rgb(0.043, 0.122, 0.227);
const CINZA = rgb(0.35, 0.35, 0.35);
const VERMELHO = rgb(0.6, 0.1, 0.1);

function limpar(t: string): string {
  return t
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\u00A0-\u00FF–—•…]/g, "?");
}

function quebrar(texto: string, fonte: PDFFont, tamanho: number, largura: number): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of limpar(texto).split(/\s+/)) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (fonte.widthOfTextAtSize(teste, tamanho) <= largura || !atual) atual = teste;
    else {
      linhas.push(atual);
      atual = palavra;
    }
  }
  linhas.push(atual);
  return linhas;
}

export async function pdfDaCiencia(d: {
  titulo: string;
  geradoEm: string;
  geradoPor: string;
  leituras: LeituraDaSerie[];
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpar(`Comprovante de ciência da Série — ${d.titulo}`));
  pdf.setCreator("riSZon");
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  const largura = A4[0] - 2 * MARGEM;
  let pagina: PDFPage = pdf.addPage(A4);
  let y = A4[1] - MARGEM;
  const escrever = (texto: string, o: { tamanho?: number; fonte?: PDFFont; cor?: ReturnType<typeof rgb>; recuo?: number } = {}) => {
    const tamanho = o.tamanho ?? 10;
    for (const linha of quebrar(texto, o.fonte ?? normal, tamanho, largura - (o.recuo ?? 0))) {
      if (y < MARGEM + tamanho) {
        pagina = pdf.addPage(A4);
        y = A4[1] - MARGEM;
      }
      pagina.drawText(linha, { x: MARGEM + (o.recuo ?? 0), y: y - tamanho, size: tamanho, font: o.fonte ?? normal, color: o.cor ?? rgb(0, 0, 0) });
      y -= tamanho * 1.35;
    }
  };

  escrever("COMPROVANTE DE CIÊNCIA DA SÉRIE DE BOAS PRÁTICAS", { tamanho: 16, fonte: negrito, cor: NAVY });
  y -= 4;
  escrever(d.titulo, { tamanho: 12, fonte: negrito });
  escrever(`Gerado em ${d.geradoEm} por ${d.geradoPor}, pelo riSZon.`, { tamanho: 9, cor: CINZA });
  escrever(
    "Cada leitura foi confirmada pela própria pessoa no sistema, com data e hora. A leitura é considerada atrasada depois de 15 dias da publicação do documento (ou da entrada da pessoa na unidade).",
    { tamanho: 9, cor: CINZA },
  );

  const pessoas = cienciaPorPessoa(d.leituras);
  if (pessoas.length === 0) {
    y -= 10;
    escrever("Nenhum documento da Série publicado para esta equipe.", { tamanho: 11 });
  }
  for (const p of pessoas) {
    y -= 10;
    escrever(p.nome, { tamanho: 11, fonte: negrito });
    escrever(textoDaCiencia(p), { tamanho: 9, cor: p.atrasados > 0 ? VERMELHO : CINZA });
    for (const l of p.leituras) {
      const quando = l.has_read && l.read_at
        ? `lido em ${formatBrDateTime(l.read_at)}`
        : l.atrasado
          ? `NÃO LIDO (atrasado; publicado para a pessoa em ${formatIsoDateBr(l.since)})`
          : `ainda não lido (no prazo; desde ${formatIsoDateBr(l.since)})`;
      escrever(`${l.norm_code} — ${l.norm_title} (revisão ${l.rev_no}): ${quando}`, {
        tamanho: 9,
        recuo: 10,
        cor: !l.has_read && l.atrasado ? VERMELHO : rgb(0, 0, 0),
      });
    }
  }
  return pdf.save();
}
