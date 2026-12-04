// PROVA DO ESTORNO COM `value` CHEIO E SEM `splitRefunds` PELA CONTA PRINCIPAL DO SANDBOX (spec 19.41.6, item 1).
//
// A pergunta: mandando o estorno com `value` igual ao valor pago, sem `splitRefunds`,
// (a) a parte do split fica com quem a recebeu (a carteira de LONDRINA, 17%)?
// (b) qual aviso chega ao riSZon (PAYMENT_REFUNDED ou PAYMENT_PARTIALLY_REFUNDED)?
// (c) com que situação a cobrança e o split terminam?
// (d) de onde sai o dinheiro (o saldo da conta principal e o de Londrina, antes e depois)?
//
// Por que a conta principal: só ela tem um titular que entra no painel para
// autorizar o estorno (19.35, ajuste das provas da 4020a).
//
//   node scripts/asaas-prova-estorno-value-cheio-sandbox.mjs --preparar --confirmar
//       cria e paga: um Pix de R$ 50,00, um cartão à vista de R$ 50,00 e um
//       cartão parcelado 3× de R$ 30,00, todos com 17% de split para Londrina.
//   node scripts/asaas-prova-estorno-value-cheio-sandbox.mjs --pedir-pix --confirmar
//       pede o estorno do Pix com value = 50,00 e sem splitRefunds, e PARA:
//       o Jeferson autoriza no painel da conta principal.
//   node scripts/asaas-prova-estorno-value-cheio-sandbox.mjs --pedir-cartao --confirmar
//       (no dia seguinte à aprovação) pede o estorno do cartão à vista com value
//       = 50,00 e o do parcelamento com value = 90,00, e PARA.
//   node scripts/asaas-prova-estorno-value-cheio-sandbox.mjs --ler --confirmar
//       lê as cobranças (estornos, split), os saldos das duas contas e os avisos
//       que chegaram ao riSZon. Grava os saldos em docs/asaas/prova-value-cheio-saldos.json.
//
// Pagador sem e-mail e sem celular, avisos desligados: nada é enviado. Só
// SANDBOX; do banco de treino só LÊ as chaves (Vault) e os avisos do webhook.
// O código de autorização NUNCA passa por aqui. A chave nunca é impressa.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { connect } from "./test-db.mjs";

