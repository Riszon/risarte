import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  OPCOES_MAX,
  OPCOES_MIN,
  PERGUNTA_MAX_LETRAS,
  PERGUNTA_MIN_LETRAS,
  PRAZO_DE_LEITURA_DIAS,
  SERIE_NO_CHECKLIST,
  cienciaDaSerie,
  mensagemDoNormativo,
  percentualDaLeitura,
  piorLeitura,
  problemaDaPergunta,
  textoDaAdocao,
  textoDaLeitura,
  tomDaLeitura,
} from "@/lib/documentos/normativos";
import { CAPACIDADES_POR_ID } from "@/lib/permissions";

// DOC4b (5006): a unidade adota, a pergunta de verificação, a Série no
// checklist e a leitura nos painéis. A verdade é do banco; aqui ficam os
// espelhos e os textos da tela.

const SQL = readFileSync("supabase/migrations/5006_documentos_normativos_adocao.sql", "utf8").replace(/\r\n/g, "\n");

function corpo(nome: string): string {
  const i = SQL.indexOf(`create or replace function public.${nome}(`);
  expect(i, `função ${nome} na 5006`).toBeGreaterThanOrEqual(0);
  const resto = SQL.slice(i);
  return resto.slice(0, resto.indexOf("revoke execute"));
}

describe("a pergunta de verificação (G7)", () => {
  const base = { pergunta: "Qual a temperatura do ciclo?", opcoes: ["90 graus", "121 graus"], certa: 2 };

  it("pronta quando tem texto, de 2 a 6 opções preenchidas e a certa marcada", () => {
    expect(problemaDaPergunta(base)).toBeNull();
    expect(problemaDaPergunta({ ...base, certa: null })).toMatch(/certa/);
    expect(problemaDaPergunta({ ...base, certa: 3 })).toMatch(/certa/);
    expect(problemaDaPergunta({ ...base, opcoes: ["só uma"], certa: 1 })).toMatch(/2 a 6/);
    expect(problemaDaPergunta({ ...base, opcoes: ["a", " "] })).toMatch(/Preencha/);
    expect(problemaDaPergunta({ ...base, opcoes: Array(7).fill("x"), certa: 1 })).toMatch(/2 a 6/);
    expect(problemaDaPergunta({ ...base, pergunta: "Qual" })).toMatch(/Escreva/);
  });

  it("pergunta vazia é \"sem pergunta\" (o banco só exige no crítico, ao enviar)", () => {
    expect(problemaDaPergunta({ pergunta: "  ", opcoes: ["", ""], certa: null })).toBeNull();
  });

  it("espelho do banco: os mesmos limites da tabela e da porta", () => {
    expect(SQL).toContain(`length(btrim(check_question)) between ${PERGUNTA_MIN_LETRAS} and ${PERGUNTA_MAX_LETRAS}`);
    expect(SQL).toContain(`cardinality(check_options) between ${OPCOES_MIN} and ${OPCOES_MAX}`);
    expect(corpo("doc_norm_set_question")).toContain(`cardinality(v_opts) not between ${OPCOES_MIN} and ${OPCOES_MAX}`);
  });

  it("obrigatória no crítico (peso 5 do tipo), no envio", () => {
    expect(corpo("doc_norm_submit")).toMatch(/t\.criticality = 5[\s\S]*raise exception 'QUESTION_REQUIRED'/);
  });

  it("a resposta certa nunca sai para quem lê", () => {
    const visao = SQL.slice(SQL.indexOf("create or replace function public.doc_norm_read_view("));
    const retorno = visao.slice(0, visao.indexOf("language plpgsql"));
    expect(retorno).toContain("check_question text, check_options text[]");
    expect(retorno).not.toContain("check_answer");
    // A pergunta do rascunho, com a resposta, só para quem escreve ou aprova.
    expect(corpo("doc_norm_draft_question")).toContain("public._doc_norm_editor((select auth.uid()))");
  });

  it("resposta errada NÃO é erro: o banco guarda a tentativa e devolve ok = false", () => {
    const c = corpo("doc_norm_confirm_reading");
    expect(c).toContain("insert into public.doc_norm_read_attempts");
    expect(c).toContain("return jsonb_build_object('ok', false, 'attempts', v_tent);");
    // A tentativa vem antes da recusa: um raise desfaria o registro.
    expect(c.indexOf("insert into public.doc_norm_read_attempts")).toBeLessThan(c.indexOf("'ok', false"));
  });

  it("a porta antiga continua, mas pede a resposta quando há pergunta", () => {
    expect(corpo("doc_norm_confirm_read")).toContain("raise exception 'ANSWER_REQUIRED'");
  });

  it("revisão publicada não muda a pergunta; a revisão nova leva a pergunta", () => {
    expect(corpo("_doc_norm_revision_guard")).toContain("new.check_answer is not distinct from old.check_answer");
    expect(corpo("doc_norm_new_revision")).toContain("v_cur.check_question, v_cur.check_options, v_cur.check_answer");
  });
});

