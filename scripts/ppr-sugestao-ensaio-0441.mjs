// ENSAIO DA 0441 no banco de TREINO, numa transação DESFEITA (rollback): nada fica.
// Uso: node scripts/ppr-sugestao-ensaio-0441.mjs --confirmar
//
// "Sugerir PPR+" na avaliação: o Coordenador da unidade sugere e desfaz na
// rodada aberta; quem não é Coordenador é recusado; sem login não executa;
// quem já participa do PPR+ não recebe sugestão; o Consultor lê a sugestão.
// Só contagens e resultados na saída (LGPD).
import { connect } from "./test-db.mjs";

if (!process.argv.includes("--confirmar") && !process.env.CI) {
  console.log(
    [
      "Este ensaio grava no banco de TREINO dentro de uma transação desfeita",
      "(nada fica gravado). Para rodar:",
      "  node scripts/ppr-sugestao-ensaio-0441.mjs --confirmar",
    ].join("\n")
  );
  process.exit(2);
}

const c = await connect();
const ok = [];
const falha = [];
const naoMedido = [];
const conf = (n, v) => (v ? ok : falha).push(n);

async function tenta(sql, params = []) {
  await c.query("savepoint s");
  try {
    const r = await c.query(sql, params);
    await c.query("release savepoint s");
    return { rows: r.rows, erro: null };
  } catch (e) {
    await c.query("rollback to savepoint s");
    return { rows: [], erro: `${e.code ?? ""} ${e.message}` };
  }
}
const como = async (uid) => {
  await c.query("set local role authenticated");
  await c.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: uid, role: "authenticated" }),
  ]);
};
const comoSistema = async () => {
  await c.query("reset role");
  await c.query("select set_config('request.jwt.claims', '', true)");
};
const SUGERIR = "select public.set_evaluation_ppr_suggestion($1, $2, $3, $4) as id";
const VIVA = `exists (select 1 from public.ppr_beneficiaries b
                 join public.ppr_memberships m on m.id = b.membership_id
                where b.client_id = c.id and b.left_at is null and m.status <> 'cancelado')`;

