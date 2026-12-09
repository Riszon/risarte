import type { PaymentMethod } from "@/lib/commercial";

/**
 * AP201 (4032; relatos OC-00045 e OC-00046) — o contrato de tratamento na
 * regra nova: o cartão vai pelo Asaas e, quando quem confirma é o Asaas, o
 * "pagamento confirmado" não se marca à mão.
 *
 * Regras puras: a tela e o servidor perguntam aqui. O banco decide
 * (plan_negotiations_method_rule e _negotiation_asaas_confirms, 4032).
 */

/** O que o banco responde em commercial_closing_mode (nulo = sem a 4032 ou sem permissão). */
export type ModoDoFechamento = {
  /** 'asa4' = contrato na regra nova. */
  regra: string | null;
  /** O Asaas confirma o pagamento (a marca à mão é recusada). */
  asaasConfirma: boolean;
  /** Já existe cobrança criada no Asaas para alguma parcela desta venda. */
  cobrancaEmitida: boolean;
  /** A unidade cria as cobranças sozinha ao assinar o contrato. */
  automaticaDaUnidade: boolean;
};

export function lerModoDoFechamento(bruto: unknown): ModoDoFechamento | null {
  if (!bruto || typeof bruto !== "object") return null;
  const b = bruto as Record<string, unknown>;
  return {
    regra: typeof b.regra === "string" ? b.regra : null,
    asaasConfirma: b.asaas_confirma === true,
    cobrancaEmitida: b.cobranca_emitida === true,
    automaticaDaUnidade: b.automatica_da_unidade === true,
  };
}

/**
 * Os meios que o contrato oferece. Na regra nova o "cartão parcelado na
 * maquininha" sai (decisão do dono, 09/12/2026); o contrato antigo segue com
 * o que tinha até a última parcela.
 */
export function meiosDoContrato(permitidos: readonly PaymentMethod[], regraNova: boolean): PaymentMethod[] {
  return regraNova ? permitidos.filter((m) => m !== "cartao_parcelado") : [...permitidos];
}

export type PassoDoFechamento = {
  feito: boolean;
  /** Sem botão: quem marca é o Asaas. */
  soLeitura: boolean;
  texto: string;
};

/** Os dois passos do pagamento no painel de fechamento. */
export function passosDoPagamento(
  venda: { paymentIssued: boolean; paymentConfirmed: boolean },
  modo: ModoDoFechamento | null,
  ehAdmin = false
): { emitida: PassoDoFechamento; confirmado: PassoDoFechamento } {
  const peloAsaas = modo?.asaasConfirma === true;
  const criada = modo?.cobrancaEmitida === true;
  const emitida: PassoDoFechamento = criada
    ? { feito: true, soLeitura: true, texto: "Cobrança criada no Asaas. Envie o link em Cobranças da venda, logo abaixo." }
    : peloAsaas
      ? {
          feito: venda.paymentIssued,
          soLeitura: true,
          texto: modo?.automaticaDaUnidade
            ? "A cobrança nasce sozinha no Asaas quando o contrato é assinado."
            : 'Depois do contrato assinado, gere a cobrança na ficha do cliente, aba Financeiro ("Gerar cobrança no Asaas"). Aqui marca sozinho.',
        }
      : { feito: venda.paymentIssued, soLeitura: false, texto: "Boleto/link gerado e enviado — ainda não é pagamento" };
  const confirmado: PassoDoFechamento =
    peloAsaas && !venda.paymentConfirmed
      ? {
          feito: false,
          soLeitura: !ehAdmin,
          texto: ehAdmin
            ? "Quem confirma é o Asaas, quando o pagamento cai. Como Admin Master você ainda pode marcar à mão."
            : 'Quem confirma é o Asaas: marca sozinho quando o pagamento cai. Recebeu de outro jeito? Na ficha do cliente, aba Financeiro, marque a parcela como "Já cobrada fora do riSZon".',
        }
      : {
          feito: venda.paymentConfirmed,
          soLeitura: false,
          texto: venda.paymentConfirmed && modo?.regra === "asa4" && criada ? "Pagamento confirmado." : "Dinheiro na conta (marcado à mão)",
        };
  return { emitida, confirmado };
}

/** A recusa do banco (ASAAS_CONFIRMS) na voz de quem opera. */
export const RECUSA_ASAAS_CONFIRMA =
  "Neste contrato quem confirma o pagamento é o Asaas: gere a cobrança e envie o link. Ele marca sozinho quando o pagamento cai.";

/** A recusa do banco (METHOD_NOT_ALLOWED) ao salvar a negociação. */
export const RECUSA_MAQUININHA =
  "O cartão parcelado na maquininha não vale mais para contrato novo. Escolha \"Cartão parcelado pelo Asaas\".";
