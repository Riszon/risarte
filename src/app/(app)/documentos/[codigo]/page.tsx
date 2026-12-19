import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr, todayInBrazil } from "@/lib/dates";
import { canManageFranchise, canViewDocumentos } from "@/lib/documentos/access";
import {
  bibliotecaDeContratos,
  candidatosAResponsavel,
  checklist,
  listaDeFranqueados,
  poderesNaUnidade,
  type ItemDoChecklist,
} from "@/lib/documentos/dados";
import { CONTRAPARTE_ROTULO, SITUACAO_DO_CONTRATO_ROTULO, lerContrato, textoDaVigencia } from "@/lib/documentos/franquia";
import { fornecedoresDaUnidade } from "@/lib/fornecedores-db";
import { CERTEZA_ROTULO, PESO_ROTULO, SITUACAO_ROTULO, SITUACAO_TOM, SIGILO_ROTULO, type Sigilo } from "@/lib/documentos/regras";
import { createClient } from "@/lib/supabase/server";
import { AbrirArquivo } from "../abrir-arquivo";
import { ConferirVersao } from "../conferencia";
import { EnviarDocumento } from "../enviar-documento";
import { EncerrarContrato } from "../contratos/encerrar";
import { AbrirProtocolo, AnexarProtocolo } from "../protocolo";
import { DefinirResponsavel } from "../responsavel";

export const metadata: Metadata = { title: "Documento" };
export const dynamic = "force-dynamic";

const EVENTO: Record<string, string> = {
  criado: "Documento criado",
  versao_enviada: "Versão enviada",
  dispensa_pedida: "\"Não se aplica\" pedido",
  dispensa_aprovada: "\"Não se aplica\" aprovado",
  dispensa_recusada: "\"Não se aplica\" recusado",
  dispensa_revogada: "Voltou a ser exigido",
  versao_aceita: "Versão aceita pela franqueadora",
  versao_devolvida: "Versão devolvida pela franqueadora",
  protocolo_anexado: "Protocolo de renovação anexado",
  protocolo_concluido: "Protocolo encerrado: o documento renovado chegou",
  protocolo_caducou: "Protocolo caducou (90 dias)",
  responsavel_definido: "Responsável pelos avisos",
  contrato_encerrado: "Contrato encerrado",
  contrato_rescindido: "Contrato rescindido",
};

type Conferencia = { version_id: string; decision: "aceita" | "devolvida"; note: string | null; reviewed_by: string | null; reviewed_at: string };
type Protocolo = { id: string; number: string; issuer: string | null; requested_on: string; expires_on: string; status: "aberto" | "concluido" | "caducou"; created_at: string };

