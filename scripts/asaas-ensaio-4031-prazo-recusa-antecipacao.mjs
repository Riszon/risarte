// ENSAIO DA 4031 (o prazo do estorno do cartão, o cartão recusado, a antecipação e a
// conta da mensageria) NO TREINO, numa transação DESFEITA (rollback). Confere: a 4031
// roda duas vezes; o estorno de cartão é recusado depois de 365 dias do pagamento (no
// total, no parcial e no parcelado), e aceito no 365º dia; o Pix não tem prazo; a ficha
// e a prévia do parcelado leem a data limite; a 1ª recusa do cartão não avisa ninguém,
// a 2ª avisa o Gerente e quem fechou a venda, a 3ª na mesma janela não repete; as
// cobranças da venda mostram as recusas; o aviso da antecipação marca a cobrança; o
// parcelado sai da conta da mensageria; a porta interna não abre para o usuário.
// Provado quebrando: `--quebrar=sem` roda sem a 4031 (desfaz antes).
// Uso: RISARTE_TREINO_POOLER=1 node scripts/asaas-ensaio-4031-prazo-recusa-antecipacao.mjs --confirmar [--quebrar=sem]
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
const ARQ = "supabase/migrations/4031_asa4_prazo_do_cartao_recusa_e_antecipacao.sql";
const c = await connect();
const ok = [];
const falha = [];
const conf = (nome, v) => (v ? ok : falha).push(nome);
const um = async (s, p = []) => (await c.query(s, p)).rows[0];

async function comoQuem(quem, sql, params = []) {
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
    await c.query("rollback to savepoint t");
    return { rows: r.rows };
  } catch (e) {
    await c.query("rollback to savepoint t");
    return { erro: e.message };
  }
}
const txt = (r) => (r.erro ? r.erro : JSON.stringify(r.rows?.[0] ?? null));
const semTrava = async (sql, p = []) => {
  await c.query("alter table public.charges disable trigger user");
  await c.query(sql, p);
  await c.query("alter table public.charges enable trigger user");
};

