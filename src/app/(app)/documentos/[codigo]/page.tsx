import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr, todayInBrazil } from "@/lib/dates";
import { canViewDocumentos } from "@/lib/documentos/access";
import { checklist } from "@/lib/documentos/dados";
import { CERTEZA_ROTULO, PESO_ROTULO, SITUACAO_ROTULO, SITUACAO_TOM, SIGILO_ROTULO, type Sigilo } from "@/lib/documentos/regras";
import { createClient } from "@/lib/supabase/server";
import { AbrirArquivo } from "../abrir-arquivo";
import { EnviarDocumento } from "../enviar-documento";

export const metadata: Metadata = { title: "Documento" };
export const dynamic = "force-dynamic";

const EVENTO: Record<string, string> = {
  criado: "Documento criado",
  versao_enviada: "Versão enviada",
  dispensa_pedida: "\"Não se aplica\" pedido",
  dispensa_aprovada: "\"Não se aplica\" aprovado",
  dispensa_recusada: "\"Não se aplica\" recusado",
  dispensa_revogada: "Voltou a ser exigido",
};

type Doc = {
  id: string;
  code: string;
  clinic_id: string;
  type_id: string;
  created_at: string;
  clinics: { name: string } | null;
  doc_types: {
    code: string;
    name: string;
    secrecy: Sigilo;
    criticality: 1 | 3 | 5;
    legal_basis: string | null;
    how_to: string | null;
    validity_note: string | null;
    certainty: "T" | "P" | "A" | "V" | null;
    requires_file: boolean;
  } | null;
};

type Versao = {
  id: string;
  version_no: number;
  file_path: string | null;
  file_name: string | null;
  body_text: string | null;
  issued_on: string | null;
  valid_until: string | null;
  valid_until_source: string | null;
  number: string | null;
  issuer: string | null;
  change_note: string | null;
  created_at: string;
  created_by: string | null;
};

type Evento = { id: string; kind: string; note: string | null; actor: string | null; at: string };

