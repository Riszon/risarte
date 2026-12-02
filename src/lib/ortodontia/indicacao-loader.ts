import "server-only";
import { createClient } from "@/lib/supabase/server";
import { evaluationLabel, type EvaluationKind } from "@/lib/clinical";

/** A indicação de ortodontia mais recente do Coordenador (0333), para leitura. */
export type IndicacaoDeOrtodontia = {
  rodada: string;
  nota: string | null;
  em: string | null;
  por: string | null;
};

/**
 * Lê à parte das rodadas, pela regra de leitura da avaliação: quem não pode
 * ver a avaliação recebe nada, e uma falha vira ausência (o resumo da ficha
 * segue sem a linha em vez de quebrar).
 */
export async function carregarIndicacaoDeOrtodontia(
  clientId: string
): Promise<IndicacaoDeOrtodontia | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_evaluations")
    .select(
      "id, kind, seq, title, ortho_indication_note, ortho_indicated_at, indicated_by:profiles!clinical_evaluations_ortho_indicated_by_fkey ( full_name )"
    )
    .eq("client_id", clientId)
    .eq("ortho_indicated", true)
    .order("ortho_indicated_at", { ascending: false })
    .limit(1);
  if (error) {
    console.error("carregarIndicacaoDeOrtodontia failed:", error.message);
    return null;
  }
  const e = data?.[0] as
    | {
        kind: EvaluationKind;
        seq: number;
        title: string | null;
        ortho_indication_note: string | null;
        ortho_indicated_at: string | null;
        indicated_by: { full_name: string } | { full_name: string }[] | null;
      }
    | undefined;
  if (!e) return null;
  return {
    rodada: evaluationLabel(e),
    nota: e.ortho_indication_note,
    em: e.ortho_indicated_at,
    por: (Array.isArray(e.indicated_by) ? e.indicated_by[0] : e.indicated_by)?.full_name ?? null,
  };
}
