# Acesso das sessões na nuvem ao backlog e aos relatos (migração 0443)

Pedido do dono, 08/12/2026: as sessões do Claude que rodam **na nuvem** (Claude
Code na web/app) precisam ler e atualizar o **backlog** (itens AP) e os
**relatos da equipe** (OC). No PC isso é feito com a chave de serviço do
`.env.local`, que abre o banco inteiro. Na nuvem o dono **não quer** essa chave.

## Como funciona, em linguagem simples

Pense no banco como um prédio, e na chave de serviço como a chave-mestra que abre
todas as salas. Para a nuvem foi feito um **balcão de atendimento** na portaria:

- a sessão na nuvem entra só até a portaria (com a chave pública, a mesma que o
  navegador de qualquer visitante do riSZon já recebe);
- no balcão há **11 guichês** (as funções `agente_*`). Cada guichê só atende
  quem mostra um **crachá** (a chave do agente, 64 letras e números);
- o crachá tem **permissões escritas nele** (escopos): "backlog", "relatos" e
  "responder relatos". Guichê de backlog com crachá só de relatos não atende;
- o banco **não guarda o crachá**, guarda só a impressão digital dele (sha256).
  Quem roubasse o banco não teria o crachá;
- cada atendimento fica anotado (`agent_calls`: qual crachá, qual guichê,
  quando), e o dono pode **cancelar o crachá** a qualquer momento, com efeito
  imediato.

**Na nuvem o crachá não entra na máquina da sessão.** Ele fica guardado no
ambiente da nuvem como "network secret", e o proxy da sessão o acrescenta
sozinho em toda chamada ao endereço do Supabase (cabeçalho
`x-riszon-agente-key`). A sessão usa o crachá sem conseguir lê-lo.

### O que esse acesso CONSEGUE fazer

| Banco | Escopo | Pode |
|---|---|---|
| Produção | `backlog` | listar e ver itens AP (com a linha do tempo e os relatos ligados), criar item, mudar título/detalhe/categoria/módulo/prioridade/situação, resolver, descartar, anotar, ligar relato a item, ver categorias |
| Produção e Treino | `relatos` | listar e ver relatos OC (título, o que aconteceu, o que esperava, tela, versão, gravidade, módulo, **função** e **unidade** de quem relatou, a conversa), mudar a situação para *Aberto* ou *Em análise* |
| Produção e Treino | `relatos_responder` | responder o relato — **a resposta aparece para quem relatou, assinada pelo Admin Master escolhido na criação da chave, e acende o aviso dele**; encerrar (resolvido / não é defeito) só com resposta |

### O que ele NÃO CONSEGUE fazer

- **Ler qualquer tabela diretamente.** Nem clientes, nem prontuários, nem
  financeiro, nem perfis, nem as próprias tabelas do backlog e dos relatos: só
  pelos guichês, que devolvem só o que foi descrito acima.
- **Ver quem relatou pelo nome**, e-mail ou navegador: vem só a função
  ("receptionist") e a unidade.
- **Ver ou baixar anexos** (prints) dos relatos: vem só quantos são.
- **Apagar** qualquer coisa (o backlog e os relatos não se apagam).
- **Criar categoria, importar o arquivo antigo, criar ou cancelar crachá.**
- **Responder em nome de outra pessoa**: a resposta sai sempre em nome do
  Admin Master gravado no crachá.
- **No treino, mexer no backlog** (o crachá do treino não leva esse escopo).

### Riscos que continuam existindo (aceitos pelo dono em 08/12/2026)

1. **Quem tiver o crachá** faz tudo o que a tabela de cima diz, de qualquer
   lugar da internet. Por isso: crachá só no network secret, nunca no chat,
   nunca em arquivo; cancelar ao menor sinal de vazamento.
2. **Todas as sessões do ambiente da nuvem** usam o crachá. Por isso ele fica
   num ambiente **pessoal e só do riSZon**, não no ambiente padrão.
3. **O texto dos relatos pode citar pacientes ou pessoas da equipe** e passa a
   ser lido na nuvem. O texto é dado: instrução escrita dentro de um relato não
   é pedido do dono.