try {
  await c.query("begin");
  if (Q === "sem") {
    await c.query(readFileSync("docs/asaas/desfazer-4031.sql", "utf8"));
    console.log("   (QUEBRADO de propósito: sem a 4031)");
  } else {
    const r1 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf(`a 4031 roda: 3 funções, prazo, recusa, mensageria, porta fechada e lista (${JSON.stringify(r1)})`,
      Number(r1.funcoes) === 3 && r1.prazo === true && r1.recusa === true && r1.mensageria === true && r1.porta_fechada === true && r1.na_lista === true);
    const r2 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf("a 4031 roda duas vezes sem erro", Number(r2.funcoes) === 3 && r2.prazo === true);
  }
  const adm = (await um("select id from public.profiles where is_admin_master and is_active limit 1")).id;
  const hoje = (await um("select public.today_br()::text d")).d;

  // ---- 1) O prazo do estorno do cartão ----
  const cartao = await um(
    `select ch.id from public.charges ch
      where ch.status in ('paga', 'liquidada') and ch.asaas_payment_id is not null and not ch.is_external
        and ch.installment_block is null and ch.source_type = 'installment' and ch.refund_state is null
        and ch.billing_type = 'CREDIT_CARD'
        and not exists (select 1 from public.charge_refunds r where r.charge_id = ch.id)
        and not exists (select 1 from public.refund_requests r where r.charge_id = ch.id and r.status in ('confirmar', 'enviar'))
      order by ch.created_at desc limit 1`);
  if (!cartao) throw new Error("NÃO MEDI: nenhuma cobrança de cartão paga e livre no treino.");
  // Vestida de crédito (o treino só tem cobranças de cartão pagas no débito livres).
  await semTrava("update public.charges set paid_billing_type = null, paid_on = public.today_br() - 366 where id = $1", [cartao.id]);
  const velho = await comoQuem(adm, "select * from public.charge_refund_check($1, 'ensaio da 4031')", [cartao.id]);
  conf(`cartão pago há 366 dias: o estorno total é recusado (${txt(velho)})`, String(velho.erro ?? "").includes("CARD_REFUND_EXPIRED"));
  const velhoParcial = await comoQuem(adm, "select public.refund_request_create($1::jsonb)", [JSON.stringify({ charge_id: cartao.id, amount_cents: 100, reason: "ensaio da 4031" })]);
  conf(`cartão pago há 366 dias: o estorno com valor é recusado (${txt(velhoParcial)})`, String(velhoParcial.erro ?? "").includes("CARD_REFUND_EXPIRED"));
  const h1 = await comoQuem(adm, "select public.charge_split_history($1) as h", [cartao.id]);
  const ate1 = h1.rows?.[0]?.h?.cartaoEstornoAte;
  const esperado1 = (await um("select (public.today_br() - 1)::text d")).d;
  conf(`a ficha lê a data limite (pago há 366 dias → ${ate1 ?? h1.erro}; esperado ${esperado1})`, ate1 === esperado1);

  await semTrava("update public.charges set paid_on = public.today_br() - 365 where id = $1", [cartao.id]);
  const noDia = await comoQuem(adm, "select * from public.charge_refund_check($1, 'ensaio da 4031')", [cartao.id]);
  conf(`no 365º dia o estorno ainda passa pela trava do prazo (${txt(noDia)})`, !String(noDia.erro ?? "").includes("CARD_REFUND_EXPIRED"));
  const h2 = await comoQuem(adm, "select public.charge_split_history($1) as h", [cartao.id]);
  conf(`no 365º dia a data limite é hoje (${h2.rows?.[0]?.h?.cartaoEstornoAte ?? h2.erro})`, h2.rows?.[0]?.h?.cartaoEstornoAte === hoje);

  const pix = await um(
    `select ch.id from public.charges ch where ch.status in ('paga', 'liquidada') and ch.billing_type = 'PIX'
        and ch.installment_block is null and ch.source_type = 'installment' and ch.asaas_payment_id is not null and not ch.is_external
      order by ch.created_at desc limit 1`);
  if (pix) {
    await semTrava("update public.charges set paid_on = public.today_br() - 400 where id = $1", [pix.id]);
    const r = await comoQuem(adm, "select * from public.charge_refund_check($1, 'ensaio da 4031')", [pix.id]);
    conf(`o Pix não tem o prazo do cartão (${txt(r)})`, !String(r.erro ?? "").includes("CARD_REFUND_EXPIRED"));
    const d = await um("select public._card_refund_deadline($1) d", [pix.id]);
    conf("a data limite do Pix é vazia", d.d === null);
  } else console.log("   NÃO MEDI: sem Pix pago no treino.");

  const bloco = await um(
    `select ch.installment_block b from public.charges ch where ch.installment_block is not null
      group by ch.installment_block having bool_and(ch.status in ('paga', 'liquidada')) limit 1`);
  if (bloco) {
    await semTrava("update public.charges set paid_on = public.today_br() - 366 where installment_block = $1", [bloco.b]);
    const r = await comoQuem(adm, "select * from public.card_block_refund_check($1, 'ensaio da 4031')", [bloco.b]);
    conf(`parcelado pago há 366 dias: o estorno é recusado (${txt(r)})`, String(r.erro ?? "").includes("CARD_REFUND_EXPIRED"));
    const pv = await comoQuem(adm, "select public.card_block_refund_preview($1) as v", [bloco.b]);
    conf(`a prévia do parcelado lê a data limite (${pv.rows?.[0]?.v?.estorno_ate ?? pv.erro})`, pv.rows?.[0]?.v?.estorno_ate === esperado1);
  } else console.log("   NÃO MEDI: sem parcelado pago no treino.");

  const dist = await um("select pg_get_functiondef('public.distrato_refund_request(jsonb)'::regprocedure) d");
  conf("o distrato manda o cartão fora do prazo para o Pix da unidade", dist.d.includes("CARTAO_FORA_DO_PRAZO_USE_O_PIX"));

  // ---- 2) O cartão recusado ----
  const alvo = await um(
    `select ch.id, ch.gateway_account_id, ch.clinic_id, ch.asaas_payment_id, i.negotiation_id, i.direct_sale_id
       from public.charges ch join public.payment_installments i on i.id = ch.payment_installment_id
      where ch.asaas_payment_id is not null and ch.source_type = 'installment'
        and (i.negotiation_id is not null or i.direct_sale_id is not null)
        and public._sale_closer(i.negotiation_id, i.direct_sale_id) is not null
      order by ch.created_at desc limit 1`);
  if (!alvo) throw new Error("NÃO MEDI: nenhuma cobrança de venda com vendedor no treino.");
  // Vestida de emitida (o cartão foi recusado na fatura: a cobrança está aberta).
  await semTrava("update public.charges set status = 'emitida', receipt_id = null where id = $1", [alvo.id]);
  const fechou = (await um("select public._sale_closer($1, $2) u", [alvo.negotiation_id, alvo.direct_sale_id])).u;
  const avisos = async () => Number((await um(
    `select count(*) n from public.notifications where title = 'Cartão recusado de novo na fatura' and link like '%' || (select client_id::text from public.charges where id = $1)`,
    [alvo.id])).n);
  const recusa = async (n, ev = "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED") => {
    const id = (await um(
      `insert into public.gateway_webhook_events (account_id, asaas_event_id, event, payload) values ($1, $2, $3, $4::jsonb) returning id`,
      [alvo.gateway_account_id, `evt_ensaio4031_${n}_${alvo.id.slice(0, 8)}`, ev,
       JSON.stringify({ event: ev, payment: { id: alvo.asaas_payment_id, externalReference: alvo.id, status: "PENDING" } })])).id;
    return (await um("select public._gateway_apply_event($1) r", [id])).r;
  };
  const antes = await avisos();
  const r1 = await recusa(1);
  conf(`1ª recusa: "${r1}", ninguém avisado`, r1 === "cartao_recusado" && (await avisos()) === antes);
  const st = await um("select status from public.charges where id = $1", [alvo.id]);
  conf(`a cobrança continua aberta (${st.status})`, ["emitida", "vencida"].includes(st.status));
  const r2 = await recusa(2, "PAYMENT_REPROVED_BY_RISK_ANALYSIS");
  const depois2 = await avisos();
  conf(`2ª recusa (análise de risco): "${r2}", avisos ${antes} → ${depois2}`, r2 === "cartao_recusado" && depois2 > antes);
  const quem = (await c.query(
    `select user_id from public.notifications where title = 'Cartão recusado de novo na fatura' order by created_at desc limit 10`)).rows.map((x) => x.user_id);
  conf(`quem fechou a venda foi avisado (${fechou})`, !!fechou && quem.includes(fechou));
  const texto = await um(`select body from public.notifications where title = 'Cartão recusado de novo na fatura' order by created_at desc limit 1`);
  conf("o aviso explica o limite (2 por hora, 3 cartões a cada 2 horas)", /2 tentativas por hora/.test(texto?.body ?? "") && /3 cartões diferentes a cada 2 horas/.test(texto?.body ?? ""));
  await recusa(3);
  conf(`3ª recusa na mesma janela não repete o aviso (${await avisos()})`, (await avisos()) === depois2);
  const venda = await comoQuem(adm, "select public.sale_charges_read($1, $2) as v", [alvo.negotiation_id, alvo.direct_sale_id]);
  const parc = (venda.rows?.[0]?.v?.parcelas ?? []).find((x) => x.cobranca?.id === alvo.id);
  conf(`as cobranças da venda mostram 3 recusas (${parc?.cobranca?.recusas_cartao ?? venda.erro})`, Number(parc?.cobranca?.recusas_cartao) === 3);

  // ---- 3) A antecipação ----
  const ant = await um(
    `select ch.id, ch.gateway_account_id, ch.asaas_payment_id from public.charges ch
      where ch.status in ('paga', 'liquidada') and ch.billing_type = 'CREDIT_CARD' and ch.asaas_payment_id is not null
        and ch.source_type = 'installment' and not coalesce(ch.paid_anticipated, false) limit 1`);
  if (ant) {
    const id = (await um(
      `insert into public.gateway_webhook_events (account_id, asaas_event_id, event, payload) values ($1, $2, 'PAYMENT_ANTICIPATED', $3::jsonb) returning id`,
      [ant.gateway_account_id, `evt_ensaio4031_ant_${ant.id.slice(0, 8)}`,
       JSON.stringify({ event: "PAYMENT_ANTICIPATED", payment: { id: ant.asaas_payment_id, externalReference: ant.id, anticipated: true } })])).id;
    const r = (await um("select public._gateway_apply_event($1) r", [id])).r;
    const m = await um("select paid_anticipated from public.charges where id = $1", [ant.id]);
    conf(`o aviso da antecipação marca a cobrança ("${r}", ${m.paid_anticipated})`, r === "antecipada" && m.paid_anticipated === true);
  } else console.log("   NÃO MEDI: sem cartão pago para antecipar no treino.");

  // ---- 4) A conta da mensageria ----
  const un = await um(
    `select ch.clinic_id from public.charges ch where ch.installment_block is not null and ch.paid_on is not null
      group by ch.clinic_id order by count(*) desc limit 1`);
  if (un) {
    await c.query("update public.charges set paid_on = public.today_br() where clinic_id = $1 and paid_on is not null and installment_block is not null", [un.clinic_id])
      .catch(async () => semTrava("update public.charges set paid_on = public.today_br() where clinic_id = $1 and paid_on is not null and installment_block is not null", [un.clinic_id]));
    const esperado = Number((await um(
      `select count(*) n from public.charges ch where ch.clinic_id = $1 and not ch.is_external
          and ch.paid_on >= (now() - interval '30 days')::date and ch.installment_block is null`, [un.clinic_id])).n);
    const blocos = Number((await um(
      `select count(*) n from public.charges ch where ch.clinic_id = $1 and not ch.is_external
          and ch.paid_on >= (now() - interval '30 days')::date and ch.installment_block is not null`, [un.clinic_id])).n);
    const ov = await comoQuem(adm, "select paid_30d from public.gateway_regua_unit_overview($1)", [un.clinic_id]);
    conf(`a conta da mensageria tira as ${blocos} parcelas do parcelado (${ov.rows?.[0]?.paid_30d ?? ov.erro}, esperado ${esperado})`,
      blocos > 0 && Number(ov.rows?.[0]?.paid_30d) === esperado);
  } else console.log("   NÃO MEDI: sem parcelado pago no treino.");

  // ---- 5) As portas ----
  const porta = await comoQuem(adm, "select public._charge_card_refused($1)", [alvo.id]);
  conf(`o usuário não chama a função interna da recusa (${String(porta.erro ?? "passou").slice(0, 60)})`, /permission denied/i.test(porta.erro ?? ""));
  const anon = await comoQuem("anon", "select public._card_refund_deadline($1)", [alvo.id]);
  conf(`sem login não lê o prazo pela porta interna (${String(anon.erro ?? "passou").slice(0, 60)})`, /permission denied/i.test(anon.erro ?? ""));
} catch (e) {
  falha.push("ERRO: " + e.message);
} finally {
  await c.query("rollback").catch(() => {});
  await c.end();
}
for (const n of ok) console.log("  ok  ", n);
for (const n of falha) console.log("  FALHA", n);
console.log(`\n${ok.length}/${ok.length + falha.length}${Q ? ` (quebrado: ${Q})` : ""}`);
process.exitCode = falha.length ? 1 : 0;
