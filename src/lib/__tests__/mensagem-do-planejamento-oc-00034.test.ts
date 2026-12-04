import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LIMITE_DA_MENSAGEM_CURTA, mensagemPrecisaAbrir } from "@/lib/mensagem-longa";

// OC-00034 (Coordenador de Londrina, 03/12/2026): a mensagem do Centro de
// Planejamento, com 1.255 caracteres, aparecia cortada em uma linha na lista de
// Notificações, e não existia em nenhum outro lugar.

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const m442 = ler("supabase/migrations/0442_mensagem_do_planejamento_no_painel.sql");
const m439 = ler("supabase/migrations/0439_painel_do_coordenador.sql");

function funcao(sql: string, nome: string): string {
  const i = sql.indexOf(`create or replace function public.${nome}(`);
  expect(i, `função ${nome} não achada: não dá para medir`).toBeGreaterThanOrEqual(0);
  const fim = sql.indexOf("\n$$;", i);
  expect(fim).toBeGreaterThan(i);
  return sql.slice(i, fim);
}

describe("OC-00034 — quando a mensagem precisa abrir", () => {
  it("curta e numa linha: não", () => {
    expect(mensagemPrecisaAbrir("Natan — Fotos não ficaram salvas na Skycam.")).toBe(false);
    expect(mensagemPrecisaAbrir("")).toBe(false);
    expect(mensagemPrecisaAbrir(null)).toBe(false);
  });
  it("longa ou com quebra de linha: sim", () => {
    expect(mensagemPrecisaAbrir("x".repeat(LIMITE_DA_MENSAGEM_CURTA + 1))).toBe(true);
    expect(mensagemPrecisaAbrir("Dr. Gustavo, tudo bem?\n\n1. Radiografias")).toBe(true);
  });
});

describe("OC-00034 — as telas", () => {
  it("a lista de Notificações não corta o texto do aviso em uma linha", () => {
    const lista = ler("src/app/(app)/notificacoes/notification-list.tsx");
    expect(lista).toContain("<MensagemLonga texto={notification.body}");
    expect(lista).not.toMatch(/truncate[^"]*"[^>]*>\s*\{notification\.body\}/);
  });
  it("o painel mostra a mensagem na fila do Centro de Planejamento", () => {
    const painel = ler("src/app/(app)/coordenador/painel.tsx");
    expect(painel).toMatch(/fila === "planejamento" && i\.motivo[\s\S]{0,200}<MensagemLonga texto=\{i\.motivo\}/);
  });
});

describe("0442 — a mensagem guardada e lida pelo painel", () => {
  it("a devolução grava a mensagem na passagem de fase aberta, antes do teste do clique duplo", () => {
    const f = funcao(m442, "notify_case_returned");
    const grava = f.indexOf("set return_reason = v_reason");
    expect(grava).toBeGreaterThan(0);
    expect(grava).toBeLessThan(f.indexOf("Clique duplo não avisa duas vezes"));
  });
  it("o painel recriado é o da 0439 mais o campo motivo, e nada mais", () => {
    const novo = funcao(m442, "coordinator_panel");
    const antigo = funcao(m439, "coordinator_panel");
    expect(novo).toContain("as motivo");
    const semMotivo = novo.replace(
      /,\n\s+-- 0442 \(OC-00034\)[\s\S]*?as motivo/,
      ""
    );
    expect(semMotivo).toBe(antigo);
  });
  it("preencher as devoluções em aberto só mexe na coluna nova", () => {
    expect(m442).toMatch(/update public\.journey_phase_history h\s+set return_reason = x\.motivo/);
    expect(m442).toContain("h2.return_reason is null");
    expect(m442).not.toMatch(/\b(delete from|truncate|drop table)\b/i);
  });
});
