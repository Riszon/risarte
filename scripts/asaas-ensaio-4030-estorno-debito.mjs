// ENSAIO DA 4030 (o estorno de cobrança paga no cartão de débito, com o custo) NO
// TREINO, numa transação DESFEITA (rollback). Confere: a 4030 roda duas vezes; o
// custo nasce em R$ 5,00 e só o Admin Master muda; o pedido decide pelo meio USADO
// (só depois de "liquidada", só o total); o pedido fica aguardando o pagador; a
// tarifa entra no razão (2.4.03) UMA vez quando a cobrança vira "estornada"; o
// crédito e o Pix não pagam tarifa.
// Provado quebrando: `--quebrar=sem` roda sem a 4030; `--quebrar=gatilho` sem o gatilho da tarifa.
// Uso: RISARTE_TREINO_POOLER=1 node scripts/asaas-ensaio-4030-estorno-debito.mjs --confirmar [--quebrar=sem|gatilho]
import { readFileSync } from "node:fs";
import { connect, testEnv } from "./test-db.mjs";

if (!process.argv.includes("--confirmar")) {
  console.log("Grava no TREINO numa transação desfeita. Rode com --confirmar.");
  process.exit(2);
}
const TREINO_REF = "bsnptybalszjjbhxeejo";
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "TEST_DB_URL"]) {
  if (!String(testEnv()[k] ?? "").includes(TREINO_REF)) { console.log(`RECUSADO: ${k} não é o banco de treino.`); process.exit(3); }
}
const Q = (process.argv.find((a) => a.startsWith("--quebrar=")) ?? "").split("=")[1] ?? "";
const ARQ = "supabase/migrations/4030_asa4_estorno_no_debito_com_custo.sql";
const c = await connect();
const ok = [];
const falha = [];
const conf = (nome, v) => (v ? ok : falha).push(nome);
const um = async (s, p = []) => (await c.query(s, p)).rows[0];

/** Roda `sql` vestido de um usuário (ou sem login); devolve as linhas ou a mensagem do banco. Desfaz o que fez. */
async function comoQuem(quem, sql, params = [], manter = false) {
  await c.query("savepoint t");
  try {
    if (quem === "anon") {
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
      await c.query("set local role anon");
    } else {
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: quem, role: "authenticated" })]);
      await c.query("set local role authenticated");
    }
    const r = await c.query(sql, params);
    await c.query("reset role");
    if (manter) await c.query("release savepoint t");
    else await c.query("rollback to savepoint t");
    return { rows: r.rows };
  } catch (e) {
    await c.query("rollback to savepoint t");
    return { erro: e.message };
  }
}
const txt = (r) => (r.erro ? r.erro : JSON.stringify(r.rows?.[0] ?? null));

