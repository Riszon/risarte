// Ensaio da 1052 (os CNPJs que pagam já no fechamento) — NO TREINO, numa
// transação DESFEITA. Nada fica gravado.
// Uso: RISARTE_TREINO_POOLER=1 node scripts/empresarial-ensaio-1052.mjs
//      QUEBRA=selo | QUEBRA=dobro | QUEBRA=trava  provam que reprova.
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
const como = (id) =>
  db.query("select set_config('request.jwt.claims', $1, true)", [
    id ? JSON.stringify({ sub: id, role: "authenticated" }) : "",
  ]);

// CNPJs sorteados: o treino pode ter empresa com qualquer número "de exemplo".
const sorteia = () => "9" + String(Math.floor(Math.random() * 1e13)).padStart(13, "0");
const PRINCIPAL = sorteia();
const A = sorteia();
const B = sorteia();
const HOLDING = sorteia();
const OPERADORA = sorteia();
const SIMPLES = sorteia();

await db.query("begin");
try {
  await como(null);
  let sql = readFileSync("supabase/migrations/1052_cnpjs_que_pagam_no_fechamento.sql", "utf8").replace(/\r\n/g, "\n");
  const quebrar = (de, para) => {
    const antes = sql;
    sql = sql.split(de).join(para);
    if (sql === antes) throw new Error("NÃO MEDI: a quebra não achou o trecho");
  };
  // O selo marca com UM CNPJ pago (contra a D2).
  if (process.env.QUEBRA === "selo") quebrar("  if v.pagas = v.partes then", "  if v.pagas > 0 then");
  // Lançar duas vezes cria cobrança em dobro.
  if (process.env.QUEBRA === "dobro")
    quebrar(
      "       where b.id = v_p.billing_id and b.status <> 'CANCELLED';\n      if v_id is not null then",
      "       where b.id = v_p.billing_id and b.status <> 'CANCELLED';\n      if false then"
    );
  // (a trava do banco por lead e documento segura sozinha: a quebra tira as duas)
  if (process.env.QUEBRA === "dobro")
    quebrar(
      "create unique index if not exists adhesion_billing_implantacao_do_lead_por_doc",
      "create index if not exists adhesion_billing_implantacao_do_lead_por_doc"
    );
  // A lista não trava com a proposta assinada.
  if (process.env.QUEBRA === "trava")
    quebrar(
      "create trigger lead_documents_proposta_travada\n  before insert or update or delete on empresarial.lead_documents\n  for each row execute function empresarial.guard_lead_proposal();",
      ""
    );
  await db.query(sql);
  await db.query(sql); // idempotente: roda duas vezes
  confere("a 1052 roda duas vezes", true);

  const [{ id: admin }] = await q(
    "select id from public.profiles where is_admin_master and coalesce(is_active, true) limit 1"
  );
  if (!admin) throw new Error("NÃO MEDI: sem Admin Master no treino");

  // ---- cenário: lead de conjunto de CNPJs, 10 titulares e 4 dependentes
  const [{ id: lead }] = await q(
    "insert into empresarial.commercial_leads (company_name, cnpj, stage) values ('ENSAIO 1052 Grupo', $1, 'FOLLOW_UP') returning id",
    [PRINCIPAL]
  );
  await q(
    `insert into empresarial.lead_qualification (lead_id, billing_model, employee_count, includes_dependents, dependents_estimate, legal_name)
     values ($1, 'por_cnpj', 10, true, 4, 'ENSAIO 1052 Matriz Ltda')`,
    [lead]
  );
  const lista = (l) => JSON.stringify(l);
  const doisCnpjs = [
    { doc_number: A, nickname: "Filial A", holders: 3, dependents: 1 },
    { doc_number: B, nickname: "Filial B", holders: 2, dependents: 0 },
  ];
  const SALVAR = "select empresarial.save_lead_documents($1, $2::jsonb)";
  const PAGAR = "select empresarial.set_lead_document_payment($1, $2, $3, current_date, $4) as selou";

  // ---- sem login, recusa
  confere("sem login a lista recusa", /NOT_ALLOWED/.test((await erroDe(SALVAR, [lead, lista(doisCnpjs)])) ?? ""));
  confere("sem login o pagamento recusa", /NOT_ALLOWED/.test((await erroDe(PAGAR, [lead, null, 100, "PIX"])) ?? ""));

  await como(admin);
  // ---- a lista
  confere(
    "sem lista, o lead não tem partes",
    (await q("select * from empresarial.lead_paying_parts($1)", [lead])).length === 0
  );
  const recusa = async (l, qual = lead) => (await erroDe(SALVAR, [qual, lista(l)])) ?? "";
  confere("CNPJ repetido recusa", /DOC_DUPLICATED/.test(await recusa([doisCnpjs[0], doisCnpjs[0]])));
  confere("o CNPJ do lead não entra na lista", /DOC_IS_PRIMARY/.test(await recusa([{ ...doisCnpjs[0], doc_number: PRINCIPAL }])));
  confere("sem nome recusa", /DOC_NAME_REQUIRED/.test(await recusa([{ ...doisCnpjs[0], nickname: " " }])));
  confere("sem titular recusa", /DOC_HOLDERS_REQUIRED/.test(await recusa([{ ...doisCnpjs[0], holders: 0 }])));
  confere("CNPJ curto recusa", /DOC_INVALID/.test(await recusa([{ ...doisCnpjs[0], doc_number: "123" }])));
  confere("titulares acima da proposta recusa", /DOCS_ABOVE_HOLDERS/.test(await recusa([{ ...doisCnpjs[0], holders: 11 }])));
  confere("dependentes acima da proposta recusa", /DOCS_ABOVE_DEPENDENTS/.test(await recusa([{ ...doisCnpjs[0], dependents: 5 }])));
  confere("a lista grava", (await recusa(doisCnpjs)) === "");

  let partes = await q("select * from empresarial.lead_paying_parts($1)", [lead]);
  const p0 = partes.find((p) => p.is_primary);
  confere("três partes, a principal primeiro", partes.length === 3 && partes[0].is_primary, JSON.stringify(partes));
  confere(
    "a principal fica com o que sobra (5 titulares, 3 dependentes)",
    p0?.holders === 5 && p0?.dependents === 3 && p0?.pays === true,
    JSON.stringify(p0)
  );
  confere("a principal leva a razão social", p0?.nickname === "ENSAIO 1052 Matriz Ltda");
  const docA = partes.find((p) => p.doc_number === A).lead_document_id;
  const docB = partes.find((p) => p.doc_number === B).lead_document_id;

  // ---- os pagamentos e o selo (D2)
  const selo = async (l = lead) =>
    (
      await q(
        "select implantation_paid_at, implantation_paid_cents, implantation_payment_method, stage from empresarial.commercial_leads where id = $1",
        [l]
      )
    )[0];
  const paga = (doc, valor, forma = "PIX", l = lead) => q(PAGAR, [l, doc, valor, forma]);
  confere("valor zero recusa", /VALUE_REQUIRED/.test((await erroDe(PAGAR, [lead, null, 0, "PIX"])) ?? ""));
  confere(
    "data futura recusa",
    /PAID_ON_INVALID/.test(
      (await erroDe("select empresarial.set_lead_document_payment($1, null, 100, current_date + 2, 'PIX')", [lead])) ?? ""
    )
  );
  confere(
    "CNPJ que não é do lead recusa",
    /PART_NOT_FOUND/.test(
      (await erroDe("select empresarial.set_lead_document_payment($1, gen_random_uuid(), 100, current_date, 'PIX')", [lead])) ?? ""
    )
  );
  confere("1º CNPJ pago não sela", (await paga(null, 50000))[0].selou === false && (await selo()).implantation_paid_at === null);
  confere("2º CNPJ pago não sela", (await paga(docA, 30000))[0].selou === false && (await selo()).implantation_paid_at === null);
  confere("o último CNPJ pago sela", (await paga(docB, 20000))[0].selou === true);
  let s = await selo();
  confere(
    "o selo é a soma (R$ 1.000,00) e a forma única",
    Number(s.implantation_paid_cents) === 100000 && s.implantation_payment_method === "PIX",
    JSON.stringify(s)
  );
  await paga(docB, 20000, "BOLETO");
  s = await selo();
  confere(
    "formas diferentes: o selo fica sem forma",
    s.implantation_paid_at !== null && s.implantation_payment_method === null,
    JSON.stringify(s)
  );
  await q("select empresarial.clear_lead_document_payment($1, $2)", [lead, docB]);
  confere("desfazer um pagamento desfaz o selo", (await selo()).implantation_paid_at === null);
  confere("CNPJ com pagamento não sai da lista", /DOC_HAS_PAYMENT/.test(await recusa([doisCnpjs[1]])));
  await paga(docB, 20000);

  // ---- a trava da proposta assinada
  await q("update empresarial.commercial_leads set contract_signed_at = now() where id = $1", [lead]);
  s = await selo();
  confere("com os dois selos o lead fecha (ganho)", s.stage === "CLOSED_WON", s.stage);
  confere("assinada: salvar a MESMA lista passa", (await recusa(doisCnpjs)) === "");
  const mudada = await recusa([{ ...doisCnpjs[0], holders: 4 }, doisCnpjs[1]]);
  confere("assinada: mudar a lista recusa", /PROPOSAL_LOCKED/.test(mudada), mudada);

  // ---- criar a empresa e lançar
  confere(
    "antes da empresa, lançar recusa",
    /NO_COMPANY/.test((await erroDe("select empresarial.post_lead_implantation($1)", [lead])) ?? "")
  );
  confere(
    "nenhum CNPJ da lista em uso",
    (await q("select empresarial.lead_documents_in_use($1) as u", [lead]))[0].u.length === 0
  );
  await como(null);
  const [{ id: empresa }] = await q(
    "insert into empresarial.companies (cnpj, legal_name, billing_model, status, origin_lead_id, contracted_holders) values ($1, 'ENSAIO 1052 Matriz Ltda', 'por_cnpj', 'ACTIVE', $2, 10) returning id",
    [PRINCIPAL, lead]
  );
  await q("update empresarial.commercial_leads set company_id = $2 where id = $1", [lead, empresa]);
  await como(admin);
  const erroDoLancamento = await erroDe("select empresarial.post_lead_implantation($1)", [lead]);
  confere("lançar nas cobranças passa", erroDoLancamento === null, erroDoLancamento);
  const docs = await q(
    "select doc_number, is_primary, nickname, contracted_holders, contracted_dependents from empresarial.company_documents where company_id = $1 order by is_primary desc, doc_number",
    [empresa]
  );
  confere(
    "a empresa ganhou os 3 documentos, o principal marcado",
    docs.length === 3 && docs[0]?.is_primary && docs[0]?.doc_number === PRINCIPAL && docs.filter((d) => d.is_primary).length === 1,
    JSON.stringify(docs)
  );
  confere(
    "cada documento guarda a quantidade contratada",
    docs[0]?.contracted_holders === 5 &&
      docs.find((d) => d.doc_number === A)?.contracted_holders === 3 &&
      docs.find((d) => d.doc_number === B)?.contracted_holders === 2 &&
      docs[0]?.contracted_dependents === 3,
    JSON.stringify(docs)
  );
  const cobr = async () =>
    q(
      `select b.total_amount_cents, b.status, b.billing_type, d.doc_number, b.holders_covered, b.paid_at is not null as paga
         from empresarial.adhesion_billing b join empresarial.company_documents d on d.id = b.company_document_id
        where b.origin_lead_id = $1 and b.status <> 'CANCELLED' order by d.is_primary desc, d.doc_number`,
      [lead]
    );
  let c = await cobr();
  confere(
    "uma Implantação PAGA por CNPJ",
    c.length === 3 && c.every((x) => x.status === "PAID" && x.billing_type === "IMPLANTATION" && x.paga),
    JSON.stringify(c)
  );
  confere(
    "cada cobrança com o valor do seu CNPJ",
    Number(c[0]?.total_amount_cents) === 50000 &&
      Number(c.find((x) => x.doc_number === A)?.total_amount_cents) === 30000 &&
      Number(c.find((x) => x.doc_number === B)?.total_amount_cents) === 20000,
    JSON.stringify(c)
  );
  await erroDe("select empresarial.post_lead_implantation($1)", [lead]);
  c = await cobr();
  confere("lançar de novo não cobra em dobro", c.length === 3, `(${c.length})`);
  confere(
    "pagamento já nas cobranças não muda",
    /IMPLANTATION_IN_FINANCE/.test((await erroDe(PAGAR, [lead, docA, 99900, "PIX"])) ?? "")
  );
  confere(
    "pagamento já nas cobranças não se desfaz",
    /IMPLANTATION_IN_FINANCE/.test(
      (await erroDe("select empresarial.clear_lead_document_payment($1, $2)", [lead, docA])) ?? ""
    )
  );
  confere(
    "a empresa segue ativa",
    (await q("select status from empresarial.companies where id = $1", [empresa]))[0].status === "ACTIVE"
  );

  // ---- a principal que não paga (a lista leva todos os titulares)
  await como(null);
  const [{ id: lead2 }] = await q(
    "insert into empresarial.commercial_leads (company_name, cnpj, stage) values ('ENSAIO 1052 Holding', $1, 'FOLLOW_UP') returning id",
    [HOLDING]
  );
  await q(
    "insert into empresarial.lead_qualification (lead_id, billing_model, employee_count, includes_dependents) values ($1, 'por_cnpj', 5, false)",
    [lead2]
  );
  await como(admin);
  await q(SALVAR, [lead2, lista([{ doc_number: OPERADORA, nickname: "Operadora", holders: 5, dependents: 0 }])]);
  partes = await q("select * from empresarial.lead_paying_parts($1)", [lead2]);
  confere("a principal sem titulares não paga", partes.find((p) => p.is_primary)?.pays === false, JSON.stringify(partes));
  confere(
    "pagamento da principal que não paga recusa",
    /PART_NOT_FOUND/.test((await erroDe(PAGAR, [lead2, null, 100, "PIX"])) ?? "")
  );
  const unico = partes.find((p) => !p.is_primary).lead_document_id;
  confere(
    "pago o único CNPJ que paga, sela",
    (await paga(unico, 12345, "PIX", lead2))[0].selou === true && Number((await selo(lead2)).implantation_paid_cents) === 12345
  );

  // ---- o caminho de UM CNPJ não mudou (1041)
  await como(null);
  const [{ id: lead3 }] = await q(
    "insert into empresarial.commercial_leads (company_name, cnpj, stage) values ('ENSAIO 1052 Simples', $1, 'FOLLOW_UP') returning id",
    [SIMPLES]
  );
  await q("insert into empresarial.lead_qualification (lead_id, billing_model, employee_count) values ($1, 'unico', 5)", [lead3]);
  await q(
    "update empresarial.commercial_leads set implantation_paid_at = now(), implantation_paid_cents = 7700, implantation_payment_method = 'PIX', contract_signed_at = now() where id = $1",
    [lead3]
  );
  const [{ id: empresa3 }] = await q(
    "insert into empresarial.companies (cnpj, legal_name, status, origin_lead_id) values ($2, 'ENSAIO 1052 Simples Ltda', 'ACTIVE', $1) returning id",
    [lead3, SIMPLES]
  );
  await q("update empresarial.commercial_leads set company_id = $2 where id = $1", [lead3, empresa3]);
  await como(admin);
  const [{ a }] = await q("select empresarial.post_lead_implantation($1) as a", [lead3]);
  const [{ b }] = await q("select empresarial.post_lead_implantation($1) as b", [lead3]);
  const simples = await q("select total_amount_cents, status from empresarial.adhesion_billing where origin_lead_id = $1", [lead3]);
  confere(
    "um CNPJ só: uma cobrança paga, e repetir devolve a mesma",
    a === b && simples.length === 1 && simples[0].status === "PAID" && Number(simples[0].total_amount_cents) === 7700,
    JSON.stringify(simples)
  );
  confere(
    "um CNPJ só: a empresa não ganha documento por aqui",
    (await q("select count(*)::int n from empresarial.company_documents where company_id = $1", [empresa3]))[0].n === 0
  );

  // ---- a conferência da migração
  await como(null);
  const [conf] = await q(sql.slice(sql.lastIndexOf("-- Conferência")));
  confere(
    "a conferência bate (2·2·1·1·0·true·true·true)",
    String(conf.tabelas_novas) === "2" &&
      String(conf.colunas_do_documento) === "2" &&
      String(conf.trava_da_lista) === (process.env.QUEBRA === "trava" ? "0" : "1") &&
      String(conf.trava_por_documento) === "1" &&
      String(conf.trava_antiga) === "0" &&
      conf.lista_sem_login_fechada &&
      conf.pagamento_sem_login_fechado &&
      conf.selo_interno_fechado,
    JSON.stringify(conf)
  );
} catch (e) {
  falhas++;
  console.log("  ✘ ERRO:", e.message);
} finally {
  await db.query("rollback");
  await db.end();
}
console.log(`\n${ok} certo(s), ${falhas} falha(s). Nada foi gravado (transação desfeita).`);
process.exit(falhas ? 1 : 0);
