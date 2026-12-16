import { cookies } from "next/headers";
import { getSessionContext, pode } from "@/lib/auth";
import { canViewEmpresarial } from "@/lib/empresarial/access";
import { canViewFinance } from "@/lib/finance/access";
import { canViewStock } from "@/lib/stock-access";
import { canViewPurchases } from "@/lib/purchases-access";
import { canViewPpr } from "@/lib/ppr/access";
import { canViewIndica } from "@/lib/indica/access";
import { canViewMetas } from "@/lib/metas/access";
import { canViewOrtho } from "@/lib/ortodontia/access";
import { canViewPainelCoordenador } from "@/lib/painel-coordenador-access";
import { podeVerRita } from "@/lib/rita-tela";
import { podeVerCentral } from "@/lib/central/central";
import { canViewDocumentos } from "@/lib/documentos/access";
import { canViewSignatures } from "@/lib/signatures/access";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { AppSidebar } from "@/components/app-sidebar";
import { Topbar } from "@/components/topbar";
import { ChooseClinicWelcome } from "@/components/choose-clinic-welcome";
import { UrgentSchedulingPopup } from "@/components/urgent-scheduling-popup";
import { TreatmentStartPopup } from "@/components/treatment-start-popup";
import { AccessibilityGuard } from "@/components/accessibility-guard";
import { Ambiente } from "@/components/ambiente";
import { NomeDaAba } from "@/components/nome-da-aba";
import { MonitorDeSessao } from "@/components/monitor-de-sessao";
import { nomeDaAba } from "@/lib/ambientes";
import { ambienteAtual } from "@/lib/ambientes-db";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const session = await getSessionContext();

  // 0287: o monitor da sessão — sinal de atividade, aviso antes de desconectar
  // e o encerramento por inatividade ou virada do dia. Vai em TODAS as cascas
  // (inclusive o modo portal e a escolha de unidade): quem está logado está
  // sendo contado, onde quer que esteja. Sem resposta do banco (sem a 0287)
  // não há monitor — e não há desconexão.
  const monitor = session.acesso ? (
    <MonitorDeSessao limiteMin={session.acesso.limiteMin} dia={session.acesso.dia} />
  ) : null;

  // H1.7: usuário com acesso a mais de uma unidade (e sem Franqueadora, que
  // entra direto) escolhe a unidade no login antes de ver qualquer tela.
  const hasFranchisor = session.clinics.some((c) => c.type === "franchisor");
  if (
    !session.isAdminMaster &&
    !hasFranchisor &&
    !session.activeClinicExplicit &&
    session.clinics.length > 1
  ) {
    return (
      <>
        <ChooseClinicWelcome
          fullName={session.fullName}
          clinics={session.clinics.map(({ id, name, type }) => ({
            id,
            name,
            type,
          }))}
        />
        {monitor}
      </>
    );
  }

  // MODO PORTAL (0259): quem ainda não foi liberado no sistema real entra e vê
  // só a tela de Início, com os atalhos para o treino e para o Academy. A casca
  // some junto com os módulos — menu lateral cheio de itens que não abrem seria
  // uma porta pintada na parede. (Quem BARRA é `getSessionContext`; aqui é só
  // o que se desenha.)
  if (!session.ambientes.sistema) {
    return (
      <Ambiente
        tipoDaClinica={session.activeClinic?.type ?? null}
        className="flex min-h-screen w-full flex-col"
      >
        <Topbar
          podeBuscar={false}
          podeVerManual={pode(session, "menu.manual")}
          podeVerSistema={false}
          // A boia do portal registra na unidade da ficha (OC-00111).
          temUnidade
          isAdminMaster={false}
          modoPortal
        />
        <main className="marca-dagua flex-1 overflow-x-auto bg-background [scrollbar-gutter:stable]">
          {children}
        </main>
        <AccessibilityGuard />
        <NomeDaAba nome={nomeDaAba(ambienteAtual())} />
        {monitor}
      </Ambiente>
    );
  }

  const isPlanner = Object.values(session.rolesByClinic).some((roles) =>
    roles.includes("planner_dentist")
  );

  // ⚠️ QUEM VÊ O QUÊ VEM DA MATRIZ DE PERMISSÕES (migração 0246), editável pelo
  // Admin Master em `/admin/permissoes`. As listas de papéis que ficavam aqui
  // viraram a SEMENTE da tabela (`src/lib/permissions.ts`).
  //
  // Relatórios e Planos perguntam pela CLÍNICA ATIVA; os demais perguntam por
  // qualquer clínica. Essa diferença é de propósito e vem de antes da matriz: o
  // consultor comercial vive na Franqueadora e atende as unidades, então exigir
  // o papel na unidade ativa o deixaria sem o Comercial.
  const clinicaAtiva = session.activeClinic?.id ?? null;
  const canViewReports = pode(session, "modulo.relatorios", clinicaAtiva);
  const canViewPlans = pode(session, "modulo.planos", clinicaAtiva);
  const canViewStaff = pode(session, "modulo.risartanos");
  const canViewComercial = pode(session, "modulo.comercial");

  // Módulo Risarte Empresarial (B2B).
  const canViewEmp = canViewEmpresarial(session);
  // FIN0: módulo Financeiro — gestão da unidade + Financeiro da Franqueadora.
  const canSeeFinance = canViewFinance(session);
  // 0213: Estoque — gestão + quem atende. Fora do Financeiro de propósito:
  // dentista e TSB precisam da tela e não podem ver financeiro.
  const canSeeStock = canViewStock(session, session.activeClinic?.id ?? null);
  // C1: Compras — gerente monta a lista, franqueadora recebe. Fora do
  // Financeiro: quem sabe o que falta é quem mexe na prateleira.
  const canSeePurchases = canViewPurchases(
    session,
    session.activeClinic?.id ?? null
  );

  // PPR2: seção do Programa de Prevenção Riso+ (toda a operação enxerga).
  const canSeePpr = canViewPpr(session);

  // Estado da sidebar (minimizada?) vem do cookie para não "piscar" no load.
  const cookieStore = await cookies();
  // 0.257.0: o grupo Administração começa FECHADO (pedido do dono) e lembra a
  // escolha de quem abriu.
  const adminAberto =
    cookieStore.get("risarte_admin_aberto")?.value === "1";
  const sidebarCollapsed =
    cookieStore.get("risarte_sidebar_collapsed")?.value === "1";

  return (
    // A casca do AMBIENTE envolve tudo — lateral, barra de cima e conteúdo —
    // para os três mudarem juntos. Ver o comentário em `components/ambiente`.
    <Ambiente
      tipoDaClinica={session.activeClinic?.type ?? null}
      className="flex min-h-screen w-full"
    >
      <AppSidebar
        fullName={session.fullName}
        email={session.email}
        isAdminMaster={session.isAdminMaster}
        navPermitido={[
          "menu.jornada",
          "menu.agenda",
          "menu.atendimento",
          "menu.prontuarios",
          "menu.planejamento",
          "menu.procedimentos",
          // 0247: o manual e o diário do sistema, para toda a operação.
          "menu.manual",
          "menu.sistema",
        ].filter((c) => pode(session, c, clinicaAtiva))}
        isPlanner={isPlanner}
        canViewReports={canViewReports}
        canViewPlans={canViewPlans}
        canViewComercial={canViewComercial}
        canViewStaff={canViewStaff}
        canViewEmpresarial={canViewEmp}
        canViewFinance={canSeeFinance}
        canViewStock={canSeeStock}
        canViewPurchases={canSeePurchases}
        canViewPpr={canSeePpr}
        canViewIndica={canViewIndica(session)}
        canViewMetas={canViewMetas(session)}
        canViewOrtho={canViewOrtho(session)}
        canViewPainelCoordenador={
          // O Admin Master vê o item sempre; na Franqueadora, a tela pede a unidade.
          session.isAdminMaster ||
          (session.activeClinic?.type !== "franchisor" && canViewPainelCoordenador(session, clinicaAtiva))
        }
        canViewAssinaturas={canViewSignatures(session)}
        canViewDocumentos={canViewDocumentos(session)}
        canViewRita={podeVerRita(session)}
        canViewCentral={podeVerCentral(session)}
        clinics={session.clinics.map(({ id, name, type }) => ({
          id,
          name,
          type,
        }))}
        activeClinicId={session.activeClinic?.id ?? null}
        activeClinicRoles={
          session.activeClinic
            ? (session.rolesByClinic[session.activeClinic.id] ?? [])
            : []
        }
        activeClinicSupportRoles={(session.coberturas ?? [])
          .filter((c) => c.clinicId === session.activeClinic?.id)
          .map((c) => c.role)}
        initialCollapsed={sidebarCollapsed}
        initialAdminAberto={adminAberto}
      />
      {/* A coluna da direita: barra de cima fixa + conteúdo que rola por baixo.
          overflow-x-auto força overflow-y:auto → o <main> é quem rola na
          vertical; scrollbar-gutter:stable reserva o espaço da barra para o
          conteúdo não "pular" na horizontal ao trocar de aba/tela. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          podeBuscar={pode(session, "menu.prontuarios")}
          podeVerManual={pode(session, "menu.manual")}
          podeVerSistema={pode(session, "menu.sistema")}
          temUnidade={Boolean(session.activeClinic)}
          isAdminMaster={session.isAdminMaster}
        />
        {/* `marca-dagua`: o pattern entra grande pelo canto e some antes de
            chegar ao texto. Forma escolhida pelo dono entre três (09/09/2026). */}
        <main className="marca-dagua flex-1 overflow-x-auto bg-background [scrollbar-gutter:stable]">
          {children}
        </main>
      </div>
      {/* AJ4: pop-up da recepção para pedidos de agendamento de apresentação. */}
      <UrgentSchedulingPopup />
      {/* COM4: pop-up forte da recepção quando uma venda é fechada. */}
      <TreatmentStartPopup />
      {/* Contorno: garante que a tela não fique invisível para leitor de tela
          depois que os avisos acima fecham. Ver o comentário do componente. */}
      <AccessibilityGuard />
      {/* 0259: a aba assume o nome do ambiente, para o atalho de volta
          reaproveitá-la em vez de abrir outra. */}
      <NomeDaAba nome={nomeDaAba(ambienteAtual())} />
      {monitor}
    </Ambiente>
  );
}
