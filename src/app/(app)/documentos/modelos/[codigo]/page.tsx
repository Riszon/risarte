import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FileSignature } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { formatAnyDateBr } from "@/lib/dates";
import { canSeeModels } from "@/lib/documentos/access";
import { listaDeModelos, quemAssinouAAnterior, versoesDoModelo } from "@/lib/documentos/dados";
import {
  PUBLICO_ROTULO,
  SITUACAO_DA_VERSAO_ROTULO,
  preVisualizar,
  type CampoDoEnvio,
  type VersaoDoModelo,
} from "@/lib/documentos/modelos";
import type { TemplateBody } from "@/lib/signatures/types";
import { DecisaoDaVersao, EditorDoRascunho, RegrasDoModelo } from "../editor";

export const metadata: Metadata = { title: "Modelo de contrato" };
export const dynamic = "force-dynamic";

const CORPO_VAZIO: TemplateBody = { preamble: "", sections: [{ title: "", body: "" }], closing: "" };

/** O texto, como vai sair no contrato (com os campos ou com o exemplo). */
function Texto({ body }: { body: TemplateBody }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {body.preamble && <p className="whitespace-pre-wrap">{body.preamble}</p>}
      {body.sections.map((s, i) => (
        <div key={i} className="space-y-1">
          <p className="font-semibold">
            Cláusula {i + 1}ª{s.title ? ` — ${s.title}` : ""}
          </p>
          <p className="whitespace-pre-wrap">{s.body}</p>
        </div>
      ))}
      {body.closing && <p className="whitespace-pre-wrap">{body.closing}</p>}
    </div>
  );
}

function quem(nome: string | null, quando: string | null): string {
  if (!quando) return "";
  return `${formatAnyDateBr(quando)}${nome ? ` por ${nome}` : ""}`;
}

function CamposDoEnvio({ campos }: { campos: CampoDoEnvio[] }) {
  if (!campos.length) return <p className="text-xs text-muted-foreground">Sem campos do envio.</p>;
  return (
    <p className="text-xs text-muted-foreground">
      Campos do envio: {campos.map((c) => c.label).join(", ")}.
    </p>
  );
}

