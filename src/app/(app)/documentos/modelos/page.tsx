import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSignature } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { formatAnyDateBr } from "@/lib/dates";
import { canSeeModels } from "@/lib/documentos/access";
import { listaDeModelos } from "@/lib/documentos/dados";
import { PUBLICO_ROTULO, SITUACAO_DA_VERSAO_ROTULO } from "@/lib/documentos/modelos";
import { AUTH_LEVEL_LABEL, representanteLabel } from "@/lib/signatures/modelos-ui";
import type { UserRole } from "@/lib/roles";

export const metadata: Metadata = { title: "Modelos de contrato" };
export const dynamic = "force-dynamic";

/**
 * MODELOS DE CONTRATO (DOC6b1, 5010): os textos da franquia e da parceria,
 * com versão, revisão e aprovação. O banco decide quem vê
 * (`doc_models_list`: quem escreve, quem aprova e quem gere a franquia).
 */
export default async function ModelosDeContratoPage() {
  const session = await getSessionContext();
  if (!canSeeModels(session)) redirect("/documentos");
  const lista = await listaDeModelos();

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={FileSignature}
        titulo="Modelos de contrato"
        descricao="O texto de cada documento da franquia e da parceria, com versões. Só a versão publicada vai para assinatura; quem escreveu uma versão não a aprova."
        voltar={{ href: "/documentos/franquia", rotulo: "Franquia" }}
      />

      {lista.semMigracao ? (
        <p className="text-sm text-muted-foreground">Os modelos de contrato ainda não estão disponíveis neste ambiente.</p>
      ) : lista.recusado ? (
        <p className="text-sm text-muted-foreground">Você não tem acesso aos modelos de contrato.</p>
      ) : lista.erro ? (
        <p className="text-sm text-destructive">Não foi possível ler os modelos. Tente de novo em instantes.</p>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y">
              {lista.dados.map((m) => (
                <li key={m.template_id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      <Link href={`/documentos/modelos/${m.code}`} className="text-primary hover:underline">
                        {m.name}
                      </Link>
                      {m.type_code && <span className="font-mono text-xs text-muted-foreground">{m.type_code}</span>}
                      <Badge variant="outline" className="text-[10px]">
                        {PUBLICO_ROTULO[m.audience]}
                      </Badge>
                      {!m.is_active && (
                        <Badge variant="secondary" className="text-[10px]">
                          inativo
                        </Badge>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {m.published_no
                        ? `Versão ${m.published_no} publicada${m.published_at ? ` em ${formatAnyDateBr(m.published_at)}` : ""}`
                        : "Ainda sem versão publicada: não vai para assinatura"}
                      {" · "}
                      {AUTH_LEVEL_LABEL[m.auth_level]} · {m.witness_count} testemunha{m.witness_count === 1 ? "" : "s"} · pela Risarte:{" "}
                      {representanteLabel(m.risarte_signer_mode, m.risarte_signer_role as UserRole | null)}
                    </p>
                  </div>
                  {m.open_status && (
                    <Badge
                      className={
                        m.open_status === "aguardando_aprovacao"
                          ? "bg-amber-100 text-[10px] text-amber-900 dark:bg-amber-950 dark:text-amber-100"
                          : "bg-sky-100 text-[10px] text-sky-900 dark:bg-sky-950 dark:text-sky-100"
                      }
                    >
                      Versão {m.open_no}: {SITUACAO_DA_VERSAO_ROTULO[m.open_status].toLowerCase()}
                    </Badge>
                  )}
                </li>
              ))}
              {lista.dados.length === 0 && <li className="p-3 text-sm text-muted-foreground">Nenhum modelo cadastrado.</li>}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
