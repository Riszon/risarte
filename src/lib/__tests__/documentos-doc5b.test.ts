import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CIENCIA_NO_CHECKLIST,
  EQUIPAMENTO_ROTULO,
  TIPOS_DE_EQUIPAMENTO,
  cienciaPorPessoa,
  ehCienciaPelaLeitura,
  lerNumeros,
  resumoDosEquipamentos,
  textoDaCiencia,
  textoDaImplantacaoDosEquipamentos,
  textoDosEquipamentos,
  type LeituraDaSerie,
} from "@/lib/documentos/equipamentos";
import { planoDoDossieExtra, type DocumentoDoDossie } from "@/lib/documentos/nota";
import { ondeValeNaFila } from "@/lib/documentos/pessoas";
import { mensagemDoBanco } from "@/lib/documentos/regras";

// DOC5b (5008): equipamentos, SAN-04 pela leitura, painéis e dossiê. A
// verdade mora no banco; aqui se prendem os espelhos da tela e as travas que
// não podem voltar atrás.

const ler = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/5008_documentos_equipamentos.sql");

/** O corpo de uma função da migração (a última versão). Falha se não achar. */
function corpo(nome: string): string {
  const a = sql.lastIndexOf(`create or replace function public.${nome}(`);
  if (a < 0) throw new Error(`não achei a função ${nome} na 5008`);
  const ini = sql.indexOf("$$", a);
  const fim = sql.indexOf("$$;", ini + 2);
  return sql.slice(ini, fim);
}

describe("espelhos da 5008", () => {
  it("a lista de equipamentos é a que o banco aceita (I1)", () => {
    const lista = TIPOS_DE_EQUIPAMENTO.map((k) => `'${k}'`).join(", ");
    expect(sql.replace(/\s+/g, " ")).toContain(`kind in ( ${lista})`);
    expect(sql).toContain(`equipment_kinds <@ array[\n    ${lista}]::text[]`);
  });

  it("os nomes da tela são os mesmos do banco (`_doc_equipment_label`)", () => {
    const c = corpo("_doc_equipment_label");
    for (const k of TIPOS_DE_EQUIPAMENTO) {
      if (k === "outro") continue;
      const m = c.match(new RegExp(`when '${k}' then '([^']+)'`));
      expect(m, k).toBeTruthy();
      // A tela pode explicar mais ("Incubadora de indicador biológico"), nunca outra coisa.
      expect(EQUIPAMENTO_ROTULO[k].toLowerCase().startsWith(m![1].toLowerCase()), k).toBe(true);
    }
  });

  it("a SAN-04 pela leitura: o texto que a tela reconhece é o que o banco escreve", () => {
    expect(CIENCIA_NO_CHECKLIST).toBe("SAN-04");
    expect(sql).toContain("'Ciência pela leitura da Série: '");
    expect(ehCienciaPelaLeitura({ type_code: "SAN-04", motivo: "Ciência pela leitura da Série: 3 pessoas da equipe; ninguém com leitura atrasada" })).toBe(true);
    expect(ehCienciaPelaLeitura({ type_code: "SAN-04", motivo: null })).toBe(false);
    expect(ehCienciaPelaLeitura({ type_code: "SAN-03", motivo: "Ciência pela leitura da Série: x" })).toBe(false);
  });
});

