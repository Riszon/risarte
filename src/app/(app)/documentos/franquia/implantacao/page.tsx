import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { canManageFranchise } from "@/lib/documentos/access";
import { implantacao } from "@/lib/documentos/dados";
import { ETAPAS_DA_IMPLANTACAO, implantacaoPorUnidade } from "@/lib/documentos/franquia";
import { DesmarcarEtapa, MarcarEtapa } from "../formulario";

export const metadata: Metadata = { title: "Implantação" };
export const dynamic = "force-dynamic";

/**
 * A IMPLANTAÇÃO DE CADA UNIDADE (DOC6a, J9): 7 etapas medidas pelo sistema
 * (`doc_implantation`). Etapa que o sistema não mede num caso pode ser dada
 * como pronta à mão, com o motivo à vista.
 */
export default async function ImplantacaoPage() {
  const session = await getSessionContext();
  if (!canManageFranchise(session)) redirect("/documentos");
  const leitura = await implantacao(null);
  const unidades = implantacaoPorUnidade(leitura.dados);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos · Franquia"
        icone={ClipboardList}
        titulo="Implantação"
        descricao="Da COF à inauguração, unidade por unidade. Cada etapa é medida pelo que já está no sistema: documentos, equipe, Central do Asaas e data de início."
        voltar={{ href: "/documentos/franquia", rotulo: "Franquia" }}
      />

      {leitura.semMigracao ? (
        <p className="text-sm text-muted-foreground">A implantação ainda não está disponível neste ambiente.</p>
      ) : leitura.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler a implantação. Tente de novo em instantes.</p>
      ) : unidades.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma unidade no seu alcance.</p>
      ) : (
        unidades.map((u) => (
          <Card key={u.clinicId}>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                {u.nome}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {u.propria ? "unidade própria" : u.franqueado ? `franqueado ${u.franqueado}` : "sem franqueado ligado"}
                </span>
              </CardTitle>
              <div className="flex items-center gap-2 text-sm">
                <div className="h-2 w-32 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full bg-emerald-500" style={{ width: `${u.percentual}%` }} />
                </div>
                <span className="tabular-nums">
                  {u.prontas} de {u.etapas.length} ({u.percentual}%)
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <ol className="divide-y text-sm">
                {u.etapas.map((e) => (
                  <li key={e.step} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="font-medium">
                        <span className={e.ok ? "text-emerald-700 dark:text-emerald-300" : "text-orange-700 dark:text-orange-300"}>
                          {e.ok ? "✓" : "○"}
                        </span>{" "}
                        {e.step}. {ETAPAS_DA_IMPLANTACAO[e.step]?.nome ?? `Etapa ${e.step}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {e.detail}
                        {!e.ok && ETAPAS_DA_IMPLANTACAO[e.step] ? ` (onde resolver: ${ETAPAS_DA_IMPLANTACAO[e.step].onde})` : ""}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {e.manual ? (
                        <DesmarcarEtapa clinicId={u.clinicId} etapa={e.step} />
                      ) : !e.ok ? (
                        <MarcarEtapa clinicId={u.clinicId} etapa={e.step} nome={ETAPAS_DA_IMPLANTACAO[e.step]?.nome ?? ""} />
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-xs">
                <Link href={`/documentos?unidade=${u.clinicId}`} className="text-primary hover:underline">
                  Abrir o checklist da unidade
                </Link>
              </p>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
