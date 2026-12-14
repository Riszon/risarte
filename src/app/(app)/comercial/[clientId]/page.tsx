import type { Metadata } from "next";
import { CobrancasDaVenda } from "@/components/commercial/cobrancas-da-venda";
import { URL_DO_COMPLEMENTO, lerApresentacao, lerComplemento } from "@/lib/complemento-comercial";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  FileText,
  Layers,
  MessageCircle,
  Presentation,
  TriangleAlert,
} from "lucide-react";
import {
  getSessionContext,
  hasRoleInClinic,
  hasRoleWithScopeForClinic,
} from "@/lib/auth";
// AP178: a permissão das assinaturas é perguntada ao BANCO (`signature_can`),
// que conta a função da Franqueadora com acesso à unidade; `pode()` não conta.
import { podeNoBanco } from "@/lib/signatures/acesso-no-banco";
import { PACKAGE_STATUS_CLASS, PACKAGE_STATUS_LABEL, SIGNER_STATUS_LABEL, isWaiting } from "@/lib/signatures/status";
import type { PackageStage, PackageStatus, SignerStatus, SignerType } from "@/lib/signatures/types";
import {
  abaInicial,
  contratoDoAceite,
  etapasDoCockpit,
  papelDoSignatario,
  proximoPasso,
  situacaoDoContrato,
  type EntradaDoCockpit,
} from "@/lib/cockpit-comercial";
import { AtualizaAoVivo } from "@/components/assinaturas/atualiza-ao-vivo";
import { CockpitAbas } from "./cockpit-abas";
import type { ContratoDoFechamento } from "../../apresentacao/[clientId]/closing-panel";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { RisarteMark } from "@/components/risarte-logo";
import { PhaseBadge } from "@/components/phase-badge";
import { PlanHistoryDialog } from "@/components/plan-history-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";
import {
  JOURNEY_PHASES,
  PHASE_COLORS,
  PILLAR_LABELS,
  type JourneyPhase,
  type MethodologyPillar,
} from "@/lib/journey";
import {
  PLAN_STAGE_LABELS,
  PLAN_STAGE_STYLES,
  planStage,
} from "@/lib/planning";
import { loadClientPlans } from "../../prontuarios/[id]/plan-loader";
import { loadNegotiationBlock } from "../../apresentacao/[clientId]/negotiation-loader";
import { NegotiationPanel } from "../../apresentacao/[clientId]/negotiation-panel";
import { ClosingPanel } from "../../apresentacao/[clientId]/closing-panel";
import { FunnelHistoryDialog, type FunnelEvent } from "./funnel-history";
// ⚠️ De `@/lib/commercial`, NUNCA de `../actions`: aquele arquivo é
// `"use server"` e só pode exportar função assíncrona. Uma constante lá derruba
// a montagem — e derrubou (07/09/2026).
import { FAILED_ATTEMPT_KINDS, commercialColumnOf, type CardStage } from "@/lib/commercial";
import { podeFinalizarApresentacao } from "@/lib/finalizar-apresentacao";
import { PresentationTracker } from "../presentation-tracker";
import { loadPprOffer } from "@/lib/ppr/offer-loader";
import { carregarSugestoesDePpr } from "@/lib/ppr/sugestao-loader";
import { sugestaoDePprQueVale } from "@/lib/ppr/sugestao";
import { PprOfferButton } from "@/components/ppr-offer-dialog";
import {
  PresentationWorkspace,
  type PresentationData,
} from "./presentation-workspace";
import { BRAZIL_TIME_ZONE, formatBrDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Cockpit do Consultor Comercial" };

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")
  ).toUpperCase();
}

