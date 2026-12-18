import type { Metadata } from "next";
import { IdCard } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CabecalhoDeModulo } from "@/components/cabecalho-modulo";
import { getSessionContext } from "@/lib/auth";
import { todayInBrazil } from "@/lib/dates";
import { canViewDocumentos } from "@/lib/documentos/access";
import { cartaoDaPessoa, itensDaPessoa, minhasFichas } from "@/lib/documentos/dados";
import { rotuloDaCategoria, rotuloDoVinculo } from "@/lib/documentos/pessoas";
import { DocumentosDaPessoa } from "../equipe/itens";

export const metadata: Metadata = { title: "Meus documentos" };
export const dynamic = "force-dynamic";

/**
 * MEUS DOCUMENTOS (DOC5a, H6): o que é pedido de quem está logado, com a
 * situação e a validade, e o envio do próprio documento (que espera a
 * conferência). Aberta a toda a equipe QUANDO o dono liberar (D2): até lá o
 * banco diz que está fechada (`doc_my_person`).
 */
export default async function MeusDocumentosPage() {
  const session = await getSessionContext();
  const fichas = await minhasFichas();
  const abertas = fichas.dados.filter((f) => f.is_open);
  const blocos = await Promise.all(
    abertas.map(async (f) => {
      const cartao = await cartaoDaPessoa(f.staff_code);
      const itens = cartao.dados ? await itensDaPessoa(cartao.dados.staff_id) : null;
      return { cartao: cartao.dados, itens };
    }),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <CabecalhoDeModulo
        chapeu="Documentos"
        icone={IdCard}
        titulo="Meus documentos"
        descricao="Os documentos que a rede pede de você: a situação de cada um, a validade e o envio. O que você envia vale depois de conferido."
        voltar={{ href: "/documentos/leitura", rotulo: "Para ler" }}
      />

      {fichas.semMigracao || fichas.erro ? (
        <p className="text-sm text-muted-foreground">Esta tela ainda não está disponível neste ambiente.</p>
      ) : fichas.dados.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Seu login não está ligado a uma ficha em Risartanos. Peça ao Gerente para ligar a ficha ao seu acesso.
        </p>
      ) : abertas.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Esta tela ainda não foi liberada para a equipe. Enquanto isso, entregue seus documentos ao Gerente da unidade.
        </p>
      ) : (
        blocos.map(({ cartao, itens }) =>
          cartao ? (
            <Card key={cartao.staff_id}>
              <CardHeader>
                <CardTitle className="text-base">
                  {cartao.staff_name} <span className="font-mono text-xs text-muted-foreground">{cartao.staff_code}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  {rotuloDaCategoria(cartao.category)} · vínculo: {rotuloDoVinculo(cartao.contract_type)} · trabalha em: {cartao.units ?? "—"}
                </p>
                {itens?.erro || !itens ? (
                  <p className="text-sm text-destructive">Não foi possível ler os documentos. Tente de novo em instantes.</p>
                ) : (
                  <DocumentosDaPessoa
                    staffId={cartao.staff_id}
                    homeClinicId={cartao.home_clinic_id}
                    itens={itens.dados}
                    hoje={todayInBrazil()}
                    propria={!cartao.can_manage}
                    comLinkDoDocumento={canViewDocumentos(session)}
                  />
                )}
              </CardContent>
            </Card>
          ) : null,
        )
      )}
    </div>
  );
}
