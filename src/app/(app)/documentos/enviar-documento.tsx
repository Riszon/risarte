"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BOTAO_NO_CABECALHO } from "@/components/cabecalho-modulo";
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
import {
  TIPOS_DE_ARQUIVO,
  VALIDADE_ROTULO,
  prazoPorExtenso,
  recusaDoArquivo,
  validadeDoEnvio,
  type TipoDeValidade,
} from "@/lib/documentos/regras";
import { formatIsoDateBr } from "@/lib/dates";
import { prepararEnvio, prepararEnvioDaPessoa, prepararEnvioDoEquipamento, prepararEnvioDoFranqueado, registrarVersao } from "./actions";

const BUCKET = "documentos";

const ERRO_DA_VALIDADE: Record<string, string> = {
  VALID_UNTIL_REQUIRED: "Informe a validade escrita no documento.",
  ISSUED_ON_REQUIRED: "Informe a data de emissão: a validade é calculada a partir dela.",
  VALID_BEFORE_ISSUED: "A validade não pode ser antes da emissão.",
  ISSUED_IN_FUTURE: "A data de emissão não pode ser no futuro.",
};

/**
 * ENVIAR UM DOCUMENTO (ou uma versão nova). O arquivo vai do navegador direto
 * à pasta privada, com uma autorização de uso único; depois o banco registra a
 * versão. A versão anterior nunca se apaga: fica no histórico.
 */
