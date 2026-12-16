import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  AMBIENTES,
  ambientePermitido,
  type Ambiente,
  type PermissoesDeAmbiente,
} from "@/lib/ambientes";
import type { ClinicType, UserRole } from "@/lib/roles";
import {
  matrizPadrao,
  podeComPapeis,
  type MatrizPermissoes,
} from "@/lib/permissions";
import { isTreino } from "@/lib/environment";
import {
  aplicarTranca,
  lerAcessoPorUnidade,
  type UnidadeFechada,
} from "@/lib/acesso-por-unidade";
import { destinoDoAcesso, ipDoPedido, lerEstadoDoAcesso } from "@/lib/acesso";
import { ehFinanceiroDaFranqueadora, unidadesDoEscopoFinanceiro } from "@/lib/finance/escopo";

export const ACTIVE_CLINIC_COOKIE = "risarte_active_clinic";

/**
 * O que abre no MODO PORTAL (sem o sistema real liberado): a tela de Início, o
 * Perfil (onde se troca a própria senha) e o Manual. Nada mais — nem por link
 * direto, nem por endereço digitado à mão.
 */
const PORTAL_PATHS = [
  "/",
  "/perfil",
  "/manual",
  "/conta-desativada",
  // ⚠️ PROBLEMAS ENTROU EM 20/09/2026, por causa da decisão do dono de que
  // relatar não depende do ambiente. Quem está treinando é exatamente quem mais
  // tropeça — e, sem esta linha, a pessoa relatava no treino e não conseguia
  // acompanhar a resposta no sistema real: a tela devolvia para o Início.
  // Achado ao provar a régua de visibilidade com um login que não é Admin.
  "/problemas",
  // ⚠️ OS AVISOS ENTRARAM EM 19/10/2026 (relato OC-00111, decisão do dono): o
  // sino aparece no portal, porque é por ele que chega "Você foi convocado
  // para a certificação" (0303) — e clicar nele levava de volta ao Início.
  "/notificacoes",
];

export function caminhoDoPortal(caminho: string): boolean {
  const limpo = caminho.split("?")[0].replace(/\/+$/, "") || "/";
  if (PORTAL_PATHS.includes(limpo)) return true;
  // O relato em si abre (é o endereço que se manda para alguém); o painel de
  // indicadores, não — ele é de gestão e tem guarda própria.
  if (/^\/problemas\/OC-[0-9]+$/i.test(limpo)) return true;
  // ⚠️ DOC4a (5004, G1 do dono, 16/12/2026): ler os POPs e orientações faz
  // parte da chegada de quem é novo — e quem é novo está no portal. Só a
  // leitura: escrever e aprovar ficam no sistema real.
  return /^\/documentos\/leitura(\/DOC-[0-9]{6})?$/.test(limpo);
}

export type Clinic = {
  id: string;
  name: string;
  type: ClinicType;
  is_active: boolean;
};

