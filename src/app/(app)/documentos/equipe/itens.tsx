import Link from "next/link";
import { formatIsoDateBr } from "@/lib/dates";
import type { ItemDaPessoa } from "@/lib/documentos/pessoas";
import { PESO_ROTULO, SITUACAO_ROTULO, SITUACAO_TOM, SIGILO_ROTULO, type Sigilo } from "@/lib/documentos/regras";
import { AbrirArquivo } from "../abrir-arquivo";
import { ConferirVersao } from "../conferencia";
import { EnviarDocumento } from "../enviar-documento";
import { LigarDocumento } from "./ligar";

/**
 * OS DOCUMENTOS DE UMA PESSOA (DOC5a). A lista vem do banco
 * (`doc_person_items`, 5007): só o que quem abre pode ver, com o que pode
 * fazer em cada um. Serve à tela Equipe e a "Meus documentos".
 */
export function DocumentosDaPessoa({
  staffId,
  homeClinicId,
  itens,
  hoje,
  propria,
  comLinkDoDocumento,
}: {
  staffId: string;
  homeClinicId: string;
  itens: ItemDaPessoa[];
  hoje: string;
  /** A própria pessoa: o que ela envia espera a conferência. */
  propria: boolean;
  /** Quem vê o módulo abre a ficha do documento (histórico de versões). */
  comLinkDoDocumento: boolean;
}) {
  const pedidos = itens.filter((i) => i.required);
  const oferecidos = itens.filter((i) => !i.required);

  if (itens.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum documento pedido desta pessoa, entre os que você pode ver.</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y">
        {pedidos.map((i) => (
          <li key={i.type_id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {i.situacao && (
                  <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_TOM[i.situacao]}`}>
                    {SITUACAO_ROTULO[i.situacao]}
                  </span>
                )}
                <span className="font-medium">{i.type_name}</span>
                {i.criticality === 5 && (
                  <span className="rounded bg-red-50 px-1.5 text-xs text-red-800 dark:bg-red-500/10 dark:text-red-300">{PESO_ROTULO[5]}</span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                <span className="font-mono">{i.type_code}</span>
                {` · sigilo: ${SIGILO_ROTULO[i.secrecy as Sigilo] ?? i.secrecy}`}
                {i.document_code &&
                  (comLinkDoDocumento ? (
                    <>
                      {" · "}
                      <Link href={`/documentos/${i.document_code}`} className="font-mono text-primary hover:underline">
                        {i.document_code}
                      </Link>
                    </>
                  ) : (
                    <span className="font-mono">{` · ${i.document_code}`}</span>
                  ))}
                {i.version_no ? ` · versão ${i.version_no}` : ""}
                {i.number ? ` · nº ${i.number}` : ""}
                {i.valid_until ? ` · vale até ${formatIsoDateBr(i.valid_until)}` : i.version_no ? " · sem vencimento" : ""}
                {i.days_left != null && i.days_left >= 0 && i.situacao === "a_vencer"
                  ? ` · faltam ${i.days_left} dia${i.days_left === 1 ? "" : "s"}`
                  : ""}
              </p>
              {i.review_state === "em_conferencia" && (
                <p className="mt-0.5 text-xs text-sky-800 dark:text-sky-300">
                  Versão enviada esperando a conferência{i.version_no ? `; até lá vale a versão ${i.version_no}` : ""}.
                </p>
              )}
              {i.review_state === "devolvida" && (
                <p className="mt-0.5 text-xs text-orange-800 dark:text-orange-300">Versão devolvida: {i.review_note}</p>
              )}
              {i.situacao === "pendente" && i.how_to && <p className="mt-0.5 text-xs text-muted-foreground">Como conseguir: {i.how_to}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {i.version_id && i.has_file && <AbrirArquivo versionId={i.version_id} />}
              {i.review_state === "em_conferencia" && i.review_version_id && i.review_has_file && (
                <AbrirArquivo versionId={i.review_version_id} rotulo="Abrir o enviado" />
              )}
              {i.can_review && i.review_version_id && <ConferirVersao versionId={i.review_version_id} />}
              {i.can_send && (
                <EnviarDocumento
                  clinicId={homeClinicId}
                  staffId={staffId}
                  typeId={i.type_id}
                  nomeDoTipo={i.type_name}
                  validade={i.validity_kind}
                  dias={i.validity_days}
                  exigeArquivo={i.requires_file}
                  hoje={hoje}
                  versaoAtual={i.version_no}
                  conferencia={i.criticality === 5 || propria}
                  quemConfere={i.criticality === 5 ? "da franqueadora" : "de quem cuida dos documentos da equipe"}
                  compacto
                />
              )}
              {i.on_demand && !propria && i.can_send && <LigarDocumento staffId={staffId} typeId={i.type_id} ligado nome={i.type_name} />}
            </div>
          </li>
        ))}
      </ul>

      {oferecidos.length > 0 && (
        <div className="rounded-lg border px-3 py-2.5 text-sm">
          <p className="font-medium">Só quando a pessoa tem</p>
          <p className="text-xs text-muted-foreground">
            Estes documentos não são de todo mundo. Ligue o que esta pessoa tem; a partir daí o sistema passa a pedir e a controlar a validade.
          </p>
          <ul className="mt-2 divide-y">
            {oferecidos.map((i) => (
              <li key={i.type_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {i.type_name} <span className="font-mono text-xs text-muted-foreground">{i.type_code}</span>
                </span>
                <LigarDocumento staffId={staffId} typeId={i.type_id} ligado={false} nome={i.type_name} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
