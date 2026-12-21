// ENSAIO DA 4040 (o cartão de crédito recorrente no PPR+) NO TREINO, numa transação
// DESFEITA (rollback). Confere: a 4040 roda duas vezes; a tokenização (só o Admin
// Master) e a chave da unidade (Gerente; exige a tokenização; sem data passada);
// a adesão nova entra sozinha e a antiga só com "Cancelei a cobrança recorrente
// fora do riSZon"; a 1ª mensalidade pelo link; o token guardado no cofre (o aviso
// do Asaas fica sem o token); a seguinte só no vencimento e com o token; as
// tentativas (vencimento, dias 2, 4 e 6) e o Pix de recurso; a troca do cartão;
// sem token e no débito; a tokenização desmarcada sozinha; o fim do token; a tela;
// as portas internas fechadas.
// Provado quebrando: `--quebrar=sem` roda sem a 4040 (desfaz antes).
// Uso: RISARTE_TREINO_POOLER=1 node scripts/asaas-ensaio-4040-cartao-recorrente.mjs --confirmar [--quebrar=sem]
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
const ARQ = "supabase/migrations/4040_asa4b_cartao_recorrente_ppr.sql";
const LON = "9490e17e-2f0c-4a2d-838b-0990577a2ab7";
const CBE = "65eb5083-40ac-4239-8590-a62b26e1b8b4";
const PLANO = "fbb549f7-8a11-4185-b6c3-5fb20ec49a00";
const c = await connect();
const ok = [];
const falha = [];
const conf = (nome, v) => (v ? ok : falha).push(nome);
const um = async (s, p = []) => (await c.query(s, p)).rows[0];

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
const erro = (r) => String(r.erro ?? "passou").slice(0, 70);
const avisos = async (titulo) => Number((await um("select count(*) n from public.notifications where title = $1", [titulo])).n);