export type SessionContext = {
  userId: string;
  email: string;
  fullName: string;
  isAdminMaster: boolean;
  /** O Admin Principal (titular, `profiles.is_owner`, 0262). No odontograma é
   * o único Admin que faz os atos clínicos (decisão D6). Opcional para os
   * testes que montam uma sessão à mão; ausente = não é o titular. */
  isOwner?: boolean;
  /** Clinics the user can work in (all clinics for Admin Master) */
  clinics: Clinic[];
  /** Roles per clinic id */
  rolesByClinic: Record<string, UserRole[]>;
  activeClinic: Clinic | null;
  /** True when the active clinic came from an explicit choice (cookie), not a
   * fallback default — drives the "choose your unit" welcome screen (H1.7). */
  activeClinicExplicit: boolean;
  /**
   * A matriz de permissões vigente (0246): para cada capacidade, os papéis que
   * a têm. Carregada UMA vez por requisição, junto com a sessão — sem isso,
   * cada função de acesso faria a sua própria ida ao banco e a tela ficaria
   * lenta. Cai no padrão do código se a tabela ainda não existir (banco sem a
   * migração 0246), para o sistema nunca ficar sem permissão nenhuma.
   */
  permissoes: MatrizPermissoes;
  /**
   * Os AMBIENTES liberados para esta pessoa (0259): o sistema real, o treino e
   * o Academy. `sistema: false` = modo portal — ela entra, vê a tela de Início
   * com os atalhos e nada mais.
   */
  ambientes: Record<Ambiente, boolean>;
  /**
   * As unidades onde a pessoa TEM função mas o sistema real ainda está
   * fechado, e por quê (0276). Elas NÃO aparecem em `clinics` — ficam aqui
   * para o Início poder explicar em vez de simplesmente sumir com elas.
   */
  unidadesFechadas: UnidadeFechada[];
  /** A tranca por unidade não pôde ser conferida: tudo ficou fechado (AP11). */
  acessoNaoConferido: boolean;
  /**
   * O acesso em curso (0287): quantos minutos sem uso até desconectar (o
   * tempo da função desta pessoa) e a data em que o acesso começou. A tela usa
   * para avisar antes de cair. Nulo = o banco não respondeu (sem a 0287): não
   * há desconexão por inatividade nesta requisição.
   */
  acesso: { limiteMin: number; dia: string } | null;
  /**
   * 0414 (funções de apoio): as funções de APOIO valendo agora — o Início e o
   * menu dizem "Você está cobrindo…". `endsAt` nulo = acúmulo fixo.
   */
  coberturas?: { clinicId: string; clinicName: string; role: UserRole; endsAt: string | null }[];
};

type RoleRow = {
  role: UserRole;
  /** 0413/0414: principal ou apoio, e o fim da função de apoio. */
  assignment_kind?: string | null;
  ends_at?: string | null;
  clinics: Clinic | null;
};

/**
 * Loads the logged-in user, their clinics/roles and the active clinic
 * (chosen via cookie). Redirects to /login when not authenticated.
 *
 * Wrapped in React `cache()` so it runs only ONCE per server request even when
 * several components ask for it (o layout + a página + componentes filhos) —
 * antes cada chamada refazia getUser() + as queries de perfil/funções, somando
 * idas ao Supabase e deixando cada tela (e o login) lentos.
 */
