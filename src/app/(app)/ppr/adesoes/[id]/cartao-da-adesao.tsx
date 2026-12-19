"use client";

/**
 * 4040 (ASA4B; spec 29.2 itens 6, 7 e 11): o cartão de crédito recorrente da
 * adesão. Mostra só a bandeira e os 4 últimos dígitos (o cartão nunca passa pelo
 * riSZon), as tentativas da mensalidade em aberto e "Mandar o link para trocar o
 * cartão". Quem pagava por fora entra com "Cancelei a cobrança recorrente fora
 * do riSZon" (Gerente e Admin Master).
 */
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pprCardConfirmOutside, pprCardRelink } from "../../actions";

export type EstadoDoCartaoDaAdesao = {
  mode: "link" | "token" | null;
  unit_from: string | null;
  tokenization: boolean;
  entered_at: string | null;
  relink: boolean;
  brand: string | null;
  last4: string | null;
  saved_at: string | null;
  open_attempts: number | null;
  next_attempt: string | null;
  last_error: string | null;
};

const dataBr = (d: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");

export function CartaoDaAdesao({
  membershipId,
  status,
  estado,
  canEdit,
  canManage,
}: {
  membershipId: string;
  status: string;
  estado: EstadoDoCartaoDaAdesao;
  canEdit: boolean;
  canManage: boolean;
}) {
  const router = useRouter();
  const [isPending, start] = useTransition();
  if (status === "cancelado") return null;
  const unidadeLigada = !!estado.unit_from && estado.tokenization;

  function trocar() {
    if (!window.confirm("A próxima mensalidade sai pelo link do cartão, para o cliente digitar o cartão novo na fatura do Asaas. Confirma?")) return;
    start(async () => {
      const r = await pprCardRelink(membershipId);
      if (!r.ok) return void toast.error(r.error ?? "Não foi possível.");
      toast.success("Pedido registrado: a próxima mensalidade sai pelo link do cartão.");
      router.refresh();
    });
  }
  function confirmar() {
    if (!window.confirm("Você cancelou a cobrança recorrente deste cliente fora do riSZon (maquininha, assinatura antiga do Asaas ou outro sistema)? Sem isso, o cliente pagaria em dobro.")) return;
    start(async () => {
      const r = await pprCardConfirmOutside(membershipId);
      if (!r.ok) return void toast.error(r.error ?? "Não foi possível.");
      toast.success("Confirmado: a próxima mensalidade sai pelo link do cartão do Asaas.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2 rounded-lg border p-2 text-xs">
      <p className="font-medium">Cartão de crédito recorrente</p>
      {estado.mode === null ? (
        <>
          <p className="text-muted-foreground">
            {unidadeLigada
              ? "Ainda cobrado por fora do riSZon. Para o Asaas cobrar, cancele a cobrança recorrente de fora e confirme."
              : "Cobrado por fora do riSZon: a unidade ainda não ligou o cartão recorrente pelo Asaas."}
          </p>
          {unidadeLigada && canManage && (
            <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={isPending} onClick={confirmar}>
              Cancelei a cobrança recorrente fora do riSZon
            </Button>
          )}
        </>
      ) : (
        <>
          {estado.brand || estado.last4 ? (
            <p>
              Cartão guardado: <strong>{estado.brand ?? "cartão"} final {estado.last4 ?? "----"}</strong>
              {estado.saved_at && ` · desde ${dataBr(estado.saved_at)}`}
            </p>
          ) : (
            <p className="text-muted-foreground">Nenhum cartão guardado ainda.</p>
          )}
          <p className="text-muted-foreground">
            {estado.mode === "link"
              ? estado.relink && (estado.brand || estado.last4)
                ? "Troca do cartão pedida: a próxima mensalidade sai pelo link do cartão; paga, o cartão novo substitui o antigo."
                : "A próxima mensalidade sai pelo link do cartão (o cliente digita o cartão na fatura do Asaas); paga, o cartão fica guardado."
              : "As mensalidades são cobradas neste cartão no dia do vencimento. Recusado, o riSZon tenta de novo nos dias 2, 4 e 6; depois manda um Pix pelo link."}
          </p>
          {!!estado.open_attempts && estado.open_attempts > 0 && (
            <p className="text-amber-800">
              Mensalidade em aberto: {estado.open_attempts} tentativa(s) recusada(s)
              {estado.next_attempt ? `; a próxima em ${dataBr(estado.next_attempt)}` : ""}.
            </p>
          )}
          {canEdit && estado.mode === "token" && (
            <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={isPending} onClick={trocar}>
              Mandar o link para trocar o cartão
            </Button>
          )}
        </>
      )}
    </div>
  );
}
