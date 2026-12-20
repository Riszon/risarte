import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  TIPOS_DE_ARQUIVO,
  TAMANHO_MAXIMO,
  caminhoDoArquivo,
  mensagemDoBanco,
  prazoPorExtenso,
  recusaDoArquivo,
  resumoDoChecklist,
  validadeDoEnvio,
} from "@/lib/documentos/regras";
import { CAPACIDADES } from "@/lib/permissions";

const sql = readFileSync("supabase/migrations/5001_documentos_alicerce.sql", "utf8").replace(/\r\n/g, "\n");
const HOJE = "2026-12-15";

describe("validade do envio (espelho de doc_register_version)", () => {
  it("sem validade não guarda data, mesmo informada", () => {
    expect(validadeDoEnvio({ tipo: "sem_validade", dias: null, emissao: null, informada: "2027-01-01", hoje: HOJE }))
      .toEqual({ ok: true, validade: null, origem: null });
  });
  it("informada exige a data", () => {
    expect(validadeDoEnvio({ tipo: "informada", dias: null, emissao: "2026-12-01", informada: null, hoje: HOJE }))
      .toEqual({ ok: false, erro: "VALID_UNTIL_REQUIRED" });
  });
  it("prazo padrão conta da emissão (Londrina, 730 dias)", () => {
    expect(validadeDoEnvio({ tipo: "prazo_padrao", dias: 730, emissao: "2026-01-10", informada: null, hoje: HOJE }))
      .toEqual({ ok: true, validade: "2028-01-10", origem: "calculada" });
  });
  it("prazo padrão sem emissão é recusado", () => {
    expect(validadeDoEnvio({ tipo: "prazo_padrao", dias: 365, emissao: null, informada: null, hoje: HOJE }))
      .toEqual({ ok: false, erro: "ISSUED_ON_REQUIRED" });
  });
  it("a data escrita no documento vence o prazo padrão", () => {
    expect(validadeDoEnvio({ tipo: "prazo_padrao", dias: 365, emissao: "2026-01-10", informada: "2026-06-30", hoje: HOJE }))
      .toEqual({ ok: true, validade: "2026-06-30", origem: "informada" });
  });
  it("emissão no futuro e validade antes da emissão são recusadas", () => {
    expect(validadeDoEnvio({ tipo: "opcional", dias: null, emissao: "2026-12-16", informada: null, hoje: HOJE }).ok).toBe(false);
    expect(validadeDoEnvio({ tipo: "opcional", dias: null, emissao: "2026-12-10", informada: "2026-12-01", hoje: HOJE }))
      .toEqual({ ok: false, erro: "VALID_BEFORE_ISSUED" });
  });
  it("o banco tem os mesmos quatro códigos de recusa", () => {
    for (const c of ["VALID_UNTIL_REQUIRED", "ISSUED_ON_REQUIRED", "VALID_BEFORE_ISSUED", "ISSUED_IN_FUTURE"]) {
      expect(sql).toContain(`raise exception '${c}'`);
    }
    expect(sql).toContain("v_valid := p_issued_on + v_rule.validity_days;");
  });
});

describe("arquivo (espelho da pasta documentos)", () => {
  it("recusa vazio, grande e formato estranho", () => {
    expect(recusaDoArquivo({ size: 0, type: "application/pdf" })).not.toBeNull();
    expect(recusaDoArquivo({ size: TAMANHO_MAXIMO + 1, type: "application/pdf" })).not.toBeNull();
    expect(recusaDoArquivo({ size: 10, type: "application/zip" })).not.toBeNull();
    expect(recusaDoArquivo({ size: TAMANHO_MAXIMO, type: "application/pdf" })).toBeNull();
  });
  it("os formatos e o limite são os da pasta no banco", () => {
    expect(sql).toContain("'documentos', 'documentos', false, 20971520");
    for (const mime of Object.keys(TIPOS_DE_ARQUIVO)) expect(sql).toContain(`'${mime}'`);
    expect(TAMANHO_MAXIMO).toBe(20971520);
  });
  it("o caminho começa pela unidade e pelo documento, sem o nome do arquivo", () => {
    expect(caminhoDoArquivo("c1", "d1", "x", "application/pdf")).toBe("c1/d1/x.pdf");
    expect(sql).toContain("v_path not like (v_doc.clinic_id::text || '/' || v_doc.id::text || '/%')");
  });
});

