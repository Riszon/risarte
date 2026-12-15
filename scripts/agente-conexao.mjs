// A CONEXÃO DO AGENTE — o acesso restrito das sessões na nuvem (migração 0443).
//
// A sessão do Claude na nuvem não tem o `.env.local` do PC e NUNCA recebe a
// chave de serviço. Ela fala com o banco como qualquer visitante (a chave
// PÚBLICA, papel `anon`), mais o cabeçalho `x-riszon-agente-key` com a chave do
// agente. Com essa chave, o banco abre só as funções `agente_*` (backlog e
// relatos); tabela nenhuma.
//
// DE ONDE VEM A CHAVE DO AGENTE, em ordem:
//   1. Na nuvem: do "network secret" do ambiente. O proxy da sessão acrescenta
//      o cabeçalho sozinho em toda chamada ao host do Supabase; a chave nunca
//      entra na máquina e este script não a vê.
//   2. Fora da nuvem (ou se o dono preferir): da variável de ambiente
//      RISZON_PRODUCAO_CHAVE_AGENTE / RISZON_TREINO_CHAVE_AGENTE.
//
// A chave PÚBLICA (a mesma que o navegador de todo visitante do riSZon recebe)
// vem de RISZON_PRODUCAO_CHAVE_PUBLICA / RISZON_TREINO_CHAVE_PUBLICA.
import { spawnSync } from "node:child_process";
// ⚠️ SEM DEPENDÊNCIA de propósito: na nuvem o `npm ci` falha (o pacote xlsx
// vem de um site que a rede da sessão bloqueia), e o acesso do agente tem de
// funcionar sem instalar nada. Por isso a API é chamada com o `fetch` do Node.

export const CABECALHO = "x-riszon-agente-key";

export const BANCOS = {
  producao: { ref: "hvhbijctanrrkxhemlza", rotulo: "PRODUÇÃO", prefixo: "RISZON_PRODUCAO" },
  treino: { ref: "bsnptybalszjjbhxeejo", rotulo: "TREINO", prefixo: "RISZON_TREINO" },
};

/**
 * O Node só passa pelo proxy da nuvem com NODE_USE_ENV_PROXY=1 (sem ele, a
 * chamada sai direto e nem acha o endereço). Se há proxy e a variável falta,
 * roda o mesmo comando de novo com ela — vale igual no Windows.
 */
export function garantirProxy() {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  if (!proxy || process.env.NODE_USE_ENV_PROXY === "1") return;
  const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(r.status ?? 1);
}

/** Quais bancos têm a chave pública configurada neste ambiente. */
export function bancosConfigurados() {
  return Object.keys(BANCOS).filter((b) => process.env[`${BANCOS[b].prefixo}_CHAVE_PUBLICA`]);
}

/**
 * Cliente do agente para um banco. Devolve null se a chave pública do banco
 * não está configurada (quem chama decide se isso é erro).
 */
