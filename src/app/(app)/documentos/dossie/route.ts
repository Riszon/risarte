import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, todayInBrazil } from "@/lib/dates";
import { canViewDocumentos } from "@/lib/documentos/access";
import { itensDoDossie } from "@/lib/documentos/dados";
import { pdfDoDossie } from "@/lib/documentos/dossie-pdf";
import { LIMITE_DO_DOSSIE, ORGAO_ROTULO, lerOrgao, planoDoDossie } from "@/lib/documentos/nota";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * O DOSSIÊ DE FISCALIZAÇÃO (DOC3). Gerado na hora e baixado; não fica
 * guardado (seria uma segunda cópia de cada documento, com regra própria).
 *
 * Quem decide o que entra é o BANCO (`doc_dossier_items`, 5003): ele confere
 * quem pede e só devolve o caminho dos arquivos que a pessoa pode ver (o
 * nível pessoal nunca). Só DEPOIS disso a chave de serviço baixa os arquivos,
 * pelos caminhos que o banco entregou.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function texto(mensagem: string, status: number) {
  return new Response(mensagem, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) return texto("Sem acesso ao módulo Documentos.", 403);
  const sp = new URL(request.url).searchParams;
  const clinicId = sp.get("unidade") ?? "";
  const orgao = lerOrgao(sp.get("orgao"));
  if (!UUID.test(clinicId) || !orgao) return texto("Pedido inválido.", 400);

  const { itens, erro } = await itensDoDossie(clinicId, orgao);
  if (erro) return texto("Não foi possível montar o dossiê. Tente de novo em instantes.", 503);

  const supabase = await createClient();
  const { data: clinica } = await supabase
    .from("clinics")
    .select("name, legal_name, address, city, state")
    .eq("id", clinicId)
    .maybeSingle<{ name: string; legal_name: string | null; address: string | null; city: string | null; state: string | null }>();

  const { linhas, total } = planoDoDossie(itens, todayInBrazil());
  const semAnexos = total > LIMITE_DO_DOSSIE;
  const arquivos = new Map<string, Uint8Array | null>();
  if (!semAnexos) {
    const admin = createAdminClient();
    for (const l of linhas) {
      for (const a of l.anexos) {
        if (arquivos.has(a.path)) continue;
        const { data } = await admin.storage.from("documentos").download(a.path);
        arquivos.set(a.path, data ? new Uint8Array(await data.arrayBuffer()) : null);
      }
    }
  }

  const endereco = [clinica?.address, [clinica?.city, clinica?.state].filter(Boolean).join(" - ")].filter(Boolean).join(", ") || null;
  const bytes = await pdfDoDossie({
    unidade: clinica?.name ?? "Unidade",
    razaoSocial: clinica?.legal_name ?? null,
    endereco,
    orgao: ORGAO_ROTULO[orgao],
    geradoEm: formatBrDateTime(new Date()),
    geradoPor: session.fullName || "—",
    linhas,
    arquivos,
    semAnexos,
  });

  const anexos = [...arquivos.values()].filter(Boolean).length;
  await logAudit({
    action: "export",
    entityType: "doc_dossier",
    clinicId,
    details: { orgao, itens: linhas.length, anexos, sem_anexos: semAnexos },
  });

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="dossie-${orgao}-${todayInBrazil()}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
