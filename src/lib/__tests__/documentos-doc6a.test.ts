import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dataMaisCedo,
  extraDoContrato,
  implantacaoPorUnidade,
  janelaDaRenovatoria,
  lerContrato,
  recusaDos10Dias,
  textoDaImplantacaoDaFranquia,
  textoDaVigencia,
  type LinhaDaImplantacao,
} from "@/lib/documentos/franquia";
import { mensagemDoBanco } from "@/lib/documentos/regras";
import { CAPACIDADES } from "@/lib/permissions";
import { EXPLICACOES } from "@/lib/permissoes-explicacoes";

/**
 * DOC6a (5009): franquia, COF + 10 dias, contratos com vigência, implantação
 * e a ligação com a Central. As regras de dinheiro e de lei moram no banco;
 * aqui se prende o espelho da tela e o que a migração não pode perder.
 */

const ler = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/5009_documentos_franquia_e_contratos.sql");
const fmt = (iso: string) => iso.split("-").reverse().join("/");
const trecho = (inicio: string) => {
  const a = sql.indexOf(inicio);
  expect(a, `não achei ${inicio}`).toBeGreaterThanOrEqual(0);
  return sql.slice(a, sql.indexOf("$$;", a));
};

describe("a COF e os 10 dias (J3)", () => {
  it("a data mais cedo é a entrega + 10 dias corridos, atravessando mês e ano", () => {
    expect(dataMaisCedo("2026-12-01")).toBe("2026-12-11");
    expect(dataMaisCedo("2026-12-25")).toBe("2027-01-04");
    expect(dataMaisCedo("2028-02-25")).toBe("2028-03-06"); // ano bissexto
    expect(dataMaisCedo(null)).toBeNull();
    expect(dataMaisCedo("25/12/2026")).toBeNull();
  });

  it("o banco faz a mesma conta e trava as três datas, até gravando direto na tabela", () => {
    const guarda = trecho("create or replace function public._doc_franchise_guard()");
    expect(guarda).toContain("v_min := new.cof_delivered_on + 10;");
    for (const campo of ["precontract_signed_on", "contract_signed_on", "first_payment_on"]) {
      expect(guarda).toContain(`new.${campo} < v_min`);
    }
    expect(guarda).toContain("raise exception 'COF_10_DAYS:%'");
    expect(guarda).toContain("raise exception 'COF_REQUIRED'");
    // "Anterior ao sistema" (J4) passa, e não volta atrás.
    expect(guarda).toMatch(/if new\.legacy then\s+return new;/);
    expect(guarda).toContain("raise exception 'LEGACY_LOCKED'");
    expect(sql).toMatch(/create trigger doc_franchise_processes_guard\s+before insert or update on public\.doc_franchise_processes/);
  });

  it("a recusa diz a data mais cedo, por extenso; outra recusa não vira esta", () => {
    expect(recusaDos10Dias("COF_10_DAYS:2027-01-04", fmt)).toContain("04/01/2027");
    expect(recusaDos10Dias("NOT_ALLOWED", fmt)).toBeNull();
    expect(recusaDos10Dias(null, fmt)).toBeNull();
  });

  it("a entrega guarda QUAL versão da COF estava em vigor", () => {
    const datas = trecho("create or replace function public.doc_franchise_set_dates(");
    expect(datas).toContain("public._doc_cof_current(v_f.franchisor_clinic_id)");
    expect(datas).toContain("raise exception 'COF_NOT_PUBLISHED'");
  });
});

