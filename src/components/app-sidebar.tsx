"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ChevronDown, Wifi } from "lucide-react";
import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CalendarRange,
  ChevronsLeft,
  ChevronsRight,
  BadgePercent,
  ClipboardCheck,
  ClipboardList,
  Clock,
  DoorOpen,
  FileSignature,
  FolderCheck,
  FileText,
  Globe,
  GraduationCap,
  Handshake,
  HeartPulse,
  HeartHandshake,
  Home,
  LayoutDashboard,
  Boxes,
  Landmark,
  HandCoins,
  ShoppingCart,
  LogOut,
  MessagesSquare,
  Route,
  ScrollText,
  Timer,
  ListTodo,
  Stethoscope,
  Tags,
  Target,
  Users,
  ShieldCheck,
  Smile,
  SmilePlus,
  Bot,
  SlidersHorizontal,
  Contact,
  ChevronsUpDown,
  type LucideIcon,
} from "lucide-react";
import { AssinaturaDoAmbiente, RisarteMark } from "@/components/risarte-logo";
import { useRouter } from "next/navigation";
import { setActiveClinic } from "@/lib/actions/session";
import { cn } from "@/lib/utils";
import {
  APP_VERSION,
  LATEST_MIGRATION,
  EMPRESARIAL_VERSION,
  EMPRESARIAL_MIGRATION,
} from "@/lib/version";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CLINIC_TYPE_LABELS,
  ROLE_LABELS,
  type ClinicType,
  type UserRole,
} from "@/lib/roles";

type SidebarClinic = { id: string; name: string; type: ClinicType };

type Props = {
  fullName: string;
  email: string;
  isAdminMaster: boolean;
  /** As capacidades de menu que esta pessoa tem, pela matriz (0246). */
  navPermitido: string[];
  /** The user holds the Dentista Planner role somewhere (Centro de Planejamento). */
  /**
   * Mantido na assinatura porque o layout ainda o calcula e outras telas o
   * usam. O menu deixou de decidir por ele: "Centro de Planejamento" e
   * "Procedimentos" agora vêm da matriz de permissões (0246), cada um com a
   * sua capacidade — e assim podem ser concedidos separadamente.
   */
  isPlanner?: boolean;
  /** Management/network roles can see the consolidated Relatórios screen. */
  canViewReports: boolean;
  /** H4.4: gestão/planner podem ver a central de Planos de Tratamento. */
  canViewPlans: boolean;
  /** COM2: time comercial vê o acesso rápido /comercial (kanban no COM3). */
  canViewComercial: boolean;
  /** H4.1: gestão/rede podem ver o cadastro de Risartanos (colaboradores). */
  canViewStaff: boolean;
  /** Módulo Risarte Empresarial (B2B). */
  canViewEmpresarial: boolean;
  /** PPR2: seção do Programa de Prevenção Riso+ (PPR+). */
  canViewPpr: boolean;
  /** Indica +Risos (programa de indicação). Opcional: só o layout informa. */
  canViewIndica?: boolean;
  /** 0318: módulo de Metas. Opcional: só o layout informa. */
  canViewMetas?: boolean;
  /** 0329: módulo de Ortodontia. Opcional: só o layout informa. */
  canViewOrtho?: boolean;
  /** 0439: o Painel do Coordenador (matriz `modulo.painel_coordenador`). */
  canViewPainelCoordenador?: boolean;
  /** 0340: Assinaturas digitais (ZapSign). Opcional: só o layout informa. */
  canViewAssinaturas?: boolean;
  canViewDocumentos?: boolean;
  /** Rita 0A.7 (3006): "O que a Rita sabe". Opcional: só o layout informa. */
  canViewRita?: boolean;
  /** ASA0 (4002): a Central de Configuração. Opcional: só o layout informa. */
  canViewCentral?: boolean;
  /** FIN0: módulo Financeiro (gestão + Financeiro da Franqueadora). */
  canViewFinance: boolean;
  /** 0213: Estoque — gestão da unidade + quem atende (consumo avulso). */
  canViewStock: boolean;
  /** C1: Compras — a lista da unidade e a mesa da franqueadora. */
  canViewPurchases: boolean;
  clinics: SidebarClinic[];
  activeClinicId: string | null;
  /** Roles the user holds at the ACTIVE clinic (confusion-proofing). */
  activeClinicRoles: UserRole[];
  /** 0414: quais delas são de APOIO (cobertura) — aparecem marcadas. */
  activeClinicSupportRoles?: UserRole[];
  /** Sidebar minimizada? Vem do cookie (server) para não "piscar" ao carregar. */
  initialCollapsed: boolean;
  /** Grupo Administração aberto? Também vem do cookie, pelo mesmo motivo. */
  initialAdminAberto: boolean;
};