export const getSessionContext = cache(async function getSessionContext(): Promise<SessionContext> {
  const supabase = await createClient();

  // ⚠️ `getClaims()` confere o token LOCALMENTE (ver o comentário longo em
  // `src/proxy.ts`). `getUser()` ia à rede a cada requisição, e como o porteiro
  // já perguntava antes, eram duas viagens antes de qualquer tela aparecer.
  const { data: claims } = await supabase.auth.getClaims();
  const user = claims?.claims;

  if (!user?.sub) {
    redirect("/login");
  }
  const userId = user.sub;
  const cabecalhos = await headers();

  const [
    { data: profile },
    { data: roleRows },
    { data: permRows, error: permErro },
    { data: allClinics },
    { data: envRows, error: envErro },
    respostaDoAcesso,
    respostaDoRegistro,
  ] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, is_admin_master, is_active, is_owner")
        .eq("id", userId)
        .single(),
      supabase
        .from("user_clinic_roles")
        .select("role, assignment_kind, ends_at, clinics ( id, name, type, is_active )")
        .eq("user_id", userId)
        .returns<RoleRow[]>(),
      supabase
        .from("permission_matrix")
        .select("capability, role")
        .eq("allowed", true)
        .returns<{ capability: string; role: UserRole }[]>(),
      // As clínicas ENTRAM NO MESMO LOTE, mesmo que só o Admin Master use a
      // lista completa. Antes esta consulta esperava as três de cima
      // terminarem, só para descobrir se ele era admin — uma ida ao banco em
      // fila, paga por ele em toda tela. Para os demais a RLS já devolve só as
      // clínicas deles, então o custo é uma consulta paralela, não um atraso.
      supabase
        .from("clinics")
        .select("id, name, type, is_active")
        .order("type")
        .order("name")
        .returns<Clinic[]>(),
      // 0259: os ambientes liberados. Entra no MESMO lote das outras — é uma
      // consulta paralela numa tabela minúscula, não um atraso a mais.
      supabase
        .from("user_environments")
        .select("environment, allowed")
        .eq("user_id", userId)
        .returns<{ environment: Ambiente; allowed: boolean }[]>(),
      // 0276: a tranca por unidade e função. No TREINO ela não existe — o
      // treino é justamente onde a pessoa pratica antes de ser liberada.
      isTreino()
        ? Promise.resolve(null)
        : supabase.rpc("system_access_by_clinic", { p_user_id: userId }),
      // 0287: O ACESSO AINDA VALE? Inatividade e virada do dia, decididas pelo
      // banco. Entra no MESMO lote — é uma consulta paralela, não uma ida a
      // mais (CLAUDE.md §0d). Se o acesso ainda não tinha registro (quem já
      // estava logado quando isto entrou no ar), a própria função cria.
      supabase.rpc("access_session_check", {
        p_user_agent: cabecalhos.get("user-agent"),
        p_ip: ipDoPedido(cabecalhos),
      }),
    ]);

  // Sem a tabela (banco ainda sem a 0246) ou sem linha nenhuma, vale o padrão
  // escrito no código. É de propósito: um sistema que perde todas as permissões
  // porque uma consulta falhou é pior que um que mantém o comportamento antigo.
  const permissoes: MatrizPermissoes =
    permErro || !permRows || permRows.length === 0
      ? matrizPadrao()
      : permRows.reduce<MatrizPermissoes>((acc, r) => {
          (acc[r.capability] ??= []).push(r.role);
          return acc;
        }, {});

  // ⚠️ USUÁRIO DESATIVADO NÃO ENTRA — e agora quem decide isto é o BANCO.
  //
  // Até 08/09/2026 `is_active` era buscado e nunca conferido: o corte dependia
  // do banimento no Supabase, que só era notado porque o sistema perguntava ao
  // servidor de autenticação a cada clique. Com a conferência local do token,
  // um token já emitido continuaria valendo até vencer — então a regra passa a
  // ser aplicada aqui, onde é lida do banco a cada requisição.
  //
  // Resultado: desativar alguém corta no clique seguinte, como antes; e o
  // sistema deixou de depender do relógio do token para uma decisão de acesso.
  if (profile && profile.is_active === false) {
    redirect("/conta-desativada");
  }

  // ⚠️ O ACESSO VENCEU (0287): parado além do tempo da função, ou é de outro
  // dia. Quem decide é o banco; aqui só se obedece — e se manda para a rota
  // que ENCERRA de verdade (apaga a sessão), porque daqui não dá para apagar
  // cookie.
  //
  // Sem resposta legível (banco ainda sem a 0287, falha de rede) NÃO se
  // tranca ninguém: `lerEstadoDoAcesso` devolve nulo e o sistema segue como
  // era. O log diz isso, em vez de fingir que conferiu.
  const acessoLido = lerEstadoDoAcesso(respostaDoRegistro);
  if (!acessoLido && respostaDoRegistro?.error) {
    console.error(
      "acesso (0287): não foi possível conferir a inatividade —",
      respostaDoRegistro.error.message
    );
  }
  const encerrar = destinoDoAcesso(acessoLido);
  if (encerrar) {
    redirect(encerrar);
  }

  const isAdminMaster = profile?.is_admin_master ?? false;

  // ⚠️ BANCO AINDA SEM A 0259: o código viaja sozinho, a migração não (CLAUDE.md
  // §0b). Nessa janela a consulta falha — e a resposta certa é **manter todo
  // mundo com o sistema**, nunca trancar a equipe para fora por causa de uma
  // tabela que ainda não existe.
  const registradas: PermissoesDeAmbiente = {};
  if (!envErro) {
    for (const row of envRows ?? []) registradas[row.environment] = row.allowed;
  }
  let ambientes = Object.fromEntries(
    AMBIENTES.map((a) => [
      a,
      envErro ? true : ambientePermitido(registradas, a, isAdminMaster),
    ])
  ) as Record<Ambiente, boolean>;

  const rolesByClinic: Record<string, UserRole[]> = {};
  const memberClinics = new Map<string, Clinic>();
  const coberturasLidas: NonNullable<SessionContext["coberturas"]> = [];
  for (const row of roleRows ?? []) {
    if (!row.clinics) continue;
    memberClinics.set(row.clinics.id, row.clinics);
    (rolesByClinic[row.clinics.id] ??= []).push(row.role);
    if (row.assignment_kind === "apoio") {
      coberturasLidas.push({
        clinicId: row.clinics.id,
        clinicName: row.clinics.name,
        role: row.role,
        endsAt: row.ends_at ?? null,
      });
    }
  }

  // ⚠️ A TRANCA POR UNIDADE E FUNÇÃO (0276). Unidade fechada SAI da sessão —
  // da lista de unidades E dos papéis. Tirar só da lista deixaria o papel de
  // lá valendo no menu (`pode()` sem unidade soma os papéis de todas).
  //
  // Admin Master não passa por aqui (nunca se tranca para fora — 0259); porta
  // fechada na ficha já é o modo portal, sem unidade nenhuma para conferir.
  let unidadesFechadas: SessionContext["unidadesFechadas"] = [];
  let acessoNaoConferido = false;
  if (!isAdminMaster && respostaDoAcesso && ambientes.sistema) {
    const leitura = lerAcessoPorUnidade(respostaDoAcesso);
    if (leitura.tipo === "sem_funcao") {
      // Banco ainda sem a 0276: vale a porta de antes, e o log diz isso em
      // vez de fingir que conferiu.
      console.error("tranca por unidade: banco sem a 0276, valendo só a porta da 0259");
    }
    if (leitura.tipo === "erro") {
      acessoNaoConferido = true;
      console.error("tranca por unidade: não foi possível conferir —", leitura.mensagem);
    }
    const { liberadas, fechadas } = aplicarTranca([...memberClinics.keys()], leitura);
    unidadesFechadas = fechadas;
    for (const id of [...memberClinics.keys()]) {
      if (liberadas.has(id)) {
        // 0413: unidade aberta por uma função, com outra ainda fechada — a
        // fechada sai da sessão (o banco já a esconde; isto é a 2ª rede).
        const fechadasAqui = fechadas.filter((f) => f.clinicId === id).map((f) => f.role);
        if (fechadasAqui.length > 0 && rolesByClinic[id]) {
          rolesByClinic[id] = rolesByClinic[id].filter((r) => !fechadasAqui.includes(r));
        }
        continue;
      }
      memberClinics.delete(id);
      delete rolesByClinic[id];
    }
    // Tinha unidade e nenhuma abriu: é o modo portal (só o Início).
    if (liberadas.size === 0 && (fechadas.length > 0 || acessoNaoConferido)) {
      ambientes = { ...ambientes, sistema: false };
    }
  }

  // MODO PORTAL: sem o sistema real liberado, só a tela de Início e o Perfil
  // abrem. A barreira é aqui, no lugar por onde TODA tela passa — e não em cada
  // página, que é como uma delas ficaria de fora.
  //
  // O caminho vem do porteiro (`src/proxy.ts`), que é quem enxerga o endereço.
  // Sem o cabeçalho não dá para saber onde a pessoa está: o sistema segue (as
  // telas têm as próprias guardas e a RLS), mas grita no log em vez de fingir
  // que mediu.
  if (!ambientes.sistema) {
    const caminho = cabecalhos.get("x-risarte-path");
    if (!caminho) {
      console.error(
        "modo portal sem x-risarte-path: o porteiro não informou o caminho"
      );
    } else if (!caminhoDoPortal(caminho)) {
      redirect("/");
    }
  }

  // OC-00120: o Financeiro da Franqueadora trabalha no financeiro das unidades
  // do ESCOPO dele — elas entram no seletor, sem função nelas (ver
  // `src/lib/finance/escopo.ts`). Uma consulta a mais, só para quem tem a função.
  if (!isAdminMaster && ambientes.sistema && ehFinanceiroDaFranqueadora(rolesByClinic)) {
    const { data: escopo } = await supabase.rpc("user_full_access_clinic_ids");
    const ids = ((escopo as { clinic_id?: string }[] | string[] | null) ?? [])
      .map((x) => (typeof x === "string" ? x : (x.clinic_id ?? "")))
      .filter(Boolean);
    for (const c of unidadesDoEscopoFinanceiro(allClinics ?? [], ids, memberClinics.keys())) {
      memberClinics.set(c.id, c);
    }
  }

  let clinics: Clinic[];
  if (isAdminMaster) {
    clinics = allClinics ?? [];
  } else {
    clinics = [...memberClinics.values()].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }

  const cookieStore = await cookies();
  const requestedClinicId = cookieStore.get(ACTIVE_CLINIC_COOKIE)?.value;
  const chosen = clinics.find((c) => c.id === requestedClinicId) ?? null;
  // Franqueadora users enter the franchisor environment directly (owner rule);
  // otherwise fall back to the first clinic (the welcome screen handles the
  // "choose your unit" case for regular multi-unit users — H1.7).
  const franchisor = clinics.find((c) => c.type === "franchisor") ?? null;
  const activeClinic = chosen ?? franchisor ?? clinics[0] ?? null;

  return {
    userId,
    // O e-mail vem do próprio token (`email`), assinado pelo Supabase — é o
    // mesmo valor que `getUser()` devolvia, sem a ida à rede.
    email: user.email ?? "",
    fullName: profile?.full_name || (user.email ?? ""),
    isAdminMaster,
    isOwner: isAdminMaster && profile?.is_owner === true,
    clinics,
    rolesByClinic,
    activeClinic,
    activeClinicExplicit: chosen !== null,
    permissoes,
    ambientes,
    unidadesFechadas,
    acessoNaoConferido,
    // Só as funções de apoio das unidades que ficaram abertas na sessão.
    coberturas: coberturasLidas.filter(
      (c) => memberClinics.has(c.clinicId) && (rolesByClinic[c.clinicId] ?? []).includes(c.role)
    ),
    acesso:
      acessoLido && acessoLido.limiteMin != null && acessoLido.dia
        ? { limiteMin: acessoLido.limiteMin, dia: acessoLido.dia }
        : null,
  };
});

