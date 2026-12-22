import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionContext } from "@/lib/auth";
import { todayInBrazil } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isZapsignConfigured, isZapsignFake, zapsignEnv } from "@/lib/zapsign/env";
import { modoDeAutenticacao, nivelDeAutenticacao } from "@/lib/signatures/auth-level";
import { loadStaffOptions } from "@/lib/signatures/envio-dados";
import { prazoDeAssinatura } from "@/lib/signatures/prazo";
import { razaoSocialDoDocumento } from "@/lib/signatures/razao-social";
import { gerarPdfDoPacote, type PrepareResult } from "@/lib/signatures/send";
import { candidatosDoRepresentante, montarSignatariosDaEmpresa } from "@/lib/signatures/signers";
import type { StaffSignerOption, TemplateBody } from "@/lib/signatures/types";
import { validarSignatarios } from "@/lib/signatures/validate";
import { corpoValido } from "@/lib/signatures/variables";
import { cartaoDoFranqueado, qualificacaoDoFranqueado } from "./dados";
import {
  caminhoDoAssinado,
  faltaNoTexto,
  pedeVigencia,
  recusaDoEnvioDaFranquia,
  valoresDoEnvio,
  vigenciaDoEnvio,
  type AlvoDoEnvio,
  type EnderecoDaClinica,
  type FornecedorDoEnvio,
} from "./envio-da-franquia";
import { faltaNaQualificacao, lerCamposDoEnvio, type CampoDoEnvio, type Qualificacao } from "./modelos";

/**
 * O ENVIO DOS CONTRATOS DA FRANQUIA E DA PARCERIA (DOC6b2, 5011), no
 * servidor. O mesmo caminho do envio das empresas (ZS5): a porta do banco
 * cria o rascunho, o PDF é montado aqui e o envio à ZapSign é o de sempre
 * (`enviarPacote`). Assinado por todos, `registrarAssinadoNoDocumento` copia o
 * PDF para a pasta do documento e o banco cria a versão já aceita (K8).
 */

export type { AlvoDoEnvio };

type Modelo = {
  template_id: string;
  template_code: string;
  template_name: string;
  audience: "franchisee" | "partner";
  type_id: string;
  type_code: string;
  type_name: string;
  family: string;
  validity_kind: string;
  auth_level: "simple" | "strong" | "by_amount";
  witness_count: number;
  risarte_signer_mode: "role" | "sender" | "user" | "none";
  risarte_signer_role: string | null;
  risarte_signer_user_id: string | null;
  version_id: string;
  version_no: number;
  body: TemplateBody;
  send_fields: CampoDoEnvio[];
};

const CLINICA = "name, legal_name, cnpj, address, address_number, complement, neighborhood, city, state, zip_code";
const FORNECEDOR =
  "id, name, legal_name, document, address_zip, address_street, address_number, address_complement, address_district, address_city, address_state, active";

export type ContextoDoEnvio = {
  alvo: AlvoDoEnvio;
  modelo: Modelo;
  /** De quem é o contrato: o franqueado (ou a empresa) ou o parceiro. */
  parte: { nome: string; documento: string | null; email: string | null; phone: string | null };
  /** Quem assina pela outra parte (o franqueado ou o representante legal da empresa). */
  assinante: { name: string; cpf: string | null; email: string | null; phone: string | null } | null;
  franqueadora: { id: string } & EnderecoDaClinica;
  unidade: EnderecoDaClinica | null;
  fornecedor: FornecedorDoEnvio | null;
  franqueado: Awaited<ReturnType<typeof cartaoDoFranqueado>>["dados"];
  qualificacao: Qualificacao | null;
  faltaNaQualificacao: string[];
  /** L8: o último representante usado com o parceiro. */
  ultimoRepresentante: { name: string; cpf: string | null; email: string | null; phone: string | null } | null;
  sender: StaffSignerOption;
  /** L4: a equipe da franqueadora (a janela mostra só quem tem CPF válido e contato). */
  staff: StaffSignerOption[];
  risarte: StaffSignerOption[];
  expiryDays: number;
  zapsign: { configured: boolean; fake: boolean; env: "sandbox" | "production" };
};

