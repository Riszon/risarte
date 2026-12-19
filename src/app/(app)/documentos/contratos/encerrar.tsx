"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
import { encerrarContrato } from "../actions";

const CAMPO = "grid gap-1.5 text-sm";
const SELECT = "h-9 rounded-lg border border-input bg-background px-2 text-sm";

/**
 * ENCERRAR OU RESCINDIR um contrato (DOC6a, J7). A versão em vigor ganha o
 * encerramento (que não se edita) e o checklist volta a pedir um contrato
 * novo. Quem decide é o banco (`doc_contract_close`).
 */
export function EncerrarContrato({ documentId, codigo, hoje }: { documentId: string; codigo: string; hoje: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [tipo, setTipo] = useState<"encerrado" | "rescindido">("encerrado");
  const [quando, setQuando] = useState(hoje);
  const [motivo, setMotivo] = useState("");

  function salvar() {
    if (!quando) return void toast.error("Informe a data.");
    if (motivo.trim().length < 5) return void toast.error("Escreva o motivo.");
    iniciar(async () => {
      const r = await encerrarContrato(documentId, tipo, quando, motivo.trim());
      if (!r.ok) return void toast.error(r.error);
      toast.success(tipo === "rescindido" ? "Contrato rescindido." : "Contrato encerrado.");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        Encerrar contrato
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Encerrar {codigo}</DialogTitle>
            <DialogDescription>
              O contrato fica no histórico, marcado como encerrado ou rescindido. Se ele é exigido, o checklist volta a
              pedir um contrato novo. O encerramento não se desfaz: para um contrato novo, envie uma versão nova.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <label className={CAMPO}>
              <span>O que aconteceu</span>
              <select className={SELECT} value={tipo} onChange={(e) => setTipo(e.target.value as "encerrado" | "rescindido")}>
                <option value="encerrado">Encerrado (chegou ao fim)</option>
                <option value="rescindido">Rescindido (terminou antes do fim)</option>
              </select>
            </label>
            <label className={CAMPO}>
              <span>Em que data</span>
              <Input type="date" max={hoje} value={quando} onChange={(e) => setQuando(e.target.value)} />
            </label>
            <label className={CAMPO}>
              <span>Motivo</span>
              <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={pendente} onClick={salvar}>
              {pendente ? "Salvando…" : "Encerrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
