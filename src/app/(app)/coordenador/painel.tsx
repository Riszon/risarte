"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MensagemLonga } from "@/components/mensagem-longa";
import { JOURNEY_PHASES, PHASE_COLORS, type JourneyPhase } from "@/lib/journey";
import {
  acoesDaLista,
  acoesParaQuem,
  filaAtrasada,
  filaInicial,
  FILAS,
  haDias,
  linhaDaFila,
  MOTIVO_DA_LISTA,
  NOME_CURTO_DA_FASE,
  pct,
  PRIORIDADE_LABEL,
  resumoDaFila,
  totalDePendencias,
  type Acao,
  type ChaveDaFila,
  type DadosDoPainel,
  type LinhaDaLista,
  type Prioridade,
} from "@/lib/painel-coordenador";
import { listarDoPainel, pedirHorarioARecepcao } from "./actions";

const BORDO = "text-[var(--risarte-bordo)] dark:text-rose-300";
const DETALHE = "text-[var(--marca-detalhe)]";
const ROTULO = "text-[13px] font-semibold uppercase tracking-[0.08em]";
const QUANTOS_NA_FILA = 6;

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? (p[p.length - 1][0] ?? "") : "")).toUpperCase() || "?";
}

const CLASSE_DO_BOTAO = (principal?: boolean) =>
  cn(
    "inline-flex min-h-10 items-center rounded-xl border px-4 text-sm transition-colors disabled:opacity-60",
    principal
      ? "border-primary bg-primary font-semibold text-primary-foreground hover:opacity-90"
      : "border-muted-foreground/50 font-medium hover:bg-muted"
  );

/** OC-00194: quem não agenda pede o horário à Recepção (0440). */
function PedirARecepcao({ acao }: { acao: Acao & { pedido: NonNullable<Acao["pedido"]> } }) {
  const [enviando, startTransition] = useTransition();
  const [pedido, setPedido] = useState(false);
  return (
    <button
      type="button"
      disabled={enviando || pedido}
      className={CLASSE_DO_BOTAO(acao.principal)}
      onClick={() =>
        startTransition(async () => {
          const r = await pedirHorarioARecepcao(acao.pedido.clientId, acao.pedido.tipo);
          if (!r.ok) {
            toast.error(r.error);
            return;
          }
          setPedido(true);
          toast.success(r.mensagem);
        })
      }
    >
      {enviando ? "Pedindo…" : pedido ? "Pedido à recepção" : acao.rotulo}
    </button>
  );
}

function Botoes({ acoes, podeAgendar }: { acoes: Acao[]; podeAgendar: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {acoesParaQuem(acoes, podeAgendar).map((a) =>
        a.pedido ? (
          <PedirARecepcao key={a.rotulo} acao={{ ...a, pedido: a.pedido }} />
        ) : (
        <Link
          key={a.rotulo}
          href={a.href}
          className={CLASSE_DO_BOTAO(a.principal)}
        >
          {a.rotulo}
        </Link>
        )
      )}
    </div>
  );
}

function Pessoa({
  nome,
  children,
  acoes,
  podeAgendar,
}: {
  nome: string;
  children: React.ReactNode;
  acoes: Acao[];
  podeAgendar: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center gap-4 border-b py-4 last:border-b-0">
      <div
        aria-hidden
        className="flex size-11 flex-none items-center justify-center rounded-full bg-muted text-sm font-semibold"
      >
        {iniciais(nome)}
      </div>
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
        <div className="truncate text-[17px] font-semibold">{nome}</div>
        <div className="flex flex-wrap items-center gap-2 text-sm">{children}</div>
      </div>
      <Botoes acoes={acoes} podeAgendar={podeAgendar} />
    </li>
  );
}

function Selo({ texto, urgente }: { texto: string; urgente: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[13px]",
        urgente
          ? "bg-[var(--risarte-bordo)] font-semibold text-white"
          : "border border-muted-foreground/50 font-medium"
      )}
    >
      {texto}
    </span>
  );
}

