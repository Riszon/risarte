import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SITUACAO_ROTULO,
  SITUACAO_TOM,
  SITUACOES,
  ehUltimoMarco,
  lerAntecedencias,
  marcoDeAviso,
  mensagemDoBanco,
  mesPorExtenso,
  noFiltroDeVencimento,
  normalizarSituacao,
  porMes,
  resumoDoChecklist,
} from "@/lib/documentos/regras";

// DOC2 (5002): validade e alertas. As regras da tela e o que elas espelham do banco.
const sql = readFileSync("supabase/migrations/5002_documentos_validade_e_alertas.sql", "utf8").replace(/\r\n/g, "\n");
const HOJE = "2026-12-15";

function corpo(funcao: string): string {
  const i = sql.indexOf(`function public.${funcao}(`);
  expect(i, `função ${funcao} na 5002`).toBeGreaterThan(-1);
  return sql.slice(i, sql.indexOf("\n$$;", i));
}

describe("situações", () => {
  it("toda situação do banco tem rótulo e cor na tela", () => {
    const doBanco = [...corpo("_doc_checklist_raw").matchAll(/then '([a-z_]+)'/g)].map((m) => m[1]);
    const situacoes = new Set(doBanco);
    for (const s of situacoes) {
      if (s === "devolvida") continue; // estado da conferência, não situação
      expect(SITUACOES).toContain(s);
    }
    for (const s of SITUACOES) {
      expect(SITUACAO_ROTULO[s]).toBeTruthy();
      expect(SITUACAO_TOM[s]).toBeTruthy();
    }
  });
  it("o nome antigo \"enviado\" vira em dia; desconhecido nunca vira em dia", () => {
    expect(normalizarSituacao("enviado")).toBe("em_dia");
    expect(normalizarSituacao("a_vencer")).toBe("a_vencer");
    expect(normalizarSituacao("qualquer")).toBe("pendente");
    expect(normalizarSituacao(null)).toBe("pendente");
  });
  it("exigidos não contam dispensa, o que não vale ali, nem o que está em implantação (DOC5a)", () => {
    const r = resumoDoChecklist(SITUACOES.map((situacao) => ({ situacao })));
    expect(r.exigidos).toBe(SITUACOES.length - 3);
    expect(r.em_renovacao).toBe(1);
  });
});

describe("E1: enquanto a versão nova espera a conferência, vale a anterior", () => {
  it("só a versão que não precisa de conferência vira a atual no envio", () => {
    const c = corpo("doc_register_version");
    expect(c).toContain("v_review := v_type.criticality = 5;");
    expect(c).toMatch(/if not v_review then\n\s+update public\.doc_documents set current_version_id = v_version/);
  });
  it("aceitar não volta para uma versão mais velha que a atual", () => {
    expect(corpo("doc_review_version")).toContain("if v_cur_no is null or v_cur_no < v_v.version_no then");
  });
});

describe("E2: quem confere", () => {
  it("quem enviou não confere a própria versão, exceto o Admin Master (como o AP223)", () => {
    const c = corpo("doc_review_version");
    expect(c).toContain("if v_v.created_by = v_uid and not public.is_admin_master() then");
    expect(c).toContain("raise exception 'OWN_VERSION'");
    expect(c).toContain("public.doc_can('acao.documentos.conferir', v_doc.clinic_id)");
  });
  it("devolver exige o motivo, no banco e na tabela", () => {
    expect(corpo("doc_review_version")).toContain("if not p_accept and length(btrim(coalesce(p_note, ''))) < 5 then");
    expect(sql).toContain("check (decision = 'aceita' or length(btrim(coalesce(note, ''))) >= 5)");
  });
});

describe("E3: avisos", () => {
  it("todo aviso passa pela porta única e só uma vez por fato", () => {
    const fora = sql.replace(corpo("_doc_notify"), "");
    expect(fora).not.toMatch(/insert into public\.notifications/);
    expect(corpo("_doc_notify")).toContain("on conflict (key) do nothing");
  });
  it("quem recebe tem de ver o módulo e o sigilo do tipo na unidade", () => {
    expect(corpo("_doc_unit_recipients")).toContain("public._doc_user_sees_secrecy(c.u,");
    expect(corpo("_doc_conferers")).toContain("public._doc_user_can(c.u, 'acao.documentos.conferir', p_clinic_id)");
  });
  it("a rotina e as contas internas não abrem para a API", () => {
    for (const f of [
      "doc_daily_run(date)",
      "_doc_notify(text, text, uuid, uuid, uuid[], text, text, text)",
      "_doc_checklist_raw(uuid)",
      "_doc_user_clinic_ids(uuid, text)",
      "_doc_user_can(uuid, text, uuid)",
      "_doc_user_sees_secrecy(uuid, text, uuid)",
    ]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).not.toContain(`grant execute on function public.${f} to authenticated`);
    }
  });
  it("a tela, o calendário e a rotina leem a MESMA conta do checklist", () => {
    expect(corpo("doc_checklist")).toContain("from public._doc_checklist_raw(p_clinic_id) r");
    expect(corpo("doc_upcoming")).toContain("from public._doc_checklist_raw(v_c.id) r");
    expect(corpo("doc_daily_run")).toContain("from public._doc_checklist_raw(v_c.id) r");
  });
  it("quem chama e qualquer pessoa usam a mesma conta de permissão", () => {
    expect(corpo("doc_clinic_ids")).toContain("public._doc_user_clinic_ids((select auth.uid()), p_capability)");
    expect(corpo("doc_can")).toContain("public._doc_user_can((select auth.uid()), p_capability, p_clinic_id)");
    expect(corpo("doc_can_see_secrecy")).toContain("public._doc_user_sees_secrecy((select auth.uid()), p_secrecy, p_clinic_id)");
  });
});

