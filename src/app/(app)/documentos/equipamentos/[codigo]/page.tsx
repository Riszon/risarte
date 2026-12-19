import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Wrench } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { formatBrDateTime, formatIsoDateBr, todayInBrazil } from "@/lib/dates";
import { canViewDocumentos } from "@/lib/documentos/access";
import { cartaoDoEquipamento, historicoDoEquipamento, itensDoEquipamento, unidadesVisiveis } from "@/lib/documentos/dados";
import { rotuloDoEquipamento } from "@/lib/documentos/equipamentos";
import { PESO_ROTULO, SITUACAO_ROTULO, SITUACAO_TOM } from "@/lib/documentos/regras";
import { createClient } from "@/lib/supabase/server";
import { AbrirArquivo } from "../../abrir-arquivo";
import { ConferirVersao } from "../../conferencia";
import { EnviarDocumento } from "../../enviar-documento";
import { BaixaDoEquipamento, CadastroDeEquipamento, DesfazerBaixa, MudarDeUnidade } from "../formulario";

export const metadata: Metadata = { title: "Equipamento" };
export const dynamic = "force-dynamic";

/**
 * A FICHA DE UM EQUIPAMENTO (DOC5b): o cadastro, os laudos que ele deve (em
 * uso) ou guardou (baixado) e as mudanças de unidade. O banco decide quem
 * abre (`doc_equipment_card`) e quem envia cada laudo (`doc_equipment_items`,
 * a mesma permissão de envio dos documentos da unidade).
 */
