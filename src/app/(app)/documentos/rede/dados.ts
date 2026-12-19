import "server-only";
import {
  adesaoPorTipo,
  equipeEEquipamentosDaRede,
  estatisticasDaConferencia,
  historicoDaRede,
  painelDaRede,
  vencimentosDaRede,
} from "@/lib/documentos/dados";
import { colunasDoMapa, filtrarUnidades, lerBanda, ordenarUnidades, resumoDaRede, type Banda } from "@/lib/documentos/nota";
import { createClient } from "@/lib/supabase/server";

/** POPs e orientações na rede (DOC4b, 5006): leitura e adoção por unidade. */
export type LeituraDaUnidade = {
  clinic_id: string;
  clinic_name: string;
  publico: number;
  leram: number;
  atrasados: number;
  documentos: number;
  adotados: number;
  serie_total: number;
  serie_ok: number;
};

/** POPs e orientações na rede: cada documento publicado. */
export type LeituraDoDocumento = {
  code: string;
  own_code: string;
  title: string;
  serie_item: number | null;
  for_patients: boolean;
  publico: number;
  leram: number;
  atrasados: number;
  unidades: number;
  adotaram: number;
  review_overdue: boolean;
  next_review_on: string | null;
};

/**
 * A CARGA DO PAINEL DA REDE (DOC3) — a mesma para a tela e para a planilha:
 * a planilha traz exatamente o que a tela mostra, com o mesmo filtro.
 */
export type FiltrosDaRede = { estado: string | null; cidade: string | null; cor: Banda | null; ordem: "pior" | "melhor" | "nome" };

export function lerFiltros(sp: Record<string, string | undefined>): FiltrosDaRede {
  const estado = (sp.estado ?? "").trim().toUpperCase() || null;
  const cidade = (sp.cidade ?? "").trim() || null;
  const cor = sp.cor ? lerBanda(sp.cor) : null;
  const ordem = sp.ordem === "melhor" || sp.ordem === "nome" ? sp.ordem : "pior";
  return { estado, cidade, cor, ordem };
}

export async function carregarRede(f: FiltrosDaRede) {
  const painel = await painelDaRede();
  const todas = painel.unidades;
  const filtradas = ordenarUnidades(filtrarUnidades(todas, f), f.ordem);
  // Sem filtro, o banco usa o alcance inteiro (nulo); com filtro, só as do recorte.
  const algumFiltro = Boolean(f.estado || f.cidade || f.cor);
  const ids = algumFiltro ? filtradas.map((u) => u.clinic_id) : null;

  const supabase = await createClient();
  const [historico, adesao, vencimentos, conferencia, porUnidade, porDocumento, equipeEEquipamentos] = await Promise.all([
    historicoDaRede(ids, 365),
    adesaoPorTipo(ids),
    vencimentosDaRede(ids, 12),
    estatisticasDaConferencia(ids),
    supabase.rpc("doc_norm_network_by_unit", { p_clinic_ids: ids }),
    supabase.rpc("doc_norm_network_by_norm", { p_clinic_ids: ids }),
    equipeEEquipamentosDaRede(ids),
  ]);
  if (porUnidade.error) console.error("documentos: leitura por unidade:", porUnidade.error.message);
  if (porDocumento.error) console.error("documentos: leitura por documento:", porDocumento.error.message);

  const estados = [...new Set(todas.map((u) => u.state).filter((s): s is string => Boolean(s)))].sort();
  const cidades = [...new Set(todas.filter((u) => !f.estado || u.state === f.estado).map((u) => u.city).filter((c): c is string => Boolean(c)))].sort(
    (a, b) => a.localeCompare(b, "pt-BR"),
  );
  const ultima = todas
    .map((u) => u.computed_at)
    .filter((c): c is string => Boolean(c))
    .sort()
    .at(-1) ?? null;

  return {
    erro: painel.erro,
    todas,
    unidades: filtradas,
    colunas: colunasDoMapa(filtradas),
    resumo: resumoDaRede(filtradas),
    criticas: filtradas.filter((u) => (u.nota?.critical.length ?? 0) > 0),
    historico,
    adesao,
    vencimentos,
    conferencia,
    leitura: {
      erro: Boolean(porUnidade.error || porDocumento.error),
      unidades: (porUnidade.data ?? []) as LeituraDaUnidade[],
      documentos: (porDocumento.data ?? []) as LeituraDoDocumento[],
    },
    equipeEEquipamentos,
    estados,
    cidades,
    ultima,
  };
}
