// PROVA DE PONTA A PONTA NO SANDBOX — 4040: o cartão de crédito recorrente no PPR+.
// Opcional, fora do portão do dia a dia:
//
//   ASAAS_INTEGRACAO=sim npx vitest run src/lib/__tests__/asaas-4040-cartao-recorrente.integracao.test.ts
//
// O caminho REAL do servidor contra a conta sandbox de Londrina, no banco de TREINO:
//  1) adesão nova no cartão recorrente, com a chave da unidade ligada; assinado o
//     contrato, a 1ª mensalidade nasce e `criarCobrancasAutomaticas` a emite como
//     CARTÃO PELO LINK;
//  2) o "paciente" paga na fatura com o cartão de teste do Asaas (só no sandbox);
//     a baixa chega pelo aviso do Asaas e ativa a adesão;
//  3) `capturarTokensDoCartao` lê no Asaas o token e guarda no cofre (bandeira e final);
//  4) a mensalidade seguinte, vencendo hoje, é emitida e PAGA COM O TOKEN pelo riSZon.
// No fim: estorna as duas, cancela a adesão (o token é desativado) e volta a unidade
// ao que era. NADA É ENVIADO A NINGUÉM: pagador novo, CPF de teste, sem e-mail e sem
// celular. Recusa o banco de produção.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const LIGADO = process.env.ASAAS_INTEGRACAO === "sim";
const PRODUCAO = "hvhbijctanrrkxhemlza";

