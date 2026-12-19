"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Archive,
  Ban,
  Building2,
  ChevronRight,
  MessageCircle,
  MoreVertical,
  PhoneCall,
  Play,
  Presentation,
  ThumbsDown,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatBRL } from "@/lib/pricing";
import { valorDoCartao } from "@/lib/valor-do-cartao";
import { cn } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";
import { PresentationTracker } from "./presentation-tracker";
import {
  BOARD_COLUMNS,
  COMMERCIAL_COLUMN_COLORS,
  COMMERCIAL_COLUMN_LABELS,
  FOLLOWUP_CHANNELS,
  FOLLOWUP_CHANNEL_LABELS,
  FOLLOWUP_OUTCOMES,
  FOLLOWUP_OUTCOME_LABELS,
  HISTORY_COLUMNS,
  type BoardColumn,
  type CommercialColumn,
  type HistoryColumn,
} from "@/lib/commercial";
import {
  logFollowupAttempt,
  setCardStage,
  startFollowup,
  transferFollowup,
} from "./actions";
import { BRAZIL_TIME_ZONE } from "@/lib/dates";
import { ROTULO_FINALIZAR } from "@/lib/finalizar-apresentacao";
import {
  FILTROS_DA_FILA,
  ROTULO_DO_FILTRO,
  filtrarFila,
  ordenarFila,
  type FiltroDaFila,
} from "@/lib/fila-a-apresentar";

export type BoardCard = {
  clientId: string;
  fullName: string;
  code: string | null;
  phone: string | null;
  clinicName: string | null;
  column: CommercialColumn;
  finalCents: number | null;
  /** AP240: a negociação foi devolvida e a rodada nova ainda não foi salva. */
  negotiationStatus: string | null;
  /** PT-00003 — amarra plano, cobranças, termo e histórico. */
  saleCode: string | null;
  followupAttempts: number;
  nextAttemptAt: string | null;
  followupByClinic: boolean;
  presentingSince: string | null;
  outcomeReason: string | null;
  outcomeAt: string | null;
  outcomeByName: string | null;
  // ---- 0248: a vida entre "enviado ao Comercial" e "apresentação feita" ----
  /** Próxima apresentação marcada. `null` = NÃO HÁ NADA AGENDADO — é o estado
   *  que trava o funil, e o cartão precisa gritar isso. */
  presentationAt: string | null;
  presentationWith: string | null;
  /** A recepção confirmou a presença na apresentação. */
  presentationConfirmed: boolean;
  /** 0269: o estado do cliente na sala de espera da recepção. */
  atendimento: string | null;
  esperandoDesde: string | null;
  chamadoAs: string | null;
  /** Tentativas frustradas (não compareceu + remarcações). */
  attemptCount: number;
  noShowCount: number;
  lastAttemptLabel: string | null;
  lastAttemptAt: string | null;
  /** Último pedido de agendamento enviado à Recepção. */
  schedulingRequestedAt: string | null;
};

/** Como o usuário enxerga o funil: comercial (age) × unidade (visualiza). */
export type ViewerKind = "commercial" | "unit";

