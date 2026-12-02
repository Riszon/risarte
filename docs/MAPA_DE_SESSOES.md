# Mapa de sessões simultâneas

Diagnóstico de como trabalhar com várias sessões do Claude ao mesmo tempo neste
repositório sem gerar conflitos. Feito sem alterar arquivos; aprovado pelo dono e
salvo em 02/12/2026. O retrato do Git (seção 1) é desse dia: conferir de novo
antes de abrir uma frente.

## 1. Situação do Git (02/12/2026)

- **Branch atual:** `main`, igual ao `origin/main`. Versões: core 0.507.1 /
  migração 0441; Empresarial 0.115.0 / 1053; Indica 0.9.1 / 2012; Rita 0.7.0 /
  3006; Asaas 0.30.1 / 4030.
- **Trabalho sem commit no `main`** (de outras sessões; não mexer sem o dono):
  - `tsconfig.json` modificado: pastas `.next-verify-*` de verificação
    acrescentadas. Resíduo de sessão, não é entrega.
  - Sem controle do Git: `LEVANTAMENTO_DADOS_RITA.md`, `SDR_KICKOFF.md`,
    `docs/prompts/`, `BASE_PLANEJAMENTO_TRATAMENTO.md` (levantamento pedido
    pelo dono, de propósito fora do Git), `.claude/launch.json`,
    `.claude/settings.local.json`.
  - Um `stash` guardado ("autostash") com mudanças em `CLAUDE.md` e
    `tsconfig.json`.
- **Worktrees (5):**

| Pasta | Branch | Situação |
|---|---|---|
| `Risarte riSZon/risarte` | `main` | principal |
| `wt-asaas` | `feat/asaas-integration` | viva; 1 commit à frente do `main` |
| `wt-venda-direta` | `feature/venda-direta-v3` | já incorporada ao `main` (0 à frente, 27 atrás) |
| `wt-fim-tratamento` | `feature/fim-do-tratamento-v2` | já incorporada ao `main` (21 atrás) |
| `wt-fix-taxas` | `fix/taxas-da-rede-e-conta-cancelada` | já incorporada ao `main` (180 atrás) |

- **Outras branches locais:** quatro `backup-ap175/ap176-antes-do-rebase*`,
  `feature/fim-do-tratamento` (v1) e `feature/indica-mais-risos` (já
  incorporada).

## 2. Mapa dos módulos

| Frente | Rotas (`src/app/(app)/…`) | Biblioteca (`src/lib/…`) | Banco | Documento de estado |
|---|---|---|---|---|
| **Core clínico** | `prontuarios`, `avaliacao`, `planejamento`, `planos`, `atendimento`, `agenda`, `minha-agenda`, `jornada`, `procedimentos`, `ortodontia`, `ppr`, `coordenador` | `prontuario`, `odontograma`, `ortodontia`, `procedimentos`, `ppr` + arquivos soltos | `public`, 0001–0999 | `ESTADO_DO_PROJETO.md` |
| **Core comercial** | `comercial` (inclui `venda-direta`), `apresentacao`; fora do app: `orcamentos`, `cancelamentos`, `renegociacoes` | `commercial.ts`, `cockpit-comercial.ts`, `renegociacao` | `public` | idem |
| **Core financeiro** | `financeiro`, `repasses`, `compras`, `estoque` | `finance` | `public` | idem + `docs/Financeiro` |
| **Core administração** | `admin`, `risartanos`, `metas`, `problemas`, `relatorios`, `perfil`, `notificacoes`, `chat`, `manual`, `novidades` | `metas`, `permissions.ts`, `auth.ts`, `certificacao.ts` | `public` | idem |
| **Assinaturas (ZapSign)** | `assinaturas`; `api/webhooks/zapsign`, `api/cron/signatures-*` | `signatures`, `zapsign` | `public.signature_*` | `docs/assinaturas` |
| **Empresarial** | `empresarial`; fora do app: `e/` | `empresarial` | schema `empresarial`, 1000+ | `docs/risarte-empresarial` |
| **Indica +Risos** | `indica-mais-risos`, `guia-indica`; fora do app: `i/` | `indica` | schema `indica`, 2000+ | `docs/indica-mais-risos` |
| **Rita (SDR)** | `rita` | `rita-*.ts` | schema `rita`, 3000+ | `docs/sdr` |
| **Asaas + Central** | `central`; `api/webhooks/asaas`, `api/cron/gateway-*`; fora do app: `boletos` | `asaas`, `central` | 4000+ (tabelas em `public`) | `docs/asaas/ESTADO.md` |
| **AP94 (IA, Meet, WhatsApp)** | ainda não existe | ainda não existe | — | `docs/comercial/AP94-PLANO.md`, `docs/whatsapp` |

## 3. Zonas de risco (arquivos compartilhados)

Medido nos últimos 400 commits. O número entre parênteses é quantas vezes o
arquivo foi alterado; todos os de risco alto foram mexidos pelas frentes ativas.

- **Risco alto, toda entrega mexe:**
  - `ESTADO_DO_PROJETO.md` (157) e `CLAUDE.md` (130);
  - `src/lib/version.ts` (97) e `src/lib/changelog.ts` (95);
  - manual: o `.md` (83), o `.docx` (78, binário, não dá para juntar duas
    versões) e `evidencias-riSZon.md` (85);
  - `audit-labels.ts` (39) e `auditoria-catalogo.ts` (34);
  - `docs/BACKLOG.md` (congelado desde 04/11/2026; o backlog vive no banco).
- **Risco médio, estrutura comum:**
  - `permissions.ts`, `app-sidebar.tsx`, `topbar.tsx`, `roles.ts`, o layout do
    app;
  - `package.json` e `package-lock.json`, `vercel.json`, `next.config.ts`,
    `tsconfig.json`;
  - `src/lib/__tests__/` (várias réguas leem arquivos de outros módulos).
