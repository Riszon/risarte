import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CATEGORIAS,
  DONOS_DE_PESSOA,
  ORDEM_DA_PIOR,
  VINCULOS,
  VINCULO_NA_FICHA,
  ehTipoDePessoa,
  ondeValeNaFila,
  piorSituacao,
  resumoDaContagem,
  rotuloDoVinculo,
  textoDaImplantacao,
  textoDoPublico,
  type Contagem,
} from "@/lib/documentos/pessoas";
import { SITUACOES, SITUACAO_ROTULO, mensagemDoBanco, normalizarSituacao, resumoDoChecklist } from "@/lib/documentos/regras";

// DOC5a (5007): documentos por PESSOA. A verdade mora no banco; aqui se
// prendem os espelhos da tela e as travas que não podem voltar atrás.

const sql = readFileSync("supabase/migrations/5007_documentos_pessoas.sql", "utf8").replace(/\r\n/g, "\n");
const semComentarios = sql.replace(/--[^\n]*/g, "");
const ler = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

/** O corpo de uma função da migração (a última versão). Falha se não achar. */
function corpo(nome: string): string {
  const a = sql.lastIndexOf(`create or replace function public.${nome}(`);
  if (a < 0) throw new Error(`não achei a função ${nome} na 5007`);
  const ini = sql.indexOf("$$", a);
  const fim = sql.indexOf("$$;", ini + 2);
  return sql.slice(ini, fim);
}

const zero: Contagem = { total: 0, em_dia: 0, a_vencer: 0, em_renovacao: 0, em_conferencia: 0, devolvido: 0, pendente: 0, vencido: 0 };

describe("espelhos da 5007", () => {
  it("as categorias e os vínculos são os que o banco aceita", () => {
    expect(sql).toContain(`person_categories <@ array[${CATEGORIAS.map((c) => `'${c}'`).join(", ")}]::text[]`);
    expect(sql).toContain(`person_contracts <@ array[${VINCULOS.map((v) => `'${v}'`).join(", ")}]::text[]`);
  });

  it("os donos de pessoa são os mesmos do banco", () => {
    expect(corpo("_doc_people_rows")).toContain(`t.owner_kind in (${DONOS_DE_PESSOA.map((d) => `'${d}'`).join(", ")})`);
    expect(ehTipoDePessoa("profissional")).toBe(true);
    expect(ehTipoDePessoa("trabalhador")).toBe(true);
    expect(ehTipoDePessoa("equipamento")).toBe(false);
    expect(ehTipoDePessoa("unidade")).toBe(false);
  });

  it("a pior situação segue a mesma ordem de _doc_people_by_type", () => {
    const fn = corpo("_doc_people_by_type");
    const ordem = [...fn.matchAll(/when c\.(\w+) > 0 then '(\w+)'/g)].map((m) => m[2]);
    expect(ordem.length).toBe(6); // a régua mediu alguma coisa
    expect([...ordem, "em_dia"]).toEqual(ORDEM_DA_PIOR);
  });

  it("PES-19 e SAN-04 não viram documento de pessoa; PES-19 é contado pelas fichas", () => {
    expect(VINCULO_NA_FICHA).toBe("PES-19");
    expect(corpo("_doc_people_rows")).toContain("t.code not in ('SAN-04', 'PES-19')");
    expect(corpo("_doc_people_by_type")).toContain("t.code = 'PES-19'");
  });

  it("a situação nova existe nos dois lados e tem rótulo", () => {
    expect(SITUACOES).toContain("em_implantacao");
    expect(SITUACAO_ROTULO.em_implantacao).toBe("Em implantação");
    expect(normalizarSituacao("em_implantacao")).toBe("em_implantacao");
    expect(corpo("_doc_checklist_raw")).toContain("case when v_conta then b.pior else 'em_implantacao' end");
  });
});

