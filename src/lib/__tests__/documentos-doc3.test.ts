import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BANDA_ROTULO,
  BANDA_TOM,
  LIMITE_DO_DOSSIE,
  ORGAOS,
  ORGAO_ROTULO,
  colunasDoMapa,
  filtrarUnidades,
  formatoQueEntra,
  fraseDaCor,
  lerNota,
  lerOrgao,
  oQueFazerAgora,
  ordenarUnidades,
  planoDoDossie,
  pontosSemanais,
  resumoDaRede,
  type ItemDoDossie,
  type Nota,
  type UnidadeNoPainel,
} from "@/lib/documentos/nota";
import { SITUACAO_ROTULO } from "@/lib/documentos/regras";

// DOC3 (5003): painéis e nota. A conta é do banco; aqui, o que a tela faz com
// ela, e as réguas que prendem a tela ao banco.
const sql = readFileSync("supabase/migrations/5003_documentos_paineis_e_nota.sql", "utf8").replace(/\r\n/g, "\n");
const sql5002 = readFileSync("supabase/migrations/5002_documentos_validade_e_alertas.sql", "utf8").replace(/\r\n/g, "\n");

function corpo(fonte: string, funcao: string): string {
  const i = fonte.indexOf(`function public.${funcao}(`);
  expect(i, `função ${funcao}`).toBeGreaterThan(-1);
  return fonte.slice(i, fonte.indexOf("\n$$;", i));
}

const nota = (p: Partial<Nota>): Nota => ({
  score: 80,
  band: "amarelo",
  earned: 8,
  possible: 10,
  counts: { em_dia: 0, a_vencer: 0, em_renovacao: 0, em_conferencia: 0, pendente: 0, devolvido: 0, vencido: 0, nao_se_aplica: 0 },
  categories: [],
  critical: [],
  ...p,
});

describe("a conta é do banco, e uma só", () => {
  it("F1, F2 e a decisão 8 estão na conta do banco", () => {
    expect(corpo(sql, "_doc_earned")).toContain("when p_situacao = 'em_renovacao' then p_criticality::numeric / 2");
    expect(corpo(sql, "_doc_possible")).not.toContain("em_conferencia");
    expect(corpo(sql, "_doc_possible")).not.toContain("nao_se_aplica");
    expect(corpo(sql, "_doc_band")).toContain("when p_critical_failing or p_score < 70 then 'vermelho'");
    expect(corpo(sql, "_doc_band")).toContain("when p_score >= 90 then 'verde'");
    expect(corpo(sql, "_doc_score_of")).toContain("(r.criticality = 5 and r.situacao in ('vencido', 'pendente', 'devolvido')) as falha");
  });
  it("a nota de agora e a fotografia leem a MESMA conta sobre o MESMO checklist", () => {
    expect(corpo(sql, "_doc_score_rows")).toContain("from public._doc_checklist_raw(p_clinic_id) r");
    expect(corpo(sql, "doc_score_now")).toContain("public._doc_score_of(public._doc_score_rows(p_clinic_id))");
    expect(corpo(sql, "_doc_snapshot_clinic")).toContain("from public._doc_score_of(v_rows) s");
    expect(corpo(sql, "_doc_snapshot_clinic")).toContain("v_rows jsonb := public._doc_score_rows(p_clinic_id)");
  });
  it("a frase da tela diz os mesmos limites do banco", () => {
    expect(fraseDaCor(nota({ band: "vermelho", score: 60 }))).toMatch(/70%/);
    expect(fraseDaCor(nota({ band: "verde", score: 95 }))).toMatch(/90%/);
  });
});

describe("a rotina diária (recriada a partir da 5002)", () => {
  it("grava a fotografia antes dos avisos, sem que um erro pare o outro", () => {
    const novo = corpo(sql, "doc_daily_run");
    expect(novo.indexOf("public._doc_snapshot_all(v_hoje)")).toBeGreaterThan(-1);
    expect(novo.indexOf("public._doc_snapshot_all(v_hoje)")).toBeLessThan(novo.indexOf("1. Protocolos que passaram"));
    expect(novo).toContain("raise warning 'doc_daily_run fotografia: %'");
  });
  it("leva todos os avisos da 5002", () => {
    const novo = corpo(sql, "doc_daily_run");
    for (const chave of ["'caducou:'", "'marco:'", "'vencido:'", "'conferir:'", "'semanal:'"]) {
      expect(corpo(sql5002, "doc_daily_run")).toContain(chave);
      expect(novo).toContain(chave);
    }
  });
});

