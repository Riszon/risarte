// AS REGRAS DA VARREDURA DE TELAS — funções puras, sem rede e sem banco.
//
// Mesma separação da camada 1: aqui mora o que DECIDE (qual rota existe, o que
// a resposta significa, se aquilo é falha ou só observação) e no
// `check-screens.mjs` mora o que FAZ (abrir a página, imprimir). Só assim dá
// para prender a decisão em teste — conferência que ninguém provou que dispara
// passa por cegueira, não por saúde.

/**
 * Caminho do arquivo (relativo a `src/app`) → rota do navegador.
 *
 * Grupos de rota — as pastas entre parênteses, como `(app)` — organizam o
 * código e NÃO aparecem na URL. Tratá-las como pasta normal geraria
 * `/(app)/agenda`, que dá 404 em tudo e faria a varredura acusar o sistema
 * inteiro de quebrado.
 */
export function routeFromFile(relPath) {
  const parts = relPath
    .replace(/\\/g, "/")
    .replace(/(^|\/)page\.tsx$/, "")
    .split("/")
    .filter((p) => p && !(p.startsWith("(") && p.endsWith(")")));
  return "/" + parts.join("/");
}

/** Nomes dos trechos variáveis da rota: `/comercial/[clientId]` → clientId. */
export function routeParams(route) {
  return [...route.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
}

/** Troca o trecho variável por um registro real. */
export function fillRoute(route, id) {
  return route.replace(/\[[^\]]+\]/g, id);
}

/**
 * Que tipo de registro cada rota variável espera.
 *
 * O mapa é por ROTA, não pelo nome do trecho: `[id]` é prontuário em um lugar,
 * adesão do PPR+ em outro e documento clínico em um terceiro. Casar pelo nome
 * abriria a tela do prontuário com o id de uma adesão — 404 com cara de bug.
 */
export const ROUTE_FIXTURES = {
  // A ficha do Risartano é endereçada pelo CÓDIGO (RIS-0007), não pelo id; o
  // acesso sem cadastro é endereçado pelo login.
  "/risartanos/[codigo]": "staffMember",
  "/risartanos/acesso/[userId]": "user",
  "/apresentacao/[clientId]": "client",
  "/avaliacao/[clientId]": "client",
  "/comercial/[clientId]": "client",
  "/planejamento/[clientId]": "client",
  "/prontuarios/[id]": "client",
  "/empresarial/[companyId]": "company",
  "/empresarial/[companyId]/ficha": "company",
  "/empresarial/[companyId]/relatorio": "company",
  "/empresarial/[companyId]/relatorio-beneficios": "company",
  // A fila de ligação de boas-vindas (1006). Sem esta linha a varredura
  // respondia "rota variável sem registro previsto na regra" e **pulava a
  // tela** — cobertura que não existe é pior que cobertura que falha, porque
  // o relatório final continua dizendo "nenhuma tela falhou".
  "/empresarial/[companyId]/boas-vindas": "company",
  "/empresarial/funil/[leadId]": "lead",
  "/empresarial/funil/[leadId]/apresentacao": "lead",
  "/indica-mais-risos/indicacoes/[id]": "indicacao",
  "/indica-mais-risos/embaixadores/[id]": "embaixador",
  "/indica-mais-risos/campanhas/[id]": "campanha",
  "/indica-mais-risos/campanhas/[id]/editar": "campanha",
  "/indica-mais-risos/equipe/apuracao/[id]": "apuracaoMeta",
  "/ppr/adesoes/[id]": "pprMembership",
  "/metas/[id]": "goal",
  "/metas/[id]/editar": "goal",
  "/ppr/adesoes/[id]/contrato": "pprMembership",
  // 0329: a ficha do caso ortodôntico e o termo para imprimir.
  "/ortodontia/casos/[id]": "orthoCase",
  "/ortodontia/casos/[id]/contrato": "orthoCase",
  "/ppr/configuracao/[planId]": "pprPlan",
  // ZS2 (0342): o editor de um modelo de documento para assinatura.
  "/assinaturas/configuracoes/modelos/[id]": "signatureTemplate",
  // ZS4 (0344): o detalhe de um pacote de assinatura.
  "/assinaturas/pacotes/[id]": "signaturePackage",
  "/ppr/cartao/[beneficiaryId]": "pprBeneficiary",
  "/cancelamentos/[id]/termo": "cancellation",
  "/documentos/[codigo]/imprimir": "clinicalDocument",
  "/renegociacoes/[id]/acordo": "renegotiation",
  // OD4: o orçamento impresso é endereçado pela negociação.
  "/orcamentos/[id]": "negotiation",
  // OD6: o prontuário completo é endereçado pelo REGISTRO da geração.
  "/prontuario-completo/[id]": "recordExport",
  // O detalhe do relato é endereçado pelo CÓDIGO (OC-00009), não pelo id.
  "/problemas/[codigo]": "systemReport",
};