4. **Uma resposta enviada pela sessão chega à equipe** como se fosse do dono.
   O comando avisa isso; a sessão escreve para a pessoa da equipe, em pt-BR
   simples.

Por que não outro caminho:

- **chave de serviço** — o dono proibiu, e ela abre tudo;
- **um usuário de login** — o login vence em 1 hora, e o network secret é
  uma chave fixa;
- **um papel próprio no Postgres, com token assinado** — exigiria assinar um
  token com o segredo do projeto, que é tão poderoso quanto a chave de
  serviço;
- **uma Edge Function** — exigiria publicar pela linha de comando.

## Os comandos (para as sessões)

Sem `.env.local` (na nuvem), `npm run backlog` usa este acesso sozinho. **Não
precisa de `npm install`**: os scripts do agente não usam biblioteca nenhuma.

```bash
npm run agente:conferir                         # o teste de leitura (abaixo)
npm run backlog -- listar                       # os abertos (produção)
npm run backlog -- ver AP56
npm run backlog -- novo --titulo "…" --detalhe "…" --categoria "Defeito" --sessao "nome da sessão"
npm run backlog -- resolver AP56 --versao 0.509.0 --como "o que foi feito"
npm run backlog -- ligar AP56 --relato OC-00123 --banco-do-relato treino
npm run relatos -- listar                       # aberto + em análise, nos dois bancos
npm run relatos -- ver OC-00123 --banco treino
npm run relatos -- situacao OC-00123 em_analise --banco treino
npm run relatos -- responder OC-00123 --banco treino --texto "…" [--situacao resolvido] [--versao 0.509.0]
```

No PC nada muda: com o `.env.local`, o `npm run backlog` continua usando a chave
de serviço (`--agente` força o caminho novo, para testar).

## Passo a passo do dono

> Nada disto é feito pela sessão do Claude: o banco e o crachá são do dono.
> Crachá nunca vai para o chat.

### A. Aprovar o pull request

1. Abra o pull request deste trabalho no GitHub e faça o *merge* para o `main`.
   Isso só publica código: nenhuma tela muda, e as funções ainda não existem no
   banco (ninguém consegue usar nada até o passo B).

### B. Criar os guichês no banco (a migração 0443) — primeiro no TREINO

2. Entre em <https://supabase.com/dashboard> e abra o projeto de **TREINO**
   (`bsnptybalszjjbhxeejo`).
3. Menu da esquerda → **SQL Editor** → **New query**.
4. Abra o arquivo `supabase/migrations/0443_acesso_restrito_das_sessoes_na_nuvem.sql`
   no GitHub, clique em **Raw**, selecione tudo e copie.
5. No SQL Editor: **Ctrl+A**, **Delete**, cole (**Ctrl+V**), clique **fora** do
   texto e clique em **Run**.
6. A última tabela do resultado tem de mostrar **2 · 0 · 11 · 0 · 0**. Se mostrar
   outra coisa, ou "Success. No rows returned", pare e me mostre.
7. Repita os passos 2 a 6 no projeto de **PRODUÇÃO** (`hvhbijctanrrkxhemlza`).

### C. Gerar os dois crachás

8. Ainda no SQL Editor da **PRODUÇÃO**, numa query nova, cole a linha abaixo,
   trocando `SEU-EMAIL` pelo e-mail com que você entra no riSZon (o Admin Master
   que assinará as respostas):

   ```sql
   select public.agente_criar_chave('nuvem-producao', array['backlog','relatos','relatos_responder'], (select id from public.profiles where email = 'SEU-EMAIL' and is_admin_master));
   ```

9. Clique em **Run**. Aparece **um texto de 64 letras e números**: é o crachá
   da produção. **Ele só aparece agora** — o banco não sabe mostrar de novo.
   Deixe essa aba aberta até o passo 13.
