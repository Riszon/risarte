import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CAMPOS_DA_FRANQUIA,
  CAMPOS_DA_PARCERIA,
  EXEMPLO_DA_PRE_VISUALIZACAO,
  QUALIFICACAO_VAZIA,
  camposDesconhecidosDoModelo,
  chaveDoRotulo,
  clausulasSemTexto,
  faltaNaQualificacao,
  lerCamposDoEnvio,
  lerQualificacao,
  preVisualizar,
  problemasDosCamposDoEnvio,
  qualificacaoEmTexto,
} from "@/lib/documentos/modelos";
import { mensagemDoBanco } from "@/lib/documentos/regras";
import { camposDoTexto } from "@/lib/signatures/variables";

/**
 * DOC6b1 (5010): os modelos de contrato da franquia e da parceria, com
 * versão e aprovação; a qualificação do franqueado; os campos do envio.
 */

const ler = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const sql = ler("supabase/migrations/5010_documentos_modelos_de_contrato.sql");

function trecho(inicio: string): string {
  const i = sql.indexOf(inicio);
  expect(i, `não achei ${inicio}`).toBeGreaterThanOrEqual(0);
  const fim = sql.indexOf("\n$$;", i);
  return sql.slice(i, fim);
}

describe("os campos que o sistema preenche (K1, K5)", () => {
  it("as duas listas não repetem chave e o exemplo cobre todas", () => {
    for (const lista of [CAMPOS_DA_FRANQUIA, CAMPOS_DA_PARCERIA]) {
      const chaves = lista.map((c) => c.chave);
      expect(new Set(chaves).size).toBe(chaves.length);
      for (const c of chaves) expect(EXEMPLO_DA_PRE_VISUALIZACAO[c], c).toBeTruthy();
    }
  });

  it("o esqueleto semeado só usa campos que o sistema sabe preencher", () => {
    const semente = sql.slice(sql.indexOf("$seed$"), sql.lastIndexOf("$seed$"));
    const usados = camposDoTexto(semente);
    expect(usados.length).toBeGreaterThan(5);
    const conhecidos = new Set([...CAMPOS_DA_FRANQUIA, ...CAMPOS_DA_PARCERIA].map((c) => c.chave));
    for (const c of usados) expect(conhecidos.has(c), c).toBe(true);
    // a parte da parceria usa só os campos dela
    expect(semente).toMatch(/r\.audience = 'partner'\s+then '\{\{parceiro_razao_social\}\}/);
  });

  it("campo desconhecido é apontado; campo do envio declarado passa", () => {
    const body = {
      preamble: "Entre {{franqueadora_razao_social}} e {{franqueado_qualificacao}}.",
      sections: [{ title: "Valores", body: "Taxa de {{taxa_de_franquia}} e {{campo_inventado}}." }],
      closing: "{{documento_data_extenso}}",
    };
    expect(camposDesconhecidosDoModelo(body, "franchisee", [{ key: "taxa_de_franquia", label: "Taxa" }])).toEqual(["campo_inventado"]);
    // na parceria, campo do franqueado não existe
    expect(camposDesconhecidosDoModelo(body, "partner", [{ key: "taxa_de_franquia", label: "Taxa" }])).toEqual([
      "franqueado_qualificacao",
      "campo_inventado",
    ]);
  });

  it("campos do envio: chave da etiqueta, repetido, colisão com o sistema e chave inválida", () => {
    expect(chaveDoRotulo("Taxa de franquia (R$)")).toBe("taxa_de_franquia_r");
    expect(chaveDoRotulo("Território")).toBe("territorio");
    expect(problemasDosCamposDoEnvio([{ key: "prazo", label: "Prazo" }], "franchisee")).toEqual([]);
    expect(problemasDosCamposDoEnvio([{ key: "prazo", label: "Prazo" }, { key: "prazo", label: "Prazo 2" }], "franchisee")[0]).toMatch(/repetido/);
    expect(problemasDosCamposDoEnvio([{ key: "franqueado_nome", label: "Nome" }], "franchisee")[0]).toMatch(/já preenche/);
    expect(problemasDosCamposDoEnvio([{ key: "1x", label: "X" }], "franchisee")[0]).toMatch(/começar por letra/);
    expect(problemasDosCamposDoEnvio([{ key: "x1", label: " " }], "franchisee")[0]).toMatch(/sem nome/);
  });

  it("o banco confere os campos do envio com a mesma regra da chave", () => {
    const corpo = trecho("create or replace function public._doc_model_check");
    expect(corpo).toContain("'^[a-z][a-z0-9_]{1,40}$'");
    expect(corpo).toContain("raise exception 'SEND_FIELDS_INVALID'");
  });

  it("a pré-visualização põe o exemplo e mostra o campo do envio entre colchetes", () => {
    const out = preVisualizar(
      { preamble: "{{franqueado_nome}}", sections: [{ title: "T", body: "Taxa: {{taxa_de_franquia}}" }], closing: "" },
      [{ key: "taxa_de_franquia", label: "Taxa de franquia" }],
    );
    expect(out.preamble).toBe("Maria Exemplo");
    expect(out.sections[0].body).toBe("Taxa: [Taxa de franquia]");
  });

  it("lerCamposDoEnvio aguenta lixo", () => {
    expect(lerCamposDoEnvio(null)).toEqual([]);
    expect(lerCamposDoEnvio([{ key: "a1", label: "A" }, 3, null])).toEqual([{ key: "a1", label: "A" }]);
  });
});

describe("o esqueleto não vai para aprovação (K2)", () => {
  it("cláusula vazia ou com o aviso do sistema conta como sem texto", () => {
    expect(
      clausulasSemTexto({
        preamble: "",
        sections: [
          { title: "a", body: "[Escreva aqui o texto desta cláusula.]" },
          { title: "b", body: "  " },
          { title: "c", body: "Texto de verdade." },
        ],
        closing: "",
      }),
    ).toBe(2);
  });
  it("o banco recusa pela mesma marca", () => {
    const corpo = trecho("create or replace function public.doc_model_submit");
    expect(corpo).toContain("like '%[Escreva aqui%'");
    expect(corpo).toContain("raise exception 'TEXT_NOT_WRITTEN'");
  });
});

describe("quem escreveu não aprova (K3)", () => {
  it("a aprovação recusa quem criou, editou ou mandou a versão", () => {
    const corpo = trecho("create or replace function public.doc_model_approve");
    expect(corpo).toMatch(/array\[v_v\.created_by, v_v\.updated_by, v_v\.submitted_by\]/);
    expect(corpo).toContain("raise exception 'AUTHOR_CANNOT_APPROVE'");
    // `coalesce`: comparação com nulo não pode deixar passar
    expect(corpo).toMatch(/if coalesce\(v_uid = any/);
  });
  it("devolver exige orientação; a primeira versão não pede nova assinatura (J14)", () => {
    const corpo = trecho("create or replace function public.doc_model_approve");
    expect(corpo).toContain("raise exception 'NOTE_REQUIRED'");
    expect(corpo).toContain("case when v_prev is null then false else coalesce(p_requires_resign, false) end");
  });
  it("a mensagem da recusa é clara", () => {
    expect(mensagemDoBanco("AUTHOR_CANNOT_APPROVE")).toMatch(/não a aprova/);
    expect(mensagemDoBanco("TEXT_NOT_WRITTEN")).toMatch(/esqueleto/);
    expect(mensagemDoBanco("MODEL_IN_DOCUMENTS")).toMatch(/Modelos de contrato/);
  });
});

describe("o modelo da franquia só muda pelas portas (K1)", () => {
  it("a trava do modelo lê a marca, e a semente a desliga no fim", () => {
    const guarda = trecho("create or replace function public.signature_templates_doc_models_guard");
    expect(guarda).toContain("current_setting('risarte.doc_models', true)");
    expect(guarda).toContain("security invoker");
    const semente = sql.slice(sql.indexOf("$seed$"), sql.lastIndexOf("$seed$"));
    expect(semente.trim().endsWith("perform set_config('risarte.doc_models', 'off', true);\nend;")).toBe(true);
  });
  it("versão publicada não muda de texto e nenhuma versão se apaga", () => {
    const guarda = trecho("create or replace function public.signature_template_versions_guard");
    expect(guarda).toContain("raise exception 'VERSION_LOCKED'");
    expect(guarda).toContain("old.status = 'publicada' and new.status = 'substituida'");
  });
  it("a tela de Assinaturas não lista nem edita os modelos da franquia", () => {
    const lista = ler("src/app/(app)/assinaturas/configuracoes/modelos/page.tsx");
    expect(lista).toContain('.in("audience", ["patient", "company"])');
    const editar = ler("src/app/(app)/assinaturas/configuracoes/modelos/[id]/page.tsx");
    expect(editar).toContain('if (data.source === "doc_models") redirect(`/documentos/modelos/${data.code}`);');
  });
  it("as portas novas: fechadas sem login; as internas fechadas a todos", () => {
    for (const f of [
      "doc_models_list()",
      "doc_model_versions(text)",
      "doc_model_save_draft(uuid, jsonb, jsonb, text)",
      "doc_model_submit(uuid)",
      "doc_model_discard(uuid)",
      "doc_model_approve(uuid, boolean, text, boolean)",
      "doc_franchise_save_qualification(uuid, jsonb)",
    ]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to authenticated;`);
    }
    for (const f of ["_doc_models_can(uuid, text)", "_doc_models_can_see(uuid)", "_doc_model_check(jsonb, jsonb)", "_doc_model_template(uuid)"]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).not.toContain(`grant execute on function public.${f}`);
    }
  });
});

describe("a qualificação do franqueado (K4)", () => {
  const pessoa = { party_kind: "pessoa" as const, name: "Maria Teste", document: "52998224725" };
  const empresa = { party_kind: "empresa" as const, name: "Clínica Teste", document: "11222333000181" };
  const endereco = { address_street: "Rua A", address_number: "10", address_city: "Maringá", address_state: "PR", address_zip: "87000000" };

  it("pessoa: o parágrafo completo, com o CPF formatado", () => {
    const q = lerQualificacao({ ...endereco, nationality: "brasileira", marital_status: "casada", profession: "dentista", rg: "1.234.567-8" });
    expect(faltaNaQualificacao(pessoa, q)).toEqual([]);
    expect(qualificacaoEmTexto(pessoa, q)).toBe(
      "Maria Teste, brasileira, casada, dentista, portador(a) do RG nº 1.234.567-8 e inscrito(a) no CPF sob o nº 529.982.247-25, residente e domiciliado(a) em Rua A, 10, Maringá/PR, CEP 87000-000",
    );
  });

  it("empresa: a sede e quem a representa", () => {
    const q = lerQualificacao({ ...endereco, legal_name: "CLINICA TESTE LTDA", rep_name: "João", rep_cpf: "52998224725", rep_role: "sócio" });
    expect(faltaNaQualificacao(empresa, q)).toEqual([]);
    expect(qualificacaoEmTexto(empresa, q)).toBe(
      "CLINICA TESTE LTDA, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº 11.222.333/0001-81, com sede em Rua A, 10, Maringá/PR, CEP 87000-000, neste ato representada por João, sócio, inscrito(a) no CPF sob o nº 529.982.247-25",
    );
  });

  it("o que falta é dito, e o texto sai com a linha em branco no lugar", () => {
    expect(faltaNaQualificacao(pessoa, QUALIFICACAO_VAZIA)).toEqual(["endereço (rua e cidade)", "nacionalidade", "estado civil", "profissão", "RG"]);
    expect(faltaNaQualificacao({ ...empresa, document: null }, QUALIFICACAO_VAZIA)).toEqual([
      "CNPJ",
      "endereço (rua e cidade)",
      "nome do representante legal",
      "CPF do representante legal",
      "cargo do representante legal",
    ]);
    expect(qualificacaoEmTexto(pessoa, QUALIFICACAO_VAZIA)).toContain("residente e domiciliado(a) em ________________");
  });

  it("o banco recusa CPF do representante errado e grava a UF em maiúscula", () => {
    const corpo = trecho("create or replace function public.doc_franchise_save_qualification");
    expect(corpo).toContain("length(v_rep_cpf) <> 11");
    expect(corpo).toContain("raise exception 'BAD_DOCUMENT'");
    expect(corpo).toContain("upper(btrim(coalesce(p_data->>'address_state', '')))");
    expect(corpo).toContain("raise exception 'CLOSED'");
  });
});