// `cap` liga o item à MATRIZ DE PERMISSÕES (0246): o servidor manda em
// `navPermitido` quais dessas capacidades a pessoa tem, e o item some quando
// não tem. Itens sem `cap` são decididos pelas condições próprias abaixo
// (Comercial, Financeiro, Estoque…), que já consultam a matriz do lado do
// servidor. "Início" não tem capacidade — é a porta de entrada de todo mundo.
type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  cap?: string | null;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Início", icon: Home, cap: null },
  { href: "/jornada", label: "Jornada", icon: Route, cap: "menu.jornada" },
  { href: "/agenda", label: "Agenda", icon: Calendar, cap: "menu.agenda" },
  { href: "/atendimento", label: "Atendimento", icon: DoorOpen, cap: "menu.atendimento" },
  { href: "/prontuarios", label: "Prontuários", icon: Users, cap: "menu.prontuarios" },
];

// H4.6 B1: painel do dia do Dentista (executor).
const MEU_DIA_ITEM = { href: "/meu-dia", label: "Meu Dia", icon: Stethoscope };
// 0391: Repasses — "Meus repasses" (o dentista aprova ou contesta o relatório
// dele) e "Para eu aprovar" (o Gerente; o Coordenador na unidade sem Gerente).
// Fica FORA do Financeiro de propósito: dentista e coordenador não entram lá.
// Quem aparece aqui é regra de TELA; o que cada um vê e faz é decidido pelo
// banco, relatório a relatório.
const REPASSES_ITEM = { href: "/repasses", label: "Repasses", icon: HandCoins };
const PAPEIS_COM_REPASSES = [
  "dentist",
  "clinical_coordinator",
  "planner_dentist",
  "unit_manager",
];
// H4.6 E3: agenda consolidada de todas as unidades do dentista.
const MINHA_AGENDA_ITEM = {
  href: "/minha-agenda",
  label: "Minha Agenda",
  icon: CalendarRange,
};

// Shown to the Dentista Planner and Admin Master (alongside the unit nav).
const PLANNER_ITEMS: (NavItem & { cap: string })[] = [
  {
    href: "/planejamento",
    label: "Centro de Planejamento",
    icon: ClipboardList,
    cap: "menu.planejamento",
  },
  { href: "/procedimentos", label: "Procedimentos", icon: Tags, cap: "menu.procedimentos" },
];

// H4.4: central dos planos de tratamento (gestão + planner + comercial).
const PLANS_ITEM = {
  href: "/planos",
  label: "Planos de Tratamento",
  icon: ClipboardCheck,
};

// COM2: acesso rápido do time comercial — lista da Fase 4 → cockpit em
// 1 clique (no COM3 esta tela vira o kanban completo com follow-up).
const COMERCIAL_ITEM = {
  href: "/comercial",
  label: "Comercial",
  icon: Handshake,
};

const REPORTS_ITEM = { href: "/relatorios", label: "Relatórios", icon: BarChart3 };