type Doc = {
  id: string;
  code: string;
  current_version_id: string | null;
  clinic_id: string;
  type_id: string;
  created_at: string;
  clinics: { name: string } | null;
  doc_types: {
    code: string;
    name: string;
    secrecy: Sigilo;
    criticality: 1 | 3 | 5;
    family: string;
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
  needs_review?: boolean;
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
  extra?: unknown;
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
      "id, code, clinic_id, type_id, current_version_id, created_at, clinics ( name ), doc_types ( code, name, secrecy, criticality, family, legal_basis, how_to, validity_note, certainty, requires_file )",
    )
    .eq("code", codigo)
    .maybeSingle<Doc>();
  // Sem permissão a regra do banco esconde a linha: a resposta é a mesma de
  // "não existe" (não revela que o documento existe).
  if (!doc || !doc.doc_types) notFound();

  // DOC5a (5007): documento de PESSOA. Lido à parte (antes da migração a
  // coluna não existe); o nome só aparece para quem a ficha deixa ver.
  const { data: daPessoa } = await supabase
    .from("doc_documents")
    .select("staff_member_id, staff_members ( code, full_name )")
    .eq("id", doc.id)
    .maybeSingle<{ staff_member_id: string | null; staff_members: { code: string; full_name: string } | null }>();
  const staffId = daPessoa?.staff_member_id ?? null;
  const ficha = daPessoa?.staff_members ?? null;
  // DOC5b (5008): laudo de EQUIPAMENTO. Também à parte; a situação e o envio
  // ficam na ficha do equipamento.
  const { data: doEquipamento } = await supabase
    .from("doc_documents")
    .select("equipment_id, doc_equipment ( code, name )")
    .eq("id", doc.id)
    .maybeSingle<{ equipment_id: string | null; doc_equipment: { code: string; name: string } | null }>();
  const equipamento = doEquipamento?.equipment_id ? (doEquipamento.doc_equipment ?? { code: "", name: "equipamento" }) : null;
  // DOC6a (5009): documento do FRANQUEADO. Enquanto o candidato não tem
  // unidade, ele fica na franqueadora, fora do checklist (o envio é pela
  // ficha do franqueado).
  const { data: daFranquia } = await supabase
    .from("doc_documents")
    .select("franchise_id, subject_key")
    .eq("id", doc.id)
    .maybeSingle<{ franchise_id: string | null; subject_key: string | null }>();
  const noProcesso = Boolean(daFranquia?.subject_key?.startsWith("franchise:"));
  const franqueado = daFranquia?.franchise_id
    ? ((await listaDeFranqueados()).dados.find((f) => f.id === daFranquia.franchise_id) ?? null)
    : null;
  const deSujeito = Boolean(staffId || equipamento || noProcesso);

  const [versoes, eventos, lista, conferencias, protocolos] = await Promise.all([
    supabase
      .from("doc_versions")
      .select("*")
      .eq("document_id", doc.id)
      .order("version_no", { ascending: false })
      .returns<Versao[]>(),
    // A linha do tempo de um documento de pessoa é só a dele (o tipo é o
    // mesmo para várias pessoas da unidade).
    (deSujeito
      ? supabase.from("doc_events").select("id, kind, note, actor, at").eq("document_id", doc.id)
      : supabase.from("doc_events").select("id, kind, note, actor, at").eq("clinic_id", doc.clinic_id).eq("type_id", doc.type_id)
    )
      .order("at", { ascending: false })
      .limit(200)
      .returns<Evento[]>(),
    deSujeito ? Promise.resolve({ itens: [] as ItemDoChecklist[], erro: false }) : checklist(doc.clinic_id),
    // DOC2 (5002): antes da migração as duas leituras falham e a ficha segue como na DOC1.
    supabase
      .from("doc_version_reviews")
      .select("version_id, decision, note, reviewed_by, reviewed_at, doc_versions!inner ( document_id )")
      .eq("doc_versions.document_id", doc.id)
      .returns<Conferencia[]>(),
    supabase
      .from("doc_renewals")
      .select("id, number, issuer, requested_on, expires_on, status, created_at")
      .eq("document_id", doc.id)
      .order("created_at", { ascending: false })
      .returns<Protocolo[]>(),
  ]);
  const conferenciaDe = new Map((conferencias.data ?? []).map((c) => [c.version_id, c]));
  const protocoloAberto = (protocolos.data ?? []).find((p) => p.status === "aberto");

  const pessoas = [
    ...new Set(
      [
        ...(versoes.data ?? []).map((v) => v.created_by),
        ...(eventos.data ?? []).map((e) => e.actor),
        ...(conferencias.data ?? []).map((c) => c.reviewed_by),
      ].filter(Boolean),
    ),
  ] as string[];
  const { data: perfis } = pessoas.length
    ? await supabase.from("profiles").select("id, full_name").in("id", pessoas)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nome = new Map((perfis ?? []).map((p) => [p.id, p.full_name ?? "—"]));

  const item = lista.itens.find((i) => i.type_id === doc.type_id);
  const [poderes, candidatos] = await Promise.all([
    poderesNaUnidade(doc.clinic_id),
    item?.can_send ? candidatosAResponsavel(doc.clinic_id) : Promise.resolve([]),
  ]);
  const t = doc.doc_types;
  const ehContrato = t.family === "contrato";
  const [contratos, fornecedores] = await Promise.all([
    ehContrato ? bibliotecaDeContratos(doc.clinic_id) : Promise.resolve(null),
    ehContrato && item?.can_send ? fornecedoresDaUnidade(supabase, doc.clinic_id) : Promise.resolve([] as { id: string; name: string }[]),
  ]);
  const contrato = contratos?.dados.find((c) => c.document_id === doc.id) ?? null;
  // Contrato encerrado ou que renova sozinho não "vence": a contagem e os
  // avisos de vencimento enganariam (achado no teste do treino, 19/12/2026).
  const semVencimento = Boolean(contrato?.closed_kind) || Boolean(contrato?.auto_renew);
  const podeEncerrar =
    ehContrato && Boolean(doc.current_version_id) && !contrato?.closed_kind && (Boolean(item?.can_send) || (noProcesso && canManageFranchise(session)));

  await logAudit({ action: "view", entityType: "doc_document", entityId: doc.id, clinicId: doc.clinic_id });

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu={
          staffId
            ? `${doc.code} · documento de ${ficha?.full_name ?? "uma pessoa da equipe"}`
            : equipamento
              ? `${doc.code} · laudo de ${equipamento.code} ${equipamento.name} (${doc.clinics?.name ?? ""})`
              : noProcesso
                ? `${doc.code} · documento do franqueado ${franqueado?.code ?? ""}`
                : `${doc.code} · ${doc.clinics?.name ?? ""}`
        }
        icone={FileText}
        titulo={t.name}
        descricao={`Tipo ${t.code}. Toda versão enviada fica guardada; nenhuma se apaga.${
          staffId
            ? " Para enviar uma versão nova, use a tela Equipe."
            : equipamento
              ? " Para enviar uma versão nova, use a ficha do equipamento."
              : noProcesso
                ? " Para enviar uma versão nova, use a ficha do franqueado."
                : ""
        }`}
        voltar={
          staffId && ficha
            ? { href: `/documentos/equipe/${encodeURIComponent(ficha.code)}`, rotulo: "Documentos da pessoa" }
            : equipamento?.code
              ? { href: `/documentos/equipamentos/${equipamento.code}`, rotulo: "Equipamento" }
              : noProcesso && franqueado
                ? { href: `/documentos/franquia/${franqueado.code}`, rotulo: "Franqueado" }
                : { href: `/documentos?unidade=${doc.clinic_id}`, rotulo: "Documentos" }
        }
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
            proximaVersao={item.review_version_no ? item.review_version_no + 1 : null}
            conferencia={t.criticality === 5}
            contrato={ehContrato}
            fornecedores={fornecedores}
            franchiseId={franqueado && !noProcesso ? franqueado.id : null}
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
                {(versoes.data ?? []).map((v) => {
                  const c = conferenciaDe.get(v.id);
                  const atual = doc.current_version_id === v.id;
                  const maisNova = (versoes.data ?? [])[0]?.id === v.id;
                  return (
                  <li key={v.id} className="space-y-1 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        Versão {v.version_no}
                        {atual ? (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 text-xs text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">atual</span>
                        ) : c?.decision === "devolvida" ? (
                          <span className="ml-2 rounded bg-orange-100 px-1.5 text-xs text-orange-900 dark:bg-orange-500/20 dark:text-orange-200">devolvida</span>
                        ) : v.needs_review && !c && maisNova ? (
                          <span className="ml-2 rounded bg-sky-100 px-1.5 text-xs text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">em conferência</span>
                        ) : (
                          <span className="ml-2 text-xs text-muted-foreground">substituída</span>
                        )}
                        {ehContrato && lerContrato(v.extra).aditivo && (
                          <span className="ml-2 rounded bg-violet-100 px-1.5 text-xs text-violet-900 dark:bg-violet-500/20 dark:text-violet-200">aditivo</span>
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
                    {c && (
                      <p className="text-xs text-muted-foreground">
                        {c.decision === "aceita" ? "Aceita" : "Devolvida"} por {c.reviewed_by ? nome.get(c.reviewed_by) ?? "—" : "—"} em{" "}
                        {formatBrDateTime(c.reviewed_at)}
                        {c.note ? `: ${c.note}` : ""}
                      </p>
                    )}
                    {v.needs_review && !c && maisNova && poderes.conferir && <ConferirVersao versionId={v.id} />}
                  </li>
                  );
                })}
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
                <p className="text-muted-foreground">{staffId
                    ? "Documento de pessoa: a situação aparece na tela Equipe."
                    : equipamento
                      ? "Laudo de equipamento: a situação aparece na ficha do equipamento."
                      : noProcesso
                        ? "Documento do franqueado, ainda sem unidade: a situação aparece na ficha do franqueado."
                        : "Fora do checklist desta unidade."}</p>
              )}
              {franqueado && (
                <p>
                  Franqueado:{" "}
                  <Link href={`/documentos/franquia/${franqueado.code}`} className="font-mono text-primary hover:underline">
                    {franqueado.code}
                  </Link>
                </p>
              )}
              {contrato && (
                <div className="space-y-1 rounded-md border p-2">
                  <p className="text-xs font-medium">Contrato · {SITUACAO_DO_CONTRATO_ROTULO[contrato.situacao]}</p>
                  <p>Vigência: {textoDaVigencia(contrato, formatIsoDateBr)}</p>
                  {contrato.counterpart && (
                    <p>
                      Com: {contrato.counterpart}
                      {contrato.counterpart_kind ? ` (${CONTRAPARTE_ROTULO[contrato.counterpart_kind] ?? contrato.counterpart_kind})` : ""}
                    </p>
                  )}
                  {contrato.auto_renew && contrato.notice_days != null && <p>Aviso prévio: {contrato.notice_days} dias.</p>}
                  {contrato.aditivos > 0 && <p>{contrato.aditivos === 1 ? "1 aditivo" : `${contrato.aditivos} aditivos`} no histórico.</p>}
                  {contrato.closed_kind && contrato.closed_on && (
                    <p className="text-muted-foreground">
                      {contrato.closed_kind === "rescindido" ? "Rescindido" : "Encerrado"} em {formatIsoDateBr(contrato.closed_on)}.
                    </p>
                  )}
                </div>
              )}
              {podeEncerrar && <EncerrarContrato documentId={doc.id} codigo={doc.code} hoje={todayInBrazil()} />}
              {!semVencimento && item?.days_left != null && item.days_left >= 0 && (
                <p>
                  Faltam {item.days_left} dia{item.days_left === 1 ? "" : "s"} para vencer.
                </p>
              )}
              {!semVencimento && item?.alert_days && item.alert_days.length > 0 && (
                <p className="text-muted-foreground">Avisos: {item.alert_days.join(", ")} dias antes e no dia em que vence.</p>
              )}
              {item?.assignee_name && <p>Responsável pelos avisos: {item.assignee_name}</p>}
              {item?.can_send && (
                <div className="flex flex-wrap gap-1.5">
                  {(item.situacao === "a_vencer" || item.situacao === "vencido") && (
                    <AnexarProtocolo documentId={doc.id} nomeDoTipo={t.name} hoje={todayInBrazil()} />
                  )}
                  <DefinirResponsavel
                    clinicId={doc.clinic_id}
                    typeId={doc.type_id}
                    nomeDoTipo={t.name}
                    atual={item.assignee_id ?? null}
                    candidatos={candidatos}
                  />
                </div>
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

          {(protocolos.data ?? []).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Protocolos de renovação</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {(protocolos.data ?? []).map((p) => (
                    <li key={p.id} className="space-y-1">
                      <p className="font-medium">
                        Nº {p.number}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          {p.status === "aberto" ? (p.id === protocoloAberto?.id ? "aberto" : "") : p.status === "concluido" ? "encerrado" : "caducou"}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Pedido em {formatIsoDateBr(p.requested_on)}
                        {p.issuer ? ` · ${p.issuer}` : ""}
                        {p.status === "aberto" ? ` · segura os avisos até ${formatIsoDateBr(p.expires_on)}` : ""}
                      </p>
                      <AbrirProtocolo renewalId={p.id} />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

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
