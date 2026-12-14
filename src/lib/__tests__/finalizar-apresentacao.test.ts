import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ROTULO_FINALIZAR,
  SEM_RESUMO,
  SEM_RESUMO_NO_QUADRO,
  podeFinalizarApresentacao,
  recusaDaFinalizacao,
  resumoPreenchido,
} from "@/lib/finalizar-apresentacao";

// AP206, correção de 14/12/2026 (decisão do dono): o cliente sai de "Em
// atendimento" quando a apresentação é FINALIZADA, não só no aceite; e
// finalizar exige SEMPRE o resumo.
//
// O comportamento no banco foi provado em transação desfeita no treino
// (docs/comercial/ensaio-0445.sql, 10 conferências; sem a migração, 4 falham).

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("finalizar a apresentação — a regra da tela", () => {
  it("espaço em branco não é resumo", () => {
    expect(resumoPreenchido(null)).toBe(false);
    expect(resumoPreenchido("")).toBe(false);
    expect(resumoPreenchido("  \n\t ")).toBe(false);
    expect(resumoPreenchido("Cliente quer começar pelos implantes.")).toBe(true);
  });
  it("o botão só aparece com a apresentação acontecendo, para quem edita", () => {
    expect(podeFinalizarApresentacao("acontecendo_agora", true)).toBe(true);
    expect(podeFinalizarApresentacao("acontecendo_agora", false)).toBe(false);
    expect(podeFinalizarApresentacao("a_apresentar", true)).toBe(false);
    expect(podeFinalizarApresentacao("apresentado", true)).toBe(false);
  });
  it("traduz as recusas do banco; o que não conhece devolve nulo", () => {
    expect(recusaDaFinalizacao("SUMMARY_REQUIRED")).toBe(SEM_RESUMO);
    expect(recusaDaFinalizacao("SUMMARY_REQUIRED", "quadro")).toBe(SEM_RESUMO_NO_QUADRO);
    expect(recusaDaFinalizacao("P0001: NOT_CALLER")).toMatch(/Quem chamou o cliente/);
    expect(recusaDaFinalizacao("outra coisa")).toBeNull();
  });
});

describe("0445 — o banco recusa finalizar sem o resumo", () => {
  const MIG = ler("supabase/migrations/0445_finalizar_apresentacao_exige_resumo.sql");
  const corpo = MIG.slice(MIG.indexOf("create or replace function public.commercial_card_finish_requires_summary"));

  it("gatilho no cartão do funil, ANTES da mudança de etapa", () => {
    expect(MIG).toMatch(
      /create trigger commercial_cards_finish_requires_summary\s+before update of stage on public\.commercial_cards\s+for each row execute function public\.commercial_card_finish_requires_summary\(\)/
    );
  });
  it("só confere a PASSAGEM para apresentado (follow-up, cancelado e perdido não exigem)", () => {
    expect(corpo).toMatch(
      /if not \(new\.stage = 'apresentado' and old\.stage is distinct from 'apresentado'\) then\s+return new;/
    );
  });
  it("resumo em branco não vale, na venda e no complemento", () => {
    expect(corpo).toMatch(/from public\.commercial_presentations p\s+where p\.client_id = new\.client_id\s+and coalesce\(btrim\(p\.summary\), ''\) <> ''/);
    expect(corpo).toMatch(/from public\.plan_complement_presentations c\s+where c\.client_id = new\.client_id\s+and coalesce\(btrim\(c\.summary\), ''\) <> ''/);
  });
  it("sem resumo, recusa", () => {
    expect(corpo).toMatch(/raise exception 'SUMMARY_REQUIRED';\s+end;/);
  });
  it("a função não fica aberta pela API", () => {
    expect(MIG).toMatch(
      /revoke execute on function public\.commercial_card_finish_requires_summary\(\)\s+from public, anon, authenticated;/
    );
  });
  it("não mexe em dado ao rodar", () => {
    const fora = MIG.slice(0, MIG.indexOf("create or replace function")) + MIG.slice(MIG.indexOf("revoke execute"));
    expect(fora.replace(/--[^\n]*/g, "")).not.toMatch(/\b(update|delete|truncate)\b\s+(public\.|from)/i);
  });
});

describe("finalizar a apresentação — as telas", () => {
  const cockpit = ler("src/app/(app)/comercial/[clientId]/actions.ts");
  const acao = cockpit.slice(cockpit.indexOf("export async function finishPresentation"));
  const quadro = ler("src/app/(app)/comercial/actions.ts");

  it("o cockpit recusa sem resumo ANTES de salvar ou mover", () => {
    const recusa = acao.indexOf("if (!resumoPreenchido(input.summary)) return { ok: false, error: SEM_RESUMO }");
    expect(recusa).toBeGreaterThan(-1);
    expect(recusa).toBeLessThan(acao.indexOf("saveCommercialPresentation("));
    expect(acao.indexOf("saveCommercialPresentation(")).toBeLessThan(acao.indexOf('"commercial_set_stage"'));
  });
  it("finalizar leva o cartão para apresentado (é o que conclui o atendimento)", () => {
    expect(acao).toMatch(/p_stage: "apresentado"/);
    expect(acao).toMatch(/revalidatePath\("\/atendimento"\)/);
  });
  it("o quadro também confere o resumo ao finalizar e traduz a recusa do banco", () => {
    expect(quadro).toMatch(/if \(stage === "apresentado"\) \{[\s\S]*?SEM_RESUMO_NO_QUADRO/);
    expect(quadro).toMatch(/recusaDaFinalizacao\(m, "quadro"\)/);
  });
  it("o botão do cockpit e o item do quadro usam o mesmo nome", () => {
    expect(ROTULO_FINALIZAR).toBe("Finalizar apresentação");
    expect(ler("src/app/(app)/comercial/kanban-board.tsx")).toMatch(/\{ROTULO_FINALIZAR\}/);
    expect(ler("src/app/(app)/comercial/[clientId]/presentation-workspace.tsx")).toMatch(/\{ROTULO_FINALIZAR\}/);
  });
});