// A EQUIPE, num item só — Admin, Gerente, Franqueado e Franqueadora/RH.
// Até a v0.250.0 eram dois: "Risartanos" (o cadastro de RH) e "Usuários
// (acesso)" (o login). Mesma pessoa em duas telas que não se falavam.
const RISARTANOS_ITEM = { href: "/risartanos", label: "Risartanos", icon: Contact };

// Módulo Risarte Empresarial (B2B) — empresas parceiras.
const EMPRESARIAL_ITEM = {
  href: "/empresarial",
  label: "Empresarial",
  icon: Briefcase,
};

// Indica +Risos — programa de indicação (módulo próprio, schema `indica`).
const INDICA_ITEM = {
  href: "/indica-mais-risos",
  label: "Indica +Risos",
  icon: HeartHandshake,
};

// 0439: o Painel do Coordenador — as pendências e os números da unidade. Vem
// logo depois do Início, porque é a tela de trabalho de quem o vê.
const PAINEL_COORDENADOR_ITEM = {
  href: "/coordenador",
  label: "Painel do Coordenador",
  icon: LayoutDashboard,
};

// 0329: Ortodontia — os pacientes em tratamento ortodôntico, o cronograma de
// manutenções e a mensalidade. Fica ao lado dos programas (PPR+, Indica).
const ORTHO_ITEM = {
  href: "/ortodontia",
  label: "Ortodontia",
  icon: SmilePlus,
};

// 0340: Assinaturas digitais (ZapSign) — contrato, TCLE, orçamento aprovado,
// autorização de imagem e adesão empresarial assinados pelo celular. Fica ao
// lado dos programas; quem vê é a matriz (`modulo.assinaturas`).
const ASSINATURAS_ITEM = {
  href: "/assinaturas",
  label: "Assinaturas",
  icon: FileSignature,
};

// 5001: Documentos — o checklist de documentos de cada unidade (licenças,
// CRO, bombeiros, contratos...). Quem vê é a matriz (`modulo.documentos`);
// nasce só com o Admin Master (D2).
const DOCUMENTOS_ITEM = {
  href: "/documentos",
  label: "Documentos",
  icon: FolderCheck,
};

// 5004 (DOC4a, G1): os POPs e orientações publicados para a pessoa. Aberto a
// toda a equipe, mesmo sem o módulo Documentos (D2 vale para o resto); quem
// tem o módulo chega pelo botão "Para ler" de lá.
const PARA_LER_ITEM = {
  href: "/documentos/leitura",
  label: "Para ler",
  icon: BookOpenCheck,
};

// Rita 0A.7 (3006): a assistente virtual do WhatsApp — o que ela sabe de cada
// unidade, o que falta para ligar e o interruptor. Quem vê é a matriz
// (`modulo.rita`).
const RITA_ITEM = {
  href: "/rita",
  label: "Assistente virtual",
  icon: Bot,
};

// ASA0 (4002): a Central de Configuração — a conta Asaas, as tarifas e, a cada
// fase, mais uma aba da configuração comercial e financeira. Para o Admin
// Master ela mora em Administração (ADMIN_ITEMS); para quem recebeu a
// permissão `modulo.central` (o Gerente, quando o dono liberar), entra na
// lista principal.
const CENTRAL_ITEM = {
  href: "/central",
  label: "Central de Configuração",
  icon: SlidersHorizontal,
};

// 0318: Metas SMART (rede e unidades). Fica perto do Início de propósito:
// a meta só estimula se a equipe a vê todo dia.
const METAS_ITEM = {
  href: "/metas",
  label: "Metas",
  icon: Target,
};

// PPR2: Programa de Prevenção Riso+ (PPR+) — prevenção e recorrência.
const PPR_ITEM = {
  href: "/ppr",
  label: "PPR+ (Prevenção)",
  icon: HeartPulse,
};

// FIN0: Financeiro — Admin Master, Financeiro da Franqueadora, Gerente e
// Franqueado (estes dois só enxergam a própria unidade, garantido pela RLS).
const FINANCE_ITEM = {
  href: "/financeiro",
  label: "Financeiro",
  icon: Landmark,
};