function lerModelo(raw: unknown): Modelo | null {
  const r = ((raw ?? []) as Record<string, unknown>[])[0];
  if (!r || !corpoValido(r.body)) return null;
  return { ...(r as unknown as Modelo), body: r.body as TemplateBody, send_fields: lerCamposDoEnvio(r.send_fields) };
}

async function lerClinica(admin: SupabaseClient, id: string): Promise<EnderecoDaClinica | null> {
  const { data } = await admin.from("clinics").select(CLINICA).eq("id", id).maybeSingle<EnderecoDaClinica>();
  return data ?? null;
}

export async function carregarEnvioDaFranquia(
  session: SessionContext,
  alvo: AlvoDoEnvio,
): Promise<{ ok: true; ctx: ContextoDoEnvio } | { ok: false; error: string }> {
  const supabase = await createClient();
  const admin = createAdminClient();
  const typeCode = alvo.tipo === "parceiro" ? "FRA-12" : alvo.typeCode;
  const { data: m, error: mErr } = await supabase.rpc("doc_signature_model", { p_type_code: typeCode });
  if (mErr) return { ok: false, error: recusaDoEnvioDaFranquia(mErr.message) };
  const modelo = lerModelo(m);
  if (!modelo) return { ok: false, error: "O modelo deste documento não tem versão publicada (Documentos → Modelos de contrato)." };

  let franqueadoraId: string;
  let franqueado: ContextoDoEnvio["franqueado"] = null;
  let qualificacao: Qualificacao | null = null;
  let unidade: EnderecoDaClinica | null = null;
  let fornecedor: FornecedorDoEnvio | null = null;
  let parte: ContextoDoEnvio["parte"];
  let assinante: ContextoDoEnvio["assinante"] = null;
  let falta: string[] = [];
  let ultimo: ContextoDoEnvio["ultimoRepresentante"] = null;

  if (alvo.tipo === "franqueado") {
    if (modelo.audience !== "franchisee") return { ok: false, error: "Este modelo não serve para o franqueado." };
    const c = await cartaoDoFranqueado(alvo.codigo);
    if (c.erro || !c.dados) return { ok: false, error: "Franqueado não encontrado, ou você não tem acesso a ele." };
    franqueado = c.dados;
    if (!franqueado.can_manage) return { ok: false, error: "Você não tem permissão para enviar os contratos da franquia." };
    const q = await qualificacaoDoFranqueado(franqueado.id);
    if (q.erro) return { ok: false, error: "Não foi possível ler a qualificação do franqueado." };
    qualificacao = q.dados;
    falta = faltaNaQualificacao({ party_kind: franqueado.party_kind, name: franqueado.name, document: franqueado.document }, qualificacao);
    franqueadoraId = franqueado.franchisor_clinic_id;
    if (franqueado.clinic_id) unidade = await lerClinica(admin, franqueado.clinic_id);
    const empresa = franqueado.party_kind === "empresa";
    parte = { nome: empresa ? qualificacao.legal_name ?? franqueado.name : franqueado.name, documento: franqueado.document, email: franqueado.email, phone: franqueado.phone };
    assinante = empresa
      ? qualificacao.rep_name
        ? { name: qualificacao.rep_name, cpf: qualificacao.rep_cpf, email: franqueado.email, phone: franqueado.phone }
        : null
      : { name: franqueado.name, cpf: franqueado.document, email: franqueado.email, phone: franqueado.phone };
  } else {
    if (modelo.audience !== "partner") return { ok: false, error: "Este modelo não serve para a parceria." };
    franqueadoraId = alvo.clinicId;
    const { data: s } = await admin.from("suppliers").select(FORNECEDOR).eq("id", alvo.supplierId).maybeSingle<FornecedorDoEnvio & { id: string; active: boolean }>();
    if (!s || !s.active) return { ok: false, error: "O parceiro não está ativo no cadastro de fornecedores." };
    fornecedor = s;
    parte = { nome: s.legal_name ?? s.name, documento: s.document, email: null, phone: null };
    const { data: r } = await supabase.rpc("doc_partner_last_representative", { p_supplier: alvo.supplierId });
    const u = ((r ?? []) as { name: string; cpf: string | null; email: string | null; phone: string | null }[])[0];
    ultimo = u ?? null;
  }

  const franq = await lerClinica(admin, franqueadoraId);
  if (!franq) return { ok: false, error: "A franqueadora não foi encontrada." };
  const { sender, staff, byRole } = await loadStaffOptions(admin, session, franqueadoraId);
  const risarte =
    modelo.risarte_signer_mode === "role" && !modelo.risarte_signer_role
      ? byRole.owner ?? []
      : candidatosDoRepresentante({ template: modelo, sender, staff, byRole });
  const { data: settings } = await admin.from("signature_settings").select("company_expiry_days").eq("id", true).maybeSingle<{ company_expiry_days: number }>();

  return {
    ok: true,
    ctx: {
      alvo,
      modelo,
      parte,
      assinante,
      franqueadora: { id: franqueadoraId, ...franq },
      unidade,
      fornecedor,
      franqueado,
      qualificacao,
      faltaNaQualificacao: falta,
      ultimoRepresentante: ultimo,
      sender,
      staff,
      risarte,
      expiryDays: settings?.company_expiry_days ?? 15,
      zapsign: { configured: isZapsignConfigured(), fake: isZapsignFake(), env: zapsignEnv() },
    },
  };
}