describe("checklist", () => {
  it("conta só o exigido (não conta dispensa nem o que não vale ali)", () => {
    const r = resumoDoChecklist([
      { situacao: "pendente" }, { situacao: "em_dia" }, { situacao: "vencido" },
      { situacao: "nao_se_aplica" }, { situacao: "fora" },
    ]);
    expect(r.exigidos).toBe(3);
    expect(r.fora).toBe(1);
  });
  it("característica sem resposta mantém o documento exigido (D3)", () => {
    // Só o "não" explícito tira: `char_value is false`, nunca `is not true`.
    // A conta mora na 5002 desde a DOC2 (`_doc_checklist_raw`).
    const sql5002 = readFileSync("supabase/migrations/5002_documentos_validade_e_alertas.sql", "utf8").replace(/\r\n/g, "\n");
    expect(sql).toContain("b.requires_characteristic is not null and b.char_value is false then 'fora'");
    expect(sql5002).toContain("l.requires_characteristic is not null and l.char_value is false then 'fora'");
    expect(sql + sql5002).not.toMatch(/char_value is not true/);
  });
});

describe("textos", () => {
  it("prazo por extenso", () => {
    expect(prazoPorExtenso(730)).toBe("2 anos");
    expect(prazoPorExtenso(365)).toBe("1 ano");
    expect(prazoPorExtenso(1461)).toBe("4 anos");
    expect(prazoPorExtenso(182)).toBe("6 meses");
    expect(prazoPorExtenso(180)).toBe("6 meses");
    expect(prazoPorExtenso(45)).toBe("45 dias");
    expect(prazoPorExtenso(null)).toBe("—");
  });
  it("traduz o erro do banco e não inventa o que não conhece", () => {
    expect(mensagemDoBanco("ERROR: NOT_ALLOWED")).toMatch(/permissão/);
    expect(mensagemDoBanco("qualquer outra coisa")).toBeNull();
  });
});

describe("D2: o módulo nasce só com o Admin Master", () => {
  it("nenhuma permissão de Documentos tem papel no padrão", () => {
    const doModulo = CAPACIDADES.filter((c) => c.id.includes("documentos"));
    expect(doModulo.length).toBe(20); // + escrever e aprovar modelos de contrato (DOC6b1, 5010); + gerir franqueados (DOC6a, 5009); + cadastrar equipamentos (DOC5b, 5008); + ver e enviar documentos da equipe (DOC5a, 5007); 9 da DOC1 + "conferir" (DOC2, 5002) + "painel_rede" (DOC3, 5003) + escrever e aprovar normativos (DOC4a, 5004) + adotar (DOC4b, 5006)
    for (const c of doModulo) expect(c.padrao).toEqual([]);
  });
  it("o banco semeia as mesmas, vazias, e nenhuma linha na matriz", () => {
    const sql5002 = readFileSync("supabase/migrations/5002_documentos_validade_e_alertas.sql", "utf8");
    const sql5003 = readFileSync("supabase/migrations/5003_documentos_paineis_e_nota.sql", "utf8");
    const sql5004 = readFileSync("supabase/migrations/5004_documentos_normativos.sql", "utf8");
    const sql5006 = readFileSync("supabase/migrations/5006_documentos_normativos_adocao.sql", "utf8");
    const sql5007 = readFileSync("supabase/migrations/5007_documentos_pessoas.sql", "utf8");
    const sql5008 = readFileSync("supabase/migrations/5008_documentos_equipamentos.sql", "utf8");
    const sql5009 = readFileSync("supabase/migrations/5009_documentos_franquia_e_contratos.sql", "utf8");
    const sql5010 = readFileSync("supabase/migrations/5010_documentos_modelos_de_contrato.sql", "utf8");
    const todas = sql + sql5002 + sql5003 + sql5004 + sql5006 + sql5007 + sql5008 + sql5009 + sql5010;
    for (const c of CAPACIDADES.filter((x) => x.id.includes("documentos"))) {
      expect(todas).toContain(`('${c.id}'`);
    }
    expect(todas).not.toMatch(/insert into public\.permission_matrix/);
  });
});

describe("a função nova fica fora dos pacientes", () => {
  it("user_full_access_clinic_ids exclui quality_franchisor nos três caminhos", () => {
    const corpo = sql.slice(sql.indexOf("function public.user_full_access_clinic_ids"), sql.indexOf("$function$;"));
    expect(corpo.match(/quality_franchisor/g)?.length).toBe(3);
  });
});