/**
 * Esta pessoa pode isto?
 *
 * O Admin Master responde SIM sempre, sem consultar a matriz: ele é quem edita
 * a matriz, e poder tirar o próprio acesso criaria a porta trancada com a chave
 * dentro.
 *
 * `clinicId` restringe a pergunta a uma unidade. Sem ele, vale ter o papel em
 * QUALQUER unidade — que é como o menu sempre funcionou para módulos como o
 * Comercial, onde o consultor vive na Franqueadora com escopo sobre as demais.
 */
export function pode(
  session: SessionContext,
  capacidade: string,
  clinicId?: string | null
): boolean {
  if (session.isAdminMaster) return true;
  const papeis = clinicId
    ? (session.rolesByClinic[clinicId] ?? [])
    : Object.values(session.rolesByClinic).flat();
  return podeComPapeis(session.permissoes, capacidade, papeis);
}

/**
 * Como `pode(…, unidade)`, mas a equipe da REDE que mora na Franqueadora vale
 * em qualquer unidade — o que o banco já faz em `can_manage_stock`,
 * `_charge_can`, `can_receive_payment` e `ortho_can_settle`. A matriz é
 * conferida pelas funções que a pessoa TEM na Franqueadora, nunca pelas da
 * unidade (onde ela não tem nenhuma).
 *
 * AP178 (18/11/2026): `pode(session, capacidade, unidade)` olha só a função
 * NA unidade, e barrava o Financeiro da Franqueadora numa ação que o banco
 * permitia. `funcoesDaRede` diz quais funções da Franqueadora o banco aceita
 * naquela ação (padrão: o Financeiro da Franqueadora).
 */
