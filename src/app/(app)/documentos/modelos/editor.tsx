"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_LABELS, USER_ROLES, type UserRole } from "@/lib/roles";
import {
  AVISO_DO_ESQUELETO,
  camposDesconhecidosDoModelo,
  camposDoPublico,
  chaveDoRotulo,
  clausulasSemTexto,
  problemasDosCamposDoEnvio,
  type CampoDoEnvio,
  type PublicoDoModelo,
} from "@/lib/documentos/modelos";
import { AUTH_LEVEL_LABEL } from "@/lib/signatures/modelos-ui";
import type { TemplateBody } from "@/lib/signatures/types";
import {
  decidirVersaoDoModelo,
  descartarRascunhoDoModelo,
  mandarModeloParaAprovacao,
  salvarRascunhoDoModelo,
  salvarRegrasDoModelo,
} from "./actions";

const SELECT = "w-full rounded-md border bg-background px-2 py-2 text-sm";

/**
 * O RASCUNHO (DOC6b1): o texto, os campos do envio (K5) e a nota da
 * mudança. Salvar grava o rascunho aberto (ou abre a versão seguinte);
 * "Mandar para aprovação" só sai com todas as cláusulas escritas.
 */
export function EditorDoRascunho(props: {
  templateId: string;
  publico: PublicoDoModelo;
  inicial: TemplateBody;
  camposIniciais: CampoDoEnvio[];
  notaInicial: string;
  aberto: { id: string; versao: number; status: "rascunho" | "aguardando_aprovacao" } | null;
  proximaVersao: number;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [body, setBody] = useState<TemplateBody>(props.inicial);
  const [campos, setCampos] = useState<CampoDoEnvio[]>(props.camposIniciais);
  const [nota, setNota] = useState(props.notaInicial);
  const [novoCampo, setNovoCampo] = useState("");
  const [mudou, setMudou] = useState(false);

  const desconhecidos = useMemo(() => camposDesconhecidosDoModelo(body, props.publico, campos), [body, props.publico, campos]);
  const problemas = useMemo(() => problemasDosCamposDoEnvio(campos, props.publico), [campos, props.publico]);
  const semTexto = clausulasSemTexto(body);
  const doSistema = camposDoPublico(props.publico);

  function mexer(f: (b: TemplateBody) => TemplateBody) {
    setBody(f);
    setMudou(true);
  }
  function mudarClausula(i: number, patch: Partial<TemplateBody["sections"][number]>) {
    mexer((b) => ({ ...b, sections: b.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  }
  function mover(i: number, dir: -1 | 1) {
    mexer((b) => {
      const s = [...b.sections];
      const j = i + dir;
      if (j < 0 || j >= s.length) return b;
      [s[i], s[j]] = [s[j], s[i]];
      return { ...b, sections: s };
    });
  }
  function acrescentarCampo() {
    const label = novoCampo.trim();
    if (!label) return;
    setCampos((c) => [...c, { key: chaveDoRotulo(label), label }]);
    setNovoCampo("");
    setMudou(true);
  }

  function salvar(depois?: (id: string | null) => void) {
    iniciar(async () => {
      const r = await salvarRascunhoDoModelo({ templateId: props.templateId, publico: props.publico, body, camposDoEnvio: campos, nota });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setMudou(false);
      if (depois) depois(props.aberto?.id ?? null);
      else {
        toast.success("Rascunho salvo.");
        router.refresh();
      }
    });
  }

  function mandar() {
    if (!props.aberto) return;
    const id = props.aberto.id;
    const enviar = () =>
      iniciar(async () => {
        const r = await mandarModeloParaAprovacao(id);
        if (r.ok) {
          toast.success("Versão mandada para aprovação. Quem aprova recebeu o aviso.");
          router.refresh();
        } else toast.error(r.error);
      });
    if (mudou) salvar(() => enviar());
    else enviar();
  }

  function descartar() {
    if (!props.aberto) return;
    if (!window.confirm(`Descartar a versão ${props.aberto.versao}? Ela fica no histórico como descartada e não pode voltar.`)) return;
    const id = props.aberto.id;
    iniciar(async () => {
      const r = await descartarRascunhoDoModelo(id);
      if (r.ok) {
        toast.success("Rascunho descartado.");
        router.refresh();
      } else toast.error(r.error);
    });
  }

  const titulo = props.aberto ? `Versão ${props.aberto.versao} (rascunho)` : `Escrever a versão ${props.proximaVersao}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
        {props.aberto?.status === "aguardando_aprovacao" && (
          <p className="text-xs text-amber-800 dark:text-amber-300">
            Esta versão está esperando aprovação. Se você salvar uma mudança, ela volta a rascunho e precisa ser mandada de novo.
          </p>
        )}
        {!props.aberto && (
          <p className="text-xs text-muted-foreground">
            O texto abaixo parte da versão publicada. Ao salvar, nasce a versão {props.proximaVersao} em rascunho; a publicada continua
            valendo até a nova ser aprovada.
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="mod-preambulo">Abertura (as partes)</Label>
          <textarea
            id="mod-preambulo"
            className="min-h-24 w-full rounded-md border bg-background p-2 text-sm"
            value={body.preamble}
            onChange={(e) => mexer((b) => ({ ...b, preamble: e.target.value }))}
          />
        </div>
        {body.sections.map((s, i) => (
          <div key={i} className="space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <span className="w-6 text-right text-xs text-muted-foreground">{i + 1}.</span>
              <Input value={s.title} placeholder="Título da cláusula" onChange={(e) => mudarClausula(i, { title: e.target.value })} />
              <Button type="button" size="sm" variant="ghost" aria-label="Subir" onClick={() => mover(i, -1)} disabled={i === 0}>
                <ArrowUp className="size-4" />
              </Button>
              <Button type="button" size="sm" variant="ghost" aria-label="Descer" onClick={() => mover(i, 1)} disabled={i === body.sections.length - 1}>
                <ArrowDown className="size-4" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label="Remover cláusula"
                onClick={() => mexer((b) => ({ ...b, sections: b.sections.filter((_, j) => j !== i) }))}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            <textarea
              className={`min-h-28 w-full rounded-md border bg-background p-2 text-sm ${s.body.includes("[Escreva aqui") ? "border-amber-400" : ""}`}
              value={s.body}
              onChange={(e) => mudarClausula(i, { body: e.target.value })}
            />
          </div>
        ))}
        <Button type="button" size="sm" variant="outline" onClick={() => mexer((b) => ({ ...b, sections: [...b.sections, { title: "", body: "" }] }))}>
          <Plus className="mr-1 size-4" /> Cláusula
        </Button>
        <div className="space-y-1">
          <Label htmlFor="mod-fecho">Fecho (local e data)</Label>
          <textarea
            id="mod-fecho"
            className="min-h-16 w-full rounded-md border bg-background p-2 text-sm"
            value={body.closing}
            onChange={(e) => mexer((b) => ({ ...b, closing: e.target.value }))}
          />
        </div>

        <div className="space-y-2 rounded-md border p-3">
          <p className="text-sm font-medium">Campos do envio</p>
          <p className="text-xs text-muted-foreground">
            O que o sistema não sabe (taxa de franquia, prazo, território) e quem envia preenche na hora. Use no texto como{" "}
            <span className="font-mono">{"{{chave}}"}</span>. Campo vazio impede o envio.
          </p>
          {campos.length > 0 && (
            <ul className="space-y-1">
              {campos.map((c, i) => (
                <li key={`${c.key}-${i}`} className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant="outline" className="font-mono text-[10px]">{`{{${c.key}}}`}</Badge>
                  <span>{c.label}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Remover o campo ${c.label}`}
                    onClick={() => {
                      setCampos((cs) => cs.filter((_, j) => j !== i));
                      setMudou(true);
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Input
              value={novoCampo}
              placeholder="Nome do campo (por exemplo, Taxa de franquia)"
              onChange={(e) => setNovoCampo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  acrescentarCampo();
                }
              }}
            />
            <Button type="button" size="sm" variant="outline" onClick={acrescentarCampo} disabled={!novoCampo.trim()}>
              <Plus className="mr-1 size-4" /> Campo
            </Button>
          </div>
          {problemas.length > 0 && <p className="text-xs text-destructive">{problemas[0]}</p>}
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">Campos que o sistema preenche</p>
          <div className="flex flex-wrap gap-1">
            {doSistema.map((c) => (
              <Badge key={c.chave} variant="outline" className="font-mono text-[10px]" title={`${c.grupo}: ${c.rotulo}`}>
                {`{{${c.chave}}}`}
              </Badge>
            ))}
          </div>
        </div>

        {desconhecidos.length > 0 && (
          <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-sm text-destructive">
            O sistema não sabe preencher {desconhecidos.map((c) => `{{${c}}}`).join(", ")}. Use um campo da lista ou crie um campo do envio.
          </p>
        )}
        {semTexto > 0 && (
          <p className="text-xs text-amber-800 dark:text-amber-300">
            {semTexto === 1 ? "1 cláusula ainda está" : `${semTexto} cláusulas ainda estão`} sem texto ou com &ldquo;{AVISO_DO_ESQUELETO}&rdquo;. Dá para
            salvar, mas não para mandar para aprovação.
          </p>
        )}

        <div className="space-y-1">
          <Label htmlFor="mod-nota">O que mudou nesta versão</Label>
          <Input
            id="mod-nota"
            value={nota}
            placeholder="Por exemplo: texto do jurídico; ajuste da cláusula do território"
            onChange={(e) => {
              setNota(e.target.value);
              setMudou(true);
            }}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {props.aberto && (
            <Button variant="ghost" onClick={descartar} disabled={pendente}>
              Descartar rascunho
            </Button>
          )}
          <Button variant="outline" onClick={() => salvar()} disabled={pendente || desconhecidos.length > 0 || problemas.length > 0}>
            {pendente && <Loader2 className="mr-1 size-4 animate-spin" />}
            Salvar rascunho
          </Button>
          {props.aberto?.status === "rascunho" && (
            <Button onClick={mandar} disabled={pendente || desconhecidos.length > 0 || problemas.length > 0 || semTexto > 0}>
              Mandar para aprovação
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * A DECISÃO (K3): aprovar (publica) ou devolver com orientação. Ao publicar,
 * quem aprova diz se a mudança exige nova assinatura (J14). O banco recusa
 * quem escreveu a versão; aqui a tela já avisa.
 */
export function DecisaoDaVersao(props: { versionId: string; versao: number; temPublicada: boolean; souAutor: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [orientacao, setOrientacao] = useState("");
  const [exige, setExige] = useState(false);

  if (props.souAutor) {
    return (
      <Card>
        <CardContent className="p-4 text-sm text-muted-foreground">
          A versão {props.versao} espera aprovação. Você escreveu, editou ou mandou esta versão, então não pode aprová-la: outra pessoa
          com a permissão &ldquo;Aprovar modelos de contrato&rdquo; decide.
        </CardContent>
      </Card>
    );
  }

  function decidir(aprovar: boolean) {
    if (!aprovar && orientacao.trim().length < 5) {
      toast.error("Escreva a orientação para quem escreveu.");
      return;
    }
    if (aprovar && !window.confirm(`Publicar a versão ${props.versao}? Ela passa a ser a que vai para assinatura.`)) return;
    iniciar(async () => {
      const r = await decidirVersaoDoModelo({ versionId: props.versionId, aprovar, orientacao, exigeNovaAssinatura: exige });
      if (r.ok) {
        toast.success(aprovar ? "Versão publicada." : "Versão devolvida com a orientação.");
        router.refresh();
      } else toast.error(r.error);
    });
  }

  return (
    <Card className="border-amber-300 dark:border-amber-800">
      <CardHeader>
        <CardTitle className="text-base">A versão {props.versao} espera a sua aprovação</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {props.temPublicada ? (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={exige} onChange={(e) => setExige(e.target.checked)} />
            <span>
              Esta mudança <strong>exige nova assinatura</strong> de quem assinou a versão anterior. Deixe desmarcado para correção de
              texto que não muda o acordo.
            </span>
          </label>
        ) : (
          <p className="text-xs text-muted-foreground">É a primeira versão publicada: ninguém assinou outra antes.</p>
        )}
        <div className="space-y-1">
          <Label htmlFor="mod-orientacao">Orientação (obrigatória para devolver)</Label>
          <textarea
            id="mod-orientacao"
            className="min-h-16 w-full rounded-md border bg-background p-2 text-sm"
            value={orientacao}
            onChange={(e) => setOrientacao(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => decidir(false)} disabled={pendente}>
            Devolver
          </Button>
          <Button onClick={() => decidir(true)} disabled={pendente}>
            {pendente && <Loader2 className="mr-1 size-4 animate-spin" />}
            Aprovar e publicar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** AS REGRAS DO ENVIO (K6, K7): autenticação, testemunhas e quem assina pela Risarte. */
export function RegrasDoModelo(props: {
  templateId: string;
  autenticacao: "simple" | "strong" | "by_amount";
  testemunhas: number;
  quemAssina: "role" | "sender" | "user" | "none";
  papel: string | null;
  ativo: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [auth, setAuth] = useState<"simple" | "strong">(props.autenticacao === "strong" ? "strong" : "simple");
  const [testemunhas, setTestemunhas] = useState(props.testemunhas);
  const [modo, setModo] = useState<"role" | "sender" | "none">(props.quemAssina === "sender" || props.quemAssina === "none" ? props.quemAssina : "role");
  const [papel, setPapel] = useState<string>(props.papel ?? "owner");
  const [ativo, setAtivo] = useState(props.ativo);

  function salvar() {
    iniciar(async () => {
      const r = await salvarRegrasDoModelo({
        templateId: props.templateId,
        autenticacao: auth,
        testemunhas,
        quemAssina: modo,
        papel: modo === "role" && papel !== "owner" ? papel : null,
        ativo,
      });
      if (r.ok) {
        toast.success("Regras salvas.");
        router.refresh();
      } else toast.error(r.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Regras do envio</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="mod-auth">Autenticação de quem assina</Label>
          <select id="mod-auth" className={SELECT} value={auth} onChange={(e) => setAuth(e.target.value as "simple" | "strong")}>
            <option value="simple">{AUTH_LEVEL_LABEL.simple}</option>
            <option value="strong">{AUTH_LEVEL_LABEL.strong}</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="mod-test">Testemunhas (escolhidas no envio)</Label>
          <select id="mod-test" className={SELECT} value={testemunhas} onChange={(e) => setTestemunhas(Number(e.target.value))}>
            <option value={0}>Nenhuma</option>
            <option value={1}>1 testemunha</option>
            <option value={2}>2 testemunhas</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="mod-quem">Quem assina pela Risarte</Label>
          <select id="mod-quem" className={SELECT} value={modo} onChange={(e) => setModo(e.target.value as "role" | "sender" | "none")}>
            <option value="role">Titular ou alguém com um papel na franqueadora</option>
            <option value="sender">Quem envia</option>
            <option value="none">Ninguém (só a outra parte assina)</option>
          </select>
        </div>
        {modo === "role" && (
          <div className="space-y-1">
            <Label htmlFor="mod-papel">O papel</Label>
            <select id="mod-papel" className={SELECT} value={papel} onChange={(e) => setPapel(e.target.value)}>
              <option value="owner">Titular (Admin Principal)</option>
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r as UserRole]}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} /> Modelo ativo (pode ser enviado quando
          tiver versão publicada)
        </label>
        <div className="flex justify-end sm:col-span-2">
          <Button variant="outline" onClick={salvar} disabled={pendente}>
            {pendente && <Loader2 className="mr-1 size-4 animate-spin" />}
            Salvar regras
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
