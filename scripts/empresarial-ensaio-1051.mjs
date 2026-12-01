// Ensaio da 1051 (novas adesões, texto do contrato e o atraso da cobrança à
// parte) — NO TREINO, numa transação DESFEITA. Nada fica gravado.
// Uso: node scripts/empresarial-ensaio-1051.mjs
//      QUEBRA=empresa | QUEBRA=libera | QUEBRA=assinada  provam que reprova.
import { readFileSync } from "node:fs";
import { connect } from "./test-db.mjs";

const db = await connect();
let ok = 0;
let falhas = 0;
const confere = (nome, cond, extra = "") => {
  if (cond) {
    ok++;
    console.log(`  ✔ ${nome}`);
  } else {
    falhas++;
    console.log(`  ✘ ${nome} ${extra ?? ""}`);
  }
};
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
async function erroDe(sql, p = []) {
  await db.query("savepoint s");
  try {
    await db.query(sql, p);
    await db.query("release savepoint s");
    return null;
  } catch (e) {
    await db.query("rollback to savepoint s");
    return e.message;
  }
}

await db.query("begin");
try {
  await db.query("select set_config('request.jwt.claims', '', true)");
  let sql = readFileSync("supabase/migrations/1051_novas_adesoes_e_revisao_do_contrato.sql", "utf8").replace(/\r\n/g, "\n");
  const quebrar = (de, para) => {
    const antes = sql;
    sql = sql.split(de).join(para);
    if (sql === antes) throw new Error("NÃO MEDI: a quebra não achou o trecho");
  };
  // A cobrança à parte volta a suspender a empresa.
  if (process.env.QUEBRA === "empresa")
    quebrar("    where b.status = 'OVERDUE'\n      and b.employee_id is null\n", "    where b.status = 'OVERDUE'\n");
  // Os dependentes nunca são liberados.
  if (process.env.QUEBRA === "libera")
    quebrar("     set dependents_suspended_at = null\n   where e.dependents_suspended_at is not null", "     set dependents_suspended_at = null\n   where false and e.dependents_suspended_at is not null");
  // A proposta assinada também muda.
  if (process.env.QUEBRA === "assinada") quebrar("   and l.contract_signed_at is null\n   and q.includes_dependents is true\n   and q.implantation_includes_dependents is distinct from true;", "   and q.includes_dependents is true\n   and q.implantation_includes_dependents is distinct from true;");

  // ---- cenário ANTES de rodar de novo: uma proposta assinada "só titulares"
  const [assinada] = await q(
    `select q.lead_id from empresarial.lead_qualification q
       join empresarial.commercial_leads l on l.id = q.lead_id
      where l.contract_signed_at is not null limit 1`
  );
  if (assinada) {
    // A trava da 1041 não deixa editar proposta assinada: o cenário é montado
    // com o gatilho desligado, dentro da transação desfeita.
    await db.query("alter table empresarial.lead_qualification disable trigger lead_qualification_proposta_travada");
    await db.query(
      "update empresarial.lead_qualification set includes_dependents = true, implantation_includes_dependents = false where lead_id = $1",
      [assinada.lead_id]
    );
    await db.query("alter table empresarial.lead_qualification enable trigger lead_qualification_proposta_travada");
  }
  const [aberta] = await q(
    `select q.lead_id from empresarial.lead_qualification q
       join empresarial.commercial_leads l on l.id = q.lead_id
      where l.contract_signed_at is null limit 1`
  );
  if (aberta) {
    await db.query(
      "update empresarial.lead_qualification set includes_dependents = true, implantation_includes_dependents = false where lead_id = $1",
      [aberta.lead_id]
    );
  }

  const rerun = await erroDe(sql);
  confere("a 1051 roda de novo sem erro (idempotente)", rerun === null, rerun);

  // ---- 1. a implantação com dependentes
  if (!aberta) throw new Error("NÃO MEDI: o treino não tem proposta aberta");
  const [a] = await q("select implantation_includes_dependents v from empresarial.lead_qualification where lead_id = $1", [aberta.lead_id]);
  confere("proposta aberta com dependentes passa a cobrar a implantação deles", a.v === true);
  if (assinada) {
    const [s] = await q("select implantation_includes_dependents v from empresarial.lead_qualification where lead_id = $1", [assinada.lead_id]);
    confere("proposta ASSINADA continua 'só titulares' (N3)", s.v === false);
  } else {
    console.log("  ⚠️ NÃO MEDI: o treino não tem proposta assinada");
  }

  // ---- 2. o modelo da rede
  const [m] = await q("select title, sections from empresarial.contract_templates where lead_id is null");
  const texto = JSON.stringify(m.sections);
  confere("o modelo da rede tem 16 cláusulas", m.sections.length === 16, String(m.sections.length));
  confere("o modelo cita os três campos novos", ["{{valores}}", "{{base_de_cobranca}}", "{{carencia_do_programa}}"].every((c) => texto.includes(c)));
  confere("a cláusula quarta diz que a nova adesão paga primeiro a implantação", texto.includes("paga primeiro a taxa de implantação"));
  confere("o atraso da cobrança à parte atinge só os dependentes dela", texto.includes("somente os dependentes a que ela se refere"));
  confere("o título novo entrou", m.title.includes("ADESÃO AO PROGRAMA RISARTE EMPRESARIAL"));
  const [p] = await q("select sections from empresarial.proposal_templates where lead_id is null");
  confere("a proposta da rede não promete mais 'desconto em todo o tratamento'", !JSON.stringify(p.sections).includes("desconto em todo o tratamento"));

  // ---- 3. o atraso da cobrança à parte
  const [e] = await q(
    `select e.id, e.company_id from empresarial.employees e
       join empresarial.companies c on c.id = e.company_id
      where c.status = 'ACTIVE' and e.status = 'ACTIVE'
        and not exists (select 1 from empresarial.adhesion_billing b where b.company_id = c.id and b.status in ('OVERDUE','PENDING'))
      limit 1`
  );
  if (!e) throw new Error("NÃO MEDI: o treino não tem empresa ativa sem cobrança em aberto");
  const [b1] = await q(
    `insert into empresarial.adhesion_billing
       (company_id, billing_type, total_amount_cents, due_date, status, employee_id, payer_name, payer_document, reference_month, description)
     values ($1, 'MONTHLY', 5000, current_date - 20, 'PENDING', $2, 'Pagador de Ensaio', '52998224725', date_trunc('month', current_date - 20)::date, 'ensaio 1051')
     returning id`,
    [e.company_id, e.id]
  );
  await db.query("select empresarial.mark_overdue_and_suspend(5)");
  let [c] = await q("select status from empresarial.companies where id = $1", [e.company_id]);
  let [t] = await q("select dependents_suspended_at s from empresarial.employees where id = $1", [e.id]);
  confere("cobrança à parte em atraso NÃO suspende a empresa", c.status === "ACTIVE", c.status);
  confere("cobrança à parte em atraso suspende os dependentes do titular", t.s != null);
  const [outros] = await q(
    "select count(*)::int n from empresarial.employees where company_id = $1 and id <> $2 and dependents_suspended_at is not null",
    [e.company_id, e.id]
  );
  confere("os outros titulares da empresa não são atingidos", outros.n === 0);

  // paga a cobrança à parte → libera
  await db.query("update empresarial.adhesion_billing set status = 'CANCELLED' where id = $1", [b1.id]);
  await db.query("select empresarial.refresh_company_suspension($1)", [e.company_id]);
  [t] = await q("select dependents_suspended_at s from empresarial.employees where id = $1", [e.id]);
  confere("sem cobrança à parte em atraso, os dependentes voltam", t.s == null);

  // a cobrança DA EMPRESA continua suspendendo a empresa
  await db.query(
    `insert into empresarial.adhesion_billing
       (company_id, billing_type, total_amount_cents, due_date, status, reference_month, description)
     values ($1, 'IMPLANTATION', 9000, current_date - 20, 'PENDING', null, 'ensaio 1051 empresa')`,
    [e.company_id]
  );
  await db.query("select empresarial.mark_overdue_and_suspend(5)");
  [c] = await q("select status from empresarial.companies where id = $1", [e.company_id]);
  confere("cobrança DA EMPRESA em atraso continua suspendendo a empresa", c.status === "SUSPENDED", c.status);

  const [r] = await q(
    `select pg_get_functiondef(p.oid) like '%employee_id is null%' v from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'empresarial' and p.proname = 'reverse_billing'`
  );
  confere("o estorno (reverse_billing) ganhou o mesmo filtro", r.v === true);

  const [anon] = await q(
    "select has_function_privilege('anon', 'empresarial._sync_dependents_suspension(uuid, int)', 'execute') a, has_function_privilege('authenticated', 'empresarial._sync_dependents_suspension(uuid, int)', 'execute') b"
  );
  confere("a função interna não responde a anônimo nem a logado", anon.a === false && anon.b === false);
} finally {
  await db.query("rollback");
  await db.end();
}
console.log(`\n${ok} certo(s), ${falhas} falha(s). Transação desfeita.`);
process.exit(falhas ? 1 : 0);
