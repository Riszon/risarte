"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBrDate } from "@/lib/dates";
import { formatCnpj } from "@/lib/masks";
import { formatBRL } from "@/lib/pricing";
import {
  FORMAS_DA_IMPLANTACAO,
  FORMA_DA_IMPLANTACAO_ROTULO,
  type FormaDaImplantacao,
} from "@/lib/empresarial/alteracao-da-proposta";
import { quantidadeDaParte } from "@/lib/empresarial/cnpjs-que-pagam";
import {
  clearDocumentPayment,
  postImplantationToCompany,
  registerDocumentPayment,
} from "./actions";

export type LinhaDoPagamentoPorCnpj = {
  /** "principal" ou o id do CNPJ na lista da proposta. */
  parte: string;
  isPrimary: boolean;
  docNumber: string;
  nickname: string;
  holders: number;
  dependents: number;
  /** D1: a parte deste CNPJ na implantação, pela quantidade dele. */
  sugeridoCents: number;
  pago: {
    valorCents: number;
    pagoEm: string;
    forma: FormaDaImplantacao;
    registradoPor: string | null;
    /** A situação da cobrança que nasceu deste pagamento, na empresa. */
    cobranca: string | null;
  } | null;
};

export type PagamentoPorCnpjView = {
  /** A implantação da proposta; nulo = preço ainda não gravado. */
  totalDaPropostaCents: number | null;
  /** O CNPJ principal ficou sem titulares: ele não tem linha. */
  principalSemCobranca: boolean;
  linhas: LinhaDoPagamentoPorCnpj[];
};

const SITUACAO_DA_COBRANCA: Record<string, string> = {
  PAID: "paga",
  PENDING: "pendente (estornada)",
  OVERDUE: "em atraso (estornada)",
  CANCELLED: "cancelada",
};

const emReais = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/**
 * O 1º PAGAMENTO POR CNPJ (1052, pedido do dono 01/12/2026).
 *
 * Quando a proposta é de um conjunto de CNPJs, cada CNPJ que paga tem a sua
 * linha: valor sugerido pela quantidade dele (D1), registrado com data, valor
 * e forma. O selo "1º pagamento" só marca quando todos pagaram (D2), e ao
 * registrar o último a soma tem de fechar com a implantação da proposta.
 */
