import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  caminhoDoAssinado,
  enderecoDaClinica,
  faltaNoTexto,
  pedeVigencia,
  recusaDoEnvioDaFranquia,
  situacaoDoEnvio,
  temTravaDosDezDias,
  valoresDoEnvio,
  vigenciaDoEnvio,
  type EnderecoDaClinica,
} from "@/lib/documentos/envio-da-franquia";
import { CAMPOS_DA_FRANQUIA, CAMPOS_DA_PARCERIA, EXEMPLO_DA_PRE_VISUALIZACAO, QUALIFICACAO_VAZIA, faltaNaQualificacao } from "@/lib/documentos/modelos";
import { qualificacaoDoTipo } from "@/lib/signatures/qualificacao";
import type { TemplateBody } from "@/lib/signatures/types";

/**
 * DOC6b2 (5011): o envio dos contratos da franquia e da parceria pela
 * ZapSign. As regras puras e as réguas que prendem o banco ao código.
 */

const ler = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/5011_documentos_envio_pela_zapsign.sql");

function funcao(nome: string): string {
  const i = sql.indexOf(`create or replace function public.${nome}(`);
  expect(i, `função ${nome} na 5011`).toBeGreaterThan(-1);
  const fim = sql.indexOf("\n$$;", i);
  return sql.slice(i, fim);
}

const FRANQUEADORA: EnderecoDaClinica = {
  name: "Risarte Franchising",
  legal_name: "RISARTE FRANCHISING LTDA",
  cnpj: "11222333000181",
  address: "Rua A",
  address_number: "10",
  complement: null,
  neighborhood: "Centro",
  city: "Londrina",
  state: "PR",
  zip_code: "86010000",
};

const corpo = (texto: string): TemplateBody => ({ preamble: texto, sections: [], closing: "" });

