import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// 0.507.0 (02/12/2026), etapa 3 do cockpit: "tem duas telas que podem ser
// feito o atendimento do coordenador clínico para avaliação/reavaliação"
// (relato do dono). A avaliação se faz no cockpit; a aba Clínico da ficha
// fica só para consulta.

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const ficha = ler("src/app/(app)/prontuarios/[id]/page.tsx");

/** O trecho da aba Clínico: do painel dela até o da aba seguinte. */
function abaClinico(): string {
  const a = ficha.indexOf('<TabPanel id="clinico"');
  const b = ficha.indexOf('<TabPanel id="odontograma"');
  if (a < 0 || b < a) throw new Error("não achei a aba Clínico na ficha — a régua não mediu nada");
  return ficha.slice(a, b);
}

describe("a aba Clínico da ficha é um resumo", () => {
  const aba = abaClinico();

  it("a seção da avaliação abre só para leitura, para todos", () => {
    const secao = aba.slice(aba.indexOf("<ClinicalSection"));
    expect(secao).toContain("canEdit={false}");
    expect(secao).toContain("canSendToPlanning={false}");
    expect(secao.slice(0, secao.indexOf("/>"))).not.toContain("canEditClinical");
  });

  it("quem avalia tem o botão que leva à tela da avaliação", () => {
    expect(aba).toContain("Abrir avaliação →");
    expect(aba).toContain("href={`/avaliacao/${client.id}`}");
    expect(aba).toContain("Resumo da avaliação, só para consulta.");
  });

  it("o resumo diz o que o Coordenador indicou e sugeriu", () => {
    expect(aba).toContain("indicacaoDeOrtodontia");
    expect(aba).toContain("sugestoesDePpr[0]");
  });

  it("o filtro por rodada continua na ficha", () => {
    expect(ler("src/app/(app)/prontuarios/[id]/clinical-section.tsx")).toContain("setRoundFilter(e.id)");
  });

  it("a certificação aponta o consentimento para onde ele se registra", () => {
    const cert = ler("src/lib/certificacao.ts");
    expect(cert).not.toContain("aba Clínico → Registrar consentimento");
    expect(cert).toContain("Cockpit de Avaliação → área Anamnese → Registrar consentimento");
  });
});
