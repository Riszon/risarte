// ENSAIO DA 0448 ("Membro do PPR+ desde") NO TREINO, numa transação DESFEITA (rollback).
// Confere: a 0448 roda duas vezes; só Gerente e Admin Master marcam; motivo e data
// (não futura, não depois da ativação); a adesão trazida fica com a 1ª mensalidade
// "paga fora" e ativa só com o contrato; não nasce a 1ª mensalidade na assinatura
// (e a adesão comum continua nascendo); fica fora da meta "Adesões ao PPR+" e a
// correção depois tira da meta; mudar a data e desmarcar só o Admin Master; a
// guarda recusa gravar os campos pela API; cancelada é recusada; o anônimo não entra.
// Provado quebrando: `--quebrar=sem` roda sem a 0448 (desfaz antes).
// Uso: RISARTE_TREINO_POOLER=1 node scripts/ppr-ensaio-0448-membro-desde.mjs --confirmar [--quebrar=sem]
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
const ARQ = "supabase/migrations/0448_ppr_membro_desde.sql";
const CLINICA = "73bea6c1-eaad-4e7f-adf5-6f2f8642d8dc"; // Risarte Unidade Teste
const PLANO = "fbb549f7-8a11-4185-b6c3-5fb20ec49a00"; // Plano Standard
const c = await connect();
const ok = [];
const falha = [];
const conf = (nome, v) => (v ? ok : falha).push(nome);
const um = async (s, p = []) => (await c.query(s, p)).rows[0];

/** Roda como a pessoa (ou o anônimo). `fica` = o efeito permanece na transação. */
async function como(quem, sql, params = [], fica = false) {
  await c.query("savepoint t");
  try {
    const claims = quem === "anon" ? { role: "anon" } : { sub: quem, role: "authenticated" };
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await c.query(`set local role ${quem === "anon" ? "anon" : "authenticated"}`);
    const r = await c.query(sql, params);
    await c.query("reset role");
    await c.query(fica ? "release savepoint t" : "rollback to savepoint t");
    return { rows: r.rows };
  } catch (e) {
    await c.query("reset role").catch(() => {});
    await c.query("rollback to savepoint t");
    return { erro: e.message };
  }
}
const marcar = (quem, id, data, motivo, fica = true) =>
  como(quem, "select public.ppr_membership_mark_brought($1, $2::date, $3)", [id, data, motivo], fica);
const erro = (r) => String(r.erro ?? "passou").slice(0, 60);
const hojeBr = async () => (await um("select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD') d")).d;
const meta = async () => Number((await um(
  `select coalesce(sum(value), 0) n from public._goal_measure_raw('ppr_adhesions', '{}'::jsonb, array[$1::uuid], (now() at time zone 'America/Sao_Paulo')::date, (now() at time zone 'America/Sao_Paulo')::date + 1) as t(clinic_id, user_id, day, value, extra)`,
  [CLINICA])).n);