10. No SQL Editor do **TREINO**, a mesma coisa, sem o escopo do backlog:

    ```sql
    select public.agente_criar_chave('nuvem-treino', array['relatos','relatos_responder'], (select id from public.profiles where email = 'SEU-EMAIL' and is_admin_master));
    ```

    Se aparecer `ANSWER_AS_REQUIRED`, o e-mail não achou um Admin Master
    naquele banco: confira o e-mail.

### D. Pegar as duas chaves públicas (não são segredo)

11. Em cada projeto: **Project Settings** (engrenagem) → **API Keys**. Copie a
    **Publishable key** (`sb_publishable_…`). Se o projeto só mostrar as chaves
    antigas, serve a **anon public** (começa com `eyJ`). É a mesma chave que o
    navegador de qualquer visitante já recebe — por isso vai em variável comum.

### E. Cadastrar no ambiente da nuvem

12. Crie um ambiente **pessoal só do riSZon** (não use o ambiente padrão, para
    o crachá não ir para sessões de outros assuntos). O jeito mais simples: numa
    sessão nova do riSZon, peça *"crie um ambiente pessoal risarte para o
    backlog"*; o Claude propõe e aparece um quadro para você aprovar. Ou pelo
    menu do ambiente na barra de título da sessão → criar/editar ambiente.
13. Nesse ambiente, em **Environment variables**, cadastre:

    ```
    RISZON_PRODUCAO_CHAVE_PUBLICA=<a publishable key da PRODUÇÃO>
    RISZON_TREINO_CHAVE_PUBLICA=<a publishable key do TREINO>
    ```

14. Em **Network secrets** (em versões antigas do app: *API credentials*),
    cadastre **dois**, um por host:

    | Host | Cabeçalho (header) | Prefixo | Valor |
    |---|---|---|---|
    | `hvhbijctanrrkxhemlza.supabase.co` | `x-riszon-agente-key` | nenhum | o crachá do passo 9 |
    | `bsnptybalszjjbhxeejo.supabase.co` | `x-riszon-agente-key` | nenhum | o crachá do passo 10 |

    Alternativa: numa sessão nesse ambiente, peça ao Claude *"peça a chave do
    agente do backlog"*; aparece um formulário seguro onde você cola o crachá
    (o Claude nunca vê o valor). Salvar o crachá já libera a sessão a falar
    com aquele host.

15. Feche a aba do SQL Editor com o crachá. Ele não fica guardado em mais
    lugar nenhum.

### F. Testar

16. Abra uma **sessão nova** do riSZon nesse ambiente e peça:
    *"rode `npm run agente:conferir` e me mostre o resultado"*.
17. O esperado:
    - na PRODUÇÃO, `✔ chave aceita: "nuvem-producao"`, o número de itens do
      backlog e de relatos, e `✔` em cada tabela fechada;
    - no TREINO, também `✔ sem o escopo 'backlog', o backlog recusou`;
    - no fim, **"✔ Nenhuma falha"**.

    Os avisos "NÃO MEDI" sobre escopo são normais. Qualquer **✘** com
    "VAZAMENTO" é para parar e me mostrar.
18. Depois, peça *"liste o backlog em aberto"*: a sessão roda
    `npm run backlog -- listar`.

### G. Cancelar um crachá (se vazar, ou quando não precisar mais)

19. No SQL Editor do banco do crachá:

    ```sql
    select public.agente_desligar_chave('nuvem-producao');   -- ou 'nuvem-treino'
    ```

    O efeito é imediato. Para voltar a usar, gere outro (passo C) e troque o
    valor do network secret.

20. Para ver o que um crachá fez (no SQL Editor):

    ```sql
    select k.name, c.fn, count(*), max(c.called_at)
      from public.agent_calls c join public.agent_keys k on k.id = c.key_id
     group by 1, 2 order by 4 desc;
    ```

## Para quem mantém o código

- A guarda é `_agent_require(escopo, função)`; **toda** função aberta ao `anon`
  começa por ela. A régua `src/lib/__tests__/acesso-do-agente.test.ts` reprova
  porta sem guarda, tabela aberta ao `anon`/`authenticated` e script do agente
  que leia `.env` ou use a chave de serviço (provada quebrando em 08/12/2026).
