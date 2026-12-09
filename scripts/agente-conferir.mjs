// CONFERÊNCIA DO ACESSO DO AGENTE — só leitura (migração 0443).
//
//   npm run agente:conferir
//
// Para cada banco configurado (RISZON_PRODUCAO_* / RISZON_TREINO_*), confere:
//   1. a chave do agente chega e é aceita (quem sou, escopos);
//   2. o que ela LÊ: backlog e relatos, pelas portas (só contagens);
//   3. o que ela NÃO LÊ: as tabelas, direto. Clientes, backlog, relatos,
//      perfis e as próprias chaves têm de voltar recusadas ou vazias;
//   4. escopo: chave sem 'backlog' (a do treino) tem de ser recusada no
//      backlog;
//   5. a porta de SQL (`agente_treino_sql`): não pode existir na produção;
//      no treino, recusa sem o escopo `treino_sql` e, com ele, roda um ensaio
//      que é desfeito (a tabela de prova não fica).
// Não muda nada de negócio. Cada chamada aceita deixa uma linha no registro
// de chamadas (`agent_calls`), que é o rastro do próprio acesso.
//
// Imprime só códigos, contagens e escopos — nunca texto de relato (LGPD).
// Régua do CLAUDE.md §0d: o que não deu para medir é dito como NÃO MEDI,
// nunca como "passou".
import { BANCOS, bancosConfigurados, clienteDoAgente, garantirProxy } from "./agente-conexao.mjs";

garantirProxy();

let falhas = 0;
let naoMedidos = 0;
const ok = (m) => console.log(`  ✔ ${m}`);
const ruim = (m) => {
  falhas++;
  console.log(`  ✘ ${m}`);
};
const naoMedi = (m) => {
  naoMedidos++;
  console.log(`  ⚠️ NÃO MEDI: ${m}`);
};

const bancos = bancosConfigurados();
if (bancos.length === 0) {
  console.error(
    "\n✘ Nenhum banco configurado: faltam RISZON_PRODUCAO_CHAVE_PUBLICA e RISZON_TREINO_CHAVE_PUBLICA.\n" +
      "  Passo a passo em docs/backlog/ACESSO-DA-NUVEM.md.\n"
  );
  process.exit(1);
}

// Tabelas que a chave do agente NUNCA pode ler direto.
const FECHADAS = ["clients", "profiles", "backlog_items", "system_reports", "system_report_messages", "agent_keys", "agent_calls", "payment_installments", "financial_entries"];

