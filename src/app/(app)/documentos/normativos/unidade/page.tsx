import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr } from "@/lib/dates";
import {
  cienciaDaSerie,
  percentualDaLeitura,
  rotuloCurtoDaFuncao,
  rotuloDaRevisao,
  textoDaAdocao,
  textoDaLeitura,
  tomDaLeitura,
} from "@/lib/documentos/normativos";
import type { UserRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { AdotarNaUnidade } from "./adotar";

export const metadata: Metadata = { title: "POPs na unidade" };
export const dynamic = "force-dynamic";

type Escolha = { id: string; name: string; can_adopt: boolean };

type Linha = {
  norm_id: string;
  code: string;
  own_code: string;
  title: string;
  type_name: string;
  serie_item: number | null;
  for_patients: boolean;
  rev_no: number;
  adopted: boolean;
  adopted_rev_no: number | null;
  adopted_at: string | null;
  adopted_by_name: string | null;
  review_overdue: boolean;
  next_review_on: string | null;
  unit_note: string | null;
  unit_note_at: string | null;
  publico: number;
  leram: number;
  atrasados: number;
};

type PorFuncao = { role: UserRole | null; pessoas: number; publico: number; leram: number; atrasados: number };
type Atrasado = { user_name: string | null; role: UserRole | null; code: string; own_code: string; title: string; since: string; dias: number };

const TOM: Record<ReturnType<typeof tomDaLeitura>, string> = {
  verde: "text-emerald-700 dark:text-emerald-300",
  amarelo: "text-amber-700 dark:text-amber-300",
  vermelho: "text-red-700 dark:text-red-300",
  neutro: "text-muted-foreground",
};

/**
 * POPs E ORIENTAÇÕES NA UNIDADE (DOC4b, 5006): o que a rede publicou para a
 * unidade, a adoção (G4), o complemento "Na unidade", a leitura da equipe
 * por função e quem está atrasado. O banco decide quem abre
 * (`doc_norm_unit_view`: quem vê o módulo, quem adota ou quem escreve) e
 * quem adota (`doc_norm_adopt`, na unidade).
 */
export default async function PopsNaUnidadePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: escolhas, error: erroEscolhas } = await supabase.rpc("doc_norm_unit_choices");
  const unidades = (escolhas ?? []) as Escolha[];
  if (!erroEscolhas && unidades.length === 0) redirect("/documentos/leitura");
  const unidade =
    unidades.find((u) => u.id === sp.unidade) ?? unidades.find((u) => u.id === session.activeClinic?.id) ?? unidades[0] ?? null;

  const [visao, funcoes, atrasados] = unidade
    ? await Promise.all([
        supabase.rpc("doc_norm_unit_view", { p_clinic_id: unidade.id }),
        supabase.rpc("doc_norm_unit_reading", { p_clinic_id: unidade.id }),
        supabase.rpc("doc_norm_unit_late", { p_clinic_id: unidade.id }),
      ])
    : [null, null, null];

  const linhas = (visao?.data ?? []) as Linha[];
  const porFuncao = (funcoes?.data ?? []) as PorFuncao[];
  const lista = (atrasados?.data ?? []) as Atrasado[];
  const daEquipe = linhas.filter((l) => !l.for_patients);
  const faltamAdotar = daEquipe.filter((l) => !l.adopted).length;
  const serie = cienciaDaSerie(linhas);
  const total = porFuncao.reduce((s, f) => ({ publico: s.publico + f.publico, leram: s.leram + f.leram }), { publico: 0, leram: 0 });
  const pct = percentualDaLeitura(total.leram, total.publico);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={Building2}
        titulo="POPs e orientações na unidade"
        descricao="O que a rede publicou para a unidade: adote cada documento, escreva o que só vale aí (seção “Na unidade”) e acompanhe a leitura da equipe."
        voltar={{ href: "/documentos/leitura", rotulo: "Para ler" }}
      />

      {erroEscolhas && <p className="text-sm text-destructive">Não foi possível ler as unidades. Tente de novo em instantes.</p>}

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

      {unidade && (visao?.error || funcoes?.error || atrasados?.error) && (
        <p className="text-sm text-destructive">Não foi possível montar a tela de {unidade.name}. Tente de novo em instantes.</p>
      )}

      {unidade && !visao?.error && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="py-3">
                <p className="text-xs text-muted-foreground">Publicados para a unidade</p>
                <p className="text-2xl font-semibold">{linhas.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3">
                <p className="text-xs text-muted-foreground">Faltam adotar</p>
                <p className={`text-2xl font-semibold ${faltamAdotar > 0 ? "text-amber-700 dark:text-amber-300" : ""}`}>{faltamAdotar}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3">
                <p className="text-xs text-muted-foreground">Leitura da equipe</p>
                <p className={`text-2xl font-semibold ${TOM[tomDaLeitura(pct)]}`}>{pct === null ? "—" : `${pct}%`}</p>
                <p className="text-xs text-muted-foreground">{textoDaLeitura(total.leram, total.publico)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3">
                <p className="text-xs text-muted-foreground">Ciência da equipe sobre a Série</p>
                <p className={`text-2xl font-semibold ${TOM[tomDaLeitura(serie.pct)]}`}>{serie.pct === null ? "—" : `${serie.pct}%`}</p>
                <p className="text-xs text-muted-foreground">
                  {serie.publico === 0 ? "nenhum documento da Série publicado" : textoDaLeitura(serie.leram, serie.publico)}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Leitura por função</CardTitle>
            </CardHeader>
            <CardContent>
              {porFuncao.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ninguém da unidade precisa ler nada agora.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {porFuncao.map((f) => {
                    const p = percentualDaLeitura(f.leram, f.publico);
                    return (
                      <li key={f.role ?? "sem"} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-medium">
                          {f.role ? rotuloCurtoDaFuncao(f.role) : "Sem função"}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            ({f.pessoas} {f.pessoas === 1 ? "pessoa" : "pessoas"})
                          </span>
                        </span>
                        <span className="text-xs">
                          <span className={TOM[tomDaLeitura(p)]}>{textoDaLeitura(f.leram, f.publico)}</span>
                          {f.atrasados > 0 && (
                            <span className="text-red-700 dark:text-red-300">
                              {" · "}
                              {f.atrasados} atrasada{f.atrasados === 1 ? "" : "s"}
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-2 text-xs text-muted-foreground">Cada pessoa conta uma vez por documento que precisa ler.</p>
            </CardContent>
          </Card>

          {lista.length > 0 && (
            <Card className="border-red-300 dark:border-red-500/40">
              <CardHeader>
                <CardTitle className="text-base">Leitura atrasada ({lista.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {lista.map((a) => (
                    <li key={`${a.code}:${a.user_name}:${a.since}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <span className="font-medium">{a.user_name ?? "—"}</span>
                        {a.role && <span className="text-muted-foreground"> · {rotuloCurtoDaFuncao(a.role)}</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {a.own_code} — {a.title} · desde {formatIsoDateBr(a.since)} ({a.dias} dias)
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Documentos publicados para a unidade</CardTitle>
            </CardHeader>
            <CardContent>
              {linhas.length === 0 ? (
                <p className="text-sm text-muted-foreground">A rede ainda não publicou nenhum documento para esta unidade.</p>
              ) : (
                <ul className="divide-y">
                  {linhas.map((l) => {
                    const ad = textoDaAdocao(l);
                    return (
                      <li key={l.norm_id} className="space-y-2 py-3 text-sm">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link href={`/documentos/leitura/${l.code}`} className="font-medium text-primary hover:underline">
                              {l.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {rotuloDaRevisao(l.own_code, l.rev_no)} · {l.type_name}
                              {l.serie_item ? ` · Série, item ${l.serie_item}` : ""}
                              {l.next_review_on ? ` · próxima revisão ${formatIsoDateBr(l.next_review_on)}` : ""}
                            </p>
                          </div>
                          <span className={`text-xs ${ad.falta ? "font-medium text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>
                            {ad.texto}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {l.for_patients ? "Para pacientes: não pede leitura" : textoDaLeitura(l.leram, l.publico)}
                          {l.atrasados > 0 && (
                            <span className="text-red-700 dark:text-red-300">
                              {" · "}
                              {l.atrasados} atrasada{l.atrasados === 1 ? "" : "s"}
                            </span>
                          )}
                          {l.review_overdue && <span className="text-red-700 dark:text-red-300"> · revisão da rede vencida</span>}
                          {l.adopted && l.adopted_at && ` · adotado ${l.adopted_by_name ? `por ${l.adopted_by_name} ` : ""}em ${formatBrDateTime(l.adopted_at)}`}
                        </p>
                        <AdotarNaUnidade
                          normId={l.norm_id}
                          clinicId={unidade.id}
                          rotulo={rotuloDaRevisao(l.own_code, l.rev_no)}
                          podeAdotar={unidade.can_adopt}
                          falta={ad.falta}
                          paraPacientes={l.for_patients}
                          complemento={l.unit_note}
                          complementoEm={l.unit_note_at}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