describe("os valores do envio", () => {
  it("preenche a franqueadora, o franqueado, a vigência e os campos do envio", () => {
    const v = valoresDoEnvio({
      franqueadora: FRANQUEADORA,
      unidade: null,
      franqueado: {
        party_kind: "pessoa",
        name: "Maria Teste",
        document: "52998224725",
        email: "m@example.com",
        phone: "43999998888",
        intended_city: "Maringá",
        cof_delivered_on: "2026-12-01",
        cof_version_no: 2,
      },
      qualificacao: { ...QUALIFICACAO_VAZIA, nationality: "brasileira", rg: "1", address_street: "Rua B", address_city: "Maringá" },
      parceiro: null,
      camposDoEnvio: { taxa_de_franquia: "R$ 50.000,00" },
      vigencia: { inicio: "2027-01-01", fim: null },
      hoje: "2026-12-21",
    });
    expect(v.franqueadora_razao_social).toBe("RISARTE FRANCHISING LTDA");
    expect(v.franqueadora_cnpj).toBe("11.222.333/0001-81");
    expect(v.franqueadora_endereco).toContain("Londrina/PR");
    expect(v.franqueado_documento).toBe("529.982.247-25");
    expect(v.cof_data_entrega).toBe("01/12/2026");
    expect(v.cof_versao).toBe("versão 2");
    expect(v.contrato_inicio).toBe("01/01/2027");
    expect(v.contrato_fim).toBeNull();
    expect(v.documento_data_extenso).toBe("21 de dezembro de 2026");
    expect(v.taxa_de_franquia).toBe("R$ 50.000,00");
    expect(v.unidade_nome).toBeUndefined();
  });

  it("na empresa franqueada, o nome é a razão social e quem assina é o representante", () => {
    const v = valoresDoEnvio({
      franqueadora: FRANQUEADORA,
      unidade: null,
      franqueado: { party_kind: "empresa", name: "Nome", document: "11222333000181", email: null, phone: null, intended_city: null, cof_delivered_on: null, cof_version_no: null },
      qualificacao: { ...QUALIFICACAO_VAZIA, legal_name: "EMPRESA LTDA", rep_name: "João", rep_cpf: "52998224725" },
      parceiro: null,
      camposDoEnvio: {},
      vigencia: null,
      hoje: "2026-12-21",
    });
    expect(v.franqueado_nome).toBe("EMPRESA LTDA");
    expect(v.franqueado_representante).toBe("João");
    expect(v.franqueado_representante_cpf).toBe("529.982.247-25");
  });

  it("no parceiro, a razão social e o endereço vêm do cadastro de fornecedores", () => {
    const v = valoresDoEnvio({
      franqueadora: FRANQUEADORA,
      unidade: null,
      franqueado: null,
      qualificacao: null,
      parceiro: {
        name: "Parceira",
        legal_name: "PARCEIRA LTDA",
        document: "11222333000181",
        address_zip: "86000000",
        address_street: "Rua C",
        address_number: "5",
        address_complement: null,
        address_district: null,
        address_city: "Londrina",
        address_state: "PR",
        representante: "Ana",
      },
      camposDoEnvio: {},
      vigencia: { inicio: "2027-01-01", fim: "2027-12-31" },
      hoje: "2026-12-21",
    });
    expect(v.parceiro_razao_social).toBe("PARCEIRA LTDA");
    expect(v.parceiro_cnpj).toBe("11.222.333/0001-81");
    expect(v.parceiro_endereco).toContain("Rua C, 5");
    expect(v.parceiro_representante).toBe("Ana");
    expect(v.contrato_fim).toBe("31/12/2027");
  });

  it("nenhum campo sai em branco: o que falta aparece pelo nome", () => {
    const body = corpo("{{franqueadora_razao_social}} {{unidade_nome}} {{taxa_de_franquia}} {{documento_numero}}");
    const falta = faltaNoTexto(body, { franqueadora_razao_social: "X", unidade_nome: null, taxa_de_franquia: "  " }, [{ key: "taxa_de_franquia", label: "Taxa de franquia" }]);
    expect(falta).toEqual(["a unidade (o franqueado ainda não está ligado a uma)", "Taxa de franquia"]);
  });

  it("o endereço da clínica em uma linha, com o CEP", () => {
    expect(enderecoDaClinica(FRANQUEADORA)).toBe("Rua A, 10, Centro, Londrina/PR, CEP 86010-000");
  });

  it("os campos da vigência existem nos dois públicos e no exemplo da pré-visualização", () => {
    for (const lista of [CAMPOS_DA_FRANQUIA, CAMPOS_DA_PARCERIA]) {
      const chaves = lista.map((c) => c.chave);
      expect(chaves).toContain("contrato_inicio");
      expect(chaves).toContain("contrato_fim");
    }
    expect(EXEMPLO_DA_PRE_VISUALIZACAO.contrato_inicio).toBeTruthy();
    expect(EXEMPLO_DA_PRE_VISUALIZACAO.contrato_fim).toBeTruthy();
  });
});

describe("a vigência do envio (L1)", () => {
  it("pede a vigência no contrato de franquia e na parceria, e a trava dos 10 dias no pré-contrato e no contrato", () => {
    expect(pedeVigencia("FRA-04")).toBe(true);
    expect(pedeVigencia("FRA-12")).toBe(true);
    expect(pedeVigencia("FRA-11")).toBe(false);
    expect(temTravaDosDezDias("FRA-03")).toBe(true);
    expect(temTravaDosDezDias("FRA-04")).toBe(true);
    expect(temTravaDosDezDias("FRA-02")).toBe(false);
  });

  it("recusa o que a porta recusa, e monta o que ela espera", () => {
    expect(vigenciaDoEnvio({ inicio: "", fim: "", renovaSozinho: false, avisoPrevio: "" }).ok).toBe(false);
    expect(vigenciaDoEnvio({ inicio: "2027-02-01", fim: "2027-01-01", renovaSozinho: false, avisoPrevio: "" }).ok).toBe(false);
    expect(vigenciaDoEnvio({ inicio: "2027-01-01", fim: "", renovaSozinho: true, avisoPrevio: "" }).ok).toBe(false);
    expect(vigenciaDoEnvio({ inicio: "2027-01-01", fim: "2028-01-01", renovaSozinho: false, avisoPrevio: "30" }).ok).toBe(false);
    expect(vigenciaDoEnvio({ inicio: "2027-01-01", fim: "2028-01-01", renovaSozinho: true, avisoPrevio: "30" })).toEqual({
      ok: true,
      contrato: { inicio: "2027-01-01", fim: "2028-01-01", renovacao_automatica: true, aviso_previo_dias: 30 },
    });
    expect(vigenciaDoEnvio({ inicio: "2027-01-01", fim: "", renovaSozinho: false, avisoPrevio: "" })).toEqual({ ok: true, contrato: { inicio: "2027-01-01" } });
  });
});

