import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpenCheck, CalendarClock, FileSignature, FolderCheck, Gauge, Handshake, ListChecks, Network, PenLine, Settings2, Users, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { CampoDeBusca } from "@/components/campo-de-busca";
import { FilterForm } from "@/components/filter-form";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr, todayInBrazil } from "@/lib/dates";
import {
  canEditNormativos,
  canManageFranchise,
  canSeePeopleDocs,
  canViewContracts,
  canViewDocumentos,
  canViewDocumentosRede,
} from "@/lib/documentos/access";
import { fornecedoresDaUnidade } from "@/lib/fornecedores-db";
import {
  candidatosAResponsavel,
  checklist,
  contagemPorTipo,
  escolherUnidade,
  filaDeConferencia,
  listaDeFranqueados,
  poderesNaUnidade,
  unidadesVisiveis,
  type ItemDoChecklist,
} from "@/lib/documentos/dados";
import {
  FILTRO_DE_VENCIMENTO_ROTULO,
  PESO_ROTULO,
  SITUACAO_ROTULO,
  SITUACAO_TOM,
  lerFiltroDeVencimento,
  noFiltroDeVencimento,
  resumoDoChecklist,
  type Situacao,
} from "@/lib/documentos/regras";
import { SERIE_NO_CHECKLIST } from "@/lib/documentos/normativos";
import { ehTipoDePessoa, ondeValeNaFila } from "@/lib/documentos/pessoas";
import { CIENCIA_NO_CHECKLIST, ehCienciaPelaLeitura, ehTipoDeEquipamentoNoCatalogo } from "@/lib/documentos/equipamentos";
import { createClient } from "@/lib/supabase/server";
import { AbrirArquivo } from "./abrir-arquivo";
import { ConferirVersao } from "./conferencia";
import { DecidirDispensa, DesfazerDispensa, PedirDispensa } from "./dispensa";
import { EnviarDocumento } from "./enviar-documento";
import { AnexarProtocolo } from "./protocolo";
import { DefinirResponsavel } from "./responsavel";

export const metadata: Metadata = { title: "Documentos" };
export const dynamic = "force-dynamic";

/**
 * DOCUMENTOS — o checklist da unidade. Ele é CALCULADO pelo banco a cada
 * abertura (`doc_checklist`, 5001 e 5002): os tipos que valem para a unidade,
 * cruzados com as características dela, com o que já foi enviado, com a
 * conferência da franqueadora e com o protocolo de renovação. Ninguém monta
 * checklist à mão.
 */

