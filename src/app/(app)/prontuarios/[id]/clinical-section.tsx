"use client";

import {
  AndamentoDoEnvioView,
  AvisoDeNaoEnviados,
  useAvisoAoSair,
  type AndamentoDoEnvio,
} from "@/components/envio-de-arquivos";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  FolderClock,
  Paperclip,
  Pencil,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import {
  CLINICAL_BUCKET,
  CLINICAL_MEDIA_KINDS,
  CLINICAL_MEDIA_LABELS,
  evaluationLabel,
  evaluationShortLabel,
  type ClinicalMediaItem,
  type ClinicalMediaKind,
  type ClinicalNoteItem,
  type ConsentInfo,
  type EvaluationRound,
} from "@/lib/clinical";
import {
  addClinicalNote,
  addExternalMedia,
  editClinicalNote,
  openNewEvaluation,
  recordClinicalMedia,
  recordConsent,
} from "./clinical-actions";
import { BotaoDeGravacao } from "@/components/botao-de-gravacao";
import { MediaGallery } from "./media-gallery";
import { sendToPlanningCenter } from "../../jornada/actions";
import { decidirEnvio, pararGravacaoDoCliente } from "@/lib/gravacao";
import { AppointmentFormDialog } from "../../agenda/appointment-form-dialog";
import type { AgendaFormConfig } from "../../agenda/actions";
import type { StaffOption } from "@/lib/appointments";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BRAZIL_TIME_ZONE } from "@/lib/dates";

export type { ConsentInfo, ClinicalNoteItem, ClinicalMediaItem };

/** Crypto-safe id that also works in non-secure contexts (LAN IP, etc.). */
function randomId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function guessKind(file: File): ClinicalMediaKind {
  const t = file.type;
  const n = file.name.toLowerCase();
  if (t.startsWith("audio/")) return "audio";
  if (t.startsWith("video/")) return "video";
  if (
    t.startsWith("image/") ||
    /\.(jpe?g|png|gif|webp|bmp|tiff?|heic|heif)$/i.test(n)
  ) {
    return "photo";
  }
  if (t === "application/pdf" || n.endsWith(".pdf")) return "exam";
  return "document";
}

/** iPhone HEIC photos don't render in browsers — convert to JPEG on upload. */
async function maybeConvertHeic(
  file: File
): Promise<{ blob: Blob; name: string; type: string }> {
  const isHeic =
    /image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  if (!isHeic) {
    return {
      blob: file,
      name: file.name,
      type: file.type || "application/octet-stream",
    };
  }
  try {
    const heic2any = (await import("heic2any")).default;
    const out = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.85,
    });
    const blob = (Array.isArray(out) ? out[0] : out) as Blob;
    return {
      blob,
      name: file.name.replace(/\.(heic|heif)$/i, ".jpg"),
      type: "image/jpeg",
    };
  } catch {
    // Conversion failed → upload the original; the gallery still lists it.
    return {
      blob: file,
      name: file.name,
      type: file.type || "application/octet-stream",
    };
  }
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: BRAZIL_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const selectClass =
  "h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm";