describe("a adoção pela unidade (G4)", () => {
  it("o texto da situação", () => {
    expect(textoDaAdocao({ for_patients: false, adopted: true, adopted_rev_no: 2, rev_no: 3 })).toEqual({
      texto: "Adotado (rev. 02)",
      falta: false,
    });
    expect(textoDaAdocao({ for_patients: false, adopted: false, adopted_rev_no: 1, rev_no: 2 }).falta).toBe(true);
    expect(textoDaAdocao({ for_patients: false, adopted: false, adopted_rev_no: 1, rev_no: 2 }).texto).toMatch(/revisão nova/);
    expect(textoDaAdocao({ for_patients: false, adopted: false, adopted_rev_no: null, rev_no: 1 }).texto).toBe("Falta adotar");
    expect(textoDaAdocao({ for_patients: true, adopted: false, adopted_rev_no: null, rev_no: 1 }).falta).toBe(false);
  });

  it("a revisão que pede leitura pede adoção nova; correção não", () => {
    // Vale a adoção de uma revisão igual ou mais nova que a última que exigiu leitura.
    expect(corpo("_doc_norm_adopted")).toContain("ar.rev_no >= coalesce(\n         (select q.rev_no from public._doc_norm_required_rev(p_norm_id) q)");
  });

  it("só quem tem a permissão na unidade adota e escreve o complemento", () => {
    for (const nome of ["doc_norm_adopt", "doc_norm_set_unit_note"]) {
      expect(corpo(nome)).toContain("public._doc_user_can(v_uid, 'acao.documentos.normativos_adotar', p_clinic_id)");
    }
  });

  it("D2: a permissão nova nasce sem papel, no banco e no código", () => {
    expect(SQL).toContain("('acao.documentos.normativos_adotar', '{}'::public.user_role[])");
    const cap = CAPACIDADES_POR_ID.get("acao.documentos.normativos_adotar");
    expect(cap?.padrao).toEqual([]);
  });
});