try {
  await c.query("begin");

  // ---- o cenário: um cliente em avaliação/reavaliação SEM PPR+, numa unidade
  // que tenha Coordenador; e alguém da mesma unidade que NÃO é Coordenador.
  // Prefere uma unidade que o Consultor de teste alcança, para medir a leitura dele.
  const { rows: consAntes } = await c.query(
    "select id from public.profiles where email = 'consultor@example.com' and is_active limit 1"
  );
  let unidadesDoConsultor = [];
  if (consAntes.length > 0) {
    await como(consAntes[0].id);
    const u = await tenta("select public.user_full_access_clinic_ids() as id");
    await comoSistema();
    unidadesDoConsultor = u.rows.map((r) => r.id);
  }
  const { rows: cand } = await c.query(
    `select c.id as client, c.clinic_id as clinic, r.user_id as coord
       from public.clients c
       join public.user_clinic_roles_all r
         on r.clinic_id = c.clinic_id and r.role = 'clinical_coordinator'
       join public.profiles p on p.id = r.user_id and p.is_active and not p.is_admin_master
      where c.journey_phase in ('clinical_conversion','reevaluation')
        and c.status <> 'anonymized'
        and not ${VIVA}
        and not exists (select 1 from public.clinical_evaluations e
                         where e.client_id = c.id and e.status = 'open'
                           and e.diagnosis_finalized_at is not null)
      order by (c.clinic_id = any($1::uuid[])) desc
      limit 1`,
    [unidadesDoConsultor]
  );
  if (cand.length === 0) throw new Error("NÃO MEDI: nenhum cliente em avaliação com Coordenador na unidade, no treino.");
  const { client, clinic, coord } = cand[0];

  const { rows: outro } = await c.query(
    `select r.user_id from public.user_clinic_roles_all r
       join public.profiles p on p.id = r.user_id and p.is_active and not p.is_admin_master
      where r.clinic_id = $1 and r.role <> 'clinical_coordinator'
        and not exists (select 1 from public.user_clinic_roles_all x
                         where x.user_id = r.user_id and x.clinic_id = $1 and x.role = 'clinical_coordinator')
      limit 1`,
    [clinic]
  );

  // ---- 1) o Coordenador sugere
  await como(coord);
  const s1 = await tenta(SUGERIR, [client, clinic, true, "  gengivite recorrente  "]);
  await comoSistema();
  conf("Coordenador sugere (sem erro)", !s1.erro && Boolean(s1.rows[0]?.id));
  if (s1.erro) console.log("   erro:", s1.erro);
  const evalId = s1.rows[0]?.id;
  const { rows: l1 } = await c.query(
    "select ppr_suggested, ppr_suggestion_note, ppr_suggested_by, ppr_suggested_at from public.clinical_evaluations where id = $1",
    [evalId]
  );
  conf("a rodada guarda a sugestão, quem e quando", l1[0]?.ppr_suggested === true && l1[0]?.ppr_suggested_by === coord && Boolean(l1[0]?.ppr_suggested_at));
  conf("a observação é guardada sem espaços nas pontas", l1[0]?.ppr_suggestion_note === "gengivite recorrente");

  // ---- 2) o Consultor lê a sugestão (regra de leitura da rodada)
  const { rows: cons } = await c.query(
    "select id from public.profiles where email = 'consultor@example.com' and is_active limit 1"
  );
  if (cons.length === 0) naoMedido.push("leitura pelo Consultor (não há consultor@example.com no treino)");
  else {
    await como(cons[0].id);
    const lc = await tenta(
      "select count(*)::int as n from public.clinical_evaluations where client_id = $1 and ppr_suggested",
      [client]
    );
    // O Consultor de teste pode não alcançar ESTA unidade: aí não é medição.
    const alc = await tenta(
      "select $1::uuid in (select public.user_full_access_clinic_ids()) as alcanca",
      [clinic]
    );
    await comoSistema();
    if (lc.rows[0]?.n === 1) ok.push("o Consultor lê a sugestão");
    else if (alc.erro || alc.rows[0]?.alcanca) falha.push("o Consultor lê a sugestão");
    else naoMedido.push("leitura pelo Consultor (o de teste não alcança a unidade do cenário)");
  }

  // ---- 3) o Coordenador desfaz
  await como(coord);
  const s2 = await tenta(SUGERIR, [client, clinic, false, "sobra"]);
  await comoSistema();
  const { rows: l2 } = await c.query(
    "select ppr_suggested, ppr_suggestion_note, ppr_suggested_by, ppr_suggested_at from public.clinical_evaluations where id = $1",
    [evalId]
  );
  conf(
    "desfazer limpa a sugestão, a observação, quem e quando",
    !s2.erro && l2[0]?.ppr_suggested === false && l2[0]?.ppr_suggestion_note === null && l2[0]?.ppr_suggested_by === null && l2[0]?.ppr_suggested_at === null
  );

  // ---- 4) quem não é Coordenador é recusado
  if (outro.length === 0) naoMedido.push("recusa de quem não é Coordenador (ninguém assim na unidade)");
  else {
    await como(outro[0].user_id);
    const s3 = await tenta(SUGERIR, [client, clinic, true, null]);
    await comoSistema();
    conf("quem não é Coordenador é recusado (NOT_ALLOWED)", Boolean(s3.erro?.includes("NOT_ALLOWED")));
  }

  // ---- 5) sem login não executa
  await c.query("set local role anon");
  const s4 = await tenta(SUGERIR, [client, clinic, true, null]);
  await comoSistema();
  conf("sem login não executa (permission denied)", Boolean(s4.erro?.includes("42501")));

  // ---- 6) cliente de outra unidade é recusado
  const { rows: fora } = await c.query(
    `select c.id from public.clients c
      where c.clinic_id <> $1 and c.status <> 'anonymized'
        and not exists (select 1 from public.client_shares s where s.client_id = c.id and s.clinic_id = $1 and s.ended_at is null)
      limit 1`,
    [clinic]
  );
  if (fora.length === 0) naoMedido.push("cliente de outra unidade");
  else {
    await como(coord);
    const s5 = await tenta(SUGERIR, [fora[0].id, clinic, true, null]);
    await comoSistema();
    conf("cliente de outra unidade é recusado (CLIENT_NOT_IN_CLINIC)", Boolean(s5.erro?.includes("CLIENT_NOT_IN_CLINIC")));
  }

  // ---- 7) quem já participa do PPR+ não recebe sugestão; desfazer pode
  const { rows: membro } = await c.query(
    `select c.id as client, c.clinic_id as clinic from public.clients c
      where c.status <> 'anonymized' and ${VIVA}
        and not exists (select 1 from public.clinical_evaluations e
                         where e.client_id = c.id and e.status = 'open' and e.diagnosis_finalized_at is not null)
      limit 1`
  );
  const { rows: adm } = await c.query(
    "select id from public.profiles where is_admin_master and is_active limit 1"
  );
  if (membro.length === 0 || adm.length === 0) naoMedido.push("recusa de quem já participa do PPR+ (sem participante ou sem Admin no treino)");
  else {
    await como(adm[0].id);
    const s6 = await tenta(SUGERIR, [membro[0].client, membro[0].clinic, true, null]);
    const s7 = await tenta(SUGERIR, [membro[0].client, membro[0].clinic, false, null]);
    await comoSistema();
    conf("quem já participa não recebe sugestão (PPR_ALREADY_MEMBER)", Boolean(s6.erro?.includes("PPR_ALREADY_MEMBER")));
    conf("desfazer continua permitido para quem já participa", !s7.erro);
    if (s7.erro) console.log("   erro:", s7.erro);
  }

  naoMedido.push("rodada com o diagnóstico finalizado (EVALUATION_LOCKED): a 0310 não deixa simular por fora");
} catch (e) {
  falha.push(`o ensaio parou: ${e.message}`);
} finally {
  await c.query("rollback").catch(() => {});
  await c.end();
}

for (const n of ok) console.log("  ✓", n);
for (const n of falha) console.log("  ✗", n);
for (const n of naoMedido) console.log("  ⚠ NÃO MEDIDO:", n);
console.log(`\n${ok.length} passaram, ${falha.length} falharam, ${naoMedido.length} não medidos. Transação desfeita.`);
process.exit(falha.length > 0 || ok.length === 0 ? 1 : 0);
