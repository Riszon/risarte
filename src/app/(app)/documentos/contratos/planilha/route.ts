import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, todayInBrazil } from "@/lib/dates";
import { canViewContracts } from "@/lib/documentos/access";
import { bibliotecaDeContratos } from "@/lib/documentos/dados";
import { planilhaDeContratos } from "@/lib/documentos/planilha-contratos";

/**
 * A BIBLIOTECA DE CONTRATOS em planilha (DOC6a): de uma unidade
 * (`?unidade=`) ou de tudo o que a pessoa vê. O banco recorta pelo sigilo
 * (`doc_contracts_list`). Exportar é ação registrada.
 */
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (m: string, status: number) => new Response(m, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!canViewContracts(session)) return texto("Sem acesso.", 403);
  const unidade = new URL(request.url).searchParams.get("unidade") ?? "";
  if (unidade && !UUID.test(unidade)) return texto("Pedido inválido.", 400);

  const r = await bibliotecaDeContratos(unidade || null);
  if (r.recusado) return texto("Sem acesso.", 403);
  if (r.erro || r.semMigracao) return texto("Não foi possível ler os contratos. Tente de novo em instantes.", 503);

  const alcance = unidade ? (r.dados[0]?.clinic_name ?? "unidade") : "tudo o que você vê";
  const buffer = await planilhaDeContratos({ geradoEm: formatBrDateTime(new Date()), alcance, itens: r.dados });
  await logAudit({
    action: "export",
    entityType: "doc_contract_report",
    clinicId: unidade || undefined,
    details: { contratos: r.dados.length },
  });
  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="contratos-${todayInBrazil()}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
