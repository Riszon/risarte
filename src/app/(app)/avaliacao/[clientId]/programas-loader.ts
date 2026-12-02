import "server-only";
import { indicaDb } from "@/lib/indica/db";

export type IndicaNoCockpit = {
  embaixador: { nivel: string; codigo: string; ativo: boolean } | null;
  indicadoPor: string | null;
};

/**
 * O cliente no Indica +Risos, para o selo do cockpit: se é Embaixador e quem
 * o indicou. As mesmas visões que a ficha lê (`SeloIndica`), com a regra de
 * linha do módulo valendo.
 *
 * ⚠️ Falha do módulo devolve `null` — "não consegui ler", nunca "não
 * participa": o cockpit simplesmente não mostra o selo.
 */
export async function carregarIndicaDoCliente(clientId: string): Promise<IndicaNoCockpit | null> {
  try {
    const db = await indicaDb();
    const [emb, ind] = await Promise.all([
      db
        .from("v_embaixadores")
        .select("codigo, status, nivel_nome")
        .eq("cliente_id", clientId)
        .maybeSingle<{ codigo: string; status: string; nivel_nome: string }>(),
      db
        .from("v_indicacoes")
        .select("embaixador_rotulo, parceiro_nome")
        .eq("cliente_indicado_id", clientId)
        .order("registrada_em", { ascending: false })
        .limit(1)
        .maybeSingle<{ embaixador_rotulo: string | null; parceiro_nome: string | null }>(),
    ]);
    if (emb.error || ind.error) return null;
    return {
      embaixador: emb.data
        ? { nivel: emb.data.nivel_nome, codigo: emb.data.codigo, ativo: emb.data.status === "ativo" }
        : null,
      indicadoPor: ind.data ? (ind.data.embaixador_rotulo ?? ind.data.parceiro_nome ?? null) : null,
    };
  } catch {
    return null;
  }
}
