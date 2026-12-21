import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Handshake } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr, todayInBrazil } from "@/lib/dates";
import { canManageFranchise, canViewDocumentos } from "@/lib/documentos/access";
import {
  cartaoDoFranqueado,
  envioDoFranqueado,
  itensDoFranqueado,
  listaDeFranqueados,
  qualificacaoDoFranqueado,
  unidadesVisiveis,
} from "@/lib/documentos/dados";
import { faltaNaQualificacao, qualificacaoEmTexto } from "@/lib/documentos/modelos";
import { situacaoDoEnvio } from "@/lib/documentos/envio-da-franquia";
import {
  ENCERRAMENTO_ROTULO,
  ETAPA_DO_FRANQUEADO_ROTULO,
  SITUACAO_DO_CONTRATO_ROTULO,
  type SituacaoDoContrato,
} from "@/lib/documentos/franquia";
import { PESO_ROTULO, type TipoDeValidade } from "@/lib/documentos/regras";
import { createClient } from "@/lib/supabase/server";
import { EnviarDocumento } from "../../enviar-documento";
import {
  AnteriorAoSistema,
  CadastroDeFranqueado,
  DatasDaFranquia,
  EncerrarFranqueado,
  LigarAUnidade,
  QualificacaoDoFranqueado,
} from "../formulario";
import { TOM_DA_ETAPA } from "../tons";
import { EnviarParaAssinar, EnvioEmAndamento } from "../enviar-para-assinar";

export const metadata: Metadata = { title: "Franqueado" };
export const dynamic = "force-dynamic";

const TOM: Record<SituacaoDoContrato, string> = {
  em_dia: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  a_vencer: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  vencido: "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-200",
  pendente: "bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  em_conferencia: "bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200",
  devolvido: "bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  encerrado: "bg-muted text-muted-foreground",
};

type Tipo = { id: string; validity_kind: TipoDeValidade; validity_days: number | null; requires_file: boolean };

/**
 * A FICHA DO FRANQUEADO (`FQ-`, DOC6a). Dados, datas da franquia (com a
 * trava dos 10 dias), a unidade e os documentos do franqueado. O banco decide
 * quem vê (`doc_franchise_card`) e quem grava (`doc_franchise_*`).
 */
