import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canManageEquipment, canOpenEquipment } from "@/lib/documentos/access";
import {
  configuracaoDePessoas,
  contagemDeEquipamentos,
  escolherUnidade,
  listaDeEquipamentos,
  unidadesVisiveis,
} from "@/lib/documentos/dados";
import {
  SITUACAO_DO_EQUIPAMENTO_ROTULO,
  rotuloDoEquipamento,
  textoDaImplantacaoDosEquipamentos,
  type SituacaoDoEquipamento,
} from "@/lib/documentos/equipamentos";
import { CadastroDeEquipamento } from "./formulario";

export const metadata: Metadata = { title: "Equipamentos" };
export const dynamic = "force-dynamic";

const TOM: Record<SituacaoDoEquipamento, string> = {
  em_dia: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  a_vencer: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  pendente: "bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  vencido: "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-200",
  baixado: "bg-muted text-muted-foreground",
  sem_exigencia: "bg-muted text-muted-foreground",
};

/**
 * EQUIPAMENTOS DA UNIDADE (DOC5b, 5008): o cadastro `EQ-` e a situação dos
 * laudos de cada um. O banco decide quem abre (`doc_equipment_list`: quem vê
 * o módulo ou cadastra equipamentos NAQUELA unidade). É também o inventário
 * pedido no levantamento de 08/12 (a planilha).
 */
export default async function EquipamentosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canOpenEquipment(session)) redirect("/documentos/leitura");
  const sp = await searchParams;
  const comBaixados = sp.baixados === "1";

  const { unidades, erro: erroUnidades } = await unidadesVisiveis();
  const unidade = escolherUnidade(unidades, sp.unidade, session.activeClinic?.id);
  const [lista, contagem, cfg] = await Promise.all([
    unidade ? listaDeEquipamentos(unidade.id, comBaixados) : Promise.resolve(null),
    unidade ? contagemDeEquipamentos(unidade.id) : Promise.resolve(null),
    configuracaoDePessoas(),
  ]);
  const equipamentos = lista?.dados ?? [];
  const semCadastro = (contagem?.dados ?? []).filter((c) => c.sem_cadastro > 0);
  const faltam = [...new Set(semCadastro.flatMap((c) => (c.faltam ?? "").split(", ").filter(Boolean)))];
  const conflito = (contagem?.dados ?? []).find((c) => c.conflito)?.conflito ?? null;
  const podeCadastrar = canManageEquipment(session) && (contagem?.dados ?? []).some((c) => c.can_manage);
  const qs = (extra: Record<string, string>) =>
    "?" + new URLSearchParams({ ...(unidade ? { unidade: unidade.id } : {}), ...extra }).toString();

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={Wrench}
        titulo="Equipamentos"
        descricao="Autoclave, raio X, avental, incubadora e compressor da unidade, com os laudos de cada um. O que é o equipamento define o que o sistema pede."
        voltar={{ href: unidade ? `/documentos?unidade=${unidade.id}` : "/documentos", rotulo: "Checklist" }}
      />

      {erroUnidades && <p className="text-sm text-destructive">Não foi possível ler as unidades. Tente de novo em instantes.</p>}

      <FilterForm className="flex flex-wrap items-end gap-3 text-sm">
        {unidades.length > 1 && (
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
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Mostrar</span>
          <select name="baixados" defaultValue={comBaixados ? "1" : ""} className="rounded-md border bg-background px-2 py-1.5">
            <option value="">Em uso</option>
            <option value="1">Em uso e baixados</option>
          </select>
        </label>
      </FilterForm>

      {!unidade ? (
        <p className="text-sm text-muted-foreground">Nenhuma unidade disponível para você neste módulo.</p>
      ) : lista?.semMigracao ? (
        <p className="text-sm text-muted-foreground">O cadastro de equipamentos ainda não está disponível neste ambiente.</p>
      ) : lista?.recusado ? (
        <p className="text-sm text-muted-foreground">Você não tem permissão para ver os equipamentos de {unidade.name}.</p>
      ) : lista?.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler os equipamentos de {unidade.name}. Tente de novo em instantes.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{textoDaImplantacaoDosEquipamentos(
            cfg.dados ? { equipment_count_from: cfg.dados.equipment_count_from ?? null, equipment_counting: cfg.dados.equipment_counting ?? false } : null,
            formatIsoDateBr,
          )}</p>

          {faltam.length > 0 && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              Falta cadastrar: {faltam.join(", ")}. Sem o cadastro, os laudos desses equipamentos ficam pendentes no checklist.
            </p>
          )}
          {conflito && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              {conflito}
            </p>
          )}

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                {unidade.name} ({equipamentos.length} {equipamentos.length === 1 ? "equipamento" : "equipamentos"})
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" nativeButton={false} render={<a href={`/documentos/equipamentos/planilha${qs({})}`} />}>
                  <Download className="size-4" /> Baixar planilha
                </Button>
                {podeCadastrar && <CadastroDeEquipamento clinicId={unidade.id} />}
              </div>
            </CardHeader>
            <CardContent>
              {equipamentos.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum equipamento cadastrado{comBaixados ? "" : " em uso"}.
                  {podeCadastrar ? " Use Cadastrar equipamento." : ""}
                </p>
              ) : (
                <ul className="divide-y text-sm">
                  {equipamentos.map((e) => (
                    <li key={e.equipment_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <Link href={`/documentos/equipamentos/${e.equipment_code}`} className="font-medium text-primary hover:underline">
                          {e.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{e.equipment_code}</span>
                          {` · ${rotuloDoEquipamento(e.kind)}`}
                          {e.room ? ` · ${e.room}` : ""}
                          {e.retired_on ? ` · baixado em ${formatIsoDateBr(e.retired_on)}` : ""}
                          {!e.retired_on && e.proxima ? ` · próximo vencimento ${formatIsoDateBr(e.proxima)}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!e.retired_on && e.total > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {e.em_dia + e.a_vencer} de {e.total} laudos em dia
                          </span>
                        )}
                        <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${TOM[e.pior]}`}>
                          {SITUACAO_DO_EQUIPAMENTO_ROTULO[e.pior]}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