describe("as mensagens e a situação", () => {
  it("cada recusa da porta vira uma frase", () => {
    expect(recusaDoEnvioDaFranquia("COF_10_DAYS:2026-12-26", (i) => i.split("-").reverse().join("/"))).toContain("26/12/2026");
    expect(recusaDoEnvioDaFranquia("QUALIFICATION_INCOMPLETE:RG, profissão")).toContain("RG, profissão");
    expect(recusaDoEnvioDaFranquia("SEND_FIELD_MISSING:Taxa de franquia")).toContain('"Taxa de franquia"');
    expect(recusaDoEnvioDaFranquia("OPEN_PACKAGE_EXISTS:ASS-000123")).toContain("ASS-000123");
    expect(recusaDoEnvioDaFranquia("CLOSED")).toContain("encerrado");
    expect(recusaDoEnvioDaFranquia("NOT_ALLOWED")).toContain("permissão");
    expect(recusaDoEnvioDaFranquia("Could not find the function public.doc_signature_create_package")).toContain("5011");
  });

  it("a situação do envio aberto e o nome do arquivo assinado", () => {
    expect(situacaoDoEnvio("sent")).toBe("aguardando assinatura");
    expect(situacaoDoEnvio("partially_signed")).toBe("assinado em parte");
    expect(situacaoDoEnvio("signed")).toBeNull();
    expect(caminhoDoAssinado("c1", "d1", "ASS-000123")).toBe("c1/d1/ASS-000123-assinado.pdf");
  });

  it("quem assina tem nome próprio no documento e na ZapSign", () => {
    expect(qualificacaoDoTipo("franchisee")).toBe("Franqueado");
    expect(qualificacaoDoTipo("partner_representative")).toBe("Representante do parceiro");
  });
});