try {
  await c.query("begin");
  if (Q === "sem") {
    await c.query(readFileSync("docs/asaas/desfazer-4040.sql", "utf8"));
    console.log("   (QUEBRADO de propósito: sem a 4040)");
  } else {
    const r1 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf(`a 4040 roda (${JSON.stringify(r1)})`,
      Number(r1.tabela) === 1 && Number(r1.funcoes) === 15 && r1.mensalidade_le_o_cartao && r1.pix_de_recurso && r1.geracao_inclui_o_cartao
      && Number(r1.portas_internas_abertas) === 0 && r1.tabela_fechada);
    const r2 = [].concat(await c.query(readFileSync(ARQ, "utf8"))).at(-1).rows[0];
    conf("a 4040 roda duas vezes sem erro", Number(r2.funcoes) === 15);
  }
  const adm = (await um("select id from public.profiles where is_admin_master and is_active limit 1")).id;
  const papel = async (clinica, role) => (await um(
    `select r.user_id id from public.user_clinic_roles r join public.profiles p on p.id = r.user_id
      where r.clinic_id = $1 and r.role = $2 and not p.is_admin_master
        and not exists (select 1 from public.user_clinic_roles x where x.user_id = r.user_id and x.clinic_id = $1 and x.role = 'unit_manager' and $2 <> 'unit_manager')
      limit 1`, [clinica, role]))?.id;
  const ger = await papel(LON, "unit_manager");
  const rec = await papel(LON, "receptionist");
  if (!ger || !rec) throw new Error("NÃO MEDI: falta Gerente ou Recepção em Londrina no treino.");
  const contaLon = (await um("select public._gateway_account_of($1) id", [LON])).id;
  const contaCbe = (await um("select public._gateway_account_of($1) id", [CBE])).id;
  if (!contaLon || !contaCbe) throw new Error("NÃO MEDI: falta a conta do Asaas de Londrina ou de Cambé no treino.");
  const hoje = (await um("select public.today_br()::text d")).d;

  // As mensalidades pelo Asaas ligadas em Londrina e Cambé (só nesta transação).
  for (const k of [LON, CBE]) {
    await c.query(`insert into public.gateway_auto_charge_units (clinic_id, enabled, fees_enabled_from) values ($1, true, public.today_br() - 30)
                   on conflict (clinic_id) do update set fees_enabled_from = public.today_br() - 30`, [k]);
  }
  await c.query("update public.gateway_accounts set tokenization_declared_at = null, tokenization_declared_by = null where id in ($1, $2)", [contaLon, contaCbe]);

  // ---- 1) A tokenização e a chave ----
  const s1 = await como(ger, "select public.card_switch_set($1, public.today_br())", [LON]);
  conf(`sem a tokenização, a chave não liga (${erro(s1)})`, /TOKENIZATION_NOT_DECLARED/.test(erro(s1)));
  const t1 = await como(ger, "select public.gateway_declare_tokenization($1, true)", [contaLon]);
  conf(`o Gerente não marca a tokenização (${erro(t1)})`, /NOT_ALLOWED/.test(erro(t1)));
  const t2 = await como(adm, "select public.gateway_declare_tokenization($1, true)", [contaLon], true);
  conf(`o Admin Master marca a tokenização (${erro(t2)})`, !t2.erro);
  const s2 = await como(ger, "select public.card_switch_set($1, public.today_br() - 1)", [LON]);
  conf(`a chave não aceita data passada (${erro(s2)})`, /DATE_IN_PAST/.test(erro(s2)));
  const s3 = await como(rec, "select public.card_switch_set($1, public.today_br())", [LON]);
  conf(`a Recepção não liga a chave (${erro(s3)})`, /NOT_ALLOWED/.test(erro(s3)));
  // Uma adesão "antiga" (cobrada por fora) antes de ligar a chave:
  const clientes = (await c.query(
    `select cl.id from public.clients cl where cl.clinic_id = $1 and cl.cpf is not null
       and not exists (select 1 from public.ppr_beneficiaries b where b.client_id = cl.id) order by cl.created_at limit 4`, [LON])).rows.map((r) => r.id);
  if (clientes.length < 4) throw new Error(`NÃO MEDI: só ${clientes.length} clientes livres em Londrina.`);
  const nova = async (cli, ativa = false) => (await um(
    `insert into public.ppr_memberships (clinic_id, plan_id, holder_client_id, status, monthly_cents, payment_method, billing_day, sale_origin, sold_by, created_by,
                                         contract_signed, first_payment_confirmed, activated_at)
     values ($1, $2, $3, $5, 9990, 'credito_recorrente', 10, 'venda_direta', $4, $4, $6, $6, case when $6 then now() end) returning id`,
    [LON, PLANO, cli, ger, ativa ? "ativo" : "aguardando_ativacao", ativa])).id;
  const ANTIGA = await nova(clientes[0], true);
  const s4 = await como(ger, "select public.card_switch_set($1, public.today_br())", [LON], true);
  conf(`o Gerente liga "Cartão recorrente a partir de hoje" (${erro(s4)})`, !s4.erro);
  const modo = async (id) => (await um("select public._ppr_card_mode($1) m", [id])).m;
  conf(`a adesão antiga continua por fora até a confirmação (${await modo(ANTIGA)})`, (await modo(ANTIGA)) === null);
  const lista = await como(ger, "select count(*) n from public.ppr_card_outside_list($1) where membership_id = $2", [LON, ANTIGA]);
  conf(`ela aparece na lista "cobrados por fora" (${lista.rows?.[0]?.n ?? erro(lista)})`, Number(lista.rows?.[0]?.n) === 1);
  const cf1 = await como(rec, "select public.ppr_card_confirm_outside($1::uuid[])", [[ANTIGA]]);
  conf(`a Recepção não confirma o cancelamento de fora (${erro(cf1)})`, /NOT_ALLOWED/.test(erro(cf1)));
  const cf2 = await como(ger, "select public.ppr_card_confirm_outside($1::uuid[]) n", [[ANTIGA]], true);
  conf(`o Gerente confirma "Cancelei a cobrança recorrente fora" e ela entra pelo link (${erro(cf2)}; ${await modo(ANTIGA)})`, !cf2.erro && (await modo(ANTIGA)) === "link");

  // ---- 2) A adesão nova: entra sozinha; a 1ª mensalidade pelo link ----
  const A = await nova(clientes[1]);
  conf(`a adesão nova no cartão recorrente entra sozinha (${await modo(A)})`, (await modo(A)) === "link");
  await c.query("update public.ppr_memberships set contract_signed = true, contract_signed_at = now() where id = $1", [A]);
  const pc1 = await um("select id, due_date::text d from public.ppr_charges where membership_id = $1 order by due_date limit 1", [A]);
  conf(`na assinatura nasce a 1ª mensalidade (${pc1?.d ?? "nenhuma"})`, !!pc1);
  const b1 = pc1 ? (await um("select public._ppr_fee_billing_card($1) b", [pc1.id])).b : null;
  const lst = pc1 ? await um("select billing_type, imediata from public._ppr_fees_due($1, 500) where source_id = $2", [LON, pc1.id]) : null;
  conf(`ela sai como cartão pelo link, na hora (${b1}; ${JSON.stringify(lst)})`, b1 === "CREDIT_CARD" && lst?.billing_type === "CREDIT_CARD" && lst?.imediata === true);

  // A 1ª paga pelo link (simulada): a cobrança e o aviso do Asaas com o token.
  const cobranca = async (pcId, status, extra = {}) => (await um(
    `insert into public.charges (clinic_id, gateway_account_id, source_type, source_id, client_id, payer_kind, billing_type, value_cents,
                                 discount_cents, fine_percent, fine_cents, interest_percent, due_date, is_overdue_reissue, status, auto_origin,
                                 asaas_payment_id, paid_billing_type)
     select pc.clinic_id, $3, 'ppr_charge', pc.id, m.holder_client_id, 'client', 'CREDIT_CARD', pc.amount_cents, 0, 0, 0, 0,
            coalesce($4::date, pc.due_date), false, $2, 'mensalidade', 'pay_ensaio4040_' || substr(md5(random()::text), 1, 10), $5
       from public.ppr_charges pc join public.ppr_memberships m on m.id = pc.membership_id where pc.id = $1
     returning id, asaas_payment_id`, [pcId, status, extra.conta ?? contaLon, extra.due ?? null, extra.pago ?? null]));
  const ch1 = await cobranca(pc1.id, "paga", { pago: "CREDIT_CARD" });
  await c.query(`insert into public.gateway_webhook_events (account_id, asaas_event_id, event, payload, processed_at)
                 values ($1, $2, 'PAYMENT_CONFIRMED', $3::jsonb, now())`,
    [contaLon, `evt_ensaio4040_${Date.now()}`, JSON.stringify({ event: "PAYMENT_CONFIRMED", payment: { id: ch1.asaas_payment_id, creditCard: { creditCardToken: "tok_ensaio_4040", creditCardBrand: "VISA", creditCardNumber: "4444" } } })]);
  const pend = await um("select count(*) n from public._card_capture_pending(500) where charge_id = $1", [ch1.id]);
  conf(`a cobrança paga espera a leitura do token (${pend.n})`, Number(pend.n) === 1);
  const g1 = (await um("select public._card_token_store($1, 'tok_ensaio_4040', 'VISA', '4444', 'CREDIT_CARD') r", [ch1.id])).r;
  const tk = await um("select t.id, t.brand, t.last4, t.status, s.decrypted_secret seg from public.gateway_card_tokens t join vault.decrypted_secrets s on s.id = t.token_secret_id where t.source_id = $1", [A]);
  conf(`o token fica guardado no cofre, com a bandeira e o final (${g1}; ${tk?.brand} ${tk?.last4})`, g1 === "guardado" && tk?.seg === "tok_ensaio_4040" && tk?.last4 === "4444");
  const sujo = Number((await um("select count(*) n from public.gateway_webhook_events where payload #>> '{payment,id}' = $1 and payload::text like '%tok_ensaio_4040%'", [ch1.asaas_payment_id])).n);
  conf(`o aviso do Asaas guardado fica sem o token (${sujo})`, sujo === 0);
  conf(`agora a adesão cobra com o token (${await modo(A)})`, (await modo(A)) === "token");
  const g1b = (await um("select public._card_token_store($1, 'outro', 'VISA', '1111', 'CREDIT_CARD') r", [ch1.id])).r;
  conf(`a mesma cobrança não grava o token duas vezes (${g1b})`, g1b === "sem_efeito");

  // ---- 3) A seguinte: só no vencimento, com o token ----
  const pcFut = (await um(`insert into public.ppr_charges (membership_id, clinic_id, reference_month, due_date, amount_cents, status)
                            values ($1, $2, date_trunc('month', public.today_br() + 100)::date, public.today_br() + 10, 9990, 'em_aberto') returning id`, [A, LON])).id;
  conf(`com o token, a mensalidade de daqui a 10 dias ainda não sai (${(await um("select public._ppr_fee_billing_card($1) b", [pcFut])).b})`,
    (await um("select public._ppr_fee_billing_card($1) b", [pcFut])).b === null);
  await c.query("update public.ppr_charges set due_date = public.today_br() where id = $1", [pcFut]);
  conf(`no dia do vencimento, sai como cartão (${(await um("select public._ppr_fee_billing_card($1) b", [pcFut])).b})`,
    (await um("select public._ppr_fee_billing_card($1) b", [pcFut])).b === "CREDIT_CARD");
  const ch2 = await cobranca(pcFut, "emitida");
  const at = (await um("select public._card_charge_attach($1) a", [ch2.id])).a;
  const lido = (await um("select public._card_token_read($1) t", [ch2.id])).t;
  conf(`a cobrança liga o token, e o servidor lê o token (${at}; ${lido === "tok_ensaio_4040"})`, at === true && lido === "tok_ensaio_4040");
  const due = Number((await um("select count(*) n from public._card_attempts_due(500) where charge_id = $1", [ch2.id])).n);
  conf(`ela entra nas tentativas de hoje (${due})`, due === 1);
  const porta = await como(adm, "select public._card_token_read($1)", [ch2.id]);
  conf(`ninguém lê o token pela API, nem o Admin Master (${erro(porta)})`, /permission denied/i.test(erro(porta)));
  const porta2 = await como(adm, "select public._card_token_store($1, 'x', 'x', '1234', 'CREDIT_CARD')", [ch2.id]);
  conf(`ninguém grava token pela API (${erro(porta2)})`, /permission denied/i.test(erro(porta2)));
  const direto = await como(adm, "select count(*) from public.gateway_card_tokens");
  conf(`a tabela dos tokens é fechada (${erro(direto)})`, /permission denied/i.test(erro(direto)));

  // ---- 4) As tentativas e o Pix de recurso ----
  const venc = (await um("select due_date::text d from public.charges where id = $1", [ch2.id])).d;
  const rs = [];
  for (let i = 0; i < 3; i++) {
    rs.push((await um("select public._card_attempt_record($1, false, 'invalid_creditCard') r", [ch2.id])).r);
    rs.push((await um("select card_next_attempt::text d from public.charges where id = $1", [ch2.id])).d);
  }
  const mais = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  conf(`recusado: novas tentativas nos dias 2, 4 e 6 (${rs.join(" ")})`,
    rs[0] === "nova_tentativa" && rs[1] === mais(venc, 2) && rs[3] === mais(venc, 4) && rs[5] === mais(venc, 6));
  const antesEsg = await avisos("Cartão recorrente recusado: Pix enviado");
  const esg = (await um("select public._card_attempt_record($1, false, 'invalid_creditCard') r", [ch2.id])).r;
  const pcRec = await um("select card_fallback_pix f from public.ppr_charges where id = $1", [pcFut]);
  conf(`na 4ª recusa: esgotado, Pix de recurso e o link para trocar o cartão (${esg}; pix=${pcRec.f}; ${await modo(A)})`,
    esg === "esgotado" && pcRec.f === true && (await modo(A)) === "link");
  conf(`a Recepção e o Gerente são avisados (${antesEsg} → ${await avisos("Cartão recorrente recusado: Pix enviado")})`,
    (await avisos("Cartão recorrente recusado: Pix enviado")) > antesEsg);
  await c.query("select public._charge_mark_cancelled_system($1, null, 'ensaio')", [ch2.id]);
  await c.query("update public.ppr_charges set due_date = public.today_br() - 6 where id = $1", [pcFut]);
  const px = await um("select billing_type from public._ppr_fees_due($1, 500) where source_id = $2", [LON, pcFut]);
  const info = await um("select due_date::text d from public._ppr_fee_info($1)", [pcFut]);
  conf(`o Pix de recurso sai mesmo vencido, com vencimento em 2 dias (${px?.billing_type}; ${info.d})`,
    px?.billing_type === "PIX" && info.d === mais(hoje, 2));

  // ---- 5) A troca do cartão (paga pelo link de novo) ----
  const pc3 = (await um(`insert into public.ppr_charges (membership_id, clinic_id, reference_month, due_date, amount_cents, status)
                          values ($1, $2, date_trunc('month', public.today_br() + 200)::date, public.today_br() + 5, 9990, 'em_aberto') returning id`, [A, LON])).id;
  conf(`depois do recurso, a próxima sai pelo link do cartão (${(await um("select public._ppr_fee_billing_card($1) b", [pc3])).b})`,
    (await um("select public._ppr_fee_billing_card($1) b", [pc3])).b === "CREDIT_CARD");
  const ch3 = await cobranca(pc3, "paga", { pago: "CREDIT_CARD" });
  const antesTroca = await avisos("Cartão recorrente trocado");
  const g3 = (await um("select public._card_token_store($1, 'tok_novo_4040', 'MASTERCARD', '5555', 'CREDIT_CARD') r", [ch3.id])).r;
  const tks = (await c.query("select status, last4 from public.gateway_card_tokens where source_id = $1 order by created_at", [A])).rows;
  conf(`o cartão novo substitui o antigo (${g3}; ${tks.map((t) => t.status + ":" + t.last4).join(", ")})`,
    g3 === "trocado" && tks.length === 2 && tks[0].status === "substituido" && tks[1].status === "ativo" && (await modo(A)) === "token");
  conf(`o aviso "Cartão recorrente trocado" sai (${antesTroca} → ${await avisos("Cartão recorrente trocado")})`, (await avisos("Cartão recorrente trocado")) > antesTroca);

  // ---- 6) Sem token, débito e a tokenização desmarcada sozinha ----
  const pcAnt = (await um(`insert into public.ppr_charges (membership_id, clinic_id, reference_month, due_date, amount_cents, status)
                            values ($1, $2, date_trunc('month', public.today_br() + 10)::date, public.today_br() + 3, 9990, 'em_aberto') returning id`, [ANTIGA, LON])).id;
  const chD = await cobranca(pcAnt, "paga", { pago: "DEBIT_CARD" });
  const antesNG = await avisos("Cartão recorrente: o cartão não ficou guardado");
  const gD = (await um("select public._card_token_store($1, null, null, null, 'DEBIT_CARD') r", [chD.id])).r;
  conf(`pago no débito: não guarda, avisa e a próxima sai pelo link (${gD}; ${await modo(ANTIGA)})`,
    gD === "debito" && (await modo(ANTIGA)) === "link" && (await avisos("Cartão recorrente: o cartão não ficou guardado")) > antesNG);
  // Cambé: tokenização marcada, nenhum token na conta, o 1º pago sem token
  await c.query("update public.gateway_accounts set tokenization_declared_at = now() where id = $1", [contaCbe]);
  await c.query(`insert into public.gateway_auto_charge_units (clinic_id, enabled, card_enabled_from) values ($1, true, public.today_br())
                 on conflict (clinic_id) do update set card_enabled_from = public.today_br()`, [CBE]);
  const cliC = (await um(`select cl.id from public.clients cl where cl.clinic_id = $1 and cl.cpf is not null
                           and not exists (select 1 from public.ppr_beneficiaries b where b.client_id = cl.id) limit 1`, [CBE]))?.id;
  if (cliC) {
    const MC = (await um(`insert into public.ppr_memberships (clinic_id, plan_id, holder_client_id, status, monthly_cents, payment_method, billing_day, sale_origin, sold_by, created_by)
                          values ($1, $2, $3, 'aguardando_ativacao', 9990, 'credito_recorrente', 10, 'venda_direta', $4, $4) returning id, card_asaas_since is not null entrou`, [CBE, PLANO, cliC, adm]));
    const pcC = (await um(`insert into public.ppr_charges (membership_id, clinic_id, reference_month, due_date, amount_cents, status)
                           values ($1, $2, date_trunc('month', public.today_br())::date, public.today_br() + 3, 9990, 'em_aberto') returning id`, [MC.id, CBE])).id;
    const chC = await cobranca(pcC, "paga", { conta: contaCbe, pago: "CREDIT_CARD" });
    const antesAdm = await avisos("A tokenização não está liberada nesta conta do Asaas");
    const gC = (await um("select public._card_token_store($1, null, null, null, 'CREDIT_CARD') r", [chC.id])).r;
    const dec = (await um("select tokenization_declared_at is not null d from public.gateway_accounts where id = $1", [contaCbe])).d;
    conf(`o 1º cartão da conta sem token desmarca "Tokenização liberada" e avisa o Admin Master (${MC.entrou}; ${gC}; marcada=${dec})`,
      MC.entrou && gC === "sem_token" && dec === false && (await avisos("A tokenização não está liberada nesta conta do Asaas")) > antesAdm);
  } else falha.push("NÃO MEDI: sem cliente livre em Cambé");

  // ---- 7) A tela e o pedido de troca ----
  const st = await como(ger, "select mode, brand, last4 from public.ppr_card_status($1)", [A]);
  conf(`a tela mostra só a bandeira e o final (${JSON.stringify(st.rows?.[0] ?? erro(st))})`,
    st.rows?.[0]?.mode === "token" && st.rows?.[0]?.last4 === "5555" && !JSON.stringify(st.rows).includes("tok_"));
  const stAnon = await como("anon", "select * from public.ppr_card_status($1)", [A]);
  conf(`o anônimo não lê (${erro(stAnon)})`, /permission denied/i.test(erro(stAnon)));
  const rl = await como(rec, "select public.ppr_card_relink($1)", [A], true);
  conf(`a Recepção pede a troca do cartão e a próxima sai pelo link (${erro(rl)}; ${await modo(A)})`, !rl.erro && (await modo(A)) === "link");

  // ---- 8) O fim do token ----
  await c.query("update public.ppr_memberships set status = 'cancelado', cancelled_at = now() where id = $1", [A]);
  const fim = (await um("select count(*) filter (where status = 'ativo') a, count(*) filter (where status = 'desativado') d from public.gateway_card_tokens where source_id = $1", [A]));
  conf(`adesão cancelada: o token é desativado (${fim.a} ativo, ${fim.d} desativado)`, Number(fim.a) === 0 && Number(fim.d) === 1);

  // ---- 9) A chave desligada volta tudo para fora ----
  await como(ger, "select public.card_switch_set($1, null)", [LON], true);
  conf(`chave desligada: a adesão volta a ser cobrada por fora (${await modo(ANTIGA)})`, (await modo(ANTIGA)) === null);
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
