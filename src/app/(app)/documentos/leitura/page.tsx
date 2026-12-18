import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, Building2, IdCard, Library, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { CampoDeBusca } from "@/components/campo-de-busca";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr, todayInBrazil } from "@/lib/dates";
import { canAdoptNormativos, canEditNormativos, canViewDocumentos } from "@/lib/documentos/access";
import { prazoDaLeitura, rotuloDaRevisao, textoDoPrazo } from "@/lib/documentos/normativos";
import { minhasFichas } from "@/lib/documentos/dados";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Para ler" };
export const dynamic = "force-dynamic";

/**
 * "PARA LER" E A BIBLIOTECA (DOC4a, G1). Aberta a TODA a equipe, mesmo com o
 * módulo Documentos escondido (D2): mostra só o que foi publicado para a
 * pessoa. Quem está no público é decidido pelo BANCO (`doc_my_reading`,
 * `doc_norm_library`), pela regra do público — funções e lugares.
 */

type ParaLer = {
  code: string;
  own_code: string;
  title: string;
  type_name: string;
  rev_no: number;
  since: string;
  due_on: string;
  atrasada: boolean;
};

type DaBiblioteca = {
  code: string;
  own_code: string;
  title: string;
  type_name: string;
  category_key: string;
  category_name: string;
  rev_no: number;
  published_on: string;
  for_patients: boolean;
  revisao_vencida: boolean;
  li: boolean;
  read_at: string | null;
};

export default async function ParaLerPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await getSessionContext();
  const { q } = await searchParams;
  const busca = (q ?? "").trim().slice(0, 120);
  const supabase = await createClient();
  const hoje = todayInBrazil();

  const [paraLer, biblioteca, fichas] = await Promise.all([
    supabase.rpc("doc_my_reading"),
    supabase.rpc("doc_norm_library", { p_q: busca || null }),
    minhasFichas(),
  ]);
  // DOC5a: "Meus documentos" só aparece quando o dono liberou (o banco diz).
  const meusLiberado = fichas.dados.some((f) => f.is_open);
  const falhou = paraLer.error || biblioteca.error;
  const pendentes = (paraLer.data ?? []) as ParaLer[];
  const livros = (biblioteca.data ?? []) as DaBiblioteca[];

  const porCategoria = new Map<string, { nome: string; itens: DaBiblioteca[] }>();
  for (const l of livros) {
    const g = porCategoria.get(l.category_key) ?? { nome: l.category_name, itens: [] };
    g.itens.push(l);
    porCategoria.set(l.category_key, g);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={BookOpenCheck}
        titulo="Para ler"
        descricao="POPs, orientações e regras da rede publicados para você. Leia e confirme cada um dentro do prazo."
      >
        <div className="flex flex-wrap gap-2">
          {meusLiberado && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/meus" />}>
              <IdCard className="size-4" />
              Meus documentos
            </Button>
          )}
          {(canAdoptNormativos(session) || canViewDocumentos(session) || canEditNormativos(session)) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/normativos/unidade" />}>
              <Building2 className="size-4" />
              POPs na unidade
            </Button>
          )}
          {canEditNormativos(session) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/normativos" />}>
              <PenLine className="size-4" />
              Escrever e aprovar
            </Button>
          )}
        </div>
      </CabecalhoDeModulo>

      {falhou && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          Não foi possível ler a lista agora. Recarregue a página em instantes.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpenCheck className="size-5 text-gold-tinta" />
            {pendentes.length === 0 ? "Nada esperando a sua leitura" : `${pendentes.length} para ler e confirmar`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pendentes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Quando um documento for publicado para a sua função, ele aparece aqui e no sino.
            </p>
          ) : (
            <ul className="divide-y">
              {pendentes.map((p) => {
                const prazo = prazoDaLeitura(p.since, hoje);
                return (
                  <li key={p.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{p.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {rotuloDaRevisao(p.own_code, p.rev_no)} · {p.type_name} · {p.code}
                      </p>
                      <p className={`text-xs ${prazo.atrasada ? "font-medium text-red-700 dark:text-red-300" : "text-muted-foreground"}`}>
                        Confirmar até {formatIsoDateBr(prazo.ate)} · {textoDoPrazo(prazo)}
                      </p>
                    </div>
                    <Button size="sm" nativeButton={false} render={<Link href={`/documentos/leitura/${p.code}`} />}>
                      Ler
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Library className="size-5 text-gold-tinta" />
            Biblioteca
          </CardTitle>
          <FilterForm className="flex flex-wrap gap-2">
            <CampoDeBusca name="q" valorDoEndereco={busca} placeholder="Procurar no título, no código ou no texto" className="max-w-sm" />
          </FilterForm>
        </CardHeader>
        <CardContent className="space-y-5">
          {livros.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {busca ? "Nada encontrado com essa busca." : "Nenhum documento publicado para você ainda."}
            </p>
          ) : (
            [...porCategoria.entries()].map(([chave, g]) => (
              <section key={chave} className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{g.nome}</h2>
                <ul className="divide-y rounded-lg border">
                  {g.itens.map((l) => (
                    <li key={l.code}>
                      <Link
                        href={`/documentos/leitura/${l.code}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 hover:bg-muted/50"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm">{l.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {rotuloDaRevisao(l.own_code, l.rev_no)} · publicado em {formatIsoDateBr(l.published_on)}
                          </span>
                        </span>
                        <span className="flex flex-wrap gap-1">
                          {l.revisao_vencida && (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-900 dark:bg-red-500/20 dark:text-red-200">
                              Revisão vencida
                            </span>
                          )}
                          {l.for_patients ? (
                            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">
                              Para pacientes
                            </span>
                          ) : l.li ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
                              Lido{l.read_at ? ` em ${formatBrDateTime(l.read_at)}` : ""}
                            </span>
                          ) : null}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
