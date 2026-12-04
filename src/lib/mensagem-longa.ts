/**
 * MENSAGEM LONGA (OC-00034, 0.508.0).
 *
 * O aviso do Centro de Planejamento podia ter 1.255 caracteres em vários
 * parágrafos, e a lista de Notificações mostrava uma linha. A regra de quando
 * oferecer "Ver mensagem completa" mora aqui, pura, para a lista e o Painel do
 * Coordenador decidirem igual.
 */

/** Acima disto, a mensagem não cabe nas duas linhas fechadas. */
export const LIMITE_DA_MENSAGEM_CURTA = 140;

/** A mensagem precisa do botão para ser lida inteira? */
export function mensagemPrecisaAbrir(texto: string | null | undefined): boolean {
  const t = (texto ?? "").trim();
  if (!t) return false;
  return t.length > LIMITE_DA_MENSAGEM_CURTA || t.includes("\n");
}
