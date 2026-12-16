// 4034 (spec seção 25): o MED do Pix.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WEBHOOK_EVENTS, WEBHOOK_EVENTS_VERSION } from "@/lib/asaas/api";
import { decidirSplitDoMed, seloDoMed, splitDoMedAtrasado, TIPO_DO_BLOQUEIO } from "@/lib/asaas/med";
import { FILTRO_DO_MED, lerFiltros, rotuloDaSituacao } from "@/lib/finance/painel-cobrancas";

const SQL = readFileSync("supabase/migrations/4034_asa_med_do_pix.sql", "utf8");
const DESFAZER = readFileSync("docs/asaas/desfazer-4034.sql", "utf8");
const ler = (f: string) => readFileSync(f, "utf8");

describe("4034 — os avisos de bloqueio de saldo", () => {
  it("o riSZon passa a assinar o bloqueio e o desbloqueio, e a versão da lista sobe", () => {
    expect(WEBHOOK_EVENTS).toContain("BALANCE_VALUE_BLOCKED");
    expect(WEBHOOK_EVENTS).toContain("BALANCE_VALUE_UNBLOCKED");
    expect(WEBHOOK_EVENTS_VERSION).toBe(5);
  });
  it("os avisos de saldo são tratados antes do filtro dos avisos de cobrança", () => {
    expect(SQL).toContain("if e.event in ('BALANCE_VALUE_BLOCKED', 'BALANCE_VALUE_UNBLOCKED') then\n    return public._gateway_balance_event(e.id);");
    expect(SQL).toContain("raise exception 'ANCORA_FALTANDO: _gateway_apply_event'");
  });
  it("o MED marca a cobrança sem mudar a situação, e um bloqueio por aviso", () => {
    expect(SQL).toContain("update public.charges set med_blocked_at = coalesce(med_blocked_at, now()), med_blocked_cents = v_cents,");
    expect(SQL).not.toMatch(/set status = 'bloqueada_med'/);
    expect(SQL).toContain("event_id bigint not null unique references public.gateway_webhook_events (id)");
    expect(SQL).toContain("on conflict (event_id) do nothing;");
  });
  it("quem é avisado: a cobrança da unidade avisa o Gerente; a da rede, o Empresarial e o bloqueio sem cobrança, não", () => {
    expect(SQL).toContain("v_unidade := c.id is not null and c.source_type not in ('franchise_monthly', 'corporate_implementation', 'corporate_monthly');");
    expect(SQL).toContain("perform public._gateway_notify(e.account_id, 'saldo_bloqueado', e.asaas_event_id, v_clinic, false, true, true,");
  });
});

describe("4034 — a devolução efetivada e o split", () => {
  it("na cobrança marcada, o split fica a conferir; sem MED, o estorno segue como hoje", () => {
    expect(SQL).toContain("update public.charges set med_split_check_since = coalesce(med_split_check_since, now()) where id = c.id;");
    expect(SQL).toMatch(/else\n\s+perform public\._gateway_split_refunded\(c\.id\);\n\s+end if;/);
  });
  it("a decisão: devolvido põe a taxa a cobrar; mantido deixa retida; só uma vez", () => {
    expect(SQL).toMatch(/if p_outcome = 'devolvido' then\n\s+perform public\._gateway_split_refunded\(c\.id\);/);
    expect(SQL).toContain("if not found or c.med_split_check_since is null then return 'nada_a_conferir'; end if;");
  });
  it("lê o split na cobrança do Asaas: devolvido, mantido ou esperar", () => {
    expect(decidirSplitDoMed([{ status: "REFUNDED" }])).toBe("devolvido");
    expect(decidirSplitDoMed([{ status: "CANCELLED" }, { status: "DONE" }])).toBe("devolvido");
    expect(decidirSplitDoMed([{ status: "DONE" }, { status: "DONE" }])).toBe("mantido");
    expect(decidirSplitDoMed([{ status: "AWAITING_CREDIT" }])).toBe("esperar");
    expect(decidirSplitDoMed([])).toBe("esperar");
    expect(decidirSplitDoMed(null)).toBe("esperar");
  });
  it("24 horas sem resposta: o Financeiro confere à mão", () => {
    const agora = new Date("2026-12-16T12:00:00Z");
    expect(splitDoMedAtrasado("2026-12-15T11:59:00Z", agora)).toBe(true);
    expect(splitDoMedAtrasado("2026-12-15T13:00:00Z", agora)).toBe(false);
  });
  it("a rotina de 10 minutos confere o split do MED", () => {
    expect(ler("src/app/api/cron/gateway-regua/route.ts")).toContain("await conferirSplitsDoMed(50)");
    expect(ler("src/lib/asaas/split-servidor.ts")).toContain("rpc(\"_charge_med_split_decide\"");
  });
});

