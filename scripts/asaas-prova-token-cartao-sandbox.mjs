// PROVA: O TOKEN DO CARTÃO (ASA4B, entrega do cartão recorrente, spec seção 29).
//
// Direto na API do SANDBOX, separado do riSZon. Conta de teste de Londrina (e a de
// Cambé, para o token em outra conta); pagador SEM e-mail e SEM celular, avisos
// desligados (nada é enviado a ninguém). Cartão de teste publicado pelo Asaas.
// Responde, no sandbox, às perguntas abertas ao Asaas:
//   A) a 1ª cobrança no cartão (como o paciente pagando na fatura) devolve o token
//      em GET /payments/{id}? (bandeira e 4 últimos dígitos?)
//   B) pergunta 29: a cobrança criada com `creditCardToken`, SEM remoteIp, é cobrada
//      na criação? Em que situação nasce? E com vencimento futuro?
//   C) pergunta 26: numa cobrança de cartão pendente, `payWithCreditCard` com só o
//      token (sem remoteIp) funciona? (o caminho das novas tentativas)
//   D) o token de Londrina usado na conta de Cambé é recusado?
//   E) a cobrança com token aceita o split?
// No fim, estorna o que foi pago e apaga o pagador.
//
//   node scripts/asaas-prova-token-cartao-sandbox.mjs --confirmar
import { connect } from "./test-db.mjs";

const SANDBOX = "https://api-sandbox.asaas.com/v3";
if (!process.argv.includes("--confirmar")) {
  console.log("Prova do token do cartão no SANDBOX (pagador sem contato).\n  node scripts/asaas-prova-token-cartao-sandbox.mjs --confirmar");
  process.exit(2);
}
const c = await connect();
const um = async (sql, p = []) => (await c.query(sql, p)).rows[0];
async function chaveDe(unidade) {
  const conta = await um(
    "select g.id, g.environment, g.wallet_id from public.gateway_accounts g join public.clinics k on k.id = g.clinic_id where k.name = $1 and g.status = 'active'",
    [unidade]);
  if (!conta || conta.environment !== "sandbox") throw new Error(`RECUSADO: falta ${unidade} no sandbox.`);
  const chave = (await um("select api_key from public._gateway_read_key($1, 'prova_token_cartao_sandbox', null)", [conta.id])).api_key;
  if (!String(chave).startsWith("$aact_hmlg_")) throw new Error("RECUSADO: chave que não é de sandbox.");
  return { chave, wallet: conta.wallet_id };
}
const LON = await chaveDe("Risarte Londrina - Centro");
const CBE = await chaveDe("Risarte Cambé - Centro");
// A carteira da franqueadora (o split da rede), se estiver cadastrada no treino.
const rede = await um(
  "select g.wallet_id from public.gateway_accounts g join public.clinics k on k.id = g.clinic_id where k.name = 'RISARTE Franchising' and g.status = 'active' and g.environment = 'sandbox'");
await c.end();