/** A FICHA DO DOCUMENTO, aberta pelo código que nunca some (`DOC-000123`). */
export default async function FichaDoDocumento({ params }: { params: Promise<{ codigo: string }> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) redirect("/");
  const { codigo } = await params;
  if (!/^DOC-\d{6,}$/.test(codigo)) notFound();

  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("doc_documents")
    .select(
      "id, code, clinic_id, type_id, created_at, clinics ( name ), doc_types ( code, name, secrecy, criticality, legal_basis, how_to, validity_note, certainty, requires_file )",
    )
    .eq("code", codigo)
    .maybeSingle<Doc>();
  // Sem permissão a regra do banco esconde a linha: a resposta é a mesma de
  // "não existe" (não revela que o documento existe).
  if (!doc || !doc.doc_types) notFound();

  const [versoes, eventos, lista] = await Promise.all([
    supabase
      .from("doc_versions")
      .select("id, version_no, file_path, file_name, body_text, issued_on, valid_until, valid_until_source, number, issuer, change_note, created_at, created_by")
      .eq("document_id", doc.id)
      .order("version_no", { ascending: false })
      .returns<Versao[]>(),
    supabase
      .from("doc_events")
      .select("id, kind, note, actor, at")
      .eq("clinic_id", doc.clinic_id)
      .eq("type_id", doc.type_id)
      .order("at", { ascending: false })
      .limit(200)
      .returns<Evento[]>(),
    checklist(doc.clinic_id),
  ]);

  const pessoas = [...new Set([...(versoes.data ?? []).map((v) => v.created_by), ...(eventos.data ?? []).map((e) => e.actor)].filter(Boolean))] as string[];
  const { data: perfis } = pessoas.length
    ? await supabase.from("profiles").select("id, full_name").in("id", pessoas)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nome = new Map((perfis ?? []).map((p) => [p.id, p.full_name ?? "—"]));

  const item = lista.itens.find((i) => i.type_id === doc.type_id);
  const t = doc.doc_types;

  await logAudit({ action: "view", entityType: "doc_document", entityId: doc.id, clinicId: doc.clinic_id });

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu={`${doc.code} · ${doc.clinics?.name ?? ""}`}
        icone={FileText}
        titulo={t.name}
        descricao={`Tipo ${t.code}. Toda versão enviada fica guardada; nenhuma se apaga.`}
        voltar={{ href: `/documentos?unidade=${doc.clinic_id}`, rotulo: "Documentos" }}
      >
        {item?.can_send && item.situacao !== "nao_se_aplica" && (
          <EnviarDocumento
            clinicId={doc.clinic_id}
            typeId={doc.type_id}
            nomeDoTipo={t.name}
            validade={item.validity_kind}
            dias={item.validity_days}
            exigeArquivo={t.requires_file}
            hoje={todayInBrazil()}
            versaoAtual={item.version_no}
            noCabecalho
          />
        )}
      </CabecalhoDeModulo>

      <div className="grid gap-5 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Versões</CardTitle>
          </CardHeader>
          <CardContent>
            {(versoes.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma versão enviada ainda.</p>
            ) : (
              <ul className="divide-y text-sm">
                {(versoes.data ?? []).map((v, idx) => (
                  <li key={v.id} className="space-y-1 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        Versão {v.version_no}
                        {idx === 0 ? (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 text-xs text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">atual</span>
                        ) : (
                          <span className="ml-2 text-xs text-muted-foreground">substituída</span>
                        )}
                      </p>
                      {v.file_path && <AbrirArquivo versionId={v.id} />}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Enviada por {v.created_by ? nome.get(v.created_by) ?? "—" : "—"} em {formatBrDateTime(v.created_at)}
                    </p>
                    <p className="text-xs">
                      {v.issued_on ? `Emissão ${formatIsoDateBr(v.issued_on)}` : "Sem data de emissão"}
                      {" · "}
                      {v.valid_until
                        ? `vale até ${formatIsoDateBr(v.valid_until)}${v.valid_until_source === "calculada" ? " (calculado)" : ""}`
                        : "sem vencimento"}
                      {v.number && ` · nº ${v.number}`}
                      {v.issuer && ` · ${v.issuer}`}
                    </p>
                    {v.change_note && <p className="text-xs text-muted-foreground">O que mudou: {v.change_note}</p>}
                    {v.body_text && <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-2 text-sm">{v.body_text}</p>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Situação</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {item ? (
                <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_TOM[item.situacao]}`}>
                  {SITUACAO_ROTULO[item.situacao]}
                </span>
              ) : (
                <p className="text-muted-foreground">Fora do checklist desta unidade.</p>
              )}
              <p>Peso: {PESO_ROTULO[t.criticality]}</p>
              <p>Quem vê: {SIGILO_ROTULO[t.secrecy]}</p>
              {t.validity_note && <p className="text-muted-foreground">Validade de referência: {t.validity_note}</p>}
              {t.legal_basis && <p className="text-muted-foreground">Base: {t.legal_basis}</p>}
              {t.certainty && <p className="text-xs text-muted-foreground">Pesquisa: {CERTEZA_ROTULO[t.certainty]}</p>}
              {t.how_to && (
                <div className="rounded-md bg-muted/50 p-2">
                  <p className="text-xs font-medium">Como conseguir</p>
                  <p className="whitespace-pre-wrap">{t.how_to}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Linha do tempo</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2 text-sm">
                {(eventos.data ?? []).map((e) => (
                  <li key={e.id}>
                    <p className="font-medium">{EVENTO[e.kind] ?? e.kind}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBrDateTime(e.at)} · {e.actor ? nome.get(e.actor) ?? "—" : "Sistema"}
                    </p>
                    {e.note && <p className="text-xs">{e.note}</p>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
