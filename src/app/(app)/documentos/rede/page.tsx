import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, Gauge, ListChecks, Network } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr } from "@/lib/dates";
import { piorLeitura, percentualDaLeitura, textoDaLeitura } from "@/lib/documentos/normativos";
import { canViewDocumentosRede } from "@/lib/documentos/access";
import { BANDA_CELULA, BANDA_ROTULO, pontosSemanais, textoDaNota, type Banda } from "@/lib/documentos/nota";
import { SITUACAO_ROTULO, mesPorExtenso } from "@/lib/documentos/regras";
import { resumoDosEquipamentos } from "@/lib/documentos/equipamentos";
import { GraficoDaNota } from "../grafico-da-nota";
import { ApurarAgora } from "./apurar";
import { carregarRede, lerFiltros } from "./dados";

export const metadata: Metadata = { title: "Documentos — painel da rede" };
const INVENTARIO_DA_REDE = "/documentos/equipamentos/planilha?rede=1";

export const dynamic = "force-dynamic";

/**
 * PAINEL DA REDE (DOC3). Lê as FOTOGRAFIAS da rotina diária (5003), não
 * recalcula: com 1.000 unidades, recalcular a cada abertura seria lento e
 * poderia discordar do aviso que a unidade recebeu. A data da última apuração
 * fica à vista, com o botão "Apurar agora".
 */