export function podeNaUnidadeOuNaRede(
  session: SessionContext,
  capacidade: string,
  clinicId: string | null | undefined,
  funcoesDaRede: UserRole[] = ["finance_franchisor"]
): boolean {
  if (pode(session, capacidade, clinicId)) return true;
  if (!clinicId) return false;
  const daRede = session.clinics
    .filter((c) => c.type === "franchisor")
    .flatMap((c) => session.rolesByClinic[c.id] ?? [])
    .filter((r) => funcoesDaRede.includes(r));
  return daRede.length > 0 && podeComPapeis(session.permissoes, capacidade, daRede);
}

/** Guard for Admin Master-only pages and server actions. */
export async function requireAdminMaster(): Promise<SessionContext> {
  const session = await getSessionContext();
  if (!session.isAdminMaster) {
    redirect("/");
  }
  return session;
}

export function hasRoleInClinic(
  session: SessionContext,
  clinicId: string | null | undefined,
  roles: UserRole[]
): boolean {
  if (session.isAdminMaster) return true;
  if (!clinicId) return false;
  const clinicRoles = session.rolesByClinic[clinicId] ?? [];
  return roles.some((role) => clinicRoles.includes(role));
}

/**
 * Clinic ids the user has broad access to: direct roles + the franchisor
 * unit scope (Todas/específicas). Mirrors the DB helper used by RLS.
 */