describe("a leitura nos painéis (seção 8)", () => {
  it("o texto e o percentual", () => {
    expect(textoDaLeitura(3, 4)).toBe("3 de 4 leram");
    expect(textoDaLeitura(0, 1)).toBe("0 de 1 leu");
    expect(textoDaLeitura(0, 0)).toBe("ninguém precisa ler");
    expect(percentualDaLeitura(2, 3)).toBe(66);
    expect(percentualDaLeitura(0, 0)).toBeNull(); // nunca "0%" quando ninguém precisa ler
  });

  it("o tom segue a régua da nota (90 / 70)", () => {
    expect(tomDaLeitura(90)).toBe("verde");
    expect(tomDaLeitura(89)).toBe("amarelo");
    expect(tomDaLeitura(70)).toBe("amarelo");
    expect(tomDaLeitura(69)).toBe("vermelho");
    expect(tomDaLeitura(null)).toBe("neutro");
  });

  it("a ciência da Série (SAN-04) conta só os da Série e da equipe", () => {
    const r = cienciaDaSerie([
      { serie_item: 10, for_patients: false, publico: 4, leram: 3 },
      { serie_item: null, for_patients: false, publico: 10, leram: 0 },
      { serie_item: 12, for_patients: true, publico: 5, leram: 0 },
      { serie_item: 13, for_patients: false, publico: 2, leram: 2 },
    ]);
    expect(r).toEqual({ publico: 6, leram: 5, pct: 83 });
  });

  it("pior leitura: revisão vencida primeiro, depois o menor percentual", () => {
    const d = (own_code: string, leram: number, publico: number, extra: Partial<{ review_overdue: boolean; for_patients: boolean }> = {}) => ({
      own_code,
      leram,
      publico,
      atrasados: 0,
      review_overdue: false,
      for_patients: false,
      ...extra,
    });
    const ordem = piorLeitura([d("A", 9, 10), d("B", 1, 10), d("C", 10, 10, { review_overdue: true }), d("D", 0, 0, { for_patients: true })]);
    expect(ordem.map((x) => x.own_code)).toEqual(["C", "B", "A", "D"]);
  });

  it("espelho do banco: o atraso é o mesmo prazo da 5004", () => {
    expect(corpo("_doc_norm_all_targets")).toContain(`public.today_br() - t.since >= ${PRAZO_DE_LEITURA_DIAS}`);
  });

  it("a fotografia ganha as colunas de leitura sem desfazer a nota quando falha", () => {
    const c = corpo("_doc_snapshot_all");
    expect(c).toContain("reading_total = soma.total");
    expect(c).toContain("raise warning 'doc snapshot leitura: %'");
  });
});

describe("a Série e a nota no checklist (G9)", () => {
  it("o item da Série é o mesmo nos dois lados", () => {
    expect(corpo("_doc_checklist_raw")).toContain(`(l.code = '${SERIE_NO_CHECKLIST}' and coalesce(v_serie.total, 0) > 0)`);
  });

  it("o papel que vale continua valendo (não é trocado pelos normativos)", () => {
    expect(corpo("_doc_checklist_raw")).toContain(
      "when not s.pela_serie or s.sit_base in ('fora', 'nao_se_aplica', 'em_dia', 'a_vencer', 'em_renovacao')",
    );
  });

  it("o tipo normativo continua fora da parte dos documentos; entra só pela linha própria", () => {
    const c = corpo("_doc_checklist_raw");
    expect(c).toContain("     where t.active\n       and t.family <> 'normativo'\n       and public._doc_owner_fits(t.owner_kind, v_type)");
    expect(c).toContain("case when pt.algum_vencido then 'vencido' else 'em_dia' end");
  });
});

describe("mensagens", () => {
  it("todo código que a 5006 levanta tem mensagem", () => {
    const codigos = new Set([...SQL.matchAll(/raise exception '([A-Z_]+)'/g)].map((m) => m[1]));
    codigos.delete("REVISION_IMMUTABLE"); // já tinha (5004)
    for (const c of codigos) expect(mensagemDoNormativo(c), c).not.toBeNull();
    expect(codigos.size).toBeGreaterThan(5); // a régua achou o que medir
  });
});

describe("errou a pergunta: precisa reler (achado no teste da 0.522.0)", () => {
  const tela = readFileSync("src/app/(app)/documentos/leitura/[codigo]/confirmar.tsx", "utf8").replace(/\r\n/g, "\n");
  it("sobe de uma vez ANTES de exigir chegar ao fim de novo", () => {
    const i = tela.indexOf("if (!r.certa) {");
    expect(i, "o ramo da resposta errada").toBeGreaterThan(0);
    const ramo = tela.slice(i, tela.indexOf("return;", i));
    const sobe = ramo.indexOf('window.scrollTo({ top: 0, behavior: "auto" })');
    const exige = ramo.indexOf("setChegouAoFim(false)");
    expect(sobe).toBeGreaterThanOrEqual(0);
    expect(exige).toBeGreaterThan(sobe);
    expect(ramo).not.toContain('"smooth"');
  });
});
