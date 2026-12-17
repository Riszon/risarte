"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleHelp, Plus, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OPCOES_MAX, OPCOES_MIN, problemaDaPergunta } from "@/lib/documentos/normativos";
import { salvarPergunta } from "../actions";

/**
 * A pergunta de verificação (G7, 5006): uma pergunta de múltipla escolha com
 * a resposta certa. Quem lê só confirma depois de acertar. Obrigatória no
 * documento crítico (peso 5 do tipo); opcional nos outros. A resposta certa
 * nunca chega à tela de quem lê.
 */
export function Pergunta(props: {
  codigo: string;
  revisionId: string;
  pergunta: string | null;
  opcoes: string[] | null;
  certa: number | null;
  critico: boolean;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [pergunta, setPergunta] = useState(props.pergunta ?? "");
  const [opcoes, setOpcoes] = useState<string[]>(props.opcoes?.length ? props.opcoes : ["", ""]);
  const [certa, setCerta] = useState<number | null>(props.certa);
  const [pendente, iniciar] = useTransition();
  const problema = problemaDaPergunta({ pergunta, opcoes, certa });

  function salvar(limpar = false) {
    iniciar(async () => {
      const r = await salvarPergunta({
        codigo: props.codigo,
        revisionId: props.revisionId,
        pergunta: limpar ? "" : pergunta,
        opcoes: limpar ? [] : opcoes,
        certa: limpar ? null : certa,
      });
      if (!r.ok) return void toast.error(r.error);
      if (limpar) {
        setPergunta("");
        setOpcoes(["", ""]);
        setCerta(null);
      }
      toast.success(limpar ? "Pergunta retirada." : "Pergunta salva.");
      router.refresh();
    });
  }

  if (!props.podeEditar) {
    if (!props.pergunta) {
      return props.critico ? (
        <p className="text-sm text-muted-foreground">Documento crítico: a pergunta de verificação ainda não foi cadastrada.</p>
      ) : null;
    }
    return (
      <div className="space-y-1 rounded-xl border p-4 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <CircleHelp className="size-4" />
          Pergunta de verificação
        </p>
        <p>{props.pergunta}</p>
        <ol className="list-decimal space-y-0.5 pl-5">
          {(props.opcoes ?? []).map((o, i) => (
            <li key={i} className={i + 1 === props.certa ? "font-medium text-emerald-700 dark:text-emerald-300" : ""}>
              {o}
              {i + 1 === props.certa ? " (certa)" : ""}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border p-4 text-sm">
      <div>
        <p className="flex items-center gap-2 font-medium">
          <CircleHelp className="size-4" />
          Pergunta de verificação {props.critico ? "(obrigatória: documento crítico)" : "(opcional)"}
        </p>
        <p className="text-xs text-muted-foreground">
          Quem lê só confirma a leitura depois de acertar. Errou, o documento aparece de novo e a pessoa tenta outra vez; as tentativas ficam registradas.
        </p>
      </div>
      <Input
        value={pergunta}
        onChange={(e) => setPergunta(e.target.value)}
        placeholder="Ex.: Qual a temperatura do ciclo da autoclave?"
        maxLength={500}
        aria-label="Pergunta"
      />
      <ul className="space-y-2">
        {opcoes.map((o, i) => (
          <li key={i} className="flex items-center gap-2">
            <input
              type="radio"
              name={`certa-${props.revisionId}`}
              checked={certa === i + 1}
              onChange={() => setCerta(i + 1)}
              aria-label={`Opção ${i + 1} é a certa`}
            />
            <Input
              value={o}
              onChange={(e) => setOpcoes(opcoes.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={`Opção ${i + 1}`}
              maxLength={300}
            />
            {opcoes.length > OPCOES_MIN && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Tirar a opção ${i + 1}`}
                onClick={() => {
                  setOpcoes(opcoes.filter((_, j) => j !== i));
                  if (certa === i + 1) setCerta(null);
                  else if (certa && certa > i + 1) setCerta(certa - 1);
                }}
              >
                <X className="size-4" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">Marque a bolinha da opção certa.</p>
      <div className="flex flex-wrap items-center gap-2">
        {opcoes.length < OPCOES_MAX && (
          <Button size="sm" variant="outline" onClick={() => setOpcoes([...opcoes, ""])}>
            <Plus className="size-4" />
            Mais uma opção
          </Button>
        )}
        <Button size="sm" disabled={pendente || !!problema || !pergunta.trim()} onClick={() => salvar()}>
          <Save className="size-4" />
          Salvar a pergunta
        </Button>
        {props.pergunta && (
          <Button size="sm" variant="ghost" disabled={pendente} onClick={() => salvar(true)}>
            Tirar a pergunta
          </Button>
        )}
        {problema && pergunta.trim() && <span className="text-xs text-amber-700 dark:text-amber-300">{problema}</span>}
      </div>
    </div>
  );
}
