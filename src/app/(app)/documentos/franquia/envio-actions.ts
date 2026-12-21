"use server";

import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth";
import { isValidCpf } from "@/lib/masks";
import {
  carregarEnvioDaFranquia,
  prepararEnvioDaFranquia,
  type PedidoDoEnvio,
} from "@/lib/documentos/envio-da-franquia-servidor";
import { pedeVigencia, type AlvoDoEnvio } from "@/lib/documentos/envio-da-franquia";
import { cancelarPacote, carregarReenvio, type ResendSigner } from "@/lib/signatures/pacote";
import { descartarRascunho, enviarPacote, type PrepareResult, type SendResult } from "@/lib/signatures/send";

/**
 * AS AÇÕES DA JANELA "ENVIAR PARA ASSINAR" DA FRANQUIA E DA PARCERIA
 * (DOC6b2, 5011). O trabalho mora em `envio-da-franquia-servidor.ts`; aqui é a
 * sessão e a revalidação das telas. Cancelar e ver os links (L9) usam as ações
 * de sempre do pacote, que conferem "quem gere a franquia" no banco.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function alvoValido(a: AlvoDoEnvio): AlvoDoEnvio | null {
  if (a.tipo === "franqueado") {
    return /^FQ-\d{6,}$/.test(a.codigo) && /^FRA-\d{2}$/.test(a.typeCode) ? { tipo: "franqueado", codigo: a.codigo, typeCode: a.typeCode } : null;
  }
  return UUID.test(a.supplierId) && UUID.test(a.clinicId) ? { tipo: "parceiro", supplierId: a.supplierId, clinicId: a.clinicId } : null;
}

export type JanelaDoEnvio = {
  modeloNome: string;
  modeloVersao: number;
  typeCode: string;
  typeName: string;
  authLevel: string;
  witnessCount: number;
  camposDoEnvio: { key: string; label: string }[];
  pedeVigencia: boolean;
  parte: string;
  assinante: { name: string; cpfOk: boolean; temContato: boolean } | null;
  faltaNaQualificacao: string[];
  ultimoRepresentante: { name: string; cpf: string; email: string; phone: string } | null;
  staff: { key: string; name: string; roleLabel: string; hasCpf: boolean; hasContact: boolean }[];
  risarte: { key: string; name: string; roleLabel: string }[];
  semRepresentanteDaRisarte: boolean;
  expiryDays: number;
  zapsign: { configured: boolean; fake: boolean; env: "sandbox" | "production" };
};

const temContato = (phone: string | null, email: string | null) => !!(phone && phone.replace(/\D/g, "").length >= 10) || !!email;

export async function abrirEnvio(alvoBruto: AlvoDoEnvio): Promise<{ ok: true; janela: JanelaDoEnvio } | { ok: false; error: string }> {
  const session = await getSessionContext();
  const alvo = alvoValido(alvoBruto);
  if (!alvo) return { ok: false, error: "Envio inválido." };
  const r = await carregarEnvioDaFranquia(session, alvo);
  if (!r.ok) return r;
  const c = r.ctx;
  return {
    ok: true,
    janela: {
      modeloNome: c.modelo.template_name,
      modeloVersao: c.modelo.version_no,
      typeCode: c.modelo.type_code,
      typeName: c.modelo.type_name,
      authLevel: c.modelo.auth_level,
      witnessCount: c.modelo.witness_count,
      camposDoEnvio: c.modelo.send_fields,
      pedeVigencia: pedeVigencia(c.modelo.type_code),
      parte: c.parte.nome,
      assinante: c.assinante ? { name: c.assinante.name, cpfOk: isValidCpf(c.assinante.cpf ?? ""), temContato: temContato(c.assinante.phone, c.assinante.email) } : null,
      faltaNaQualificacao: c.faltaNaQualificacao,
      ultimoRepresentante: c.ultimoRepresentante
        ? { name: c.ultimoRepresentante.name, cpf: c.ultimoRepresentante.cpf ?? "", email: c.ultimoRepresentante.email ?? "", phone: c.ultimoRepresentante.phone ?? "" }
        : null,
      staff: c.staff.map((s) => ({ key: s.key, name: s.name, roleLabel: s.role_label, hasCpf: isValidCpf(s.cpf ?? ""), hasContact: temContato(s.phone, s.email) })),
      risarte: c.risarte.map((s) => ({ key: s.key, name: s.name, roleLabel: s.role_label })),
      semRepresentanteDaRisarte: c.modelo.risarte_signer_mode !== "none" && c.risarte.length === 0,
      expiryDays: c.expiryDays,
      zapsign: c.zapsign,
    },
  };
}

export async function prepararEnvio(pedido: PedidoDoEnvio): Promise<PrepareResult> {
  const session = await getSessionContext();
  const alvo = alvoValido(pedido.alvo);
  if (!alvo) return { ok: false, error: "Envio inválido." };
  return prepararEnvioDaFranquia(session, { ...pedido, alvo, witnessKeys: pedido.witnessKeys.filter((k) => typeof k === "string").slice(0, 2) });
}

function revalidar(codigo: string | null) {
  revalidatePath("/documentos/franquia");
  revalidatePath("/documentos/franquia/parceiros");
  if (codigo) revalidatePath(`/documentos/franquia/${codigo}`);
  revalidatePath("/assinaturas");
}

export async function concluirEnvio(input: { packageId: string; codigo: string | null }): Promise<SendResult> {
  const session = await getSessionContext();
  if (!UUID.test(input.packageId)) return { ok: false, error: "Envio inválido." };
  const r = await enviarPacote({ session, packageId: input.packageId });
  if (r.ok) revalidar(input.codigo && /^FQ-\d{6,}$/.test(input.codigo) ? input.codigo : null);
  return r;
}

export async function descartarEnvioDaFranquia(input: { packageId: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getSessionContext();
  if (!UUID.test(input.packageId)) return { ok: false, error: "Envio inválido." };
  return descartarRascunho({ session, packageId: input.packageId });
}

export async function cancelarEnvio(input: { packageId: string; motivo: string; codigo: string | null }): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getSessionContext();
  if (!UUID.test(input.packageId)) return { ok: false, error: "Envio inválido." };
  const r = await cancelarPacote(session, input.packageId, input.motivo);
  if (!r.ok) return r;
  revalidar(input.codigo && /^FQ-\d{6,}$/.test(input.codigo) ? input.codigo : null);
  return { ok: true };
}

export async function linksDoEnvio(input: { packageId: string }): Promise<{ ok: true; number: string; signers: ResendSigner[] } | { ok: false; error: string }> {
  const session = await getSessionContext();
  if (!UUID.test(input.packageId)) return { ok: false, error: "Envio inválido." };
  const r = await carregarReenvio(session, input.packageId);
  if (!r.ok) return r;
  return { ok: true, number: r.number, signers: r.signers };
}
