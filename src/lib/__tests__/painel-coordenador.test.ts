import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  acoesDaLista,
  filaAtrasada,
  filaInicial,
  FILAS,
  haDiasUteis,
  linhaDaFila,
  MOTIVO_DA_LISTA,
  pct,
  periodoDoPainel,
  resumoDaFila,
  totalDePendencias,
  type ChaveDaFila,
  type ItemDaFila,
} from "@/lib/painel-coordenador";
import { CAPACIDADES } from "@/lib/permissions";

// O PAINEL DO COORDENADOR (0439). O risco de um painel é mostrar um número
// que a lista de trás não confirma, ou abrir a quem não devia. Esta régua
// prende as duas coisas e as regras de prioridade da tela.

const s39 = readFileSync(
  join(process.cwd(), "supabase/migrations/0439_painel_do_coordenador.sql"),
  "utf8"
).replace(/\r\n/g, "\n");
const fn = (nome: string) => {
  const i = s39.indexOf(`create or replace function public.${nome}(`);
  expect(i, `a 0439 não cria ${nome}: não dá para medir`).toBeGreaterThanOrEqual(0);
  return s39.slice(i, s39.indexOf("\n$$;", i));
};
const painel = fn("coordinator_panel");
const lista = fn("coordinator_panel_list");

describe("0439 — quem vê e o que não sai", () => {
  it("só o Coordenador e o Gerente da unidade (e o Admin Master)", () => {
    const g = fn("_painel_coord_pode");
    expect(g).toContain("array['clinical_coordinator', 'unit_manager']::public.user_role[]");
    expect(painel).toContain("if not public._painel_coord_pode(p_clinic_id) then raise exception 'NOT_ALLOWED'");
    expect(lista).toContain("if not public._painel_coord_pode(p_clinic_id) then raise exception 'NOT_ALLOWED'");
  });
  it("as portas fecham para quem não está logado; as regras internas não são portas", () => {
    for (const f of ["coordinator_panel", "coordinator_panel_list", "_painel_coord_pode", "_painel_sem_horario"]) {
      expect(s39).toMatch(new RegExp(`revoke execute on function public\\.${f}\\([^)]*\\) from public, anon, authenticated;`));
    }
    expect(s39).not.toMatch(/grant execute on function public\._painel_/);
  });
  it("só leitura e sem dinheiro", () => {
    expect(s39).not.toMatch(/\b(insert into|update|delete from)\s+public\.(?!permission_matrix)/);
    expect(painel + lista).not.toMatch(/_cents|amount/);
    expect(painel).toContain("stable");
  });
  it("a permissão do menu existe no código e na matriz, com o mesmo padrão", () => {
    const cap = CAPACIDADES.find((c) => c.id === "modulo.painel_coordenador");
    expect(cap?.padrao).toEqual(["clinical_coordinator", "unit_manager"]);
    expect(s39).toContain("('modulo.painel_coordenador', 'clinical_coordinator')");
    expect(s39).toContain("('modulo.painel_coordenador', 'unit_manager')");
    expect(s39).toContain("if exists (select 1 from public.permission_matrix) then");
  });
});

