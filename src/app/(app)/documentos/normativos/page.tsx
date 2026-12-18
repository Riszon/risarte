import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpenCheck, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canEditNormativos, canWriteNormativos } from "@/lib/documentos/access";
import {
  SITUACAO_DO_NORMATIVO_ROTULO,
  SITUACAO_DO_NORMATIVO_TOM,
  rotuloDaRevisao,
  situacaoNaLista,
} from "@/lib/documentos/normativos";
import { createClient } from "@/lib/supabase/server";
import { NovoNormativo } from "./novo";

export const metadata: Metadata = { title: "POPs e orientações" };
export const dynamic = "force-dynamic";

type Linha = {
  id: string;
  code: string;
  own_code: string;
  title: string;
  type_name: string;
  category_key: string;
  serie_item: number | null;
  for_patients: boolean;
  situacao: string;
  rev_no: number | null;
  draft_status: string | null;
  draft_rev_no: number | null;
  reviewed_on: string | null;
  next_review_on: string | null;
};

type Tipo = { id: string; code: string; name: string; norm_prefix: string; category_name: string };

/**
 * POPs E ORIENTAÇÕES — a mesa de quem escreve e aprova (DOC4a). A lista vem
 * do banco (`doc_norm_admin_list`), que só responde a quem tem a permissão de
 * escrever ou aprovar normativos.
 */
export default async function NormativosPage({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  const session = await getSessionContext();
  if (!canEditNormativos(session)) redirect("/documentos/leitura");
  const { situacao } = await searchParams;
  const supabase = await createClient();
  const [lista, tipos] = await Promise.all([supabase.rpc("doc_norm_admin_list"), supabase.rpc("doc_norm_types")]);
  const linhas = ((lista.data ?? []) as Linha[]).map((l) => ({ ...l, mostra: situacaoNaLista(l.situacao, l.draft_status) }));
  const contagem = new Map<string, number>();
  for (const l of linhas) contagem.set(l.mostra, (contagem.get(l.mostra) ?? 0) + 1);
  const filtradas = situacao ? linhas.filter((l) => l.mostra === situacao) : linhas;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={PenLine}
        titulo="POPs e orientações"
        descricao="Escrever, revisar, aprovar e publicar os documentos da rede. Quem escreveu não aprova."
        voltar={{ href: "/documentos/leitura", rotulo: "Para ler" }}
      >
        <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/leitura" />}>
          <BookOpenCheck className="size-4" />
          Para ler
        </Button>
      </CabecalhoDeModulo>

      {lista.error && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          Não foi possível ler a lista agora. Recarregue a página em instantes.
        </p>
      )}

      {canWriteNormativos(session) && <NovoNormativo tipos={(tipos.data ?? []) as Tipo[]} />}

      <div className="flex flex-wrap gap-2">
        <Link
          href="/documentos/normativos"
          className={`rounded-full border px-3 py-1 text-xs ${!situacao ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
        >
          Todos ({linhas.length})
        </Link>
        {(Object.keys(SITUACAO_DO_NORMATIVO_ROTULO) as (keyof typeof SITUACAO_DO_NORMATIVO_ROTULO)[])
          .filter((k) => contagem.get(k))
          .map((k) => (
            <Link
              key={k}
              href={`/documentos/normativos?situacao=${k}`}
              className={`rounded-full border px-3 py-1 text-xs ${situacao === k ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {SITUACAO_DO_NORMATIVO_ROTULO[k]} ({contagem.get(k)})
            </Link>
          ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{filtradas.length === 1 ? "1 documento" : `${filtradas.length} documentos`}</CardTitle>
        </CardHeader>
        <CardContent>
          {filtradas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum documento nesta situação.</p>
          ) : (
            <ul className="divide-y">
              {filtradas.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/documentos/normativos/${l.code}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-muted/40"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{l.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {rotuloDaRevisao(l.own_code, l.rev_no)} · {l.type_name} · {l.code}
                        {l.serie_item ? ` · Série, item ${l.serie_item}` : ""}
                        {l.for_patients ? " · para pacientes" : ""}
                      </span>
                      {l.next_review_on && (
                        <span className="block text-xs text-muted-foreground">
                          Próxima revisão: {formatIsoDateBr(l.next_review_on)}
                        </span>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-1">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_DO_NORMATIVO_TOM[l.mostra]}`}>
                        {SITUACAO_DO_NORMATIVO_ROTULO[l.mostra]}
                      </span>
                      {l.rev_no && l.draft_rev_no && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-500/20 dark:text-slate-200">
                          rev. {String(l.draft_rev_no).padStart(2, "0")} em andamento
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