async function asaas(conta, metodo, caminho, corpo) {
  const r = await fetch(SANDBOX + caminho, {
    method: metodo,
    headers: { access_token: conta.chave, "User-Agent": "riSZon (Risarte Odontologia) - prova token cartao", "Content-Type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
    redirect: "error",
  });
  const j = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, j, erro: r.ok ? null : (j?.errors ?? []).map((e) => `${e.code}: ${e.description}`).join(" | ") };
}
function cpfDeTeste() {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const dv = (b) => { const r = (b.reduce((s, d, i) => s + d * (b.length + 1 - i), 0) * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dv(n);
  return [...n, d1, dv([...n, d1])].join("");
}
const dia = (n) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const cpf = cpfDeTeste();
const ano = String(new Date().getFullYear() + 2);
const titular = { name: "Prova token riSZon", email: "prova.token@example.com", cpfCnpj: cpf, postalCode: "01310100", addressNumber: "1000", phone: "4333330000" };
const out = {};
const pagas = []; // [conta, id] para estornar no fim
const criadas = []; // [conta, id] para apagar se ficarem pendentes
const clientes = [];
const resumo = (p) => p && ({ id: p.id, status: p.status, billingType: p.billingType, value: p.value, dueDate: p.dueDate, creditCard: p.creditCard ?? null, split: p.split?.length ?? 0 });

try {
  const pag = await asaas(LON, "POST", "/customers", { name: "Prova token riSZon (sem contato)", cpfCnpj: cpf, notificationDisabled: true });
  if (!pag.ok) throw new Error("cliente: " + pag.erro);
  clientes.push([LON, pag.j.id]);

  // A) a 1ª cobrança, paga com o cartão de teste (como o paciente na fatura)
  const p1 = await asaas(LON, "POST", "/payments", { customer: pag.j.id, billingType: "CREDIT_CARD", value: 10, dueDate: dia(3), description: "Prova token (1a) - sandbox", externalReference: `prova-token-1-${Date.now()}` });
  if (!p1.ok) throw new Error("1a cobrança: " + p1.erro);
  criadas.push([LON, p1.j.id]);
  const pago = await asaas(LON, "POST", `/payments/${p1.j.id}/payWithCreditCard`, {
    creditCard: { holderName: "TESTE RISZON", number: "4444444444444444", expiryMonth: "12", expiryYear: ano, ccv: "123" },
    creditCardHolderInfo: titular, remoteIp: "127.0.0.1",
  });
  out.A_pagamento = { aceito: pago.ok, erro: pago.erro, status: pago.j?.status, creditCard_na_resposta: pago.j?.creditCard ?? null };
  if (pago.ok) pagas.push([LON, p1.j.id]);
  const lido = await asaas(LON, "GET", `/payments/${p1.j.id}`);
  out.A_get = resumo(lido.j);
  const token = lido.j?.creditCard?.creditCardToken ?? pago.j?.creditCard?.creditCardToken ?? null;
  out.A_token_veio = Boolean(token);
  if (!token) throw new Error("o token NÃO veio: a tokenização não está liberada no sandbox desta conta (ou vem por outro campo).");

  // B) pergunta 29: cobrança com o token, sem remoteIp, vencendo hoje
  const b1 = await asaas(LON, "POST", "/payments", { customer: pag.j.id, billingType: "CREDIT_CARD", value: 11, dueDate: dia(0), creditCardToken: token, description: "Prova token (hoje) - sandbox", externalReference: `prova-token-2-${Date.now()}` });
  out.B_hoje = { aceito: b1.ok, erro: b1.erro, ...resumo(b1.j) };
  if (b1.ok) { criadas.push([LON, b1.j.id]); if (["CONFIRMED", "RECEIVED"].includes(b1.j.status)) pagas.push([LON, b1.j.id]); }
  //    e com vencimento futuro (cobra na criação ou espera o vencimento?)
  const b2 = await asaas(LON, "POST", "/payments", { customer: pag.j.id, billingType: "CREDIT_CARD", value: 12, dueDate: dia(10), creditCardToken: token, description: "Prova token (futuro) - sandbox", externalReference: `prova-token-3-${Date.now()}` });
  out.B_futuro = { aceito: b2.ok, erro: b2.erro, ...resumo(b2.j) };
  if (b2.ok) { criadas.push([LON, b2.j.id]); if (["CONFIRMED", "RECEIVED"].includes(b2.j.status)) pagas.push([LON, b2.j.id]); }

  // C) pergunta 26: uma cobrança de cartão pendente paga depois só com o token
  const c1 = await asaas(LON, "POST", "/payments", { customer: pag.j.id, billingType: "CREDIT_CARD", value: 13, dueDate: dia(0), description: "Prova token (nova tentativa) - sandbox", externalReference: `prova-token-4-${Date.now()}` });
  if (c1.ok) {
    criadas.push([LON, c1.j.id]);
    const t = await asaas(LON, "POST", `/payments/${c1.j.id}/payWithCreditCard`, { creditCardToken: token });
    out.C_payWithCreditCard_token = { aceito: t.ok, erro: t.erro, status: t.j?.status };
    if (t.ok) pagas.push([LON, c1.j.id]);
  } else out.C_payWithCreditCard_token = { erro: "criar: " + c1.erro };

  // D) o token de Londrina na conta de Cambé
  const pagC = await asaas(CBE, "POST", "/customers", { name: "Prova token riSZon (sem contato)", cpfCnpj: cpf, notificationDisabled: true });
  if (pagC.ok) {
    clientes.push([CBE, pagC.j.id]);
    const d1 = await asaas(CBE, "POST", "/payments", { customer: pagC.j.id, billingType: "CREDIT_CARD", value: 14, dueDate: dia(0), creditCardToken: token, description: "Prova token (outra conta) - sandbox" });
    out.D_outra_conta = { aceito: d1.ok, erro: d1.erro, status: d1.j?.status };
    if (d1.ok) { criadas.push([CBE, d1.j.id]); if (["CONFIRMED", "RECEIVED"].includes(d1.j.status)) pagas.push([CBE, d1.j.id]); }
  } else out.D_outra_conta = { erro: "cliente em Cambé: " + pagC.erro };

  // E) o split na cobrança com o token
  if (rede?.wallet_id) {
    const e1 = await asaas(LON, "POST", "/payments", { customer: pag.j.id, billingType: "CREDIT_CARD", value: 20, dueDate: dia(0), creditCardToken: token, split: [{ walletId: rede.wallet_id, percentualValue: 10 }], description: "Prova token (split) - sandbox" });
    out.E_split = { aceito: e1.ok, erro: e1.erro, ...resumo(e1.j) };
    if (e1.ok) { criadas.push([LON, e1.j.id]); if (["CONFIRMED", "RECEIVED"].includes(e1.j.status)) pagas.push([LON, e1.j.id]); }
  } else out.E_split = "sem carteira da franqueadora no sandbox do treino";
} catch (e) {
  out.ERRO = e.message;
} finally {
  out.limpeza = [];
  for (const [conta, id] of pagas) {
    const r = await asaas(conta, "POST", `/payments/${id}/refund`, {});
    out.limpeza.push(`estorno ${id}: ${r.ok ? "ok" : r.erro}`);
  }
  for (const [conta, id] of criadas) {
    if (pagas.some(([, x]) => x === id)) continue;
    const r = await asaas(conta, "DELETE", `/payments/${id}`);
    out.limpeza.push(`apagada ${id}: ${r.ok ? "ok" : r.erro}`);
  }
  for (const [conta, id] of clientes) {
    const r = await asaas(conta, "DELETE", `/customers/${id}`);
    out.limpeza.push(`cliente ${id}: ${r.ok ? "apagado" : r.erro}`);
  }
}
console.log(JSON.stringify(out, null, 2));