function Selo({ situacao }: { situacao: Situacao }) {
  return (
    <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_TOM[situacao]}`}>
      {SITUACAO_ROTULO[situacao]}
    </span>
  );
}

type Waiver = {
  id: string;
  reason: string;
  requested_at: string;
  clinic_id: string;
  clinics: { name: string } | null;
  doc_types: { code: string; name: string } | null;
};

type Busca = {
  document_id: string;
  document_code: string;
  clinic_name: string;
  type_code: string;
  type_name: string;
  version_no: number | null;
  number: string | null;
  issuer: string | null;
  valid_until: string | null;
};

export default async function DocumentosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await getSessionContext();
  if (!canViewDocumentos(session)) redirect("/");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const venc = lerFiltroDeVencimento(sp.venc);
  const hoje = todayInBrazil();

  const { unidades, erro: erroUnidades } = await unidadesVisiveis();
  const unidade = escolherUnidade(unidades, sp.unidade, session.activeClinic?.id);
  const supabase = await createClient();

  const [lista, poderes, tipos, pedidos, achados, fila, candidatos, porTipo, fornecedores, franqueados] = await Promise.all([
    unidade ? checklist(unidade.id) : Promise.resolve({ itens: [] as ItemDoChecklist[], erro: false }),
    poderesNaUnidade(unidade?.id ?? null),
    supabase.from("doc_types").select("id, requires_file, owner_kind").returns<{ id: string; requires_file: boolean; owner_kind: string }[]>(),
    supabase
      .from("doc_waivers")
      .select("id, reason, requested_at, clinic_id, clinics ( name ), doc_types ( code, name )")
      .eq("status", "pedido")
      .order("requested_at")
      .limit(100)
      .returns<Waiver[]>(),
    q
      ? supabase.rpc("doc_search", { p_query: q, p_limit: 50 }).then((r) => ({ data: (r.data ?? []) as Busca[], error: r.error }))
      : Promise.resolve(null),
    filaDeConferencia(),
    unidade ? candidatosAResponsavel(unidade.id) : Promise.resolve([]),
    unidade ? contagemPorTipo(unidade.id) : Promise.resolve(null),
    // DOC6a: a contraparte do contrato (J13) e o franqueado da unidade.
    unidade ? fornecedoresDaUnidade(supabase, unidade.id) : Promise.resolve([] as { id: string; name: string }[]),
    unidade?.type === "franchise_unit" ? listaDeFranqueados() : Promise.resolve(null),
  ]);
  const franqueadoDaUnidade =
    (franqueados?.dados ?? []).find((f) => f.clinic_id === unidade?.id && f.stage !== "encerrado")?.id ?? null;

  const exigeArquivo = new Map((tipos.data ?? []).map((t) => [t.id, t.requires_file]));
  // DOC5a: a linha de PESSOA traz só a contagem; quem envia é a tela Equipe.
  const dePessoa = new Set((tipos.data ?? []).filter((t) => ehTipoDePessoa(t.owner_kind)).map((t) => t.id));
  const abreEquipe = canSeePeopleDocs(session) && (porTipo?.dados ?? []).some((c) => c.can_open);
  // DOC5b: a de EQUIPAMENTO também; quem envia é a tela Equipamentos. A SAN-04
  // cumprida pela leitura não pede papel.
  const deEquipamento = new Set((tipos.data ?? []).filter((t) => ehTipoDeEquipamentoNoCatalogo(t.owner_kind)).map((t) => t.id));
  const semEnvio = (i: ItemDoChecklist) =>
    i.family === "normativo" || dePessoa.has(i.type_id) || deEquipamento.has(i.type_id) || ehCienciaPelaLeitura(i);
  const itens = lista.itens;
  const resumo = resumoDoChecklist(itens);
  const exigidos = itens.filter((i) => i.situacao !== "fora" && (!venc || noFiltroDeVencimento(i, venc, hoje)));
  const fora = itens.filter((i) => i.situacao === "fora");
  const porCategoria = new Map<string, { nome: string; itens: ItemDoChecklist[] }>();
  for (const i of exigidos) {
    const g = porCategoria.get(i.root_category_id) ?? { nome: i.root_category_name, itens: [] };
    g.itens.push(i);
    porCategoria.set(i.root_category_id, g);
  }
  const semResposta = itens.filter((i) => i.requires_characteristic && i.characteristic_value === null).length;
  const qs = (u: string) => `?unidade=${u}`;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Conformidade"
        icone={FolderCheck}
        titulo="Documentos"
        descricao="O que cada unidade precisa ter, o que já tem e o que falta. O checklist se monta sozinho a partir dos tipos de documento e das características da unidade."
      >
        <div className="flex flex-wrap gap-2">
          {unidade && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/painel${qs(unidade.id)}`} />}>
              <Gauge className="size-4" /> Painel
            </Button>
          )}
          {canViewDocumentosRede(session) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/rede" />}>
              <Network className="size-4" /> Painel da rede
            </Button>
          )}
          {unidade && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/caracteristicas${qs(unidade.id)}`} />}>
              <ListChecks className="size-4" /> Características
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            nativeButton={false}
            render={<Link href={`/documentos/vencimentos${unidade ? qs(unidade.id) : ""}`} />}
          >
            <CalendarClock className="size-4" /> Vencimentos
          </Button>
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/tipos" />}>
            <Settings2 className="size-4" /> Tipos de documento
          </Button>
          {unidade && abreEquipe && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/equipe${qs(unidade.id)}`} />}>
              <Users className="size-4" /> Equipe
            </Button>
          )}
          {unidade && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/equipamentos${qs(unidade.id)}`} />}>
              <Wrench className="size-4" /> Equipamentos
            </Button>
          )}
          {canViewContracts(session) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={`/documentos/contratos${unidade ? qs(unidade.id) : ""}`} />}>
              <FileSignature className="size-4" /> Contratos
            </Button>
          )}
          {canManageFranchise(session) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/franquia" />}>
              <Handshake className="size-4" /> Franquia
            </Button>
          )}
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/leitura" />}>
            <BookOpenCheck className="size-4" /> Para ler
          </Button>
          {canEditNormativos(session) && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href="/documentos/normativos" />}>
              <PenLine className="size-4" /> POPs e orientações
            </Button>
          )}
        </div>
      </CabecalhoDeModulo>

      <FilterForm className="flex flex-wrap items-end gap-3 text-sm">
        {unidades.length > 1 && (
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Unidade</span>
            <select name="unidade" defaultValue={unidade?.id ?? ""} className="max-w-72 rounded-md border bg-background px-2 py-1.5">
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Vencimento</span>
          <select name="venc" defaultValue={venc ?? ""} className="rounded-md border bg-background px-2 py-1.5">
            <option value="">Todos</option>
            {(Object.keys(FILTRO_DE_VENCIMENTO_ROTULO) as (keyof typeof FILTRO_DE_VENCIMENTO_ROTULO)[]).map((k) => (
              <option key={k} value={k}>
                {FILTRO_DE_VENCIMENTO_ROTULO[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-56 flex-1 flex-col gap-1">
          <span className="text-xs text-muted-foreground">Procurar documento (nome, código, número, órgão, unidade) — Enter</span>
          <CampoDeBusca name="q" valorDoEndereco={q} placeholder="Ex.: alvará, DOC-000012, licença sanitária" />
        </label>
      </FilterForm>

      {erroUnidades && <p className="text-sm text-destructive">Não foi possível ler as unidades. Tente de novo em instantes.</p>}

      {achados && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resultado da busca</CardTitle>
          </CardHeader>
          <CardContent>
            {achados.error ? (
              <p className="text-sm text-destructive">Não foi possível procurar. Tente de novo.</p>
            ) : (achados.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum documento enviado com esse texto.</p>
            ) : (
              <ul className="divide-y text-sm">
                {(achados.data ?? []).map((d) => (
                  <li key={d.document_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <Link href={`/documentos/${d.document_code}`} className="font-mono font-medium text-primary hover:underline">
                        {d.document_code}
                      </Link>{" "}
                      {d.type_name} · <span className="text-muted-foreground">{d.clinic_name}</span>
                      {d.number && <span className="text-muted-foreground"> · nº {d.number}</span>}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {d.valid_until ? `vale até ${formatIsoDateBr(d.valid_until)}` : d.version_no ? "sem vencimento" : "sem versão"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {poderes.conferir && fila.erro && (
        <p className="text-sm text-destructive">Não foi possível ler a fila de conferência. Tente de novo em instantes.</p>
      )}
      {(poderes.conferir || fila.itens.some((v) => v.staff_code)) && fila.itens.length > 0 && (
        <Card className="border-sky-300 dark:border-sky-500/40">
          <CardHeader>
            <CardTitle className="text-base">Para conferir ({fila.itens.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-2 text-xs text-muted-foreground">
              Documentos que impedem a unidade de funcionar e documentos que a própria pessoa enviou. Até a conferência, vale a versão anterior de cada um (se houver).
            </p>
            <ul className="divide-y text-sm">
              {fila.itens.map((v) => (
                <li key={v.version_id} className="flex flex-wrap items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {v.type_name}{" "}
                      <Link href={`/documentos/${v.document_code}`} className="font-mono text-xs text-primary hover:underline">
                        {v.document_code}
                      </Link>{" "}
                      <span className="text-xs text-muted-foreground">versão {v.version_no}</span>
                    </p>
                    <p className="text-muted-foreground">
                      {ondeValeNaFila(v)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Enviada por {v.sent_by_name ?? "—"} em {formatBrDateTime(v.sent_at)}
                      {v.issued_on ? ` · emissão ${formatIsoDateBr(v.issued_on)}` : ""}
                      {v.valid_until ? ` · vale até ${formatIsoDateBr(v.valid_until)}` : " · sem vencimento"}
                      {v.number ? ` · nº ${v.number}` : ""}
                      {v.issuer ? ` · ${v.issuer}` : ""}
                    </p>
                    {v.change_note && <p className="text-xs">O que mudou: {v.change_note}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {v.has_file && <AbrirArquivo versionId={v.version_id} />}
                    <ConferirVersao versionId={v.version_id} />
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {poderes.aprovarDispensa && (pedidos.data ?? []).length > 0 && (
        <Card className="border-amber-300 dark:border-amber-500/40">
          <CardHeader>
            <CardTitle className="text-base">Pedidos de &quot;não se aplica&quot; esperando decisão</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {(pedidos.data ?? []).map((w) => (
                <li key={w.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {w.doc_types?.name} <span className="font-mono text-xs text-muted-foreground">{w.doc_types?.code}</span>
                    </p>
                    <p className="text-muted-foreground">{w.clinics?.name}</p>
                    <p className="mt-1 whitespace-pre-wrap">{w.reason}</p>
                  </div>
                  <DecidirDispensa waiverId={w.id} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {!unidade ? (
        <p className="text-sm text-muted-foreground">Nenhuma unidade disponível para você neste módulo.</p>
      ) : lista.erro ? (
        <p className="text-sm text-destructive">Não foi possível montar o checklist de {unidade.name}. Tente de novo em instantes.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["Exigidos", resumo.exigidos, ""],
                ["Em dia", resumo.em_dia, "text-emerald-700 dark:text-emerald-300"],
                ["A vencer", resumo.a_vencer, "text-yellow-700 dark:text-yellow-300"],
                ["Em renovação", resumo.em_renovacao, "text-violet-700 dark:text-violet-300"],
                ["Em conferência", resumo.em_conferencia, "text-sky-700 dark:text-sky-300"],
                ["Pendentes ou devolvidos", resumo.pendente + resumo.devolvido, "text-amber-700 dark:text-amber-300"],
                ["Vencidos", resumo.vencido, "text-red-700 dark:text-red-300"],
                ["Não se aplica", resumo.nao_se_aplica, "text-muted-foreground"],
                ...(resumo.em_implantacao ? ([["Em implantação", resumo.em_implantacao, "text-indigo-700 dark:text-indigo-300"]] as [string, number, string][]) : []),
              ] as const
            ).map(([rotulo, n, cor]) => (
              <Card key={rotulo}>
                <CardContent className="py-3">
                  <p className="text-xs text-muted-foreground">{rotulo}</p>
                  <p className={`text-2xl font-semibold ${cor}`}>{n}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {semResposta > 0 && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              {semResposta} documento{semResposta > 1 ? "s dependem" : " depende"} de característica que a unidade ainda não respondeu. Enquanto não houver resposta, ele{semResposta > 1 ? "s continuam" : " continua"} exigido{semResposta > 1 ? "s" : ""}.{" "}
              <Link href={`/documentos/caracteristicas${qs(unidade.id)}`} className="font-medium underline">
                Responder as características
              </Link>
            </p>
          )}

          {venc && exigidos.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum documento em &quot;{FILTRO_DE_VENCIMENTO_ROTULO[venc]}&quot; nesta unidade.</p>
          )}

          {[...porCategoria.entries()].map(([id, grupo]) => {
            const r = resumoDoChecklist(grupo.itens);
            return (
              <Card key={id}>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="text-base">{grupo.nome}</CardTitle>
                  <span className="text-xs text-muted-foreground">
                    {r.em_dia + r.a_vencer + r.em_renovacao} de {r.exigidos} valendo
                    {r.vencido ? ` · ${r.vencido} vencido${r.vencido > 1 ? "s" : ""}` : ""}
                  </span>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {grupo.itens.map((i) => (
                      <li key={i.type_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Selo situacao={i.situacao} />
                            <span className="font-medium">{i.type_name}</span>
                            {i.criticality === 5 && (
                              <span className="rounded bg-red-50 px-1.5 text-xs text-red-800 dark:bg-red-500/10 dark:text-red-300">
                                {PESO_ROTULO[5]}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-mono">{i.type_code}</span>
                            {i.category_name !== i.root_category_name && ` · ${i.category_name}`}
                            {i.document_code && (
                              <>
                                {" · "}
                                <Link href={`/documentos/${i.document_code}`} className="font-mono text-primary hover:underline">
                                  {i.document_code}
                                </Link>
                              </>
                            )}
                            {i.version_no ? ` · versão ${i.version_no}` : ""}
                            {i.valid_until ? ` · vale até ${formatIsoDateBr(i.valid_until)}` : ""}
                            {i.days_left != null && i.days_left >= 0 && (i.situacao === "a_vencer" || i.situacao === "em_renovacao")
                              ? ` · faltam ${i.days_left} dia${i.days_left === 1 ? "" : "s"}`
                              : ""}
                            {i.waiver_status === "pedido" && " · \"não se aplica\" pedido, esperando a franqueadora"}
                            {i.situacao === "nao_se_aplica" && i.motivo && ` · ${i.motivo}`}
                            {(i.family === "normativo" || i.type_code === SERIE_NO_CHECKLIST) && i.situacao !== "nao_se_aplica" && i.motivo && ` · ${i.motivo}`}
                            {(i.family === "normativo" || (i.type_code === SERIE_NO_CHECKLIST && i.motivo)) && (
                              <>
                                {" · "}
                                <Link href={`/documentos/normativos/unidade${qs(unidade.id)}`} className="text-primary hover:underline">
                                  ver os POPs na unidade
                                </Link>
                              </>
                            )}
                            {(dePessoa.has(i.type_id) || deEquipamento.has(i.type_id)) && i.motivo && ` · ${i.motivo}`}
                            {i.family === "contrato" && i.situacao !== "nao_se_aplica" && !dePessoa.has(i.type_id) && !deEquipamento.has(i.type_id) && i.motivo && ` · ${i.motivo}`}
                            {deEquipamento.has(i.type_id) && (
                              <>
                                {" · "}
                                <Link href={`/documentos/equipamentos${qs(unidade.id)}`} className="text-primary hover:underline">
                                  ver os equipamentos
                                </Link>
                              </>
                            )}
                            {i.type_code === CIENCIA_NO_CHECKLIST && ehCienciaPelaLeitura(i) && (
                              <>
                                {` · ${i.motivo} · `}
                                <a href={`/documentos/ciencia${qs(unidade.id)}`} className="text-primary hover:underline">
                                  comprovante de ciência
                                </a>
                              </>
                            )}
                            {dePessoa.has(i.type_id) && abreEquipe && (
                              <>
                                {" · "}
                                <Link href={`/documentos/equipe${qs(unidade.id)}`} className="text-primary hover:underline">
                                  ver a equipe
                                </Link>
                              </>
                            )}
                            {i.assignee_name && ` · responsável: ${i.assignee_name}`}
                          </p>
                          {i.review_state === "em_conferencia" && i.situacao !== "em_conferencia" && (
                            <p className="mt-0.5 text-xs text-sky-800 dark:text-sky-300">
                              Versão {i.review_version_no} esperando a conferência da franqueadora; até lá vale a versão {i.version_no}.
                            </p>
                          )}
                          {i.review_state === "devolvida" && (
                            <p className="mt-0.5 text-xs text-orange-800 dark:text-orange-300">
                              Versão {i.review_version_no} devolvida pela franqueadora: {i.review_note}
                            </p>
                          )}
                          {i.renewal_id && (
                            <p className="mt-0.5 text-xs text-violet-800 dark:text-violet-300">
                              Protocolo {i.renewal_number}
                              {i.renewal_requested_on ? ` pedido em ${formatIsoDateBr(i.renewal_requested_on)}` : ""}
                              {i.renewal_expires_on ? `; segura os avisos até ${formatIsoDateBr(i.renewal_expires_on)}` : ""}.
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {i.situacao === "nao_se_aplica" && i.waiver_id && poderes.aprovarDispensa && (
                            <DesfazerDispensa waiverId={i.waiver_id} />
                          )}
                          {i.situacao !== "nao_se_aplica" && i.can_send && !semEnvio(i) && (
                            <EnviarDocumento
                              clinicId={unidade.id}
                              typeId={i.type_id}
                              nomeDoTipo={i.type_name}
                              validade={i.validity_kind}
                              dias={i.validity_days}
                              exigeArquivo={exigeArquivo.get(i.type_id) ?? true}
                              hoje={hoje}
                              versaoAtual={i.version_no}
                              proximaVersao={i.review_version_no ? i.review_version_no + 1 : null}
                              conferencia={i.criticality === 5}
                              contrato={i.family === "contrato"}
                              fornecedores={fornecedores}
                              franchiseId={i.type_code.startsWith("FRA-") ? franqueadoDaUnidade : null}
                              compacto
                            />
                          )}
                          {(i.situacao === "a_vencer" || i.situacao === "vencido") && i.document_id && i.can_send && (
                            <AnexarProtocolo documentId={i.document_id} nomeDoTipo={i.type_name} hoje={hoje} />
                          )}
                          {i.can_send && !semEnvio(i) && (
                            <DefinirResponsavel
                              clinicId={unidade.id}
                              typeId={i.type_id}
                              nomeDoTipo={i.type_name}
                              atual={i.assignee_id ?? null}
                              candidatos={candidatos}
                            />
                          )}
                          {(i.situacao === "pendente" || i.situacao === "devolvido") && !i.waiver_status && poderes.pedirDispensa && !semEnvio(i) && (
                            <PedirDispensa clinicId={unidade.id} typeId={i.type_id} nomeDoTipo={i.type_name} />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}

          {fora.length > 0 && (
            <details className="rounded-xl border px-4 py-3 text-sm">
              <summary className="cursor-pointer font-medium">
                Não exigidos nesta unidade ({fora.length}) — e por quê
              </summary>
              <ul className="mt-2 divide-y">
                {fora.map((i) => (
                  <li key={i.type_id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      {i.type_name} <span className="font-mono text-xs text-muted-foreground">{i.type_code}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{i.motivo}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
