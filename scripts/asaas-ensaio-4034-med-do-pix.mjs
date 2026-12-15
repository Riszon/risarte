// ENSAIO DA 4034 (o MED do Pix) NO TREINO, numa transação DESFEITA (rollback). Confere:
// a 4034 roda duas vezes; o bloqueio do MED marca a cobrança (sem mudar a situação),
// registra o bloqueio e avisa o Gerente, o Financeiro e o Admin Master; o aviso
// repetido não duplica; a leitura das telas e o filtro do Painel; o desbloqueio;
// a devolução efetivada deixa o split "a conferir" (a taxa não vai "a cobrar" na
// hora); a decisão "mantido" deixa a taxa retida e a "devolvido" põe "a cobrar";
// a devolução sem MED segue como hoje; o bloqueio judicial sem cobrança; o aviso
// de 24 horas uma vez só; as portas internas fechadas.
// Provado quebrando: `--quebrar=sem` roda sem a 4034 (desfaz antes).
// Uso: RISARTE_TREINO_POOLER=1 node scripts/asaas-ensaio-4034-med-do-pix.mjs --confirmar [--quebrar=sem]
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
const ARQ = "supabase/migrations/4034_asa_med_do_pix.sql";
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
let n = 0;
async function aviso(conta, evento, payload) {
  n++;
  const id = (await um(
    `insert into public.gateway_webhook_events (account_id, asaas_event_id, event, payload) values ($1, $2, $3, $4::jsonb) returning id`,
    [conta, `evt_ensaio4034_${n}_${Date.now()}`, evento, JSON.stringify({ event: evento, ...payload })])).id;
  // Como a rotina real: processa e marca como processado (o gatilho do estorno dispara aí).
  await c.query("select public._gateway_process_event($1)", [id]);
  return { id, r: (await um("select result r from public.gateway_webhook_events where id = $1", [id])).r };
}
const contarAvisos = async (titulo) => Number((await um("select count(*) n from public.notifications where title = $1", [titulo])).n);
const retido = async (id) => Number((await um("select coalesce(sum(retained_cents), 0) v from public.split_charges where charge_id = $1", [id])).v);

