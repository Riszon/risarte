// Painel do Coordenador — quem vê (só no servidor: usa a sessão).
// A barreira real é o banco (`coordinator_panel`: Coordenador e Gerente).

import { pode, type SessionContext } from "@/lib/auth";

/** Vê o painel (menu e tela). */
export function canViewPainelCoordenador(session: SessionContext, clinicId?: string | null): boolean {
  return pode(session, "modulo.painel_coordenador", clinicId);
}