describe("o franqueado e a unidade (J2, J5)", () => {
  it("só unidade franqueada recebe os documentos do franqueado", () => {
    expect(sql).toContain("and (t.owner_kind <> 'franqueado' or v_ownership = 'franchised')");
    expect(trecho("create or replace function public.doc_franchise_link_unit(")).toContain("raise exception 'UNIT_NOT_FRANCHISED'");
    expect(trecho("create or replace function public._doc_owner_fits(")).toContain("when 'franqueado' then p_clinic_type = 'franchise_unit'");
  });

  it("uma unidade, um processo aberto (índice no banco)", () => {
    expect(sql).toMatch(/doc_franchise_one_open_per_unit\s+on public\.doc_franchise_processes \(clinic_id\) where clinic_id is not null and closed_at is null/);
  });

  it("antes da data de início, o documento do franqueado fica fora da nota (J11)", () => {
    expect(sql).toContain("case when f.owner_kind = 'franqueado' and not v_conta_fq and f.sit_final not in ('fora', 'nao_se_aplica')");
    expect(sql).toContain("then 'em_implantacao' else f.sit_final end,");
  });

  it("o texto da data de início fala das três situações", () => {
    expect(textoDaImplantacaoDaFranquia({ franchise_count_from: null, franchise_counting: false }, fmt)).toContain("ainda não contam");
    expect(textoDaImplantacaoDaFranquia({ franchise_count_from: "2027-02-01", franchise_counting: false }, fmt)).toContain("01/02/2027");
    expect(textoDaImplantacaoDaFranquia({ franchise_count_from: "2026-12-01", franchise_counting: true }, fmt)).toContain("desde 01/12/2026");
  });
});

describe("o sigilo dos FRA (J6) e a permissão (J12)", () => {
  it("COF, contratos, anexos, termo do Asaas e locação: Restrito; parceria: Só franqueadora", () => {
    expect(sql).toContain("where code in ('FRA-01', 'FRA-02', 'FRA-03', 'FRA-04', 'FRA-07', 'FRA-08', 'FRA-09', 'FRA-11')");
    expect(sql).toMatch(/set secrecy = 'franqueadora'\s+where code = 'FRA-12'/);
  });

  it("a permissão nasce sem papel, com os três textos", () => {
    const c = CAPACIDADES.find((x) => x.id === "acao.documentos.franquia");
    expect(c?.padrao).toEqual([]);
    expect(EXPLICACOES["acao.documentos.franquia"]?.seLigado).toBeTruthy();
    expect(sql).toContain("('acao.documentos.franquia', '{}'::public.user_role[])");
  });

  it("as internas fechadas a todos; as portas abertas só a quem está logado", () => {
    for (const interna of [
      "_doc_franchise_guard()",
      "_doc_can_manage_franchise(uuid, uuid)",
      "_doc_can_see_franchise(uuid, uuid)",
      "_doc_doc_state(uuid)",
      "_doc_implantation_raw(uuid)",
      "_doc_fra09_to_central()",
      "_doc_contracts_daily(date)",
    ]) {
      if (interna === "_doc_franchise_guard()") continue; // gatilho sem security definer
      expect(sql).toContain(`revoke execute on function public.${interna} from public, anon, authenticated;`);
      expect(sql).not.toContain(`grant execute on function public.${interna} to`);
    }
    for (const porta of ["doc_franchise_list()", "doc_contracts_list(uuid)", "doc_implantation(uuid)"]) {
      expect(sql).toContain(`revoke execute on function public.${porta} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${porta} to authenticated;`);
    }
  });
});