export function EnviarDocumento({
  clinicId,
  typeId,
  nomeDoTipo,
  validade,
  dias,
  exigeArquivo,
  hoje,
  versaoAtual,
  compacto = false,
  noCabecalho = false,
  conferencia = false,
  proximaVersao = null,
  staffId = null,
  equipmentId = null,
  quemConfere = "da franqueadora",
  franchiseId = null,
  contrato = false,
  fornecedores = [],
}: {
  clinicId: string;
  typeId: string;
  nomeDoTipo: string;
  validade: TipoDeValidade;
  dias: number | null;
  exigeArquivo: boolean;
  hoje: string;
  versaoAtual: number | null;
  compacto?: boolean;
  /** O botão mora no cabeçalho escuro da tela: usa a tradução do contorno para fundo forte. */
  noCabecalho?: boolean;
  /** Peso 5: a versão vai para a conferência da franqueadora (decisão 6, E1). */
  conferencia?: boolean;
  /** O número que a versão vai ter, quando já há uma mais nova que a atual (em conferência ou devolvida). */
  proximaVersao?: number | null;
  /** Documento de PESSOA (DOC5a): a ficha do Risartano. O banco decide quem pode enviar. */
  staffId?: string | null;
  /** Laudo de EQUIPAMENTO (DOC5b): o banco decide quem pode enviar. */
  equipmentId?: string | null;
  /** Quem confere, por extenso ("da franqueadora", "de quem cuida da equipe"). */
  quemConfere?: string;
  /** Documento do FRANQUEADO (DOC6a): o processo `FQ-`. O banco decide onde o documento fica. */
  franchiseId?: string | null;
  /** Contrato (DOC6a): pede início, renovação, aviso prévio, aditivo e contraparte. */
  contrato?: boolean;
  /** Os fornecedores do cadastro do Financeiro, para a contraparte (J13). */
  fornecedores?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [texto, setTexto] = useState("");
  const [emissao, setEmissao] = useState("");
  const [validadeInformada, setValidadeInformada] = useState("");
  const [numero, setNumero] = useState("");
  const [orgao, setOrgao] = useState("");
  const [nota, setNota] = useState("");
  const [inicio, setInicio] = useState("");
  const [renova, setRenova] = useState(false);
  const [aviso, setAviso] = useState("");
  const [aditivo, setAditivo] = useState(false);
  const [fornecedorId, setFornecedorId] = useState("");
  const [contraparte, setContraparte] = useState("");

  const previa = validadeDoEnvio({
    tipo: validade,
    dias,
    emissao: emissao || null,
    informada: validadeInformada || null,
    hoje,
  });

  function limpar() {
    setArquivo(null);
    setTexto("");
    setEmissao("");
    setValidadeInformada("");
    setNumero("");
    setOrgao("");
    setNota("");
    setInicio("");
    setRenova(false);
    setAviso("");
    setAditivo(false);
    setFornecedorId("");
    setContraparte("");
  }

  function enviar() {
    if (!arquivo && (exigeArquivo || !texto.trim())) {
      toast.error(exigeArquivo ? "Anexe o arquivo do documento." : "Anexe o arquivo ou escreva o texto.");
      return;
    }
    if (arquivo) {
      const recusa = recusaDoArquivo(arquivo);
      if (recusa) return void toast.error(recusa);
    }
    if (!previa.ok) return void toast.error(ERRO_DA_VALIDADE[previa.erro]);

    iniciar(async () => {
      const dados = arquivo ? { tipo: arquivo.type, tamanho: arquivo.size } : null;
      const prep = franchiseId
        ? await prepararEnvioDoFranqueado({ franchiseId, typeId, arquivo: dados })
        : equipmentId
        ? await prepararEnvioDoEquipamento({ equipmentId, typeId, arquivo: dados })
        : staffId
          ? await prepararEnvioDaPessoa({ staffId, typeId, arquivo: dados })
          : await prepararEnvio({ clinicId, typeId, arquivo: dados });
      if (!prep.ok) return void toast.error(prep.error);

      if (arquivo && prep.path && prep.token) {
        const { error } = await createClient()
          .storage.from(BUCKET)
          .uploadToSignedUrl(prep.path, prep.token, arquivo, { contentType: arquivo.type });
        if (error) return void toast.error("O arquivo não subiu. Confira a conexão e tente de novo.");
      }

      const r = await registrarVersao({
        documentId: prep.documentId,
        path: prep.path,
        nomeDoArquivo: arquivo?.name ?? null,
        tipoDoArquivo: arquivo?.type ?? null,
        tamanho: arquivo?.size ?? null,
        texto: texto || null,
        emissao: emissao || null,
        validade: validadeInformada || null,
        numero: numero || null,
        orgao: orgao || null,
        nota: nota || null,
        contrato: contrato
          ? {
              inicio: inicio || null,
              renovaSozinho: renova,
              avisoPrevioDias: renova && aviso.trim() ? Number(aviso) : null,
              aditivo,
              fornecedorId: fornecedorId || null,
              contraparteNome: fornecedorId ? null : contraparte || null,
            }
          : null,
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`Documento enviado${r.codigo ? ` (${r.codigo})` : ""}.`);
      limpar();
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        size={compacto ? "xs" : "sm"}
        variant={noCabecalho || versaoAtual ? "outline" : "default"}
        className={noCabecalho ? BOTAO_NO_CABECALHO : undefined}
        onClick={() => setAberto(true)}
      >
        <Upload className="size-3.5" />
        {versaoAtual ? "Nova versão" : "Enviar"}
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{nomeDoTipo}</DialogTitle>
            <DialogDescription>
              {versaoAtual
                ? `Vai virar a versão ${proximaVersao ?? versaoAtual + 1}. A versão ${versaoAtual} fica no histórico.`
                : "Envie o arquivo e as datas do documento."}{" "}
              {conferencia &&
                (versaoAtual
                  ? `Este documento passa pela conferência ${quemConfere}: até ser aceito, continua valendo a versão ${versaoAtual}.`
                  : `Este documento passa pela conferência ${quemConfere} antes de contar como em dia.`)}{" "}
              {VALIDADE_ROTULO[validade]}
              {validade === "prazo_padrao" && dias ? ` (${prazoPorExtenso(dias)}).` : "."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="doc-arquivo">Arquivo {exigeArquivo ? "" : "(ou escreva o texto abaixo)"}</Label>
              <Input
                id="doc-arquivo"
                type="file"
                accept={Object.keys(TIPOS_DE_ARQUIVO).join(",")}
                onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">PDF, imagem ou Word, até 20 MB.</p>
            </div>
            {!exigeArquivo && (
              <div className="grid gap-1.5">
                <Label htmlFor="doc-texto">Texto</Label>
                <textarea
                  id="doc-texto"
                  className="min-h-24 rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="doc-emissao">Emissão</Label>
                <Input id="doc-emissao" type="date" max={hoje} value={emissao} onChange={(e) => setEmissao(e.target.value)} />
              </div>
              {validade !== "sem_validade" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="doc-validade">
                    {contrato
                      ? "Fim da vigência (vazio = prazo indeterminado)"
                      : `Validade ${validade === "informada" ? "(obrigatória)" : validade === "prazo_padrao" ? "(se estiver escrita)" : "(se houver)"}`}
                  </Label>
                  <Input id="doc-validade" type="date" value={validadeInformada} onChange={(e) => setValidadeInformada(e.target.value)} />
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="doc-numero">Número</Label>
                <Input id="doc-numero" value={numero} onChange={(e) => setNumero(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="doc-orgao">Órgão emissor</Label>
                <Input id="doc-orgao" value={orgao} onChange={(e) => setOrgao(e.target.value)} />
              </div>
            </div>
            {contrato && (
              <fieldset className="grid gap-3 rounded-lg border p-3">
                <legend className="px-1 text-xs font-medium text-muted-foreground">Contrato</legend>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="doc-inicio">Início da vigência</Label>
                    <Input id="doc-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="doc-aviso">Aviso prévio (dias)</Label>
                    <Input
                      id="doc-aviso"
                      inputMode="numeric"
                      disabled={!renova}
                      value={aviso}
                      onChange={(e) => setAviso(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={renova} onChange={(e) => setRenova(e.target.checked)} />
                  Renova sozinho no fim do período (não vence; o sistema avisa antes do prazo para não renovar)
                </label>
                {versaoAtual ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={aditivo} onChange={(e) => setAditivo(e.target.checked)} />
                    É um aditivo (o contrato principal fica no histórico)
                  </label>
                ) : null}
                {!franchiseId && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="doc-fornecedor">Com quem é o contrato</Label>
                    <select
                      id="doc-fornecedor"
                      className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm"
                      value={fornecedorId}
                      onChange={(e) => setFornecedorId(e.target.value)}
                    >
                      <option value="">Outro (escrever o nome)</option>
                      {fornecedores.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    {!fornecedorId && (
                      <Input
                        aria-label="Nome da outra parte"
                        placeholder="Nome da outra parte (locador, prestador)"
                        value={contraparte}
                        onChange={(e) => setContraparte(e.target.value)}
                      />
                    )}
                  </div>
                )}
              </fieldset>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="doc-nota">O que mudou (opcional)</Label>
              <Input id="doc-nota" value={nota} onChange={(e) => setNota(e.target.value)} />
            </div>
            <p className="text-sm">
              {previa.ok
                ? previa.validade
                  ? `Vale até ${formatIsoDateBr(previa.validade)}${previa.origem === "calculada" ? " (calculado pela emissão)" : ""}.`
                  : "Sem data de vencimento."
                : <span className="text-destructive">{ERRO_DA_VALIDADE[previa.erro]}</span>}
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button disabled={pendente} onClick={enviar}>
              {pendente ? "Enviando…" : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
