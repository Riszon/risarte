import "server-only";
import { createClient } from "@/lib/supabase/server";
import { evaluationLabel, type EvaluationKind } from "@/lib/clinical";
import type { SugestaoDePprNaRodada } from "./sugestao";

/**
 * As rodadas do cliente em que o Coordenador sugeriu o PPR+ (0441).
 *
 * Lê pela regra de leitura da rodada (`clinical_evaluations`): quem não pode
 * ver a avaliação recebe lista vazia. Leitura À PARTE de propósito: enquanto
 * um banco não recebeu a 0441, só esta consulta falha — a tela segue sem a
 * sugestão em vez de perder as rodadas inteiras. `disponivel: false` diz isso
 * a quem chama (o quadro some em vez de fingir que grava).
 */
export async function carregarSugestoesDePpr(
  clientId: string
): Promise<{ disponivel: boolean; sugestoes: SugestaoDePprNaRodada[] }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_evaluations")
    .select(
      "id, kind, seq, title, ppr_suggestion_note, ppr_suggested_at, suggested_by:profiles!clinical_evaluations_ppr_suggested_by_fkey ( full_name )"
    )
    .eq("client_id", clientId)
    .eq("ppr_suggested", true)
    .order("ppr_suggested_at", { ascending: false });
  if (error) {
    console.error("carregarSugestoesDePpr failed:", error.message);
    return { disponivel: false, sugestoes: [] };
  }
  type Linha = {
    id: string;
    kind: EvaluationKind;
    seq: number;
    title: string | null;
    ppr_suggestion_note: string | null;
    ppr_suggested_at: string | null;
    suggested_by: { full_name: string } | { full_name: string }[] | null;
  };
  return {
    disponivel: true,
    sugestoes: ((data ?? []) as unknown as Linha[]).map((e) => ({
      evaluationId: e.id,
      rodada: evaluationLabel(e),
      nota: e.ppr_suggestion_note,
      em: e.ppr_suggested_at,
      por: (Array.isArray(e.suggested_by) ? e.suggested_by[0] : e.suggested_by)?.full_name ?? null,
    })),
  };
}