export default async function EquipamentoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const session = await getSessionContext();
  const { codigo: cru } = await params;
  const codigo = decodeURIComponent(cru).toUpperCase();
  if (!/^EQ-\d{6}$/.test(codigo)) notFound();

  const cartao = await cartaoDoEquipamento(codigo);
  if (cartao.semMigracao) redirect("/documentos");
  if (cartao.recusado || !cartao.dados) notFound();
  const eq = cartao.dados;

  const supabase = await createClient();
  const [itens, historico, unidades, bens] = await Promise.all([
    itensDoEquipamento(eq.equipment_id),
    historicoDoEquipamento(eq.equipment_id),
    eq.can_manage ? unidadesVisiveis() : Promise.resolve(null),
    eq.can_manage && eq.can_see_finance
      ? supabase
          .from("fixed_assets")
          .select("id, code, name")
          .eq("clinic_id", eq.clinic_id)
          .order("code")
          .limit(500)
          .returns<{ id: string; code: string; name: string }[]>()
      : Promise.resolve(null),
  ]);

  await logAudit({ action: "view", entityType: "doc_equipment", entityId: eq.equipment_id, clinicId: eq.clinic_id });

  const hoje = todayInBrazil();
  const emUso = itens.dados.filter((i) => i.situacao !== "historico");
  const guardados = itens.dados.filter((i) => i.situacao === "historico");
  const outrasUnidades = (unidades?.unidades ?? []).filter((u) => u.id !== eq.clinic_id && u.type === "franchise_unit");
  const detalhes = [
    eq.brand && `Marca: ${eq.brand}`,
    eq.model && `Modelo: ${eq.model}`,
    eq.serial_number && `Nº de série: ${eq.serial_number}`,
    eq.anvisa_registration && `Registro na Anvisa: ${eq.anvisa_registration}`,
    eq.room && `Sala: ${eq.room}`,
    eq.fixed_asset_code && `Bem do Financeiro: ${eq.fixed_asset_code}`,
  ].filter(Boolean) as string[];

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Equipamentos"
        icone={Wrench}
        titulo={eq.name}
        descricao={`${eq.equipment_code} · ${rotuloDoEquipamento(eq.kind)} · ${eq.clinic_name}`}
        voltar={{ href: `/documentos/equipamentos?unidade=${eq.clinic_id}`, rotulo: "Equipamentos" }}
      />

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Cadastro</CardTitle>
          {eq.can_manage && (
            <div className="flex flex-wrap gap-2">
              {!eq.retired_on && (
                <CadastroDeEquipamento clinicId={eq.clinic_id} equipamento={eq} bens={eq.can_see_finance ? (bens?.data ?? []) : null} />
              )}
              {!eq.retired_on && (
                <MudarDeUnidade id={eq.equipment_id} codigo={eq.equipment_code} unidades={outrasUnidades} />
              )}
              {eq.retired_on ? <DesfazerBaixa id={eq.equipment_id} /> : <BaixaDoEquipamento id={eq.equipment_id} codigo={eq.equipment_code} />}
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          {detalhes.length ? detalhes.map((d) => <p key={d}>{d}</p>) : <p className="text-muted-foreground">Sem marca, modelo nem série informados.</p>}
          {eq.retired_on && (
            <p className="text-amber-800 dark:text-amber-300">
              Baixado em {formatIsoDateBr(eq.retired_on)}: {eq.retired_reason}. Saiu do checklist; os laudos ficam guardados abaixo.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Laudos e documentos</CardTitle>
        </CardHeader>
        <CardContent>
          {itens.erro ? (
            <p className="text-sm text-destructive">Não foi possível ler os laudos. Tente de novo em instantes.</p>
          ) : emUso.length === 0 && guardados.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum documento pedido deste equipamento.</p>
          ) : (
            <ul className="divide-y">
              {[...emUso, ...guardados].map((i) => (
                <li key={i.type_id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {i.situacao === "historico" ? (
                        <span className="inline-flex shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Guardado</span>
                      ) : (
                        <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${SITUACAO_TOM[i.situacao]}`}>
                          {SITUACAO_ROTULO[i.situacao]}
                        </span>
                      )}
                      <span className="font-medium">{i.type_name}</span>
                      {i.criticality === 5 && (
                        <span className="rounded bg-red-50 px-1.5 text-xs text-red-800 dark:bg-red-500/10 dark:text-red-300">{PESO_ROTULO[5]}</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-mono">{i.type_code}</span>
                      {i.document_code &&
                        (canViewDocumentos(session) ? (
                          <>
                            {" · "}
                            <Link href={`/documentos/${i.document_code}`} className="font-mono text-primary hover:underline">
                              {i.document_code}
                            </Link>
                          </>
                        ) : (
                          <span className="font-mono">{` · ${i.document_code}`}</span>
                        ))}
                      {i.version_no ? ` · versão ${i.version_no}` : ""}
                      {i.number ? ` · nº ${i.number}` : ""}
                      {i.valid_until ? ` · vale até ${formatIsoDateBr(i.valid_until)}` : i.version_no ? " · sem vencimento" : ""}
                      {i.days_left != null && i.days_left >= 0 && i.situacao === "a_vencer"
                        ? ` · faltam ${i.days_left} dia${i.days_left === 1 ? "" : "s"}`
                        : ""}
                    </p>
                    {i.review_state === "em_conferencia" && (
                      <p className="mt-0.5 text-xs text-sky-800 dark:text-sky-300">
                        Versão enviada esperando a conferência da franqueadora{i.version_no ? `; até lá vale a versão ${i.version_no}` : ""}.
                      </p>
                    )}
                    {i.review_state === "devolvida" && (
                      <p className="mt-0.5 text-xs text-orange-800 dark:text-orange-300">Versão devolvida: {i.review_note}</p>
                    )}
                    {i.situacao === "pendente" && i.how_to && <p className="mt-0.5 text-xs text-muted-foreground">Como conseguir: {i.how_to}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {i.version_id && i.has_file && <AbrirArquivo versionId={i.version_id} />}
                    {i.review_state === "em_conferencia" && i.review_version_id && i.review_has_file && (
                      <AbrirArquivo versionId={i.review_version_id} rotulo="Abrir o enviado" />
                    )}
                    {i.can_review && i.review_version_id && <ConferirVersao versionId={i.review_version_id} />}
                    {i.can_send && i.situacao !== "historico" && (
                      <EnviarDocumento
                        clinicId={eq.clinic_id}
                        equipmentId={eq.equipment_id}
                        typeId={i.type_id}
                        nomeDoTipo={i.type_name}
                        validade={i.validity_kind}
                        dias={i.validity_days}
                        exigeArquivo={i.requires_file}
                        hoje={hoje}
                        versaoAtual={i.version_no}
                        conferencia={i.criticality === 5}
                        compacto
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {(historico.dados.length > 0 || historico.erro) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Mudanças de unidade</CardTitle>
          </CardHeader>
          <CardContent>
            {historico.erro ? (
              <p className="text-sm text-destructive">Não foi possível ler o histórico.</p>
            ) : (
              <ul className="divide-y text-sm">
                {historico.dados.map((m) => (
                  <li key={m.moved_at} className="py-2">
                    {formatBrDateTime(m.moved_at)}: de {m.from_clinic} para {m.to_clinic}
                    {m.moved_by ? `, por ${m.moved_by}` : ""}. <span className="text-muted-foreground">{m.reason}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
