import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// AP207: "Iniciar follow-up" (commercial_start_followup) levava o cartão para
// Follow-up sem encerrar o atendimento da apresentação — o cliente ficava
// "Em atendimento" e o consultor preso. A 0446 põe na função a mesma regra de
// encerramento do commercial_set_stage (0293).
//
// O comportamento no banco foi provado em transação desfeita no treino
// (docs/comercial/ensaio-0446.sql, 11 conferências; sem a migração, 2 falham).

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

/** Tira os comentários do SQL: a régua lê o comando, não a explicação dele. */
const semComentarios = (sql: string) => sql.replace(/--[^\n]*/g, "");

describe("0446 — iniciar follow-up encerra a apresentação que estava acontecendo", () => {
  const MIG = semComentarios(ler("supabase/migrations/0446_follow_up_encerra_a_apresentacao.sql"));
  const inicio = MIG.indexOf("create or replace function public.commercial_start_followup");
  const corpo = MIG.slice(inicio, MIG.indexOf("revoke execute", inicio));

  it("a migração recria a função (a régua achou o que medir)", () => {
    expect(inicio).toBeGreaterThan(-1);
    expect(corpo.length).toBeGreaterThan(500);
  });
  it("procura SÓ a apresentação comercial em atendimento (a espera não é tocada)", () => {
    expect(corpo).toMatch(
      /from public\.appointments a\s+where a\.client_id = p_client_id\s+and a\.type = 'commercial_presentation'\s+and a\.attendance = 'in_service'/
    );
  });
  it("encerra pela porta de sempre (quem chamou conclui), nunca mexendo direto no agendamento", () => {
    expect(corpo).toMatch(/if v_appt is not null then\s+perform public\.update_attendance\(v_appt, 'done'\);/);
    expect(corpo).not.toMatch(/update public\.appointments/);
  });
  it("continua conferindo quem chama e gravando o follow-up", () => {
    expect(corpo).toMatch(/if not public\.commercial_is_team\(v_clinic\) then raise exception 'NOT_ALLOWED'/);
    expect(corpo).toMatch(/set stage = 'follow_up'/);
    expect(corpo).toMatch(/'follow_up_iniciado'/);
  });
  it("fechada para quem não está logado; aberta só a logados", () => {
    expect(MIG).toMatch(
      /revoke execute on function public\.commercial_start_followup\(uuid\)\s+from public, anon, authenticated;\s*grant execute on function public\.commercial_start_followup\(uuid\) to authenticated;/
    );
  });
});

describe("a tela traduz a recusa de quem não chamou", () => {
  it("startFollowup passa o erro pelo mesmo tradutor do quadro", () => {
    const acoes = ler("src/app/(app)/comercial/actions.ts");
    const trecho = acoes.slice(acoes.indexOf("export async function startFollowup"));
    expect(trecho.slice(0, 700)).toMatch(/rpc\("commercial_start_followup"/);
    expect(trecho.slice(0, 700)).toMatch(/mapError\(error\.message\)/);
    expect(acoes).toMatch(/recusaDaFinalizacao\(/);
  });
});
