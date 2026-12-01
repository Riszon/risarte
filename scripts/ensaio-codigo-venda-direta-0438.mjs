// ENSAIO DA 0438 (o código VD nasce ao lançar a venda direta) no banco de
// TREINO, numa transação DESFEITA (rollback).
// Uso: RISARTE_TREINO_POOLER=1 node scripts/ensaio-codigo-venda-direta-0438.mjs --confirmar [--quebrar=gatilho|antigas]
//
// PROVADO QUEBRANDO: `gatilho` = o código volta a nascer só no fechamento;
// `antigas` = as vendas sem código não ganham um. Os dois têm de reprovar.
import { readFileSync } from "node:fs";
import { connect } from "./test-db.mjs";

const ARQ = "supabase/migrations/0438_venda_direta_codigo_ao_lancar.sql";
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

try {
  await c.query("begin");
  let sql = readFileSync(ARQ, "utf8");
  const original = sql;
  if (QUEBRAR === "gatilho") sql = sql.replace("execute function public.assign_sale_code('VD');", "execute function public.assign_sale_code_on_close('VD', 'concluida');");
  if (QUEBRAR === "antigas") sql = sql.replace("update public.direct_sales set code = public.next_sale_code('VD') where id = r.id and code is null;", "null;");
  if (QUEBRAR && sql === original) throw new Error(`NÃO QUEBREI: trecho de "${QUEBRAR}" não achado`);

  const antes = await um("select count(*) filter (where code is null)::int sem, count(*)::int total, max(code) maior from public.direct_sales");
  await c.query(sql);
  await c.query("savepoint dup");
  try {
    await c.query(sql);
    await c.query("release savepoint dup");
    conf("a 0438 roda duas vezes sem erro", true);
  } catch (e) {
    await c.query("rollback to savepoint dup");
    conf(`a 0438 roda duas vezes sem erro (${e.message})`, false);
  }

  const depois = await um("select count(*) filter (where code is null)::int sem, count(distinct code)::int distintos, count(*)::int total from public.direct_sales");
  conf(`as ${antes.sem} vendas sem código ganham um (sobram ${depois.sem})`, depois.sem === 0);
  conf("nenhum código repetido", depois.distintos === depois.total);
  const canc = await um("select count(*) filter (where code is null)::int sem from public.direct_sales where cancelled");
  conf("as canceladas também têm código (o código identifica a venda)", canc.sem === 0);

  // Uma venda nova, ABERTA, já nasce com código.
  const unidade = await um("select id from public.clinics where name = 'Risarte Unidade Teste'");
  const cli = await um("select id, full_name from public.clients where clinic_id = $1 and anonymized_at is null order by created_at limit 1", [unidade.id]);
  const nova = await um(
    "insert into public.direct_sales (clinic_id, client_id, client_name, status) values ($1, $2, $3, 'aguardando_fechamento') returning code",
    [unidade.id, cli.id, cli.full_name]);
  conf(`a venda nova, aberta, nasce com código (${nova.code})`, /^VD-\d{5,}$/.test(nova.code ?? ""));
  const maiorNum = await um("select max(substring(code from 4)::bigint) m from public.direct_sales where code ~ '^VD-[0-9]+$' and code <> $1", [nova.code]);
  conf("o número segue a sequência (não repete nem volta)", Number(nova.code?.slice(3)) > Number(maiorNum.m));

  // Os outros códigos não mudam.
  const pt = await um("select tgname, pg_get_triggerdef(t.oid) d from pg_trigger t where tgname = 'plan_negotiations_assign_code'");
  conf("o plano de tratamento segue com o código no fechamento", (pt?.d ?? "").includes("assign_sale_code_on_close"));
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
