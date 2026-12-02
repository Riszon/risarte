// ENSAIO DA 0439 (Painel do Coordenador) no banco de TREINO — tudo numa
// transação DESFEITA no fim; nada fica gravado.
// Uso: RISARTE_TREINO_POOLER=1 node scripts/ensaio-painel-do-coordenador-0439.mjs [--quebrar=guarda|fila|lista]
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const W = process.cwd().split("\\").join("/") + "/";
const { connect } = await import(pathToFileURL(W + "scripts/test-db.mjs").href);
const quebrar = (process.argv.find((a) => a.startsWith("--quebrar=")) ?? "").split("=")[1] ?? "";

const original = readFileSync(W + "supabase/migrations/0439_painel_do_coordenador.sql", "utf8").replace(/\r\n/g, "\n");
let sql = original;
// As quebras trocam um trecho SEM "$$" (no replace, "$$" vira "$").
if (quebrar === "guarda") sql = sql.replace("array['clinical_coordinator', 'unit_manager']::public.user_role[]));", "array['clinical_coordinator', 'unit_manager', 'dentist']::public.user_role[]));");
if (quebrar === "fila") sql = sql.replace("where tp.clinic_id = p_clinic_id and tp.status = 'submitted' and tp.superseded_at is null\n      ) x), '[]'::jsonb),", "where tp.clinic_id = p_clinic_id and tp.status = 'approved' and tp.superseded_at is null\n      ) x), '[]'::jsonb),");
if (quebrar === "lista") sql = sql.replace("'reevaluation')\n     and not public._tem_horario_futuro(c.id);", "'reevaluation')\n     and true;");
if (quebrar && sql === original) throw new Error(`a quebra "${quebrar}" não achou o que quebrar: não mediu nada`);

const c = await connect();
let ok = 0, falhou = 0;
const check = (cond, txt) => { if (cond) { ok++; console.log("  ✔ " + txt); } else { falhou++; console.log("  ✘ " + txt); } };
const one = async (q, p = []) => (await c.query(q, p)).rows[0];
const LONDRINA = "9490e17e-2f0c-4a2d-838b-0990577a2ab7";
const asUser = async (uid) => {
  await c.query("reset role");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role: "authenticated" })]);
  await c.query("set local role authenticated");
};
const asSuper = async () => { await c.query("reset role"); await c.query("select set_config('request.jwt.claims', '', true)"); };
const espera = async (txt, fn, codigo) => {
  await c.query("savepoint s");
  try { await fn(); await c.query("rollback to savepoint s"); check(false, `${txt} (devia recusar com ${codigo})`); }
  catch (e) { await c.query("rollback to savepoint s"); check(String(e.message).includes(codigo), `${txt} → ${e.message}`); }
};

