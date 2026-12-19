import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, todayInBrazil } from "@/lib/dates";
import { pdfDaCiencia } from "@/lib/documentos/ciencia-pdf";
import { leiturasDaSerie } from "@/lib/documentos/dados";
import { createClient } from "@/lib/supabase/server";

/**
 * O COMPROVANTE DE CIÊNCIA DA SÉRIE (DOC5b, I7). Da equipe de uma unidade
 * (`?unidade=`) ou de uma pessoa (`?pessoa=` = a ficha). Quem pode gerar é o
 * banco (`doc_serie_reads`): a equipe, quem vê o módulo na unidade; uma
 * pessoa, ela mesma ou quem vê ou cuida dos documentos da equipe dela.
 * Gerado na hora; a geração fica registrada.
 */
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (m: string, status: number) => new Response(m, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: Request) {
  const session = await getSessionContext();
  const sp = new URL(request.url).searchParams;
  const unidade = sp.get("unidade");
  const pessoa = sp.get("pessoa");
  if (pessoa ? !UUID.test(pessoa) : !unidade || !UUID.test(unidade)) return texto("Pedido inválido.", 400);

  const r = await leiturasDaSerie(pessoa ? null : unidade, pessoa);
  if (r.recusado) return texto("Sem acesso a este comprovante.", 403);
  if (r.erro || r.semMigracao) return texto("Não foi possível montar o comprovante. Tente de novo em instantes.", 503);

  let titulo = "";
  if (pessoa) {
    // O nome vem das próprias leituras (o perfil de quem leu).
    titulo = r.dados[0]?.full_name ?? "Pessoa da equipe";
  } else {
    const supabase = await createClient();
    const { data } = await supabase.from("clinics").select("name").eq("id", unidade!).maybeSingle<{ name: string }>();
    titulo = `Equipe de ${data?.name ?? "unidade"}`;
  }

  const bytes = await pdfDaCiencia({
    titulo,
    geradoEm: formatBrDateTime(new Date()),
    geradoPor: session.fullName || "—",
    leituras: r.dados,
  });
  await logAudit({
    action: "export",
    entityType: "doc_serie_proof",
    entityId: pessoa ?? undefined,
    clinicId: unidade ?? undefined,
    details: { pessoas: new Set(r.dados.map((l) => l.user_id)).size, leituras: r.dados.length },
  });
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="ciencia-da-serie-${todayInBrazil()}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
