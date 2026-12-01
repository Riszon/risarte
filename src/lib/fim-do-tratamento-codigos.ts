import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * O código (VD-…) das vendas diretas de uma decisão do fim do tratamento.
 * Lido sem a regra de linha da venda: quem responde a decisão (o Dentista)
 * nem sempre vê a venda, e aqui só sai o código — nada pessoal.
 */
export async function codigosDasVendas(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  if (unicos.length === 0) return new Map();
  const { data } = await createAdminClient().from("direct_sales").select("id, code").in("id", unicos);
  return new Map(
    (data ?? []).filter((v) => v.code).map((v) => [v.id as string, v.code as string])
  );
}