try {
  await c.query("begin");
  if (Q === "sem") {
    await c.query(readFileSync("docs/ppr/desfazer-0448.sql", "utf8"));
    console.log("   (QUEBRADO de propósito: sem a 0448)");
  } else {
    const r1 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf(`a 0448 roda (${JSON.stringify(r1)})`,
      Number(r1.colunas) === 4 && r1.regra && r1.guarda && r1.funcao && r1.meta && r1.primeira_mensalidade);
    const r2 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf("a 0448 roda duas vezes sem erro", Number(r2.colunas) === 4 && r2.meta && r2.primeira_mensalidade);
  }
  const adm = (await um("select id from public.profiles where is_admin_master and is_active limit 1")).id;
  const ger = (await um(`select r.user_id id from public.user_clinic_roles r join public.profiles p on p.id = r.user_id
     where r.clinic_id = $1 and r.role = 'unit_manager' and not p.is_admin_master limit 1`, [CLINICA])).id;
  const rec = (await um(`select r.user_id id from public.user_clinic_roles r join public.profiles p on p.id = r.user_id
     where r.clinic_id = $1 and r.role = 'receptionist' and not p.is_admin_master
       and not exists (select 1 from public.user_clinic_roles x where x.user_id = r.user_id and x.clinic_id = $1 and x.role = 'unit_manager') limit 1`, [CLINICA])).id;
  if (!adm || !ger || !rec) throw new Error("NÃO MEDI: faltam Admin Master, Gerente ou Recepção no treino.");
  const hoje = await hojeBr();

  // A unidade "ligada" para as mensalidades (só nesta transação).
  await c.query(`insert into public.gateway_auto_charge_units (clinic_id, enabled, fees_enabled_from)
                 values ($1, true, (now() at time zone 'America/Sao_Paulo')::date - 1)
                 on conflict (clinic_id) do update set fees_enabled_from = excluded.fees_enabled_from`, [CLINICA]);
  const clientes = (await c.query(
    `select cl.id from public.clients cl where cl.clinic_id = $1
       and not exists (select 1 from public.ppr_memberships m where m.holder_client_id = cl.id)
     order by cl.created_at limit 6`, [CLINICA])).rows.map((r) => r.id);
  if (clientes.length < 6) throw new Error(`NÃO MEDI: só ${clientes.length} clientes livres na unidade de teste.`);
  const nova = async (cli, extra = "") => (await um(
    `insert into public.ppr_memberships (clinic_id, plan_id, holder_client_id, status, monthly_cents, payment_method, billing_day, sale_origin, sold_by, created_by${extra ? ", " + extra.split("=")[0] : ""})
     values ($1, $2, $3, 'aguardando_ativacao', 9990, 'boleto', 10, 'venda_direta', $4, $4${extra ? ", " + extra.split("=")[1] : ""}) returning id`,
    [CLINICA, PLANO, cli, ger])).id;
  const assinar = (id) => c.query(
    `update public.ppr_memberships set contract_signed = true, contract_signed_at = now(),
       status = case when first_payment_confirmed then 'ativo' else status end,
       activated_at = case when first_payment_confirmed then now() else activated_at end where id = $1`, [id]);
  const cobrancas = async (id) => Number((await um("select count(*) n from public.ppr_charges where membership_id = $1 and status <> 'cancelada'", [id])).n);
  const linha = (id) => um("select status, to_char(member_since, 'YYYY-MM-DD') member_since, brought_reason, brought_by, first_payment_confirmed fp, activated_at from public.ppr_memberships where id = $1", [id]);

  // ---- 1) Quem pode marcar, motivo e data ----
  const A = await nova(clientes[0]);
  conf(`a Recepção não marca (${erro(await marcar(rec, A, "2025-03-10", "assinatura do Asaas"))})`,
    /NOT_ALLOWED/.test(erro(await marcar(rec, A, "2025-03-10", "assinatura do Asaas"))));
  conf(`sem motivo é recusado (${erro(await marcar(ger, A, "2025-03-10", "  "))})`, /REASON_REQUIRED/.test(erro(await marcar(ger, A, "2025-03-10", "  "))));
  conf(`data futura é recusada (${erro(await marcar(ger, A, "2099-01-01", "x"))})`, /FUTURE_DATE/.test(erro(await marcar(ger, A, "2099-01-01", "x"))));
  conf(`o anônimo não entra (${erro(await marcar("anon", A, "2025-03-10", "x"))})`, /permission denied/i.test(erro(await marcar("anon", A, "2025-03-10", "x"))));
  const mA = await marcar(ger, A, "2025-03-10", "assinatura do Asaas desde 2025");
  const lA = await linha(A);
  conf(`o Gerente marca: membro desde 10/03/2025, 1ª mensalidade paga fora, ainda aguardando o contrato (${erro(mA)}; ${lA.status}, fp=${lA.fp})`,
    !mA.erro && lA.member_since === "2025-03-10" && lA.fp === true && lA.status === "aguardando_ativacao");
  conf("quem marcou fica registrado", lA.brought_by === ger && lA.brought_reason === "assinatura do Asaas desde 2025");

  // ---- 2) A guarda ----
  const g1 = await como(ger, "update public.ppr_memberships set member_since = '2020-01-01' where id = $1", [A]);
  conf(`a API não grava "membro desde" direto (${erro(g1)})`, /BROUGHT_ONLY_BY_FUNCTION/.test(erro(g1)));
  const g2 = await como(ger, `insert into public.ppr_memberships (clinic_id, plan_id, holder_client_id, member_since) values ($1, $2, $3, '2020-01-01')`, [CLINICA, PLANO, clientes[5]]);
  conf(`a API não cria adesão já com "membro desde" (${erro(g2)})`, /BROUGHT_ONLY_BY_FUNCTION/.test(erro(g2)));

  // ---- 3) A 1ª mensalidade e a ativação ----
  await assinar(A);
  const lA2 = await linha(A);
  conf(`a trazida ativa só com o contrato (${lA2.status})`, lA2.status === "ativo");
  conf(`a trazida não gera a 1ª mensalidade na assinatura (${await cobrancas(A)})`, (await cobrancas(A)) === 0);
  const B = await nova(clientes[1]);
  await assinar(B);
  conf(`a adesão comum continua gerando a 1ª mensalidade (${await cobrancas(B)})`, (await cobrancas(B)) === 1);
  // Mesmo se a marca "paga fora" for tirada (à mão, pelo servidor), a trazida não gera.
  const D = await nova(clientes[2]);
  await marcar(ger, D, "2024-06-01", "veio da planilha");
  await c.query("update public.ppr_memberships set first_payment_confirmed = false where id = $1", [D]);
  await assinar(D);
  conf(`a regra nova do gatilho: trazida sem a marca de pago também não gera (${await cobrancas(D)})`, (await cobrancas(D)) === 0);
  // Contrato já assinado antes de marcar: marcar ativa na hora.
  const E = await nova(clientes[3]);
  await c.query("update public.ppr_memberships set contract_signed = true, contract_signed_at = now() where id = $1", [E]);
  const mE = await marcar(ger, E, "2025-01-15", "assinatura do Asaas");
  const lE = await linha(E);
  const evE = Number((await um("select count(*) n from public.ppr_events where membership_id = $1 and event_type = 'ativacao'", [E])).n);
  conf(`com o contrato já assinado, marcar ativa na hora (${erro(mE)}; ${lE.status}, ${evE} evento de ativação)`, !mE.erro && lE.status === "ativo" && evE === 1);

  // ---- 4) A meta ----
  const C = await nova(clientes[4]);
  await c.query("update public.ppr_memberships set first_payment_confirmed = true where id = $1", [C]);
  await assinar(C);
  const m0 = await meta();
  // A, D e E (trazidas) ficam fora; B e C (comuns) contam.
  const comuns = Number((await um(
    `select count(*) n from public.ppr_memberships where clinic_id = $1 and transferred_from_id is null and member_since is null
       and (activated_at at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date`, [CLINICA])).n);
  const trazidasHoje = Number((await um(`select count(*) n from public.ppr_memberships where id = any($1::uuid[]) and status = 'ativo' and member_since is not null`, [[A, D, E]])).n);
  conf(`a meta "Adesões ao PPR+" não conta as trazidas (meta ${m0}, comuns ativadas hoje ${comuns}, trazidas ativadas hoje ${trazidasHoje})`, m0 === comuns && comuns >= 1 && trazidasHoje === 2);

  // ---- 5) A correção depois ----
  const fora = await marcar(ger, C, hoje, "cadastrado antes do recurso");
  conf(`o Gerente marca "já era membro" numa adesão ativa (${erro(fora)})`, !fora.erro);
  const m1 = await meta();
  conf(`a correção tira a adesão da meta (${m0} → ${m1})`, m1 === m0 - 1);
  await c.query("update public.ppr_memberships set activated_at = now() - interval '10 days' where id = $1", [E]);
  const futuraAtiv = await marcar(adm, E, await um("select to_char((now() at time zone 'America/Sao_Paulo')::date - 5, 'YYYY-MM-DD') d").then((r) => r.d), "x");
  conf(`data depois da ativação é recusada (${erro(futuraAtiv)})`, /AFTER_ACTIVATION/.test(erro(futuraAtiv)));
  const mudaG = await marcar(ger, C, "2024-01-01", "corrigindo");
  conf(`o Gerente não muda a data (${erro(mudaG)})`, /ONLY_ADMIN_MASTER/.test(erro(mudaG)));
  const tiraG = await marcar(ger, C, null, "engano");
  conf(`o Gerente não desmarca (${erro(tiraG)})`, /ONLY_ADMIN_MASTER/.test(erro(tiraG)));
  const mudaA = await marcar(adm, C, "2024-01-01", "corrigindo a data");
  const lC = await linha(C);
  conf(`o Admin Master muda a data (${erro(mudaA)}; ${lC.member_since})`, !mudaA.erro && lC.member_since === "2024-01-01");
  conf(`mudar a data mantém quem trouxe e o motivo original (${lC.brought_reason})`, lC.brought_by === ger && lC.brought_reason === "cadastrado antes do recurso");
  const tiraA = await marcar(adm, C, null, "engano");
  const m2 = await meta();
  conf(`o Admin Master desmarca e a adesão volta à meta (${erro(tiraA)}; ${m1} → ${m2})`, !tiraA.erro && m2 === m0);
  const ev = Number((await um("select count(*) n from public.ppr_events where membership_id = $1 and event_type = 'membro_desde'", [C])).n);
  conf(`o histórico da adesão registra cada mudança (${ev})`, ev === 3);
  const aud = Number((await um("select count(*) n from public.audit_changes where table_name = 'ppr_memberships' and row_id::text = $1::text and changes::text like '%member_since%'", [C])).n);
  conf(`a auditoria de alterações guarda o de/para (${aud})`, aud > 0);
  const nada = await marcar(adm, C, null, "de novo");
  conf(`desmarcar o que não está marcado é recusado (${erro(nada)})`, /NOT_BROUGHT/.test(erro(nada)));

  // ---- 6) Cancelada ----
  await c.query("update public.ppr_memberships set status = 'cancelado', cancelled_at = now() where id = $1", [B]);
  const canc = await marcar(adm, B, "2025-01-01", "x");
  conf(`adesão cancelada é recusada (${erro(canc)})`, /MEMBERSHIP_CANCELLED/.test(erro(canc)));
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
