/**
 * AP226 (OC-00054, decisão do dono 16/12/2026): quem envia arquivo tem de
 * SABER que está enviando — e que o que escolheu ainda não foi salvo.
 * Regras puras do texto do andamento (a tela está em
 * `src/components/envio-de-arquivos.tsx`).
 */

/** "Enviando 2 de 5 · foto.jpg" (o arquivo em curso é o `atual`, contado a partir de 1). */
export function textoDoAndamento(atual: number, total: number, nome?: string | null): string {
  const t = Math.max(1, Math.floor(total));
  const a = Math.min(t, Math.max(1, Math.floor(atual)));
  const base = t === 1 ? "Enviando o arquivo" : `Enviando ${a} de ${t}`;
  const n = (nome ?? "").trim();
  return n ? `${base} · ${n}` : base;
}

/** Percentual da barra: os arquivos JÁ terminados sobre o total. */
export function percentualDoEnvio(terminados: number, total: number): number {
  if (!(total > 0)) return 0;
  const p = (Math.max(0, terminados) / total) * 100;
  return Math.min(100, Math.round(p));
}

/** O aviso do arquivo escolhido e ainda NÃO salvo (o envio é em dois cliques). */
export function avisoDeNaoEnviados(quantidade: number, botao: string): string | null {
  if (!(quantidade > 0)) return null;
  const qual = quantidade === 1 ? "O arquivo escolhido ainda não foi salvo" : `Os ${quantidade} arquivos escolhidos ainda não foram salvos`;
  return `${qual}. Clique em "${botao}" para salvar.`;
}