- **Migrações:** cada frente tem a sua faixa, então não há colisão de número
  entre frentes. Dentro da mesma faixa, duas sessões colidem (já aconteceu:
  duas 0365 e duas 0411, todas aplicadas).
- **Tipos gerados do Supabase:** não existem neste projeto; esse risco não se
  aplica.
- **Telas onde vários módulos se encontram:**
  - `prontuarios/[id]` importa 9 bibliotecas de outros módulos; só o `page.tsx`
    teve 23 alterações de 3 frentes;
  - `apresentacao/[clientId]` importa 9;
  - `comercial` (com `venda-direta`) importa 6;
  - `financeiro` importa Asaas e Empresarial.

## 4. Matriz de paralelismo

"CUIDADO*" significa só os arquivos de risco alto do item 3 (versão,
novidades, manual, estado, auditoria).

| | Core clínico | Core comercial | Core financeiro | Empresarial | Indica | Rita | Asaas/Central | Assinaturas |
|---|---|---|---|---|---|---|---|---|
| **Core clínico** | — | NÃO (prontuário, apresentação, faixa 0–999) | CUIDADO (faixa 0–999; recebíveis no prontuário) | CUIDADO* + aba do prontuário | CUIDADO* | CUIDADO* | CUIDADO (cobrança no prontuário, ortodontia, PPR) | CUIDADO (aba Documentos) |
| **Core comercial** | | — | CUIDADO (faixa 0–999) | CUIDADO* | CUIDADO* + gatilhos do Indica em vendas | CUIDADO* | **NÃO** (venda direta, parcelamento, cancelamento) | CUIDADO (fechamento, `send.ts`) |
| **Core financeiro** | | | — | CUIDADO (cobranças do Empresarial) | CUIDADO* | CUIDADO* | **NÃO** (painel de cobranças, recebíveis, `finance-nav`) | CUIDADO* |
| **Empresarial** | | | | — | CUIDADO* | CUIDADO* | CUIDADO (`[companyId]/page`, titulares, `employee-actions`) | CUIDADO (contrato de adesão) |
| **Indica** | | | | | — | SEGURO no código, CUIDADO* na entrega | CUIDADO* | CUIDADO* |
| **Rita** | | | | | | — | CUIDADO* | CUIDADO* |
| **Asaas/Central** | | | | | | | — | CUIDADO (`webhook-apply.ts`, renegociação) |

Nenhum par é totalmente SEGURO, porque toda entrega passa pelos mesmos
arquivos de versão, novidades e manual. No código, Indica, Rita e Empresarial
são quase isolados entre si.

## 5. Recomendação

**Frentes que dá para abrir ao mesmo tempo (no máximo 4, mais a principal):**

| Frente | Branch | Worktree |
|---|---|---|
| Core (uma sessão por vez em toda a faixa 0–999) | `main` | `Risarte riSZon/risarte` |
| Asaas + Central | `feat/asaas-integration` (já existe) | `wt-asaas` |
| Empresarial | `feat/empresarial` | `wt-empresarial` |
| Rita / SDR | `feat/rita` | `wt-rita` |
| Indica +Risos | `feature/indica-mais-risos` (já existe) | `wt-indica` |
| AP94 (IA, Meet, WhatsApp), quando começar | `feat/ia-resumos` | `wt-ia` — só com o Core comercial parado, porque mexe no cockpit e na avaliação |

**Limpeza antes de abrir (só com o OK do dono; nada foi feito):**

- remover os worktrees `wt-fim-tratamento`, `wt-fix-taxas` e `wt-venda-direta`,
  já incorporados ao `main`;
- resolver o `tsconfig.json` sujo, o `stash` e os arquivos soltos da Rita no
  `main`.

**Regras para os arquivos compartilhados:**

1. **Migração:** cada frente só na sua faixa, e uma sessão por faixa por vez.
   Pegar o próximo número logo antes de criar o arquivo, depois de atualizar
   com o `main`.
2. **`version.ts`:** cada frente edita só as suas duas linhas.
3. **`changelog.ts`, manual, `evidencias`, `ESTADO`, `CLAUDE.md`:** escrever
   só na hora de entregar, depois de trazer o `main` para a branch. Nunca no
   meio do trabalho.
4. **Word do manual:** nunca juntar duas versões; regerar com
   `npm run manual:docx` depois de juntar o `.md`.
5. **Menu, permissões, `package.json`, `vercel.json`, `tsconfig.json`:**
   mudança mínima e aditiva, em commit próprio e curto, entregue logo ao
   `main`.
6. **Telas de encontro** (prontuário, apresentação, venda direta, financeiro):
   uma frente por vez. Quem não é dono do arquivo cria componente novo na sua
   pasta e encaixa com uma linha.
7. **Banco de treino é um só:** duas sessões não rodam `migrar:teste` nem a
   suíte E2E ao mesmo tempo; aplicar só a sua migração com
   `node scripts/apply-migrations.mjs --ate NNNN`.
8. **Pastas de verificação separadas por worktree**, sem registrar nomes novos
   no `tsconfig.json` (é a origem da sujeira de hoje).
9. **Um PC por worktree:** os `wt-*` ficam fora da pasta sincronizada pelo
   Syncthing, o que está certo; não abrir o mesmo worktree nos dois PCs.

**Ordem de entrega ao `main`** (uma por vez; cada seguinte traz o `main`
antes):

1. Core, que é o dono dos arquivos compartilhados.
2. Asaas + Central, que toca telas do core e deve entrar cedo.
3. Empresarial.
4. Indica.
5. Rita.
6. AP94.

A migração de cada frente continua sendo rodada pelo dono na produção antes do
push do código que depende dela.