describe("H9: em implantação não conta", () => {
  it("o resumo do checklist não soma a linha em implantação nos exigidos", () => {
    const r = resumoDoChecklist([{ situacao: "em_dia" }, { situacao: "em_implantacao" }, { situacao: "pendente" }]);
    expect(r.exigidos).toBe(2);
    expect(r.em_implantacao).toBe(1);
  });
  it("a nota do banco ignora a situação (nem ganha nem pode ganhar)", () => {
    const s5003 = ler("supabase/migrations/5003_documentos_paineis_e_nota.sql");
    const possivel = s5003.slice(s5003.indexOf("function public._doc_possible"), s5003.indexOf("function public._doc_band"));
    expect(possivel).toContain("'pendente'");
    expect(possivel).not.toContain("em_implantacao");
    expect(corpo("_doc_snapshot_clinic")).toContain("not in ('fora', 'nao_se_aplica', 'em_implantacao')");
  });
  it("o texto da implantação", () => {
    const f = (iso: string) => iso.split("-").reverse().join("/");
    expect(textoDaImplantacao(null, f)).toMatch(/Não foi possível/);
    expect(textoDaImplantacao({ people_count_from: null, people_self_service: false, people_counting: false }, f)).toMatch(/ainda não contam/);
    expect(textoDaImplantacao({ people_count_from: "2027-03-01", people_self_service: false, people_counting: false }, f)).toMatch(/01\/03\/2027/);
    expect(textoDaImplantacao({ people_count_from: "2026-01-01", people_self_service: false, people_counting: true }, f)).toMatch(/^Contam na nota desde/);
  });
});

describe("H5: o sigilo pessoal tem permissão própria", () => {
  it("pessoal não é mais o mesmo que restrito", () => {
    const fn = corpo("_doc_user_sees_secrecy");
    expect(fn).toContain("when p_secrecy = 'pessoal' then public._doc_user_can(p_user, 'acao.documentos.pessoas_ver', p_clinic_id)");
    expect(fn).not.toContain("in ('restrito', 'pessoal')");
  });
  it("a linha de pessoa do checklist sai com sigilo de números", () => {
    expect(corpo("_doc_checklist_raw")).toContain("cat.is_clinical, t.family, t.criticality, 'equipe'::text");
  });
  it("o aviso a terceiros não leva o nome da pessoa", () => {
    const fn = corpo("_doc_people_daily");
    expect(fn).toContain("alguém da equipe");
    expect(fn).not.toMatch(/full_name|preferred_name/);
  });
  it("o endereço da tela leva o código da ficha, nunca o nome", () => {
    const lista = ler("src/app/(app)/documentos/equipe/page.tsx");
    expect(lista).toContain("encodeURIComponent(p.staff_code)");
    expect(lista).not.toMatch(/href=\{[^}]*staff_name/);
  });
});