describe("portas", () => {
  it("as internas não abrem para a API; as portas conferem quem chama", () => {
    for (const f of [
      "_doc_earned(text, integer)",
      "_doc_possible(text, integer)",
      "_doc_band(numeric, integer, boolean)",
      "_doc_score_of(jsonb)",
      "_doc_score_rows(uuid)",
      "_doc_snapshot_clinic(uuid, date)",
      "_doc_snapshot_all(date, uuid[])",
      "_doc_network_scope(uuid[])",
      "doc_daily_run(date)",
    ]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).not.toContain(`grant execute on function public.${f} to authenticated`);
    }
    for (const f of ["doc_network_panel", "doc_network_history", "doc_network_adherence", "doc_network_upcoming", "doc_regularization_stats", "doc_network_snapshot_now"]) {
      expect(corpo(sql, f)).toContain("public.doc_can('acao.documentos.painel_rede', null)");
    }
    for (const f of ["doc_score_now", "doc_score_history", "doc_dossier_items"]) {
      expect(corpo(sql, f)).toContain("public.doc_can('modulo.documentos', p_clinic_id)");
    }
  });
  it("o painel da rede só vê as unidades do alcance da permissão", () => {
    expect(corpo(sql, "doc_network_panel")).toContain("public.doc_clinic_ids('acao.documentos.painel_rede')");
    expect(corpo(sql, "_doc_network_scope")).toContain("public.doc_clinic_ids('acao.documentos.painel_rede')");
  });
  it("o dossiê nunca entrega o nível pessoal", () => {
    expect(corpo(sql, "doc_dossier_items")).toContain("(ck.secrecy <> 'pessoal' and public.doc_can_see_secrecy(ck.secrecy, p_clinic_id)) as vis");
  });
  it("a rota do dossiê só baixa arquivos DEPOIS que o banco devolveu o índice", () => {
    const rota = readFileSync("src/app/(app)/documentos/dossie/route.ts", "utf8");
    expect(rota.indexOf("itensDoDossie(")).toBeGreaterThan(-1);
    expect(rota.indexOf("itensDoDossie(")).toBeLessThan(rota.indexOf("createAdminClient()"));
    expect(rota).toContain('entityType: "doc_dossier"');
  });
});

describe("a tela lê o que o banco devolve", () => {
  it("lerNota converte o texto numérico e tolera faltas", () => {
    const n = lerNota({ score: "72.2", band: "amarelo", earned: "6.5", possible: 9, counts: { em_dia: "2" }, categories: [{ id: "x", name: "S", position: 1, score: "50.0", band: "vermelho" }], critical: [] });
    expect(n?.score).toBe(72.2);
    expect(n?.counts.em_dia).toBe(2);
    expect(n?.counts.vencido).toBe(0);
    expect(n?.categories[0].score).toBe(50);
    expect(lerNota({ score: null, band: "sem_nota", earned: 0, possible: 0 })?.score).toBeNull();
    expect(lerNota(null)).toBeNull();
  });
  it("toda cor tem rótulo e tom", () => {
    for (const b of ["verde", "amarelo", "vermelho", "sem_nota"] as const) {
      expect(BANDA_ROTULO[b]).toBeTruthy();
      expect(BANDA_TOM[b]).toBeTruthy();
    }
  });
  it("a frase cita o primeiro documento crítico", () => {
    const f = fraseDaCor(nota({ band: "vermelho", critical: [{ code: "SOC-04", name: "Alvará de funcionamento", situacao: "vencido" }] }));
    expect(f).toBe("Vermelho: Alvará de funcionamento vencido. Documento que impede a unidade de funcionar.");
    expect(fraseDaCor(nota({ band: "sem_nota", score: null, possible: 0 }))).toMatch(/Nenhum documento exigido/);
  });
});