export function PagamentoPorCnpj({
  leadId,
  hoje,
  v,
  companyId,
  asaasLigado,
}: {
  leadId: string;
  /** "YYYY-MM-DD" no Brasil. */
  hoje: string;
  v: PagamentoPorCnpjView;
  companyId: string | null;
  asaasLigado: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [aberta, setAberta] = useState<string | null>(null);

  const pagas = v.linhas.filter((l) => l.pago).length;
  const completo = v.linhas.length > 0 && pagas === v.linhas.length;
  const somaPaga = v.linhas.reduce((s, l) => s + (l.pago?.valorCents ?? 0), 0);
  const foraDasCobrancas =
    companyId != null &&
    v.linhas.some((l) => l.pago && (l.pago.cobranca == null || l.pago.cobranca === "CANCELLED"));

  function rodar(acao: () => Promise<{ ok: boolean; error?: string }>, sucesso: string) {
    startTransition(async () => {
      const r = await acao();
      if (r.ok) {
        toast.success(sucesso);
        setAberta(null);
        router.refresh();
      } else toast.error(r.error ?? "Erro.");
    });
  }

  return (
    <div
      className={`space-y-2 rounded-md border p-2.5 ${
        completo ? "border-emerald-600/40 bg-emerald-600/5" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm">1º pagamento (implantação), por CNPJ</p>
          <p className="text-xs text-muted-foreground">
            {pagas} de {v.linhas.length} {v.linhas.length === 1 ? "CNPJ pagou" : "CNPJs pagaram"}
            {pagas > 0 ? ` · ${formatBRL(somaPaga)} registrados` : ""}
            {v.totalDaPropostaCents != null
              ? ` · a implantação da proposta é ${formatBRL(v.totalDaPropostaCents)}`
              : ""}
          </p>
        </div>
        {completo && (
          <Badge className="bg-emerald-600 text-xs text-white">
            <Check className="mr-0.5 size-3" />
            Feito
          </Badge>
        )}
      </div>

      {!completo && (
        <p className="text-xs text-muted-foreground">
          O 1º pagamento só fica marcado quando <strong>todos</strong> os CNPJs pagarem.
        </p>
      )}
      {asaasLigado && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          O Empresarial cobra pelo Asaas, e a emissão por CNPJ pelo Asaas ainda não está disponível
          no funil. O registro à mão está desligado: avise o suporte.
        </p>
      )}

      <ul className="space-y-2">
        {v.linhas.map((l) => {
          const naEmpresa = l.pago?.cobranca != null && l.pago.cobranca !== "CANCELLED";
          const editando = aberta === l.parte;
          return (
            <li key={l.parte} className="rounded-md border bg-background p-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm">
                    {l.nickname}
                    {l.isPrimary && (
                      <span className="ml-1 text-xs text-muted-foreground">(principal)</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatCnpj(l.docNumber)} · {quantidadeDaParte(l)}
                    {v.totalDaPropostaCents != null
                      ? ` · pela proposta, ${formatBRL(l.sugeridoCents)}`
                      : ""}
                  </p>
                  {l.pago && (
                    <p className="text-xs">
                      <strong>{formatBRL(l.pago.valorCents)}</strong> ·{" "}
                      {FORMA_DA_IMPLANTACAO_ROTULO[l.pago.forma]} · em {formatBrDate(l.pago.pagoEm)}
                      {l.pago.registradoPor ? ` · por ${l.pago.registradoPor}` : ""}
                      {naEmpresa && (
                        <>
                          {" · nas cobranças da empresa: "}
                          <strong>
                            {SITUACAO_DA_COBRANCA[l.pago.cobranca!] ?? l.pago.cobranca}
                          </strong>
                        </>
                      )}
                    </p>
                  )}
                </div>
                {!editando && !naEmpresa && !asaasLigado && (
                  <div className="flex gap-1">
                    <Button
                      variant={l.pago ? "outline" : "default"}
                      size="sm"
                      className="h-7 text-xs"
                      disabled={isPending}
                      onClick={() => setAberta(l.parte)}
                    >
                      {l.pago ? "Corrigir" : "Registrar pagamento"}
                    </Button>
                    {l.pago && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        disabled={isPending}
                        onClick={() =>
                          rodar(
                            () => clearDocumentPayment(leadId, l.parte),
                            "Registro do pagamento desfeito."
                          )
                        }
                      >
                        Desfazer
                      </Button>
                    )}
                  </div>
                )}
                {l.pago && !editando && (
                  <Badge variant="outline" className="text-xs">
                    Pago
                  </Badge>
                )}
              </div>

              {editando && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    rodar(
                      () => registerDocumentPayment(leadId, fd),
                      companyId
                        ? "Pagamento registrado e lançado nas cobranças da empresa."
                        : "Pagamento registrado."
                    );
                  }}
                  className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
                >
                  <input type="hidden" name="parte" value={l.parte} />
                  <div>
                    <Label htmlFor={`pag-data-${l.parte}`} className="text-xs">
                      Data do pagamento
                    </Label>
                    <Input
                      id={`pag-data-${l.parte}`}
                      name="data"
                      type="date"
                      max={hoje}
                      defaultValue={l.pago ? l.pago.pagoEm.slice(0, 10) : hoje}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor={`pag-valor-${l.parte}`} className="text-xs">
                      Valor pago (R$)
                    </Label>
                    <Input
                      id={`pag-valor-${l.parte}`}
                      name="valor"
                      inputMode="decimal"
                      defaultValue={
                        l.pago
                          ? emReais(l.pago.valorCents)
                          : l.sugeridoCents > 0
                            ? emReais(l.sugeridoCents)
                            : ""
                      }
                      placeholder="0,00"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor={`pag-forma-${l.parte}`} className="text-xs">
                      Forma
                    </Label>
                    <select
                      id={`pag-forma-${l.parte}`}
                      name="forma"
                      defaultValue={l.pago?.forma ?? "BOLETO"}
                      className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    >
                      {FORMAS_DA_IMPLANTACAO.map((f) => (
                        <option key={f} value={f}>
                          {FORMA_DA_IMPLANTACAO_ROTULO[f]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-1">
                    <Button type="submit" size="sm" className="h-9 text-xs" disabled={isPending}>
                      Registrar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 text-xs"
                      onClick={() => setAberta(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </form>
              )}
            </li>
          );
        })}
      </ul>

      {v.principalSemCobranca && (
        <p className="text-xs text-muted-foreground">
          O CNPJ principal não tem titulares nesta proposta: ele não paga a implantação.
        </p>
      )}

      {foraDasCobrancas && (
        <Button
          size="sm"
          className="h-7 text-xs"
          disabled={isPending}
          onClick={() =>
            rodar(() => postImplantationToCompany(leadId), "Lançado nas cobranças da empresa.")
          }
        >
          Lançar nas cobranças da empresa
        </Button>
      )}

      <p className="text-xs text-muted-foreground">
        {companyId ? (
          <>
            Cada pagamento vira a cobrança de Implantação paga do seu CNPJ.{" "}
            <Link href={`/empresarial/${companyId}?aba=financeiro`} className="underline">
              Ver cobranças
            </Link>
            . Para desfazer um pagamento já lançado, o Financeiro estorna a cobrança lá.
          </>
        ) : (
          "Ao criar a empresa (aba Fechamento), cada pagamento vira a cobrança de Implantação paga do seu CNPJ, e os CNPJs viram os documentos da empresa."
        )}
      </p>
    </div>
  );
}