export default async function PainelDaRedePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewDocumentosRede(session)) redirect("/documentos");
  const sp = await searchParams;
  const f = lerFiltros(sp);
  const r = await carregarRede(f);

  const params = new URLSearchParams();
  if (f.estado) params.set("estado", f.estado);
  if (f.cidade) params.set("cidade", f.cidade);
  if (f.cor) params.set("cor", f.cor);
  const comOrdem = (ordem: string) => {
    const p = new URLSearchParams(params);
    p.set("ordem", ordem);
    return `?${p.toString()}`;
  };
  const planilha = `/documentos/rede/planilha${params.toString() ? `?${params.toString()}&ordem=${f.ordem}` : `?ordem=${f.ordem}`}`;

  const piores = [...r.adesao.tipos].sort((a, b) => (a.score ?? 0) - (b.score ?? 0) || b.units - a.units).slice(0, 10);
  const meses = new Map<string, typeof r.vencimentos.itens>();
  for (const v of r.vencimentos.itens) meses.set(v.month.slice(0, 7), [...(meses.get(v.month.slice(0, 7)) ?? []), v]);
  const pontos = pontosSemanais(r.historico.pontos.map((p) => ({ day: p.day, score: p.avg_score })));
  const c = r.conferencia.dados;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={Network}
        titulo="Painel da rede"
        descricao="A nota de conformidade de cada unidade, por categoria. Lê a fotografia diária: a data da última apuração aparece abaixo."
        voltar={{ href: "/documentos", rotulo: "Documentos" }}
      >
        <div className="flex flex-wrap gap-2">
          <ApurarAgora />
          <Button size="sm" variant="secondary" nativeButton={false} render={<a href={planilha} />}>
            <FileSpreadsheet className="size-4" /> Planilha
          </Button>
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/painel" />}>
            <Gauge className="size-4" /> Painel da unidade
          </Button>
        </div>
      </CabecalhoDeModulo>

      <FilterForm className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Estado</span>
          <select name="estado" defaultValue={f.estado ?? ""} className="rounded-md border bg-background px-2 py-1.5">
            <option value="">Todos</option>
            {r.estados.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Município</span>
          <select name="cidade" defaultValue={f.cidade ?? ""} className="max-w-60 rounded-md border bg-background px-2 py-1.5">
            <option value="">Todos</option>
            {r.cidades.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Cor</span>
          <select name="cor" defaultValue={f.cor ?? ""} className="rounded-md border bg-background px-2 py-1.5">
            <option value="">Todas</option>
            {(["vermelho", "amarelo", "verde", "sem_nota"] as Banda[]).map((b) => (
              <option key={b} value={b}>
                {BANDA_ROTULO[b]}
              </option>
            ))}
          </select>
        </label>
        <input type="hidden" name="ordem" value={f.ordem} />
      </FilterForm>

      {r.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler o painel da rede. Tente de novo em instantes.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {r.ultima ? `Última apuração: ${formatBrDateTime(r.ultima)}.` : "Ainda não há apuração. Clique em Apurar agora."} A rotina apura
            todo dia às 8h.
          </p>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Nota média</p>
                <p className="text-2xl font-semibold tabular-nums">{textoDaNota(r.resumo.media)}</p>
                <p className="text-xs text-muted-foreground">{r.unidades.length} unidade(s)</p>
              </CardContent>
            </Card>
            {(["verde", "amarelo", "vermelho", "sem_nota"] as Banda[]).map((b) => (
              <Card key={b}>
                <CardContent className="pt-4">
                  <p className="text-xs text-muted-foreground">{BANDA_ROTULO[b]}</p>
                  <p className="text-2xl font-semibold tabular-nums">{r.resumo[b]}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mapa de calor (unidade × categoria)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Ordem:{" "}
                {(
                  [
                    ["pior", "pior primeiro"],
                    ["melhor", "melhor primeiro"],
                    ["nome", "por nome"],
                  ] as const
                ).map(([o, rotulo], i) => (
                  <span key={o}>
                    {i > 0 && " · "}
                    {f.ordem === o ? <strong>{rotulo}</strong> : <Link href={comOrdem(o)} className="text-primary hover:underline">{rotulo}</Link>}
                  </span>
                ))}
              </p>
              {r.unidades.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma unidade neste filtro.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-separate border-spacing-0.5 text-xs">
                    <thead>
                      <tr>
                        <th className="sticky left-0 bg-background px-2 py-1 text-left font-medium">Unidade</th>
                        <th className="px-2 py-1 text-center font-medium">Nota</th>
                        {r.colunas.map((col) => (
                          <th key={col.id ?? col.name} className="px-2 py-1 text-center font-medium">
                            {col.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {r.unidades.map((u) => {
                        const porCat = new Map((u.nota?.categories ?? []).map((cat) => [cat.id ?? cat.name, cat]));
                        return (
                          <tr key={u.clinic_id}>
                            <td className="sticky left-0 bg-background px-2 py-1">
                              <Link href={`/documentos/painel?unidade=${u.clinic_id}`} className="hover:underline">
                                {u.clinic_name}
                              </Link>
                              {(u.city || u.state) && (
                                <span className="block text-[10px] text-muted-foreground">{[u.city, u.state].filter(Boolean).join(" - ")}</span>
                              )}
                            </td>
                            <td className={`rounded px-2 py-1 text-center font-semibold tabular-nums ${BANDA_CELULA[u.nota?.band ?? "sem_nota"]}`}>
                              {textoDaNota(u.nota?.score ?? null)}
                            </td>
                            {r.colunas.map((col) => {
                              const cat = porCat.get(col.id ?? col.name);
                              return (
                                <td key={col.id ?? col.name} className={`rounded px-2 py-1 text-center tabular-nums ${BANDA_CELULA[cat?.band ?? "sem_nota"]}`}>
                                  {cat ? (
                                    <Link href={`/documentos?unidade=${u.clinic_id}`} className="hover:underline" title={`${u.clinic_name} · ${col.name}`}>
                                      {textoDaNota(cat.score)}
                                    </Link>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className={r.criticas.length ? "border-red-300 dark:border-red-500/40" : undefined}>
              <CardHeader>
                <CardTitle className="text-base">Quem ligar hoje ({r.criticas.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {r.criticas.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma unidade com documento que impede funcionar falhando.</p>
                ) : (
                  <ul className="divide-y">
                    {r.criticas.map((u) => (
                      <li key={u.clinic_id} className="py-2 text-sm">
                        <Link href={`/documentos/painel?unidade=${u.clinic_id}`} className="font-medium hover:underline">
                          {u.clinic_name}
                        </Link>
                        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                          {u.nota?.critical.map((k) => (
                            <li key={k.code}>
                              <span className="font-mono">{k.code}</span> {k.name}: {SITUACAO_ROTULO[k.situacao] ?? k.situacao}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Conferência e regularização</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {r.conferencia.erro || !c ? (
                  <p className="text-destructive">Não foi possível ler.</p>
                ) : (
                  <>
                    <p>
                      Na fila para conferir: <strong>{c.fila}</strong>
                      {c.fila_mais_antiga_dias !== null && ` (a mais antiga espera há ${c.fila_mais_antiga_dias} dia(s))`}.
                    </p>
                    <p>
                      Tempo médio de conferência (90 dias):{" "}
                      <strong>{c.conferencia_media_dias === null ? "—" : `${c.conferencia_media_dias.toLocaleString("pt-BR")} dia(s)`}</strong>{" "}
                      <span className="text-muted-foreground">({c.conferidas} conferida(s))</span>.
                    </p>
                    <p>
                      Tempo médio de regularização (12 meses):{" "}
                      <strong>{c.regularizacao_media_dias === null ? "—" : `${c.regularizacao_media_dias.toLocaleString("pt-BR")} dia(s)`}</strong>{" "}
                      <span className="text-muted-foreground">
                        entre o vencimento e a versão nova que vale ({c.regularizadas_depois} depois de vencer; {c.renovadas_antes} renovada(s) antes).
                      </span>
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Evolução da nota média</CardTitle>
            </CardHeader>
            <CardContent>
              <GraficoDaNota pontos={pontos} desde={r.historico.pontos[0]?.day ?? null} />
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tipos com pior adesão</CardTitle>
              </CardHeader>
              <CardContent>
                {piores.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem dados ainda.</p>
                ) : (
                  <ul className="divide-y">
                    {piores.map((t) => (
                      <li key={t.type_id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                        <span>
                          {t.type_name} <span className="font-mono text-xs text-muted-foreground">{t.type_code}</span>
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {t.units_ok} de {t.units} em dia · {textoDaNota(t.score)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Vencimentos previstos na rede (12 meses)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">Quantas unidades renovam cada documento em cada mês: serve para negociar em lote.</p>
                {meses.size === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum vencimento previsto.</p>
                ) : (
                  [...meses.entries()].map(([mes, itens]) => (
                    <div key={mes}>
                      <p className="text-sm font-medium first-letter:uppercase">{mesPorExtenso(mes)}</p>
                      <ul className="text-xs text-muted-foreground">
                        {itens.map((v) => (
                          <li key={v.type_id}>
                            <span className="font-mono">{v.type_code}</span> {v.type_name}: {v.units} unidade(s)
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Equipe e equipamentos por unidade</CardTitle>
              {/* Rota que devolve a planilha (download), não página: <a> de propósito. */}
              <a href={INVENTARIO_DA_REDE} className="text-xs text-primary hover:underline">
                Baixar o inventário de equipamentos da rede
              </a>
            </CardHeader>
            <CardContent>
              {r.equipeEEquipamentos.semMigracao ? (
                <p className="text-sm text-muted-foreground">Ainda não disponível neste ambiente.</p>
              ) : r.equipeEEquipamentos.erro || r.equipeEEquipamentos.recusado ? (
                <p className="text-sm text-destructive">Não foi possível ler equipe e equipamentos agora.</p>
              ) : r.equipeEEquipamentos.dados.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma unidade no recorte.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-muted-foreground">
                        <th className="py-1 pr-3 font-medium">Unidade</th>
                        <th className="py-1 pr-3 font-medium">Equipe (documentos)</th>
                        <th className="py-1 pr-3 font-medium">Equipamentos cadastrados</th>
                        <th className="py-1 font-medium">Laudos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {r.equipeEEquipamentos.dados.map((u) => (
                        <tr key={u.clinic_id}>
                          <td className="py-2 pr-3">
                            <Link href={`/documentos/painel?unidade=${u.clinic_id}`} className="font-medium text-primary hover:underline">
                              {u.clinic_name}
                            </Link>
                          </td>
                          <td className="py-2 pr-3 text-xs text-muted-foreground">
                            {u.numeros.equipe.total === 0 ? "nada exigido" : resumoDosEquipamentos(u.numeros.equipe)}
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{u.numeros.cadastrados}</td>
                          <td className="py-2 text-xs text-muted-foreground">
                            {u.numeros.equipamentos.total === 0 ? "nada exigido" : resumoDosEquipamentos(u.numeros.equipamentos)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Só números, sem nomes. {r.equipeEEquipamentos.dados[0]?.numeros.equipe_conta ? "A equipe conta na nota." : "A equipe ainda está em implantação."}{" "}
                    {r.equipeEEquipamentos.dados[0]?.numeros.equipamentos_conta ? "Os equipamentos contam na nota." : "Os equipamentos ainda estão em implantação."}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">POPs e orientações: leitura e adoção por unidade</CardTitle>
              </CardHeader>
              <CardContent>
                {r.leitura.erro ? (
                  <p className="text-sm text-destructive">Não foi possível ler a leitura dos POPs agora.</p>
                ) : r.leitura.unidades.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma unidade no recorte.</p>
                ) : (
                  <ul className="divide-y text-sm">
                    {r.leitura.unidades.map((u) => {
                      const pct = percentualDaLeitura(u.leram, u.publico);
                      const faltam = Math.max(0, u.documentos - u.adotados);
                      return (
                        <li key={u.clinic_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <Link href={`/documentos/normativos/unidade?unidade=${u.clinic_id}`} className="font-medium text-primary hover:underline">
                            {u.clinic_name}
                          </Link>
                          <span className="text-xs text-muted-foreground">
                            leitura {pct === null ? "—" : `${pct}%`} ({textoDaLeitura(u.leram, u.publico)})
                            {u.atrasados > 0 ? ` · ${u.atrasados} atrasada${u.atrasados === 1 ? "" : "s"}` : ""}
                            {faltam > 0 ? ` · ${faltam} sem adoção` : ""}
                            {u.serie_total > 0 ? ` · Série ${u.serie_ok} de ${u.serie_total}` : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">POPs e orientações com pior leitura</CardTitle>
              </CardHeader>
              <CardContent>
                {r.leitura.erro ? (
                  <p className="text-sm text-destructive">Não foi possível ler a leitura dos POPs agora.</p>
                ) : r.leitura.documentos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum documento publicado ainda.</p>
                ) : (
                  <ul className="divide-y text-sm">
                    {piorLeitura(r.leitura.documentos, 10).map((d) => (
                      <li key={d.code} className="space-y-0.5 py-2">
                        <p className="font-medium">
                          {d.own_code} — {d.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {d.for_patients ? "para pacientes" : `leitura ${textoDaLeitura(d.leram, d.publico)}`}
                          {d.atrasados > 0 ? ` · ${d.atrasados} atrasada${d.atrasados === 1 ? "" : "s"}` : ""}
                          {` · adotado em ${d.adotaram} de ${d.unidades} unidade${d.unidades === 1 ? "" : "s"}`}
                          {d.review_overdue && (
                            <span className="text-red-700 dark:text-red-300">
                              {" · revisão vencida"}
                              {d.next_review_on ? ` desde ${formatIsoDateBr(d.next_review_on)}` : ""}
                            </span>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <p className="text-xs text-muted-foreground">
            <ListChecks className="mr-1 inline size-3.5" />
            A nota não trava nada na unidade: só mostra e avisa. Filtro por supervisor entra quando existir a supervisão de campo.
          </p>
        </>
      )}
    </div>
  );
}
