import type { ReactNode } from "react";
import Link from "next/link";
import { Building2, HeartHandshake, Smile, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { TOM, type Tom } from "@/lib/tons";
import { PPR_ROLE_LABELS, PPR_STATUS_LABELS, type PprStatus } from "@/lib/ppr/constants";
import { ORTHO_STATUS_LABELS, type OrthoStatus } from "@/lib/ortodontia/constants";
import type { PprClientBadge } from "@/lib/ppr/client-badge-loader";
import type { OrthoClientBadge } from "@/lib/ortodontia/client-badge-loader";
import type { IndicaNoCockpit } from "./programas-loader";

const TOM_DO_PPR: Record<PprStatus, Tom> = {
  ativo: "verde",
  aguardando_ativacao: "ambar",
  suspenso: "laranja",
  cancelado: "neutro",
};

const TOM_DA_ORTO: Record<OrthoStatus, Tom> = {
  aguardando_inicio: "ambar",
  em_tratamento: "verde",
  contencao: "azul",
  finalizado: "neutro",
  interrompido: "neutro",
  suspenso: "laranja",
};

function Selo({
  icone: Icone,
  tom,
  href,
  children,
}: {
  icone: typeof Smile;
  tom: Tom;
  href?: string;
  children: ReactNode;
}) {
  const classe = cn(
    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
    TOM[tom],
    href && "hover:brightness-95"
  );
  const miolo = (
    <>
      <Icone className="size-3.5 shrink-0" aria-hidden />
      {children}
    </>
  );
  return href ? (
    <Link href={href} className={classe}>
      {miolo}
    </Link>
  ) : (
    <span className={classe}>{miolo}</span>
  );
}

/**
 * OS PROGRAMAS DO CLIENTE, NO COCKPIT (pedido do dono, 02/12/2026).
 *
 * Durante a avaliação o Coordenador precisa saber, sem sair da tela, se o
 * cliente é do PPR+, de qual empresa do Empresarial, se tem caso de
 * ortodontia e a relação dele com o Indica +Risos. A ficha mostra isso em
 * cartões grandes (`ProgramasFaixa`); aqui é uma linha de selos, lidos pelos
 * MESMOS carregadores — as duas telas não podem dizer coisas diferentes.
 *
 * O PPR+ aparece sempre, também quando o cliente não participa: é a
 * informação que o Coordenador usa para oferecer o programa.
 */
export function ProgramasDoCliente({
  ppr,
  jaFoiDoPpr,
  ortho,
  empresarial,
  indica,
}: {
  ppr: PprClientBadge | null;
  jaFoiDoPpr: boolean;
  ortho: OrthoClientBadge | null;
  empresarial: { companyName: string | null; active: boolean } | null;
  /** `null` para quem não vê o Indica +Risos, ou quando o módulo não respondeu. */
  indica: IndicaNoCockpit | null;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-0.5 text-xs font-medium text-muted-foreground">Programas</span>

      {ppr ? (
        <Selo icone={Sparkles} tom={TOM_DO_PPR[ppr.status]}>
          PPR+ · {ppr.planName} · {PPR_ROLE_LABELS[ppr.role]} · {PPR_STATUS_LABELS[ppr.status]}
        </Selo>
      ) : (
        <Selo icone={Sparkles} tom="neutro">
          PPR+ · {jaFoiDoPpr ? "já participou, hoje não" : "não participa"}
        </Selo>
      )}

      {empresarial && (
        <Selo icone={Building2} tom={empresarial.active ? "verde" : "neutro"}>
          Empresarial · {empresarial.companyName ?? "empresa não informada"}
          {empresarial.active ? "" : " · vínculo encerrado"}
        </Selo>
      )}

      {ortho && (
        <Selo icone={Smile} tom={TOM_DA_ORTO[ortho.status]} href={`/ortodontia/casos/${ortho.caseId}`}>
          Ortodontia · {ORTHO_STATUS_LABELS[ortho.status]}
        </Selo>
      )}

      {indica?.embaixador && (
        <Selo icone={HeartHandshake} tom={indica.embaixador.ativo ? "ambar" : "neutro"}>
          Indica +Risos · Embaixador {indica.embaixador.nivel} · {indica.embaixador.codigo}
          {indica.embaixador.ativo ? "" : " · inativo"}
        </Selo>
      )}
      {indica?.indicadoPor && (
        <Selo icone={HeartHandshake} tom="neutro">
          Indica +Risos · indicado por {indica.indicadoPor}
        </Selo>
      )}
    </div>
  );
}