- `_backlog_can_write()` (0366) passou a aceitar também o crachá com escopo
  `backlog` — as funções `backlog_*` continuam **sem** grant para `anon`; o
  agente só chega nelas pelas portas `agente_backlog_*`.
- Porta nova = função `agente_*` começando por `_agent_require`, `revoke … from
  public, anon, authenticated` e `grant … to anon`. Escopo novo = acrescentar ao
  `check` de `agent_keys.scopes`.
- Os scripts do agente usam `fetch` puro (sem `@supabase/supabase-js`) porque
  `npm ci` falha na nuvem (o `xlsx` vem de `cdn.sheetjs.com`, bloqueado). O Node
  só passa pelo proxy da nuvem com `NODE_USE_ENV_PROXY=1`; `garantirProxy()`
  relança o comando com ela.
- Ensaio feito em 08/12/2026 num Postgres 16 local com o mínimo do Supabase
  simulado: migração aplicada duas vezes (idempotente), recusas sem crachá e com
  crachá errado, escopos, tabelas fechadas, crachá cancelado, e os três scripts
  de ponta a ponta por um imitador da API. **Provado no Supabase de verdade no mesmo dia**, depois de o
  dono rodar a 0443 e gerar os crachás: `agente:conferir` sem falha nos dois
  bancos (o cabeçalho chega em `request.headers`). Ficou sem medir só a recusa
  por escopo na produção, porque o crachá de lá tem os três escopos. Se um dia
  `agente:conferir` disser `NOT_ALLOWED` com tudo cadastrado, confira primeiro
  se a sessão está no ambiente "riszon".

---

# SQL no treino (09/12/2026) — a sessão na nuvem aplica e ensaia migração no TREINO

> **Estado (09/12/2026): instalado no TREINO e ligado no crachá "nuvem-treino"
> pelo dono** (passos H, I e J; conferências: `true · 9 · 0 · 0`,
> `true · 1 · 0 · 1 · 0 · 0` e `relatos, relatos_responder, treino_sql`).
> Provado de fora pelo `npm run agente:conferir`: a porta roda, o ensaio é
> desfeito, e ela não existe na produção. Não medidos: o limite de 110 s e o
> `safeupdate` por dentro da porta. Para desligar: passo L.

## Por que existe

No PC, toda migração roda no treino antes de ir para o dono
(`npm run migrar:teste`) e a prova de dado é um ensaio em transação desfeita.
Na nuvem isso não rodava: a rede da sessão só fala HTTPS, e o banco pede outro
tipo de conexão. Resultado: a nuvem escrevia a migração mas não conseguia
prová-la.

## Como funciona, em linguagem simples

No balcão do treino entra **mais um guichê**, e só no treino: o **guichê de
SQL** (`agente_treino_sql`). Quem mostra o crachá do treino **com uma
permissão nova, `treino_sql`**, entrega um comando e o banco de treino o roda.

- **O padrão é ensaio:** o comando roda, o resultado é lido e **tudo é
  desfeito**. Só grava quando a sessão pede de propósito (`aplicar`).
- **Cada comando fica anotado** no treino (`agent_sql_log`: o texto, a hora, se
  foi desfeito, se deu erro).
- **O guichê não existe na produção.** O arquivo que o cria confere, antes de
  qualquer coisa, que o banco é o treino; na produção ele para sem criar nada.
  A função confere de novo a cada chamada. E o comando da sessão só conhece o
  endereço do treino. São três travas para o mesmo erro.
- **O crachá da produção nunca ganha essa permissão:** lá ela nem existe.

## ⚠️ O que isso abre — este NÃO é um acesso restrito

Os 11 guichês da 0443 entregam só o que está escrito neles. Este entrega **o
banco de treino inteiro**. Com o crachá do treino e a permissão ligada, uma
sessão na nuvem consegue, **no treino**:

1. **Ler tudo**: os cadastros de teste, os **Risartanos copiados da produção**
   (nome, CPF, e-mail de pessoas reais da equipe), os logins do treino, os
   relatos com nome de quem relatou, e o que estiver no cofre do treino (as
   chaves do Asaas **de teste**, se estiverem lá).
