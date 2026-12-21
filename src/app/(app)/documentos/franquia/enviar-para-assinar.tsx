"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileSignature, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PdfViewer } from "@/components/pdf-viewer";
import { formatBrDate } from "@/lib/dates";
import { formatCpf, formatPhone, isValidCpf } from "@/lib/masks";
import type { AlvoDoEnvio } from "@/lib/documentos/envio-da-franquia";
import type { PrepareResult, SendResult } from "@/lib/signatures/send";
import type { ResendSigner } from "@/lib/signatures/pacote";
import { LinksDeAssinatura } from "../../assinaturas/links-de-assinatura";
import {
  abrirEnvio,
  cancelarEnvio,
  concluirEnvio,
  descartarEnvioDaFranquia,
  linksDoEnvio,
  prepararEnvio,
  type JanelaDoEnvio,
} from "./envio-actions";

/**
 * "ENVIAR PARA ASSINAR" (DOC6b2, 5011): o contrato da franquia ou da parceria
 * a partir do modelo publicado. Três passos: o que o sistema não sabe (campos
 * do envio, vigência, quem assina), a pré-visualização do PDF e os links.
 */
export function EnviarParaAssinar({
  alvo,
  codigo,
  rotulo = "Enviar para assinar",
  pequeno = true,
}: {
  alvo: AlvoDoEnvio;
  /** O código FQ- (para atualizar a ficha); nulo na parceria. */
  codigo: string | null;
  rotulo?: string;
  pequeno?: boolean;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [janela, setJanela] = useState<JanelaDoEnvio | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [passo, setPasso] = useState<1 | 2 | 3>(1);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [vig, setVig] = useState({ inicio: "", fim: "", renovaSozinho: false, avisoPrevio: "" });
  const [rep, setRep] = useState({ name: "", cpf: "", email: "", phone: "" });
  const [testemunhas, setTestemunhas] = useState<string[]>([]);
  const [risarte, setRisarte] = useState<string | null>(null);
  const [preparado, setPreparado] = useState<Extract<PrepareResult, { ok: true }> | null>(null);
  const [enviado, setEnviado] = useState<Extract<SendResult, { ok: true }> | null>(null);
  const [isPending, startTransition] = useTransition();

  function abrir() {
    setAberto(true);
    setPasso(1);
    setErro(null);
    setPreparado(null);
    setEnviado(null);
    setJanela(null);
    startTransition(async () => {
      const r = await abrirEnvio(alvo);
      if (!r.ok) {
        setErro(r.error);
        return;
      }
      setJanela(r.janela);
      setCampos(Object.fromEntries(r.janela.camposDoEnvio.map((c) => [c.key, ""])));
      if (r.janela.ultimoRepresentante) setRep(r.janela.ultimoRepresentante);
      setRisarte(r.janela.risarte[0]?.key ?? null);
      setTestemunhas([]);
    });
  }

  function fechar(open: boolean) {
    if (open) return;
    const id = preparado && !enviado ? preparado.packageId : null;
    setAberto(false);
    if (id) startTransition(async () => void (await descartarEnvioDaFranquia({ packageId: id })));
    if (enviado) router.refresh();
  }

  const faltando: string[] = [];
  if (janela) {
    if (janela.faltaNaQualificacao.length > 0 && alvo.tipo === "franqueado") faltando.push(`Qualificação: ${janela.faltaNaQualificacao.join(", ")}`);
    for (const c of janela.camposDoEnvio) if (!(campos[c.key] ?? "").trim()) faltando.push(c.label);
    if (janela.pedeVigencia && !vig.inicio) faltando.push("Início da vigência");
    if (alvo.tipo === "parceiro") {
      if (!rep.name.trim()) faltando.push("Nome de quem assina pelo parceiro");
      if (!isValidCpf(rep.cpf)) faltando.push("CPF válido de quem assina pelo parceiro");
      if (!rep.email.trim() && rep.phone.replace(/\D/g, "").length < 10) faltando.push("E-mail ou celular de quem assina pelo parceiro");
    } else if (janela.assinante && (!janela.assinante.cpfOk || !janela.assinante.temContato)) {
      faltando.push(`${janela.assinante.name}: precisa de CPF válido e de e-mail ou celular no cadastro`);
    }
    if (testemunhas.length < janela.witnessCount) faltando.push(janela.witnessCount === 1 ? "A testemunha" : `As ${janela.witnessCount} testemunhas`);
    if (janela.semRepresentanteDaRisarte) faltando.push("Quem assina pela Risarte (o modelo pede alguém que não está cadastrado)");
  }

  function preparar() {
    if (!janela) return;
    startTransition(async () => {
      const r = await prepararEnvio({
        alvo,
        camposDoEnvio: campos,
        vigencia: janela.pedeVigencia ? vig : null,
        witnessKeys: testemunhas,
        representativeKey: risarte,
        representanteDoParceiro: alvo.tipo === "parceiro" ? rep : null,
      });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setPreparado(r);
      setPasso(2);
    });
  }

  function enviar() {
    if (!preparado) return;
    startTransition(async () => {
      const r = await concluirEnvio({ packageId: preparado.packageId, codigo });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setEnviado(r);
      setPasso(3);
      toast.success(`Enviado para assinatura: ${r.number}.`);
    });
  }

  const elegiveis = janela?.staff.filter((s) => s.hasCpf && s.hasContact) ?? [];

  return (
    <>
      <Button size={pequeno ? "sm" : "default"} variant="outline" onClick={abrir}>
        <FileSignature className="mr-1 size-4" />
        {rotulo}
      </Button>
      <Dialog open={aberto} onOpenChange={fechar}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{janela ? `${janela.modeloNome} (${janela.typeCode})` : "Enviar para assinar"}</DialogTitle>
            <DialogDescription>
              {janela
                ? `Para ${janela.parte}. Modelo publicado, versão ${janela.modeloVersao}. O contrato assinado entra sozinho no documento.`
                : "Lendo o modelo e os dados…"}
            </DialogDescription>
          </DialogHeader>

          {erro && <p className="text-sm text-destructive">{erro}</p>}
          {!janela && !erro && <Loader2 className="size-5 animate-spin text-muted-foreground" />}

          {janela && passo === 1 && (
            <div className="space-y-4 text-sm">
              {janela.zapsign.fake && (
                <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                  Ambiente de teste: a ZapSign é simulada. Ninguém recebe nada e os links não abrem.
                </p>
              )}
              {janela.camposDoEnvio.length > 0 && (
                <fieldset className="space-y-2">
                  <legend className="font-medium">O que o sistema não sabe</legend>
                  {janela.camposDoEnvio.map((c) => (
                    <div key={c.key} className="space-y-1">
                      <Label htmlFor={`env-${c.key}`}>{c.label}</Label>
                      <textarea className="w-full rounded-md border bg-background p-2 text-sm"
                        id={`env-${c.key}`}
                        rows={2}
                        maxLength={500}
                        value={campos[c.key] ?? ""}
                        onChange={(e) => setCampos((x) => ({ ...x, [c.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </fieldset>
              )}
              {janela.pedeVigencia && (
                <fieldset className="space-y-2">
                  <legend className="font-medium">Vigência do contrato</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="env-inicio">Início</Label>
                      <Input id="env-inicio" type="date" value={vig.inicio} onChange={(e) => setVig((v) => ({ ...v, inicio: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="env-fim">Fim (vazio = prazo indeterminado)</Label>
                      <Input id="env-fim" type="date" value={vig.fim} onChange={(e) => setVig((v) => ({ ...v, fim: e.target.value }))} />
                    </div>
                  </div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={vig.renovaSozinho} onChange={(e) => setVig((v) => ({ ...v, renovaSozinho: e.target.checked }))} />
                    Renova sozinho no fim do período
                  </label>
                  {vig.renovaSozinho && (
                    <div className="space-y-1">
                      <Label htmlFor="env-aviso">Aviso prévio para não renovar (dias)</Label>
                      <Input id="env-aviso" inputMode="numeric" value={vig.avisoPrevio} onChange={(e) => setVig((v) => ({ ...v, avisoPrevio: e.target.value.replace(/\D/g, "") }))} />
                    </div>
                  )}
                </fieldset>
              )}
              {alvo.tipo === "parceiro" ? (
                <fieldset className="space-y-2">
                  <legend className="font-medium">Quem assina pelo parceiro</legend>
                  {janela.ultimoRepresentante && <p className="text-xs text-muted-foreground">Sugestão: o último representante usado com este parceiro.</p>}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="rep-nome">Nome</Label>
                      <Input id="rep-nome" value={rep.name} onChange={(e) => setRep((r) => ({ ...r, name: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="rep-cpf">CPF</Label>
                      <Input id="rep-cpf" value={rep.cpf} onChange={(e) => setRep((r) => ({ ...r, cpf: formatCpf(e.target.value) }))} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="rep-email">E-mail</Label>
                      <Input id="rep-email" type="email" value={rep.email} onChange={(e) => setRep((r) => ({ ...r, email: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="rep-cel">Celular</Label>
                      <Input id="rep-cel" value={rep.phone} onChange={(e) => setRep((r) => ({ ...r, phone: formatPhone(e.target.value) }))} />
                    </div>
                  </div>
                </fieldset>
              ) : (
                <p>
                  Assina pelo franqueado: <span className="font-medium">{janela.assinante?.name ?? "falta o representante legal (Qualificação)"}</span>.
                </p>
              )}
              {janela.witnessCount > 0 && (
                <fieldset className="space-y-1">
                  <legend className="font-medium">
                    Testemunhas ({testemunhas.length} de {janela.witnessCount}), da equipe da franqueadora
                  </legend>
                  {elegiveis.length === 0 && <p className="text-muted-foreground">Ninguém da equipe da franqueadora tem CPF válido e contato no cadastro.</p>}
                  <div className="grid gap-1 sm:grid-cols-2">
                    {elegiveis.map((s) => (
                      <label key={s.key} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={testemunhas.includes(s.key)}
                          disabled={!testemunhas.includes(s.key) && testemunhas.length >= janela.witnessCount}
                          onChange={(e) => setTestemunhas((t) => (e.target.checked ? [...t, s.key] : t.filter((k) => k !== s.key)))}
                        />
                        {s.name} <span className="text-xs text-muted-foreground">({s.roleLabel})</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {janela.risarte.length > 0 && (
                <div className="space-y-1">
                  <Label htmlFor="env-risarte">Assina pela Risarte (por último)</Label>
                  <select
                    id="env-risarte"
                    className="h-9 w-full rounded-md border bg-background px-2"
                    value={risarte ?? ""}
                    onChange={(e) => setRisarte(e.target.value)}
                  >
                    {janela.risarte.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name} ({r.roleLabel})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {faltando.length > 0 && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                  <p className="font-medium">O que falta para enviar</p>
                  <ul className="mt-1 list-disc pl-5">
                    {faltando.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                O link vale {janela.expiryDays} dias. Cada pessoa só recebe a vez depois que a anterior assinou.
              </p>
            </div>
          )}

          {passo === 2 && preparado && (
            <div className="space-y-2 text-sm">
              <p>
                <span className="font-mono font-medium">{preparado.number}</span> · {preparado.pageCount} página{preparado.pageCount === 1 ? "" : "s"} · válido até{" "}
                {formatBrDate(preparado.expiresAt)} · autenticação {preparado.authReason}.
              </p>
              <div className="h-[52vh]">
                <PdfViewer url={preparado.previewUrl} />
              </div>
              <ul className="text-xs text-muted-foreground">
                {preparado.signers.map((s, i) => (
                  <li key={i}>
                    {s.order_group}º — {s.name} ({s.qualification})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {passo === 3 && enviado && (
            <LinksDeAssinatura
              links={enviado.links.map((l, i) => ({
                key: String(i),
                name: l.name,
                qualification: l.qualification,
                orderGroup: l.order_group,
                notYet: l.order_group !== 1,
                signUrl: l.signUrl,
                phone: l.phone,
                message: l.message,
              }))}
            />
          )}

          <DialogFooter className="gap-2">
            {passo === 1 && (
              <>
                <Button variant="outline" onClick={() => fechar(false)}>
                  Cancelar
                </Button>
                <Button disabled={!janela || isPending || faltando.length > 0} onClick={preparar}>
                  {isPending && <Loader2 className="mr-1 size-4 animate-spin" />}
                  Gerar a pré-visualização
                </Button>
              </>
            )}
            {passo === 2 && (
              <>
                <Button
                  variant="outline"
                  disabled={isPending}
                  onClick={() => {
                    const id = preparado?.packageId;
                    setPreparado(null);
                    setPasso(1);
                    if (id) startTransition(async () => void (await descartarEnvioDaFranquia({ packageId: id })));
                  }}
                >
                  Voltar
                </Button>
                <Button disabled={isPending || !janela?.zapsign.configured} onClick={enviar}>
                  {isPending ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Send className="mr-1 size-4" />}
                  Enviar para assinatura
                </Button>
              </>
            )}
            {passo === 3 && <Button onClick={() => fechar(false)}>Concluir</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** O envio aberto (L9): ver os links de quem falta e cancelar com motivo. */
export function EnvioEmAndamento({ packageId, numero, situacao, codigo }: { packageId: string; numero: string; situacao: string; codigo: string | null }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [links, setLinks] = useState<ResendSigner[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [isPending, startTransition] = useTransition();

  function abrir() {
    setAberto(true);
    setErro(null);
    setLinks(null);
    startTransition(async () => {
      const r = await linksDoEnvio({ packageId });
      if (!r.ok) setErro(r.error);
      else setLinks(r.signers);
    });
  }

  function cancelar() {
    startTransition(async () => {
      const r = await cancelarEnvio({ packageId, motivo, codigo });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`Envio ${numero} cancelado.`);
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="ghost" onClick={abrir} title="Ver os links e cancelar">
        <span className="font-mono">{numero}</span>
        <span className="ml-1 text-xs text-muted-foreground">({situacao})</span>
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Envio {numero}</DialogTitle>
            <DialogDescription>Quem ainda falta assinar, com o link de cada um. Para mudar o texto ou quem assina, cancele e envie de novo.</DialogDescription>
          </DialogHeader>
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          {!links && !erro && <Loader2 className="size-5 animate-spin text-muted-foreground" />}
          {links && links.length === 0 && <p className="text-sm text-muted-foreground">Ninguém com link pendente.</p>}
          {links && links.length > 0 && (
            <LinksDeAssinatura
              links={links.map((l) => ({
                key: l.id,
                name: l.name,
                qualification: l.qualification,
                orderGroup: l.orderGroup,
                notYet: !l.isTurn,
                signUrl: l.signUrl,
                phone: l.phone,
                message: l.message,
                lastNotifiedAt: l.lastNotifiedAt,
              }))}
            />
          )}
          <div className="space-y-1 border-t pt-3">
            <Label htmlFor="cancelar-motivo">Cancelar este envio (motivo)</Label>
            <textarea className="w-full rounded-md border bg-background p-2 text-sm" id="cancelar-motivo" rows={2} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="destructive" disabled={isPending || motivo.trim().length < 5} onClick={cancelar}>
              {isPending ? <Loader2 className="mr-1 size-4 animate-spin" /> : <X className="mr-1 size-4" />}
              Cancelar o envio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
