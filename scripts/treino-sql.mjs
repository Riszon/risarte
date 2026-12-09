// SQL NO TREINO PELAS SESSÕES NA NUVEM — só o banco de TREINO.
//
//   npm run treino:sql -- pendentes
//   npm run treino:sql -- ensaiar 0444            (roda a migração e DESFAZ)
//   npm run treino:sql -- aplicar 0444            (roda e GRAVA; registra em schema_migrations)
//   npm run treino:sql -- consulta "select …"     (lê; o que a consulta mudar é desfeito)
//   npm run treino:sql -- rodar arquivo.sql [--conferir "select …"] [--gravar]
//
// Na nuvem não existe conexão direta com o banco (a rede da sessão só fala
// HTTPS), então `npm run migrar:teste` não roda lá. Este comando fala com a
// porta `agente_treino_sql`, que existe SÓ no treino
// (supabase/so-no-treino/acesso_sql_do_treino.sql) e só abre com o crachá do
// treino + o escopo `treino_sql`, ligado à mão pelo dono.
//
// TRÊS TRAVAS contra a produção, de propósito repetidas:
//   1. este script só conhece o banco "treino" e recusa endereço da produção;
//   2. a função não existe na produção (o arquivo recusa ser instalado lá);
//   3. a função confere a cada chamada que o banco é o treino.
//
// O PADRÃO É DESFAZER. Só `aplicar` e `rodar --gravar` gravam.
//
// Limites (provados no ensaio local de 09/12/2026):
//   * `set role` / `set local role` não roda aqui dentro (a porta roda como
//     dona do banco). Ensaio que troca de papel continua sendo do PC.
//   * `begin` / `commit` / `rollback` dentro do arquivo não rodam: cada chamada
//     já é uma transação só.
//   * DELETE/UPDATE sem WHERE é recusado pela API (safeupdate), como nas telas.
//   * comando que estoura o tempo cai inteiro e NÃO fica no registro.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import { BANCOS, clienteDoAgente, garantirProxy } from "./agente-conexao.mjs";
import { PASTA, PRODUCAO_REF, acharMigracao, avisosDoArquivo, conferenciaDoArquivo, recusaProducao } from "./treino-sql-regras.mjs";

garantirProxy();

const PORTA = "agente_treino_sql";
const args = process.argv.slice(2);
const comando = args[0];

function opcao(nome) {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : null;
}
const tem = (nome) => args.includes(nome);

function sair(msg, codigo = 1) {
  console.error(`\n✘ ${msg}\n`);
  process.exit(codigo);
}

function cliente() {
  const urlDeEnsaio = process.env.RISZON_TREINO_URL;
  if (recusaProducao(urlDeEnsaio)) sair("RISZON_TREINO_URL aponta para a PRODUÇÃO. Recusado.");
  if (BANCOS.treino.ref === PRODUCAO_REF) sair("O banco 'treino' aponta para a PRODUÇÃO. Recusado.");
  const c = clienteDoAgente("treino");
  if (!c) sair("Falta RISZON_TREINO_CHAVE_PUBLICA neste ambiente (docs/backlog/ACESSO-DA-NUVEM.md).");
  return c;
}

async function chamar(c, { sql = null, consulta = null, desfazer = true, rotulo = null }) {
  try {
    return await c.rpc(PORTA, { p_sql: sql, p_consulta: consulta, p_desfazer: desfazer, p_rotulo: rotulo });
  } catch (e) {
    if (e.codigo === "NOT_ALLOWED") {
      sair(
        "O treino recusou (NOT_ALLOWED): o crachá do treino não tem o escopo treino_sql.\n" +
          "  Quem liga é o dono, no SQL Editor do TREINO (docs/backlog/ACESSO-DA-NUVEM.md, seção \"SQL no treino\")."
      );
    }
    if (e.pg === "PGRST202" || /não existe neste banco/.test(e.message)) {
      sair(
        "A porta agente_treino_sql não existe no treino. O dono precisa rodar\n" +
          "  supabase/so-no-treino/acesso_sql_do_treino.sql no SQL Editor do TREINO."
      );
    }
    sair(e.message);
  }
}

function mostrar(r, { conferiu }) {
  if (!r.ok) {
    console.log(`\n✘ ERRO do banco (nada foi gravado): ${r.erro.mensagem}  [${r.erro.sqlstate}]`);
    if (r.erro.detalhe) console.log(`  detalhe: ${r.erro.detalhe}`);
    if (r.erro.dica) console.log(`  dica: ${r.erro.dica}`);
    if (r.erro.onde) console.log(`  onde: ${r.erro.onde.split("\n")[0].slice(0, 300)}`);
    process.exit(1);
  }
  if (Array.isArray(r.linhas)) {
    if (r.linhas.length === 0) console.log("  (a consulta voltou sem nenhuma linha)");
    else if (r.linhas.length <= 50) console.table(r.linhas);
    else {
      console.table(r.linhas.slice(0, 50));
      console.log(`  … ${r.linhas.length - 50} linha(s) a mais não mostradas`);
    }
  } else if (!conferiu) {
    console.log("  ⚠️ NÃO CONFERI o efeito: rodou sem erro, mas sem consulta de conferência (--conferir).");
  }
  console.log(`\n${r.desfeito ? "✔ Rodou sem erro e foi DESFEITO (nada ficou no treino)." : "✔ Rodou sem erro e foi GRAVADO no treino."}  ${r.ms} ms\n`);
}