export default async function FichaDoFranqueado({ params }: { params: Promise<{ codigo: string }> }) {
  const session = await getSessionContext();
  if (!canManageFranchise(session) && !canViewDocumentos(session)) redirect("/");
  const { codigo } = await params;
  if (!/^FQ-\d{6,}$/.test(codigo)) notFound();

  const cartao = await cartaoDoFranqueado(codigo);
  const f = cartao.dados;
  if (cartao.semMigracao) {
    return <p className="mx-auto max-w-3xl px-4 py-8 text-sm text-muted-foreground">A franquia ainda não está disponível neste ambiente.</p>;
  }
  if (!f) notFound();

  const supabase = await createClient();
  const destino = f.clinic_id ?? f.franchisor_clinic_id;
  const [itens, todos, { unidades }, tiposR, franqueadas, qualif, envios] = await Promise.all([
    itensDoFranqueado(f.id),
    listaDeFranqueados(),
    unidadesVisiveis(),
    supabase.from("doc_types").select("id, validity_kind, validity_days, requires_file").eq("owner_kind", "franqueado").returns<Tipo[]>(),
    f.can_manage && !f.clinic_id && f.stage !== "encerrado"
      ? supabase
          .from("clinics")
          .select("id, name")
          .eq("type", "franchise_unit")
          .eq("ownership", "franchised")
          .eq("is_active", true)
          .order("name")
          .returns<{ id: string; name: string }[]>()
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    qualificacaoDoFranqueado(f.id),
    envioDoFranqueado(f.id),
  ]);
  // DOC6b2 (5011): o modelo publicado, o envio aberto e a versão nova (K12).
  const envio = new Map(envios.dados.map((e) => [e.type_id, e]));
  const parte = { party_kind: f.party_kind, name: f.name, document: f.document };
  const falta = faltaNaQualificacao(parte, qualif.dados);
  const tipo = new Map((tiposR.data ?? []).map((t) => [t.id, t]));
  const ocupadas = new Set(todos.dados.filter((x) => x.clinic_id && x.stage !== "encerrado").map((x) => x.clinic_id));
  const livres = (franqueadas.data ?? []).filter((u) => !ocupadas.has(u.id));
  const franqueadoras = unidades.filter((u) => u.type === "franchisor").map((u) => ({ id: u.id, name: u.name }));
  const hoje = todayInBrazil();
  const aberto = f.stage !== "encerrado";
  const podeEnviar = new Map<string, boolean>(
    await Promise.all(
      itens.dados.map(async (i) => {
        const { data } = await supabase.rpc("doc_can_send", { p_type_id: i.type_id, p_clinic_id: destino });
        return [i.type_id, data === true] as const;
      }),
    ),
  );

  await logAudit({ action: "view", entityType: "doc_franchise", entityId: f.id, clinicId: f.clinic_id ?? undefined });

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu={`${f.code} · ${f.party_kind === "empresa" ? "empresa" : "pessoa"}`}
        icone={Handshake}
        titulo={f.name}
        descricao={
          f.closed_kind
            ? "Encerrado: os documentos ficaram no histórico do franqueado e saíram do checklist da unidade."
            : f.clinic_name
            ? `Ligado à unidade ${f.clinic_name}: os documentos do franqueado aparecem no checklist dela.`
            : "Ainda sem unidade: os documentos ficam guardados na franqueadora."
        }
        voltar={{ href: "/documentos/franquia", rotulo: "Franquia" }}
      >
        {f.can_manage && aberto && (
          <div className="flex flex-wrap gap-2">
            <DatasDaFranquia franqueado={f} hoje={hoje} />
            <CadastroDeFranqueado franqueadoras={franqueadoras} franqueado={f} />
            {!qualif.semMigracao && !qualif.erro && (
              <QualificacaoDoFranqueado id={f.id} codigo={f.code} empresa={f.party_kind === "empresa"} atual={qualif.dados} />
            )}
            {!f.legacy && <AnteriorAoSistema id={f.id} codigo={f.code} />}
            {!f.clinic_id && <LigarAUnidade id={f.id} unidades={livres} />}
            <EncerrarFranqueado id={f.id} codigo={f.code} hoje={hoje} />
          </div>
        )}
      </CabecalhoDeModulo>

      <div className="grid gap-5 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Situação</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${TOM_DA_ETAPA[f.stage]}`}>
              {ETAPA_DO_FRANQUEADO_ROTULO[f.stage]}
            </span>
            {f.clinic_id && (
              <p>
                Unidade:{" "}
                <Link href={`/documentos?unidade=${f.clinic_id}`} className="text-primary hover:underline">
                  {f.clinic_name}
                </Link>
              </p>
            )}
            {f.intended_city && <p>Cidade pretendida: {f.intended_city}</p>}
            {f.document && <p>{f.party_kind === "empresa" ? "CNPJ" : "CPF"}: {f.document}</p>}
            {f.email && <p>E-mail: {f.email}</p>}
            {f.phone && <p>Celular: {f.phone}</p>}
            {f.legacy && (
              <p className="text-muted-foreground">
                Anterior ao sistema{f.legacy_at ? ` (marcado em ${formatBrDateTime(f.legacy_at)})` : ""}
                {f.legacy_note ? `: ${f.legacy_note}` : ""}.
              </p>
            )}
            {f.closed_kind && (
              <p className="text-muted-foreground">
                {ENCERRAMENTO_ROTULO[f.closed_kind]}
                {f.closed_on ? ` em ${formatIsoDateBr(f.closed_on)}` : ""}
                {f.closed_reason ? `: ${f.closed_reason}` : ""}.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">COF e datas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              Entrega da COF:{" "}
              {f.cof_delivered_on ? (
                <>
                  {formatIsoDateBr(f.cof_delivered_on)}
                  {f.cof_means ? ` (${f.cof_means})` : ""}
                  {f.cof_version_no ? ` · versão ${f.cof_version_no} da COF` : ""}
                </>
              ) : (
                "não registrada"
              )}
            </p>
            {f.cof_version_no && f.cof_current_no && f.cof_version_no !== f.cof_current_no && !f.contract_signed_on && (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                A COF em vigor hoje é a versão {f.cof_current_no}; o candidato recebeu a versão {f.cof_version_no}. Confira com
                o jurídico se é preciso entregar de novo.
              </p>
            )}
            {f.earliest_signing_on && (
              <p className="text-muted-foreground">
                Pré-contrato, contrato e 1º pagamento: a partir de {formatIsoDateBr(f.earliest_signing_on)} (COF + 10 dias).
              </p>
            )}
            <p>Pré-contrato: {f.precontract_signed_on ? formatIsoDateBr(f.precontract_signed_on) : "—"}</p>
            <p>Contrato assinado: {f.contract_signed_on ? formatIsoDateBr(f.contract_signed_on) : "—"}</p>
            <p>1º pagamento à franqueadora: {f.first_payment_on ? formatIsoDateBr(f.first_payment_on) : "—"}</p>
          </CardContent>
        </Card>
      </div>

      {!qualif.semMigracao && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Qualificação para os contratos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {qualif.erro ? (
              <p className="text-destructive">Não foi possível ler a qualificação. Tente de novo em instantes.</p>
            ) : (
              <>
                <p className="text-muted-foreground">{qualificacaoEmTexto(parte, qualif.dados)}.</p>
                {falta.length > 0 ? (
                  <p className="text-amber-800 dark:text-amber-300">
                    Falta: {falta.join(", ")}. Sem isso, os contratos da franquia não saem para assinatura.
                  </p>
                ) : (
                  <p className="text-emerald-700 dark:text-emerald-400">Qualificação completa.</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documentos do franqueado</CardTitle>
        </CardHeader>
        <CardContent>
          {itens.erro ? (
            <p className="text-sm text-destructive">Não foi possível ler os documentos. Tente de novo em instantes.</p>
          ) : (
            <ul className="divide-y text-sm">
              {itens.dados.map((i) => {
                const t = tipo.get(i.type_id);
                const e = envio.get(i.type_id);
                const aguardando = e?.open_package_id && e.open_package_status !== "draft" ? e : null;
                return (
                  <li key={i.type_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {i.document_code ? (
                          <Link href={`/documentos/${i.document_code}`} className="text-primary hover:underline">
                            {i.type_name}
                          </Link>
                        ) : (
                          i.type_name
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{i.type_code}</span>
                        {` · ${PESO_ROTULO[i.criticality as 1 | 3 | 5] ?? ""}`}
                        {i.document_code ? ` · ${i.document_code}` : ""}
                        {i.version_no ? ` · versão ${i.version_no}` : ""}
                        {i.valid_until ? ` · até ${formatIsoDateBr(i.valid_until)}` : ""}
                        {e?.signed_model_no ? ` · assinado na versão ${e.signed_model_no} do modelo` : ""}
                      </p>
                      {e?.resign_no && (
                        <p className="text-xs text-amber-800 dark:text-amber-300">
                          O modelo mudou: a versão {e.resign_no} exige nova assinatura. O contrato assinado continua valendo no histórico até o novo ser assinado.
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${TOM[i.situacao]}`}>
                        {SITUACAO_DO_CONTRATO_ROTULO[i.situacao]}
                      </span>
                      {aguardando && aguardando.open_package_id && aguardando.open_package_number && (
                        <EnvioEmAndamento
                          packageId={aguardando.open_package_id}
                          numero={aguardando.open_package_number}
                          situacao={situacaoDoEnvio(aguardando.open_package_status) ?? ""}
                          codigo={f.code}
                        />
                      )}
                      {aberto && e?.can_send && !aguardando && (
                        <EnviarParaAssinar
                          alvo={{ tipo: "franqueado", codigo: f.code, typeCode: i.type_code }}
                          codigo={f.code}
                          rotulo={e.resign_no ? `Enviar a versão ${e.resign_no}` : "Enviar para assinar"}
                        />
                      )}
                      {aberto && t && podeEnviar.get(i.type_id) && (
                        <EnviarDocumento
                          clinicId={destino}
                          typeId={i.type_id}
                          nomeDoTipo={i.type_name}
                          validade={t.validity_kind}
                          dias={t.validity_days}
                          exigeArquivo={t.requires_file}
                          hoje={hoje}
                          versaoAtual={i.version_no}
                          conferencia={i.criticality === 5}
                          contrato={i.family === "contrato"}
                          franchiseId={f.id}
                          compacto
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
    </div>
  );
}
