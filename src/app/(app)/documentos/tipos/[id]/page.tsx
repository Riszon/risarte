import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Settings2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime } from "@/lib/dates";
import { canViewDocumentos } from "@/lib/documentos/access";
import { poderesNaUnidade, unidadesVisiveis } from "@/lib/documentos/dados";
import { createClient } from "@/lib/supabase/server";
import type { TipoParaSalvar } from "../../actions";
import { lerOrgao, type Orgao } from "@/lib/documentos/nota";
import { ehTipoDePessoa } from "@/lib/documentos/pessoas";
import { QuemFiscaliza } from "./fiscaliza";
import { ValeParaQuem } from "./publico";
import { ValeParaQualEquipamento } from "./equipamentos";
import { Regras, type Regra } from "./regras";
import { TipoForm } from "./tipo-form";

export const metadata: Metadata = { title: "Tipo de documento" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tipo = TipoParaSalvar & { id: string; is_proposal: boolean; updated_at: string };

/** Um tipo de documento: o formulário e as regras de onde ele vale. `novo` cria. */
export default async function TipoPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) redirect("/");
  const { id } = await params;
  const novo = id === "novo";
  if (!novo && !UUID.test(id)) notFound();

  const supabase = await createClient();
  const [cats, caracs, poderes, tipo, regras, unidades] = await Promise.all([
    supabase.from("doc_categories").select("id, parent_id, name, position, active").order("position"),
    supabase.from("doc_characteristics").select("key, label").eq("active", true).order("position"),
    poderesNaUnidade(null),
    novo
      ? Promise.resolve({ data: null })
      : supabase
          .from("doc_types")
          .select(
            "id, code, name, category_id, family, owner_kind, validity_kind, validity_days, validity_note, alert_days, criticality, requires_file, secrecy, legal_basis, how_to, certainty, requires_characteristic, active, is_proposal, updated_at",
          )
          .eq("id", id)
          .maybeSingle<Tipo>(),
    novo
      ? Promise.resolve({ data: [] as Regra[] })
      : supabase
          .from("doc_type_rules")
          .select("id, level, state, city, clinic_id, applies, validity_days, note")
          .eq("type_id", id)
          .order("level")
          .returns<Regra[]>(),
    unidadesVisiveis(),
  ]);
  // Quem fiscaliza (5003) é lido à parte: sem a migração, a tela abre igual.
  const fiscaliza = novo
    ? null
    : await supabase
        .from("doc_types")
        .select("inspected_by")
        .eq("id", id)
        .maybeSingle<{ inspected_by: string[] | null }>()
        .then((r) => (r.error ? null : ((r.data?.inspected_by ?? []).map(lerOrgao).filter(Boolean) as Orgao[])));
  // Para quem vale (5007) também é lido à parte, só nos tipos de pessoa.
  const publico =
    novo || !ehTipoDePessoa(tipo.data?.owner_kind)
      ? null
      : await supabase
          .from("doc_types")
          .select("person_categories, person_contracts, on_demand")
          .eq("id", id)
          .maybeSingle<{ person_categories: string[] | null; person_contracts: string[] | null; on_demand: boolean }>()
          .then((r) => (r.error ? null : r.data));
  // Para qual equipamento (5008), à parte, só nos tipos de equipamento.
  const doEquipamento =
    novo || tipo.data?.owner_kind !== "equipamento"
      ? null
      : await supabase
          .from("doc_types")
          .select("equipment_kinds")
          .eq("id", id)
          .maybeSingle<{ equipment_kinds: string[] | null }>()
          .then((r) => (r.error ? null : r.data));
  if (!novo && !tipo.data) notFound();
  if (novo && !poderes.configurar) redirect("/documentos/tipos");

  const todas = (cats.data ?? []) as { id: string; parent_id: string | null; name: string; position: number; active: boolean }[];
  const nomeDe = new Map(todas.map((c) => [c.id, c.name]));
  const categorias = todas
    .filter((c) => c.active)
    .map((c) => ({ id: c.id, nome: c.parent_id ? `${nomeDe.get(c.parent_id)} › ${c.name}` : c.name }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const inicial: TipoParaSalvar = tipo.data ?? {
    code: "",
    name: "",
    category_id: categorias[0]?.id ?? "",
    family: "comprovante",
    owner_kind: "unidade",
    validity_kind: "opcional",
    validity_days: null,
    validity_note: null,
    alert_days: [90, 60, 30],
    criticality: 3,
    requires_file: true,
    secrecy: "equipe",
    legal_basis: null,
    how_to: null,
    certainty: null,
    requires_characteristic: null,
    active: true,
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Tipos de documento"
        icone={Settings2}
        titulo={novo ? "Novo tipo" : `${inicial.name}`}
        descricao={
          novo
            ? "O tipo novo aparece no checklist de todas as unidades em que se aplica, no mesmo instante."
            : tipo.data?.is_proposal
              ? "Proposta da pesquisa, ainda não validada. Revise e salve para validar."
              : `Atualizado em ${formatBrDateTime(tipo.data?.updated_at ?? "")}.`
        }
        voltar={{ href: "/documentos/tipos", rotulo: "Tipos de documento" }}
      />

      <Card>
        <CardContent className="pt-5">
          <TipoForm
            id={novo ? null : id}
            inicial={inicial}
            categorias={categorias}
            caracteristicas={(caracs.data ?? []) as { key: string; label: string }[]}
            podeEditar={poderes.configurar}
          />
        </CardContent>
      </Card>

      {!novo && fiscaliza && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quem fiscaliza</CardTitle>
          </CardHeader>
          <CardContent>
            <QuemFiscaliza typeId={id} inicial={fiscaliza} podeEditar={poderes.configurar} />
          </CardContent>
        </Card>
      )}

      {!novo && publico && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vale para quem</CardTitle>
          </CardHeader>
          <CardContent>
            <ValeParaQuem
              typeId={id}
              categorias={publico.person_categories ?? []}
              vinculos={publico.person_contracts ?? []}
              soQuandoInformado={publico.on_demand}
              podeEditar={poderes.configurar}
            />
          </CardContent>
        </Card>
      )}

      {!novo && doEquipamento && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vale para qual equipamento</CardTitle>
          </CardHeader>
          <CardContent>
            <ValeParaQualEquipamento typeId={id} inicial={doEquipamento.equipment_kinds ?? []} podeEditar={poderes.configurar} />
          </CardContent>
        </Card>
      )}

      {!novo && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Onde vale e por quanto tempo</CardTitle>
          </CardHeader>
          <CardContent>
            <Regras
              typeId={id}
              regras={regras.data ?? []}
              unidades={unidades.unidades.map((u) => ({ id: u.id, name: u.name }))}
              podeEditar={poderes.configurar}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
