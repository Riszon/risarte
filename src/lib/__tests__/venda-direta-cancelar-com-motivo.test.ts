import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MOTIVO_MINIMO, motivoDoCancelamentoVale } from "@/lib/venda-direta-cancelamento";

/**
 * 0451 — cancelar a venda direta: botão à vista e motivo obrigatório
 * (pedido do dono, 21/12/2026).
 */
const raiz = join(__dirname, "..", "..", "..");
const ler = (p: string) => readFileSync(join(raiz, p), "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/0451_venda_direta_cancelar_com_motivo.sql").replace(/--[^\n]*/g, "");
const acoes = ler("src/app/(app)/comercial/venda-direta/actions.ts");
const caixa = ler("src/components/venda-direta/caixa.tsx");
const lista = ler("src/app/(app)/comercial/venda-direta/direct-sale-item.tsx");
const botao = ler("src/components/venda-direta/cancelar-venda.tsx");

describe("0451 — o motivo do cancelamento da venda direta", () => {
  it("a régua: em branco e curto não valem", () => {
    expect(motivoDoCancelamentoVale("")).toBe(false);
    expect(motivoDoCancelamentoVale("    ")).toBe(false);
    expect(motivoDoCancelamentoVale("abc")).toBe(false);
    expect(motivoDoCancelamentoVale(null)).toBe(false);
    expect(motivoDoCancelamentoVale("  cliente errado ")).toBe(true);
    expect(MOTIVO_MINIMO).toBe(5);
  });

  it("o banco recusa sem motivo, com a mesma régua", () => {
    expect(sql).toMatch(/if length\(v_reason\) < 5 then\s+raise exception 'REASON_REQUIRED'/);
  });

  it("a porta chama a função de sempre (as travas não mudam) e grava o motivo depois", () => {
    const chama = sql.indexOf("perform public.cancel_direct_sale(p_sale_id)");
    const grava = sql.indexOf("set cancel_reason");
    expect(chama).toBeGreaterThan(0);
    expect(grava).toBeGreaterThan(chama);
    expect(sql).not.toMatch(/create or replace function public\.cancel_direct_sale\(/);
  });

  it("a porta não responde sem login", () => {
    expect(sql).toContain(
      "revoke execute on function public.cancel_direct_sale_with_reason(uuid, text) from public, anon, authenticated"
    );
  });

  it("o servidor confere o motivo antes de chamar o banco e usa só a porta nova", () => {
    const corpo = acoes.slice(acoes.indexOf("export async function cancelDirectSale("));
    expect(corpo.indexOf("motivoDoCancelamentoVale(motivo)")).toBeLessThan(
      corpo.indexOf('supabase.rpc("cancel_direct_sale_with_reason"')
    );
    expect(corpo.indexOf("motivoDoCancelamentoVale(motivo)")).toBeGreaterThan(0);
    expect(acoes).not.toContain('supabase.rpc("cancel_direct_sale",');
  });

  it("as duas telas usam o botão com motivo, e o do caixa fica fora do 'Mais'", () => {
    expect(caixa).toContain("<CancelarVendaComMotivo isPending={isPending} onConfirm={cancelar} />");
    expect(lista).toContain("<CancelarVendaComMotivo isPending={isPending} onConfirm={cancel} />");
    expect(caixa.indexOf("<CancelarVendaComMotivo")).toBeLessThan(
      caixa.indexOf("Trocar a forma de pagamento\n")
    );
    // Não sobrou o link antigo, sem motivo.
    expect(caixa).not.toMatch(/onClick=\{cancelar\}/);
    expect(lista).not.toMatch(/onClick=\{cancel\}/);
  });

  it("o botão só confirma com o motivo válido", () => {
    expect(botao).toContain("disabled={isPending || !vale}");
    expect(botao).toContain("onConfirm(motivo.trim())");
  });
});
