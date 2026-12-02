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

export type PedidoDeHorario = { ok: true; mensagem: string } | { ok: false; error: string };

/**
 * OC-00194 (0440): quem vê o painel e não agenda pede o horário à Recepção.
 * Quem pode pedir e a quem o aviso vai é o banco que decide.
 */
export async function pedirHorarioARecepcao(clientId: string, tipo: string | null): Promise<PedidoDeHorario> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_scheduling_from_reception", {
    p_client_id: clientId,
    p_type: tipo,
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED")) return { ok: false, error: "Sua função não pode pedir horário para este cliente." };
    if (error.message.includes("CLIENT_NOT_FOUND")) return { ok: false, error: "Cliente não encontrado." };
    console.error("request_scheduling_from_reception: falhou");
    return { ok: false, error: "Não foi possível enviar o pedido. Tente de novo." };
  }
  const r = (data ?? {}) as { recepcionistas?: number; enviados?: number };
  if (!r.recepcionistas) return { ok: false, error: "Esta unidade não tem recepcionista cadastrada para receber o pedido." };
  if (!r.enviados) return { ok: true, mensagem: "A recepção já recebeu hoje o pedido deste cliente." };
  return { ok: true, mensagem: "Pedido enviado à recepção. O aviso some quando o horário for marcado." };
}