// 0213: Estoque — gestão da unidade lança entrada e inventário; quem atende
// registra o consumo avulso. Fica FORA do Financeiro de propósito: dentista e
// TSB precisam desta tela e não podem ver financeiro.
const STOCK_ITEM = {
  href: "/estoque",
  label: "Estoque",
  icon: Boxes,
};

// C1: Compras — a lista nasce do Estoque e vai para a mesa da Franqueadora.
// Fica ao lado dele por isso, e fora do Financeiro: quem monta a lista é o
// gerente, que nem sempre mexe em dinheiro.
const PURCHASES_ITEM = {
  href: "/compras",
  label: "Compras",
  icon: ShoppingCart,
};

const ADMIN_ITEMS = [
  { href: "/admin/clinicas", label: "Clínicas", icon: Building2 },
  // O ACESSO (login, senha, função) mora na ficha do Risartano desde a
  // v0.251.0 — não há mais uma tela de "Usuários" separada do cadastro.
  { href: "/admin/permissoes", label: "Permissões", icon: ShieldCheck },
  // 0259: os endereços dos três ambientes (sistema, treino e Academy).
  { href: "/admin/ambientes", label: "Ambientes", icon: Globe },
  // 0271: o portão de certificação — o que cada função cumpre no treino
  // antes de o riSZon real ser liberado.
  { href: "/admin/certificacao", label: "Certificação", icon: GraduationCap },
  { href: "/admin/sla", label: "Prazos (SLA)", icon: Clock },
  // ASA1: as Regras Comerciais viraram a aba Comercial da Central.
  { href: "/central/rede/comercial", label: "Regras Comerciais", icon: BadgePercent },
  // ASA0 (4002): a Central de Configuração (conta Asaas, Financeiro, Comercial).
  { href: CENTRAL_ITEM.href, label: CENTRAL_ITEM.label, icon: CENTRAL_ITEM.icon },
  { href: "/admin/agenda", label: "Config. Agenda", icon: CalendarClock },
  // 0268: a agenda do comercial é OUTRA coisa — online, sem sala nem cadeira,
  // e sem depender do horário da unidade (relato OC-00072).
  { href: "/admin/agenda-comercial", label: "Agenda do Comercial", icon: Wifi },
  { href: "/admin/anamnese", label: "Fichas de Anamnese", icon: ClipboardList },
  { href: "/admin/orientacoes", label: "Orientações", icon: BookOpen },
  { href: "/admin/documentos", label: "Modelos de Documentos", icon: FileText },
  // 0308 (OD1): dentes, faces, regiões, situações e as regras clínicas do
  // catálogo — a base do odontograma.
  { href: "/admin/odontograma", label: "Odontograma", icon: Smile },
  { href: "/admin/chat", label: "Chat (contatos)", icon: MessagesSquare },
  // 0287: quanto tempo sem uso até desconectar, por função.
  { href: "/admin/sessao", label: "Sessão e inatividade", icon: Timer },
  { href: "/admin/auditoria", label: "Auditoria", icon: ScrollText },
  // 0366 (BK2): a lista viva do backlog — o que está aberto e o que já foi
  // resolvido no sistema. As sessões registram pelo `npm run backlog`.
  { href: "/admin/backlog", label: "Backlog", icon: ListTodo },
];

/** O evento que o botão ☰ da barra de cima dispara para abrir a gaveta. */
export const ABRIR_MENU_LATERAL = "risarte:abrir-menu-lateral";

