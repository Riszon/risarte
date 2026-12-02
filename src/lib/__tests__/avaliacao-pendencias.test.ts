import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  areaInicial,
  lerArea,
  pendenciasDaAvaliacao,
  type EstadoDaAvaliacao,
} from "@/lib/avaliacao-pendencias";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const pronto: EstadoDaAvaliacao = {
  temConsentimento: true,
  anamneseFalta: false,
  anamneseVencida: false,
  ehReavaliacao: false,
  marcasNoOdontograma: 2,
  arquivos: 3,
  ortodontiaIndicada: false,
  pprSugerido: false,
  qualidadeSemResposta: null,
};

const de = (e: Partial<EstadoDaAvaliacao>) => pendenciasDaAvaliacao({ ...pronto, ...e });
const item = (e: Partial<EstadoDaAvaliacao>, chave: string) => de(e).find((p) => p.chave === chave);

describe("o que falta na avaliação", () => {
  it("com tudo feito, nada trava e nada é lembrete", () => {
    expect(de({}).every((p) => p.situacao === "feito")).toBe(true);
  });

  it("só a anamnese trava o envio", () => {
    const tudoFaltando = de({
      temConsentimento: false,
      anamneseFalta: true,
      marcasNoOdontograma: 0,
      arquivos: 0,
      qualidadeSemResposta: 4,
    });
    expect(tudoFaltando.filter((p) => p.situacao === "trava").map((p) => p.chave)).toEqual(["anamnese"]);
  });

  it("anamnese com mais de 12 meses: lembrete na avaliação, trava na reavaliação", () => {
    expect(item({ anamneseVencida: true }, "anamnese")?.situacao).toBe("lembrete");
    expect(item({ anamneseVencida: true, ehReavaliacao: true }, "anamnese")?.situacao).toBe("trava");
  });

  it("não indicar ortodontia é resposta, não pendência", () => {
    expect(item({ ortodontiaIndicada: false }, "ortodontia")).toMatchObject({
      situacao: "feito",
      rotulo: "Ortodontia: não indicada",
    });
    expect(item({ ortodontiaIndicada: true }, "ortodontia")?.rotulo).toBe("Ortodontia indicada");
  });

  it("o que não se aplica não aparece", () => {
    const fora = de({ marcasNoOdontograma: null, ortodontiaIndicada: null, pprSugerido: null });
    expect(fora.map((p) => p.chave)).toEqual(["consentimento", "anamnese", "arquivos"]);
    expect(item({ qualidadeSemResposta: 0 }, "qualidade")?.situacao).toBe("feito");
    expect(item({ qualidadeSemResposta: 2 }, "qualidade")?.situacao).toBe("lembrete");
  });

  it("cada item aponta para a área onde se resolve", () => {
    const areas = Object.fromEntries(de({ qualidadeSemResposta: 1 }).map((p) => [p.chave, p.area]));
    expect(areas).toEqual({
      consentimento: "anamnese",
      anamnese: "anamnese",
      qualidade: "exame",
      odontograma: "exame",
      ortodontia: "exame",
      ppr: "exame",
      arquivos: "arquivos",
    });
  });
});

describe("a área em que a tela abre", () => {
  it("anamnese enquanto ela ou o consentimento faltarem; depois, o exame", () => {
    expect(areaInicial({ ...pronto, temConsentimento: false })).toBe("anamnese");
    expect(areaInicial({ ...pronto, anamneseFalta: true })).toBe("anamnese");
    expect(areaInicial({ ...pronto, anamneseVencida: true })).toBe("exame");
    expect(areaInicial({ ...pronto, anamneseVencida: true, ehReavaliacao: true })).toBe("anamnese");
    expect(areaInicial(pronto)).toBe("exame");
  });

  it("o endereço só escolhe área que existe", () => {
    expect(lerArea("plano")).toBe("plano");
    expect(lerArea(["arquivos", "exame"])).toBe("arquivos");
    expect(lerArea("financeiro")).toBeNull();
    expect(lerArea(undefined)).toBeNull();
  });
});

describe("a tela do cockpit segue a régua", () => {
  const pagina = ler("src/app/(app)/avaliacao/[clientId]/page.tsx");

  it("a barra de conclusão e a área inicial vêm da mesma conta", () => {
    expect(pagina).toContain("pendenciasDaAvaliacao(estado)");
    expect(pagina).toContain("areaInicial(estado)");
  });

  it("indicar ortodontia fica à vista na área do exame, fora de qualquer passo recolhido", () => {
    expect(pagina).toMatch(/exame=\{[\s\S]*?\{blocoDaIndicacao\}/);
    expect(pagina).not.toContain("StepGuide");
  });

  it("os programas do cliente aparecem no cockpit", () => {
    expect(pagina).toContain("<ProgramasDoCliente");
  });
});
