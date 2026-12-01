import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionContext, hasRoleInClinic } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInBrazil } from "@/lib/dates";
import { medirCadeira } from "@/lib/metas/medicao-no-app";
import { canViewPainelCoordenador } from "@/lib/painel-coordenador-access";
import {
  periodoDoPainel,
  type DadosDoPainel,
} from "@/lib/painel-coordenador";
import { PainelDoCoordenador } from "./painel";

export const metadata: Metadata = { title: "Painel do Coordenador" };

/**
 * 0439 — O PAINEL DO COORDENADOR CLÍNICO.
 *
 * Em cima, o que depende da decisão dele agora (seis filas, uma aberta por
 * vez); no meio, os clientes por fase; embaixo, os números da unidade e o
 * desempenho por dentista. Tudo vem de `coordinator_panel` numa ida ao banco;
 * a ocupação da cadeira é a mesma conta das Metas (`medirCadeira`).
 */
export default async function PainelDoCoordenadorPage(props: PageProps<"/coordenador">) {
  const session = await getSessionContext();
  const clinic = session.activeClinic;
  const sp = await props.searchParams;

  if (!clinic || clinic.type === "franchisor") {
    return (
      <div className="mx-auto max-w-5xl space-y-3 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Painel do Coordenador</h1>
        <p className="text-sm text-muted-foreground">
          O painel é de uma unidade por vez. Escolha a unidade no seletor do menu lateral e ele abre aqui.
        </p>
      </div>
    );
  }
  if (!canViewPainelCoordenador(session, clinic.id)) redirect("/?inicio=1");

  const hoje = todayInBrazil();
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const periodo = periodoDoPainel(str(sp.periodo), str(sp.de), str(sp.ate), hoje);

  const supabase = await createClient();
  const [{ data, error }, cadeira] = await Promise.all([
    supabase.rpc("coordinator_panel", { p_clinic_id: clinic.id, p_from: periodo.de, p_to: periodo.ate }),
    // A cadeira é a mesma medição das Metas; se falhar, o quadro mostra "—".
    medirCadeira("chair_occupancy", [clinic.id], periodo.de, periodo.ate, hoje).catch(() => null),
  ]);

  if (error || !data) {
    return (
      <div className="mx-auto max-w-5xl space-y-3 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Painel do Coordenador</h1>
        <p className="text-sm text-destructive">
          Não foi possível montar o painel. Atualize a tela; se continuar, avise o suporte.
        </p>
      </div>
    );
  }

  // `chair_occupancy`: num = 100 × minutos trabalhados; den = minutos de cadeira.
  const den = cadeira?.total.den ?? null;
  const num = cadeira?.total.num ?? null;
  const ocupacao =
    den && den > 0 && num !== null
      ? { pct: Math.round(num / den), ociosasH: Math.max(0, Math.round((den - num / 100) / 60)) }
      : null;

  const dataLonga = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(hoje + "T12:00:00-03:00"));

  return (
    <PainelDoCoordenador
      dados={data as DadosDoPainel}
      unidade={clinic.name}
      dataLonga={dataLonga.charAt(0).toUpperCase() + dataLonga.slice(1)}
      periodo={periodo}
      ocupacao={ocupacao}
      agoraMs={Date.parse(hoje + "T12:00:00-03:00")}
      ehCoordenador={session.isAdminMaster || (session.rolesByClinic[clinic.id] ?? []).includes("clinical_coordinator")}
      // OC-00194: a mesma regra da Agenda (quem marca horário é a Recepção e a SDR).
      podeAgendar={hasRoleInClinic(session, clinic.id, ["receptionist", "sdr"])}
    />
  );
}
