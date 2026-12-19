import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpenCheck, CalendarClock, FileDown, Gauge, ListChecks, Network, Users, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canViewDocumentos, canViewDocumentosRede } from "@/lib/documentos/access";
import {
  checklist,
  contagemDeEquipamentos,
  contagemPorTipo,
  escolherUnidade,
  historicoDaUnidade,
  notaAgora,
  unidadesVisiveis,
  vencimentos,
} from "@/lib/documentos/dados";
import { resumoDosEquipamentos } from "@/lib/documentos/equipamentos";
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
import { SERIE_NO_CHECKLIST, cienciaDaSerie, percentualDaLeitura, textoDaLeitura } from "@/lib/documentos/normativos";
import { createClient } from "@/lib/supabase/server";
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

  const supabase = await createClient();
  const [agora, historico, lista, proximos, pops, pessoas, equipamentos] = unidade
    ? await Promise.all([
        notaAgora(unidade.id),
        historicoDaUnidade(unidade.id, 365),
        checklist(unidade.id),
        vencimentos(unidade.id, 12),
        supabase.rpc("doc_norm_unit_view", { p_clinic_id: unidade.id }),
        contagemPorTipo(unidade.id),
        contagemDeEquipamentos(unidade.id),
      ])
    : [null, null, null, null, null, null, null];
  // Equipe e equipamentos (DOC5b): a soma das linhas do checklist, só números.
  const somar = <T extends Record<string, unknown>>(linhas: T[], chave: keyof T) =>
    linhas.reduce((n, l) => n + (Number(l[chave]) || 0), 0);
  const eq = pessoas?.dados ?? [];
  const ap = equipamentos?.dados ?? [];
  const numerosEquipe = {
    total: somar(eq, "total"),
    em_dia: somar(eq, "em_dia") + somar(eq, "em_renovacao"),
    a_vencer: somar(eq, "a_vencer"),
    vencidos: somar(eq, "vencido"),
    pendentes: somar(eq, "pendente") + somar(eq, "devolvido") + somar(eq, "em_conferencia"),
  };
  const numerosEquip = {
    total: somar(ap, "total"),
    em_dia: somar(ap, "em_dia") + somar(ap, "em_renovacao"),
    a_vencer: somar(ap, "a_vencer"),
    vencidos: somar(ap, "vencido"),
    pendentes: somar(ap, "pendente") + somar(ap, "devolvido") + somar(ap, "em_conferencia") + somar(ap, "sem_cadastro"),
    sem_cadastro: somar(ap, "sem_cadastro"),
  };
  const tiposDePessoa = new Set(eq.map((l) => l.type_id));
  const tiposDeEquipamento = new Set(ap.map((l) => l.type_id));
  // POPs e orientações da unidade (DOC4b): adoção e leitura da equipe.
  const popsLinhas = (pops?.data ?? []) as {
    serie_item: number | null;
    for_patients: boolean;
    adopted: boolean;
    publico: number;
    leram: number;
    atrasados: number;
  }[];
  const popsLeitura = popsLinhas.reduce(
    (s, l) => ({ publico: s.publico + l.publico, leram: s.leram + l.leram, atrasados: s.atrasados + l.atrasados }),
    { publico: 0, leram: 0, atrasados: 0 },
  );
  const popsFaltamAdotar = popsLinhas.filter((l) => !l.for_patients && !l.adopted).length;
  const popsSerie = cienciaDaSerie(popsLinhas);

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
                          href={
                            i.document_code
                              ? `/documentos/${i.document_code}`
                              : tiposDeEquipamento.has(i.type_id)
                                ? `/documentos/equipamentos${qs}`
                                : tiposDePessoa.has(i.type_id)
                                  ? `/documentos/equipe${qs}`
                                  : i.family === "normativo" || i.type_code === SERIE_NO_CHECKLIST
                                ? `/documentos/normativos/unidade${qs}`
                                : `/documentos${qs}`
                          }
                          className="text-xs text-primary hover:underline"
                        >
                          {i.document_code
                            ? "Abrir"
                            : tiposDeEquipamento.has(i.type_id)
                              ? "Ver os equipamentos"
                              : tiposDePessoa.has(i.type_id)
                                ? "Ver a equipe"
                                : i.family === "normativo" || i.type_code === SERIE_NO_CHECKLIST
                              ? "Ver os POPs na unidade"
                              : "Ir ao checklist"}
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

          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                ["Equipe", Users, `/documentos/equipe${qs}`, numerosEquipe, pessoas, eq[0]?.counting ?? false, "Documentos de cada pessoa (CRO, ASO, vacinação, contratos)."],
                ["Equipamentos", Wrench, `/documentos/equipamentos${qs}`, numerosEquip, equipamentos, ap[0]?.counting ?? false, "Laudos da autoclave, do raio X, do avental e dos demais."],
              ] as const
            ).map(([titulo, Icone, link, n, leitura, conta, legenda]) => (
              <Card key={titulo}>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Icone className="size-4" /> {titulo}
                  </CardTitle>
                  <Link href={link} className="text-xs text-primary hover:underline">
                    Abrir
                  </Link>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {leitura?.semMigracao ? (
                    <p className="text-muted-foreground">Ainda não disponível neste ambiente.</p>
                  ) : leitura?.erro || leitura?.recusado ? (
                    <p className="text-destructive">Não foi possível ler os números.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-4 gap-2">
                        {(
                          [
                            ["Em dia", n.em_dia, "text-emerald-700 dark:text-emerald-300"],
                            ["A vencer", n.a_vencer, "text-amber-700 dark:text-amber-300"],
                            ["Vencidos", n.vencidos, "text-red-700 dark:text-red-300"],
                            ["Pendentes", n.pendentes, "text-orange-700 dark:text-orange-300"],
                          ] as const
                        ).map(([r, v, tom]) => (
                          <p key={r}>
                            <span className="block text-xs text-muted-foreground">{r}</span>
                            <span className={`text-xl font-semibold tabular-nums ${tom}`}>{v}</span>
                          </p>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {legenda} {n.total === 0 ? "Nada exigido." : resumoDosEquipamentos(n)}.
                        {conta ? " Conta na nota." : " Em implantação: ainda não conta na nota."}
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpenCheck className="size-4" /> POPs e orientações na unidade
              </CardTitle>
              <Link href={`/documentos/normativos/unidade${qs}`} className="text-xs text-primary hover:underline">
                Abrir
              </Link>
            </CardHeader>
            <CardContent>
              {pops?.error ? (
                <p className="text-sm text-destructive">Não foi possível ler os POPs da unidade.</p>
              ) : popsLinhas.length === 0 ? (
                <p className="text-sm text-muted-foreground">A rede ainda não publicou nenhum documento para esta unidade.</p>
              ) : (
                <div className="grid gap-3 text-sm sm:grid-cols-4">
                  <p>
                    <span className="block text-xs text-muted-foreground">Publicados</span>
                    <span className="text-xl font-semibold tabular-nums">{popsLinhas.length}</span>
                  </p>
                  <p>
                    <span className="block text-xs text-muted-foreground">Faltam adotar</span>
                    <span className={`text-xl font-semibold tabular-nums ${popsFaltamAdotar > 0 ? "text-amber-700 dark:text-amber-300" : ""}`}>
                      {popsFaltamAdotar}
                    </span>
                  </p>
                  <p>
                    <span className="block text-xs text-muted-foreground">Leitura da equipe</span>
                    <span className="text-xl font-semibold tabular-nums">
                      {percentualDaLeitura(popsLeitura.leram, popsLeitura.publico) ?? "—"}
                      {popsLeitura.publico > 0 ? "%" : ""}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {textoDaLeitura(popsLeitura.leram, popsLeitura.publico)}
                      {popsLeitura.atrasados > 0 ? ` · ${popsLeitura.atrasados} atrasada${popsLeitura.atrasados === 1 ? "" : "s"}` : ""}
                    </span>
                  </p>
                  <p>
                    <span className="block text-xs text-muted-foreground">Ciência da equipe sobre a Série</span>
                    <span className="text-xl font-semibold tabular-nums">{popsSerie.pct === null ? "—" : `${popsSerie.pct}%`}</span>
                  </p>
                </div>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                A leitura não entra na nota, com uma exceção: a ciência da equipe sobre a Série (SAN-04) fica pendente quando alguém está com a
                leitura atrasada. A revisão vencida de um documento publicado para a unidade entra, como item vencido.{" "}
                <a href={`/documentos/ciencia${qs}`} className="text-primary hover:underline">
                  Baixar o comprovante de ciência da equipe
                </a>
              </p>
            </CardContent>
          </Card>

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
                  Vencido entra só no índice; documento com acesso restrito fica sob guarda da unidade. A equipe e os equipamentos
                  entram documento por documento; os documentos pessoais (ASO, vacinação, contratos) só com a marcação abaixo, e só os que você pode ver.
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
                  <label className="flex items-center gap-1.5 pb-1.5 text-xs">
                    <input type="checkbox" name="pessoais" value="1" />
                    Incluir documentos pessoais da equipe (fica registrado)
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