describe("as travas no banco", () => {
  it("cadastrar, dar baixa e mudar de unidade exigem a permissão nova", () => {
    for (const f of ["doc_equipment_save", "doc_equipment_retire", "doc_equipment_reactivate"]) {
      expect(corpo(f)).toMatch(/_doc_can_manage_equipment\(v_uid, v_(clinic|eq\.clinic_id)\)/);
    }
    expect(corpo("doc_equipment_move")).toContain("not public._doc_can_manage_equipment(v_uid, p_to_clinic_id)");
    expect(corpo("_doc_can_manage_equipment")).toContain("'acao.documentos.equipamentos'");
  });

  it("enviar laudo usa a MESMA permissão dos documentos da unidade", () => {
    expect(corpo("doc_equipment_prepare_upload")).toContain("public.doc_can_send(p_type_id, v_eq.clinic_id)");
    expect(corpo("doc_equipment_prepare_upload")).toContain("'TYPE_NOT_FOR_EQUIPMENT'");
  });

  it("o \"que é\" não muda depois do primeiro laudo; a ligação com o bem só para quem vê o Financeiro", () => {
    const c = corpo("doc_equipment_save");
    expect(c).toContain("raise exception 'KIND_LOCKED'");
    expect(c).toContain("raise exception 'FINANCE_REQUIRED'");
    expect(c).toContain("raise exception 'ASSET_OTHER_CLINIC'");
  });

  it("nada é apagado: baixa com motivo, e não há DELETE de equipamento", () => {
    expect(corpo("doc_equipment_retire")).toContain("raise exception 'REASON_REQUIRED'");
    expect(sql).not.toMatch(/delete\s+from\s+public\.doc_equipment/i);
  });

  it("H12: sem cadastro, a exigência continua (autoclave, raio X declarado, avental)", () => {
    const c = corpo("_doc_equipment_missing");
    expect(c).toContain("select 'autoclave'::text as kind from c where c.type = 'franchise_unit'");
    expect(c).toContain("select 'raio_x_intraoral' from c where c.raio_x");
    expect(c).toContain("select 'avental' from c where c.raio_x or c.raio_x_ext or c.tem_raio_x");
    expect(corpo("_doc_equipment_by_type")).toContain("when c.pendente > 0 or c.sem_cadastro > 0 then 'pendente'");
  });

  it("I2: o cadastro vence a resposta (a característica não tira o tipo do equipamento cadastrado)", () => {
    expect(corpo("_doc_equipment_rows")).not.toContain("requires_characteristic");
    expect(corpo("_doc_equipment_answer_conflict")).toContain("corrija a resposta em Características");
  });

  it("I4: os equipamentos têm data própria de entrada na nota", () => {
    expect(corpo("_doc_checklist_raw")).toContain("case when v_conta_eq then b.pior else 'em_implantacao' end");
    expect(corpo("_doc_equipment_counting")).toContain("st.equipment_count_from <= public.today_br()");
  });

  it("H10: a SAN-04 fica pendente só com leitura atrasada (a régua dos 15 dias)", () => {
    const c = corpo("_doc_checklist_raw");
    expect(c).toContain("(l.code = 'SAN-04' and coalesce(v_leitura.publicados, 0) > 0) as pela_leitura");
    expect(c).toContain("case when v_leitura.atrasadas > 0 then 'pendente' else 'em_dia' end");
    expect(corpo("_doc_serie_reading")).toContain("filter (where a.atrasado)");
  });

  it("H13: pessoal no dossiê só com a marcação, e o arquivo só para quem o vê", () => {
    const c = corpo("doc_dossier_people");
    expect(c).toContain("and (x.secrecy <> 'pessoal' or coalesce(p_include_personal, false))");
    expect(c).toContain("public._doc_user_sees_person(v_uid, x.staff_member_id, x.secrecy) as vis");
    expect(c).toContain("case when r.vis then v.file_path end");
  });

  it("I7: comprovante de outra pessoa só para ela mesma ou quem vê ou cuida da equipe", () => {
    const c = corpo("doc_serie_reads");
    expect(c).toContain("public._doc_is_self(v_uid, p_staff_id)");
    expect(c).toContain("'acao.documentos.pessoas_ver'");
    expect(c).toContain("public.doc_can('modulo.documentos', p_clinic_id)");
  });

  it("I9: o aviso do raio X sem cadastro sai uma vez por semana", () => {
    expect(corpo("_doc_equipment_daily")).toContain("'equip-sem-cadastro:' || v_c.id || ':' || to_char(v_hoje, 'IYYY-IW')");
    expect(corpo("doc_daily_run")).toContain("public._doc_equipment_daily(v_hoje)");
  });

  it("as internas fecham para todos; as portas, para quem não está logado", () => {
    for (const f of [
      "_doc_equipment_rows(uuid[], uuid)",
      "_doc_equipment_missing(uuid)",
      "_doc_equipment_by_type(uuid)",
      "_doc_serie_reading(uuid)",
      "_doc_people_equipment_counts(uuid)",
      "_doc_equipment_daily(date)",
    ]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).not.toContain(`grant execute on function public.${f} to authenticated;`);
    }
    for (const f of ["doc_equipment_list(uuid, boolean)", "doc_equipment_items(uuid)", "doc_dossier_people(uuid, text, boolean)", "doc_serie_reads(uuid, uuid)"]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to authenticated;`);
    }
  });

  it("a regra de linha só chama função aberta a quem está logado (AP229)", () => {
    const pol = sql.slice(sql.indexOf('create policy "doc_equipment_select"'), sql.indexOf('drop policy if exists "doc_equipment_moves_select"'));
    expect(pol).toContain("public.doc_can(");
    expect(pol).not.toMatch(/public\._doc_/);
  });

  it("tabelas novas entram na auditoria", () => {
    expect(sql).toContain("select public.audit_attach_all();");
  });
});

describe("regras da tela", () => {
  it("vale para qual equipamento, por extenso", () => {
    expect(textoDosEquipamentos(null)).toBe("Todo equipamento");
    expect(textoDosEquipamentos(["raio_x_intraoral", "avental"])).toBe("Raio X intraoral, Avental e protetor de tireoide");
  });

  it("o resumo separa o que falta cadastrar", () => {
    expect(resumoDosEquipamentos({ total: 0, em_dia: 0, a_vencer: 0, vencidos: 0, pendentes: 0 })).toBe("Nada exigido");
    expect(resumoDosEquipamentos({ total: 4, em_dia: 1, a_vencer: 1, vencidos: 1, pendentes: 1, sem_cadastro: 1 })).toBe(
      "2 de 4 em dia · 1 a vencer · 1 vencido · 1 sem cadastro",
    );
  });

  it("os números do banco: campo faltando vira zero, nunca quebra", () => {
    const n = lerNumeros({ equipe: { total: 3 }, equipamentos: null, equipe_conta: true });
    expect(n.equipe.total).toBe(3);
    expect(n.equipamentos.total).toBe(0);
    expect(n.equipe_conta).toBe(true);
    expect(n.equipamentos_conta).toBe(false);
    expect(lerNumeros(null).cadastrados).toBe(0);
  });

  it("a data dos equipamentos, por extenso", () => {
    const f = (iso: string) => iso.split("-").reverse().join("/");
    expect(textoDaImplantacaoDosEquipamentos({ equipment_count_from: null, equipment_counting: false }, f)).toMatch(/^Em implantação/);
    expect(textoDaImplantacaoDosEquipamentos({ equipment_count_from: "2027-01-01", equipment_counting: false }, f)).toContain("01/01/2027");
    expect(textoDaImplantacaoDosEquipamentos({ equipment_count_from: "2026-12-01", equipment_counting: true }, f)).toMatch(/^Contam na nota desde/);
  });

  it("a ciência por pessoa: lidos, total e atrasadas", () => {
    const l = (u: string, nome: string, lido: boolean, atrasado: boolean, code: string): LeituraDaSerie => ({
      user_id: u, full_name: nome, role: "asb", norm_code: code, norm_title: "x", serie_item: 1, rev_no: 1,
      since: "2026-12-01", has_read: lido, read_at: lido ? "2026-12-02T10:00:00Z" : null, atrasado,
    });
    const p = cienciaPorPessoa([l("b", "Bia", true, false, "A"), l("a", "Ana", false, true, "A"), l("a", "Ana", true, false, "B")]);
    expect(p.map((x) => x.nome)).toEqual(["Ana", "Bia"]);
    expect(textoDaCiencia(p[0])).toBe("Ciência da Série: 1 de 2 lidos · 1 atrasada");
    expect(textoDaCiencia(null)).toMatch(/Nenhum documento da Série/);
  });

  it("a fila mostra o equipamento do laudo", () => {
    expect(ondeValeNaFila({ clinic_name: "Londrina", equipment_code: "EQ-000001", equipment_name: "Autoclave" })).toBe(
      "Londrina · equipamento EQ-000001 Autoclave",
    );
  });

  it("as recusas novas têm texto", () => {
    for (const c of ["BAD_KIND", "NAME_REQUIRED", "FINANCE_REQUIRED", "ASSET_OTHER_CLINIC", "KIND_LOCKED", "ALREADY_RETIRED", "NOT_RETIRED", "SAME_CLINIC", "TYPE_NOT_FOR_EQUIPMENT", "NOT_AN_EQUIPMENT_TYPE"]) {
      expect(sql).toContain(`'${c}'`);
      const t = mensagemDoBanco(c);
      expect(t, c).toBeTruthy();
      expect(t).not.toBe(mensagemDoBanco("NOT_ALLOWED"));
    }
  });
});

describe("o dossiê com a equipe e os equipamentos (H13)", () => {
  const base: DocumentoDoDossie = {
    rotulo: "Ana (RIS-1)", type_code: "CRO-05", type_name: "CRO", situacao: "em_dia", valid_until: "2027-01-01",
    visible: true, document_code: "DOC-1", file_path: "c/d/a.pdf", file_name: "a.pdf", file_mime: "application/pdf", file_size: 10,
  };
  it("em vigor entra como anexo; o rótulo diz de quem é", () => {
    const r = planoDoDossieExtra([base], "2026-12-18");
    expect(r.linhas[0].name).toBe("CRO — Ana (RIS-1)");
    expect(r.linhas[0].anexos).toHaveLength(1);
    expect(r.total).toBe(10);
  });
  it("sem permissão para ver: sob guarda, sem anexo", () => {
    const r = planoDoDossieExtra([{ ...base, visible: false }], "2026-12-18");
    expect(r.linhas[0].anexos).toHaveLength(0);
    expect(r.linhas[0].nota).toMatch(/Sob guarda/);
  });
  it("vencido e pendente não entram como se valessem", () => {
    const r = planoDoDossieExtra([{ ...base, situacao: "vencido" }, { ...base, situacao: "pendente", file_path: null }], "2026-12-18");
    expect(r.linhas.every((l) => l.anexos.length === 0)).toBe(true);
  });
});

describe("as telas usam as regras", () => {
  it("o checklist não oferece envio de laudo nem papel da SAN-04 pela leitura", () => {
    const tela = ler("src/app/(app)/documentos/page.tsx");
    expect(tela).toMatch(/deEquipamento\.has\(i\.type_id\) \|\| ehCienciaPelaLeitura\(i\)/);
    expect(tela).toContain("ver os equipamentos");
  });

  it("a janela de envio leva o laudo para a porta do equipamento", () => {
    const envio = ler("src/app/(app)/documentos/enviar-documento.tsx");
    expect(envio).toMatch(/equipmentId\s*\?\s*await prepararEnvioDoEquipamento/);
    expect(ler("src/app/(app)/documentos/actions.ts")).toContain('supabase.rpc("doc_equipment_prepare_upload"');
  });

  it("o dossiê só inclui pessoais com a marcação, e registra", () => {
    const rota = ler("src/app/(app)/documentos/dossie/route.ts");
    expect(rota).toContain('const incluirPessoais = sp.get("pessoais") === "1";');
    expect(rota).toContain("dossieDaEquipe(clinicId, orgao, incluirPessoais)");
    expect(rota).toContain("incluir_pessoais: incluirPessoais");
  });

  it("a ficha do documento de equipamento não oferece envio pela unidade", () => {
    const ficha = ler("src/app/(app)/documentos/[codigo]/page.tsx");
    expect(ficha).toContain("deSujeito ? Promise.resolve({ itens: [] as ItemDoChecklist[], erro: false }) : checklist(doc.clinic_id)");
  });

  it("a permissão nova está na matriz, explicada, e nasce sem papel", () => {
    const perms = ler("src/lib/permissions.ts");
    const i = perms.indexOf('id: "acao.documentos.equipamentos"');
    expect(i).toBeGreaterThan(0);
    expect(perms.slice(i, i + 600)).toContain("padrao: []");
    expect(ler("src/lib/permissoes-explicacoes.ts")).toContain('"acao.documentos.equipamentos"');
    expect(sql).toContain("('acao.documentos.equipamentos', '{}'::public.user_role[])");
  });
});
