import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, FileSignature } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { CampoDeBusca } from "@/components/campo-de-busca";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canViewContracts } from "@/lib/documentos/access";
import { bibliotecaDeContratos, unidadesVisiveis } from "@/lib/documentos/dados";
import {
  CONTRAPARTE_ROTULO,
  SITUACAO_DO_CONTRATO_ROTULO,
  SITUACOES_DO_CONTRATO,
  textoDaVigencia,
  type SituacaoDoContrato,
} from "@/lib/documentos/franquia";

export const metadata: Metadata = { title: "Contratos" };
export const dynamic = "force-dynamic";

const TOM: Record<SituacaoDoContrato, string> = {
  em_dia: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  a_vencer: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  vencido: "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-200",
  pendente: "bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  em_conferencia: "bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200",
  devolvido: "bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  encerrado: "bg-muted text-muted-foreground",
};

/**
 * A BIBLIOTECA DE CONTRATOS (DOC6a): todo contrato firmado que a pessoa pode
 * ver (franquia, locação, prestadores, parceria, dentistas), com a vigência e
 * a contraparte. O banco recorta pelo sigilo (`doc_contracts_list`).
 */
export default async function ContratosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewContracts(session)) redirect("/documentos");
  const sp = await searchParams;
  const { unidades } = await unidadesVisiveis();
  const unidade = unidades.find((u) => u.id === sp.unidade) ?? null;
  const situacao = (SITUACOES_DO_CONTRATO as readonly string[]).includes(sp.situacao ?? "") ? (sp.situacao as SituacaoDoContrato) : null;
  const q = (sp.q ?? "").trim().toLowerCase();

  const lista = await bibliotecaDeContratos(unidade?.id ?? null);
  const contratos = lista.dados.filter(
    (c) =>
      (!situacao || c.situacao === situacao) &&
      (!q || `${c.type_name} ${c.counterpart ?? ""} ${c.document_code} ${c.clinic_name}`.toLowerCase().includes(q)),
  );
  const planilha = `/documentos/contratos/planilha${unidade ? `?unidade=${unidade.id}` : ""}`;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={FileSignature}
        titulo="Contratos"
        descricao="Todos os contratos firmados que você pode ver, com a vigência e com quem são. Contrato que renova sozinho não vence; encerrado e rescindido ficam no histórico."
        voltar={{ href: unidade ? `/documentos?unidade=${unidade.id}` : "/documentos", rotulo: "Checklist" }}
      >
        <Button size="sm" variant="secondary" nativeButton={false} render={<a href={planilha} />}>
          <Download className="size-4" /> Baixar planilha
        </Button>
      </CabecalhoDeModulo>

      <FilterForm className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Unidade</span>
          <select name="unidade" defaultValue={unidade?.id ?? ""} className="max-w-72 rounded-md border bg-background px-2 py-1.5">
            <option value="">Todas que você vê</option>
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Situação</span>
          <select name="situacao" defaultValue={situacao ?? ""} className="rounded-md border bg-background px-2 py-1.5">
            <option value="">Todas</option>
            {SITUACOES_DO_CONTRATO.map((s) => (
              <option key={s} value={s}>
                {SITUACAO_DO_CONTRATO_ROTULO[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Procurar</span>
          <CampoDeBusca name="q" valorDoEndereco={sp.q ?? ""} placeholder="tipo, contraparte, código" />
        </label>
      </FilterForm>

      {lista.semMigracao ? (
        <p className="text-sm text-muted-foreground">A biblioteca de contratos ainda não está disponível neste ambiente.</p>
      ) : lista.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler os contratos. Tente de novo em instantes.</p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {contratos.length} {contratos.length === 1 ? "contrato" : "contratos"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {contratos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum contrato com esses filtros.</p>
            ) : (
              <ul className="divide-y text-sm">
                {contratos.map((c) => (
                  <li key={c.document_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <Link href={`/documentos/${c.document_code}`} className="font-medium text-primary hover:underline">
                        {c.type_name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{c.document_code}</span>
                        {` · ${c.clinic_name}`}
                        {c.counterpart
                          ? ` · com ${c.counterpart}${c.counterpart_kind ? ` (${CONTRAPARTE_ROTULO[c.counterpart_kind] ?? c.counterpart_kind})` : ""}`
                          : ""}
                        {c.franchise_code ? ` · ${c.franchise_code}` : ""}
                      </p>
                      <p className="text-xs">
                        {textoDaVigencia(c, formatIsoDateBr)}
                        {c.aditivos > 0 ? ` · ${c.aditivos === 1 ? "1 aditivo" : `${c.aditivos} aditivos`}` : ""}
                        {c.closed_kind && c.closed_on
                          ? ` · ${c.closed_kind === "rescindido" ? "rescindido" : "encerrado"} em ${formatIsoDateBr(c.closed_on)}`
                          : ""}
                      </p>
                    </div>
                    <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${TOM[c.situacao]}`}>
                      {SITUACAO_DO_CONTRATO_ROTULO[c.situacao]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
