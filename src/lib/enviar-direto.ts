"use client";

import { createClient } from "@/lib/supabase/client";
import { erroDoArquivo, TIPOS_PDF_OU_FOTO, type ArquivoAEnviar, type AutorizacaoDeEnvio } from "@/lib/envio-direto";

/**
 * AP249: manda UM arquivo direto ao armazenamento e devolve o caminho, que é o
 * que vai para a ação de servidor. `pedir` é a ação que confere a permissão e
 * devolve a autorização de envio.
 */
export async function enviarDireto(
  balde: string,
  arquivo: File,
  pedir: (a: ArquivoAEnviar) => Promise<AutorizacaoDeEnvio>,
  tipos: readonly string[] = TIPOS_PDF_OU_FOTO
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const dados = { tipo: arquivo.type, tamanho: arquivo.size };
  const erro = erroDoArquivo(dados, tipos);
  if (erro) return { ok: false, error: erro };
  const a = await pedir(dados);
  if (!a.ok) return a;
  const { error } = await createClient().storage.from(balde).uploadToSignedUrl(a.path, a.token, arquivo, { contentType: arquivo.type });
  if (error) return { ok: false, error: "O arquivo não subiu e nada foi registrado. Confira a conexão e tente de novo." };
  return { ok: true, path: a.path };
}
