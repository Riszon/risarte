import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, todayInBrazil } from "@/lib/dates";
import { canOpenEquipment, canViewDocumentosRede } from "@/lib/documentos/access";
import { listaDeEquipamentos } from "@/lib/documentos/dados";
import { planilhaDeEquipamentos } from "@/lib/documentos/planilha-equipamentos";

/**
 * O INVENTÁRIO DE EQUIPAMENTOS em planilha (DOC5b): de uma unidade
 * (`?unidade=`) ou da rede (`?rede=1`, para quem vê o painel da rede). O banco
 * recorta (`doc_equipment_list`). Exportar é ação registrada.
 */
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (m: string, status: number) => new Response(m, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: Request) {
  const session = await getSessionContext();
  const sp = new URL(request.url).searchParams;
  const rede = sp.get("rede") === "1";
  const unidade = sp.get("unidade") ?? "";
  if (rede ? !canViewDocumentosRede(session) : !canOpenEquipment(session)) return texto("Sem acesso.", 403);
  if (!rede && !UUID.test(unidade)) return texto("Pedido inválido.", 400);

  const r = await listaDeEquipamentos(rede ? null : unidade, true);
  if (r.recusado) return texto("Sem acesso.", 403);
  if (r.erro || r.semMigracao) return texto("Não foi possível ler os equipamentos. Tente de novo em instantes.", 503);

  const alcance = rede ? "rede" : (r.dados[0]?.clinic_name ?? "unidade");
  const buffer = await planilhaDeEquipamentos({ geradoEm: formatBrDateTime(new Date()), alcance, itens: r.dados });
  await logAudit({
    action: "export",
    entityType: "doc_equipment_report",
    clinicId: rede ? undefined : unidade,
    details: { rede, equipamentos: r.dados.length },
  });
  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="equipamentos-${rede ? "rede" : "unidade"}-${todayInBrazil()}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