function LinhaDoHistorico({ v }: { v: VersaoDoModelo }) {
  return (
    <li className="space-y-1 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">Versão {v.version_no}</span>
        <Badge variant={v.status === "publicada" ? "default" : "outline"} className="text-[10px]">
          {SITUACAO_DA_VERSAO_ROTULO[v.status]}
        </Badge>
        {v.requires_resign && (
          <Badge className="bg-amber-100 text-[10px] text-amber-900 dark:bg-amber-950 dark:text-amber-100">exige nova assinatura</Badge>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {[
          v.created_at && `Criada em ${quem(v.created_by_name, v.created_at)}`,
          v.updated_by_name && v.updated_at && `editada em ${quem(v.updated_by_name, v.updated_at)}`,
          v.submitted_at && `mandada para aprovação em ${quem(v.submitted_by_name, v.submitted_at)}`,
          v.approved_at && `publicada em ${quem(v.approved_by_name, v.approved_at)}`,
          v.superseded_at && `substituída em ${formatAnyDateBr(v.superseded_at)}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {v.change_note && <p className="text-xs">O que mudou: {v.change_note}</p>}
      {v.return_note && <p className="text-xs text-amber-800 dark:text-amber-300">Orientação de quem devolveu: {v.return_note}</p>}
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-primary">Ver o texto desta versão</summary>
        <div className="mt-2 rounded-md border bg-muted/30 p-3">
          <Texto body={v.body} />
          <div className="mt-2">
            <CamposDoEnvio campos={v.send_fields} />
          </div>
        </div>
      </details>
    </li>
  );
}

/**
 * UM MODELO DE CONTRATO (DOC6b1, 5010): a versão publicada, o rascunho em
 * andamento, a aprovação (quem escreveu não aprova) e o histórico.
 */
export default async function ModeloDeContratoPage(props: PageProps<"/documentos/modelos/[codigo]">) {
  const session = await getSessionContext();
  if (!canSeeModels(session)) redirect("/documentos");
  const { codigo } = await props.params;
  const [lista, versoes] = await Promise.all([listaDeModelos(), versoesDoModelo(codigo)]);
  if (lista.semMigracao || lista.recusado) redirect("/documentos/modelos");
  const modelo = lista.dados.find((m) => m.code === codigo);
  if (!modelo) notFound();
  // K12 (5011): quem assinou uma versão anterior e precisa assinar a nova.
  const anteriores = await quemAssinouAAnterior(modelo.template_id);

  const publicada = versoes.dados.find((v) => v.status === "publicada") ?? null;
  const aberta = versoes.dados.find((v) => v.status === "rascunho" || v.status === "aguardando_aprovacao") ?? null;
  const proxima = (versoes.dados[0]?.version_no ?? 0) + 1;
  const base = aberta ?? publicada;

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu={`Modelos de contrato${modelo.type_code ? ` · ${modelo.type_code}` : ""}`}
        icone={FileSignature}
        titulo={modelo.name}
        descricao={`Assinado pelo ${PUBLICO_ROTULO[modelo.audience]}. Só a versão publicada vai para assinatura; quem escreveu uma versão não a aprova.`}
        voltar={{ href: "/documentos/modelos", rotulo: "Modelos de contrato" }}
      />

      {versoes.erro && <p className="text-sm text-destructive">Não foi possível ler as versões. Tente de novo em instantes.</p>}

      <Card>
        <CardContent className="space-y-1 p-4 text-sm">
          <p>
            {publicada ? (
              <>
                <strong>Versão {publicada.version_no} publicada</strong> em {quem(publicada.approved_by_name, publicada.approved_at)}.
              </>
            ) : (
              <strong>Ainda sem versão publicada: este modelo não vai para assinatura.</strong>
            )}
          </p>
          {aberta && (
            <p className="text-muted-foreground">
              Versão {aberta.version_no}: {SITUACAO_DA_VERSAO_ROTULO[aberta.status].toLowerCase()}
              {aberta.status === "aguardando_aprovacao" && aberta.submitted_at
                ? ` desde ${quem(aberta.submitted_by_name, aberta.submitted_at)}`
                : ""}
              .
            </p>
          )}
          {aberta?.return_note && aberta.status === "rascunho" && (
            <p className="text-amber-800 dark:text-amber-300">Devolvida com a orientação: {aberta.return_note}</p>
          )}
        </CardContent>
      </Card>

      {anteriores.dados.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quem assinou a versão anterior ({anteriores.dados.length})</CardTitle>
            <p className="text-xs text-muted-foreground">
              A versão publicada exige nova assinatura. O contrato assinado continua valendo no histórico até o novo ser assinado; o sistema não envia
              sozinho: cada um sai pelo botão &quot;Enviar a versão&quot; na ficha.
            </p>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {anteriores.dados.map((a) => (
                <li key={a.document_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <Link
                      href={a.franchise_code ? `/documentos/franquia/${a.franchise_code}` : "/documentos/franquia/parceiros"}
                      className="text-primary hover:underline"
                    >
                      {a.who}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {" "}
                      · {a.document_code} · assinou a versão {a.signed_model_no}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {a.open_package_number ? `${a.open_package_number} aguardando assinatura` : `falta enviar a versão ${a.published_no}`}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {aberta?.status === "aguardando_aprovacao" && modelo.can_approve && (
        <DecisaoDaVersao versionId={aberta.id} versao={aberta.version_no} temPublicada={Boolean(publicada)} souAutor={aberta.i_am_author} />
      )}

      {modelo.can_write && (
        <EditorDoRascunho
          key={aberta?.id ?? `nova-${proxima}`}
          templateId={modelo.template_id}
          publico={modelo.audience}
          inicial={base?.body ?? CORPO_VAZIO}
          camposIniciais={base?.send_fields ?? []}
          notaInicial={aberta?.change_note ?? ""}
          aberto={aberta ? { id: aberta.id, versao: aberta.version_no, status: aberta.status as "rascunho" | "aguardando_aprovacao" } : null}
          proximaVersao={proxima}
        />
      )}

      {base && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Como sai no contrato {aberta ? `(versão ${aberta.version_no})` : `(versão ${base.version_no})`}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Com um exemplo no lugar de cada campo. Os campos do envio aparecem entre colchetes; quem envia preenche.
            </p>
          </CardHeader>
          <CardContent>
            <Texto body={preVisualizar(base.body, base.send_fields)} />
          </CardContent>
        </Card>
      )}

      {modelo.can_write && (
        <RegrasDoModelo
          templateId={modelo.template_id}
          autenticacao={modelo.auth_level}
          testemunhas={modelo.witness_count}
          quemAssina={modelo.risarte_signer_mode}
          papel={modelo.risarte_signer_role}
          ativo={modelo.is_active}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico das versões ({versoes.dados.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y">
            {versoes.dados.map((v) => (
              <LinhaDoHistorico key={v.id} v={v} />
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