export async function fullAccessClinicIds(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("user_full_access_clinic_ids");
  return ((data as { clinic_id?: string }[] | string[] | null) ?? [])
    .map((x) => (typeof x === "string" ? x : (x.clinic_id ?? "")))
    .filter(Boolean);
}

// Papéis que já dão visão ampla de clientes — se o usuário tiver algum deles
// (além de SDR), NÃO restringimos a visão dele à dos "clientes tocados" (H3.7).
const BROAD_CLIENT_ROLES: UserRole[] = [
  "receptionist",
  "clinical_coordinator",
  "unit_manager",
  "dentist",
  "planner_dentist",
  "commercial_consultant",
  "commercial_assistant",
  "franchisor_staff",
  "franchisee",
];

/**
 * H3.7: o usuário é uma SDR "pura" — tem o papel de SDR e nenhum outro que já
 * dê visão ampla de clientes. Só nesse caso a visão de Prontuários/Jornada/
 * ficha é limitada aos clientes que ela mesma tocou.
 */
export function isSdrRestricted(session: SessionContext): boolean {
  if (session.isAdminMaster) return false;
  const allRoles = Object.values(session.rolesByClinic).flat();
  const isSdr = allRoles.includes("sdr");
  if (!isSdr) return false;
  return !allRoles.some((r) => BROAD_CLIENT_ROLES.includes(r));
}

// Papéis que dão visão ampla de clientes na unidade — se o dentista também tiver
// algum, ele NÃO é restrito aos "seus pacientes".
const DENTIST_BROAD_ROLES: UserRole[] = [
  "receptionist",
  "clinical_coordinator",
  "unit_manager",
  "planner_dentist",
  "commercial_consultant",
  "commercial_assistant",
  "franchisor_staff",
  "franchisee",
];

/**
 * H4.6 B2: o usuário é um Dentista (executor) "puro" — tem o papel de dentista e
 * nenhum outro que dê visão ampla de clientes. Nesse caso o prontuário fica
 * limitado aos pacientes que ele atende (a RLS já impõe isso via agendamento;
 * aqui é só para a mensagem amigável de acesso restrito).
 */
export function isDentistRestricted(session: SessionContext): boolean {
  if (session.isAdminMaster) return false;
  const allRoles = Object.values(session.rolesByClinic).flat();
  if (!allRoles.includes("dentist")) return false;
  return !allRoles.some((r) => DENTIST_BROAD_ROLES.includes(r));
}

/**
 * H3.7: ids dos clientes que a SDR pode ver (cadastrou/editou/agendou/
 * transferiu). Vazio = a SDR não tocou em ninguém ainda.
 */
export async function sdrAccessibleClientIds(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("sdr_accessible_client_ids");
  return ((data as { sdr_accessible_client_ids?: string }[] | string[] | null) ??
    [])
    .map((x) =>
      typeof x === "string" ? x : (x.sdr_accessible_client_ids ?? "")
    )
    .filter(Boolean);
}

/**
 * Like hasRoleInClinic, but franchisor-based roles (Consultor Comercial,
 * Planner etc.) reach the unit through their unit scope — their role row
 * lives at the FRANCHISOR clinic, never at the client's unit.
 */
export async function hasRoleWithScopeForClinic(
  session: SessionContext,
  clinicId: string | null | undefined,
  roles: UserRole[]
): Promise<boolean> {
  if (hasRoleInClinic(session, clinicId, roles)) return true;
  if (!clinicId) return false;
  const holdsAtFranchisor = session.clinics.some(
    (c) =>
      c.type === "franchisor" &&
      (session.rolesByClinic[c.id] ?? []).some((r) => roles.includes(r))
  );
  if (!holdsAtFranchisor) return false;
  return (await fullAccessClinicIds()).includes(clinicId);
}
