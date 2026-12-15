import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ListChecks } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { canViewDocumentos } from "@/lib/documentos/access";
import { escolherUnidade, poderesNaUnidade, unidadesVisiveis } from "@/lib/documentos/dados";
import { createClient } from "@/lib/supabase/server";
import { Respostas } from "./respostas";

export const metadata: Metadata = { title: "Características da unidade" };
export const dynamic = "force-dynamic";

/**
 * A FICHA DE CARACTERÍSTICAS DA UNIDADE (DOC1). Estado e cidade vêm do
 * cadastro da unidade; o resto a unidade responde. Pergunta sem resposta
 * mantém o documento exigido (D3): sumir da lista por falta de resposta seria
 * o jeito mais fácil de subir a nota.
 */
export default async function CaracteristicasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) redirect("/");
  const sp = await searchParams;
  const { unidades } = await unidadesVisiveis();
  const unidade = escolherUnidade(unidades, sp.unidade, session.activeClinic?.id);
  if (!unidade) redirect("/documentos");

  const supabase = await createClient();
  const [perguntas, respostas, poderes] = await Promise.all([
    supabase.from("doc_characteristics").select("key, label, help, position").eq("active", true).order("position"),
    supabase.from("doc_clinic_characteristics").select("key, value").eq("clinic_id", unidade.id),
    poderesNaUnidade(unidade.id),
  ]);
  const valor = new Map((respostas.data ?? []).map((r) => [r.key as string, r.value as boolean | null]));

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={ListChecks}
        titulo={`Características — ${unidade.name}`}
        descricao={'As respostas montam o checklist: responder "não" tira os documentos que dependem daquilo. Sem resposta, o documento continua exigido.'}
        voltar={{ href: `/documentos?unidade=${unidade.id}`, rotulo: "Documentos" }}
      />

      {unidades.length > 1 && (
        <FilterForm className="flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Unidade</span>
            <select name="unidade" defaultValue={unidade.id} className="max-w-72 rounded-md border bg-background px-2 py-1.5">
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        </FilterForm>
      )}

      <Card>
        <CardContent className="space-y-2 pt-4 text-sm">
          <p>
            <span className="text-muted-foreground">Estado:</span> {unidade.state || "não cadastrado"} ·{" "}
            <span className="text-muted-foreground">Cidade:</span> {unidade.city || "não cadastrada"}
          </p>
          <p className="text-xs text-muted-foreground">
            Vêm do cadastro da unidade e decidem as regras por estado e município (por exemplo, a validade da licença sanitária de Londrina).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-2">
          {perguntas.error ? (
            <p className="py-4 text-sm text-destructive">Não foi possível ler as perguntas. Tente de novo em instantes.</p>
          ) : (
            <Respostas
              clinicId={unidade.id}
              podeEditar={poderes.caracteristicas}
              perguntas={(perguntas.data ?? []).map((p) => ({
                key: p.key as string,
                label: p.label as string,
                help: (p.help as string | null) ?? null,
                value: valor.has(p.key as string) ? valor.get(p.key as string) ?? null : null,
              }))}
            />
          )}
          {!poderes.caracteristicas && (
            <p className="pb-3 text-xs text-muted-foreground">Você pode consultar, mas não responder, nesta unidade.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
