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

/**
 * Normativos (DOC4a, 5004): escrever e aprovar. Não dependem do módulo:
 * quem escreve POP pode não ver o checklist das unidades (D2). O banco
 * confere de novo em cada função `doc_norm_*`.
 */
export function canWriteNormativos(session: SessionContext): boolean {
  return pode(session, "acao.documentos.normativos_escrever");
}

export function canApproveNormativos(session: SessionContext): boolean {
  return pode(session, "acao.documentos.normativos_aprovar");
}

export function canEditNormativos(session: SessionContext): boolean {
  return canWriteNormativos(session) || canApproveNormativos(session);
}

/**
 * Adotar na unidade (DOC4b, 5006). Por unidade: o banco confere de novo em
 * `doc_norm_adopt` e `doc_norm_set_unit_note`. Aqui é para mostrar a entrada.
 */
export function canAdoptNormativos(session: SessionContext): boolean {
  return pode(session, "acao.documentos.normativos_adotar");
}

/**
 * Documentos da equipe (DOC5a, 5007). Por unidade; o banco confere de novo em
 * `doc_people` e nas portas `doc_person_*`. Aqui é para mostrar a entrada.
 */
export function canSeePeopleDocs(session: SessionContext): boolean {
  return pode(session, "acao.documentos.pessoas_ver") || pode(session, "acao.documentos.pessoas_enviar");
}

/**
 * Equipamentos (DOC5b, 5008). Abrir: quem vê o módulo ou cadastra
 * equipamentos; cadastrar: a permissão nova. Por unidade, o banco confere de
 * novo em `doc_equipment_*`.
 */
export function canManageEquipment(session: SessionContext): boolean {
  return pode(session, "acao.documentos.equipamentos");
}

export function canOpenEquipment(session: SessionContext): boolean {
  return canViewDocumentos(session) || canManageEquipment(session);
}

/**
 * Franquia (DOC6a, 5009): franqueados, COF, datas e implantação. O banco
 * confere de novo em `doc_franchise_*` e `doc_implantation*`.
 */
export function canManageFranchise(session: SessionContext): boolean {
  return pode(session, "acao.documentos.franquia");
}

/** A biblioteca de contratos: quem vê o módulo (o banco recorta pelo sigilo). */
export function canViewContracts(session: SessionContext): boolean {
  return canViewDocumentos(session) || canManageFranchise(session);
}

/**
 * Modelos de contrato da franquia e da parceria (DOC6b1, 5010). Escrever e
 * aprovar nascem sem papel (K3); quem gere a franquia também vê a lista. O
 * banco confere de novo em cada `doc_model_*`.
 */
export function canWriteModels(session: SessionContext): boolean {
  return pode(session, "acao.documentos.modelos_escrever");
}

export function canApproveModels(session: SessionContext): boolean {
  return pode(session, "acao.documentos.modelos_aprovar");
}

export function canSeeModels(session: SessionContext): boolean {
  return canWriteModels(session) || canApproveModels(session) || canManageFranchise(session);
}