/**
 * Texto que denuncia erro numa resposta que veio com status 200.
 *
 * O React consegue engolir a exceção num limite de erro e devolver a página
 * "com sucesso"; olhar só o número da resposta deixaria isso passar. São
 * marcas do próprio Next, em inglês — a interface é toda em pt-BR, então não
 * há como uma tela de verdade conter esse texto por acaso.
 */
export const ERROR_MARKERS = [
  "Application error: a client-side exception",
  "Application error: a server-side exception",
  "Unhandled Runtime Error",
  "__NEXT_ERROR_CODE",
  "Internal Server Error",
];

/**
 * O que a resposta significa.
 *
 * **404 aqui quase nunca é rota faltando.** As telas deste sistema usam
 * `notFound()` como resposta de "você não pode ver isto", e `redirect("/")`
 * como a outra forma da mesma coisa. Quem separa um caso do outro é o papel de
 * quem pediu: para o Admin Master, que enxerga tudo, 404 só pode ser defeito.
 */
/**
 * @param {{ status: number, location?: string | null, body?: string }} resposta
 */
export function classify({ status, location = null, body = "" }) {
  if (status >= 300 && status < 400) {
    const to = String(location ?? "").replace(/^https?:\/\/[^/]+/, "");
    if (to.startsWith("/login")) return { verdict: "login", detail: "" };
    // ⚠️ A EVIDÊNCIA VIAJA JUNTO COM O VEREDITO (achado AP5, 25/09/2026).
    // "bloqueado" cobre DUAS coisas muito diferentes — responder 404 e mandar
    // de volta para a raiz —, e a acusação ao Admin Master dizia "404" nos
    // dois casos. Ela afirmava algo que podia não ter acontecido, e foi assim
    // que eu saí atrás de um defeito no Financeiro que não existia. Régua que
    // conta errado o que viu é pior que régua nenhuma.
    if (to === "" || to === "/") {
      return { verdict: "bloqueado", detail: "mandou de volta para a raiz" };
    }
    return { verdict: "redirecionou", detail: `foi para ${to}` };
  }
  if (status === 404) return { verdict: "bloqueado", detail: "respondeu 404" };
  if (status >= 500) return { verdict: "erro", detail: `resposta ${status}` };
  if (status !== 200) return { verdict: "erro", detail: `resposta ${status}` };

  const marker = ERROR_MARKERS.find((m) => body.includes(m));
  if (marker) {
    return { verdict: "erro", detail: "abriu, mas a tela renderizou erro" };
  }
  return { verdict: "ok", detail: "" };
}

/**
 * As regras de acesso que estão ESCRITAS no CLAUDE.md — decisões do dono, não
 * palpite meu. O que não está aqui a varredura relata como observação, sem
 * julgar: inventar uma matriz de permissão seria transformar suposição em
 * teste, e ela passaria a "provar" o que eu chutei.
 *
 * `role: "*"` vale para todo mundo.
 */
