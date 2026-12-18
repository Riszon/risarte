import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canViewDocumentos } from "@/lib/documentos/access";
import { unidadesVisiveis, vencimentos, type Vencimento } from "@/lib/documentos/dados";
import { PESO_ROTULO, SITUACAO_ROTULO, SITUACAO_TOM, SITUACOES, mesPorExtenso, porMes, type Situacao } from "@/lib/documentos/regras";

export const metadata: Metadata = { title: "Vencimentos de documentos" };
export const dynamic = "force-dynamic";

/**
 * VENCIMENTOS (DOC2) — os documentos com validade nos próximos 12 meses, mês a
 * mês, e os vencidos no alto. A conta é a mesma do checklist (`doc_upcoming`
 * lê `_doc_checklist_raw`, 5002).
 */
export default async function VencimentosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) redirect("/");
  const sp = await searchParams;

  const { unidades } = await unidadesVisiveis();
  const unidade = unidades.find((u) => u.id === sp.unidade) ?? null;
  const situacao = (SITUACOES as string[]).includes(sp.situacao ?? "") ? (sp.situacao as Situacao) : null;
  const categoria = (sp.categoria ?? "").trim() || null;

  const { itens, erro } = await vencimentos(unidade?.id ?? null, 12);
  const categorias = [...new Set(itens.map((i) => i.root_category_name))].sort();
  const filtrados = itens.filter(
    (i) => (!situacao || i.situacao === situacao) && (!categoria || i.root_category_name === categoria),
  );
  const { vencidos, meses } = porMes(filtrados);
  const variasUnidades = !unidade && unidades.length > 1;

  const Linha = ({ i }: { i: Vencimento }) => (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_TOM[i.situacao]}`}>
            {SITUACAO_ROTULO[i.situacao]}
          </span>
          <span className="font-medium">{i.type_name}</span>
          {i.criticality === 5 && (
            <span className="rounded bg-red-50 px-1.5 text-xs text-red-800 dark:bg-red-500/10 dark:text-red-300">{PESO_ROTULO[5]}</span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {variasUnidades && `${i.clinic_name} · `}
          <span className="font-mono">{i.type_code}</span> · {i.root_category_name}
          {i.assignee_name && ` · responsável: ${i.assignee_name}`}
          {i.renewal_expires_on && ` · protocolo até ${formatIsoDateBr(i.renewal_expires_on)}`}
        </p>
      </div>
      <span className="text-xs text-muted-foreground">
        {i.valid_until ? `vence ${formatIsoDateBr(i.valid_until)}` : ""}
        {i.document_code && (
          <>
            {" · "}
            <Link href={`/documentos/${i.document_code}`} className="font-mono text-primary hover:underline">
              {i.document_code}
            </Link>
          </>
        )}
      </span>
    </li>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={CalendarClock}
        titulo="Vencimentos"
        descricao="O que vence nos próximos 12 meses, mês a mês, e o que já venceu. Documento com protocolo de renovação aparece como Em renovação."
        voltar={{ href: `/documentos${unidade ? `?unidade=${unidade.id}` : ""}`, rotulo: "Documentos" }}
      />

      <FilterForm className="flex flex-wrap items-end gap-3 text-sm">
        {unidades.length > 1 && (
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Unidade</span>
            <select name="unidade" defaultValue={unidade?.id ?? ""} className="max-w-72 rounded-md border bg-background px-2 py-1.5">
              <option value="">Todas as que você vê</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Categoria</span>
          <select name="categoria" defaultValue={categoria ?? ""} className="rounded-md border bg-background px-2 py-1.5">
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Situação</span>
          <select name="situacao" defaultValue={situacao ?? ""} className="rounded-md border bg-background px-2 py-1.5">
            <option value="">Todas</option>
            {(["vencido", "em_renovacao", "a_vencer", "em_dia"] as Situacao[]).map((s) => (
              <option key={s} value={s}>
                {SITUACAO_ROTULO[s]}
              </option>
            ))}
          </select>
        </label>
      </FilterForm>

      {erro ? (
        <p className="text-sm text-destructive">Não foi possível ler os vencimentos. Tente de novo em instantes.</p>
      ) : vencidos.length === 0 && meses.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum documento com vencimento nos próximos 12 meses.</p>
      ) : (
        <>
          {vencidos.length > 0 && (
            <Card className="border-red-300 dark:border-red-500/40">
              <CardHeader>
                <CardTitle className="text-base">Vencidos ({vencidos.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {vencidos.map((i) => (
                    <Linha key={`${i.clinic_id}-${i.type_id}`} i={i} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          {meses.map((m) => (
            <Card key={m.mes}>
              <CardHeader>
                <CardTitle className="text-base first-letter:uppercase">
                  {mesPorExtenso(m.mes)} ({m.itens.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {m.itens.map((i) => (
                    <Linha key={`${i.clinic_id}-${i.type_id}`} i={i} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  );
}
