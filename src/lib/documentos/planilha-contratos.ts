import "server-only";
import ExcelJS from "exceljs";
import { CONTRAPARTE_ROTULO, SITUACAO_DO_CONTRATO_ROTULO, type ContratoDaBiblioteca } from "./franquia";

/**
 * A PLANILHA DA BIBLIOTECA DE CONTRATOS (DOC6a). Os mesmos números da tela
 * (`doc_contracts_list`, que já recorta pelo sigilo de quem baixa).
 */

const NAVY = "FF0B1F3A";

export async function planilhaDeContratos(d: { geradoEm: string; alcance: string; itens: ContratoDaBiblioteca[] }): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Risarte Odontologia";
  wb.created = new Date();
  const ws = wb.addWorksheet("Contratos");
  ws.addRow([`Contratos: ${d.alcance} (gerado em ${d.geradoEm})`]).font = { bold: true, size: 14, color: { argb: NAVY } };
  ws.addRow([]);
  const cab = ws.addRow([
    "Unidade", "Documento", "Tipo", "Nome do tipo", "Com quem", "Contraparte é", "Início", "Fim",
    "Renova sozinho", "Aviso prévio (dias)", "Aditivos", "Situação", "Encerrado em", "Franqueado",
  ]);
  cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
  cab.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  });
  ws.views = [{ state: "frozen", ySplit: cab.number }];
  for (const c of d.itens) {
    ws.addRow([
      c.clinic_name, c.document_code, c.type_code, c.type_name, c.counterpart ?? "",
      c.counterpart_kind ? (CONTRAPARTE_ROTULO[c.counterpart_kind] ?? c.counterpart_kind) : "",
      c.starts_on ?? "", c.ends_on ?? "", c.auto_renew ? "Sim" : "Não", c.notice_days ?? "", c.aditivos,
      SITUACAO_DO_CONTRATO_ROTULO[c.situacao], c.closed_on ?? "", c.franchise_code ?? "",
    ]);
  }
  ws.columns.forEach((c) => {
    c.width = 18;
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