describe("0439 — as filas e os números", () => {
  it("toda fila da tela existe no banco, e o contrário", () => {
    const doBanco = [...painel.matchAll(/^\s{4}'([a-z]+)', coalesce\(\(/gm)].map((m) => m[1]).sort();
    expect(doBanco).toEqual(FILAS.map((f) => f.chave).sort());
  });
  it("planos: enviados e não substituídos, com os dias úteis da unidade", () => {
    expect(painel).toContain("tp.status = 'submitted' and tp.superseded_at is null");
    expect(painel).toContain("public.clinic_business_days_between(p_clinic_id");
  });
  it("as tarefas do fim: só a decisão líder (uma por cliente)", () => {
    expect(painel.match(/f\.grouped_into is null/g)?.length).toBe(3);
    expect(painel).toContain("t.status = 'contato'");
    expect(painel).toContain("pc.risks_required and pc.risks_registered_at is null");
  });
  it("\"sem horário\": o número e a lista usam a MESMA regra", () => {
    expect(painel).toContain("from public._painel_sem_horario(p_clinic_id)");
    expect(lista).toContain("from public._painel_sem_horario(p_clinic_id) s");
    expect(painel).toContain("from public._sem_proximo_passo(p_clinic_id)");
    expect(lista).toContain("from public._sem_proximo_passo(p_clinic_id) x");
    expect(fn("_painel_sem_horario")).toContain("and not public._tem_horario_futuro(c.id);");
  });
  it("todo motivo da lista \"sem próximo passo\" tem nome na tela", () => {
    const s27 = readFileSync(join(process.cwd(), "supabase/migrations/0427_fim_do_tratamento_prazos_e_indicadores.sql"), "utf8");
    for (const m of s27.matchAll(/then '([a-z_]+_(?:horario|suspensa|inicio|parado))'/g)) {
      expect(MOTIVO_DA_LISTA[m[1]], m[1]).toBeTruthy();
    }
    expect(MOTIVO_DA_LISTA.sem_tratamento_pendente).toBeTruthy();
  });
});

describe("as regras da tela", () => {
  const item = (o: Partial<ItemDaFila>): ItemDaFila => ({ ref: "r", client_id: "c", nome: "Ana", desde: null, ...o });
  const vazias = Object.fromEntries(FILAS.map((f) => [f.chave, [] as ItemDaFila[]])) as Record<ChaveDaFila, ItemDaFila[]>;
  const agora = Date.parse("2026-11-30T12:00:00-03:00");

  it("abre sozinha a primeira fila com pendência, na ordem de prioridade", () => {
    expect(filaInicial(vazias)).toBe("planos");
    expect(filaInicial({ ...vazias, contatos: [item({})], riscos: [item({})] })).toBe("contatos");
    expect(filaInicial({ ...vazias, decisoes: [item({})], contatos: [item({})] })).toBe("decisoes");
  });
  it("conta as pendências e as filas com item", () => {
    expect(totalDePendencias({ ...vazias, planos: [item({}), item({})], riscos: [item({})] })).toEqual({ total: 3, filas: 2 });
  });
  it("o resumo diz o que mais importa", () => {
    expect(resumoDaFila("planos", [])).toBe("tudo em dia");
    expect(resumoDaFila("planos", [item({ dias_uteis: 4 }), item({ dias_uteis: 1 })])).toBe("1 há 3 dias úteis ou mais");
    expect(resumoDaFila("reavaliacoes", [item({ tem_horario: false }), item({ tem_horario: true })])).toBe("1 sem horário");
    expect(resumoDaFila("contatos", [item({ tipo: "abandono" }), item({ tipo: "fim" })])).toBe("1 de abandono");
  });
  it("planos e decisões com item ficam em destaque; fila vazia, nunca", () => {
    expect(filaAtrasada("planos", [item({})])).toBe(true);
    expect(filaAtrasada("planos", [])).toBe(false);
    expect(filaAtrasada("contatos", [item({})])).toBe(false);
  });
  it("cada linha tem a ação certa", () => {
    const p = linhaDaFila("planos", item({ dias_uteis: 4, complemento: true, quem: "Dr. Pedro" }), agora);
    expect(p.urgente).toBe(true);
    expect(p.selo).toBe("enviado há 4 dias úteis · complemento");
    expect(p.acoes[0]).toMatchObject({ href: "/prontuarios/c?aba=plano", principal: true });
    const r1 = linhaDaFila("reavaliacoes", item({ escopo: "plano", tem_horario: false }), agora);
    expect(r1.acoes.map((a) => a.rotulo)).toEqual(["Avaliar", "Agendar", "Ficha"]);
    const r2 = linhaDaFila("reavaliacoes", item({ escopo: "ortodontia", tem_horario: true }), agora);
    expect(r2.acoes.map((a) => a.rotulo)).toEqual(["Registrar", "Ficha"]);
    expect(linhaDaFila("riscos", item({ ref: "t1", codigo: "CAN-1" }), agora).acoes[1].href).toBe("/cancelamentos/t1/termo");
  });
  it("dias úteis e percentuais", () => {
    expect(haDiasUteis(0)).toBe("hoje");
    expect(haDiasUteis(1)).toBe("há 1 dia útil");
    expect(pct(3, 4)).toBe(75);
    expect(pct(0, 0)).toBeNull();
  });
  it("a lista agenda o tipo certo para a fase", () => {
    const l = { client_id: "c", full_name: "Ana", detail: "sem horário", ref_at: null, ref_date: null };
    expect(acoesDaLista("sem_horario", { ...l, journey_phase: "reevaluation" })[0].href).toContain("tipo=reevaluation");
    expect(acoesDaLista("sem_horario", { ...l, journey_phase: "treatment_start" })[0].href).toContain("tipo=treatment_session");
    expect(acoesDaLista("fecharam", { ...l, journey_phase: "treatment_start" }).map((a) => a.rotulo)).toEqual(["Ficha"]);
  });
  it("o período: mês por padrão, hoje, ou o intervalo válido", () => {
    expect(periodoDoPainel(undefined, undefined, undefined, "2026-11-30")).toMatchObject({ modo: "mes", de: "2026-11-01", ate: "2026-11-30" });
    expect(periodoDoPainel("hoje", undefined, undefined, "2026-11-30")).toMatchObject({ de: "2026-11-30", ate: "2026-11-30" });
    expect(periodoDoPainel("periodo", "2026-10-01", "2026-10-31", "2026-11-30")).toMatchObject({ modo: "periodo", de: "2026-10-01" });
    expect(periodoDoPainel("periodo", "2026-10-31", "2026-10-01", "2026-11-30").modo).toBe("mes");
    expect(periodoDoPainel("periodo", "lixo", "2026-10-01", "2026-11-30").modo).toBe("mes");
  });
});