describe("H6: a própria pessoa envia, e espera a conferência", () => {
  it("o envio próprio pede conferência; a própria pessoa não confere", () => {
    expect(corpo("doc_register_version")).toContain("v_review := v_type.criticality = 5 or v_self;");
    expect(corpo("_doc_can_review_doc")).toContain("not public._doc_is_self(p_user, d.staff_member_id)");
  });
  it("Meus documentos só abre com a liberação (D2)", () => {
    expect(corpo("_doc_can_send_person")).toMatch(/_doc_is_self\(p_user, p_staff\)\s+and \(select st\.people_self_service/);
    expect(corpo("_doc_can_open_person")).toMatch(/_doc_is_self\(p_user, p_staff\)\s+and \(select st\.people_self_service/);
  });
});

describe("portas e internas (AP15)", () => {
  it("toda função interna da 5007 fecha para quem está logado; toda porta fecha para anon", () => {
    const criadas = [...semComentarios.matchAll(/create or replace function public\.(\w+)\(/g)].map((m) => m[1]);
    expect(criadas.length).toBeGreaterThanOrEqual(30);
    for (const fn of new Set(criadas)) {
      const revoga = new RegExp(`revoke execute on function public\\.${fn}\\([^)]*\\) from public, anon, authenticated;`);
      expect(semComentarios, `sem revoke: ${fn}`).toMatch(revoga);
      const abre = new RegExp(`grant execute on function public\\.${fn}\\([^)]*\\) to authenticated;`).test(semComentarios);
      if (fn.startsWith("_")) expect(abre, `interna aberta: ${fn}`).toBe(false);
    }
  });
  it("nenhuma regra de escrita nas tabelas novas", () => {
    expect(semComentarios).not.toMatch(/create policy[^;]*for (insert|update|delete|all)/i);
  });
});

describe("textos", () => {
  it("a pior situação e o resumo", () => {
    expect(piorSituacao({ ...zero, total: 3, em_dia: 2, vencido: 1 })).toBe("vencido");
    expect(piorSituacao({ ...zero, total: 3, em_dia: 2, pendente: 1 })).toBe("pendente");
    expect(piorSituacao({ ...zero, total: 2, em_dia: 1, a_vencer: 1 })).toBe("a_vencer");
    expect(piorSituacao({ ...zero, total: 2, em_dia: 2 })).toBe("em_dia");
    expect(resumoDaContagem(zero)).toBe("Nenhum documento pedido");
    expect(resumoDaContagem({ ...zero, total: 5, em_dia: 2, a_vencer: 1, vencido: 1, pendente: 1 })).toBe(
      "3 de 5 em dia · 1 a vencer · 1 vencido · 1 pendente",
    );
    expect(resumoDaContagem({ ...zero, total: 4, pendente: 2, devolvido: 2 })).toBe("0 de 4 em dia · 2 pendentes · 2 devolvidos");
  });
  it("vale para quem, por extenso", () => {
    expect(textoDoPublico({ categorias: null, vinculos: null, soQuandoInformado: false })).toBe("Toda a equipe");
    expect(textoDoPublico({ categorias: ["tsb", "asb"], vinculos: null, soQuandoInformado: false })).toBe("TSB, ASB");
    expect(textoDoPublico({ categorias: ["dentista"], vinculos: ["pj", "freelancer"], soQuandoInformado: true })).toBe(
      "Dentista · vínculo PJ, Autônomo · só quando informado para a pessoa",
    );
    expect(rotuloDoVinculo(null)).toBe("Não informado");
    expect(rotuloDoVinculo("clt")).toBe("CLT");
  });
  it("as recusas novas do banco têm texto", () => {
    for (const c of ["TYPE_NOT_FOR_PERSON", "NOT_A_PERSON_TYPE", "BAD_AUDIENCE", "BAD_CATEGORY", "NOT_ON_DEMAND"]) {
      expect(sql, c).toContain(`'${c}'`);
      expect(mensagemDoBanco(`ERROR: ${c}`), c).not.toBeNull();
    }
  });
});

describe("a tela segue o banco", () => {
  it("a linha de pessoa do checklist não tem Enviar, responsável nem dispensa", () => {
    const pagina = ler("src/app/(app)/documentos/page.tsx");
    // DOC5b: a mesma regra ganhou o equipamento e a SAN-04 pela leitura; a pessoa continua.
    expect(pagina).toMatch(/const semEnvio = \(i: ItemDoChecklist\) =>\s+i\.family === "normativo" \|\| dePessoa\.has\(i\.type_id\)/);
    expect(pagina.match(/!semEnvio\(i\)/g)?.length).toBe(3);
    expect(pagina).not.toMatch(/i\.can_send && i\.family !== "normativo"/);
  });
  it("o envio de pessoa usa a porta própria", () => {
    const envio = ler("src/app/(app)/documentos/enviar-documento.tsx");
    expect(envio).toMatch(/staffId\s*\?\s*await prepararEnvioDaPessoa/);
    expect(ler("src/app/(app)/documentos/actions.ts")).toContain('supabase.rpc("doc_person_prepare_upload"');
  });
});

describe("AP237 — a fila não prende o documento de pessoa a uma unidade", () => {
  it("documento da unidade mostra a unidade; o de pessoa, que vale em todas", () => {
    expect(ondeValeNaFila({ clinic_name: "Risarte Cambé - Centro", staff_code: null, staff_name: null })).toBe("Risarte Cambé - Centro");
    const p = ondeValeNaFila({ clinic_name: "Risarte Unidade Fake", staff_code: "RIS-000001", staff_name: "Ana" });
    expect(p).toContain("Ana (RIS-000001)");
    expect(p).toContain("todas as unidades");
    expect(p).not.toContain("Unidade Fake");
  });
  it("a tela da fila usa a regra, não a unidade crua", () => {
    const tela = ler("src/app/(app)/documentos/page.tsx");
    expect(tela).toContain("{ondeValeNaFila(v)}");
    expect(tela).not.toMatch(/\{v\.clinic_name\}/);
  });
});
