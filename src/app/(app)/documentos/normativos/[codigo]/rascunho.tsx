"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileUp, Pencil, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Blocos } from "@/app/(app)/manual/manual-reader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseMarkdown } from "@/lib/markdown";
import { recusaDoArquivo } from "@/lib/documentos/regras";
import { createClient } from "@/lib/supabase/client";
import { abrirAnexoDoNormativo, prepararAnexo, registrarAnexo, salvarRascunho } from "../actions";

const BUCKET = "documentos";

/**
 * O texto do normativo (G3): o formato do manual — títulos (##), listas (- ou
 * 1.), negrito (**…**), tabelas e avisos (> …). Ou um arquivo pronto anexado.
 * A prévia mostra exatamente como a equipe vai ler.
 */
export function Rascunho(props: {
  codigo: string;
  normId: string;
  revisionId: string;
  revNo: number;
  titulo: string;
  texto: string;
  nota: string;
  exigeLeitura: boolean;
  temArquivo: boolean;
  nomeDoArquivo: string | null;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [titulo, setTitulo] = useState(props.titulo);
  const [texto, setTexto] = useState(props.texto);
  const [nota, setNota] = useState(props.nota);
  const [exigeLeitura, setExigeLeitura] = useState(props.exigeLeitura);
  const [previa, setPrevia] = useState(!props.podeEditar);
  const [pendente, iniciar] = useTransition();
  const arquivo = useRef<HTMLInputElement>(null);
  const blocos = useMemo(() => parseMarkdown(texto), [texto]);
  const mudou =
    titulo !== props.titulo || texto !== props.texto || nota !== props.nota || exigeLeitura !== props.exigeLeitura;

  function salvar() {
    iniciar(async () => {
      const r = await salvarRascunho({ codigo: props.codigo, revisionId: props.revisionId, titulo, texto, nota, exigeLeitura });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Rascunho salvo.");
      router.refresh();
    });
  }

  function anexar(f: File) {
    const recusa = recusaDoArquivo({ size: f.size, type: f.type });
    if (recusa) return void toast.error(recusa);
    iniciar(async () => {
      const prep = await prepararAnexo({ normId: props.normId, revisionId: props.revisionId, arquivo: { tipo: f.type, tamanho: f.size } });
      if (!prep.ok) return void toast.error(prep.error);
      const { error } = await createClient().storage.from(BUCKET).uploadToSignedUrl(prep.path, prep.token, f, { contentType: f.type });
      if (error) return void toast.error("O arquivo não subiu. Confira a conexão e tente de novo.");
      const r = await registrarAnexo({
        codigo: props.codigo,
        revisionId: props.revisionId,
        path: prep.path,
        nome: f.name,
        tipo: f.type,
        tamanho: f.size,
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Arquivo anexado.");
      router.refresh();
    });
  }

  function tirarArquivo() {
    iniciar(async () => {
      const r = await registrarAnexo({ codigo: props.codigo, revisionId: props.revisionId, path: null, nome: null, tipo: null, tamanho: null });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Arquivo retirado do rascunho.");
      router.refresh();
    });
  }

  function verArquivo() {
    iniciar(async () => {
      const r = await abrirAnexoDoNormativo(props.revisionId);
      if (!r.ok) return void toast.error(r.error);
      window.open(r.url, "_blank", "noopener,noreferrer");
    });
  }

  return (
    <div className="space-y-4">
      {props.podeEditar && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-xs text-muted-foreground">Título</span>
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} />
            {props.revNo > 1 && (
              <span className="text-xs text-muted-foreground">O título só muda antes da primeira publicação.</span>
            )}
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-xs text-muted-foreground">O que mudou nesta revisão (aparece para quem lê)</span>
            <Input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} />
          </label>
          {props.revNo > 1 && (
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="mt-1" checked={exigeLeitura} onChange={(e) => setExigeLeitura(e.target.checked)} />
              <span>
                Exigir nova leitura da equipe
                <span className="block text-xs text-muted-foreground">
                  Desmarque só para correção de digitação ou formatação, sem mudança de sentido.
                </span>
              </span>
            </label>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {props.podeEditar && (
          <Button size="sm" variant={previa ? "outline" : "secondary"} onClick={() => setPrevia(!previa)}>
            {previa ? <Pencil className="size-4" /> : <Eye className="size-4" />}
            {previa ? "Editar o texto" : "Ver como a equipe lê"}
          </Button>
        )}
        {props.temArquivo && (
          <Button size="sm" variant="outline" disabled={pendente} onClick={verArquivo}>
            <Eye className="size-4" />
            Abrir o arquivo{props.nomeDoArquivo ? ` (${props.nomeDoArquivo})` : ""}
          </Button>
        )}
        {props.podeEditar && (
          <>
            <input
              ref={arquivo}
              type="file"
              className="hidden"
              accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) anexar(f);
              }}
            />
            <Button size="sm" variant="outline" disabled={pendente} onClick={() => arquivo.current?.click()}>
              <FileUp className="size-4" />
              {props.temArquivo ? "Trocar o arquivo" : "Anexar arquivo pronto (PDF ou Word)"}
            </Button>
            {props.temArquivo && (
              <Button size="sm" variant="ghost" disabled={pendente} onClick={tirarArquivo}>
                <Trash2 className="size-4" />
                Tirar o arquivo
              </Button>
            )}
          </>
        )}
      </div>

      {previa ? (
        <div className="rounded-lg border p-4">
          {blocos.length > 0 ? <Blocos blocos={blocos} /> : <p className="text-sm text-muted-foreground">Sem texto escrito.</p>}
        </div>
      ) : (
        <div className="space-y-1">
          <textarea
            className="min-h-96 w-full rounded-md border bg-transparent p-3 font-mono text-sm"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={100_000}
          />
          <p className="text-xs text-muted-foreground">
            Formato: <code>## Título</code> · <code>- item</code> · <code>1. passo</code> · <code>**negrito**</code> ·{" "}
            <code>&gt; aviso</code> · tabelas com <code>| coluna | coluna |</code>.
          </p>
        </div>
      )}

      {props.podeEditar && (
        <Button onClick={salvar} disabled={pendente || !mudou}>
          <Save className="size-4" />
          {pendente ? "Salvando…" : "Salvar rascunho"}
        </Button>
      )}
    </div>
  );
}
