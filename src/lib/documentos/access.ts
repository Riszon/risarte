import { pode, type SessionContext } from "@/lib/auth";

/**
 * O menu e a entrada das telas. A decisão de verdade é do banco (`doc_can`,
 * 5001), que lê a mesma matriz; aqui é para esconder o que não serve.
 * D2: nasce só com o Admin Master (padrões vazios em `permissions.ts`).
 */
export function canViewDocumentos(session: SessionContext): boolean {
  return pode(session, "modulo.documentos");
}

/** O painel da rede (DOC3). O banco confere de novo (`doc_network_panel`). */
export function canViewDocumentosRede(session: SessionContext): boolean {
  return pode(session, "acao.documentos.painel_rede");
}