describe("o que fazer agora", () => {
  it("peso primeiro; no mesmo peso, vencido, devolvido, pendente e a vencer", () => {
    const itens = [
      { type_name: "a", criticality: 1, situacao: "vencido" as const },
      { type_name: "b", criticality: 5, situacao: "a_vencer" as const, days_left: 10 },
      { type_name: "c", criticality: 5, situacao: "pendente" as const },
      { type_name: "d", criticality: 5, situacao: "vencido" as const },
      { type_name: "e", criticality: 3, situacao: "em_dia" as const },
      { type_name: "f", criticality: 3, situacao: "devolvido" as const },
      { type_name: "g", criticality: 5, situacao: "em_renovacao" as const },
    ];
    expect(oQueFazerAgora(itens).map((i) => i.type_name)).toEqual(["d", "c", "b", "f", "a"]);
  });
});

describe("evolução", () => {
  it("um ponto por semana: o último dia de cada semana", () => {
    const p = pontosSemanais([
      { day: "2026-12-14", score: 50 },
      { day: "2026-12-16", score: 55 },
      { day: "2026-12-20", score: 60 },
      { day: "2026-12-21", score: 70 },
    ]);
    expect(p).toEqual([
      { day: "2026-12-20", score: 60 },
      { day: "2026-12-21", score: 70 },
    ]);
  });
});

