// Ensaio da 1053 no TREINO, numa transação DESFEITA (não deixa rastro).
//   RISARTE_TREINO_POOLER=1 node scripts/empresarial-ensaio-1053.mjs
//   QUEBRA=1 …  volta a regra antiga dentro da transação: o ensaio tem de reprovar.
import { connect } from "./test-db.mjs";

const db = await connect();
let ok = 0;
let falhas = 0;
const confere = (nome, cond, extra = "") => {
  cond ? ok++ : falhas++;
  console.log(`  ${cond ? "✔" : "✘"} ${nome}${cond ? "" : " " + extra}`);
};
const sorteia = () => "9" + String(Math.floor(Math.random() * 1e13)).padStart(13, "0");

await db.query("begin");
try {
  if (process.env.QUEBRA) {
    await db.query(`
      create or replace function empresarial.advance_lead_on_dispatch() returns trigger
      language plpgsql security definer set search_path = '' as $f$
      declare fase text;
      begin
        if not ('PROPOSAL' = any (new.items)) then return new; end if;
        select l.stage into fase from empresarial.commercial_leads l where l.id = new.lead_id;
        if fase in ('CAPTURE','CONTACT','MEETING_SCHEDULED','PRESENTED','PROPOSAL_SENT') then
          update empresarial.commercial_leads set stage = 'FOLLOW_UP' where id = new.lead_id;
        end if;
        return new;
      end; $f$`);
  }
  const novo = async (stage) =>
    (await db.query(
      `insert into empresarial.commercial_leads (company_name, cnpj, stage) values ('ENSAIO 1053', $1, $2) returning id`,
      [sorteia(), stage]
    )).rows[0].id;
  const envia = (id, itens) =>
    db.query(`insert into empresarial.lead_dispatches (lead_id, channel, items) values ($1, 'OTHER', $2)`, [id, itens]);
  const fase = async (id) => (await db.query(`select stage from empresarial.commercial_leads where id = $1`, [id])).rows[0].stage;

  const a = await novo("PRESENTED");
  await envia(a, ["EXTRA"]);
  confere("só documento adicional: fica em Apresentado", (await fase(a)) === "PRESENTED", await fase(a));
  await envia(a, ["PRESENTATION", "BOLETO"]);
  confere("apresentação e boleto: fica em Apresentado", (await fase(a)) === "PRESENTED", await fase(a));
  await envia(a, ["CONTRACT"]);
  confere("contrato: vai para Follow-up", (await fase(a)) === "FOLLOW_UP", await fase(a));

  const b = await novo("PRESENTED");
  await envia(b, ["CONTRACT", "EXTRA"]);
  confere("contrato com anexos (o envio digital): vai para Follow-up", (await fase(b)) === "FOLLOW_UP", await fase(b));

  const c = await novo("CONTACT");
  await envia(c, ["PROPOSAL"]);
  confere("proposta continua levando para Follow-up", (await fase(c)) === "FOLLOW_UP", await fase(c));

  const d = await novo("CLOSED_LOST");
  await envia(d, ["CONTRACT"]);
  confere("perdido não volta a negociar", (await fase(d)) === "CLOSED_LOST", await fase(d));

  const e = await novo("FOLLOW_UP");
  await envia(e, ["CONTRACT"]);
  confere("quem já está em Follow-up fica", (await fase(e)) === "FOLLOW_UP", await fase(e));

  const parados = (await db.query(`
    select count(*)::int n from empresarial.commercial_leads l
     where l.stage in ('CAPTURE','CONTACT','MEETING_SCHEDULED','PRESENTED','PROPOSAL_SENT')
       and exists (select 1 from empresarial.lead_dispatches d where d.lead_id = l.id and 'CONTRACT' = any (d.items))`)).rows[0].n;
  confere("ninguém com contrato enviado parado antes do Follow-up", parados === 0, String(parados));
} finally {
  await db.query("rollback");
  await db.end();
}
console.log(`\n${ok} certo(s), ${falhas} falha(s). (transação desfeita)`);
process.exit(falhas ? 1 : 0);