try {
  await c.query("begin");
  await c.query(sql);
  console.log(`0439 aplicada na transação${quebrar ? ` (QUEBRADA: ${quebrar})` : ""}.`);
  await asSuper();

  const role = async (r, sem = []) => (await one(
    `select u.user_id from public.user_clinic_roles u join public.profiles p on p.id = u.user_id
      where u.clinic_id = $1 and u.role = $2 and coalesce(p.is_owner,false) = false and p.is_admin_master = false
        and not exists (select 1 from public.user_clinic_roles o where o.user_id = u.user_id and o.clinic_id = $1
                         and o.role::text = any($3))
      order by p.email like '%example.com' desc limit 1`, [LONDRINA, r, sem]))?.user_id;
  const COORD = await role("clinical_coordinator");
  const DENT = await role("dentist", ["clinical_coordinator", "unit_manager"]);
  const RECEP = await role("receptionist", ["clinical_coordinator", "unit_manager"]);
  if (!COORD || !DENT || !RECEP) throw new Error("faltam papéis em Londrina no treino: não dá para medir");

  // Prepara uma pendência de cada fila, para medir com número conhecido.
  const cli = (await c.query(`select id from public.clients where clinic_id = $1 and status <> 'anonymized'
      and journey_phase = 'treatment_start' order by id limit 6`, [LONDRINA])).rows.map((r) => r.id);
  if (cli.length < 6) throw new Error("o treino não tem 6 clientes na Fase 5 em Londrina: não dá para medir");
  const antes = async () => { await asUser(COORD); const p = (await one(`select public.coordinator_panel($1, public.today_br() - 30, public.today_br()) p`, [LONDRINA])).p; await asSuper(); return p; };
  const p0 = await antes();
  const n0 = Object.fromEntries(Object.entries(p0.filas).map(([k, v]) => [k, v.length]));

  // 1 plano enviado; 1 decisão "não sei"; 1 reavaliação; 1 contato; 1 devolvido; (riscos: só conta)
  const plano = await one(`select id from public.treatment_plans where clinic_id = $1 and status <> 'submitted' and superseded_at is null limit 1`, [LONDRINA]);
  await c.query("set local session_replication_role = replica");
  if (plano) await c.query(`update public.treatment_plans set status = 'submitted', submitted_at = now() - interval '9 days' where id = $1`, [plano.id]);
  const livres = (await c.query(`select tp.id from public.treatment_plans tp where tp.clinic_id = $1
      and not exists (select 1 from public.treatment_closures f where f.plan_id = tp.id and f.status <> 'encerrado') limit 3`, [LONDRINA])).rows.map((r) => r.id);
  if (livres.length < 3) throw new Error("o treino não tem 3 planos livres em Londrina: não dá para medir");
  await c.query(`update public.treatment_closures set status = 'encerrado', closed_at = now() where client_id = any($1) and status <> 'encerrado'`, [cli]);
  for (const [i, st] of [[1, "coordenador"], [2, "reavaliacao"], [3, "contato"]]) {
    await c.query(`insert into public.treatment_closures (clinic_id, client_id, scope, plan_id, treatment_end, status, answer, answered_at, auto_yes)
                   values ($1, $2, 'plano', $3, false, $4, $5, now(), false)`,
      [LONDRINA, cli[i], livres[i - 1], st, st === "coordenador" ? "nao_sei" : st === "reavaliacao" ? "sim" : "nao"]);
  }
  await c.query(`update public.journey_phase_history set exited_at = now() - interval '3 days' where client_id = $1 and exited_at is null`, [cli[4]]);
  await c.query(`insert into public.journey_phase_history (client_id, clinic_id, phase, entered_at, exited_at) values ($1, $2, 'planning_center', now() - interval '2 days', now() - interval '1 hour')`, [cli[4], LONDRINA]);
  await c.query(`insert into public.journey_phase_history (client_id, clinic_id, phase) values ($1, $2, 'clinical_conversion')`, [cli[4], LONDRINA]);
  await c.query(`update public.clients set journey_phase = 'clinical_conversion', journey_status = null, phase_entered_at = now() where id = $1`, [cli[4]]);
  await c.query("set local session_replication_role = origin");

  console.log("\n1. As filas do \"depende de você agora\"");
  const p1 = await antes();
  const n1 = Object.fromEntries(Object.entries(p1.filas).map(([k, v]) => [k, v.length]));
  if (plano) {
    check(n1.planos === n0.planos + 1, `planos para aprovar: ${n0.planos} → ${n1.planos}`);
    const pl = p1.filas.planos.find((x) => x.ref === plano.id);
    check(pl && pl.dias_uteis >= 3, `o plano enviado há 9 dias conta ${pl?.dias_uteis} dias úteis (atrasado)`);
  } else check(false, "o treino não tem plano para enviar: não mediu a fila de planos");
  check(p1.filas.decisoes.some((x) => x.client_id === cli[1]), "a decisão \"não sei\" entrou na fila do Coordenador");
  check(p1.filas.reavaliacoes.some((x) => x.client_id === cli[2]), "a reavaliação entrou");
  check(p1.filas.contatos.some((x) => x.client_id === cli[3] && x.tipo === "fim"), "o contato do fim do tratamento entrou");
  check(p1.filas.planejamento.some((x) => x.client_id === cli[4]), "o caso devolvido pelo Centro de Planejamento entrou");
  check(!p1.filas.planejamento.some((x) => x.client_id === cli[5]), "quem não veio do Planejamento não entra");

  console.log("\n2. Os números batem com as listas");
  await asUser(COORD);
  const lista = async (k) => (await c.query(`select * from public.coordinator_panel_list($1, $2, public.today_br() - 30, public.today_br())`, [LONDRINA, k])).rows;
  const ind = p1.indicadores;
  for (const k of ["sem_horario", "sem_horario_30", "retorno_vencido", "sem_proximo_passo", "em_tratamento", "aguardando_inicio", "refacoes_abertas"]) {
    const n = (await lista(k)).length;
    check(n === Number(ind[k]), `${k}: número ${ind[k]} = lista ${n}`);
  }
  for (const f of ["clinical_conversion", "treatment_start", "reevaluation", "follow_up"]) {
    const n = (await lista("fase:" + f)).length;
    check(n === Number(p1.fases[f] ?? 0), `fase ${f}: número ${p1.fases[f] ?? 0} = lista ${n}`);
  }
  await asSuper();
  const comHorario = await one(`select a.client_id from public.appointments a join public.clients cl on cl.id = a.client_id
     where a.clinic_id = $1 and a.status in ('scheduled','confirmed') and a.starts_at >= now()
       and cl.journey_phase in ('clinical_conversion','treatment_start','reevaluation') limit 1`, [LONDRINA]);
  await asUser(COORD);
  if (comHorario) check(!(await lista("sem_horario")).some((r) => r.client_id === comHorario.client_id), "quem tem horário futuro não está na lista \"sem horário\"");
  else check(false, "o treino não tem cliente com horário futuro: não mediu");
  await espera("chave de lista inventada", () => c.query(`select * from public.coordinator_panel_list($1, 'qualquer')`, [LONDRINA]), "INVALID_KEY");
  await espera("período invertido", () => c.query(`select public.coordinator_panel($1, public.today_br(), public.today_br() - 1)`, [LONDRINA]), "INVALID_PERIOD");

  console.log("\n3. Quem vê");
  await asUser(DENT);
  await espera("o dentista abre o painel", () => c.query(`select public.coordinator_panel($1, public.today_br(), public.today_br())`, [LONDRINA]), "NOT_ALLOWED");
  await espera("o dentista abre uma lista", () => c.query(`select * from public.coordinator_panel_list($1, 'sem_horario')`, [LONDRINA]), "NOT_ALLOWED");
  await asUser(RECEP);
  await espera("a Recepção abre o painel", () => c.query(`select public.coordinator_panel($1, public.today_br(), public.today_br())`, [LONDRINA]), "NOT_ALLOWED");
  await asUser(COORD);
  const outra = await (async () => { await asSuper(); const r = await one(`select id from public.clinics where id <> $1 and id not in (select clinic_id from public.user_clinic_roles_all where user_id = $2) limit 1`, [LONDRINA, COORD]); await asUser(COORD); return r?.id; })();
  if (outra) await espera("o Coordenador abre o painel de outra unidade", () => c.query(`select public.coordinator_panel($1, public.today_br(), public.today_br())`, [outra]), "NOT_ALLOWED");
  await asSuper();
  const anon = await one(`select bool_or(has_function_privilege('anon', p.oid, 'execute')) x from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in ('coordinator_panel','coordinator_panel_list','_painel_coord_pode','_painel_sem_horario')`);
  check(anon.x === false, "nada aberto para quem não está logado");
  const interna = await one(`select has_function_privilege('authenticated', 'public._painel_sem_horario(uuid)', 'execute') x`);
  check(interna.x === false, "a regra interna não é porta");
  const matriz = await one(`select count(*) n from public.permission_matrix where capability = 'modulo.painel_coordenador'`);
  const temMatriz = await one(`select count(*) n from public.permission_matrix`);
  check(Number(temMatriz.n) === 0 || Number(matriz.n) === 2, "a matriz ganhou o Coordenador e o Gerente");
  const texto = JSON.stringify(p1);
  check(!/cents|final_|amount/.test(texto), "o painel não traz valor em dinheiro");
} catch (e) {
  falhou++;
  console.log("  ✘ ERRO: " + e.message);
} finally {
  await c.query("rollback").catch(() => {});
  await c.end();
}
console.log(`\n${ok} ok, ${falhou} falha(s). Transação desfeita.`);
process.exit(falhou ? 1 : 0);
