"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { conferirVersao } from "./actions";
import { DialogoDeMotivo } from "./dispensa";

/**
 * CONFERIR UMA VERSÃO (DOC2, decisão 6). Aceitar faz a versão virar a atual;
 * devolver pede o motivo, que a unidade vê e recebe no sino. A versão nunca
 * se apaga: a decisão fica ao lado dela.
 */
export function ConferirVersao({ versionId }: { versionId: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        size="xs"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await conferirVersao(versionId, true, "");
            if (!r.ok) return void toast.error(r.error);
            toast.success("Aceita: a versão passa a valer.");
            router.refresh();
          })
        }
      >
        Aceitar
      </Button>
      <DialogoDeMotivo
        titulo="Devolver a versão"
        descricao="A unidade vê o motivo e recebe o aviso. Até mandar uma versão certa, vale a versão anterior (se houver)."
        rotulo="O que está errado"
        minimo={5}
        confirmar="Devolver"
        sucesso="Versão devolvida: a unidade recebe o motivo no sino."
        variante="destructive"
        aoConfirmar={(m) => conferirVersao(versionId, false, m)}
      >
        {(abrir) => (
          <Button size="xs" variant="outline" disabled={pendente} onClick={abrir}>
            Devolver
          </Button>
        )}
      </DialogoDeMotivo>
    </div>
  );
}
