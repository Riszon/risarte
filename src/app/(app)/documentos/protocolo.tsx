"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, FileClock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { TIPOS_DE_ARQUIVO, recusaDoArquivo } from "@/lib/documentos/regras";
import { abrirProtocolo, prepararProtocolo, registrarProtocolo } from "./actions";

const BUCKET = "documentos";

/**
 * ANEXAR O PROTOCOLO DE RENOVAÇÃO (DOC2, E4). Num documento a vencer ou
 * vencido: o pedido de renovação já foi feito ao órgão. Os avisos param por
 * até 90 dias; quando o documento renovado chega, o protocolo se encerra.
 */
export function AnexarProtocolo({ documentId, nomeDoTipo, hoje }: { documentId: string; nomeDoTipo: string; hoje: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [numero, setNumero] = useState("");
  const [orgao, setOrgao] = useState("");
  const [dataDoPedido, setDataDoPedido] = useState("");

  function enviar() {
    if (!arquivo) return void toast.error("Anexe o comprovante do protocolo.");
    const recusa = recusaDoArquivo(arquivo);
    if (recusa) return void toast.error(recusa);
    if (!numero.trim()) return void toast.error("Informe o número do protocolo.");
    if (!dataDoPedido) return void toast.error("Informe a data do pedido.");
    if (dataDoPedido > hoje) return void toast.error("A data do pedido não pode ser no futuro.");

    iniciar(async () => {
      const prep = await prepararProtocolo({ documentId, arquivo: { tipo: arquivo.type, tamanho: arquivo.size } });
      if (!prep.ok) return void toast.error(prep.error);
      const { error } = await createClient()
        .storage.from(BUCKET)
        .uploadToSignedUrl(prep.path, prep.token, arquivo, { contentType: arquivo.type });
      if (error) return void toast.error("O arquivo não subiu. Confira a conexão e tente de novo.");
      const r = await registrarProtocolo({
        documentId,
        path: prep.path,
        nomeDoArquivo: arquivo.name,
        tipoDoArquivo: arquivo.type,
        tamanho: arquivo.size,
        numero,
        orgao: orgao || null,
        dataDoPedido,
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Protocolo anexado: os avisos param por até 90 dias.");
      setArquivo(null);
      setNumero("");
      setOrgao("");
      setDataDoPedido("");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="xs" variant="outline" onClick={() => setAberto(true)}>
        <FileClock className="size-3.5" />
        Anexar protocolo
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Protocolo de renovação: {nomeDoTipo}</DialogTitle>
            <DialogDescription>
              Use quando a renovação já foi pedida ao órgão. O documento fica &quot;Em renovação&quot; e os avisos param por
              até 90 dias. Quando o documento renovado chegar, envie-o como versão nova.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="prot-arquivo">Comprovante do protocolo</Label>
              <Input
                id="prot-arquivo"
                type="file"
                accept={Object.keys(TIPOS_DE_ARQUIVO).join(",")}
                onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="prot-numero">Número do protocolo</Label>
                <Input id="prot-numero" value={numero} onChange={(e) => setNumero(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="prot-data">Data do pedido</Label>
                <Input id="prot-data" type="date" max={hoje} value={dataDoPedido} onChange={(e) => setDataDoPedido(e.target.value)} />
              </div>
              <div className="col-span-2 grid gap-1.5">
                <Label htmlFor="prot-orgao">Órgão</Label>
                <Input id="prot-orgao" value={orgao} onChange={(e) => setOrgao(e.target.value)} placeholder="Ex.: Vigilância Sanitária de Londrina" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button disabled={pendente} onClick={enviar}>
              {pendente ? "Enviando…" : "Anexar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Abre o comprovante do protocolo por um link temporário (5 minutos). */
export function AbrirProtocolo({ renewalId }: { renewalId: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await abrirProtocolo(renewalId);
          if (!r.ok) return void toast.error(r.error);
          window.open(r.url, "_blank", "noopener,noreferrer");
        })
      }
    >
      <ExternalLink className="size-3.5" />
      {pendente ? "Abrindo…" : "Abrir protocolo"}
    </Button>
  );
}
