import "server-only";
import ExcelJS from "exceljs";
import { SITUACAO_DO_EQUIPAMENTO_ROTULO, rotuloDoEquipamento, type EquipamentoDaLista } from "./equipamentos";

/**
 * A PLANILHA DO INVENTÁRIO DE EQUIPAMENTOS (DOC5b). Uma unidade, ou a rede que
 * a pessoa vê no painel da rede. Os mesmos números da tela
 * (`doc_equipment_list`). Roda no servidor, como as outras planilhas.
 */

const NAVY = "FF0B1F3A";

export async function planilhaDeEquipamentos(d: { geradoEm: string; alcance: string; itens: EquipamentoDaLista[] }): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Risarte Odontologia";
  wb.created = new Date();
  const ws = wb.addWorksheet("Equipamentos");
  ws.addRow([`Inventário de equipamentos: ${d.alcance} (gerado em ${d.geradoEm})`]).font = { bold: true, size: 14, color: { argb: NAVY } };
  ws.addRow([]);
  const cab = ws.addRow([
    "Unidade", "Código", "O que é", "Nome", "Marca", "Modelo", "Nº de série", "Registro na Anvisa", "Sala",
    "Bem do Financeiro", "Situação", "Laudos em dia", "Laudos exigidos", "Próximo vencimento", "Baixado em", "Motivo da baixa",
  ]);
  cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
  cab.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  });
  ws.views = [{ state: "frozen", ySplit: cab.number }];
  for (const e of d.itens) {
    ws.addRow([
      e.clinic_name, e.equipment_code, rotuloDoEquipamento(e.kind), e.name, e.brand ?? "", e.model ?? "",
      e.serial_number ?? "", e.anvisa_registration ?? "", e.room ?? "", e.fixed_asset_code ?? "",
      SITUACAO_DO_EQUIPAMENTO_ROTULO[e.pior], e.em_dia + e.a_vencer, e.total, e.proxima ?? "",
      e.retired_on ?? "", e.retired_reason ?? "",
    ]);
  }
  ws.columns.forEach((c) => {
    c.width = 18;
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