describe("dossiê", () => {
  const base: ItemDoDossie = {
    type_code: "SAN-01",
    type_name: "Licença sanitária",
    criticality: 5,
    situacao: "em_dia",
    motivo: null,
    document_code: "DOC-000001",
    valid_until: "2027-06-01",
    visible: true,
    file_path: "c/d/v.pdf",
    file_name: "licenca.pdf",
    file_mime: "application/pdf",
    file_size: 1000,
    has_text: false,
    renewal_number: null,
    renewal_file_path: null,
    renewal_file_mime: null,
    renewal_file_size: null,
  };
  it("em dia entra; vencido, pendente e restrito ficam só no índice, com o motivo", () => {
    const { linhas, total } = planoDoDossie([
      base,
      { ...base, type_code: "B", situacao: "vencido" },
      { ...base, type_code: "C", situacao: "pendente", file_path: null },
      { ...base, type_code: "D", visible: false, file_path: null },
      { ...base, type_code: "E", situacao: "nao_se_aplica", motivo: "Sem raio X" },
    ], "2026-12-16");
    expect(linhas[0].anexos).toHaveLength(1);
    expect(linhas[1].anexos).toHaveLength(0);
    expect(linhas[1].nota).toBe("Não incluído no dossiê.");
    expect(linhas[2].nota).toBe("Ainda não enviado.");
    expect(linhas[3].nota).toMatch(/Sob guarda da unidade/);
    expect(linhas[4].nota).toBe("Motivo: Sem raio X.");
    expect(total).toBe(1000);
  });
  it("em renovação entra o protocolo junto com a versão atual, vencida ou não conforme a data (AP228)", () => {
    const renovando = { ...base, situacao: "em_renovacao" as const, valid_until: "2027-02-13", renewal_number: "P-1", renewal_file_path: "c/d/p.pdf", renewal_file_mime: "application/pdf", renewal_file_size: 200 };
    // Protocolo registrado ANTES do vencimento: o documento ainda vale.
    const antes = planoDoDossie([renovando], "2026-12-16").linhas[0];
    expect(antes.anexos.map((a) => a.titulo)).toEqual(["Protocolo de renovação P-1", "Versão em vigor"]);
    expect(antes.ja_venceu).toBe(false);
    // Depois do vencimento: a versão anterior está vencida.
    const depois = planoDoDossie([renovando], "2027-03-01").linhas[0];
    expect(depois.anexos.map((a) => a.titulo)).toEqual(["Protocolo de renovação P-1", "Versão anterior (vencida)"]);
    expect(depois.ja_venceu).toBe(true);
    // No próprio dia do vencimento o documento ainda vale.
    expect(planoDoDossie([renovando], "2027-02-13").linhas[0].ja_venceu).toBe(false);
  });
  it("a nota não repete a situação que o índice já mostra (AP228)", () => {
    const { linhas } = planoDoDossie([
      { ...base, situacao: "pendente", file_path: null },
      { ...base, situacao: "devolvido", file_path: null },
      { ...base, situacao: "nao_se_aplica", motivo: "Sem raio X" },
      { ...base, situacao: "vencido" },
    ], "2026-12-16");
    for (const l of linhas) {
      const rotulo = SITUACAO_ROTULO[l.situacao];
      expect(l.nota ?? "").not.toMatch(new RegExp(`^${rotulo}`, "i"));
    }
  });
  it("Word e texto do sistema ficam só no índice, apontando a ficha", () => {
    const { linhas } = planoDoDossie([
      { ...base, file_mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", file_name: "pgr.docx" },
      { ...base, file_path: null, file_mime: null, has_text: true },
    ], "2026-12-16");
    expect(linhas[0].anexos).toHaveLength(0);
    expect(linhas[0].nota).toMatch(/pgr\.docx.*DOC-000001/);
    expect(linhas[1].nota).toBe("Texto escrito no sistema: consultar na ficha DOC-000001.");
  });
  it("formatos, órgãos e o limite", () => {
    expect(formatoQueEntra("application/pdf")).toBe("pdf");
    expect(formatoQueEntra("image/jpeg")).toBe("jpg");
    expect(formatoQueEntra("image/png")).toBe("png");
    expect(formatoQueEntra("image/webp")).toBeNull();
    expect(lerOrgao("cro")).toBe("cro");
    expect(lerOrgao("policia")).toBeNull();
    expect(LIMITE_DO_DOSSIE).toBe(40 * 1024 * 1024);
    // Os órgãos da tela são os mesmos que o banco aceita.
    expect(sql).toContain("array['vigilancia', 'cro', 'bombeiros', 'trabalho', 'prefeitura']");
    expect([...ORGAOS].sort()).toEqual(["bombeiros", "cro", "prefeitura", "trabalho", "vigilancia"]);
    for (const o of ORGAOS) expect(ORGAO_ROTULO[o]).toBeTruthy();
  });
  it("F7: as três exceções da Vigilância", () => {
    expect(sql).toContain("where code in ('SOC-04', 'SOC-11', 'CRO-03')");
  });
});

describe("painel da rede", () => {
  const u = (id: string, score: number | null, band: Nota["band"], extra: Partial<UnidadeNoPainel> = {}): UnidadeNoPainel => ({
    clinic_id: id,
    clinic_name: id,
    clinic_type: "franchise_unit",
    state: "PR",
    city: "Londrina",
    day: "2026-12-16",
    computed_at: null,
    nota: score === null && band === "sem_nota" ? nota({ score: null, band, possible: 0 }) : nota({ score, band }),
    ...extra,
  });
  it("pior primeiro: vermelho, amarelo, verde, sem nota", () => {
    const lista = [u("a", 95, "verde"), u("b", 92, "vermelho"), u("c", 50, "vermelho"), u("d", 80, "amarelo"), u("e", null, "sem_nota")];
    expect(ordenarUnidades(lista, "pior").map((x) => x.clinic_id)).toEqual(["c", "b", "d", "a", "e"]);
    expect(ordenarUnidades(lista, "melhor").map((x) => x.clinic_id)).toEqual(["a", "b", "d", "c", "e"]);
  });
  it("filtros e resumo", () => {
    const lista = [u("a", 95, "verde"), u("b", 50, "vermelho", { state: "SP", city: "Santos" }), u("c", null, "sem_nota")];
    expect(filtrarUnidades(lista, { estado: "PR" }).map((x) => x.clinic_id)).toEqual(["a", "c"]);
    expect(filtrarUnidades(lista, { cor: "vermelho" }).map((x) => x.clinic_id)).toEqual(["b"]);
    expect(resumoDaRede(lista)).toEqual({ media: 72.5, verde: 1, amarelo: 0, vermelho: 1, sem_nota: 1 });
  });
  it("as colunas do mapa seguem a ordem do catálogo", () => {
    const lista = [
      u("a", 80, "amarelo", { nota: nota({ categories: [{ id: "2", name: "CRO", position: 4, score: 1, band: "vermelho", earned: 0, possible: 1 }] }) }),
      u("b", 80, "amarelo", { nota: nota({ categories: [{ id: "1", name: "Sanitário", position: 2, score: 1, band: "verde", earned: 1, possible: 1 }] }) }),
    ];
    expect(colunasDoMapa(lista).map((c) => c.name)).toEqual(["Sanitário", "CRO"]);
  });
});
