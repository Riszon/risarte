import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  LEMBRETE_DE_LEITURA_DIAS,
  PRAZO_DE_LEITURA_DIAS,
  acoesDoNormativo,
  caminhoDoNormativo,
  mensagemDoNormativo,
  normalizarSigla,
  podeConfirmar,
  prazoDaLeitura,
  resumoDoPublico,
  revisaoEmAndamento,
  rotuloDaRevisao,
  siglaValida,
  situacaoNaLista,
  textoDoPrazo,
} from "@/lib/documentos/normativos";
import { caminhoDoPortal } from "@/lib/auth";

// DOC4a (5004): POPs e orientações — escrever, aprovar, publicar, ler, revisar.
// A verdade é do banco; aqui ficam os espelhos e os textos da tela.

const SQL = readFileSync("supabase/migrations/5004_documentos_normativos.sql", "utf8").replace(/\r\n/g, "\n");

describe("prazo de leitura (G6)", () => {
  it("15 dias contados de quando a leitura passou a contar", () => {
    expect(prazoDaLeitura("2026-12-16", "2026-12-16")).toEqual({ ate: "2026-12-31", faltam: 15, atrasada: false });
    expect(prazoDaLeitura("2026-12-16", "2026-12-31").atrasada).toBe(false);
    expect(prazoDaLeitura("2026-12-16", "2027-01-01")).toEqual({ ate: "2026-12-31", faltam: -1, atrasada: true });
  });

  it("o texto do prazo", () => {
    expect(textoDoPrazo({ ate: "", faltam: 0, atrasada: false })).toBe("Vence hoje");
    expect(textoDoPrazo({ ate: "", faltam: 1, atrasada: false })).toBe("Falta 1 dia");
    expect(textoDoPrazo({ ate: "", faltam: -3, atrasada: true })).toBe("Atrasada há 3 dias");
  });

  it("espelho do banco: o prazo e o lembrete da tela são os mesmos da rotina", () => {
    expect(SQL).toContain(`('lembrete', ${LEMBRETE_DE_LEITURA_DIAS}), ('atraso', ${PRAZO_DE_LEITURA_DIAS})`);
    expect(SQL).toContain(`tg.since + ${PRAZO_DE_LEITURA_DIAS}`);
    expect(SQL).toContain(`p_today - t.since >= ${PRAZO_DE_LEITURA_DIAS}`);
  });
});

describe("código próprio e revisão", () => {
  it("rótulo com a revisão em dois dígitos", () => {
    expect(rotuloDaRevisao("POP-ESTER-001", 2)).toBe("POP-ESTER-001 rev. 02");
    expect(rotuloDaRevisao("POP-ESTER-001", null)).toBe("POP-ESTER-001");
  });

  it("a sigla: sem acento, sem espaço, maiúscula, 2 a 8", () => {
    expect(normalizarSigla("estér il")).toBe("ESTERIL");
    expect(siglaValida("ESTER")).toBe(true);
    expect(siglaValida("E")).toBe(false);
    expect(siglaValida("ESTERILIZ")).toBe(false);
    // O mesmo padrão do banco.
    expect(SQL).toContain("v_sigla !~ '^[A-Z0-9]{2,8}$'");
  });

  it("o anexo vai para normativos/<id>/ — o banco confere o começo", () => {
    const id = "11111111-1111-1111-1111-111111111111";
    expect(caminhoDoNormativo(id, "abc", "application/pdf")).toBe(`normativos/${id}/abc.pdf`);
    expect(SQL).toContain("p_path not like ('normativos/' || v_rev.norm_id::text || '/%')");
    expect(() => caminhoDoNormativo(id, "abc", "text/html")).toThrow();
  });
});

describe("situação na lista", () => {
  it("publicado com revisão em andamento continua publicado", () => {
    expect(situacaoNaLista("publicado", "rascunho")).toBe("publicado");
    expect(situacaoNaLista("rascunho", "aguardando_aprovacao")).toBe("aguardando_aprovacao");
    expect(situacaoNaLista("qualquer", null)).toBe("rascunho"); // desconhecido nunca vira "publicado"
  });

  it("a revisão em andamento", () => {
    expect(revisaoEmAndamento([{ status: "publicada" }, { status: "em_revisao" }])).toEqual({ status: "em_revisao" });
    expect(revisaoEmAndamento([{ status: "publicada" }, { status: "descartada" }])).toBeNull();
  });
});