function cpfDeTeste(): string {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const dv = (b: number[]) => {
    const r = (b.reduce((s, d, i) => s + d * (b.length + 1 - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(n);
  return [...n, d1, dv([...n, d1])].join("");
}
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!LIGADO)("4040 — cartão recorrente no PPR+ (sandbox, sem envio)", () => {
  type Admin = ReturnType<typeof import("@/lib/supabase/admin").createAdminClient>;
  let admin: Admin;
  let ldn = "";
  let adm = "";
  let conta = "";
  let unidadeAntes: Record<string, unknown> | null = null;
  let tokenizacaoAntes: string | null = null;
  let adesao = "";
  let cpf = "";
  const pagas: string[] = [];

  beforeAll(async () => {
    for (const linha of readFileSync(".env.test.local", "utf8").split(/\r?\n/)) {
      const i = linha.indexOf("=");
      if (i < 1) continue;
      const k = linha.slice(0, i).trim();
      if (["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"].includes(k)) process.env[k] = linha.slice(i + 1).trim();
    }
    if ((process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").includes(PRODUCAO)) throw new Error("RECUSADO: nunca contra o banco de produção.");
    admin = (await import("@/lib/supabase/admin")).createAdminClient();
    ldn = (await admin.from("clinics").select("id").eq("name", "Risarte Londrina - Centro").single()).data!.id;
    adm = (await admin.from("profiles").select("id").eq("is_admin_master", true).eq("is_active", true).limit(1).single()).data!.id;
    const { data: g } = await admin.from("gateway_accounts").select("id, environment, tokenization_declared_at").eq("clinic_id", ldn).eq("status", "active").single();
    if (g?.environment !== "sandbox") throw new Error("RECUSADO: a conta de Londrina não é de sandbox.");
    conta = g.id;
    tokenizacaoAntes = g.tokenization_declared_at ?? null;
    const { data: u } = await admin.from("gateway_auto_charge_units").select("enabled, enabled_from, fees_enabled_from, card_enabled_from").eq("clinic_id", ldn).maybeSingle();
    unidadeAntes = u ?? null;
    const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    await admin.from("gateway_accounts").update({ tokenization_declared_at: new Date().toISOString(), tokenization_declared_by: adm }).eq("id", conta);
    await admin.from("gateway_auto_charge_units").upsert({ clinic_id: ldn, enabled: unidadeAntes?.enabled ?? false, fees_enabled_from: hoje, card_enabled_from: hoje });
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    const { credencialDaConta, opcoesDaConta } = await import("@/lib/asaas/account");
    const { refundPayment } = await import("@/lib/asaas/api");
    for (const id of pagas) {
      const cred = await credencialDaConta(conta, "prova_4040", adm);
      await refundPayment(cred, id, "prova 4040 (sandbox)", opcoesDaConta(conta, "prova_4040")).catch(() => null);
    }
    if (adesao) {
      await admin.from("ppr_memberships").update({ status: "cancelado", cancelled_at: new Date().toISOString(), cancel_reason: "prova 4040 (sandbox)" }).eq("id", adesao);
    }
    await admin.from("gateway_accounts").update({ tokenization_declared_at: tokenizacaoAntes, tokenization_declared_by: tokenizacaoAntes ? adm : null }).eq("id", conta);
    if (unidadeAntes) await admin.from("gateway_auto_charge_units").update(unidadeAntes).eq("clinic_id", ldn);
    else await admin.from("gateway_auto_charge_units").delete().eq("clinic_id", ldn);
  }, 120_000);

  it("adesão nova no cartão recorrente: a 1ª mensalidade sai como cartão pelo link", async () => {
    cpf = cpfDeTeste();
    const { data: cli } = await admin
      .from("clients")
      .insert({ clinic_id: ldn, full_name: "Prova 4040 cartao recorrente sem contato", cpf, birth_date: "1990-01-01", email: null, phone: null })
      .select("id")
      .single();
    const plano = (await admin.from("ppr_plans").select("id").eq("name", "Plano Light").single()).data!.id;
    const { data: m, error } = await admin
      .from("ppr_memberships")
      .insert({ clinic_id: ldn, plan_id: plano, holder_client_id: cli!.id, status: "aguardando_ativacao", monthly_cents: 1000, payment_method: "credito_recorrente", billing_day: 10, sale_origin: "venda_direta", sold_by: adm, created_by: adm })
      .select("id, card_asaas_since")
      .single();
    expect(error).toBeNull();
    expect(m!.card_asaas_since).not.toBeNull();
    adesao = m!.id;
    await admin.from("ppr_beneficiaries").insert({ membership_id: adesao, clinic_id: ldn, client_id: cli!.id, role: "titular", relationship: null, card_code: `PPR-T${Date.now().toString(36).toUpperCase()}`, is_extra: false });
    await admin.from("ppr_memberships").update({ contract_signed: true, contract_signed_at: new Date().toISOString() }).eq("id", adesao);
    const { data: pc } = await admin.from("ppr_charges").select("id").eq("membership_id", adesao).single();
    const { criarCobrancasAutomaticas } = await import("@/lib/asaas/cobrancas-automaticas");
    const r = await criarCobrancasAutomaticas({ origem: "gatilho", mensalidade: { tipo: "ppr_charge", id: pc!.id } });
    expect(r.falhas, r.erros.join(" | ")).toBe(0);
    expect(r.criadas).toBe(1);
    const { data: ch } = await admin.from("charges").select("billing_type, status, asaas_payment_id, card_token_id, invoice_url").eq("source_id", pc!.id).single();
    expect(ch!.billing_type).toBe("CREDIT_CARD");
    expect(ch!.status).toBe("emitida");
    expect(ch!.card_token_id).toBeNull();
    expect(ch!.invoice_url).toMatch(/^https:\/\//);
  }, 120_000);

  it("pago na fatura com o cartão de teste: a baixa ativa a adesão e o token fica guardado", async () => {
    const { data: pc } = await admin.from("ppr_charges").select("id").eq("membership_id", adesao).single();
    const { data: ch } = await admin.from("charges").select("id, asaas_payment_id").eq("source_id", pc!.id).single();
    const { credencialDaConta } = await import("@/lib/asaas/account");
    const cred = await credencialDaConta(conta, "prova_4040", adm);
    if (!cred.apiKey.startsWith("$aact_hmlg_")) throw new Error("RECUSADO: chave que não é de sandbox.");
    const r = await fetch(`https://api-sandbox.asaas.com/v3/payments/${ch!.asaas_payment_id}/payWithCreditCard`, {
      method: "POST",
      headers: { access_token: cred.apiKey, "Content-Type": "application/json", "User-Agent": "riSZon (Risarte Odontologia) - prova 4040" },
      body: JSON.stringify({
        creditCard: { holderName: "TESTE RISZON", number: "4444444444444444", expiryMonth: "12", expiryYear: String(new Date().getFullYear() + 2), ccv: "123" },
        creditCardHolderInfo: { name: "Prova 4040", email: "prova.cartao@example.com", cpfCnpj: cpf, postalCode: "01310100", addressNumber: "1000", phone: "4333330000" },
        remoteIp: "127.0.0.1",
      }),
    });
    expect(r.ok).toBe(true);
    pagas.push(ch!.asaas_payment_id!);
    // A baixa pelo aviso do Asaas (webhook do sandbox → treino).
    let status = "";
    for (let i = 0; i < 24 && !["paga", "liquidada"].includes(status); i++) {
      await espera(5000);
      status = (await admin.from("charges").select("status").eq("id", ch!.id).single()).data!.status;
    }
    expect(["paga", "liquidada"]).toContain(status);
    const { data: m } = await admin.from("ppr_memberships").select("status, first_payment_confirmed").eq("id", adesao).single();
    expect(m!.first_payment_confirmed).toBe(true);
    expect(m!.status).toBe("ativo");
    const { capturarTokensDoCartao } = await import("@/lib/asaas/cartao-recorrente");
    await capturarTokensDoCartao({ chargeId: ch!.id });
    const { data: t } = await admin.from("gateway_card_tokens").select("brand, last4, status").eq("source_id", adesao).eq("status", "ativo").maybeSingle();
    expect(t).not.toBeNull();
    expect(t!.last4).toBe("4444");
    expect(t!.brand).toBe("VISA");
    const { data: modo } = await admin.rpc("_ppr_card_mode", { p_membership_id: adesao });
    expect(modo).toBe("token");
  }, 180_000);

  it("a mensalidade seguinte, vencendo hoje, é cobrada no cartão guardado pelo riSZon", async () => {
    const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const ref = `${Number(hoje.slice(0, 4)) + 1}${hoje.slice(4, 8)}01`;
    const { data: pc, error } = await admin
      .from("ppr_charges")
      .insert({ membership_id: adesao, clinic_id: ldn, reference_month: ref, due_date: hoje, amount_cents: 1000, status: "em_aberto" })
      .select("id")
      .single();
    expect(error).toBeNull();
    const { criarCobrancasAutomaticas } = await import("@/lib/asaas/cobrancas-automaticas");
    const r = await criarCobrancasAutomaticas({ origem: "gatilho", mensalidade: { tipo: "ppr_charge", id: pc!.id } });
    expect(r.falhas, r.erros.join(" | ")).toBe(0);
    expect(r.criadas).toBe(1);
    const { data: ch } = await admin.from("charges").select("id, asaas_payment_id, card_token_id, card_attempts, card_next_attempt").eq("source_id", pc!.id).single();
    expect(ch!.card_token_id).not.toBeNull();
    expect(ch!.card_attempts).toBe(1);
    expect(ch!.card_next_attempt).toBeNull();
    pagas.push(ch!.asaas_payment_id!);
    const { credencialDaConta, opcoesDaConta } = await import("@/lib/asaas/account");
    const { getPayment } = await import("@/lib/asaas/api");
    const p = await getPayment(await credencialDaConta(conta, "prova_4040", adm), ch!.asaas_payment_id!, opcoesDaConta(conta, "prova_4040"));
    expect(["CONFIRMED", "RECEIVED"]).toContain(p.status);
    expect(p.billingType).toBe("CREDIT_CARD");
    expect(p.split?.length ?? 0).toBeGreaterThan(0);
  }, 180_000);
});