export type PedidoDoEnvio = {
  alvo: AlvoDoEnvio;
  camposDoEnvio: Record<string, string>;
  vigencia: { inicio: string; fim: string; renovaSozinho: boolean; avisoPrevio: string } | null;
  witnessKeys: string[];
  representativeKey: string | null;
  /** Na parceria: quem assina pelo parceiro (L8). */
  representanteDoParceiro: { name: string; cpf: string; email: string; phone: string } | null;
};

export async function prepararEnvioDaFranquia(session: SessionContext, pedido: PedidoDoEnvio): Promise<PrepareResult> {
  const loaded = await carregarEnvioDaFranquia(session, pedido.alvo);
  if (!loaded.ok) return loaded;
  const ctx = loaded.ctx;
  if (!ctx.zapsign.configured) return { ok: false, error: "A ZapSign não está configurada neste ambiente (falta o token). Peça ao Admin Master." };
  const issuer = razaoSocialDoDocumento(ctx.franqueadora.legal_name);
  if (!issuer.ok) return { ok: false, error: "A franqueadora não tem razão social cadastrada (Administração → Clínicas): é ela que vai no contrato." };

  // L1: a vigência.
  let contrato: Record<string, string | number | boolean> = {};
  if (pedeVigencia(ctx.modelo.type_code)) {
    if (!pedido.vigencia) return { ok: false, error: "Informe a vigência do contrato." };
    const v = vigenciaDoEnvio(pedido.vigencia);
    if (!v.ok) return { ok: false, error: v.erro };
    contrato = v.contrato;
  }

  // K5: os campos do envio (só os que o modelo declara).
  const campos: Record<string, string> = {};
  for (const c of ctx.modelo.send_fields) {
    const valor = (pedido.camposDoEnvio[c.key] ?? "").trim();
    if (!valor) return { ok: false, error: `Preencha o campo "${c.label}".` };
    campos[c.key] = valor.slice(0, 500);
  }

  // Quem assina pela outra parte.
  const rep = pedido.representanteDoParceiro;
  const outro =
    ctx.alvo.tipo === "parceiro"
      ? rep && rep.name.trim()
        ? { name: rep.name.trim(), cpf: rep.cpf, email: rep.email, phone: rep.phone }
        : null
      : ctx.assinante;
  if (!outro) {
    return { ok: false, error: ctx.alvo.tipo === "parceiro" ? "Informe quem assina pelo parceiro." : "Falta o representante legal da empresa franqueada (Qualificação)." };
  }

  const valores = valoresDoEnvio({
    franqueadora: ctx.franqueadora,
    unidade: ctx.unidade,
    franqueado: ctx.franqueado
      ? {
          party_kind: ctx.franqueado.party_kind,
          name: ctx.franqueado.name,
          document: ctx.franqueado.document,
          email: ctx.franqueado.email,
          phone: ctx.franqueado.phone,
          intended_city: ctx.franqueado.intended_city,
          cof_delivered_on: ctx.franqueado.cof_delivered_on,
          cof_version_no: ctx.franqueado.cof_version_no,
        }
      : null,
    qualificacao: ctx.qualificacao,
    parceiro: ctx.fornecedor ? { ...ctx.fornecedor, representante: outro.name } : null,
    camposDoEnvio: campos,
    vigencia: pedeVigencia(ctx.modelo.type_code) ? { inicio: String(contrato.inicio ?? ""), fim: (contrato.fim as string | undefined) ?? null } : null,
    hoje: todayInBrazil(),
  });
  const faltando = faltaNoTexto(ctx.modelo.body, valores, ctx.modelo.send_fields);
  if (faltando.length > 0) return { ok: false, error: `O contrato não pode sair com linha em branco. Falta: ${faltando.join("; ")}.` };

  // L4 e L7: testemunhas da franqueadora; a outra parte, as testemunhas, a Risarte por último.
  const witnesses = pedido.witnessKeys.map((k) => ctx.staff.find((s) => s.key === k) ?? null).filter((s): s is StaffSignerOption => s !== null);
  const representative = (pedido.representativeKey ? ctx.risarte.find((c) => c.key === pedido.representativeKey) : null) ?? ctx.risarte[0] ?? null;
  const montado = montarSignatariosDaEmpresa({
    representante: outro,
    templates: [{ name: ctx.modelo.template_name, witness_count: ctx.modelo.witness_count, risarte_signer_mode: ctx.modelo.risarte_signer_mode, risarte_signer_role: null, risarte_signer_user_id: ctx.modelo.risarte_signer_user_id }],
    witnesses,
    representatives: [representative],
  });
  const signers = montado.signers.map((s) =>
    s.order_group === 1
      ? { ...s, signer_type: (ctx.alvo.tipo === "parceiro" ? "partner_representative" : "franchisee") as typeof s.signer_type, qualification: ctx.alvo.tipo === "parceiro" ? "Representante do parceiro" : "Franqueado" }
      : s,
  );
  const blockers = montado.blockers.map((b) => b.replace("quem assina pela empresa", ctx.alvo.tipo === "parceiro" ? "quem assina pelo parceiro" : "quem assina pelo franqueado"));
  if (blockers.length > 0) return { ok: false, error: blockers.join(" ") };
  const problemas = validarSignatarios(signers);
  if (problemas.length > 0) return { ok: false, error: problemas.map((p) => `${p.signer}: ${p.message}`).join(" ") };

  const auth = nivelDeAutenticacao({ templates: [{ name: ctx.modelo.template_name, auth_level: ctx.modelo.auth_level }], linkedAmountCents: null, thresholdCents: 0 });
  const expiresAt = prazoDeAssinatura(ctx.expiryDays);
  const coverData = { client_name: ctx.parte.nome, clinic_name: ctx.franqueadora.name, issuer_name: issuer.nome };
  const titulo = `${ctx.modelo.template_name} (${ctx.modelo.type_code})`;

  const supabase = await createClient();
  const { data: created, error } = await supabase.rpc("doc_signature_create_package", {
    p_process: ctx.franqueado?.id ?? null,
    p_supplier: ctx.alvo.tipo === "parceiro" ? ctx.alvo.supplierId : null,
    p_clinic_id: ctx.alvo.tipo === "parceiro" ? ctx.franqueadora.id : null,
    p_template_version_id: ctx.modelo.version_id,
    p_send_values: campos,
    p_contract: contrato,
    p_auth_level: auth.level,
    p_auth_reason: auth.reason,
    p_expires_at: expiresAt.toISOString(),
    p_title: titulo,
    p_rendered: valores,
    p_signers: signers.map((s) => ({
      ...s,
      auth_mode_applied: modoDeAutenticacao({ level: auth.level, orderGroup: s.order_group, phone: s.phone, email: s.email }).auth_mode,
    })),
    p_cover_data: coverData,
    p_issuer_cnpj: ctx.franqueadora.cnpj,
  });
  if (error || !created) return { ok: false, error: recusaDoEnvioDaFranquia(error?.message) };
  const c = created as { id: string; number: string; document_id: string };

  const pdf = await gerarPdfDoPacote({
    packageId: c.id,
    number: c.number,
    clinicId: (await clinicaDoDocumento(c.document_id)) ?? ctx.franqueadora.id,
    issuerName: issuer.nome,
    issuerCnpj: ctx.franqueadora.cnpj,
    clientName: ctx.parte.nome,
    docs: [{ title: titulo, body: ctx.modelo.body, provisional: false }],
    valores,
    signers,
    attachments: [],
    coverData,
    actorUserId: session.userId,
    audience: ctx.alvo.tipo === "parceiro" ? "partner" : "franchisee",
  });
  if (!pdf.ok) return pdf;
  return {
    ok: true,
    packageId: c.id,
    number: c.number,
    previewUrl: pdf.previewUrl,
    pageCount: pdf.pageCount,
    expiresAt: expiresAt.toISOString(),
    authReason: auth.reason,
    signers: signers.map((s) => ({ name: s.name, qualification: s.qualification, order_group: s.order_group })),
  };
}

