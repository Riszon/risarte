import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { valorDoCartao } from "@/lib/valor-do-cartao";

const ler = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

// AP240 (OC-00061): o cartão do quadro Comercial mostra o valor GRAVADO da
// negociação. Devolvida = rodada anterior; a tela tem de dizer isso.
describe("valor do cartão do Comercial (AP240)", () => {
  it("devolvida mostra o valor com o aviso de que falta salvar", () => {
    expect(valorDoCartao("devolvida", 51455)).toEqual({
      cents: 51455,
      aviso: "rodada anterior · falta salvar",
    });
  });

  it("outras situações mostram o valor sem aviso", () => {
    expect(valorDoCartao("em_negociacao", 67655)).toEqual({ cents: 67655, aviso: null });
    expect(valorDoCartao("aceita", 67655)).toEqual({ cents: 67655, aviso: null });
  });

  it("sem valor não mostra nada", () => {
    expect(valorDoCartao("devolvida", null)).toBeNull();
    expect(valorDoCartao("em_negociacao", 0)).toBeNull();
  });

  it("o cartão usa a regra e recebe a situação da negociação", () => {
    expect(ler("src/app/(app)/comercial/kanban-board.tsx")).toContain(
      "valorDoCartao(card.negotiationStatus, card.finalCents)"
    );
    expect(ler("src/app/(app)/comercial/page.tsx")).toContain(
      "negotiationStatus: neg?.status ?? null"
    );
  });
});

// AP241 (OC-00060): sem dentista sugerido, a margem estima o repasse pelo
// MAIOR nível (decisão do dono). As três estimativas passam pela mesma conta.
describe("repasse estimado na margem (AP241)", () => {
  const sql = ler("supabase/migrations/0449_margem_repasse_pelo_maior_nivel.sql");

  it("a conta do item usa o nível mais caro quando não há dentista", () => {
    expect(sql).toMatch(/select max\(r\.amount_cents\) into v_amount/);
    expect(sql).toContain("public.payout_rate_by_level(p_procedure_id, l.id, p_clinic_id, p_date)");
    expect(sql).toMatch(/c\.no_payout/);
  });

  it("total da opção, item a item e venda direta usam a mesma conta", () => {
    for (const fn of [
      "_estimated_option_payout_raw",
      "estimated_option_payout_by_item",
      "_estimated_direct_sale_payout_raw",
    ]) {
      const corpo = sql.split(`function public.${fn}(`)[1]?.split("$$;")[0] ?? "";
      expect(corpo, fn).toContain("public._estimated_item_payout(");
      expect(corpo, fn).not.toContain("payout_rate_for(");
    }
  });

  it("a conta interna não responde a quem está logado", () => {
    expect(sql).toMatch(
      /revoke execute on function public\._estimated_item_payout\(uuid, uuid, uuid, date\)\s+from public, anon, authenticated/
    );
  });
});

// 0450 (decisão do dono, 20/12/2026): sem dentista, o MAIOR entre o nível mais
// caro e o repasse padrão do procedimento (o de quem não tem nível). A 0450 é
// a versão mais nova de `_estimated_item_payout`.
describe("repasse estimado: o maior entre o nível e o padrão (0450)", () => {
  const sql = ler("supabase/migrations/0450_margem_repasse_maior_entre_nivel_e_padrao.sql");
  const corpo = sql.split("function public._estimated_item_payout(")[1]?.split("$$;")[0] ?? "";

  it("compara o nível mais caro com o padrão do procedimento e fica com o maior", () => {
    expect(corpo).toMatch(/select max\(r\.amount_cents\) into v_nivel/);
    expect(corpo).toContain("public.payout_rate_for(p_procedure_id, null, p_clinic_id, p_date)");
    expect(corpo).toContain("return greatest(coalesce(v_nivel, 0), coalesce(v_padrao, 0));");
    expect(corpo).toMatch(/c\.no_payout/);
  });

  it("continua fechada para quem está logado", () => {
    expect(sql).toMatch(
      /revoke execute on function public\._estimated_item_payout\(uuid, uuid, uuid, date\)\s+from public, anon, authenticated/
    );
  });
});
