import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { UserRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { logAudit } from "@/lib/audit";
import { getSessionContext } from "@/lib/auth";
import { todayInBrazil } from "@/lib/dates";
import { canViewDocumentos } from "@/lib/documentos/access";
import { cartaoDaPessoa, itensDaPessoa, leiturasDaSerie } from "@/lib/documentos/dados";
import { rotuloDaCategoria, rotuloDoVinculo } from "@/lib/documentos/pessoas";
import { DocumentosDaPessoa } from "../itens";
import { CategoriaDaPessoa } from "../ligar";
import { CienciaDaPessoa } from "../ciencia";

export const metadata: Metadata = { title: "Documentos da pessoa" };
export const dynamic = "force-dynamic";

/**
 * OS DOCUMENTOS DE UMA PESSOA DA EQUIPE (DOC5a). O endereço leva o código da
 * ficha. O banco decide quem abre (`doc_person_card`) e o que aparece
 * (`doc_person_items`: só os tipos cujo sigilo quem abre enxerga). A
 * abertura fica na trilha de acesso, sem dado pessoal.
 */
export default async function PessoaPage({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSessionContext();
  const { codigo: cru } = await params;
  const sp = await searchParams;
  const codigo = decodeURIComponent(cru);
  if (!/^[A-Za-z0-9-]{3,60}$/.test(codigo)) notFound();

  const cartao = await cartaoDaPessoa(codigo);
  if (cartao.semMigracao) redirect("/documentos");
  if (cartao.recusado || !cartao.dados) notFound();
  const pessoa = cartao.dados;
  const [itens, ciencia] = await Promise.all([itensDaPessoa(pessoa.staff_id), leiturasDaSerie(null, pessoa.staff_id)]);

  await logAudit({ action: "view", entityType: "doc_person", entityId: pessoa.staff_id, clinicId: pessoa.home_clinic_id });

  const voltar = /^[0-9a-f-]{36}$/i.test(sp.unidade ?? "") ? `/documentos/equipe?unidade=${sp.unidade}` : "/documentos/equipe";

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos da equipe"
        icone={UserRound}
        titulo={pessoa.staff_name}
        descricao={`${pessoa.staff_code} · trabalha em: ${pessoa.units ?? "nenhuma unidade ativa"}`}
        voltar={{ href: voltar, rotulo: "Equipe" }}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">O que define os documentos desta pessoa</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Categoria profissional:</span>
            {pessoa.can_manage ? (
              <CategoriaDaPessoa staffId={pessoa.staff_id} atual={pessoa.category} sugerida={pessoa.category_auto} />
            ) : (
              <span>{rotuloDaCategoria(pessoa.category)}</span>
            )}
          </p>
          <p>
            <span className="text-muted-foreground">Vínculo (da ficha em Risartanos):</span> {rotuloDoVinculo(pessoa.contract_type)}
          </p>
          {!pessoa.contract_type && (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Sem o vínculo na ficha, o sistema não pede os documentos de quem é CLT (ASO, vacinação, contrato de trabalho). Preencha em Risartanos.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documentos</CardTitle>
        </CardHeader>
        <CardContent>
          {itens.erro ? (
            <p className="text-sm text-destructive">Não foi possível ler os documentos. Tente de novo em instantes.</p>
          ) : (
            <DocumentosDaPessoa
              staffId={pessoa.staff_id}
              homeClinicId={pessoa.home_clinic_id}
              itens={itens.dados}
              hoje={todayInBrazil()}
              propria={pessoa.is_self && !pessoa.can_manage}
              comLinkDoDocumento={canViewDocumentos(session)}
            />
          )}
        </CardContent>
      </Card>

      {!ciencia.semMigracao && !ciencia.recusado && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ciência da Série de Boas Práticas</CardTitle>
          </CardHeader>
          <CardContent>
            <CienciaDaPessoa staffId={pessoa.staff_id} leitura={ciencia} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