export function AppSidebar({
  fullName,
  email,
  isAdminMaster,
  navPermitido,
  canViewReports,
  canViewPlans,
  canViewComercial,
  canViewStaff,
  canViewEmpresarial,
  canViewPpr,
  canViewIndica = false,
  canViewMetas = false,
  canViewOrtho = false,
  canViewPainelCoordenador = false,
  canViewAssinaturas = false,
  canViewDocumentos = false,
  canViewRita = false,
  canViewCentral = false,
  canViewFinance,
  canViewStock,
  canViewPurchases,
  clinics,
  activeClinicId,
  activeClinicRoles,
  activeClinicSupportRoles = [],
  initialCollapsed,
  initialAdminAberto,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  // ⚠️ NO CELULAR O MENU É GAVETA (AP23/AP46, decisão do dono, 15/10/2026).
  // Aberto o tempo todo, ele ocupava 256 dos 375 px da tela e a página rolava
  // para o lado em TODA tela. Abaixo de 768 px ele some; o botão ☰ da barra
  // de cima (`BotaoMenuLateral`) o abre por cima da tela, e ele fecha ao
  // escolher um item, ao tocar fora ou no Esc. Em tela maior, nada muda.
  const [abertoNoCelular, setAbertoNoCelular] = useState(false);
  useEffect(() => {
    const abrir = () => setAbertoNoCelular(true);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbertoNoCelular(false);
    };
    window.addEventListener(ABRIR_MENU_LATERAL, abrir);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener(ABRIR_MENU_LATERAL, abrir);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  // Trocou de tela, a gaveta fecha (o ajuste é feito no próprio desenho — o
  // jeito do React de derivar estado de outro valor).
  const [caminhoDaGaveta, setCaminhoDaGaveta] = useState(pathname);
  if (caminhoDaGaveta !== pathname) {
    setCaminhoDaGaveta(pathname);
    setAbertoNoCelular(false);
  }
  // Aberta no celular, a gaveta mostra o menu inteiro mesmo que a pessoa o
  // tenha minimizado no computador.
  const minimizada = collapsed && !abertoNoCelular;
  // ADMINISTRAÇÃO: 11 itens que o dia a dia não usa. Começa fechada (pedido do
  // dono, 19/09/2026) e lembra a escolha; numa tela de administração ela abre
  // sozinha, senão o item em que você está ficaria escondido.
  const [adminAberto, setAdminAberto] = useState(initialAdminAberto);

  const activeClinic = clinics.find((c) => c.id === activeClinicId) ?? null;
  const initials =
    fullName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?";

  // Minimizada, os itens viram só ícones e o grupo não tem cabeçalho para
  // clicar: ali eles aparecem sempre. Em /admin/... também.
  const adminVisivel = adminAberto || minimizada || pathname.startsWith("/admin");

  function toggleCollapsed() {
    setCollapsed((v) => {
      const next = !v;
      document.cookie = `risarte_sidebar_collapsed=${next ? "1" : "0"};path=/;max-age=31536000`;
      return next;
    });
  }

  // The Dentista (executor) does not have the Jornada screen (owner rule).
  const dentistOnly =
    !isAdminMaster &&
    activeClinicRoles.length > 0 &&
    activeClinicRoles.every((r) => r === "dentist");
  // A MATRIZ DE PERMISSÕES (0246) decide os itens básicos. `dentistOnly`
  // continua tirando a Jornada de quem só é dentista — é regra de tela, não de
  // permissão: o dentista tem "Meu Dia" no lugar.
  let navItems = NAV_ITEMS.filter(
    (item) =>
      (!item.cap || navPermitido.includes(item.cap)) &&
      !(dentistOnly && item.href === "/jornada")
  );
  // H4.6 B1/E3: "Meu Dia" e "Minha Agenda" logo após Início para o dentista.
  if (activeClinicRoles.includes("dentist")) {
    navItems = [navItems[0], MEU_DIA_ITEM, MINHA_AGENDA_ITEM, ...navItems.slice(1)];
  }
  if (canViewMetas) {
    navItems = [navItems[0], METAS_ITEM, ...navItems.slice(1)];
  }
  // 0391: quem atende ou aprova repasse na unidade ativa.
  if (activeClinicRoles.some((r) => PAPEIS_COM_REPASSES.includes(r))) {
    navItems = [...navItems, REPASSES_ITEM];
  }
  if (!dentistOnly && canViewComercial) {
    navItems = [...navItems, COMERCIAL_ITEM];
  }
  if (!dentistOnly && canViewPlans) {
    navItems = [...navItems, PLANS_ITEM];
  }
  // Centro de Planejamento e Procedimentos: cada um com a sua capacidade, para
  // poderem ser concedidos separadamente (antes vinham colados).
  if (!dentistOnly) {
    navItems = [
      ...navItems,
      ...PLANNER_ITEMS.filter((i) => navPermitido.includes(i.cap)),
    ];
  }
  if (!dentistOnly && canViewReports) {
    navItems = [...navItems, REPORTS_ITEM];
  }
  if (!dentistOnly && canViewStaff) {
    navItems = [...navItems, RISARTANOS_ITEM];
  }
  if (!dentistOnly && canViewEmpresarial) {
    navItems = [...navItems, EMPRESARIAL_ITEM];
  }
  if (canViewPpr) {
    navItems = [...navItems, PPR_ITEM];
  }
  if (canViewOrtho) {
    navItems = [...navItems, ORTHO_ITEM];
  }
  if (canViewPainelCoordenador) {
    const depoisDoInicio = navItems.findIndex((i) => i.href === "/") + 1;
    navItems = [...navItems.slice(0, depoisDoInicio), PAINEL_COORDENADOR_ITEM, ...navItems.slice(depoisDoInicio)];
  }
  if (canViewAssinaturas) {
    navItems = [...navItems, ASSINATURAS_ITEM];
  }
  if (canViewDocumentos) {
    navItems = [...navItems, DOCUMENTOS_ITEM];
  } else {
    navItems = [...navItems, PARA_LER_ITEM];
  }
  if (canViewIndica) {
    navItems = [...navItems, INDICA_ITEM];
  }
  if (canViewRita) {
    navItems = [...navItems, RITA_ITEM];
  }
  // O Admin Master já tem a Central em Administração.
  if (canViewCentral && !isAdminMaster) {
    navItems = [...navItems, CENTRAL_ITEM];
  }
  if (canViewStock) {
    navItems = [...navItems, STOCK_ITEM];
  }
  if (canViewPurchases) {
    navItems = [...navItems, PURCHASES_ITEM];
  }
  if (!dentistOnly && canViewFinance) {
    navItems = [...navItems, FINANCE_ITEM];
  }

  function switchClinic(clinicId: string) {
    if (clinicId === activeClinicId) return;
    startTransition(async () => {
      await setActiveClinic(clinicId);
      // H1.7: trocar de unidade fecha a tela da unidade anterior (ex.: uma
      // ficha de cliente da unidade A não pode continuar aberta na B).
      router.push("/");
      router.refresh();
    });
  }

  // 0287: sai pela rota que encerra o acesso e REGISTRA a saída na trilha.
  // Antes o botão apagava a sessão no navegador e a auditoria nunca soube.
  // `window.location`, e não `<Link>`: o Next pré-carregaria a rota de saída.
  function handleLogout() {
    window.location.assign("/auth/encerrar?motivo=saiu");
  }

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  const linkClass = (href: string) =>
    cn(
      "relative flex items-center rounded-md text-sm transition-colors",
      minimizada ? "justify-center px-0 py-2" : "gap-3 px-3 py-2",
      // ⚠️ HIERARQUIA POR PESO, NÃO POR OPACIDADE. Texto a 80% sobre a lateral
      // TURQUESA da Franqueadora dá 4,38:1 e reprova; sobre a marinho das
      // unidades dá 7,75:1 e passa. A mesma classe, dois resultados — e o que
      // reprova é justamente o ambiente de cor clara. Opacidade sobre cor é o
      // jeito silencioso de perder contraste: nada no código denuncia.
      isActive(href)
        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-[inset_3px_0_0_var(--sidebar-primary)]"
        : "text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
    );

  return (
    <>
    {abertoNoCelular && (
      <button
        type="button"
        aria-label="Fechar o menu"
        onClick={() => setAbertoNoCelular(false)}
        className="fixed inset-0 z-40 bg-black/30 md:hidden"
      />
    )}
    <aside
      // `data-moldura`: sai na impressão. Ver o bloco @media print do globals.
      data-moldura
      className={cn(
        // A lateral também gruda no topo — e no treino ela desce a altura da
        // faixa amarela (que agora fica visível o tempo todo). Sem isto, a
        // faixa cobriria a assinatura no alto da lateral ao rolar a página.
        "sticky top-[var(--faixa-treino,0px)] flex h-[calc(100vh-var(--faixa-treino,0px))] shrink-0 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200",
        minimizada ? "w-16" : "w-64",
        abertoNoCelular
          ? "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:h-dvh max-md:shadow-2xl"
          : "max-md:hidden"
      )}
    >
      {minimizada ? (
        <div className="flex flex-col items-center gap-3 px-2 py-4">
          <RisarteMark className="h-7 text-sidebar-primary" />
          <button
            type="button"
            onClick={toggleCollapsed}
            title="Expandir menu"
            aria-label="Expandir menu"
            className="rounded-md p-1.5 text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <ChevronsRight className="size-4" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 px-4 py-5">
          {/* A assinatura DESENHADA, não o nome digitado ao lado do símbolo.
              Ela muda com o ambiente: Odontologia, Franchising ou Empresarial.
              Ver `risarte-logo` para a variante escolhida em cada um.

              ⚠️ A ALTURA VOLTOU A SER `h-6` porque o conserto foi feito no lugar
              certo: nos ARQUIVOS, não aqui (10/09/2026). A primeira tentativa
              usou `h-8` para igualar a palavra — e isso igualava a palavra às
              custas de desigualar o símbolo. O dono apontou o que faltava:
              *"o símbolo e a palavra Risarte devem casar, pois se não casarem,
              quando faz a mudança da franqueadora para uma unidade já dá pra
              perceber a diferença"*. Com arte de proporções diferentes, altura
              nenhuma iguala os dois ao mesmo tempo.

              Agora as três apontam para os `-lockup`, que têm a MESMA proporção
              interna (ver `risarte-logo`), e a mesma altura serve para todas.
              `npm run marca:assinaturas` mede palavra E símbolo. */}
          <AssinaturaDoAmbiente className="h-6 w-auto min-w-0 flex-1 object-contain object-left" />
          <button
            type="button"
            onClick={toggleCollapsed}
            title="Minimizar menu"
            aria-label="Minimizar menu"
            // Na gaveta do celular não há o que minimizar: ela fecha sozinha.
            className="rounded-md p-1.5 text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-foreground max-md:hidden"
          >
            <ChevronsLeft className="size-4" />
          </button>
        </div>
      )}

      {clinics.length > 0 && !minimizada && (
        <div className="px-3 pb-3">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  disabled={isPending}
                  className="w-full justify-between border-sidebar-border bg-sidebar-accent/50 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                >
                  <span className="truncate text-left">
                    {activeClinic ? activeClinic.name : "Escolher clínica"}
                  </span>
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-60" />
                </Button>
              }
            />
            <DropdownMenuContent className="w-56" align="start">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Trabalhar na clínica</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {clinics.map((clinic) => (
                  <DropdownMenuItem
                    key={clinic.id}
                    onClick={() => switchClinic(clinic.id)}
                    className={cn(
                      clinic.id === activeClinicId && "font-medium bg-accent"
                    )}
                  >
                    <div className="flex flex-col">
                      <span>{clinic.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {CLINIC_TYPE_LABELS[clinic.type]}
                      </span>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {/* The user's role AT THIS clinic — people with several clinics
              and different roles need this anchor. */}
          <p className="mt-1.5 px-1 text-xs text-sidebar-foreground/85">
            Sua função aqui:{" "}
            <span className="font-medium text-sidebar-primary">
              {isAdminMaster
                ? "Admin Master"
                : activeClinicRoles.length > 0
                  ? activeClinicRoles
                      .map((r) =>
                        activeClinicSupportRoles.includes(r)
                          ? `${ROLE_LABELS[r]} (apoio)`
                          : ROLE_LABELS[r]
                      )
                      .join(", ")
                  : "—"}
            </span>
          </p>
        </div>
      )}

      <nav className="flex-1 space-y-1 px-3">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={linkClass(href)}
            title={minimizada ? label : undefined}
          >
            <Icon className="size-4 shrink-0" />
            {!minimizada && <span className="truncate">{label}</span>}
          </Link>
        ))}
        {/* Chat, avisos, busca, manual e o diário do sistema saíram daqui em
            08/09/2026 e foram para a BARRA DE CIMA: não são caminho entre
            módulos, são coisas que se usa de dentro de qualquer tela. A lateral
            voltou a ser só navegação. */}

        {isAdminMaster && (
          <>
            {minimizada ? (
              <div className="my-2 border-t border-sidebar-border/60" />
            ) : (
              // O CABEÇALHO VIROU BOTÃO (19/09/2026): 11 itens de configuração
              // que o dia a dia não abre deixavam a lateral comprida. Numa tela
              // de administração o grupo abre sozinho — esconder o item em que
              // a pessoa está seria pior que a lista comprida.
              <button
                type="button"
                onClick={() => {
                  const proximo = !adminVisivel;
                  setAdminAberto(proximo);
                  document.cookie = `risarte_admin_aberto=${
                    proximo ? "1" : "0"
                  };path=/;max-age=31536000`;
                }}
                aria-expanded={adminVisivel}
                className="flex w-full items-center justify-between gap-2 rounded-md px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/85 hover:text-sidebar-foreground"
              >
                Administração
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform",
                    !adminVisivel && "-rotate-90"
                  )}
                />
              </button>
            )}
            {adminVisivel &&
              ADMIN_ITEMS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={linkClass(href)}
                  title={minimizada ? label : undefined}
                >
                  <Icon className="size-4 shrink-0" />
                  {!minimizada && <span className="truncate">{label}</span>}
                </Link>
              ))}
          </>
        )}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        {/* O relógio foi para a barra de cima (08/09/2026, decisão do dono). */}
        <Link
          href="/perfil"
          className={cn(
            "mb-2 flex items-center rounded-md hover:bg-sidebar-accent",
            minimizada ? "justify-center p-1.5" : "gap-2.5 px-2 py-1.5"
          )}
          title={minimizada ? `${fullName} — Meu perfil` : "Meu perfil"}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-semibold text-sidebar-primary">
            {initials}
          </span>
          {!minimizada && (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{fullName}</p>
              <p className="truncate text-[11px] text-sidebar-foreground/85">
                {email}
              </p>
            </div>
          )}
        </Link>
        {!minimizada && (
          <p className="mb-2 text-center text-[11px] text-sidebar-foreground/85">
            Versão {APP_VERSION} · migração {LATEST_MIGRATION}
            {/* ⚠️ AQUI HAVIA UM `opacity-80` ANINHADO, e ele era invisível para a
                régua. Ela mede `text-sidebar-foreground/NN`; uma opacidade posta
                por fora MULTIPLICA (0,85 × 0,80 = 0,68) e o resultado não aparece
                em classe nenhuma. Esta linha é secundária pela POSIÇÃO e pela
                palavra "Empresarial" — não precisa de tom mais fraco para isso. */}
            <br />
            Empresarial {EMPRESARIAL_VERSION} · migr. {EMPRESARIAL_MIGRATION}
          </p>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          title="Sair"
          className="w-full justify-center border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className={cn("size-4", !minimizada && "mr-2")} />
          {!minimizada && "Sair"}
        </Button>
      </div>
    </aside>
    </>
  );
}
