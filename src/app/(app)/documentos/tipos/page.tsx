import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { CampoDeBusca } from "@/components/campo-de-busca";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { atendeABusca } from "@/lib/busca";
import { canViewDocumentos } from "@/lib/documentos/access";
import { configuracaoDePessoas, poderesNaUnidade } from "@/lib/documentos/dados";
import { DONO_ROTULO, PESO_ROTULO, prazoPorExtenso, type Dono } from "@/lib/documentos/regras";
import { createClient } from "@/lib/supabase/server";
import { Implantacao, ImplantacaoDaFranquia, ImplantacaoDosEquipamentos } from "./implantacao";
import { Subcategorias } from "./subcategorias";

export const metadata: Metadata = { title: "Tipos de documento" };
export const dynamic = "force-dynamic";

type Categoria = { id: string; key: string | null; parent_id: string | null; name: string; position: number; is_clinical: boolean; active: boolean };
type Tipo = {
  id: string;
  code: string;
  name: string;
  category_id: string;
  owner_kind: Dono;
  validity_kind: string;
  validity_days: number | null;
  criticality: 1 | 3 | 5;
  is_proposal: boolean;
  active: boolean;
};

/**
 * OS TIPOS DE DOCUMENTO — o "molde" que a franqueadora cadastra uma vez. O
 * cadastro inicial veio da pesquisa (Anexo A do plano) como PROPOSTA (D1): ao
 * salvar um tipo pela tela, ele deixa de ser proposta.
 */
export default async function TiposPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) redirect("/");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const supabase = await createClient();
  const [cats, tipos, poderes, cfg] = await Promise.all([
    supabase.from("doc_categories").select("id, key, parent_id, name, position, is_clinical, active").order("position").returns<Categoria[]>(),
    supabase
      .from("doc_types")
      .select("id, code, name, category_id, owner_kind, validity_kind, validity_days, criticality, is_proposal, active")
      .order("code")
      .returns<Tipo[]>(),
    poderesNaUnidade(null),
    configuracaoDePessoas(),
  ]);

  const categorias = cats.data ?? [];
  const raizes = categorias.filter((c) => !c.parent_id);
  const raizDe = new Map(categorias.map((c) => [c.id, c.parent_id ?? c.id]));
  const nomeDe = new Map(categorias.map((c) => [c.id, c.name]));
  const lista = (tipos.data ?? []).filter((t) => atendeABusca(`${t.code} ${t.name}`, q));
  const propostas = (tipos.data ?? []).filter((t) => t.is_proposal).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={Settings2}
        titulo="Tipos de documento"
        descricao="Cada tipo é cadastrado uma vez e vale para todas as unidades em que se aplica. Mudar um tipo muda o checklist da rede inteira."
        voltar={{ href: "/documentos", rotulo: "Documentos" }}
      >
        {poderes.configurar && (
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/tipos/novo" />}>
            <Plus className="size-4" /> Novo tipo
          </Button>
        )}
      </CabecalhoDeModulo>

      {propostas > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          {propostas} tipo{propostas > 1 ? "s ainda são" : " ainda é"} <strong>proposta</strong> da pesquisa, esperando a validação do contador, do responsável técnico e do jurídico (etapa DOC0). Ao revisar e salvar um tipo, ele deixa de ser proposta.
        </p>
      )}

      {cfg.dados && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Documentos da equipe: implantação</CardTitle>
          </CardHeader>
          <CardContent>
            <Implantacao
              contaDesde={cfg.dados.people_count_from}
              liberado={cfg.dados.people_self_service}
              podeEditar={poderes.configurar}
            />
          </CardContent>
        </Card>
      )}

      {cfg.dados && "equipment_count_from" in cfg.dados && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Equipamentos: implantação</CardTitle>
          </CardHeader>
          <CardContent>
            <ImplantacaoDosEquipamentos contaDesde={cfg.dados.equipment_count_from ?? null} podeEditar={poderes.configurar} />
          </CardContent>
        </Card>
      )}

      {cfg.dados && "franchise_count_from" in cfg.dados && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Franquia: implantação</CardTitle>
          </CardHeader>
          <CardContent>
            <ImplantacaoDaFranquia contaDesde={cfg.dados.franchise_count_from ?? null} podeEditar={poderes.configurar} />
          </CardContent>
        </Card>
      )}

      <FilterForm className="flex text-sm">
        <label className="flex min-w-56 flex-1 flex-col gap-1">
          <span className="text-xs text-muted-foreground">Procurar tipo (código ou nome) — Enter</span>
          <CampoDeBusca name="q" valorDoEndereco={q} placeholder="Ex.: licença, SAN-01" />
        </label>
      </FilterForm>

      {tipos.error && <p className="text-sm text-destructive">Não foi possível ler os tipos. Tente de novo em instantes.</p>}

      {raizes.map((raiz) => {
        const daRaiz = lista.filter((t) => raizDe.get(t.category_id) === raiz.id);
        const subs = categorias.filter((c) => c.parent_id === raiz.id);
        return (
          <Card key={raiz.id}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">
                {raiz.name}
                {raiz.is_clinical && <span className="ml-2 text-xs font-normal text-muted-foreground">(clínica)</span>}
              </CardTitle>
              <span className="text-xs text-muted-foreground">{daRaiz.length} tipo{daRaiz.length === 1 ? "" : "s"}</span>
            </CardHeader>
            <CardContent className="space-y-3">
              {daRaiz.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum tipo{q ? " com esse texto" : ""}.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {daRaiz.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="min-w-0">
                        <Link href={`/documentos/tipos/${t.id}`} className="font-medium text-primary hover:underline">
                          {t.name}
                        </Link>{" "}
                        <span className="font-mono text-xs text-muted-foreground">{t.code}</span>
                        {t.category_id !== raiz.id && <span className="text-xs text-muted-foreground"> · {nomeDe.get(t.category_id)}</span>}
                        {!t.active && <span className="ml-2 text-xs text-muted-foreground">(desativado)</span>}
                        {t.is_proposal && <span className="ml-2 text-xs text-amber-700 dark:text-amber-300">proposta</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {DONO_ROTULO[t.owner_kind]} · {PESO_ROTULO[t.criticality]}
                        {t.validity_days ? ` · ${prazoPorExtenso(t.validity_days)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {(poderes.configurar || subs.length > 0) && (
                <Subcategorias maeId={raiz.id} subcategorias={subs.map((s) => ({ id: s.id, name: s.name, active: s.active }))} podeEditar={poderes.configurar} />
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