export default async function CommercialCockpitPage(
  props: PageProps<"/comercial/[clientId]">
) {
  const session = await getSessionContext();
  const { clientId } = await props.params;
  const { aba: abaPedida, complemento: complementoPedido } = await props.searchParams;
  const supabase = await createClient();

  const { data: client } = await supabase
    .from("clients")
    .select(
      "id, full_name, code, phone, clinic_id, journey_phase, journey_status, methodology_pillar, empresarial_company_id, empresarial_active, clinic:clinics!clients_clinic_id_fkey ( name )"
    )
    .eq("id", clientId)
    .single();
  if (!client) notFound();

  const clinicId = client.clinic_id as string;
  const canNegotiate =
    session.isAdminMaster ||
    (await hasRoleWithScopeForClinic(session, clinicId, [
      "commercial_consultant",
    ]));
  // Cockpit é do time comercial (Consultor/Assistente com escopo, ou Admin). O
  // Gerente/Franqueado NÃO acessam o cockpit — só o funil (leitura) e a ficha.
  const canView =
    canNegotiate ||
    (await hasRoleWithScopeForClinic(session, clinicId, [
      "commercial_assistant",
    ]));
  if (!canView) redirect(`/prontuarios/${clientId}`);

  // LGPD: acesso ao cockpit comercial também é auditado.
  await logAudit({
    action: "view",
    entityType: "commercial_cockpit",
    entityId: clientId,
    clinicId,
  });

  const phase = client.journey_phase as JourneyPhase;
  // AP64 (0357): o MODO COMPLEMENTO — o Consultor apresenta, negocia e fecha o
  // plano complementar aprovado, com o cliente em tratamento (Fase 5).
  const complemento = await lerComplemento(
    supabase,
    clientId,
    typeof complementoPedido === "string" ? complementoPedido : null
  );
  const modoComplemento =
    complemento && complemento.status === "approved" && phase === "treatment_start" ? complemento : null;
  const inCommercialPhase = phase === "commercial_conversion" || modoComplemento != null;
  // OC-00171: depois da Conversão Comercial (Fase 5 em diante) a venda JÁ
  // aconteceu — o cockpit lê a negociação e a venda para MOSTRAR o que foi
  // feito (só leitura). Sem isso a faixa dizia "Ainda não salva" e "Depois do
  // aceite" para uma venda fechada, e parecia que o cliente pulou etapas.
  const depoisDoComercial =
    !inCommercialPhase &&
    JOURNEY_PHASES.indexOf(phase) > JOURNEY_PHASES.indexOf("commercial_conversion");
  // Fora do modo complemento: os complementos aprovados deste cliente, para o
  // Consultor achar o caminho (C4 também os põe no quadro).
  const { data: complementosAbertos } = modoComplemento
    ? { data: [] as { id: string; complement_no: number | null }[] }
    : await supabase
        .from("treatment_plans")
        .select("id, complement_no")
        .eq("client_id", clientId)
        .eq("status", "approved")
        .not("complement_of_plan_id", "is", null)
        .eq("lifecycle", "aguardando_apresentacao")
        .returns<{ id: string; complement_no: number | null }[]>();
  const canAuthorize =
    session.isAdminMaster ||
    hasRoleInClinic(session, clinicId, ["unit_manager"]);
  // COM4: quem registra o fechamento = o time comercial que enxerga o cockpit
  // (Admin, Consultor/Assistente com escopo). O Gerente não fecha.
  const canClose = canView;

  const [presentationRow, plans, negotiationBlock, qcRows, sessRows, cardEvents] =
    await Promise.all([
      // AP64 (C1): no modo complemento, a apresentação é a DELE.
      lerApresentacao(supabase, clientId, modoComplemento?.id ?? null),
      loadClientPlans(clientId),
      inCommercialPhase || depoisDoComercial
        ? loadNegotiationBlock(clientId, clinicId, modoComplemento?.id ?? null)
        : null,
      supabase
        .from("plan_quality_reviews")
        .select("status, plan:treatment_plans ( client_id )")
        .then((r) =>
          (
            (r.data ?? []) as {
              status: string;
              plan:
                | { client_id: string }
                | { client_id: string }[]
                | null;
            }[]
          ).filter((row) => {
            const p = Array.isArray(row.plan) ? row.plan[0] : row.plan;
            return p?.client_id === clientId;
          })
        ),
      supabase
        .from("treatment_sessions")
        .select("item_id, status")
        .eq("client_id", clientId)
        .then((r) => r.data ?? []),
      // Histórico do cliente no funil comercial (linha do tempo).
      supabase
        .from("commercial_card_events")
        .select("id, event_type, description, actor_id, created_at")
        .eq("client_id", clientId)
        .order("created_at")
        .then((r) => r.data ?? []),
    ]);

  const presentation: PresentationData | null = presentationRow
    ? {
        meetLink: presentationRow.meet_link,
        recordingUrl: presentationRow.recording_url,
        summary: presentationRow.summary,
        notes: presentationRow.notes,
      }
    : null;

  // Consultor responsável (quem atendeu): registrado na mesa de apresentação.
  let consultantName: string | null = null;
  if (presentationRow?.consultant_id) {
    const { data: prof } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", presentationRow.consultant_id)
      .maybeSingle();
    consultantName = prof?.full_name ?? null;
  }

  // Histórico do funil: resolve os nomes dos autores dos eventos.
  const evtRows = cardEvents as {
    id: string;
    event_type: string;
    description: string | null;
    actor_id: string | null;
    created_at: string;
  }[];
  const evtActorIds = [
    ...new Set(evtRows.map((e) => e.actor_id).filter((x): x is string => Boolean(x))),
  ];
  const evtActorNames = new Map<string, string>();
  if (evtActorIds.length > 0) {
    const { data: people } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", evtActorIds);
    for (const p of people ?? []) evtActorNames.set(p.id, p.full_name as string);
  }
  const funnelEvents: FunnelEvent[] = evtRows.map((e) => ({
    id: e.id,
    type: e.event_type,
    description: e.description,
    actorName: e.actor_id ? (evtActorNames.get(e.actor_id) ?? null) : null,
    at: e.created_at,
  }));

  // 0248 — as tentativas de apresentação saem dos MESMOS eventos que o
  // histórico já carregou: nenhuma consulta a mais, e nenhuma chance de os dois
  // contarem números diferentes.
  const tentativas = { failed: 0, noShow: 0, lastLabel: null as string | null,
    lastAt: null as string | null, requestedAt: null as string | null };
  // 0250 — só a RODADA ATUAL. Quem voltou ao funil depois de perdido começa do
  // zero: contar as tentativas da rodada anterior faria o cockpit abrir com um
  // número que não descreve este momento. A história inteira continua logo
  // abaixo, no Histórico do funil.
  const doInicio = [...evtRows].reverse();
  const reabertura = doInicio.map((e) => e.event_type).lastIndexOf("reaberto");
  for (const e of reabertura === -1 ? doInicio : doInicio.slice(reabertura + 1)) {
    if (FAILED_ATTEMPT_KINDS.includes(e.event_type)) {
      tentativas.failed += 1;
      if (e.event_type === "apresentacao_nao_compareceu") tentativas.noShow += 1;
      tentativas.lastLabel = e.description;
      tentativas.lastAt = e.created_at;
    }
    if (e.event_type === "apresentacao_pedido_agendamento") {
      tentativas.requestedAt = e.created_at;
    }
  }

  const [{ data: cardRow }, { data: apptRow }] = await Promise.all([
    supabase
      .from("commercial_cards")
      .select("stage")
      .eq("client_id", clientId)
      .maybeSingle(),
    supabase
      .from("appointments")
      .select(
        "starts_at, status, provider:profiles!appointments_provider_user_id_fkey ( full_name )"
      )
      .eq("client_id", clientId)
      .eq("type", "commercial_presentation")
      .in("status", ["scheduled", "confirmed"])
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(1)
      .maybeSingle(),
  ]);
  const cardStage = (cardRow as { stage: string } | null)?.stage ?? null;
  const apptProvider = (
    apptRow as { provider: { full_name: string } | { full_name: string }[] | null } | null
  )?.provider;
  const nextPresentation = apptRow
    ? {
        at: (apptRow as { starts_at: string }).starts_at,
        confirmed: (apptRow as { status: string }).status === "confirmed",
        withName:
          (Array.isArray(apptProvider) ? apptProvider[0] : apptProvider)?.full_name ??
          null,
      }
    : null;

  // Pendências do cliente (controle de qualidade + procedimentos em aberto).
  const qcRevisao = qcRows.filter((r) => r.status === "revisao").length;
  const qcReprovado = qcRows.filter((r) => r.status === "reprovado").length;
  const byItem = new Map<string, { total: number; done: number }>();
  for (const s of sessRows as { item_id: string | null; status: string }[]) {
    if (!s.item_id) continue;
    const a = byItem.get(s.item_id) ?? { total: 0, done: 0 };
    a.total += 1;
    if (s.status === "done") a.done += 1;
    byItem.set(s.item_id, a);
  }
  let procOpen = 0;
  for (const a of byItem.values()) if (a.done < a.total) procOpen += 1;

  const pillar = client.methodology_pillar as MethodologyPillar | null;
  const clinicRaw = (
    client as unknown as { clinic?: { name: string } | { name: string }[] | null }
  ).clinic;
  const clinicName =
    (Array.isArray(clinicRaw) ? clinicRaw[0] : clinicRaw)?.name ?? null;
  const isProgramMember =
    Boolean(client.empresarial_company_id) && client.empresarial_active !== false;
  // PPR3: "Oferecer PPR+" pelo fluxo comercial (ou o selo, se já participa).
  const pprOffer = await loadPprOffer(clientId, client.clinic_id, "comercial");
  // 0441: o Coordenador sugeriu o PPR+ na avaliação — o Consultor vê aqui,
  // enquanto o cliente não participar.
  const sugestaoDePpr = sugestaoDePprQueVale(
    (await carregarSugestoesDePpr(clientId)).sugestoes,
    Boolean(pprOffer.membership)
  );
  // OC-00158: o envio digital do contrato do aceite (quem assinou, quem falta).
  // Lê pela RLS da assinatura — quem não tem "Ver pacotes" não vê, e a tela diz.
  const negociacao = negotiationBlock?.negotiation ?? null;
  const [veAssinaturas, podeEnviarAssinatura] = await Promise.all([
    podeNoBanco(supabase, "acao.assinaturas.visualizar", clinicId),
    podeNoBanco(supabase, "acao.assinaturas.enviar", clinicId),
  ]);
  let contratoPacote: EntradaDoCockpit["contrato"] = null;
  if (negociacao && veAssinaturas) {
    const { data: pacotesRows } = await supabase
      .from("signature_packages")
      .select(
        "id, number, status, current_stage, sent_at, created_at, signature_signers ( name, signer_type, order_group, sort_order, status, signed_at )"
      )
      .eq("client_id", clientId)
      .eq("origin_type", "plan_negotiation")
      .eq("origin_id", negociacao.id)
      .returns<{
        id: string;
        number: string;
        status: PackageStatus;
        current_stage: PackageStage;
        sent_at: string | null;
        created_at: string;
        signature_signers: {
          name: string;
          signer_type: SignerType;
          order_group: number;
          sort_order: number;
          status: SignerStatus;
          signed_at: string | null;
        }[];
      }[]>();
    contratoPacote = contratoDoAceite(
      (pacotesRows ?? []).map((p) => ({
        id: p.id,
        numero: p.number,
        status: p.status,
        etapaAtual: p.current_stage,
        enviadoEm: p.sent_at,
        criadoEm: p.created_at,
        signatarios: p.signature_signers.map((x) => ({
          nome: x.name,
          tipo: x.signer_type,
          grupo: x.order_group,
          ordem: x.sort_order,
          status: x.status,
          assinouEm: x.signed_at,
        })),
      }))
    );
  }
  const temResumo = Boolean(presentation?.summary?.trim());
  // AP93: a coluna do funil é a MESMA conta do quadro (`commercialColumnOf`).
  // A etapa gravada no cartão fica em "a_apresentar" depois do aceite — de
  // propósito: o quadro deriva "Fechamentos" da negociação aceita. Ler a etapa
  // crua fazia o cockpit pedir agendamento de apresentação a quem já comprou.
  const colunaDoFunil = commercialColumnOf({
    journeyPhase: client.journey_phase as string,
    journeyStatus: (client.journey_status as string | null) ?? null,
    cardStage: cardStage as CardStage | null,
    negotiationAccepted: negociacao?.status === "aceita",
  });
  const entrada: EntradaDoCockpit = {
    naFaseComercial: inCommercialPhase,
    temResumo,
    negociacao: negociacao ? { status: negociacao.status } : null,
    venda: negotiationBlock?.sale ?? null,
    contrato: contratoPacote,
  };
  const etapas = etapasDoCockpit(entrada);
  let contratoDoFechamento: ContratoDoFechamento | null = null;
  if (contratoPacote) {
    const sit = situacaoDoContrato(contratoPacote);
    contratoDoFechamento = {
      numero: contratoPacote.numero,
      href: `/assinaturas/pacotes/${contratoPacote.id}`,
      situacao: PACKAGE_STATUS_LABEL[contratoPacote.status],
      situacaoClasse: PACKAGE_STATUS_CLASS[contratoPacote.status],
      esperando: isWaiting(contratoPacote.status),
      frase: sit.frase,
      assinaram: sit.assinaram.map((x) => ({
        papel: papelDoSignatario(x.tipo),
        nome: x.nome,
        quando: x.assinouEm ? formatBrDateTime(x.assinouEm) : null,
      })),
      faltam: sit.faltam.map((x) => ({
        papel: papelDoSignatario(x.tipo),
        nome: x.nome,
        situacao: SIGNER_STATUS_LABEL[x.status],
      })),
    };
  }

  const waLink = whatsappLink(
    client.phone,
    "Olá, {nome}! Aqui é da Risarte Odontologia, sobre o seu plano de tratamento. 😁",
    client.full_name
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
      {/* Cabeçalho — identidade do cliente + unidade + consultor. */}
      <div className="relative overflow-hidden rounded-xl border bg-card">
        <div
          className="h-1 w-full"
          style={{ backgroundColor: PHASE_COLORS[phase] }}
          aria-hidden
        />
        <RisarteMark className="pointer-events-none absolute top-2 -right-4 h-24 text-gold/10" />
        <div className="relative flex flex-wrap items-start justify-between gap-x-4 gap-y-3 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <div
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-gold-forte"
              aria-hidden
            >
              {initialsOf(client.full_name)}
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Briefcase className="size-3.5" />
                Cockpit do Consultor Comercial
              </p>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                {client.full_name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {client.code && (
                  <span className="rounded-md bg-gold/15 px-2 py-0.5 font-mono text-xs font-medium text-gold-tinta">
                    {client.code}
                  </span>
                )}
                {clinicName && (
                  <span className="text-xs text-muted-foreground">
                    Unidade: {clinicName}
                  </span>
                )}
                <PhaseBadge phase={phase} showNumber />
                <Badge className="bg-gold text-gold-foreground">
                  {pillar ? PILLAR_LABELS[pillar] : "Pilar a definir"}
                </Badge>
                {isProgramMember && (
                  <Badge className="bg-gold/20 text-gold-tinta">
                    ★ Risarte Empresarial
                  </Badge>
                )}
                {consultantName && (
                  <span className="text-xs text-muted-foreground">
                    Consultor: {consultantName}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap gap-2">
            {waLink && (
              <Button
                size="sm"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                nativeButton={false}
                render={<a href={waLink} target="_blank" rel="noreferrer" />}
              >
                <MessageCircle className="mr-1 size-3.5" />
                WhatsApp
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={<Link href={`/apresentacao/${clientId}`} />}
            >
              <Presentation className="mr-1 size-3.5" />
              Apresentação do plano
            </Button>
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={<Link href={`/prontuarios/${clientId}`} />}
            >
              <FileText className="mr-1 size-3.5" />
              Ficha completa
            </Button>
            {/* PPR3: o consultor também vende o programa de prevenção. */}
            <PprOfferButton
              clientId={clientId}
              clientName={client.full_name}
              clinicId={client.clinic_id}
              origin="comercial"
              context={pprOffer}
            />
            <FunnelHistoryDialog events={funnelEvents} />
          </div>
        </div>
      </div>

      {sugestaoDePpr && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
          <b>PPR+ sugerido pelo Coordenador</b> na {sugestaoDePpr.rodada}
          {sugestaoDePpr.em ? ` em ${formatBrDateTime(sugestaoDePpr.em)}` : ""}
          {sugestaoDePpr.por ? ` por ${sugestaoDePpr.por}` : ""}.
          {sugestaoDePpr.nota ? <> Observação: <i>{sugestaoDePpr.nota}</i>.</> : null}{" "}
          Ofereça o programa pelo botão <b>Oferecer PPR+</b>, no alto.
        </div>
      )}

      {/* OC-00158: o caminho da venda no alto e uma aba por assunto, abrindo
          na etapa da vez. Antes era tudo numa página só, com o Fechamento no
          fim de duas colunas — o consultor rolava para achar o que fazer. */}
      {/* AP64 (0357): o modo complemento, e o caminho até ele. */}
      {modoComplemento ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-3 text-sm text-violet-950 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100">
          <span>
            <b>Plano complementar {modoComplemento.numero ?? ""}</b> — apresentação,
            negociação e fechamento só do complemento. O cliente segue em
            tratamento, e a venda original continua valendo.
          </span>
          <Link href={`/comercial/${clientId}`} className="text-xs font-medium underline">
            Sair do modo complemento
          </Link>
        </div>
      ) : (
        (complementosAbertos ?? []).length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-3 text-sm text-violet-950 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100">
            <span>Plano complementar aprovado, aguardando apresentação:</span>
            {(complementosAbertos ?? []).map((c) => (
              <Link
                key={c.id}
                href={URL_DO_COMPLEMENTO(clientId, c.id)}
                className="rounded-full border border-violet-300 bg-white px-2 py-0.5 text-xs font-medium hover:bg-violet-100 dark:bg-transparent"
              >
                Apresentar o complemento {c.complement_no ?? ""}
              </Link>
            ))}
          </div>
        )
      )}

      <CockpitAbas
        etapas={etapas}
        proximo={proximoPasso(entrada)}
        inicial={abaInicial(entrada, typeof abaPedida === "string" ? abaPedida : null)}
        paineis={{
          apresentacao: (
            <>
              {/* 0248 — enquanto a apresentação não aconteceu, é aqui que o
                  consultor registra o que houve e pede novo agendamento. O
                  mesmo bloco do cartão do quadro. */}
              {colunaDoFunil === "a_apresentar" && (
                <div className="rounded-xl border px-4 py-3">
                  <PresentationTracker
                    info={{
                      clientId,
                      clientName: client.full_name as string,
                      presentationAt: nextPresentation?.at ?? null,
                      presentationConfirmed: nextPresentation?.confirmed ?? false,
                      presentationWith: nextPresentation?.withName ?? null,
                      attemptCount: tentativas.failed,
                      noShowCount: tentativas.noShow,
                      lastAttemptLabel: tentativas.lastLabel,
                      lastAttemptAt: tentativas.lastAt,
                      // O cockpit mostra um cliente só: aqui o estado da recepção
                      // não é carregado (quem precisa dele é o quadro do funil).
                      atendimento: null,
                      esperandoDesde: null,
                      chamadoAs: null,
                      schedulingRequestedAt: tentativas.requestedAt,
                      podeAgir: canClose,
                    }}
                  />
                </div>
              )}
              <PresentationWorkspace
                clientId={clientId}
                data={presentation}
                canEdit={canNegotiate}
                complementoId={modoComplemento?.id ?? null}
                podeFinalizar={!modoComplemento && podeFinalizarApresentacao(colunaDoFunil, canNegotiate)}
              />
            </>
          ),
          negociacao: depoisDoComercial && negociacao ? (
            // OC-00171: a venda já aconteceu — a negociação não se edita mais.
            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
              {negociacao.status === "aceita"
                ? "Negociação aceita pelo cliente — a venda já foi feita. O resumo das condições está na aba Fechamento."
                : negociacao.status === "cancelada"
                  ? "Venda cancelada. O termo de cancelamento está no prontuário."
                  : "O cliente já saiu da Conversão Comercial — a negociação não se edita mais por aqui."}
            </div>
          ) : !inCommercialPhase ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
              <TriangleAlert className="size-4 shrink-0" />
              O cliente não está na Conversão Comercial (Fase 4) — a negociação fica
              indisponível até o caso chegar ao Comercial.
            </div>
          ) : negotiationBlock ? (
            <>
              {!temResumo && negociacao?.status !== "aceita" && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                  <TriangleAlert className="size-4 shrink-0" />
                  Sem o resumo da apresentação (aba Apresentação), o aceite do cliente
                  não é registrado.
                </div>
              )}
              <NegotiationPanel
                clinicId={clinicId}
                clientId={clientId}
                planId={negotiationBlock.planId}
                options={negotiationBlock.options}
                negotiation={negotiationBlock.negotiation}
                rule={negotiationBlock.rule}
                programConditions={negotiationBlock.programConditions}
                planEvents={negotiationBlock.planEvents}
                canEdit={canNegotiate}
                scheduleLocked={negotiationBlock.scheduleLocked}
                canAuthorize={canAuthorize}
                payoutByOption={negotiationBlock.payoutByOption}
                payoutByItem={negotiationBlock.payoutByItem}
                custosDaMargem={negotiationBlock.custosDaMargem}
                minMarginPercent={negotiationBlock.minMarginPercent}
                odonto={negotiationBlock.odonto}
                ortho={negotiationBlock.ortho}
                presente={negotiationBlock.presente}
                regraNovaDoContrato={negotiationBlock.regraNovaDoContrato}
                passagemParaARegraNova={negotiationBlock.passagemParaARegraNova}
                ehComplemento={modoComplemento != null}
              />
            </>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Nenhum plano aprovado com opções para negociar ainda.
              </CardContent>
            </Card>
          ),
          fechamento:
            negotiationBlock?.negotiation &&
            (negotiationBlock.negotiation.status === "aceita" ||
              negotiationBlock.negotiation.status === "cancelada") ? (
              <>
                {contratoDoFechamento?.esperando && <AtualizaAoVivo clientId={clientId} />}
                {/* 4033: contrato antigo que ainda pode ir para a regra nova. */}
                {negotiationBlock.passagemParaARegraNova?.pode && canNegotiate && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    <span>
                      <strong>Contrato na regra antiga:</strong> o cartão deste contrato não é cobrado pelo Asaas, por isso
                      as cobranças aparecem como &quot;Fora do Asaas (balcão)&quot;. Como ele ainda não foi assinado nem
                      recebeu nada, dá para mudar:{" "}
                      <Link href={`/comercial/${clientId}?${modoComplemento ? `complemento=${modoComplemento.id}&` : ""}aba=negociacao`} className="font-medium underline">
                        abra a aba Negociação
                      </Link>{" "}
                      e clique em <strong>Passar para a regra nova (cartão pelo Asaas)</strong>.
                    </span>
                  </div>
                )}
                {/* COM4: fechamento (regra de ouro) quando o cliente aceitou. */}
                <ClosingPanel
                  clientId={clientId}
                  negotiationId={negotiationBlock.negotiation.id}
                  sale={negotiationBlock.sale}
                  modo={negotiationBlock.modoDoFechamento}
                  ehAdmin={session.isAdminMaster}
                  assinatura={podeEnviarAssinatura ? { clinicId } : null}
                  contrato={contratoDoFechamento}
                  resumoFaltando={!temResumo}
                  canClose={canClose && !depoisDoComercial}
                  negotiationCancelled={negotiationBlock.negotiation.status === "cancelada"}
                  summary={{
                    finalCents: negotiationBlock.negotiation.finalCents,
                    adjustmentCents: negotiationBlock.negotiation.adjustmentCents,
                    paymentMethod: negotiationBlock.negotiation.paymentMethod,
                    installments: negotiationBlock.negotiation.installments,
                    partialReason: negotiationBlock.negotiation.partialReason,
                    excludedDescriptions: negotiationBlock.excludedDescriptions,
                    presentationSummary: negotiationBlock.presentationSummary,
                  }}
                />
                {/* ASA4 (4012): as cobranças da venda, com envio e reenvio. */}
                <CobrancasDaVenda negotiationId={negotiationBlock.negotiation.id} clientId={clientId} />
                {!veAssinaturas && (
                  <p className="text-xs text-muted-foreground">
                    A situação da assinatura digital não aparece para a sua função
                    (permissão &quot;Ver pacotes e documentos&quot;). O &quot;Contrato
                    assinado&quot; acima continua marcando sozinho quando todos assinam.
                  </p>
                )}
              </>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  O fechamento abre quando o cliente aceitar a negociação: aí
                  aparecem o envio do contrato, quem já assinou e o pagamento.
                </CardContent>
              </Card>
            ),
          cliente: (
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Planos do cliente com a situação de cada um. */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-1.5 text-base">
                    <Layers className="size-4" />
                    Planos do cliente
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {plans.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhum plano de tratamento ainda.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {plans.map((p, i) => (
                        <li
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-sm"
                        >
                          <span className="min-w-0">
                            <span className="font-medium">
                              {/* AP64: o complemento com o nome dele. */}
                              {p.complementOfPlanId
                                ? `Complemento ${p.complementNo ?? ""}`
                                : `Plano ${plans.length - i}`}
                            </span>{" "}
                            <span className="text-xs text-muted-foreground">
                              · {new Date(p.createdAt).toLocaleDateString("pt-BR", { timeZone: BRAZIL_TIME_ZONE })} ·{" "}
                              {/* OC-00007: plano sem opção "principal" contava 0. */}
                              {(p.options.find((o) => o.isPrimary) ?? p.options[0])?.items.length ?? 0}{" "}
                              procedimento(s)
                            </span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                p.supersededAt
                                  ? "border-border bg-muted text-muted-foreground"
                                  : PLAN_STAGE_STYLES[planStage(p)]
                              )}
                            >
                              {p.supersededAt ? "Substituído" : PLAN_STAGE_LABELS[planStage(p)]}
                            </span>
                            {/* O Consultor vê a linha do tempo completa do plano
                                que vai apresentar (quem criou/aprovou/devolveu). */}
                            <PlanHistoryDialog
                              events={p.events}
                              triggerLabel="Histórico"
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              {/* Pendências do cliente. O quadro "Situação financeira — Em
                  breve" saiu (OC-00158): placeholder que não fazia nada. */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Pendências do cliente</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm">
                  <p>
                    <strong>{procOpen}</strong> procedimento(s) em aberto
                  </p>
                  <p className={cn(qcRevisao > 0 && "text-amber-700 dark:text-amber-300")}>
                    <strong>{qcRevisao}</strong> em revisão (qualidade)
                  </p>
                  <p className={cn(qcReprovado > 0 && "text-rose-700 dark:text-rose-300")}>
                    <strong>{qcReprovado}</strong> reprovado(s) (qualidade)
                  </p>
                </CardContent>
              </Card>
            </div>
          ),
        }}
      />
    </div>
  );
}
