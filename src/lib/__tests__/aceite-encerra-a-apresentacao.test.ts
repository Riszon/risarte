import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// AP206 (11/12/2026, produção): a apresentação comercial ficava "Em
// atendimento" depois do aceite da negociação, até a venda ser concluída.
//
// O comportamento no banco foi provado em transação desfeita no treino
// (docs/comercial/ensaio-0444.sql, 10 conferências; sem a migração, 5 falham).
// Estas réguas prendem o TEXTO que garante isso.

const MIG = readFileSync(
  join(process.cwd(), "supabase/migrations/0444_aceite_encerra_a_apresentacao.sql"),
  "utf8"
).replace(/\r\n/g, "\n");
const corpo = MIG.slice(MIG.indexOf("create or replace function public.negotiation_accept_ends_presentation"));

describe("0444 — o aceite da negociação encerra a apresentação", () => {
  it("gatilho na negociação, na mudança de situação", () => {
    expect(MIG).toMatch(
      /create trigger plan_negotiations_accept_ends_presentation\s+after update of status on public\.plan_negotiations\s+for each row execute function public\.negotiation_accept_ends_presentation\(\)/
    );
  });
  it("só age quando a negociação PASSA a aceita", () => {
    expect(corpo).toMatch(/if not \(new\.status = 'aceita' and old\.status is distinct from 'aceita'\) then\s+return new;/);
  });
  it("só encerra apresentação comercial que está em atendimento", () => {
    expect(corpo).toMatch(/a\.client_id = new\.client_id\s+and a\.type = 'commercial_presentation'\s+and a\.attendance = 'in_service'/);
  });
  it("encerra mesmo quando quem aceita não chamou o cliente", () => {
    expect(corpo).toMatch(/if sqlerrm like '%NOT_CALLER%' then\s+update public\.appointments\s+set attendance = 'done'/);
  });
  it("nunca derruba o aceite: todo erro vira aviso", () => {
    expect(corpo).toMatch(/exception\s+when others then\s+raise warning 'negotiation_accept_ends_presentation: %', sqlerrm;\s+return new;/);
  });
  it("a função não fica aberta pela API", () => {
    expect(MIG).toMatch(
      /revoke execute on function public\.negotiation_accept_ends_presentation\(\)\s+from public, anon, authenticated;/
    );
  });
  it("não mexe em dado ao rodar (nenhum update ou delete fora da função)", () => {
    const fora = MIG.slice(0, MIG.indexOf("create or replace function")) + MIG.slice(MIG.indexOf("revoke execute"));
    const semComentario = fora.replace(/--[^\n]*/g, "");
    expect(semComentario).not.toMatch(/\b(update|delete|truncate)\b\s+(public\.|from)/i);
  });
});
