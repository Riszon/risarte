import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarClock, FileDown, Gauge, ListChecks, Network } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canViewDocumentos, canViewDocumentosRede } from "@/lib/documentos/access";
import { checklist, escolherUnidade, historicoDaUnidade, notaAgora, unidadesVisiveis, vencimentos } from "@/lib/documentos/dados";
import {
  BANDA_ROTULO,
  BANDA_TOM,
  ORGAOS,
  ORGAO_ROTULO,
  fraseDaCor,
  oQueFazerAgora,
  pontosSemanais,
  textoDaNota,
} from "@/lib/documentos/nota";
import { PESO_ROTULO, SITUACAO_ROTULO, SITUACAO_TOM } from "@/lib/documentos/regras";
import { GraficoDaNota } from "../grafico-da-nota";

export const metadata: Metadata = { title: "Painel de documentos" };
export const dynamic = "force-dynamic";

/**
 * PAINEL DA UNIDADE (DOC3). A nota daqui é a de AGORA (`doc_score_now`, conta
 * ao vivo de uma unidade só); a evolução vem das fotografias diárias. A lista
 * "o que fazer agora" sai do checklist da pessoa, já recortado pelo sigilo.
 */
export default async function PainelDaUnidadePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) redirect("/");
  const sp = await searchParams;

  const { unidades } = await unidadesVisiveis();
  const unidade = escolherUnidade(unidades, sp.unidade, session.activeClinic?.id);
  const qs = unidade ? `?unidade=${unidade.id}` : "";

  const [agora, historico, lista, proximos] = unidade
    ? await Promise.all([notaAgora(unidade.id), historicoDaUnidade(unidade.id, 365), checklist(unidade.id), vencimentos(unidade.id, 12)])
    : [null, null, null, null];

  const nota = agora?.nota ?? null;
  const pontos = pontosSemanais(historico?.pontos ?? []);
  const desde = historico?.pontos[0]?.day ?? null;
  const fazer = oQueFazerAgora(lista?.itens ?? []);
  const proximosVencimentos = (proximos?.itens ?? [])
    .filter((i) => i.situacao !== "vencido" && i.valid_until)
    .sort((a, b) => (a.valid_until ?? "").localeCompare(b.valid_until ?? ""))
    .slice(0, 5);
  const c = nota?.counts;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={Gauge}
        titulo="Painel da unidade"
        descricao="A nota de conformidade da unidade: quanto do que é exigido está em dia, pesando mais o que impede a unidade de funcionar."
        voltar={{ href: `/documentos${qs}`, rotulo: "Documentos" }}
      >
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos${qs}`} />}>
            <ListChecks className="size-4" /> Checklist
          </Button>
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/vencimentos${qs}`} />}>
            <CalendarClock className="size-4" /> Vencimentos
          </Button>
          {canViewDocumentosRede(session) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/rede" />}>
              <Network className="size-4" /> Painel da rede
            </Button>
          )}
        </div>
      </CabecalhoDeModulo>

      {unidades.length > 1 && (
        <FilterForm className="flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Unidade</span>
            <select name="unidade" defaultValue={unidade?.id ?? ""} className="max-w-72 rounded-md border bg-background px-2 py-1.5">
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        </FilterForm>
      )}

      {!unidade ? (
        <p className="text-sm text-muted-foreground">Nenhuma unidade com o módulo Documentos para você.</p>
      ) : agora?.erro || !nota ? (
        <p className="text-sm text-destructive">Não foi possível calcular a nota agora. Tente de novo em instantes.</p>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-[minmax(0,18rem)_1fr]">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Nota de hoje</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-semibold tabular-nums">{textoDaNota(nota.score)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BANDA_TOM[nota.band]}`}>{BANDA_ROTULO[nota.band]}</span>
                </div>
                <p className="text-sm">{fraseDaCor(nota)}</p>
                <p className="text-xs text-muted-foreground">
                  Em dia e a vencer contam inteiro; em renovação conta metade; pendente, devolvido e vencido contam zero.
                  Verde a partir de 90%; vermelho abaixo de 70% ou com documento que impede funcionar falhando.
                </p>
              </CardContent>
            </Card>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(
                [
                  ["Em dia", c?.em_dia ?? 0, "text-emerald-700 dark:text-emerald-300"],
                  ["A vencer", c?.a_vencer ?? 0, "text-amber-700 dark:text-amber-300"],
                  ["Vencidos", c?.vencido ?? 0, "text-red-700 dark:text-red-300"],
                  ["Pendentes ou devolvidos", (c?.pendente ?? 0) + (c?.devolvido ?? 0), "text-red-700 dark:text-red-300"],
                  ["Em renovação (conta metade)", c?.em_renovacao ?? 0, "text-violet-700 dark:text-violet-300"],
                  ["Em conferência (fora da conta)", c?.em_conferencia ?? 0, "text-sky-700 dark:text-sky-300"],
                ] as const
              ).map(([rotulo, n, tom]) => (
                <Card key={rotulo}>
                  <CardContent className="pt-4">
                    <p className="text-xs text-muted-foreground">{rotulo}</p>
                    <p className={`text-2xl font-semibold tabular-nums ${tom}`}>{n}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">O que fazer agora</CardTitle>
              </CardHeader>
              <CardContent>
                {lista?.erro ? (
                  <p className="text-sm text-destructive">Não foi possível ler o checklist.</p>
                ) : fazer.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nada pendente. Os documentos exigidos estão em dia.</p>
                ) : (
                  <ol className="divide-y">
                    {fazer.map((i) => (
                      <li key={i.type_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_TOM[i.situacao]}`}>
                              {SITUACAO_ROTULO[i.situacao]}
                            </span>
                            <span className="font-medium">{i.type_name}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-mono">{i.type_code}</span> · {PESO_ROTULO[i.criticality]}
                            {i.situacao === "a_vencer" && i.days_left !== null && i.days_left !== undefined && ` · faltam ${i.days_left} dias`}
                          </p>
                        </div>
                        <Link
                          href={i.document_code ? `/documentos/${i.document_code}` : `/documentos${qs}`}
                          className="text-xs text-primary hover:underline"
                        >
                          {i.document_code ? "Abrir" : "Ir ao checklist"}
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Nota por categoria</CardTitle>
              </CardHeader>
              <CardContent>
                {nota.categories.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma categoria com documento exigido.</p>
                ) : (
                  <ul className="space-y-2">
                    {nota.categories.map((cat) => (
                      <li key={cat.id ?? cat.name} className="text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span>{cat.name}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${BANDA_TOM[cat.band]}`}>{textoDaNota(cat.score)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cat.band === "verde" ? "h-full bg-emerald-500" : cat.band === "amarelo" ? "h-full bg-amber-500" : "h-full bg-red-500"}
                            style={{ width: `${Math.max(0, Math.min(100, cat.score))}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Evolução da nota (12 meses)</CardTitle>
            </CardHeader>
            <CardContent>
              {historico?.erro ? (
                <p className="text-sm text-destructive">Não foi possível ler a evolução.</p>
              ) : (
                <GraficoDaNota pontos={pontos} desde={desde} />
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Próximos vencimentos</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {proximosVencimentos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum vencimento nos próximos 12 meses.</p>
                ) : (
                  <ul className="divide-y">
                    {proximosVencimentos.map((i) => (
                      <li key={i.type_id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                        <span>
                          {i.type_name} <span className="font-mono text-xs text-muted-foreground">{i.type_code}</span>
                        </span>
                        <span className="text-xs text-muted-foreground">{formatIsoDateBr(i.valid_until ?? "")}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link href={`/documentos/vencimentos${qs}`} className="text-xs text-primary hover:underline">
                  Ver todos os vencimentos
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Dossiê de fiscalização</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Um PDF com capa, índice e os documentos em vigor que aquele órgão costuma pedir, na ordem do que mais pesa.
                  Vencido entra só no índice; documento com acesso restrito fica sob guarda da unidade.
                </p>
                <form action="/documentos/dossie" method="get" className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="unidade" value={unidade.id} />
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Órgão</span>
                    <select name="orgao" defaultValue="vigilancia" className="rounded-md border bg-background px-2 py-1.5">
                      {ORGAOS.map((o) => (
                        <option key={o} value={o}>
                          {ORGAO_ROTULO[o]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button type="submit" size="sm">
                    <FileDown className="size-4" /> Gerar dossiê
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