describe("marcos de aviso (espelho de doc_daily_run)", () => {
  it("o marco é o menor já alcançado", () => {
    expect(marcoDeAviso([90, 60, 30], 50)).toBe(60);
    expect(marcoDeAviso([90, 60, 30], 90)).toBe(90);
    expect(marcoDeAviso([90, 60, 30], 10)).toBe(30);
    expect(marcoDeAviso([90, 60, 30], 91)).toBeNull();
    expect(marcoDeAviso([], 1)).toBeNull();
    expect(corpo("doc_daily_run")).toContain("select min(x) into v_marco from unnest(v_r.alert_days) x where v_r.valid_until - v_hoje <= x;");
  });
  it("o último marco também avisa o Franqueado", () => {
    expect(ehUltimoMarco([90, 60, 30], 30)).toBe(true);
    expect(ehUltimoMarco([90, 60, 30], 60)).toBe(false);
    expect(corpo("doc_daily_run")).toContain("when v_marco = v_min");
  });
  it("lê a antecedência digitada sem repetir, do maior para o menor", () => {
    expect(lerAntecedencias("30, 90; 60 90 0 400")).toEqual([90, 60, 30]);
  });
  it("E7: a antecedência por tipo", () => {
    expect(sql).toContain("update public.doc_types set alert_days = '{120,90,60,30}'\n where code in ('SAN-01', 'BOM-01', 'BOM-02')");
    expect(sql).toContain("update public.doc_types set alert_days = '{30,10}'\n where code in ('SOC-05', 'SOC-06', 'SOC-07')");
    expect(sql).toContain("update public.doc_types set alert_days = '{10,3}'\n where code = 'SOC-08'");
  });
});

describe("E4: protocolo de renovação", () => {
  it("vale 90 dias e só para documento a vencer ou vencido", () => {
    const c = corpo("doc_attach_renewal");
    expect(c).toContain("v_hoje + 90");
    expect(c).toContain("raise exception 'RENEWAL_NOT_NEEDED'");
    expect(corpo("_doc_checklist_raw")).toContain("rn.status = 'aberto' and rn.expires_on >= v_hoje");
  });
  it("os códigos novos do banco têm texto na tela", () => {
    for (const codigo of [
      "NOT_IN_REVIEW", "SUPERSEDED", "OWN_VERSION", "RENEWAL_NOT_NEEDED", "RENEWAL_EXISTS",
      "NUMBER_REQUIRED", "REQUESTED_ON_REQUIRED", "REQUESTED_IN_FUTURE", "ASSIGNEE_NOT_ALLOWED",
    ]) {
      expect(sql).toContain(`'${codigo}'`);
      expect(mensagemDoBanco(`ERROR: ${codigo}`)).not.toBeNull();
    }
  });
});

describe("vencimentos", () => {
  const item = (situacao: "em_dia" | "a_vencer" | "vencido" | "em_renovacao" | "fora", valid_until: string | null) => ({
    situacao,
    valid_until,
  });
  it("o filtro do checklist", () => {
    expect(noFiltroDeVencimento(item("vencido", "2026-12-01"), "vencidos", HOJE)).toBe(true);
    expect(noFiltroDeVencimento(item("em_renovacao", "2026-12-01"), "vencidos", HOJE)).toBe(false);
    expect(noFiltroDeVencimento(item("a_vencer", "2026-12-31"), "mes", HOJE)).toBe(true);
    expect(noFiltroDeVencimento(item("a_vencer", "2027-01-02"), "mes", HOJE)).toBe(false);
    expect(noFiltroDeVencimento(item("a_vencer", "2027-03-15"), "90", HOJE)).toBe(true);
    expect(noFiltroDeVencimento(item("em_dia", "2027-03-16"), "90", HOJE)).toBe(false);
    expect(noFiltroDeVencimento(item("fora", "2027-01-01"), "90", HOJE)).toBe(false);
  });
  it("o calendário agrupa por mês, com os vencidos à parte", () => {
    const r = porMes([
      item("em_dia", "2027-03-02"),
      item("vencido", "2026-11-01"),
      item("a_vencer", "2027-01-10"),
      item("a_vencer", "2027-01-02"),
    ]);
    expect(r.vencidos.length).toBe(1);
    expect(r.meses.map((m) => m.mes)).toEqual(["2027-01", "2027-03"]);
    expect(r.meses[0].itens.map((i) => i.valid_until)).toEqual(["2027-01-02", "2027-01-10"]);
    expect(mesPorExtenso("2027-03")).toBe("março de 2027");
  });
});

describe("catálogo (decisões do dono, 15/12/2026)", () => {
  it("os 8 tipos novos e o FRA-15 entram; o RAD-12 só com extraoral (RDC 1.002/2025, art. 16)", () => {
    for (const codigo of ["SAN-22", "SAN-23", "PES-16", "PES-17", "SOC-14", "SOC-15", "LGP-08", "LGP-09", "FRA-15"]) {
      expect(sql).toContain(`('${codigo}', `);
    }
    expect(sql).toContain("set requires_characteristic = 'raio_x_extraoral'");
    expect(sql).toMatch(/where code = 'FRA-13' and name = 'Seguros; relatório de supervisão de campo'/);
  });
});
