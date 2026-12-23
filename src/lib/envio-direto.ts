/**
 * AP249 (OC-00065): o arquivo vai DIRETO do navegador ao armazenamento.
 *
 * Ação de servidor não recebe arquivo: o Next recusa o pedido acima de 1 MB
 * antes de a ação rodar (a página cai em erro), e a Vercel corta em ~4,5 MB.
 * O servidor confere a permissão e dá uma autorização de envio para UM
 * caminho; o navegador manda o arquivo; a ação seguinte recebe só o caminho.
 * Regras puras, usadas na tela (antes de enviar) e no servidor.
 */

export const LIMITE_DO_ENVIO = 10 * 1024 * 1024;

const EXTENSAO: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export const TIPOS_PDF_OU_FOTO = ["application/pdf", "image/png", "image/jpeg", "image/webp"] as const;
export const TIPOS_SEM_WEBP = ["application/pdf", "image/png", "image/jpeg"] as const;

export type ArquivoAEnviar = { tipo: string; tamanho: number };
export type AutorizacaoDeEnvio = { ok: true; path: string; token: string } | { ok: false; error: string };

/** O que está errado com o arquivo, ou `null` quando pode ser enviado. */
export function erroDoArquivo(a: ArquivoAEnviar, tipos: readonly string[] = TIPOS_PDF_OU_FOTO): string | null {
  const tamanho = Number(a?.tamanho);
  if (!Number.isFinite(tamanho) || tamanho <= 0) return "O arquivo está vazio. Escolha outro.";
  if (tamanho > LIMITE_DO_ENVIO) return "O arquivo passa de 10 MB.";
  if (!tipos.includes(a.tipo)) {
    return tipos.includes("image/webp") ? "Envie um PDF ou uma foto (PNG, JPG ou WEBP)." : "Use PDF, PNG ou JPG.";
  }
  return null;
}

export function extensaoDoTipo(tipo: string): string {
  return EXTENSAO[tipo] ?? "bin";
}

/** Só vale arquivo da pasta esperada, com o nome que o servidor gera. */
export function caminhoNaPasta(path: unknown, pasta: string): path is string {
  if (typeof path !== "string" || !pasta || !path.startsWith(`${pasta}/`)) return false;
  return /^[0-9a-z-]+\.(pdf|png|jpg|webp)$/.test(path.slice(pasta.length + 1));
}