export function ClinicalSection({
  clientId,
  clientName,
  clinicId,
  canEdit,
  consent,
  notes,
  media,
  evaluations = [],
  canSendToPlanning,
  anamnesisBlocksPlanning = false,
  anamnesisBlockMessage = "",
  canSchedulePresentation = false,
  scheduleStaff = [],
  scheduleConfig,
  scheduleClinicId,
}: {
  clientId: string;
  clientName: string;
  clinicId: string;
  canEdit: boolean;
  consent: ConsentInfo | null;
  notes: ClinicalNoteItem[];
  media: ClinicalMediaItem[];
  /** Fase 3: rodadas de avaliação/reavaliação (mais nova primeiro). */
  evaluations?: EvaluationRound[];
  canSendToPlanning: boolean;
  /** A4: bloqueia o envio ao Planejamento até a anamnese estar preenchida/atualizada. */
  anamnesisBlocksPlanning?: boolean;
  anamnesisBlockMessage?: string;
  /** H3.10: quem opera a ficha pode agendar a apresentação (recepção/SDR). */
  canSchedulePresentation?: boolean;
  scheduleStaff?: StaffOption[];
  scheduleConfig?: AgendaFormConfig;
  scheduleClinicId?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<{ file: File; kind: ClinicalMediaKind }[]>(
    []
  );
  // AP226 (OC-00054): o andamento do envio e o aviso ao sair com algo não salvo.
  const [andamento, setAndamento] = useState<AndamentoDoEnvio>(null);
  useAvisoAoSair(picked.length > 0 || andamento !== null);
  const [linkKind, setLinkKind] = useState<ClinicalMediaKind>("scan");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  // H3.10: pop-up para agendar a apresentação após enviar ao Planejamento.
  const [showSchedulePrompt, setShowSchedulePrompt] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Fase 3 — filtro por rodada de avaliação (null = todas).
  const [roundFilter, setRoundFilter] = useState<string | null>(null);
  const evalById = new Map(evaluations.map((e) => [e.id, e]));
  const openRound = evaluations.find((e) => e.status === "open") ?? null;
  const shownNotes =
    roundFilter === null
      ? notes
      : notes.filter((n) => n.evaluationId === roundFilter);
  const shownMedia =
    roundFilter === null
      ? media
      : media.filter((m) => m.evaluationId === roundFilter);

  function startReevaluation() {
    startTransition(async () => {
      const r = await openNewEvaluation(clientId, "reavaliacao");
      if (r.ok) {
        toast.success("Nova reavaliação iniciada. A coleta agora entra nela.");
        setRoundFilter(null);
        router.refresh();
      } else {
        toast.error(r.error ?? "Não foi possível iniciar a reavaliação.");
      }
    });
  }

  function run(
    action: () => Promise<{ ok: boolean; error?: string }>,
    msg: string
  ) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(msg);
        router.refresh();
      } else {
        toast.error(result.error ?? "Algo deu errado.");
      }
    });
  }

  function saveNote() {
    startTransition(async () => {
      const result = await addClinicalNote(clientId, note);
      if (result.ok) {
        toast.success("Consideração salva.");
        setNote("");
        router.refresh();
      } else {
        toast.error(result.error ?? "Algo deu errado.");
      }
    });
  }

  function saveEdit(id: string) {
    startTransition(async () => {
      const result = await editClinicalNote(id, editingBody);
      if (result.ok) {
        toast.success("Consideração atualizada.");
        setEditingId(null);
        router.refresh();
      } else {
        toast.error(result.error ?? "Algo deu errado.");
      }
    });
  }

  function onPick(list: FileList | null) {
    if (!list || list.length === 0) return;
    const items = Array.from(list).map((file) => ({
      file,
      kind: guessKind(file),
    }));
    setPicked((prev) => [...prev, ...items]);
  }

  function handleUploadAll() {
    if (picked.length === 0) return;
    startTransition(async () => {
      const supabase = createBrowserClient();
      let okCount = 0;
      const enviados = new Set<number>();
      for (const [indice, item] of picked.entries()) {
        setAndamento({ atual: indice + 1, total: picked.length, nome: item.file.name });
        try {
          const conv = await maybeConvertHeic(item.file);
          const safe = conv.name.replace(/[^\w.\-]+/g, "_");
          const path = `${clinicId}/${clientId}/${randomId()}-${safe}`;
          const { error: upErr } = await supabase.storage
            .from(CLINICAL_BUCKET)
            .upload(path, conv.blob, {
              contentType: conv.type || undefined,
            });
          if (upErr) {
            toast.error(`${item.file.name}: ${upErr.message}`);
            continue;
          }
          const result = await recordClinicalMedia(clientId, {
            kind: item.kind,
            storagePath: path,
            originalName: conv.name,
            contentType: conv.type || "application/octet-stream",
            sizeBytes: conv.blob.size,
          });
          if (result.ok) {
            okCount += 1;
            enviados.add(indice);
          } else {
            toast.error(`${item.file.name}: ${result.error}`);
            await supabase.storage.from(CLINICAL_BUCKET).remove([path]);
          }
        } catch (e) {
          toast.error(
            `${item.file.name}: ${e instanceof Error ? e.message : "erro inesperado"}`
          );
        }
      }
      setAndamento(null);
      if (okCount > 0) {
        toast.success(
          okCount === 1 ? "Arquivo enviado." : `${okCount} arquivos enviados.`
        );
        // Fica na lista só o que NÃO foi salvo, para tentar de novo.
        setPicked((prev) => prev.filter((_, i) => !enviados.has(i)));
        router.refresh();
      } else {
        toast.error("Nenhum arquivo foi salvo. Confira os avisos acima e tente de novo.");
      }
    });
  }

  function addLink() {
    startTransition(async () => {
      const result = await addExternalMedia(clientId, {
        kind: linkKind,
        url: linkUrl,
        label: linkLabel,
      });
      if (result.ok) {
        toast.success("Link adicionado.");
        setLinkUrl("");
        setLinkLabel("");
        router.refresh();
      } else {
        toast.error(result.error ?? "Algo deu errado.");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Avaliação clínica</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Consent gate (LGPD). */}
        {consent ? (
          <p className="flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-2 text-sm text-emerald-800">
            <ShieldCheck className="size-4 shrink-0" />
            Consentimento registrado em {fmtDateTime(consent.grantedAt)}
            {consent.recordedByName ? ` por ${consent.recordedByName}` : ""}.
          </p>
        ) : canEdit ? (
          <div className="space-y-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
            <p className="flex items-center gap-2 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              Registre o consentimento do paciente (TCLE + termo LGPD) antes de
              coletar fotos, exames ou considerações.
            </p>
            <Button
              size="sm"
              disabled={isPending}
              onClick={() =>
                run(() => recordConsent(clientId), "Consentimento registrado.")
              }
            >
              Registrar consentimento do paciente
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Consentimento ainda não registrado.
          </p>
        )}

        {/* Data collection (only after consent, only for the coordinator). */}
        {canEdit && consent && (
          <div className="space-y-4">
            {/* Multi-file upload. */}
            <div className="space-y-2">
              <Label>Arquivos (fotos, radiografias, exames, vídeos...)</Label>
              <input
                ref={fileRef}
                type="file"
                multiple
                onChange={(e) => {
                  onPick(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
              >
                <Paperclip className="mr-1 size-4" />
                Escolher arquivos
              </Button>
              {picked.length > 0 && (
                <ul className="space-y-1.5 rounded-md border p-2">
                  {picked.map((item, index) => (
                    <li
                      key={index}
                      className="flex flex-wrap items-center gap-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {item.file.name}{" "}
                        <span className="text-xs text-muted-foreground">
                          ({fmtSize(item.file.size)})
                        </span>
                      </span>
                      <select
                        value={item.kind}
                        onChange={(e) =>
                          setPicked((prev) =>
                            prev.map((p, i) =>
                              i === index
                                ? { ...p, kind: e.target.value as ClinicalMediaKind }
                                : p
                            )
                          )
                        }
                        className={selectClass}
                      >
                        {CLINICAL_MEDIA_KINDS.map((k) => (
                          <option key={k} value={k}>
                            {CLINICAL_MEDIA_LABELS[k]}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remover da lista"
                        disabled={isPending}
                        onClick={() =>
                          setPicked((prev) => prev.filter((_, i) => i !== index))
                        }
                      >
                        <X className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {!andamento && (
                <AvisoDeNaoEnviados
                  quantidade={picked.length}
                  botao={picked.length > 1 ? `Enviar ${picked.length} arquivos` : "Enviar arquivo"}
                />
              )}
              {andamento ? (
                <AndamentoDoEnvioView andamento={andamento} />
              ) : (
                <Button
                  size="sm"
                  disabled={picked.length === 0 || isPending}
                  onClick={handleUploadAll}
                >
                  {picked.length > 1 ? `Enviar ${picked.length} arquivos` : "Enviar arquivo"}
                </Button>
              )}
            </div>

            {/* External link (e.g. a 3D scan link). */}
            <div className="space-y-2">
              <Label>Adicionar link (ex.: escaneamento)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={linkKind}
                  onChange={(e) =>
                    setLinkKind(e.target.value as ClinicalMediaKind)
                  }
                  className={selectClass}
                >
                  {CLINICAL_MEDIA_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {CLINICAL_MEDIA_LABELS[k]}
                    </option>
                  ))}
                </select>
                <Input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="max-w-xs"
                />
                <Input
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="Descrição (opcional)"
                  className="max-w-[180px]"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!linkUrl.trim() || isPending}
                  onClick={addLink}
                >
                  Adicionar link
                </Button>
              </div>
            </div>

            {/* Audio recording. */}
            <div className="space-y-2">
              <Label>Gravação da consulta</Label>
              <BotaoDeGravacao
                clientId={clientId}
                clinicId={clinicId}
                clientName={clientName}
              />
              <p className="text-xs text-muted-foreground">
                Permitida após o consentimento. Fica guardada de forma privada,
                junto dos demais arquivos.
              </p>
            </div>

            {/* New consideration. */}
            <div className="space-y-2">
              <Label htmlFor="clinical-note">Considerações clínicas</Label>
              <textarea
                id="clinical-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Observações da avaliação..."
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!note.trim() || isPending}
                onClick={saveNote}
              >
                Salvar consideração
              </Button>
            </div>

            {canSendToPlanning &&
              (anamnesisBlocksPlanning ? (
                <div className="space-y-1">
                  <Button disabled>
                    <ArrowRight className="mr-1 size-4" />
                    Enviar ao Centro de Planejamento
                  </Button>
                  <p className="flex items-center gap-1.5 text-xs text-destructive">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    {anamnesisBlockMessage}
                  </p>
                </div>
              ) : (
                <Button
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      // OC-00086: o áudio para e é salvo ANTES de enviar.
                      const d = decidirEnvio(await pararGravacaoDoCliente(clientId));
                      if (d?.bloqueia) {
                        toast.error(d.aviso, { duration: 10_000 });
                        return;
                      }
                      if (d) toast.info(d.aviso);
                      const result = await sendToPlanningCenter(clientId);
                      if (result.ok) {
                        toast.success(
                          `${clientName} enviado(a) ao Centro de Planejamento.`
                        );
                        // H3.10: abre o pop-up para agendar a apresentação.
                        setShowSchedulePrompt(true);
                        router.refresh();
                      } else {
                        toast.error(result.error ?? "Algo deu errado.");
                      }
                    })
                  }
                >
                  <ArrowRight className="mr-1 size-4" />
                  Enviar ao Centro de Planejamento
                </Button>
              ))}
          </div>
        )}

        {/* H3.10: após enviar ao Planejamento, agendar a apresentação comercial. */}
        <Dialog open={showSchedulePrompt} onOpenChange={setShowSchedulePrompt}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Agendar apresentação comercial</DialogTitle>
              <DialogDescription>
                {clientName} passou pela avaliação e foi ao Centro de
                Planejamento. Agende agora a apresentação online do plano com o
                Consultor Comercial.
              </DialogDescription>
            </DialogHeader>
            {canSchedulePresentation && scheduleClinicId ? (
              <div className="flex flex-wrap gap-2">
                <AppointmentFormDialog
                  clients={[{ id: clientId, full_name: clientName }]}
                  staff={scheduleStaff}
                  config={scheduleConfig}
                  initialClientId={clientId}
                  fixedClinicId={scheduleClinicId}
                  onOpenChange={(o) => {
                    if (o) setShowSchedulePrompt(false);
                  }}
                  trigger={<Button>Agendar apresentação agora</Button>}
                />
                <Button
                  variant="outline"
                  onClick={() => setShowSchedulePrompt(false)}
                >
                  Agendar depois
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="rounded-md border border-gold/40 bg-gold/5 p-2 text-sm">
                  A Recepção foi avisada para agendar a apresentação comercial
                  com o Consultor.
                </p>
                <DialogFooter>
                  <Button onClick={() => setShowSchedulePrompt(false)}>
                    Entendi
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Fase 3 — rodadas de avaliação: cabeçalho + filtro por rodada. */}
        {evaluations.length > 0 && (
          <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <FolderClock className="size-4 text-muted-foreground" />
              <span className="text-sm font-medium">
                {openRound
                  ? `Rodada atual: ${evaluationLabel(openRound)}`
                  : "Avaliações"}
              </span>
              {openRound && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  aberta
                </span>
              )}
              {canEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto"
                  disabled={isPending}
                  onClick={startReevaluation}
                >
                  <Plus className="mr-1 size-4" />
                  Iniciar reavaliação
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRoundFilter(null)}
                className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  roundFilter === null
                    ? "border-primary bg-primary/10 text-primary"
                    : "hover:bg-muted"
                }`}
              >
                Todas ({notes.length + media.length})
              </button>
              {evaluations.map((e) => {
                const count =
                  notes.filter((n) => n.evaluationId === e.id).length +
                  media.filter((m) => m.evaluationId === e.id).length;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setRoundFilter(e.id)}
                    title={evaluationLabel(e)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      roundFilter === e.id
                        ? "border-primary bg-primary/10 text-primary"
                        : "hover:bg-muted"
                    }`}
                  >
                    {evaluationShortLabel(e)} ({count})
                    {e.status === "open" ? " · aberta" : ""}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Media gallery: grouped by category, photo lightbox, inline previews. */}
        <MediaGallery media={shownMedia} canEdit={canEdit} />

        {/* Considerations list (editable). */}
        {shownNotes.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="text-sm font-medium">Considerações</h3>
            <ul className="space-y-1.5">
              {shownNotes.map((n) => (
                <li key={n.id} className="rounded-md border p-2 text-sm">
                  {editingId === n.id ? (
                    <div className="space-y-2">
                      <textarea
                        value={editingBody}
                        onChange={(e) => setEditingBody(e.target.value)}
                        rows={3}
                        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() => saveEdit(n.id)}
                        >
                          Salvar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingId(null)}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <p className="whitespace-pre-wrap">{n.body}</p>
                        {canEdit && !n.locked && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Editar consideração"
                            onClick={() => {
                              setEditingId(n.id);
                              setEditingBody(n.body);
                            }}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
                        {n.evaluationId && evalById.has(n.evaluationId) && (
                          <span className="mr-1 rounded-full border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
                            {evaluationShortLabel(evalById.get(n.evaluationId)!)}
                          </span>
                        )}
                        <span>
                          {fmtDateTime(n.createdAt)}
                          {n.authorName ? ` · ${n.authorName}` : ""}
                          {n.clinicName ? ` · ${n.clinicName}` : ""}
                          {n.updatedAt
                            ? ` · editado em ${fmtDateTime(n.updatedAt)}${
                                n.editedByName ? ` por ${n.editedByName}` : ""
                              }`
                            : ""}
                        </span>
                      </p>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