describe("contratos com vigência (J7, J8, J13)", () => {
  const base = { inicio: null, renovaSozinho: false, avisoPrevioDias: null, aditivo: false, fornecedorId: null, contraparteNome: null };

  it("recusa o que não faz sentido", () => {
    expect(extraDoContrato({ ...base, inicio: "2027-01-02" }, "2027-01-01").ok).toBe(false);
    expect(extraDoContrato({ ...base, renovaSozinho: true }, null).ok).toBe(false);
    expect(extraDoContrato({ ...base, avisoPrevioDias: 30 }, "2027-01-01").ok).toBe(false);
    expect(extraDoContrato({ ...base, renovaSozinho: true, avisoPrevioDias: 4000 }, "2027-01-01").ok).toBe(false);
    expect(extraDoContrato({ ...base, fornecedorId: "abc" }, null).ok).toBe(false);
  });

  it("o que vai e o que volta são o mesmo contrato", () => {
    const r = extraDoContrato(
      { ...base, inicio: "2026-01-01", renovaSozinho: true, avisoPrevioDias: 30, aditivo: true, contraparteNome: "  Locador  " },
      "2027-01-01",
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.extra).toEqual({
      inicio: "2026-01-01",
      renovacao_automatica: true,
      aviso_previo_dias: 30,
      aditivo: true,
      contraparte_tipo: "outro",
      contraparte_nome: "Locador",
    });
    const lido = lerContrato(r.extra);
    expect(lido).toMatchObject({ inicio: "2026-01-01", renovaSozinho: true, avisoPrevioDias: 30, aditivo: true, contraparteNome: "Locador" });
  });

  it("fornecedor do cadastro do Financeiro vence o nome digitado", () => {
    const id = "6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f";
    const r = extraDoContrato({ ...base, fornecedorId: id, contraparteNome: "Outro nome" }, null);
    expect(r.ok && r.extra).toEqual({ contraparte_tipo: "fornecedor", contraparte_id: id });
    expect(lerContrato(r.ok ? r.extra : {}).fornecedorId).toBe(id);
  });

  it("as chaves do extra são as que o banco lê", () => {
    for (const chave of ["renovacao_automatica", "aviso_previo_dias", "aditivo", "contraparte_tipo", "contraparte_id", "contraparte_nome", "inicio"]) {
      expect(sql).toContain(`'${chave}'`);
    }
  });

  it("renovação automática não vence; contrato encerrado volta a pedir um novo", () => {
    expect(sql).toContain("when coalesce(l.cur_extra ->> 'renovacao_automatica', '') = 'true' then 'em_dia'");
    expect(sql).toMatch(/when l\.cl_id is not null then\s+case/);
    expect(sql).toMatch(/create trigger doc_contract_closures_immutable\s+before update or delete/);
  });

  it("a janela da renovatória: de 1 ano a 6 meses antes do fim, como o banco", () => {
    expect(janelaDaRenovatoria("2028-12-19", "2026-12-19").situacao).toBe("futura");
    const aberta = janelaDaRenovatoria("2027-10-15", "2026-12-19");
    expect(aberta).toEqual({ situacao: "aberta", abre: "2026-10-15", fecha: "2027-04-15" });
    expect(janelaDaRenovatoria("2027-05-01", "2026-12-19").situacao).toBe("perdida");
    expect(janelaDaRenovatoria("2026-12-01", "2026-12-19").situacao).toBe("vencido");
    expect(janelaDaRenovatoria(null, "2026-12-19").situacao).toBe("sem_fim");
    // 31/08 − 6 meses é 28/02 no Postgres (fica no último dia do mês).
    expect(janelaDaRenovatoria("2027-08-31", "2026-01-01").fecha).toBe("2027-02-28");
    expect(sql).toContain("(l.cur_valid - interval '1 year')::date");
    expect(sql).toContain("(l.cur_valid - interval '6 months')::date");
  });

  it("a locação avisa 14 meses, 12 e 6 meses antes do fim", () => {
    expect(sql).toContain("update public.doc_types set alert_days = array[425, 365, 180]");
  });

  it("o texto da vigência", () => {
    expect(textoDaVigencia({ starts_on: "2026-01-01", ends_on: "2027-01-01", auto_renew: true }, fmt)).toBe("01/01/2026 a 01/01/2027 (renova sozinho)");
    expect(textoDaVigencia({ starts_on: "2026-01-01", ends_on: null, auto_renew: false }, fmt)).toBe("desde 01/01/2026, sem prazo");
    expect(textoDaVigencia({ starts_on: null, ends_on: null, auto_renew: false }, fmt)).toBe("sem prazo");
  });
});

