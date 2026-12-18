"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatBrDateTime } from "@/lib/dates";
import { adotarNormativo, salvarComplemento } from "../actions";

/**
 * Adotar na unidade e o complemento "Na unidade" (G4, 5006). A adoção pede
 * uma confirmação (é o responsável da unidade dizendo que aquilo é o que a
 * clínica pratica) e não se desfaz. O texto da rede não é editado aqui: o
 * complemento fica numa seção à parte, que a equipe lê junto.
 */
export function AdotarNaUnidade(props: {
  normId: string;
  clinicId: string;
  rotulo: string;
  podeAdotar: boolean;
  falta: boolean;
  paraPacientes: boolean;
  complemento: string | null;
  complementoEm: string | null;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [texto, setTexto] = useState(props.complemento ?? "");
  const [pendente, iniciar] = useTransition();
  const mudou = texto.trim() !== (props.complemento ?? "").trim();

  function adotar() {
    iniciar(async () => {
      const r = await adotarNormativo({ normId: props.normId, clinicId: props.clinicId });
      if (!r.ok) return void toast.error(r.error);
      setConfirmando(false);
      toast.success("Adoção registrada.");
      router.refresh();
    });
  }

  function salvar() {
    iniciar(async () => {
      const r = await salvarComplemento({ normId: props.normId, clinicId: props.clinicId, texto });
      if (!r.ok) return void toast.error(r.error);
      toast.success(texto.trim() ? "Complemento salvo." : "Complemento retirado.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {props.podeAdotar && props.falta && !props.paraPacientes && (
        <div className="flex flex-wrap items-center gap-2">
          {!confirmando ? (
            <Button size="sm" onClick={() => setConfirmando(true)} disabled={pendente}>
              <CheckCircle2 className="size-4" />
              Adoto este documento na unidade
            </Button>
          ) : (
            <>
              <span className="text-xs">
                Confirma que a unidade adota o {props.rotulo} como está, com o complemento abaixo (se houver)? A adoção fica registrada com o seu nome e não se desfaz.
              </span>
              <Button size="sm" onClick={adotar} disabled={pendente}>
                {pendente ? "Registrando…" : "Confirmar a adoção"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmando(false)} disabled={pendente}>
                Cancelar
              </Button>
            </>
          )}
        </div>
      )}
      {(props.podeAdotar || props.complemento) && (
        <details className="rounded-lg border px-3 py-2" open={!!props.complemento && !props.podeAdotar}>
          <summary className="cursor-pointer text-xs font-medium">
            Na unidade {props.complemento ? "(tem complemento)" : "(sem complemento)"}
          </summary>
          <div className="mt-2 space-y-2">
            {props.podeAdotar ? (
              <>
                <textarea
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  rows={4}
                  maxLength={5000}
                  placeholder="O que só vale nesta unidade: ramal do plantão, onde fica o kit de emergência, nome da coletora…"
                  className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                  aria-label="Complemento da unidade"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={salvar} disabled={pendente || !mudou}>
                    <Save className="size-4" />
                    Salvar o complemento
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    A equipe lê junto com o documento. O texto da rede não muda.
                    {props.complementoEm ? ` Última alteração: ${formatBrDateTime(props.complementoEm)}.` : ""}
                  </span>
                </div>
              </>
            ) : (
              <p className="whitespace-pre-wrap text-sm">{props.complemento}</p>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