try {
  await c.query("begin");
  if (Q === "sem") {
    await c.query(readFileSync("docs/asaas/desfazer-4034.sql", "utf8"));
    console.log("   (QUEBRADO de propósito: sem a 4034)");
  } else {
    const r1 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf(`a 4034 roda: 7 colunas, 7 funções, avisos, telas, portas, lista e vizinhas (${JSON.stringify(r1)})`,
      Number(r1.colunas) === 7 && Number(r1.funcoes) === 7 && r1.avisos === true && r1.telas === true && r1.portas === true && r1.na_lista === true && Number(r1.vizinhas_mantidas) === 3);
    const r2 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf("a 4034 roda duas vezes sem erro", Number(r2.funcoes) === 7);
  }
  const adm = (await um("select id from public.profiles where is_admin_master and is_active limit 1")).id;
  const pegar = (id) => um(`select id, gateway_account_id conta, asaas_payment_id pay, clinic_id, client_id, status, paid_cents from public.charges where id = $1`, [id]);

  // ---- 1) O bloqueio do MED numa cobrança Pix paga, com split retido ----
  const a = await pegar("8b5de4f6-16d5-45f3-91bb-d637a785b60f");
  if (!a) throw new Error("NÃO MEDI: a cobrança Pix do treino sumiu.");
  const antesTitulo = await contarAvisos("Pix contestado pelo pagador (MED)");
  const b1 = await aviso(a.conta, "BALANCE_VALUE_BLOCKED", { balanceData: { value: 51, date: "2026-12-15", description: "Bloqueio de saldo referente a disputa Pix.", type: "PIX_INFRACTION", paymentId: a.pay } });
  const ma = await um("select status, med_blocked_at is not null marcada, med_blocked_cents v from public.charges where id = $1", [a.id]);
  conf(`o bloqueio do MED marca a cobrança sem mudar a situação ("${b1.r}", ${ma.status}, ${ma.v})`, b1.r === "med_bloqueio" && ma.marcada && ma.status === a.status && Number(ma.v) === 5100);
  const reg = await um("select count(*) n from public.gateway_balance_blocks where charge_id = $1 and unblocked_at is null", [a.id]);
  conf(`o bloqueio fica registrado (${reg.n})`, Number(reg.n) === 1);
  const depoisTitulo = await contarAvisos("Pix contestado pelo pagador (MED)");
  conf(`o aviso sai (${antesTitulo} → ${depoisTitulo})`, depoisTitulo > antesTitulo);
  const gerente = await um(
    `select count(*) n from public.notifications nt join public.user_clinic_roles r on r.user_id = nt.user_id and r.clinic_id = $1 and r.role = 'unit_manager'
      where nt.title = 'Pix contestado pelo pagador (MED)'`, [a.clinic_id]);
  conf(`o Gerente da unidade é avisado (${gerente.n})`, Number(gerente.n) > 0);
  await c.query("select public._gateway_apply_event($1)", [b1.id]);
  const reg2 = await um("select count(*) n from public.gateway_balance_blocks where charge_id = $1", [a.id]);
  conf(`o mesmo aviso processado de novo não duplica (${reg2.n} bloqueio, ${await contarAvisos("Pix contestado pelo pagador (MED)")} avisos)`,
    Number(reg2.n) === 1 && (await contarAvisos("Pix contestado pelo pagador (MED)")) === depoisTitulo);

  // ---- 2) As leituras das telas ----
  const lido = await comoQuem(adm, "select * from public.charges_med_read($1::uuid[])", [[a.id]]);
  conf(`a leitura das telas traz o MED (${txt(lido)})`, lido.rows?.[0]?.med?.valorCents === 5100 && lido.rows?.[0]?.med?.liberadaEm === null);
  const painel = await comoQuem(adm, "select count(*) n from public.gateway_charges_list(null, array['bloqueada_med'], null, 'emissao', null, null, false) where charge_id = $1", [a.id]);
  conf(`o filtro "Bloqueadas pelo MED" do Painel acha a cobrança (${txt(painel)})`, Number(painel.rows?.[0]?.n) === 1);
  const sem = await comoQuem(adm, "select count(*) n from public.gateway_charges_list(null, array['emitida'], null, 'emissao', null, null, false) where charge_id = $1", [a.id]);
  conf(`o filtro de outra situação não a traz (${txt(sem)})`, Number(sem.rows?.[0]?.n) === 0);
  const saldo = await comoQuem(adm, "select count(*) n from public.gateway_balance_blocks_read(null) where charge_id = $1", [a.id]);
  conf(`o saldo bloqueado aparece no Painel (${txt(saldo)})`, Number(saldo.rows?.[0]?.n) === 1);
  const anon = await comoQuem("anon", "select * from public.charges_med_read($1::uuid[])", [[a.id]]);
  conf(`sem login não lê o MED (${String(anon.erro ?? "passou").slice(0, 50)})`, /permission denied/i.test(anon.erro ?? ""));

  // ---- 3) O desbloqueio ----
  const d1 = await aviso(a.conta, "BALANCE_VALUE_UNBLOCKED", { balanceData: { value: 51, date: "2026-12-20", description: "Desbloqueio.", type: "PIX_INFRACTION", paymentId: a.pay } });
  const md = await um("select med_unblocked_at is not null liberada from public.charges where id = $1", [a.id]);
  const fechado = await um("select count(*) n from public.gateway_balance_blocks where charge_id = $1 and unblocked_at is not null", [a.id]);
  conf(`o desbloqueio libera a cobrança e fecha o bloqueio ("${d1.r}")`, d1.r === "med_desbloqueio" && md.liberada && Number(fechado.n) === 1);
  const filtro2 = await comoQuem(adm, "select count(*) n from public.gateway_charges_list(null, array['bloqueada_med'], null, 'emissao', null, null, false) where charge_id = $1", [a.id]);
  conf(`liberada, sai do filtro do Painel (${txt(filtro2)})`, Number(filtro2.rows?.[0]?.n) === 0);

  // ---- 4) A devolução efetivada: o split a conferir, e as duas decisões ----
  const b = await pegar("e5faba10-105a-4cf4-a314-ec89f2076c28");
  const retidoAntes = await retido(b.id);
  await aviso(b.conta, "BALANCE_VALUE_BLOCKED", { balanceData: { value: 51, date: "2026-12-15", type: "PIX_INFRACTION", paymentId: b.pay } });
  const refund = await aviso(b.conta, "PAYMENT_REFUNDED", { payment: { id: b.pay, externalReference: b.id, status: "REFUNDED", value: 51 } });
  const mb = await um("select status, med_split_check_since is not null aconferir from public.charges where id = $1", [b.id]);
  const retidoDepois = await retido(b.id);
  conf(`a devolução do MED: estornada, split "a conferir", a taxa NÃO vai "a cobrar" na hora ("${refund.r}", ${mb.status}, retido ${retidoAntes} → ${retidoDepois})`,
    mb.status === "estornada" && mb.aconferir && retidoAntes > 0 && retidoDepois === retidoAntes);
  conf(`o aviso "Devolução pelo MED efetivada" sai (${await contarAvisos("Devolução pelo MED efetivada")})`, (await contarAvisos("Devolução pelo MED efetivada")) > 0);
  const fila = await um("select count(*) n from public._charges_med_split_pending(50) where charge_id = $1", [b.id]);
  conf(`a cobrança entra na fila da rotina (${fila.n})`, Number(fila.n) === 1);
  await c.query("savepoint decide");
  const mant = (await um("select public._charge_med_split_decide($1, 'mantido') r", [b.id])).r;
  conf(`"mantido": a taxa fica retida (${mant}, retido ${await retido(b.id)})`, mant === "mantido" && (await retido(b.id)) === retidoAntes);
  const deNovo = (await um("select public._charge_med_split_decide($1, 'devolvido') r", [b.id])).r;
  conf(`decidida, não decide de novo (${deNovo})`, deNovo === "nada_a_conferir" && (await retido(b.id)) === retidoAntes);
  await c.query("rollback to savepoint decide");
  const dev = (await um("select public._charge_med_split_decide($1, 'devolvido') r", [b.id])).r;
  conf(`"devolvido": a taxa vai "a cobrar" (${dev}, retido ${await retido(b.id)})`, dev === "devolvido" && (await retido(b.id)) === 0);

  // ---- 5) A devolução SEM MED segue como hoje ----
  const sMed = await pegar("595f992c-b835-4a59-8857-c9fe3af1f91b");
  const rs = await retido(sMed.id);
  await aviso(sMed.conta, "PAYMENT_REFUNDED", { payment: { id: sMed.pay, externalReference: sMed.id, status: "REFUNDED" } });
  const ms = await um("select med_split_check_since is null semfila from public.charges where id = $1", [sMed.id]);
  conf(`sem MED, o estorno põe "a cobrar" na hora, como hoje (retido ${rs} → ${await retido(sMed.id)})`, ms.semfila && rs > 0 && (await retido(sMed.id)) === 0);

  // ---- 6) O bloqueio judicial, sem cobrança ----
  const antesJ = await contarAvisos("Asaas: saldo bloqueado na conta");
  const j = await aviso(a.conta, "BALANCE_VALUE_BLOCKED", { balanceData: { value: 300, date: "2026-12-15", description: "Bloqueio judicial.", type: "JUDICIAL", paymentId: null } });
  conf(`o bloqueio judicial sem cobrança avisa o Financeiro e o Admin ("${j.r}", ${antesJ} → ${await contarAvisos("Asaas: saldo bloqueado na conta")})`,
    j.r === "saldo_bloqueado" && (await contarAvisos("Asaas: saldo bloqueado na conta")) > antesJ);
  const gerenteJ = await um(
    `select count(*) n from public.notifications nt join public.user_clinic_roles r on r.user_id = nt.user_id and r.role = 'unit_manager'
       left join public.user_clinic_roles adm on adm.user_id = nt.user_id and adm.role in ('finance_franchisor')
      where nt.title = 'Asaas: saldo bloqueado na conta' and adm.user_id is null
        and not exists (select 1 from public.profiles p where p.id = nt.user_id and p.is_admin_master)`);
  conf(`no bloqueio sem cobrança, Gerente que não é Financeiro nem Admin não é avisado (${gerenteJ.n})`, Number(gerenteJ.n) === 0);

  // ---- 7) As 24 horas e as portas ----
  const c2 = await pegar("8b5de4f6-16d5-45f3-91bb-d637a785b60f");
  await c.query("update public.charges set med_split_check_since = now() - interval '25 hours' where id = $1", [c2.id]);
  const l1 = Number((await um("select public._charge_med_split_late($1) n", [c2.id])).n);
  const l2 = Number((await um("select public._charge_med_split_late($1) n", [c2.id])).n);
  conf(`24 horas sem resposta: o Financeiro é avisado uma vez (${l1}, depois ${l2})`, l1 > 0 && l2 === 0);
  const porta = await comoQuem(adm, "select public._charge_med_split_decide($1, 'mantido')", [b.id]);
  conf(`o usuário não decide o split pela porta interna (${String(porta.erro ?? "passou").slice(0, 60)})`, /permission denied/i.test(porta.erro ?? ""));
  const porta2 = await comoQuem(adm, "select public._gateway_balance_event(1)");
  conf(`o usuário não processa aviso de saldo (${String(porta2.erro ?? "passou").slice(0, 60)})`, /permission denied/i.test(porta2.erro ?? ""));
} catch (e) {
  falha.push("ERRO: " + e.message);
} finally {
  await c.query("rollback").catch(() => {});
  await c.end();
}
for (const x of ok) console.log("  ok  ", x);
for (const x of falha) console.log("  FALHA", x);
console.log(`\n${ok.length}/${ok.length + falha.length}${Q ? ` (quebrado: ${Q})` : ""}`);
process.exitCode = falha.length ? 1 : 0;