export const PERMISSION_RULES = [
  {
    role: "*",
    route: "/login",
    expect: "bloqueado",
    why: "quem está logado não volta ao login — é a prova de que a sessão da varredura vale",
  },
  {
    role: "receptionist",
    route: "/financeiro/contas-a-pagar",
    expect: "bloqueado",
    why: "pagar fornecedor não é ato de balcão (FIN3)",
  },
  {
    role: "receptionist",
    route: "/compras",
    expect: "bloqueado",
    why: "mesma lógica de contas a pagar (módulo Compras)",
  },
  {
    role: "dentist",
    route: "/financeiro/dre",
    expect: "bloqueado",
    why: "dentista não vê financeiro",
  },
  {
    role: "dentist",
    route: "/ortodontia/mensalidades",
    expect: "bloqueado",
    why: "dentista não vê a mensalidade da ortodontia (ORTO-PLANO §2.6: acao.ortodontia.financeiro)",
  },
  {
    role: "receptionist",
    route: "/ortodontia/configuracao",
    expect: "bloqueado",
    why: "a configuração da ortodontia é do Admin (rede) e do Gerente (unidade)",
  },
  {
    role: "dentist",
    route: "/estoque",
    expect: "bloqueado",
    why: "dentista não vê o Estoque (decisão do dono, 09/10/2026) — quem mexe em material é Coordenador, TSB e ASB",
  },
  {
    role: "unit_manager",
    route: "/financeiro/consolidado",
    expect: "bloqueado",
    why: "consolidado é só da Franqueadora (FIN8.2)",
  },
  {
    role: "unit_manager",
    route: "/financeiro/painel-da-rede",
    expect: "bloqueado",
    why: "painel da rede é só da Franqueadora (FIN8.3)",
  },
  {
    role: "unit_manager",
    route: "/compras/rodadas",
    expect: "bloqueado",
    why: "mostrar a cotação ao franqueado entrega a negociação da rede (C2)",
  },
  {
    role: "unit_manager",
    route: "/financeiro/dre",
    expect: "ok",
    why: "o gerente vê o financeiro da PRÓPRIA unidade",
  },
  // ZS1 (0340) — assinaturas digitais: o menu é da matriz (PLANO-ZS0 §8); a
  // configuração nasce só com o Admin Master.
  {
    role: "receptionist",
    route: "/assinaturas",
    expect: "bloqueado",
    why: "a recepção não está em modulo.assinaturas por padrão (PLANO-ZS0 §8)",
  },
  {
    role: "dentist",
    route: "/assinaturas",
    expect: "bloqueado",
    why: "o dentista não está em modulo.assinaturas por padrão (PLANO-ZS0 §8)",
  },
  {
    role: "unit_manager",
    route: "/assinaturas",
    expect: "ok",
    why: "o gerente envia e acompanha as assinaturas da unidade (PLANO-ZS0 §8)",
  },
  {
    role: "unit_manager",
    route: "/assinaturas/configuracoes",
    expect: "bloqueado",
    why: "configurar as assinaturas nasce só com o Admin Master (acao.assinaturas.configurar sem papel)",
  },
  // ZS3 (0343) — "Minhas assinaturas pendentes" é de qualquer pessoa logada:
  // ser chamado a assinar não depende do módulo no menu.
  {
    role: "receptionist",
    route: "/assinaturas/minhas",
    expect: "ok",
    why: "a recepção pode ser testemunha; a fila dela abre sem o módulo (PLANO-ZS0 §4.2)",
  },
  // ZS4 (0344) — a lista de pacotes segue o módulo (recepção fora por padrão).
  {
    role: "receptionist",
    route: "/assinaturas/pacotes",
    expect: "bloqueado",
    why: "a recepção não está em modulo.assinaturas por padrão (PLANO-ZS0 §8)",
  },
  {
    role: "unit_manager",
    route: "/assinaturas/pacotes",
    expect: "ok",
    why: "o gerente acompanha, reenvia e cancela os pacotes da unidade (PLANO-ZS0 §8)",
  },
  // ZS2 (0342) — os modelos de documento são parte da configuração.
  {
    role: "unit_manager",
    route: "/assinaturas/configuracoes/modelos",
    expect: "bloqueado",
    why: "os modelos de documento são configuração (acao.assinaturas.configurar sem papel)",
  },
  {
    role: "purchaser",
    route: "/compras/rodadas",
    expect: "ok",
    why: "a mesa de negociação é o trabalho do comprador (C2)",
  },
  {
    role: "finance_franchisor",
    route: "/financeiro/dre",
    expect: "ok",
    why: "é o financeiro da rede",
  },
];

