import { AsaasError } from "@/lib/asaas/client";

/**
 * 4040: a tentativa no cartão guardado falhou por RECUSA DO CARTÃO (conta como
 * tentativa) ou por falha do Asaas/da rede (não conta; tenta na próxima rodada)?
 * O Asaas responde a recusa com 400 (`bad_request`); 401/403/404/429/5xx, o
 * tempo esgotado e a recusa de ambiente não são do cartão.
 */
export function ehRecusaDoCartao(e: unknown): boolean {
  return e instanceof AsaasError && e.code === "bad_request";
}

/** O dia da próxima tentativa depois da recusa número `n` (1 a 3): vencimento + 2n. */
export function proximaTentativa(vencimento: string, n: number): string | null {
  if (n < 1 || n > 3) return null;
  const d = new Date(`${vencimento}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n * 2);
  return d.toISOString().slice(0, 10);
}