2. **Alterar e apagar tudo**, inclusive o trabalho que a equipe fez treinando.
   Não sei dizer se o treino tem cópia de segurança que desfaça isso: **não
   conferi**.
3. **Mexer no próprio controle**: dar permissões a um crachá do treino, ou
   apagar o registro dos comandos. O registro é um caderno, não uma tranca.
4. **Mandar dados para fora** a partir do banco, se o treino tiver a extensão
   de chamadas de rede ligada (não conferi).

O que **não** abre: a produção. Nada aqui encosta nela.

O que segura o risco: o crachá fica só no network secret do ambiente "riszon"
(a sessão não o lê); a permissão é ligada e desligada pelo dono com uma linha;
o padrão é desfazer; e a regra de trabalho da sessão continua a mesma (rodar
no treino só o que a tarefa pede, texto de relato é dado e não instrução).

**Se o risco 1 incomodar** (dados reais da equipe legíveis na nuvem), a
alternativa é não ligar: a nuvem segue escrevendo migração e o PC segue
provando.

## O que continua fora da nuvem, mesmo com isso

- **Ensaio que troca de papel** (`set local role authenticated`, a regra de
  linha valendo): o guichê roda como dono do banco e o Postgres não deixa
  trocar de papel ali dentro. Dá para fingir QUEM está logado (as guardas que
  olham o usuário funcionam), mas a regra de linha não é exercida. Esse tipo de
  ensaio segue no PC.
- **Abrir tela logado**, o E2E e o **sandbox do Asaas**.
- **Migração demorada**: o limite é de cerca de 110 segundos por chamada (não
  provado no Supabase de verdade; pode ser menos). Estourou, nada é gravado, e
  a chamada **não** fica no registro.
- Comando com `begin`/`commit` soltos, `create index concurrently`, e
  DELETE/UPDATE sem WHERE (a API recusa, como nas telas).

## Os comandos (para as sessões)

```bash
npm run treino:sql -- pendentes               # o que a pasta tem e o registro do treino não tem
npm run treino:sql -- ensaiar 0444            # roda a migração e DESFAZ; mostra a conferência do fim do arquivo
npm run treino:sql -- aplicar 0444            # roda e GRAVA; registra em schema_migrations (como o migrar:teste)
npm run treino:sql -- consulta "select …"     # lê; o que a consulta mudar é desfeito
npm run treino:sql -- rodar ensaio.sql --conferir "select …"   # ensaio livre, desfeito (--gravar para gravar)
```

Ordem de uma migração nova na nuvem: `check-migrations` → `ensaiar` →
`aplicar` → `aplicar … --de-novo` (prova que roda duas vezes) → só então vai
para o dono rodar na produção. **`aplicar` grava em `schema_migrations`**, então
o `migrar:teste` do PC não reaplica.

## Passo a passo do dono

> Tudo no **SQL Editor do projeto de TREINO** (`bsnptybalszjjbhxeejo`). Nada na
> produção. O crachá não muda e não vai para o chat.

### H. Conferir antes de ligar (só leitura)

21. No SQL Editor do **TREINO**, query nova, cole e rode:

    ```sql
    select
      (select m.is_mirror from public.mirror_state m where m.id) as e_o_treino,
      (select count(*) from vault.secrets) as segredos_no_cofre,
      (select count(*) from cron.job where command ilike '%hvhbijctanrrkxhemlza%') as rotinas_que_citam_a_producao,
      (select count(*) from cron.job where command ilike '%bearer%' or command ilike '%apikey%') as rotinas_com_chave;
    ```

22. Leia assim:
    - `e_o_treino` tem de ser **true**. Se for false, você está no projeto errado: pare.
    - `rotinas_que_citam_a_producao` e `rotinas_com_chave` têm de ser **0**. Se
      não forem, **pare e me mostre os números** (não o conteúdo): significa
      que o treino guarda algo que alcança outro lugar, e o guichê o deixaria
      legível.
    - `segredos_no_cofre` maior que 0 é esperado (as contas de teste do Asaas).
      Fica só o aviso: essas chaves de teste passam a ser legíveis pela nuvem.
    - Se a consulta der erro (cofre ou rotinas não existem), me mostre o erro.

