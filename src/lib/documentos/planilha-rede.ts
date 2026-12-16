import "server-only";
import ExcelJS from "exceljs";
import { mesPorExtenso } from "./regras";
import { BANDA_ROTULO, type UnidadeNoPainel } from "./nota";
import type { AdesaoDoTipo, VencimentoDaRede } from "./dados";

/**
 * A PLANILHA DO PAINEL DA REDE (DOC3). Três abas, com o MESMO recorte da tela
 * (a rota usa a mesma carga): unidades, adesão por tipo e vencimentos por mês.
 * Roda no servidor, como as outras planilhas (o ExcelJS é grande demais para ir
 * ao navegador).
 */

const NAVY = "FF0B1F3A";
const COR: Record<string, string> = { verde: "FFC6EFCE", amarelo: "FFFFEB9C", vermelho: "FFFFC7CE" };

function cabecalho(ws: ExcelJS.Worksheet, titulos: string[]) {
  const linha = ws.addRow(titulos);
  linha.font = { bold: true, color: { argb: "FFFFFFFF" } };
  linha.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  });
  ws.views = [{ state: "frozen", ySplit: linha.number }];
}

export async function planilhaDaRede(d: {
  geradoEm: string;
  filtro: string;
  unidades: UnidadeNoPainel[];
  colunas: { id: string | null; name: string }[];
  adesao: AdesaoDoTipo[];
  vencimentos: VencimentoDaRede[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Risarte Odontologia";
  wb.created = new Date();

  // ---- unidades -----------------------------------------------------------
  const u = wb.addWorksheet("Unidades");
  u.addRow([`Documentos: painel da rede (gerado em ${d.geradoEm})`]).font = { bold: true, size: 14, color: { argb: NAVY } };
  u.addRow([`Filtro: ${d.filtro}`]).font = { size: 10, color: { argb: "FF555555" } };
  u.addRow([]);
  cabecalho(u, ["Unidade", "Estado", "Município", "Nota (%)", "Cor", "Fotografia de", ...d.colunas.map((c) => `${c.name} (%)`), "Documentos críticos falhando"]);
  for (const x of d.unidades) {
    const porCat = new Map((x.nota?.categories ?? []).map((c) => [c.id ?? c.name, c]));
    const banda = x.nota?.band ?? "sem_nota";
    const linha = u.addRow([
      x.clinic_name,
      x.state ?? "",
      x.city ?? "",
      x.nota?.score ?? null,
      BANDA_ROTULO[banda],
      x.day ?? "",
      ...d.colunas.map((c) => porCat.get(c.id ?? c.name)?.score ?? null),
      (x.nota?.critical ?? []).map((k) => `${k.code} ${k.name}`).join("; "),
    ]);
    if (COR[banda]) linha.getCell(5).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COR[banda] } };
    d.colunas.forEach((c, i) => {
      const b = porCat.get(c.id ?? c.name)?.band;
      if (b && COR[b]) linha.getCell(7 + i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COR[b] } };
    });
  }
  u.columns.forEach((col, i) => {
    col.width = i === 0 ? 34 : i === 6 + d.colunas.length ? 60 : 14;
  });

  // ---- adesão por tipo ----------------------------------------------------
  const a = wb.addWorksheet("Adesão por tipo");
  cabecalho(a, ["Código", "Tipo", "Categoria", "Peso", "Unidades que precisam", "Em dia", "Nota (%)"]);
  for (const t of [...d.adesao].sort((x, y) => (x.score ?? 0) - (y.score ?? 0))) {
    a.addRow([t.type_code, t.type_name, t.root_category_name ?? "", t.criticality, t.units, t.units_ok, t.score]);
  }
  a.columns.forEach((col, i) => {
    col.width = i === 1 ? 50 : i === 2 ? 26 : 14;
  });

  // ---- vencimentos --------------------------------------------------------
  const v = wb.addWorksheet("Vencimentos por mês");
  cabecalho(v, ["Mês", "Código", "Tipo", "Unidades"]);
  for (const x of d.vencimentos) v.addRow([mesPorExtenso(x.month.slice(0, 7)), x.type_code, x.type_name, x.units]);
  v.columns.forEach((col, i) => {
    col.width = i === 2 ? 50 : 18;
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
