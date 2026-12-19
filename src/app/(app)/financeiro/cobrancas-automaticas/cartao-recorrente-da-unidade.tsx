"use client";

/**
 * 4040 (ASA4B; spec 29.2 itens 2 e 7): o cartão de crédito recorrente pelo Asaas
 * na unidade. O Admin Master marca "Tokenização liberada" quando o Asaas liberar
 * a conta; o Gerente liga "Cartão recorrente a partir de…"; quem já pagava no
 * cartão recorrente por fora só entra depois de a unidade confirmar que
 * cancelou aquela cobrança (para não cobrar em dobro).
 */
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBRL } from "@/lib/pricing";
import {
  confirmarCanceladoPorFora,
  ligarCartaoRecorrente,
  lerCartaoRecorrente,
  marcarTokenizacao,
  type ContratoPorFora,
  type EstadoDoCartao,
} from "./cartao-recorrente-actions";

const dataBr = (d: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");

export function CartaoRecorrenteDaUnidade({ clinicId, clinicName, hoje }: { clinicId: string; clinicName: string; hoje: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoDoCartao | null>(null);
  const [porFora, setPorFora] = useState<ContratoPorFora[]>([]);
  const [adminMaster, setAdminMaster] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [data, setData] = useState(hoje);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [recarregar, setRecarregar] = useState(0);
  const [isPending, start] = useTransition();

  useEffect(() => {
    let vivo = true;
    void lerCartaoRecorrente(clinicId).then((r) => {
      if (!vivo) return;
      if (!r.ok) return void setErro(r.error);
      setErro(null);
      setEstado(r.estado);
      setPorFora(r.porFora);
      setAdminMaster(r.adminMaster);
      setMarcados([]);
    });
    return () => {
      vivo = false;
    };
  }, [clinicId, recarregar]);

  if (erro || !estado) return null;
  const ligado = !!estado.card_from;

  function feito(msg: string) {
    toast.success(msg);
    setRecarregar((x) => x + 1);
    router.refresh();
  }
  function tokenizacao(on: boolean) {
    if (!estado?.account_id) return;
    start(async () => {
      const r = await marcarTokenizacao(estado.account_id!, on);
      if (!r.ok) return void toast.error(r.error);
      feito(on ? "Tokenização marcada como liberada." : "Tokenização desmarcada.");
    });
  }
  function chave(ligar: boolean) {
    start(async () => {
      const r = await ligarCartaoRecorrente(clinicId, ligar ? data : null);
      if (!r.ok) return void toast.error(r.error);
      feito(ligar ? "Cartão recorrente pelo Asaas ligado." : "Cartão recorrente pelo Asaas desligado: volta a ser cobrado por fora.");
    });
  }
  function confirmar(ids: string[]) {
    start(async () => {
      const r = await confirmarCanceladoPorFora(ids);
      if (!r.ok) return void toast.error(r.error);
      feito(`${r.n} contrato(s) passam ao cartão recorrente pelo Asaas. A próxima mensalidade de cada um sai pelo link.`);
    });
  }

  return (
    <section className="space-y-3 rounded-lg border p-3 text-sm">
      <h2 className="font-semibold">Cartão de crédito recorrente pelo Asaas — {clinicName}</h2>
      <p className="text-xs text-muted-foreground">
        A 1ª mensalidade sai pelo link do cartão (o cliente digita o cartão na fatura do Asaas; o cartão nunca passa pelo
        riSZon). Paga, o cartão fica guardado no Asaas, e as seguintes são cobradas nele no dia do vencimento. Recusado, o
        riSZon tenta de novo nos dias 2, 4 e 6; depois manda um Pix pelo link e o link para trocar o cartão. Por enquanto,
        só o PPR+.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
        <p className="text-xs">
          <strong>Tokenização liberada</strong>{" "}
          {estado.tokenization ? (
            <span className="text-emerald-700">✓ marcada em {dataBr(estado.tokenization_at)}</span>
          ) : (
            <span className="text-amber-700">ainda não: o Asaas libera a guarda do cartão conta a conta</span>
          )}
        </p>
        {adminMaster && estado.account_id && (
          <Button size="sm" variant="outline" disabled={isPending} onClick={() => tokenizacao(!estado.tokenization)}>
            {estado.tokenization ? "Desmarcar" : "O Asaas liberou: marcar"}
          </Button>
        )}
      </div>

      {ligado ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs">
            Ligado desde <strong>{dataBr(estado.card_from)}</strong>.
          </p>
          <Button size="sm" variant="ghost" disabled={isPending} onClick={() => chave(false)}>
            Desligar
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs">
            <span className="text-muted-foreground">Cartão recorrente a partir de</span>
            <Input type="date" min={hoje} value={data} onChange={(e) => setData(e.target.value)} />
          </label>
          <Button size="sm" disabled={isPending || !estado.tokenization || !estado.fees_from} onClick={() => chave(true)}>
            Ligar
          </Button>
          {!estado.fees_from && <p className="text-[11px] text-amber-700">Ligue antes as Mensalidades pelo Asaas.</p>}
          {estado.fees_from && !estado.tokenization && (
            <p className="text-[11px] text-amber-700">Espera a &quot;Tokenização liberada&quot;.</p>
          )}
        </div>
      )}

      {ligado && porFora.length > 0 && (
        <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
          <p>
            <strong>{porFora.length} contrato(s) no cartão recorrente ainda são cobrados por fora</strong> (maquininha,
            assinatura antiga do Asaas ou outro sistema). Cancele lá a cobrança recorrente e confirme aqui; só então o riSZon
            passa a cobrar, para o cliente não pagar em dobro.
          </p>
          <ul className="space-y-1">
            {porFora.map((c) => (
              <li key={c.membership_id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={marcados.includes(c.membership_id)}
                  onChange={(e) =>
                    setMarcados((m) => (e.target.checked ? [...m, c.membership_id] : m.filter((x) => x !== c.membership_id)))
                  }
                />
                <span>
                  {c.holder_name} · {c.plan_name} · {formatBRL(c.monthly_cents)}/mês{c.billing_day ? ` · dia ${c.billing_day}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={isPending || marcados.length === 0} onClick={() => confirmar(marcados)}>
              Cancelei a cobrança recorrente fora do riSZon ({marcados.length})
            </Button>
            <Button size="sm" variant="outline" disabled={isPending} onClick={() => confirmar(porFora.map((c) => c.membership_id))}>
              Cancelei de todos
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