const SANDBOX = "https://api-sandbox.asaas.com/v3";
const SALDOS = "docs/asaas/prova-value-cheio-saldos.json";
const args = process.argv.slice(2);
const modo = ["--preparar", "--pedir-pix", "--pedir-cartao", "--ler"].find((m) => args.includes(m));
if (!args.includes("--confirmar") || !modo) {
  console.log("Uso: node scripts/asaas-prova-estorno-value-cheio-sandbox.mjs (--preparar | --pedir-pix | --pedir-cartao | --ler) --confirmar");
  process.exit(2);
}
const c = await connect();
const um = async (sql, p = []) => (await c.query(sql, p)).rows[0];
const todos = async (sql, p = []) => (await c.query(sql, p)).rows;
const raiz = await um("select id, wallet_id from public.gateway_accounts where owner_type = 'franchisor' and status = 'active' and environment = 'sandbox' order by created_at limit 1");
const ldn = await um("select g.id, g.wallet_id from public.gateway_accounts g join public.clinics k on k.id = g.clinic_id where k.name = 'Risarte Londrina - Centro' and g.status = 'active' and g.environment = 'sandbox'");
const chave = async (id) => (await um("select api_key from public._gateway_read_key($1, 'prova_estorno_value_sandbox', null)", [id])).api_key;
const K = await chave(raiz.id);
const KL = await chave(ldn.id);
for (const k of [K, KL]) {
  if (!String(k).startsWith("$aact_hmlg_")) {
    console.error("RECUSADO: chave que não é de sandbox.");
    process.exit(1);
  }
}
async function asaas(metodo, caminho, corpo, tolerar = false, key = K) {
  const r = await fetch(SANDBOX + caminho, {
    method: metodo,
    headers: { access_token: key, "User-Agent": "riSZon (Risarte Odontologia) - prova do estorno com value", "Content-Type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
    redirect: "error",
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const m = `${metodo} ${caminho.split("?")[0]} -> ${r.status} ${(j?.errors ?? []).map((e) => e.description).join(" | ")}`;
    if (tolerar) return { erro: m };
    throw new Error(m);
  }
  return j;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const REF = { pix: "prova-value-cheio-pix", avista: "prova-value-cheio-cartao", parcelado: "prova-value-cheio-parcelado" };
const iso = (d) => d.toISOString().slice(0, 10);
function cpfDeTeste() {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const dv = (b) => {
    const r = (b.reduce((s, d, i) => s + d * (b.length + 1 - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(n);
  return [...n, d1, dv([...n, d1])].join("");
}
const cliente = (cpf) => asaas("POST", "/customers", { name: "Prova estorno com value sem contato", cpfCnpj: cpf, notificationDisabled: true });
const split = [{ walletId: ldn.wallet_id, percentualValue: 17 }];
const resumo = (p) => ({
  id: p.id,
  parcela: p.installmentNumber ?? null,
  situacao: p.status,
  valor: p.value,
  liquido: p.netValue,
  estornos: (p.refunds ?? []).map((r) => ({ situacao: r.status, valor: r.value, splitsDevolvidos: r.refundedSplits ?? null })),
  split: (p.split ?? []).map((s) => ({ situacao: s.status, total: s.totalValue, devolvido: s.refundedValue ?? null, motivo: s.cancellationReason ?? null })),
});
async function saldos() {
  const a = await asaas("GET", "/finance/balance");
  const b = await asaas("GET", "/finance/balance", null, false, KL);
  return { em: new Date().toISOString(), principal: a.balance, londrina: b.balance };
}
function guardarSaldo(rotulo, s) {
  const tudo = existsSync(SALDOS) ? JSON.parse(readFileSync(SALDOS, "utf8")) : [];
  tudo.push({ rotulo, ...s });
  writeFileSync(SALDOS, JSON.stringify(tudo, null, 1) + "\n");
}
const cartao = (cpf) => ({
  creditCard: { holderName: "TESTE RISZON", number: "4444444444444444", expiryMonth: "12", expiryYear: String(new Date().getFullYear() + 2), ccv: "123" },
  creditCardHolderInfo: { name: "Prova estorno com value", email: "prova.cartao@example.com", cpfCnpj: cpf, postalCode: "01310100", addressNumber: "1000", phone: "4333330000" },
  remoteIp: "127.0.0.1",
});
async function pagarComCartao(id, cpf) {
  for (let i = 0; i < 4; i++) {
    const r = await asaas("POST", `/payments/${id}/payWithCreditCard`, cartao(cpf), true);
    if (!r.erro) return r;
    await espera(5000);
  }
  throw new Error("o sandbox recusou o cartão de teste");
}
async function achar(ref) {
  const lista = await asaas("GET", `/payments?externalReference=${ref}&limit=20`);
  return (lista.data ?? []).sort((a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0));
}
async function pedir(caminho, valor, rotulo) {
  for (let i = 0; i < 12; i++) {
    const r = await asaas("POST", caminho, { value: valor, description: `Prova 19.41: estorno com value cheio (${rotulo})` }, true);
    if (!r.erro) return r;
    if (/alguns instantes/.test(r.erro)) await espera(20000);
    else return r;
  }
  return { erro: "o Asaas continuou pedindo para tentar mais tarde" };
}

try {
  if (modo === "--preparar") {
    guardarSaldo("antes de preparar", await saldos());
    const venc = iso(new Date(Date.now() + 3 * 86400000));
    // Pix
    if (!(await achar(REF.pix)).length) {
      const cpf = cpfDeTeste();
      const cli = await cliente(cpf);
      const p = await asaas("POST", "/payments", { customer: cli.id, billingType: "PIX", value: 50, dueDate: venc, description: "Prova 19.41: Pix com split, estorno com value cheio", externalReference: REF.pix, split });
      await asaas("POST", `/sandbox/payment/${p.id}/confirm`, {});
      for (let i = 0; i < 10; i++) {
        const pago = await asaas("GET", `/payments/${p.id}`);
        if (pago.status === "RECEIVED" && (pago.split ?? []).every((s) => s.status === "DONE")) break;
        await espera(3000);
      }
    }
    // Cartão à vista
    if (!(await achar(REF.avista)).length) {
      const cpf = cpfDeTeste();
      const cli = await cliente(cpf);
      const p = await asaas("POST", "/payments", { customer: cli.id, billingType: "CREDIT_CARD", value: 50, dueDate: venc, description: "Prova 19.41: cartão à vista com split, estorno com value cheio", externalReference: REF.avista, split });
      await pagarComCartao(p.id, cpf);
    }
    // Cartão parcelado 3× R$ 30
    if (!(await achar(REF.parcelado)).length) {
      const cpf = cpfDeTeste();
      const cli = await cliente(cpf);
      const p = await asaas("POST", "/payments", { customer: cli.id, billingType: "CREDIT_CARD", installmentCount: 3, totalValue: 90, dueDate: venc, description: "Prova 19.41: parcelado com split, estorno com value cheio", externalReference: REF.parcelado, split });
      await pagarComCartao(p.id, cpf);
    }
    for (const [nome, ref] of Object.entries(REF)) {
      console.log(`\n== ${nome}`);
      for (const p of await achar(ref)) console.log(" ", JSON.stringify(resumo(await asaas("GET", `/payments/${p.id}`))));
    }
    const s = await saldos();
    guardarSaldo("depois de preparar", s);
    console.log("\nSaldos:", JSON.stringify(s));
  } else if (modo === "--pedir-pix") {
    const [p] = await achar(REF.pix);
    if (!p) throw new Error("rode --preparar antes");
    const atual = await asaas("GET", `/payments/${p.id}`);
    console.log("Pix antes:", JSON.stringify(resumo(atual)));
    guardarSaldo("antes do estorno do Pix", await saldos());
    const r = await pedir(`/payments/${p.id}/refund`, atual.value, "Pix");
    console.log("Pedido:", r.erro ?? JSON.stringify(resumo(r)));
    if (!r.erro) console.log(`AGORA: o Jeferson autoriza no painel da conta principal do sandbox (cobrança ${p.id}, estorno de R$ ${atual.value}).`);
  } else if (modo === "--pedir-cartao") {
    const [a] = await achar(REF.avista);
    const ps = await achar(REF.parcelado);
    if (!a || !ps.length) throw new Error("rode --preparar antes");
    guardarSaldo("antes do estorno dos cartões", await saldos());
    const ra = await pedir(`/payments/${a.id}/refund`, a.value, "cartão à vista");
    console.log("Cartão à vista:", ra.erro ?? JSON.stringify(resumo(ra)));
    const inst = ps.find((x) => x.installment)?.installment;
    const total = Math.round(ps.reduce((s, x) => s + Number(x.value), 0) * 100) / 100;
    const rp = await pedir(`/installments/${inst}/refund`, total, "parcelado");
    console.log(`Parcelado ${inst} (R$ ${total}):`, rp.erro ?? JSON.stringify({ situacao: rp.status, estornos: rp.refunds ?? null }));
    if (!ra.erro || !rp.erro) console.log("AGORA: o Jeferson autoriza no painel da conta principal do sandbox.");
  } else {
    const ids = [];
    for (const [nome, ref] of Object.entries(REF)) {
      const ps = await achar(ref);
      console.log(`\n== ${nome} (${ps.length} cobrança[s])`);
      for (const p of ps) {
        ids.push(p.id);
        console.log(" ", JSON.stringify(resumo(await asaas("GET", `/payments/${p.id}`))));
      }
    }
    const s = await saldos();
    guardarSaldo("leitura", s);
    console.log("\nSaldos agora:", JSON.stringify(s));
    console.log("Histórico dos saldos:", readFileSync(SALDOS, "utf8"));
    const avisos = ids.length
      ? await todos(
          `select e.payload->'payment'->>'id' pid, e.event, e.result, e.received_at from public.gateway_webhook_events e
            where e.account_id = $1 and e.payload->'payment'->>'id' = any($2) order by e.received_at`, [raiz.id, ids])
      : [];
    console.log("Avisos que chegaram ao riSZon:");
    for (const a of avisos) console.log(`  ${a.pid} ${a.event} (${a.result ?? "pendente"}) ${new Date(a.received_at).toISOString()}`);
  }
} catch (e) {
  console.error("ERRO:", e.message);
  process.exitCode = 1;
} finally {
  await c.end();
}