for (const banco of Object.keys(BANCOS)) {
  console.log(`\n== ${BANCOS[banco].rotulo}`);
  if (!bancos.includes(banco)) {
    naoMedi(`sem ${BANCOS[banco].prefixo}_CHAVE_PUBLICA neste ambiente`);
    continue;
  }
  const c = clienteDoAgente(banco);
  console.log(`  (chave do agente por ${c.origemDaChave})`);

  // 1. Quem sou.
  let eu;
  try {
    eu = await c.rpc("agente_quem_sou");
    ok(`chave aceita: "${eu.nome}", escopos ${eu.escopos.join(", ")}`);
  } catch (e) {
    ruim(e.message);
    continue;
  }
  const tem = (s) => eu.escopos.includes(s);

  // 2. O que ela lê, pelas portas.
  let totalBacklog = null;
  if (tem("backlog")) {
    try {
      const itens = await c.rpc("agente_backlog_listar", { p_todos: true });
      totalBacklog = itens.length;
      if (itens.length === 0) naoMedi("o backlog voltou com zero itens (esperado: vários desde a 0366)");
      else ok(`backlog: ${itens.length} itens (${itens.filter((i) => !["resolvido", "descartado"].includes(i.status)).length} abertos)`);
    } catch (e) {
      ruim(e.message);
    }
  }
  let totalRelatos = null;
  if (tem("relatos")) {
    try {
      const rel = await c.rpc("agente_relatos_listar", {
        p_situacoes: ["aberto", "em_analise", "resolvido", "nao_e_defeito"],
        p_limite: 500,
      });
      totalRelatos = rel.length;
      ok(`relatos: ${rel.length} (os 500 mais novos, no máximo)`);
      // Nada pessoal na lista: sem nome, e-mail, navegador nem id de pessoa.
      const vazou = rel.some((r) => "reporter_id" in r || "user_agent" in r || "email" in r || "reporter_name" in r);
      if (vazou) ruim("a lista de relatos trouxe campo de pessoa (reporter_id/user_agent/email)");
      else if (rel.length) ok("a lista de relatos não traz nome, e-mail, navegador nem id de quem relatou");
    } catch (e) {
      ruim(e.message);
    }
  }

  // 3. O que ela não lê: as tabelas, direto.
  for (const t of FECHADAS) {
    const { count, error, status } = await c.contarTabela(t);
    // 404 = a tabela não foi achada: isso não prova trava nenhuma.
    if (status === 404 || error?.code === "PGRST205" || error?.code === "42P01") naoMedi(`${t}: tabela não encontrada neste banco`);
    else if (error && (status === 401 || status === 403 || error.code === "42501")) ok(`${t}: recusada (HTTP ${status})`);
    else if (error) naoMedi(`${t}: erro que não é recusa de permissão (HTTP ${status} ${error.code ?? ""} ${error.message ?? ""})`);
    else if (count === 0) ok(`${t}: 0 linhas visíveis`);
    else if (count == null) naoMedi(`${t}: o banco não devolveu contagem nem erro`);
    else ruim(`${t}: ${count} linhas visíveis pela chave pública — VAZAMENTO`);
  }
  // O "0 linhas" só prova algo se a porta enxergou que há dados.
  if (totalBacklog === 0 || (tem("backlog") && totalBacklog === null)) {
    naoMedi("sem itens pela porta, o '0 linhas' de backlog_items não prova a trava");
  }
  if (tem("relatos") && !totalRelatos) {
    naoMedi("sem relatos pela porta, o '0 linhas' de system_reports não prova a trava");
  }

  // 3b. A porta de SQL (supabase/so-no-treino): só pode existir no TREINO.
  if (banco === "producao") {
    try {
      await c.rpc("agente_treino_sql", { p_consulta: "select 1 as um" });
      ruim("a porta de SQL do treino EXISTE e RESPONDEU na PRODUÇÃO — desligar o crachá e avisar o dono");
    } catch (e) {
      if (e.pg === "PGRST202") ok("a porta de SQL do treino não existe na produção");
      else if (e.codigo === "NOT_ALLOWED" || e.codigo === "SO_NO_TREINO") ruim("a porta de SQL do treino EXISTE na produção (recusou, mas não devia estar lá)");
      else naoMedi(`se a porta de SQL existe na produção: ${e.message}`);
    }
  } else if (tem("treino_sql")) {
    try {
      const r = await c.rpc("agente_treino_sql", {
        p_sql: "create table public.zz_conferencia_do_agente (a int)",
        p_consulta: "select (select m.is_mirror from public.mirror_state m where m.id) as treino, to_regclass('public.zz_conferencia_do_agente') is not null as criou",
        p_rotulo: "agente:conferir",
      });
      if (!r.ok) ruim(`a porta de SQL devolveu erro: ${r.erro?.mensagem}`);
      else if (r.linhas?.[0]?.treino !== true) ruim("a porta de SQL respondeu num banco que NÃO se diz treino");
      else if (!r.linhas[0].criou || !r.desfeito) naoMedi("o ensaio da porta de SQL não criou a tabela de prova ou não disse que desfez");
      else {
        const d = await c.rpc("agente_treino_sql", {
          p_consulta: "select to_regclass('public.zz_conferencia_do_agente') is null as sumiu",
          p_rotulo: "agente:conferir",
        });
        if (d.ok && d.linhas?.[0]?.sumiu === true) ok("porta de SQL do treino: roda, e o ensaio foi desfeito (a tabela de prova sumiu)");
        else ruim("porta de SQL do treino: o ensaio NÃO foi desfeito (a tabela zz_conferencia_do_agente ficou)");
      }
    } catch (e) {
      ruim(e.message);
    }
  } else {
    try {
      await c.rpc("agente_treino_sql", { p_consulta: "select 1 as um" });
      ruim("a porta de SQL do treino respondeu a um crachá SEM o escopo treino_sql");
    } catch (e) {
      if (e.codigo === "NOT_ALLOWED") ok("porta de SQL do treino: existe e recusou (o crachá não tem o escopo treino_sql)");
      else if (e.pg === "PGRST202") ok("porta de SQL do treino: não instalada neste banco");
      else naoMedi(`a porta de SQL do treino: ${e.message}`);
    }
  }

  // 4. Escopo: sem 'backlog', a porta do backlog tem de recusar.
  if (!tem("backlog")) {
    try {
      await c.rpc("agente_backlog_listar", {});
      ruim("a chave sem o escopo 'backlog' leu o backlog");
    } catch (e) {
      if (e.codigo === "NOT_ALLOWED") ok("sem o escopo 'backlog', o backlog recusou (NOT_ALLOWED)");
      else ruim(e.message);
    }
  } else {
    naoMedi("a recusa por escopo: esta chave tem todos os escopos que a conferência saberia testar aqui");
  }
}

// A recusa SEM chave não se mede na nuvem: o proxy põe a chave em toda
// chamada ao host. Ela foi provada no ensaio da 0443 (papel anon sem cabeçalho).
console.log(
  "\n(A recusa de quem chama SEM a chave não dá para medir por aqui quando a chave vem do proxy;\n" +
    " foi provada no ensaio da migração, e se mede no PC com as variáveis de ambiente.)"
);

console.log(
  `\n${falhas ? `✘ ${falhas} falha(s)` : "✔ Nenhuma falha"}${naoMedidos ? ` · ⚠️ ${naoMedidos} ponto(s) não medido(s)` : ""}\n`
);
process.exit(falhas ? 1 : 0);
