# Módulo Documentos — estado

Plano: `DOCUMENTOS-PLANO.md` (14 decisões, aprovado em 15/12/2026) e
`DOC1-PLANO.md` (D1–D5, aprovado em 15/12/2026). Faixa de migração **5000+**;
versão em `DOCUMENTOS_VERSION`/`DOCUMENTOS_MIGRATION` (`src/lib/version.ts`).

## DOC1 — alicerce (Documentos 0.1.0, core 0.514.0, migrações 5000 e 5001)

**Situação:** no branch `claude/beautiful-thompson-7gp8zd`. 5000 e 5001
**aplicadas no TREINO** (15/12/2026, pela nuvem, `treino:sql -- aplicar`, e de
novo para provar que roda duas vezes) e **na PRODUÇÃO** (o dono, 15/12/2026,
5000 antes da 5001; conferido de fora: sem login `doc_visible_clinics` recusa
com "permission denied" e `doc_types` existe e não entrega nada). PR #10 juntado ao `main` (15/12/2026).
**Testado na tela do treino pela nuvem (15/12/2026, 0.514.0):** checklist,
característica raio X = Não (RAD-05 e PES-08 vão para "Não exigidos"), envio do
alvará e nova versão (DOC-000005, versões 1 e 2, ficha com histórico), "Voltar a
exigir", pedido de "não se aplica" aprovado por OUTRA conta, busca sem acento e as
telas de tipos e características. Sem erro de página. **Achado: AP223** — o Admin
Master aprova o próprio pedido de "não se aplica". **Decisão do dono (15/12/2026,
opção B): fica assim**; só o manual 13h mudou (0.514.1). Para as outras funções a
recusa `OWN_REQUEST` continua. Contas `agente-consultor` e `agente-admin2@example.com` usadas e deixadas
DESATIVADAS e sem Admin Master. Resíduo no treino (Unidade Teste): DOC-000005
(alvará de teste, não se apaga) e o ECAD em "Não se aplica"; a resposta do raio X
voltou para "não respondido". **Achado 2, corrigido na 0.514.1:** o botão "Nova
versão" da ficha do documento aparecia como caixa branca vazia no cabeçalho
escuro (`EnviarDocumento noCabecalho` → `BOTAO_NO_CABECALHO`). **Não visto na
tela** (a sessão na nuvem não abre tela logada fora do site do treino, que
publica o `main`).

### O que existe

- **Banco (5001):** `doc_categories` (11 fixas; subcategorias pela tela),
  `doc_types` (103 do Anexo A como proposta, `is_proposal`), `doc_type_rules`
  (cascata rede → estado → município → unidade; Londrina: licença sanitária 730
  dias), `doc_characteristics` (11 perguntas) e `doc_clinic_characteristics`,
  `doc_documents` (código `DOC-000123`, nunca apagado), `doc_versions`
  (imutável), `doc_waivers` ("não se aplica"), `doc_events` (linha do tempo,
  imutável, fora da auditoria), pasta privada `documentos` (20 MB).
- **Quem pode:** `doc_can(capacidade, unidade)` lê a `permission_matrix`
  (decisão 11), pela conta única `doc_clinic_ids`. Sigilo em
  `doc_can_see_secrecy`. Envio em `doc_can_send` (geral ou clínico).
- **Checklist:** `doc_checklist(unidade)`, calculado na hora. Situações:
  pendente, enviado, vencido, nao_se_aplica, fora (com o motivo).
- **Telas:** `/documentos` (checklist, busca, fila de "não se aplica"),
  `/documentos/[codigo]` (ficha, versões, linha do tempo),
  `/documentos/caracteristicas`, `/documentos/tipos` e `/documentos/tipos/[id]`
  (`novo` cria). Manual 13h.

### ⚠️ Regras para quem mexer

- **D2: nenhuma permissão tem papel** (código e `permission_defaults`). Só o
  Admin Master vê até o dono liberar. A 5001 NÃO grava linha na
  `permission_matrix` (régua `documentos-regras.test.ts`).
- **A função `quality_franchisor` não vê pacientes:** fica fora de
  `user_full_access_clinic_ids()` (5001, como o RisLife na 0353). **Ao recriar
  essa função, partir da 5001.** Ao recriar `role_allowed_for_clinic`, partir da
  5001.
- **Característica sem resposta mantém o documento exigido (D3):** a regra é
  `char_value is false`, nunca `is not true` (régua).
- **Toda gravação passa pelas funções `doc_*`;** nenhuma regra de escrita nas
  tabelas. Versão e linha do tempo não se editam (`DOC_IMMUTABLE`).
- **A validade tem espelho na tela** (`validadeDoEnvio` em
  `src/lib/documentos/regras.ts`) para a prévia: mudou `doc_register_version`,
  muda o espelho (régua).
- **Na DOC1 só entram no checklist** os tipos de dono `unidade`,
  `franqueadora` e `estabelecimento` (`_doc_owner_fits`). Profissional,
  trabalhador e equipamento: DOC5; franqueado e parceiro: DOC6.
- Ensaio que troca de usuário pela nuvem: `request.jwt.claims` com `sub`; a
  matriz do treino é espelho, então gravar nela só ANTES de "virar" usuário.

### Provas

- Ensaio no treino em transação desfeita, 31/31 (unidade vê só a sua, sem login
  nada, sigilo, característica, versão, validade por regra, imutável, envio
  clínico, dispensa, busca, configurar, a função nova fora dos pacientes). Com
  `doc_can_see_secrecy` quebrada, o item do sigilo reprova.
- `src/lib/__tests__/documentos-regras.test.ts` (17), provado quebrando a conta
  da validade.
- `npm run verificar`, `npm test` (5.314) e lint sem aviso novo.

### Próximas etapas

DOC2 (validade, alertas, conferência pela franqueadora), DOC3 (nota e
painéis), DOC4 (POPs e leitura confirmada), DOC5 (pessoas e equipamentos),
DOC6 (contratos e franquia, AP184), DOC7 (centralização), DOC8 (rotinas).
Cada uma com plano e OK do dono antes.