async function principal() {
  if (!comando || tem("--ajuda")) {
    console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 8).join("\n").replace(/^\/\/ ?/gm, ""));
    return;
  }
  const c = cliente();
  console.log(`\n== ${c.rotulo} (${BANCOS.treino.ref})`);

  if (comando === "pendentes") {
    const r = await chamar(c, { consulta: "select filename from public.schema_migrations", rotulo: "pendentes" });
    if (!r.ok) mostrar(r, {});
    const feitas = new Set(r.linhas.map((l) => l.filename));
    if (feitas.size === 0) sair("NÃO MEDI: schema_migrations voltou vazia — não dá para dizer o que falta.");
    const arquivos = readdirSync(PASTA).filter((f) => f.endsWith(".sql")).sort();
    const faltam = arquivos.filter((f) => !feitas.has(f));
    console.log(`  ${arquivos.length} na pasta, ${feitas.size} registradas no treino.`);
    if (faltam.length === 0) console.log("  ✔ Nada pendente no registro do treino.\n");
    else {
      console.log(`  ${faltam.length} sem registro no treino (podem ter sido aplicadas por fora do registro):`);
      for (const f of faltam) console.log(`    ${f}`);
      console.log("");
    }
    return;
  }

  if (comando === "consulta") {
    const texto = opcao("--arquivo") ? readFileSync(opcao("--arquivo"), "utf8") : args[1];
    if (!texto) sair('Uso: npm run treino:sql -- consulta "select …"');
    const r = await chamar(c, { consulta: texto, desfazer: true, rotulo: "consulta" });
    mostrar(r, { conferiu: true });
    return;
  }

  if (comando === "ensaiar" || comando === "aplicar") {
    const ref = args[1];
    if (!ref) sair(`Uso: npm run treino:sql -- ${comando} 0444`);
    const arquivos = readdirSync(PASTA).filter((f) => f.endsWith(".sql")).sort();
    const achado = acharMigracao(ref, arquivos);
    if (achado.erro) sair(achado.erro);
    const arquivo = achado.arquivo;
    const sql = readFileSync(join(PASTA, arquivo), "utf8");
    for (const a of avisosDoArquivo(sql)) console.log(`  ⚠️ ${a}`);
    const conferir = opcao("--conferir") ?? conferenciaDoArquivo(sql);
    const gravar = comando === "aplicar";
    console.log(`  ${gravar ? "APLICAR (grava)" : "ENSAIAR (desfaz)"}: ${arquivo}`);
    if (conferir) console.log("  conferência: a do fim do arquivo" + (opcao("--conferir") ? " (trocada por --conferir)" : ""));

    if (gravar) {
      const ja = await chamar(c, {
        consulta: `select count(*)::int as n from public.schema_migrations where filename = '${arquivo.replace(/'/g, "''")}'`,
        rotulo: `ja-aplicada ${arquivo}`,
      });
      if (!ja.ok) mostrar(ja, {});
      if (ja.linhas[0].n > 0 && !tem("--de-novo")) {
        sair(`${arquivo} já está registrada no treino. Para rodar de novo (idempotência): --de-novo.`);
      }
    }
    // O registro em schema_migrations vai na MESMA transação: ou a migração
    // entra e fica registrada, ou nada entra (é o que o migrar:teste faz).
    const registro = gravar
      ? `\n;insert into public.schema_migrations (filename) values ('${arquivo.replace(/'/g, "''")}') on conflict (filename) do update set applied_at = now();\n`
      : "";
    const r = await chamar(c, { sql: sql + registro, consulta: conferir, desfazer: !gravar, rotulo: arquivo });
    mostrar(r, { conferiu: Boolean(conferir) });
    return;
  }

  if (comando === "rodar") {
    const caminho = args[1];
    if (!caminho || !existsSync(caminho)) sair("Uso: npm run treino:sql -- rodar arquivo.sql [--conferir \"select …\"] [--gravar]");
    const sql = readFileSync(caminho, "utf8");
    for (const a of avisosDoArquivo(sql)) console.log(`  ⚠️ ${a}`);
    const gravar = tem("--gravar");
    console.log(`  ${gravar ? "RODAR E GRAVAR" : "RODAR E DESFAZER"}: ${caminho}`);
    const r = await chamar(c, { sql, consulta: opcao("--conferir"), desfazer: !gravar, rotulo: basename(caminho) });
    mostrar(r, { conferiu: Boolean(opcao("--conferir")) });
    return;
  }

  sair(`comando "${comando}" não existe. Use: pendentes, ensaiar, aplicar, consulta, rodar.`);
}

await principal();
