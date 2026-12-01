// ENSAIO DA 0428 (D5: desmarcar o termo da venda direta só pelo Gerente, com
// motivo) no banco de TREINO, numa transação DESFEITA (rollback).
// Uso: RISARTE_TREINO_POOLER=1 node scripts/ensaio-desmarcar-termo-0428.mjs --confirmar [--quebrar=trava|gerente]
//
// PROVADO QUEBRANDO: `trava` = a trava deixa de recusar o desmarcar por fora;
// `gerente` = a porta deixa qualquer um desmarcar. Os dois têm de reprovar.
import { readFileSync } from "node:fs";
import { connect } from "./test-db.mjs";

const ARQ = "supabase/migrations/0428_venda_direta_desmarcar_termo_so_gerente.sql";
const QUEBRAR = (process.argv.find((a) => a.startsWith("--quebrar=")) ?? "").split("=")[1] ?? null;
if (!process.argv.includes("--confirmar") && !process.env.CI) {
  console.log("Grava no TREINO numa transação desfeita. Rode com --confirmar.");
  process.exit(2);
}

const c = await connect();
const ok = [];
const falha = [];
const conf = (nome, valor) => (valor ? ok : falha).push(nome);
const um = async (sql, params = []) => (await c.query(sql, params)).rows[0];
async function tentar(sql, params = [], userId = null) {
  if (userId) {
    await c.query("reset role");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: "authenticated" })]);
    await c.query("set local role authenticated");
  }
  await c.query("savepoint t");
  try {
    const r = (await c.query(sql, params)).rows;
    await c.query("release savepoint t");
    return r ?? [];
  } catch (e) {
    await c.query("rollback to savepoint t");
    return `erro: ${e.message}`;
  } finally {
    if (userId) {
      await c.query("reset role");
      await c.query("select set_config('request.jwt.claims', '', true)");
    }
  }
}
const erro = (r, k) => typeof r === "string" && r.includes(k);
const passou = (r) => typeof r !== "string";

try {
  await c.query("begin");
  let sql = readFileSync(ARQ, "utf8");
  const original = sql;
  if (QUEBRAR === "trava") sql = sql.replace("    raise exception 'MANAGER_REQUIRED';\n  end if;\n  -- Desmarcar apaga", "    null;\n  end if;\n  -- Desmarcar apaga");
  if (QUEBRAR === "gerente") sql = sql.replace("          or public.has_role_in_clinic(v_sale.clinic_id, array['unit_manager']::public.user_role[])) then", "          or true) then");
  if (QUEBRAR && sql === original) throw new Error(`NÃO QUEBREI: trecho de "${QUEBRAR}" não achado`);
  await c.query(sql);
  conf("a 0428 roda duas vezes sem erro", passou(await tentar(sql)));

  const unidade = await um("select id from public.clinics where name = 'Risarte Unidade Teste'");
  const recep = await um("select id from public.profiles where email = 'recepcao@example.com'");
  const gerente = await um("select id from public.profiles where email = 'gerente@example.com'");
  const temGerente = await um("select 1 x from public.user_clinic_roles where user_id = $1 and clinic_id = $2 and role = 'unit_manager'", [gerente?.id, unidade.id]);
  if (!temGerente) throw new Error("NÃO MEDI: o Gerente de teste não é gerente da Unidade Teste");
  const cli = await um("select id, full_name from public.clients where clinic_id = $1 and anonymized_at is null order by created_at limit 1", [unidade.id]);
  // Uma venda aberta com o termo assinado pela ZapSign (sem usuário: a trava não se mete).
  const v = await um(
    `insert into public.direct_sales (clinic_id, client_id, client_name, subtotal_cents, final_cents, payment_method, installments, method_rule,
       contract_signed, contract_signed_at, contract_signed_source)
     values ($1, $2, $3, 30000, 30000, 'dinheiro', 1, 'asa4', true, now(), 'assinatura_digital') returning id`,
    [unidade.id, cli.id, cli.full_name]);

  const porFora = await tentar("select public.direct_sale_close_step($1, 'contract', false)", [v.id], recep.id);
  conf("a Recepção NÃO desmarca pelo passo de sempre (MANAGER_REQUIRED)", erro(porFora, "MANAGER_REQUIRED"));
  const gerentePorFora = await tentar("select public.direct_sale_close_step($1, 'contract', false)", [v.id], gerente.id);
  conf("nem o Gerente desmarca por fora da porta (sem motivo)", erro(gerentePorFora, "MANAGER_REQUIRED"));
  const recepPorta = await tentar("select public.direct_sale_unmark_term($1, 'cliente desistiu')", [v.id], recep.id);
  conf("a Recepção não usa a porta do Gerente", erro(recepPorta, "MANAGER_REQUIRED"));
  const semMotivo = await tentar("select public.direct_sale_unmark_term($1, ' ok ')", [v.id], gerente.id);
  conf("sem motivo (menos de 5 letras) é recusado", erro(semMotivo, "REASON_REQUIRED"));
  const certo = await tentar("select public.direct_sale_unmark_term($1, 'termo assinado pela pessoa errada')", [v.id], gerente.id);
  const depois = await um("select contract_signed, contract_signed_source from public.direct_sales where id = $1", [v.id]);
  conf("o Gerente desmarca pela porta, com motivo", passou(certo) && depois.contract_signed === false && depois.contract_signed_source === null);
  const aud = await um("select details->>'motivo' m from public.audit_logs where entity_type = 'direct_sale_term_unmarked' and entity_id = $1 order by created_at desc limit 1", [v.id]);
  conf("o motivo fica na Auditoria", aud?.m === "termo assinado pela pessoa errada");
  const deNovo = await tentar("select public.direct_sale_unmark_term($1, 'outra vez sem termo')", [v.id], gerente.id);
  conf("desmarcar o que não está assinado é recusado", erro(deNovo, "NOT_SIGNED"));

  // A liberação vale só para a venda da porta, e só dentro dela.
  const solto = await um("select coalesce(current_setting('risarte.desmarcar_termo', true), '') s");
  conf("a liberação não fica solta depois da porta", solto.s === "");

  // Sem usuário (rotinas), nada muda.
  await c.query("update public.direct_sales set contract_signed = true, contract_signed_source = 'papel', contract_paper_path = 'x/y.jpg' where id = $1", [v.id]);
  const rotina = await tentar("update public.direct_sales set contract_signed = false where id = $1", [v.id]);
  conf("sem usuário (rotinas) o desmarcar segue livre", passou(rotina));

  await c.query("savepoint anon");
  await c.query("set local role anon");
  const anon = await c.query("select public.direct_sale_unmark_term($1, 'motivo qualquer')", [v.id]).then(() => "passou", (e) => e.message);
  await c.query("rollback to savepoint anon");
  await c.query("reset role");
  conf("sem login a porta recusa", /permission denied/i.test(anon));
} catch (e) {
  falha.push(`ERRO NO ENSAIO: ${e.message}`);
} finally {
  await c.query("rollback").catch(() => null);
  await c.end();
}

for (const n of ok) console.log("OK   ", n);
for (const n of falha) console.log("FALHA", n);
console.log(`\n${ok.length}/${ok.length + falha.length} conferências${QUEBRAR ? ` (quebrado: ${QUEBRAR})` : ""}. Transação desfeita.`);
if (ok.length + falha.length === 0) process.exit(1);
process.exit(falha.length > 0 ? 1 : 0);