describe("a 5011 no banco", () => {
  it("a lista de origens dos pacotes continua com todas as de hoje (a 4017 tirava a venda direta)", () => {
    const i = sql.indexOf("signature_packages_origin_type_check\n  check");
    const trechoDaLista = sql.slice(i, sql.indexOf(";", i));
    for (const o of ["client", "plan_negotiation", "treatment_plan", "company", "company_document", "commercial_lead", "payment_renegotiation", "direct_sale", "doc_document"]) {
      expect(trechoDaLista, o).toContain(`'${o}'`);
    }
  });

  it("a porta confere quem envia, o modelo publicado, o processo aberto, os 10 dias, os campos, a qualificação e a vigência", () => {
    const porta = funcao("doc_signature_create_package");
    for (const marca of ["NOT_ALLOWED", "MODEL_NOT_PUBLISHED", "CLOSED", "COF_REQUIRED", "COF_10_DAYS", "SEND_FIELD_MISSING", "QUALIFICATION_INCOMPLETE", "CONTRACT_START_REQUIRED", "OPEN_PACKAGE_EXISTS", "SIGNERS_INVALID"]) {
      expect(porta, marca).toContain(marca);
    }
    expect(sql).toMatch(/revoke execute on function public\.doc_signature_create_package\([^)]*\) from public, anon, authenticated;/);
  });

  it("registrar o assinado é só da chave de serviço, e a versão nasce aceita", () => {
    expect(sql).toMatch(/revoke execute on function public\.doc_signature_register_signed\(uuid, text, bigint\) from public, anon, authenticated;\ngrant execute on function public\.doc_signature_register_signed\(uuid, text, bigint\) to service_role;/);
    expect(sql).not.toMatch(/grant execute on function public\.doc_signature_register_signed\([^)]*\) to authenticated/);
    const r = funcao("doc_signature_register_signed");
    expect(r).toContain("needs_review, signature_package_id, template_version_id");
    expect(r).toMatch(/v_pkg\.sent_by, false, v_pkg\.id, v_ver\.id/);
  });

  it("quem vê o pacote da franquia é o sigilo do documento, nos três lugares", () => {
    expect(funcao("signature_can_view_package")).toContain("public.doc_can_view_document(p.origin_id)");
    const policy = sql.slice(sql.indexOf('create policy "signature_packages_select"'));
    expect(policy.slice(0, 600)).toContain("public.doc_can_view_document(origin_id)");
    for (const f of ["signature_cancel_package", "signature_mark_notified"]) {
      expect(funcao(f), f).toContain("public._doc_sig_can_manage(v_uid, v_pkg.origin_id)");
    }
  });

  it("a qualificação que o banco cobra é a mesma da tela (espelho de faltaNaQualificacao)", () => {
    const gaps = funcao("_doc_qualification_gaps");
    const tudoVazio = faltaNaQualificacao({ party_kind: "pessoa", name: "X", document: null }, QUALIFICACAO_VAZIA);
    const empresa = faltaNaQualificacao({ party_kind: "empresa", name: "X", document: null }, QUALIFICACAO_VAZIA);
    for (const rotulo of [...tudoVazio, ...empresa]) expect(gaps, rotulo).toContain(`'${rotulo}'`);
  });

  it("o checklist e a situação do contrato contam a versão nova que exige assinatura (K12)", () => {
    expect(funcao("_doc_doc_state")).toContain("when d.resign is not null then 'pendente'");
    const ck = funcao("_doc_checklist_raw");
    expect(ck).toContain("when l.resign_no is not null then 'pendente'");
    expect(ck).toContain("when l.code = 'FRA-12' and l.cur_no is null and coalesce(l.pa_total, 0) > 0 then l.pa_pior");
    // O alias da lateral das parcerias não pode colidir com o "pa" de profiles.
    expect(ck).toContain(") pp on true");
  });
});

describe("o código usa a 5011 nos lugares certos", () => {
  it("o retorno da ZapSign guarda o contrato da franquia no documento, depois do PDF", () => {
    const w = ler("src/lib/signatures/webhook-apply.ts");
    const salvo = w.indexOf('event_type: "signed_file_saved"');
    const registra = w.indexOf("registrarAssinadoNoDocumento(admin, packageId, bytes)");
    expect(salvo).toBeGreaterThan(-1);
    expect(registra).toBeGreaterThan(salvo);
  });

  it("a rotina de hora em hora tenta de novo o que não entrou (L5)", () => {
    expect(ler("src/lib/signatures/rotina-horaria.ts")).toContain("registrarAssinadosPendentes(admin)");
  });

  it("enviar, cancelar e reenviar o pacote da franquia perguntam ao banco quem gere a franquia (L9)", () => {
    expect(ler("src/lib/signatures/send.ts")).toContain('rpc("doc_signature_can_manage_package"');
    const p = ler("src/lib/signatures/pacote.ts");
    expect(p).toContain('rpc("doc_signature_can_manage_package"');
    expect(p).not.toMatch(/podeNoBanco\(await createClient\(\), "acao\.assinaturas/);
  });
});