describe("a implantação (J9) e a Central (J10)", () => {
  const linha = (clinic: string, step: number, ok: boolean): LinhaDaImplantacao => ({
    clinic_id: clinic,
    clinic_name: clinic,
    ownership: "franchised",
    franchise_code: null,
    step,
    ok,
    manual: false,
    detail: "",
  });

  it("junta por unidade, em ordem, e conta o percentual", () => {
    const u = implantacaoPorUnidade([linha("A", 2, true), linha("A", 1, false), linha("B", 1, true)]);
    expect(u).toHaveLength(2);
    expect(u[0].etapas.map((e) => e.step)).toEqual([1, 2]);
    expect(u[0].percentual).toBe(50);
    expect(u[1].percentual).toBe(100);
  });

  it("as sete etapas no banco, e a marcada à mão vem com o motivo", () => {
    const raw = trecho("create or replace function public._doc_implantation_raw(p_clinic_id uuid)");
    for (let n = 1; n <= 7; n++) expect(raw).toContain(`step := ${n};`);
    expect(sql).toContain("'Dado como pronto: ' || m.reason");
  });

  it("o FRA-09 aceito preenche o termo da Central, sem recriar função do Asaas", () => {
    const g = trecho("create or replace function public._doc_fra09_to_central()");
    expect(g).toContain("t.code = 'FRA-09'");
    expect(g).toContain("term_registered_at = now()");
    expect(g).toContain("exception when others then");
    expect(sql).not.toMatch(/create or replace function public\.(gateway_|_central_)/);
    const central = ler("src/app/(app)/central/conta-e-tarifas.tsx");
    expect(central).toContain("termoDoAsaasNoModulo(clinicId)");
  });
});

describe("as mensagens e o envio pela tela", () => {
  it("encerrado duas vezes não vira 'franqueado encerrado' (a busca é por pedaço)", () => {
    expect(mensagemDoBanco("ALREADY_CLOSED")).toBe("Este contrato já foi encerrado.");
    expect(mensagemDoBanco("CLOSED")).toBe("Este franqueado está encerrado.");
    expect(mensagemDoBanco("UNIT_HAS_DOCUMENT:DOC-000012")).toContain("DOC-000012");
  });

  it("o envio usa a porta do franqueado e manda os dados do contrato", () => {
    const envio = ler("src/app/(app)/documentos/enviar-documento.tsx");
    expect(envio).toContain("prepararEnvioDoFranqueado({ franchiseId, typeId, arquivo: dados })");
    expect(envio).toMatch(/contrato: contrato\s+\?/);
    const acoes = ler("src/app/(app)/documentos/actions.ts");
    expect(acoes).toContain("extraDoContrato(input.contrato, data(input.validade))");
    expect(acoes).toContain("p_extra: extra,");
  });

  it("o checklist e a ficha pedem os campos do contrato", () => {
    expect(ler("src/app/(app)/documentos/page.tsx")).toContain('contrato={i.family === "contrato"}');
    expect(ler("src/app/(app)/documentos/[codigo]/page.tsx")).toContain("contrato={ehContrato}");
  });

  // AP240 (teste do treino, 19/12/2026): o banco calculava o motivo do contrato
  // (rescindido, renova sozinho, renovatória) e a linha do checklist não o
  // mostrava; a ficha do encerrado ainda contava os dias para vencer.
  it("o checklist mostra o motivo do contrato; encerrado e renova-sozinho não contam dias", () => {
    const lista = ler("src/app/(app)/documentos/page.tsx");
    expect(lista).toMatch(/i\.family === "contrato" && i\.situacao !== "nao_se_aplica"[^\n]*i\.motivo && ` · \$\{i\.motivo\}`/);
    const ficha = ler("src/app/(app)/documentos/[codigo]/page.tsx");
    expect(ficha).toContain("const semVencimento = Boolean(contrato?.closed_kind) || Boolean(contrato?.auto_renew);");
    expect(ficha).toContain("{!semVencimento && item?.days_left != null");
    expect(ficha).toContain("{!semVencimento && item?.alert_days");
    // e o franqueado encerrado não diz mais que os documentos estão na unidade
    expect(ler("src/app/(app)/documentos/franquia/[codigo]/page.tsx")).toMatch(/f\.closed_kind\s*\?\s*"Encerrado: os documentos ficaram no histórico/);
  });
});