export function clienteDoAgente(banco) {
  const cfg = BANCOS[banco];
  if (!cfg) throw new Error(`banco "${banco}" não existe — use producao ou treino`);
  const publica = process.env[`${cfg.prefixo}_CHAVE_PUBLICA`];
  if (!publica) return null;
  const doAgente = process.env[`${cfg.prefixo}_CHAVE_AGENTE`];
  const chave = publica.trim();
  const base = {
    apikey: chave,
    // A chave pública antiga é um JWT e vai também no Authorization; a nova
    // (sb_publishable_…) não é JWT e vai só no apikey.
    ...(chave.startsWith("eyJ") ? { Authorization: `Bearer ${chave}` } : {}),
    ...(doAgente ? { [CABECALHO]: doAgente.trim() } : {}),
  };
  // RISZON_*_URL só existe para ensaio local (um servidor que imita a API);
  // no uso normal o endereço é o do projeto, fixo.
  const url = process.env[`${cfg.prefixo}_URL`] || `https://${cfg.ref}.supabase.co`;
  return {
    banco,
    rotulo: cfg.rotulo,
    // De onde veio a chave do agente — o diagnóstico depende disso.
    origemDaChave: doAgente ? "variável de ambiente" : "network secret (proxy)",
    async rpc(nome, params = {}) {
      let resp;
      try {
        resp = await fetch(`${url}/rest/v1/rpc/${nome}`, {
          method: "POST",
          headers: { ...base, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(params),
        });
      } catch (e) {
        throw new ErroDoAgente(nome, cfg.rotulo, { message: `fetch failed: ${e.cause?.code ?? e.message}` }, Boolean(doAgente), banco);
      }
      const texto = await resp.text();
      let corpo = null;
      try {
        corpo = texto ? JSON.parse(texto) : null;
      } catch {
        corpo = { message: texto.slice(0, 200) };
      }
      if (!resp.ok) {
        const erro = corpo && typeof corpo === "object" ? corpo : { message: String(corpo) };
        throw new ErroDoAgente(nome, cfg.rotulo, { ...erro, message: erro.message ?? `HTTP ${resp.status}` }, Boolean(doAgente), banco);
      }
      return corpo;
    },
    /** Leitura DIRETA de tabela — só para provar que ela está fechada. */
    async contarTabela(tabela) {
      let resp;
      try {
        resp = await fetch(`${url}/rest/v1/${tabela}?select=*`, {
          method: "HEAD",
          headers: { ...base, Prefer: "count=exact" },
        });
      } catch (e) {
        return { count: null, error: { message: e.message }, status: 0 };
      }
      const faixa = resp.headers.get("content-range") ?? "";
      const n = faixa.includes("/") ? Number(faixa.split("/")[1]) : NaN;
      if (!resp.ok) return { count: null, error: { code: "", message: `HTTP ${resp.status}` }, status: resp.status };
      return { count: Number.isFinite(n) ? n : null, error: null, status: resp.status };
    },
  };
}

export class ErroDoAgente extends Error {
  constructor(nome, rotulo, error, chaveNaVariavel, banco) {
    super(traduzir(nome, rotulo, error, chaveNaVariavel, banco));
    this.codigo = error?.message ?? "";
    this.pg = error?.code ?? "";
  }
}

function traduzir(nome, rotulo, error, chaveNaVariavel, banco) {
  const msg = error?.message ?? String(error);
  const prefixo = BANCOS[banco].prefixo;
  if (msg === "NOT_ALLOWED") {
    return (
      `${rotulo}: ${nome} recusou (NOT_ALLOWED). A chave do agente não chegou, foi desligada ou ` +
      `não tem esse escopo. ` +
      (chaveNaVariavel
        ? `Ela veio de ${prefixo}_CHAVE_AGENTE: confira o valor.`
        : `Na nuvem ela vem do network secret do host ${BANCOS[banco].ref}.supabase.co, ` +
          `cabeçalho "${CABECALHO}" (passo a passo em docs/backlog/ACESSO-DA-NUVEM.md).`)
    );
  }
  if (error?.code === "PGRST202" || /Could not find the function/.test(msg)) {
    return nome === "agente_treino_sql"
      ? `${rotulo}: a função ${nome} não existe neste banco (ela é só do treino: supabase/so-no-treino/).`
      : `${rotulo}: a função ${nome} não existe neste banco — a migração 0443 foi aplicada?`;
  }
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|403/.test(msg)) {
    return (
      `${rotulo}: não consegui falar com ${BANCOS[banco].ref}.supabase.co (${msg}). ` +
      `Na nuvem, o host só é liberado quando o network secret dele está salvo no ambiente.`
    );
  }
  const conhecidos = {
    ITEM_NOT_FOUND: "item do backlog não existe",
    REPORT_NOT_FOUND: "relato não existe neste banco",
    CATEGORY_NOT_FOUND: "categoria não existe (npm run backlog -- categorias)",
    ANSWER_REQUIRED: "encerrar o relato exige uma resposta (use responder)",
    ANSWER_AS_NOT_SET: "esta chave não tem em nome de quem responder",
    NOTHING_TO_SAVE: "nada a gravar: mesma situação e sem texto",
    STATUS_NOT_FOR_NEW_ITEM: "item novo não nasce resolvido nem descartado",
    AMBIENTE_INVALIDO: "ambiente do relato tem de ser sistema ou treino",
    SO_NO_TREINO: "esta porta só roda no banco de treino",
    NOTHING_TO_RUN: "nada a rodar: faltou o comando ou a consulta",
  };
  return `${rotulo}: ${nome} — ${conhecidos[msg] ?? msg}`;
}