/**
 * Ser mandado embora É ser barrado.
 *
 * As guardas deste sistema recusam de três jeitos: `notFound()` (404),
 * `redirect("/")` e **`redirect` para outra tela** — o gerente que pede o
 * consolidado da rede cai na DRE da própria unidade. A primeira versão desta
 * régua só conhecia os dois primeiros, e acusou três telas que estão
 * corretamente protegidas de "abriram para quem não devia". Régua que erra é
 * pior que régua que não existe: ela manda consertar o que está certo.
 */
/**
 * ⚠️ MODO PORTAL — o perfil que NÃO dá para medir (AP6, 27/09/2026).
 *
 * Quem está em modo portal só abre o Início e o Perfil: toda tela o manda de
 * volta para a raiz. A varredura conferia esses perfis e dava dois resultados
 * falsos: FALHA onde a regra escrita manda abrir (gerente, financeiro,
 * comprador) e OK por ausência onde não há regra (recepção, consultor). Os
 * dois mediam a PORTA, não a tela.
 *
 * Espelha `ambientePermitido(…, "sistema")` (src/lib/ambientes.ts): Admin
 * Master nunca se tranca para fora; sem porta registrada, o sistema real
 * nasce FECHADO (0259). `portaDoSistema` = o `allowed` gravado em
 * `user_environments` para "sistema", ou `undefined` quando não há linha.
 *
 * LIMITE DECLARADO: na produção a tranca por unidade (0276) também pode fechar
 * o sistema para alguém com a porta aberta, e ela só responde à própria pessoa
 * ou ao Admin — a varredura não consegue perguntar de fora.
 */
export function emModoPortal({ isAdminMaster, portaDoSistema }) {
  if (isAdminMaster) return false;
  return portaDoSistema !== true;
}

export function isBlocked(verdict) {
  return verdict === "bloqueado" || verdict === "redirecionou";
}

/**
 * Falha, acerto ou observação.
 *
 * Três coisas são falha para qualquer papel: cair no login (a sessão da
 * varredura morreu e o resultado inteiro passa a não valer), a tela quebrar, e
 * o Admin Master ser barrado. O resto só vira falha quando contraria uma regra
 * escrita.
 */
export function judge({ verdict, detail = "", role, isAdminMaster, route }) {
  if (verdict === "login") {
    return {
      level: "falha",
      note: "caiu no login — a sessão da varredura não valeu nesta tela",
    };
  }
  if (verdict === "erro") {
    return { level: "falha", note: detail || "a tela quebrou" };
  }

  const rule = PERMISSION_RULES.find(
    (r) => r.route === route && (r.role === "*" || r.role === role)
  );
  if (rule) {
    const passou =
      rule.expect === "ok" ? verdict === "ok" : isBlocked(verdict);
    if (passou) return { level: "ok", note: "" };
    return {
      level: "falha",
      note:
        rule.expect === "bloqueado"
          ? `devia estar bloqueada (${rule.why}) e abriu`
          : `devia abrir (${rule.why}) e ${detail || "ficou bloqueada"}`,
    };
  }

  // Só o 404 e a volta à raiz acusam o Admin Master. Redirecionamento para
  // outra tela é caminho normal de página (o /ppr que leva ao painel) e vira
  // observação — julgá-lo aqui repetiria o erro da régua de bloqueio.
  if (isAdminMaster && verdict === "bloqueado") {
    return {
      level: "falha",
      // A frase conta O QUE FOI VISTO, não o que se supõe ter sido visto.
      note: `${detail || "ficou bloqueada"} para o Admin Master — é rota quebrada, não permissão`,
    };
  }

  if (verdict === "ok") return { level: "ok", note: "" };
  return { level: "observado", note: detail || verdict };
}
