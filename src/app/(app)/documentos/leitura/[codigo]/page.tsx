import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpenCheck, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { Blocos } from "@/app/(app)/manual/manual-reader";
import { getSessionContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { formatBrDateTime, formatIsoDateBr, todayInBrazil } from "@/lib/dates";
import { canEditNormativos } from "@/lib/documentos/access";
import { prazoDaLeitura, rotuloDaRevisao, textoDoPrazo } from "@/lib/documentos/normativos";
import { parseMarkdown } from "@/lib/markdown";
import { createClient } from "@/lib/supabase/server";
import { ConfirmarLeitura } from "./confirmar";

export const metadata: Metadata = { title: "Ler documento" };
export const dynamic = "force-dynamic";

type Visao = {
  norm_id: string;
  code: string;
  own_code: string;
  title: string;
  type_name: string;
  revision_id: string;
  rev_no: number;
  body_text: string | null;
  file_name: string | null;
  file_mime: string | null;
  has_file: boolean;
  change_note: string | null;
  published_on: string;
  approved_by_name: string | null;
  author_name: string | null;
  reviewer_name: string | null;
  reviewed_on: string | null;
  next_review_on: string | null;
  for_patients: boolean;
  must_read: boolean;
  li: boolean;
  read_at: string | null;
  since: string | null;
  check_question: string | null;
  check_options: string[] | null;
  attempts: number | null;
  unit_name: string | null;
  unit_note: string | null;
};

/**
 * Ler um normativo publicado (DOC4a). O banco decide se a pessoa pode abrir
 * (`doc_norm_read_view`: está no público, ou escreve/aprova) e o que ela
 * precisa confirmar. O código no endereço é o `DOC-`, nunca dado de pessoa.
 */
export default async function LerDocumentoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const session = await getSessionContext();
  const { codigo } = await params;
  if (!/^DOC-[0-9]{6}$/.test(codigo)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_norm_read_view", { p_code: codigo });
  const v = ((data ?? []) as Visao[])[0];
  if (error || !v) notFound();

  await logAudit({ action: "view", entityType: "doc_norm_revision", entityId: v.revision_id });

  const hoje = todayInBrazil();
  const prazo = v.must_read && !v.li && v.since ? prazoDaLeitura(v.since, hoje) : null;
  const blocos = v.body_text ? parseMarkdown(v.body_text) : [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <CabecalhoDeModulo
        chapeu={v.type_name}
        icone={BookOpenCheck}
        titulo={v.title}
        descricao={`${rotuloDaRevisao(v.own_code, v.rev_no)} · ${v.code} · publicado em ${formatIsoDateBr(v.published_on)}`}
        voltar={{ href: "/documentos/leitura", rotulo: "Para ler" }}
      >
        {canEditNormativos(session) && (
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/normativos/${v.code}`} />}>
            <PenLine className="size-4" />
            Ficha do documento
          </Button>
        )}
      </CabecalhoDeModulo>

      {v.for_patients && (
        <p className="rounded-xl border border-sky-500/40 bg-sky-500/5 p-4 text-sm">
          Orientação para pacientes: não pede confirmação de leitura. Imprima ou baixe para entregar ao paciente.
        </p>
      )}
      {prazo && (
        <p
          className={`rounded-xl border p-4 text-sm ${
            prazo.atrasada ? "border-red-500/40 bg-red-500/5" : "border-amber-500/40 bg-amber-500/5"
          }`}
        >
          Leia até o fim e confirme até <strong>{formatIsoDateBr(prazo.ate)}</strong> ({textoDoPrazo(prazo).toLowerCase()}).
        </p>
      )}
      {v.li && v.read_at && (
        <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4 text-sm">
          Você confirmou a leitura desta revisão em {formatBrDateTime(v.read_at)}.
        </p>
      )}

      <Card>
        <CardContent className="space-y-4 p-6">
          {v.change_note && (
            <p className="text-sm text-muted-foreground">
              <strong>O que mudou nesta revisão:</strong> {v.change_note}
            </p>
          )}
          {blocos.length > 0 && (
            <article className="prose-sm max-w-none space-y-3">
              <Blocos blocos={blocos} />
            </article>
          )}
          {v.unit_note && (
            <section className="space-y-1 rounded-xl border border-sky-500/40 bg-sky-500/5 p-4 text-sm">
              <h2 className="font-semibold">Na unidade{v.unit_name ? `: ${v.unit_name}` : ""}</h2>
              <p className="text-xs text-muted-foreground">Complemento escrito pela unidade. O texto acima é o da rede.</p>
              <p className="whitespace-pre-wrap">{v.unit_note}</p>
            </section>
          )}
          <ConfirmarLeitura
            codigo={v.code}
            revisionId={v.revision_id}
            precisaLer={v.must_read}
            jaLeu={v.li}
            temTexto={blocos.length > 0}
            temArquivo={v.has_file}
            nomeDoArquivo={v.file_name}
            pergunta={v.check_question}
            opcoes={v.check_options}
            tentativas={v.attempts ?? 0}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-2 p-4 text-xs text-muted-foreground sm:grid-cols-2">
          <p>Elaborado por: {v.author_name ?? "—"}</p>
          <p>Revisado por: {v.reviewer_name ?? "sem revisor"}</p>
          <p>Aprovado por: {v.approved_by_name ?? "—"}</p>
          <p>Publicado em: {formatIsoDateBr(v.published_on)}</p>
          <p>Última revisão: {v.reviewed_on ? formatIsoDateBr(v.reviewed_on) : "—"}</p>
          <p>Próxima revisão: {v.next_review_on ? formatIsoDateBr(v.next_review_on) : "sem prazo"}</p>
        </CardContent>
      </Card>
    </div>
  );
}
