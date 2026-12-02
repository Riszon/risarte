import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  estadoDoQuadroDePpr,
  sugestaoDePprQueVale,
  type SugestaoDePprNaRodada,
} from "@/lib/ppr/sugestao";
import { pendenciasDaAvaliacao, type EstadoDaAvaliacao } from "@/lib/avaliacao-pendencias";

// 0441 (02/12/2026): "Sugerir PPR+" na avaliação. Pedido do dono: "deve ter
// como sugerir também o PPR+, assim como ortodontia".

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const migracao = () => {
  const pasta = join(process.cwd(), "supabase", "migrations");
  const nome = readdirSync(pasta).find((f) => f.startsWith("0441_"));
  if (!nome) throw new Error("não achei a migração 0441 — sem ela não há o que conferir");
  return readFileSync(join(pasta, nome), "utf8");
};

const s = (id: string, em: string | null): SugestaoDePprNaRodada => ({
  evaluationId: id,
  rodada: `Avaliação ${id}`,
  nota: null,
  em,
  por: null,
});

describe("a sugestão de PPR+ que ainda pede ação", () => {
  it("é a mais recente", () => {
    const v = sugestaoDePprQueVale(
      [s("1", "2026-11-01T10:00:00Z"), s("2", "2026-12-01T10:00:00Z")],
      false
    );
    expect(v?.evaluationId).toBe("2");
  });

  it("some quando o cliente passa a participar", () => {
    expect(sugestaoDePprQueVale([s("1", "2026-11-01T10:00:00Z")], true)).toBeNull();
  });

  it("sem sugestão, nada aparece", () => {
    expect(sugestaoDePprQueVale([], false)).toBeNull();
  });
});

describe("o quadro Sugerir PPR+ do cockpit", () => {
  it("quem já participa só vê isso dito, mesmo com rodada aberta", () => {
    expect(
      estadoDoQuadroDePpr({ participaDoPpr: true, sugeridoNaRodada: true, rodadaTrancada: false })
    ).toEqual({ tipo: "ja_participa" });
  });

  it("rodada com o diagnóstico finalizado não muda mais", () => {
    expect(
      estadoDoQuadroDePpr({ participaDoPpr: false, sugeridoNaRodada: true, rodadaTrancada: true })
    ).toEqual({ tipo: "trancada", sugerido: true });
  });

  it("fora isso, o Coordenador sugere e desfaz", () => {
    expect(
      estadoDoQuadroDePpr({ participaDoPpr: false, sugeridoNaRodada: false, rodadaTrancada: false })
    ).toEqual({ tipo: "editavel", sugerido: false });
  });
});

describe("a sugestão na barra de conclusão", () => {
  const base: EstadoDaAvaliacao = {
    temConsentimento: true,
    anamneseFalta: false,
    anamneseVencida: false,
    ehReavaliacao: false,
    marcasNoOdontograma: 1,
    arquivos: 1,
    ortodontiaIndicada: false,
    pprSugerido: false,
    qualidadeSemResposta: null,
  };
  const ppr = (e: Partial<EstadoDaAvaliacao>) =>
    pendenciasDaAvaliacao({ ...base, ...e }).find((p) => p.chave === "ppr");

  it("não sugerir é resposta válida: nunca vira pendência nem trava", () => {
    expect(ppr({ pprSugerido: false })?.situacao).toBe("feito");
    expect(ppr({ pprSugerido: true })?.situacao).toBe("feito");
    expect(ppr({ pprSugerido: true })?.rotulo).toBe("PPR+ sugerido");
  });

  it("onde não dá para sugerir, o item não aparece", () => {
    expect(ppr({ pprSugerido: null })).toBeUndefined();
  });

  it("o clique leva ao quadro, no exame clínico", () => {
    expect(ppr({})?.area).toBe("exame");
    expect(ppr({})?.ancora).toBe("sugerir-ppr");
    expect(ler("src/app/(app)/avaliacao/[clientId]/page.tsx")).toContain('id="sugerir-ppr"');
  });
});

describe("a 0441 no banco", () => {
  const sql = migracao();

  it("a função não responde sem login e só depois é dada aos logados", () => {
    const revoke = sql.indexOf(
      "revoke execute on function public.set_evaluation_ppr_suggestion(uuid, uuid, boolean, text) from public, anon, authenticated"
    );
    const grant = sql.indexOf(
      "grant execute on function public.set_evaluation_ppr_suggestion(uuid, uuid, boolean, text) to authenticated"
    );
    expect(revoke).toBeGreaterThan(-1);
    expect(grant).toBeGreaterThan(revoke);
  });

  it("recusa quem não é Coordenador, quem já participa e a rodada finalizada", () => {
    expect(sql).toContain("array['clinical_coordinator']::public.user_role[]");
    expect(sql).toContain("raise exception 'PPR_ALREADY_MEMBER'");
    expect(sql).toContain("raise exception 'EVALUATION_LOCKED'");
  });

  it("a ligação com quem sugeriu tem o nome que o app embute", () => {
    expect(sql).toContain("clinical_evaluations_ppr_suggested_by_fkey");
    expect(ler("src/lib/ppr/sugestao-loader.ts")).toContain(
      "profiles!clinical_evaluations_ppr_suggested_by_fkey"
    );
  });
});

describe("quem vê a sugestão", () => {
  it("o Consultor e a ficha usam a MESMA regra e o MESMO carregador", () => {
    for (const p of [
      "src/app/(app)/comercial/[clientId]/page.tsx",
      "src/app/(app)/prontuarios/[id]/page.tsx",
    ]) {
      const fonte = ler(p);
      expect(fonte, p).toContain("sugestaoDePprQueVale(");
      expect(fonte, p).toContain("carregarSugestoesDePpr(");
    }
  });

  it("a leitura é à parte: sem a 0441 no banco, as rodadas continuam abrindo", () => {
    // A coluna nova não pode entrar no select das rodadas (ele falharia inteiro).
    expect(ler("src/app/(app)/prontuarios/[id]/evaluation-loader.ts")).not.toContain("ppr_suggested");
    expect(ler("src/lib/ppr/sugestao-loader.ts")).toContain("disponivel: false");
  });

  it("a ação traduz as recusas do banco", () => {
    const acao = ler("src/app/(app)/prontuarios/[id]/clinical-actions.ts");
    expect(acao).toContain('rpc("set_evaluation_ppr_suggestion"');
    expect(acao).toContain("PPR_ALREADY_MEMBER");
  });
});
