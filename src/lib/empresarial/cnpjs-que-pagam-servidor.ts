import "server-only";

import type { empresarialDb } from "./db";
import type { FormaDaImplantacao } from "./alteracao-da-proposta";
import { dividirImplantacao, type CnpjDaLista, type ParteQuePaga } from "./cnpjs-que-pagam";
import {
  COLUNAS_DO_VALOR_DA_PROPOSTA,
  contaDaPropostaGravada,
  implantacaoDaPropostaGravada,
  type PropostaGravada,
} from "./valor-da-proposta";

type Db = Awaited<ReturnType<typeof empresarialDb>>;

/** O pagamento registrado de um CNPJ. */
export type PagamentoRegistrado = {
  leadDocumentId: string | null;
  amountCents: number;
  paidAt: string;
  method: FormaDaImplantacao;
  paidBy: string | null;
  billingId: string | null;
};

/** Tudo o que a ficha e as ações precisam do 1º pagamento por CNPJ. */
export type PagamentoPorCnpj = {
  /** Vazio = lead de um CNPJ só (ou a 1052 ainda não rodou neste banco). */
  partes: ParteQuePaga[];
  pagamentos: PagamentoRegistrado[];
  /** A implantação da proposta; nulo = preço ainda não gravado. */
  totalDaPropostaCents: number | null;
  /** D1: o valor sugerido de cada parte, na ordem de `partes`. */
  sugeridos: number[];
};

type ParteRow = {
  lead_document_id: string | null;
  is_primary: boolean;
  doc_number: string;
  nickname: string;
  holders: number;
  dependents: number;
  pays: boolean;
};

/**
 * AS PARTES QUE PAGAM, do banco (`lead_paying_parts`, 1052) — a mesma leitura
 * para a ficha, o registro do pagamento e o contrato. Sem a 1052 a porta não
 * existe: devolve vazio, e a ficha segue com o pagamento único de sempre.
 */
export async function partesQuePagam(db: Db, leadId: string): Promise<ParteQuePaga[]> {
  const { data, error } = await db.rpc("lead_paying_parts", { p_lead_id: leadId });
  if (error) {
    // Sem a migração a função não existe (PGRST202): não é erro de quem usa.
    if (error.code !== "PGRST202") console.error("lead_paying_parts failed:", error.message);
    return [];
  }
  return ((data ?? []) as ParteRow[]).map((p) => ({
    leadDocumentId: p.lead_document_id,
    isPrimary: p.is_primary,
    docNumber: p.doc_number,
    nickname: p.nickname,
    holders: p.holders,
    dependents: p.dependents,
    pays: p.pays,
  }));
}

/** A lista gravada na proposta. Nulo = a 1052 ainda não rodou neste banco. */
export async function cnpjsDaProposta(db: Db, leadId: string): Promise<CnpjDaLista[] | null> {
  const { data, error } = await db
    .from("lead_documents")
    .select("doc_number, nickname, holders, dependents")
    .eq("lead_id", leadId)
    .order("position")
    .returns<{ doc_number: string; nickname: string; holders: number; dependents: number }[]>();
  if (error) return null;
  return (data ?? []).map((d) => ({
    docNumber: d.doc_number,
    nickname: d.nickname,
    holders: d.holders,
    dependents: d.dependents,
  }));
}

export async function carregarPagamentoPorCnpj(db: Db, leadId: string): Promise<PagamentoPorCnpj> {
  const partes = await partesQuePagam(db, leadId);
  if (partes.length === 0) {
    return { partes, pagamentos: [], totalDaPropostaCents: null, sugeridos: [] };
  }
  const [{ data: pagos }, { data: qual }, { data: faixasRows }] = await Promise.all([
    db
      .from("lead_implantation_payments")
      .select("lead_document_id, amount_cents, paid_at, payment_method, paid_by, billing_id")
      .eq("lead_id", leadId)
      .returns<
        {
          lead_document_id: string | null;
          amount_cents: number;
          paid_at: string;
          payment_method: FormaDaImplantacao;
          paid_by: string | null;
          billing_id: string | null;
        }[]
      >(),
    db
      .from("lead_qualification")
      .select(COLUNAS_DO_VALOR_DA_PROPOSTA)
      .eq("lead_id", leadId)
      .maybeSingle<PropostaGravada>(),
    db
      .from("lead_price_tiers")
      .select("min_quantity, price_cents")
      .eq("lead_id", leadId)
      .returns<{ min_quantity: number; price_cents: number }[]>(),
  ]);
  const faixas = (faixasRows ?? []).map((f) => ({
    minQuantity: f.min_quantity,
    priceCents: f.price_cents,
  }));
  const total = implantacaoDaPropostaGravada(qual, faixas);
  let sugeridos: number[] = partes.map(() => 0);
  if (total != null && qual) {
    const conta = contaDaPropostaGravada(qual, faixas);
    sugeridos = dividirImplantacao({
      totalCents: total,
      // No valor fixo não há "parte dos titulares": o total segue os titulares.
      titularesCents:
        qual.billing_basis === "FIXED_PER_COMPANY" ? null : Math.min(conta.titularesCents, total),
      partes,
    });
  }
  return {
    partes,
    pagamentos: (pagos ?? []).map((p) => ({
      leadDocumentId: p.lead_document_id,
      amountCents: Number(p.amount_cents),
      paidAt: p.paid_at,
      method: p.payment_method,
      paidBy: p.paid_by,
      billingId: p.billing_id,
    })),
    totalDaPropostaCents: total,
    sugeridos,
  };
}
