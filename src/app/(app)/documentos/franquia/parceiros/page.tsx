import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { formatIsoDateBr } from "@/lib/dates";
import { canManageFranchise } from "@/lib/documentos/access";
import { contratosDeParceria, unidadesVisiveis } from "@/lib/documentos/dados";
import { situacaoDoEnvio } from "@/lib/documentos/envio-da-franquia";
import { SITUACAO_DO_CONTRATO_ROTULO, situacaoDoContrato, textoDaVigencia } from "@/lib/documentos/franquia";
import { createClient } from "@/lib/supabase/server";
import { EnviarParaAssinar, EnvioEmAndamento } from "../enviar-para-assinar";
import { NovoContratoDeParceria } from "./novo";

export const metadata: Metadata = { title: "Parceiros" };
export const dynamic = "force-dynamic";

/**
 * OS CONTRATOS DE PARCERIA, UM POR PARCEIRO (DOC6b2, 5011, K10). Cada
 * parceiro é um fornecedor do cadastro, com o seu contrato e a sua vigência.
 * O contrato antigo (um só por unidade) continua no checklist como estava.
 */
export default async function ParceirosPage() {
  const session = await getSessionContext();
  if (!canManageFranchise(session)) redirect("/documentos");

  const supabase = await createClient();
  const [lista, { unidades }, fornecedoresR] = await Promise.all([
    contratosDeParceria(),
    unidadesVisiveis(),
    supabase.from("suppliers").select("id, name, legal_name").eq("active", true).order("name").returns<{ id: string; name: string; legal_name: string | null }[]>(),
  ]);
  const franqueadoras = unidades.filter((u) => u.type === "franchisor").map((u) => ({ id: u.id, name: u.name }));
  // O mesmo fornecedor pode estar cadastrado em mais de uma unidade: um nome por fornecedor.
  const fornecedores = (fornecedoresR.data ?? []).map((f) => ({ id: f.id, name: f.legal_name?.trim() || f.name }));

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Franquia"
        icone={Building2}
        titulo="Parceiros"
        descricao="Um contrato de parceria (FRA-12) por parceiro, cada um com a sua vigência. Assinado pela ZapSign, o contrato entra sozinho aqui."
        voltar={{ href: "/documentos/franquia", rotulo: "Franquia" }}
      >
        {!lista.semMigracao && franqueadoras.length > 0 && <NovoContratoDeParceria franqueadoras={franqueadoras} fornecedores={fornecedores} />}
      </CabecalhoDeModulo>

      {lista.semMigracao ? (
        <p className="text-sm text-muted-foreground">Os contratos por parceiro ainda não estão disponíveis neste ambiente.</p>
      ) : lista.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler os contratos de parceria. Tente de novo em instantes.</p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contratos ({lista.dados.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {lista.dados.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum contrato de parceria ainda. Use Novo contrato de parceria.</p>
            ) : (
              <ul className="divide-y text-sm">
                {lista.dados.map((c) => {
                  const aguardando = c.open_package_id && c.open_package_number ? c : null;
                  return (
                    <li key={c.document_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="font-medium">
                          <Link href={`/documentos/${c.document_code}`} className="text-primary hover:underline">
                            {c.supplier_name}
                          </Link>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{c.document_code}</span> · {c.clinic_name}
                          {c.version_no ? ` · versão ${c.version_no}` : " · ainda sem contrato assinado"}
                          {c.version_no && (c.starts_on || c.ends_on) ? ` · ${textoDaVigencia({ starts_on: c.starts_on, ends_on: c.ends_on, auto_renew: c.auto_renew }, formatIsoDateBr)}` : ""}
                        </p>
                        {c.resign_no && (
                          <p className="text-xs text-amber-800 dark:text-amber-300">
                            O modelo mudou: a versão {c.resign_no} exige nova assinatura. O contrato assinado continua valendo até o novo ser assinado.
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                          {SITUACAO_DO_CONTRATO_ROTULO[situacaoDoContrato(c.situacao)]}
                        </span>
                        {aguardando && (
                          <EnvioEmAndamento
                            packageId={aguardando.open_package_id!}
                            numero={aguardando.open_package_number!}
                            situacao={situacaoDoEnvio(aguardando.open_package_status) ?? ""}
                            codigo={null}
                          />
                        )}
                        {c.can_manage && !aguardando && (
                          <EnviarParaAssinar
                            alvo={{ tipo: "parceiro", supplierId: c.supplier_id, clinicId: c.clinic_id }}
                            codigo={null}
                            rotulo={c.resign_no ? `Enviar a versão ${c.resign_no}` : c.version_no ? "Enviar um novo" : "Enviar para assinar"}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