try {
  await c.query("begin");
  if (Q === "sem") {
    await c.query(readFileSync("docs/asaas/desfazer-4030.sql", "utf8"));
    console.log("   (QUEBRADO de propósito: sem a 4030)");
  } else {
    const r1 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf(`a 4030 roda: custo R$ 5,00, a conta, o gatilho, as travas, a porta e a lista (${JSON.stringify(r1)})`,
      Number(r1.custo_centavos) === 500 && Number(r1.conta) === 1 && Number(r1.gatilho) === 1 && r1.travas === true && r1.porta === true && r1.na_lista === true);
    const r2 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf("a 4030 roda duas vezes sem erro", Number(r2.custo_centavos) === 500 && Number(r2.gatilho) === 1);
    if (Q === "gatilho") {
      await c.query("drop trigger if exists charges_debit_refund_fee on public.charges");
      console.log("   (QUEBRADO de propósito: sem o gatilho da tarifa)");
    }
  }

  const adm = (await um("select id from public.profiles where is_admin_master and is_active limit 1")).id;

  // ---- O custo na Central ----
  const le = await comoQuem(adm, "select public.debit_refund_fee_read() as v");
  conf(`o Admin Master lê o custo: R$ 5,00 (${txt(le)})`, Number(le.rows?.[0]?.v?.cents) === 500);
  const grava = await comoQuem(adm, "select public.debit_refund_fee_save(650); select debit_refund_fee_cents as v from public.gateway_split_settings where id");
  const gravou = await comoQuem(adm, "select public.debit_refund_fee_save(650)", [], true);
  const depois = await um("select debit_refund_fee_cents as v from public.gateway_split_settings where id").catch((e) => ({ erro: e.message }));
  conf(`o Admin Master muda o custo (${gravou.erro ?? "ok"} → ${depois?.v ?? depois?.erro})`, !gravou.erro && Number(depois?.v) === 650);
  void grava;
  await c.query("update public.gateway_split_settings set debit_refund_fee_cents = 500 where id").catch(() => {});
  const neg = await comoQuem(adm, "select public.debit_refund_fee_save(-1)");
  conf(`valor negativo é recusado (${txt(neg)})`, String(neg.erro ?? "").includes("INVALID_AMOUNT"));
  const fin = await um(
    `select p.id from public.profiles p join public.user_clinic_roles r on r.user_id = p.id
      where p.is_active and not coalesce(p.is_admin_master, false) and r.role = 'finance_franchisor' limit 1`).catch(() => null);
  if (fin) {
    const r = await comoQuem(fin.id, "select public.debit_refund_fee_save(100)");
    conf(`o Financeiro da Franqueadora NÃO muda o custo (${txt(r)})`, String(r.erro ?? "").includes("NOT_ALLOWED"));
  } else console.log("   NÃO MEDI: sem um Financeiro da Franqueadora no treino.");
  const comum = await um(
    `select p.id from public.profiles p where p.is_active and not coalesce(p.is_admin_master, false)
        and not exists (select 1 from public.user_clinic_roles r where r.user_id = p.id and r.role = 'finance_franchisor') limit 1`);
  if (comum) {
    const r = await comoQuem(comum.id, "select public.debit_refund_fee_read()");
    conf(`quem não configura a rede não lê o custo pela porta (${txt(r)})`, String(r.erro ?? "").includes("NOT_ALLOWED"));
  }
  const anon = await comoQuem("anon", "select public.debit_refund_fee_save(100)");
  conf(`sem login não executa (${String(anon.erro ?? "passou").slice(0, 50)})`, /permission denied/i.test(anon.erro ?? ""));

  // ---- Uma cobrança paga, de parcela, sem parcelamento, para vestir de débito ----
  const ch = await um(
    `select ch.id, ch.clinic_id, ch.status, ch.billing_type from public.charges ch
      where ch.status in ('paga', 'liquidada') and ch.asaas_payment_id is not null and not ch.is_external
        and ch.installment_block is null and ch.source_type = 'installment' and ch.refund_state is null
        and ch.billing_type = 'CREDIT_CARD'
        and not exists (select 1 from public.charge_refunds r where r.charge_id = ch.id)
      order by ch.created_at desc limit 1`);
  if (!ch) throw new Error("NÃO MEDI: nenhuma cobrança de cartão paga e livre no treino.");
  await c.query("alter table public.charges disable trigger user");
  await c.query("update public.charges set paid_billing_type = 'DEBIT_CARD', status = 'paga', credit_date = public.today_br() + 1 where id = $1", [ch.id]);
  await c.query("alter table public.charges enable trigger user");

  const antes = await comoQuem(adm, "select * from public.charge_refund_check($1, 'ensaio da 4030')", [ch.id]);
  conf(`pago no débito e ainda não recebido: o pedido é recusado (${txt(antes)})`, String(antes.erro ?? "").includes("DEBIT_NOT_RECEIVED"));
  const hist1 = await comoQuem(adm, "select public.charge_split_history($1) as h", [ch.id]);
  const d1 = hist1.rows?.[0]?.h?.debito;
  conf(`a ficha sabe: débito, ainda não recebida, custo R$ 5,00 (${JSON.stringify(d1 ?? hist1.erro)})`, d1 && d1.recebida === false && Number(d1.custoCents) === 500 && !!d1.creditoEm);

  await c.query("alter table public.charges disable trigger user");
  await c.query("update public.charges set status = 'liquidada' where id = $1", [ch.id]);
  await c.query("alter table public.charges enable trigger user");
  const rec = await comoQuem(adm, "select * from public.charge_refund_check($1, 'ensaio da 4030')", [ch.id]);
  const passou = rec.rows?.[0]?.billing_type === "DEBIT_CARD";
  const faltaPagador = /NO_MOBILE|NO_EMAIL|PRIVACY_NOT_DECLARED/.test(rec.erro ?? "");
  conf(`recebida: a porta devolve o meio USADO, ou pede o contato do pagador para o link (${txt(rec)})`, passou || faltaPagador);
  const hist2 = await comoQuem(adm, "select public.charge_split_history($1) as h", [ch.id]);
  const h2 = hist2.rows?.[0]?.h;
  conf(`a ficha sabe: recebida, e traz o contato do pagador para o link (${JSON.stringify(h2?.debito ?? hist2.erro)})`, h2?.debito?.recebida === true && h2?.boleto != null);

  const parcial = await comoQuem(adm, "select public.refund_request_create($1::jsonb)", [JSON.stringify({ charge_id: ch.id, amount_cents: 100, reason: "ensaio da 4030" })]);
  conf(`o estorno com valor (parcial) é recusado no débito (${txt(parcial)})`, String(parcial.erro ?? "").includes("DEBITO_PELO_ESTORNO_TOTAL"));

  // ---- O pedido aceito: aguardando o pagador ----
  const ped = await c.query("select public._charge_refund_requested($1, $2, 'ensaio da 4030', 'debito', 'AWAITING_CUSTOMER_EXTERNAL_AUTHORIZATION', 'https://exemplo.invalid/link') as id", [ch.id, adm])
    .then((r) => r.rows[0], (e) => ({ erro: e.message }));
  const est = await um("select refund_state from public.charges where id = $1", [ch.id]);
  conf(`o pedido do débito fica "aguardando o pagador" (${ped.erro ?? est.refund_state})`, !ped.erro && est.refund_state === "aguardando_pagador");

  // ---- O estorno concluiu: a tarifa no razão, uma vez ----
  await c.query("update public.charges set status = 'estornada', refund_state = null where id = $1", [ch.id]);
  const lanc = (await c.query(
    `select account_code, amount_cents, direction, status, cash_date, bank_account_id is not null as com_conta, description
       from public.financial_entries where source_type = 'debit_refund_fee' and source_id = $1`, [ch.id])).rows;
  conf(`estornada: UM lançamento de R$ 5,00, saída, na 2.4.03, com a data e a conta do dinheiro (${JSON.stringify(lanc)})`,
    lanc.length === 1 && lanc[0].account_code === "2.4.03" && Number(lanc[0].amount_cents) === 500 && lanc[0].direction === "outflow"
      && lanc[0].status === "settled" && lanc[0].cash_date != null);
  const pedido = await um("select kind, fee_cents from public.charge_refunds where charge_id = $1 order by requested_at desc limit 1", [ch.id]);
  conf(`o pedido guarda a tarifa lançada (${JSON.stringify(pedido)})`, pedido?.kind === "debito" && Number(pedido?.fee_cents) === 500);
  await c.query("alter table public.charges disable trigger user");
  await c.query("update public.charges set status = 'liquidada' where id = $1", [ch.id]);
  await c.query("alter table public.charges enable trigger user");
  await c.query("update public.charges set status = 'estornada' where id = $1", [ch.id]);
  const n = (await um("select count(*)::int as n from public.financial_entries where source_type = 'debit_refund_fee' and source_id = $1", [ch.id])).n;
  conf(`estornada de novo: a tarifa NÃO dobra (${n})`, n === 1);

  // ---- Crédito e Pix não pagam tarifa de estorno ----
  const cr = await um(
    `select ch.id from public.charges ch
      where ch.status in ('paga', 'liquidada') and ch.id <> $1 and ch.paid_billing_type is null
        and ch.source_type = 'installment' and ch.installment_block is null order by ch.created_at desc limit 1`, [ch.id]);
  if (cr) {
    await c.query("savepoint s2");
    const e = await c.query("update public.charges set status = 'estornada' where id = $1", [cr.id]).then(() => null, (x) => x.message);
    const m = e ? null : (await um("select count(*)::int as n from public.financial_entries where source_type = 'debit_refund_fee' and source_id = $1", [cr.id])).n;
    await c.query("rollback to savepoint s2");
    conf(`estorno de cobrança que NÃO foi paga no débito: sem tarifa (${e ?? m})`, !e && m === 0);
  } else console.log("   NÃO MEDI: sem outra cobrança paga fora do débito no treino.");

  // ---- O distrato: a trava está na função (não montei um distrato inteiro) ----
  const fn = (await um("select pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure) as d")).d;
  conf("o distrato recusa o estorno pelo Asaas de cobrança paga no débito (a trava está na função)", fn.includes("DEBITO_USE_O_PIX"));
} catch (e) {
  falha.push(`erro: ${e.message}`);
} finally {
  await c.query("rollback").catch(() => {});
  await c.end();
}
console.log(`Ensaio da 4030 — ${ok.length} conferência(s) OK, ${falha.length} falha(s).`);
if (process.argv.includes("--ver")) for (const o of ok) console.log(`  ✓ ${o}`);
for (const f of falha) console.log(`  ✗ ${f}`);
console.log("Nada ficou gravado (transação desfeita).");
process.exitCode = falha.length ? 1 : 0;
