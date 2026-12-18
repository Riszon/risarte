import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canSeePeopleDocs, canViewDocumentos } from "@/lib/documentos/access";
import { configuracaoDePessoas, equipe, escolherUnidade, unidadesVisiveis } from "@/lib/documentos/dados";
import {
  piorSituacao,
  resumoDaContagem,
  rotuloDaCategoria,
  rotuloDoVinculo,
  textoDaImplantacao,
} from "@/lib/documentos/pessoas";
import { SITUACAO_ROTULO, SITUACAO_TOM } from "@/lib/documentos/regras";

export const metadata: Metadata = { title: "Documentos da equipe" };
export const dynamic = "force-dynamic";

/**
 * DOCUMENTOS DA EQUIPE (DOC5a, 5007): quem trabalha na unidade e a situação
 * dos documentos de cada um. O banco decide quem abre (`doc_people`: quem vê
 * ou cuida dos documentos da equipe NAQUELA unidade) e conta só os tipos cujo
 * sigilo a pessoa enxerga. O endereço leva o código da ficha, nunca o nome.
 */
export default async function EquipePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session) || !canSeePeopleDocs(session)) redirect("/documentos/leitura");
  const sp = await searchParams;

  const { unidades, erro: erroUnidades } = await unidadesVisiveis();
  const unidade = escolherUnidade(unidades, sp.unidade, session.activeClinic?.id);
  const [lista, cfg] = await Promise.all([
    unidade ? equipe(unidade.id) : Promise.resolve(null),
    configuracaoDePessoas(),
  ]);
  const pessoas = lista?.dados ?? [];
  const semVinculo = pessoas.filter((p) => !p.contract_type).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={Users}
        titulo="Documentos da equipe"
        descricao="A inscrição no CRO, os documentos de saúde ocupacional e os contratos de quem trabalha na unidade. Cada pessoa tem um documento só, que vale em todas as unidades onde ela trabalha."
        voltar={{ href: unidade ? `/documentos?unidade=${unidade.id}` : "/documentos", rotulo: "Checklist" }}
      />

      {erroUnidades && <p className="text-sm text-destructive">Não foi possível ler as unidades. Tente de novo em instantes.</p>}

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
        <p className="text-sm text-muted-foreground">Nenhuma unidade disponível para você neste módulo.</p>
      ) : lista?.semMigracao ? (
        <p className="text-sm text-muted-foreground">Os documentos por pessoa ainda não estão disponíveis neste ambiente.</p>
      ) : lista?.recusado ? (
        <p className="text-sm text-muted-foreground">
          Você não tem permissão para ver os documentos da equipe de {unidade.name}. No checklist da unidade aparecem os números.
        </p>
      ) : lista?.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler a equipe de {unidade.name}. Tente de novo em instantes.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{textoDaImplantacao(cfg.dados, formatIsoDateBr)}</p>

          {semVinculo > 0 && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              {semVinculo === 1 ? "1 ficha está" : `${semVinculo} fichas estão`} sem o tipo de vínculo (CLT, PJ, autônomo). Sem ele o sistema não
              pede os documentos de quem é CLT. Preencha em Risartanos.
            </p>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {unidade.name} ({pessoas.length} {pessoas.length === 1 ? "pessoa" : "pessoas"})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pessoas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma ficha ativa nesta unidade.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {pessoas.map((p) => {
                    const pior = p.total > 0 ? piorSituacao(p) : null;
                    return (
                      <li key={p.staff_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <Link href={`/documentos/equipe/${encodeURIComponent(p.staff_code)}?unidade=${unidade.id}`} className="font-medium text-primary hover:underline">
                            {p.staff_name}
                          </Link>
                          {p.is_self && <span className="ml-2 text-xs text-muted-foreground">(você)</span>}
                          <p className="text-xs text-muted-foreground">
                            <span className="font-mono">{p.staff_code}</span>
                            {` · ${rotuloDaCategoria(p.category)} · vínculo: ${rotuloDoVinculo(p.contract_type)}`}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-muted-foreground">{resumoDaContagem(p)}</span>
                          {pior && (
                            <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_TOM[pior]}`}>
                              {SITUACAO_ROTULO[pior]}
                            </span>
                          )}
                        </div>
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
