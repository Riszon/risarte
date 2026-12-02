import { describe, expect, it } from "vitest";
import { categorizeNotification } from "@/lib/notifications";

// A central de notificações classifica pelo TÍTULO gravado pelas funções do
// banco. Estes testes garantem que os títulos reais caem na categoria certa.

describe("categorizeNotification", () => {
  it("aniversários", () => {
    expect(categorizeNotification("Aniversariantes do dia")).toBe("aniversario");
  });

  it("plano de tratamento (título começa com 'Plano')", () => {
    expect(categorizeNotification("Plano aprovado")).toBe("plano");
    expect(categorizeNotification("Plano devolvido para revisão")).toBe("plano");
  });

  it("comercial (apresentação)", () => {
    expect(categorizeNotification("Agendar apresentação comercial")).toBe(
      "comercial"
    );
  });

  it("venda direta na unidade (VD)", () => {
    expect(categorizeNotification("Venda direta na unidade — R$ 150,00")).toBe(
      "vendas_diretas"
    );
    expect(
      categorizeNotification("ATENÇÃO: venda direta lançada APÓS o atendimento")
    ).toBe("vendas_diretas");
  });

  it("compartilhamento entre unidades", () => {
    expect(
      categorizeNotification("Cliente compartilhado com a sua unidade")
    ).toBe("compartilhamento");
  });

  it("'Fechamento de agenda' é AGENDA, não início de tratamento", () => {
    expect(categorizeNotification("Fechamento de agenda")).toBe("agenda");
  });

  it("'Pedido de agendamento' (OC-00194) é AGENDA, qualquer que seja o nome do cliente", () => {
    const link = "/agenda?cliente=7209046f-f3f8-477f-8f1d-804ee21d948c&tipo=treatment_session";
    expect(categorizeNotification("Pedido de agendamento: Paciente Roteiro Ortodontia", link)).toBe("agenda");
    expect(categorizeNotification("Pedido de agendamento: Ana Comercial", link)).toBe("agenda");
    expect(categorizeNotification("Pedido de agendamento: Plano Fechamento PPR+", link)).toBe("agenda");
  });

  it("'Fechamento!' (venda) é início de tratamento", () => {
    expect(
      categorizeNotification("Fechamento! Agendar início de tratamento")
    ).toBe("inicio_tratamento");
  });

  it("transferência de cliente", () => {
    expect(
      categorizeNotification("Cliente transferido para outra unidade")
    ).toBe("transferencia");
  });

  it("o que não casa com nada cai em 'outras'", () => {
    expect(categorizeNotification("Novo procedimento para refazer")).toBe(
      "outras"
    );
    expect(categorizeNotification("")).toBe("outras");
  });
});

describe("categorizeNotification — PPR+", () => {
  it("adesão ao PPR+ vai para a categoria do programa", () => {
    expect(categorizeNotification("PPR+ — nova adesão ao Plano Família")).toBe(
      "ppr"
    );
  });

  it("aviso do Riso+ também é do programa", () => {
    expect(categorizeNotification("Riso+ Social — pontos do mês")).toBe("ppr");
  });
});

describe("categorizeNotification — alertas do Financeiro (FIN7.3)", () => {
  it("os quatro alertas caem em 'financeiro'", () => {
    expect(categorizeNotification("Orçamento estourando — Mídia paga")).toBe(
      "financeiro"
    );
    expect(categorizeNotification("Caixa negativo previsto para 12/09")).toBe(
      "financeiro"
    );
    expect(
      categorizeNotification("Faturamento atrás do ponto de equilíbrio")
    ).toBe("financeiro");
    expect(categorizeNotification("Atraso a receber acima do limite")).toBe(
      "financeiro"
    );
  });

  it("orçamento de TRATAMENTO continua sendo do plano", () => {
    // A palavra "orçamento" sozinha não basta: o alerta financeiro casa pela
    // frase inteira, senão todo aviso do comercial viraria financeiro.
    expect(categorizeNotification("Plano aprovado — orçamento assinado")).toBe(
      "plano"
    );
  });
});

describe("M5 — avisos das Metas", () => {
  it("vão para a aba Metas pelo LINK, mesmo com nome de meta que lembra outra aba", () => {
    expect(categorizeNotification("Meta atingida: Mês do Riso+", "/metas/abc")).toBe("metas");
    expect(categorizeNotification("Nova meta: Ponto de equilíbrio de outubro", "/metas/abc")).toBe("metas");
    // OC-00129: os avisos de Compras (0323) vão pelo link — "aprovar a compra"
    // não pode cair em outra categoria pelo título.
    expect(categorizeNotification("Compras — nova lista PC-000020 de Risarte Cambé - Centro", "/compras/rodadas")).toBe("compras");
    expect(categorizeNotification("Compras — aprovar a compra da Risarte Cambé - Centro", "/compras/aprovar")).toBe("compras");
    // ORTO8 (0334): os avisos da Ortodontia também vão pelo link — o título
    // "caso fechado" cairia em Início de Tratamento.
    expect(categorizeNotification("Ortodontia: caso fechado — agendar a instalação", "/ortodontia/casos/abc")).toBe("ortodontia");
    // Sem o link, o título sozinho enganaria — é por isso que o link manda.
    expect(categorizeNotification("Meta atingida: Mês do Riso+")).toBe("ppr");
  });
});

describe("Levantamento de Dívidas (0408/0410): categoria própria pelo link", () => {
  it("aviso com link do Levantamento cai em Dívidas, mesmo com palavra de outra categoria no título", () => {
    expect(categorizeNotification("Dívidas: proposta vencendo em 20/11/2026", "/financeiro/dividas/abc?aba=propostas")).toBe("dividas");
    expect(categorizeNotification("Dívidas: acordo AD-00001 quebrado", "/financeiro/dividas/abc?aba=acordos")).toBe("dividas");
  });
});