describe("o que cada um pode fazer (G2: quem escreveu não aprova)", () => {
  const base = { usuario: "u1", podeEscrever: true, podeAprovar: true, publicado: false, retirado: false };

  it("o autor vê o aviso em vez do botão de aprovar", () => {
    const a = acoesDoNormativo({ ...base, andamento: { status: "aguardando_aprovacao", revisorId: null, autores: ["u1", null, null] } });
    expect(a.aprovar).toBe(false);
    expect(a.autorNaoAprova).toBe(true);
    const b = acoesDoNormativo({ ...base, andamento: { status: "aguardando_aprovacao", revisorId: null, autores: ["u2", "u2", "u2"] } });
    expect(b.aprovar).toBe(true);
  });

  it("só o revisor escolhido revisa", () => {
    expect(acoesDoNormativo({ ...base, andamento: { status: "em_revisao", revisorId: "u1", autores: [] } }).revisar).toBe(true);
    expect(acoesDoNormativo({ ...base, andamento: { status: "em_revisao", revisorId: "u9", autores: [] } }).revisar).toBe(false);
  });

  it("público: antes de publicar quem escreve; depois só quem aprova", () => {
    const so = { ...base, podeAprovar: false, andamento: null };
    expect(acoesDoNormativo({ ...so, publicado: false }).publico).toBe(true);
    expect(acoesDoNormativo({ ...so, publicado: true }).publico).toBe(false);
  });

  it("descartar só existe com uma revisão publicada (senão é retirar)", () => {
    const r = { status: "rascunho", revisorId: null, autores: [] };
    expect(acoesDoNormativo({ ...base, publicado: false, andamento: r }).descartar).toBe(false);
    expect(acoesDoNormativo({ ...base, publicado: true, andamento: r }).descartar).toBe(true);
  });

  it("retirado: nada mais", () => {
    const a = acoesDoNormativo({ ...base, retirado: true, publicado: true, andamento: null });
    expect(Object.values(a).every((v) => v === false)).toBe(true);
  });

  it("o banco tem a mesma regra: autor, quem enviou e quem editou não aprovam", () => {
    expect(SQL).toContain(
      "if v_uid = any (array_remove(array[v_rev.created_by, v_rev.submitted_by, v_rev.updated_by], null)) then\n    raise exception 'AUTHOR_CANNOT_APPROVE';",
    );
  });
});

describe("confirmação de leitura (decisão 10)", () => {
  const base = { precisaLer: true, jaLeu: false, temTexto: true, temArquivo: false, chegouAoFim: false, abriuOArquivo: false };
  it("só depois de chegar ao fim do texto e abrir o arquivo", () => {
    expect(podeConfirmar(base)).toBe(false);
    expect(podeConfirmar({ ...base, chegouAoFim: true })).toBe(true);
    expect(podeConfirmar({ ...base, chegouAoFim: true, temArquivo: true })).toBe(false);
    expect(podeConfirmar({ ...base, chegouAoFim: true, temArquivo: true, abriuOArquivo: true })).toBe(true);
  });
  it("quem já leu ou não precisa ler não vê o botão", () => {
    expect(podeConfirmar({ ...base, chegouAoFim: true, jaLeu: true })).toBe(false);
    expect(podeConfirmar({ ...base, chegouAoFim: true, precisaLer: false })).toBe(false);
  });
});

describe("o público numa linha", () => {
  const nome = () => "Risarte Unidade Teste";
  it("funções e lugares", () => {
    expect(resumoDoPublico(["asb", "tsb"], [{ level: "unidade", clinic_id: "x" }], false, nome)).toBe(
      "ASB e TSB · Risarte Unidade Teste",
    );
    expect(resumoDoPublico([], [{ level: "rede" }], true, nome)).toBe(
      "Para pacientes (a equipe entrega) · Todas as funções · A rede toda",
    );
    expect(resumoDoPublico(["asb"], [], false, nome)).toBe("Público ainda não definido");
  });
});

describe("G1: a leitura chega à equipe, também no portal", () => {
  it("as telas de leitura abrem no portal; as de escrever, não", () => {
    expect(caminhoDoPortal("/documentos/leitura")).toBe(true);
    expect(caminhoDoPortal("/documentos/leitura/DOC-000123")).toBe(true);
    expect(caminhoDoPortal("/documentos/normativos")).toBe(false);
    expect(caminhoDoPortal("/documentos")).toBe(false);
    expect(caminhoDoPortal("/documentos/leitura/DOC-1")).toBe(false);
  });

  it("as portas de leitura não pedem o módulo Documentos (D2 continua para o resto)", () => {
    const corpo = SQL.slice(SQL.indexOf("create or replace function public.doc_my_reading()"));
    const ate = corpo.slice(0, corpo.indexOf("revoke execute"));
    expect(ate).not.toContain("modulo.documentos");
  });
});

describe("o checklist não leva normativo", () => {
  it("a 5004 recria o checklist com o filtro da família", () => {
    expect(SQL).toContain("     where t.active\n       and t.family <> 'normativo'\n       and public._doc_owner_fits(t.owner_kind, v_type)");
  });
});

describe("mensagens", () => {
  it("os códigos dos normativos têm texto próprio, e o resto cai no do módulo", () => {
    expect(mensagemDoNormativo("AUTHOR_CANNOT_APPROVE")).toMatch(/outra pessoa precisa aprovar/);
    expect(mensagemDoNormativo("NOT_IN_REVIEW")).toBe("Este documento não está em revisão.");
    expect(mensagemDoNormativo("NOT_ALLOWED")).toMatch(/permissão/);
    expect(mensagemDoNormativo("XYZ")).toBeNull();
  });

  it("todo código que a 5004 levanta tem mensagem", () => {
    const codigos = new Set([...SQL.matchAll(/raise exception '([A-Z_]+)'/g)].map((m) => m[1]));
    codigos.delete("APPEND_ONLY"); // só gatilho: tela nenhuma chega lá
    codigos.delete("CLINIC_NOT_FOUND"); // do checklist recriado (já tinha)
    for (const c of codigos) expect(mensagemDoNormativo(c), c).not.toBeNull();
  });
});
