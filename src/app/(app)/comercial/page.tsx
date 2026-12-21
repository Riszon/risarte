import type { Metadata } from "next";
import { ComplementosColuna, type CartaoDeComplemento } from "./complementos-coluna";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, Eye, Handshake, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSessionContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { cn } from "@/lib/utils";
import {
  FAILED_ATTEMPT_KINDS,
  commercialColumnOf,
  isHistoryColumn,
  type CardStage,
  type NegotiationStatus,
} from "@/lib/commercial";
import {
  CommercialKanban,
  type BoardCard,
  type ViewerKind,
} from "./kanban-board";

export const metadata: Metadata = { title: "Comercial" };

/**
 * O começo da janela de apresentações do quadro: 4 horas atrás.
 *
 * Fora do componente de propósito — ler o relógio durante o desenho é
 * impuro, e o lint reprova com razão: duas leituras no mesmo desenho podem
 * dar respostas diferentes.
 */
function quatroHorasAtras(): Date {
  const d = new Date();
  d.setHours(d.getHours() - 4);
  return d;
}

export default async function ComercialKanbanPage(
  props: PageProps<"/comercial">
) {
  const session = await getSessionContext();
  const roles = Object.values(session.rolesByClinic).flat();
  const isCommercial = roles.some((r) =>
    ["commercial_consultant", "commercial_assistant"].includes(r)
  );
  const isUnitViewer = roles.some((r) =>
    ["unit_manager", "franchisee"].includes(r)
  );
  if (!session.isAdminMaster && !isCommercial && !isUnitViewer) {
    redirect("/");
  }

  // Quem AGE no funil = comercial/admin; a unidade (gerente/franqueado) só
  // VISUALIZA (e ajuda no follow-up liberado).
  const viewer: ViewerKind =
    session.isAdminMaster || isCommercial ? "commercial" : "unit";
  const canSeeAllUnits = session.isAdminMaster || isCommercial;
  const activeClinicId = session.activeClinic?.id ?? null;

  // Escopo: por padrão SÓ a unidade logada. Comercial/Admin podem filtrar
  // (todas as unidades ou uma específica).
  const unidadeParam = (await props.searchParams).unidade;
  const unidade = Array.isArray(unidadeParam) ? unidadeParam[0] : unidadeParam;
  // A clínica ativa do Consultor costuma ser a Franqueadora (sem clientes) —
  // nesse caso o padrão é "Todas" para ele já ver o funil de todas as unidades.
  const activeIsUnit = session.activeClinic?.type === "franchise_unit";
  let clinicFilter: string | null;
  if (!canSeeAllUnits) {
    clinicFilter = activeClinicId; // unidade travada na clínica logada
  } else if (unidade === "all") {
    clinicFilter = null;
  } else if (unidade) {
    clinicFilter = unidade;
  } else {
    // Sem filtro escolhido: unidade logada se for uma unidade; senão, Todas.
    clinicFilter = activeIsUnit ? activeClinicId : null;
  }

  await logAudit({
    action: "view",
    entityType: "commercial_kanban",
    entityId: clinicFilter ?? "all",
    clinicId: clinicFilter ?? undefined,
  });

  const supabase = await createClient();

  /**
   * 0208 — o quadro busca as Fases 4 e 5, mas **encerramento tira o cliente de
   * lá**: cancelar o tratamento manda para a Fase 6/7 e marcar perdido pode
   * mudar a fase também. Sem esta exceção o caso sumia do cockpit inteiro —
   * inclusive do Histórico, que existe justamente para guardar encerramentos.
   */
  let endedQuery = supabase
    .from("commercial_cards")
    .select("client_id")
    .in("stage", ["cancelado", "perdido"]);
  if (clinicFilter) endedQuery = endedQuery.eq("clinic_id", clinicFilter);
  const { data: endedRows } = await endedQuery;
  const endedIds = [
    ...new Set((endedRows ?? []).map((r) => r.client_id as string)),
  ];

  let clientsQuery = supabase
    .from("clients")
    .select(
      "id, full_name, code, phone, clinic_id, journey_phase, journey_status, clinic:clinics!clients_clinic_id_fkey ( name )"
    )
    .or(
      endedIds.length > 0
        ? `journey_phase.in.(commercial_conversion,treatment_start),id.in.(${endedIds.join(",")})`
        : "journey_phase.in.(commercial_conversion,treatment_start)"
    )
    .neq("status", "anonymized")
    .order("full_name");
  if (clinicFilter) clientsQuery = clientsQuery.eq("clinic_id", clinicFilter);
  const { data: clientRows } = await clientsQuery;

  const clients = (clientRows ?? []) as {
    id: string;
    full_name: string;
    code: string | null;
    phone: string | null;
    clinic_id: string;
    journey_phase: string;
    journey_status: string | null;
    clinic: { name: string } | { name: string }[] | null;
  }[];

  const ids = clients.map((c) => c.id);

  const cardByClient = new Map<
    string,
    {
      stage: CardStage;
      attempts: number;
      next: string | null;
      reason: string | null;
      byClinic: boolean;
      presentingSince: string | null;
      outcomeAt: string | null;
      outcomeBy: string | null;
    }
  >();
  const negByClient = new Map<
    string,
    { status: NegotiationStatus; finalCents: number; code: string | null }
  >();

  if (ids.length > 0) {
    const [{ data: cards }, { data: negs }] = await Promise.all([
      supabase
        .from("commercial_cards")
        .select(
          "client_id, stage, followup_attempts, next_attempt_at, outcome_reason, followup_by_clinic, presenting_since, outcome_at, outcome_by"
        )
        .in("client_id", ids),
      supabase
        .from("plan_negotiations")
        .select("client_id, code, status, final_cents, updated_at")
        .in("client_id", ids)
        .order("updated_at", { ascending: false }),
    ]);
    for (const c of (cards ?? []) as {
      client_id: string;
      stage: CardStage;
      followup_attempts: number;
      next_attempt_at: string | null;
      outcome_reason: string | null;
      followup_by_clinic: boolean;
      presenting_since: string | null;
      outcome_at: string | null;
      outcome_by: string | null;
    }[]) {
      cardByClient.set(c.client_id, {
        stage: c.stage,
        attempts: c.followup_attempts,
        next: c.next_attempt_at,
        reason: c.outcome_reason,
        byClinic: c.followup_by_clinic,
        presentingSince: c.presenting_since,
        outcomeAt: c.outcome_at,
        outcomeBy: c.outcome_by,
      });
    }
    for (const n of (negs ?? []) as {
      client_id: string;
      code: string | null;
      status: NegotiationStatus;
      final_cents: number;
    }[]) {
      if (!negByClient.has(n.client_id)) {
        negByClient.set(n.client_id, {
          status: n.status,
          finalCents: n.final_cents,
          code: n.code,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // A APRESENTAÇÃO DE CADA CLIENTE (0248)
  // ---------------------------------------------------------------------------
  // O cartão precisa responder a três perguntas que ele não respondia: quando é
  // a apresentação, quantas vezes já se tentou, e o que aconteceu da última vez.
  //
  // **A ausência é a informação mais importante daqui.** Cliente parado em "A
  // apresentar" SEM nada agendado é o caso que trava o funil — e era justamente
  // o que não aparecia em lugar nenhum.
  const presentationByClient = new Map<
    string,
    {
      at: string;
      withName: string | null;
      /** A recepção confirmou a presença. */
      confirmed: boolean;
      // 0269 (relato OC-00073): o que a RECEPÇÃO já fez com este cliente.
      // Sem isto o consultor não sabia que o cliente estava esperando por ele.
      attendance: string | null;
      checkedInAt: string | null;
      calledAt: string | null;
    }
  >();
  const attemptsByClient = new Map<
    string,
    { failed: number; noShow: number; lastLabel: string | null; lastAt: string | null;
      requestedAt: string | null }
  >();

  if (ids.length > 0) {
    const [{ data: appts }, { data: events }] = await Promise.all([
      supabase
        .from("appointments")
        .select(
          "client_id, starts_at, status, attendance, checked_in_at, called_at, provider:profiles!appointments_provider_user_id_fkey ( full_name )"
        )
        .in("client_id", ids)
        .eq("type", "commercial_presentation")
        .in("status", ["scheduled", "confirmed"])
        // ⚠️ A JANELA COMEÇA 4 HORAS ATRÁS, não "de agora em diante". Uma
        // apresentação marcada para as 14h com o cliente esperando às 14h05
        // sumia daqui — e era justamente a hora em que o consultor mais
        // precisa ver o cartão (0269).
        .gte("starts_at", quatroHorasAtras().toISOString())
        .order("starts_at"),
      supabase
        .from("commercial_card_events")
        .select("client_id, event_type, description, created_at")
        .in("client_id", ids)
        .like("event_type", "apresentacao_%")
        .order("created_at", { ascending: false }),
    ]);

    // A PRÓXIMA apresentação de cada um: a consulta já vem ordenada, então a
    // primeira que aparece é a mais próxima.
    for (const a of (appts ?? []) as unknown as {
      client_id: string;
      starts_at: string;
      status: string;
      attendance: string | null;
      checked_in_at: string | null;
      called_at: string | null;
      provider: { full_name: string } | { full_name: string }[] | null;
    }[]) {
      if (presentationByClient.has(a.client_id)) continue;
      const p = Array.isArray(a.provider) ? a.provider[0] : a.provider;
      presentationByClient.set(a.client_id, {
        at: a.starts_at,
        withName: p?.full_name ?? null,
        confirmed: a.status === "confirmed",
        attendance: a.attendance ?? null,
        checkedInAt: a.checked_in_at ?? null,
        calledAt: a.called_at ?? null,
      });
    }

    // 0250 — A CONTAGEM É DA RODADA ATUAL, não da vida inteira do cliente.
    //
    // Quem volta ao funil depois de ter sido dado por perdido começa uma rodada
    // nova. Contar as tentativas antigas faria o cartão abrir dizendo "4ª
    // tentativa" para um cliente com quem ninguém falou ainda desta vez — e o
    // consultor tomaria a decisão errada por causa do número.
    //
    // A lista vem do mais NOVO para o mais antigo, então o primeiro "reaberto"
    // que aparece é a fronteira: o que vier depois dele é da rodada anterior.
    const rodadaAnterior = new Set<string>();
    for (const e of (events ?? []) as { client_id: string; event_type: string }[]) {
      if (e.event_type === "reaberto") rodadaAnterior.add(e.client_id);
    }
    const jaReaberto = new Set<string>();

    for (const e of (events ?? []) as {
      client_id: string;
      event_type: string;
      description: string | null;
      created_at: string;
    }[]) {
      if (rodadaAnterior.has(e.client_id)) {
        if (e.event_type === "reaberto") {
          jaReaberto.add(e.client_id);
          continue;
        }
        if (jaReaberto.has(e.client_id)) continue; // é da rodada anterior
      }
      const atual = attemptsByClient.get(e.client_id) ?? {
        failed: 0,
        noShow: 0,
        lastLabel: null,
        lastAt: null,
        requestedAt: null,
      };
      if (FAILED_ATTEMPT_KINDS.includes(e.event_type)) {
        atual.failed += 1;
        if (e.event_type === "apresentacao_nao_compareceu") atual.noShow += 1;
        // Como a lista vem do mais novo para o mais antigo, o primeiro que
        // cair aqui é o último acontecido.
        if (atual.lastLabel === null) {
          atual.lastLabel = e.description;
          atual.lastAt = e.created_at;
        }
      }
      if (
        e.event_type === "apresentacao_pedido_agendamento" &&
        atual.requestedAt === null
      ) {
        atual.requestedAt = e.created_at;
      }
      attemptsByClient.set(e.client_id, atual);
    }
  }

  // Nomes de quem marcou perdido/cancelado (detalhe nos botões).
  const outcomeByIds = [
    ...new Set(
      [...cardByClient.values()]
        .map((c) => c.outcomeBy)
        .filter((x): x is string => Boolean(x))
    ),
  ];
  const outcomeNames = new Map<string, string>();
  if (outcomeByIds.length > 0) {
    const { data: people } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", outcomeByIds);
    for (const p of people ?? []) outcomeNames.set(p.id, p.full_name as string);
  }

  const allCards: BoardCard[] = clients.map((c) => {
    const card = cardByClient.get(c.id) ?? null;
    const neg = negByClient.get(c.id) ?? null;
    const clinicName =
      (Array.isArray(c.clinic) ? c.clinic[0] : c.clinic)?.name ?? null;
    return {
      clientId: c.id,
      fullName: c.full_name,
      code: c.code,
      phone: c.phone,
      clinicName,
      column: commercialColumnOf({
        journeyPhase: c.journey_phase,
        journeyStatus: c.journey_status,
        cardStage: card?.stage ?? null,
        negotiationAccepted: neg?.status === "aceita",
      }),
      finalCents: neg?.finalCents ?? null,
      negotiationStatus: neg?.status ?? null,
      saleCode: neg?.code ?? null,
      followupAttempts: card?.attempts ?? 0,
      nextAttemptAt: card?.next ?? null,
      followupByClinic: card?.byClinic ?? false,
      presentingSince: card?.presentingSince ?? null,
      outcomeReason: card?.reason ?? null,
      outcomeAt: card?.outcomeAt ?? null,
      outcomeByName: card?.outcomeBy ? (outcomeNames.get(card.outcomeBy) ?? null) : null,
      presentationAt: presentationByClient.get(c.id)?.at ?? null,
      presentationWith: presentationByClient.get(c.id)?.withName ?? null,
      presentationConfirmed: presentationByClient.get(c.id)?.confirmed ?? false,
      // O estado da sala de espera, do jeito que a recepção deixou.
      atendimento: presentationByClient.get(c.id)?.attendance ?? null,
      esperandoDesde: presentationByClient.get(c.id)?.checkedInAt ?? null,
      chamadoAs: presentationByClient.get(c.id)?.calledAt ?? null,
      attemptCount: attemptsByClient.get(c.id)?.failed ?? 0,
      noShowCount: attemptsByClient.get(c.id)?.noShow ?? 0,
      lastAttemptLabel: attemptsByClient.get(c.id)?.lastLabel ?? null,
      lastAttemptAt: attemptsByClient.get(c.id)?.lastAt ?? null,
      schedulingRequestedAt: attemptsByClient.get(c.id)?.requestedAt ?? null,
    };
  });

  // AP64 (0357, C4): os planos COMPLEMENTARES aprovados e ainda não vendidos
  // (cliente em tratamento). Leitura que falha deixa a coluna de fora.
  let complementosQuery = supabase
    .from("treatment_plans")
    .select(
      "id, client_id, clinic_id, complement_no, lifecycle, clinics ( name ), clients!treatment_plans_client_id_fkey ( full_name, journey_phase ), plan_negotiations ( status, commercial_sales ( closed_at ) )"
    )
    .eq("status", "approved")
    .not("complement_of_plan_id", "is", null);
  if (clinicFilter) complementosQuery = complementosQuery.eq("clinic_id", clinicFilter);
  const { data: compRows, error: compErro } = await complementosQuery;
  if (compErro) console.error("comercial — complementos:", compErro.message);
  const um = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
  const cartoesDeComplemento: CartaoDeComplemento[] = (compErro ? [] : (compRows ?? []))
    .map((r) => {
      const linha = r as unknown as {
        id: string;
        client_id: string;
        complement_no: number | null;
        clinics: { name: string } | { name: string }[] | null;
        clients: { full_name: string; journey_phase: string } | { full_name: string; journey_phase: string }[] | null;
        plan_negotiations:
          | { status: string; commercial_sales: { closed_at: string | null }[] | { closed_at: string | null } | null }[]
          | { status: string; commercial_sales: { closed_at: string | null }[] | { closed_at: string | null } | null }
          | null;
      };
      const cliente = um(linha.clients);
      const neg = um(linha.plan_negotiations);
      const venda = neg ? um(neg.commercial_sales) : null;
      return { linha, cliente, neg, venda };
    })
    .filter(({ cliente, neg, venda }) =>
      cliente?.journey_phase === "treatment_start" && !venda?.closed_at && neg?.status !== "cancelada"
    )
    .map(({ linha, cliente, neg }) => ({
      planId: linha.id,
      clientId: linha.client_id,
      nome: cliente?.full_name ?? "Cliente",
      numero: linha.complement_no,
      unidade: um(linha.clinics)?.name ?? null,
      situacao: !neg
        ? "aguardando apresentação"
        : neg.status === "aceita"
          ? "aceito — fechamento"
          : neg.status === "aguardando_autorizacao"
            ? "aguardando o Gerente"
            : "em negociação",
    }));

  // O quadro é a fila de trabalho; o que já fechou (ou se perdeu) vai para o
  // Histórico — decisão do dono, 06/08/2026.
  const history = allCards.filter((c) => isHistoryColumn(c.column));
  const boardCards = allCards.filter((c) => !isHistoryColumn(c.column));

  // Unidades para o filtro (só para quem pode ver mais de uma).
  let unitOptions: { id: string; name: string }[] = [];
  if (canSeeAllUnits) {
    const { data: units } = await supabase
      .from("clinics")
      .select("id, name")
      .eq("type", "franchise_unit")
      .eq("is_active", true)
      .order("name");
    unitOptions = (units ?? []) as { id: string; name: string }[];
  }
  const currentUnitLabel = clinicFilter
    ? unitOptions.find((u) => u.id === clinicFilter)?.name ??
      session.activeClinic?.name ??
      "Unidade"
    : "Todas as unidades";

  return (
    <div className="flex h-[calc(100vh-1px)] flex-col px-4 py-4">
      <div className="mb-3 shrink-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Handshake className="size-6 text-gold-tinta" />
            Comercial
          </h1>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/comercial/dashboard" />}
            >
              <BarChart3 className="mr-1 size-3.5" />
              Dashboard
            </Button>
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/comercial/venda-direta" />}
            >
              <Store className="mr-1 size-3.5" />
              Venda direta
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Funil de conversão — da apresentação ao início do tratamento.
          {viewer === "unit"
            ? " Sua unidade acompanha o funil; o fechamento é do Consultor."
            : " Clique em um cartão para abrir o Cockpit do Consultor."}
        </p>

        {/* Filtro de unidade (comercial/admin). */}
        {canSeeAllUnits && unitOptions.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Unidade:</span>
            <FilterChip label="Todas" href="/comercial?unidade=all" active={clinicFilter === null} />
            {activeClinicId && activeIsUnit && (
              <FilterChip
                label={session.activeClinic?.name ?? "Minha unidade"}
                href="/comercial"
                active={clinicFilter === activeClinicId && unidade !== "all"}
              />
            )}
            {unitOptions
              .filter((u) => u.id !== activeClinicId)
              .map((u) => (
                <FilterChip
                  key={u.id}
                  label={u.name}
                  href={`/comercial?unidade=${u.id}`}
                  active={clinicFilter === u.id}
                />
              ))}
          </div>
        )}

        {viewer === "unit" && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
            <Eye className="size-3.5" />
            Visualização da unidade: {currentUnitLabel}. Você ajuda no follow-up
            liberado para a clínica; o fechamento é sempre do Consultor.
          </p>
        )}
      </div>

      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-2">
        <ComplementosColuna cartoes={cartoesDeComplemento} />
        <div className="min-w-0 flex-1">
          <CommercialKanban
            cards={boardCards}
            history={history}
            viewer={viewer}
          />
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  label,
  href,
  active,
}: {
  label: string;
  href: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-full border px-2 py-0.5 transition-colors",
        active
          ? "border-primary bg-primary/10 text-primary"
          : "hover:bg-muted"
      )}
    >
      {label}
    </Link>
  );
}