async function clinicaDoDocumento(documentId: string): Promise<string | null> {
  const { data } = await createAdminClient().from("doc_documents").select("clinic_id").eq("id", documentId).maybeSingle<{ clinic_id: string }>();
  return data?.clinic_id ?? null;
}

/**
 * ASSINADO POR TODOS (K8, L5): copia o PDF assinado para a pasta do documento
 * e pede ao banco a versão já aceita. Nunca derruba o retorno da ZapSign: a
 * falha fica registrada, avisa e a rotina de hora em hora tenta de novo.
 */
export async function registrarAssinadoNoDocumento(
  admin: SupabaseClient,
  packageId: string,
  bytes?: Uint8Array,
): Promise<"registrado" | "nao_se_aplica" | "falhou"> {
  const { data: pkg } = await admin
    .from("signature_packages")
    .select("id, number, audience, origin_type, origin_id, status, signed_pdf_path")
    .eq("id", packageId)
    .maybeSingle<{ id: string; number: string; audience: string; origin_type: string; origin_id: string | null; status: string; signed_pdf_path: string | null }>();
  if (!pkg || (pkg.audience !== "franchisee" && pkg.audience !== "partner") || pkg.origin_type !== "doc_document" || !pkg.origin_id) return "nao_se_aplica";
  if (pkg.status !== "signed") return "nao_se_aplica";
  const falhou = async (motivo: string) => {
    console.error("doc signature register failed:", motivo);
    await admin.rpc("doc_signature_register_failed", { p_package_id: pkg.id, p_error: motivo.slice(0, 300) });
    return "falhou" as const;
  };
  try {
    const { data: doc } = await admin.from("doc_documents").select("id, clinic_id").eq("id", pkg.origin_id).maybeSingle<{ id: string; clinic_id: string }>();
    if (!doc) return await falhou("documento não encontrado");
    let pdf = bytes;
    if (!pdf) {
      if (!pkg.signed_pdf_path) return await falhou("o PDF assinado ainda não foi guardado");
      const baixado = await admin.storage.from("signature-documents").download(pkg.signed_pdf_path);
      if (baixado.error || !baixado.data) return await falhou(`leitura do assinado: ${baixado.error?.message ?? "vazio"}`);
      pdf = new Uint8Array(await baixado.data.arrayBuffer());
    }
    const path = caminhoDoAssinado(doc.clinic_id, doc.id, pkg.number);
    const up = await admin.storage.from("documentos").upload(path, new Blob([Buffer.from(pdf)], { type: "application/pdf" }), { upsert: true, contentType: "application/pdf" });
    if (up.error) return await falhou(`cópia para o documento: ${up.error.message}`);
    const { error } = await admin.rpc("doc_signature_register_signed", { p_package_id: pkg.id, p_file_path: path, p_file_size: pdf.byteLength });
    if (error) return await falhou(`versão do documento: ${error.message}`);
    return "registrado";
  } catch (e) {
    return await falhou(e instanceof Error ? e.message : String(e));
  }
}

/** L5: a rotina de hora em hora tenta de novo o que não entrou no documento. */
export async function registrarAssinadosPendentes(admin: SupabaseClient): Promise<{ tentados: number; registrados: number }> {
  const { data, error } = await admin.rpc("doc_signature_pending_registration");
  if (error) {
    // Sem a 5011 a função não existe: nada a fazer.
    if (!/does not exist|Could not find the function/i.test(error.message)) console.error("doc_signature_pending_registration:", error.message);
    return { tentados: 0, registrados: 0 };
  }
  const linhas = (data ?? []) as { package_id: string }[];
  let registrados = 0;
  for (const l of linhas) {
    if ((await registrarAssinadoNoDocumento(admin, l.package_id)) === "registrado") registrados++;
  }
  return { tentados: linhas.length, registrados };
}
