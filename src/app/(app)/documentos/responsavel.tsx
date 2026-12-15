"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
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
import { definirResponsavel } from "./actions";

/**
 * O RESPONSÁVEL PELO ITEM (DOC2, E6): uma pessoa da unidade que recebe todos
 * os avisos deste documento, além do Gerente. Só aparece quem vê o módulo.
 */
export function DefinirResponsavel({
  clinicId,
  typeId,
  nomeDoTipo,
  atual,
  candidatos,
}: {
  clinicId: string;
  typeId: string;
  nomeDoTipo: string;
  atual: string | null;
  candidatos: { user_id: string; full_name: string }[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState(atual ?? "");
  const [pendente, iniciar] = useTransition();

  function salvar() {
    iniciar(async () => {
      const r = await definirResponsavel(clinicId, typeId, escolhido || null);
      if (!r.ok) return void toast.error(r.error);
      toast.success(escolhido ? "Responsável definido." : "Responsável retirado.");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="xs" variant="ghost" onClick={() => setAberto(true)} title="Quem recebe os avisos deste documento">
        <UserRound className="size-3.5" />
        Responsável
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Responsável: {nomeDoTipo}</DialogTitle>
            <DialogDescription>
              Recebe todos os avisos deste documento (vencimento, devolução, protocolo), além do Gerente. Aparecem só as
              pessoas da unidade com acesso ao módulo Documentos.
            </DialogDescription>
          </DialogHeader>
          {candidatos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Ninguém desta unidade tem acesso ao módulo ainda. O acesso é liberado em Administração → Permissões.
            </p>
          ) : (
            <label className="grid gap-1.5 text-sm">
              Pessoa
              <select
                className="rounded-md border bg-background px-2 py-1.5"
                value={escolhido}
                onChange={(e) => setEscolhido(e.target.value)}
              >
                <option value="">Sem responsável (só o Gerente)</option>
                {candidatos.map((c) => (
                  <option key={c.user_id} value={c.user_id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button disabled={pendente || candidatos.length === 0} onClick={salvar}>
              {pendente ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