function Linha({ rotulo, valor, forte, onAbrir }: { rotulo: string; valor: string; forte?: boolean; onAbrir?: () => void }) {
  const conteudo = (
    <>
      <span className={forte ? cn("font-semibold", BORDO) : "text-muted-foreground"}>{rotulo}</span>
      <span className={cn("flex items-center gap-1 font-semibold", forte ? cn("text-[22px] leading-none font-bold", BORDO) : "text-[17px]")}>
        {valor}
        {onAbrir && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
      </span>
    </>
  );
  const classe = "flex w-full items-baseline justify-between gap-4 border-b py-3 text-left last:border-b-0";
  return onAbrir ? (
    <button type="button" onClick={onAbrir} className={cn(classe, "rounded-sm hover:bg-muted/60")}>
      {conteudo}
    </button>
  ) : (
    <div className={classe}>{conteudo}</div>
  );
}

function Barra({ valor, className }: { valor: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex h-2 rounded-full bg-muted", className)}>
      <span className="rounded-full bg-[var(--marca-detalhe)]" style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} />
    </span>
  );
}

type ListaAberta = { chave: string; titulo: string; linhas: LinhaDaLista[] | null; erro: string | null };

export function PainelDoCoordenador({
  dados,
  unidade,
  dataLonga,
  periodo,
  ocupacao,
  agoraMs,
  ehCoordenador,
  podeAgendar,
}: {
  dados: DadosDoPainel;
  unidade: string;
  dataLonga: string;
  periodo: { modo: "hoje" | "mes" | "periodo"; de: string; ate: string; rotulo: string };
  ocupacao: { pct: number; ociosasH: number } | null;
  agoraMs: number;
  ehCoordenador: boolean;
  /** Quem pode marcar horário na Agenda (Recepção, SDR, Admin Master). */
  podeAgendar: boolean;
}) {
  const [fila, setFila] = useState<ChaveDaFila>(() => filaInicial(dados.filas));
  const [todos, setTodos] = useState(false);
  const [lista, setLista] = useState<ListaAberta | null>(null);
  const [carregando, startTransition] = useTransition();
  const [escolhendo, setEscolhendo] = useState(periodo.modo === "periodo");
  const listaRef = useRef<HTMLDivElement>(null);

  const ind = dados.indicadores;
  const pend = totalDePendencias(dados.filas);
  const itens = dados.filas[fila] ?? [];
  const visiveis = todos ? itens : itens.slice(0, QUANTOS_NA_FILA);
  const filaAtual = FILAS.find((f) => f.chave === fila)!;
  const totalClientes = JOURNEY_PHASES.reduce((s, f) => s + (dados.fases[f] ?? 0), 0);
  const satisfacao = pct(ind.satisfacao_satisfeitos, ind.satisfacao_respostas);
  const qualidade = pct(ind.qualidade_aprovados, ind.qualidade_total);

  function abrir(chave: string, titulo: string) {
    setLista({ chave, titulo, linhas: null, erro: null });
    requestAnimationFrame(() => listaRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    startTransition(async () => {
      const r = await listarDoPainel(chave, periodo.de, periodo.ate);
      setLista((atual) =>
        atual?.chave !== chave ? atual : r.ok ? { chave, titulo, linhas: r.linhas, erro: null } : { chave, titulo, linhas: [], erro: r.error }
      );
    });
  }

  const grupos: Prioridade[] = ["alta", "atencao", "rotina"];
  const pill = (ativo: boolean) =>
    cn(
      "inline-flex min-h-10 items-center rounded-full px-5 text-sm",
      ativo ? "bg-primary-foreground font-semibold text-primary" : "font-medium text-primary-foreground hover:bg-primary-foreground/10"
    );

  return (
    <div className="min-h-full tabular-nums">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-6 px-5 py-7 sm:px-10">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-1.5">
              <div className={cn(ROTULO, "opacity-80")}>riSZon · {unidade}</div>
              <h1 className="text-[30px] leading-tight font-bold sm:text-[34px]">Painel do Coordenador</h1>
              <div className="text-[15px] opacity-80">{dataLonga}</div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div role="group" aria-label="Período" className="flex gap-1 rounded-full border border-primary-foreground/35 p-1">
                <Link href="/coordenador?periodo=hoje" className={pill(periodo.modo === "hoje")} aria-current={periodo.modo === "hoje"}>
                  Hoje
                </Link>
                <Link href="/coordenador" className={pill(periodo.modo === "mes")} aria-current={periodo.modo === "mes"}>
                  Mês
                </Link>
                <button type="button" className={pill(periodo.modo === "periodo" || escolhendo)} onClick={() => setEscolhendo((v) => !v)}>
                  Período
                </button>
              </div>
              {escolhendo && (
                <form action="/coordenador" className="flex flex-wrap items-center justify-end gap-2 text-sm">
                  <input type="hidden" name="periodo" value="periodo" />
                  <input
                    type="date"
                    name="de"
                    required
                    defaultValue={periodo.de}
                    max={dados.hoje}
                    aria-label="De"
                    className="h-9 rounded-lg border border-primary-foreground/35 bg-transparent px-2 text-primary-foreground [color-scheme:dark]"
                  />
                  <input
                    type="date"
                    name="ate"
                    required
                    defaultValue={periodo.ate}
                    max={dados.hoje}
                    aria-label="Até"
                    className="h-9 rounded-lg border border-primary-foreground/35 bg-transparent px-2 text-primary-foreground [color-scheme:dark]"
                  />
                  <button type="submit" className="h-9 rounded-lg bg-primary-foreground px-3 font-semibold text-primary">
                    Aplicar
                  </button>
                </form>
              )}
              <Link href="/?inicio=1" className="text-[13px] underline underline-offset-4 opacity-80 hover:opacity-100">
                Início e novidades
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-12 gap-y-3 border-t border-primary-foreground/20 pt-5">
            <div className={cn(ROTULO, "opacity-80")}>Agora na clínica</div>
            {[
              { n: dados.agora.aguardando, t: "aguardando na recepção", href: "/atendimento" },
              ...(ehCoordenador ? [{ n: dados.agora.minhas_avaliacoes, t: "avaliações suas hoje", href: "/atendimento" }] : []),
              { n: dados.agora.atendimentos_hoje, t: "horários na agenda de hoje", href: "/agenda" },
            ].map((x) => (
              <Link key={x.t} href={x.href} className="flex items-baseline gap-3 hover:underline">
                <span className={cn("text-[32px] leading-none font-bold", DETALHE)}>{x.n}</span>
                <span className="text-[15px]">{x.t}</span>
              </Link>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1360px] flex-col gap-11 px-5 pt-9 pb-16 sm:px-10">
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <h2 className={ROTULO}>Depende de você agora</h2>
            <div className="text-sm text-muted-foreground">
              {pend.total === 0
                ? "Nenhuma pendência. Tudo em dia."
                : `${pend.total} pendência${pend.total === 1 ? "" : "s"} em ${pend.filas} fila${pend.filas === 1 ? "" : "s"}`}
            </div>
          </div>
          <div className="flex flex-wrap overflow-hidden rounded-xl border bg-card">
            <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-1 border-b p-4 lg:border-r lg:border-b-0">
              {grupos.map((g, gi) => (
                <div key={g} className="flex flex-col gap-1">
                  <div
                    className={cn(
                      ROTULO,
                      "flex items-center gap-2 px-3 pb-1",
                      gi === 0 ? "pt-2" : "pt-4",
                      g === "alta" ? BORDO : "text-muted-foreground"
                    )}
                  >
                    {g === "alta" && <span aria-hidden className="size-2 rounded-full bg-[var(--risarte-bordo)]" />}
                    {PRIORIDADE_LABEL[g]}
                  </div>
                  {FILAS.filter((f) => f.prioridade === g).map((f) => {
                    const lista = dados.filas[f.chave] ?? [];
                    const ativo = f.chave === fila;
                    return (
                      <button
                        key={f.chave}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => {
                          setFila(f.chave);
                          setTodos(false);
                        }}
                        className={cn(
                          "flex min-h-16 w-full items-center gap-4 rounded-sm px-3 py-2.5 text-left transition-colors",
                          ativo ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        )}
                      >
                        <span
                          className={cn(
                            "w-9 flex-none text-[26px] leading-none font-bold",
                            ativo ? DETALHE : lista.length === 0 ? "text-muted-foreground/60" : filaAtrasada(f.chave, lista) ? BORDO : ""
                          )}
                        >
                          {lista.length}
                        </span>
                        <span className="flex min-w-0 flex-auto flex-col gap-0.5">
                          <span className="text-[15px] font-semibold">{f.rotulo}</span>
                          <span className={cn("text-[13px]", ativo ? "opacity-85" : "text-muted-foreground")}>
                            {resumoDaFila(f.chave, lista)}
                          </span>
                        </span>
                        <ChevronRight className={cn("size-[18px] flex-none", ativo ? "" : "text-muted-foreground")} aria-hidden />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex min-w-0 flex-[2_1_480px] flex-col px-5 py-6 sm:px-8">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b pb-4">
                <h3 className="text-[22px] leading-tight font-bold">{filaAtual.rotulo}</h3>
                <div className="text-sm text-muted-foreground">
                  {itens.length > 0 && `${itens.length} cliente${itens.length === 1 ? "" : "s"} · mais antigo primeiro`}
                </div>
              </div>
              {itens.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">{filaAtual.vazia}</p>
              ) : (
                <ul>
                  {visiveis.map((i) => {
                    const l = linhaDaFila(fila, i, agoraMs);
                    return (
                      <Pessoa key={`${fila}:${i.ref}`} nome={i.nome} acoes={l.acoes} podeAgendar={podeAgendar}>
                        <span className="min-w-0 text-muted-foreground">{l.detalhe}</span>
                        {l.selo && <Selo texto={l.selo} urgente={l.urgente} />}
                        {fila === "planejamento" && i.motivo && (
                          // OC-00034: a mensagem do Centro de Planejamento, inteira ao abrir.
                          <MensagemLonga texto={i.motivo} className="basis-full" />
                        )}
                      </Pessoa>
                    );
                  })}
                </ul>
              )}
              {itens.length > QUANTOS_NA_FILA && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                  <div className="text-sm text-muted-foreground">
                    {todos ? `Mostrando os ${itens.length}` : `Mais ${itens.length - QUANTOS_NA_FILA} nesta fila`}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTodos((v) => !v)}
                    className="min-h-10 rounded-xl px-3 text-sm font-semibold underline underline-offset-4"
                  >
                    {todos ? "Mostrar menos" : `Ver os ${itens.length}`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <h2 className={ROTULO}>Clientes na jornada</h2>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{totalClientes} clientes</span>
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(150px,100%),1fr))] gap-2">
            {JOURNEY_PHASES.map((f: JourneyPhase, i) => {
              const n = dados.fases[f] ?? 0;
              const aberta = lista?.chave === `fase:${f}`;
              const cor = PHASE_COLORS[f];
              const parte = totalClientes > 0 ? Math.round((n / totalClientes) * 100) : 0;
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={aberta}
                  onClick={() => abrir(`fase:${f}`, `Fase ${i + 1} · ${NOME_CURTO_DA_FASE[f]}`)}
                  className={cn(
                    "relative flex min-h-[132px] flex-col gap-2.5 overflow-hidden rounded-xl border bg-card p-4 pt-5 text-left transition-shadow hover:shadow-md",
                    aberta && "ring-2 ring-offset-2 ring-offset-background"
                  )}
                  style={aberta ? ({ "--tw-ring-color": cor } as React.CSSProperties) : undefined}
                >
                  {/* A cor oficial da fase, a mesma do quadro da Jornada. */}
                  <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: cor }} />
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden
                        className="grid size-5 shrink-0 place-items-center rounded-md text-[11px] font-bold dark:brightness-150"
                        style={{
                          backgroundColor: `color-mix(in oklab, ${cor} 22%, transparent)`,
                          color: `color-mix(in oklab, ${cor} 62%, black)`,
                        }}
                      >
                        {i + 1}
                      </span>
                      <span className={cn(ROTULO, "text-muted-foreground")}>Fase {i + 1}</span>
                    </span>
                  </span>
                  <span className="text-[32px] leading-none font-bold">{n}</span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">{NOME_CURTO_DA_FASE[f]}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{parte}%</span>
                  </span>
                  {/* A barra é a parte desta fase no total de clientes da unidade. */}
                  <span aria-hidden className="mt-auto flex h-1 rounded-full bg-muted">
                    <span className="rounded-full" style={{ width: `${parte}%`, backgroundColor: cor }} />
                  </span>
                </button>
              );
            })}
          </div>

          <div ref={listaRef} className="scroll-mt-4">
            {lista && (
              <div className="rounded-xl border bg-card px-5 py-5 sm:px-8">
                <div className="flex items-baseline justify-between gap-4 border-b pb-3">
                  <h3 className="text-[20px] leading-tight font-bold">{lista.titulo}</h3>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    {lista.linhas && <span>{lista.linhas.length} cliente{lista.linhas.length === 1 ? "" : "s"}</span>}
                    <button type="button" onClick={() => setLista(null)} aria-label="Fechar a lista" className="rounded-md p-1 hover:bg-muted">
                      <X className="size-4" />
                    </button>
                  </div>
                </div>
                {lista.erro ? (
                  <p className="py-6 text-sm text-destructive">{lista.erro}</p>
                ) : lista.linhas === null || (carregando && lista.linhas === null) ? (
                  <p className="py-6 text-sm text-muted-foreground">Carregando a lista…</p>
                ) : lista.linhas.length === 0 ? (
                  <p className="py-6 text-sm text-muted-foreground">Nenhum cliente nesta lista.</p>
                ) : (
                  <ul className="max-h-[560px] overflow-y-auto pr-1">
                    {lista.linhas.map((l, n) => {
                      const ha = haDias(l.ref_at, agoraMs);
                      const detalhe = l.detail ? (MOTIVO_DA_LISTA[l.detail] ?? l.detail) : null;
                      const semHorario = detalhe === "sem horário" || Boolean(l.detail && MOTIVO_DA_LISTA[l.detail]);
                      return (
                        <Pessoa key={`${l.client_id}:${n}`} nome={l.full_name} acoes={acoesDaLista(lista.chave, l)} podeAgendar={podeAgendar}>
                          <span className="text-muted-foreground">
                            {NOME_CURTO_DA_FASE[l.journey_phase]}
                            {ha && (lista.chave === "fecharam" ? ` · fechou ${ha}` : lista.chave.startsWith("sem_") ? ` · última atividade ${ha}` : ` · ${ha} nesta situação`)}
                            {l.ref_date && ` · retorno ${l.ref_date.split("-").reverse().join("/")}`}
                          </span>
                          {detalhe && <Selo texto={detalhe} urgente={semHorario && lista.chave !== "fecharam"} />}
                        </Pessoa>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className={ROTULO}>Indicadores · {periodo.rotulo}</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-4">
            <div className="flex flex-col rounded-xl border bg-card px-6 py-6 sm:px-8">
              <h3 className="mb-2 text-[17px] font-bold">Sem agendamento</h3>
              <Linha rotulo="Sem nenhum horário" valor={String(ind.sem_horario)} forte={ind.sem_horario > 0} onAbrir={() => abrir("sem_horario", "Sem nenhum horário · há mais tempo primeiro")} />
              <Linha rotulo="Parados há mais de 30 dias" valor={String(ind.sem_horario_30)} onAbrir={() => abrir("sem_horario_30", "Sem horário há mais de 30 dias")} />
              <Linha rotulo="Sem horário e sem tarefa aberta" valor={String(ind.sem_proximo_passo)} onAbrir={() => abrir("sem_proximo_passo", "Clientes sem próximo passo")} />
              <Linha rotulo="Retorno vencido (fase 7)" valor={String(ind.retorno_vencido)} onAbrir={() => abrir("retorno_vencido", "Acompanhamento com o retorno vencido")} />
            </div>

            <div className="flex flex-col rounded-xl border bg-card px-6 py-6 sm:px-8">
              <h3 className="mb-2 text-[17px] font-bold">Tratamento</h3>
              <Linha rotulo="Em tratamento" valor={String(ind.em_tratamento)} onAbrir={() => abrir("em_tratamento", "Em tratamento")} />
              <Linha rotulo="Aguardando iniciar" valor={String(ind.aguardando_inicio)} onAbrir={() => abrir("aguardando_inicio", "Aguardando iniciar o tratamento")} />
              <Linha rotulo={`Fecharam tratamento ${periodo.rotulo}`} valor={String(ind.fecharam)} onAbrir={() => abrir("fecharam", `Fecharam tratamento ${periodo.rotulo}`)} />
              <Linha rotulo="Revisões e refações em aberto" valor={String(ind.refacoes_abertas)} onAbrir={() => abrir("refacoes_abertas", "Revisões e refações em aberto")} />
            </div>

            <div className="flex flex-col rounded-xl border bg-card px-6 py-6 sm:px-8">
              <h3 className="mb-2 text-[17px] font-bold">A clínica {periodo.rotulo}</h3>
              <div className="flex flex-col gap-2.5 border-b py-3">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-muted-foreground">Cadeira ocupada</span>
                  <span className="text-[22px] leading-none font-bold">{ocupacao ? `${ocupacao.pct}%` : "—"}</span>
                </div>
                <Barra valor={ocupacao?.pct ?? 0} />
                <div className="text-[13px] text-muted-foreground">
                  {ocupacao ? `${ocupacao.ociosasH} h ociosas` : "sem a grade de horários da unidade para medir"}
                </div>
              </div>
              <Linha rotulo="Atendimentos concluídos" valor={String(ind.atendimentos)} />
              <Linha rotulo="Avaliações e reavaliações feitas" valor={String(ind.avaliacoes_feitas)} />
              <Linha rotulo="Faltas" valor={String(ind.faltas)} />
              <Linha rotulo="Clientes satisfeitos (9 ou 10)" valor={satisfacao === null ? "—" : `${satisfacao}%`} />
              <Linha rotulo="Procedimentos aprovados na qualidade" valor={qualidade === null ? "—" : `${qualidade}%`} />
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className={ROTULO}>Desempenho por dentista · {periodo.rotulo}</h2>
          <div className="overflow-x-auto rounded-xl border bg-card">
            {dados.dentistas.length === 0 ? (
              <p className="px-8 py-8 text-sm text-muted-foreground">Nenhum atendimento concluído no período.</p>
            ) : (
              <table className="w-full min-w-[760px] border-collapse text-[15px]">
                <thead>
                  <tr className="text-[13px] font-semibold text-muted-foreground">
                    <th scope="col" className="border-b py-4 pr-4 pl-8 text-left">Dentista</th>
                    <th scope="col" className="border-b p-4 text-right">Atendimentos</th>
                    <th scope="col" className="border-b p-4 text-left">Aprovados na qualidade</th>
                    <th scope="col" className="border-b p-4 text-right">Planos esperando você</th>
                    <th scope="col" className="border-b p-4 text-right">Refações em aberto</th>
                    <th scope="col" className="border-b py-4 pr-8 pl-4 text-right">Satisfação</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.dentistas.map((d) => {
                    const q = pct(d.qualidade_aprovados, d.qualidade_total);
                    const s = pct(d.satisfacao_satisfeitos, d.satisfacao_respostas);
                    return (
                      <tr key={d.id} className="font-semibold [&:last-child>*]:border-b-0">
                        <th scope="row" className="border-b py-[18px] pr-4 pl-8 text-left">{d.nome}</th>
                        <td className="border-b px-4 py-[18px] text-right">{d.atendimentos}</td>
                        <td className="border-b px-4 py-[18px]">
                          {q === null ? (
                            <span className="font-normal text-muted-foreground">sem avaliação</span>
                          ) : (
                            <div className="flex items-center gap-3">
                              <Barra valor={q} className="max-w-40 flex-auto" />
                              <span>{q}%</span>
                              <span className="text-[13px] font-normal text-muted-foreground">de {d.qualidade_total}</span>
                            </div>
                          )}
                        </td>
                        <td className={cn("border-b px-4 py-[18px] text-right", d.planos_esperando > 0 && BORDO)}>{d.planos_esperando}</td>
                        <td className="border-b px-4 py-[18px] text-right">{d.refacoes}</td>
                        <td className="border-b py-[18px] pr-8 pl-4 text-right">{s === null ? "—" : `${s}%`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