export function CommercialKanban({
  cards,
  history,
  viewer,
}: {
  cards: BoardCard[];
  /** Encerrados: fechados, em tratamento, cancelados e perdidos. */
  history: BoardCard[];
  viewer: ViewerKind;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  /**
   * 0269: O QUADRO SE ATUALIZA SOZINHO (relato OC-00073).
   *
   * "Conforme a recepcionista faz alterações no status do cliente deve mudar
   * no card do comercial também" — e quem mexe está em OUTRA tela, então não
   * há clique daqui para disparar a atualização. De 45 em 45 segundos o
   * quadro se refaz.
   *
   * Só com a aba À VISTA: atualizar um quadro que ninguém está olhando gasta
   * banco por nada, e com o consultor de janela aberta o dia inteiro isso
   * viraria uma consulta por minuto sem leitor.
   */
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 45_000);
    return () => clearInterval(t);
  }, [router]);

  const [reasonFor, setReasonFor] = useState<{
    card: BoardCard;
    stage: "perdido" | "cancelado";
  } | null>(null);
  const [reason, setReason] = useState("");
  const [followupFor, setFollowupFor] = useState<BoardCard | null>(null);
  const [channel, setChannel] = useState("whatsapp");
  const [outcome, setOutcome] = useState("sem_resposta");
  const [notes, setNotes] = useState("");
  /** Histórico aberto e filtrado por situação (null = todas). */
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<HistoryColumn | null>(null);
  // OC-00169: filtro da coluna "A apresentar" (a ordem é sempre a da fila).
  const [filtroDaFila, setFiltroDaFila] = useState<FiltroDaFila>("todos");

  function move(card: BoardCard, stage: Parameters<typeof setCardStage>[1]) {
    startTransition(async () => {
      const r = await setCardStage(card.clientId, stage);
      if (r.ok) {
        toast.success("Cartão atualizado.");
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  function confirmReason() {
    if (!reasonFor || !reason.trim()) return;
    startTransition(async () => {
      const r = await setCardStage(reasonFor.card.clientId, reasonFor.stage, reason);
      if (r.ok) {
        toast.success(
          reasonFor.stage === "perdido" ? "Marcado como perdido." : "Marcado como cancelado."
        );
        setReasonFor(null);
        setReason("");
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  function openFollowup(card: BoardCard) {
    setFollowupFor(card);
    setChannel("whatsapp");
    setOutcome("sem_resposta");
    setNotes("");
  }

  function beginFollowup(card: BoardCard) {
    startTransition(async () => {
      const r = await startFollowup(card.clientId);
      if (r.ok) {
        toast.success("Follow-up iniciado.");
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  function toggleClinic(card: BoardCard, toClinic: boolean) {
    startTransition(async () => {
      const r = await transferFollowup(card.clientId, toClinic);
      if (r.ok) {
        toast.success(
          toClinic
            ? "Follow-up liberado para a clínica."
            : "Follow-up de volta ao Consultor."
        );
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  function saveAttempt() {
    if (!followupFor) return;
    startTransition(async () => {
      const r = await logFollowupAttempt(followupFor.clientId, { channel, outcome, notes });
      if (r.ok) {
        if (r.escalated)
          toast.warning(
            "Tentativas esgotadas — follow-up liberado para a clínica (reforço)."
          );
        else toast.success("Tentativa registrada.");
        setFollowupFor(null);
        router.refresh();
      } else toast.error(r.error ?? "Algo deu errado.");
    });
  }

  const historyItems = historyFilter
    ? history.filter((c) => c.column === historyFilter)
    : history;

  return (
    <>
      {/* O que saiu do quadro: fechados, em tratamento, cancelados e perdidos. */}
      <div className="mb-2 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
          <Archive className="mr-1 size-3.5" />
          Histórico
          <span className="ml-1.5 rounded-full bg-muted px-1.5 text-[11px] tabular-nums">
            {history.length}
          </span>
        </Button>
        {HISTORY_COLUMNS.map((col) => {
          const n = history.filter((c) => c.column === col).length;
          if (n === 0) return null;
          return (
            <Button
              key={col}
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              onClick={() => {
                setHistoryFilter(col);
                setHistoryOpen(true);
              }}
            >
              {COMMERCIAL_COLUMN_LABELS[col]}
              <span className="ml-1.5 rounded-full bg-muted px-1.5 text-[11px] tabular-nums">
                {n}
              </span>
            </Button>
          );
        })}
      </div>

      <div className="flex h-full min-w-max gap-3">
        {BOARD_COLUMNS.map((col: BoardColumn) => {
          const doCol = cards.filter((c) => c.column === col);
          // OC-00169: "A apresentar" por data, quem chegou em cima, com filtro.
          const colCards =
            col === "a_apresentar" ? ordenarFila(filtrarFila(doCol, filtroDaFila)) : doCol;
          const color = COMMERCIAL_COLUMN_COLORS[col];
          return (
            <div
              key={col}
              className="flex h-full w-64 shrink-0 flex-col overflow-hidden rounded-xl border bg-muted/40"
            >
              <div className="h-1 w-full shrink-0" style={{ backgroundColor: color }} />
              <div className="flex items-center justify-between gap-2 border-b bg-background/50 px-3 py-2.5">
                <h2 className="truncate text-sm font-semibold">
                  {COMMERCIAL_COLUMN_LABELS[col]}
                </h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                  {colCards.length}
                </span>
              </div>
              {col === "a_apresentar" && (
                <div className="flex flex-wrap gap-1 border-b bg-background/50 px-2 py-1.5">
                  {FILTROS_DA_FILA.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFiltroDaFila(f)}
                      aria-pressed={filtroDaFila === f}
                      className={
                        filtroDaFila === f
                          ? "rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground"
                          : "rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted/70"
                      }
                    >
                      {ROTULO_DO_FILTRO[f]}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
                {colCards.map((card) => (
                  <BoardCardView
                    key={card.clientId}
                    card={card}
                    viewer={viewer}
                    isPending={isPending}
                    onMove={move}
                    onLose={(c) => {
                      setReasonFor({ card: c, stage: "perdido" });
                      setReason("");
                    }}
                    onCancel={(c) => {
                      setReasonFor({ card: c, stage: "cancelado" });
                      setReason("");
                    }}
                    onStartFollowup={beginFollowup}
                    onLogFollowup={openFollowup}
                    onToggleClinic={toggleClinic}
                  />
                ))}
                {colCards.length === 0 && (
                  <p className="px-1 py-3 text-center text-xs text-muted-foreground">—</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Motivo de perda/cancelamento (obrigatório). */}
      <Dialog open={reasonFor !== null} onOpenChange={(o) => !o && setReasonFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reasonFor?.stage === "perdido"
                ? "Marcar como perdido"
                : "Marcar como cancelado"}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Informe o motivo — fica registrado no funil comercial.
          </p>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ex.: cliente decidiu tratar em outro lugar; sem retorno após várias tentativas..."
            className="min-h-24 w-full rounded-lg border border-input bg-transparent p-2 text-sm"
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setReasonFor(null)}>
              Cancelar
            </Button>
            <Button disabled={isPending || !reason.trim()} onClick={confirmReason}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Registro de tentativa de follow-up. */}
      <Dialog open={followupFor !== null} onOpenChange={(o) => !o && setFollowupFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar tentativa de follow-up</DialogTitle>
          </DialogHeader>
          {followupFor && (
            <p className="text-sm text-muted-foreground">
              {followupFor.fullName} — tentativa nº {followupFor.followupAttempts + 1}.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm">
              <span className="text-xs text-muted-foreground">Canal</span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                {FOLLOWUP_CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {FOLLOWUP_CHANNEL_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-xs text-muted-foreground">Resultado</span>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                {FOLLOWUP_OUTCOMES.map((o) => (
                  <option key={o} value={o}>
                    {FOLLOWUP_OUTCOME_LABELS[o]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-xs text-muted-foreground">Observações (opcional)</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="O que foi conversado, próximo passo combinado..."
              className="mt-1 min-h-20 w-full rounded-lg border border-input bg-transparent p-2 text-sm"
            />
          </label>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setFollowupFor(null)}>
              Cancelar
            </Button>
            <Button disabled={isPending} onClick={saveAttempt}>
              Registrar tentativa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lista de Perdidos / Cancelados com detalhes. */}
      <Dialog
        open={historyOpen}
        onOpenChange={(o) => {
          setHistoryOpen(o);
          if (!o) setHistoryFilter(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Histórico do Comercial</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            O que saiu do quadro de trabalho: vendas fechadas, tratamentos já
            iniciados, cancelados e perdidos.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <FilterPill
              label="Todos"
              active={historyFilter === null}
              onClick={() => setHistoryFilter(null)}
            />
            {HISTORY_COLUMNS.map((col) => (
              <FilterPill
                key={col}
                label={`${COMMERCIAL_COLUMN_LABELS[col]} (${history.filter((c) => c.column === col).length})`}
                active={historyFilter === col}
                onClick={() => setHistoryFilter(col)}
              />
            ))}
          </div>
          {historyItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum por aqui.</p>
          ) : (
            <ul className="space-y-2">
              {historyItems.map((c) => (
                <li key={c.clientId} className="rounded-md border p-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/prontuarios/${c.clientId}`}
                      className="font-medium hover:underline"
                    >
                      {c.fullName}
                    </Link>
                    <span
                      className="shrink-0 rounded-full px-1.5 text-[10px] font-medium text-white"
                      style={{
                        backgroundColor: COMMERCIAL_COLUMN_COLORS[c.column],
                      }}
                    >
                      {COMMERCIAL_COLUMN_LABELS[c.column]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      {c.finalCents !== null && (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {formatBRL(c.finalCents)}
                        </span>
                      )}
                      {/* O código da venda amarra tudo — no Histórico ele é o
                          que permite achar o caso no Financeiro e no termo. */}
                      {c.saleCode && (
                        <span className="rounded border border-border bg-muted/60 px-1 font-mono text-[10px] text-muted-foreground">
                          {c.saleCode}
                        </span>
                      )}
                    </span>
                    {c.clinicName && (
                      <span className="text-[11px] text-muted-foreground">
                        {c.clinicName}
                      </span>
                    )}
                  </div>
                  {c.outcomeReason && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {c.outcomeReason}
                    </p>
                  )}
                  {(c.outcomeAt || c.outcomeByName) && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {c.outcomeAt
                        ? new Date(c.outcomeAt).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : ""}
                      {c.outcomeByName ? ` · por ${c.outcomeByName}` : ""}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Cronômetro ao vivo do tempo na etapa (Acontecendo agora). */
function ElapsedTimer({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const secs = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const label =
    (h > 0 ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) +
    ":" +
    String(s).padStart(2, "0");
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-violet-100 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-violet-800">
      <Timer className="size-3" />
      {label}
    </span>
  );
}

function BoardCardView({
  card,
  viewer,
  isPending,
  onMove,
  onLose,
  onCancel,
  onStartFollowup,
  onLogFollowup,
  onToggleClinic,
}: {
  card: BoardCard;
  viewer: ViewerKind;
  isPending: boolean;
  onMove: (card: BoardCard, stage: Parameters<typeof setCardStage>[1]) => void;
  onLose: (card: BoardCard) => void;
  onCancel: (card: BoardCard) => void;
  onStartFollowup: (card: BoardCard) => void;
  onLogFollowup: (card: BoardCard) => void;
  onToggleClinic: (card: BoardCard, toClinic: boolean) => void;
}) {
  const isCommercial = viewer === "commercial";
  const wa = whatsappLink(
    card.phone,
    "Olá, {nome}! Aqui é da Risarte Odontologia, sobre o seu plano de tratamento. 😁",
    card.fullName
  );
  const inFollowup = card.column === "follow_up";
  // A unidade só age (registrar tentativa) quando o cliente foi liberado.
  const unitCanFollowup = !isCommercial && inFollowup && card.followupByClinic;
  // Link do nome: comercial vai ao cockpit; unidade vai à ficha.
  const href = isCommercial ? `/comercial/${card.clientId}` : `/prontuarios/${card.clientId}`;

  return (
    <div className="rounded-lg border bg-card p-3 shadow-sm transition-colors hover:border-primary/40">
      <div className="flex items-start justify-between gap-1">
        <Link href={href} className="block min-w-0 text-sm font-medium hover:underline">
          {card.fullName}
        </Link>
        {isCommercial && (
          <CardMenu
            card={card}
            isPending={isPending}
            onMove={onMove}
            onLose={onLose}
            onCancel={onCancel}
            onStartFollowup={onStartFollowup}
            onLogFollowup={onLogFollowup}
            onToggleClinic={onToggleClinic}
          />
        )}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
        {card.code && <span className="font-mono">{card.code}</span>}
        {card.clinicName && <span>{card.clinicName}</span>}
      </p>

      {card.column === "acontecendo_agora" && card.presentingSince && (
        <div className="mt-1">
          <ElapsedTimer since={card.presentingSince} />
        </div>
      )}

      {(() => {
        // AP240: devolvida = o número gravado é o da rodada anterior.
        const valor = valorDoCartao(card.negotiationStatus, card.finalCents);
        if (!valor) return null;
        return (
          <p className="mt-1 text-xs font-medium tabular-nums">
            {formatBRL(valor.cents)}
            {valor.aviso && (
              <span className="ml-1.5 rounded bg-amber-100 px-1 py-px text-[10px] font-normal text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                {valor.aviso}
              </span>
            )}
          </p>
        );
      })()}

      {/* 0248 — só na coluna "A apresentar": é o trecho da vida do cliente em
          que a apresentação ainda não aconteceu. Depois dela o assunto passa a
          ser o follow-up, que é outra fila e tem os próprios controles. */}
      {card.column === "a_apresentar" && (
        <PresentationTracker
          info={{
            clientId: card.clientId,
            clientName: card.fullName,
            presentationAt: card.presentationAt,
            presentationWith: card.presentationWith,
            presentationConfirmed: card.presentationConfirmed,
            atendimento: card.atendimento,
            esperandoDesde: card.esperandoDesde,
            chamadoAs: card.chamadoAs,
            attemptCount: card.attemptCount,
            noShowCount: card.noShowCount,
            lastAttemptLabel: card.lastAttemptLabel,
            lastAttemptAt: card.lastAttemptAt,
            schedulingRequestedAt: card.schedulingRequestedAt,
            podeAgir: isCommercial,
          }}
        />
      )}

      {inFollowup && (
        <div className="mt-1 space-y-0.5">
          {card.followupByClinic && (
            <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-medium text-rose-800">
              <Building2 className="size-3" />
              Conduzido pela clínica
            </span>
          )}
          <p className="text-[11px] text-amber-700">
            {card.followupAttempts} tentativa(s)
            {card.nextAttemptAt
              ? ` · próxima ${new Date(card.nextAttemptAt).toLocaleDateString("pt-BR", { timeZone: BRAZIL_TIME_ZONE })}`
              : ""}
          </p>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[11px] font-medium text-white hover:bg-emerald-700"
          >
            <MessageCircle className="size-3" />
            WhatsApp
          </a>
        )}
        {isCommercial && (
          <Link
            href={`/comercial/${card.clientId}`}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
          >
            Cockpit
            <ChevronRight className="size-3" />
          </Link>
        )}
        {(unitCanFollowup || (isCommercial && inFollowup)) && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => onLogFollowup(card)}
            className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium hover:bg-muted"
          >
            <PhoneCall className="size-3" />
            Registrar
          </button>
        )}
      </div>
    </div>
  );
}

function CardMenu({
  card,
  isPending,
  onMove,
  onLose,
  onCancel,
  onStartFollowup,
  onLogFollowup,
  onToggleClinic,
}: {
  card: BoardCard;
  isPending: boolean;
  onMove: (card: BoardCard, stage: Parameters<typeof setCardStage>[1]) => void;
  onLose: (card: BoardCard) => void;
  onCancel: (card: BoardCard) => void;
  onStartFollowup: (card: BoardCard) => void;
  onLogFollowup: (card: BoardCard) => void;
  onToggleClinic: (card: BoardCard, toClinic: boolean) => void;
}) {
  // Fechamento e Fase 5 são derivados — o menu só age nas etapas do funil 4.
  const derived =
    card.column === "fechamento" ||
    card.column === "aguardando_iniciar" ||
    card.column === "tratamento_iniciado";
  if (derived) return null;

  const inFollowup = card.column === "follow_up";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-6 shrink-0"
            disabled={isPending}
            aria-label="Ações do cartão"
          >
            <MoreVertical className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Mover no funil</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {card.column !== "acontecendo_agora" && (
            <DropdownMenuItem onClick={() => onMove(card, "acontecendo_agora")}>
              <Play className="mr-2 size-3.5" />
              Iniciar apresentação
            </DropdownMenuItem>
          )}
          {card.column !== "apresentado" && (
            <DropdownMenuItem onClick={() => onMove(card, "apresentado")}>
              <Presentation className="mr-2 size-3.5" />
              {ROTULO_FINALIZAR}
            </DropdownMenuItem>
          )}
          {!inFollowup ? (
            <DropdownMenuItem onClick={() => onStartFollowup(card)}>
              <PhoneCall className="mr-2 size-3.5" />
              Iniciar follow-up
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuItem onClick={() => onLogFollowup(card)}>
                <PhoneCall className="mr-2 size-3.5" />
                Registrar tentativa
              </DropdownMenuItem>
              {card.followupByClinic ? (
                <DropdownMenuItem onClick={() => onToggleClinic(card, false)}>
                  <Building2 className="mr-2 size-3.5" />
                  Retomar do Consultor
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => onToggleClinic(card, true)}>
                  <Building2 className="mr-2 size-3.5" />
                  Liberar p/ a clínica
                </DropdownMenuItem>
              )}
            </>
          )}
          {card.column !== "a_apresentar" && (
            <DropdownMenuItem onClick={() => onMove(card, "a_apresentar")}>
              <ChevronRight className="mr-2 size-3.5" />
              Voltar para &quot;A apresentar&quot;
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onLose(card)}>
            <ThumbsDown className="mr-2 size-3.5 text-rose-600" />
            Marcar como perdido
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onCancel(card)}>
            <Ban className="mr-2 size-3.5 text-muted-foreground" />
            Cancelar
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Chip de filtro do Histórico. */
function FilterPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-2 py-0.5 text-xs transition-colors",
        active ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"
      )}
    >
      {label}
    </button>
  );
}
