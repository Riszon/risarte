"use server";

// O Painel do Coordenador (0439): a lista por trás de cada número. Quem pode
// ler é o banco (`coordinator_panel_list`); aqui só se traduz a recusa.

import { getSessionContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LinhaDaLista } from "@/lib/painel-coordenador";

export type ListaDoPainel = { ok: true; linhas: LinhaDaLista[] } | { ok: false; error: string };

export async function listarDoPainel(chave: string, de: string, ate: string): Promise<ListaDoPainel> {
  const session = await getSessionContext();
  const clinicId = session.activeClinic?.id;
  if (!clinicId) return { ok: false, error: "Selecione uma unidade no menu lateral." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("coordinator_panel_list", {
    p_clinic_id: clinicId,
    p_key: chave,
    p_from: de,
    p_to: ate,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Sua função não vê esta lista." };
    console.error("coordinator_panel_list: falhou");
    return { ok: false, error: "Não foi possível montar a lista. Atualize a tela." };
  }
  return { ok: true, linhas: (data ?? []) as LinhaDaLista[] };
}