describe("4034 — as telas", () => {
  it("o selo: aberto, liberado e o resultado do split", () => {
    const base = { bloqueadaEm: "2026-12-15T12:00:00Z", valorCents: 5100, liberadaEm: null, splitAConferir: false, splitResultado: null } as const;
    expect(seloDoMed(null)).toBeNull();
    const a = seloDoMed(base)!;
    expect(a.aberto).toBe(true);
    expect(a.rotulo).toBe("Bloqueada pelo MED");
    expect(a.texto).toMatch(/R\$\s51,00/); // o Intl usa espaço fixo entre o R$ e o número
    expect(seloDoMed({ ...base, splitAConferir: true })!.texto).toContain("confere no Asaas");
    expect(seloDoMed({ ...base, splitResultado: "mantido" })!.texto).toContain("ficou retida");
    expect(seloDoMed({ ...base, splitResultado: "devolvido" })!.texto).toContain("conta a pagar");
    const l = seloDoMed({ ...base, liberadaEm: "2026-12-20T12:00:00Z" })!;
    expect(l.aberto).toBe(false);
    expect(l.rotulo).toContain("MED encerrado");
  });
  it("o filtro do Painel entende \"Bloqueadas pelo MED\"", () => {
    expect(lerFiltros({ situacao: FILTRO_DO_MED }).situacoes).toEqual(["bloqueada_med"]);
    expect(rotuloDaSituacao(FILTRO_DO_MED)).toBe("Bloqueadas pelo MED");
    expect(SQL).toContain("or ('bloqueada_med' = any (p_statuses) and ch.med_blocked_at is not null and ch.med_unblocked_at is null))");
  });
  it("as cinco telas mostram o selo, e o Painel mostra o saldo bloqueado", () => {
    expect(ler("src/app/(app)/prontuarios/[id]/cobranca-da-parcela.tsx")).toContain("<SeloDoMed");
    expect(ler("src/app/(app)/financeiro/cobrancas/page.tsx")).toContain("<SeloDoMed");
    expect(ler("src/app/(app)/financeiro/cobrancas/page.tsx")).toContain("gateway_balance_blocks_read");
    expect(ler("src/components/financeiro/cobranca-da-mensalidade.tsx")).toContain("<SeloDoMed");
    expect(ler("src/components/commercial/cobrancas-da-venda.tsx")).toContain("<SeloDoMed");
    expect(ler("src/app/(app)/empresarial/[companyId]/billing-tab.tsx")).toContain("<SeloDoMed");
    expect(TIPO_DO_BLOQUEIO.PIX_INFRACTION).toContain("MED");
  });
  it("as portas: o usuário lê, mas não decide nem processa", () => {
    expect(SQL).toContain("grant execute on function public.charges_med_read(uuid[]) to authenticated;");
    expect(SQL).toContain("revoke execute on function public._charge_med_split_decide(uuid, text) from public, anon, authenticated;");
    expect(SQL).toContain("revoke execute on function public._gateway_balance_event(bigint) from public, anon, authenticated;");
  });
});

describe("4034 — a migração e o desfazer", () => {
  it("acrescenta só a própria linha à lista (a 4031 a 4033 ficam)", () => {
    expect(SQL).not.toContain("create or replace function public.gateway_asaas_migrations()");
    expect(SQL).toContain("('4034', 'O MED do Pix', 'table', 'gateway_balance_blocks', 40)");
    expect(SQL).toContain("as vizinhas_mantidas");
  });
  it("o desfazer para se houver bloqueio ou cobrança marcada, e tira só a linha da 4034", () => {
    expect(DESFAZER).toContain("raise exception 'PARADO: já há bloqueio de saldo registrado");
    expect(DESFAZER).toContain("raise exception 'PARADO: há cobrança marcada pelo MED.");
    expect(DESFAZER).not.toContain("create or replace function public.gateway_asaas_migrations()");
    expect(DESFAZER.match(/select public\._desfazer_4034_troca\(/g)?.length).toBe(6);
  });
});
