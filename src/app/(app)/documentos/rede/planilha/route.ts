import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, todayInBrazil } from "@/lib/dates";
import { canViewDocumentosRede } from "@/lib/documentos/access";
import { BANDA_ROTULO } from "@/lib/documentos/nota";
import { planilhaDaRede } from "@/lib/documentos/planilha-rede";
import { carregarRede, lerFiltros } from "../dados";

/**
 * A planilha do painel da rede (DOC3): a MESMA carga da tela, com o mesmo
 * filtro. Exportar é ação registrada.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!canViewDocumentosRede(session)) {
    return new Response("Sem acesso ao painel da rede.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const f = lerFiltros(Object.fromEntries(new URL(request.url).searchParams));
  const r = await carregarRede(f);
  if (r.erro) {
    return new Response("Não foi possível ler o painel da rede.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  const filtro = [f.estado && `estado ${f.estado}`, f.cidade && `município ${f.cidade}`, f.cor && `cor ${BANDA_ROTULO[f.cor]}`]
    .filter(Boolean)
    .join(", ") || "todas as unidades do alcance";

  const buffer = await planilhaDaRede({
    geradoEm: formatBrDateTime(new Date()),
    filtro,
    unidades: r.unidades,
    colunas: r.colunas,
    adesao: r.adesao.tipos,
    vencimentos: r.vencimentos.itens,
    equipeEEquipamentos: r.equipeEEquipamentos.dados,
  });

  await logAudit({ action: "export", entityType: "doc_network_report", details: { unidades: r.unidades.length } });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="documentos-rede-${todayInBrazil()}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
