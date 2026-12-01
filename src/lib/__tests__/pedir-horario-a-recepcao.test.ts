// OC-00194 (0.502.0, migração 0440): no Painel do Coordenador, quem não agenda
// (Coordenador, Gerente) pede o horário à Recepção em vez de abrir a Agenda.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { acoesDaLista, acoesParaQuem, type LinhaDaLista } from "@/lib/painel-coordenador";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const CLIENTE = "9d2480d6-e53b-4e49-841c-75bb27686e6b";
const linha = { client_id: CLIENTE, full_name: "Fulano", journey_phase: "clinical_conversion", detail: null, ref_at: null, ref_date: null } as unknown as LinhaDaLista;

describe("OC-00194: o Agendar do painel para quem não agenda", () => {
  it("quem agenda continua com o Agendar que abre a Agenda", () => {
    const acoes = acoesParaQuem(acoesDaLista("sem_horario_30", linha), true);
    expect(acoes[0]).toMatchObject({ rotulo: "Agendar", href: `/agenda?cliente=${CLIENTE}&tipo=evaluation` });
    expect(acoes[0].pedido).toBeUndefined();
  });

  it("quem não agenda recebe Pedir à recepção, com o cliente e o tipo", () => {
    const acoes = acoesParaQuem(acoesDaLista("sem_horario_30", linha), false);
    expect(acoes[0]).toMatchObject({ rotulo: "Pedir à recepção", pedido: { clientId: CLIENTE, tipo: "evaluation" } });
    expect(acoes[1]).toMatchObject({ rotulo: "Ficha" });
    expect(acoes[1].pedido).toBeUndefined();
  });

  it("todo atalho da Agenda com cliente vira pedido (nenhum Agendar sobra)", () => {
    for (const chave of ["sem_horario", "sem_horario_30", "sem_proximo_passo", "retorno_vencido", "em_tratamento", "aguardando_inicio"]) {
      const acoes = acoesParaQuem(acoesDaLista(chave, linha), false);
      expect(acoes.some((a) => a.rotulo === "Agendar")).toBe(false);
    }
  });

  it("o painel passa a regra da Agenda (Recepção e SDR) e usa a troca", () => {
    expect(ler("src/app/(app)/coordenador/page.tsx")).toMatch(/podeAgendar=\{hasRoleInClinic\(session, clinic\.id, \["receptionist", "sdr"\]\)\}/);
    expect(ler("src/app/(app)/coordenador/painel.tsx")).toContain("acoesParaQuem(acoes, podeAgendar)");
  });

  it("a Agenda diz por que não abriu o formulário para quem não agenda", () => {
    const agenda = ler("src/app/(app)/agenda/page.tsx");
    expect(agenda).toContain("clienteParam && clinicId && !canSchedule");
    expect(agenda).toContain("Quem marca o horário é a Recepção.");
  });
});

describe("0440: o pedido no banco", () => {
  const sql = ler("supabase/migrations/0440_pedir_horario_a_recepcao.sql");
  it("só quem vê o painel pede, e sem login não entra", () => {
    expect(sql).toContain("if not public._painel_coord_pode(v_clinic) then raise exception 'NOT_ALLOWED'");
    expect(sql).toMatch(/revoke execute on function public\.request_scheduling_from_reception\(uuid, text\) from public, anon, authenticated;\s*grant execute on function public\.request_scheduling_from_reception\(uuid, text\) to authenticated;/);
    expect(sql).toContain("revoke execute on function public._pedido_de_agendamento_resolvido() from public, anon, authenticated;");
  });
  it("vai só às recepcionistas ativas da unidade, um por dia", () => {
    expect(sql).toContain("r.role = 'receptionist'");
    expect(sql).toContain("p.is_active");
    expect(sql).toContain("n.created_at >= public.today_br()");
  });
  it("agendar o cliente tira o pedido", () => {
    expect(sql).toMatch(/after insert or update of status on public\.appointments/);
    expect(sql).toContain("n.title like 'Pedido de agendamento: %'");
  });
});