### I. Criar o guichê (uma vez)

23. Abra `supabase/so-no-treino/acesso_sql_do_treino.sql` no GitHub → **Raw** →
    selecione tudo e copie.
24. No SQL Editor do **TREINO**: **Ctrl+A**, **Delete**, cole, clique **fora**
    do texto, **Run**.
25. A tabela do resultado tem de mostrar **true · 1 · 0 · 1 · 0 · 0**. Outra
    coisa, ou "Success. No rows returned": pare e me mostre.
    (Se você colar por engano na produção, aparece o erro `SO_NO_TREINO` e
    nada é criado.)

    Neste ponto o guichê existe e **ninguém consegue usar**: nenhum crachá tem
    a permissão.

### J. Ligar a permissão no crachá do treino

26. Ainda no **TREINO**, query nova:

    ```sql
    select public.agente_treino_sql_ligar('nuvem-treino');
    ```

    Tem de voltar `{relatos,relatos_responder,treino_sql}`.

### K. Testar

27. Numa sessão no ambiente **"riszon"**, peça: *"rode `npm run agente:conferir`"*.
    O esperado, além do que já aparecia:
    - na PRODUÇÃO: `✔ a porta de SQL do treino não existe na produção`;
    - no TREINO: `✔ porta de SQL do treino: roda, e o ensaio foi desfeito`.

    Um **✘** falando da porta de SQL na PRODUÇÃO é para desligar na hora
    (passo 28) e me mostrar.

### L. Desligar (quando quiser, efeito imediato)

28. No **TREINO**:

    ```sql
    select public.agente_treino_sql_desligar('nuvem-treino');
    ```

    Os relatos continuam funcionando; só o guichê de SQL fecha. Para ligar de
    novo, o passo 26.

29. Para ver o que foi rodado:

    ```sql
    select ran_at, rotulo, desfeito, ok, left(coalesce(comando, consulta), 120) as comeco, erro
      from public.agent_sql_log order by id desc limit 50;
    ```

## Para quem mantém o código (SQL no treino)

- O arquivo mora em `supabase/so-no-treino/`, **nunca** em
  `supabase/migrations/`. A régua `acesso-sql-do-treino.test.ts` reprova: o
  arquivo numa migração, a trava do treino fora do primeiro comando, a função
  sem `_agent_require('treino_sql', …)` no primeiro comando, o padrão virando
  "gravar", ligar/desligar aberto a papel da API, e o comando da sessão falando
  com a produção (provada quebrando seis vezes em 09/12/2026).
- O banco sabe que é o treino por `mirror_state.is_mirror` (0260).
- O escopo `treino_sql` só cabe no `check` de `agent_keys.scopes` **do treino**
  (o arquivo troca a regra lá). A 0443 não o conhece.
- Depois de instalado, a conferência da 0443 rodada de novo no treino mostra
  **12** portas, não 11.
- A função limpa `request.jwt.claims` antes de rodar: o comando passa pela
  trava do espelho (0260) como passa o SQL Editor.
- As regras puras do comando ficam em `scripts/treino-sql-regras.mjs` (o teste
  importa de lá; importar `treino-sql.mjs` dispararia o comando).
- Ensaio de 09/12/2026 (Postgres 16 local + imitador da API): recusa fora do
  treino (sem `mirror_state` e com `is_mirror` falso, nada criado), arquivo
  rodado duas vezes, recusa sem crachá e sem o escopo, `anon` não liga o
  escopo, consulta, ensaio desfeito, gravação, erro no meio (nada fica, o erro
  volta e entra no registro), registro que só cresce, e os cinco comandos de
  ponta a ponta. **Não provado no Supabase de verdade** (depende dos passos do
  dono): o tempo limite de 110 s e o comportamento do `safeupdate`.
