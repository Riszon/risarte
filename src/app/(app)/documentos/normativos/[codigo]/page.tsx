import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookOpenCheck, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { formatBrDateTime, formatIsoDateBr } from "@/lib/dates";
import { canApproveNormativos, canEditNormativos, canWriteNormativos } from "@/lib/documentos/access";
import {
  EVENTO_DO_NORMATIVO_ROTULO,
  SITUACAO_DO_NORMATIVO_ROTULO,
  SITUACAO_DO_NORMATIVO_TOM,
  STATUS_DA_REVISAO_ROTULO,
  acoesDoNormativo,
  lerLugares,
  resumoDoPublico,
  revisaoEmAndamento,
  rotuloDaRevisao,
  situacaoNaLista,
  textoDaLeitura,
} from "@/lib/documentos/normativos";
import type { UserRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { Fluxo } from "./fluxo";
import { Pergunta } from "./pergunta";
import { Publico } from "./publico";
import { Rascunho } from "./rascunho";

export const metadata: Metadata = { title: "Documento normativo" };
export const dynamic = "force-dynamic";

type Norma = {
  id: string;
  code: string;
  own_code: string;
  title: string;
  serie_item: number | null;
  for_patients: boolean;
  audience_roles: UserRole[];
  current_revision_id: string | null;
  reviewed_on: string | null;
  retired_at: string | null;
  retired_reason: string | null;
  doc_types: { name: string; review_months: number | null } | null;
};

type Revisao = {
  id: string;
  rev_no: number;
  status: string;
  change_note: string | null;
  requires_reading: boolean;
  has_file: boolean;
  file_name: string | null;
  created_at: string;
  author_name: string | null;
  submitted_name: string | null;
  reviewer_id: string | null;
  reviewer_name: string | null;
  reviewed_name: string | null;
  approved_name: string | null;
  approved_at: string | null;
  published_at: string | null;
};

type UnidadeDoNormativo = {
  clinic_id: string;
  clinic_name: string;
  publico: number;
  leram: number;
  atrasados: number;
  adopted: boolean;
  adopted_rev_no: number | null;
  adopted_at: string | null;
  adopted_by_name: string | null;
  has_note: boolean;
};

type PerguntaDoRascunho = { check_question: string | null; check_options: string[] | null; check_answer: number | null; critical: boolean };

type Evento = { id: string; kind: string; note: string | null; rev_no: number | null; actor_name: string | null; at: string };
type Lugar = { id: string; name: string; state: string | null; city: string | null; is_franchisor: boolean };

/**
 * A FICHA DO NORMATIVO (DOC4a): o rascunho, o público, o caminho da
 * aprovação, as revisões e a linha do tempo. Só para quem escreve ou aprova;
 * o banco confere de novo em cada ação.
 */
export default async function NormativoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const session = await getSessionContext();
  if (!canEditNormativos(session)) redirect("/documentos/leitura");
  const { codigo } = await params;
  if (!/^DOC-[0-9]{6}$/.test(codigo)) notFound();
  const supabase = await createClient();

  const { data: norma } = await supabase
    .from("doc_norms")
    .select(
      "id, code, own_code, title, serie_item, for_patients, audience_roles, current_revision_id, reviewed_on, retired_at, retired_reason, doc_types ( name, review_months )",
    )
    .eq("code", codigo)
    .maybeSingle<Norma>();
  if (!norma) notFound();

  const [revs, eventos, lugaresDb, lista, contagens, revisores, locais, porUnidade] = await Promise.all([
    supabase.rpc("doc_norm_revisions_list", { p_norm_id: norma.id }),
    supabase.rpc("doc_norm_events_list", { p_norm_id: norma.id }),
    supabase.from("doc_norm_audience_units").select("level, state, city, clinic_id").eq("norm_id", norma.id),
    supabase.rpc("doc_norm_admin_list"),
    norma.current_revision_id ? supabase.rpc("doc_norm_reading_counts", { p_norm_id: norma.id }) : Promise.resolve({ data: null }),
    supabase.rpc("doc_norm_reviewers"),
    supabase.rpc("doc_norm_places"),
    norma.current_revision_id ? supabase.rpc("doc_norm_units", { p_norm_id: norma.id }) : Promise.resolve({ data: null, error: null }),
  ]);
  await logAudit({ action: "view", entityType: "doc_norm", entityId: norma.id });

  const revisoes = (revs.data ?? []) as Revisao[];
  const andamento = revisaoEmAndamento(revisoes);
  const naLista = ((lista.data ?? []) as { code: string; situacao: string; draft_status: string | null; next_review_on: string | null }[]).find(
    (l) => l.code === codigo,
  );
  const situacao = situacaoNaLista(naLista?.situacao ?? "rascunho", naLista?.draft_status ?? null);
  const lugares = lerLugares((lugaresDb.data ?? []) as { level: string; state: string | null; city: string | null; clinic_id: string | null }[]);
  const unidades = (locais.data ?? []) as Lugar[];
  const nomeDaUnidade = (id: string) => unidades.find((u) => u.id === id)?.name ?? "Unidade";
  const leitura = ((contagens.data ?? []) as { publico: number; leram: number; atrasados: number }[])[0] ?? null;

  // O texto e o arquivo do rascunho (a lista de revisões não traz o texto).
  let corpo: string | null = null;
  if (andamento) {
    const { data } = await supabase.from("doc_norm_revisions").select("body_text").eq("id", andamento.id).maybeSingle<{ body_text: string | null }>();
    corpo = data?.body_text ?? null;
  }
  const pergunta = andamento
    ? (((await supabase.rpc("doc_norm_draft_question", { p_revision_id: andamento.id })).data ?? []) as PerguntaDoRascunho[])[0] ?? null
    : null;
  const unidadesDoNormativo = (porUnidade.data ?? []) as UnidadeDoNormativo[];
  const { data: autores } = andamento
    ? await supabase
        .from("doc_norm_revisions")
        .select("created_by, submitted_by, updated_by")
        .eq("id", andamento.id)
        .maybeSingle<{ created_by: string | null; submitted_by: string | null; updated_by: string | null }>()
    : { data: null };

  const acoes = acoesDoNormativo({
    usuario: session.userId,
    podeEscrever: canWriteNormativos(session),
    podeAprovar: canApproveNormativos(session),
    publicado: !!norma.current_revision_id,
    retirado: !!norma.retired_at,
    andamento: andamento
      ? {
          status: andamento.status,
          revisorId: andamento.reviewer_id,
          autores: [autores?.created_by ?? null, autores?.submitted_by ?? null, autores?.updated_by ?? null],
        }
      : null,
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <CabecalhoDeModulo
        chapeu={norma.doc_types?.name ?? "Documento normativo"}
        icone={PenLine}
        titulo={norma.title}
        descricao={`${norma.own_code} · ${norma.code}${norma.serie_item ? ` · Série de Boas Práticas, item ${norma.serie_item}` : ""}`}
        voltar={{ href: "/documentos/normativos", rotulo: "POPs e orientações" }}
      >
        {norma.current_revision_id && !norma.retired_at && (
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/leitura/${norma.code}`} />}>
            <BookOpenCheck className="size-4" />
            Ver como a equipe lê
          </Button>
        )}
      </CabecalhoDeModulo>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_DO_NORMATIVO_TOM[situacao]}`}>
          {SITUACAO_DO_NORMATIVO_ROTULO[situacao]}
        </span>
        {norma.reviewed_on && <span className="text-muted-foreground">Última revisão: {formatIsoDateBr(norma.reviewed_on)}</span>}
        {naLista?.next_review_on && <span className="text-muted-foreground">· Próxima: {formatIsoDateBr(naLista.next_review_on)}</span>}
        {leitura && (
          <span className="text-muted-foreground">
            · Leitura: {leitura.leram} de {leitura.publico}
            {leitura.atrasados > 0 ? ` (${leitura.atrasados} atrasada${leitura.atrasados === 1 ? "" : "s"})` : ""}
          </span>
        )}
      </div>

      {norma.retired_at && (
        <p className="rounded-xl border border-slate-500/40 bg-slate-500/5 p-4 text-sm">
          Retirado em {formatBrDateTime(norma.retired_at)}: {norma.retired_reason?.replace(/[.!?]+$/, "")}. Fica no histórico; não aparece mais para a equipe.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Público</CardTitle>
        </CardHeader>
        <CardContent>
          <Publico
            codigo={norma.code}
            normId={norma.id}
            resumo={resumoDoPublico(norma.audience_roles ?? [], lugares, norma.for_patients, nomeDaUnidade)}
            funcoes={norma.audience_roles ?? []}
            lugares={lugares}
            paraPacientes={norma.for_patients}
            unidades={unidades}
            podeMudar={acoes.publico}
            publicado={!!norma.current_revision_id}
          />
        </CardContent>
      </Card>

      {andamento ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {rotuloDaRevisao(norma.own_code, andamento.rev_no)} · {STATUS_DA_REVISAO_ROTULO[andamento.status] ?? andamento.status}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Rascunho
              codigo={norma.code}
              normId={norma.id}
              revisionId={andamento.id}
              revNo={andamento.rev_no}
              titulo={norma.title}
              texto={corpo ?? ""}
              nota={andamento.change_note ?? ""}
              exigeLeitura={andamento.requires_reading}
              temArquivo={andamento.has_file}
              nomeDoArquivo={andamento.file_name}
              podeEditar={acoes.editar}
            />
            {!norma.for_patients && (
              <Pergunta
                key={`${andamento.id}:${pergunta?.check_question ?? ""}`}
                codigo={norma.code}
                revisionId={andamento.id}
                pergunta={pergunta?.check_question ?? null}
                opcoes={pergunta?.check_options ?? null}
                certa={pergunta?.check_answer ?? null}
                critico={!!pergunta?.critical}
                podeEditar={acoes.editar}
              />
            )}
            <Fluxo
              codigo={norma.code}
              normId={norma.id}
              revisionId={andamento.id}
              acoes={acoes}
              revisores={(revisores.data ?? []) as { id: string; full_name: string }[]}
              revisorAtual={andamento.reviewer_name}
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4">
            <Fluxo
              codigo={norma.code}
              normId={norma.id}
              revisionId={null}
              acoes={acoes}
              revisores={[]}
              revisorAtual={null}
            />
          </CardContent>
        </Card>
      )}

      {norma.current_revision_id && !norma.retired_at && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Nas unidades: adoção e leitura</CardTitle>
          </CardHeader>
          <CardContent>
            {porUnidade.error ? (
              <p className="text-sm text-destructive">Não foi possível ler as unidades agora. Tente de novo em instantes.</p>
            ) : unidadesDoNormativo.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma unidade ativa no público deste documento.</p>
            ) : (
              <ul className="divide-y text-sm">
                {unidadesDoNormativo.map((u) => (
                  <li key={u.clinic_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="font-medium">{u.clinic_name}</span>
                    <span className="text-xs text-muted-foreground">
                      {norma.for_patients
                        ? "para pacientes"
                        : u.adopted
                          ? `adotado (rev. ${String(u.adopted_rev_no ?? 0).padStart(2, "0")}${u.adopted_by_name ? `, por ${u.adopted_by_name}` : ""}${u.adopted_at ? ` em ${formatBrDateTime(u.adopted_at)}` : ""})`
                          : u.adopted_rev_no
                            ? `falta adotar a revisão nova (adotou a rev. ${String(u.adopted_rev_no).padStart(2, "0")})`
                            : "falta adotar"}
                      {" · "}
                      {textoDaLeitura(u.leram, u.publico)}
                      {u.atrasados > 0 ? ` · ${u.atrasados} atrasada${u.atrasados === 1 ? "" : "s"}` : ""}
                      {u.has_note ? " · tem complemento da unidade" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Revisões</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y text-sm">
            {revisoes.map((r) => (
              <li key={r.id} className="space-y-0.5 py-2">
                <p className="font-medium">
                  {rotuloDaRevisao(norma.own_code, r.rev_no)} · {STATUS_DA_REVISAO_ROTULO[r.status] ?? r.status}
                  {r.status === "publicada" || r.status === "substituida"
                    ? r.requires_reading
                      ? " · exigiu nova leitura"
                      : " · sem nova leitura"
                    : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  Elaborou: {r.submitted_name ?? r.author_name ?? "—"} · Revisou: {r.reviewed_name ?? "—"} · Aprovou: {r.approved_name ?? "—"}
                  {r.published_at ? ` · Publicada em ${formatBrDateTime(r.published_at)}` : ""}
                </p>
                {r.change_note && <p className="text-xs text-muted-foreground">O que mudou: {r.change_note}</p>}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Linha do tempo</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {((eventos.data ?? []) as Evento[]).map((e) => (
              <li key={e.id}>
                <span className="font-medium">{EVENTO_DO_NORMATIVO_ROTULO[e.kind] ?? e.kind}</span>
                {e.rev_no ? ` (rev. ${String(e.rev_no).padStart(2, "0")})` : ""} · {e.actor_name ?? "Sistema"} · {formatBrDateTime(e.at)}
                {e.note && <span className="block text-xs text-muted-foreground">{e.note}</span>}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
