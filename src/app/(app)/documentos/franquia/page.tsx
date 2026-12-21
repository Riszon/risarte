import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, ClipboardList, FileSignature, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canManageFranchise, canSeeModels } from "@/lib/documentos/access";
import { configuracaoDePessoas, listaDeFranqueados, unidadesVisiveis } from "@/lib/documentos/dados";
import { ENCERRAMENTO_ROTULO, ETAPA_DO_FRANQUEADO_ROTULO, textoDaImplantacaoDaFranquia } from "@/lib/documentos/franquia";
import { TOM_DA_ETAPA } from "./tons";
import { CadastroDeFranqueado } from "./formulario";

export const metadata: Metadata = { title: "Franquia" };
export const dynamic = "force-dynamic";


/**
 * FRANQUEADOS (DOC6a, 5009): o processo `FQ-` de cada candidato e franqueado,
 * da entrega da COF à inauguração. O banco decide quem vê
 * (`doc_franchise_list`: quem gere a franquia, e o franqueado da unidade).
 */
export default async function FranquiaPage() {
  const session = await getSessionContext();
  if (!canManageFranchise(session)) redirect("/documentos");

  const [lista, { unidades }, cfg] = await Promise.all([listaDeFranqueados(), unidadesVisiveis(), configuracaoDePessoas()]);
  const franqueadoras = unidades.filter((u) => u.type === "franchisor").map((u) => ({ id: u.id, name: u.name }));
  const franqueados = lista.dados;
  const abertos = franqueados.filter((f) => f.stage !== "encerrado");
  const encerrados = franqueados.filter((f) => f.stage === "encerrado");

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={Handshake}
        titulo="Franquia"
        descricao="Cada candidato e franqueado, da entrega da COF à inauguração. O sistema não aceita assinar ou receber antes de 10 dias da entrega da COF."
        voltar={{ href: "/documentos", rotulo: "Checklist" }}
      >
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/franquia/implantacao" />}>
            <ClipboardList className="size-4" /> Implantação
          </Button>
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/franquia/parceiros" />}>
            <Building2 className="size-4" /> Parceiros
          </Button>
          {canSeeModels(session) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/modelos" />}>
              <FileSignature className="size-4" /> Modelos de contrato
            </Button>
          )}
          {franqueadoras.length > 0 && <CadastroDeFranqueado franqueadoras={franqueadoras} />}
        </div>
      </CabecalhoDeModulo>

      {lista.semMigracao ? (
        <p className="text-sm text-muted-foreground">A franquia ainda não está disponível neste ambiente.</p>
      ) : lista.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler os franqueados. Tente de novo em instantes.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {textoDaImplantacaoDaFranquia(
              cfg.dados && "franchise_counting" in cfg.dados
                ? { franchise_count_from: cfg.dados.franchise_count_from ?? null, franchise_counting: cfg.dados.franchise_counting ?? false }
                : null,
              formatIsoDateBr,
            )}
          </p>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Em andamento ({abertos.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {abertos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum franqueado em andamento. Use Novo franqueado.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {abertos.map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <Link href={`/documentos/franquia/${f.code}`} className="font-medium text-primary hover:underline">
                          {f.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{f.code}</span>
                          {f.clinic_name ? ` · ${f.clinic_name}` : f.intended_city ? ` · pretende ${f.intended_city}` : ""}
                          {f.legacy ? " · anterior ao sistema" : ""}
                          {f.cof_delivered_on ? ` · COF entregue em ${formatIsoDateBr(f.cof_delivered_on)}` : ""}
                          {f.earliest_signing_on && !f.contract_signed_on
                            ? ` · pode assinar a partir de ${formatIsoDateBr(f.earliest_signing_on)}`
                            : ""}
                        </p>
                        {f.cof_outdated && (
                          <p className="text-xs text-amber-800 dark:text-amber-300">
                            A COF mudou de versão depois da entrega: o candidato recebeu a versão antiga.
                          </p>
                        )}
                      </div>
                      <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${TOM_DA_ETAPA[f.stage]}`}>
                        {ETAPA_DO_FRANQUEADO_ROTULO[f.stage]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {encerrados.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Encerrados ({encerrados.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {encerrados.map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <Link href={`/documentos/franquia/${f.code}`} className="text-primary hover:underline">
                        {f.name}
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        <span className="font-mono">{f.code}</span>
                        {f.closed_kind ? ` · ${ENCERRAMENTO_ROTULO[f.closed_kind]}` : ""}
                        {f.closed_on ? ` em ${formatIsoDateBr(f.closed_on)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
