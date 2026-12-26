# Estado do Projeto — Risarte Odontologia (MVP RIZON)

_Atualizado em: 10/11/2026 · Versão do sistema: **0.413.0** (a 0.413.0 não teve migração do core; Rita 0.7.0 / **3006**, aplicada no treino e na produção em 10/11/2026 (o dono rodou; conferido de fora: funções respondem, anon barrado, `modulo.rita` semeada)) · Última migração: **0374** (0374 aplicada no treino e na produção — o dono informou em 10/11/2026, depois do push do código; não conferido de fora; 0373 aplicada no treino e na produção — o dono informou em 09/11/2026, não conferido de fora; 0372 aplicada na produção e no treino em 09/11/2026; 0371 aplicada na produção pelo dono em 09/11/2026; 0318 a 0352 aplicadas na produção e no treino; o dono informou 0351 e 0352 em 03/11/2026; 0354 aplicada na produção pelo dono em 03/11/2026; 0355 aplicada na produção pelo dono em 03/11/2026; 0357 aplicada na produção pelo dono em 03/11/2026; 0358 aplicada na produção pelo dono em 04/11/2026; 0360 aplicada na produção pelo dono em 04/11/2026; 0362 e 0364 aplicadas na produção pelo dono em 04/11/2026; 0353 e 0356 aplicadas na produção pelo dono em 03/11/2026) · Empresarial **0.96.0** / migração **1039** (aplicada na produção e no treino)_

> ## 🔑 0443 — ACESSO RESTRITO DAS SESSÕES NA NUVEM AO BACKLOG E AOS RELATOS (08/12/2026; sem versão nova; aplicada na PRODUÇÃO e no TREINO pelo dono em 08/12/2026, conferência 2 · 0 · 11 · 0 · 0 nos dois)
>
> Pedido do dono: as sessões na nuvem leem e atualizam o backlog (AP) e os
> relatos (OC) sem a chave de serviço. Desenho, riscos aceitos e o passo a
> passo do dono em `docs/backlog/ACESSO-DA-NUVEM.md`.
> - ⚠️ **Crachá do agente** (`agent_keys`, só o sha256; escopos `backlog`,
>   `relatos`, `relatos_responder`): a chave pública + o cabeçalho
>   `x-riszon-agente-key` abrem SÓ as 11 funções `agente_*`, cada uma começando
>   por `_agent_require`. Nenhuma tabela para `anon`. Quem relatou vem sem nome;
>   anexos não vêm. Cada chamada aceita em `agent_calls` (só cresce, fora da
>   auditoria). Criar/cancelar crachá: só o SQL Editor
>   (`agente_criar_chave`, `agente_desligar_chave`).
> - ⚠️ **`_backlog_can_write()` recriada** (aceita o crachá com `backlog`).
> - Scripts: `npm run backlog` (sem `.env.local` usa o agente), `npm run
>   relatos`, `npm run agente:conferir` (só leitura). `fetch` puro, sem
>   dependência (o `npm ci` falha na nuvem por causa do `xlsx`).
> - Ensaio num Postgres 16 local com o Supabase simulado: migração 2× ok,
>   recusas sem crachá / crachá errado / sem escopo / cancelado, tabelas
>   fechadas, scripts de ponta a ponta por um imitador da API. Régua
>   `acesso-do-agente.test.ts` provada quebrando (guarda arrancada; tabela
>   aberta). **Provado no Supabase de verdade em 08/12/2026:**
>   0443 nos dois bancos, crachás gerados pelo dono, ambiente da nuvem
>   "riszon"; `agente:conferir` sem falha na produção (backlog 199 itens, 42
>   relatos) e no treino (130 relatos, backlog recusado); 1 ponto não medido
>   (recusa por escopo na produção). AP200 registrado pelo agente.
> - ✅ **SQL no treino (09/12/2026), instalado e ligado pelo dono:**
>   `supabase/so-no-treino/acesso_sql_do_treino.sql` (só roda no treino; fora
>   de `migrations/`) + `npm run treino:sql` + régua
>   `acesso-sql-do-treino.test.ts` (provada quebrando 6×). Deixa a sessão na
>   nuvem ensaiar e aplicar migração no TREINO. Abre o treino inteiro a quem
>   tem o crachá do treino com o escopo `treino_sql`; riscos e passos do dono
>   em `docs/backlog/ACESSO-DA-NUVEM.md`. Provado no Supabase pelo
>   `agente:conferir` (a porta roda, o ensaio é desfeito, e ela não existe na
>   produção). Não medidos: o limite de 110 s e o `safeupdate` por dentro.

> ## 🧭 0.534.0 — VENDA DIRETA V4, ENTREGA 2: DIVIDIR O PAGAMENTO (24/12/2026; migração 4043, nos dois bancos; AP252)
>
> Pedido e autorização do dono (24/12/2026); plano em
> `docs/comercial/VENDA-DIRETA-V4-PLANO.md` (§3, D2 a D4). EV-444.
> - ⚠️ **A regra da divisão mora em `src/lib/venda-direta-dividida.ts`** (tela e
>   servidor). A venda guarda a forma PRINCIPAL e as vezes
>   (`condicoesDaDivisao`); a forma de cada parte está na parcela. **Ler
>   `direct_sales.payment_method` como "como o cliente pagou" está errado numa
>   venda dividida** (`ehDividida`).
> - ⚠️ 2× na venda dividida pode ser só "não é tudo à vista" (tira o desconto
>   automático, D4), não duas parcelas.
> - ⚠️ **D2:** conclui no 1º recebimento e segue na fila por
>   `partesQueFaltamHoje`; receber parte de venda concluída exige o
>   `installmentId` (`receberNoBalcao`).
> - ⚠️ **D3 (4043):** `payment_installments_method_rule` aceita permuta de quem
>   fecha só ao GRAVAR a parte; trocar depois e receber, só o Gerente. Ao
>   recriar, partir da 4043.
> - Ensaio 16/16 no treino, desfeito (`docs/comercial/ensaio-4043.sql`).
>   ✅ 4043 na PRODUÇÃO (o dono, 26/12/2026, "resultado esperado"; não conferido de fora). Limite: "Trocar a forma de pagamento" abre
>   com uma forma só (a divisão se monta de novo).

> ## 🧭 0.533.0 — VENDA DIRETA: A CAIXA PAGAMENTO NÃO FICA MAIS MUDA (24/12/2026; migração 4042, nos dois bancos; AP254, AP253)
>
> Relato do dono na produção (VD-00030: termo assinado, cartão parcelado 2x, sem
> link, Pix nem dinheiro) e a decisão dele no AP253. EV-443.
> - **Defeito provado no treino:** `save_payment_schedule` apagava as parcelas,
>   e a parcela que já teve cobrança (mesmo cancelada) não pode ser apagada. A
>   troca era recusada DEPOIS de a forma nova ter sido gravada na venda.
> - ⚠️ **Trocar o pagamento deixa parcelas `cancelada` na venda (4042)**: leitor
>   novo de `payment_installments` por venda filtra `status <> 'cancelada'`. Ao
>   recriar `save_payment_schedule`, `apply_sale_benefit_risk`,
>   `_sale_charges_can` ou `direct_sale_can_close`, partir da 4042.
> - ⚠️ **Função da SDR numa unidade = `funcoesNaVendaDireta`**
>   (`src/lib/venda-direta-acesso.ts`; banco: `_sdr_reaches_clinic`): a função
>   dela mora na Franqueadora e `hasRoleInClinic` nunca a vê.
> - ⚠️ **Link do cartão cancelado como parte de outra operação =
>   `links-do-cartao.ts`**; quem chama confere a permissão antes. (Na 0.532.0 a
>   Recepção não conseguia cancelar venda com o link vivo.)
> - Ensaio 19/19 no treino, desfeito (`docs/comercial/ensaio-4042.sql`).
>   **Não visto na tela.** ✅ 4042 no TREINO e na PRODUÇÃO (o dono, 24/12/2026, "resultado esperado"; não conferido de fora).
> - **Não confirmado:** por que a VD-00030 ficou sem o bloco (parcelas que não
>   entraram, ou leitura que falhou). A consulta
>   `docs/comercial/VD-DIAGNOSTICO.sql` responde; a tela passou a dizer qual é.
> - Seguinte: Entrega 2 (0.534.0), autorizada pelo dono em 24/12/2026
>   com seis formas: dinheiro, Pix, cartão, cartão parcelado, boleto e permuta.

> ## 🧭 0451 — VENDA DIRETA: CANCELAR COM MOTIVO (21/12/2026; SUBSTITUÍDA pela venda direta v4, 0.532.0 / 4041)
>
> Pedido do dono (21/12/2026): cancelar a venda direta à vista e com motivo.
> Esta sessão fez a 0451 (`direct_sales.cancel_reason` + porta
> `cancel_direct_sale_with_reason`) e as telas; antes de ir ao `main`, a
> sessão da venda direta v4 entregou o mesmo pedido, mais completo
> (`direct_sale_cancel`, 4041, 0.532.0). Na junção ficaram as telas da v4; o
> código desta sessão (botão, régua e teste) saiu.
> - ⚠️ **A 0451 está aplicada nos dois bancos** (produção pelo dono em
>   21/12/2026, 1·false·true; não conferido de fora) e o arquivo fica no
>   repositório. A porta `cancel_direct_sale_with_reason` existe no banco e
>   **nenhuma tela a usa**: não construir em cima dela; o cancelamento é
>   `direct_sale_cancel` (4041).
> - ⚠️ **DUAS 0451, as duas aplicadas na produção:** esta e a
>   `0451_tempo_de_cadeira…` (outra sessão, 0.530.1). Nenhuma renomeada.
>   Próxima livre do core: **0452**.

> ## 💼 EMPRESARIAL 0.117.0 / 1054 — O VÍNCULO DO DEPENDENTE SEGUE O CPF (21/12/2026; core 0.532.1, sem migração do core; AP248)
>
> Relato do dono (produção): dependente incluída com o CPF errado ficou
> ligada ao prontuário criado por engano; corrigir o CPF no Empresarial não
> mudava o vínculo, e o prontuário certo ficou sem selo e sem desconto.
> - **1054:** gatilho `dependents_follow_cpf` + `_dependent_follow_cpf`
>   (interna). Outro prontuário com o CPF novo → o vínculo passa para ele
>   (histórico encerrado/aberto, selo refeito pelo `dependents_badge`);
>   ninguém com o CPF e o prontuário ligado com o mesmo CPF antigo → corrige
>   o CPF do prontuário; senão nada. Nunca apaga prontuário. A migração
>   acerta quem já está preso (o caso do relato).
> - ⚠️ **Ao recriar `link_dependent` ou mexer no CPF do dependente, partir da
>   1054.** O CPF do titular não é editável (`updateEmployee`).
> - Tela: `updateDependent` devolve `aviso` (`avisoDoVinculo`), mostrado na
>   aba Titulares.
> - Ensaio no treino 16/16 (`scripts/empresarial-ensaio-1054.sql`, desfeito;
>   sem o gatilho, 9 reprovam); acerto dos presos provado à parte; ✅ 1054 no
>   TREINO (1·true·true·0). ✅ 1054 na PRODUÇÃO (o dono, 21/12/2026,
>   1·true·true·0; não conferido de fora: gatilho não aparece pela API). Régua
>   `dependente-segue-o-cpf.test.ts`. Manual do Empresarial 9; EV-442.
>   **Não visto na tela.**
> - ✅ O prontuário criado por engano (PRE-00092) foi apagado na produção a
>   pedido do dono (ele rodou o comando em 22/12/2026, resultado 0; não
>   conferido de fora). Pendente: a VD-00018 (cancelar e lançar de novo).
> ## 🧭 0.532.0 — VENDA DIRETA V4, ENTREGA 1: CANCELAR, MAQUININHA E TERMO (23/12/2026; migração 4041, nos dois bancos; AP250, AP251, AP252)
>
> Pedido do dono; plano e D1 a D4 aprovadas em
> `docs/comercial/VENDA-DIRETA-V4-PLANO.md`. EV-441.
> - ⚠️ **Em qual caso de cancelamento a venda está = `_direct_sale_cancel_mode`
>   (4041)**: direto, desfazer ou distrato. A tela lê por
>   `direct_sale_cancel_check`; não repetir a regra no app.
> - ⚠️ **Porta do cancelamento = `direct_sale_cancel(venda, motivo)`**;
>   `cancel_direct_sale(uuid)` virou casca para o código antigo (recusa venda
>   concluída ou com dinheiro). Ao recriar qualquer uma delas ou
>   `enforce_sale_closed_before_receipt`, partir da 4041.
> - ⚠️ **Salvar pagamento de venda nova = `salvarPagamentoDaVenda`** (troca o
>   termo vivo). Não gravar por `setDirectSaleConditions` direto na tela.
> - O link do cartão parcelado não pago é cancelado junto com a venda.
> - Funciona com o código antes ou depois da migração (cai na porta antiga).
> - Ensaio 27/27 no treino, desfeito (`docs/comercial/ensaio-4041.sql`).
>   **Não visto na tela.** ✅ 4041 na produção (o dono, 24/12/2026, resultado esperado; não conferido de fora).
> - Achado: a SDR não fecha (nem cancela) venda direta de unidade nenhuma (a
>   função dela só existe na Franqueadora); no backlog, com o dono.

> ## 🧭 0.531.0 — COMERCIAL: AVISO DO CARTÃO PARCELADO, ONDE SE RECEBE E A FORMA DO ORÇAMENTO (22/12/2026; sem migração; AP244, AP236, AP215)
>
> - **AP244 (OC-00062):** não existe trava de 7 dias; a regra é a 1ª parcela do
>   cartão parcelado pelo Asaas até o dia 28 (`_card_block_check`, 4013), que no
>   contrato só rodava no aceite. `errosDoBlocoDoCartao`
>   (`src/lib/bloco-do-cartao.ts`, sobre `erroDoBloco`) entra na lista de erros
>   do editor de cobranças, no `save()` do painel e em `savePaymentSchedule`.
>   Só a 1ª parcela do cartão tem data própria (`mudarInicioDoBloco`).
>   ⚠️ **A conta é uma só: `erroDoBloco`** (asaas/parcelado.ts); o aviso saiu do
>   quadro de custo (`CustoDoParcelado` sem `linhas`) para não aparecer em dobro.
>   ⚠️ Suspeita, não medida: que o caso do relato seja o dia 28 (sem os prints).
> - **AP245 = AP247:** a data do acordo ortodôntico foi corrigida pela outra
>   sessão na 0.530.1; AP245 descartado como duplicado. Daqui ficou a régua que
>   varre `src` contra `d{4}` sem barra.
> - Nasceu como 0.530.0 e virou 0.531.0 na junção com o `main` (a 0.530.0 é
>   de Documentos, a 0.530.1 é do tempo de cadeira).
> - **AP236 (OC-00059):** cada botão do caixa da venda direta diz "link do
>   Asaas", "na clínica" ou "sem cobrança" (`ONDE_RECEBE`). Fica do AP236: por
>   que o link do cartão em 2× não saiu (sem a mensagem) e a correção da venda
>   do relato (com o dono).
> - **AP215 (OC-00043):** orçamento sem odontograma e sem o valor de cada
>   procedimento (`?odontograma=nao&valores=nao`; `formaDoOrcamento`).
> - Réguas provadas quebrando (5 quebras, todas reprovadas). Manual 6.5,
>   6.1a e 13g.12; EV-440.
> - ✅ No `main` (PR #33, 22/12/2026). Visto na tela do treino: o aviso do
>   dia 28 e o orçamento. **Não visto:** os botões do caixa (AP236).
> ## 🧭 0.530.0 — DOCUMENTOS, DOC6b2: O ENVIO DA FRANQUIA E DA PARCERIA PELA ZAPSIGN (21/12/2026; migração 5011; Documentos 0.10.0)
>
> Na ficha do franqueado, **Enviar para assinar** em cada documento com modelo
> publicado; **Franquia → Parceiros**, um FRA-12 por parceiro. A porta
> `doc_signature_create_package` confere tudo no banco (quem gere a franquia,
> modelo publicado, processo aberto, COF + 10 dias, campos, qualificação,
> vigência, um envio por documento). Assinado por todos, o PDF vira a versão
> já aceita e a data preenche o processo; falha avisa e a rotina tenta de
> novo. O pacote da franquia segue o sigilo do documento. Versão nova do
> modelo que exige assinatura conta como pendente. ⚠️ **Ao recriar
> `signature_can_view_package`, `signature_cancel_package`,
> `signature_mark_notified` ou a regra `signature_packages_select`, levar o
> ramo da franquia; ao recriar `_doc_checklist_raw` ou `_doc_doc_state`,
> partir da 5011.** Detalhe no bloco DOC6b2 de `docs/documentos/ESTADO.md`.
> Ensaio 37/37, desfeito; ✅ 5011 no TREINO. ⏳ Produção depois do código no
> `main`. Manual 13l.8 e 13l.9; EV-438. Não visto na tela.

> ## 🧭 0.530.1 — PROCEDIMENTOS: O TEMPO DE CADEIRA PELAS SESSÕES; O 1º VENCIMENTO DO ACORDO ORTODÔNTICO (21/12/2026; migração 0451; AP246, AP247)
>
> - **AP246 (OC-00063):** salvar o cadastro do procedimento gravava o tempo
>   de quando a tela abriu (vazio) por cima da soma que o protocolo acabara de
>   gravar; a Precificação dizia "sem tempo de cadeira". **0451**: o banco
>   mantém `procedures.estimated_minutes` = soma das sessões da REDE
>   (`_procedure_network_minutes` + gatilhos em `procedures` e
>   `procedure_sessions`) e acerta os divergentes uma vez. `editProcedure`
>   não grava mais o tempo. ⚠️ **Ao recriar a soma ou os dois gatilhos,
>   partir da 0451.** Ensaio no treino desfeito 6/6, quebrado sem o gatilho;
>   ✅ 0451 no TREINO (0·true·true·false).
> - **AP247:** a data do 1º vencimento do acordo ortodôntico era recusada
>   sempre (regex sem barras); corrigido, sem migração.
> - Régua `tempo-de-cadeira-e-vencimento-ap246-ap247.test.ts`, provada
>   quebrando. Manual 6.3 e 2.8; EV-439. Não visto na tela.

> ## 🧭 0.529.1 — COMERCIAL: O REPASSE NA MARGEM PELO MAIOR ENTRE O NÍVEL E O PADRÃO (20/12/2026; migração 0450; AP241)
>
> - Conferindo a 0449 na tela do treino, a "Restauração em resina 3 faces"
>   caiu de R$ 115,00 (repasse padrão) para R$ 102,00 (Mentor). Os R$ 115,00
>   valem para o dentista sem nível. Decisão do dono: **o maior entre os dois**.
>   **0450** recria só `_estimated_item_payout` (`greatest` entre o nível mais
>   caro e `payout_rate_for(…, null, …)`). ⚠️ **Ao recriar
>   `_estimated_item_payout`, partir da 0450.** Ensaio no treino desfeito
>   (115,00 na restauração; 5000 > 300 continua 5000; quebrado com `least`
>   reprova); ✅ 0450 no TREINO (false·false·true) e na PRODUÇÃO (o dono,
>   21/12/2026, false·false·true; não conferido de fora). Manual 6.5; EV-437.
>   ✅ Visto na tela do treino (21/12/2026, RUT-00037: repasse R$ 115,00 com
>   o texto novo; conta de teste desativada de novo).

> ## 🧭 0.529.0 — DOCUMENTOS, DOC6b1: OS MODELOS DE CONTRATO DA FRANQUIA E DA PARCERIA (20/12/2026; migração 5010; Documentos 0.9.0)
>
> Os 7 modelos (recibo da COF, pré-contrato, contrato, anexo LGPD, termo do
> Asaas, confidencialidade, parceria) com versões no módulo de assinatura
> (`signature_template_versions`): rascunho, aprovação (quem escreveu não
> aprova), publicação dizendo se exige nova assinatura. Nascem só com o
> esqueleto. Campos do envio e a qualificação do franqueado. ⚠️ **O modelo da
> franquia só muda pelas portas `doc_model_*`** (gatilho com a marca
> `risarte.doc_models`); a tela de Assinaturas não o lista. Detalhe no
> `docs/documentos/ESTADO.md` (bloco DOC6b1); manual 13l.7.
> ✅ 5010 no treino e na produção (o dono, 21/12/2026; conferido de fora).

> ## 🧭 0.527.0 — COMERCIAL: O VALOR DO CARTÃO E O REPASSE NA MARGEM (19/12/2026; migração 0449; AP240, AP241)
>
> - **AP241 (OC-00060):** a margem da venda estimava o repasse por
>   `payout_rate_for(procedimento, suggested_provider_id, …)`; sem dentista
>   sugerido não há nível, e procedimento com repasse só POR NÍVEL entrava
>   como R$ 0,00. **0449**: `_estimated_item_payout` (interna, fechada a
>   logados) — sem dentista, o **maior nível** (`payout_rate_by_level` em cada
>   nível ativo da rede/unidade; decisão do dono, 19/12/2026); com dentista,
>   `payout_rate_for` como antes; `no_payout` = 0. Recriadas por cima dela:
>   `_estimated_option_payout_raw`, `estimated_option_payout_by_item` e
>   `_estimated_direct_sale_payout_raw` (a venda direta tinha o mesmo
>   defeito). ⚠️ **Só a ESTIMATIVA mudou**; a apuração na conclusão da sessão
>   segue `payout_rate_for` do dentista que fez. ⚠️ Ao recriar uma das quatro,
>   partir da 0449. Ensaio no treino desfeito: antes 300 (só o procedimento),
>   agora 5000 (o nível mais caro), "sem repasse" 0; provado quebrando.
> - **AP240 (OC-00061):** o cartão do quadro lê `plan_negotiations.final_cents`
>   (o valor salvo). Negociação **devolvida** = valor da rodada anterior; o
>   cartão agora mostra o selo "rodada anterior · falta salvar"
>   (`valorDoCartao`, `src/lib/valor-do-cartao.ts`; decisão do dono).
> - Régua `margem-e-cartao-oc60-61.test.ts`, provada quebrando. Manual 6.5;
>   EV-434. Não visto na tela.
> - ✅ **0449 no TREINO e na PRODUÇÃO** (o dono, 19/12/2026, conferência
>   false·false·true·true; não conferido de fora).

> ## 🧭 0.524.2 — AGENDA, TERMO DE INCLUSÃO E FUNÇÃO DE APOIO NO TREINO (18/12/2026; sem migração; Empresarial 0.116.1; AP234, AP235, AP220)
>
> - **AP234 (OC-00058):** a tela comparava horário como TEXTO e recusava
>   "sala ocupada" quando o atendimento terminava na hora em que o próximo
>   começava. ⚠️ **Conferência de sala na tela = `ocupaASala`**
>   (`src/lib/sala-ocupada.ts`), a mesma régua do banco (0424, sem os
>   encaixes). Régua `sala-ocupada.test.ts`.
> - **AP235 (OC-00042):** o termo de inclusão abre para quem vê a empresa
>   (`canViewEmpresarial`, como o banco); aceitar e cancelar seguem com
>   `canWorkOnCompanies`. Régua `termo-de-inclusao-leitura.test.ts`.
> - **AP220 (OC-00050):** ⚠️ **a função de apoio VAI ao treino** (a 0414 a
>   deixava de fora): `espelharFuncoesDeApoio` copia as coberturas ativas e
>   agendadas (`coberturasParaOTreino`) como cobertura ativa + função
>   `apoio`. Dar, encerrar e cancelar chamam `agendarEspelho`. Ensaio no
>   treino desfeito (o banco aceita; a janela mostra). Régua
>   `espelho-apoio.test.ts`. ⚠️ Quem já tem função de apoio só a recebe no
>   treino na próxima cópia daquela pessoa (ou em "Copiar tudo").
> - Não visto na tela.

> ## 🧭 0.528.0 — PPR+: O CARTÃO DE CRÉDITO RECORRENTE PELO ASAAS (19/12/2026; Asaas 0.37.0, migração 4040; spec docs/integracao-asaas.md seção 29)
>
> ASA4B, 1ª entrega da recorrência ("Cartão antes"), parte 1: a base e o PPR+
> (a Ortodontia e o plano de tratamento vêm na 4040a). O token no cofre; a 1ª
> mensalidade pelo link; as seguintes no vencimento com `payWithCreditCard`
> (token, sem IP); tentativas nos dias 2, 4 e 6; depois Pix e o link para trocar.
> - Sandbox: `scripts/asaas-prova-token-cartao-sandbox.mjs` (perguntas 26 e 29
>   respondidas) e `asaas-4040-cartao-recorrente.integracao.test.ts` 3/3 (o
>   caminho real do servidor: link → pago → token → cobrado no cartão guardado).
> - Treino: 4040 aplica, roda de novo, desfaz e reaplica em CRLF; ensaio 41/41
>   (quebrado: 0/1). Falta: a tokenização liberada pelo Asaas em Cambé e Londrina.
> - ✅ `main` 28e9fc4a = 0.528.0 (19/12/2026); a tela de login da produção mostra 0.528.0.
> - ✅ 4040 na produção (o dono, 19/12/2026): `1 · 5 · 3 · 2 · 3 · 1 · 15 · true · true · true · true · 0 · true`.

> ## 🧭 0.524.0 — PPR+: "MEMBRO DO PPR+ DESDE" (18/12/2026; migração 0448; spec docs/integracao-asaas.md seção 30)
>
> Pedido e aprovação do dono (18/12/2026). Cadastrar quem já era do PPR+ fora
> do riSZon: carência pela data original, fora da venda nova (Painel e meta
> `ppr_adhesions`), sem 1ª mensalidade na assinatura, ativa só com o contrato;
> marcar (Gerente/Admin Master) e corrigir (só Admin Master) com histórico.
> - 0448 no treino: aplica, roda de novo, desfaz (`docs/ppr/desfazer-0448.sql`)
>   e reaplica em CRLF; ensaio `scripts/ppr-ensaio-0448-membro-desde.mjs` 28/28
>   (quebrado: 0/5). Testes `ppr-membro-desde.test.ts`.
> - ✅ 0448 na produção (o dono, 18/12/2026): `4 · true · true · true · true · true`.
> - ✅ `main` 49e60df7 = 0.524.0 (18/12/2026); a tela de login da produção mostra 0.524.0.
> - Versão 0.524.0: a 0.523.0 (DOC5a) já está no `main`;
>   renumerar se outra sessão publicar antes.

> ## 🧭 0.526.1 — DOCUMENTOS: O CHECKLIST DIZ POR QUE O CONTRATO ESTÁ PENDENTE (19/12/2026; sem migração; AP242)
>
> Achado no teste da DOC6a no treino: `_doc_checklist_raw` devolvia o motivo
> do contrato (rescindido, renova sozinho, renovatória), mas a linha do
> checklist só mostrava motivo de normativo, pessoa e equipamento. Agora
> mostra; a ficha do contrato encerrado ou que renova sozinho não conta mais
> os dias para vencer (`semVencimento`), e a do franqueado encerrado não diz
> mais que os documentos estão na unidade. Régua em `documentos-doc6a.test.ts`.

> ## 🧭 0.526.0 — DOCUMENTOS, DOC6a: FRANQUIA E CONTRATOS FIRMADOS (19/12/2026; migração 5009; Documentos 0.8.0)
>
> Franqueado `FQ-` da COF à inauguração, com a **trava dos 10 dias da lei da
> franquia no banco** (`_doc_franchise_guard`); contratos com vigência,
> aditivo, renovação automática e encerramento; a janela da ação renovatória
> da locação; a implantação em 7 etapas; o FRA-09 aceito preenche o termo da
> Central. ⚠️ **Ao recriar `_doc_checklist_raw`, `doc_settings_get`,
> `doc_daily_run` ou `_doc_owner_fits`, partir da 5009.** ⚠️ O sigilo dos FRA
> mudou para Restrito (a equipe da unidade deixa de ver COF, contrato e
> locação). Detalhe no `docs/documentos/ESTADO.md` (bloco DOC6a); manual 13l.
> ✅ 5009 no treino e na produção (o dono, 19/12/2026; conferido de fora).

> ## 🧭 AP238 — O SERVIDOR LOCAL VOLTOU A SUBIR (19/12/2026; sem versão nova, sem migração; correção invisível à equipe)
>
> `src/app/documentos/[id]` (impressão clínica) e `src/app/(app)/documentos/[codigo]`
> (ficha do módulo Documentos) davam a mesma rota com nomes de parâmetro
> diferentes; o `next dev`/`next start` recusavam desde 15/12/2026 (a Vercel
> publicava normal). A pasta da impressão virou `[codigo]`; o endereço não
> muda. ⚠️ **Régua `rotas-dinamicas.test.ts`:** dois nomes de parâmetro no
> mesmo nível, ou duas páginas no mesmo endereço, reprovam a entrega. Detalhe
> no `docs/documentos/ESTADO.md`.

> ## 🧭 0.525.0 — DOCUMENTOS, DOC5b: EQUIPAMENTOS, SAN-04 PELA LEITURA E PAINÉIS (18/12/2026; migração 5008; Documentos 0.7.0)
>
> - Cadastro de equipamentos (`EQ-`) com os laudos de cada um; o que falta
>   cadastrar fica pendente (H12); SAN-04 cumprida pela leitura da Série
>   (H10); comprovante de ciência em PDF; quadros Equipe e Equipamentos nos
>   painéis; equipe e laudos no dossiê, pessoais só com a marcação (H13).
>   Bloco DOC5b no `docs/documentos/ESTADO.md`; manual 13k (e 13h, 13i.4,
>   13j); EV-432.
> - ⚠️ **Ao recriar `_doc_checklist_raw`, `doc_daily_run`,
>   `_doc_snapshot_clinic`, `doc_review_version`, `doc_review_queue` ou
>   `doc_settings_get`, partir da 5008.**
> - Ensaio 67/67, desfeito; ✅ 5008 no treino e na produção (o dono,
>   18/12/2026; conferido de fora). Não visto na tela.

> ## 🧭 0.524.1 — DOCUMENTOS: A FILA DE CONFERÊNCIA E O DOCUMENTO DE PESSOA (18/12/2026; sem migração; Documentos 0.6.1; AP237)
>
> - Achado no teste da DOC5a na tela do treino: a fila "Para conferir" mostrava
>   UMA unidade (`doc_documents.clinic_id`) no documento de quem trabalha em
>   várias. Agora a linha diz de quem é e que vale em todas as unidades da
>   pessoa (`ondeValeNaFila`, `src/lib/documentos/pessoas.ts`; régua em
>   `documentos-doc5a.test.ts`, provada quebrando). Manual 13j.2; EV-430.
> - ⚠️ **Não corrigido aqui:** o aviso de versão devolvida
>   (`doc_review_version`) ainda cita uma unidade. Vai na próxima migração do
>   módulo (5008, DOC5b), que recria a função.
> - Não visto na tela depois da correção (o treino publica a partir do `main`).

> ## 🧭 0.523.0 — DOCUMENTOS, DOC5a: OS DOCUMENTOS DE CADA PESSOA DA EQUIPE (18/12/2026; migração 5007; Documentos 0.6.0)
>
> CRO, ASO, vacinação e contratos por pessoa (a ficha do Risartano), com uma
> linha por tipo no checklist ("7 de 8 em dia"), a tela Equipe, Meus
> documentos e o sigilo "pessoal" com permissão própria. Nasce **em
> implantação** (não muda a nota) e com as permissões desligadas. Detalhe,
> avisos para a próxima sessão e provas em `docs/documentos/ESTADO.md`.
> ✅ 5007 no treino e na produção (o dono, 18/12/2026; conferido de fora). Não visto na tela.

> ## 🧭 0.522.1 — POPs: QUEM ERRA A PERGUNTA RELÊ (17/12/2026; sem migração; Documentos 0.5.1; AP233)
>
> Achado testando a DOC4b no treino publicado: depois de errar a pergunta de
> verificação, a pergunta voltava sem a pessoa rolar o documento de novo (a
> subida suave deixava o fim à vista quando a tela voltava a vigiá-lo). Agora
> sobe de uma vez antes. Teste completo na tela em `docs/documentos/ESTADO.md`.

> ## 🧭 0.522.0 — DOCUMENTOS, DOC4b: A UNIDADE ADOTA, A PERGUNTA E A LEITURA NOS PAINÉIS (17/12/2026; migração 5006; Documentos 0.5.0)
>
> A unidade adota cada POP da rede por revisão (permissão nova, nasce sem
> papel) e escreve a seção "Na unidade"; a pergunta de verificação é
> obrigatória no documento crítico e a leitura só conta depois do acerto;
> SAN-03 fica em dia pelos normativos da Série publicados, adotados e com a
> revisão em dia; a revisão vencida entra na nota (uma linha por tipo
> normativo); leitura nos painéis da unidade, da rede e da ficha; colunas de
> leitura na fotografia. `_doc_checklist_raw` recriada a partir da 5004.
> Ensaio 43/43; EV-426; manual 13i.1 a 13i.5. Detalhe em
> `docs/documentos/ESTADO.md`. 5006 nos dois bancos (produção pelo dono em
> 17/12/2026; conferido de fora). Falta o PR e o teste na tela.

> ## 🧭 0.521.2 — DOCUMENTOS: A FICHA DO POP VOLTA A ABRIR (16/12/2026; migração 5005; Documentos 0.4.1; AP229)
>
> Achado testando a DOC4a no treino: a regra de leitura das tabelas `doc_norm_*`
> chamava uma função fechada para o usuário logado, e a ficha abria 404. A 5005
> troca por uma porta aberta (`doc_norm_i_edit`). Detalhe e o teste na tela em
> `docs/documentos/ESTADO.md`. 5005 nos dois bancos (produção pelo dono em
> 17/12/2026, true·false·0·5; conferido de fora).
> ## 🧭 0.521.1 — O DETALHE DO CANCELADO MOSTRA QUEM DESMARCOU (16/12/2026; sem migração)
>
> Achado no teste na tela do treino da 0.520.0: a linha "Quem desmarcou" não
> aparecia no detalhe do agendamento, com o banco gravado certo. Era corrida:
> a leitura ficava no mesmo efeito das sessões, que roda de novo quando elas
> chegam e descartava a resposta. Agora tem efeito próprio (régua em
> `sala-cancelamento-envio.test.ts`, provada quebrando).

> ## 🧭 0.521.0 — DOCUMENTOS, DOC4a: POPs E ORIENTAÇÕES (16/12/2026; migração 5004; Documentos 0.4.0)
>
> A rede escreve (no formato do manual, ou com o arquivo pronto), envia para
> revisão (opcional) e aprovação, e publica para um **público que é uma
> regra** (funções + lugares); cada pessoa lê e confirma "Li e entendi" por
> revisão, em 15 dias, com lembrete aos 10 e aviso ao Gerente no atraso.
> Quem escreveu, editou ou enviou não aprova (no banco). Revisão periódica
> com aviso aos 60/30 dias e "Revisado, sem mudanças". "Para ler" no menu de
> quem não tem o módulo e no portal (G1). Pacote inicial de 16 rascunhos.
> Normativo fora do checklist (`_doc_checklist_raw` recriada a partir da
> 5002). Ensaio 47/47; EV-424; manual 13i. Detalhe em
> `docs/documentos/ESTADO.md`. 5004 na produção (o dono, 16/12/2026,
> 8·16·16·2·0·0; conferido de fora). Falta: PR e teste na tela.

> ## 🧭 0.520.0 — CHAMAR EM OUTRA SALA, QUEM DESMARCOU E O ANDAMENTO DO ENVIO (16/12/2026; migração 0447)
>
> **Triagem dos relatos de 16/12 (OC-00055, OC-00053, OC-00054; AP225, AP227,
> AP226; decisões do dono no mesmo dia).**
> - **Chamar em outra sala (AP225).** O banco já chamava numa sala escolhida
>   (`call_attendance_with_room`, 0424); a tela só oferecia ao agendamento sem
>   sala. Agora a sala marcada ocupada (`ROOM_BUSY`) abre **Em qual sala?**, e o
>   menu do cartão em espera tem **Chamar em outra sala**. As salas vêm de
>   `rooms_for_call` (0447): em atendimento, **reservada** (outro agendamento no
>   mesmo horário — o gatilho `check_appointment_conflict` recusaria) ou livre;
>   só a livre se escolhe. O encaixe passa por cima da reserva, como no gatilho.
> - **Quem desmarcou (AP227).** ⚠️ **Cancelar exige a origem** (paciente,
>   clínica, comercial; motivo opcional): `appointments.cancel_origin`,
>   `cancel_note`, `cancelled_at`, `cancelled_by` e o gatilho
>   `appointments_cancel_origin_guard` (`security invoker`, só cobra de quem
>   cancela pela API: CANCEL_ORIGIN_REQUIRED). ⚠️ **Função nova que cancele
>   agendamento: ou é `security definer`, ou grava a origem.** Tela nova que
>   cancele usa `CancelarAgendamentoDialog` (a régua reprova
>   `updateAppointmentStatus(…, "cancelled")` sem a origem). Aparece no detalhe
>   do agendamento e em Relatórios (sem origem = "Sem registro").
> - **Envio de arquivos (AP226).** `src/components/envio-de-arquivos.tsx`:
>   andamento "Enviando 2 de 5" com barra, aviso do escolhido e não salvo e
>   aviso do navegador ao sair — na avaliação, na ficha clínica e nos pedidos do
>   prontuário; "Enviando…" no botão de cinco telas de um arquivo só. O que
>   falha fica na lista para tentar de novo.
> - ⚠️ **O código aguenta a janela da publicação** (sem a 0447, cancela sem a
>   origem e lista as salas como antes). Ordem: o código no `main` primeiro,
>   depois a 0447 nos bancos — com a 0447 e o código antigo, cancelar
>   quebraria.
> - Ensaio no treino 12/12 (desfeito). Régua
>   `sala-cancelamento-envio.test.ts`, provada quebrando. Não visto na tela.
>   ✅ 0447 no treino e na PRODUÇÃO (o dono, 16/12/2026, 4·true·1·false; não
>   conferido de fora). OC-00053, OC-00054 e OC-00055 respondidos; AP225–AP227
>   fechados.

> ## 🧭 0.519.1 — DOSSIÊ: EM RENOVAÇÃO QUE AINDA VALE NÃO SAI COMO VENCIDO (16/12/2026; sem migração)
>
> **AP228**, achado no teste da DOC3 no treino. `planoDoDossie(itens, hoje)`
> marca `ja_venceu` pela validade contra o dia do dossiê (`todayInBrazil()`);
> o índice só diz "venceu em" com ele, e o anexo do documento em renovação sai
> "Versão em vigor" antes do vencimento. As notas do índice não repetem mais o
> rótulo da situação. EV-422; manual 13h. Testes provados quebrando. No `main`
> (PR #16) e visto no treino publicado em 16/12/2026: o dossiê dos Bombeiros
> diz "Em renovação · válido até 13/02/2027" e "Versão em vigor". AP228 fechado.

> ## 🧭 0.519.0 — DOCUMENTOS, DOC3: PAINÉIS E NOTA (16/12/2026; migração 5003; Documentos 0.3.0)
>
> Plano aprovado com F1–F7 (`docs/documentos/DOC3-PLANO.md`); estado no
> `docs/documentos/ESTADO.md`. A nota de conformidade é do banco
> (`_doc_score_of` sobre o checklist), com fotografia diária e retrato de hoje
> gravados pela rotina das 8h; painel da unidade, painel da rede (permissão
> nova `acao.documentos.painel_rede`, sem papel), dossiê de fiscalização em PDF
> e "quem fiscaliza" por tipo. ⚠️ **`doc_daily_run` recriada na 5003**: ao
> recriar, partir dela. Ensaio no treino 37/37, desfeito; 5003 no treino e na produção (o dono,
> 16/12/2026, 15·86·39·true·1·0; conferido de fora).
> Não visto na tela. (Era 0.518.0; virou 0.519.0 na junção com o `main`.)

> ## 🧭 0.518.0 — EMPRESA COM CAEPF SAI PELO ASAAS NO DOCUMENTO CERTO (16/12/2026; Empresarial 0.116.0, Asaas 0.36.0, migração 4035)
>
> **OC-00052 (produção) / AP224.** A mensalidade da empresa de produtor rural
> voltava do Asaas com "CPF/CNPJ inválido": o documento era um **CAEPF
> cadastrado com o tipo CNPJ** (o padrão da tela, que só conferia o tamanho).
> A regra do CAEPF (decisão 4 da 4023: CNPJ da matriz, senão o CPF do
> responsável — confirmada pelo dono em 16/12) só vale com o tipo CAEPF.
> ⚠️ **`validateDocument` confere os dígitos** de CNPJ, CAEPF (`isValidCaepf`)
> e CPF, e diz quando o CNPJ é um CAEPF (cadastro, aba Documentos, planilha):
> empresa antiga com documento errado só salva os Dados Gerais depois de
> corrigir. ⚠️ **"Tentar de novo" lê de novo quem paga** (`corporate_charge_retry`,
> 4035): ao recriar, partir da 4035. `corporate_charge_prepare` devolve
> `documento_invalido` (inserido por âncora, que aceita CRLF: o treino estava
> gravado assim). A Central lista `documento_invalido` (no treino, 7 empresas
> de teste). Ensaio 8/8 (`docs/asaas/ensaio-4035.sql`), desfeito; ✅ 4035 no
> TREINO (true·true·true·0·true). ⏳ Falta: PR, a 4035 na produção pelo dono e
> o "Tentar de novo" na cobrança da empresa do relato depois de trocar o tipo
> para CAEPF. Não visto na tela.

> ## 🧭 0.517.2 — A OBSERVAÇÃO DA CONTA A PAGAR APARECE + VARREDURA DOS RELATOS (16/12/2026; sem migração)
>
> **OC-00038:** a observação gravada ao lançar a conta a pagar (`payables.notes`,
> já lida em `PayableView.notes`) não aparecia em tela nenhuma; agora sai na
> linha da conta, abaixo de "lançada por" (`payables-board.tsx`). Manual 2.3,
> EV-416. Não visto na tela. ⏳ No branch, aguarda PR/merge; o OC-00038 fica
> aberto até ir ao ar.
>
> **Varredura dos relatos (pedido do dono), produção e treino:** dos 37 em
> aberto/em análise ficaram 6 — os defeitos reais OC-00051 (AP209), OC-00050
> (AP220), OC-00035 (AP213), OC-00178 treino (AP189), OC-00199 treino (AP200) e
> o OC-00038. Itens novos AP209–AP222 (AP218, AP221 e AP222 são tarefas do
> dono). ⚠️ `backlog -- ligar` sem `--banco-do-relato` liga o relato do TREINO:
> para relato da produção, `--banco-do-relato producao` (o OC-00047 do treino
> ficou ligado ao AP218 por engano, anotado no item).
> ⚠️ **Renumerada de 4034 para 4035 na junção com o `main`** (16/12/2026): a 4034 é
> o MED do Pix, da sessão do Asaas, já na produção. No treino a minha foi
> registrada como `4034_asa5_caepf_do_empresarial_no_asaas.sql` (linha órfã no
> registro; a 4035 é idempotente e reaplicada por cima).

> ## 🧭 0.517.1 — DOCUMENTOS: A CONFIRMAÇÃO DIZ O QUE ACONTECEU (16/12/2026; sem migração; Documentos 0.2.1)
>
> Achado no teste da DOC2 na tela: devolver uma versão mostrava só "Feito.".
> `DialogoDeMotivo` ganhou `sucesso` (obrigatório): cada uso diz o que
> aconteceu (devolver, pedir/recusar/desfazer o "não se aplica").

> ## 🧭 0.517.0 — DOCUMENTOS, DOC2: VALIDADE E ALERTAS (15/12/2026; migração 5002; Documentos 0.2.0)
>
> Plano aprovado com E1–E7 (`docs/documentos/DOC2-PLANO.md`); estado no
> `docs/documentos/ESTADO.md`. Situações novas no checklist (em dia, a vencer, em
> renovação, em conferência, devolvido), conferência pela franqueadora dos tipos
> de peso 5 (vale a versão anterior enquanto isso), protocolo de renovação (90
> dias), responsável por item, rotina diária de avisos `risarte-docs-daily` (um
> aviso por fato, só para quem vê o módulo), tela Vencimentos e aba Documentos
> no sino. Catálogo: 8 tipos novos, FRA-13 = seguro, FRA-15 inativo, RAD-12 só
> com raio X extraoral (RDC 1.002/2025, art. 16). ⚠️ **A permissão do banco virou
> conta por pessoa** (`_doc_user_can`, `_doc_user_clinic_ids`); `doc_can` e
> companhia são atalhos para quem chama. Ao recriar, partir da 5002. Ensaio no
> treino 39/39, desfeito; 5002 aplicada no treino e na produção (o dono, 15/12/2026; conferido de fora).
> ✅ Testado na tela do treino em 16/12/2026 (bloco DOC2 no ESTADO do módulo).

> ## 🧭 0.514.1 — DOCUMENTOS: O BOTÃO "NOVA VERSÃO" DA FICHA (15/12/2026; sem migração)
>
> Achado no teste da DOC1 na tela do treino: na ficha do documento o botão
> "Nova versão" ficava no cabeçalho escuro com `variant="outline"` e aparecia como
> uma caixa branca vazia (a mesma armadilha do botão "Painel" de 10/09/2026).
> `EnviarDocumento` ganhou `noCabecalho`, que usa `BOTAO_NO_CABECALHO`. O resto
> do teste passou (bloco no `docs/documentos/ESTADO.md`); achado AP223 no backlog.

> ## 🧭 0.514.0 — MÓDULO DOCUMENTOS, DOC1: O ALICERCE (15/12/2026; migrações 5000 e 5001; Documentos 0.1.0)
>
> O módulo de gestão de documentos da rede, primeira etapa (planos aprovados:
> `docs/documentos/DOCUMENTOS-PLANO.md` e `DOC1-PLANO.md`; estado do módulo em
> `docs/documentos/ESTADO.md`). Checklist da unidade calculado pelo banco,
> envio com versões que nunca se apagam, ficha pelo código `DOC-`, tipos de
> documento configuráveis pela tela (103 da pesquisa, como proposta),
> características da unidade, "não se aplica" aprovado pela franqueadora e
> busca. Função nova **Qualidade e Conformidade (Franqueadora)**, fora dos
> pacientes. ⚠️ **A faixa 5000+ é do módulo** (regra 1 do CLAUDE.md).
> ⚠️ **Nasce só com o Admin Master** (D2: nenhuma permissão com papel).
> ⚠️ Ao recriar `user_full_access_clinic_ids` ou `role_allowed_for_clinic`,
> partir da 5001. Ensaio no treino 31/31 (desfeito); 5000 e 5001 aplicadas no
> TREINO e na PRODUÇÃO (o dono, 15/12/2026; conferido de fora). **Falta:**
> juntar o PR e o teste na tela. Manual 13h. Não visto na tela.

> ## 🧭 0.513.0 — INICIAR FOLLOW-UP ENCERRA A APRESENTAÇÃO (15/12/2026; migração 0446; AP207)
>
> **Defeito (achado no AP206):** `commercial_start_followup` (0155), o item
> "Iniciar follow-up" do menu do cartão, levava o cartão para Follow-up sem
> encerrar o atendimento. Arrastar para Follow-up (`commercial_set_stage`,
> 0293) já encerrava.
>
> - **Banco (0446):** a função foi recriada a partir do corpo em vigor, com a
>   mesma regra do `commercial_set_stage`: acha a apresentação comercial do
>   cliente "em atendimento" e chama `update_attendance(…, 'done')`. A espera
>   não é tocada; "quem chamou conclui" vale (NOT_CALLER desfaz tudo); não
>   exige resumo. Assinatura e permissões iguais. Não mexe em dado.
> - **Tela:** nada muda; `startFollowup` já traduz a recusa (`mapError`).
> - **Provas:** ensaio no treino em transação desfeita 11/11
>   (`docs/comercial/ensaio-0446.sql`; sem a migração, 2 falham); régua
>   `follow-up-encerra-a-apresentacao.test.ts`, provada quebrando. ✅ 0446 no
>   TREINO (1·true·false·true·0). ✅ No `main` pelo PR #9 (15/12/2026).
>   ✅ **0446 na PRODUÇÃO** (o dono, 15/12/2026, "resultado esperado"; não
>   conferido de fora). ✅ **Visto na tela do treino** (15/12/2026, Consultor
>   de teste): iniciar a apresentação e clicar em Iniciar follow-up → "Follow-up
>   iniciado.", cartão em Follow-up, atendimento `done` por quem chamou. Não
>   visto: a tela de Atendimento da recepção.
>
> ## 🧭 0.512.0 — FINALIZAR A APRESENTAÇÃO LIBERA O LUGAR E EXIGE O RESUMO (14/12/2026; migração 0445; AP206, correção)
>
> **Pedido do dono (14/12/2026):** o cliente tem de sair de "Em atendimento"
> quando a apresentação TERMINA, não só no aceite (o cliente pode demorar a
> aceitar, e o lugar precisa ficar livre). E o resumo é exigido SEMPRE para
> finalizar ("deixar para depois é fácil ninguém preencher mais o resumo").
>
> - **Tela:** botão **Finalizar apresentação** na aba Apresentação do cockpit
>   (`presentation-workspace.tsx`), só com a apresentação acontecendo. A ação
>   `finishPresentation` salva e chama `commercial_set_stage('apresentado')`,
>   que já concluía o atendimento (0293). O item do quadro "Marcar como
>   apresentado" virou "Finalizar apresentação". Regra pura em
>   `src/lib/finalizar-apresentacao.ts`.
> - **Banco (0445):** gatilho `commercial_cards_finish_requires_summary` em
>   `commercial_cards` recusa a PASSAGEM para `apresentado` sem resumo
>   (`SUMMARY_REQUIRED`). Follow-up, cancelado e perdido não exigem. Não mexe
>   em dado. O gatilho do aceite (0444) continua, como rede de segurança.
> - **Provas:** ensaio no treino em transação desfeita 10/10
>   (`docs/comercial/ensaio-0445.sql`; sem a migração, 4 falham); régua
>   `finalizar-apresentacao.test.ts`, provada quebrando (2 falham). ✅ 0445 no
>   TREINO (1·1·false·0). ✅ No `main` pelo PR #8 e **0445 na PRODUÇÃO** (o
>   dono, 14/12/2026, "resultado esperado"; não conferido de fora). Falta o
>   dono testar na tela. **Não visto na tela.**
> - ⚠️ Com o código no ar antes da 0445, o cockpit e o quadro já exigem o
>   resumo pelo servidor do app; o banco passa a recusar quando a 0445 rodar.
> - Não finaliza quem não chamou o cliente (regra "quem chamou conclui"): a
>   tela diz isso. Complemento (AP64): o botão não aparece no modo complemento.

> ## 🧭 0.511.0 — O ACEITE DA NEGOCIAÇÃO ENCERRA A APRESENTAÇÃO (11/12/2026; migração 0444; AP206)
>
> Relato do dono (produção, Cambé): uma apresentação comercial iniciada em 09/12 seguia
> "Em atendimento há 49h", com a negociação aceita. O atendimento só era encerrado pelo
> cartão (apresentado, follow-up, cancelado, perdido) ou pela venda concluída (0293); o
> aceite não mexia nele, e a etapa gravada do cartão continua "acontecendo agora" (a coluna
> Fechamento é calculada).
>
> - **0444:** gatilho `plan_negotiations_accept_ends_presentation` (função
>   `negotiation_accept_ends_presentation`): quando a negociação PASSA a `aceita`, conclui a
>   apresentação comercial em atendimento do cliente, também quando quem aceita não chamou
>   (ramo NOT_CALLER, como na 0293). Nunca derruba o aceite. Voltar a "em negociação" não
>   reabre o atendimento (decisão do dono). Não mexe em dado ao rodar.
> - ⚠️ Ao recriar `update_attendance`, lembrar que três caminhos dependem do erro
>   `NOT_CALLER`: a venda concluída (0293), o aceite (0444) e o funil.
> - **Provado:** `check-migrations 0444`; ensaio no treino em transação desfeita
>   (`docs/comercial/ensaio-0444.sql`) 10/10, e 5 falham sem a migração; régua
>   `aceite-encerra-a-apresentacao.test.ts`, 6 quebras, 6 reprovadas; 0444 aplicada no
>   TREINO (conferência 1 · 1 · false) e na PRODUÇÃO (o dono, 11/12/2026, 1 · 1 · false;
>   não conferido de fora); no `main` pelo PR #7. **Não provado:** nada visto na tela; o aceite pela
>   tela não foi exercitado; não lido no banco da produção.
> - Atendimento já preso se encerra pelo botão Concluir do quadro. A `LATEST_MIGRATION`
>   passou de 0442 para 0444 (a 0443, do acesso da nuvem, não tinha bumpado).

> ## 🧭 0.510.0 — O CONTRATO ANTIGO PASSA PARA A REGRA NOVA; A ENTRADA TEM MEIO PRÓPRIO (11/12/2026; migração 4033; AP201, relatos OC-00045 e OC-00046)
>
> O dono testou a 0.509.0 na produção e o contrato dos relatos seguia "Fora do Asaas (balcão)":
> era contrato antigo (cartão na maquininha), que a 4032 deixa como está. A 4033 cria a porta
> `negotiation_to_new_rule` (contrato sem assinatura, sem recebimento, sem cobrança viva e sem
> documento em assinatura) e a tela ganhou o botão na aba Negociação, o aviso na aba Fechamento
> e o campo "Como a entrada é paga" (obrigatório no cartão parcelado pelo Asaas). Detalhe, o
> provado e o não provado em `docs/asaas/ESTADO.md` (bloco "AP201, 2ª parte"). Arquivos do
> núcleo tocados (aditivo): painel de negociação, carregador, `proposta-de-pagamento.ts`,
> `payment-schedule-actions.ts`, cockpit do Comercial, manual 6.5. Não visto na tela.

> ## 🧭 0.509.0 — O CARTÃO DO CONTRATO PELO ASAAS (09/12/2026; migração 4032; AP201, relatos OC-00045 e OC-00046)
>
> ✅ **No `main` desde 11/12/2026 (PR #5); a 4032 está nos dois bancos.** No contrato novo o cartão é cobrado pelo link do Asaas, o parcelado
> na maquininha sai, e quando quem confirma é o Asaas os dois passos do pagamento no
> Fechamento ficam sem botão. Detalhe, o que foi provado e o que falta em
> `docs/asaas/ESTADO.md` (bloco AP201). Arquivos do núcleo tocados (aditivo): painel de
> negociação e de fechamento, `cobrancas-da-venda`, manual 6.5.

> ## 🧭 0.508.0 — A MENSAGEM DO CENTRO DE PLANEJAMENTO INTEIRA (04/12/2026; migração 0442; relato OC-00034)
>
> - **Defeito (OC-00034, produção, Londrina):** a mensagem que o Planner deixa ao devolver um caso (1.255 caracteres no relato) existia só no corpo do aviso, e a lista de Notificações cortava em uma linha (`truncate`). Agora `MensagemLonga` (`src/components/mensagem-longa.tsx`) fecha em duas linhas e abre com "Ver mensagem completa"; regra em `mensagemPrecisaAbrir` (`src/lib/mensagem-longa.ts`).
> - **0442:** `journey_phase_history.return_reason`, gravada por `notify_case_returned` (recriada a partir da 0316) na passagem de fase aberta; as devoluções em aberto receberam a mensagem do aviso já enviado. `coordinator_panel` recriado a partir da 0439 só com o campo `motivo` na fila "planejamento" (régua: igual à 0439 fora isso). ⚠️ **Ao recriar `coordinator_panel` ou `notify_case_returned`, partir da 0442.**
> - Régua `mensagem-do-planejamento-oc-00034.test.ts`, provada quebrando. 0442 no treino (1 devolução aberta preenchida). Visto na tela no treino (Admin de teste): a fila do painel com a mensagem e o "Ver mensagem completa" nas Notificações. Não visto como Coordenador nem com a mensagem longa no painel.

> ## 🧭 0.507.0 — A ABA CLÍNICO DA FICHA VIROU RESUMO, ETAPA 3 DO COCKPIT (02/12/2026; sem migração)
>
> Fecha o pedido do dono: "tem duas telas que podem ser feito o atendimento do coordenador clínico". As três etapas do redesenho estão entregues.
> - **A avaliação se faz só no cockpit** (`/avaliacao/[clientId]`). Na ficha, a `ClinicalSection` recebe `canEdit={false}` e `canSendToPlanning={false}` para todos: consentimento, rodadas (com o filtro por rodada), fotos e exames e considerações, só leitura. No alto da aba, o quadro "Resumo da avaliação, só para consulta", o botão **Abrir avaliação** (Coordenador e Admin) e as linhas "Ortodontia indicada" (`carregarIndicacaoDeOrtodontia`, `src/lib/ortodontia/indicacao-loader.ts`) e "PPR+ sugerido".
> - **O que continua na aba:** a anamnese (editável pelo Coordenador), as informações complementares ao Planner e "Imagens do prontuário" (captura da câmera).
> - ⚠️ A `ClinicalSection` ficou com o código de edição sem uso (upload, gravação, envio, iniciar reavaliação): item no backlog para limpar. A régua `odontograma-diagnostico.test.ts` ainda lê um trecho dela.
> - `certificacao.ts`: o item "Consentimentos registrados" aponta para o cockpit. Régua `ficha-clinico-resumo.test.ts`.
> - Visto na tela no servidor local contra o treino (Admin de teste, LDN-00023): o quadro, o botão, o filtro por rodada e nenhum botão de edição. **Não visto** como Coordenador, Planner nem Gerente.

> ## 🧭 0.506.0 — SUGERIR PPR+ NA AVALIAÇÃO, ETAPA 2 DO COCKPIT (02/12/2026; migração 0441)
>
> Pedido do dono: "deve ter como sugerir também o PPR+, assim como ortodontia".
> - **No banco (0441):** `clinical_evaluations.ppr_suggested/_note/_by/_at` e a porta `set_evaluation_ppr_suggestion` (espelho da 0333): só o Coordenador da unidade ou o Admin, na rodada aberta; recusa quem já participa (`PPR_ALREADY_MEMBER`; desfazer pode), cliente de outra unidade e rodada com o diagnóstico finalizado. Sem tabela nova.
> - **No cockpit:** quadro `ppr-suggestion-block.tsx` ao lado do "Indicar ortodontia" (`id="sugerir-ppr"`); "Já participa" para quem é do programa; item "PPR+" na barra de conclusão (nunca pendência).
> - ⚠️ **Quem vê a sugestão = `sugestaoDePprQueVale`** (`src/lib/ppr/sugestao.ts`): a mais recente, só enquanto o cliente não participa. O Consultor (`comercial/[clientId]/page.tsx`, faixa verde) e a ficha ("Precisa de atenção") usam a mesma regra e o mesmo carregador (`sugestao-loader.ts`). Sem aviso no sino (decisão do dono).
> - ⚠️ **A leitura da sugestão é À PARTE** das rodadas (`carregarSugestoesDePpr`): não pôr `ppr_suggested` no select do `evaluation-loader.ts` — sem a 0441 num banco, as rodadas inteiras parariam de abrir (régua `ppr-sugestao.test.ts`).
> - Ensaio no treino `scripts/ppr-sugestao-ensaio-0441.mjs`: 9/9 em transação desfeita (sugere, guarda, desfaz, recusas). **Não medido:** a leitura pelo Consultor de teste (ele não alcança unidade com cliente em avaliação) e a rodada finalizada (a 0310 não deixa simular).
> - Visto na tela no servidor local contra o treino (Admin de teste): o quadro, o "Já participa", salvar, a faixa no cockpit do Consultor, a linha na ficha e desfazer (a sugestão de teste em LDN-00023 foi desfeita; fica só o registro na auditoria). **Não visto** com a conta de um Coordenador nem de um Consultor.
> - ✅ 0441 nos dois bancos (treino por `apply-migrations --ate 0441`; produção pelo dono em 02/12/2026, conferência 4 · 1 · 1 · false; não conferido de fora). Publicado depois da migração.
> - **A seguir:** Etapa 3 (a aba Clínico da ficha vira resumo com o botão para o cockpit).

> ## 🧭 0.503.0 — COCKPIT DE AVALIAÇÃO REDESENHADO, ETAPA 1 (02/12/2026; sem migração)
>
> Pedido do dono: a tela do Coordenador estava confusa, longa e duplicada; o odontograma e o "indicar ortodontia" não eram achados. Plano em 3 etapas aprovado; esta é a 1.
> - **A tela `/avaliacao/[clientId]` em três partes:** cabeçalho do paciente (fase, consentimento, alertas da anamnese, **Programas**), quatro áreas (`cockpit-areas.tsx`: Anamnese, Exame clínico, Fotos e exames, Plano; as quatro ficam montadas, a área vai no `?area=`) e a barra de conclusão com o botão de envio. O roteiro de passos (`step-guide.tsx`, `guidance-dialog.tsx`) saiu; virou consulta no botão Roteiro (`roteiro-dialog.tsx`).
> - ⚠️ **O que falta na avaliação = `pendenciasDaAvaliacao`** (`src/lib/avaliacao-pendencias.ts`, pura): só a anamnese trava (a trava de verdade continua no servidor); o resto é lembrete; "ortodontia não indicada" conta como feito. A área inicial é `areaInicial`.
> - **Programas do cliente** (`programas-do-cliente.tsx`): PPR+ sempre (participa, já participou, não participa), Empresarial com o nome da empresa, Ortodontia, Indica +Risos (`programas-loader.ts`, só para quem pode ver o Indica; falha vira ausência).
> - **Indicar ortodontia** no alto do Exame clínico; o odontograma com os 4 passos escritos. A regra não mudou: marcar e indicar só nas Fases 2 e 6 (`podeSugerirOdontograma`); fora delas a tela explica.
> - ⚠️ **O `<main>` do app não é quem rola:** `sticky` não prende. O cockpit trava a altura na tela larga (`xl:h-[calc(100dvh-…)]`) e rola por dentro.
> - ⚠️ Página de servidor não passa ícone (função) para componente de navegador: `Ferramenta` mora em arquivo sem "use client".
> - Fora do fluxo, o cockpit não tem mais o filtro por rodada da `ClinicalSection`; `AudioBlock` (`clinical-tools.tsx`) ficou sem uso.
> - Visto na tela no servidor local contra o treino (Admin de teste; 1440px e 375px): reavaliação com PPR+, cliente no Centro de Planejamento, as quatro áreas. **Não visto:** o odontograma editável e o envio (o Coordenador de teste não tem cliente nas Fases 2/6 no treino). E2E `02-avaliacao.spec.ts` ajustado e não rodado.
> - **A seguir:** Etapa 2 (sugerir PPR+, migração nova) e Etapa 3 (aba Clínico da ficha vira resumo com o botão para o cockpit).

> ## 🧭 0.506.1 — ATENDIMENTO: O CONCLUÍDO SEM SELO DE PENDENTE (02/12/2026; sem migração; relato OC-00029)
>
> - **Defeito (OC-00029, produção, Cambé):** o agendamento de 30/11 concluído em 02/12 seguia com "Pendente desde 30/11" e card vermelho na coluna Concluídos. O selo usava só a data; agora usa a mesma regra do aviso do topo (em aberto = `scheduled`/`confirmed`): `pendenteDesde` em `src/lib/appointments.ts`. Régua `pendente-desde-oc-00029.test.ts`, provada quebrando.
> - Triagem do mesmo dia: **OC-00028** (fase não mudou na chegada) não é defeito — o agendamento era Revisão; só a chegada a uma Avaliação leva da fase 1 à 2 (o cliente foi para a fase 3 ao concluir a avaliação). **OC-00195** (treino) dúvida — Londrina não tinha agendamento em 02/12 no treino.

> ## 🧭 0.502.1 — O PEDIDO DE AGENDAMENTO NA ABA AGENDA DO SINO (01/12/2026; sem migração)
>
> - **Achado no teste pela tela da 0.502.0** (treino, Coordenador e Recepcionista de teste da Unidade Teste): o aviso "Pedido de agendamento: <cliente>" caía em **Outras** nas Notificações. Agora cai em **Agenda** (`categorizeNotification`, `src/lib/notifications.ts`), pelo COMEÇO do título e antes das regras por palavra: o nome do cliente vem depois dos dois-pontos e é livre ("Ana Comercial" cairia no Comercial). Régua em `notifications.test.ts`, provada quebrando.
> - Teste pela tela da 0.502.0 (servidor local contra o treino): o botão, a recusa do 2º pedido do dia, o aviso âmbar da Agenda e o formulário preenchido para a Recepção. Agendar pela tela não foi feito (o cliente de teste é de ortodontia; a saída do aviso foi provada no ensaio).

> ## 🧭 0.502.0 — RELATO OC-00194: PEDIR O HORÁRIO À RECEPÇÃO (01/12/2026; migração 0440)
>
> - **O defeito (confirmado):** no Painel do Coordenador, "Agendar" levava a `/agenda?cliente=…&tipo=…`, mas a Agenda só abre o formulário para quem agenda (Recepção e SDR; `canSchedule`). O Coordenador e o Gerente caíam numa Agenda sem nada. A regra (só a Recepção agenda) ficou.
> - **A correção (opções A + C aprovadas pelo dono):** para quem vê o painel e não agenda, o botão vira **Pedir à recepção** (`acoesParaQuem` em `src/lib/painel-coordenador.ts`; `podeAgendar` na `page.tsx`, mesma regra da Agenda). A porta `request_scheduling_from_reception` (0440, guarda `_painel_coord_pode`) avisa as recepcionistas ativas da unidade ("Pedido de agendamento: <cliente>", link para a Agenda com cliente e tipo), uma vez por dia; o gatilho `trg_pedido_de_agendamento_resolvido` em `appointments` tira o aviso quando o cliente ganha horário vivo. A Agenda aberta por atalho por quem não agenda mostra *"Quem marca o horário é a Recepção"*.
> - ⚠️ **Atalho novo para a Agenda com cliente (`/agenda?cliente=`) em tela de quem não agenda: usar o pedido**, não o link.
> - Ensaio no treino 10/10 em transação desfeita (como o Coordenador de Cambé: pede, não repete, Recepção e sem login recusados, tipo inválido recusado, agendar tira o aviso). Régua `pedir-horario-a-recepcao.test.ts` (8), provada quebrando. Não visto na tela.
> - ✅ 0440 nos dois bancos (treino: ensaio 10/10, desfeito; produção pelo dono em 01/12/2026; conferido de fora: sem login o pedido recusa com 42501, a chave de serviço para em NOT_ALLOWED). Publicado depois da migração; OC-00194 respondido. Não visto na tela.

> ## 🧭 0.501.0 — PAINEL DO COORDENADOR (30/11/2026; migração 0439)
>
> Pedido do dono: uma tela só com o que depende do Coordenador e os números da unidade.
> - Tela `/coordenador` (`src/app/(app)/coordenador/`); regras em `src/lib/painel-coordenador.ts`.
> - ⚠️ **Só leitura, duas portas:** `coordinator_panel` (um jsonb com tudo) e
>   `coordinator_panel_list` (a lista de cada número). Guarda no banco:
>   Coordenador e Gerente da unidade. Sem dinheiro.
> - ⚠️ **Número e lista usam a mesma regra** (`_painel_sem_horario`,
>   `_sem_proximo_passo`): ao mudar uma, o ensaio compara as duas.
> - ⚠️ **"Devolvido pelo Centro de Planejamento"** = está na Fase 2 ou 6 e a fase
>   anterior no histórico foi a 3 (não existe tabela de pedidos do planner).
> - ⚠️ **O Coordenador entra pelo painel** (`src/app/(app)/page.tsx` redireciona;
>   `/?inicio=1` abre o Início). Permissão `modulo.painel_coordenador` (matriz).
> - A cadeira vem de `medirCadeira` (Metas); sem a grade da unidade, mostra "—".
> - **0.501.1 (01/12/2026):** o Admin Master vê o item do painel sempre (`layout.tsx`); na Franqueadora a tela pede a unidade. O banco já o aceitava (`_painel_coord_pode`).
> - Ensaio 29/29 (`scripts/ensaio-painel-do-coordenador-0439.mjs`, provado quebrando). Não visto na tela.
> - ✅ **0439 aplicada na produção em 01/12/2026** (o dono rodou no SQL Editor) e conferida de fora, só leitura, 7/7: as duas portas existem e recusam quem não é da unidade, o anônimo não executa nenhuma das quatro funções e a matriz tem o painel para Coordenador e Gerente.
>
> ## 🏷️ 0.500.0 — VENDA DIRETA: O CÓDIGO AO LANÇAR, A FRASE DO FIM COM OS CÓDIGOS E A D5 NO BANCO (30/11/2026; migrações 0428 e 0438)
>
> EV-402.
> - ⚠️ **O código VD nasce AO LANÇAR** (0438, decisão do dono 30/11/2026),
>   não mais no fechamento (0191). Só a venda direta; o plano (PT) segue no
>   fechamento. As vendas sem código ganharam um pela ordem de criação,
>   inclusive as canceladas (40 no treino; 0 na produção).
> - **A frase do fim do tratamento** cita cada venda direta pelo código e
>   agrupa o mesmo tipo (`oQueTerminou(escopos, codigos)`; os códigos lidos
>   sem a regra de linha em `lib/fim-do-tratamento-codigos.ts`). Pedido do
>   dono pelo print: "terminou venda direta e venda direta".
> - **D5 no banco** (0428, construída em 17/11): porta
>   `direct_sale_unmark_term` (Gerente/Admin, motivo, Auditoria) e a trava
>   `direct_sales_term_guard` (MANAGER_REQUIRED).
> - ✅ **0428 e 0438 na produção** (o dono rodou em 30/11/2026; conferido de fora: `direct_sale_unmark_term` recusa sem login e para em NOT_ALLOWED; 0 venda sem código — o código ao lançar só se vê na próxima venda). Publicado.
> - ✅ 0428 e 0438 no treino (ensaios 11/11 e 7/7 em transação desfeita,
>   provados quebrando). A 0438 foi aplicada com `--ate 0438` para NÃO levar a
>   4029 (sessão do Asaas), pendente no treino.
>
> ## 🧭 0.499.0 — AP191: FILTRO POR CONTA DO PLANO EM CONTAS A PAGAR (30/11/2026; sem migração)
>
> Relato OC-00021 (produção, Financeiro da Franqueadora): filtrar contas a
> pagar por conta (ex.: 2.3 Laboratório) em vez de fornecedor por fornecedor.
>
> - **Regra única: `src/lib/finance/filtro-de-conta.ts`.** `contaDentroDoFiltro`
>   (o grupo pega a conta e as de baixo; pelo código COM o ponto, "2.3" não pega
>   "2.30") e `opcoesDoFiltroDeConta` (só contas com lançamento + os grupos
>   acima, na ordem do plano). A lista (`payables-board.tsx`) e o relatório
>   (`pagas/dados.ts`, que serve a página de impressão e a planilha) usam a
>   mesma — régua em `filtro-de-conta.test.ts`, provada quebrando.
> - **Relatório:** `?conta=` (só código de conta válido; o resto vira "todas");
>   o filtro é aplicado depois da leitura do período; o cabeçalho ganha a linha
>   "Conta" e o arquivo, `conta-2-3`.
> - Manual 2.3 ("As contas pagas"), changelog e EV-401. Não visto na tela.
>
> ## 🧭 0.498.0 — RELATO OC-00027: A COBERTURA NA FRANQUEADORA ALCANÇA AS UNIDADES (30/11/2026; migração 0437)
>
> Relato da produção (Erika, Londrina): ao marcar a Apresentação Comercial, "Nenhum
> usuário com a função Consultor Comercial nesta clínica". Causa: o único consultor
> (Edson) é consultor por cobertura de apoio na Franqueadora (CB-00004), e a
> cobertura (0414, `_role_coverage_activate`) criava a linha com `unit_scope` nulo —
> pela regra da 0013 (`providers_with_access`), função da Franqueadora sem alcance
> não chega a unidade nenhuma. Opção A aprovada pelo dono. Manual 2.5; EV-400.
> - ⚠️ **A função de apoio na Franqueadora herda o alcance da principal** (gatilho
>   `user_clinic_roles_coverage_unit_scope` → `_coverage_apply_unit_scope`): `all` ou
>   `specific` com as mesmas unidades; `none`/vazio → `all`; Financeiro sempre `all`
>   (trava da 0380). Linha que já nasce com alcance não é tocada. A 0437 corrige as
>   linhas de apoio sem alcance que já existiam (produção: CB-00004).
> - Ensaio no treino 9/9 em transação desfeita, pelo caminho real da cobertura (quebra
>   provada com o gatilho desligado). O treino não tinha linha de apoio sem alcance;
>   a correção das existentes só se mede na produção (conferência da migração).
> - ✅ 0437 na produção (o dono, 30/11/2026; conferido de fora): as 2 linhas de apoio
>   com alcance "todas"; o Edson aparece como consultor para Londrina e Cambé; sem
>   login `_coverage_apply_unit_scope` recusa (42501). Não visto na tela.

> ## 🏦 0.496.0 — DÍVIDAS: A CONTA VENCIDA ENTRA SOZINHA (27/11/2026; migração 0436)
>
> Pedido do dono (imagem do Painel de Cambé zerado com 17 contas vencidas no
> Contas a Pagar): "isto deve ser automático". Plano aprovado como
> recomendado. Manual 2.3; EV-399.
> - ⚠️ **Qual conta entra = `_debt_auto_overdue_candidates`** (uma regra: a
>   sincronização e a Qualidade dos dados leem ela). Fora: aguardando
>   autorização, já ligada a dívida/acordo, saldo de implantação,
>   `network_fee`, 1.x (devolução ao paciente), 2.1, 2.5, 2.6.
> - ⚠️ **`_debt_auto_overdue_sync`**: uma dívida por unidade + fornecedor
>   (`debts.auto_overdue`, origem C, título `vinculado`); roda no começo da
>   `debt_daily_run` e ao abrir o Levantamento (porta
>   `debt_auto_overdue_refresh`). Ao recriar `debt_daily_run` ou
>   `_debt_notices_daily`, partir da 0436 (a automática fica fora do
>   "prestes a virar inadimplente").
> - ⚠️ Dívida automática excluída não recebe a conta de novo
>   (`debt_auto_links`). Paga → quitada e encerrada sozinha.
> - Ensaio no treino 35/35 (`scripts/dividas-ensaio-0436.mjs`, quebra provada).
>   Visto na tela pelo servidor local de teste: lista, Painel, Qualidade dos
>   dados e Configurações. Achado na tela: a devolução ao paciente (1.9.03)
>   aparecia como "sem fornecedor" — saiu da regra.
> - ✅ 0436 na produção (o dono, 27/11/2026; conferido de fora): 17 dívidas
>   automáticas (Cambé 11, R$ 19.333,33; Londrina 6, R$ 3.538,85), as 24
>   contas vencidas ligadas, 0 sem fornecedor, prazo da rede 1; sem login as
>   quatro funções recusam (42501).

> ## 🧭 0.495.0 — RELATOS DE 26/11 (27/11/2026; sem migração)
>
> - **OC-00192:** a prescrição não tem título (`documentoTemTitulo`,
>   `src/lib/documents.ts`): o formulário esconde o campo, o servidor grava
>   "Prescrição", a impressão não põe o `h1`. As antigas (1º remédio no título)
>   imprimem o título como 1ª linha, com a letra do corpo (nada se perde).
> - **OC-00191:** o "Concluir atendimento" da ficha continua na ficha (I7b) e
>   o aviso ganhou "Voltar ao Atendimento". Régua `relatos-lote6.test.ts`.
>   **Não visto na tela.**
>
> ## 🧭 0.494.0 — CLIENTE SEM E-MAIL (26/11/2026; migração 0435; relato OC-00025)
>
> Decisão do dono (26/11/2026): a regra do cadastro completo (27/07/2026, 0173)
> fica; quem não tem e-mail ganha a marcação **"Cliente sem e-mail"**, igual à
> "Cliente sem CPF". O CEP e o endereço continuam obrigatórios.
> - `clients.no_email`; `clients_set_registration_complete` recriada (0435):
>   conta a marcação e a limpa quando há e-mail. ⚠️ Ao recriar, partir da 0435.
> - App: caixa no formulário (novo e edição), `parseClientForm`,
>   `missingClientFields` (`noEmail`), agenda e ficha. Ensaio 4/4 no treino.
>   **Não visto na tela.** ✅ 0435 nos dois bancos (produção pelo dono em
>   27/11/2026; conferido de fora). Publicado; OC-00025 resolvido.
>
> ## 🧭 0.493.0 — RELATOS DE 23 E 24/11 (25/11/2026; migração 0434)
>
> Triagem de 9 relatos (6 produção, 3 treino). Worktree `wt-relatos5`.
> **Não visto na tela.** ✅ **0434 nos dois bancos** (produção pelo dono em
> 25/11/2026; conferido de fora: a conta 3.2.06 existe, transferir sem login recusa).
> - **OC-00190:** o Atendimento junta os `waiting` com `checked_in_at` no
>   período (quem chegou adiantado para um horário de outro dia), ao lado da
>   regra do OC-00091 (`in_service` de qualquer dia).
> - **OC-00188 (0434):** `transfer_client` cancela também os agendamentos
>   PASSADOS em aberto da unidade antiga (fica só o `in_service`). O cockpit
>   de avaliação só abrir para o Coordenador da unidade atual é regra. Os
>   presos de antes da 0434 não foram mexidos. Ensaio 3/3.
> - **OC-00189/OC-00022:** não reproduz (as 4 telas abrem como o Admin, na
>   0.492.0); sem `digest` = falha no navegador (troca de rede). O envio de
>   relato trata a queda (`formulario.tsx`) e o `error.tsx` diz a origem.
>   Achado (backlog): a ficha daquele cliente tem ~889 KB de HTML e 4–9 s.
> - **OC-00023:** conta 3.2.06 Monitoramento e segurança (0434).
> - ⚠️ O `migrar:teste` reaplicou no treino a 4028 do Asaas (sem registro).
>
> ## 🦷 AP186 — O PORTÃO DO DESTRUTIVO VOLTA A PASSAR (25/11/2026; sem versão nova, sem migração)
>
> `npm run check:destrutivo` (e com ele o `npm run verificar`) reprovava o
> `main` desde a 4023 (Asaas, ASA5): três comandos do legado sem o
> `-- DESTRUTIVO:` na linha de cima. A 4023 já rodou nos dois bancos (produção
> pelo dono em 19/11/2026), então o arquivo não se edita: a 4023 entrou na
> lista `JA_CONFERIDAS` de `scripts/conferir-destrutivo.mjs`, com o motivo
> (decisão 11b do dono; a própria migração para com LEGACY_NOT_EMPTY se houver
> qualquer linha). Conferido: a régua volta a passar e conta 25 declarados.
> ⚠️ **Migração nova que apaga: o `-- DESTRUTIVO:` vai NO ARQUIVO**, antes de
> rodar; a lista é só para o que já rodou.

> ## 🧾 0.491.0 — RELATOS DE 13 A 21/11 (23/11/2026; migrações 0433 e 4027; Asaas 0.27.0)
>
> Triagem de 12 relatos (5 produção, 7 treino); lote A corrigido, lote B
> respondido. Feito no worktree `wt-relatos4`. **Não visto na tela.**
> ✅ **0433 e 4027 aplicadas nos dois bancos** (produção pelo dono em
> 23/11/2026; conferido de fora: a conta 3.2.05 existe).
> - ⚠️ **OC-00186 — ERRO DA 0411 (OC-00181):** a 0411 decidia o mês fechado
>   por `is_period_closed`, que termina em `can_see_clinic_finance` — para
>   dentista/coordenador respondia "aberto" e o `fiscal_period_guard` (sem
>   papel) recusava. O ensaio da 0411 rodou como Admin. **0433** confere
>   direto em `fiscal_periods`. ⚠️ **Nunca usar `is_period_closed` em
>   gatilho/regra que não seja tela do Financeiro: ela depende de quem chama.**
>   A tela do DC traduz PERIOD_CLOSED. Ensaio como a dentista do relato 6/6.
> - **OC-00018:** conta 3.2.05 Coleta de resíduos de saúde (0433).
> - **OC-00183 (Asaas, 4027):** `_card_block_summary` passa a seguir
>   `_card_block_has_charge` (cancelado à mão não se reemite): `pode_gerar`
>   falso e `cancelado_a_mao`; a tela explica "Trocar meio".
> - **OC-00184:** "Ver anamnese" troca de aba e rola até `#anamnese`
>   (`ir-para-secao.tsx`, evento `abrir-aba.ts` ouvido pelo `ProntuarioTabs`).
> - **OC-00013:** texto `onde` do `revisoes_qualidade` (níveis de hoje).
> - ⚠️ O `migrar:teste` desta entrega também rodou de novo no treino 9
>   migrações do Asaas (4018c–4026) que o registro do treino não listava (a
>   sessão do Asaas aplica as dela à mão). Todas idempotentes; sem erro.
>
> ## 💼 EMPRESARIAL 0.115.0 / 1053 — O CONTRATO ENVIADO LEVA PARA FOLLOW-UP (01/12/2026)
>
> Relato do dono: a empresa recebeu proposta e contrato e o cartão ficou em
> "Apresentado". Causa: o gatilho da 1010 só avançava com a PROPOSTA no envio,
> e o envio pela assinatura digital registra só Contrato e Documentos
> adicionais.
> - ⚠️ **O que move para Follow-up = `advance_lead_on_dispatch` (1053):**
>   PROPOSTA ou CONTRATO no envio. Espelho `moveParaFollowUp` (envio.ts); a
>   régua `envio-empresarial.test.ts` lê a 1053. Ao recriar a função, partir
>   da 1053.
> - A 1053 também leva para Follow-up quem já tinha contrato enviado e estava
>   parado antes (na produção, 1 lead, pacote ASS-000009).
> - `propostaEnviada` da ficha passou a contar o envio com proposta OU
>   contrato (o aviso "registre o envio da proposta" some para esses leads).
> - O envio digital continua sem marcar "Proposta" (régua
>   `assinaturas-empresa.test.ts`).
> - Ensaio no treino 8/8, desfeito; com a regra antiga reprova 3
>   (`scripts/empresarial-ensaio-1053.mjs`, `QUEBRA=1`). Manual 5 (Envio e
>   selos). Não visto na tela.
> - ✅ **1053 nos dois bancos** (produção pelo dono em 01/12/2026,
>   true·1·0·true; conferido de fora: o lead parado está em Follow-up, nenhum
>   lead com contrato enviado antes dessa fase). Publicado depois da migração.

> ## 💼 EMPRESARIAL 0.114.0 / 1052 — OS CNPJs QUE PAGAM JÁ NO FECHAMENTO (01/12/2026)
>
> Pedido do dono: empresa com mais de um CNPJ pagando precisa ter a cobrança
> por CNPJ já no fechamento. Plano e decisões D1–D3 em
> `docs/risarte-empresarial/CNPJS-QUE-PAGAM-PLANO.md`.
> - **A lista mora em `lead_documents`** (os OUTROS CNPJs; o do lead é o
>   principal e fica com o que sobra da quantidade). Grava só por
>   `save_lead_documents`; trava com a proposta assinada (1041).
> - ⚠️ **Quem paga = `lead_paying_parts`** (banco), lida por
>   `partesQuePagam` — ficha, pagamento, proposta impressa e contrato usam a
>   mesma. Vazia = lead de um CNPJ só (nada muda para ele).
> - ⚠️ **O selo do lead é o CONSOLIDADO (D2):** com lista, `implantation_paid_*`
>   só é posto e tirado por `_lead_sync_implantation_seal` (todos pagos). O
>   registro único (`registerImplantationPayment`) recusa nesses leads.
> - **D1:** `dividirImplantacao` sugere por titulares e dependentes;
>   `recusaDaSoma` exige a soma no ÚLTIMO pagamento (regra do app).
> - ⚠️ **`post_lead_implantation` foi recriada na 1052** (partir dela): com
>   pagamentos por CNPJ leva os documentos para a empresa
>   (`_lead_documents_to_company_raw`, que também cria o documento principal)
>   e gera uma Implantação paga por CNPJ. A trava de "uma implantação viva"
>   é por lead E documento (`adhesion_billing_implantacao_do_lead_por_doc`).
> - **D3:** o contrato escreve os CNPJs no fim de `{{base_de_cobranca}}`
>   (`textoDosCnpjsParticipantes`); o preâmbulo do modelo NÃO mudou.
> - ⚠️ **Com o Asaas do Empresarial ligado, o registro por CNPJ recusa**
>   (AP194): a emissão por CNPJ pelo Asaas antes da empresa é a etapa 2, com a
>   sessão do Asaas. As funções da 4023 não foram tocadas.
> - Fora desta entrega: a mensalidade pelo contratado continua em uma cobrança
>   só no principal (`company_documents.contracted_holders` já guarda a
>   quantidade de cada CNPJ para quando for dividida).
> - Ensaio no treino 45/45 (`scripts/empresarial-ensaio-1052.mjs`, desfeito;
>   QUEBRA=selo|dobro|trava reprovam). Régua `cnpjs-que-pagam.test.ts` (26).
>   Manual 5 (Envio e selos), 6.2, 6.10, 7, 17 e 18.
> - ✅ **1052 nos dois bancos** (produção pelo dono em 01/12/2026,
>   2·2·1·1·0·true·true·true; conferido de fora: sem login as portas e as
>   duas tabelas recusam, as colunas novas existem). Publicado depois da
>   migração. Visto na tela no treino (lista, 1º pagamento por CNPJ com a
>   recusa da soma, contrato, proposta impressa); criar empresa com vários
>   CNPJs só pelo ensaio.
> - **0.114.1 (01/12/2026, sem migração):** o quadro "CNPJs participantes" da
>   proposta impressa promete por CNPJ só a implantação; a mensalidade por
>   CNPJ depende dos titulares cadastrados (AP196). Decisão do dono.

> ## 💼 EMPRESARIAL 0.113.0 / 1051 — TODA NOVA ADESÃO PAGA A IMPLANTAÇÃO; CONTRATO E PROPOSTA REVISADOS (30/11/2026)
>
> Pedido do dono. Plano e decisões N1–N7 / D1–D3 em
> `docs/risarte-empresarial/NOVAS-ADESOES-E-REVISAO-PLANO.md`; o texto
> aprovado, cláusula por cláusula, em `CONTRATO-TEXTO-PROPOSTO.md`.
> - **Implantação sempre com dependentes (N1/N2):** a caixa "só os titulares"
>   saiu da proposta; `lead_qualification.implantation_includes_dependents`
>   tem padrão true e a ação grava true. ⚠️ **Só contratos novos (N3):** a
>   1051 muda só a proposta NÃO assinada; empresa existente fica como está
>   (muda pela revisão de contrato). Sem estimativa de dependentes, a
>   implantação deles sai pelo botão "Implantação dos dependentes novos".
> - **Contrato:** o modelo da REDE tem 16 cláusulas (LGPD é a 15ª, foro a
>   16ª) e três campos escritos pelo sistema: `{{valores}}` (por titular,
>   faixas ou valor fixo — `textoDosValores`), `{{base_de_cobranca}}` e
>   `{{carencia_do_programa}}`. ⚠️ `montarContrato` recebe
>   `camposDoModelo`: com `valores` no modelo, somem os avisos de
>   "personalize o texto". ⚠️ A 1051 só troca o modelo se ele não tem
>   `{{valores}}` e não foi editado depois de 30/11/2026.
> - **Proposta:** `fraseDaImplantacao`, `comoSeraCobrado` (por titular e
>   por dependente; o contratado é o mínimo), `condicoesDoContrato` (mudou
>   reajuste, vigência ou atraso no modelo → mudar lá também; régua).
> - ⚠️ **O atraso da cobrança à parte suspende só os dependentes dela (N6):**
>   `employees.dependents_suspended_at`, posto e tirado por
>   `_sync_dependents_suspension`. `mark_overdue_and_suspend`,
>   `refresh_company_suspension` e `reverse_billing` (por âncora) só
>   contam a cobrança da empresa (`employee_id is null`). **Ao recriar
>   qualquer uma, partir da 1051.** O orçamento do dependente lê a coluna em
>   `benefits.ts`.
> - Ensaio no treino 16/16 (`scripts/empresarial-ensaio-1051.mjs`, desfeito;
>   QUEBRA=empresa|libera|assinada reprovam). Régua
>   `novas-adesoes-1051.test.ts` (23). Manual 6.3, 6.4, 6.10, 11 e 12.
>   Visto no servidor local do treino: proposta, contrato (16 cláusulas
>   preenchidas) e ficha da proposta. **Não visto na tela:** o aviso
>   "Dependentes suspensos" e o bloqueio no orçamento do dependente.
> - ✅ 1051 nos dois bancos (produção pelo dono em 30/11/2026,
>   true·true·16·0·3·true; conferido de fora: modelo com 16 cláusulas e os
>   campos novos, coluna e função existem, sem login as três rotinas
>   recusam; 12 empresas, nenhuma suspensa, nenhuma cobrança à parte).
>   Publicado depois da migração.

> ## 💼 EMPRESARIAL 0.112.0 — O EMPRESARIAL COBRADO PELO ASAAS (ASA5, 19/11/2026; migração 4023, da faixa do Asaas)
>
> Entrega da sessão do Asaas (estado em `docs/asaas/ESTADO.md`, spec 22.9).
> `EMPRESARIAL_MIGRATION` segue 1050. Manual do Empresarial: seção 5
> (*Envio e selos*, o 1º pagamento pelo Asaas), 9 (e-mail ou celular do outro
> pagador), 12 (*A cobrança pelo Asaas*, o split) e 18.
> - ⚠️ Ao recriar guard_lead_signatures, partir da 4023 (a baixa do Asaas sela o 1º pagamento)
> - ⚠️ Outro pagador dos dependentes exige `dependents_payer_email` ou
>   `dependents_payer_phone` (4023); com o Asaas ligado, o funil emite a
>   implantação por `public.corporate_lead_implantation_issue` e
>   `registerImplantationPayment` recusa.

> ## 💼 EMPRESARIAL 0.111.0 / 1050 — REVISAR CONTRATO, A IMPLANTAÇÃO DA IMPORTADA E A DOS DEPENDENTES NOVOS (18/11/2026)
>
> Etapa 2 + R7 do plano aprovado pelo dono (R1–R7,
> `docs/risarte-empresarial/REVISAR-CONTRATO-PLANO.md`).
> - **1050:** `contract_revisions` (RV-00001; foto antes/depois, aditivo em
>   `company_files` tipo `aditivo`, quem aplicou) e as portas
>   open/save/attach/apply/cancel_contract_revision (aplicar = só o gestor e
>   só com o aditivo, R2/R6); `companies` ganha implantation_status
>   (COBRAR/JA_PAGA/ISENTA) + implantation_prepaid_holders (R4) e
>   min_term_months + early_exit_fee_cents (R5, copiadas do lead no
>   fechamento); `dependents_implantation_coverage` (R7).
> - ⚠️ **A TRAVA (R1) é do banco:** `companies_guard_terms` e os gatilhos em
>   `adhesion_pricing`/`company_price_tiers` recusam CONTRACT_TERMS_LOCKED.
>   Abrem só: a revisão (`empresarial.revisao_em_curso`), os 10 primeiros
>   minutos da empresa (criação pelo funil/importação) e a proposta reaberta e
>   reassinada (1041) até ser levada à empresa. Coluna nova de regra = entrar
>   no gatilho, em `_termos_da_empresa`/`_aplicar_termos` e no formulário.
>   Fora da trava: billing_model, social_participates, special_agreements
>   (o gatilho do fechamento grava), contract_started_at.
> - ⚠️ **A revisão ainda NÃO muda** benefícios, vantagens, unidades e split
>   (continuam nas telas de sempre, fora da trava) — próxima entrega.
> - **Telas:** botão Revisar contrato e a lista na aba Regras combinadas;
>   `/empresarial/[id]/revisao/[rv]` (formulário, "O que muda", aditivo,
>   aplicar, cancelar). O cadastro da empresa mostra as regras travadas
>   (`updateCompany` não as grava); o preço em Plano & Benefícios e o acordo
>   de cobrança ficaram só de leitura.
> - **R4:** `previewBilling` recusa a isenta e desconta a "já paga".
>   **R7:** `implantacaoDosDependentesNovos` (pura) + botão no Financeiro
>   (`dependentes-novos.tsx`); a 1ª implantação com dependentes grava a
>   cobertura. ⚠️ Implantação pela estimativa (cadastros incompletos) não
>   grava cobertura: quem cobra marca "Já coberto" com motivo.
> - Ensaio no treino 33/33 (`scripts/empresarial-ensaio-1050.mjs`,
>   desfeito; QUEBRA=trava|documento|gestor reprovam). Régua
>   `revisao-do-contrato.test.ts` (16), provada quebrando. Visto na tela no
>   treino: abrir, salvar (3 mudanças certas), aplicar travado sem aditivo,
>   375 px; a revisão de teste RV-00010 foi cancelada. **Não visto na tela:**
>   aplicar com aditivo e a implantação dos dependentes novos (nenhuma empresa
>   do treino combinou dependentes). Manual 8.3 e 12.
> - ✅ 1050 nos dois bancos (produção pelo dono em 18/11/2026, 4·2·3·5; conferido de fora: sem login a revisão recusa, as tabelas novas existem, as 12 empresas em COBRAR). Publicado depois da migração. A emissão da implantação pelo Asaas (ASA5) é da sessão do Asaas: funil e post_lead_implantation são dela.

> ## 💼 EMPRESARIAL 0.110.0 — AS REGRAS COMBINADAS DA EMPRESA NUM LUGAR SÓ (18/11/2026; sem migração)
>
> Pedido do dono: a empresa importada parecia "configurada para não pagar
> implantação" e ele não via o que foi combinado. Plano aprovado (R1–R7) em
> `docs/risarte-empresarial/REVISAR-CONTRATO-PLANO.md`; esta é a **Etapa 1**.
> - **Aba "Regras combinadas"** (`[companyId]/regras-combinadas.tsx`, só
>   leitura): contrato, preço e faixas, quantidade, implantação (regra e
>   situação), cobrança, carências, benefícios, unidades e split, com o selo
>   "Padrão da rede". Texto montado por `montarRegras`
>   (`src/lib/empresarial/regras-combinadas.ts`, pura).
> - ⚠️ **Não existe "isenta de implantação"**: a importação só não gerou a
>   cobrança. A aba avisa na importada sem implantação (o botão cobraria
>   inteira). A isenção/"já paga antes do sistema" é a R4, na Etapa 2.
> - ⚠️ Falha de leitura = a aba diz que não leu (nunca "padrão da rede").
> - Visto na tela no treino (servidor local, Admin de teste): uma importada e
>   uma do funil; 375 px sem rolagem lateral. Régua
>   `regras-combinadas.test.ts` (10), provada quebrando. Manual 8 e 8.2.
> - Próximo: Etapa 2 + R7 (migração 1050), com plano detalhado antes.

> ## 💼 EMPRESARIAL 0.109.0 / 1049 — QUEM PAGA OS DEPENDENTES (18/11/2026)
>
> Pedido do dono: "muitos titulares incluem dependentes, mas pagam por fora,
> com a cobrança no próprio CPF do titular ou num CNPJ". Decisões dele: a
> escolha é no TITULAR e vale para todos os dependentes dele; Empresa /
> próprio titular / outro pagador (nome + CPF ou CNPJ); a implantação com
> dependentes segue o mesmo pagador; a planilha de titulares ganha a coluna
> (Empresa / Titular). Desligar o titular continua desligando os dependentes.
> - **1049:** `employees.dependents_payer` (padrão EMPRESA) + nome/documento
>   do OUTRO, com a regra `employees_dependents_payer_check`;
>   `adhesion_billing.employee_id`/`payer_name`/`payer_document` (a
>   cobrança à parte, regra `adhesion_billing_payer_check`); a trava do mês
>   `adhesion_billing_mensalidade_unica` passa a contar o `employee_id`;
>   `importar_titulares` recriada (de 1042) gravando a coluna da planilha.
> - ⚠️ **A conta é do app:** `computeMonthlyBreakdown` tira os dependentes de
>   quem paga à parte da cobrança da empresa e devolve `aParte`; a regra
>   única é `pagadorDaCobranca` (`pagador-dos-dependentes.ts`). A
>   mensalidade, a implantação com dependentes e a geração em lote usam os
>   itens de `previewBilling`. Implantação pelo contratado, a dos titulares
>   novos e o valor fixo ficam inteiros com a empresa.
> - ⚠️ **CHECK aceita NULL:** `documento ~ regex` com documento nulo dá NULL e
>   passa. As duas regras usam `coalesce(…, '')` — o ensaio pegou.
> - ⚠️ **Planilha: a coluna mora em M**, depois das escondidas (as fórmulas
>   usam E..L fixas). Título = `COLUNA_DO_PAGADOR` = o de
>   `CABECALHO_DOS_TITULARES` (régua).
> - Ensaio no treino 21/21 (`scripts/empresarial-ensaio-1049.mjs`,
>   desfeito) e quebrando 3 vezes (`QUEBRA=regra|trava|planilha`); régua
>   `pagador-dos-dependentes.test.ts` (15), provada quebrando. Manual do
>   Empresarial 9 e 12. **Não visto na tela.**
> - ✅ **1049 nos dois bancos** (produção pelo dono em 18/11/2026, conferência
>   3·3·2·true·true; conferido de fora: sem login `importar_titulares` recusa
>   com "permission denied", a de controle responde "não encontrada"; 52
>   titulares, todos com a EMPRESA; nenhuma cobrança à parte ainda).

> ## 🦷 0.486.0 — ORTODONTIA, AP183 D1: AS MENSALIDADES NO FECHAMENTO E O INÍCIO COM A 1ª PAGA (18/11/2026; migração 0432) — NA PRODUÇÃO (18/11/2026)
>
> Regra do dono (18/11/2026) com as decisões E1–E4 (`docs/ortodontia/AP183-D1-PLANO.md`):
> mensalidades no fechamento da venda; início sempre na instalação; a agenda
> não agenda a instalação sem a 1ª paga; o caso legado não muda.
> - ⚠️ **"A 1ª mensalidade está paga?" = `_ortho_first_fee_paid`** (a de
>   vencimento mais cedo, sem as canceladas; legado = sim). Espelho na tela:
>   `primeiraMensalidadeEmAberto` / `faltaParaComecar` (`regras.ts`).
> - ⚠️ Recriadas na 0432: `_ortho_emit_batch`, `_ortho_open_from_sale`,
>   `_ortho_begin_treatment`, `ortho_set_status`, `save_negotiation_ortho`
>   (assinatura nova, com `p_first_due_date`). Ao recriar, partir da 0432.
> - ⚠️ O início que espera o pagamento guarda `ortho_cases.installed_on`; o
>   gatilho `ortho_charges_first_fee_start` inicia o caso (nunca derruba a
>   baixa — também a do Asaas). Desfazer a 1ª depois de iniciado não volta o caso.
> - ⚠️ A agenda pergunta `ortho_installation_block` ANTES de gravar
>   (`recusaDaInstalacao`); os gatilhos `ortho_installation_guard` são a
>   rede de segurança. Coordenado com a sessão do Asaas (o lote leva o meio).
> - ✅ 0432 no treino (`--ate 0432`); ensaio 12/12; ensaios do Asaas 54/54,
>   24/24 e 64/64 depois dela. Na tela (treino): recusa da agenda, o que
>   falta na ficha e na Atenção, a 1ª paga libera. Não visto: a instalação
>   concluída iniciando o caso pela tela (provado no ensaio). EV-393.
>   Resíduo: o caso ORT-000039 do paciente de teste, interrompido.
> - ✅ **Produção:** o dono rodou a 0432 em 18/11/2026 (conferência
>   `3 · 1 · 1 · 2 · 0`: nenhum caso da venda aguardando início ficou sem
>   mensalidades); o push saiu depois.
>
> ## 🦷 0.485.0 — CORREÇÕES DO ROTEIRO DA ORTODONTIA, SEGUNDA LEVA: AP180, AP182, AP183 (itens 2–7) E D5 (18/11/2026; migração 0431) — NA PRODUÇÃO (18/11/2026)
>
> Decisões do dono em 18/11/2026 (planos `docs/ortodontia/AP180-PLANO.md`,
> `AP182-PLANO.md`, `AP183-PLANO.md`).
> - **AP180:** ⚠️ o pacote da ficha com contrato/orçamento e negociação aceita
>   nasce da negociação (`origemDoPacote`). Porta nova
>   `commercial_use_signed_package` (0431): quem fecha a venda
>   (`commercial_can_close` = equipe comercial + Admin; o Gerente NÃO) usa um
>   pacote já assinado no fechamento.
> - **AP182:** ⚠️ recriada `ortho_appointment_sync` (0431, a partir da 0425):
>   cancelar cancela a manutenção `from_appointment`. Ao recriar, partir da 0431.
> - **AP183:** item 2 não era defeito (painel escondido não roda a animação de
>   fechar). Itens 3–7 feitos: controles na alta (nenhum marcado — decisão
>   do dono), `podeMarcarFaltou` (agenda inteira, conferido no servidor),
>   confirmação ao desfazer a baixa, "cobrança em atraso", `dinheiroNoTexto`.
>   **O item 1 virou regra nova** (início do caso e 1ª mensalidade):
>   `docs/ortodontia/AP183-D1-PLANO.md`, aguarda aprovação.
> - **D5:** ⚠️ `podeNaUnidadeOuNaRede` (`src/lib/auth.ts`): Compras e Cobrança
>   seguem o banco para o Financeiro da Franqueadora. Sem efeito visível até o
>   dono ligar as permissões na matriz (Compras: AP125).
> - ✅ 0431 no treino (`--ate 0431`); ensaios 6/6 da porta, o gatilho (sem: prevista;
>   com: cancelada) e as fantasmas (1 → 0). EV-390 a EV-392. Não visto na tela.
> - ✅ **Produção:** o dono rodou a 0431 em 18/11/2026 (conferência `1 · 1 · 0`:
>   a porta do pacote, o cancelamento seguindo a 0417, nenhuma fantasma);
>   o push saiu depois.
>
> ## 🦷 0.483.0 — CORREÇÕES DO ROTEIRO DA ORTODONTIA: AP178, AP179 E AP181 (18/11/2026; migrações 0429 e 0430) — NA PRODUÇÃO (18/11/2026)
>
> Os três defeitos de prioridade alta achados no roteiro de teste da
> ortodontia (resultado em `docs/ortodontia/ROTEIRO-RESULTADO-2026-11-17.md`),
> com os planos aprovados pelo dono em 18/11/2026 (`docs/ortodontia/AP17x-PLANO.md`).
> - **AP178 (sem migração):** a tela barrava a equipe da Franqueadora numa
>   unidade, porque `pode(session, capacidade, unidade)` só olha a função NA
>   unidade. ⚠️ **Assinatura de paciente = perguntar ao banco**
>   (`podeNoBanco` → `signature_can`): Fechamento do cockpit e da
>   apresentação, ficha, `envio-dados.ts` e `send.ts`. ⚠️ **Baixa da
>   ortodontia** (`canSettleOrtho`): rede e Financeiro da Franqueadora valem em
>   qualquer unidade, matriz conferida pelas funções que eles têm. Régua
>   `franqueadora-na-unidade.test.ts`. **Ficou para o dono decidir** (mesma
>   raiz, varredura de 18/11/2026): **Compras** (`purchases-access.ts`,
>   requisitar e receber: o banco aceita o Financeiro da Franqueadora, a tela
>   não) e **Cobrança** (`acao.cobranca.*`, latente: hoje a matriz não dá a
>   ninguém além do Admin). Os outros pontos de `pode(…, unidade)` batem com
>   o banco.
> - **AP179 (0429):** ⚠️ **trava por paciente** (`pg_advisory_xact_lock`) em
>   `ensure_treatment_sessions`, `topup_treatment_sessions` e
>   `_generate_complement_sessions`: ao recriar uma delas, partir da 0429.
>   A migração remove (DESTRUTIVO declarado, autorizado pelo dono) as cópias
>   criadas no mesmo instante e nunca usadas, e refaz `_payout_accrue_block`.
>   No treino: 16 cópias em 4 pacientes desde 01/10/2026.
> - **AP181 (0430):** ⚠️ o lote novo começa no mês seguinte ao último
>   coberto (fim de lote ATIVO ou última mensalidade não cancelada), nunca
>   antes do mês atual; `ortho_decide_batch` passa `null` e deixa a conta
>   para `_ortho_emit_batch`. Ao recriar uma das duas, partir da 0430.
>   Espelho na tela: `inicioDoProximoLote`.
> - ✅ 0429 e 0430 no treino (`migrar:teste -- --ate 0430`: o registro do
>   treino não tem as 4018c/4020a/4021/4021a do Asaas, e o script sem limite
>   reaplicaria essas). Ensaios: corrida das duas rotinas (antes passava
>   direto, depois espera), a arrumação (16 cópias, 0 pares sobrando), o lote
>   depois da suspensão (sem: 05/2028; com: 12/2026) e a renovação normal
>   igual. Na tela (treino): o Consultor de teste vê o contrato no Fechamento
>   e abre o envio na ficha; o Financeiro de teste dá baixa com a Unidade
>   Teste ativa (e desfaz). EV-386 a EV-388.
> - ✅ **Produção:** o dono rodou a 0429 (conferência `3 · 0`: as três rotinas
>   com a trava, nenhuma sessão repetida sobrando) e a 0430 (`1 · 1`) em
>   18/11/2026; o push saiu depois.
>
> ## 💳 0.481.0 — ASA3: A TAXA RETIDA DA MENSALIDADE NO RAZÃO E O PAINEL DE REPASSES COM AS MENSALIDADES (17/11/2026; Asaas 0.21.0, migração 4018c) — MIGRAÇÃO NA PRODUÇÃO (17/11/2026, conferida `1 · 0`)
>
> O aviso do split do Asaas pode chegar antes da baixa da mensalidade. Um gatilho adiado roda a conferência do split com todas as linhas presentes: o razão, a retenção pelo repassado, a conta a pagar e a marca do "split a mais" dão o mesmo resultado nas duas ordens. O Painel de repasses passa a ver as mensalidades. A Conferência das taxas (4021a) ganha "Sem lançamento no razão". Ensaio 24/24, provado quebrando. Spec 19.40 e 20.17.11; EV-384. Na produção, a sequência 0427 → 4018c → 4020a → 4021 → 4021a foi rodada e conferida uma a uma em 17/11/2026; o código (0.481.0) foi publicado em 17/11/2026 (`main` c1996b75), conferido de fora (anônimo barrado).

> ## 💳 0.481.0 — ASA4: O ESTORNO DE PARTE PELO ASAAS (17/11/2026; Asaas 0.20.0, migração 4020a) — NA PRODUÇÃO (17/11/2026, migração conferida e código publicado na 0.481.0)
>
> "Estornar parte" na ficha (Pix, cartão e cartão parcelado) e no distrato, sempre com motivo. Cartão com a confirmação reforçada (valor, paciente, repartição prevista, "sai na hora e não pode ser desfeito"); acima do valor da Central (em branco = todos), o Gerente ou o franqueado confirma. O riSZon grava o que o Asaas fez e avisa se diferir da previsão. Parcela estornada inteira fica "Estornada" (só o Gerente reabre). A taxa da rede continua devida. Ensaio 38/38, provado quebrando. Spec 19.38.6 e 19.38.7; manual 13g.19; EV-383. **Falta:** a prova do sandbox em 18/11 (o Asaas recusa o parcial do cartão no dia da aprovação), o teste do dono e a produção (só com o "pode").

> ## 💳 0.481.0 — ASA6: A CONFERÊNCIA DAS TAXAS (16/11/2026; Asaas 0.19.0, migração 4021a) — NA PRODUÇÃO (17/11/2026, migração conferida e código publicado na 0.481.0)
>
> Aba "Conferência das taxas" em Cobrança da rede: a conta do mês por unidade (devido = retido + a reter + faturado + dispensado + ainda a cobrar, diferença zero) e as divergências da rotina da noite (dois donos, sem dono, pago e caixa diferentes, split a mais acima de R$ 0,10, conta desatualizada, diferença do mês). Cada uma fecha sozinha. Ignorar só Financeiro ou Admin, com motivo, e reabre se o valor mudar; as ignoradas numa lista própria. Resumo do dia ao Financeiro só com divergência nova. Só confere: não muda lançamento. Antes, a **4018a** (a marca do split a mais, falso alarme nas mensalidades) foi **para a produção** (conferência true|0|0). Ensaio 27/27, provado quebrando; spec 20.17 a 20.17.10; manual 13g.18; EV-382.

> ## 💳 0.481.0 — ASA6: A COBRANÇA MENSAL DA REDE ÀS UNIDADES (16/11/2026; Asaas 0.18.0, migração 4021) — NA PRODUÇÃO (17/11/2026, migração conferida e código publicado na 0.481.0)
>
> - **A prévia** do mês que fechou, por unidade: as taxas fixas (proporcionais no mês incompleto) e o "a cobrar" das percentuais, linha a linha, com a origem e o paciente abreviado. Cada linha entra pelo **delta** (o que vale hoje menos o já faturado): nunca duas vezes, e o "a reter" nunca entra.
> - **A unidade** confere ou contesta; o silêncio leva à aprovação (avisos na abertura e 1 dia útil antes do fim). O Financeiro decide; depois da emissão, a contestação aceita vira **crédito** no mês seguinte (compensação, sem caixa).
> - **O saldo anterior** (antes do 1º mês) não entra sozinho: o Financeiro inclui, parcela ou dispensa, com motivo. Consulta só de leitura para a produção: `docs/asaas/levantamento-taxas-acumuladas.sql`.
> - **A emissão** sai pela conta da franqueadora, com a unidade (CNPJ) como pagadora, só por e-mail; a baixa pelo aviso do Asaas paga as contas de taxa da unidade; o caixa da franqueadora vai num lançamento só de caixa; multa e juros no financeiro, sem taxa sobre taxa; a tarifa é da franqueadora. Mês fechado: a dispensa entra no mês aberto, como ajuste.
> - **A configuração nasce em branco** (Central › Rede › Taxas da franquia); exemplo só no treino e no sandbox, marcado.
>
> Ensaio 103/103, provado quebrando (dobro, fora, reter, baixa); sandbox 4/4 pela conta raiz. Spec 20.15 e 20.16; manual 13g.18; EV-381; relatório `docs/asaas/relatorio-4021-cobranca-mensal.md`. **Falta:** o teste do dono, a 4021 na produção (só com o "pode") e a 4021a (a conciliação).
> ## ⏱️ 0.480.0 — FIM DO TRATAMENTO, ETAPA 6: PRAZOS E INDICADORES (17/11/2026; migração 0427) — PLANO COMPLETO
>
> Plano: `docs/jornada/FIM-DO-TRATAMENTO-PLANO.md` (5.8, 7.2, 8; C4, D26).
> - ⚠️ **Dias úteis da unidade = `clinic_business_days_between`** (fim de semana,
>   feriado nacional/estadual/da cidade, menos o que a unidade decidiu atender).
>   O `add_business_days` antigo (só fim de semana) continua para o financeiro.
> - ⚠️ **A rotina `end_of_treatment_reminders`** (cron `risarte-fim-lembretes-daily`,
>   11:40 UTC, seg–sex) avisa de novo a tarefa parada há N dias úteis
>   (`stalled_task_business_days`) a quem responde e ao Gerente; `reminded_at`.
> - ⚠️ **`_goal_indicator_meta`/`_goal_measure_raw` recriadas na 0427** (a partir
>   da 0365, conferida igual ao treino): ao recriar, partir dela. 4 indicadores novos.
> - ⚠️ **A lista "sem próximo passo" mora em `_sem_proximo_passo`**; a tela
>   (`clients_without_next_step`) e a meta usam a mesma.
> - O Meu dia: `my_end_of_treatment_summary` (satisfação e notas técnicas do dentista).
> - Ensaio 21/21 (`scripts/ensaio-fim-do-tratamento-0427.mjs`, provado quebrando). Não visto na tela.
> - ✅ **0427 aplicada na produção (17/11/2026)** e conferida de fora, só lendo: o prazo de 3 dias úteis, o reminded_at nas duas tarefas e as 3 portas fechadas para quem não está logado.

> ## 🛒 0.478.0 — VENDA DIRETA V3: A AGENDA E O COMERCIAL ABREM O CAIXA; D5 (17/11/2026; sem migração)
>
> Fecha o que o plano (§2, §5) já tinha decidido. EV-377.
> - **Agenda**: "Vender (venda direta)" nos detalhes do agendamento
>   (`agenda/appointment-info-dialog.tsx`), para quem altera a situação
>   (Recepção, Gerente, Admin), fora da apresentação comercial e de cancelado/
>   falta. Abre o mesmo `CaixaVendaDireta` com o atendimento escolhido.
> - **Comercial → Venda direta**: "Abrir no caixa" em cada venda aberta.
> - **D5**: desmarcar o termo é só do Gerente (ou Admin) e exige motivo
>   (≥ 5 letras), gravado na Auditoria (`closeDirectSaleStep`, 4º parâmetro).
>   ⚠️ A trava é do SERVIDOR do app, não do banco (`direct_sale_close_step`
>   ainda aceita quem fecha) — levar ao banco é migração nova.
> - Visto na tela: o botão na Agenda abriu o caixa com o encaixe de teste já
>   escolhido (sem lançar). A D5 e o "Abrir no caixa" têm régua
>   (`venda-direta-portas.test.ts`, provada quebrando), não foram clicados.
>
> ## ✂️ 0.477.0 — FIM DO TRATAMENTO, ETAPA 5: O CANCELAMENTO PELO CAMINHO DO FIM (17/11/2026; migração 0426)
>
> Plano: `docs/jornada/FIM-DO-TRATAMENTO-PLANO.md` (5.3; D10, D11, D12, D25).
> - ⚠️ **NÃO recria `open_plan_cancellation`/`apply_plan_cancellation`**: são
>   da integração Asaas (4017a/4020) e, num banco do zero, rodam depois do core.
>   Tudo entra por gatilhos em `plan_cancellations` e portas novas.
> - ⚠️ **A fase é decidida na efetivação**: a tela chama
>   `prepare_cancellation_apply` antes do `apply_plan_cancellation`; a trava
>   `plan_cancellation_end_guard` recusa o esquecido na Fase 5
>   (DESTINATION_REQUIRED) e a saída com tratamento sobrando (TREATMENT_STILL_OPEN).
> - ⚠️ **D25**: `plan_cancellations.risks_required` (calculado ao abrir) trava a
>   assinatura até `register_cancellation_risks` (Coordenador).
> - ⚠️ **`treatment_closures.scope` ganhou 'cancelamento'** (com
>   `cancellation_id`); o Coordenador avalia (um nível) ou contata.
> - O plano vira "cancelado" (`treatment_plans.lifecycle`) quando não sobra venda viva dele.
> - Só o contrato; a venda direta segue como estava (só os riscos valem para ela).
> - Ensaio 25/25 (`scripts/ensaio-fim-do-tratamento-0426.mjs`, provado
>   quebrando; o termo é marcado sem checklist para medir só a 0426). Não visto na tela.
> - ✅ **0426 aplicada na produção (17/11/2026)** e conferida de fora, só lendo: as colunas dos riscos e o cancellation_id existem; as 3 portas novas fecham para quem não está logado.
>
> ## ⚡ 0.475.0 — VENDA DIRETA V3, VD3-4: ATENDER AGORA (ENCAIXE) E A SALA AO CHAMAR (17/11/2026; migração 0424)
>
> Decisões do dono A1–A4 em `docs/comercial/VENDA-DIRETA-V3-PLANO.md` §9. EV-374.
> - ⚠️ **ENCAIXE agora é também uma MARCA** (`appointments.is_fit_in`, 0424),
>   não só o tipo Urgência/Emergência: passa pelo conflito de horário do
>   profissional e da sala (`check_appointment_conflict` recriada — partir
>   dela) e pelas regras de horário da Agenda (`checkAgendaRules`, `fit_in=1`).
>   Fechamentos e bloqueios continuam valendo.
> - **Atender agora** no caixa (`src/components/venda-direta/encaixe.tsx`,
>   `dadosDoEncaixe`/`atenderAgora` em `caixa-actions.ts`): Avaliação ou
>   Urgência, o profissional, 15–60 min, a partir do próximo intervalo de 5
>   min (`proximoIntervalo`), pelo MESMO `createAppointment` da Agenda (quem
>   agenda, cadastro completo I4, função do profissional).
> - ⚠️ **Chamar presencial sem sala exige a sala** numa unidade com sala ativa
>   (`update_attendance` recriada → `ROOM_REQUIRED`); a escolha grava e chama
>   numa transação (`call_attendance_with_room`). Tela: `atendimento/sala-ao-chamar.tsx`.
>   Unidade sem sala (Londrina e Cambé no treino) chama como antes.
> - ✅ **0424 na produção** (o dono rodou em 17/11/2026; conferido de fora: a coluna `is_fit_in`, `call_attendance_with_room` recusa sem login e para em NOT_ALLOWED com a chave de serviço). Publicado logo depois.
> - ✅ **0424 no treino** (ensaio 11/11 em transação desfeita, provado quebrando:
>   conflito, sala). ⚠️ O `migrar:teste` NÃO tem `--listar`: aplicou junto a
>   **4018a e 4018b** (sessão do Asaas, já no `main`, fora do registro do
>   treino); rodaram sem erro. ⚠️ Até a publicação, o Chamar sem sala no site
>   do treino mostra erro (a tela de lá não tem a escolha da sala).
> - **Visto na tela** (servidor local): cadastro incompleto bloqueado com
>   "Completar cadastro"; encaixe de Urgência criado em Londrina com o Dentista
>   de Teste e já escolhido na venda; Chamar sem sala na Unidade Teste abriu
>   "Em qual sala?", gravou a Sala 2 e seguiu para o cockpit. Resíduo: o
>   encaixe de Londrina e o agendamento de teste da Unidade Teste (ambos
>   concluídos). A venda não foi finalizada (avisaria pessoas reais).
> ## 🧭 0.474.0 — FIM DO TRATAMENTO, ETAPA 4: O ABANDONO E A LISTA (17/11/2026; migração 0423)
>
> Plano: `docs/jornada/FIM-DO-TRATAMENTO-PLANO.md` (seções 6 e 7; D16, D19).
> - ⚠️ **`treatment_abandonments`: uma aberta por cliente** (índice
>   `treatment_abandonments_one_open`). Etapas: reagendar (Recepção) → contato
>   (Coordenador) → gerente → cancelamento → encerrado. Grava só pelas portas.
> - ⚠️ **Quem abre é a varredura diária** `treatment_abandonment_scan` (cron
>   `risarte-abandono-daily`, 03:20 UTC; prazo `abandon_no_schedule_days`).
>   Fase 5 + sessão `pending` + nenhum horário futuro + última atividade
>   (`_ultima_atividade`) além do prazo.
> - ⚠️ **Agendar encerra** (gatilho `treatment_abandonment_on_appointment`); o
>   termo de cancelamento cumpre a decisão "cancelamento"
>   (`treatment_abandonment_on_cancellation`).
> - ⚠️ **Fase 7 pelo abandono NÃO fecha as sessões** (D16.4): elas seguram a volta.
> - A lista: `clients_without_next_step` (Coordenador e Gerente), página
>   `/jornada/sem-proximo-passo`; prazo `stalled_treatment_days`.
> - Ensaio 35/35 (`scripts/ensaio-fim-do-tratamento-0423.mjs`, provado
>   quebrando); régua `abandono.test.ts`. O treino não tem Gerente em
>   Londrina: o ensaio cria um na transação. Não visto na tela.
> - ✅ **0423 aplicada na produção (17/11/2026)** e conferida de fora, só lendo: as 2 tabelas (vazias), os 2 prazos (30 dias) e as 6 funções fechadas para quem não está logado.
>
> ## 🩺 0.473.0 — FIM DO TRATAMENTO: UMA DECISÃO POR CLIENTE (17/11/2026; migração 0422; relato OC-00185)
>
> Plano: `docs/jornada/FIM-DO-TRATAMENTO-PLANO.md`, 12.2. Defeito confirmado: uma
> pergunta por plano/venda sem agrupar; venda direta não fechada abria pergunta;
> sem janela pelo caminho da ficha.
> - ⚠️ **Líder e seguidores:** `treatment_closures.grouped_into`. Só o líder é a
>   decisão (índice único `treatment_closures_one_decision`); o gatilho
>   `treatment_closure_sync_group` espelha o líder nos seguidores e promove um
>   seguidor quando o líder sai como reavaliado/reaberto. A qualidade continua
>   por plano (cada fechamento encerra o seu).
> - ⚠️ **`answer_treatment_closure` tem 4 parâmetros** (considerações e a escolha
>   manter/antecipar); `_fechamento_reavaliar` tem 3. Recriadas na 0422: ao
>   recriar, partir dela. Novas: `_fechamento_do_plano`, `_horario_com_coordenador`,
>   `closure_coordinator_slot`, `request_sooner_reevaluation`, gatilho
>   `treatment_closure_on_direct_sale` (venda direta só abre ao virar `concluida`).
> - Horário com o Coordenador (F1): o próximo agendado/confirmado com quem é
>   Coordenador na unidade, de qualquer tipo; > 30 dias pede manter/antecipar.
> - Ensaio 25/25 (`scripts/ensaio-fim-do-tratamento-0422.mjs`, provado
>   quebrando), 0418 com 0420+0421+0422 35/35, 0421 com a 0422 20/20; régua
>   provada quebrando. Não visto na tela.
> - ✅ **0422 aplicada na produção (17/11/2026)**: conferência 6·0·1·1·true·3·false·true·false (nenhum cliente com duas decisões); conferida de fora: sem login, `answer_treatment_closure` (4 parâmetros), `request_sooner_reevaluation`, `closure_coordinator_slot` e `_horario_com_coordenador` recusam; as colunas novas existem. Push depois da migração.
>
> ## 💳 0.472.0 — VENDA DIRETA V3, VD3-3: O PIX NA JANELA (17/11/2026; sem migração)
>
> Plano e decisões P1–P3 em `docs/comercial/VENDA-DIRETA-V3-PLANO.md` §8. EV-371.
> - **A cobrança da vez na caixa Pagamento**: `src/components/venda-direta/pagamento.tsx`
>   (`PagamentoPeloAsaas`): QR do Pix desenhado na tela pelo `qrcode` 1.5.4
>   (dependência nova, P1) a partir do copia e cola guardado; Copiar Pix,
>   Abrir o link, Linha digitável, WhatsApp para o telefone do cliente.
>   Regras puras em `venda-direta-caixa.ts` (`cobrancaDaVez`,
>   `esperandoOAsaas`, `cobrancaParaNascer`, `comprovanteDaVenda`).
> - ⚠️ **Ao vivo**: confere a cada 5 s enquanto a cobrança espera — e por até
>   2 min enquanto ela NASCE depois da assinatura. ⚠️ O `sale_charges_read`
>   devolve **"agendada para hoje"** enquanto a cobrança não nasceu: hoje (ou
>   antes) conta como "nascendo". ⚠️ O meio da cobrança vem **`PIX`**
>   (maiúsculas) e o da parcela `pix`. ⚠️ Leitura que falha (o
>   `sale_charges_read` estourou o tempo na hora da baixa) mantém a tela e
>   segue conferindo.
> - **Comprovante pelo WhatsApp** (D4/P2, texto aprovado) na venda concluída,
>   com a data da conclusão; `loadClientDirectSales` passou a trazer o nome da
>   unidade e a data de conclusão de cada venda.
> - **Visto na tela** (servidor local, Recepção de teste, Londrina com o Asaas
>   de sandbox): Pix → termo (ZapSign de mentira) → assinatura simulada → a
>   cobrança nasceu no sandbox e o QR apareceu sozinho → aviso
>   `PAYMENT_RECEIVED` aplicado pelo caminho do webhook → venda concluída
>   sozinha (VD-00610) → comprovante conferido. O teste achou e corrigiu 4
>   defeitos (agendada para hoje, `PIX` maiúsculo, leitura com falha, unidade
>   no comprovante). ⚠️ A cobrança automática de **Londrina está desligada no
>   treino**: as vendas de teste foram marcadas uma a uma em
>   `sale_auto_charges` (a unidade não foi ligada). Resíduo: VD-00609,
>   VD-00610 (pagas, cobranças `liquidada` no sandbox por aviso simulado) e
>   uma 3ª venda sem cobrança (cliente "Teste Asaas ASA2 Paciente").
> - Na produção nada muda até a ASA7 (sem Asaas, a caixa segue com
>   "Confirmar que recebeu").
>
> ## 👥 0.468.0 — FUNÇÕES DE APOIO, F4: EQUIPE E COBERTURAS (17/11/2026; migração 0419)
>
> Plano (D1–D15, seção 10): `docs/equipe/FUNCOES-DE-APOIO-PLANO.md`. Manual 2.5 e
> a tabela do Painel da rede; EV-367. **As 4 entregas do plano estão feitas.**
> - ⚠️ **Uma conta, duas telas e os avisos:** `_coverage_panel_units_raw` e
>   `_coverage_panel_people_raw` (0419). A tela lê pelas portas (`coverage_panel_*`,
>   quem vê = `_coverage_visible_clinics`, D12); a rotina `role_coverage_daily`
>   chama `_coverage_network_notices`, que usa as MESMAS funções. Ao recriar
>   `role_coverage_daily`, partir da 0419.
> - ⚠️ **Limiares (30/60/15/30%/5) em dois lugares:** `coberturas-painel.ts` e a
>   rotina da 0419 (régua `funcoes-de-apoio-f4.test.ts`).
> - Avisos um por fato (`coverage_notices`, fora da auditoria), link
>   `/risartanos/coberturas`, categoria **Equipe** no sino.
> - Limites honestos: tempo ativo não é ponto; `access_sessions` não tem unidade;
>   "a função principal caiu?" (10.2) **não foi feito** (a auditoria não diz com
>   qual função a pessoa agiu); a pessoa em cobertura não vê o próprio tempo.
> - ⚠️ A 0418 é da sessão do fim do tratamento (renumerada da 0416): por isso a
>   minha é a 0419 e a versão 0.468.0 (0.466.0 = AP175, 0.467.0 = fim do tratamento).
> - Ensaio no treino 29/29 (desfeito). ✅ 0419 na produção pelo dono em 17/11/2026;
>   conferido de fora: sem login as portas e a rotina recusam, a chave de serviço
>   para em NOT_ALLOWED, `coverage_notices` existe. Não visto na tela.

> ## ✅ 0.471.0 — FIM DO TRATAMENTO, ETAPA 3: O CONTROLE DE QUALIDADE (17/11/2026; migração 0421)
>
> Plano: `docs/jornada/FIM-DO-TRATAMENTO-PLANO.md` (D1, D7, D8, D18, D22, D23, D24, C1).
> - ⚠️ **Cinco níveis = `plan_quality_reviews.level`**; o `status` (aprovado /
>   revisao / reprovado) continua, DERIVADO do nível. `set_plan_item_quality`
>   ganhou `p_level` (8 parâmetros, recriada na 0421: ao recriar, partir dela).
> - ⚠️ **A trava "100% aprovado" conta a opção VENDIDA** (negociação aceita com
>   venda fechada, sem os itens excluídos); antes contava a opção principal. Com
>   a trava, o fechamento do plano encerra como "reavaliado".
> - ⚠️ **Sem itens de plano (ortodontia, venda direta): `register_closure_quality`**.
> - ⚠️ **`register_closure_contact` tem 8 parâmetros** (satisfação 0–10 e
>   queixa; queixa obriga "revisar"). Recriada na 0421.
> - ⚠️ **Sair da Reavaliação = `conclude_reevaluation`** (QUALITY_PENDING; retorno
>   +6 meses); "Concluir a reavaliação" não usa mais o `move_client_phase`.
> - O checklist aparece por fechamento aberto, em qualquer fase (C1).
> - Ensaio 20/20 (`scripts/ensaio-fim-do-tratamento-0421.mjs`, provado
>   quebrando) e o da 0418 com 0420 e 0421 por cima, 35/35. Não visto na tela.
> - ✅ **0421 aplicada na produção (17/11/2026)** e conferida de fora, só lendo: colunas novas, nenhuma avaliação sem nível, as 4 funções com a assinatura nova e fechadas para quem não está logado.
>
> ## 🦷 0.470.0 — FIM DO TRATAMENTO: A INSTALAÇÃO ORTODÔNTICA NÃO TERMINA O PLANO (17/11/2026; migração 0420)
>
> Correção da 0418, combinada com a sessão "Módulo de Ortodontia": com a 0417
> (AP175, 0.469.0, ainda sem push), a instalação é só sessão do plano, e o plano
> com só a instalação abria a pergunta do fim logo depois de instalar.
> - ⚠️ **`_sessao_ortodontica`** = o critério da 0417 (`specialty ilike %ortod%`).
>   `treatment_closure_on_session` recriada na 0420: ao recriar, partir dela.
> - Ensaio 6/6 (`scripts/ensaio-fim-do-tratamento-0420.mjs`, provado quebrando)
>   e o da 0418 com a 0420 por cima, 35/35. Versão 0.470.0 (a 0.469.0 é da AP175).
>   ✅ **0420 no treino e na produção** (o dono, 17/11/2026; conferido de fora).
>
> ## 🦷 0.476.0 — ORTODONTIA, AP176: O TIPO "MANUTENÇÃO ORTODÔNTICA" (17/11/2026; migração 0425)
>
> Etapa B do AP175, com as decisões do dono (17/11/2026): tipo novo
> `ortho_maintenance`, o ÚNICO que vira manutenção do caso (em tratamento ou
> em acompanhamento; o controle da contenção usa o mesmo); atendem dentista e
> Coordenador; os já ligados continuam; com o tipo próprio a manutenção liga
> seja quem for que atenda e o repasse vai para quem fez. **Outro tratamento
> em paralelo = dois atendimentos seguidos no mesmo dia** (opção 1 do dono):
> a janela avisa e, ao salvar, já prepara o segundo (`emSeguida`).
> - ⚠️ **Tipo de agendamento novo = `APPOINTMENT_TYPES` + `TYPE_PROVIDER_ROLES`
>   + `_provider_serves_type`** (a régua agora lê a migração MAIS NOVA que
>   define a função). Valor de enum novo não pode ser USADO na mesma
>   migração (só comparar como texto).
> - ⚠️ Ao recriar `ortho_appointment_sync`, partir da 0425.
> - ✅ **0425 nos dois bancos**: treino (reaplicada; ensaio 10/10 com ela
>   gravada, e o da 0417 de novo, 23/23) e produção (o dono, 17/11/2026;
>   conferência `1 · 1 · 1 · 0`; conferido de fora: a produção aceita o tipo
>   `ortho_maintenance` e recusa um tipo inventado). Push depois da migração. A 0423 (Jornada) e a 0424 (Venda
>   direta) são de outras sessões. EV-375. Na tela (servidor local + treino):
>   a lista de tipos, o link da ortodontia, a pergunta do hábito antigo e o
>   "em seguida" de ponta a ponta (17/11/2026; os dois agendamentos de teste
>   de 14/12 do Thiago ficaram cancelados no treino).

> ## 🦷 0.469.0 — ORTODONTIA, AP175: SESSÃO DE PLANO NÃO É MANUTENÇÃO (17/11/2026; migração 0417)
>
> Relato da sessão da Jornada (16/11/2026), confirmado no treino em transação
> desfeita: sessão de plano com o ortodontista virava manutenção, a instalação
> pagava **dois repasses** e uma sessão comum definia o ortodontista. Decisões
> do dono (16/11/2026): a instalação é **só a sessão do plano** (O6; um
> repasse), e **concluí-la inicia o caso sozinho**; o tipo "Manutenção
> ortodôntica" na agenda fica para a etapa B.
> - ⚠️ **A agenda grava o agendamento e SÓ DEPOIS liga as sessões**
>   (`link_appointment_sessions`), e desliga a sessão não feita ao concluir
>   (0105/0176/0314). Por isso `ortho_appointment_sync` dispara também em
>   `treatment_session_id`, olha as DUAS ligações e solta a manutenção
>   (`_ortho_release_maintenance`; `ortho_maintenances.from_appointment`).
>   Mudar só a ligação nunca cria manutenção.
> - ⚠️ **O início do tratamento é `_ortho_begin_treatment`** (a tela e a
>   sessão). A instalação é o gatilho `ortho_session_sync` em
>   `treatment_sessions` (procedimento de especialidade Ortodontia concluído,
>   caso aguardando). Ao recriar `ortho_set_status` ou
>   `ortho_appointment_sync`, partir da 0417.
> - Dados: manutenção não realizada presa a sessão de plano é solta; a
>   realizada fica e a conferência conta (o Financeiro olha).
> - ✅ **0417 nos dois bancos**: treino (reaplicada; ensaio 25/25, desfeito) e
>   produção (o dono, 17/11/2026; conferência `0 · 0 · 1 · 1 · 0` — nenhuma
>   manutenção realizada presa a sessão de plano, ou seja, **nenhum repasse em
>   dobro pago na produção**; conferido de fora: `_ortho_begin_treatment` e
>   `_ortho_release_maintenance` existem e recusam sem login, a de controle
>   responde "não encontrada"). Push depois da migração.
>   A Jornada (0418) lê `ortho_cases.status` e reage à passagem para
>   "contencao" por gatilho próprio — nada aqui a afeta. EV-368. Não visto na tela.

> ## 🏁 0.467.0 — FIM DO TRATAMENTO, ETAPA 2: O MOTOR (17/11/2026; migração 0418)
>
> Plano, achados e as 30 decisões do dono em `docs/jornada/FIM-DO-TRATAMENTO-PLANO.md`
> (versão 3). O defeito era total: a pergunta do fim (0019) nunca abriu em
> nenhum dos dois bancos — ela esperava o sub-status "Tratamento Finalizado",
> que só o botão manual marcava.
> - ⚠️ **"Sobra tratamento?" = `_tratamento_em_aberto`** (regra ÚNICA): sessão
>   pendente/agendada de QUALQUER venda, complemento em andamento, ortodontia
>   aguardando início/em tratamento/suspensa (a contenção não segura). A
>   `_outra_venda_em_tratamento` (0360, cancelamento) ainda é a antiga: a
>   Etapa 5 troca.
> - ⚠️ **O fechamento = `treatment_closures`** (+ `treatment_closure_contacts`),
>   um por plano / venda direta / caso ortodôntico / urgência. Nasce pelos
>   gatilhos `treatment_closure_on_session` (última sessão concluída de plano
>   VENDIDO e não cancelado; revisão/refação não refaz a pergunta),
>   `treatment_closure_on_ortho` (passagem para `contencao`; só LÊ a
>   ortodontia) e `treatment_closure_on_appointment` (urgência concluída na
>   Fase 1 → "agendar avaliação"; avaliação agendada resolve; reavaliação
>   concluída na Fase 5 encerra). Todos blindados: erro vira `raise warning`,
>   nunca derruba a baixa.
> - ⚠️ **Situação do plano automática:** "Em tratamento" na 1ª sessão feita,
>   "Concluído" na última. Reabrir sessão volta o cliente a "Em Tratamento".
> - ⚠️ **Portas:** `answer_treatment_closure` (quem executou ou o Coordenador;
>   "Não sei" só quem executou; D21: o Coordenador muda enquanto nada
>   aconteceu) e `register_closure_contact` (3 tentativas para "sem
>   contato"; retorno sugerido +6 meses). Fase só muda quando NÃO sobra nada
>   (`_jornada_mover_por_evento`).
> - ⚠️ **Check-in sem a regra 1→5 da urgência** (D13). `set_journey_status`:
>   "Tratamento Finalizado" só o Admin (D9). Saiu o gatilho
>   `clients_treatment_finished` (0019); `journey_decisions` fica como
>   histórico vazio.
> - ⚠️ **`procedures.requires_reevaluation`** (D17): "Sim" automático; só o
>   Admin (trava `procedures_reevaluation_guard`; a regra `procedures_write`
>   já era só do Admin). Lido À PARTE na tela de Procedimentos.
> - Telas: janela da pergunta no Atendimento (não fecha sem resposta,
>   `pergunta-do-fim-dialog.tsx`), tarefas no "Precisa de atenção"
>   (`fim-do-tratamento.tsx`, substitui `pending-decision.tsx`), marcação no
>   cartão do procedimento, Reavaliação na agenda da Fase 5. Regras puras em
>   `src/lib/fim-do-tratamento.ts`; régua `fim-do-tratamento.test.ts`.
> - Numerada **0418** (a 0417 é do AP175, ortodontia; a 0416 ficou sem uso).
>   Feito no worktree `wt-fim-tratamento`, branch `feature/fim-do-tratamento`.
> - ✅ Ensaio no treino 35/35 em transação desfeita, provado quebrando
>   (urgência, pergunta, ortodontia); ensaio em `scripts/ensaio-fim-do-tratamento-0418.mjs`.
>   ✅ **0418 no treino** (`migrar:teste`, 17/11/2026; conferência
>   `docs/jornada/0418-CONFERENCIA.sql` 2·12·5·0·1·true·false·0). ✅ **0418 na produção** (o dono, 17/11/2026, `audit_attach_all` = 2;
>   conferido de fora: tabelas e coluna existem, sem login a porta recusa, a
>   chave de serviço para em NOT_ALLOWED). Publicada depois da 0.468.0 (F4).
>   **Não visto na tela.** Próximas etapas: 3 (qualidade em cinco níveis +
>   satisfação), 4 (abandono + lista), 5 (cancelamento), 6 (prazos).
>
> ## ✍️ 0.465.0 — VENDA DIRETA V3, VD3-2: O TERMO PELA ZAPSIGN (16/11/2026; migração 0415)
>
> Plano e decisões V1–V3 em `docs/comercial/VENDA-DIRETA-V3-PLANO.md` §7. EV-365.
> - **O termo sai no Finalizar** (e ao salvar o pagamento de uma venda que
>   não tinha): `src/lib/venda-direta-termo.ts` (envio) e
>   `venda-direta-termo-texto.ts` (texto provisório, regra pura). Assina o
>   cliente ou o responsável (menor); sem testemunha, sem a Risarte.
> - ⚠️ **Quem envia = quem FECHA a venda (V1)**, pela porta
>   `direct_sale_term_package` — a Recepção NÃO ganhou a permissão geral de
>   envio. `enviarPacote` aceita o pacote de origem `direct_sale` quando o
>   banco responde `direct_sale_can_handle_term`.
> - ⚠️ **Assinou na ZapSign → o GATILHO** `signature_packages_direct_sale_signed`
>   marca a venda (`contract_signed_source = assinatura_digital`, em nome de
>   quem enviou); vale para o aviso e para o reprocesso da rotina. Erro vira
>   evento `direct_sale_mark_failed` do pacote, nunca derruba o aviso.
> - ⚠️ **TRAVA `direct_sales_term_guard`**: pessoa logada não marca o termo
>   sem ZapSign ou sem papel (`PAPER_REQUIRED`). Sem usuário (aviso, rotinas,
>   ensaios por SQL) e venda de R$ 0,00 passam. Caminho novo que marque o
>   termo tem de gravar a origem.
> - **Papel (V2, quem fecha)**: pasta `termos-venda-direta`
>   (`<venda>/<uuid>.<ext>`), porta `direct_sale_mark_paper`.
> - Cancelar a venda cancela o termo vivo na ZapSign (`cancelarTermoDaVenda`).
> - Comercial → Venda direta: o "Contrato assinado" à mão virou "Abrir no
>   caixa"; desmarcar segue só para o Gerente.
> - ✅ **0415 no treino** (ensaio 20/20 em transação desfeita, provado
>   quebrando: trava, marca, quem); régua `venda-direta-termo.test.ts`,
>   provada quebrando. ⚠️ O `migrar:teste` aplicou junto a **4020** (distrato,
>   da sessão do Asaas), que estava fora do registro do treino; rodou sem erro.
> - **Visto na tela** (servidor local, ZapSign de mentira, Recepção de
>   teste): pagamento → termo enviado (ASS-000099) → aviso "assinado"
>   simulado → caixa verde sozinha → Recebi → VD-00592 concluída (conferido no
>   banco). **Não clicado:** Assinar agora (link), WhatsApp, papel pela tela
>   (o papel foi provado no ensaio do banco). Resíduo no treino: VD-00592 e o
>   ASS-000099 (cliente "Teste do portão 2 (pode ignorar)").
> - ✅ Texto do termo aprovado pelo dono (16/11/2026). ✅ **0415 na produção** (o dono rodou em 16/11/2026; conferido de fora: colunas novas, pasta privada `termos-venda-direta`, as três portas recusam sem login e a chave de serviço para em NOT_ALLOWED; os gatilhos não aparecem pela API). Publicado.
>
> ## 👥 0.464.0 — FUNÇÕES DE APOIO, F3: AS TELAS (16/11/2026; sem migração)
>
> Plano (D1–D15): `docs/equipe/FUNCOES-DE-APOIO-PLANO.md`. Manual 2.5; EV-364.
> - Ficha do Risartano, aba Acesso: **Adicionar função de apoio**, a lista com
>   Encerrar agora / Cancelar / Revisado (`FuncoesDeApoio`). ⚠️ A regra da tela
>   mora em `src/lib/funcoes-de-apoio.ts` (espelho do banco: até 2, combinação
>   proibida). ⚠️ A linha de apoio não sai pela lixeira (`removeUserRole` recusa).
> - ⚠️ **A sessão tem `coberturas`** (lidas da mesma consulta das funções, sem
>   ida a mais ao banco): Início "Você está cobrindo…" e menu "(apoio)".
> - Ficha: "Sistema real em cada unidade" por (unidade, função).
> - Não visto na tela (no treino a ficha é só consulta).

> ## 🛒 0.463.0 — VENDA DIRETA V3: O CAIXA EM UMA JANELA (16/11/2026; sem migração)
>
> Pedido do dono (a venda direta "confusa, em duas abas, tudo à mão"). Plano e
> decisões em `docs/comercial/VENDA-DIRETA-V3-PLANO.md` (VD3-1 a VD3-4). Esta
> é a **VD3-1**. EV-363.
> - **Uma janela** (`src/components/venda-direta/caixa.tsx`): o que vende,
>   como paga, assinar e receber. Abre do **Atendimento** (botão Vender, o
>   atendimento já escolhido), do prontuário e da fila **Para receber**.
> - ⚠️ **As regras de tela moram em `src/lib/venda-direta-caixa.ts`** e
>   espelham `setDirectSaleConditions` e `directSaleViolations`: mudou a conta
>   do servidor, muda lá (régua `venda-direta-caixa.test.ts`).
> - ⚠️ **"Recebi R$ …" é a BAIXA da parcela** (`registerReceipt`), que conclui
>   a venda no banco (4011, `_counter_confirm_sale`) — não é a chave
>   "pagamento confirmado". Exige o termo assinado.
> - ⚠️ **A exceção "atendeu antes de vender" é decidida no servidor**
>   (`atendidoAntesDaVenda`: atendimento concluído ou de dia anterior). O
>   pop-up antigo marcava exceção para qualquer horário já iniciado.
> - **Corrigido de passagem** (`direct-sale-loader.ts`): a venda do prontuário
>   vinha sem a regra do meio (oferecia os meios antigos) e os itens eram
>   lidos sem filtro (a API corta em 1.000 linhas: a venda aparecia vazia).
> - `SaleItem` (o painel longo) continua em **Comercial → Venda direta**.
> - **Não feito nesta entrega:** o termo pela ZapSign (VD3-2, migração nova),
>   o Pix na janela (VD3-3), "Atender agora" (VD3-4), o motivo ao desmarcar o
>   termo (D5: hoje só esconde o botão de quem não é Gerente), a agenda.
> - **Visto na tela** no servidor local de teste, como a Recepção de teste: o
>   Vender, a fila, as etapas de vendas abertas e uma venda de teste de ponta a ponta com o OK do dono (VD-00587, cliente "Teste do portão 1 (pode ignorar)", Unidade Teste, R$ 300,00 em dinheiro): Finalizar, Termo assinado e Recebi pela janela; conferido no banco, só lendo — venda concluída com a fonte `balcao`, parcela paga, baixa registrada, receita e recebimento no razão (1.1.02), sessão em aberto, sem exceção. Não testado na tela: o caminho pelo Asaas (Pix/boleto/cartão), o parcelado, o desconto, a permuta, o Coordenador e o cancelamento.
>   ⚠️ O teste achou o selo da situação VAZIO na aba Sessões: constante de
>   arquivo "use client" chega vazia à página de servidor — o selo mora em
>   `SELO_DA_VENDA` (`venda-direta-caixa.ts`, régua). Resíduo no treino: a
>   VD-00587 e o aviso dela a 1 Consultor real. Publicado no `main` em 16/11/2026
>   ("pode publicar" do dono), com o Word do manual regerado.
>
> ## 👥 0.462.0 — FUNÇÕES DE APOIO, F2: AS COBERTURAS NO BANCO (16/11/2026; migração 0414)
>
> Plano aprovado (D1–D15): `docs/equipe/FUNCOES-DE-APOIO-PLANO.md`. Sem botão ainda (F3). EV-373.
> - ⚠️ **A trava agora é `unique (user_id, clinic_id, role)`.** Linha de apoio só
>   com `coverage_id`; até 2 de apoio, combinação proibida e principal
>   obrigatória no gatilho `_support_role_guard`. Script/semente com
>   `on conflict (user_id, clinic_id)` precisa do `where assignment_kind = principal`.
> - ⚠️ **Cobertura = `role_coverages`**; a linha de apoio nasce/sai só por
>   `_role_coverage_activate`/`_role_coverage_finish` (portas: grant/end/cancel/
>   review, só Admin). A temporária libera o sistema real pela fonte `cobertura`.
> - ⚠️ **A janela `user_clinic_roles` esconde a linha com `ends_at` vencido**;
>   rotina `role_coverage_daily` (00:05) começa, avisa 2 dias antes e encerra.
> - Limites da rede (`coverage_settings`) nascem só avisando (D13). O espelho do
>   treino leva só a função principal.
> - Ensaio no treino 26/26 (desfeito). Código CB- (não AP-, que é do backlog).

> ## 👥 0.461.0 — FUNÇÕES DE APOIO, F1: OS LEITORES PRONTOS PARA DUAS FUNÇÕES NA MESMA UNIDADE (16/11/2026; migrações 0413 e 2012)
>
> Plano aprovado pelo dono (D1–D15): `docs/equipe/FUNCOES-DE-APOIO-PLANO.md`.
> A trava `unique (user_id, clinic_id)` CONTINUA (sai na F2). EV-361.
> - ⚠️ **`assignment_kind`** (principal | apoio) em `user_clinic_roles_all`;
>   uma principal por pessoa por unidade (`user_clinic_roles_one_principal`).
>   **Nível de carreira, repasse e prêmio do Indica leem a PRINCIPAL** (régua
>   reprova migração nova que leia o nível sem `assignment_kind`).
> - ⚠️ **A tranca é por FUNÇÃO:** `system_closed_clinics` tem `role` (PK de 3
>   colunas); a janela `user_clinic_roles` esconde só a função fechada;
>   `grant_clinic_access`/`revoke_clinic_access` ganharam `p_role`
>   (`ROLE_REQUIRED` com duas funções). App: `aplicarTranca` agrupa por unidade.
> - ⚠️ **Aviso igual no mesmo instante entra uma vez** (gatilho
>   `notifications_dedupe` em `notifications`).
> - Ensaio no treino 15/15 (desfeito). 2012 é da faixa do Indica (INDICA 0.9.1).

> ## 🔐 0.460.0 / EMPRESARIAL 0.108.0 / 1048 — PERMISSÕES EXPLICADAS E AS DO EMPRESARIAL NA MATRIZ (16/11/2026)
>
> Pedido do dono: ver e personalizar quem pode o quê no Empresarial ("hoje não
> consigo ver quem pode editar as empresas") e TODA permissão com explicação
> simples do que libera e do que bloqueia.
> - **Textos:** `src/lib/permissoes-explicacoes.ts` (o que é · se liberado ·
>   se bloqueado), escritos a partir de onde cada permissão é conferida no
>   código; a tela `/admin/permissoes` mostra (`ExplicacaoDaPermissao`).
>   ⚠️ **Permissão nova sem os três textos reprova** (`permissoes-explicacoes.test.ts`).
> - **Empresarial:** `acao.empresarial.gerir`, `carteira`, `cobrancas`,
>   `titulares`, `configurar` (grupo "Ações — Empresarial"). App:
>   `access.ts` pergunta à matriz (`isProgramManager`, `isProgramFinance`,
>   `canConfigureProgram`, `canManageEmployees`, `isRislifeConsultant` =
>   carteira). Banco (1048): `empresarial.pode(cap)` (como `signature_can`),
>   as funções de decisão e as regras de linha que tinham o papel escrito; as
>   portas definer de titular pedem a permissão; levar à unidade
>   (`complete_employee`, `link_dependent`) exige unidade no alcance.
>   ⚠️ Padrões do banco (`_padrao_da_permissao`) = `permissions.ts` (régua
>   `permissoes-empresarial.test.ts`).
> - Com a matriz padrão ninguém ganha nem perde nada (ensaio papel por papel;
>   única diferença: a MARCA de titulares do Consultor RisLife, que o app e a
>   regra da tabela já davam — o efeito de levar à unidade segue barrado).
> - Ensaio no treino 24/24 (`scripts/empresarial-ensaio-1048.mjs`, desfeito;
>   `QUEBRA=gerir`/`carteira` reprovam); réguas provadas quebrando. Manual
>   13b e Empresarial §3; EV-360. **Não visto na tela.**
> - Achado (a registrar no backlog com o OK do dono): vários itens de MENU só
>   escondem o atalho — a tela abre pelo endereço.
> - ✅ **1048 nos dois bancos** (produção pelo dono em 16/11/2026, conferência
>   5·5·2·18; conferido de fora: sem login `pode` e `can_configure_program`
>   recusam com "permission denied", a de controle responde "não encontrada";
>   as 5 permissões semeadas com os papéis de antes).

> ## 💳 0.459.1 — ASA4, ENTREGA 6: DISTRATO COM CHECKLIST (16/11/2026; Asaas 0.17.0, migração 4020) — NA PRODUÇÃO
>
> - **Nada é distratado sozinho:** o pedido registrado na ficha e o contrato em atraso há 60 dias (Central) avisam o Gerente, que abre o distrato ou mantém o contrato, com o motivo.
> - **A checklist** de 8 itens e o termo assinado vêm antes de qualquer cancelamento, no Asaas ou no riSZon.
> - **O acordo de várias vendas** é reduzido na proporção da venda, e o termo mostra antes e depois (trecho para o jurídico).
> - **A venda direta com pago** passa pelo distrato, sem multa; a parcial cai; a Ortodontia é interrompida.
> - **A devolução por Pix da unidade** é pedida com o termo anexado e autorizada pelo Financeiro; a taxa continua devida.
> - Vai junto o aviso das assinaturas antigas na tela das mensalidades (0.456.4).
>
> Ensaio 64/64, provado quebrando; sandbox 4/4; o roteiro do dono feito pela tela (A, B, C e D passaram; 4 defeitos achados e corrigidos). **Na produção em 16/11/2026:** o dono rodou a 4020, e a conferência bateu (23, 3, 6, 60, 0, true); `main` em 7d05d68f, produção mostrando 0.459.1; de fora, as 11 portas novas barram o anônimo. **Falta:** a 4020a (estorno parcial pelo Asaas), depois da prova do cartão parcelado em 17/11. Spec 19.35 a 19.36; manual 13g.17; EV-359.
> ## 🎓 0.459.0 — CERTIFICAÇÃO: APROVEITAR AS TAREFAS DE OUTRA CERTIFICAÇÃO (16/11/2026; migração 0412)
>
> AP172 (pedido do dono no OC-00016), decisões D1–D4 como recomendado:
> o Admin escolhe pessoa por pessoa ("missão completa" é o padrão); só
> aproveita quando a outra certificação exigiu pelo menos o mesmo número;
> só novatos; só de certificação já obtida. Manual "⚠️ A missão só começa
> quando você aceita"; EV-358.
> - ⚠️ **Aproveitável = `_training_reusable_items`** (lê o RETRATO do
>   certificado: `snapshot.itens` com `minimo` e `feito`). Congelado na
>   convocação em `training_enrollments.reused_items`.
> - ⚠️ **`open_training_campaign` ganhou `p_reduced` (8 parâmetros, drop +
>   create).** Ao recriar, partir da 0412. O app só manda `p_reduced` quando há
>   escolha.
> - ⚠️ **Medição: a tarefa aproveitada não vai ao treino** (`aproveitadaPara`):
>   só vale se o feito de lá cobre o mínimo de HOJE. Todo caminho que mede uma
>   matrícula passa `aproveitadas: lerAproveitadas(reused_items)`.
> - Ensaio no treino 10/10 (transação desfeita). Não visto na tela.

> ## 🧤 0.458.0 — CONCLUIR ATENDIMENTO DE MÊS FECHADO (16/11/2026; migração 0411)
>
> Relato OC-00181 (treino, Admin Master): duas apresentações comerciais de
> 26–27/10 presas "em atendimento" (chamadas em 13 e 15/11, depois da venda já
> concluída em 09/11) e o Concluir voltando PERIOD_CLOSED: o gatilho
> `consume_attendance_kit` (0218) baixava o kit com `starts_at::date`, em
> outubro já FECHADO na Londrina. **0411** (decisões do dono): apresentação
> comercial não consome o kit; a baixa usa o dia do BRASIL e, com o mês
> fechado (`is_period_closed`), o dia da conclusão, com a data original no
> motivo. A tela traduz PERIOD_CLOSED (`agenda/actions.ts`). Ensaio no treino
> 5/5 (com o "antes" recusando); régua `kit-do-atendimento-oc-00181.test.ts`.
> Feito no worktree `wt-oc181`. **Não visto na tela.** ✅ **0411 aplicada nos
> dois bancos** (produção pelo dono em 16/11/2026; função de gatilho não é
> conferível de fora pela API).
> - ⚠️ Ao recriar `consume_attendance_kit`, levar os dois desvios da 0411.
> - Achado de passagem (não mexido): `consume_session_kit` usa
>   `done_at::date` (dia de Greenwich) — das 21h à meia-noite cai no dia seguinte.
>
> ## 🎓 0.457.0 — CERTIFICAÇÃO: QUEM SAIU NÃO SEGURA A UNIDADE, E TURMA NOVA NÃO TRAVA (16/11/2026; migração 0411)
>
> Relatos OC-00015 e OC-00016 (produção, Admin Master). Decisões do dono:
> dispensa automática + botão Dispensar; "não travar quando convida uma pessoa
> para uma outra certificação". Manual "⚠️ A missão só começa quando você
> aceita"; EV-357.
> - ⚠️ **Dispensar = `_dismiss_training_enrollment`** (interna; só turma aberta,
>   só convocado/em andamento; devolve acesso suspenso pela reciclagem). Botão:
>   `dismiss_training_enrollment` (Admin, motivo). Automático pelos gatilhos
>   `training_dismiss_on_role_change` (`user_clinic_roles_all`, update/delete)
>   e `training_dismiss_on_deactivation` (`profiles.is_active`). Colunas
>   `dismissed_at/by/reason` (`dismissed_by` sem FK de propósito: 3ª ligação a
>   `profiles` deixaria embeds ambíguos).
> - ⚠️ **A trava agora é por (pessoa, função, tipo), não por unidade:**
>   `training_candidates_multi` devolve `turma_aberta` (drop + create) e
>   `open_training_campaign` pula quem já está numa turma aberta. Ao recriar
>   qualquer das duas, partir da 0411.
> - Ensaio no treino 15/15 (transação desfeita). Na produção a 0411 dispensa a
>   Luna (TR-00007, Cambé) ao rodar. **Não visto na tela.**
> - Para o backlog (pedido do dono): revisar as tarefas quando a pessoa já faz
>   outra certificação; certificação por módulo (Indica +Risos, PPR+, Ortodontia).

> ## 💳 0.456.3 — ASA4, ENTREGA 4: MENSALIDADES DO PPR+ E DA ORTODONTIA PELO ASAAS (15/11/2026; Asaas 0.16.0, migração 4018)
>
> Do jeito genérico: o caminho do Asaas trabalha com a cobrança de qualquer origem registrada (`charge_source_types`), e cada origem só informa o que é dela.
> - **Meios:** PPR+ com boleto e Pix; Ortodontia com boleto, Pix e cartão pelo link.
> - **Liga a unidade:** a partir de uma data, depois de marcar "Avisei os clientes". A recorrência espera a ASA4B.
> - **Sem multa nem juros.** O desconto de pontualidade vai até o vencimento.
> - **PPR+:** a 1ª mensalidade sai na assinatura; a suspensão aos 30 dias é sozinha; aos 90, o Gerente decide.
> - **Taxa e selo:** a taxa da rede fica retida, sem dobro, e a mensalidade vencida entra no selo.
>
> Ensaio 49/49, provado quebrando; sandbox 2/2. **Na produção em 16/11/2026:**
> - o dono rodou a 4018, e a conferência vista bateu: 2, 29, 0, 0;
> - `main` em 6ce70ffb, produção mostrando 0.456.3 (a outra sessão publicou outra 0.456.2 antes);
> - conferido de fora: as portas novas barram o anônimo;
> - nenhuma unidade ligou as mensalidades.
>
> **Falta:** o teste do dono. Spec 19.32 a 19.33; manual 13g.16; EV-356.

> ## 💳 0.455.1 — EXCEÇÃO: CANCELAR VENDA COM ACORDO DE RENEGOCIAÇÃO (15/11/2026; Asaas 0.15.0, migração 4017a)
>
> O cancelamento recusado pela 4015a passa a mostrar os acordos da venda e o caminho de cada um:
> - o acordo pendente se cancela ali mesmo;
> - o assinado, de uma venda só, pede a exceção: o Gerente ou o Admin pede; o Financeiro da Franqueadora ou o Admin autoriza, nunca quem pediu; vale 7 dias, uma vez, e cai se o acordo mudar;
> - com a exceção, o acerto conta o pago no acordo, e as parcelas abertas dele caem junto;
> - a venda direta só sem pago no acordo;
> - os acordos de várias vendas ficam para o distrato.
>
> Ensaio 39/39, provado quebrando. **Na produção em 15/11/2026:**
> - o dono rodou a 4017a, e a conferência vista bateu: 7 funções, 1 tabela, 3 colunas, true;
> - `main` em 530914c2, produção mostrando 0.455.1 (a outra sessão publicou a core 0.455.0 antes);
> - conferido de fora: as portas novas barram o anônimo.
>
> **Falta:** o teste do dono pela tela. Spec 19.30 a 19.31; manual 13g.15; EV-353.

> ## 💳 0.454.1 — ASA4, ENTREGA 3: RENEGOCIAÇÃO ASSINADA PELA ZAPSIGN (15/11/2026; Asaas 0.14.0, migração 4017)
>
> Salvar a renegociação não muda mais nada nas parcelas de hoje: o acordo fica "aguardando assinatura", e o termo vai pela ZapSign, assinado pelo responsável financeiro se houver. Assinado, os boletos antigos são cancelados no Asaas e as parcelas novas nascem com cobrança automática, com a forma; na forma 2, aparecem no mesmo link da lista da venda, só do mesmo pagador.
> - prazo de 5 dias, nunca depois do 1º vencimento novo, e expira sozinho;
> - pagamento antes da assinatura cancela o acordo;
> - cobrança externa precisa da confirmação do Gerente;
> - só entra parcela de venda fechada;
> - meios da venda direta nova, com permuta e com a maquininha pela chave;
> - desconto por componente (juros, multa, benefício e principal);
> - foto das parcelas e histórico da situação, para o futuro painel AP169.
>
> Ensaio 73/73, provado quebrando; `test:indica` 246/0. **Na produção em 15/11/2026:**
> - o dono rodou a 4017, e a conferência vista bateu: 24 funções, 2 tabelas, 0 antigas, 0 aguardando, pasta privada;
> - `main` em 231d0671, produção mostrando 0.454.1 (a outra sessão publicou a core 0.454.0 antes);
> - conferido de fora: as portas novas barram o anônimo.
>
> **Falta:** o teste do dono pela tela e o envio real do termo (com o "pode"). Spec 19.28 a 19.29; manual 13g.14; EV-352.

> ## 💳 0.453.1 — CORREÇÃO: VENDA COM ACORDO DE RENEGOCIAÇÃO EM ABERTO NÃO É CANCELADA (15/11/2026; Asaas 0.13.1, migração 4015a)
>
> Achado no plano da renegociação (19.28.11): o cancelamento do plano deixava as parcelas do acordo em aberto, sendo cobradas, e o acerto ignorava o que o cliente tinha pago nelas, o que podia cobrar em dobro. A 4015a recusa o cancelamento (abrir o termo, efetivar, cancelar venda direta) enquanto a venda tiver parcelas num acordo com parcela nova em aberto, seguindo a cadeia, ou numa renegociação esperando autorização. O erro é `RENEGOTIATED_OPEN: RN-…`, e a tela diz o código e a quem recorrer. Ensaio 13/13, provado quebrando. **Na produção em 15/11/2026:**
> - o levantamento (só leitura) não achou nenhum caso já cancelado;
> - a pré-conferência deu 0 travados;
> - o dono rodou a 4015a, e a conferência vista bateu: 2 funções, 3 gatilhos, 0 planos e 0 termos travados;
> - `main` em 147a4705, produção mostrando 0.453.1;
> - conferido de fora: a função nova barra o anônimo (401).
>
> A exceção (só o Financeiro da Franqueadora ou o Admin Master, para o acordo de uma venda só) vem na entrega logo depois da 4017. Spec 19.28.11 a 19.28.14; manual 6.6.
> ## 💼 EMPRESARIAL 0.107.0 / 1047 — IMPORTAR EMPRESAS POR PLANILHA (MIGRAÇÃO) (16/11/2026)
>
> Pedido do dono: levar ao sistema as empresas que já estão no programa, por
> uma planilha modelo com instruções. Decisões dele: benefícios = padrão da
> rede; documento que já existe = linha recusada; sem cobrança de implantação.
> - **Modelo** `/empresarial/modelo-empresas` (só gestor do programa;
>   `modelo-empresas-xlsx.ts`): abas Como preencher, **Empresas** (44
>   colunas: identificação, contrato, cobrança, preços opcionais, tratamento e
>   carência, quem assina, endereço, consultor) e **Outros CNPJs** (empresa
>   escolhida numa lista "Razão — Documento"); listas de unidades e
>   consultores numa aba escondida `Listas`.
> - ⚠️ **Colunas, listas e conferência = `planilha-empresas.ts`** (pura;
>   gerador e leitura usam a mesma lista). A conferência roda NO SERVIDOR
>   (`importarEmpresas`, contexto em `importacao-empresas-servidor.ts`);
>   tudo ou nada, erro com aba e linha do Excel.
> - **1047:** `empresarial.importar_empresas(jsonb)` (invoker): empresa,
>   documentos, unidades da parceria e preços (o branco = o da rede, porque a
>   linha da empresa substitui a da rede inteira); `DOCUMENT_EXISTS` desfaz.
> - ⚠️ **Validação de planilha no ExcelJS: UMA por faixa**
>   (`dataValidations.add("E6:E505")`), nunca célula a célula — ele ordena os
>   endereços como texto e gravava a regra DUAS vezes (E10:E505 sobre
>   E6:E505). Corrigido também no modelo de titulares (estava assim desde a
>   0.103.0); régua nos dois testes.
> - Visto no Excel de verdade (COM): listas nas linhas 6 e 250, aba Listas
>   escondida, lista de empresas compacta. Ensaio no treino 13/13
>   (`scripts/empresarial-ensaio-1047.mjs`, desfeito) e quebrando 2 vezes;
>   régua `planilha-empresas.test.ts` (13). Manual do Empresarial 8.1.
>   **Não visto na tela do sistema.**
> - ✅ **1047 nos dois bancos** (produção pelo dono em 16/11/2026, conferência
>   true·true·false; conferido de fora: sem login recusa com "permission
>   denied", a de controle responde "não encontrada").

> ## 💼 EMPRESARIAL 0.106.0 / 1046 — O GANHO NO CARTÃO E A IMPLANTAÇÃO MEDIDA PELO SISTEMA (16/11/2026)
>
> Relato do dono (produção): a empresa fechada não mostrava o cartão de ganho
> (a conferência a leva para Implantação, e o selo só existia em Fechamento);
> o cartão devia mostrar o % da implantação; os passos eram marcas à mão.
> Decisão dele: o selo "Ganho" vai para o cartão da Implantação.
> - **1046:** `empresarial.implantacao_dos_leads(uuid[])` (definer, guarda
>   `can_access_lead`, só contagens e datas): ganho_em (histórico), titulares
>   contratados/ativos, boas-vindas (CONTACTED/DECLINED), com agendamento não
>   cancelado, envio com `GUIDELINES`, reunião DONE depois do ganho.
> - ⚠️ **% da implantação = `progressoDaImplantacao(passos, medidas)`** (quadro
>   e ficha, leitura em `implantacao-db.ts`): o parcial entra no %; só chega a
>   100 sem passo faltando; a marca à mão ("Concluir mesmo assim") vence a
>   medida e EXIGE motivo. Leitura que falha = sem medidas (vale a marca), nunca
>   zero.
> - Envio ganhou o item **Orientações do programa** (`GUIDELINES`).
> - ⚠️ O indicador de certificação "Passos de implantação concluídos" conta só
>   as marcas à mão (`done_by`): o passo feito pelo sistema não pontua.
> - Ensaio no treino 15/15 (`scripts/empresarial-ensaio-1046.mjs`, desfeito) e
>   quebrando 2 vezes; régua `implantacao-medida.test.ts` (14), provada
>   quebrando. Manual do Empresarial 7.3. **Não visto na tela.**
> - ✅ **1046 nos dois bancos** (produção pelo dono em 16/11/2026, conferência
>   true·true·false; conferido de fora: sem login recusa com "permission
>   denied", a de controle responde "não encontrada", a chave de serviço lê
>   vazio — não é pessoa, não enxerga lead).

> ## 💼 EMPRESARIAL 0.105.0 / 1045 — AS VAGAS DO CONTRATO CONFERIDAS PELO BANCO (15/11/2026)
>
> Levantamento do módulo pedido pelo dono, grupo A. Decisão dele: a trava no
> BANCO, seguindo a regra de sempre (contratado + termos de inclusão aceitos;
> passou disso, termo de inclusão).
> - **1045:** gatilhos `employees_vagas_do_contrato` e
>   `dependents_vagas_do_contrato` conferem toda pessoa que PASSA A ATIVA
>   (cadastro, reativação, planilha, API). Antes, **reativar** titular
>   (`set_employee_active`) ou dependente (update direto) passava por cima do
>   limite. Só a transição conta: empresa já acima do limite segue funcionando.
>   Titular que volta traz os dependentes ativos dele para a conta.
> - ⚠️ **A conta do limite mora em `_limite_de_titulares_raw` /
>   `_limite_de_dependentes_raw` / `_dependentes_ativos_raw`**; as portas da
>   1031 (mesma guarda) chamam elas. Recusa
>   `VAGAS_<TITULARES|DEPENDENTES>:<LIMIT|MAX>:<teto>:<ativos antes>` →
>   `recusaDasVagas` (`vagas.ts`), mesmas frases do cadastro.
> - **Cancelar contrato** filtra pela empresa da tela, diz quando nada foi
>   cancelado e grava na auditoria; reativar dependente também.
> - O item "limite do plano no cadastro um a um" do levantamento NÃO era
>   defeito: ali o plano é calculado pelo banco, não escolhido.
> - Ensaio no treino 28/28 (`scripts/empresarial-ensaio-1045.mjs`, transação
>   desfeita) e quebrando 3 vezes; régua `vagas-no-banco.test.ts` (17),
>   provada quebrando. Manual do Empresarial 11 e 11.1. **Não visto na tela.**
> - ✅ **1045 nos dois bancos** (produção pelo dono em 15/11/2026, conferência
>   2·6·3; conferido de fora: sem login as funções internas e a porta recusam
>   com "permission denied", a de controle responde "não encontrada"). O
>   código subiu antes, no push de outra sessão (sem efeito sem a 1045).

> ## 🏦 0.456.2 — PLANILHA-MODELO DAS DÍVIDAS: O PROTESTO APARECE SOZINHO (15/11/2026; sem migração)
>
> Pedido do dono: "Protestada? = Sim" na aba Dívidas leva a dívida à aba
> Protestos; lá só se preenche o que falta; explicação melhor. Manual 2.3; EV-355.
> - ⚠️ **O desenho da planilha = `montarPlanilhaModelo`**
>   (`src/lib/finance/dividas-planilha-modelo.ts`; a rota só passa as listas).
>   Linha N da aba Protestos = fórmula sobre a linha N da aba Dívidas (travada,
>   aba protegida sem senha); parte livre a partir de `PRIMEIRA_LINHA_AVULSA`.
>   Títulos = `mapeamentoPadrao` (régua `dividas-planilha-modelo.test.ts`).
> - ⚠️ **Um protesto por dívida:** em `conferirPlanilha`, a linha da aba
>   Protestos ligada a uma dívida "Protestada? = Sim" substitui o protesto da
>   linha da dívida (aviso na dívida).
> - Conferido no Excel deste PC: o espelho calcula, a célula travada recusa,
>   a livre aceita; salvo pelo Excel, a leitura da importação acha 1 dívida e
>   1 protesto ligado ao nº dela.

> ## 🏦 0.456.1 — PAINEL DAS DÍVIDAS: NÚMEROS CLICÁVEIS E EM BLOCOS (15/11/2026; sem migração)
>
> Pedido do dono (imagem do Painel no treino): todo cartão abre a lista do
> que o forma, e um visual com hierarquia (três blocos com cor e ícone).
> `financeiro/dividas/cartoes-do-painel.tsx` (`CartoesDoPainel`, janela
> `ListaDoCartao`). Manual 2.3; EV-354.
> - ⚠️ **A lista de cada cartão = `dividasDoCartao` / `acordosDoCartao`**
>   (`dividas-painel.ts`), a mesma regra da conta do número — régua em
>   `dividas-painel.test.ts` (a lista soma o cartão). Cartão novo no Painel
>   entra em `CARTOES_DO_PAINEL` com a sua regra.
> - Visto na tela pelo servidor local de teste (Financeiro de teste), nos
>   temas claro e escuro: as listas de Inadimplentes (2, R$ 4.600), Economia
>   potencial, Já quitado, o CNPJ com restrição e Acordos valendo (vazio).

> ## 🏦 0.456.0 — LEVANTAMENTO DE DÍVIDAS, FASE 8: AVISOS E SIMULADOR (15/11/2026; migração 0410)
>
> Plano em `docs/Financeiro/DIVIDAS-PLANO.md` (4.4, D12, fase 8). **As 8
> fases do Levantamento estão entregues.** Avisos da rotina e de protesto/ação
> novos; categoria **Dívidas da rede** no sino; **Simulador de quitação** na
> aba Dívidas. Manual 2.3; EV-351.
> - ⚠️ **Avisos = `_debt_notices_daily`** (chamada pela `debt_daily_run`, recriada
>   na 0410 a partir da 0408 — ao recriar, partir da 0410) e o gatilho
>   `debt_restriction_notify` (protesto/ação, crítico; pula o que a importação
>   cria na mesma transação: dívida com lote e `created_at = now()`). Todos
>   pela porta `_debt_notify` (uma vez por assunto em `debt_notices`). Regra
>   por devedor → rede = `_debt_setting_int`.
> - ⚠️ **Sino:** categoria `dividas` pelo link `/financeiro/dividas`
>   (`categorizeNotification`); aviso novo das dívidas tem de apontar para lá.
> - ⚠️ **Simulador = `dividas-simulador.ts`** (puro: `ordemSugerida`,
>   `simularQuitacao`), por CNPJ; o caixa sugerido vem da ação `caixaProjetado`
>   (o mesmo `cenarioDeQuitacao` sem pagamento → menor saldo em 30 dias). Só tela.
> - Ensaio `scripts/dividas-ensaio-0410.mjs --confirmar` 15/15; `--quebrar`
>   reprova. Réguas `dividas-simulador.test.ts`, `notifications.test.ts`. 0410
>   no treino (`migrar:teste`). Visto na tela pelo servidor local de teste
>   (Financeiro de teste): o simulador com as 4 dívidas do treino (ordem certa;
>   caixa projetado negativo → R$ 0; com R$ 1.500 em Londrina, cabem 2 de 3 e
>   sobram R$ 250). **Não visto na tela:** os avisos no sino (só no ensaio).
> - ✅ **0410 aplicada nos dois bancos** (produção pelo dono em 15/11/2026,
>   "Success. No rows returned" — esperado, a 0410 não cria tabela; conferido
>   de fora: sem login `_debt_notices_daily` e `_debt_setting_int` recusam
>   (42501; a de controle, inexistente, responde "não encontrada"); a chave de
>   serviço lê a regra da rede (encerramento parado = 15 dias). Os gatilhos e
>   o corpo novo da `debt_daily_run` não aparecem pela API: conferência no fim
>   da 0410, esperado 2 · 2 · true).

> ## 🏦 0.455.0 — LEVANTAMENTO DE DÍVIDAS, FASE 7: SAÚDE FINANCEIRA E VISÕES (15/11/2026; migração 0409)
>
> Plano em `docs/Financeiro/DIVIDAS-PLANO.md` (1.3 "Visões", 4.6, fase 7).
> **Saúde financeira** no Painel (meses de receita, comprometimento, custo
> financeiro, por CNPJ e rede), **exportar** a lista (PDF e Planilha),
> **"E se eu pagar à vista?"** nas propostas e o card **"Dívidas da unidade"**
> (desligado) no Painel do Financeiro da unidade. Manual 2.3; EV-350.
> - ⚠️ **Receita e custo financeiro = a DRE oficial** (`dre_lines` +
>   `buildDre`, `carregarDreDosDevedores`), 3 meses fechados; custo
>   financeiro = conta 4.2.01. Contas em `saudeFinanceira` (`dividas-painel.ts`):
>   sem receita = "sem dados", a rede divide só quem tem receita.
> - ⚠️ **Cenário = `cenarioDeQuitacao`** (`dividas-cenario.ts`), na ação
>   `cenarioDaProposta`: o mesmo `cash_balance_before` + `cash_flow_series`
>   da tela de Fluxo de caixa; NUNCA grava. Título vencido não volta (não está
>   no previsto).
> - ⚠️ **Exportar = `dividas-exportacao.ts`** (`RelatorioPronto`, o modelo do
>   Saldo de abertura): o filtro viaja no endereço (`filtroParaOEndereco`/
>   `filtroDoEndereco`, só chaves conhecidas) e a rota refaz `linhasDaLista` +
>   `filtrarDividas` + `ordenarDividas` — as mesmas funções da tela.
> - ⚠️ **Card da unidade = porta `debt_unit_summary`** (0409; guarda
>   `_debt_can_see_unit`): só números, saldo da regra única. Permissão
>   `acao.dividas.ver_unidade` nasce SEM papel; teto Gerente e Franqueado, só
>   da própria unidade (`_debt_cap_ceiling` recriada na 0409 — ao recriar,
>   partir dela).
> - Ensaio `scripts/dividas-ensaio-0409.mjs --confirmar` 8/8 (sem papel não
>   vê; marcado para o Gerente vê só a própria unidade, com o saldo da regra
>   única, e continua sem ler `debts`; Recepção marcada fica fora pelo teto;
>   anônimo 42501); `--quebrar` reprova. Réguas `dividas-painel.test.ts`,
>   `dividas-cenario.test.ts`, `dividas-exportacao.test.ts`, `dividas.test.ts`
>   (lendo a 0409). 0409 no treino (`migrar:teste`). Visto na tela pelo
>   servidor local de teste (Financeiro de teste): Saúde financeira (Londrina
>   R$ 5.872,07/mês, 0,6 mês; franqueadora "sem dados"), o cenário da proposta
>   de R$ 1.800 da DV-000011 (o caixa da Londrina do treino já é negativo — a
>   frase passou a dizer isso), o PDF filtrado e a planilha, e o card em
>   Londrina. **Não visto:** o card como Gerente com a permissão ligada (só no
>   ensaio).
> - ✅ **0409 aplicada nos dois bancos** (produção pelo dono em 15/11/2026,
>   "Success. No rows returned" — esperado, a 0409 não cria tabela; conferido
>   de fora: `acao.dividas.ver_unidade` nos padrões com papéis vazios, nenhuma
>   linha na matriz; sem login `debt_unit_summary` e `_debt_can_see_unit`
>   recusam (42501; a de controle, inexistente, responde "não encontrada"); a
>   chave de serviço, que não é pessoa, lê vazio).

> ## 🏦 0.454.0 — LEVANTAMENTO DE DÍVIDAS, FASE 6: O PAINEL (15/11/2026; sem migração)
>
> Plano em `docs/Financeiro/DIVIDAS-PLANO.md` (3, 4.2, 4.3, 4.5; D17;
> sugestão 4). Aba **Painel** (a primeira; `/financeiro/dividas` abre nela):
> filtros devedor / etiqueta / sem contestadas; cards da 3.10 e **CNPJs com
> restrição**; gráficos de evolução mensal (rede + cada CNPJ, com quitado e
> novas), distribuição por credor/categoria/natureza, aging, evolução por
> categoria e comparativo entre devedores. Manual 2.3; EV-349.
> - ⚠️ **Contas do painel = `src/lib/finance/dividas-painel.ts`** (puras,
>   sobre as linhas da lista com o saldo da regra única `debt_positions`). O
>   PASSADO vem da fotografia (`carregarFotografias` → `debt_month_positions`),
>   o mês corrente é ao vivo e sem o "pago do mês" (fecha no dia 1º). Nunca
>   reconstruir mês fechado pelo log.
> - ⚠️ **Gráficos = `src/components/dividas/graficos.tsx`** (SVG à mão, como
>   repasse e metas): um eixo só, paleta categórica validada em ordem fixa
>   (clara e escura), legenda com 2+ séries, dica ao passar o mouse e "Ver os
>   números". Passe `largura` perto da largura real (a letra encolhe junto
>   com o desenho — achado na tela).
> - Régua `dividas-painel.test.ts` (10). Visto na tela pelo servidor local de
>   teste (Financeiro de teste): os números batem com as 4 dívidas do treino
>   (R$ 5.850; Londrina R$ 3.350), a dica, o quitado/novas, o filtro de
>   devedor e o modo escuro. O treino ainda não tem fotografia (a primeira é
>   de 01/12): só o mês corrente aparece, com o aviso "sem histórico".

> ## 🏦 0.453.0 — LEVANTAMENTO DE DÍVIDAS, FASE 5: RENEGOCIAÇÃO E ENCERRAMENTO (15/11/2026; migração 0408)
>
> Plano em `docs/Financeiro/DIVIDAS-PLANO.md` (1.3 "Renegociação no razão",
> 3.2, 3.3, 4.1, 4.7; D8, D9, D12; ajuste 1). **Renegociar dívida** no detalhe
> (o que entra → condições com a tabela de parcelas → impacto conferido pelo
> banco), aba **Acordos** no detalhe e na tela principal, **Encerramento**
> (checklist) no detalhe, situação **Renegociada** no Contas a Pagar (filtro
> próprio). Permissão nova `acao.dividas.renegociar` (padrão e teto
> Financeiro da Franqueadora); aprovar acordo é só do Admin Master (fixo).
> Manual 2.3; EV-348.
> - ⚠️ **As parcelas do acordo SÃO `payables`** (`debt_agreement_id`,
>   `debt_link = 'acordo'`, conta 5.5.02, `debt_id` = a dívida principal). Não
>   existe tabela de parcelas nem "pagamento do acordo": paga-se pelo
>   `register_payable_payment` de sempre (`[id]/pagamento.tsx`).
> - ⚠️ **`renegociada` só o acordo põe e tira** (`payables_debt_guard` +
>   `renegotiated_by_agreement_id`, que diz qual acordo substituiu; o
>   desfazer devolve por ele). `refresh_payable_payment` (recriada na 0408 a
>   partir da 0235) mantém a renegociada; título renegociado não recebe
>   pagamento novo (`PAYABLE_RENEGOTIATED`), o estorno de um antigo pode.
>   **Leitor novo de "a pagar" filtra por `status in ('aberta','parcial',…)`**:
>   quem filtra por `not in ('cancelada','recusada')` conta a renegociada.
> - ⚠️ **Saldo, pago, título mais antigo e acordo vigente = `_debt_positions`**
>   (porta `debt_positions` para a tela; `linhasDaLista` recebe as
>   posições; `valorDevido` usa `saldoCents` quando vem). Acordo de várias
>   dívidas reparte pela base (`debt_agreement_debts.base_cents`), o resto do
>   arredondamento na principal. `_debt_compute_status` e a fotografia mensal
>   leem dela. **Ao recriar `_debt_compute_status`, `_debt_refresh_status`,
>   `_debt_snapshot_month` ou `debt_daily_run`, partir da 0408.**
> - ⚠️ **Desconto/encargos:** forma congelada no acordo. "Na data do acordo" =
>   lançamento `debt_agreement_discount`/`_surcharge` (4.1.03 / 4.2.01,
>   `open`, sem caixa); "proporcional" = gatilho
>   `payable_payments_debt_agreement` (delta até D × pago ÷ T; o estorno do
>   pagamento volta sozinho). **O estorno no restabelecimento é lançamento NOVO
>   e oposto com data de hoje** (`debt_agreement_reversal`), nunca
>   `reversal_of` (os leitores filtram `reversal_of is null`). "A validar com
>   o contador."
> - ⚠️ **Acordo quebrado = rotina diária** (`_debt_agreements_daily`, chamada
>   no começo da `debt_daily_run`): parcela vencida há mais que a tolerância
>   em dias úteis (`_payout_add_business_days`, com os feriados nacionais) →
>   quebrado + aviso crítico; pagou, volta a em andamento; tudo pago, cumprido.
>   Aviso de parcela em atraso no dia seguinte. Avisos pela porta `_debt_notify`
>   (uma vez por assunto em `debt_notices`): responsável → senão os
>   Financeiros da Franqueadora; Admin Master só nos críticos (D12). Os outros
>   avisos da 4.4 ficam para a fase 8.
> - ⚠️ **Dívida em acordo não muda o que gerou nem é excluída** (`debts_finance_resync`
>   e `debt_delete` recriadas com `_debt_agreement_blocking`).
> - ⚠️ RLS das tabelas novas por `exists (select 1 from debts …)`: **regra de
>   linha não pode chamar função interna** (`_debt_clinic` é revogada do
>   logado — achado no ensaio: o checklist dava "permission denied").
> - Ensaio `scripts/dividas-ensaio-0408.mjs --confirmar` 60/60 (acordo com
>   desconto, travas, atraso/quebra/retomada com os avisos, restabelecimento,
>   acordo novo acima do valor de aprovação com desconto proporcional e o
>   estorno do pagamento, cumprido → quitada → checklist → encerrada, desfazer
>   com a proposta voltando, recusa, quem pode e o anônimo); `--quebrar`
>   reprova. Régua `dividas-acordos.test.ts`. 0408 no treino
>   (`migrar:teste` + reaplicada depois das correções).
> - Visto na tela pelo servidor local de teste (Financeiro de teste): acordo
>   AD-00019 com DV-000011 + DV-000056 (impacto do banco, parcelas, pagamento
>   da entrada, saldo repartido, título renegociado, aba Acordos), estorno do
>   pagamento e Desfazer — o treino ficou como estava (o acordo fica no
>   histórico como "desfeito"). Achado na tela e corrigido: as parcelas eram
>   numeradas contando a entrada ("parcela 2/5"). **Não visto na tela:**
>   aprovação, quebra, restabelecimento e checklist (só no ensaio).
> - ✅ **0408 aplicada nos dois bancos** (produção pelo dono em 15/11/2026,
>   `audit_attach_all` = 3; conferido de fora: as quatro tabelas novas
>   respondem vazias, a coluna `payables.debt_agreement_id` existe, a
>   permissão `acao.dividas.renegociar` está nos padrões e na matriz; sem
>   login as 7 portas e as internas `_debt_positions`/`_debt_agreements_daily`
>   recusam (42501; a de controle, inexistente, responde "não encontrada"); a
>   chave de serviço, que não é pessoa, para em "sem permissão" e lê
>   `debt_positions` vazio).

> ## 💳 0.452.0 — ASA4, ENTREGA 1B: TODOS OS BOLETOS AGORA (15/11/2026; Asaas 0.13.0, migração 4015)
>
> Forma 2 na venda com boletos (escolha no fechamento, com os textos do Jeferson): todos os boletos nascem de uma vez no cadastro do carnê (sem o aviso de criação; lembretes normais), e o cliente recebe uma mensagem só com o link da lista (`/boletos/[código]`: só o resumo gravado, revogável, acesso registrado, limites, fora dos buscadores). Boleto que deixa de valer: renegociação, cancelamento do plano, troca de vencimento ou valor, dinheiro, permuta e valor menor cancelam no Asaas na mesma operação, depois da confirmação, sem ampliar permissões; falha no meio vira operação interrompida com aviso e botão de reemitir; boleto cancelado pago alerta o Gerente e o Financeiro. Ensaio 41/41; sandbox com 12 boletos 4/4. **Na produção em 15/11/2026:** o dono rodou a 4015 no SQL Editor (conferência vista e certa: 13, 5, 0, 0); `main` em 1aadbc34, produção mostrando 0.452.0; conferido de fora: tabelas novas fechadas ao anônimo, escolha da forma barra o anônimo, página pública sem login e fora dos buscadores, robots.txt certo. O teste do dono pela tela ficou para depois. Spec 19.25 a 19.27; manual 13g.13; EV-347.

> ## 💳 0.451.0 — ASA4, ENTREGA 2 (PARTE 2): DEVOLUÇÃO POR PIX, CONTESTAÇÃO E AVISOS DO CARTÃO PARCELADO (15/11/2026; Asaas 0.12.0, migração 4014)
>
> Devolução por Pix na desistência (termo assinado obrigatório; só o Financeiro da Franqueadora ou o Admin Master autorizam; vira conta a pagar 1.9.03), contestação com o prazo lido do Asaas e avisos (quando chega e 2 dias úteis antes), aviso do link vencido de 7 em 7 dias, split pela tarifa do dia da aprovação (`PUT /installments/{id}/splits`) e o aviso da antecipação na Central. 4014 aplicada no TREINO; ensaio 31/31; sandbox 2/2. **Na produção em 15/11/2026:** o dono rodou a 4013 e depois a 4014 no SQL Editor (as duas conferências vistas e certas); `main` em d6381b1d, produção mostrando 0.451.0; conferido de fora: as portas novas barram o anônimo e a rota da régua recusa sem senha. O teste do dono no projeto de teste ficou para depois. Spec 19.24; manual 13g.12; EV-346.

> ## 💳 0.450.0 — ASA4, ENTREGA 2 (PARTE 1): CARTÃO PARCELADO PELO ASAAS (14/11/2026; Asaas 0.11.0, migração 4013)
>
> Meio novo `cartao_parcelado_asaas` (venda direta e contrato), ao lado da maquininha: o parcelamento nasce inteiro na assinatura, uma cobrança do riSZon por parcela ligada à sua parcela no Asaas (`installment_block`), baixa de cada parcela pelo aviso, split pelo Método B com a parte fixa rateada, taxa "a reter pelo split", cancelar e estornar só inteiro (com a prévia do que a unidade perde), tabela de custo no fechamento e a chave da maquininha na Central. 4013 aplicada no TREINO; ensaio 34/34; ponta a ponta no sandbox 5/5. **Falta:** teste do dono, a 4013 na produção (o dono roda) e o `main`; a parte 2 (4014). Spec 19.19 a 19.23; manual 13g.12; EV-345.

> ## 💳 0.449.0 — ASA4, ENTREGA 1: VENDA DIRETA PELO ASAAS, DINHEIRO NO CAIXA E A COBRANÇA QUE NASCE SOZINHA (14/11/2026; Asaas 0.10.0, migrações 4011 e 4012)
>
> **Na produção em 14/11/2026:** o dono rodou a 4011 e depois a 4012 no SQL Editor (conferência da 4011 vista: 11 funções, rotina do dinheiro parado agendada, pasta `depositos` privada; da 4012 o dono informou que rodou, a tabela não foi mostrada). `main` em 415508ae; produção mostrando 0.449.0; conferido de fora: funções respondem, anônimo barrado, rota das cobranças recusa sem senha.
>
> Spec `docs/integracao-asaas.md` 19.11 a 19.18; estado em `docs/asaas/ESTADO.md`.
>
> - **4011:**
>   - meio por parcela na venda direta nova (Asaas, dinheiro, permuta; maquininha só no cartão parcelado);
>   - a baixa em dinheiro cancela a cobrança do Asaas e fecha a venda;
>   - Trocar meio;
>   - permuta fora do caixa;
>   - Dinheiro no caixa com Registrar depósito.
> - **4012:**
>   - a cobrança nasce na assinatura (proposta A, prazo 15 dias);
>   - rotina diária com limite do Asaas;
>   - rodadas e vigia no banco;
>   - 2º disparo só com pg_net;
>   - Cobranças da venda com envio registrado e avisos.
> - **Provas:** ensaios 60/60 e 44/44 no treino (provados quebrando).
> - **Na produção, nesta ordem:**
>   1. o dono roda a 4011;
>   2. o dono roda a 4012;
>   3. sobe o `main`.
> - **A criação automática nasce desligada** em todas as unidades.

> ## 🏦 0.448.0 — LEVANTAMENTO DE DÍVIDAS, FASE 4: A IMPORTAÇÃO DA PLANILHA (14/11/2026; migração 0407)
>
> Plano em `docs/Financeiro/DIVIDAS-PLANO.md` (3.4, 4.5, fase 4; sugestões 1 e
> 7; D2, D11, D16, D18). **Importar planilha** (`/financeiro/dividas/importar`):
> o arquivo é lido no navegador, o modelo de mapeamento casa as colunas
> (`debt_import_templates`; o padrão é a estrutura da planilha da rede), a
> conferência abre um lote (IMP-) guardado linha a linha, a pessoa corrige ou
> ignora, e gravar é uma transação só; desfazer enquanto nada foi pago.
> Planilha-modelo para baixar. Aba **Qualidade dos dados**. Fotografia mensal
> (`debt_month_positions`) começa aqui. Manual 2.3; EV-343.
> - ⚠️ **A conferência é código puro: `src/lib/finance/dividas-importacao.ts`**
>   (`conferirPlanilha`). Ela roda NO SERVIDOR (ação), com o cadastro de agora,
>   e de novo a cada correção (uma linha muda a outra: o protesto aponta pelo
>   "#"). O banco guarda `computed`/avisos/decisão e grava pelas **portas do
>   cadastro à mão** — a importação não tem regra própria de dívida
>   (`_debt_import_debt` chama `debt_save`, `debt_save_proposal`,
>   `debt_save_negativation`, `debt_save_protest`, `debt_link_payables`).
>   Campo novo de dívida que a importação deva trazer: CAMPOS_DIVIDAS + o
>   `debt` de `DadosDaDivida` + o seed do modelo padrão (régua compara).
> - ⚠️ **Lote gravado mostra a FOTO** guardada (`conferenciaGuardada`), nunca
>   a conferência refeita: com o banco de agora, as dívidas do próprio lote
>   pareceriam repetidas (achado na tela).
> - ⚠️ Linha com erro ou "Verificar" segura a gravação (`blocking`), a não ser
>   marcada "Ignorar". Credor só com a raiz do CNPJ entra com os 8 dígitos em
>   `suppliers.document` (D18), escopo `rede`. Credor com o MESMO nome de dois
>   fornecedores sem CNPJ na linha = erro (achado no ensaio: o treino tem
>   nomes repetidos).
> - ⚠️ **Fotografia mensal**: `_debt_snapshot_month` grava UMA vez por mês
>   (`on conflict do nothing`), chamada pela `debt_daily_run` (recriada na
>   0407, a partir da 0405). Ao recriar a rotina, levar a fotografia junto.
> - Permissão nova `acao.dividas.importar` (padrão e teto Financeiro da
>   Franqueadora; `_debt_cap_default_roles`/`_debt_cap_ceiling` recriadas).
> - Ensaio `scripts/dividas-ensaio-0407.mjs --confirmar` 33/33 (planilha
>   inventada pela conferência de verdade, via jiti); `--quebrar` reprova.
>   0407 no treino (`migrar:teste` + reaplicada depois da correção da porta
>   `debt_import_stage`). Visto na tela (Financeiro de teste, IMP-00007,
>   gravado e desfeito). Resíduo no treino: os fornecedores "Banco Inventado
>   de Teste", "Fornecedor Inventado" e "Outro Credor Inventado", o cartório
>   "Cartório Inventado", a etiqueta "Importação 14/11/2026" e as dívidas
>   DV-000110 a DV-000112 (excluídas pelo desfazer) — todos de teste.
> - ✅ **0407 aplicada nos dois bancos** (produção pelo dono em 14/11/2026,
>   `audit_attach_all` = 2; conferido de fora: o modelo padrão existe, a
>   permissão está nos padrões e na matriz, as tabelas novas respondem vazias;
>   sem login `debt_import_stage`, `debt_import_commit` e `debt_import_undo`
>   recusam (42501; a de controle, inexistente, responde "não encontrada"); a
>   chave de serviço, que não é pessoa, para em "sem permissão"). A carga REAL
>   da planilha espera o dono conferir as pendências dela (aba "Pendências")
>   e o CNPJ da franqueadora na produção (AP168).
>
> ## 🏦 0.445.0 — LEVANTAMENTO DE DÍVIDAS, FASE 3: AS DÍVIDAS NO CONTAS A PAGAR (13/11/2026; migração 0406)
>
> Plano em `docs/Financeiro/DIVIDAS-PLANO.md` (fase 3; D1, D5, ajustes 2–4,
> sugestão 6). A dívida gera (A/B) ou vincula (C) títulos no Contas a Pagar da
> unidade devedora; aba Contas a Pagar no detalhe; prévia, "gerar já" e aviso
> de título parecido no formulário; relatório Saldo de abertura do passivo
> (PDF e planilha); aviso na lista com **Gerar no Contas a Pagar** em lote para
> as A/B ainda sem título (`gerarPendentesNoFinanceiro`, uma por vez pela
> porta; a que falha volta com o motivo). Manual 2.3; EV-341. A situação
> `renegociada` do título ficou para a fase 5 (registrado no plano).
> - ⚠️ **"Fora do resultado" mora em UM lugar: `account_outside_result`**
>   (6, 5.1, 5.3, 5.4, 5.5; espelho `contaForaDoResultado` em
>   `src/lib/finance/regra-do-resultado.ts`). Os 9 leitores do razão a usam.
>   **Leitor novo do razão (ou recriação de um dos 9) usa a função**, nunca
>   `account_code not like '5.x%'` — régua `regra-fora-do-resultado.test.ts`
>   reprova migração depois da 0406 e `startsWith("5.…")` no TS.
> - ⚠️ **O título é `_debt_title_spec`** (espelho `impactoNoFinanceiro`; as
>   frases de "problema" são iguais nos dois — teste). A: valor atualizado,
>   conta de saldo, competência = implantação, `opening_balance`. B: valor
>   original, conta de despesa, competência da dívida. C: só vincula.
> - ⚠️ **`payables.debt_*` só muda pela porta** (`payables_debt_guard`,
>   liberada por `risarte.debt_sync`). Com pagamento, a dívida não muda valor,
>   conta, credor nem vencimento, e não se exclui. A origem não muda depois de
>   gerada. Todos os títulos pagos → `quitada_pendencias`
>   (`payables_debt_status_sync`).
> - ⚠️ **Saldo de implantação vencido não entra em "vencido" por título**
>   (`cash_overdue.opening_*`, painel, painel da rede, Contas a Pagar): uma
>   linha por CNPJ (D1). No caixa, a atividade `dividas` (5.5) tem coluna
>   própria.
> - Ensaio `scripts/dividas-ensaio-0406.mjs --confirmar` 37/37 (corpos iguais
>   aos vivos com só a regra trocada, 302 linhas iguais, indicadores iguais com
>   títulos A, RLS); `--quebrar` muda DRE, PE, orçado, consolidado e resumo.
>   0406 no treino (`migrar:teste`). Visto na tela (Financeiro de teste,
>   DV-000011). Resíduo no treino (Londrina): o título da DV-000011 (5.5.01,
>   R$ 3.100,00) com um pagamento de R$ 1.000,00 + R$ 50,00 de juros; a
>   DV-000056 (A, com título de R$ 800,00) e a DV-000057 (B sem conta, sem
>   título — prova da falha do lote), todas "pode excluir".
> - ✅ **0406 aplicada nos dois bancos** (produção pelo dono em 13/11/2026;
>   conferido de fora: as 5 contas novas, `account_outside_result` e
>   `account_cash_activity` respondem certo, as 14 categorias com conta de
>   saldo, `payables.debt_*` existe; sem login `debt_sync_finance`,
>   `debt_finance_preview` e `cash_overdue` recusam (42501); a produção tem
>   0 dívidas. Não medido de fora: a contagem das 9 leitoras e as colunas
>   novas de `cash_overdue` (exigem login com Financeiro).) A 0.444.0 é do
>   Asaas (ASA3, entrega 2); esta entrega virou 0.445.0 ao juntar o `main`.
>
> ## 🏦 0.443.0 — LEVANTAMENTO DE DÍVIDAS, FASE 2: RESTRIÇÕES, PROPOSTAS, CONTATOS E ANEXOS (13/11/2026; migração 0405)
>
> Plano em `docs/Financeiro/DIVIDAS-PLANO.md` (fase 2). No detalhe da dívida:
> abas Restrições, Propostas, Contatos e Anexos; botões Registrar proposta,
> Registrar contato e Conferida hoje. Na lista: selos, filtros por restrição e
> proposta, coluna da proposta e os totais da regra 3.9.2. Manual 2.3; EV-339.
> - ⚠️ **Proposta só cresce** (`debt_proposals_lock`): a nova substitui a ativa
>   (`debt_save_proposal`; índices de uma ativa por dívida/grupo); aceitar é da
>   fase 5. A rotina diária expira a vencida (`debt_daily_run` recriada).
> - ⚠️ **Proposta e custas de GRUPO são rateadas** entre as dívidas
>   (`linhasDaLista` + `ratear`): os totais respeitam o filtro. Dívida sem
>   proposta NÃO entra na economia (`totaisDaLista`, régua da 3.9.2).
> - ⚠️ **Restrição lançada por engano = `debt_remove_record`** (lógico, com
>   motivo); contato com o credor só cresce (`debt_contacts_immutable`).
> - ⚠️ **Anexos na pasta privada `dividas`**, caminho `<dívida>/<uuid>.<ext>`
>   (sem o nome do arquivo); o navegador envia (regra `dividas_insert` =
>   `debt_can_attach`), `debt_attach` registra conferindo o arquivo; ninguém
>   apaga da pasta. Abrir = link assinado de 10 min (`linkDoAnexo`).
> - Histórico (`debt_history`, recriada) inclui a trilha de restrições,
>   protestos, anexos e propostas. `debts.last_checked_on` +
>   `debt_settings.stale_check_days` (60) = selo "Conferir".
> - Ensaio `scripts/dividas-ensaio-0405.mjs --confirmar` 45/45; `--quebrar` →
>   14 falhas. 0405 no treino (`migrar:teste`, e reaplicada depois de incluir
>   as propostas no histórico — antes da produção). Visto na tela (Financeiro
>   de teste, DV-000011). Resíduo no treino: a DV-000011 com negativação,
>   protesto, duas propostas, um contato, um PDF de teste e o cartório
>   "Tabelionato de Protesto TESTE (pode apagar)".
> - ✅ **0405 aplicada nos dois bancos** (produção pelo dono em 13/11/2026,
>   `audit_attach_all` = 7 — as 8 tabelas novas menos `debt_contacts`, que fica
>   fora de propósito; conferido de fora: as 8 tabelas respondem, prazo do selo
>   60, `debts.last_checked_on` existe, pasta `dividas` privada de 10 MB;
>   anônimo recusado em `debt_save_proposal` (42501), lê 0 propostas e 0
>   arquivos; a chave de serviço para na validação antes de gravar). Próxima:
>   **fase 3** (Contas a Pagar), com OK do dono.
>
> ## 🏦 0.442.0 — LEVANTAMENTO DE DÍVIDAS, FASE 1: A BASE (13/11/2026; migração 0404)
>
> Pedido do dono: `docs/prompts/prompt-riszon-levantamento-dividas.md`. Plano,
> decisões D0–D18 e ajustes do dono em `docs/Financeiro/DIVIDAS-PLANO.md` —
> **ler antes de mexer em dívidas**. Fase 0 (D0): `_dados_importacao/` no
> `.gitignore` (commit aab08519). Fase 1 entregue: Financeiro → Rede →
> Levantamento de Dívidas (abas Dívidas, Credores, Configurações; detalhe com
> Dados, Contatos, Histórico). Manual 2.3; EV-338.
> - ⚠️ **Devedor = `clinics` (unidade ou franqueadora); credor = `suppliers`**
>   (D4). Contato de cobrança em `debt_creditor_contacts`, não no fornecedor.
> - ⚠️ **Quem pode = `debt_can(cap, clinic)`** (matriz COM TETO: só
>   `finance_franchisor`, além do Admin/Principal). Nenhuma `debt_*` tem regra
>   de escrita; só as portas `debt_save*`, `debt_delete`, `debt_set_stage`,
>   `debt_set_go_live`. Padrões de fábrica = `permissions.ts` (régua
>   `dividas.test.ts`).
> - ⚠️ **Situação = `_debt_compute_status`** (espelho `situacaoDaDivida`);
>   prazo `_debt_days_to_default`: tipo do credor → devedor → rede → 30.
>   Grava por `_debt_refresh_status` (gravações) e pela rotina
>   `risarte-debts-daily` (00:10, evento `situacao_automatica`). As fases 3 e 5
>   acrescentam quitação e acordo à precedência — mudar as duas juntas.
> - ⚠️ **Origem pela data em que a dívida NASCEU** (`debt_suggest_origin`),
>   nunca pelo vencimento; implantação `clinics.go_live_on` = 16/11/2026 em
>   LDN, CBE e RF (a 0404 preenche pelo código da unidade). Nesta fase a dívida
>   **não gera título**: `finance_synced_at` nulo = a fase 3 gera.
> - Histórico = `debt_history` (trilha `audit_changes` + `debt_events`, que só
>   cresce). Exclusão só lógica, com motivo.
> - Ensaio `scripts/dividas-ensaio-0404.mjs --confirmar` (transação desfeita)
>   51/51; `--quebrar` (guarda aberta) → 16 falhas. 0404 no treino por
>   `migrar:teste`. Visto na tela pelo servidor local de teste (Financeiro de
>   teste): cadastrar, contestar, histórico, contato, excluir; Gerente,
>   Franqueado e Franqueadora/Rede mandados embora. Resíduo no treino: a
>   DV-000001 de teste (excluída), a etiqueta "teste da tela" e o contato
>   "Assessoria Teste (pode apagar)" no credor Empresa Teste.
> - ⚠️ **Produção: a franqueadora (RF) está com o CNPJ de Londrina**
>   (32.042.156/0001-21; o certo é 46.232.307/0001-19) — D3, aguarda o dono
>   corrigir. Treino: só Londrina tem CNPJ.
> - ✅ **0404 aplicada nos dois bancos** (produção pelo dono em 13/11/2026,
>   `audit_attach_all` = 9; conferido de fora: 4 naturezas, 14 categorias e 14
>   subcategorias, regra da rede, implantação 16/11/2026 em RF/CBE/LDN, as 4
>   permissões só no Financeiro da Franqueadora; anônimo recusado em
>   `debt_save` (42501) e lê 0 dívidas; a chave de serviço para em "Entre no
>   sistema" antes de gravar). Próxima: **fase 2** (restrições, propostas,
>   anexos, contatos com o credor), com OK do dono.
>
> ## ✅ 0.441.0 — O FINANCEIRO DO PACIENTE SÓ PARA QUEM TRABALHA COM ELE (13/11/2026; migração 0403)
>
> Achado de 13/11 (teste do selo da 4006, sessões das contas de teste no
> treino): ASB, TSB, SDR, Planner, Consultor, Assistente, Comprador e
> Coordenador liam pela API as parcelas, recebimentos e renegociações. A tela
> não mostrava. Causa: as regras de leitura usavam `user_full_access_clinic_ids()`
> (qualquer papel menos dentista e RisLife). Aprovado pelo dono, mantendo
> SDR e Coordenador no parcelamento da venda direta.
> - ⚠️ **Quem vê o financeiro do cliente = `can_see_receivables(clinic)`**
>   (Admin, Fin. Franqueadora, equipe da Franqueadora, e na unidade Gerente,
>   Recepção, Franqueado — o `canSeeReceivables` da ficha). Vale para
>   `payment_receipts`, `payment_renegotiations`, `charges`, `payment_waivers`.
> - ⚠️ **`payment_installments` = isso OU `can_see_sale_schedule`**: só linha
>   de venda (`negotiation_id`/`direct_sale_id`), para Consultor e Assistente
>   (escopo), Planner (negociação), SDR e Coordenador (venda direta).
>   Tela comercial nova que leia parcela com a sessão da pessoa entra aqui.
> - ⚠️ **`charges_select`/`payment_waivers_select` nasceram na 4004** e foram
>   recriadas na 0403: reaplicar a 4004 reabre o vazamento. Régua
>   `recebiveis-so-quem-ve-o-financeiro.test.ts` (provada quebrando).
> - Ensaio `scripts/recebiveis-ensaio-0403.mjs` (transação desfeita): recria
>   as regras antigas → 8 falhas; aplica 2× → 0 falhas. Treino: 0403 por
>   `migrar:teste`; medido pela API com as sessões reais (ASB/TSB/Comprador 0;
>   consultor 128, planner 111, SDR 17; financeiro igual). `test:indica` 246/0.
> - Fora (backlog AP164–AP167): o comercial ainda vê situação/valor pago das parcelas
>   da venda (corte por coluna exige porta própria); vendas, negociações e
>   planos abertos a ASB/TSB/Comprador; escopo "específicas" da equipe da
>   Franqueadora; o teste e2e do selo (branch do Asaas) virar asserção.
> - ✅ **0403 nos dois bancos**: produção pelo dono no SQL Editor em 14/11/2026,
>   conferência batida (5 linhas, `usa_helper = true`). Não visto na tela da produção.
>
> ## 🟡 0.446.0 / ASAAS 0.9.0 — ASA3, ENTREGA 3: REPASSES DA FRANQUIA (13/11/2026; migração 4010)
>
> Estado em `docs/asaas/ESTADO.md`; plano e decisões na seção 18.8 da
> especificação. Financeiro → Rede → Repasses da franquia: resumo por unidade,
> recebido com split × por fora (com a média da rede), liquidado conferido POR
> COBRANÇA (rateio do liquidado pelo maior resto), a receber (atrasado),
> divergências, dispensas, saldo da franqueadora; planilha por parte na
> auditoria. Permissão `modulo.repasses_franquia` (nasce só com o Admin).
> Ensaio 59/59 (bate com o razão, a conta a pagar e o Painel de cobranças;
> provado quebrando). EV-342.
> ✅ 4010 nos dois bancos: produção pelo dono no SQL Editor em 14/11/2026, conferência batida (funcoes 3, `{}`, 0, 0). No `main` e na produção (0.446.0) em 14/11/2026.
> 🟡 **0.447.0 / Asaas 0.9.1 (14/11, sem migração):** botão "Atualizar saldo" — lê o saldo da franqueadora na hora (servidor, chave do Vault, uso `balance_check_manual` com autor; quem pode = `rede = true` da porta). ⚠️ A rotina diária só confere contas que já têm split (`_gateway_split_balance_accounts`): na produção, sem split, o saldo fica "ainda não conferido" até alguém usar o botão. No `main` e na produção (0.447.0) em 14/11/2026, levado a pedido do dono sem o teste dele.

> ## ✅ 0.444.0 / ASAAS 0.8.0 — ASA3, ENTREGA 2: SPLIT DAS COBRANÇAS EM ABERTO E ESTORNO (13/11/2026; migração 4009)
>
> Estado em `docs/asaas/ESTADO.md`; decisões em 18.7 a 18.7.7 da especificação.
> Fila do split (base em `charges.split_inputs`; gatilhos de taxa, campanha,
> destino, tarifa, split habilitado e a virada do dia; 150 por conta; vencidas
> primeiro); estorno pelo riSZon (Pix/cartão aguardando autorização; boleto com
> o celular do pagador); saldo da franqueadora; webhook que se corrige (versão
> 2); Taxas da franquia na unidade. Corrige o razão retido da 4008. Ensaio
> 76/76. EV-340.
> ✅ 4009 na produção (13/11, rodada pelo dono, conferência bateu); main na 0.444.0.
>
> ## ✅ 0.440.0 / ASAAS 0.7.0 — ASA3, ENTREGA 1: O SPLIT NA EMISSÃO (13/11/2026; migração 4008)
>
> Estado em `docs/asaas/ESTADO.md`; decisões na seção 18 da especificação.
> Método B (q = p ÷ (1 − a), F = q × parte fixa, para baixo; menor tarifa da
> janela) em `src/lib/asaas/split.ts`; teto de segurança; `charge_splits`;
> retido na origem (`split_charges.retained_cents`) fora da conta a pagar e no
> razão; avisos de split (tolerância S5 R$ 0,10; a maior = divergência); S4 sem
> pontualidade (travada em zero); aba Taxas da franquia (Taxas da rede mudou
> para lá). Ensaio 51/51 (provado quebrando). Prova no sandbox OK: 1 centavo
> por carteira, Asaas arredonda para baixo (18.5.1). EV-337.
> ✅ 4008 na produção (13/11, rodada pelo dono, conferência bateu); main e produção na 0.440.0.

> ## 💼 EMPRESARIAL 0.104.0 — O PLANO DO TITULAR LIMITA OS DEPENDENTES NA PLANILHA (13/11/2026; sem migração)
>
> Pedido do dono, decisões: plano em branco = Sem dependentes; Familiar com
> 1 dependente entra (o banco registra Individual pela 1002).
> - ⚠️ **O limite mora em `LIMITE_DO_PLANO`** (`planilha-titulares.ts`: 0 · 1 ·
>   3 · sem limite). O gerador escreve o mesmo nas fórmulas (coluna I
>   escondida) e `conferirPlanilha` recusa quem passa — só quando a planilha
>   tem a coluna do plano (`planoNaPlanilha`) e o titular veio nela.
> - Titulares: colunas cinza **Dependentes preenchidos** e **Vagas**; escondidas
>   H (chave "Nome — CPF"), I (limite), J (elegível), K (ordem), L (lista
>   compacta, sem FILTER — funciona no Excel 2013). Dependentes: a lista lê L;
>   coluna **Conferência** + linha vermelha (formatação condicional).
> - Régua `planilha-titulares.test.ts` (14), provada quebrando (2 caem).
>   Conferido no Excel deste PC preenchendo os 4 planos + em branco: lista,
>   vagas, conferência e vermelho como esperado. **Não visto:** o clique na
>   setinha, LibreOffice/Google, a importação pela tela.
>

> ## 💼 EMPRESARIAL 0.103.0 — A PLANILHA MODELO DE TITULARES E DEPENDENTES (13/11/2026; sem migração)
>
> Pedido do dono: planilha que a empresa preenche, com instruções claras, a
> logo e o titular do dependente escolhido numa lista.
> - **Gerada no servidor** (`modelo-titulares-xlsx.ts`, ExcelJS; rota
>   `/empresarial/[companyId]/modelo-titulares`, com o nome da empresa). Abas
>   **Como preencher** (passo a passo, colunas, exemplo, conferência, LGPD),
>   **Titulares** e **Dependentes**; logo embutida em `logo-planilha.ts`
>   (recorte da horizontal clara de `docs/marca/extraido`). Exemplos SÓ na aba
>   de instruções (no modelo antigo entravam como gente de verdade).
> - **Lista de titulares:** coluna escondida G em Titulares (`Nome — CPF`) +
>   validação `OFFSET`/`COUNTIF` em Dependentes!A, sem trava (titular já
>   cadastrado entra pelo CPF digitado). Plano e Parentesco em lista fixa.
> - ⚠️ **A leitura mora em `planilha-titulares.ts`** (pura): aba pelo NOME
>   (não `SheetNames[0]`), cabeçalho achado nas 30 primeiras linhas, linha do
>   erro = linha do Excel, titular por "Nome — CPF", CPF ou nome único.
>   Planilha antiga continua entrando. Mudou um título de coluna no gerador?
>   Muda a leitura junto (régua `planilha-titulares.test.ts`, provada
>   quebrando: 4 caem).
> - Aberta no Excel deste PC: abre sem reparo, a coluna da lista calcula e a
>   lista traz só os titulares preenchidos. **Não visto:** o clique na setinha
>   (a validação foi lida, não clicada), LibreOffice e Google Planilhas, e a
>   importação pela tela.
> - Manual do Empresarial, aba Titulares (cadastrar por planilha).
>

> ## 💼 EMPRESARIAL 0.102.0 / 1044 — INÍCIO DO CONTRATO NO 1º PAGAMENTO E O FUNIL ABERTO DO PAINEL (13/11/2026)
>
> Relato OC-00012 (PRODUÇÃO, dono). Feito no worktree `wt-oc12` (a pasta
> principal tinha o commit 0.440.0 de outra sessão sem push).
> - **Início do contrato = 1º pagamento** (decisão do dono). **1044:** gatilho
>   blindado `empresarial.billing_starts_contract` em `adhesion_billing`
>   (cobrança vira PAID → `companies.contract_started_at` = dia Brasil do
>   `paid_at`, só se vazio) + acerto das empresas pagas sem início (produção:
>   a Cooperativa Recicla Brasil → 11/11/2026). ⚠️ Caminho novo que dê baixa
>   não precisa fazer nada: o gatilho mora na tabela. Ensaio no treino 3/3.
> - **Funil aberto (Painel do programa)** passou a usar `isOpenStage` (a
>   Implantação estava entrando na soma: R$ 818,00 em vez de R$ 379,10). Os
>   dois painéis usam a mesma regra (régua `empresarial-oc-00012.test.ts`).
> - Manual do Empresarial 6.1 e 16. **Não visto na tela.**
> - ✅ **1044 aplicada nos dois bancos** (produção pelo dono em 13/11/2026,
>   conferência 1·0; conferido de fora: a Cooperativa com início 11/11/2026).
>
> ## ✅ 0.439.0 / ASAAS 0.6.0 — ASA2, ENTREGA 3: RÉGUA DE AVISOS DO ASAAS E COMPROVANTE (13/11/2026; migração 4007)
>
> Estado em `docs/asaas/ESTADO.md`; decisões na 17.4 e 17.5 da especificação.
> Central → Cobrança e comunicação: régua única da rede (8 avisos, padrão D8),
> declaração do termo pelo Admin, botão por unidade, custo estimado
> (mensageria por cobrança paga; WhatsApp e ligação por envio), alerta de
> saldo. Fila no banco aplicada a cada 10 min. "Não receber avisos" por CPF na
> rede (D7). Comprovante na ficha. 2º lembrete fixo no dia (D9). Ensaio 78/78;
> sandbox sem envio 17/17.
> Prova de envio real no sandbox (13/11, aprovada pelo dono). EV-336.
> ✅ 4007 na produção (13/11, rodada pelo dono, conferência bateu); main e produção na 0.439.0.
>
> ## 🦷 0.438.0 — RECEBÍVEIS: AS COBRANÇAS DAS EMPRESAS DO EMPRESARIAL (12/11/2026; sem migração)
>
> AP147 (relato OC-00166, escolhido com o dono). As cobranças em aberto das
> empresas (`empresarial.adhesion_billing`) não apareciam no Financeiro.
> - **Decisões do dono:** são da **Franqueadora** (nenhuma empresa tem
>   unidade; a paga já entra lá desde a 1040) e ficam num **bloco próprio**
>   "Empresas (Empresarial)", fora do % de inadimplência dos pacientes.
> - ⚠️ **A conta é `recebiveisDoEmpresarial`** (vencido pela DATA, não pela
>   situação OVERDUE; sem multa nem juros). O bloco aparece nos Recebíveis
>   com a Franqueadora ativa (`isProgramFinance`) e em Recebíveis da rede.
>   `clinic_overdue_rate` e `network_receivables` NÃO leem o Empresarial
>   (régua `recebiveis-do-empresarial.test.ts`).
> - Fora: relatório/planilha dos Recebíveis, Fluxo de caixa e Painel da rede
>   continuam sem o Empresarial em aberto.
> - Régua 9/9 e 8 de 8 quebrando; visto na tela no treino. EV-335.
> - A conta `financeiro.franqueadora@example.com`, criada sem querer no treino
>   (o gerador de link mágico cria o login quando o e-mail não existe), foi
>   apagada com autorização do dono em 12/11/2026. O AP140 foi fechado junto.

> ## ✅ 0.437.0 / ASAAS 0.5.0 — ASA2, ENTREGA 2: SELO "EM ATRASO" E PAINEL DE COBRANÇAS (12/11/2026; migração 4006)
>
> Estado em `docs/asaas/ESTADO.md`; decisões na seção 17 da especificação.
> Selo "Em atraso há N dias" (sem valor) na ficha, na agenda e no cockpit da
> avaliação, depois de 3 dias úteis do vencimento (configurável); a mesma regra
> no aviso da ficha, no número da aba Financeiro e no filtro de Prontuários.
> Permissão em duas etapas (Gerente e Franqueado; depois Recepção, Comercial e
> Financeiro) com teto no banco. Financeiro → Cobranças: "A receber do Asaas" e
> "Cobranças emitidas" (planilha registrada na auditoria); nasce só com o
> Admin. Taxa e líquido gravados na cobrança. Ensaio 47/47. ✅ 4006 aplicada no treino e na produção (o dono rodou em 12/11/2026; conferência bateu).
>
> ## 🟡 0.436.0 — REPASSE: A DIVERGÊNCIA QUE CHEGA AO FINANCEIRO (12/11/2026; migração 0402)
>
> Pedido do dono depois do RP-000006 da Londrina (treino): o dentista
> contestou 2×, o Financeiro quis "dar um realzinho a mais" mas escolheu
> **adiar**; o procedimento voltou no RP-000023 com o mesmo R$ 155,00 e
> ninguém viu a história. E "corrigir" liberava o valor novo direto, sem a
> unidade nem o dentista. Decisões em `docs/Financeiro/REPASSE-PLANO.md`
> (D1–D2 da divergência, as duas como recomendado).
> - **Roteiro** (`payout_mediation_contacts`, só cresce, trava
>   `payout_mediation_contacts_lock`): o Financeiro registra a conversa com
>   a unidade E com o dentista (ou "sem contato") antes de decidir; sem os
>   dois, `payout_report_finance_decide` recusa (MEDIATION_REQUIRED). Conta
>   só o registrado depois de `finance_since` (gatilho
>   `payout_report_items_finance_since`, `clock_timestamp()`).
>   Orientação obrigatória (GUIDANCE_REQUIRED). Lembrete com 3 dias úteis
>   parado (`payout_report_deadline_run` recriada).
> - ⚠️ **"Corrigir" só PROPÕE** (`proposed_amount_cents`): estados
>   `correcao_unidade` (`payout_report_value_ack`, quem aprova) →
>   `correcao_dentista` (`payout_report_value_respond`). Não concordou →
>   `no_financeiro` com `final_round`; aí corrigir libera direto. Sem
>   aprovador na unidade, pula a unidade. `_payout_report_sync` recriada.
> - ⚠️ **Achado e corrigido:** o valor corrigido ficava só em
>   `payout_report_items`; o Histórico (0401) lê `provider_payouts` e
>   mostrava o antigo. Agora o aceite (e a rodada final) grava nos dois; a
>   0402 levou os corrigidos antigos.
> - `payout_report_finance_decide` mudou de assinatura (+`p_guidance`; a
>   antiga é derrubada). `items_detail`, `my_payout_report_detail`,
>   `my_payout_reports`, `payout_reports_to_approve` recriadas (adiado com
>   `prev_*` por `_payout_item_origin`). Portas novas
>   `payout_mediation_record/list/people` (só o Financeiro; telefone da
>   ficha do Risartano).
> - Tela: `roteiro-divergencia.tsx` (WhatsApp com mensagem pronta, Ligar,
>   Chat — `/chat?canal=` abre a conversa), "Estou ciente" do aprovador,
>   Aceitar/Não concordo do dentista, explicação do "Registrar falha"
>   (`payout-divergencia.ts`). Manual 6.4 e 6.6; EV-333.
> - Ensaio no treino em transação desfeita 30/30; régua
>   `repasse-divergencia.test.ts` provada quebrando 3×. ✅ **0402 aplicada no
>   treino e na produção** (o dono informou em 12/11/2026; não conferido de
>   fora). **Não visto na tela.**
>
> ## 🔌 0.435.0 / ASAAS 0.4.0 — ASA2, ENTREGA 1: O AVISO DO ASAAS VIRA BAIXA (11/11/2026; migração 4005)
>
> Estado em `docs/asaas/ESTADO.md`; decisões na seção 16 da especificação.
> Pagamento pelo Asaas dá baixa sozinho (conta "Asaas", taxa e data reais),
> fecha a venda no primeiro pagamento (D21, nas três origens), trata valor a
> maior (juros), a menor (arredondamento até R$ 0,10, configurável), estorno
> (a taxa da rede continua devida, com dispensa manual), duplicidade (devolver
> ou abater), cobrança apagada/restaurada/alterada no painel, contestação; o
> webhook responde 200 sempre; avisos com erro reprocessáveis. Emissão com
> multa em reais. Ensaio 63/63. 🟡 4005 só no treino.
>
> ## ✅ 0.434.0 — REPASSE DOS DENTISTAS, ETAPA 5: AS VISÕES (11/11/2026; migração 0401)
>
> Última das etapas (`docs/Financeiro/REPASSE-PLANO.md`, decisões V1–V6 do
> dono). ✅ **0401 aplicada no treino e na produção** (o dono informou em
> 11/11/2026; não conferido de fora).
> **Não visto na tela.** Só leitura: nenhuma tabela nova.
> - ⚠️ **UMA conta para as três visões: `_payout_lines`** (interna). Cada
>   repasse vira uma linha classificada (repasse | ortodontia | desconto |
>   nao_pagar), com a produção (V1: preço do item × procedimentos × fração ×
>   final/subtotal da negociação aceita; venda direta: final do item ÷
>   quantidade; nula para Ortodontia, desconto e anulado) e a situação de
>   pagamento (pago = fechamento antigo, conta paga ou compensada;
>   programado; em_relatorio; fora). Mudou a regra de pagamento/desconto,
>   muda aqui junto.
> - Portas: `payout_history` (unidade; `finance_visible_clinic_ids`),
>   `payout_network_summary` (rede; `can_manage_payout_reports`),
>   `my_payout_evolution` (o dentista, SEM produção — V3). Período ≤ 36 meses
>   (`_payout_period_ok`).
> - Telas: `/financeiro/repasses/historico` (+ planilha),
>   `/financeiro/repasses/dentistas/[id]`, aba `repasses` do Painel da rede
>   (+ planilha em `painel-da-rede/repasses/planilha`), gráfico em
>   `/repasses`. Conta pura em `payout-visoes.ts`; leituras em
>   `payout-visoes-db.ts`; gráfico `components/repasse/barras-do-repasse.tsx`.
> - Ensaio no treino (desfeito) **17/17**; régua `repasse-etapa5.test.ts`,
>   provada quebrando 3×.
> ## 🔌 0.433.0 / ASAAS 0.3.0 — ASA1, ENTREGA 2: A COBRANÇA DE PARCELA PELO ASAAS (11/11/2026; migração 4004)
>
> Estado completo em `docs/asaas/ESTADO.md`; decisões na seção 14 da
> especificação. Na ficha › Financeiro, a parcela em aberto ganha a cobrança no
> Asaas (boleto, Pix, cartão à vista pela página do Asaas) em nome do
> responsável financeiro; a vencida ganha vencimento novo até o limite da rede
> (padrão 7 dias) com o valor atualizado; uma cobrança ativa por parcela, que
> trava a parcela e a baixa manual ("Recebeu no balcão" cancela no Asaas e abre
> a baixa); cobrança externa (D17). **Quitação por valor menor** (Gerente e
> Admin, com motivo; `payment_waivers`; principal dispensado em 1.9.02). As
> permissões `acao.cobranca.*` nascem só com o Admin. Ensaio 91/91; prova real
> no sandbox (paga pelo sandbox no CPF da mãe); régua 20; telas conferidas no
> servidor local.
> ✅ 4004 nos dois bancos (produção pelo dono em 11/11/2026, conferência batida); no `main`.
>
> ## ✅ 0.432.0 — REPASSE DOS DENTISTAS, ETAPA 4B: O DESCONTO POR FALHA DO DENTISTA (11/11/2026; migração 0400)
>
> Decisão 12 do dono e F1–F6 (`docs/Financeiro/REPASSE-PLANO.md`, as seis
> como recomendado). ✅ **0400 aplicada no treino e na produção** (o dono
> informou em 11/11/2026; não conferido de fora). **Não visto na tela.**
> - **`payout_failures`** = a ocorrência (uma VIVA por repasse:
>   `payout_failures_one_live`). Nasce por gatilho blindado na reprovação do
>   controle de qualidade (`plan_quality_reviews`) e no cancelamento efetivado
>   (`plan_cancellations`), ou à mão (`payout_failure_open`).
> - **Quem decide** = `can_decide_payout_failure` (Gerentes; sem Gerente,
>   Coordenadores; nunca o dentista; sem ninguém, o Financeiro).
>   `payout_failure_decide`: redo_same → `refaz_sem_custo` (F1); em
>   relatório/conta/pago/fechamento antigo → `desconto` (linha negativa em
>   `provider_payouts`, `failure_id`, sem sessão); fora de relatório →
>   `nao_pagar`. Nos dois últimos, o original fica `failure_voided_at`.
> - ⚠️ **Valor negativo só com `failure_id`** (`provider_payouts_discount_sign`);
>   `provider_payouts_one_origin` aceita a linha sem sessão. **A sessão única
>   virou parcial** (`provider_payouts_session_live_unique`, sem os anulados).
> - ⚠️ **`_payout_accrue_block` recriada (partir da 0400):** o anulado só deixa
>   de segurar o bloco quando a falha foi com `redo_other` (F2: quem refez
>   recebe). Nos outros casos o procedimento não é pago de novo a ninguém.
> - ⚠️ **`provider_payouts_lock` recriada:** mês do fechamento antigo aceita só
>   a marca `failure_voided_at`.
> - **Relatório:** `payout_report_generate` só abre relatório com repasse
>   POSITIVO; o desconto entra junto (`amount_cents <> 0`).
>   `payout_report_candidates` ganhou `discount_count`/`discount_cents`.
>   `payout_report_finance_decide`: corrigir desconto = descontar menos.
> - ⚠️ **`payout_report_bill` recriada (partir da 0400):** exige positivo;
>   descontos do mais antigo ao mais novo; o que não cabe é PARTIDO (saldo =
>   nova linha negativa) ou adiado; soma zero = `payout_payments` sem
>   `payable_id` (estado "compensado"). `payout_report_payments`,
>   `_billing`, `_items_detail` e `my_payout_report_detail` recriadas.
> - Lembrete: `payout_failure_reminder_run` (cron `risarte-payout-failures-daily`).
> - Telas: `/repasses/ocorrencias`, "Registrar falha" no relatório, motivo na
>   linha negativa. Ensaio no treino (desfeito) **36/36**; régua
>   `repasse-etapa4b.test.ts`, provada quebrando 5×.
> ## 🧾 0.431.0 — VENDA DIRETA VOLTA A FECHAR (11/11/2026; migração 0399)
>
> Achado pela sessão da integração Asaas ao montar o ensaio da cobrança.
> ✅ **0399 aplicada nos dois bancos** (treino por `migrar:teste --ate 0399`;
> produção pelo dono em 11/11/2026; não conferido de fora — gatilho não aparece na API). Produção lida (só leitura) em 11/11/2026: **0 vendas
> diretas e 0 vendas comerciais** — nada ficou preso lá.
> - 🔴 **Defeito confirmado (0373):** `post_sale_accruals_on_close`, gatilho
>   de `commercial_sales` E de `direct_sales`, tinha UMA consulta com
>   `new.negotiation_id` e `new.id` separados por `tg_table_name = …`. O
>   PL/pgSQL avalia todo `new.<coluna>` da consulta, mesmo no lado falso do
>   `and`: fechar venda direta dava `record "new" has no field
>   "negotiation_id"`. Caía junto a venda direta de valor zero (o gatilho
>   da 0165 fecha ao criar). No treino: 11 vendas diretas, 0 fechadas.
> - **Correção:** um ramo por tabela (`if tg_table_name = 'direct_sales'` /
>   `elsif 'commercial_sales'`); o resto da regra da 0373 igual. Os 4
>   gatilhos não mudam (apontam para a função pelo nome).
> - ⚠️ **Função de gatilho ligada a mais de uma tabela: cada comando SQL só
>   cita colunas de UMA delas** (régua `venda-direta-fecha.test.ts`, provada
>   quebrando; reconhece o defeito da 0373).
> - Ensaio `scripts/receita-ensaio-0399.mjs` no treino 15/15 (transação
>   desfeita): reproduz o erro com a função da 0373; com a 0399, venda direta
>   fecha e lança R$ 500 na 1.1.02, a de valor zero fecha sozinha, a
>   comercial fecha pelos dois caminhos (criar fechada e fechar depois) e
>   lança na 1.1.01. `QUEBRA=ramo` reprova 4. **Não visto na tela.**

> ## 🦷 0.430.0 — REPASSE: VENDA CANCELADA NO MEIO PAGA AS SESSÕES FEITAS (11/11/2026; migração 0398)
>
> AP141 (escolhido com o dono para o dia). ✅ **0398 aplicada nos dois bancos** (produção pelo dono em 11/11/2026, conferência ok; de fora: sem login `_payout_accrue_block` recusa com 42501, a de controle responde "não encontrada", as colunas novas respondem, 0 casos presos na produção). AP141 fechado.
> - 🔴 **Defeito confirmado no código:** `apply_plan_cancellation` (0360)
>   cancela as sessões por fazer; o repasse do bloco esperava todas
>   `done` (0352/0387) — o procedimento ficava em andamento para sempre e o
>   dentista não recebia nada pelo que fez.
> - **Decisão do dono: PROPORCIONAL.** Valor = tabela × procedimentos ×
>   concluídas ÷ sessões do bloco; recebe quem concluiu a última sessão feita.
>   Linha em parte = `provider_payouts.sessions_done`/`sessions_total`
>   (vazias = inteiro); a tela de Repasses mostra "pago em parte".
> - ⚠️ **A conta do bloco mora em `_payout_accrue_block`** (interna). O
>   gatilho `accrue_session_payout` cuida da venda direta e chama a conta
>   para o item do plano — também quando uma sessão de item é CANCELADA.
>   Ao recriar `payout_recalculate` ou `payout_watchlist`, levar a fração
>   (régua `repasse-venda-cancelada.test.ts`; a do AP61 lê as duas funções).
> - Casos já presos: lançados pela própria 0398 (data = a da última sessão
>   feita). No treino não havia nenhum.
> - Ensaio no treino 14/14 (transação desfeita); régua 8/8 quebrando. EV-328.
>   **Não visto na tela.**

> ## 🧹 0.429.0 — ASSINATURA DIGITAL: ACHADOS MENORES DA REVISÃO (11/11/2026; migração 0397)
>
> AP158, EV-327. ⚠️ **Permissão de UM pacote (ver, baixar, reenviar,
> cancelar) = `acesso-no-banco.ts` (`signature_can`)**, nunca `pode()`: o
> banco conta a Franqueadora com escopo e a tela não (régua
> `tela-segue-o-banco`). ⚠️ A assinatura do paciente sai pela unidade dele
> (`unidadeDoEnvio`). ⚠️ Ao recriar `signature_apply_webhook`, partir da
> **0397** (cancelamento do riSZon = cancelado). Gatilho
> `signature_packages_company_issuer`: pacote de empresa só pela Franqueadora.
> Itens 11 e 13 sem mudança (backlog). Ensaio 9/9; **não visto na tela.**

> ## 🔁 0.428.0 — ASSINATURA DIGITAL: OS DE PRIORIDADE MÉDIA DA REVISÃO (11/11/2026; migração 0396)
>
> AP153–AP157 (revisão a fundo pedida pelo dono; EV-326). A 0.427.0 é da
> sessão do Asaas.
>
> - **AP153 — cópia ao cliente:** `src/lib/signatures/fila-de-email.ts` é a
>   ÚNICA porta da `signature_outbox` (pôr e mandar). ⚠️ Cópia nunca congela
>   `attachment_path` ao entrar: o anexo é resolvido na hora de mandar; sem PDF
>   guardado, espera. Vai a todo o grupo 1 com e-mail.
> - **AP154 — prazo e vencimento:** `prazoDeAssinatura` (23:59 de Brasília);
>   0396 deixa `doc_signed` valer sobre pacote vencido PELA ROTINA
>   (`expired_by_routine`). ⚠️ Ao recriar `signature_apply_webhook`, partir da
>   0396 (não da 0359): ela tem esse ramo e a guarda do rascunho.
> - **AP155 — falhas avisam:** porta `signature_failure_notices` (0396), pela rotina
>   horária; uma vez por falha (`failure_notice|<evento>`). PDF desiste em 12
>   falhas (`pdf_fetch_gave_up`).
> - **AP156 — Reenviar como novo:** contatos do cadastro de hoje + conferência
>   + trava do já assinado.
> - **AP157 — RisLife:** a trava vale para quem tem o papel (não só para quem
>   tem só ele), exceto gestor do programa.
> - Testes provados quebrando 5 vezes; ensaio 8/8 no treino. **Não visto na
>   tela.** O código funciona antes e depois da 0396 (a função recriada é do
>   banco; o app não depende dela mudar).

> ## 🔌 0.427.0 / ASAAS 0.2.0 — ASA1, ENTREGA 1: ABAS FINANCEIRO E COMERCIAL E O RESPONSÁVEL FINANCEIRO (11/11/2026; migração 4003)
>
> Estado completo em `docs/asaas/ESTADO.md`; decisões na seção 14 da
> especificação. **Configuração financeira** e **Regras Comerciais** viraram as
> abas **Financeiro** e **Comercial** da Central (os endereços antigos
> redirecionam); a Central passa a abrir por aba — o Gerente e o Franqueado a
> veem com a aba Financeiro da própria unidade. **Carência fixa em zero**
> (`finance_settings_grace_zero`). **Responsável financeiro**
> (`client_guardians.is_financial`, um por cliente; o salvar não apaga e recria
> mais). Ensaio 25/25, suíte 3.908, telas conferidas por papel no servidor
> local. ✅ 4003 nos dois bancos (produção pelo dono em 11/11/2026, conferência batida); no `main`.
>
> ## 🔐 0.426.0 — ASSINATURA DIGITAL: OS TRÊS DE PRIORIDADE ALTA DA REVISÃO (11/11/2026; migração 0395)
>
> Revisão a fundo pedida pelo dono (achados AP150–AP160 no backlog; conferência
> só de leitura `scripts/conferir-assinatura-digital.mjs`).
>
> - **AP150 — anexo > 1 MB não passava** (limite da ação de servidor). Agora o
>   navegador manda o PDF direto ao balde (`enviar-anexos.ts` +
>   `pedirEnvioDeAnexo`, URL assinada de upload em `anexos-temp/<usuário>/`); a
>   preparação lê pela chave de serviço (`lerAnexosEnviados`, confere o dono
>   do caminho e 8 MB) e apaga a cópia temporária.
> - **AP151 — documento fora do sistema:** a criação na ZapSign nunca se
>   repete (`retries: 0`, 60 s); o envio é reservado antes por
>   `signature_events.event_key` único (`reservarEnvio`); a falha guarda o
>   token do documento e se o cancelamento pegou.
> - **AP152 — link do paciente:** 0395 = leitura por coluna em
>   `signature_signers` (sem `sign_url`, token, CPF, e-mail, telefone) e sem
>   leitura do balde para logados. ⚠️ **Leitura nova de signatário com a sessão
>   da pessoa não pode pedir essas colunas** (régua
>   `assinaturas-revisao-ap150-152.test.ts`); URL de PDF só por
>   `createAdminClient()` depois da permissão.
> - Testes provados quebrando 5 vezes; ensaio 7/7 no treino. **Não visto na
>   tela.** O código funciona antes e depois da 0395.

> ## 💲 0.425.0 — VENDA DIRETA: O PREÇO É O DO CATÁLOGO (11/11/2026; migração 0394)
>
> AP139 (escolhido com o dono para o dia). ✅ **0394 APLICADA nos dois bancos**
> (o dono, 11/11/2026; conferido de fora: porta e crua recusam sem login, a
> crua existe). AP139 fechado.
> - ⚠️ **`create_direct_sale_v2` virou PORTA sobre `_create_direct_sale_v2_raw`**
>   (a conta da venda — sessões, avisos, auditoria — mora na crua). A porta
>   remonta os itens: preço = `catalog_price_for`; preço diferente da tela →
>   PRICE_MISMATCH; nome do catálogo; valor final = linha − benefício;
>   procedimento ativo e liberado pela régua de `canLaunchDirectSaleProcedure`
>   → PROCEDURE_NOT_ALLOWED; benefício só de cliente de programa e ≤ linha →
>   PROGRAM_DISCOUNT_NOT_ALLOWED.
> - 🔴 **Achado ao fazer:** `direct_sales` e `direct_sale_items` tinham regra
>   de ESCRITA DIRETA (`direct_sales_write`, `direct_sale_items_write`) para
>   recepção, SDR, coordenador e gerente — um UPDATE pela API mudava o valor
>   de uma venda já lançada. **Saíram.** O app só lê essas tabelas, e todas as
>   funções que gravam nelas rodam como dono (conferido no catálogo).
> - ⚠️ **Limite declarado:** QUANTO de benefício cada procedimento tem é
>   conta do app (`loadClientPrograms`); o banco confere só quem tem programa
>   e o teto da linha (AP159 no backlog).
> - ⚠️ **Rede desta máquina sem IPv6 (11/11/2026):** a conexão direta com o
>   treino deu tempo esgotado. `RISARTE_TREINO_POOLER=1` faz os scripts do
>   treino (`scripts/test-db.mjs`) entrarem pelo pooler (IPv4), com a mesma
>   trava contra a produção.
> - Ensaio no treino 14/14 (transação desfeita, inclusive cliente do PPR+);
>   régua `venda-direta-preco-do-banco.test.ts` 8/8 quebrando. EV-323.
>   **Não visto na tela.**

> ## 🏷️ 0.424.0 — CERTIFICAÇÃO: "LANÇAMENTOS PELA CONCILIAÇÃO" (11/11/2026; sem migração)
>
> Relato OC-00176 (André, treino): 7 bens cadastrados e a missão contou 2 em
> "Lançamentos no razão". NÃO era defeito: o item conta `financial_entries`
> com `source_type=bank_transaction` (Conciliação → Lançar); os bens geram
> `asset_acquisition` (lido no treino: 8 de bem, 2 de conciliação). Só o
> NOME mudou (`certificacao.ts`, chave `lancamentos_razao` intacta). Retratos
> de progresso já guardados mostram o nome antigo até a próxima medição.
>
> ## 🔌 ASAAS 0.1.0 — INTEGRAÇÃO ASAAS, FASE ASA0: A FUNDAÇÃO (10/11/2026; migrações 4000 a 4002)
>
> **Projeto novo, com documento de estado próprio: `docs/asaas/ESTADO.md`**
> (especificação, versão 3: `docs/integracao-asaas.md`). Faixa de migração
> **4000+**; `ASAAS_VERSION`/`ASAAS_MIGRATION` no `version.ts`. Feito num
> worktree à parte (`wt-asaas`, branch `feat/asaas-integration`). **Aprovada
> pelo dono e no `main` em 11/11/2026** (core 0.423.0, manual 13g), depois das
> três migrações na produção. Webhook real do Asaas recebido pelo projeto de
> teste `risarte-asaas.vercel.app`.
> - **Central de Configuração** (`/central`): níveis Rede e Unidade, registro
>   de abas, herança campo a campo, histórico por aba e a faixa de prontidão.
>   Nasce só para o Admin Master (`modulo.central` sem papel nenhum).
> - **Aba Conta e tarifas:** conta Asaas vinculada (chave no Supabase Vault,
>   campo só de gravação), termo de autorização do franqueado, webhook criado
>   pela API, tarifas vindas do Asaas no adquirente "Asaas" (`acquirer_rates`,
>   com vigência e promoção), chave Pix, antecipação e split.
> - **Travas:** produção recusada no banco e no cliente HTTP; nenhuma regra de
>   escrita nas tabelas novas; o Gerente só grava a chave depois do termo.
> - **Rota mínima de webhook** (`/api/webhooks/asaas/[ref]`) e **verificação
>   semanal** das contas (`/api/cron/gateway-accounts`).
> - Tudo em SANDBOX. Ensaio no treino 63/63 (desfeito), 48 testes, 14 quebras
>   de propósito reprovadas, prova real no sandbox com as 4 contas de teste.
>   ✅ 4000–4002 **nos dois bancos** (produção pelo dono em 11/11/2026, nessa
>   ordem; conferências 5·13·2·0·false·0, 3·1·0 e 7·1·2·0 — a 4001 precisou
>   de uma segunda rodada: na primeira o editor rodou outra coisa).
>
> ## ✅ 0.422.0 — REPASSE DOS DENTISTAS, ETAPA 4: O PAGAMENTO PELO RELATÓRIO (10/11/2026; migração 0393)
>
> Quarta das 5 etapas (`docs/Financeiro/REPASSE-PLANO.md`, decisões P1–P6 do
> dono). ✅ **0393 aplicada no treino** (`migrar:teste`) **e na produção**
> (o dono informou em 10/11/2026; não conferido de fora). **Não visto na
> tela.**
> - **`payout_payments`** = a conta a pagar gerada de um relatório (uma por
>   geração; `payable_id` único). As linhas apontam para ela em
>   `payout_report_items.payment_id`. Aprovação parcial = mais de uma conta
>   por relatório.
> - **`payout_report_bill(relatório)`** (só `can_manage_payout_reports`, e
>   nunca o dentista do relatório): trava o relatório, junta as linhas
>   `released` sem `payment_id`, cria a conta em 2.1.01 **aberta e sem
>   alçada** e chama `post_payable_accrual` (o fechamento antigo não
>   lançava a competência). `payout_reports_bill_all(unidade)` chama a mesma,
>   relatório a relatório.
> - **Vencimento** (`_payout_due_date`): dia 15, corte no dia 10 da data em
>   que a última linha foi liberada (`released_at`, relógio do Brasil); nunca
>   antes de hoje. **Competência** = `period_month`; mês fechado na
>   contabilidade → hoje.
> - ⚠️ **"PAGO" NÃO É COLUNA:** é lido da conta a pagar
>   (`payout_report_payments`: programado / parcial / pago / cancelado).
>   Estornou o pagamento, deixa de estar pago. Não criar marca de pago na
>   linha.
> - ⚠️ **Travas:** `payout_report_items_payment_lock` (linha em conta não
>   muda de valor, situação nem relatório; só sai quando a conta foi
>   CANCELADA; só entra liberada e em conta do mesmo relatório) e
>   `payout_payments_lock` (não apaga, não muda valor, cancelada não volta).
>   A linha continua `active`: o índice da 0390 segue valendo.
> - ⚠️ **Gatilho `payables_payout_payment_sync` em `payables`** (quando a
>   situação muda): cancelada → conta do repasse cancelada e linhas soltas;
>   paga → evento e aviso ao dentista; deixou de estar paga → evento. Quem
>   recriar `cancel_payable` não precisa levar nada: o efeito mora no gatilho.
> - ⚠️ **`close_payout_month` só recusa** (`PAYOUT_CLOSING_RETIRED`). O
>   botão e a ação saíram; os meses já fechados seguem (`closing_id`). **O
>   bônus em % saiu junto** (só o fechamento antigo o aplicava) — AP no
>   backlog. A missão `fechamentos_repasse` da certificação passou a contar
>   `payout_payments.created_by`.
> - **Leituras:** `payout_report_payments(relatório)` e
>   `payout_report_billing(ids[])` servem ao Financeiro, ao aprovador e ao
>   dentista (este só vê as contas que valem, sem o nome de quem gerou);
>   no app, `carregarPagamentos` / `carregarCobrancas`
>   (`payout-report-db.ts`) e as frases em `payout-report.ts`
>   (`itemPaymentText`, `billingText`).
> - Ensaio no treino (desfeito) **36/36** (`scripts/repasse-ensaio-0393.mjs
>   --confirmar`); régua `repasse-etapa4.test.ts`, provada quebrando 4×.
> - **Fica para a 4B:** o desconto por falha do dentista (decisão 12).
>   **Etapa 5:** histórico, consolidado da rede e gráfico.
>
> ## 💡 0.421.0 — SUGESTÕES DA EQUIPE, LOTE 3 (10/11/2026; migração 0392)
>
> Relatos do TREINO, sugestões aprovadas pelo dono (sessão "Relatos riSZon").
> Feito num WORKTREE à parte (`C:/Users/Administrador/wt-relatos`, branch
> `feature/relatos-lote3`): a pasta principal tinha a Etapa 3 do repasse
> (0.420.0/0391) sem commit. **Não visto na tela.**
> - **OC-00169:** a coluna "A apresentar" ordena por quem chegou, depois por
>   data, e tem os filtros Hoje / Próximos 3 dias / Sem agendamento — conta
>   pura em `src/lib/fila-a-apresentar.ts` (teste `fila-a-apresentar.test.ts`).
> - **OC-00154:** botão "Abrir Atendimentos e sequência" no fim do plano.
>   `PopupCard` ganhou `abrirComEvento`/`abertoAoCarregar`; o evento mora em
>   `src/lib/abrir-sequencia.ts`; na ficha, leva a `/planejamento/[id]?abrir=sequencia`.
> - **OC-00170:** tipo Reavaliação na agenda para a Fase 3 (`appointmentTypeOptions`).
>   O check-in não muda a fase (0032 só move Reavaliação a partir da Fase 7) — decisão do dono.
> - **OC-00139:** títulos das áreas do estoque (`TITULO_DA_SECAO`).
> - **OC-00171 — contrato à mão só com o papel** (plano aprovado pelo dono).
>   **0392:** pasta privada `contratos-papel` (`<negociação>/<uuid>.<ext>`),
>   colunas `commercial_sales.contract_paper_*`, `commercial_mark_paper_contract`
>   (grava o papel e chama `_commercial_close_step_raw` numa transação) e a
>   TRAVA em gatilho `commercial_sales_paper_guard` (manual sem papel →
>   PAPER_REQUIRED, por qualquer caminho). Tela: janela `papel-do-contrato.tsx`
>   no Fechamento, link "Ver o papel assinado" e a lista na aba Documentos
>   (`contratos-no-papel.tsx`). Colunas novas lidas À PARTE. Ensaio no treino
>   (desfeito) 8/8; régua `contrato-no-papel.test.ts`. ✅ 0392 nos dois bancos
>   (produção pelo dono em 10/11/2026; conferido de fora).
> ## ✅ 0.420.0 — REPASSE DOS DENTISTAS, ETAPA 3: AS APROVAÇÕES (10/11/2026; migração 0391)
>
> Terceira das 5 etapas (`docs/Financeiro/REPASSE-PLANO.md`, decisões A1–A6
> do dono). ✅ **0391 aplicada no treino** (`migrar:teste`) **e na produção**
> (o dono informou em 10/11/2026; não conferido de fora). **Não visto na
> tela.**
> - **`payout_reports.status`:** rascunho → com_gerente → com_dentista →
>   aprovado; desvios: em_contestacao (com o aprovador), em_desempate (com o
>   Financeiro), cancelado; "devolver" volta a rascunho. Depois de enviado ao
>   dentista, a situação é DERIVADA das linhas por `_payout_report_sync`.
> - **`payout_report_items.review_state`:** pendente → aprovado | contestado
>   → pendente | no_financeiro. ⚠️ **`released` = liberada para pagar** (o
>   dentista aprovou, ou o Financeiro decidiu): é a APROVAÇÃO PARCIAL, e é o
>   que a Etapa 4 tem de pagar — não o relatório "aprovado".
> - ⚠️ **Quem aprova** (`_payout_report_approvers`): os Gerentes da unidade;
>   sem Gerente, os Coordenadores; sempre MENOS o dentista do relatório. Lista
>   vazia = aprova o Financeiro, e `can_approve_payout_report` recusa quem
>   ENVIOU (`sent_by`). Lê `user_clinic_roles_all` (a função da pessoa, não a
>   janela da tranca).
> - ⚠️ **Não existe aprovação em lote**: `payout_report_manager_approve(uuid)`.
>   Enviar em lote existe (`sendAllDraftReports` chama `payout_report_send`
>   um a um).
> - **O dentista não tem regra de leitura nas tabelas**: lê por
>   `my_payout_reports` / `my_payout_report_detail` (só linhas incluídas, sem
>   o registro interno). `payout_report_viewer` diz à tela o que a pessoa é
>   naquele relatório; o dentista dele cai SEMPRE na visão do dentista.
> - **Leituras recriadas** (`payout_report_list`, `_items_detail`,
>   `_history`): guarda `_payout_report_can_read` (financeiro da unidade OU
>   aprovador, este só depois de enviado). O Coordenador não vê o Financeiro.
> - **Ajuste das linhas** (`payout_report_exclude_item` / `_restore_item`,
>   recriadas): Financeiro no rascunho, aprovador em com_gerente
>   (`_payout_report_can_adjust`). Valor só muda em
>   `payout_report_finance_decide` ('corrigir'; `original_amount_cents`).
> - **A6:** 2ª contestação da mesma linha (`contest_round >= 1`) vai direto a
>   no_financeiro. **A4:** "falta procedimento" = `missing_note`, não reabre.
> - **Prazo:** `dentist_due_on` = 5 dias úteis (`_payout_add_business_days`:
>   fora fim de semana e feriado NACIONAL). `payout_report_deadline_run`
>   (pg_cron `risarte-payout-reports-daily`, 05:20) lembra no 3º dia útil e
>   avisa o aprovador no vencimento. NUNCA aprova.
> - **Avisos** pelo sino (`_payout_report_notify`, sem dado de paciente, nunca
>   para quem fez a ação). Link do dentista e do aprovador: `/repasses/<id>`;
>   do Financeiro: `/financeiro/repasses/relatorios/<id>`.
> - Telas: menu **Repasses** (dentista, coordenador, planner, gerente);
>   `report-detail.tsx` serve o Financeiro e o aprovador (`canManage`,
>   `canApprove` vêm do banco). Sem capacidade nova na matriz: quem aprova é
>   regra de função, decidida pelo dono.
> - Ensaio no treino 43/43 (`scripts/repasse-ensaio-0391.mjs --confirmar`).
>   ⚠️ Em ensaio que finge ser usuário: ao voltar ao superusuário, APAGAR
>   `request.jwt.claims` — o espelho do treino (0260) barra gravação de função
>   olhando a reivindicação, não o papel. EV-319.
>
> ## 📄 0.419.0 — REPASSE DOS DENTISTAS, ETAPA 2: O RELATÓRIO DE REPASSE (10/11/2026; migração 0390)
>
> Segunda das 5 etapas (`docs/Financeiro/REPASSE-PLANO.md`, com as decisões
> R1–R4 do dono). ✅ **0390 aplicada no treino** (`migrar:teste`) **e na
> produção** (o dono informou em 10/11/2026; não conferido de fora). **Não
> visto na tela.**
> - **Tabelas:** `payout_reports` (um por dentista e unidade; `RP-000001`;
>   nível do dentista na geração; `status` rascunho/cancelado),
>   `payout_report_items` (valor congelado; `status` incluido/excluido;
>   `exclusion_kind` adiar/nao_pagar; `active`), `payout_report_events`
>   (linha do tempo; fora da auditoria genérica) e `provider_payouts.withheld`.
> - ⚠️ **A trava contra pagar 2×:** índice único
>   `payout_report_items_one_active` (`payout_id` onde `active`). Excluir e
>   cancelar põem `active = false`. Um rascunho por dentista e unidade
>   (`payout_reports_one_draft`); gerar de novo COMPLETA o rascunho.
> - ⚠️ **O adiado não volta para o mesmo rascunho** (a geração pula o que já
>   tem item naquele relatório); volta quando houver outro relatório.
> - **Quem:** `can_manage_payout_reports()` = Admin Master ou Financeiro da
>   Franqueadora (decisão 1). Gerente e franqueado LEEM pela regra
>   `finance_visible_clinic_ids`. **Nenhuma regra de escrita** nas três
>   tabelas: só as funções. **O dentista ainda não lê** (Etapa 3).
> - **Funções:** `payout_report_generate`, `_exclude_item`, `_restore_item`,
>   `_cancel`, `payout_release_withheld`; leituras `payout_report_candidates`,
>   `_list`, `_items_detail` (traz o cliente), `_history`,
>   `payout_withheld_list`.
> - ⚠️ **`close_payout_month` foi recriado** (corpo da 0209 + filtro): não leva
>   linha em relatório ativo nem em "não pagar"; o gatilho
>   `provider_payouts_report_guard` recusa (PAYOUT_IN_REPORT) quem tentar por
>   fora. Sai de vez na Etapa 4.
> - Capacidade `acao.financeiro.repasse.relatorio` (semeada: Financeiro da
>   Franqueadora); `canManagePayoutReports` segue o banco. R1: zerado não
>   entra. R2: pega até o fim do mês, atrasados inclusive. R3: o link abre o
>   prontuário só para quem já tem acesso. R4: imprimir pelo navegador.
> - Ensaio no treino 38/38 (`scripts/repasse-ensaio-0390.mjs --confirmar`).
>   EV-318.
>
> ## 🩺 0.418.0 — RELATOS DA EQUIPE, LOTE 1 (10/11/2026; migrações 0388 e 0389)
>
> Relatos do TREINO triados com o dono (sessão "Relatos riSZon"): 5 defeitos.
> ✅ **0388 e 0389 aplicadas nos dois bancos** (treino por mim; produção pelo
> dono em 10/11/2026; conferido de fora: sem login recusam). **Não visto na
> tela.**
> - **OC-00172/00173 — o dentista não via os procedimentos** (0/0 em Sessões &
>   Procedimentos, para TODO dentista). A lista lia `treatment_plans` → opções
>   → itens, e a regra dessas tabelas exclui o dentista (0353). **0388:**
>   `client_approved_plan_items(p_client)` (`security definer`, portão
>   `can_view_odontogram`, SEM preço); a ficha usa quando a leitura direta vem
>   vazia e há sessões (`planos-pela-porta.ts`). Ensaio (transação desfeita)
>   com a dentista do relato: 0 → 12 itens; sem função na unidade 0; sem
>   login recusa.
> - **OC-00172 (2ª causa):** o atendimento de hoje na ficha só pegava
>   `starts_at` de hoje; agora também o `attendance = in_service` de qualquer
>   dia (mesma regra do Atendimento desde o OC-00091).
> - **OC-00146 — apresentação presa em "Em espera".** Regra do dono
>   (10/11/2026): a recepção REGISTRA A CHEGADA (também da online); iniciar no
>   funil → Em atendimento; finalizar → Concluído; o que sobra em A chegar/Em
>   espera é apresentação que não aconteceu. Defeito lido no treino: 27 de 37
>   apresentações passadas em aberto tinham chegada E início no funil — o
>   início (`commercial_set_stage`, 0293) só procurava agendamento a ±1 dia.
>   **0389:** ao iniciar, primeiro o agendamento com o cliente `waiting`, de
>   qualquer dia. ⚠️ Ao recriar `commercial_set_stage`, levar esse trecho.
>   Ensaio (desfeito): agendamento de 05/11 → in_service → done. Os 27 presos
>   do treino ficaram como estão.
> - **OC-00171 — cockpit dizia "Ainda não salva" com a venda fechada.** O
>   fechamento foi pelo caminho normal (contrato marcado à mão, permitido).
>   O cockpit agora lê a negociação/venda também depois da Fase 4
>   (`depoisDoComercial`, só leitura), `proximoPasso`/`abaInicial` olham a
>   venda fechada antes da fase, e o Fechamento diz se o contrato foi
>   digital ou marcado à mão. Régua em `cockpit-comercial.test.ts`.
> - **OC-00152 / OC-00157 — textos do plano:** aviso da opção sem
>   procedimento ("inclua o procedimento de Ortodontia") e "ainda dá para
>   ajustar até enviar" na sequência confirmada (confirmar nunca trancou).
> - Achado de passagem, no treino: o Consultor de teste tem um atendimento
>   `in_service` de 24/10 que o deixa "ocupado" para chamar outro (não mexi).
>
> ## 💸 0.417.0 — REPASSE DOS DENTISTAS, ETAPA 1: DESTRAVAR E PROTEGER (10/11/2026; migração 0387)
>
> Pedido do dono: refazer o repasse de ponta a ponta. Plano em 5 etapas e as
> 14 decisões dele em `docs/Financeiro/REPASSE-PLANO.md`. Esta é a primeira.
> ✅ **0387 aplicada no treino** (`migrar:teste`) **e na produção** (o dono
> informou em 10/11/2026; não conferido de fora). **Não visto na tela.**
> - **Por que não saía repasse:** produção sem nenhuma sessão de tratamento
>   (os testes são no treino); no treino, os 11 repasses nasceram com R$ 0,00
>   (nível do dentista e tabela definidos DEPOIS da conclusão; o valor é
>   congelado) e o "Fechar o mês" recusa soma zero.
> - **0387:** `payout_recalculate` / `payout_recalculate_zeros` (só linha
>   zerada e fora de fechamento; tabela na data do procedimento × `units`;
>   grava quem e quando + `audit_logs`); `payout_watchlist` (zerado com
>   motivo `recalculavel`/`sem_nivel`/`sem_valor`, `em_andamento`,
>   `sem_procedimento`, `sem_profissional`); `procedure_commissions.no_payout`
>   ("Sem repasse": `payout_rate_for` não devolve nada e a linha nasce
>   marcada pelo gatilho `provider_payouts_mark_no_payout`).
> - ⚠️ **Travas:** linha com `closing_id` não muda nem some
>   (`provider_payouts_lock`, PAYOUT_LOCKED); a ligação com a sessão virou
>   `on delete restrict`; **a regra de escrita de `provider_payouts` saiu** —
>   só as funções gravam. Migração futura que precise mexer em linha fechada
>   tem de passar pelo gatilho de propósito.
> - ⚠️ `accrue_session_payout` é o corpo da 0352 + a coluna `units` (a régua
>   `repasse-por-procedimento.test.ts` continua valendo). `payout_rate_for`
>   é o corpo da 0364 + a saída do "sem repasse".
> - Tela: quadro **Pendências do repasse** em Financeiro › Repasses
>   (`payout-watchlist.tsx`, frases em `src/lib/finance/payout-watchlist.ts`)
>   e a caixa **Sem repasse** no cadastro do procedimento.
> - O "Fechar o mês" antigo continua até a Etapa 4 (defeitos dele listados no
>   plano). Ensaio no treino 31/31 (`scripts/repasse-ensaio-0387.mjs --confirmar`). EV-316.
>
> ## 📏 0.416.0 — PREÇO DENTRO DA FAIXA, AGENDA NO DOMINGO E A FUNÇÃO NO GÊNERO (10/11/2026; migração 0386)
>
> Terceira entrega do pedido "resolver todos os itens abertos".
> ✅ **0386 APLICADA nos dois bancos** (o dono, 10/11/2026; conferido de fora:
> porta, crua e regra da faixa recusam sem login; a produção tem 0
> procedimentos com preço máximo). AP79 fechado.
> - **AP79 (0386)** ⚠️ `direct_sale_set_conditions` virou PORTA sobre
>   `_direct_sale_set_conditions_raw` (a conta das condições mora na crua);
>   a porta confere a faixa de cada procedimento (`_direct_sale_price_violations`:
>   piso = menor entre mínimo e preço, teto = maior entre máximo e preço;
>   desconto e acréscimo repartidos pelo valor de cada item) e recusa
>   `PRICE_OUT_OF_RANGE`. Preço padrão, da unidade e agendado acima do máximo:
>   `PRICE_ABOVE_MAX` (gatilhos só para a API). A negociação não aceita
>   acréscimo (0205), então o máximo nela depende só do preço da unidade.
> - **AP117** `startOfWeek` (`agenda-view.ts`) começa no DOMINGO; o número da
>   semana continua ISO (contado pela segunda). Grade da semana, do mês e
>   "Ver agenda" mudam juntas. Esconder o fim de semana sem agendamento já
>   existia (G5). ⚠️ "Minha agenda", "Meu dia" e o Atendimento têm contas
>   próprias de semana e NÃO mudaram.
> - **AP115** `rotuloDaFuncao(role, gênero)` (`roles.ts`): só onde a tela fala
>   de UMA pessoa (ficha do Risartano, funções por unidade, Meu cadastro).
>   Filtros e matriz continuam `ROLE_LABELS`.
> - **AP120** a lista H4 do `ROADMAP.md` tinha duas caixas velhas (H4.1 e
>   H4.5, ambas completas): marcadas. O `docs/BACKLOG.md` está congelado.
> - Achado de passagem: **AP139** (a venda direta grava o preço que a tela
>   manda). Ensaio no treino 12/12. EV-315. **Não visto na tela.**

> ## 🧾 0.415.0 — QUEM DEU A BAIXA E A ANAMNESE ANTIGA (10/11/2026; migrações 0384, 0385; Empresarial 0.101.0 / 1043)
>
> Segunda entrega do pedido "resolver todos os itens abertos".
> ✅ **0384, 0385 e 1043 APLICADAS nos dois bancos** (o dono, 10/11/2026;
> conferido de fora: as tabelas da anamnese antiga não existem mais, as
> duas funções novas recusam sem login, a coluna `paid_by` existe).
> - **AP129** — Ortodontia: `ortho_charge_authors` (0385, régua
>   `ortho_can_see_money`). Empresarial: coluna `adhesion_billing.paid_by`,
>   gatilho `adhesion_billing_stamp_payer` (carimba ao virar PAGA, por
>   qualquer caminho; sai quando deixa de estar) e `billing_settlers` (1043).
>   ⚠️ Texto único: `textoDaBaixa` (`quem-fez.ts`); nomes não lidos = a tela
>   não afirma nada. No Empresarial, cobrança paga sem nome não mostra o
>   texto (não dá para separar "antiga" de "webhook").
> - **AP135 (0384, DESTRUTIVO declarado)** apaga `clinical_anamnesis` e
>   `clinical_anamnesis_revisions`. Produção lida em 10/11/2026 (só leitura):
>   0 linhas nas duas. A migração confere de novo e PARA se houver uma linha.
> - Ensaio no treino 9/9 (transação desfeita); régua 8/8 quebrando. EV-314.
>   **Não visto na tela.**
> - **Ficaram para a próxima rodada (abertos no backlog):** AP79 (travar
>   mínimo na venda direta e máximo), AP117, AP115, AP112, AP74, AP75, AP92,
>   AP68, AP82, AP120 e o resto do AP16 (guarda por unidade para logados).

> ## 🧭 0.414.0 — LOTE DAS DECISÕES DO DONO (10/11/2026; migrações 0379–0383; Empresarial 0.100.0 / 1042)
>
> Pedido do dono: resolver todos os itens abertos, alta → média → baixa. As
> decisões foram perguntadas e gravadas em cada item do backlog.
> ✅ **As seis APLICADAS nos dois bancos** (o dono rodou na produção em
> 10/11/2026, uma por vez, depois do push 2df2a0d2; conferido de fora: as
> funções da 0379 e da 1042 recusam sem login, as urgências estão fora do
> rol; 0380, 0381 e 0382 pelo relato do dono). Os nove itens fechados.
> - **1042 (AP111)** `empresarial.importar_titulares`: as duas abas da
>   planilha numa transação (`security invoker` — valem as regras das
>   tabelas) + o teto de DEPENDENTES pelas mesmas funções do cadastro um a
>   um. Sem a 1042 a ação usa o caminho antigo (`gravarEmDuasEtapas`).
> - **0379 (AP16)** 118 funções deixam de executar sem login (gerada do
>   catálogo do treino; 159 → 41 abertas; ficam 31 que as regras das tabelas
>   chamam e 10 ajudantes puros). ⚠️ **Régua nova: função NOVA tem de ter
>   `revoke … from … anon` na própria migração** (reprova a entrega).
> - **0380 (AP67)** Financeiro da Franqueadora só com escopo "Todas": CHECK
>   em `user_clinic_roles_all` + ação + tela (`escopoAceitoPelaFuncao`).
> - **0381 (AP98)** ⚠️ `clinic_agenda_settings.lunch_enabled` aceita NULO =
>   "segue o almoço da rede". As unidades com `false` viram NULO **uma vez**
>   (a migração não repete). `resolveAgendaSettings` decide o almoço à parte.
>   `saveLunchBreak` não usa mais upsert (criava a linha com o horário padrão
>   do banco): cria copiando o horário da rede.
> - **0382 (AP128)** ⚠️ `ortho_charge_ledger`: mensalidade de mês FECHADO
>   paga com desconto não muda de valor; o desconto vira lançamento
>   `ortho_charge_discount` na 1.9.02 (saída quitada, caixa na data do
>   pagamento; competência nunca em mês fechado). Mês aberto: como antes.
> - **0383 (AP132)** CHECK `procedures_rita_urgency_not_offered`; as urgências
>   marcadas voltam a ficar fora do rol.
> - **Sem migração:** AP77 (`comissaoEmMassa`: a comissão em massa grava R$),
>   AP84 (`minutosPelaSequencia`: a margem da NEGOCIAÇÃO usa a sequência; a
>   Precificação não), AP134 (certificação: `avaliacoes`/`reavaliacoes` contam
>   `journey_phase_history.moved_by`; complementos → Coordenador; pedidos →
>   Gerente; consentimentos sem a Recepção).
> - Fechados por decisão, sem código: AP61 (confirmado), AP127 (fica como está).
> - Ensaios no treino (transação desfeita): 1042 13/13; 0382 12/12. Régua
>   `lote-das-decisoes-novembro.test.ts` 23/23 quebrando. EV-313.
>   **Não visto na tela.**

> ## 🤖 0.413.0 — RITA 0A.7a: A TELA "O QUE A RITA SABE" (10/11/2026; Rita 0.7.0, migração 3006)
>
> Sem migração do core. Menu **Assistente virtual** (`/rita` e
> `/rita/[clinicId]`; manual 13f): o estado da Rita em cada unidade, o que
> falta para ligar, o que ela vai dizer (unidade, horários e feriados,
> avaliação e rol, para quem passa o atendimento) e o registro. Ligar = só o
> Admin Master; desligar = Admin ou Gerente da unidade (motivo obrigatório).
> O modo só aparece. Detalhe em `docs/sdr/ESTADO.md`.
> - ⚠️ **A tela lê pelo schema `rita` na API** (`supabase.schema("rita")`),
>   exposto nos dois projetos (decisão do dono, opção A). Função nova da Rita
>   leva o `revoke … from public, anon, authenticated` — a API enxerga o schema.
> - ⚠️ **Capacidade nova `modulo.rita`** em `permissions.ts` (Gerente e
>   Franqueadora/Rede, semeadas na 3006). Arquivos do core tocados de forma
>   aditiva: `app-sidebar.tsx`, `layout.tsx`, `permissions.ts`,
>   `audit-labels.ts` (`rita_settings`), `quem-esta-online.ts`.
> - Provas: `test:rita` 142/142 (quebrando a guarda caem 2); régua
>   `rita-tela.test.ts` (11, provada quebrando). Visto na tela no treino
>   (Admin de teste: 4 unidades, Cambé com as 3 lacunas reais).
> - ✅ **3006 aplicada no treino e na produção em 10/11/2026 (o dono rodou; conferido de fora: funções respondem, anon barrado, `modulo.rita` semeada).**

> ## 🧱 0.412.0 — LOTE DAS MIGRAÇÕES 0375–0378 (10/11/2026)
>
> Pedido do dono: os itens que pedem migração e não pedem decisão dele.
> ✅ **As quatro APLICADAS nos dois bancos** (o dono rodou na produção em
> 10/11/2026, uma por vez, depois do push 693a0e4a; conferido de fora: sem
> login a função da 0376 e a porta, a original e a regra da 0378 recusam com
> "permission denied" — uma função inexistente, de controle, responde "não
> encontrada"). AP71, AP81, AP126 e AP133 fechados.
> - **0375 (AP71)** `build_purchase_request` reaproveita o rascunho VAZIO do
>   mesmo tipo e tem trava por unidade. Lista vazia continua podendo existir
>   (é nela que se acrescenta linha à mão). ⚠️ Ao recriar a função, levar a
>   trava e a procura (régua).
> - **0376 (AP81)** `estimated_option_payout_by_item`: a margem soma só o
>   repasse dos itens aceitos (`repasseDosItensAceitos`). Sem a 0376 a tela
>   usa o total de sempre.
> - **0377 (AP126)** feriados nacionais de 2030 a 2045 em `public.holidays`,
>   gerados por `nationalHolidays()`. A régua reprova quando faltarem menos de
>   3 anos de semente.
> - ⚠️ **0378 (AP133)** `_provider_serves_type` é o ESPELHO de
>   `TYPE_PROVIDER_ROLES` (régua compara). Gatilho
>   `appointments_provider_role_guard` vale só para a API (`security invoker`
>   + `current_user`); funções do banco passam. `swap_appointment_provider`
>   virou PORTA sobre `_swap_appointment_provider_raw` (a conta da troca mora
>   na crua).
> - Ensaio no treino 26/26 (transação desfeita); réguas 11/11 quebrando.
>   EV-311. **Não visto na tela.**
> - **Ficaram de fora, com motivo no backlog:** AP67 (o item subestimava: a
>   função é usada em mais de 130 regras), AP128 (como o desconto aparece na
>   DRE é decisão do dono), AP16 (depende do AP17), AP102 (Fase 1 da Rita),
>   AP111 (o próprio item pede decisão), AP135 (aguarda o dono).

> ## 🧹 0.411.0 — AP136 E AP137 (10/11/2026; Empresarial 0.99.2; sem migração)
>
> - **AP136** as telas que ainda faziam `count ?? 0`: sino (guarda o último
>   número e marca `semContagem`), Chat, prontuário (o atalho da apresentação
>   aparece quando não deu para conferir; o envio para assinatura NÃO
>   afrouxa), painel do Financeiro (cartão com traço), as duas telas da
>   assinatura digital e `contarOrtodontiaSemInstalacao` (devolve `null`; a
>   tolerância "sem a 0329 → zero" saiu).
> - ⚠️ **Rotina de e-mails da assinatura** (`rotina-horaria.ts`): fila que não
>   deu para contar não é fila vazia — registra em `erros` e segue para a
>   leitura da fila. `emailsNaFila` pode ser `null`.
> - **AP137** 19 campos (`<Input defaultValue>` de busca e de data) em 12
>   telas com `FilterForm` viraram `CampoDeBusca`. Régua
>   `campo-vindo-do-endereco.test.ts` varre toda tela com `FilterForm`. O
>   `<input>` nativo (Auditoria, pacotes de assinatura, Indica) não solta o
>   aviso e ficou como está.
> - A régua `contagem-nas-telas.test.ts` passou de 5 para 12 arquivos.
> - EV-310.

> ## 🧹 0.410.0 — LOTE DO BACKLOG SEM MIGRAÇÃO (10/11/2026; Empresarial 0.99.1)
>
> Pedido do dono: resolver o que não pede decisão dele nem migração. 16 itens.
> - **AP11** contagem que falha vira traço, não zero (`contagemDaTela`,
>   `somarContagens` em `contagem.ts`; régua `contagem-nas-telas.test.ts`, lista
>   fechada de 5 arquivos — tela nova que conte pendência entra nela).
> - **AP109** "Ver agenda" e 4 painéis pelo calendário brasileiro; a lista de
>   débitos da 4ª forma de `dates.test.ts` ficou VAZIA e a 1ª forma pega
>   `new Date(` partido em linhas.
> - ⚠️ **AP56** `recusaDoProfissional` (agenda/actions.ts): criar e editar
>   conferem a função do profissional (só quando profissional ou tipo mudam, na
>   edição). **O banco continua sem essa guarda** — pedido direto à API passa;
>   fechar exige migração (item novo no backlog).
> - **AP70** painel do PPR+: nova = `activated_at` e sem `transferred_from_id`
>   (a regra da 0319). **AP85** primeira opção nasce principal (as 2 antigas da
>   produção se acertam marcando a estrela). **AP106** padrão de fábrica.
> - **AP57** 59 de 87 textos "onde" da certificação corrigidos; 4 itens
>   parecem impossíveis para a função (itens novos no backlog).
> - **AP40** `npm run servidor:treino` (limpa a `.next-test` antes e depois;
>   recusa a produção). **AP83/AP88** 0331 e 0332 conferidas e registradas; a
>   régua do destrutivo entrou no `npm run verificar`.
> - **AP31/AP32** (Indica): a varredura escolhe só apuração FINAL; o
>   `test:indica` não depende mais das indicações gravadas no treino (246/246).
> - **AP38**, **AP72** (só o código; a tabela fica), **AP76**, **AP78**
>   (`CampoDeBusca`), **AP86** (`grid-cols-1` no `DialogContent`).
> - EV-309. Visto na tela (servidor local de teste): busca, "Ver agenda",
>   Início, Painel do PPR+. **Não visto:** o traço, a recusa do profissional.

> ## 🚚 0.409.0 / 0374 — A PROPOSTA DE PAGAMENTO MORA NA NEGOCIAÇÃO (AP130 + AP131, 10/11/2026)
>
> Continuação da 0.407.0 (CBE-00001). O "Salvar negociação" criava cobranças
> de verdade com a negociação aberta; elas contavam em 12 lugares (Recebíveis,
> inadimplentes, relatório, Fluxo de caixa, painéis, Recebíveis da rede, alerta
> diário, Fechamento, Metas). Decisões do dono: a proposta mora na negociação e
> a cobrança nasce no "Cliente aceitou" (AP131); "aprovado" é o contrato
> assinado, e o rótulo do Coordenador vira "Liberado para apresentar".
> - ⚠️ **`plan_negotiations.proposed_schedule`** guarda a proposta. Com a
>   negociação aberta, `save_payment_schedule` grava SÓ ela e sai (régua
>   `proposta-de-pagamento.test.ts`); ao recriar a função, levar o ramo.
> - ⚠️ **Gatilho `plan_negotiations_schedule_on_status`**: virou "aceita" →
>   `_materialize_negotiation_schedule` (soma ≠ valor final recusa o aceite,
>   `SCHEDULE_TOTAL_MISMATCH`); saiu de "aceita" para negociar → volta à
>   proposta (sem dinheiro). Vale para qualquer caminho do aceite.
> - ⚠️ **Quem mostra o parcelamento usa `parcelamentoDaNegociacao`**
>   (`src/lib/proposta-de-pagamento.ts`): cockpit e orçamento impresso. A
>   proposta é lida À PARTE (a tela abre igual sem a 0374).
> - Rótulos: `PLAN_STATUS_LABELS.approved`, `OPTION_REVIEW_LABELS.approved`,
>   `PLAN_STAGE_LABELS.aprovado_coordenador` (régua: não dizem "aprovad").
> - Acerto dos dados (DESTRUTIVO declarado): cobranças "em aberto" de negociação
>   não aceita e venda não fechada, sem dinheiro, viram a proposta e saem.
> - ✅ Ensaio 12/12 (`scripts/proposta-ensaio-0374.mjs`) e reprovando nas 4
>   quebras; régua provada quebrando (5); 0374 aplicada no treino (2×);
>   test:indica 246/246. ✅ **Produção: o dono rodou em 10/11/2026** (depois do
>   push f0b54688; conferência não informada, não conferida de fora). Não visto na
>   tela. Manual 6.2/6.5, EV-308.

> ## 🚚 0.408.0 — AVISOS DA ASSISTENTE VIRTUAL NO SINO (Rita 0A.6, 3005, 10/11/2026)
>
> Fase 0A.6 da Rita (estado completo em `docs/sdr/ESTADO.md`). O core só
> ganhou a categoria **Assistente virtual** nas Notificações
> (`src/lib/notifications.ts`, pelo LINK `/rita…`; ícone na lista); o resto é
> do schema `rita`: rotas de transferência, `rita._notify` (avisos "Rita: …"
> com trava contra repetir), `rita.actions` (registro que só cresce, por
> gatilho) e o portão sem pendentes.
> - ⚠️ **Aviso da Rita nasce por `rita._notify`** (interna; link obrigatório
>   `/rita…`, só pessoas ativas, nunca quem fez). Régua
>   `rita-escalonamento.test.ts`.
> - ⚠️ **A pausa automática agora avisa** o Gerente e o Admin; o aviso falhar
>   nunca desfaz a pausa.
> - ✅ `test:rita` 119/119 no treino (transação desfeita) e quebrando; 3005
>   aplicada no treino e na produção (o dono, 10/11/2026; conferido de fora: as tabelas técnicas `rita.actions` e `rita.notices` estão fora da auditoria, nenhuma tabela ficou sem auditoria, 0 avisos com link `/rita`). Não visto na tela (a
>   Rita está desligada; nenhum aviso existe). Achado **AP132** (urgência no
>   rol pela tela, treino). Manual "A barra de cima", EV-307.

> ## 🚚 0.407.0 / 0373 — VENDA SÓ CONTA DEPOIS DO CONTRATO ASSINADO (09/11/2026)
>
> Relato do dono (ERRO GRAVE, produção): CBE-00001 de Cambé com a negociação
> ABERTA (follow-up) tinha 8 cobranças, a 1ª "em atraso", o selo "Comprada
> pelo cliente" e a DRE de novembro com R$ 7.951,10 = 2 × R$ 3.975,55.
> Causas (confirmadas no código e reproduzidas no treino; NÃO lidas na produção
> — a permissão automática barrou a consulta):
> 1. a receita de competência nascia com a COBRANÇA (gatilho da 0187), e o
>    "Salvar negociação" grava as cobranças (J4b) — sem perguntar se a venda
>    fechou; 2. `save_payment_schedule` apaga e recria as cobranças, e a receita
>    das apagadas ficava aberta (razão imutável, sem FK) → cada novo salvar
>    somava a venda de novo; 3. o selo lia só a situação da negociação.
> - ⚠️ **Receita de cobrança só pela porta `post_installment_accrual`, que exige
>   `installment_sale_closed_on` não nulo.** Ao recriar, levar a trava (régua
>   `receita-so-com-venda-fechada.test.ts`, que também reprova outra função
>   lançando `installment_accrual` por fora). Fechar a venda (`closed_at`) lança
>   pelos gatilhos `*_post_accruals_*`, com a competência do fechamento.
> - ⚠️ **Cobrança apagada cancela a própria receita** (`payment_installments_cancel_accrual`).
> - ⚠️ **Ao recriar `sync_installment_accrual_status`, levar a trava da venda fechada.**
> - Tela: `src/lib/venda-fechada.ts` (`seloDaVenda`, `cobrancaEhSoProposta`).
>   A ficha do cliente não mostra cobranças de negociação aberta (aceita mostra:
>   a equipe emite a cobrança antes da assinatura).
> - Acerto dos dados na própria 0373: só STATUS (`cancelled`), nada apagado;
>   mês fechado fica de fora. Consultas só-leitura para medir antes:
>   `docs/Financeiro/0373-CONSULTAS.sql`.
> - ✅ Ensaio 13/13 (`scripts/receita-ensaio-0373.mjs`) e reprovando nas 4
>   quebras; réguas provadas quebrando; 0373 aplicada no treino (2×).
>   ✅ **0373 aplicada na produção** (o dono informou em 09/11/2026; não
>   conferido de fora — a consulta foi barrada e os gatilhos não respondem pela
>   API). Não visto na tela. Manual 6.5, EV-306.

> ## 🚚 0.406.0 / 0372 — FINANCEIRO: QUEM LANÇOU E QUEM DEU BAIXA (09/11/2026)
>
> Pedido do dono: "todo registro de baixa, lançamento de contas a pagar,
> recebimento etc. deve ficar registrado no próprio lançamento; deve ter como
> ver quem lançou". Levantamento: quase todo ato JÁ gravava autor e hora
> (faltava mostrar); três não gravavam no próprio registro (cancelar conta,
> ignorar linha do extrato, desfazer conciliação — este APAGAVA quem casou).
> Decisões do dono (recomendações): nome curto na lista, linha completa +
> Histórico no detalhe; sem autor = "pelo sistema" (rotina) ou "autor não
> registrado" (antigo), e os antigos preenchidos pela auditoria; Histórico
> para quem vê o Financeiro da unidade; Ortodontia e Empresarial depois.
> - ⚠️ **Ao recriar `cancel_payable`, `ignore_bank_transaction` ou
>   `unreconcile_bank_transaction`, levar a gravação de `cancelled_*`,
>   `ignored_*`, `undone_*`** (régua `financeiro-quem-fez.test.ts`).
> - ⚠️ **Texto de autoria = `src/lib/finance/quem-fez.ts`** (`textoDoAto`,
>   `origemAutomatica`). Origem nova de rotina no razão entra em
>   `ORIGENS_AUTOMATICAS`.
> - ⚠️ **Histórico de um lançamento = porta `finance_history(tipo, id)`**
>   (janela de `audit_changes`); o componente é
>   `financeiro/historico-do-lancamento.tsx`.
> - ⚠️ `bank_transactions` e `payables` agora têm várias ligações para
>   `profiles`: embed sempre com o nome da FK (régua `embed-ambiguo.test.ts`).
> - As colunas novas são lidas À PARTE: sem a 0372, as telas abrem como antes
>   (sem o nome de quem cancelou/ignorou/desfez; o Histórico avisa).
> - ✅ **0372 aplicada nos dois bancos** (produção pelo dono em 09/11/2026;
>   treino por `migrar:teste --ate 0372`). Ensaio em transação desfeita
>   **22/22** (`scripts/financeiro-ensaio-0372.mjs`: reaplicar, colunas,
>   retornos, sem login recusa, cancelar/ignorar/desfazer gravam quem e
>   quando como o Admin de teste, o histórico mostra, os antigos voltam pela
>   auditoria). Produção conferida de fora: sem login as 5 portas recusam
>   ("permission denied"; a de controle, "não encontrada") e as colunas novas
>   respondem. Telas abertas pelo servidor local de teste como o Admin de
>   teste (7 do Financeiro, sem erro; "lançada por …" em Contas a pagar).
>   **Não clicado:** o botão Histórico no navegador. Manual 2.3/2.4, EV-305.

> ## 🚚 0.405.0 / 0371 — FORNECEDORES: FICHA, ONDE VALE, TIPOS E HISTÓRICO (09/11/2026)
>
> Pedido do dono (4 pontos) e decisões "seguir recomendações": obrigatórios
> nome, CNPJ/CPF, tipo e abrangência; tipos editáveis pela Franqueadora; rede
> toda/só Franqueadora = Admin e Financeiro da Franqueadora, Gerente só as
> unidades dele; os existentes ficam como estavam (Franqueadora → "só
> Franqueadora"; unidade → "unidades escolhidas: ela"); histórico para quem vê
> o fornecedor. A RisLife duplicada (mesmo CNPJ na Franqueadora e em Cambé, na
> produção) virou UMA (decisão do dono, 09/11/2026): ficou a da Franqueadora,
> valendo em todas as unidades; a de Cambé, sem nenhum uso, foi apagada.
> - ⚠️ **Onde o fornecedor vale = `scope` + `supplier_clinics`**; `clinic_id`
>   passou a ser só "onde foi cadastrado". Tela nova que liste fornecedores
>   usa `fornecedoresDaUnidade` (`src/lib/fornecedores-db.ts`, sobre
>   `suppliers_for_clinic`); a régua `fornecedores.test.ts` reprova
>   `.from("suppliers")…eq("clinic_id"`.
> - ⚠️ **Gravar fornecedor só pela porta `save_supplier`** (a RLS de escrita
>   direta ficou só para Admin/Financeiro da Franqueadora). Campo novo na ficha
>   = mudar a porta e `supplierToPayload` juntos (régua compara os dois).
> - ⚠️ **Quem vê = `can_see_supplier`**: Admin, Financeiro da Franqueadora e
>   Comprador veem todos; Gerente, Franqueado, Coordenador e ASB, os que valem
>   na unidade deles. Histórico (`supplier_history`) segue a mesma regra.
> - Ensaio 34/34 em transação desfeita + quebras (5 e 4 reprovam):
>   `scripts/fornecedores-ensaio-0371.mjs`. Visto na tela pelo servidor local
>   de teste (Financeiro e Gerente de teste). Manual 2.3, EV-304.
> - Resíduo no treino (meu): razão social "Dental Teste Distribuidora Ltda" no
>   fornecedor de teste "Dental Teste Distribuidora" (salvo pela tela).
> - ✅ **0371 APLICADA na produção** (o dono, 09/11/2026; conferido de fora:
>   19 tipos; a RisLife da Franqueadora virou "só Franqueadora" e a de Cambé
>   ficou listada em Cambé; telefone só dígitos; sem login `save_supplier`,
>   `suppliers_for_clinic` e `supplier_history` recusam com "permission
>   denied") antes do push.

> ## 💼 EMPRESARIAL 0.99.0 / 1041 — PROPOSTA TRAVADA DEPOIS DA ASSINATURA, 1º PAGAMENTO NAS COBRANÇAS E A EMPRESA A UM CLIQUE (09/11/2026)
>
> Pedido do dono: assinado, a proposta não muda; um recurso para alterar; o
> pagamento do funil ligado ao financeiro da empresa; acesso à empresa pelo
> funil. Decisões: destrava o Admin e o gestor (`is_program_manager`), com
> motivo; com empresa criada, a reassinatura vai para o cadastro (botão do
> gestor); o consultor registra o 1º pagamento.
> - ⚠️ **A trava é do banco:** `guard_lead_proposal` (BEFORE) nas 7 tabelas da
>   proposta (`lead_qualification`, `lead_price_tiers`, `lead_benefits`,
>   `lead_perks`, `lead_clinics`, e `proposal_templates`/`contract_templates`
>   com lead) recusa `PROPOSAL_LOCKED` com `contract_signed_at`. Tabela nova
>   da proposta entra na lista. Apagar o lead (cascata) passa.
> - ⚠️ **`contract_signed_at` só volta a nulo pela porta
>   `reopen_lead_proposal`** (gatilho `commercial_leads_guard_signatures`;
>   registro em `lead_proposal_reopenings`). Reassinado com empresa: o app
>   leva tudo (`atualizarEmpresaComProposta`, irmã de
>   `copiarPropostaParaEmpresa` — mudou uma, olhe a outra) e marca
>   `mark_reopening_applied`.
> - ⚠️ **`settle_billing` virou PORTA sobre `_settle_billing_raw`** — a
>   conta da baixa mora na crua. `post_lead_implantation` cria a cobrança de
>   Implantação JÁ PAGA (`origin_lead_id`, uma viva por lead) e roda na
>   criação da empresa ou na hora, se ela existe. Lançado, o funil não muda
>   o pagamento (`IMPLANTATION_IN_FINANCE`). A implantação segue fora do
>   razão (1040).
> - O selo virou "1º pagamento (implantação)" com data, valor e forma; o
>   antigo sem valor pede "Informar o valor". Atalhos da empresa no alto da
>   ficha; "Ver empresa" no cartão também em Implantação.
> - Ensaio no treino 21/21 em transação desfeita; réguas
>   `alteracao-da-proposta.test.ts` provadas quebrando. Visto na tela no
>   treino só lendo (nada gravado). **Não visto:** destravar, reassinar e
>   levar para a empresa pela tela; registrar pagamento pela tela.
>   Manual do Empresarial 7.1, 7.2 e Envio e selos.
> - ✅ **1041 aplicada na produção** (o dono, 09/11/2026; conferido de fora:
>   sem login as 4 portas recusam com "permission denied" (uma função
>   inexistente, de controle, responde "não encontrada") e as reaberturas não
>   entregam nada; colunas novas respondem; 0 leads assinados, 0 com
>   pagamento, 0 reaberturas). O código foi ao ar pelo push da sessão do core.
>
> (0.98.1, sem migração: link "Gerar CPF de teste" nos CPFs do Empresarial,
> só no treino.)

> ## 💼 EMPRESARIAL 0.98.0 / 1040 — O EMPRESARIAL NO RAZÃO DA FRANQUEADORA (AP69, etapa 2; 09/11/2026)
>
> Decisões do dono no AP69: a mensalidade paga entra INTEIRA como receita da
> Franqueadora (1.2.02); a parte da RisLife como custo comercial (conta nova
> **2.5.02**); a implantação (100% RisLife) fica fora; o split será feito pelo
> ASAAS (sessão própria).
> - ⚠️ **Gatilho `empresarial.billing_ledger`** em `adhesion_billing`: entra na
>   BAIXA (PAID), competência = mês de referência (fechado → mês aberto);
>   estorno/cancelamento/exclusão cancelam; pagar de novo reativa (upsert por
>   `source_type`/`source_id`, e a conta a pagar por `empresarial_billing_id`).
> - ⚠️ **A integração do ASAAS liga `adhesion_billing.split_at_source`**
>   quando o split foi retido: o custo nasce quitado (`emp_rislife`). Sem a
>   marca, o custo é conta a pagar à RisLife (dia 10 do mês seguinte). Marcar
>   depois da baixa refaz sozinho.
> - Estorno e exclusão em mês fechado → PERIOD_CLOSED com mensagem própria
>   nas duas telas. Ensaio 16/16 + quebras (1 e 3 reprovam):
>   `scripts/ap69-ensaio-1040.mjs`. Produção: 0 cobranças. No treino a
>   mensalidade já paga ganhou receita e conta a pagar. **Não visto na tela.**
>   Manual do Empresarial §12 + manual 2.3, EV-303.
> - ✅ **1040 APLICADA na produção** (o dono rodou em 09/11/2026; conferido de
>   fora: sem login `_billing_ledger_post` recusa com "permission denied"; a
>   conta 2.5.02, a marca `split_at_source` e `payables.empresarial_billing_id`
>   existem) antes do push. **AP69 resolvido.**

> ## 🤖 0.403.1 — A AVALIAÇÃO COMO DADO (09/11/2026, migrações 0369 e 3004; Rita 0.5.0 — Fase 0A.5)
>
> - **0369 (core):** `procedures.rita_role` / `rita_can_offer` / `patient_name`
>   (**só o Admin** — `procedures_rita_guard`, `RITA_FIELDS_ADMIN_ONLY`); as 4
>   consultas marcadas pelo **nome exato** (decisão 38; falha alto se não casar);
>   `clinic_procedure_availability` (Gerente: o que a unidade NÃO faz; sem linha
>   = faz); `clinic_agenda_settings.evaluation_minutes` (cascata; rede 60);
>   `patient_texts` (Gerente propõe → rascunho; só o Admin aprova; mudar o
>   texto volta a rascunho e conta versão; 4 políticas da decisão 42 aprovadas).
> - **3004 (rita):** `rita.evaluation_fee_campaigns` (`propose_fee_campaign`,
>   `set_fee_campaign_status` só Admin), `rita.catalog` (rol ∩ oferta da
>   unidade; **preço só de avaliação/consulta**), `rita.evaluation_fee` (preço
>   da unidade > rede, duração, campanha ativa, gratuidade por origem); o portão
>   confere a avaliação e "o que inclui" — **só falta "transferências" (0A.6)**.
> - ⚠️ **Ao recriar `rita._gaps`/`_recheck_trg`, levar os blocos da 3004.**
> - Tela: Procedimentos → etiqueta e quadro **Assistente virtual** (só o Admin
>   muda). Oferta por unidade, duração, textos e campanhas: banco pronto; a
>   edição pela tela vem na **0A.7** ("O que a Rita sabe").
> - Provas: `test:rita` 93/93 e quebrando (2+1+2); régua
>   `rita-procedimento.test.ts`; visto na tela (Admin e Planner de teste).
> - ✅ **0369 e 3004 APLICADAS na produção pelo dono em 09/11/2026**; conferido
>   de fora: as 4 consultas marcadas (2 no rol, 2 urgências fora), 4 políticas
>   aprovadas na rede, 60 minutos de avaliação na rede, 0 restrições de oferta.

> ## 💰 0.404.0 / 0370 — PPR+ NO RAZÃO E TAXAS NAS MENSALIDADES (AP69, etapa 1; 09/11/2026)
>
> Decisões do dono no AP69 (linha do tempo do item): PPR+ na **1.2.01** da
> unidade como a Ortodontia; **taxas percentuais da rede sobre TODA receita**
> da unidade, inclusive PPR+ e Ortodontia; o Empresarial na Franqueadora fica
> para a etapa 2 (1040), e o split da RisLife para a sessão do ASAAS.
> - ⚠️ **A conta das taxas mora em `_apply_fee_split`** (0370): baixa de
>   parcela, mensalidade da Ortodontia e do PPR+. Mudou a regra das taxas,
>   muda lá. `split_charges` tem origem (`source_type`/`source_id`); a
>   mensalidade desfeita estorna e a paga de novo reativa (upsert).
> - ⚠️ **O guarda do mês fechado (`fiscal_period_guard`) deixa passar a
>   troca aberto↔quitado** sem mudança de valor/conta/sentido/competência/
>   centro de custo. Ao recriar o guarda, levar isso junto.
> - Ensaio 24/24 (transação desfeita) + quebras (5 e 3 reprovam):
>   `scripts/ap69-ensaio-0370.mjs`. Produção: 0 cobranças de PPR+, Ortodontia
>   e Empresarial — nada para trás. **Não visto na tela.** Manual 2.3, EV-301.
> - ✅ **0370 APLICADA na produção** (o dono rodou em 09/11/2026; conferido de
>   fora: sem login `_apply_fee_split` recusa com "permission denied"; as
>   colunas novas de `split_charges` respondem; 0 taxas sem origem) antes do push.
> - Achado registrado: AP128 (baixa da Ortodontia com desconto de
>   pontualidade em mês fechado continua barrada).

> ## 🗓️ 0.403.0 — HORÁRIO POR DIA, FERIADOS E DADOS PÚBLICOS DA UNIDADE (09/11/2026, migrações 0368 e 3003; Rita 0.4.0 — Fase 0A.4)
>
> - **0368 (core):** `clinic_public_info` e `clinic_service_areas` (Admin ou
>   Gerente da unidade), `clinic_weekday_hours` em cascata (rede = `clinic_id`
>   nulo, só o Admin grava; semente pela mesma conta de `resolveAgendaSettings`)
>   e `holidays` (48 nacionais 2026–2029 de `nationalHolidays`; estadual e
>   municipal pelo Gerente do estado/cidade — `can_manage_holiday`). Todos leem.
> - ⚠️ **DA8: a agenda da equipe NÃO lê `clinic_weekday_hours`** (Fase 1). Quem
>   lê: a Rita e as telas novas. A decisão do feriado continua a de sempre
>   (`decideHoliday` → `clinic_holiday_decisions`).
> - **3003 (rita):** o portão confere o link do mapa e o horário por dia de
>   verdade (saíram dos pendentes); `rita.weekday_hours`, `rita.unit_day`
>   (**feriado sem decisão = fechado para a Rita**, decisão 9); a pausa vigia
>   as tabelas novas (horário da REDE confere todas as unidades ligadas).
> - Telas: Configurar agenda → **Horário por dia da semana** e **Feriados da
>   unidade** (Gerente; na Franqueadora, o horário padrão da rede só o Admin
>   muda); Administração → Clínicas → **Dados públicos**. Manual 6.6; EV-300.
> - Provas: `test:rita` 66/66 (RLS valendo) e quebrando (2+2); régua
>   `unidade-publica.test.ts`; visto na tela pelo servidor local de teste
>   (Gerente e Admin de teste, nada salvo; 390 px ok).
> - Achados: **AP126** (nacionais só até 2029) e **AP127** (decisão do dono:
>   "Vai atender" abre a agenda num dia fechado).
> - ✅ **0368 e 3003 APLICADAS na produção pelo dono em 09/11/2026**, antes do
>   push; conferido de fora: 48 nacionais, 7 dias da rede, 14 de unidades (2
>   com agenda própria), 0 dados públicos; sem login, os feriados não aparecem.


> ## 🔒 0.401.1 — DOCUMENTO JÁ ASSINADO POR TODOS NÃO SAI DE NOVO SEM MOTIVO (04/11/2026, sem migração)
>
> **Pedido do dono** depois de testar no treino: o ASS-000063 (contrato de
> prestação) estava concluído e o ASS-000064, do mesmo contrato para o mesmo
> paciente, foi enviado e assinado de novo — o aviso amarelo tinha "Enviar mesmo
> assim" como botão principal, um clique.
>
> - `duplicidade.ts`: `recusaDoNovoEnvio` + `podeLiberarNovoEnvio` (Admin ou
>   Gerente da unidade EMISSORA) + `MOTIVO_MINIMO` (10). `PacoteAssinado` leva
>   quem assinou. O motivo vai para `signature_events` (`new_send_reason`), na
>   história do pacote novo.
> - ⚠️ **`confirmouJaAssinado` SAIU** de `send.ts`/`send-empresa.ts`: o novo
>   envio é `motivoDoNovoEnvio`, conferido NO SERVIDOR. A janela só mostra "É um
>   documento novo" a quem pode liberar.
> - Régua: 6 testes novos em `assinaturas-sem-duplicidade.test.ts`, provados
>   quebrando 3 vezes. EV-299; manual 13d.4.
> - **Não visto na tela** (o painel do navegador recusou o servidor local).
>   ASS-000063 e 064 ficam como estão no treino (assinado não se cancela).

> ## 📋 0.400.1 — RELATO QUE DÁ ERRO NÃO APAGA O TEXTO (04/11/2026, sem migração)
>
> Relato de RIS-000003 (André, Financeiro da Franqueadora, produção): escreveu
> muito, recebeu "tente de novo em instantes" e perdeu tudo. **Duas causas:**
> 1. **O banco recusava (42501).** As unidades do escopo entram no seletor sem
>    função (OC-00120); a regra de inclusão de `system_reports` (0304) só aceita
>    clínica com função ou a da ficha. Provado no treino em transação desfeita
>    (unidade recusa, Franqueadora grava). `registrarProblema` agora troca a
>    unidade ativa SEM função pela da ficha (`my_report_clinic`). Na produção o
>    André tem 0 relatos.
> 2. **O React 19 limpa `<form action>` ao fim do envio, também no erro.** Os
>    formulários do relato e os três da conversa passaram a `onSubmit` e limpam
>    só no sucesso.
> - ⚠️ **Formulário onde a pessoa escreve muito: `onSubmit`, nunca
>   `action={fn}`.** Régua `relato-nao-perde-o-texto.test.ts` (provada quebrando
>   as duas correções). Outros formulários do sistema com `action=` não foram
>   varridos.
> - Manual 9.4, EV-296. **Não visto na tela.** O texto do André não volta
>   (nunca chegou ao banco). Resíduo: o código OC-00165 do treino foi consumido
>   pelo ensaio (a sequência não volta no rollback).
>
> ## 📋 0.402.0 / 0367 — RELATO → BACKLOG, FASE BK4 (04/11/2026)
>
> **Enviar para o backlog** no relato e na barra do lote dos Problemas (só
> Admin Master): item novo preenchido por `sugestaoDoRelato` (sem o nome de quem
> relatou) ou ligar a item existente; o relato Aberto passa a Em análise
> (B-D4). `src/app/(app)/problemas/enviar-ao-backlog.ts` (+ janela). O relato
> mostra "No backlog: AP…"; o item, os relatos ligados e o aviso de responder
> quando fechado. Manual 15.2, EV-298.
> - ⚠️ **0367 tirou a chave estrangeira** de `backlog_item_reports` para
>   `system_reports`: a produção mostra relatos do TREINO (outro banco). A
>   ligação guarda `ambiente`, `report_id`, `report_code`, `report_title`;
>   grava só `backlog_link_report` (idempotente, evento "relato").
> - ⚠️ O link para um relato do treino vai ao ENDEREÇO do treino
>   (`carregarEnderecos`): o mesmo OC pode existir nos dois bancos.
> - Ensaio 13/13 em transação desfeita + quebrando a guarda (3 reprovam).
>   Visto na tela no treino: OC-00168 → AP127 (resíduo de ensaio: AP127
>   resolvido; OC-00168 encerrado como "Não é defeito"). **Não visto:** o
>   envio de vários relatos pela barra do lote (mesma janela).
> - ✅ **0367 APLICADA na produção** (o dono rodou em 04/11/2026; conferência
>   3·false·true·true; de fora: sem login `backlog_link_report` recusa com
>   "permission denied"; as colunas novas respondem; item inexistente para em
>   ITEM_NOT_FOUND antes de gravar) antes do push.
>
> ## 📋 0.401.0 — BACKLOG: ESCOLHER E PEDIR, FASE BK3 (04/11/2026, sem migração)
>
> Caixa de escolha por linha (a escolha é por código e sobrevive aos filtros) e
> a barra do rodapé (`barra-do-lote.tsx`): **Preparar pedido para resolver**
> (`montarPedido` em `src/lib/backlog.ts` — os itens inteiros, na ordem da
> tela, com as regras: plano antes, `npm run backlog -- andamento/resolver`)
> numa caixa editável; ao **Copiar**, os abertos e os aguardando você passam a
> Em andamento (`mudarEmLote`, com nota). Prioridade/Categoria + **Aplicar**
> em lote. Resolver e descartar ficam item a item. Manual 13e, EV-297.
> - ⚠️ **A área de transferência pode ficar PARADA** (no navegador embutido o
>   botão ficava "Gravando…" para sempre): `copiarTexto` dá 2 s e cai para
>   selecionar-e-copiar; se nada copiar, nada é marcado.
> - ⚠️ A mudança em lote pede **Aplicar** de propósito: aplicar ao escolher na
>   lista deixava passar clique sem querer.
> - Visto na tela no treino (Admin de teste). O ensaio no AP120 foi desfeito.
> - Próximo: **BK4** (relato → backlog).
>
> ## 📋 0.400.0 — A TELA DO BACKLOG, FASE BK2 (04/11/2026, sem migração)
>
> **Administração → Backlog** (`src/app/(app)/admin/backlog/`), só o Admin
> Master. Regras puras em `src/lib/backlog.ts` (contagem, filtro, ordem,
> rótulos — `backlog.test.ts`); leituras em `dados.ts` (falha vira aviso, nunca
> lista vazia); gravações em `actions.ts` pelas funções da 0366. Detalhe em
> `[codigo]` com o texto desenhado pelo leitor do manual (`Blocos`, agora
> exportado de `manual-reader.tsx`), Classificar, nota e linha do tempo.
> Janela de categorias (criar, renomear, ordenar, desativar) e Novo item
> (origem "dono"). Item no menu Administração. Manual **13e**, EV-295.
> - ⚠️ **A situação só vai ao banco quando MUDA** (`editar.tsx`): reenviar
>   "descartado" exigiria o motivo a cada mudança de prioridade.
> - Visto na tela no treino (servidor local como treino, Admin de teste):
>   números, abas, filtros, detalhe, gravação no AP126, categorias, celular;
>   a Recepção de teste é mandada embora (307). Console sem erro.
> - Próximo: **BK3** (escolher itens e "Preparar pedido para resolver") e
>   **BK4** (relato → backlog).
>
> ## 📋 0.399.0 / 0366 — O BACKLOG NO BANCO, FASE BK1 (04/11/2026)
>
> Pedido do dono: tela só dele com a lista viva do backlog. Plano e decisões
> B-D1–B-D5 em `docs/backlog/TELA-BACKLOG-PLANO.md`. A BK1 é o alicerce, sem
> tela: **0366** (`backlog_categories` editável, `backlog_items`,
> `backlog_item_reports` para a BK4, `backlog_item_events` que só cresce;
> leitura só do Admin Master; escrita só pelas funções `backlog_*`, que
> aceitam o Admin Master logado OU a chave de serviço — nunca o anônimo, e a
> guarda não depende de "não há usuário"). Importação só pela chave
> (`backlog_import_item`, não duplica pelo código).
> - ⚠️ **As sessões registram pelo comando `npm run backlog`** (novo, mudar,
>   andamento, resolver, descartar, listar, ver, categorias), que grava na
>   PRODUÇÃO (`--treino` no treino). O `docs/BACKLOG.md` vira histórico.
> - **Importação** (`scripts/backlog-do-arquivo.mjs`, régua
>   `backlog-do-arquivo.test.ts`, provada quebrando): 125 itens — AP1–AP111 +
>   14 sem código (AP112–AP125: AP24b, adiados antigos, tarefas do dono,
>   grupos, OC-00133). 52 abertos (9 aguardando o dono), 73 resolvidos.
>   Achados: o índice tinha **esquecido 5 abertos** (AP69, AP70, AP71, AP74,
>   AP75) e dava **3 resolvidos como abertos** (AP87 pela 1039; AP100 e AP101
>   pela 2010) — corrigidos na importação.
> - Ensaio no treino em transação desfeita **34/34** e quebrando a guarda (2
>   reprovam): `scripts/backlog-ensaio-0366.mjs`. Importação no treino 125/125;
>   rodar de novo não duplica. Resíduo no treino: **AP126** "Ensaio do comando
>   (pode ignorar)", resolvido.
> - ✅ **0366 APLICADA na produção** (o dono rodou em 04/11/2026; conferido de
>   fora: as 8 categorias; sem login a tabela não entrega nada e abrir item
>   recusa com "permission denied") e **importação feita na produção: 125
>   itens** (52 abertos, 73 resolvidos), antes do push.
> - ⚠️ **Duas migrações 0365** no repositório (Rita e Metas, sessões
>   diferentes, 04/11/2026). Não quebram nada (nomes distintos), mas a próxima
>   sessão confere o número livre olhando a pasta.
>
> ## 🎯 0.398.0 / 0365 — METAS: ORTODONTIA, PPR+ E A RECEITA BRUTA (04/11/2026)
>
> Plano §9f do `docs/metas/METAS-PLANO.md` (P1–P6, N1–N3 com os ajustes do
> dono) = a etapa **ORTO3** do plano da Ortodontia. 13 indicadores. ⚠️ **A
> receita bruta tem 4 linhas que não se repetem** (procedimentos particular,
> procedimentos Empresarial, ortodontia = parte de orto dos recebimentos +
> mensalidades, PPR+) + a linha à parte do Empresarial — peças
> `_goal_receipts_split` / `_goal_ortho_paid` / `_goal_ppr_paid`, usadas pelos
> indicadores E pela composição da ficha (`goal_revenue_breakdown`, D3).
> ⚠️ **Empresarial é o vínculo NA DATA** (`_goal_empresarial_on`, lendo
> `empresarial.membership_history` — só leitura do schema do Empresarial).
> ⚠️ **A ortodontia nos procedimentos é a especialidade "Ortodontia"**
> (`_goal_ortho_specialty` ↔ `ESPECIALIDADE_DA_ORTODONTIA`, régua no teste);
> a tela de Especialidades avisa ao renomear/excluir. Feito num worktree
> separado (havia trabalho sem commit de outra sessão na pasta principal).
> ⚠️ **Duas migrações 0365**: esta e a da Rita
> (`0365_auditoria_reconhece_a_assistente.sql`). As duas já estavam na produção
> quando a colisão apareceu — nenhuma foi renumerada (o treino registra pelo nome
> do arquivo). Versão: Rita 0.397.0, esta 0.398.0.
> ✅ **0365 (metas) APLICADA na produção em 04/11/2026** (o dono; conferido de
> fora: sem login as funções novas recusam; os indicadores novos medem e o
> desconhecido segue recusado).

> ## ✍️ 0.397.1 — O AVISO DE DOCUMENTO REPETIDO DIZ QUANDO O CLIENTE JÁ ASSINOU (04/11/2026, sem migração)
>
> **Pedido do dono, depois do primeiro TCLE real na produção:** ele assinou como
> paciente, tentou mandar de novo o mesmo documento e o aviso dizia "ainda não
> foi assinado", com "Cancelar o anterior e enviar este" em destaque — o
> cliente assinaria duas vezes. Vale para todos os documentos, inclusive o
> Empresarial.
>
> - `duplicidade.ts`: o pacote aberto leva os signatários
>   (`situacaoDasAssinaturas`, `clienteJaAssinou`; lado do cliente = grupo 1).
>   `mensagemDoConflito` diz quem assinou e quem falta.
> - `aviso-de-duplicidade.tsx`: com o cliente já assinado, aviso azul —
>   "Assinar agora" (quando falta quem envia), "Abrir o pacote" e "Cancelar
>   mesmo assim", que só cancela na segunda confirmação.
>
> **Conferido:** régua (6 testes novos, provada quebrando); visto na tela pelo
> servidor local (ASS-000062 no treino). **Não visto:** a janela da empresa.
>
> **Resíduo no treino (meu):** ASS-000062 (TCLE, cancelado com o motivo da
> substituição depois da assinatura simulada do paciente).
>
> ## 🤖 0.397.0 — RITA, FASE 0A.1: A IDENTIDADE E A AUDITORIA (04/11/2026, migrações 0365 e 3000; Rita 0.1.0)
>
> Primeira entrega da Fase 0A da Rita (`docs/sdr/PLANO-FASE-0A.md`, DA1–DA3;
> estado próprio em `docs/sdr/ESTADO.md`). A Rita ainda não fala com ninguém.
>
> - **0365 (core):** `profiles.kind` (`person`/`agent`, uma assistente por
>   banco; só a chave de serviço muda — `profiles_kind_guard`,
>   `PROFILE_KIND_LOCKED`); `audit_changes.actor` aceita `assistente`;
>   **`audit_capture` lê `rita.actor` só sem pessoa logada e só se o id for o
>   perfil `agent`** (senão, `servico`/`sistema` como antes; nunca derruba a
>   operação); `audit_attach_all`/`audit_missing_tables` olham o schema `rita`.
> - **3000 (rita):** schema `rita` (só a chave de serviço), `rita.agent_id()` e
>   `rita.begin_as_agent()` — toda função `rita.*` que gravar chama esta
>   primeiro, e a trilha sai "Rita (assistente virtual)".
> - ⚠️ **Ao recriar `audit_capture`, levar o bloco da 0365** (régua
>   `rita-identidade.test.ts`, provada quebrando 3 vezes).
> - **O usuário técnico** nasce por `scripts/rita-criar-identidade.mjs` (sem
>   senha, login bloqueado, 0 funções), em CADA banco — não pelo espelho (ele
>   só copia Risartanos). Treino: criado (04/11/2026).
> - Tela: Auditoria traduz o autor; Risartanos (logins sem cadastro) e a
>   contagem do Chat escondem a assistente. Manual 13c; `check-migrations` e a
>   régua da auditoria enxergam o schema `rita`.
> - **Provado no treino** em transação desfeita, 12/12 (sem declarar → servico;
>   com `begin_as_agent` → assistente; id de pessoa e lixo ignorados; logado
>   nunca vira Rita; fechado a anon/authenticated; tipo travado; uma só;
>   sem a Rita → `RITA_AGENT_MISSING`). Sem a conferência do tipo, a 3 reprova.
> - ✅ **APLICADA na produção pelo dono em 04/11/2026:** 0365 (conferência
>   1·1·true·true·0) → 3000 (1·2·0) → o roteiro; conferido de fora: a Rita
>   existe lá. ⚠️ Outra 0365 (metas, 0.398.0) tem o mesmo número: independentes.

> ## 🏢 EMPRESARIAL 0.96.0 — A PLANILHA DE TITULARES RESPEITA O CONTRATO E ENTRA INTEIRA OU NÃO ENTRA (04/11/2026, sem migração; AP97, item 6 do plano da Rita)
>
> Item 6 de `docs/sdr/PLANO-CORRECOES-SECAO-2.md` (aprovado pelo dono em
> 03/11/2026, com a opção recomendada: **recusar a importação inteira**, não
> importar até a vaga). Projeto Empresarial, só código.
>
> **A conta de vagas mora em UM lugar: `src/lib/empresarial/vagas.ts`.**
> `vagasParaTitulares(db, companyId, quantosNovos)` lê o limite do contrato
> (`limite_de_titulares` = contratado + termos de inclusão aceitos, somado
> pelo banco), o máximo combinado na proposta (teto separado; só vale para
> titulares quando foi combinado para eles) e, só quando um dos dois existe,
> conta os **titulares ativos** (`employees`, `status = ACTIVE`). **Só
> titulares ocupam vaga** — dependentes não entram nesta conta (têm o teto
> deles, 1021, que `addDependent` confere). A parte pura é
> `conferirVagasParaTitulares(limite, teto, ativos, quantosNovos)`.
> `createEmployee` pergunta por 1; `importEmployees` pergunta pelos **CPFs
> novos** da planilha (quem já está na empresa não ocupa vaga de novo). AP11
> mantido: qualquer leitura que falhe é recusa com "nada foi alterado", nunca
> "sem trava" nem "zero ativos".
>
> **A importação é TUDO OU NADA** (`src/lib/empresarial/importacao.ts`,
> `conferirPlanilha`, pura). A ordem na action: lê quem já está na empresa
> (em lotes, `lerPorLotes`) → confere cada linha → confere as vagas para os
> novos → só então grava. Linha inválida = CPF incompleto, sem nome, **sem
> telefone** (ou incompleto), CPF repetido na planilha, dependente com CPF do
> titular que não está na planilha nem na empresa, CPF do dependente
> incompleto, parentesco desconhecido, dependente repetido. Qualquer uma
> recusa a planilha inteira e devolve `linhasComErro` (aba, linha, motivo —
> **sem dado pessoal**); a janela "Importar titulares" mostra a lista até a
> próxima planilha ser escolhida. A tela passou a mandar a **linha da
> planilha** com cada registro (a 1 é o cabeçalho) e a deixar de descartar em
> silêncio linhas incompletas (só a linha em branco é descartada). Telefone
> vazio deixou de virar `""` gravado. Sucesso diz também quantos "já
> estava(m) cadastrado(s)".
>
> **Limite declarado:** titulares e dependentes continuam sendo DUAS
> gravações (sem migração, por decisão do plano). A conferência inteira
> acontece antes da primeira; se a segunda falhar por erro do banco, a
> resposta diz exatamente isso ("os N titulares foram gravados, mas os
> dependentes não — importe de novo só a aba Dependentes") em vez de
> "importado com sucesso". Uma função do banco que gravasse os dois numa
> transação fecharia esse resto; anotado no BACKLOG (AP111, junto com o teto
> de dependentes que a importação em lote ainda não confere).
>
> **Provado:** `vagas-para-titulares.test.ts` (16) e
> `importacao-de-titulares.test.ts` (18): limite 5, 4 ativos e 2 novos →
> recusa com a frase do plano; 1 novo cabe; limite nulo é sem trava; o máximo
> da proposta trava sozinho e ignora o alvo "só dependentes"; o banco falso
> prova que a conta lê `companies` e `employees` com `status = ACTIVE` e
> nunca a tabela de dependentes; falha ao ler limite, teto ou contagem →
> recusa; telefone vazio → `erros` = 1 (`Titulares, linha 3: sem telefone`);
> os outros motivos; nenhum CPF nem nome nos erros; dependente de titular já
> na empresa passa; réguas que leem a action: os dois caminhos chamam
> `vagasParaTitulares`, a conferência vem antes de qualquer `upsert`, e a
> forma antiga `: ""` do telefone não volta. **Provado quebrando:** com
> `vagas < novos` trocado por `vagas < 0` e a conferência do telefone
> desligada, 9 dos 34 caem (saída em `prova-ap97-quebrando.txt`, pasta de
> notas da sessão); restaurado, 34/34.
>
> **Não visto na tela** (sem servidor local nesta sessão): a janela com a
> lista de erros e a frase de recusa das vagas — provados por teste. Nada a
> rodar na produção: sem migração; o código sobe com o push.
>
> **Manual do Empresarial** §9 (planilha: obrigatórios, tudo ou nada, vagas),
> §11 (a mesma conta na planilha; só titulares ocupam vaga), §17 (3 mensagens
> novas); `.docx` regerado; `ROTEIRO-TESTE.md` passo 15. `changelog.ts` não
> tocado (o Empresarial tem o manual próprio; `APP_VERSION` não mudou).

> ## 🔒 0.396.0 — AGENDA SEM FURO E COMISSÕES FORA DO CATÁLOGO (04/11/2026, migrações 0362 e 0364, AP103 + AP104 + item 7 do plano da Rita)
>
> Itens 5a, 5b e 7 de `docs/sdr/PLANO-CORRECOES-SECAO-2.md` (aprovado pelo
> dono em 03/11/2026), exatamente como escritos.
>
> **5a — AP104 PROVADO (e maior do que a suspeita).** A conta dos próximos
> horários saiu de `getNextAvailableSlots` para o módulo puro
> `src/lib/horarios-livres.ts` (a action só lê o banco e chama
> `horariosLivres`). O teste `horarios-livres.test.ts` roda com o relógio da
> máquina em **UTC** (como a Vercel) e, contra o código antigo, reprovou 6 de
> 8: a janela nascia em `new Date(ano, mês, dia)` (meia-noite da máquina) e o
> dia da semana vinha de `day.getDay()` — em UTC a lista oferecia **domingo
> 08:00** numa unidade fechada no fim de semana e **pulava a sexta**, em
> QUALQUER hora do dia (não só à noite). Correção: `janelaDosHorarios`
> (dia civil brasileiro, `startOfDayInBrazil`/`addDaysIso`) e `weekdayOf`.
> A régua `dates.test.ts` ganhou a 4ª forma, `new Date(x.getFullYear(), …)`
> em código de servidor, com a lista de **débitos conhecidos** (AP109).
>
> **5b — AP103 (0362).** `check_appointment_conflict` recriada: no início,
> `pg_advisory_xact_lock` por **cliente → profissional → sala** (ordem fixa,
> sem espera em círculo); conflito de **SALA** no gatilho
> (`ROOM_TIME_CONFLICT`, mesma exceção de urgência/emergência); o atalho do
> UPDATE também compara `room_id`. Fechamento, feriado, horário, almoço e
> plano anual seguem na action, de propósito. A tela traduz a mensagem nova
> (criar e alterar agendamento).
>
> **7 — comissões em tabela irmã (0364, DESTRUTIVO declarado).**
> `procedure_commissions (procedure_id pk, commission_percent,
> commission_fixed_cents)`: leem Admin, Planner e Financeiro da Franqueadora;
> grava só o Admin. A migração **move** todos os valores ANTES de derrubar as
> duas colunas de `procedures`; procedimento novo ganha a linha zerada por
> gatilho; `payout_rate_for` e `payout_rate_by_level` leem a irmã (left join,
> mesma conta). App: catálogo (`/procedimentos`) lê por embed; cadastro,
> edição, importação, comissão em massa e aprovação de sugestão gravam na
> irmã (`separarComissao`/`gravarComissao`); Planejamento e Prontuário
> deixaram de pedir as colunas; `Procedure.commission*` virou opcional.
> `procedure_changes` continua o histórico. Nome na auditoria:
> "Comissão do procedimento".
>
> **Conferido (tudo em transação desfeita no treino):** 0362 — 14/14 contra o
> gatilho antigo (duas conexões: B gravou NA HORA com A aberta) e 15/15 com o
> novo (B ficou esperando no advisory lock, `pg_locks` mostra o lock não
> concedido, e só terminou depois de A; sequencial: PROVIDER/ROOM/CLIENT,
> urgência passa, cancelado não bloqueia, mover de sala/horário confere).
> 0364 — 18/18 (migração 2× sem erro; estado anterior simulado: 3 valores
> conhecidos movidos exatamente e lidos por `payout_rate_for`; sem login e
> recepção leem NADA da irmã; recepção pedindo `commission_percent` em
> `procedures` recebe "coluna não existe"; Planner e Financeiro leem; Admin
> grava; gatilho da auditoria preso). `check-migrations`, `check:destrutivo`
> (2 declarados), `check:alcance` (a irmã fora do alcance), `test:indica`
> (244 OK; as 2 falhas são as do AP32, anteriores), régua `dates.test.ts`
> provada quebrando (6/8 reprovam contra o código antigo).
>
> ⚠️ **A prova concorrente "a segunda recebe PROVIDER_TIME_CONFLICT" NÃO foi
> feita com commit** (deixaria agendamento, avisos e trilha no treino): o
> mecanismo foi provado em duas metades — B espera A terminar (lock) e, com a
> linha de A visível, B recebe o erro (sequencial). A função é VOLATILE: cada
> consulta dentro dela vê a foto mais recente do banco (mesmo padrão da 0361).
>
> ⚠️ **PUBLICAR SÓ DEPOIS DE APLICAR A 0364 NA PRODUÇÃO** (como a 0332): o
> app passa a ler `procedure_commissions`; sem ela o catálogo abre sem
> comissão e cadastrar/editar procedimento responde "a comissão NÃO foi
> gravada". A 0362 não muda assinatura (só o gatilho).
>
> **Telas:** `check:telas` restrito às quatro telas da entrega (a mesma porta
> de login e as mesmas regras do instrumento), pelo servidor local de teste
> contra o treino: Procedimentos, Planejamento, Prontuário e Agenda abrem
> como Admin Master e Planner (12/12; o catálogo mostra a coluna de comissão
> lida da irmã) e a Recepção é barrada do catálogo e do planejamento, como
> manda a regra. **A varredura completa (158 telas × 8 perfis) NÃO rodou:**
> o disco C: deste PC chegou a 100% no meio dela (`.next` do dono 6,1 GB +
> `.next-test` 5,7 GB); apaguei `.next-test` (script do projeto, AP40) e a
> `.next-verify` e sobraram 13 GB — rodar a varredura inteira refaria os
> 6 GB. **Não visto na tela:** a mensagem "Esta sala já está ocupada" e a
> lista de horários com a correção (provadas por teste e ensaio no banco).
>
> **Achados de passagem:** AP109 (o "Ver agenda" — `getMonthAgendaPeek` — e
> quatro telas montam data com o relógio da máquina; a 1ª forma da régua não
> pega `new Date(` partido em linhas) e AP110 (criar dois clientes ao mesmo
> tempo: o segundo espera o primeiro terminar, pelo código sequencial — não é
> defeito, é serialização; anotado para a Rita).
>
> ✅ **0362 e 0364 APLICADAS na produção pelo dono em 04/11/2026** (na ordem
> 0362 → 0363 → 0364; a 0364 respondeu `audit_attach_all` = 1, a tabela irmã
> entrou na auditoria) e no treino.


> ## 🎁 0.395.0 — INDICA +RISOS: PRESENTE DE BOAS-VINDAS E PRÊMIO EM RISO COINS (04/11/2026, migrações 0363 e 2011, AP24)
>
> Decisões do dono I1–I4 (`docs/indica-mais-risos/AP24-PLANO.md`; I4 mudada:
> prêmio individual em Riso Coins).
>
> - **0363 (core):** colunas `indica_presente_*` em `plan_negotiations`, trava
>   (só a porta e a regra comercial gravam) e `evaluate_negotiation_rules` com o
>   `v_presente` — por fora do % do desconto.
> - **2011 (Indica):** `aplicar_presente`, `presente_do_cliente`, o uso marcado
>   no aceite (blindado), `premios_equipe` e o crédito na conversão.
> - ⚠️ **Ao recriar `evaluate_negotiation_rules`, levar o `v_presente`** (régua
>   `presente-do-indicado.test.ts`). A conta mora também em
>   `presenteDoIndicadoCents` e `numerosDoOrcamento`.
> - Ensaio no treino 22/22 (sem as migrações, 8 reprovam). **Não visto na tela.**
> - ✅ **0363 e 2011 APLICADAS na produção** (o dono rodou em 04/11/2026, nesta
>   ordem; conferências 3·true·true·false e 2·0·true·true·false). Push depois.
> - ⏳ AP24b: como a equipe usa os Riso Coins do prêmio (decisão do dono).

> ## 🔒 0.394.0 — NÃO DÁ PARA ASSINAR DUAS VEZES O MESMO DOCUMENTO (04/11/2026, migração 0361, AP108)
>
> **Decisão do dono:** "não pode ter o risco de assinar duas vezes o mesmo
> documento". O teste real da ZS8 mostrou que "Enviar para assinatura" de novo
> criava um segundo documento na ZapSign (assinar um não trava o outro).
>
> - **0361:** gatilho na criação (cada documento com modelo) e no envio
>   (rascunho → enviado) recusam com `OPEN_PACKAGE_EXISTS:<número>` quando há
>   pacote enviado/parcialmente assinado da mesma parte (paciente, empresa ou
>   lead) com o mesmo modelo; `pg_advisory_xact_lock` por parte para dois
>   envios simultâneos. Cancelado e assinado não bloqueiam; PDF avulso não conta.
> - **Tela:** `duplicidade.ts` confere antes de criar (paciente e empresa);
>   `aviso-de-duplicidade.tsx` — vermelho com **Cancelar o anterior e enviar
>   este** (cancela também na ZapSign, motivo "Substituído por um novo envio do
>   mesmo documento", e prepara de novo); âmbar quando o mesmo documento já foi
>   assinado → **Enviar mesmo assim** (decisão do dono). `enviarPacote` traduz a
>   recusa no envio (o documento recém-criado já é cancelado na ZapSign).
>
> **Conferido:** ensaio no treino 8/8 em transação desfeita; concorrência com
> duas conexões (o segundo envio esperou e foi recusado); visto na tela pelo
> servidor local (Gerente de teste, ZapSign simulada): âmbar → envio do
> ASS-000060 → segunda tentativa bloqueada em vermelho → cancelar e preparar
> de novo. Régua `assinaturas-sem-duplicidade.test.ts` (7) provada quebrando 2
> vezes; o verificador de tipos pegou o botão passando o clique como "já
> confirmei".
>
> **Não visto:** a janela da empresa mostrando o aviso (o mesmo componente).
>
> **Resíduo no treino (meu):** ASS-000058/059 (ensaio, cancelados), ASS-000060
> (cancelado com o motivo da substituição), ASS-000061 (rascunho descartado).
>
> ✅ **0361 APLICADA nos dois bancos** (o dono rodou na produção em 04/11/2026; conferência 2·3·0; conferido de fora: sem login `_signature_open_conflict` e `_signature_party_lock` recusam com "permission denied"; a chave de serviço as encontra; a produção tem 0 pacotes).


> ## ✂️ 0.393.0 — CANCELAR O TRATAMENTO VENDA POR VENDA (04/11/2026, migração 0360, AP107)
>
> Decisões do dono K1–K3 (`docs/comercial/AP63-AP64-PLANO.md` §7; K3 contra a
> recomendação): um cancelamento por venda; cancelar só o complemento mantém a
> Fase 5; cancelar o original NÃO cancela o complemento — o cliente só vai à
> Fase 6/7 quando não sobra tratamento.
>
> - **0360:** `_outra_venda_em_tratamento`; `open_plan_cancellation` e
>   `apply_plan_cancellation` só pedem destino / mudam a fase / marcam o cartão
>   "cancelado" quando não sobra outra venda em tratamento.
> - ⚠️ **A regra está em dois lugares:** `_outra_venda_em_tratamento` (0360) e
>   `outraVendaEmTratamento` (`src/lib/vendas-do-cliente.ts`). Mudou uma, muda a
>   outra. Ao recriar as funções do cancelamento, levar o `v_outra`.
> - Prontuário: um cartão de cancelamento por venda (`vendasDoCliente`).
> - Ensaio no treino 19/19 (sem a 0360, 2 reprovam). **Não visto na tela.**
> - ✅ **0360 aplicada na produção** (o dono informou em 04/11/2026; não
>   conferido de fora) antes do push.

> ## 🧪 0.392.1 — ZS8: A ASSINATURA DIGITAL TESTADA DE VERDADE (04/11/2026, migração 0359)
>
> Última fase do plano `docs/assinaturas/PLANO-ZS0.md`. O teste real foi pelo
> **site do treino, contra o sandbox da ZapSign**, com as contas de teste
> (decisões do dono: razão social de teste na "Risarte Unidade Teste"; pode
> rodar e criar o que for preciso; testar envio em dobro, avisos aos
> Risartanos e se dá para marcar assinado sem assinar).
>
> **O que funcionou de ponta a ponta:**
> - **ASS-000049** (contrato de prestação + TCLE ao paciente fictício, 2
>   testemunhas, Gerente pela Risarte): 4 assinaturas pelos links da ZapSign,
>   retorno em segundos, "Parcialmente assinado" → "Assinado", PDF assinado
>   guardado 2 s depois, cópia ao paciente na fila de e-mail (sem Resend, fica
>   pendente).
> - **ASS-000051** (contrato de adesão do lead "ZZZ Fechamento"): o **RisLife de
>   Teste** assinou pela Risarte e o texto o cita com RG e CPF da ficha (1039 +
>   0356 de pé).
> - **Avisos:** cada Risartano recebeu "É a sua vez de assinar" na vez dele
>   (testemunhas juntas, depois o representante); quem enviou recebeu "Pacote
>   assinado por todos"; "Minhas assinaturas pendentes" mostra só o que é da vez.
> - **Cancelar** (com motivo, link morto na ZapSign), **Reenviar como novo**
>   (ASS-000052), **recusa** pelo paciente (motivo guardado) e **vencimento**
>   pela rotina diária (transação desfeita).
> - O **PDF na tela da ZapSign** está legível (o "não visto" do AP89).
>
> **Achados:**
> - 🔴 **Corrida no envio (corrigida, 0359):** o aviso "documento criado"
>   chegou 14 ms depois de o envio gravar "enviado" e gravou rascunho por cima
>   (ASS-000050) — `signature_apply_webhook` lia sem trava. Agora lê com `for
>   update` e a 0359 conserta os presos. A primeira tentativa (forçar
>   "rascunho → enviado" no aviso) fazia o envio não gravar quem enviou
>   (ASS-000052, dado de teste corrigido) e saiu. `enviarPacote` registra
>   `send_mark_skipped` se a gravação não pegar. Provado com duas conexões nas
>   duas ordens.
> - **Envio em dobro** do mesmo documento, sem aviso → AP108 (decisão do dono).
> - **Ordem não obrigatória** com a preferência da conta desligada (testemunha
>   assinou antes do paciente) → checklist.
> - **Marcar assinado sem assinar:** o pacote não (só o retorno da ZapSign); a
>   venda e o selo do Empresarial têm o marcador manual de propósito (papel).
>
> **Também:** `docs/assinaturas/CHECKLIST-PRODUCAO.md` (o que o dono liga na
> conta ZapSign, na Vercel, no e-mail e na tela); E2E `e2e/16-assinaturas.spec.ts`
> (ZapSign de mentira, `ZAPSIGN_ENV=fake` no `playwright.config.ts`) passou —
> rodado com `SEM_LIMPEZA=1`, porque a trava da limpeza recusou apagar 12
> tabelas do Empresarial e do Indica; `check:telas` no treino: só a AP31; régua
> `assinaturas-corrida-do-envio.test.ts` (4) provada quebrando 2 vezes.
>
> **Resíduo no treino (meu, de teste):** a razão social "RISARTE UNIDADE TESTE
> LTDA"; os pacotes ASS-000049 a 000052 do "Teste do portão 2" e o ASS-000051
> da "ZZZ Fechamento"; o paciente criado pelo E2E ("Assinatura …").
>
> ✅ **0359 APLICADA nos dois bancos** (o dono rodou na produção em 04/11/2026; conferido de fora: sem login `signature_apply_webhook` recusa com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a produção tem 0 pacotes — ninguém afetado).


> ## 🗓️ 0.392.0 — PLANO COMPLEMENTAR, PASSO 3: AS SESSÕES DO COMPLEMENTO (03/11/2026, migração 0358, AP64 COMPLETA)
>
> - **0358:** `_generate_complement_sessions` (sessões de cada complemento
>   vendido, só dos itens comprados, sem duplicar); gatilho no fechamento da
>   venda (gera na hora, complemento "aceito", nunca derruba o fechamento);
>   `topup_treatment_sessions` e `ensure_treatment_sessions` nunca escolhem o
>   complemento.
> - ⚠️ **Era defeito real, provado no treino:** sem a 0358, um item novo do
>   plano ORIGINAL ficava sem sessão (a geração escolhia o complemento).
> - ⚠️ **"Plano vendido" = negociação aceita** (`planosVendidos`), não a
>   situação do plano, que é marcada à mão (3 de 4 vendidos no treino estavam
>   "aguardando apresentação" — o botão do passo 1 falhava nesses).
> - Ensaio 14/14 (sem a 0358, 3 reprovam). **Não visto na tela.**
> - ✅ **0358 aplicada na produção** (o dono informou em 04/11/2026; não
>   conferido de fora).
> - Achado: AP107 (cancelar o tratamento depois de vender um complemento).

> ## 🤝 0.391.0 — PLANO COMPLEMENTAR, PASSO 2: APRESENTAR, NEGOCIAR E FECHAR (03/11/2026, migração 0357, AP64)
>
> Decisões do dono C1–C4 (`docs/comercial/AP63-AP64-PLANO.md` §6): apresentação
> própria do complemento, mesmo modelo de contrato com o resumo dele, cobrança
> própria, coluna Complementos no quadro do Comercial. O cliente fica na Fase 5.
>
> - **0357:** `plan_complement_presentations`; aprovado → `aguardando_apresentacao`
>   + aviso aos Consultores; `accept_negotiation` e `_commercial_close_step_raw`
>   reconhecem o complemento (Fase 5, resumo dele, fechamento sem mexer na fase).
> - ⚠️ **Modo complemento = `/comercial/[clientId]?complemento=<plano>`.** A
>   apresentação certa sai SEMPRE de `lerApresentacao`
>   (`src/lib/complemento-comercial.ts`): cockpit, negociação e contrato.
> - ⚠️ **Ao recriar `accept_negotiation` ou `_commercial_close_step_raw`, levar o
>   `v_complemento`.**
> - Ensaio no treino 13/13 (sem a 0357, 8 reprovam). **Não visto na tela**
>   (criar um complemento no treino avisaria pessoas reais).
> - ✅ **0357 aplicada na produção** (o dono informou em 03/11/2026; não conferido
>   de fora) antes do push — o cockpit lê a tabela nova.
> - Falta o passo 3: sessões do complemento e o painel das duas vendas.

> ## 🏢 0.390.0 — O CONSULTOR RISLIFE SÓ NAS EMPRESAS DELE (03/11/2026, migrações 0356 e 1039; Empresarial 0.95.0; AP95 entrega 2)
>
> **O papel, definido pelo dono:** o Consultor RisLife faz o contato e a venda
> do programa às empresas, é da Franqueadora, trabalha só no Empresarial e só
> nas empresas e nos leads em que é o responsável. Decisões: lead sem
> responsável fica com o gestor; titulares — cadastrar e editar, sem levar à
> unidade; cobranças — só vê; dados da empresa — vê e edita; o relatório de
> uso — um resumo próprio, sem dado clínico; ele assina o contrato de adesão
> no lugar do titular, e o texto o cita (sem consultor responsável, assina e é
> citado quem envia).
>
> - **1039 (Empresarial):** `is_program_manager()` = Admin ou Franqueadora/Rede;
>   `is_my_company()` nas regras de escrita dos dados da empresa e dos
>   titulares; `companies_insert` (a empresa nasce do lead com ele);
>   ativar/restaurar/excluir titular da empresa dele; `complete_employee` e
>   `link_dependent` sem mudança (levar à unidade não é dele);
>   `consultant_usage_summary`; o modelo `adesao_empresarial` passa a pedir o
>   Consultor RisLife.
> - **0356 (core):** `staff_members.rg` e `nationality` (opcionais), no
>   formulário do Risartano (lidos à parte: sem a migração, o campo não aparece).
> - **Telas:** `canWorkOnCompanies` (gestor ou consultor; o banco limita às
>   dele) nas ações e abas da empresa; configurações da rede e o split com o
>   gestor; Painel do Empresarial aberto a ele; "Completar cadastro" e
>   "Vincular cliente" só com unidade para escolher; o resumo do uso em
>   `relatorio-beneficios` para ele; o contrato lê o representante da ficha
>   (`representante-da-risarte.ts`) e a janela de envio oferece a mesma pessoa.
>
> **Conferido:** `check-migrations` OK nas duas; ensaio no treino em transação
> desfeita **34/34**; régua `rislife-so-nas-empresas-dele.test.ts` (14) provada
> quebrando 3 vezes; 3 testes antigos ajustados à regra nova; `npm run
> verificar`, `npm test` (3.327) e lint OK. Visto na tela pelo servidor local
> (treino, RisLife de teste).
>
> **Não visto:** o envio do contrato de adesão com o consultor assinando; o
> formulário do Risartano com RG (no treino a ficha é só consulta — as contas
> de teste ganharam RG e nacionalidade pelo `npm run treino:equipe-de-teste`).
>
> **Resíduo no treino (meu):** o RisLife de teste é o responsável pela empresa
> e pelo lead "ZZZ Fechamento" (teste do agente).
>
> ✅ **0353, 0356 e 1039 APLICADAS nos dois bancos** (o dono rodou na produção em 03/11/2026; conferido de fora: sem login `user_staff_scope_clinic_ids`, `is_my_company` e `consultant_usage_summary` recusam com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); as colunas `rg` e `nationality` existem; o modelo de adesão pede `rislife_consultant`; a produção tem 0 pessoas com o papel de Consultor RisLife).
> ⚠️ **A 0354 desta sessão virou 0356** (a outra sessão publicou a sua 0354
> antes); no treino o registro foi renomeado.


> ## 🧩 0.389.0 — PLANO COMPLEMENTAR, PASSO 1: ABRIR, MONTAR E APROVAR (03/11/2026, migração 0355, AP64)
>
> Decisão do dono (AP64, V1–V7 em `docs/comercial/AP63-AP64-PLANO.md`): com o
> cliente em tratamento (Fase 5), o Coordenador abre um plano complementar
> (separado, ligado ao vendido), o Planner monta, o Coordenador aprova e o
> Consultor apresenta. O plano vendido não muda.
>
> - **0355:** colunas `complement_*` (só pela função), `open_plan_complement`,
>   e envio/aprovação (`submit_treatment_plan`, `review_treatment_plan`,
>   `review_plan_option`) valendo na Fase 5 sem mexer no sub-status.
> - ⚠️ **O complemento é um plano aprovado a mais.** Todo leitor de "o plano
>   aprovado do cliente" tem de pular `complement_of_plan_id` — feito em
>   `planoQueAbre`, `itensDoPlanoVigente`, apresentação, negociação, resumo do
>   dentista, assinatura, lista de procedimentos, envio 3→4 e `/planos`.
> - ⚠️ **O código supõe a 0355 no banco** (filtros pela coluna nova).
>   ✅ 0355 aplicada na produção (o dono informou em 03/11/2026; não conferido
>   de fora) antes do push.
> - Ensaio no treino 21/21; régua `plano-complementar.test.ts`. **Não visto na
>   tela.** Passos 2 (apresentação e negociação) e 3 (sessões) a fazer.

> ## 🔒 0.388.1 — O WEBHOOK DO ASAAS FECHA SEM O SEGREDO; COMPARAÇÃO EM TEMPO CONSTANTE (03/11/2026, sem migração; Empresarial 0.94.1; AP99)
>
> Item 1 do plano `docs/sdr/PLANO-CORRECOES-SECAO-2.md` (aprovado pelo dono
> em 03/11/2026 junto com `docs/sdr/PLANO-FASE-0A.md`). Achado no levantamento
> da Rita (`docs/sdr/LEVANTAMENTO_DADOS_RITA_RESULTADO.md`, K2).
>
> - **Conferido de fora em 03/11/2026:** a Edge Function `asaas-webhook` **não
>   está publicada em nenhum dos dois projetos** (`GET`/`POST` em
>   `…/functions/v1/asaas-webhook` → 404 `NOT_FOUND`). O risco era latente:
>   viraria real no primeiro deploy sem `ASAAS_WEBHOOK_TOKEN` nos segredos.
> - **`supabase/functions/asaas-webhook/index.ts`:** sem `ASAAS_WEBHOOK_TOKEN`
>   responde **500 "Webhook não configurado"** antes de ler o corpo (antes, o
>   `if (expected)` pulava a conferência e aceitava tudo); o token é
>   comparado em **tempo constante** (SHA-256 dos dois lados + XOR
>   acumulado, sem importar nada); corpo **sem `id`** responde 400 (antes
>   ganhava um `crypto.randomUUID()`, e o mesmo corpo reenviado virava evento
>   novo — a idempotência depende do `id`). Cabeçalho do arquivo com a ordem
>   obrigatória: segredo → deploy → URL no painel do ASAAS.
> - **`src/lib/segredo-de-webhook.ts`** (novo, core): `segredoConfere(recebido,
>   esperado)` com `timingSafeEqual` sobre SHA-256 (tamanhos iguais; segredo
>   vazio nunca confere). **`src/app/api/webhooks/zapsign/route.ts`** trocou o
>   `got !== secret` por ela (de carona, mesma classe de defeito). O cron da
>   Vercel (`cron-auth.ts`) continua com `===`: fica para quando for tocado.
> - **Régua `src/lib/__tests__/webhook-asaas.test.ts`** lê os dois arquivos:
>   reprova `if (expected)`, exige a conferência ANTES do `req.json()`,
>   reprova `!==` e `randomUUID()`. **Provada quebrando** (devolver o
>   `if (expected)` e o `!==` derruba 3 das 7 conferências).
> - **`docs/PRODUCAO-ONLINE.md`:** seção da Edge Function (segredo no painel
>   do Supabase, não na Vercel; ordem do deploy; sondagem de fora) e as cinco
>   variáveis que faltavam na tabela (`ASAAS_API_KEY`, `ASAAS_BASE_URL`,
>   `TREINO_SUPABASE_URL`, `TREINO_SERVICE_ROLE_KEY`, `GAMMA_API_KEY`) —
>   fecha o AP105.
> - **Nada muda nas telas.** Sem manual. **Não visto:** a função publicada de
>   verdade (o dono publica quando tiver a chave do ASAAS; a sondagem de fora
>   descrita em `PRODUCAO-ONLINE.md` é a prova no dia).
> - ⚠️ **O item 4 do plano (escopo do RisLife) NÃO é desta frente:** a sessão
>   do core já entregou a parte 1 (0.387.0, migração 0353) e planeja a parte 2
>   (1039, `is_program_manager()` sem o RisLife) no AP95.

> ## 🔁 0.388.0 — DEPOIS DA VENDA CANCELADA, COMPRA-SE POR VERSÃO NOVA (03/11/2026, migração 0354, AP63)
>
> Decisão do dono (AP63): depois de cancelar, o cliente compra de novo por uma
> versão nova do plano, com negociação nova, e o histórico mostra a venda
> cancelada. Plano em `docs/comercial/AP63-AP64-PLANO.md`.
>
> - **0354:** `return_commercial_to_planning` não reabre o plano da venda
>   cancelada (o cancelamento rápido da 0205 levava a esse beco); gatilho
>   `treatment_plan_log_cancelled_sales_trg` dá à versão nova o evento
>   `venda_cancelada_anterior`.
> - Tela: `AvisoVendaCancelada` no plano e na negociação; o Enviar ao
>   Comercial recusa o plano da venda cancelada (`src/lib/venda-cancelada.ts`).
> - Ensaio no treino 7/7 (sem a 0354, 4 reprovam); régua
>   `venda-cancelada.test.ts`. **Não visto na tela.**
> - ✅ **0354 aplicada na produção** (o dono informou em 03/11/2026; não
>   conferido de fora).
> - **Próximo: AP64**, o plano complementar (3 passos, V1–V7 aprovados).

> ## 🧭 0.387.0 — O CONSULTOR RISLIFE FORA DOS PACIENTES (03/11/2026, migração 0353, AP95 entrega 1 + AP91)
>
> **Pedido do dono:** resolver o AP91 e o AP95 antes da ZS8. Medindo o AP95
> (só leitura), ele não acontecia com quem envia — mas mostrou que o Consultor
> RisLife via TODOS os pacientes (o papel dele na Franqueadora tem escopo
> "todas"). **Decisão do dono, o papel definido:** ele faz o contato e a venda
> do programa às empresas, é da Franqueadora, tem acesso SÓ ao Empresarial (só
> das empresas e dos leads em que é o responsável; lead sem responsável fica
> com o gestor), vê tudo das empresas e dos beneficiários no Empresarial, não
> acompanha quando eles vão às unidades, sabe do uso pelos relatórios do
> Empresarial, e assina o contrato de adesão no lugar do titular (sem
> consultor responsável, assina quem envia e fica registrado). Duas entregas.
>
> **Entrega 1 (esta):**
> - **0353:** `user_full_access_clinic_ids()` não conta o papel
>   `rislife_consultant` (papel direto, escopo "todas" e "específicas"). Quem
>   tem outro papel segue com ele. A equipe e o chat leem
>   `user_staff_scope_clinic_ids()` (a regra de antes): `can_see_staff`,
>   `can_access_chat_channel`, `chat_can_dm`, `chat_contacts`,
>   `chat_my_channel_ids`, `ensure_unit_chat_channel` (texto do banco, só a
>   chamada trocada). O Indica deixa de mostrar a ele as indicações (são de
>   pacientes; nenhum arquivo do Indica mexido). O schema `empresarial` e a
>   assinatura não mudam para ele (pacote de empresa fica na Franqueadora,
>   onde ele tem papel direto).
> - **Telas:** Jornada, Agenda, Atendimento, Prontuários e PPR+ saem dos
>   padrões de fábrica dele (`TODOS_MENOS_RISLIFE` em `permissions.ts`); na
>   produção a matriz gravada já não os dava.
> - **AP91:** `npm run treino:equipe-de-teste` dá às contas `@example.com`
>   ("… de Teste") ficha de Risartano com CPF de teste válido, sem repetir CPF
>   de equipe ou cliente, código `TST-…-TREINO`; só no treino, nunca em ficha
>   real, nada apagado. 13 fichas criadas; a Franqueadora do treino passou de 2
>   para 9 pessoas com CPF válido. O titular TEM CPF válido nos dois bancos.
>
> **Conferido:** `check-migrations` OK; ensaio no treino em transação desfeita
> **27/27** (RisLife de teste: clientes 77 → 0, agendamentos 125 → 0, planos 38
> → 0, negociações 6 → 0, resumos 2 → 0; equipe, certificação e chat iguais;
> Consultor, Gerente, Financeiro, Assistente, Recepção e Coordenador iguais;
> sem login nada; segunda rodada sem erro); `migrar:teste`; régua
> `rislife-fora-dos-pacientes.test.ts` (8) provada quebrando 3 vezes;
> `npm run verificar`, `npm test` (3.297) e `npm run lint` OK.
>
> **Não visto na tela:** o RisLife de teste abrindo a ficha de um paciente pelo
> endereço (o banco não entrega — provado no ensaio).
>
> **Entrega 2 (1039) ⏳:** só as empresas e os leads dele, o relatório de uso
> com leitura própria e o contrato de adesão assinado por ele (BACKLOG, AP95).
>
> ✅ **0353 aplicada na produção** (03/11/2026, junto com a 0356 e a 1039). Na produção ninguém tem o
> papel hoje.

> ## 💰 0.386.0 — O REPASSE SAI POR PROCEDIMENTO CONCLUÍDO (03/11/2026, migração 0352, AP61)
>
> Decisão do dono (AP61): *"paga por procedimento concluído. Se um procedimento
> tem 3 sessões só vai contabilizar para o repasse quando finalizar as 3
> sessões daquele procedimento."*
>
> - **Era defeito, não só suspeita:** com a regra antiga, um item de quantidade
>   2 com 3 sessões cada lançava 6 repasses (R$ 600,00 com a tabela em
>   R$ 100,00); o certo são 2 (R$ 200,00), que é o que a estimativa da
>   negociação já contava.
> - **0352:** `accrue_session_payout` acha o bloco do procedimento pela
>   quantidade do item e a `session_index`, só lança com o bloco inteiro
>   concluído, não paga de novo bloco que já tem repasse (refação) e ignora a
>   revisão. Sessões que não dividem pela quantidade = um bloco que paga Q.
>   Venda direta igual. Repasse já apurado não é recalculado.
> - ⚠️ **Escolha do agente, para o dono confirmar:** o repasse vai para quem
>   concluiu a ÚLTIMA sessão, na data dela.
> - Ensaio no treino (transação desfeita) 10/10; com a regra antiga, 9
>   reprovam. Régua `repasse-por-procedimento.test.ts` (provada quebrando).
> - **Na produção:** rodar a 0352. A conferência no fim mostra a regra nova,
>   1 gatilho e quantos repasses de sessão já existem (eles não mudam; a
>   produção tinha 0 em 20/10/2026).

> ## 🧰 0.385.0 — A TSB CUIDA DO MATERIAL COMO A ASB; MISSÃO DA RECEPÇÃO SEM ANAMNESE (03/11/2026, migração 0351, AP55)
>
> Decisão do dono (AP55): *"a TSB deve seguir com as mesmas da ASB. A Recepção
> não vai preencher a anamnese e nem chama o paciente."*
>
> - **0351:** a TSB entra em `can_request_purchase` e `can_post_stock_entry`
>   (o que a 0296 abriu para a ASB) e ganha na matriz as linhas de estoque e
>   compras que faltarem (`on conflict do nothing`). Nota de compra e
>   recebimento continuam com `can_manage_stock`.
> - Catálogo da certificação: TSB = ASB; a Recepção perde anamnese e chamar
>   paciente; **`anamneses` saiu** (duplicava `anamnese_clinica`, do
>   Coordenador). São 87 indicadores.
> - Régua `tarefas-da-tsb-e-recepcao.test.ts` (provada quebrando, 3 reprovam).
>   Treino: aplicada; como a TSB de teste (transação desfeita), lista de
>   compras e inventário aceitos.
> - ⚠️ **Antes de rodar na produção, conferir** se alguma meta usa os itens que
>   saíram (meta para indicador fora do catálogo deixa a missão sem medição):
>   ```sql
>   select role, indicator, minimum_count from public.training_requirements
>   where (role = 'tsb' and indicator in ('check_ins','chamadas_paciente','anamneses',
>          'midias_enviadas','atendimentos_como_profissional','desfechos_atendimento'))
>      or (role = 'receptionist' and indicator in ('anamneses','chamadas_paciente'))
>      or indicator = 'anamneses';
>   ```
>   Esperado: nenhuma linha. A 0351 termina com uma conferência (esperado: 4
>   ligadas, 0 desligadas, as duas réguas com a TSB).
> - Achado: AP106 (o original de fábrica da matriz não tem ASB/TSB no estoque).

> ## 🏢 0.384.0 — RAZÃO SOCIAL DA UNIDADE E SEM LOGOTIPO NOS DOCUMENTOS ASSINADOS (03/11/2026, migração 0350)
>
> Decisão do dono: nenhum documento assinado pelo cliente (B2B ou B2C) leva o
> logotipo da Risarte; a empresa que vai nele é a **razão social da unidade**.
>
> - **0350:** `clinics.legal_name` + os modelos de paciente ainda provisórios
>   trocam `{{unidade_nome}}` por `{{unidade_razao_social}}` (TCLE, orçamento
>   aprovado). Campo **Razão social** em Administração → Clínicas (lido À
>   PARTE: sem a 0350 o formulário avisa e não manda a coluna).
> - ⚠️ **Sem razão social, o envio é RECUSADO** (decisão do dono):
>   `lerRazaoSocial` (`src/lib/signatures/razao-social.ts`) em `prepararPacote`
>   e no reenvio; no Empresarial, a razão social de `contract_settings`.
>   `{{unidade_razao_social}}` não cai mais no nome.
> - **Capa sem logotipo**, com razão social e CNPJ; rodapé com a razão social
>   (`gerarPdfDoPacote` recebe `issuerName`/`issuerCnpj`). Régua em
>   `assinaturas-pdf.test.ts` (provada quebrando: com o logo de volta, 2
>   reprovam). O relatório interno de assinaturas segue com o logo (não é
>   documento do cliente).
> - Orçamento impresso (`/orcamentos/[id]`): razão social no cabeçalho e na
>   assinatura; sem ela, aviso âmbar só na tela.
> - Ensaio: aplicada no treino; segunda rodada em transação desfeita, 0 linhas.
>   ⚠️ **No treino nenhuma unidade tem razão social: o envio fica travado até
>   cadastrar.** Não visto na tela: o formulário e o envio recusado.

> ## 📄 0.383.0 — O CONTRATO DE PRESTAÇÃO COM O TEXTO PADRÃO DA REDE (03/11/2026, migração 0349)
>
> Pedido do dono: o contrato que as unidades usavam (do ControleODONTO) vira o
> padrão da rede, sem dados de cliente e de clínica, com cláusula sobre os
> registros da apresentação. Revisão e decisões B1–B12 em
> `docs/assinaturas/CONTRATO-PRESTACAO-PADRAO.md`.
>
> - **0349:** troca o corpo do `contrato_prestacao` (14 cláusulas) e a lista de
>   campos, e desmarca `is_provisional_text` — **só se ainda for provisório**
>   (texto aprovado pela tela fica, com aviso). Gerada de uma fonte única do
>   texto; a doc (seção D) sai da mesma fonte.
> - ⚠️ **B12 desfaz parte da 0.382.0:** o ENVIO não recusa mais modelo com
>   `{{apresentacao_resumo}}` e resumo vazio (`faltaResumoDaApresentacao`
>   saiu); vazio, o campo vale `RESUMO_NAO_REGISTRADO` (`valores.ts`). O
>   **aceite** continua exigindo o resumo (0348). O painel de fechamento só
>   avisa em âmbar e mostra o botão.
> - **Achado no ensaio, corrigido:** o PDF esticava a última linha de cada
>   parágrafo interno de uma cláusula (`linhasDoParagrafo`, `pdf/text.ts`).
> - **AP96:** a unidade não tem razão social; o contrato usa o nome.
> - Ensaio: `migrar:teste` (aplicada no treino) + segunda rodada em transação
>   desfeita (0 linhas, idempotente); PDF de ensaio com e sem resumo (9 págs.).
>   **Não visto:** um envio real pela tela com o texto novo.

> ## 🔧 0.382.1 — AP93: O COCKPIT SEGUE A COLUNA DO QUADRO (03/11/2026, sem migração)
>
> O cockpit mostrava "Sem apresentação marcada" e "Pedir agendamento" a quem
> já tinha comprado. A etapa gravada no cartão (`commercial_cards.stage`) fica
> `a_apresentar` depois do aceite **de propósito**: o quadro calcula a coluna
> com `commercialColumnOf` (aceita → Fechamentos). ⚠️ **Tela nova que precise
> saber "em que coluna o cliente está" usa `commercialColumnOf`, nunca a etapa
> crua.** Régua em `cockpit-comercial.test.ts`.

> ## 🧭 0.382.0 — COCKPIT DO CONSULTOR: O CAMINHO DA VENDA, AS ASSINATURAS E O RESUMO OBRIGATÓRIO (03/11/2026, migração 0348)
>
> **OC-00158** (sugestão do Admin Master, treino): cockpit "bagunçado", sem dizer
> se o cliente assinou, e o resumo da apresentação deveria ser obrigatório.
> **Diagnóstico, só lendo o treino:** a assinatura era DEFEITO de tela — o
> pacote ASS-000046 do cliente estava parcialmente assinado e o cockpit só
> mostrava "Marcar como concluído"; a confirmação automática já existia (ZS3) e
> a tela não contava; o resumo não era exigido em lugar nenhum (4 aceitas sem
> ele) e a tela prometia que ele ia no contrato, mas nenhum modelo tinha o campo.
>
> **Decisões do dono:** faixa de etapas + abas; resumo exigido no **aceite**;
> resumo **no contrato** como campo do modelo; resumo pela gravação = etapa
> separada (AP94).
>
> - **A regra da faixa é uma só:** `src/lib/cockpit-comercial.ts` (etapas,
>   próximo passo, aba inicial, qual envio mostrar, quem falta). A página só lê.
> - ⚠️ **`CockpitAbas` deixa as quatro abas montadas** (formulários com salvar
>   próprio); a aba vai para `?aba=` sem navegar.
> - ⚠️ **`accept_negotiation` (0348) exige o resumo** (`SUMMARY_REQUIRED`). Ao
>   recriar a função, levar a trava. O resto é a 0152 igual; permissões da 0295.
> - ⚠️ **`{{apresentacao_resumo}}` trava o envio** quando o resumo está vazio
>   (`faltaResumoDaApresentacao`, em `prepararPacote`, antes da porta). A 0348
>   pôs o campo só no contrato **provisório**; texto aprovado não foi tocado.
>   Mudança aditiva nos arquivos da assinatura (`variables`, `valores`,
>   `validate`, `send`, `envio-dados`).
> - Depois do aceite, o resumo não pode ser apagado (`saveCommercialPresentation`).
> - Achados: AP93 (cartão fica em "A apresentar" depois do aceite), AP95
>   (suspeita: quem envia sem ler a apresentação seria barrado).
> - ✅ **0348 APLICADA nos dois bancos** (o dono rodou na produção em 03/11/2026; conferência 1·false·true·1; de fora: sem login o aceite recusa com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a chave de serviço com negociação inexistente para em NOT_FOUND antes de gravar; o contrato provisório da produção tem o campo uma vez, na lista de variáveis, com as 9 cláusulas; a produção tem 0 negociações e 0 apresentações — ninguém afetado). Push depois da migração.

> ## 📊 ZS7 — ASSINATURA DIGITAL: O PAINEL E OS RELATÓRIOS (02/11/2026, v0.381.0, migração 0347)
>
> Sétima fase do plano `docs/assinaturas/PLANO-ZS0.md` (§9, §10, §11). Pedido do
> dono no plano: **cada número do período abre a lista** dos pacotes
> (assinados, faltam assinar, recusados, vencidos, cancelados), com **Abrir o
> pacote** e **Abrir a negociação**. Decisões: relatório mensal da **rede
> inteira** igual para todos; período padrão = **mês atual** (atalhos 30 dias,
> mês passado, ano, datas).
>
> **Banco (0347):** `signature_report_rows(de, ate, unidades, público, modelo,
> quem_enviou)` — `security invoker` (a RLS recorta: unidade, rede, RisLife);
> pela chave de serviço vê a rede (o mensal). Traz os pacotes que dizem
> respeito ao período (enviados, concluídos, encerrados nele, ou aguardando
> agora), com tempos, documentos, unidade e nomes. `signature_job_runs` aceita
> `monthly`.
>
> **Código:**
> - `src/lib/signatures/indicadores.ts` — A CONTA (pura, testada): números,
>   listas (`linhasDaLista`), faixas, série semanal/mensal, por unidade,
>   `linkDaOrigem` (negociação → `/apresentacao/[cliente]`; ficha; empresa;
>   lead). Tela, relatório e e-mail mensal usam ESTA conta.
> - `painel-dados.ts` (filtros na URL, leitura em páginas de 1.000,
>   `alcanceDoPainel`), `relatorio.ts` (PDF pdf-lib + planilha exceljs, por
>   pacote ou por documento), `relatorio-pedido.ts` (guarda + Auditoria
>   `signature_report`), `relatorio-mensal.ts` + `/api/cron/signatures-monthly`
>   (PDF no bucket `_relatorios/AAAA-MM/`, um e-mail por destinatário na fila,
>   uma vez por mês).
> - Telas: `/assinaturas` (painel), `/assinaturas/relatorios` (+ rotas `pdf` e
>   `planilha`), `lista-do-painel.tsx`, `filtros-do-painel.tsx`.
> - ⚠️ **Achado e corrigido:** a ZS5 não pôs `/empresarial/**` no
>   `outputFileTracingIncludes` — o envio pelo Empresarial falharia na Vercel
>   ao montar o PDF. Corrigido (+ `/api/cron/**`) e régua nova em
>   `assinaturas-pdf.test.ts` (toda tela com o envio precisa estar na lista;
>   provada quebrando). Ninguém foi afetado: a produção não tem o token da
>   ZapSign.
>
> **Conferido:** `check-migrations`; `migrar:teste`; ensaio no treino em
> transação desfeita **12/12** (admin vê tudo, gerente só a unidade dele,
> recepção nada, sem login recusa, filtros, aguardando aparece em período
> antigo, rastro mensal). 15 testes novos (`assinaturas-painel.test.ts`; o PDF
> e a planilha abertos de verdade). No servidor local (treino, Admin de teste):
> painel do ano com os números, lista dos cancelados com motivo, quem cancelou e
> os links de origem; PDF (308 KB, conferido no visualizador) e planilha por
> documento baixados; sem login → login; rota mensal 401 sem segredo e
> "sem destinatários" com ele.
>
> **Não visto:** o painel no celular; o relatório mensal com destinatário
> (precisa de e-mail cadastrado; o PDF é o mesmo do download); o e-mail real.
>
> ✅ **0347 APLICADA nos dois bancos** (o dono rodou na produção em 02/11/2026;
> conferência `1 · false · true · true`; conferido de fora: sem login
> `signature_report_rows` recusa com "permission denied" (uma função
> inexistente, de controle, responde "não encontrada")).
>
> **O que o dono ainda precisa fazer:** cadastrar os destinatários em Assinaturas →
> Configurações → Relatório mensal. **Próxima fase: ZS8** (teste de verdade e
> checklist de produção).

> ## ⏰ ZS6 — ASSINATURA DIGITAL: AS ROTINAS (02/11/2026, v0.380.0, migração 0346)
>
> Sexta fase do plano `docs/assinaturas/PLANO-ZS0.md` (§5.7, §11). Decisões do
> dono, todas como recomendado: (1) lembrete é **só aviso no sino para quem
> enviou** — nada vai ao cliente sozinho; (2) alerta de consumo **só para os
> Admin Master**; (3) sem o Resend, a fila de e-mail **espera**.
>
> **Banco (0346):**
> - `signature_daily_run()` (pg_cron `risarte-signatures-daily`, 08:10 UTC =
>   05:10): vence o pacote com prazo passado (+ aviso a `sent_by`, evento
>   `expired_by_routine`); lembra `sent_by` nos `reminder_days` enquanto
>   `current_stage = 'client'` (um aviso por pacote e rodada; dedupe em
>   `signature_reminders`); consumo do mês (`plan_month`, todo status) ×
>   `zapsign_monthly_limit` nas faixas `zapsign_alert_percent` e 100 → sino dos
>   Admin Master + `signature_outbox` (`plan_alert`), dedupe em
>   `signature_plan_alerts`. Erro vai para o rastro, nunca some.
> - `signature_job_runs` (rastro das rotinas; fora da auditoria; lê quem tem
>   `acao.assinaturas.configurar`) + `signature_log_job_run` (só a chave de
>   serviço). Nenhuma das portas responde a usuário.
>
> **Código:**
> - `src/lib/signatures/conferencia.ts` — a diferença entre a ZapSign
>   (`getDocument`) e o banco vira eventos NO FORMATO DO WEBHOOK, com a mesma
>   chave de idempotência; passam pela mesma porta (`aplicarWebhook`).
> - `src/lib/signatures/rotina-horaria.ts` + `/api/cron/signatures-hourly`
>   (401 sem o `CRON_SECRET`): conferência dos pacotes sem notícia há
>   `reconcile_after_hours` (limite 40/rodada; ZapSign falsa não é consultada),
>   PDF assinado que faltou (`guardarAssinado` exportada), fila de e-mail (até 3
>   tentativas; 50/rodada).
> - `assinaturas/configuracoes/page.tsx` — quadro **Rotinas automáticas**:
>   última execução de cada rotina, consumo do mês, fila de e-mail.
>
> **Conferido:** `check-migrations` OK; `migrar:teste`; ensaio no treino em
> transação desfeita **19/19** (vence, lembra no dia 2 e nos dias 2+5 com um
> aviso só, não lembra quem já passou do cliente nem o recém-enviado, alerta
> de 50% e 100% para cada Admin Master e na fila, segunda rodada não repete,
> logado e sem login recusados, rastro só para quem configura, agendada no
> pg_cron). 8 testes novos (`assinaturas-rotinas.test.ts`, a conferência
> provada quebrando). Rota no servidor local (treino): 401 sem segredo e com
> segredo errado; com o segredo, `{"zapsign":"falsa","email":"sem
> configuração","emailsNaFila":1}`. Quadro na tela de Configurações conferido.
> No treino a rotina diária real não vai encontrar nada (nenhum pacote
> aguardando, sem limite cadastrado).
>
> **Não visto:** a conferência contra a ZapSign de verdade (sandbox) — fica
> para a ZS8 ou para o primeiro pacote parado no treino publicado; um e-mail
> real saindo (sem Resend).
>
> ✅ **0346 APLICADA nos dois bancos** (o dono rodou na produção em 02/11/2026;
> conferência `2 · 1 · false · 1`; conferido de fora: sem login
> `signature_daily_run` e `signature_log_job_run` recusam com "permission
> denied" (uma função inexistente, de controle, responde "não encontrada") e
> `signature_job_runs` não entrega nada).
>
> **O que o dono ainda precisa fazer:** cadastrar o **limite do mês** da ZapSign em
> Assinaturas → Configurações (sem ele, não há alerta de consumo); o Resend,
> quando quiser os e-mails. **Próxima fase: ZS7** (painel e relatórios).

> ## ✍️ 0.379.0 — ENVIO E SELOS COM ASSINATURA E DOCUMENTOS MESCLADOS (02/11/2026, sem migração; Empresarial 0.94.0)
>
> Pedido do dono depois da ZS5, opção C (A agora, B depois): (1) o envio do
> contrato para assinatura também na aba **Envio e selos** do funil (cartão
> "Contrato por assinatura digital", o mesmo `AssinaturasDaEmpresa` como
> `assinatura` de `EnvioESelos`); (2) o envio digital pelo funil **entra sozinho**
> em `lead_dispatches` (canal `OTHER`, itens `CONTRACT`/`EXTRA`, nota com o
> número do pacote) — sem `PROPOSAL`, então o gatilho da 1010 não muda a fase;
> (3) a janela ganhou **Documentos do pacote**: o contrato sempre primeiro e os
> anexos na ordem escolhida (setas, X), do computador ou da aba Documentos da
> empresa (`company_files`, lidos pela RLS em `loadEmpresaSendContext`; o
> servidor só baixa do bucket `empresarial-empresa-docs` o arquivo que estava
> nessa lista). A ordem viaja em `anexos_ordem`; `prepararPacoteDaEmpresa`
> recebe `anexos: AnexoDoPacote[]`.
>
> **Conferido:** portão (build do zero e tipos, todos os testes, lint); 3 réguas
> novas em `assinaturas-empresa.test.ts`. Na tela (servidor local, treino,
> ZapSign falsa, Admin de teste, lead "ZZZ Fechamento do agente"): o cartão na
> aba Envio e selos, os 2 PDFs guardados de ensaio escolhidos e reordenados,
> pré-visualização com 8 páginas, envio do **ASS-000036** — itens no banco na
> ordem escolhida (contrato pág. 2–6, procuração 7, cartão CNPJ 8), o registro
> "Outro — Contrato, Documentos adicionais · Assinatura digital (ZapSign) —
> pacote ASS-000036" na aba e a fase sem mudar —, e o cancelamento pela tela.
> Resíduo no treino: 2 PDFs "Ensaio ZS5 (pode ignorar)" na aba Documentos da
> "ZZZ Fechamento LTDA"; ASS-000036 cancelado. O modelo de adesão do treino
> ficou alguns minutos com 1 testemunha e sem Risarte (AP91) e voltou.
>
> **Não visto:** incluir PDF do computador pela tela (o navegador de teste não
> escolhe arquivo; o caminho é o mesmo de antes, por teste).
>
> **Próximo (B, combinado com o dono):** a **proposta comercial em PDF** para
> entrar no pacote — hoje ela é só a página "Ver a proposta", para imprimir.

> ## ✍️ ZS5 — ASSINATURA DIGITAL NO EMPRESARIAL (02/11/2026, v0.378.0 / Empresarial 0.93.0, migrações 0345 e 1038)
>
> Quinta fase do plano `docs/assinaturas/PLANO-ZS0.md` (§4.6, §11). O contrato
> de adesão vai para a ZapSign a partir do funil e da ficha da empresa.
> Decisões do dono (02/11/2026), todas como recomendado: (1) campo em branco
> no contrato **bloqueia**; aviso não bloqueia, mas pede confirmação; (2) assina
> pela empresa o responsável da proposta, corrigível na janela; (3) pela Risarte,
> o do modelo (titular), com aviso se o nome diferir do texto; (4) autenticação
> do modelo, **sem** o corte de R$; (5) prazo de empresas (15 dias).
>
> **Banco:**
> - **0345 (core):** `signature_create_package` (mesma assinatura) confere a
>   origem da empresa (`LEAD_NOT_FOUND`, `COMPANY_NOT_FOUND`, `ORIGIN_INVALID`,
>   `ORIGIN_REQUIRED`, `CLIENT_NOT_ALLOWED`); lead que já é empresa nasce com as
>   duas ligações; a trava do RisLife (`signature_consultant_scope_ok`) passa a
>   valer **na criação**, para os dois públicos.
> - **1038 (Empresarial):** `empresarial.contracts.package_id` + gatilho
>   `signature_packages_empresarial_effects` em `public.signature_packages`
>   (`empresarial.signature_package_effects`, só pacote de empresa que mudou de
>   situação): assinado com item de modelo `adhesion` e `lead_id` → marca
>   `contract_signed_at` (só se vazio) + anotação no lead + evento
>   `lead_sealed`; a linha de `contracts` com o `package_id` acompanha a
>   situação. Erro vira `warning` + evento `lead_seal_failed`, nunca derruba o
>   pacote.
> - O pacote nascido no lead NÃO é alterado quando a empresa nasce (assinado
>   não muda, 0340): a ficha da empresa procura também pelo
>   `companies.origin_lead_id`.
>
> **Código:**
> - `src/lib/empresarial/contrato-do-lead.ts` — a leitura do contrato saiu da
>   tela `/empresarial/funil/[leadId]/contrato`; a tela e o PDF usam a mesma
>   (`carregarContratoDoLead`; régua em `assinaturas-empresa.test.ts`).
> - `src/lib/empresarial/contrato-para-assinatura.ts` — modelo + valores +
>   Anexo I → `TemplateBody` (sem `**`, fecho com cidade e data).
> - `src/lib/signatures/send-empresa.ts` — contexto e preparo do pacote da
>   empresa; unidade emissora = a Franqueadora (`clinicaEmissoraDaEmpresa`);
>   `gerarPdfDoPacote` ganhou `audience` (pasta `company/` no bucket; o
>   webhook guarda o assinado na pasta do público).
> - `signers.ts` — `montarSignatariosDaEmpresa`; a parte de testemunhas e
>   Risarte é comum com o paciente (`testemunhasERisarte`).
> - Telas: `enviar-empresa-dialog.tsx` (3 passos, no formato do paciente);
>   `assinaturas-da-empresa.tsx` na tela do contrato, na aba Contratos (com
>   envio) e na aba Documentos (sem envio); `lista-de-pacotes.tsx` (a lista
>   comum, usada também pela ficha do paciente); detalhe com "Abrir a ficha da
>   empresa". Aba Contratos sem o esboço antigo; `src/lib/empresarial/zapsign.ts`
>   apagado.
> - **Fonte do PDF:** `calt` também desligada (`FEATURES = { liga: false, calt:
>   false }`) — o hífen perto de número saía "0003- 28". Ver AP89 no BACKLOG.
>
> **Conferido:** `check-migrations` OK nas duas; `migrar:teste`; ensaio no
> treino em transação desfeita **24/24** (ver EV-273); portão (build do zero e
> tipos, todos os testes, lint). Na tela (servidor local, banco de treino,
> ZapSign falsa, Admin de teste, lead "ZZZ Fechamento do agente"): avisos com
> confirmação, CPF inválido barrando, aviso de nome diferente, pré-visualização
> com contrato e Anexo I, envio do **ASS-000035** com os links, o pacote nas três
> telas, cancelamento pela tela ("Ensaio da ZS5 (pode ignorar)"), detalhe com o
> link da empresa, ficha do paciente igual. ASS-000034 ficou cancelado (rascunho
> descartado). O modelo de adesão do treino ficou alguns minutos com 1
> testemunha e sem Risarte (AP91) e voltou ao original.
>
> **Não visto:** o pacote completo (2 testemunhas + titular) — o treino não tem
> CPFs para isso (AP91); o selo marcado pelo webhook na tela (só no ensaio do
> banco); o Consultor RisLife na tela; a ZapSign de verdade.
>
> **Roteiro de teste no treino (para o dono):**
> 1. Empresarial → Funil → uma empresa com a proposta completa → **Ver o
>    contrato**. O bloco **Assinaturas digitais** aparece abaixo dos avisos.
> 2. **Enviar para assinatura**: o contrato vem marcado; com campo em branco a
>    lista vermelha impede seguir; com avisos, marque "Li os avisos".
> 3. Confira quem assina pela empresa; CPF inválido barra.
> 4. Passo 2: escolha 2 testemunhas; veja o aviso se o nome da Risarte for
>    diferente do texto.
> 5. Passo 3: confira o PDF (capa, contrato, Anexo I) e envie.
> 6. Abra a empresa → aba **Contratos** e aba **Documentos**: o pacote aparece.
> 7. Entre como Consultor RisLife de outra empresa: o pacote não aparece.
>
> ✅ **0345 e 1038 APLICADAS nos dois bancos** (o dono rodou na produção em
> 02/11/2026, nessa ordem; conferências `1 · true · true · false` e
> `1 · 1 · false · 0`; conferido de fora: sem login `signature_create_package`
> recusa com "permission denied" (uma função inexistente, de controle,
> responde "não encontrada")).
>
> **O que o dono ainda precisa fazer:** conferir se algum pacote saiu na produção entre a 0.376.1 e a 0.378.0 (o
> defeito do hífen, AP89). **Próxima fase: ZS6** (rotinas e alertas).

> ## 🪪 0.377.0 — CPF INVÁLIDO: AVISA NO CADASTRO, LEMBRA NA FICHA (02/11/2026, sem migração)
>
> Decisão do dono (AP90): por enquanto **só avisar**. O CPF do cliente, do
> responsável e do Risartano mostra um aviso em âmbar quando os 11 dígitos não
> conferem; o salvar continua aceitando (recusar barraria editar os cadastros
> antigos). A ficha do cliente ganha a linha **"CPF inválido no cadastro"** no
> painel Precisa de atenção, dizendo de quem é, até alguém corrigir. A regra é
> uma só: `src/lib/cpf-invalido.ts` (sobre `isValidCpf`, a mesma da
> assinatura). Teste `cpf-invalido.test.ts`, provado quebrando. Visto na tela
> no treino (EV-272). **Não visto:** o aviso no Risartano e no responsável.

> ## 🔤 AP89 — AS LETRAS DO PDF DA ASSINATURA (02/11/2026, v0.376.1, sem migração)
>
> Decisão do dono: embutir a fonte inteira. `src/lib/signatures/pdf/fonts.ts`
> grava a Inter com `subset: false` e `features: { liga: false }` (com a fonte
> inteira, a ligadura trocava o "r" por uma variante de largura errada e abria
> um buraco no texto — achado na tela). Conferido no pdf.js do navegador com as
> fontes do arquivo: o subconjunto antigo dá "Bad offSize" e quadradinhos; o
> pacote novo (capa + 5 documentos, 26 páginas, ~1,9 MB) abre limpo. Duas
> réguas novas em `assinaturas-pdf.test.ts`, provadas quebrando. Pacotes já
> enviados não mudam. **Não conferido:** como a ZapSign mostra o PDF (ZS8).
> Detalhe no BACKLOG (AP89).

> ## ✍️ ZS4 — ASSINATURA DIGITAL: O DETALHE DO PACOTE (02/11/2026, v0.376.0, migração 0344)
>
> Quarta fase do plano `docs/assinaturas/PLANO-ZS0.md` (§5.2 `copy.ts`, §10,
> fase ZS4). Cada pacote enviado passa a ter página própria e as ações:
> visualizar, baixar o assinado, baixar a cópia de um documento, reenviar,
> cancelar e reenviar como pacote novo.
>
> **Banco (0344):** três portas `security definer`, fechadas para anon.
> `signature_cancel_package(p_id, p_reason)` — `signature_can('acao.assinaturas.cancelar', clinic_id)`
> + trava do RisLife; motivo obrigatório (`REASON_REQUIRED`); recusa assinado
> (`PACKAGE_SIGNED`), cancelado (`ALREADY_CANCELLED`) e recusado/expirado
> (`NOT_CANCELLABLE`); grava `cancel_reason`, `cancelled_by`, `cancelled_at` e o
> evento `action:cancel`. `signature_mark_notified(p_package_id, p_signer_ids, p_channel)`
> — `acao.assinaturas.enviar`; `last_notified_at` dos pendentes + `action:resend`
> (canal `whatsapp_link|copy_link|sign_now|zapsign_email`).
> `signature_log_action(p_package_id, p_action, p_payload)` — quem vê o pacote;
> `action:view|download|download_copy`. Índices `resent_from_package_id` e
> `sent_at desc`. Storage sem mudança: a leitura do bucket já era por
> `signature_can_view_package` (0340) — é ela que deixa o servidor gerar a URL
> assinada de 60 s com a sessão de quem pediu.
>
> **Regras e servidor (`src/lib/signatures/`):** `actions-permitidas.ts`
> (situação × permissão → quais botões; uma regra para o detalhe e a ficha;
> só o assinado mostra o Cancelar apagado com o porquê), `pacote.ts`
> (visualizar → `merged.pdf` pendente / `signed.pdf` assinado; baixar assinado;
> cópia; carregar e registrar reenvio; e-mail da ZapSign por
> `resendNotifications`; **cancelar chama a ZapSign `refuse` ANTES da porta** —
> falhou lá, nada muda aqui, erro em pt-BR), `reenvio.ts` (novo pacote pela
> porta `signature_create_package` com os mesmos itens — texto ATUAL do modelo
> e os valores RETRATADOS em `rendered_data`; anexo avulso recortado do
> `merged.pdf` original —, os mesmos signatários e a mesma autenticação, prazo
> novo, `resent_from_package_id`), `pdf/copy.ts` (páginas `first..last` do
> `merged.pdf` + faixa "CÓPIA — não assinada digitalmente — pacote …" e marca
> d'água em toda página; nunca do assinado), `eventos.ts` (rótulos da história),
> `qualificacao.ts` (saiu de `send.ts`). `send.ts` ganhou `gerarPdfDoPacote`
> (o miolo do `prepararPacote`, agora compartilhado com o reenvio — mesma
> sequência, sem mudança de comportamento). Auditoria: `logAudit` (`view` /
> `export` / `update`, só ids) + `signature_events`.
>
> **Telas:** `/assinaturas/pacotes` (situação, público, unidade só com
> `painel_rede`, busca por número ou nome; 100 mais recentes),
> `/assinaturas/pacotes/[id]` (etapa cliente → testemunhas → Risarte,
> signatários com hora e último reenvio, documentos com a página, "O que
> aconteceu", "Reenvio de / Reenviado como", `AtualizaAoVivo` enquanto espera),
> `acoes-do-pacote.tsx` (os botões e as janelas; `compacto` na ficha, com o
> link Detalhe), `links-de-assinatura.tsx` (os canais por pessoa, agora um
> desenho só para o envio, o reenvio e o reenvio como novo). A porta
> `/assinaturas` aponta para a lista e para "Minhas assinaturas pendentes" até
> o painel da ZS7. **Visualizador** `src/components/pdf-viewer.tsx` (react-pdf
> 10.5.0 carregado só no navegador; `pdf-viewer-core.tsx`): rolagem contínua,
> zoom, ir para a página, índice para o `first_page` de cada documento,
> signatários ao lado (embaixo no celular), sem botão de baixar, arquivo pedido
> inteiro (`disableRange`, a URL vence em 60 s). O trabalhador do pdf.js mora em
> `public/pdfjs/pdf.worker.min.mjs` — **sem CDN**; `pdf-worker.test.ts` exige que
> seja o da versão instalada (atualizou o react-pdf → copiar de novo) e o
> `eslint.config.mjs` ignora a pasta. A pré-visualização da janela de envio
> (ZS2) também passou para o visualizador (o `<iframe>` não mostrava PDF em
> todo navegador).
>
> ⚠️ **AP89 (achado ao ver na tela):** o subconjunto da Inter que o
> pdf-lib/fontkit embute é recusado pelo filtro de fontes do navegador
> ("Bad offSize") — o pdf.js mostrava quadradinhos. O visualizador contorna com
> `disableFontFace: true`; a fonte do PDF continua como estava (decisão no
> BACKLOG; conferir no sandbox como a ZapSign mostra).
>
> **Portão:** `check-migrations` OK; `migrar:teste` (0344 aplicada no treino);
> ensaio em transação desfeita **20/20** (`ensaio-zs4.mjs` na pasta temporária:
> assinado recusa cancelar, cancelado recusa, sem motivo recusa, recepção
> recusada nas três portas, gerente da unidade cancela com evento, sem login
> recusa, o gatilho tranca o assinado até como dono); `verificar` OK (rotas
> novas montadas, tipos do projeto inteiro); `npm test` (ver commit); lint
> zero; `check:telas` pelo servidor local de teste **PARCIAL**: o 1º perfil (Admin Master na Franqueadora) completou 157 telas, com 143 abertas e 4 bloqueadas; nenhuma falha em `/assinaturas*`. As 11 falhas são a AP31 (`/indica-mais-risos/equipe/apuracao/[id]` com 404) e 10 telas sem resposta em 60 s (ortodontia, perfil, planejamento, planos, ppr). Elas aconteceram porque o `next dev` chegou a **13 GB de memória** e travou no 2º perfil (126/157). Parei a varredura; os outros 7 perfis **não foram conferidos**. As regras novas (recepção fora de `/assinaturas/pacotes`, gerente dentro) estão presas em `screen-rules.mjs` e valem na próxima varredura. ⚠️ **Antes de rodar de novo, reiniciar o servidor local** Testes novos: `assinaturas-acoes`
> (15), `assinaturas-copia` (7, a da faixa provada quebrando), `pdf-worker` (2),
> `tela-segue-o-banco` (+7: cada ação usa a capacidade que a porta confere,
> a ZapSign antes da porta no cancelar, as portas fechadas sem login).
>
> **Visto na tela** (servidor local 3100, banco de treino, ZapSign falsa, Admin
> de teste): a lista e o filtro "Cancelado"; o detalhe do **ASS-000013**
> (assinado: sem Reenviar, Cancelar apagado "Documento assinado não pode ser
> cancelado", aviso de que o assinado ainda não chegou); o visualizador com o
> índice (pulou para a pág. 4) e quem assinou ao lado, também em 375 px; o
> **ASS-000023** recusando o reenvio como novo com a frase do anexo que não dá
> para recuperar; o fluxo inteiro num pacote novo: enviado **ASS-000026** →
> Reenviar ("Último reenvio" gravado) → Cancelar com motivo → Reenviar como
> novo **ASS-000027** ("Reenvio de ASS-000026") → Cancelar. `audit_logs` com
> view/update; `signature_events` com `action:view`, `action:resend`,
> `action:cancel`, `resent_from`. Storage (script): logado baixa pela regra e
> não grava; a recepção não consegue URL; a URL de download vem com o nome do
> arquivo. **Não visto:** o download do arquivo no navegador (o navegador de
> teste não baixa; provado o caminho até a URL), o PDF assinado de verdade (o
> ASS-000013 é da ZapSign falsa, sem `signed.pdf`), o e-mail da ZapSign, a tela
> com outro papel (coberto por teste).
>
> **Resíduo no treino (meu):** os pacotes de ensaio **ASS-000026** e
> **ASS-000027**, os dois cancelados ("Ensaio ZS4 (pode ignorar)"), com os PDFs
> no bucket; registros de visualização no ASS-000013. A sequência gastou
> ASS-000024/25 em ensaios desfeitos.
>
> **Como testar (treino, depois da publicação):**
> 1. Entrar como alguém com o módulo (ex.: Gerente da unidade) → menu
>    **Assinaturas → Pacotes enviados**. Filtrar por "Aguardando assinatura".
> 2. Abrir um pacote pelo número. Conferir a etapa, os signatários e "O que
>    aconteceu".
> 3. **Visualizar**: o PDF abre dentro do sistema; usar "Ir para o documento…"
>    e o zoom; no celular, rolar.
> 4. **Baixar cópia** → escolher um documento: o arquivo traz só aquelas páginas
>    com a faixa vermelha "CÓPIA" no alto de cada uma.
> 5. **Reenviar**: os pendentes aparecem com WhatsApp/copiar/assinar agora;
>    depois de usar um, a linha diz "Último reenvio".
> 6. **Cancelar** um pacote de teste: o motivo é obrigatório; ele fica
>    "Cancelado" com o motivo e o link da ZapSign para de funcionar (no sandbox,
>    o documento aparece recusado lá).
> 7. No cancelado, **Reenviar como novo pacote**: confere o PDF e envia; o novo
>    diz "Reenvio de ASS-…".
> 8. Num pacote **Assinado**: Baixar assinado e Visualizar mostram o PDF da
>    ZapSign; o Cancelar fica apagado.
> 9. Entrar como Coordenador Clínico: vê e baixa, sem Reenviar nem Cancelar.
>    Como Recepção: a lista não abre.
>
> ✅ **0344 APLICADA nos dois bancos** (o dono rodou na produção em 02/11/2026 e a
> conferência deu `3 · 2 · false · true · 0`; conferido de fora: sem login
> `signature_cancel_package`, `signature_mark_notified` e `signature_log_action`
> recusam com "permission denied" (uma função inexistente, de controle,
> responde "não encontrada")).
>
> **O que o dono precisava fazer:** (1) ~~rodar a **0344** na produção~~ (feito) (SQL Editor;
> a conferência no fim deve dar `3 · 2 · false · true · 0` — 3 funções, 2
> índices, cancelar sem login fechado, logado aberto, nenhuma policy fora de
> SELECT) — **antes** de a equipe usar Cancelar/Reenviar na produção (o código
> vai no push; sem a 0344 as ações respondem "Falta a migração 0344 neste
> banco" e o Visualizar funciona sem registrar o evento); (2) decidir o AP89
> (fonte do PDF) — sugestão: embutir a fonte inteira; (3) seguir testando no
> treino pelo roteiro acima. **Próxima fase: ZS5** (Empresarial).

> ## 🎯 0.375.1 — NO TREINO, UM CPF DE TESTE QUE A ASSINATURA ACEITA (02/11/2026)
>
> Pedido do dono, que não conseguia testar a assinatura no treino: 59 dos 77
> clientes de lá têm CPF inventado (o cadastro não confere dígitos), e o envio
> confere, como na produção (`validate.ts` e `validate_cpf` da ZapSign). **Decisão
> do dono:** gerar CPF válido no treino, sem afrouxar a regra. Só no treino, o
> cadastro do cliente e o do responsável ganham "Gerar CPF de teste"
> (`src/lib/cpf-de-teste.ts`, `components/cpf-de-teste.tsx`). O Risartano fica de
> fora: no treino a equipe é cópia da produção. Na produção, 2 Risartanos ativos
> têm CPF inválido (RIS-000009 e RIS-000016) e não servem de testemunha até
> alguém corrigir o cadastro deles lá.

> ## ✍️ ZS3 — ASSINATURA DIGITAL: O RETORNO DA ZAPSIGN (31/10/2026, v0.375.0, migração 0343)
>
> Terceira fase do plano `docs/assinaturas/PLANO-ZS0.md` (§4.8, 5.5, 5.6, fase
> ZS3). O sistema passa a **saber** o que aconteceu com cada pacote.
>
> **Banco (0343):** `signature_apply_webhook(p_event)` — a porta do webhook,
> só pela chave de serviço (revogada de anon/authenticated); idempotente pela
> `event_key` única em `signature_events`; atualiza signatários (nunca volta
> de assinado), recalcula etapa e situação (sent → partially_signed →
> signed/done com `completed_at`; refused com motivo; expired; cancelled
> `zapsign_deleted`), avisa a próxima turma ("É a sua vez de assinar", link
> `/assinaturas/minhas`) e quem enviou (assinado/recusado/vencido/cancelado), e
> **fecha a venda** (plano §4.8): pacote de `plan_negotiation` com modelo
> `contract`/`budget` assinado por todos → `_commercial_close_step_raw(…,
> sent_by, 'assinatura_digital', package_id)`, embrulhado (nunca derruba o
> pacote; falha vira `closing_failed`). `signature_my_pending()` — a fila de
> quem está logado, com `is_my_turn`. `commercial_close_step` virou **porta**
> sobre `_commercial_close_step_raw` (mesma assinatura e retorno; a guarda
> `commercial_can_close` vale só na origem `manual`); `commercial_sales`
> ganhou `contract_signed_source` e `contract_signature_package_id`.
> `signature_packages`/`signature_signers` na publicação Realtime.
> ⚠️ **Ao mexer no fechamento, mexer em `_commercial_close_step_raw`** — a
> porta de cima não muda.
>
> **Rota `/api/webhooks/zapsign`** (pública no `proxy.ts`; cabeçalho
> `x-riszon-webhook-secret` = `ZAPSIGN_WEBHOOK_SECRET`): 401 sem/with segredo
> errado (sem registrar o corpo), 400 se não é evento, ambiente conferido
> (`webhookMatchesEnvironment`), 200 sempre que o corpo foi aceito.
> `webhook-apply.ts`: porta → PDF assinado baixado NA HORA (`signed_file`
> expira em 60 min) para `{unidade}/patient/{pacote}/signed.pdf`, senão
> evento `pending_download` (o cron da ZS6 tenta por `getDocument`) → cópia
> ao cliente na `signature_outbox` (`signed_copy`); com a Resend configurada
> (`RESEND_API_KEY` + `EMAIL_FROM`, `src/lib/notify/email.ts`) tenta mandar
> já, senão fica `pending`. `webhook-event.ts` (puro): o evento vira o
> mínimo para a porta — **sem nome, e-mail ou telefone no payload**.
>
> **Telas:** `/assinaturas/minhas` (qualquer pessoa logada; "Assinar agora"
> só na vez), cartão **"N documentos esperam a sua assinatura"** no Início
> (`MinhasAssinaturasNoInicio`, some quando não há nada), `AtualizaAoVivo`
> (Realtime `postgres_changes` em UPDATE das duas tabelas + conferência de
> 60 s com a aba visível) na aba Documentos da ficha e na fila; o painel de
> fechamento diz "Marcado pela assinatura digital em dd/mm" quando foi o
> webhook (`SaleData.contractSignedSource/At`). A Edge Function
> `supabase/functions/zapsign-webhook` (nunca publicada) foi retirada.
>
> **Simulador:** `scripts/zapsign-simular-webhook.mjs ASS-000013 signed 2`
> (ou `refused 1 "motivo"`, `expired`, `deleted`, `viewed 1`) monta o corpo
> que a ZapSign mandaria para um pacote do treino e faz o POST com o segredo —
> só treino (recusa a produção). O `servidor-treino.mjs` da pasta temporária
> sobe com `ZAPSIGN_WEBHOOK_SECRET=ensaio-local`.
>
> **Portão:** `check-migrations` OK; `migrar:teste`; ensaio em transação
> desfeita **29/29** (inclusive a venda de ensaio fechando sozinha com
> `assinatura_digital` e auditoria); `verificar` OK; testes e lint (ver
> commit); `check:telas` (ver commit). **Visto na tela** no servidor local
> (banco de treino, ZapSign falsa, simulador): ASS-000013 foi de "aguardando
> o cliente" a "Assinado · concluído em 20:54" passando por testemunhas e
> Risarte; o Gerente de teste viu "Assinar agora" na vez dele e o cartão do
> Início; **tempo real provado** (a fila mudou em ~6 s sem recarregar, pacote
> de ensaio ASS-000023 depois cancelado). **Não visto:** o painel de
> fechamento marcado pela assinatura (não há negociação aceita no cliente
> fictício; provado no ensaio), e-mail de verdade (Resend não configurada),
> o webhook real da ZapSign (não cadastrado na conta sandbox).
>
> **Resíduo no treino (meu):** ASS-000013 assinado pelo simulador (com
> `pending_download` e uma linha pendente na `signature_outbox`), ASS-000023
> cancelado (ensaio do tempo real), avisos no sino do Gerente de teste.
>
> **O que o dono precisa fazer:** (1) ✅ **0342** e **0343** rodadas na produção em 02/11/2026, conferência batendo
> (a conferência da 0343: 4 funções, 2 colunas, 2 no realtime, false, true,
> 0); (2) ✅ **feito em 02/11/2026:** `ZAPSIGN_WEBHOOK_SECRET` (Secret) na
> Vercel do treino, republicada; webhooks cadastrados na conta **sandbox**
> pela API da ZapSign (o painel não tem campo de cabeçalho): id **73894**
> (todos os eventos de documento) e **73895** (`doc_expired`), ambos com o
> cabeçalho `x-riszon-webhook-secret`. Conferido de fora em
> `https://risarte-treino.vercel.app/api/webhooks/zapsign`: sem segredo
> **401**, segredo errado **401**, segredo certo com evento de mentira
> **200** (`matched: false`). Falta só a prova com assinatura real no
> sandbox (ZS8). (3) quando quiser
> a cópia por e-mail: conta Resend, domínio verificado, `RESEND_API_KEY` e
> `EMAIL_FROM` na Vercel. **Próxima fase: ZS4** (detalhe do pacote,
> visualizador, baixar, reenviar, cancelar).

> ## ✍️ ZS2 — ASSINATURA DIGITAL: O ENVIO AO PACIENTE (31/10/2026, v0.374.0, migração 0342)
>
> Segunda fase do plano `docs/assinaturas/PLANO-ZS0.md` (§5.2, 5.3, 5.4, 7, fase
> ZS2). Agora o sistema **envia de verdade** um pacote de documentos ao paciente
> pela ZapSign (sandbox no treino). O retorno (webhook) é a ZS3.
>
> **Banco (0342):** as PORTAS de escrita — `signature_create_package` (quem
> tem `acao.assinaturas.enviar` na unidade; cria o rascunho com itens e
> signatários, devolve `{id, number}`; `CLIENT_NOT_FOUND`, `ITEMS_REQUIRED`,
> `SIGNERS_REQUIRED`) e `signature_save_template` (quem configura; texto só
> em modelo sem `source`; `BODY_INVALID` com `coalesce` — lição da 0308).
> Os **5 modelos** com texto provisório (`is_provisional_text`) e os campos
> `{{…}}` declarados em `variables`; **2 kits**. Nenhuma policy fora de
> SELECT continua valendo; depois da porta, o servidor grava pela chave de
> serviço (o pacote é conferido por `created_by` e `status` a cada passo).
> ⚠️ **"Titular" como representante** = `risarte_signer_mode = 'role'` com
> `risarte_signer_role` NULO (o enum `user_role` não tem "owner").
>
> **Regras puras (`src/lib/signatures/`):** `signers.ts` (ordem 1/2/3, menor
> → responsável, dedupe por CPF, cliente não é testemunha), `auth-level.ts`
> (reforçada pelo modelo ou pelo valor; modo WhatsApp/e-mail só no grupo 1),
> `validate.ts` (CPF válido + telefone com DDD ou e-mail; anexo PDF ≤ 8 MB),
> `variables.ts` (`CAMPOS_DO_PACIENTE`, o contrato entre texto e sistema —
> `assinaturas-modelos.test.ts` lê a 0342 e confere cada `{{campo}}`),
> `valores.ts` (o dicionário a partir de cliente/responsável/unidade/
> tratamento), `status.ts`. `isValidCpf` em `masks.ts`.
>
> **PDF (`src/lib/signatures/pdf/`):** **pdf-lib + fontkit** com a Inter da
> marca e o logotipo em PNG (`assets/`, incluídos no pacote da Vercel por
> `outputFileTracingIncludes`). Decisão desta sessão, diferente do plano
> (§5.2 previa `@react-pdf/renderer`): uma biblioteca só, sem JSX no servidor
> nem empacotamento especial; o texto corrido com quebra por largura
> (`text.ts`) basta para contratos. `render-template.ts` (título, preâmbulo,
> cláusulas, fecho, marca d'água TEXTO PROVISÓRIO, bloco "Assinaturas" com
> uma caixa por signatário — as coordenadas voltam), `cover.ts` (capa com
> índice e quem assina), `merge.ts` (capa + documentos + anexos; faixas de
> página; recusa PDF com senha), `signature-block.ts` (`montarRubricas`:
> assinatura na caixa + visto no rodapé de toda página menos a capa, em
> percentual da página). Teste `assinaturas-pdf.test.ts` gera de verdade.
>
> **Envio (`envio-dados.ts` + `send.ts`):** `loadSendContext` lê cliente,
> responsáveis, unidade, modelos, kits, configuração, o tratamento (negociação
> aceita/em negociação → procedimentos, `final_cents`, condições, validade;
> senão a opção principal do plano aprovado) e, pela chave de serviço depois
> da guarda, a equipe que pode assinar (por papel na unidade e na
> Franqueadora, o titular, quem envia). `prepararPacote`: porta → PDF →
> `signature-documents/{unidade}/patient/{pacote}/merged.pdf` → páginas dos
> itens → `cover_data.placement` (as caixas) → URL assinada de 10 min.
> `enviarPacote`: `createDocumentFromPdf` (base64, `external_id` = pacote,
> ordem ligada, e-mails da ZapSign conforme configuração, `sandbox` no
> sandbox) → tokens e `sign_url` por signatário → `placeSignatures` →
> `sent`, `plan_month`, evento, `logAudit`. Falha depois de criar: `refuse`
> na ZapSign e o pacote volta a rascunho com `send_failed`.
> `descartarRascunho`: fechou a janela antes de enviar → `cancelled`.
> **`ZAPSIGN_ENV=fake`** (`zapsign/fake.ts`): tokens e links inventados, só
> fora da produção — é como o servidor local e o E2E provam o fluxo sem token.
>
> **Canais (`src/lib/notify/`):** `templates.ts` (a mensagem padrão com
> `{{nome}}`, `{{unidade}}`, `{{link}}`, `{{prazo}}`; nunca sai sem o link),
> `channels.ts` (WhatsApp `wa.me` só com DDD; copiar; assinar agora). E-mail
> e API do WhatsApp são arquivos futuros atrás da mesma forma.
>
> **Telas:** `enviar-dialog.tsx` (3 passos + a tela dos links; estado fora do
> `Dialog`; fechar com rascunho preparado descarta) na ficha (cabeçalho e
> aba Documentos), no `closing-panel.tsx` (prop `assinatura`, pelas duas
> páginas que o montam) e na aba Plano (só com plano aprovado);
> `assinaturas-do-cliente.tsx` (bloco da aba Documentos; a aba agora abre
> também para quem só vê pacotes); `/assinaturas/configuracoes/modelos` e
> `/modelos/[id]` (`template-form.tsx`, `saveSignatureTemplate`). O cadastro
> do responsável ganhou **E-mail** (`GuardianInput.email`; `saveGuardians`
> apagava a coluna da 0341 a cada salvamento — corrigido).
>
> **Portão:** `check-migrations` OK; `migrar:teste` (389 → 389); ensaio em
> transação desfeita **30/30**; `verificar` OK; `npm test` **3.160**; lint
> zero; `check:telas` pelo servidor local de teste: **1.224 aberturas** (153
> telas × 8 perfis), 5 falhas de fora da ZS2 — AP31 (`/indica-mais-risos/
> equipe/apuracao/[id]` 404 ao Admin, 2×) e 3 telas que não responderam
> enquanto o `npm test` rodava junto (`/avaliacao/[clientId]`,
> `/atendimento`, `/chat`; reabertas depois, respondem). O editor de modelo
> (`/modelos/[id]`) não entrou nessa rodada por falta de registro na regra;
> entrou agora (`signatureTemplate` em `screen-rules.mjs`/`check-screens.mjs`)
> e vale da próxima varredura em diante. **Visto na tela** no servidor local de
> teste (porta 3100, banco de treino, `ZAPSIGN_ENV=fake`, Admin de teste,
> cliente fictício "Teste do portão 2"): kit, modelos, tratamento ligado;
> passo 2 com a autenticação, as testemunhas e o representante resolvido
> ("Gerente de Teste — Gerente de Unidade"); "O que falta" apontou CPF
> inválido de uma pessoa da equipe de teste (a régua funciona — a equipe de
> teste tem CPFs inventados); pré-visualização (capa com logo, índice, 5
> páginas); envio; links por canal; o pacote **ASS-000013** "Enviado ·
> aguardando o cliente · vale até 07/11/2026" na aba Documentos com os 4
> signatários pendentes; lista e editor de modelos; botão da aba Plano só
> aparece com plano aprovado. **Não visto:** o painel de fechamento (não há
> negociação aceita no cliente fictício; o botão está preso por tipo), o
> celular, e o **envio real no sandbox** (fica para o treino publicado, que
> tem o token).
>
> **Resíduo no treino (meu):** o pacote ASS-000013 (fake; pacote não se
> apaga), o PDF dele no bucket, os pacotes de ensaio desfeitos que gastaram
> a sequência (ASS-000001 a 000012 não existem), o cliente fictício "Teste
> do portão 2" com CPF/telefone/e-mail/nascimento de teste, um cadastro de
> equipe **"Gerente de Teste" (RIS-000015, pode ignorar)** ligado a
> `gerente@example.com` na Unidade Teste, e o CPF de teste válido em
> "Cleibinhas Mosca Morta".
>
> **O que o dono precisa fazer:** (1) ✅ **0342** rodada na produção em 02/11/2026 (SQL Editor;
> a conferência no fim deve dar 5 modelos, 5 provisórios, 2 kits, 3 itens, 2
> portas, 0 policies fora de SELECT); (2) ler os cinco modelos em
> Assinaturas → Configurações → Modelos e, quando o jurídico aprovar o texto,
> trocar e desmarcar "Texto provisório"; (3) só enviar a paciente de verdade
> depois da ZS3 (retorno) — até lá a situação não muda sozinha. **Próxima
> fase: ZS3** (webhook, idempotência, "Minhas assinaturas pendentes",
> download do assinado, e-mail).

> ## ✍️ ZS1 — ASSINATURA DIGITAL: O ALICERCE (31/10/2026, v0.373.0, migrações 0340 e 0341)
>
> Primeira fase do plano `docs/assinaturas/PLANO-ZS0.md` (§4.3, 5.1, 6, 8, 11, 12).
> Nada é enviado à ZapSign ainda; esta fase deixa o chão pronto.
>
> **Banco (0340):** `signature_settings` (1 linha: corte R$ 5.000,00, 7/15 dias,
> lembretes {2,5}, faixas {2,5,7}, alerta 80%, mensagem padrão),
> `signature_templates`, `signature_kits`, `signature_kit_items`,
> `signature_packages` (número legível `ASS-000001` por sequência),
> `signature_package_items`, `signature_signers`, `signature_events` (imutável:
> gatilho recusa UPDATE/DELETE; fora da auditoria), `signature_reminders`,
> `signature_plan_alerts`, `signature_outbox` (técnicas, fora da auditoria).
> **`public.signature_can(capacidade, unidade)`** (security definer) lê a
> `permission_matrix`: Admin Master/Admin Principal sempre; papéis na unidade +
> papéis da Franqueadora com escopo sobre ela; matriz vazia → padrões de
> fábrica (`signature_default_roles`, iguais a `matrizPadrao()` — teste
> compara). **Exceção à 0246, restrita ao módulo (decisão do dono).**
> `signature_consultant_scope_ok(company_id, lead_id)`: quem SÓ é Consultor
> RisLife vê apenas empresa/lead em que é o responsável (trava fixa; pacote de
> paciente não é dele). Policies SÓ de SELECT (`visualizar` na unidade OU
> `painel_rede`; em `signature_signers` também `user_id = auth.uid()`);
> **nenhuma policy de DELETE nem de escrita** para `authenticated` (a escrita
> entra por RPCs nas fases seguintes). Gatilhos `signature_packages_no_delete`
> (nem a chave de serviço apaga) e `signature_packages_guard_signed` (assinado
> só aceita `signed_pdf_path`/`completed_at`/`updated_at`; nunca sai de
> `signed`). Bucket privado `signature-documents` (10 MB, só PDF; leitura por
> `signature_can_view_package(signature_package_of_path(name))`; sem
> INSERT/UPDATE/DELETE para `authenticated`). Porta `signature_save_settings`
> (guarda `configurar`). Semente das 8 capacidades na `permission_matrix`
> (guardada por `if exists`, `on conflict do nothing`) e em
> `permission_defaults`. `company_id`/`lead_id` são colunas SEM chave
> estrangeira (o core não depende do schema `empresarial` na ordem das
> migrações; a ZS5 liga do lado de lá). **0341:** `client_guardians.email`.
>
> **Ensaio no treino (transação desfeita, 57/57):** RLS por papel (Admin,
> Recepção, Gerente na própria e em outra unidade, Coordenador, Consultor,
> Financeiro, Franqueado, Dentista, RisLife 1 de 4), **a RLS segue a matriz**
> (tirar a linha esconde; ligar a Recepção libera, sem código), anon recusado,
> configuração salva/lida pela porta, Gerente recusado, não-exclusão como
> superusuário, assinado não cancela/expira/volta e não muda outra coluna,
> aceita PDF+conclusão, evento imutável e chave única, zero policies fora de
> SELECT, bucket, caminho→pacote, auditoria nas 7 tabelas e 4 fora. Ambas as
> migrações rodam duas vezes (idempotentes). ✅ **Aplicadas nos dois bancos:**
> treino por `migrar:teste`; produção pelo dono em 31/10/2026, conferida de
> fora, só leitura, **13/13** — sem login `signature_can`,
> `signature_save_settings` e a interna `signature_default_roles` recusam com
> "permission denied" (uma função inexistente, de controle, responde "não
> encontrada"); `signature_settings` e `signature_packages` não entregam nada;
> com a chave de serviço, só contagens: 1 configuração, 34 permissões
> semeadas, 8 padrões fixados, 0 pacotes, 4 tabelas técnicas fora da
> auditoria, bucket `signature-documents` privado (10 MB, só PDF) e a coluna
> `client_guardians.email` respondendo (0341).
>
> **Código:** grupo "Assinaturas digitais" em `permissions.ts` (8 chaves, §8;
> `dependeDoBanco: false` porque aqui o banco lê a matriz);
> `src/lib/signatures/access.ts`; nomes em `auditoria-catalogo.ts` e
> `audit-labels.ts`; item **Assinaturas** no menu (`ASSINATURAS_ITEM`,
> `canViewAssinaturas`); `NOME_DA_TELA`, ajuda da tela, categoria de aviso
> `assinaturas` (por prefixo `/assinaturas`). **Cliente ZapSign**
> `src/lib/zapsign/` (`env.ts` — sandbox é o padrão; `client.ts` — Bearer,
> `User-Agent: riSZon`, timeout 20 s, 1 repetição em 5xx/429/rede, `ZapsignError`
> com `messagePt` e `logMessage` sem dado pessoal; `api.ts` — 12 funções
> tipadas, `signInBatch` só tipado; `webhook.ts` — `parseWebhook`,
> `webhookEventKey`, `webhookMatchesEnvironment`); `empresarial/zapsign.ts`
> virou reexport (`isZapsignConfigured`/`createZapDocument` mantidos).
> **Telas:** `/assinaturas` (provisória, "módulo em construção") e
> `/assinaturas/configuracoes` (parâmetros, plano, mensagem, destinatários;
> faixa dizendo se o token existe e se é sandbox/produção; Server Action com
> guarda + `logAudit` + `revalidatePath`). **Infra:** `/api/webhooks/` e
> `/api/cron/` em `PUBLIC_PATHS`; `vercel.json` só com `crons` (horária
> `15 * * * *` e mensal `0 9 1 * *`, UTC); rotas mínimas
> `/api/cron/signatures-hourly|monthly` (validam `CRON_SECRET`, respondem 204; o
> trabalho é ZS6/ZS7); `src/lib/cron-auth.ts`; `.env.example` e
> `docs/PRODUCAO-ONLINE.md` com `ZAPSIGN_API_TOKEN`, `ZAPSIGN_ENV`,
> `ZAPSIGN_WEBHOOK_SECRET`, `CRON_SECRET`. Testes: `zapsign.test.ts` (36),
> `assinaturas-configuracoes.test.ts` (11). Manual 13d + 7.2; novidades 0.373.0;
> regras da varredura em `screen-rules.mjs`.
>
> **Visto na tela (31/10/2026):** servidor local de teste (porta 3100, banco de
> treino) como `admin@example.com`: `/assinaturas` (1440px e 375px, sem rolagem
> lateral) e `/assinaturas/configuracoes` abrindo, **salvando** (plano, limite e
> destinatário gravados com `updated_by` do Admin e 1 linha em `audit_logs`) e
> relendo após recarregar; valores devolvidos ao vazio pela própria tela.
> `check:telas` (1.216 aberturas, 8 perfis): as duas telas abrem para o Admin;
> Recepção e Dentista barrados em `/assinaturas`; Gerente abre `/assinaturas` e
> é barrado em `/configuracoes`. As 5 falhas da varredura são de fora da ZS1:
> AP31 (`/indica-mais-risos/equipe/apuracao/[id]` 404) e 3 telas de
> `/financeiro/recebiveis/*` que não responderam ao Gerente (ambiente, "terminated").
> Resíduo no treino: 2 linhas de `audit_logs` (update de `signature_settings`).
>
> **O que o dono precisava fazer — feito em 31/10/2026:** ✅ (1) 0340 e 0341
> rodadas na produção (conferência acima); ✅ (2) Vercel do **treino** com
> `ZAPSIGN_API_TOKEN` da conta **sandbox** (Secret), `ZAPSIGN_ENV=sandbox` e
> `CRON_SECRET`; produção só com `CRON_SECRET` (valor diferente; o token de
> produção só na ZS8); os dois republicados. Conferido de fora: nos dois
> sites as rotas `/api/cron/signatures-hourly` e `-monthly` respondem **401**
> sem o segredo e **204** com o seu (o do treino é recusado na produção); no
> treino, `/assinaturas/configuracoes` aberta como o Admin de teste mostra
> "token configurado" e "sandbox (teste, sem validade jurídica)", versão
> 0.373.0 na barra. ⏳ (3) o dono conferir em `/admin/permissoes` o grupo
> "Assinaturas digitais" e o item **Assinaturas** no menu. **Próxima fase:
> ZS2** (modelos, PDF, envio ao paciente — já com sandbox para provar o envio).

> ## ✍️ ZS0 — PLANO DA ASSINATURA DIGITAL (ZapSign) APROVADO (31/10/2026, sem código)
>
> O dono aprovou o plano completo da integração com a ZapSign:
> `docs/assinaturas/PLANO-ZS0.md`. Vale para pacientes (contrato, TCLE,
> orçamento aprovado, autorização de imagem) e para o Risarte Empresarial
> (contrato de adesão). Decisões confirmadas por ele: o representante da
> Risarte **não** assina automaticamente (fica a tela "Minhas assinaturas
> pendentes"); o contrato de adesão sai do **funil e da ficha da empresa**;
> a RLS deste módulo **lê a `permission_matrix`** (`signature_can`, exceção à
> 0246 restrita ao módulo); as assinaturas entram na **aba Documentos** que a
> ficha do paciente já tem.
>
> **O que o plano encontrou no código e decidiu:** o esboço antigo de ZapSign
> do Empresarial (`src/lib/empresarial/zapsign.ts`, Edge Function
> `zapsign-webhook`, `empresarial.contracts`) nunca enviou nada e será
> substituído por um módulo único em `public` (`signature_*`), webhook em
> Route Handler na Vercel, PDFs gerados no servidor (`@react-pdf/renderer` +
> `pdf-lib`), cron horário/mensal na Vercel (`vercel.json`) + pg_cron diário,
> e-mail pela Resend (proposta — ainda sem chave). ⚠️ **Achado para o
> BACKLOG (AP87):** hoje todo Consultor RisLife vê todas as empresas
> (`empresarial.is_program_manager()`); o módulo de assinaturas vai travar por
> empresa/lead, o resto do Empresarial fica como está até o dono decidir.
>
> **Próximas fases, uma por sessão:** ZS1 (banco, RLS, permissões,
> configurações, cliente ZapSign em sandbox) → ZS2 (modelos, PDF, envio ao
> paciente) → ZS3 (webhook, ordem, Minhas assinaturas) → ZS4 (aba Documentos,
> visualizador, cancelar/reenviar) → ZS5 (Empresarial) → ZS6 (cron, lembretes,
> consumo) → ZS7 (painel e relatórios) → ZS8 (sandbox ponta a ponta e
> produção). ⚠️ A ZS1 começa conferindo o próximo número livre de migração: a
> **0339 já está tomada** por trabalho do core não commitado em 31/10.

> ## 🎯 0.372.0 / 0339 — A PRIORIDADE EM UM CLIQUE, E OBRIGATÓRIA NO ENVIO (31/10/2026)
>
> Pedido do dono. Cada uma das 3 listas gravava, recarregava a ficha e travava as
> outras, e o cartão podia mudar de lugar ao receber a terceira nota; um plano de
> 18 procedimentos pedia cerca de 55 escolhas. **Decisões do dono:** um clique em
> Alta (4·4·4), Média (3·3·3) ou Baixa (2·2·2), com "Ajustar notas"; repetir dentro
> do plano; lista única. **Lista:** `prioridades-do-plano.tsx`, grava por trás, sem
> recarregar nem reordenar até Concluir. **Banco (0339):** `set_plan_item_priority`
> exige as três notas e o plano editável; `gut_repeated` marca a nota repetida, que
> acompanha a origem, e nota do Planner nunca é sobrescrita; item novo herda por
> gatilho; `plan_item_lock` passa a trancar a prioridade com o plano;
> `submit_treatment_plan` recusa com `GUT_REQUIRED`, em todas as opções.
> A regra da repetição existe em `aplicarPrioridade` (gut.ts) e na 0339: mudou uma,
> muda a outra. ✅ 0339 aplicada na produção em 31/10/2026 (conferência
> 1·1·1·true·true·false·true). De fora: sem login, a porta e o envio recusam com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a chave de serviço, que não é pessoa, para em NOT_ALLOWED antes de gravar; o plano aprovado segue com as 19 notas e o devolvido com 18 procedimentos sem nota, exigidos no reenvio.

> ## 🎯 0.371.1 — A JANELA DE AGENDAMENTO NÃO CORTA MAIS A TELA (30/10/2026)
>
> OC-00008, duas queixas e duas causas. **A tela:** defeito de layout. Um botão de
> sessão não quebrava a linha e alargava a coluna da janela, que passava a rolar de
> lado, cortando a esquerda (reproduzido: conteúdo de 516px em janela de 438px). A
> linha da fase também virava colunas soltas. **As sessões antes da venda:** era o
> OC-00005, já corrigido pela 0337; o relato é da 0.369.0. Na produção, 0 sessões a
> agendar. O caso segue valendo para sessões antigas com uma já usada, que a 0337
> preservou: a produção não tem nenhuma. Outras 16 janelas têm o mesmo desenho: AP86.

> ## 🎯 0.371.0 / 0338 — QUEM APROVA E QUEM VENDE VEEM A SEQUÊNCIA (30/10/2026)
>
> OC-00006 e OC-00007. **O defeito maior não estava nos relatos:** o resumo dizia
> 19 sessões e 9h15, e a sequência do Planner dava 6 atendimentos e 7h15. Além
> disso, a 0.370.0 tinha dois furos meus: o Consultor real (papel na Franqueadora)
> recebia a sequência vazia, e a aba Plano da ficha nem aparecia para ele.
> Decisões do dono: atendimentos e horas, sem prazo em semanas; Consultor com
> totais + sequência; Coordenador com sequência aberta + odontograma; o número da
> sequência em todas as telas, inclusive na apresentação.
>
> ⚠️ **O tamanho do tratamento é `totaisDoTratamento`**: não somar
> `planned_total_minutes` para mostrar total. ⚠️ **Papel comercial mora na
> Franqueadora:** `has_role_in_clinic` sozinho não enxerga o Consultor.
>
> **Conferido:** ensaio 9/9 + 13 quebras; visto na tela do treino como Consultor
> (cockpit, desmarcar sem salvar, apresentação, aba Plano) e Coordenador (sequência
> aberta). **Não visto:** plano por dente aguardando aprovação (o odontograma foi
> visto num rascunho de teste) e um plano de sequência confirmada na negociação
> (o de teste estava Pendente). Margem da negociação segue pela soma dos itens
> (AP84). Plano sem opção principal: AP85.

> ## 🎯 0.370.0 / 0337 — ATENDIMENTOS E SEQUÊNCIA VIRAM PARTE DO PLANO (30/10/2026)
>
> OC-00005, OC-00009 e OC-00010, um caso, **três causas**: abrir a ficha gerava
> as sessões sem conferir a fase (19 na produção, cliente sem venda, e sem a
> sequência); a janela abria o plano substituído (a configuração do v2 estava
> intacta: 19 linhas); e nada exigia a sequência no envio, nem o Coordenador a
> via. Decisões SQ1–SQ4 do dono: **Confirmar** por opção (item muda = pendente);
> lista que muda na hora + juntar marcando + ordenar por prioridade; Coordenador
> e Consultor só veem; apagar só as sessões sem uso.
>
> ⚠️ **O plano que abre é `planoQueAbre`**: não escolher plano à parte.
> ⚠️ **A tela grava a lista inteira** (`gravarSequencia`), sem revalidar: era o
> recarregamento que dava a lentidão. O estado fica FORA da janela (ela desmonta
> ao fechar). ⚠️ **`submit_treatment_plan` e `topup_treatment_sessions` recriadas
> (0337):** ao recriar, levar a trava `SEQUENCE_REQUIRED` e a guarda da fase.
>
> **Conferido:** ensaio no treino 22/22 (transação desfeita) + quebras; visto na
> tela como Planner de teste (mover, juntar, recarregar, confirmar) e Coordenador
> de teste. **Não visto:** arrastar com o mouse, a visão do Consultor na ficha
> (banco provado no ensaio) e o envio pela tela (a Unidade Teste tem Coordenador
> real). E2E ajustado e **não rodado** (limpa o treino). Resíduo no treino:
> "Teste do portão 2", Opção A com sequência confirmada e 2 selantes juntos.

> ## 🎯 0.369.0 — O PRONTUÁRIO REORGANIZADO (28/10/2026, sem migração)
>
> O dono abriu a ficha e viu "muita informação misturada" e o PPR+ dito três
> vezes (uma invisível no escuro). O topo virou: cabeçalho enxuto → painel
> **Precisa de atenção** (uma linha por aviso, botão da ação ao lado:
> decisão, alertas da anamnese, anamnese a preencher, QC, atraso, cadastro
> incompleto; some vazio) → faixa **Programas e tratamentos** (PPR+,
> Ortodontia, Empresarial em mini-cartões, a situação dita uma vez) → abas em
> quatro grupos (Pessoa, Clínico, Tratamento, Dinheiro), **abrindo na aba do
> papel** (`abaInicialDoProntuario`, com teste). Desenvolvimento Clínico com a
> evolução primeiro; odontograma e plano recolhidos. Tons com modo escuro
> centralizados em `src/lib/tons.ts`. Nomes e ids das abas intactos (E2E e
> `aviso-abre-na-aba` dependem). ✅ Visto na tela nos dois modos (servidor
> local 3100 + banco de treino). EV-259.

> ## 🎯 0.368.0 / 0336 — ORTODONTIA (ORTO2): OS AVISOS DA ROTINA DIÁRIA (28/10/2026)
>
> A rotina `ortho_daily_alerts` (0335) ganhou os quatro avisos do caso, **um
> por caso, assunto e fato** (`ortho_case_notices`): manutenção vencida sem
> agendamento (régua O4, **uma por vez**) e falta na última → Recepção e
> Gerente; reavaliação/controle vencido → Coordenador e o ortodontista do
> caso; mensalidade atrasada → Gerente e Financeiro — e a rotina marca a
> atrasada sozinha. Sem tela nova (link da ficha; categoria Ortodontia).
> ✅ **0336 aplicada nos dois bancos** (treino reaplicada, idempotente;
> produção em 28/10/2026, conferência 1·2·1·1·1); ensaio em transação
> desfeita **14/14**; push 78662ae feito depois da migração. EV-258. Com isto, o
> módulo de Ortodontia do pedido de 27–28/10 está completo, salvo o ORTO4
> (emissão pelo ASAAS, com as integrações).

> ## 🎯 0.367.0 / 0335 — ORTODONTIA (ORTO9): MENSALIDADES POR LOTE (28/10/2026)
>
> Última etapa do pedido de 28/10/2026 (ORTO-PLANO §5 — fecha R1–R13).
> **R7/R8:** `ortho_billing_batches` — ao iniciar o tratamento (ou abrir já
> em tratamento) as N mensalidades do acordo nascem de uma vez
> (`_ortho_emit_batch`; competência mês a mês; nunca antes do mês atual);
> `ortho_generate_charges` pula quem tem lote; a **rotina diária**
> `ortho_daily_alerts` (cron 11:00) avisa Gerente + Financeiro a 60/30/15
> dias do fim e quando vence, um aviso por marco (`ortho_notices`); na ficha,
> **"Emitir novas mensalidades"** (`ortho_decide_batch` renovar → lote novo
> no mês seguinte, valor sugerido com o reajuste anual — Q2) ou **"Não será
> necessário"**. **R1/Q6:** baixa com **data do pagamento**
> (`ortho_mark_charge_paid` +`p_paid_on`): até o vencimento, o desconto de
> pontualidade entra e o razão vale o líquido (volta ao cheio ao desfazer).
> **R9/Q5:** situação **suspenso** (com motivo, nunca automático; previstas
> param, mensalidades seguintes saem, lotes encerram; retomar ou interromper).
> **R9:** termo com lote, renovação, pontualidade, reajuste e suspensão.
> ✅ **0335 APLICADA nos dois bancos** (o dono rodou na produção em
> 28/10/2026; conferência 2·4·1·4·1·1·1, como esperado) e só então o push
> `e608fd2` saiu (três assinaturas mudaram; o app lê `ortho_billing_batches`).
> No treino reaplicada, idempotente; ensaio em transação desfeita **28/28**.
> Não visto na tela. **ORTO2 segue pendente** (a rotina existe; faltam os outros avisos nela).
> EV-255 a EV-257.

> ## 🎯 0.366.0 / 0334 — ORTODONTIA (ORTO8): DO COMERCIAL AO CASO (28/10/2026)
>
> Terceira etapa do pedido de 28/10/2026 (ORTO-PLANO §5). **R5/R7/Q4:** o
> Consultor fecha o **acordo ortodôntico** na negociação
> (`plan_negotiation_ortho`: mensalidade, lote de N mensalidades, forma de
> emissão, dia, pontualidade, contenção — bloco "Acordo ortodôntico" no painel
> da negociação); os **limites** da ortodontia (mensalidade mínima,
> pontualidade máxima, na `ortho_settings`) entraram em
> `evaluate_negotiation_rules` → fora deles, `aguardando_autorizacao` do
> Gerente. **R2/R4:** `commercial_close_step` → `_ortho_open_from_sale`: o
> caso **nasce no fechamento** (aguardando início, origem `venda`, proposta do
> Planner + acordo do Consultor, sem ortodontista) e avisa Gerente, Coordenador
> e Recepção (categoria **Ortodontia** no sino). **"Novo caso" saiu**;
> `ortho_create_case` exige venda fechada; **caso legado** (Q1:
> `ortho_create_legacy_case`, porta `legacy_entry_enabled` só do Admin,
> `ortho_cases.origin`). Painel "Aguardando início" com/sem horário, Atenção
> e cartão no Início (`loadStartAppointments`). ✅ **0334 APLICADA nos dois
> bancos** (o dono rodou na produção em 28/10/2026; conferência
> 4·1·4·1·1·1·0, como esperado) e só então o push `87a51bc` saiu (assinaturas
> novas + tabelas novas lidas pelo app). No treino reaplicada, idempotente;
> ensaio em transação desfeita **24/24**. Não visto na tela. EV-252 a EV-254.

> ## 🎯 0.365.0 / 0333 — ORTODONTIA (ORTO7): DO CLÍNICO AO PLANO (28/10/2026)
>
> Segunda etapa do pedido de 28/10/2026 (ORTO-PLANO §5). **R3:** o
> Coordenador **indica** ortodontia na rodada aberta da avaliação/reavaliação
> (`clinical_evaluations.ortho_indicated/_note/_by/_at`,
> `set_evaluation_ortho_indication`; bloco no passo do exame do cockpit); o
> Planner vê o cartão **"Ortodontia indicada"**. **R3/R5:**
> **`treatment_plan_ortho`** (uma por opção: tipo, meses de referência,
> intervalo, contenção final, obs; `save/delete_plan_option_ortho` — Planner ou
> titular, só com o plano editável; aprova junto com a opção; bloco "Proposta
> ortodôntica" no editor); o orçamento impresso usa a proposta (origem
> `proposta`); `ortho_create_case` herda tipo/meses/intervalo da opção da
> venda e Novo caso pré-preenche. **R6/R10:** `orthoClauses` — prazo como
> referência; "quem inicia" (ou "a ser designado pela clínica") + outro da
> equipe pode continuar; contenção prevista. **Q3:** `ortho_appointment_sync`
> — caso sem ortodontista + instalação/sessão com dentista da unidade → ele
> assume (`ortodontista_definido`); `ortho_update_case` registra a troca
> (`ortodontista_alterado`). ✅ **0333 APLICADA nos dois bancos** (o dono
> rodou na produção em 28/10/2026; conferência 4·1·3·1·1·1, como esperado) e
> só então o push `f0dae5f` saiu (o carregador do plano embute
> `treatment_plan_ortho`). No treino reaplicada, idempotente; ensaio em
> transação desfeita **24/24**. Não visto na tela. EV-249 a EV-251.

> ## 🎯 0.364.0 / 0332 — ORTODONTIA (ORTO6): A TELA DO ORTODONTISTA (28/10/2026)
>
> Primeira etapa do pedido de 28/10/2026 (ORTO-PLANO §5: regras R1–R13, ordem
> ORTO6→ORTO9 e decisões Q1–Q8 aprovadas pelo dono). **R13:** o dentista não
> vê valor — o dinheiro do caso saiu de `ortho_cases` para a irmã
> **`ortho_case_terms`** (regra de linha `ortho_can_see_money`), `ortho_charges`
> e `ortho_settings` só para quem vê dinheiro; o app embute a irmã
> (`CASE_TERMS_EMBED`) e esconde valor no selo do prontuário, na lista e na
> ficha; o histórico do caso perdeu o valor da contenção. **Q8:** o
> **Coordenador vê** (não dá baixa). **R11:** a evolução vai também para o
> **Desenvolvimento Clínico** (`_ortho_mirror_evolution`: atualiza a aberta,
> adendo na trancada ou quando o atendimento já tem anotação — 0315). **R12:**
> alertas da anamnese e botões "Planos de tratamento"/"Desenvolvimento
> clínico" na ficha. **Achado e corrigido:** `_ortho_complete_maintenance`
> quebrava sem procedimento de manutenção (`v_rate`), inclusive pela agenda.
> ✅ **0332 APLICADA nos dois bancos** (o dono rodou na produção em
> 28/10/2026; conferência 1·0·0·1·1·1·0, como esperado) e só então o push
> `a2ee907` saiu (o app lê a tabela irmã em toda tela da Ortodontia). No
> treino reaplicada, idempotente; ensaio em transação desfeita **30/30 com a
> regra de linha valendo**. Não visto na tela. EV-246 a EV-248.

> ## 🎯 0.363.0 / 0331 — ORTODONTIA: CONTENÇÃO, QUEM DÁ BAIXA E AS FALTAS NO PRAZO (28/10/2026)
>
> As decisões O1, O2 e O3 do dono. **O1:** a mensalidade vai até a **entrega
> das contenções**, que **finaliza** o tratamento (`finished_at`) e abre o
> **acompanhamento** (`contencao` mudou de sentido); a contenção pode ser
> **cobrada** (configuração rede → unidade: liga, valor, condição; copiada
> para o caso; `ortho_charges.kind = 'contencao'` na 1.1.04, renomeada
> "Ortodontia — mensalidades e contenções"). **O2:** a baixa é do **Gerente**
> e do **Financeiro da Franqueadora** (Recepção e Franqueado só veem;
> `ortho_can_settle` + matriz). **O3:** mantido; **cada falta prorroga o
> término em um intervalo** (`extension_days` por gatilho; o cronograma ganha a
> vaga) e as telas mostram a **assiduidade**. Tudo no termo. ✅ **0331
> APLICADA nos dois bancos** (o dono rodou na produção em 28/10/2026;
> conferência 1·6·3·1·0·1·1); no treino via `migrar:teste` + reaplicada,
> idempotente; ensaio em transação desfeita **37/37**. Achado no ensaio e corrigido: reabrir um caso
> depois da entrega colidia o `seq` do cronograma (`ortho_plan_maintenances`
> conta as canceladas). EV-243 a EV-245.

> ## 🎯 0.362.0 / 0330 — A HORA CLÍNICA CALCULADA + COMPARAÇÃO NA REDE (27/10/2026)
>
> Pedido do dono. Decisões HC1–HC4 (as quatro como recomendado): hora clínica
> = custo fixo ÷ (horas de cadeira × ocupação esperada, padrão 80%); últimos 3
> meses fechados; o digitado vira "valor provisório" e vale só sem dados; a
> depreciação entra. A conta mora em `src/lib/finance/hora-clinica.ts` (pura)
> e a leitura em `hora-clinica-db.ts` — UMA leitura para Precificação,
> negociação, venda direta e Painel da rede (aba nova **Hora clínica**). O
> banco entrega só o custo fixo do mês (`clinic_fixed_costs_by_month`, 0330,
> mesmo recorte do Ponto de equilíbrio); as horas são as do Planejamento
> Anual. A hora calculada NÃO se grava (envelheceria). ✅ **0330 APLICADA nos dois bancos** (o dono rodou na produção em 27/10/2026; conferência 1·80·1·false; conferido de fora: sem login a função do custo fixo recusa com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a rede tem ocupação de 80%; Cambé e Londrina não têm custo fixo lançado em jul–set/2026 — as duas seguem no valor provisório até o Financeiro ser usado).
> AP82 (leitura por unidade). EV-240 a EV-242.

> ## 🎯 0.360.0 / 0328 — DE ONDE SAI O DESCONTO DO PACOTE (27/10/2026)
>
> Pedido do dono (GP9): igual em todos / de um procedimento só / o preço de
> cada um. % próprio por procedimento (4 casas, para fechar no centavo), na
> mesma `plan_item_group_percent`; `save_procedure_group` recriada para não
> apagar a distribuição. ✅ **0328 APLICADA nos dois bancos** (o dono rodou na produção em 27/10/2026; conferência 4·1·1·1; conferido de fora: sem login a porta da distribuição recusa com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a chave de serviço, que não é Admin, para em PRICE_NOT_ALLOWED; a produção tem 4 grupos, 12 procedimentos em grupos, nenhum ainda com percentual próprio — todos seguem "igual em todos"). EV-234.

> ## 🎯 0.359.0 (sem migração) — A MARGEM DA VENDA = A DA PRECIFICAÇÃO (27/10/2026)
>
> Pedido do dono (fecha o AP80): o alerta de margem da negociação e da venda
> direta conta repasse, cadeira, material/lab e imposto + taxa média, pelas
> fontes da Precificação (`custos-da-margem{,-db}.ts`). Compra parcial: os
> custos novos só dos aceitos; o repasse estimado ainda conta todos (AP81).
> EV-233.

> ## 🎯 0.358.0 (sem migração) — MARGEM MÍNIMA NA PRECIFICAÇÃO (27/10/2026)
>
> Pedido do dono: o preço normal se mede pela margem desejada; o mínimo, pela
> margem mínima. ⚠️ Decisão do dono: a mínima é a MESMA do alerta de margem da
> negociação (`commercial_rules.min_margin_percent`) — antes sem tela e vazia
> nos dois bancos; salvar na Precificação liga o aviso. AP80: o alerta não
> conta cadeira nem imposto. EV-232.

> ## 🎯 0.357.0 (sem migração) — PRECIFICAÇÃO NO PREÇO MÍNIMO + FILTRO PELA MARGEM (27/10/2026)
>
> Pedido do dono. A Precificação mostra a margem no preço normal e no mínimo
> (linha, tabela lado a lado, níveis) e filtra: na margem ou acima / abaixo /
> abaixo no mínimo / sem preço. Regra pura em `pricing-simulator.ts`
> (`margemNoPreco`, `lerMargem`, `passaNoFiltroDaMargem`). De carona, os
> percentuais da tela passaram a sair com vírgula. EV-231.

> ## 🎯 0.356.0 / 0327 — O MÍNIMO DO PROCEDIMENTO TRAVA A NEGOCIAÇÃO (27/10/2026)
>
> Pedido do dono (fecha o "mínimo" do AP79). Abaixo do preço mínimo, a
> negociação vai para autorização do Gerente, pelo caminho do teto
> (`_negotiation_procedure_floor` + `evaluate_negotiation_rules` recriada).
> PM1: item que o grupo precificou segue o grupo. PM2: vale o menor entre o
> mínimo da rede e o preço da unidade. ✅ **0327 APLICADA nos dois bancos** (o dono rodou na produção em 27/10/2026; conferência 1·1·1; conferido de fora: sem login a regra interna e a regra da negociação recusam com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a chave de serviço lê vazio para negociação inexistente, sem gravar; a produção tem 16 procedimentos com preço mínimo — passam a travar — e 0 negociações). EV-230.

> ## 🎯 0.355.0 (sem migração) — REPASSE EM % DO PREÇO E DO MÍNIMO (27/10/2026)
>
> Pedido do dono: o repasse mostra o percentual sobre o preço normal e sobre o
> preço mínimo, no procedimento (cartão, níveis, formulário) e no grupo (tabela
> do repasse com a coluna Mínimo). Conta única `textoDosPercentuais`
> (`repasse-percentual.ts`). De carona, defeito meu da 0.354.0: total do
> pacote dizia "R$ 0,00 · 0%" quando nenhum item tinha repasse. EV-229.

> ## 🎯 0.354.0 / 0326 — MÍNIMO, REPASSE E VÍNCULO RÁPIDO NOS GRUPOS (27/10/2026)
>
> Pedido do dono. Decisões GP7–GP8 (`docs/procedimentos/GRUPOS-PLANO.md` §7):
> o **preço mínimo** do grupo (em % da tabela) **trava a negociação** — abaixo
> dele, autorização do Gerente, pelo mesmo caminho do teto
> (`evaluate_negotiation_rules` recriada + `_negotiation_package_floor`).
> Repasse por nível no cartão do grupo, em % do preço no pacote; e no cartão do
> procedimento, a linha **Grupos** e o botão **Vincular a grupo**. Achado: o
> mínimo do PROCEDIMENTO não trava nada hoje. ✅ **0326 APLICADA nos dois bancos** (o dono rodou na produção em 27/10/2026; conferência 1·2·1·0; conferido de fora: sem login a porta do preço e mínimo e a regra interna recusam com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a chave de serviço, que não é Admin, para em PRICE_NOT_ALLOWED; a produção tem 1 grupo, já com −33,33% de pacote e sem mínimo, e 0 negociações). EV-228.

> ## 🎯 0.353.0 / 0325 — PREÇO DE PACOTE NOS GRUPOS (pedido do dono, 27/10/2026)
>
> O Admin Master define desconto ou acréscimo por grupo de procedimentos
> (percentual ⇄ total). Decisões GP4–GP6 (`docs/procedimentos/GRUPOS-PLANO.md`
> §6): vale **no plano** (o item lançado pelo grupo entra com o catálogo
> ajustado), o grupo guarda o **%**, e o paciente vê **"de … por …"** no
> orçamento e na apresentação. ⚠️ Três regras mudaram de propósito (o dono foi
> avisado): o grupo ganhou ajuste; o preço do item é o catálogo AJUSTADO; e
> acréscimo no plano existe só por esta via. Quem calcula é o banco (trava do
> item e envio do plano). ✅ **0325 APLICADA nos dois bancos** (o dono rodou na produção em 27/10/2026; conferência 2·3·2·0; conferido de fora: sem login a porta do preço recusa com "permission denied" (uma função inexistente, de controle, responde "não encontrada"); a chave de serviço, que não é Admin, para em PRICE_NOT_ALLOWED; a coluna nova responde — a produção tem 1 grupo, sem ajuste, e 0 itens com "de"). EV-227.

> ## 🎯 0.352.0 (sem migração) — REPASSE EM R$ OU EM % (pedido do dono, 27/10/2026)
>
> No cadastro do procedimento e no repasse por nível, o repasse ao dentista
> se digita em R$ **ou** em % do preço padrão, e o outro aparece ao lado.
> Decisões do dono: **grava em R$** (o % é calculadora; reajuste de preço não
> muda o repasse — regra do FIN5) e o par vale no **cadastro + por nível**
> (a tabela de Financeiro › Repasses e a comissão em massa ficaram como
> estavam). Defeito de texto corrigido junto: a lista mostrava "10% + R$
> 50,00", mas o repasse paga só o valor. Regra única em
> `src/lib/finance/repasse-percentual.ts` (tela e servidor). EV-226.
> Achados: AP77 (comissão em massa) e AP78 (aviso do campo de busca).

> ## 🎯 0.351.0 (sem migração) — MARCA DA APRESENTAÇÃO COMERCIAL (OC-00135/OC-00136, 27/10/2026)
>
> A recepção confundia o paciente do comercial com o da clínica ao confirmar
> e dar chegada. **As agendas continuam JUNTAS** (regra da rede, reafirmada
> pelo Admin: a recepção acompanha a apresentação de perto). O que mudou é o
> cartão: contorno fúcsia + ícone + tipo em fúcsia, e o selo **Comercial** no
> Atendimento (`src/components/marca-comercial.tsx`). Fúcsia por ser a
> matiz livre nas situações da agenda e nas etapas do Atendimento. A agenda
> da rede trocou o destaque dourado pela mesma marca. EV-225.

> ## 🎯 0.350.0 / 0324 — GRUPOS DE PROCEDIMENTOS (pedido do dono, 27/10/2026)
>
> Lançar vários procedimentos de uma vez no plano ("implante + prótese sobre
> implante", "canal + restauração"). Plano e decisões GP1–GP3 em
> `docs/procedimentos/GRUPOS-PLANO.md` (todas como recomendado): **Admin
> Master e Planner** criam (grupos da rede), o item lançado leva a
> **etiqueta** do grupo, orçamento e apresentação **item a item**. ⚠️ **O
> grupo é ATALHO, não procedimento:** sem preço, repasse, kit nem regra de
> dente; cada linha vira item normal pelas travas de sempre (0306 preço,
> 0311 dente). A ordem do grupo importa (o que prepara o dente vem antes) e o
> lançamento é UMA gravação, dente a dente. Regra pura em
> `src/lib/procedimentos/grupos.ts`. ✅ **0324 aplicada na produção e no treino** (conferência 2·1·3·1·2, 27/10/2026). EV-224.

> ## 🎯 0.349.0 (sem migração) — MEDALHAS DE CERTIFICAÇÃO (OC-00133, 26/10/2026)
>
> Sugestão do Coordenador de Londrina + pedido do Admin (ver na lista de
> Risartanos quem é certificado em quê, para remanejar ou cobrir). Plano e
> decisões M1–M4 em `docs/certificacao/OC-00133-PLANO.md` (todas como
> recomendado): **só certificação** (meta fica para depois — R4), **gestores +
> a própria pessoa** (a RLS da 0273, sem migração), **selo + filtro "Certificado
> em…"**, função antiga **à vista, mais clara**. ⚠️ **Uma regra só**
> (`src/lib/conquistas.ts`) para a lista, as duas fichas e o Início;
> `StaffAccess` ganhou `roles` (funções de hoje). Leitura que falha AVISA
> (`certificacoesLidas`), nunca "sem medalha". EV-223.

> ## 🎯 0.348.1 (sem migração) — CERTIFICAÇÃO: DOIS ITENS QUE NUNCA CONTAVAM (OC-00134, 26/10/2026)
>
> Relato do Coordenador de Londrina: preenchia as fichas de anamnese e a
> missão não andava. **Defeito, não regra:** `anamnese_clinica` contava
> `clinical_anamnesis` (a tela antiga; `saveAnamnesis` não tem quem chame).
> Agora conta `anamnesis_fills.filled_by` / `filled_at`, só para o
> Coordenador (o Dentista saiu: não grava ficha). Varredura dos 88 (pedido do
> Admin): `lancamentos_razao` contava `source_type=manual`, que nada grava →
> `bank_transaction` (o Lançar da Conciliação). ⚠️ **Existir não é ser
> gravado:** o `check:indicadores` agora lista o indicador NUNCA preenchido
> no treino (16 hoje, todos com tela que grava, conferidos). EV-222.

> ## 🎯 0.348.0 / 0323 — COMPRAS: QUEM PEDIU E OS AVISOS (OC-00129 + OC-00130, 26/10/2026)
>
> Dois relatos do Admin Master (Cambé, no TREINO), um caso. **OC-00130 era
> defeito de tela:** a lista não mostrava quem pediu nem a hora (o banco
> sempre gravou `created_by`/`sent_by`). **OC-00129 NÃO era defeito da
> aprovação:** "Enviada" = esperando rodada; a aprovação só nasce quando a
> rodada FECHA (0241). A PC-000020 nunca entrou em rodada e a PC-000018 está
> numa rodada aberta — e nenhum aviso de Compras jamais existiu no sino. A
> causa comum: o fluxo não dizia a ninguém de quem era a vez.
> **0323:** `purchase_request_authors` (nome + função, com a régua de leitura
> da lista — `profiles` só mostra colegas); `send_purchase_request` avisa
> Comprador + Financeiro da Franqueadora + Admin Master (decisão do dono);
> `close_purchase_round` avisa quem aprova por unidade (régua da 0294; sem
> ninguém, o Admin). Avisos dentro da função do ato (mesma transação).
> Tela: linha "Pedida por / Enviada por", situação por lista
> (`requestStage`), faixa **Aprovar agora** na trilha, quem enviou na Mesa,
> categoria Compras no sino (pelo link). Código antes da migração: sem a
> função, a lista abre e diz "não foi possível ler" no nome.
> ✅ 0323 aplicada no treino (duas vezes, idempotente) + ensaio desfeito com
> 7 conferências (achou um `brl(numeric)` antes de ir ao dono). ✅ **0323 APLICADA
> NA PRODUÇÃO em 26/10/2026** (o dono; conferido de fora, sem login: as três
> funções recusam com "permission denied" e a nova existe — a de controle
> responde "não encontrada"). Não visto na tela: a faixa (o treino não tem
> item para aprovar).

> ## 🎯 0.347.0 / 0322 — METAS SMART, ETAPA M5 (25/10/2026)
>
> Plano §9e (R1–R5). **Modelos no banco** (`goal_templates`; os 8 da M4 são a
> semente e `modelos.ts` ficou como semente + RESERVA quando a 0322 não está
> no banco — `lerModelos` cai nela). Gravar só pela porta
> (`goal_template_save`, Admin e Franqueadora). **Relatório de resultados**
> (`/metas/resultados` + planilha pelo gerador do Financeiro): lê o resultado
> CONGELADO por `goal_results_report` (só percentuais; pessoas só para quem
> pode editar a meta + o próprio); a conta dos quadros em `resultados.ts`.
> **Duplicar** = `/metas/nova?de=<id>` com `periodoSeguinte`. Aba **Metas** no
> sino pelo LINK (`categorizeNotification(title, link)`), não pelo título.
> ✅ **0322 APLICADA na produção em 25/10/2026** (o dono; `audit_attach_all`
> = 1; conferido de fora: sem login as 4 funções recusam, a chave de serviço
> para em GOAL_NOT_ALLOWED, os 8 modelos estão semeados e não aparecem sem login).

> ## 🎯 0.346.0 / 0321 — METAS SMART, ETAPA M4 (24/10/2026)
>
> Plano §9d (Q1–Q5). ⚠️ **AVISO DE META NASCE PELA PORTA DO BANCO**
> (`_goal_notify`, padrão da 0316): a tela nunca grava em `notifications`;
> `goal_notices` (fora da auditoria) garante uma vez por (meta, evento,
> chave). A rotina da madrugada (`goals_daily_run` → `_goals_daily_notices`)
> manda os avisos; "publicada" sai de `goal_publish`. Nenhum aviso com R$
> (D3). Metas `in_app` (cadeira) não têm "atrás do ritmo" nem "atingida antes
> do prazo" (Q2). **Modelos no código** (`src/lib/metas/modelos.ts`, régua em
> `metas.test.ts` contra o catálogo). Alvo sugerido = base ±10%
> (`alvoSugerido`). Ranking pelo % do alvo de cada um (`posicao`, empate
> divide o lugar; no limite, menos é melhor) — o % por unidade mora em
> `percentuaisDasUnidades`, usado pela ficha E pelo Início. Recompensa é texto
> (Q5). `my_goal_ids` devolve a finalizada atingida por 7 dias (troféu no
> Início). ✅ **0321 APLICADA na produção em 24/10/2026** (o dono; conferido
> de fora: sem login as funções novas recusam, as colunas e a tabela existem,
> a tabela está fora da auditoria; a produção tem 0 metas).

> ## 🎯 0.345.0 / 0320 — METAS SMART, ETAPA M3 (24/10/2026)
>
> Plano §9c (O1–O7). 13 indicadores novos (42 no total). ⚠️ **Indicador
> MEDIDO NO CÓDIGO** (`in_app`/`noApp`): ocupação e horas ociosas da cadeira
> usam `lerBaseDasHoras` + `montarQuadro` do Planejamento Anual
> (`src/lib/metas/medicao-no-app.ts`, lido com a chave de serviço depois que a
> RLS mostrou a meta); o banco não mede, a rotina não encerra, e o final é
> gravado pelo servidor em `goal_record_app_final` (só service_role) na
> primeira abertura depois do fim. Unidade nova `hours` (minutos no banco).
> Margens e PE reusam `dre_lines`/`breakeven_lines_raw` e repetem as somas de
> `buildDre`/`buildBreakeven`. ⚠️ **`dre_lines` ganhou porta**
> (`_dre_lines_raw`) — a guarda escondida fazia a "receita faturada" da M2
> (já na produção) congelar em zero: **a 0320 precisa ir para a produção**.

> ## 🎯 0.344.0 / 0319 — METAS SMART, ETAPA M2 (23/10/2026)
>
> Plano §9b (N1–N7). 16 indicadores novos (29 no total) e o recorte por
> especialidade nas vendas. Dois TIPOS novos: **fotografia** (`point` —
> inadimplência, vidas do Riso+; foto diária em `goal_daily_values` pela
> rotina; resultado = valor do último dia; só período inteiro) e **limite**
> (`can_decrease` — soma de "no máximo"; o percentual é o USO do limite, em
> `percentual(…, limite)` e `_goal_percent`, que são espelhos). `money` no
> banco = "dado financeiro" (a taxa de inadimplência entra — N7); no código o
> campo virou `financeiro`. ⚠️ **`clinic_overdue_rate` ganhou porta** (padrão
> 0282): a conta mora em `_clinic_overdue_rate_raw`; a porta mantém a guarda —
> sem isso a rotina e o participante sem financeiro liam vazio. Exemplos no
> treino (Unidade Teste): MT-00011 a MT-00013.

> ## 🎯 0.343.0 / 0318 — METAS SMART, ETAPA M1 (23/10/2026)
>
> Plano e decisões D1–D9: `docs/metas/METAS-PLANO.md`. Rotas `/metas`,
> `/metas/nova`, `/metas/[id]`, `/metas/[id]/editar`; cartão "Minhas metas"
> no Início; item Metas no menu. ⚠️ **Indicador é código, meta é dado:** os
> 13 indicadores da M1 são ramos de `_goal_measure_raw` e o catálogo da tela é
> `src/lib/metas/indicadores.ts` — `metas-catalogo.test.ts` reprova se os dois
> divergirem (acrescentar indicador = migração nova que redefine
> `_goal_indicator_meta` E `_goal_measure_raw` + a entrada no catálogo).
> Grava só por `goal_save`/`goal_publish`/`goal_change_status`; lê por
> `can_view_goal` (RLS) e `goal_measure` (aplica a D3: R$ vira percentual
> para quem não vê o financeiro de TODAS as unidades da meta). Resultado
> congelado em `goal_results` pela rotina `risarte-metas-diaria` (02:20).
> Regras puras em `src/lib/metas/regras.ts` e `resumo.ts`; `valorDe` e
> `alvoDoSujeito` têm ESPELHO no banco (`_goal_value`, `_goal_subject_target`).
> ⚠️ **Limite conhecido:** o participante sem acesso ao financeiro lê o ALVO
> em R$ pela API (a coluna está na tabela `goals`); o realizado não. Exemplos
> no treino, só na Risarte Unidade Teste: MT-00006 e MT-00007.

> ## 🏦 0.342.0 / 0317 — AP51: EM QUAL CONTA O DINHEIRO ENTROU (22/10/2026)
>
> ⚠️ **Todo lançamento com dinheiro tem conta** (`financial_entries.bank_account_id`),
> decidida por UM gatilho (`financial_entry_bank_account`): estorno = o
> original; a escolha da tela (portas `*_to`/`*_from`, que limpam a escolha);
> a linha do extrato; taxa da adquirente = o recebimento; sem escolha, dinheiro
> → Caixa e o resto → a principal. **Casar com o extrato move o lançamento para
> a conta da linha.** O Caixa (tipo `caixa`) nasce sozinho; a principal é
> `bank_accounts.is_default`. A regra em TS é `conta-do-dinheiro.ts`.
> DRE, Fluxo de caixa e Painel da rede não mudam.

> ## 🔔 0.341.2 / 0316 — AP58: OS AVISOS QUE O BANCO RECUSAVA (22/10/2026)
>
> A tabela de avisos não tem regra de gravar (de propósito); duas ações da tela
> gravavam direto e o banco recusava em silêncio: o motivo da devolução ao
> Coordenador (que se perdia) e a adesão ao PPR+. ⚠️ **Aviso nasce pela porta
> do banco** — `notify_case_returned` e `notify_ppr_membership_created`
> (0316); régua `avisos-pela-porta-do-banco.test.ts`. Checklist das
> pendências abertas no topo do `docs/BACKLOG.md`.

> ## 📊 0.341.1 — OC-00122: AS ABAS DO PAINEL DA REDE EM COLUNAS (22/10/2026, sem migração)
>
> Cada aba por área virou tabela, com a linha **Rede** no topo nas mesmas
> colunas das unidades, "% da rede" na coluna principal (`participacao` em
> `network-areas.ts`) e nome fixo ao rolar de lado no celular (decisões do
> dono). Só apresentação: nenhuma conta mudou.

> ## 📊 0.341.0 — OC-00121: O PAINEL DA REDE POR ÁREA (22/10/2026, sem migração)
>
> Abas Contas a pagar · Recebíveis · Fluxo de caixa · DRE no Painel da rede,
> com o total da rede e as unidades na ordem de atenção, cor + frase
> (`src/lib/finance/network-areas.ts`). ⚠️ **Sem função nova no banco** (o
> plano previa duas): cada unidade é lida pelas MESMAS tabelas e funções da
> tela dela e somada pelas MESMAS funções puras — o número bate por
> construção. O fluxo de caixa são 2 chamadas por unidade (AP68). DRE pela
> margem contra a margem PONDERADA da rede (K3). **Abrir na unidade** troca a
> unidade ativa e abre o relatório do mesmo assunto/mês; a marca
> `risarte_veio_da_rede` traz a faixa **Voltar para a rede**, que devolve à
> franqueadora de onde se saiu.

> ## 💼 0.340.1 — OC-00120: FINANCEIRO DA FRANQUEADORA NAS UNIDADES (21/10/2026, sem migração)
>
> O "Trabalhar na clínica" do Financeiro da Franqueadora passa a listar as
> unidades do ESCOPO dele (`src/lib/finance/escopo.ts`, ligado em
> `getSessionContext`), sem função nelas. A regra (§8b) e o banco (0185) já
> deixavam; faltava a tela — o financeiro é por unidade ativa.

> ## 🦷 0.340.0 / 0315 — ODONTOGRAMA OD6: O PRONTUÁRIO (21/10/2026)
>
> ⚠️ **A evolução tranca ao concluir o atendimento** (sem atendimento, no fim
> do dia) — no BANCO; depois, só **adendo** com motivo (`add_progress_addendum`).
> ⚠️ **Documento clínico e anamnese não mudam** no banco. **Linha do tempo
> clínica** na ficha + o odontograma de um dia do passado (`odontogram_session_history`
> + `src/lib/odontograma/historico.ts`). **Prontuário completo**
> (`/prontuario-completo/[registro]`): Admin e Gerente, com motivo
> (`clinical_record_exports`), fotos impressas, link de 24 h, tudo auditado.

> ## 🦷 0.339.0 / 0314 — ODONTOGRAMA OD5: A EXECUÇÃO (20/10/2026)
>
> A sessão herda o dente do item (leitura própria `odontogram_sessions` — o
> dentista não lê o plano). ⚠️ **Feito = TODAS as sessões do item concluídas**
> (H1); o efeito entra em azul e **resolve o achado "a tratar"** do mesmo
> lugar decidido antes (H2) — calculado, nunca gravado; a régua do plano
> (`_tooth_current_conditions`) soma o feito. O dentista **sugere preso à
> sessão**, o Planner decide (H3). ⚠️ **Evolução e baixa:** Dentista;
> Coordenador só no atendimento dele (H4); o titular no lugar de qualquer
> Admin (D6). ⚠️ **AP65 corrigido:** a guarda da conclusão (0176) deixava
> passar qualquer dentista quando ninguém tinha chamado (nulo).

> ## 🦷 0.338.0 / 0313 — ODONTOGRAMA OD4: APRESENTAÇÃO, ACEITE POR DENTE E ORÇAMENTO (20/10/2026)
>
> Slide "O seu odontograma" e proposta por dente; "Mostrar alternativa" (G1,
> abre na principal); anotações do Coordenador fora da tela do cliente e do
> Gamma (G4). Negociação com o dente em cada caixinha e o odontograma do
> aceite (tocar alterna os itens do dente; fora = cinza tracejado). **Novo:
> orçamento impresso** `/orcamentos/[negociação]` (G3: é o papel assinado até
> vir o contrato do dono), com validade da regra comercial (G2: 15 dias,
> configurável rede → unidade). ⚠️ **Versão nova aprovada encerra a negociação
> ABERTA da anterior** ("substituída"); venda aceita não muda; sessões sem venda
> não saem de plano substituído. Pura e testada: `src/lib/odontograma/aceite.ts`,
> `src/lib/orcamento.ts`.

> ## 🦷 0.337.0 / 0312 — D6 NO PLANO + ACHADO A TRATAR EM VERMELHO (20/10/2026)
>
> ⚠️ **Montar/enviar o plano = Planner OU titular** (`is_owner`), no banco e na
> tela; o Admin que não é o titular VÊ (com preço). ⚠️ **Vermelho = a realizar
> OU achado a tratar** (`dental_conditions.needs_treatment`, configurável).
> A conta de teste do Planner teve a porta aberta no treino (OK do dono).

> ## 🦷 0.336.0 / 0311 — ODONTOGRAMA OD3: O PLANO POR DENTE (20/10/2026)
>
> Cada item do plano diz onde acontece (dente + faces, ou região/arcada); um
> item por dente (F4). ⚠️ **Forma recusa, situação pede motivo** (F1) — o
> banco confere (`plan_item_location_check`), a tela avisa antes
> (`src/lib/odontograma/plano.ts`). ⚠️ **Plano enviado/aprovado é trancado no
> BANCO** (AP62): mudar = nova versão; a anterior fica substituída quando a
> nova é aprovada (F2). ⚠️ **O envio exige diagnóstico definido (E2) e congela
> o preço do dia (F3).** O "Reabrir para edição" saiu. D7 aplicado (Gerente
> vê preço; Coordenador só totais, inclusive na Apresentação).

> ## 🦷 0.335.0 / 0310 — ODONTOGRAMA OD2: O DIAGNÓSTICO POR DENTE (20/10/2026)
>
> O Coordenador SUGERE no desenho (cockpit da avaliação, passo 3); o Planner
> aceita / ajusta / rejeita, marca direto e FINALIZA. ⚠️ **Marca só se
> acrescenta** (`tooth_findings`; gatilho recusa apagar e mudar — só a decisão
> de uma pendente, uma vez). ⚠️ **E1: diagnóstico finalizado tranca a rodada
> INTEIRA** (marcas, considerações, mídias); o que vier depois cai numa rodada
> nova, "Registros após o diagnóstico" (`ensure_open_evaluation`). ⚠️ D6:
> Admin não titular só vê — `SessionContext.isOwner`. E2 só avisa; E3 um aviso
> por rodada; E4 selo + filtro na fila. Plano em `docs/odontograma/OD2-PLANO.md`.
>
> ## 🦷 0.334.0 — ODONTOGRAMA OD1: O DESENHO NA FICHA (20/10/2026, sem migração)
>
> Aba **Odontograma** na ficha (entre Clínico e Desenvolvimento) + miniatura
> no cabeçalho. O onde-fica-cada-face mora em `src/lib/odontograma/desenho.ts`
> (puro, testado contra as faces da 0308); o componente
> `src/components/odontograma/odontograma.tsx` só desenha (`compact` e
> `leitura`). Sem marcas até a OD2. Quem vê: `canViewAnamnesis || canPresent`
> — o Assistente comercial NÃO (D8). **OD1 COMPLETA**; próximo: plano da OD2.
>
> ## 🗓️ 0.333.0 / 0309 — VIGÊNCIA DO PREÇO (Odontograma OD1, D3, 20/10/2026)
>
> O preço de hoje continua onde está (nenhum leitor muda); o histórico nasce
> por gatilho e não muda; reajuste com data futura fica agendado e a rotina da
> madrugada aplica (ou o "Aplicar agora"). ⚠️ O histórico registra o dia em
> que o preço MUDOU, e reajuste atrasado não passa por cima de mudança à mão.
>
> ## 🦷 0.332.0 / 0308 — ODONTOGRAMA OD1: A BASE (19/10/2026)
>
> Referência TUSS (dentes, faces, regiões), situações do dente (5 TUSS + 33
> Risarte) e a regra clínica dos 370 procedimentos, das planilhas aprovadas
> pelo dono, com a tela Administração → Odontograma para ajustar. Plano em
> `docs/odontograma/OD0-PLANO.md`. Próximos passos da OD1: vigência do preço
> e o desenho `<Odontogram />` + aba na ficha.
>
> ## 🎓 0.331.1 — AS TAREFAS DA ASB NA CERTIFICAÇÃO (OC-00004, 19/10/2026)
>
> Defeito: a lista oferecia à ASB seis ações que o sistema não deixa ela
> fazer (missão impossível). Saíram; entraram as do material e a indicação
> (que ela já podia fazer desde a 0296). Filtro "a|b" na contagem; a régua lê
> o schema `indica`. AP55: TSB e Recepção têm o mesmo problema.
>
> ## 🗂️ 0.331.0 / 0307 — A LISTA DE PROCEDIMENTOS (pedido do dono, 19/10/2026)
>
> Blocos por especialidade, um cartão de resumo por procedimento (clique
> abre os detalhes, um por vez), inativos numa seção própria no fim, e em
> cada linha o que falta (preço, tempo, pilar, repasse), a sobra (preço −
> material − maior repasse) e o uso (planos em 90 dias,
> `procedure_usage_counts`, 0307). Regras em `procedimento-na-lista.ts`.
>
> ## 🦷 0.330.0 / 0306 — O CATÁLOGO É DO ADMIN; O PLANNER SUGERE (OC-00067 + OC-00068, 19/10/2026)
>
> Eram regra (0039 e 0036), mudada pelo dono: o Planner consulta o catálogo e
> edita DIRETO só as sessões (`set_network_procedure_sessions`); o orçamento
> usa só item do catálogo, com o preço do catálogo, fixo
> (`plan_item_catalog_guard`, ⚠️ **security invoker** — com definer a trava
> nunca vale); procedimento novo vira **sugestão** (`procedure_suggestions`,
> `SP-`) que o Admin aprova (cria no catálogo), recusa ou pede informação.
> AP53: as especialidades seguem com o Planner.
>
> ## 🎨 0.329.1 — O DESTAQUE DA LINHA EM PROBLEMAS (OC-00104, 19/10/2026)
>
> O fundo de "Resposta nova" parava no fim do texto: o link dentro da linha
> flex não esticava. `min-w-0 flex-1`. Medido no navegador (sobra de 9 a
> 144 px → 0).
>
> ## 🎓 0.329.0 / 0305 — UMA MISSÃO POR FUNÇÃO (AP52, 19/10/2026)
>
> A mesma pessoa na mesma função em duas turmas abertas virava duas missões
> medindo o mesmo trabalho (confirmado na produção). Decisão do dono: uma
> missão vale para as duas unidades. ⚠️ **`_sync_training_siblings`** (0305)
> é a régua das irmãs (mesma pessoa, função e TIPO de turma, turma aberta,
> nunca volta atrás) — chamada no aceitar, no cumprir e no certificar. O
> certificado só nasce se não houver um da mesma função desde a convocação. O
> Início junta por função (`agruparMissoes`).
> ✅ **0305 APLICADA nos dois bancos** (o dono rodou na produção em 19/10/2026 e a conferência deu o esperado; conferido de fora: as duas matrículas de dentista (TR-00004 e TR-00005) estão em andamento com o MESMO marco, 19/10 10:21; sem login, aceitar recusa com "permission denied"; a regra das irmãs não é chamável por usuário (só pelo servidor, e com identificador inexistente não mexe em nada)).
>
> ## 🎓 0.328.0 / 0304 — PORTAL: TODAS AS MISSÕES, RELATAR E O SINO (OC-00111, 19/10/2026)
>
> Dois defeitos confirmados na produção: o Início lia só UMA missão
> (`.limit(1)`) e quem tinha duas funções não conseguia aceitar a outra; e no
> portal ninguém relatava (a boia pedia unidade, e o banco recusava a unidade
> fechada — a tranca da 0277 a esconde de `user_clinic_ids`). Agora:
> `missoesAbertas` (um quadro por missão, com a unidade), relato na unidade da
> FICHA (`my_report_clinic`, 0304) e o SINO no portal (`/notificacoes` em
> `PORTAL_PATHS`). ⚠️ **AP52** no BACKLOG: mesma função em duas turmas abertas.
> ✅ **0304 APLICADA nos dois bancos** (o dono rodou na produção em 19/10/2026 e a conferência deu o esperado; conferido de fora: sem login, a função da unidade da ficha recusa com "permission denied"; com a chave de serviço, que não é pessoa nenhuma, devolve vazio — ela só responde sobre quem está logado).
>
> ## 🎓 0.327.0 / 0303 — CERTIFICAÇÃO: AVISO, EQUIPE E ACOMPANHAMENTO (OC-00003, 19/10/2026)
>
> "O convocado não recebe alerta": REGRA — o quadro da missão aparece só no
> Início do sistema REAL, e o teste foi feito no treino. Mas nenhum aviso no
> sino era criado. Decisões do dono: **aviso no sino** (gatilho na matrícula,
> 0303), **a equipe da coletiva no Início** (`my_training_group`, o mesmo
> grupo de `_system_access_raw`) e o **painel Acompanhamento**. ⚠️ O
> progresso dos colegas e do painel é o ÚLTIMO RETRATO
> (`progress_snapshot`, só o servidor grava — `guardarProgresso` antes de
> cada `registrarSeCumprida`). A situação de cada pessoa: uma regra só
> (`situacaoDaMatricula`, `certificacao-equipe.ts`).
> ✅ **0303 APLICADA nos dois bancos** (o dono rodou na produção em 19/10/2026 e a conferência deu o esperado; conferido de fora: sem login, a equipe e a gravação do progresso recusam com "permission denied"; a leitura do painel (colunas novas) responde; os dois dentistas convocados na TR-00002 têm 1 aviso cada no sino, ainda não lidos).
>
> ## 🧾 0.326.0 / 0302 — CONCILIAÇÃO PAGA CONTA A PAGAR + RELATÓRIO DE CONTAS PAGAS (OC-00110, 17/10/2026)
>
> "Conciliei e não entrou na DRE": NÃO era defeito — as 3 linhas lançadas
> estão na DRE de SETEMBRO (data do extrato); o print era de outubro. A
> tela passou a dizer o mês (`mesDaDre`). Decisões do dono: **Pagar conta**
> pela conciliação (`pay_payable_from_bank_transaction`, 0302 — a mesma
> baixa de Contas a pagar e o mesmo Casar, só o saldo exato) + aviso no
> Lançar; e o **Relatório de contas pagas** (pela data do pagamento, PDF e
> planilha). ⚠️ O saldo da conta na Conciliação desconta o desconto por
> pontualidade, como o banco (`paid_amount_cents` não o inclui).
> ⚠️ As 3 linhas do relato estão hoje na Risarte Cambé - Centro (a conta
> bancária foi movida no OC-00108).
> ✅ **0302 APLICADA nos dois bancos** (o dono rodou na produção e a conferência deu o esperado; conferido de fora: sem login a função recusa com "permission denied" antes de rodar; com a chave de serviço responde TRANSACTION_NOT_FOUND para linha inexistente, antes de gravar; a leitura nova da Conciliação (contas com os pagamentos) responde. A produção tem 0 contas bancárias e 0 pagamentos de contas, então ninguém foi afetado).
>
> ## 🏦 0.325.0 / 0301 — CONCILIAÇÃO: VÁRIOS, TRANSFERÊNCIA E AVISO CONTRA DUPLICAR (OC-00108, 16/10/2026)
>
> O relato ("não há opção para baixa do crédito"; "ignorar tira do saldo";
> medo de duplicar o boleto do paciente) NÃO era defeito na regra: o que já
> está no sistema se CASA; "Lançar" cria. As lacunas, escolhidas pelo dono:
> **Vários** (`reconcile_bank_transaction_multi`, tabela
> `bank_transaction_matches`), **Transferência** (conta **6.3.01**, ativo,
> fora da DRE; investimento no fluxo de caixa), **aviso contra duplicar** no
> Lançar, e a tela lendo **tudo** (antes, 1.000 linhas). De carona:
> `reconcile_bank_transaction` recusa lançamento já conciliado.
> ⚠️ A conta bancária do treino (60 linhas, 1 importação, 3 lançamentos do
> banco) foi movida da RISARTE Franchising para a **Risarte Cambé - Centro**
> (resposta do dono: a conta é de uma clínica). **AP51** no BACKLOG.
> ✅ **0301 APLICADA nos dois bancos** (o dono rodou na produção em 16/10/2026 e a conferência deu o esperado; conferido de fora: a conta 6.3.01 existe como ativo, a tabela nova existe e está vazia; sem login, as três funções da conciliação recusam com "permission denied" antes de rodar; com a chave de serviço, o Vários responde TRANSACTION_NOT_FOUND para linha inexistente, antes de gravar. A produção tem 0 contas bancárias, então ninguém foi afetado).
>
> ## 🧾 0.324.0 / 0300 — AS PARCELAS DA NOTA FISCAL (OC-00109, 16/10/2026)
>
> O relato achava que a nota era "dividida pelas linhas". Não era: as contas
> são as DUPLICATAS do XML (12, cartão a prazo). O defeito era o texto — sem
> "parcela" e com "itemns". Decisões do dono: texto novo
> (`stock_purchase_payable_description`, também nas antigas), **Pagar a
> nota** (`pay_stock_purchase`, pela mesma porta do Pagar) e trocar as
> parcelas na importação (`montarParcelas`). ⚠️ **As formas de pagar moram
> em `formas-de-pagar.ts`** e o banco tem a mesma lista (teste compara).
>
> ## 👥 0.323.0 / 0299 — O GRUPO DO TESTE COLETIVO VOLTA A SALVAR (AP48, 16/10/2026)
>
> Mesmo defeito da 0298: `save_training_cohort` esvaziava as listas com
> DELETE sem WHERE, que a API recusa. A 0299 troca as duas linhas por
> `where true`. ⚠️ **Régua global nova** (`delete-sem-where.test.ts`): a
> versão mais recente de CADA função das migrações não pode ter DELETE/UPDATE
> sem WHERE — a varredura do banco (629 funções) achou só estas duas e a da
> importação.
> ✅ **0299 APLICADA nos dois bancos** (o dono rodou na produção em 16/10/2026 e a conferência deu o esperado; conferido de fora: sem login recusa com "permission denied"; a chave de serviço, que não é Admin Master, recebe NOT_ALLOWED antes de gravar). Na produção o grupo do teste coletivo está VAZIO (0 cargos, 0 pessoas) — coerente com nunca ter salvado pela tela; o Admin precisa montá-lo de novo se for usar a liberação coletiva.
>
> ## 🏦 0.322.0 / 0298 — A IMPORTAÇÃO DO EXTRATO VOLTA A FUNCIONAR (OC-00103, 16/10/2026)
>
> 🔴 **A importação do extrato não chegava ao fim pela tela** (o comando
> existe desde a 0196, de 05/08/2026; desde quando a API o recusa, não se sabe). A API do
> Supabase carrega o `safeupdate`, que recusa DELETE sem WHERE — inclusive
> dentro de função `security definer`. `import_bank_transactions` esvaziava
> a tabela temporária com `delete from tmp_import_keys;`. ⚠️ **No SQL Editor e
> na conexão direta dos scripts o safeupdate NÃO está carregado**: a função
> passava em toda prova por transação desfeita. **Prova pela API sem gravar:**
> mandar uma linha com valor inválido — a função chega ao DELETE antes de
> ler o valor, e o erro diz qual dos dois parou.
> - **0298:** só aquela linha vira `where true`. **Regra 10** do
>   `check-migrations` reprova DELETE/UPDATE sem WHERE em corpo de função.
> - De carona: `decodeStatement` (o Inter exporta em UTF-8; a tela lia tudo
>   como Latin-1 e estragava os acentos), data inexistente fica de fora,
>   caractere de controle sai da descrição.
> - **AP48 (novo):** `save_training_cohort` tem o mesmo defeito.
> - ✅ **0298 APLICADA nos dois bancos** (o dono rodou na produção em 16/10/2026 e a conferência deu o esperado — 1 versão, comando corrigido, o antigo ausente, sem login não executa, logado executa; conferido de fora, sem login: recusa com "permission denied"; com a chave de serviço responde ACCOUNT_NOT_FOUND para conta inexistente, antes de gravar). ⚠️ A produção tem 0 contas bancárias: a importação de verdade só pode ser provada lá quando alguém cadastrar uma.
>
> ## 📊 0.321.0 (sem migração) — TOTAIS ACIMA DE 1.000, AGENDA DO RECESSO, BUSCA E AJUDA (15/10/2026)
>
> Resto do lote que o dono escolheu no BACKLOG:
>
> - **AP47 — totais acima de 1.000.** Relatórios, painel de relatos,
>   inadimplência dos Prontuários, Planos, Planejamento e Risartanos leem em
>   páginas; listas de ids grandes vão em lotes de 150 (`lerPorLotes`, em
>   `paginar.ts` — um `.in()` com milhares de ids estoura o endereço).
>   Leitura que falha = aviso vermelho. ⚠️ **Régua nova:** nenhum
>   `.limit` acima de 1.000 em `src/app`/`src/lib` (a API corta ali) —
>   `limite-da-api.test.ts`. Catálogos ficam em 1.000 de propósito.
> - **AP41 — a agenda segue a regra escrita** (decisão do dono): dia fechado
>   pelo Planejamento anual + horário avulso = só a janela do avulso; período
>   da rede travado bloqueia. ⚠️ **Uma regra só, `situacaoDoPlanoNoDia`**,
>   para a validação e para a lista de próximos horários — que antes nem lia
>   o plano.
> - **AP45 — busca em mais 13 listas** (Auditoria, prontuário, venda direta,
>   PPR+, avaliação de qualidade, Atendimento, Agenda do Comercial). Dentro de
>   filtro, `aplicaAoEscolher` envia o formulário. Empresarial fica para a
>   sessão dele.
> - **Ajuda (?)** escrita para Agenda, Atendimento, Jornada e a ficha do
>   cliente. ⚠️ Rota com `[id]` declara as pastas vizinhas em `naoVale`
>   (`/prontuarios/novo` não é ficha) — a régua confere pelo disco.
>
> ## 🔐 0.320.0 / 0296 + 0297 — AP42 LIBERADO NO BANCO; FINANCEIRO SEM LOGIN (15/10/2026)
>
> **AP42 (decisão do dono: liberar no banco).** Duas réguas novas, POR NOME
> de função (não pela matriz — a matriz da produção também liga essas ações
> para a Franqueadora/Rede, que o OC-00094 deixou só em consulta):
> `can_request_purchase` (Coordenador e ASB montam a lista) e
> `can_post_stock_entry` (ASB dá entrada e conta). ⚠️ Receber pedido, nota de
> compra, mínimo e kits seguem `can_manage_stock` — receber e a nota criam
> CONTA A PAGAR. Na tela: `canReceivePurchases` e `canPostStockEntry`.
>
> 🔴 **AP16 do Financeiro (0297): 60 funções deixam de executar sem login, e
> duas eram brecha:** a guarda "se HÁ usuário e ele não pode, recusa" deixa
> passar quem não está logado (existe para a rotina agendada) —
> `charge_fixed_network_fees` GERAVA cobranças e `cash_balance_before`
> devolvia o saldo de qualquer unidade. A rotina roda como dono do banco e não
> é afetada.
>
> ## 📱 0.319.0 / 0295 — PENDÊNCIAS DO BACKLOG: CELULAR, JORNADA, COMERCIAL, RÉGUAS (15/10/2026)
>
> O dono escolheu resolver quatro itens técnicos do BACKLOG:
>
> - **AP23/AP46 — celular.** A causa MAIOR era o menu lateral aberto (256 de
>   375 px). Decisão do dono: **gaveta com ☰**. Tema, alertas, novidades e
>   manual foram para o ⋯. Medido: a página passou de 554 para 375 px.
>   ⚠️ A gaveta abre por um evento da janela (`ABRIR_MENU_LATERAL`): a barra
>   de cima e a lateral são vizinhas no layout.
> - **AP44 — Jornada** lê todos os clientes em páginas e avisa quando falha.
>   **AP47 (novo):** Relatórios e o painel do Início pedem 5.000 linhas e a
>   API devolve 1.000 — somam o que vem.
> - **AP43 — 0295:** 21 funções do Comercial deixam de executar sem login.
>   **AP16:** medido, 248 funções do `public` ainda executam sem login.
> - **AP21** — `check-migrations` olha `empresarial` e `indica` e entende
>   sinônimos de tipo. **AP22** — era o tema escuro marcando o `<html>`
>   (reproduzido; a suspeita do relógio estava errada).
>
> ## ? 0.318.0 / 0294 — QUEM APROVA A COMPRA + AJUDA DE CADA TELA (OC-00102, 15/10/2026)
>
> Relato do André: "fiz o pedido e não aparece para aprovação". Aparecia — sem
> os botões: aprovar era do Gerente da unidade e do Admin, e a RISARTE
> Franchising **não tem gerente** (lido nos dois bancos). **Decisões do dono:**
> (1) na compra da PRÓPRIA Franqueadora, o **Financeiro da Franqueadora**
> aprova; nas unidades nada muda; (2) ajuda em cada tela como **painel com
> passos na tela**; (3) corrigir o texto da tela e o manual.
>
> ⚠️ **A régua mora no banco: `can_decide_purchase` (0294)**, usada por
> `decide_allocation` e `create_orders_from_round` (copiadas da 0241, só a
> guarda mudou — conferido linha a linha). A tela ganhou a permissão própria
> **"Aprovar compra da unidade"** (antes pegava carona em "Criar requisição",
> que não está ligada para o Financeiro). ⚠️ **Janela da migração:** sem a
> permissão no banco, vale a regra antiga — senão o gerente perderia os botões
> até a 0294 rodar.
>
> ⚠️ **A AJUDA É UM SEGUNDO TEXTO** (`src/lib/ajuda-das-telas.ts`), e a régua
> prende que não se descole: cada botão em negrito tem de existir na tela, a
> rota tem de existir e a seção do manual também. **Escrita só para Compras**;
> as outras telas dizem que ainda não têm e oferecem o manual. O manual ganhou
> o Fluxo 5 (Compras) e abre na seção pedida (`/manual?secao=`).
>
> ## ← 0.317.0 (sem migração) — SETA PARA VOLTAR (OC-00101, 14/10/2026)
>
> Relato do André (e o dono, com a Auditoria de exemplo): para voltar à tela
> anterior era preciso passar pelo Início. **Não era regra nem defeito:** a
> seta do navegador sempre funcionou (as telas guardam aba e filtros no
> endereço); faltava o botão no sistema. Decisão do dono: **seta fixa na barra
> de cima**, que volta à tela ANTERIOR do jeito que estava.
>
> ⚠️ **A regra de quando a seta acende mora em `src/lib/voltar.ts`**: só se a
> tela anterior da aba é do riSZon (login, entrada e conta desativada não
> contam). Lida pela Navigation API do navegador; sem ela, qualquer histórico.
>
> ⚠️ **Avisar a troca de tela DEPOIS** (`queueMicrotask`): o Next grava o
> endereço numa fase do React em que redesenhar é proibido, e avisar na hora
> dava erro no console a cada troca de tela — visto, reproduzido de propósito
> e preso por teste.
>
> De carona: o **Painel de compras** da Franqueadora não tinha "← Compras".
>
> **AP46 (BACKLOG):** na largura de celular a barra de cima já transbordava
> (Admin: 582 px numa tela de 375) — a seta soma 48 px.
>
> ## 🔎 0.316.0 (sem migração) — LISTAS LONGAS COM BUSCA (OC-00100, 14/10/2026)
>
> Relato do André (Financeiro da Franqueadora): as listas de seleção só
> rolavam. **Não era defeito nem regra** — o `<select>` do navegador não tem
> busca. Peça nova `src/components/ui/lista-com-busca.tsx` (Combobox do Base
> UI, campo "Digite para procurar…" no alto) em **27 listas de 12 telas** de
> Compras, Estoque e Financeiro: fornecedor, item, conta do plano de contas,
> centro de custo, procedimento — inclusive os filtros de fornecedor (Contas a
> pagar) e de centro de custo (DRE, Ponto de equilíbrio). Listas curtas
> ficaram nativas, de propósito.
>
> ⚠️ **A busca mora em `src/lib/busca.ts`** (sem acento, por pedaços de
> palavra em qualquer ordem) — a tela de Permissões passou a usar a mesma, em
> vez de uma cópia.
>
> ⚠️ **O CURSOR NA BUSCA FOI MEDIDO, NÃO SUPOSTO.** A biblioteca diz focar a
> busca ao abrir; na tela, o foco ficava no botão e o que se digitava sumia.
> Registrando os eventos de foco: no apertar do mouse a biblioteca focava a
> busca e o navegador devolvia o foco ao botão. Conserto: o botão não toma o
> foco no apertar, e o cursor vai para a busca quando a lista termina de
> abrir. Presos por teste (`lista-com-busca.test.ts`, 11 quebras
> reprovadas).
>
> ⚠️ **Armadilha do ambiente de teste:** com o painel do navegador escondido,
> a página não desenha quadros e "terminou de abrir" demora até a próxima
> foto — o foco parece não chegar. Medir com uma foto entre os passos.
>
> **AP45 (BACKLOG):** listas longas fora destes módulos (catálogo de
> procedimentos no prontuário e nos benefícios, pessoas na Auditoria) seguem
> sem busca — não pedidas.
>
> ## 📅 0.314.0 (sem migração) — JORNADA: TEM AGENDAMENTO? (OC-00074, 14/10/2026)
>
> Pedido do Consultor e do dono: marcar na Jornada o cliente sem horário.
> Decisão do dono: **todas as fases**, com "Sem agendamento" em **destaque em
> todas**. Conta o marcado/confirmado de hoje em diante, em qualquer unidade
> (a busca é pelos ids dos clientes da tela, em lotes de 150 e lida em páginas
> — AP35). Leitura que falha não vira "Sem agendamento": o cartão fica sem a
> marca. Regra pura em `src/lib/agendamento-na-jornada.ts`. Manual: 6.5 ganhou
> "depois do fechamento, quem agenda é a Recepção" (o que faltava, apontado na
> resposta ao relato) e o glossário.
>
> **AP44 (BACKLOG):** a Jornada carrega no máximo 1.000 clientes, em silêncio.
>
> **0.315.0 (pedido do dono, mesmo dia):** a marca abre a agenda — no dia do
> agendamento, ou com o Novo agendamento já preenchido com o cliente
> (`?cliente=`, o mesmo caminho dos avisos da Recepção). Visto na tela como
> Recepcionista de teste.
>
> ## 🎤 0.313.0 / 0293 — A APRESENTAÇÃO TERMINA QUANDO O TRABALHO TERMINA (OC-00091, 14/10/2026)
>
> **O que aconteceu (lido no banco do treino):** em 28/09, 18:25, o consultor
> iniciou pelo funil a apresentação de um cliente — e o agendamento escolhido
> era o de AMANHÃ 14:00 (janela de ±1 dia da 0269), que virou "em
> atendimento"; 18:26 a venda foi concluída e o atendimento ficou aberto (só
> "apresentado/cancelado/perdido" encerravam); 18:40 o consultor não conseguiu
> chamar o próximo ("profissional já está em atendimento"), e o atendimento
> aberto, de outro dia, não aparecia no quadro.
>
> **Decisões do dono:** venda concluída e follow-up também encerram; a regra
> do profissional ocupado (H3.4b) continua.
>
> **0293:** `commercial_set_stage` encerra também no follow-up (só o que
> estava acontecendo) e procura primeiro o atendimento ABERTO de qualquer dia;
> gatilho `commercial_sales_end_presentation` encerra a apresentação quando a
> venda é concluída — mesmo se quem confirma não chamou o cliente (a regra
> "quem chamou conclui" recusaria) — e nunca derruba a venda.
>
> **Tela:** o quadro de Atendimento mostra o "em atendimento" de qualquer dia
> (selo "Marcado para…"); a recusa diz com quem e de quando é o atendimento
> aberto.
>
> **Provado:** transação desfeita no treino reproduzindo o relato (8
> conferências); 10 quebras de propósito; quadro visto no treino. **Não
> visto:** o selo "Marcado para…" e a frase nova da recusa.
> ✅ **0293 APLICADA na produção em 14/10/2026** — o dono rodou na produção em 14/10/2026 e a conferência dele deu o esperado — gatilho da venda, função do gatilho, sem login não executa, follow-up encerra e só o que estava acontecendo; conferido de fora, só leitura: a função do gatilho não é chamável pela API; a produção tinha 0 atendimentos em andamento e 0 vendas registradas. Gatilho não aparece pela API — a prova da existência é a consulta do dono.
>
> ## 🧾 0.312.0 (sem migração) — A TELA SEGUE O BANCO (OC-00094 a OC-00099, 14/10/2026)
>
> **Seis relatos, uma causa.** Quem relatou é **Franqueadora/Rede** — função de
> consulta. O banco aceita gravar no Financeiro, no Estoque e nas Compras só de
> Admin Master, Financeiro da Franqueadora e (na unidade) Gerente. A matriz
> liga, na produção, várias ações para a Franqueadora/Rede (e para Coordenador
> e ASB): três telas abriam o formulário e o banco recusava no Salvar; as
> outras três já eram consulta, sem dizer por quê.
>
> **Decisões do dono:** (1) o André ganha a função **Financeiro da
> Franqueadora** (o dono faz na ficha — sem código); (2) **a tela segue o
> banco**.
>
> **O que mudou:** `canEditFinanceNetwork`/`bancoAceitaGravarNaRede`
> (juros e centros de custo), `canManageStockCatalog` e `canManageStock`
> (estoque), `canManagePurchaseRequests` e o novo
> `canDecidePurchaseAllocations` (compras) passam a exigir a matriz E o
> banco. **Ver continua seguindo a matriz** — achado testando: o Coordenador
> tinha deixado de abrir Compras, e ver não podia mudar. Avisos "Só consulta"
> com quem faz nas seis telas; o Fluxo de caixa aponta para a Conciliação.
>
> **Provado:** 19 conferências, 12 quebras de propósito (4 réguas fracas
> refeitas); na tela, no treino, como Coordenador e como Financeiro da
> Franqueadora. **Não visto:** a tela como Franqueadora/Rede (a conta de teste
> está com a porta fechada no treino).
>
> **Manual:** 2.3 (quem lança × quem consulta; onde fica a conta bancária),
> perfil Franqueadora/Rede (dizia que não via o Financeiro — desatualizado) e
> 13b.
>
> ## 🔐 0.311.0 / 0292 — PERMISSÕES: TORNAR PADRÃO + TELA NOVA (OC-00002, 14/10/2026)
>
> **O relato:** "fora do padrão" deveria ter um botão "tornar padrão"; e a
> tela "muito longa e misturada", com filtro por função e por permissão.
> **Não era defeito:** o padrão era o de FÁBRICA, escrito no código, e mudar
> exigia código — por isso toda decisão do dono ficava para sempre com o selo
> (13 das 27 na produção em 14/10).
>
> **Decisões do dono:** o botão grava o padrão NO BANCO; e a tela salva por
> uma barra de alterações (marcar não grava).
>
> **0292:** `permission_defaults` (uma linha por permissão, lista de funções —
> "fixado vazio" ≠ "nunca fixado"); `fix_permission_defaults(caps)` copia o
> que está GRAVADO na matriz, no banco; `set_permission_default` regrava (para
> "usar o original"). Sem porta de exclusão. Só o Admin Master lê e grava. No
> treino, a mesma trava da matriz (`block_mirror_writes`, 0260) — achada
> testando: sem ela o "Tornar padrão" gravava no treino enquanto a matriz era
> recusada. O espelho para o treino copia o padrão junto (upsert, sem apagar).
>
> **A tela:** três visões (por função, por permissão, grade), busca sem
> acento, filtro de grupo, "só as diferentes", barra de alterações com a lista
> e Salvar/Descartar, Tornar padrão / Tornar tudo padrão / Usar o original. A
> conta mora em `src/lib/matriz-de-permissoes.ts` (pura, com teste).
>
> **Provado:** 23 conferências; 19 quebras de propósito (2 réguas fracas
> refeitas); transação desfeita no treino fingindo produção (salvar, tornar
> padrão, usar o original, recepção e sem login recusados); e na tela, no
> treino. **Não visto gravando na tela:** o Salvar num banco que aceita.
>
> **Corrigido no manual de carona:** a 13b dizia que permissão mudada "não vai
> para o treino" — desde a 0260 vai (o treino é cópia).
> ✅ **0292 APLICADA na produção em 14/10/2026** — o dono rodou na produção em 14/10/2026 e a conferência dele deu o esperado — tabela, 2 funções, trava do treino, gatilho da auditoria, sem login não executa, 0 padrões; conferido de fora, só leitura: sem login as duas funções recusam e a tabela não entrega nada; com a chave de serviço as colunas existem e há 0 padrões fixados.
>
> ## ⏱️ 0.310.0 (sem migração) — HORAS POSSÍVEIS × HORAS TRABALHADAS (OC-00071, 13/10/2026)
>
> **O relato:** liberar horário avulso não aumentava a estimativa de horas do
> Planejamento Anual. **Não era defeito:** a tela dizia, por escrito, que
> "dias avulsos liberados não entram nesta conta" (desde 28/06/2026). O dono —
> que é quem relatou — pediu a mudança da regra e mais: horas possíveis ×
> realmente trabalhadas, ocupação e filtro por período.
>
> **As três decisões dele:** (1) duas contas de horas possíveis —
> funcionamento (relógio) e cadeira (× cadeiras ativas), ocupação sobre a de
> cadeira; (2) hora trabalhada = tempo MARCADO do atendimento concluído (o
> relógio chamou→concluiu não serve: no treino, metade dos concluídos durou
> menos de 2 min e um durou 11 dias); (3) fechamento de agenda reduz quando é
> da unidade (tudo) ou de sala (aquela cadeira); o de profissional não reduz.
>
> **Onde mora:** a conta é pura, em `src/lib/horas-da-agenda.ts` (minutos,
> intervalos, sem relógio); a leitura em
> `planejamento-anual/horas-dados.ts`; o desenho em `horas-da-unidade.tsx`.
> A página deixou de fazer conta. **Leitura que falha não vira zero:** a tela
> recusa o número e diz o que não leu. Atendimentos e fechamentos são lidos em
> páginas (AP35).
>
> **Corrigido de carona (achados lendo o código):** período planejado pela
> REDE fechava a agenda da unidade e não era descontado da estimativa; e a
> página usava o "hoje" e o ano do relógio da MÁQUINA (no servidor, das 21h em
> diante já é amanhã — na virada do ano, o ano seguinte).
>
> **Janela do dia = a regra ESCRITA da agenda (AJ7):** avulso em dia normal
> estende; em dia fechado vale só a janela dele. Dia fechado por período
> planejado é dia fechado. ⚠️ A AGENDA, nesse último caso, hoje aceita o
> horário normal inteiro (AP41, no BACKLOG) — as duas podem discordar ali.
>
> **Provado:** 52 conferências; 34 quebras de propósito, todas reprovadas no
> teste esperado (4 réguas fracas foram refeitas no caminho); e na tela, no
> treino — os dois avulsos do próprio relato somaram 13h, e dois fechamentos
> feitos pela tela descontaram certo. A conta dos atendimentos foi refeita em
> SQL por outro caminho e bateu.
>
> **Não visto na tela:** período da rede, feriado fechado, fechamento de
> profissional, a falha de leitura e a tela como Gerente.
>
> ## 🟢 0.309.0 / 0291 — QUEM ESTÁ ONLINE (pedido do dono, 13/10/2026)
>
> O sistema já sabia quem estava online (a bolinha do Chat), mas só mostrava
> dentro do Chat. Decisões do dono: na barra de cima E na Auditoria; só o
> Admin Master vê; com a hora de entrada, a última atividade, **em qual tela**
> e quem não entrou hoje.
>
> `presence_now(grupo)` e `presence_summary()` leem `access_sessions` (0287):
> **online** = atividade nos últimos 5 min; **ausente** = aberto e parado,
> ainda dentro do tempo de inatividade; **saiu**; **não entrou**. Uma régua só,
> no banco. `access_session_screen(tela)` grava o MÓDULO em que a pessoa está —
> nunca o endereço (sem identificador de paciente); o banco recusa número e
> maiúscula. Chamada à parte do sinal de atividade, para não derrubá-lo
> enquanto a migração não roda. Sem a 0291: a antena e o quadro Agora não
> aparecem, e a aba Online agora diz que aguarda a migração.
> ✅ **0291 APLICADA na produção em 13/10/2026** — o dono rodou na produção em 13/10/2026 e a conferência dele deu o esperado; conferido de fora, só leitura: sem login as três funções recusam; a chave de serviço — que não é Admin Master — recebe lista vazia e resumo nulo; as duas colunas existem; e a única tela já gravada lá é só o módulo.
>
> ## 📈 0.308.0 / 0290 — PAINEL DE USO + FILTROS POR UNIDADE E FUNÇÃO (auditoria)
>
> Só funções de consulta. `audit_usage_members(unidade, função)` (interna)
> diz quem entra no recorte — quem TEM FUNÇÃO na unidade, lendo
> `user_clinic_roles_all`. `audit_activity_report` ganhou `p_clinic` e
> `p_role`; `audit_usage_people` devolve uma linha por pessoa (o período, o
> período anterior de mesmo tamanho, primeiro/último acesso da vida e o último
> login de `auth.users`, só leitura); `audit_usage_days` e
> `audit_usage_hours` (dow × hora, Brasília). **As três novas SOMAM o
> relatório** — não refazem a conta. Tela: aba Painel de uso (a que abre),
> desenhada no servidor, sem biblioteca de gráfico; lógica em
> `auditoria-painel.ts` (rankings, pontos de atenção com limites nomeados em
> `LIMITES`, por função/unidade, série diária, grade de horas).
> 🔴 **Dois defeitos meus corrigidos junto:** (1) o tempo do acesso contava até
> o ENCERRAMENTO pelo sistema, que só acontece no próximo clique — 91 h de
> "parado" num caso do treino; agora conta até a última atividade, ou até o
> Sair (`fimDoAcesso`, mesma regra no SQL). (2) a API corta em 1.000 linhas e
> o relatório somava o que vinha; agora lê em páginas (`paginar.ts`).
> Janela sem a 0290: o painel avisa; o relatório sai sem os filtros novos E DIZ.
> ✅ **0290 APLICADA na produção em 13/10/2026** — o dono rodou e a conferência
> dele deu o esperado; de fora, só leitura: sem login as cinco funções recusam,
> a chave de serviço recebe vazio, e há uma versão só do relatório.
>
> ## 📊 0.307.0 / 0289 — RELATÓRIO DE ATIVIDADE POR PESSOA E POR DIA, COM PLANILHA (auditoria, etapa 3 de 3)
>
> `audit_activity_report(de, até, pessoa)` junta as três trilhas
> (`access_sessions`, `audit_logs`, `audit_changes`) num número por pessoa e
> por dia BRASILEIRO; a conta do tempo é a de `temposDoAcesso` (acesso aberto
> vai até a última atividade; em uso nunca passa do total). Só Admin Master
> (para os demais devolve vazio; sem login não responde); no máximo 1 ano por
> chamada, e a tela limita a 92 dias AVISANDO. Um carregador
> (`relatorio-dados.ts`) serve à aba e à planilha; a planilha usa o gerador do
> Financeiro (`planilhaDoRelatorio`), com tempo em minutos como número.
> Exportar grava `export` / `audit_activity_report` na trilha, e a tela chama
> a rota por `<a>` (nunca `<Link>`: a pré-carga registraria exportação).
> **A AUDITORIA ESTÁ COMPLETA (3 de 3).**
>
> ## 🔎 0.306.0 / 0288 — O BANCO REGISTRA O QUE MUDOU, COM ANTES E DEPOIS (auditoria, etapa 2 de 3)
>
> `audit_changes` + gatilho `audit_capture` (AFTER INSERT/UPDATE/DELETE, um
> só para todas) preso por `audit_attach_all()` em 195 tabelas de `public`,
> `empresarial` e `indica`; 44 ficam de fora com o motivo em
> `audit_excluded_tables`. Guarda: quem (ou "sistema"/"servico"), o acesso
> (`session_id`), tabela, chave, um rótulo legível (código · nome), cliente,
> unidade e `changes` — U: `{campo: {antes, depois}}` só do que mudou; I/D: o
> registro. Segredo vira "[oculto]"; valor > 20 KB entra cortado; alteração
> que só mexe no "atualizado em" não registra. **O gatilho nunca derruba a
> operação** (provado quebrando a trilha de propósito). RLS: só Admin Master
> lê; sem regra de escrita; gatilhos recusam UPDATE/DELETE/TRUNCATE; sem
> chave estrangeira (nenhum CASCADE alcança). Decisões do dono (CLAUDE.md §6):
> guarda TUDO, inclusive dado pessoal; mantém após anonimizar; chat fora.
> Tela: `/admin/auditoria` em quatro abas (`?visao=`), campo a campo em
> `<details>` (sem JavaScript), registro sem nome identificado pelo cliente.
> Dicionário em `auditoria-catalogo.ts` (tabelas, campos, palavras) e
> `audit-labels.ts` (205 tipos). Regra 9 do `check-migrations` + 14 réguas
> provadas. Etapa 3 entregue na 0.307.0 (bloco acima).
>
> ## ⏱️ 0.305.0 / 0287 — ACESSOS: INATIVIDADE, LOGIN POR DIA E O REGISTRO DE CADA ENTRADA (auditoria, etapa 1 de 3)
>
> `access_sessions` (uma linha por login, chaveada pelo `session_id` do token)
> e `access_idle_settings` (minutos por função; '*' = padrão 60; a mais curta
> vence). QUEM DECIDE É O BANCO: `access_session_check` entra no lote de
> `getSessionContext` (sem ida a mais) e encerra por inatividade ou virada do
> dia; sem resposta legível (banco sem a 0287) NINGUÉM é trancado.
> `MonitorDeSessao` (layout): sinal de atividade direto do navegador para o
> banco (≤ 1/min, só com interação ou gravação), aviso 2 min antes, saída por
> `/auth/encerrar` — a ÚNICA rota de saída, que registra o motivo.
> 🔴 Achado: o login NUNCA era gravado na trilha (0 em 283 na produção) — a
> chamada era disparada sem `await` e perdia para a navegação.
> Etapa 2 entregue na 0.306.0 (bloco acima); falta a 3.
>
> ## 🧩 0.304.0 / 0286 — AS SESSÕES SAEM DO QUE O CLIENTE COMPROU; SEQUÊNCIA EM TODAS AS OPÇÕES (OC-00087, AP28)
>
> `ensure_treatment_sessions` escolhia a opção aprovada com `is_primary`
> primeiro, sem ler `plan_negotiations`: quem comprava a alternativa começava
> com as sessões da principal (provado). Agora a negociação ACEITA manda no
> plano, na opção e nos itens (`plan_negotiation_items.included = false` não
> vira sessão); a `topup` segue o mesmo plano e não devolve o item de fora.
> Sem venda registrada, nada muda. Cockpit: `SequenciaPorOpcao` (uma aba por
> opção) e `repartirTempo` + `setBlockMinutes` (tempo do atendimento). Nada
> retroativo: 1 venda no treino segue com 8 sessões de outra opção.
>
> ## ✅ 0.303.0 — APROVAR O PLANO: BOTÕES À VISTA E O CAMINHO ATÉ ELES (OC-00092, AP25, AP26)
>
> `opcaoAbertaPorPadrao` (`planning.ts`): quem AVALIA um plano `submitted`
> vê todas as opções abertas (os botões ficam dentro delas). O cartão do
> Início do Coordenador apontava para `/planejamento` (só Planner →
> `redirect("/")`); agora `/planos?situacao=aguardando_aprovacao&unidade=`.
> "Ficha"/"Ver plano" de `/planos` levam `?aba=plano`. E2E ajustado, não
> rodado (limpa o treino).
>
> ## 🔔 0.302.0 — O "ABRIR" DO AVISO ABRE, E NA ABA CERTA (OC-00093)
>
> O `router.refresh()` do "marcar como lida" recarregava /notificacoes por
> cima da navegação: aviso não lido virava lido e nada abria. Agora marca,
> espera e navega. `linkDoAviso` manda o aviso de cliente para
> `/prontuarios/<id>?aba=<aba>` (mapa por título em `notifications.ts`,
> aprovado pelo dono) e `ProntuarioTabs` aceita `initialTab`. Sem migração:
> os avisos antigos (`/clientes/<id>`) também abrem na aba certa.
>
> ## 🩺 0.301.0 — O ALERTA DA ANAMNESE DIZ O QUE FOI MARCADO (OC-00062)
>
> `evaluateAlerts` devolve `itens` (as opções que disparam) e `detalhe`;
> componentes únicos `AlertasDaAnamnese` e `LeituraDaAnamnese` para o
> prontuário e o Planner. Só quem já lê a anamnese vê (`canViewAnamnesis`).
>
> ## 🎙️ 0.300.0 / 0285 — A AVALIAÇÃO TERMINA NO COCKPIT, E O ÁUDIO VAI JUNTO (OC-00085/86)
>
> Causa comum: a avaliação tinha duas saídas que faziam metade cada uma. Agora
> o envio ao Planejamento para a gravação e ESPERA o áudio ser salvo
> (`pararGravacaoDoCliente`), e fecha o atendimento seja quem for que chamou
> (0285, com guarda própria). No painel, avaliação/reavaliação têm "Abrir
> avaliação" e "Encerrar sem enviar" (motivo). Rede nova: a gravação para se o
> cliente muda de fase. Régua `fim-da-avaliacao.test.ts`.
>
> ## ✅ 0.299.1 — O COMERCIAL VÊ A APRESENTAÇÃO CONFIRMADA
>
> Selo verde "Confirmado" no cartão "A apresentar" e na ficha comercial
> (`PresentationTracker` recebe `presentationConfirmed`; as duas consultas
> passaram a ler `status`). Falta ver na tela: o treino não tem cartão comercial.
>
> ## ✅ 0.299.0 — CONFIRMAR A PRESENÇA NO ATENDIMENTO (OC-00076)
>
> Cartão "A chegar" com o botão **Confirmar** (paciente ainda agendado) e o
> selo verde **Confirmado** — a mesma ação e permissão da agenda. Sem migração.
>
> ## 🔔 0.298.0 / 0284 — INÍCIO CANCELADO OU FALTA: O AVISO VOLTA (AP20)
>
> Gatilho em `appointments`: início vivo que vira cancelado/falta, com o
> paciente ainda aguardando e sem outro início, recria o aviso para a recepção
> com o motivo (sem duplicar). Apresentação segue com o Comercial. A janela
> mostra uma linha por cliente (`umPorCliente`).
>
> ## 🔔 0.297.0 / 0283 — OS AVISOS DE AGENDAR SÓ SAEM QUANDO O AGENDAMENTO EXISTE (OC-00080)
>
> "Fechamento! Iniciar tratamento" e "Agendar apresentação comercial" tinham
> "Já agendei" e "Marcar todos", que calavam o aviso sem conferir a agenda. Um
> gatilho em `appointments` (0283) marca o aviso como lido quando o agendamento
> vivo do tipo certo é criado, por qualquer caminho. A tela ficou com "Abrir
> agenda" e "Fechar" (adia 15 min, sobrevive ao F5). Componente único
> `aviso-de-agendar.tsx`; régua `avisos-de-agendar.test.ts`.
>
> ## 🎓 0.295.0 / 0281 — MISSÃO CUMPRIDA ABRE O SISTEMA REAL (Etapa 3, parte 2)
>
> Certificado automático ou após aprovação do Admin (reciclagem sempre
> automática, devolvendo o acesso suspenso). Só o servidor registra a
> conclusão, depois de medir no treino. Fila de aprovação com os números em
> Administração → Certificação. **O portão de certificação está completo.**
>
> ## 🔒 0.294.0 / 0277 — A TRANCA POR UNIDADE VALE NO BANCO (AP14)
>
> `user_clinic_roles` virou uma VIEW sobre `user_clinic_roles_all` que esconde
> de quem chama as funções das unidades fechadas (`system_closed_clinics`,
> recalculada por gatilho). Pela API, quem tem a unidade fechada não lê dados
> dela. Estrutura da tabela de funções: sempre em `user_clinic_roles_all`.
>
> ## 🔒 0.293.0 / 0276 — O SISTEMA REAL ABRE POR UNIDADE E FUNÇÃO (26/09/2026)
>
> Portão de certificação, Etapa 3, parte 1. A tranca da 0259 era por pessoa;
> agora cada (unidade, função) da pessoa responde aberta ou fechada, e por quê
> (`system_access_by_clinic`, regra única usada pela sessão, pela ficha e pelo
> Início). Uma missão por função vale em todas as unidades daquela função;
> funções diferentes liberam cada uma sozinha; coletiva segura a unidade até o
> grupo cumprir; função sem metas não barra; quem já trabalhava ficou
> registrado como *anterior ao portão*. Admin: **Liberar sem missão** (motivo
> obrigatório) e **Retirar liberação** (marca, não apaga). A tranca vive no
> caminho das telas, não na RLS — **AP14** no BACKLOG, próximo item.
> A parte 2 (gravar o certificado e liberar) vem a seguir.
>
> O que aconteceu entre 0.276.0 e 0.292.0 (portão Etapas 1–2, AP9–AP13,
> travas de cobrança do Empresarial) está no "Estado da última sessão" do
> `CLAUDE.md` e no `docs/BACKLOG.md`.

> ## ✅ INFRA CONFERIDA EM 18/09/2026
>
> - **Vercel: plano Pro** (confirmado pelo dono no painel — o prazo do trial
>   de 14/09 está resolvido).
> - **Função em São Paulo nos dois projetos**, medido com requisição logada:
>   `x-vercel-id` = `gru1::gru1::…` na produção e no treino. Mediana ao abrir
>   o Início (só essa tela, da rede do PC Administrador): 372 ms produção /
>   448 ms treino — não comparável com os 220 ms de 08/09 (média de todas as
>   telas pela varredura).
> - **Versão no ar 0.253.2** nos dois = código do `main`.
> - **Migrações 0257, 0258 e 0259 existem nos dois bancos** (perguntado ao
>   banco, não deduzido).
> - **`TREINO_SUPABASE_URL` e `TREINO_SERVICE_ROLE_KEY`** presentes na Vercel
>   da produção (confirmado pelo dono) — o "liberar no treino" pode funcionar
>   de verdade; ainda não exercitado entre os dois bancos distintos.
>
> **Depois de qualquer mudança de plano ou de região:** conferir a região **nos
> dois projetos** e **medir de novo** — procedimento no `CLAUDE.md` §0d.
>
> ## ⏰ SUPABASE PRO: VIGÊNCIA ATÉ 29/09/2026
>
> (dono, 08/09/2026). **Lembrar o dono no início de cada sessão até renovar.**
>
> ✅ **BACKUP DIÁRIO CONFERIDO NO PAINEL em 08/09/2026** — pendência aberta
> desde 31/08, agora fechada. Os **dois** projetos têm backup diário com **8
> dias** de retenção (produção `hvhbijctanrrkxhemlza` e treino
> `bsnptybalszjjbhxeejo`), em *Database → Backups → Scheduled backups*.
>
> ### ⚠️ O QUE O BACKUP NÃO COBRE: OS ARQUIVOS
>
> A própria tela avisa: *"Storage objects are not included"*. O backup é do
> BANCO. Os nove baldes do Storage ficam de fora — e é neles que vão morar
> **fotos, exames, áudios e vídeos da avaliação** (`clinical-media`), os
> documentos do Empresarial, os XMLs de NF-e e os anexos do chat.
>
> **Foto de paciente faz parte do prontuário, com guarda legal.**
>
> **Hoje o risco é ZERO: os nove baldes estão vazios** (conferido em 08/09 — a
> limpeza de 28/08 esvaziou tudo e o recadastro não começou). **Passa a existir
> na primeira avaliação clínica que a equipe fizer.**
>
> É a lição do Academy invertida: lá os arquivos sobreviveram e as linhas do
> banco não; aqui é o contrário. **Retomar este assunto logo depois do
> recadastro**, antes de a equipe começar a fotografar.
>
> **Backup manual, do repositório:** `npm run backup:producao` — lê o catálogo
> de cada schema (não deduz das migrações, lição do Academy) e grava **fora do
> repositório**. **Rodar antes e depois do recadastro.** ⚠️ Ele também cobre só
> o banco.
>
> **Custo a conferir (não é risco):** o treino também está no Pro, com backup
> diário de dado de teste. Se a cobrança for por projeto, vale ver em
> *Organization → Billing* se ele soma valor — o treino é reconstruível com
> `npm run migrar:teste` + `npm run seed:teste`.

> ### O SISTEMA FICOU 6,5× MAIS RÁPIDO (08/09/2026, v0.234.0, sem migração)
>
> Relato do dono: *"todas as telas mais ou menos igual"* — e essa frase foi a
> pista, porque aponta para custo fixo, não para tela pesada.
>
> | | média por clique |
> |---|---|
> | Como estava | **1421 ms** |
> | Sem as duas idas à rede da autenticação | 1043 ms |
> | **Com a função em São Paulo** | **220 ms** (produção: **182 ms**) |
>
> **A medida que abriu o caso:** a DRE (a tela mais pesada) levava 1196 ms e o
> `/perfil` (que quase não consulta nada) levava 1385 ms. Tela vazia mais lenta
> que relatório diz onde o problema **não** está.
>
> **Duas causas.** (1) O sistema perguntava "quem é você?" **duas vezes por
> clique** — proxy e página —, e `getUser()` vai à rede. (2) **As funções
> rodavam em Washington e o banco está em São Paulo**: 8.000 km por consulta.
>
> **⚠️ E EU DESCARTEI A SEGUNDA, COM CONFIANÇA.** Li `x-vercel-id` de `/login`
> (estática) e de rotas que o proxy redireciona na borda — nenhuma executa
> função, então o cabeçalho mostrava `gru1`, que é onde o DONO está. Disse a ele
> "não é distância". **Foi ele abrir o painel da Vercel e ver `iad1` marcado.**
> Sem isso, o sistema ficaria 6× mais lento para sempre.
>
> A região é configuração de painel, exige deploy novo, e é **por projeto** — o
> treino ficou para trás e só apareceu ao medir os dois separadamente.
>
> **De quebra, uma falha de segurança:** `profiles.is_active` era buscado a cada
> requisição e **nunca conferido**. O corte de acesso dependia do banimento no
> Supabase ser notado na ida à rede. Agora a regra é exigida no app — desativar
> corta no clique seguinte, por decisão do banco, e o acesso deixou de depender
> do relógio de um token.
>
> Detalhe em `CLAUDE.md` §0d, inclusive **como medir sem repetir o meu erro**.

> ### AS TENTATIVAS DE APRESENTAÇÃO (v0.229.0, migração 0248)
>
> Pedido do dono: entre "o plano foi enviado ao Comercial" e "a apresentação
> aconteceu" existe um pedaço de vida que o sistema não enxergava — o cliente
> não comparece, pede para remarcar, some. O cartão ficava parado em *A
> apresentar* sem contar nada, e a memória do caso morava na cabeça do consultor.
>
> **Três das quatro peças já existiam** e foram reaproveitadas: o histórico do
> funil (`commercial_card_events`), o caminho de avisar a Recepção (`0107`, que
> o Dentista já usa para sessões) e o aviso ao consultor quando a apresentação é
> marcada (`0075`). O que faltava era a **porta de escrita** para o consultor, a
> **contagem** e a **exibição no cartão**.
>
> **Decisões (dono, 07/09/2026):**
>
> - **Tipo + texto, não só texto.** Cinco tipos, sendo três "tentativa
>   frustrada". É o tipo que deixa o sistema CONTAR — o cartão diz "3ª tentativa
>   · 2 não comparecimentos". Texto livre registra e não conta.
> - **Não comparecer NÃO move o cartão.** O caso continua dependendo do
>   consultor até a apresentação acontecer; é a fila dele. Mandar para Follow-up
>   misturaria "não fechou depois de ouvir" com "nem chegou a ouvir", e o
>   indicador de conversão passaria a mentir.
>
> **Nenhum histórico novo:** os acontecimentos entram no histórico do funil que
> já existe. Duas linhas do tempo para o mesmo cliente divergiriam exatamente na
> hora de explicar o caso para alguém.
>
> **A ausência é a informação.** O cartão avisa em **vermelho** quando não há
> apresentação marcada — o estado que trava o funil e que não aparecia em lugar
> nenhum.
>
> **O gatilho ouve INSERT e UPDATE** (lição da 0218: há fluxo que nasce pronto),
> mas no UPDATE só reage quando o **horário** mudou — confirmar presença não é
> remarcação, e registrar tudo encheria o histórico de linhas vazias.
>
> **Provado no banco de teste, não só compilado:** um script exercitou o caminho
> inteiro — o gatilho gerando "agendada" e "remarcada" com a hora certa de
> Brasília, a observação que NÃO vira remarcação, as duas portas recusando quem
> não é do time comercial, e o tipo inválido recusado. O script desfez o que
> criou e foi apagado.

> ### O FUSO, A SEGUNDA METADE: EXIBIR (v0.228.0, sem migração)
>
> Achado pelo dono **com o relógio novo ao lado**: a Auditoria mostrava
> **15:07** enquanto a barra lateral marcava **12:07**. A 0.227.0 tinha
> corrigido a CONTA; faltava a EXIBIÇÃO — e o filtro de período.
>
> **Três famílias, uma raiz.** `toLocaleString` formata no relógio da máquina;
> `setHours(0,0,0,0)` zera o relógio da máquina; `new Date(ano, mês, 1)` idem.
> No servidor da Vercel, tudo isso é UTC.
>
> | O quê | Onde | O que a equipe via |
> |---|---|---|
> | **158** formatações | 82 arquivos | toda data/hora escrita pelo servidor, 3h a mais |
> | **24** fronteiras de dia | 11 arquivos | "hoje" começando às 21h de ontem |
> | **janela da agenda** | `agenda-view.ts` | atendimento após as 21h sumia do dia |
>
> **As 158 saíram por script**, com contador de parênteses em vez de regex — a
> lista de opções tem várias linhas, e regex nisso erra calado. O script
> distingue **data de moeda** (`toLocaleString` formata os dois) e roda em
> ensaio antes de gravar; o diff foi conferido à mão em três amostras difíceis
> (template literal, multilinha, aninhada). **As 24 fronteiras foram à mão** —
> são semânticas, não mecânicas.
>
> **`agenda-view.ts` eu tinha declarado como limite e voltei atrás.** O
> raciocínio que mudou: no NAVEGADOR o valor não muda (meia-noite em Brasília é
> a mesma meia-noite), então o desenho da grade fica idêntico e só a consulta do
> servidor é corrigida. Risco baixo, e quatro testes prendem as janelas de
> dia/semana/mês contra instantes absolutos.
>
> **Guardas novos:** além do que varre a CONTA, agora há um que varre a
> EXIBIÇÃO em `src` inteiro (com o cuidado de poupar moeda) e um que prende a
> janela da agenda. A suíte roda também com **`TZ=UTC`**.
>
> **Ficou visível:** o relógio da barra lateral foi o que permitiu o dono ver o
> defeito — dois números lado a lado, um certo e um errado. Antes disso o
> sistema errava sozinho e ninguém tinha contra o que comparar.

> ### ⚠️ O RELÓGIO DA AGENDA ESTAVA 3 HORAS ADIANTADO (v0.227.0, sem migração)
>
> Achado pelo dono no ambiente de teste: *"estava tentando mudar horário e o
> sistema acusando que já era um horário passado, e na verdade não era"*.
>
> **A causa.** `new Date("2026-09-05T14:00:00")` — texto sem fuso — é lido no
> relógio da MÁQUINA. No computador do dono dá 14:00 no Brasil; **na Vercel
> (UTC) vira 14:00Z, que são 11:00 aqui**. Todo horário digitado nascia 3 horas
> atrás.
>
> **Três sintomas da mesma causa**, e só um tinha sido notado:
> 1. Agendar/remarcar nas próximas 3 horas → *"data/horário no passado"*.
> 2. O que passava era **gravado 3 horas antes** do combinado.
> 3. Os horários livres das próximas 3 horas **sumiam** da lista; e a faixa de
>    dias marcava o dia de hoje como sem vaga.
>
> **O que torna este defeito caro: ele não existe na máquina de quem programa.**
> Local, tudo funciona. Só quebra publicado — e a 0201 já tinha ensinado metade
> da lição (o *dia*), sem alcançar a *hora*.
>
> **A correção.** `instantFromBrazil()` / `startOfDayInBrazil()` / `weekdayOf()`
> em `src/lib/dates.ts`, com o deslocamento vindo do `Intl` e **não de um −3
> cravado** — se o horário de verão voltar, um número fixo erraria por uma hora
> durante meses. Onze testes, comparando com instantes absolutos, e **a suíte
> inteira roda também com `TZ=UTC`**.
>
> **E um guarda para não voltar:** `dates.test.ts` varre `src/app` e reprova as
> duas formas do defeito (hora vinda de variável; fronteira de dia virando
> instante). A primeira versão da régua acusou 10 arquivos, incluindo código
> correto — foi afiada até acusar só os 2 que quebravam de verdade
> (`agenda/day-strip.tsx` e `relatorios/page.tsx`, achados por ela).
>
> **Sem reparo de dados: a produção tinha ZERO agendamentos** (conferido no
> banco antes de mexer). O que existia no banco de teste é dado de teste.
>
> **Fora da agenda, o mesmo defeito estava nos filtros de período** de
> Relatórios, Centro de Planejamento e painel do Comercial: começavam às 21h do
> dia anterior e cortavam a tarde do último dia.
>
> **Limite declarado:** `src/lib/agenda-view.ts` (contas de semana/mês) ainda
> usa o relógio da máquina. Não afeta a operação — a agenda abre entre 8h e 19h,
> dentro da janela em qualquer dos dois fusos — e o dia de referência passou a
> ser ancorado ao **meio-dia**, que nenhum deslocamento de 3 horas empurra para
> o dia vizinho. Limpar aquele módulo é tarefa à parte: ele é compartilhado com
> o navegador.
>
> **E o relógio ficou visível** (pedido do dono no mesmo dia): data e hora no
> rodapé da barra lateral, **sempre no horário de Brasília** — não no do
> aparelho, porque é o de Brasília que decide tudo. Em *Sistema* há o painel de
> relógio, que compara o computador com o servidor e **avisa quando a diferença
> passa de 2 minutos**: computador com hora errada faz horários parecerem
> passados sem que o sistema tenha culpa.

> **COMPRAS C4 — O PAINEL (v0.219.0, migração 0243). MÓDULO COMPRAS COMPLETO.**
> Em Compras › Painel de compras.
>
> Ele existe para responder à pergunta que originou o módulo: **centralizar a
> compra na franqueadora vale a pena?** Daí os dois números principais:
>
> - **Economia da negociação** — o preço negociado contra a previsão, por
>   rodada e acumulado.
> - **Comprado por fora** — material lançado direto no Estoque, sem passar por
>   pedido. É o vazamento que corrói o poder de negociação.
>
> **Uma ressalva que está escrita na tela:** a economia é medida contra a
> PREVISÃO, não contra o que teria sido pago. Se a previsão estiver velha, o
> número engana para mais. Enquanto houver poucas compras registradas, ele
> serve como direção, não como valor exato.
>
> **Economia negativa aparece** — se a negociação saiu pior que a previsão, o
> painel mostra. Esconder seria o pior uso possível dele.
>
> Tem também fornecedores (volume, valor, **prazo médio de entrega** e preço
> cobrado a mais) e os itens mais comprados.
>
> **A franqueadora vê a rede** e pode filtrar por unidade; **gerente e
> franqueado veem a própria** — mostrar ao franqueado quanto a rede economizou
> para ele é o argumento que sustenta a centralização.
>
> **623 testes** (11 novos).


> **COMPRAS C3b — O RECEBIMENTO (v0.218.0, migração 0242).** Em Compras ›
> Receber entrega. **Fecha o ciclo pedido × recebido × pago.**
>
> Quem recebe confirma **o que realmente chegou**, item a item. O campo já vem
> preenchido com o que falta — digitar de novo o que o sistema sabe é onde o
> erro entra.
>
> - **A nota manda no preço.** O que entra no estoque é o valor da nota, não o
>   negociado. Quando divergem, o sistema **aceita e avisa**: barrar o material
>   na porta por causa de centavos deixaria a clínica com saldo errado. A
>   diferença vira o acompanhamento *"o fornecedor cobrou diferente do
>   combinado"*.
> - **Receber em parte é normal.** Pediu 10, vieram 8: entram 8 e o pedido
>   continua esperando 2. Ele só fecha quando tudo chegou.
> - **Sobra num item não compensa falta em outro** — compensar esconderia a
>   pendência com o fornecedor.
> - **O dinheiro segue o caminho de sempre:** a entrada e a conta a pagar saem
>   do mesmo caminho da compra avulsa de material. Um caminho só para
>   "compra vira dívida".
>
> **612 testes** (17 novos). **Próximo: C4 — o dashboard de compras.**

> **COMPRAS C3a — A UNIDADE APROVA, E O PEDIDO NASCE (v0.217.0, migração 0241).**
> Em Compras › *Ver o que a Franqueadora negociou para a unidade*.
>
> O gerente vê item a item, com **o preço negociado ao lado da previsão** — a
> economia fica explícita. Aprova ou recusa cada um; a recusa aceita motivo, e
> a Franqueadora enxerga.
>
> Aprovado, nascem os **pedidos: um por fornecedor** (código `PD-`). Cada um é
> faturado, pago e entregue separadamente — por isso a rodada e o pedido são
> coisas diferentes desde o plano.
>
> - **A parte da unidade agora fica GRAVADA** quando a rodada fecha. Antes era
>   calculada na hora; se ficasse assim, editar a rodada depois mudaria em
>   silêncio o que a unidade já tinha aprovado.
> - **Silêncio não vira aprovação.** Sem decisão, o pedido não nasce — é
>   dinheiro da unidade. A Franqueadora vê quem não respondeu.
> - **Item que já virou pedido não volta atrás** por aqui: desfazer exige
>   cancelar o pedido, que é o documento.
> - **A migração grava as partes das rodadas já fechadas**, para o teste
>   anterior não precisar ser refeito.
>
> **Próximo: C3b — o recebimento** (amarrar a nota ao pedido e comparar pedido
> × recebido, com a entrada no estoque saindo daí).

> **COMPRAS C2 — A MESA DE NEGOCIAÇÃO (v0.216.0, migração 0240).** Em Compras ›
> mesa da Franqueadora (`/compras/rodadas`), só para o Comprador, o Admin e o
> Financeiro da Franqueadora.
>
> O comprador junta as listas enviadas numa **rodada** e vê tudo **consolidado
> por item** — *"Resina A2 — 47 tubos, de 6 unidades"* — com a previsão de custo
> do C1 ao lado. Registra a **cotação de cada fornecedor** (preço por item,
> prazo, condição) e escolhe de quem comprar **cada item**, podendo dividir.
>
> - **Em branco não é zero.** Fornecedor que não cotou fica em branco e **não
>   concorre**; zero é um preço de verdade (bonificação) e concorre. Tratar os
>   dois igual faria a mesa premiar quem não respondeu.
> - **O troféu marca o melhor preço, mas quem decide é você** — prazo e condição
>   às vezes valem mais que centavos.
> - **Item sem cotação nenhuma não trava a rodada:** volta para a unidade como
>   não negociado, e ela resolve local (que já é medido desde o C1).
> - **A franqueadora pode mudar a quantidade**, com o motivo registrado — a
>   unidade vê a mudança ao aprovar no C3, porque é ela quem paga.
> - **O rateio entre as unidades é proporcional ao pedido**, e a sobra dos
>   arredondamentos vai para quem mais pediu: a soma das partes bate com o total
>   comprado.
> - **A economia da rodada** (previsto × negociado) já aparece no topo — é o
>   número que prova ou derruba a decisão de centralizar.
>
> **597 testes** (14 novos). **Próximo: C3 — a unidade aprova e o pedido nasce.**
> **COMPRAS C1 — A LISTA DA UNIDADE (v0.215.0, migrações 0238 e 0239).** Novo
> módulo, no menu lateral ao lado do Estoque. Retomada do plano congelado em
> 12/08 (`docs/COMPRAS.md`), agora que o Financeiro fechou.
>
> **Rode a 0238 ANTES da 0239** — a primeira só cria o papel novo, e o
> Postgres não deixa criar e usar um papel na mesma transação.
>
> **Botão "Gerar lista de compras"**: traz tudo abaixo do mínimo, já na
> quantidade de embalagens que o Estoque sugere. Você ajusta, acrescenta o que
> faltar e envia à Franqueadora.
>
> **A previsão de custo tem três degraus, e a tela diz qual usou:** última
> compra desta unidade → última compra da rede → custo médio atual. Um preço
> de dois anos atrás parece tão sólido quanto o de ontem quando aparece
> sozinho — por isso a origem e a data vêm junto, e o que passou de seis meses
> aparece marcado.
>
> **Linha livre** para o que não se estoca (uma cadeira, um conserto), com a
> conta de despesa escolhida na hora.
>
> **Suas três decisões:** papel novo de **Comprador da Franqueadora** (quem
> compra não é quem paga); **compra local permitida e marcada** (proibir não
> impede a compra, só a tira do sistema — marcada, ela vira vazamento medido);
> e a franqueadora poderá alterar quantidades **com a mudança visível** para a
> unidade aprovar, quando chegarmos ao C2.
>
> **Item sem preço não impede o envio:** a Franqueadora vai cotar de qualquer
> jeito, e exigir previsão travaria justamente a primeira compra de um item.
>
> **583 testes** (15 novos). **Próximo: C2 — a mesa de negociação da
> franqueadora.**

> **FIN8.3 — O PAINEL DA REDE (v0.214.0, migração 0237). O FINANCEIRO FECHA
> AQUI.** Em Financeiro › Painel da rede, só para a Franqueadora.
>
> A tela responde *"em qual unidade eu entro primeiro?"* — o Consolidado
> responde outra coisa (quanto a rede deu).
>
> - **Semáforo por unidade.** Vermelho é só o que já dói: caixa negativo
>   previsto ou taxa da rede vencida. Amarelo é o que ainda dá para resolver
>   (orçamento estourando, atrás do ponto de equilíbrio, atraso alto, mês
>   anterior não fechado). Se tudo fosse vermelho, o painel deixaria de ordenar
>   prioridade — e a lista já vem ordenada por quem está pior.
> - **Cobrança das taxas**, por unidade: apurado, recebido, em aberto e
>   **vencido**. Fecha o ciclo do split — a franqueadora cobrava e não tinha
>   onde olhar quem pagou.
> - **Faturamento da rede mês a mês**, últimos 12 meses, com variação e média
>   por unidade.
>
> **Os alertas vêm da última apuração** (o sistema roda às 9h). O painel lê o
> que o motor já apurou em vez de recalcular: recalcular poderia mostrar número
> diferente do aviso que a unidade recebeu, e painel que discorda do aviso é
> confusão. Tem botão para **apurar na hora**.
>
> **568 testes** (14 novos).

> **FIN8.2 — CONSOLIDAÇÃO (v0.213.0, migração 0236).** Em Financeiro ›
> Consolidado, **só para a Franqueadora**.
>
> **Duas telas que não podem se misturar:**
>
> - **Resultado do Grupo** = franqueadora + unidades **próprias**. O resultado
>   de quem é dono do negócio.
> - **Faturamento da Rede** = todas as unidades lado a lado, com ranking,
>   comparação com a média e margem. Só para comparar.
>
> Somar os dois é o erro que faz uma rede parecer dez vezes maior do que é: a
> franqueadora ganha o **royalty** da franqueada, não a receita da cadeira dela.
>
> **A eliminação, explicada:** quando uma unidade própria paga royalty à
> franqueadora, o dinheiro trocou de bolso dentro de casa. Isso já se anula
> sozinho no **lucro** — o que a eliminação conserta é o **faturamento**, que
> sem ela apareceria inflado dos dois lados. A tela mostra uma coluna de
> eliminado e avisa quais contas sumiram inteiras.
>
> **Cada linha abre por unidade** (não por lançamento): aqui a pergunta é quem
> trouxe o número. O caminho até o documento continua na DRE da unidade.
>
> **Própria ou franqueada agora tem interruptor.** A marcação existia desde o
> começo do Financeiro e nunca teve tela — sem ela, o Resultado do Grupo
> mostraria só a franqueadora para sempre. **Hoje as três unidades estão como
> franqueadas**; se alguma for própria, mude ali.
>
> **Limite declarado:** só é eliminado o que dá para rastrear até a conta de
> taxa que gerou o par. Lançamento entre empresas feito à mão fica de fora, e a
> tela diz isso.
>
> **554 testes** (9 novos). **Próximo: FIN8.3 — painel da rede.**

> **FIN8.1c — DESCONTO POR PONTUALIDADE (v0.212.0, migração 0235).** Fecha os
> quatro pedidos sobre as taxas da rede.
>
> Em **Taxas da rede**, cada taxa ganhou o campo *"Desconto se pagar em dia
> (%)"*. Ele segue a mesma cascata: o padrão da rede vale, e uma unidade pode
> ter acordo próprio.
>
> **Como você escolheu:** a conta **nasce cheia** e o abatimento entra na hora
> de pagar. Em **Contas a pagar**, ao abrir a baixa de uma conta de taxa dentro
> do prazo, aparece uma faixa verde com o desconto e o valor já vem descontado.
> Marcar/desmarcar recalcula.
>
> - **O desconto é redução de despesa, não entrada de dinheiro.** A unidade não
>   ganhou nada por pagar em dia — ela gastou menos, e a DRE mostra a despesa
>   líquida.
> - **A franqueadora também recebe menos**, e o lançamento dela cai junto. Sem
>   isso, a receita da rede ficaria inflada no valor dos descontos concedidos.
> - **A tela sugere; o banco decide.** Desconto acima do concedido é recusado.
> - Incide sobre o **saldo**, não sobre o valor original: conta paga pela
>   metade fora do prazo não ganha prêmio sobre a parte atrasada.
> - Vale só para **contas de taxa da rede**. Conta de fornecedor tem desconto
>   negociado caso a caso.
>
> **545 testes** (6 novos).

> **Campanha vale para VÁRIAS taxas (v0.211.1, migração 0234).** Ao criar a
> campanha, marque **todas as taxas** ou escolha **quantas quiser** na lista.
> Antes só dava para escolher uma ou todas, e o caso comum é o meio-termo:
> "campanha de abertura: royalty e fundo pela metade, o resto normal".
>
> Campanha com taxas escolhidas **ganha** de campanha que vale para todas — o
> mais específico manda, como no resto do sistema.
>
> Se a seleção misturar taxa percentual com taxa fixa, "trocar o valor" fica
> indisponível (trocar por qual?) e a tela pede para usar **descontar do valor
> vigente**, que serve para as duas naturezas.
>
> **Excluir uma taxa que está em campanha passa a ser recusado:** se ela saísse
> sozinha da lista, a campanha ficaria sem taxa nenhuma — e campanha sem taxa
> vale para TODAS.

> **FIN8.1b — CADASTRAR TAXAS E LANÇAR CAMPANHAS (v0.211.0, migração 0233).**
> Em Financeiro › Taxas da rede.
>
> **Botão "Nova taxa".** As seis deixaram de ser uma lista fixa no sistema: você
> cadastra quantas quiser, dizendo o nome, se é percentual ou valor fixo, e as
> **duas contas do plano** (a despesa na unidade, a receita na franqueadora).
> As contas são escolhidas entre as que já existem — se faltar a certa, crie no
> Plano de contas antes.
>
> **Inativar ou excluir.** Inativar para de cobrar daqui para frente e mantém o
> histórico. Excluir **só se a taxa nunca foi cobrada**; se já tem cobrança, o
> sistema recusa e explica por quê. As seis originais podem ser inativadas, mas
> nunca apagadas.
>
> **Campanhas por período.** *"Royalty a 3% em setembro e outubro"*, *"isenção
> da taxa de sistema nos 3 primeiros meses"*. Com data de início e fim, para a
> rede inteira ou para uma unidade, e com o motivo registrado. Dois formatos:
> **trocar o valor** (zero = isenção) ou **descontar** uma porcentagem do que
> está valendo.
>
> A campanha **ganha do acordo da unidade**, que ganha do padrão da rede — e a
> faixa verde no topo da tela mostra o que está valendo hoje.
>
> **Campanha não mexe no passado:** o percentual fica congelado em cada baixa. E
> ele vale pelo **dia da baixa**, não pelo dia de hoje — baixa lançada com
> atraso cobra o que valia quando o dinheiro entrou.
>
> **535 testes** (10 novos). **Próximo: o desconto por pontualidade** (o quarto
> pedido), que mexe no pagamento dentro de Contas a pagar.

> **FIN8.1 — TAXAS DA REDE E SPLIT DE PAGAMENTO (v0.210.0, migração 0232).** Em
> Financeiro › Taxas da rede.
>
> **Seis taxas:** royalty, fundo de propaganda, centro de planejamento e
> comercial (percentuais) + taxa de sistema e SDR (valores fixos mensais).
>
> **A base é o dinheiro que entra.** Cada baixa de parcela cobra os percentuais
> sobre o valor recebido, na hora. Três coisas que isso resolve sozinho:
> desconto concedido já está embutido no que entrou; parcela que nunca foi paga
> não gera taxa; e o franqueado confere olhando o próprio extrato.
>
> **A tela de configuração** tem o padrão da rede e a exceção por unidade — e a
> linha da exceção guarda **o motivo do acordo diferente**. Configuração que
> diverge sem registro de por quê vira discussão de memória seis meses depois.
> *Desligar* uma taxa (acordo: esta unidade não paga) é diferente de *apagar* a
> exceção (volta a seguir a rede).
>
> Tem também um simulador: *"se eu receber R$ X no mês, pago R$ Y"* — inclusive
> mostrando que mês sem faturar ainda paga as taxas fixas.
>
> - **O percentual fica congelado em cada baixa.** Mudar a regra não recalcula o
>   que já foi cobrado.
> - **Cada taxa vira uma conta a pagar por mês**, que cresce conforme os
>   recebimentos entram — é por lá que ela aparece no fluxo de caixa e na DRE.
> - **Padrão da rede começa em zero**, desligado, até você definir os números.
> - **Receber nunca é recusado:** se a baixa cai num mês já fechado, a taxa vai
>   para o mês aberto, como nota que chegou atrasada.
>
> **Limite declarado:** o ASAAS ainda não está plugado, então o split **não é
> retido** — a unidade recebe tudo e paga a rede pela conta. Quando entrar, o
> mesmo cálculo vira o valor retido.
>
> **525 testes** (13 novos).

> **FIN7.4 — FECHAMENTO DE COMPETÊNCIA (v0.209.0, migração 0231).** Em
> Financeiro › Fechamento. **Fecha o FIN7.**
>
> Fechar um mês faz o sistema **recusar lançamento novo de competência** nele:
> depois de conferido, o resultado não muda mais sozinho na semana seguinte.
>
> **O que continua livre:** receber uma parcela, pagar uma conta e conciliar o
> extrato. Pagar hoje uma conta de janeiro não altera o resultado de janeiro —
> se a trava pegasse nisso, fechar o mês quebraria o trabalho da recepção no dia
> seguinte, e na prática ninguém fecharia mês nenhum.
>
> - **A unidade fecha; a Franqueadora reabre**, com motivo escrito que fica
>   registrado. Trava que quem está travado destrava sozinho vira lembrete, não
>   controle.
> - **A conferência antes de fechar não bloqueia** — mostra o que ficou pendente
>   (depreciação não rodada, contas vencidas, parcelas sem baixa, banco não
>   conciliado, sessões que não baixaram material) e o botão passa a dizer
>   *"fechar mesmo assim"*. Bloquear faria o mês nunca fechar.
> - **A depreciação é a pendência em vermelho:** fechar sem ela deixa o
>   resultado do mês subestimado, e corrigir depois exige reabrir.
> - **Não dá para fechar fora de ordem** nem mês que ainda não terminou.
> - A DRE ganha um **selo de período fechado** quando você olha um mês travado.
>
> **512 testes** (19 novos).

> **FIN7.3 — OS ALERTAS DO FINANCEIRO (v0.208.0, migração 0230).** Quatro
> avisos, verificados **todo dia às 9h**, direto na Central de Notificações
> (categoria nova, **Financeiro**):
>
> 1. **Orçamento estourando** — uma despesa já passou de 90% da meta antes de o
>    mês acabar. Só despesa: estar com 90% da meta de receita é notícia boa.
> 2. **Caixa negativo previsto** — com a data e quanto falta.
> 3. **Faturamento atrás do ponto de equilíbrio**, faltando poucos dias.
> 4. **Atraso a receber acima do limite.**
>
> **Cada aviso sai uma vez.** Ele só volta se a situação sumir e reaparecer —
> alerta que repete todo dia vira paisagem, e aí o gerente ignora inclusive o
> que importava.
>
> **Quem recebe:** gerente e franqueado **da unidade**. A franqueadora fica de
> fora de propósito: com 200 unidades seriam centenas de avisos por dia.
>
> **Os limites são seus.** Em Financeiro › Configuração, um bloco novo com os
> quatro números e um botão **Verificar agora**. A unidade ajusta os próprios
> limites; multa e juros continuam sendo regra da rede.
>
> **Correção que entrou junto:** a configuração financeira dizia funcionar em
> cascata "campo a campo", mas não funcionava — qualquer linha de unidade
> congelava multa e juros nos valores padrão, e uma mudança futura da rede nunca
> chegaria naquela unidade, sem nada na tela denunciando.
>
> **493 testes** (2 novos).

> **FIN7.1/7.2 — ORÇAMENTO E ORÇADO × REALIZADO (v0.207.0, migração 0229).** Em
> Financeiro › Orçamento, com duas vistas: **Planejar** e **Comparar**.
>
> O sistema responde o que aconteceu; o orçamento acrescenta o que **deveria**
> ter acontecido. É a diferença entre descobrir no dia 30 que o marketing
> estourou e ser avisado no dia 12.
>
> **Suas decisões:** a **unidade** monta o próprio orçamento (a franqueadora vê,
> não impõe); a meta cobre **receita e despesa**; e o realizado é por
> **competência**, o mesmo recorte da DRE.
>
> - **Diferença positiva é sempre "melhor que o previsto"** — receita acima da
>   meta e despesa abaixo dela dão o mesmo sinal. Você digita sempre valor
>   positivo; o sistema sabe se a conta soma ou subtrai.
> - **Mês e acumulado do ano lado a lado.** Quem paga o seguro anual em março
>   estoura março e fecha o ano no lugar — só o acumulado mostra isso.
> - **Farol com folga de 5%** (acima de 10%, "fora"): orçamento acertado no
>   centavo não existe, e alarme que dispara com 1% ninguém olha.
> - **Copiar o ano anterior com reajuste** ou **sugerir pela média dos últimos 3
>   meses** — nenhum dos dois apaga meta já preenchida. A sugestão é rascunho: a
>   média achata o sazonal.
> - **Limite:** orçamento por conta e mês, **sem centro de custo**.
>
> **491 testes** (17 novos).

> **FIN6.3 — PONTO DE EQUILÍBRIO E A PONTE LUCRO × CAIXA (v0.206.0, migração
> 0228).** Em Financeiro › Ponto de equilíbrio. **Fecha o FIN6.**
>
> **Quanto preciso faturar para não dar prejuízo?** A conta depende de separar
> custo que acompanha o faturamento (material, repasse, taxa do cartão,
> imposto) de custo que existe com a cadeira vazia (aluguel, salário). Essa
> separação **já estava no Plano de contas** desde o FIN0 e é **editável** —
> se uma conta estiver do lado errado, você corrige lá e o número muda junto.
>
> - **Dois pontos, não um:** o contábil inclui a depreciação; o **de caixa**
>   não. "Estou destruindo valor?" e "vai faltar dinheiro este mês?" são
>   perguntas diferentes.
> - **Margem de segurança:** quanto o faturamento pode cair antes de virar
>   prejuízo — o número que diz se o mês bom foi folga ou sorte.
> - **O dia da virada:** no ritmo do período, o dia em que o faturamento passou
>   do ponto. Virar no dia 12 ou no dia 28 é a mesma conta com folgas
>   diferentes.
> - **Se os custos variáveis comerem toda a receita**, a tela diz que não existe
>   faturamento que resolva: o problema é preço ou custo direto, não volume.
>
> **Do lucro ao caixa** — a segunda metade da tela responde "deu lucro, então
> por que o caixa caiu?". Sai do lucro e chega na variação do caixa, linha por
> linha: depreciação que não sai do bolso, vendas ainda não recebidas, despesas
> ainda não pagas, compra de bens, distribuição de lucros.
>
> **A ponte fecha por construção, não por estimativa:** cada lançamento cai num
> de três baldes (só competência, só caixa, os dois). Se sobrar um centavo sem
> explicação, **a tela avisa** em vez de esconder numa linha "outros".
>
> **474 testes** (15 novos).

> **FIN6.2 — O FLUXO DE CAIXA (v0.205.0, migração 0227).** Em Financeiro ›
> Fluxo de caixa. A DRE responde *"o mês deu lucro?"*; esta responde a outra,
> que é a que quebra clínica lucrativa: **vai faltar dinheiro, e quando?**
>
> **Realizado** vem do razão, pela data em que o dinheiro entrou ou saiu — é
> exatamente a metade que a DRE passou a ignorar na 0226. **Previsto** vem das
> parcelas e contas em aberto, pelo que **ainda falta** (valor − já pago): o
> razão guarda o valor cheio, e só o documento sabe o saldo. Cartão entra pela
> **data de liquidação**, não pelo vencimento.
>
> O que a tela mostra:
>
> - **O aviso:** o primeiro dia em que o saldo fica negativo, e de quanto. Sai
>   sempre da conta **diária** — agrupado por mês, um buraco no dia 8 coberto
>   por um recebimento no dia 25 sumiria, e é ele que faz o cheque voltar.
> - **Vencido fica FORA da projeção**, numa faixa própria: a data já falhou uma
>   vez, e contá-la de novo é como projeção de caixa mente para o lado otimista.
> - **Operacional × investimento × financiamento** — separa "a operação gera
>   caixa" de "fechou no azul porque vendeu uma cadeira".
> - **Todo período abre** até o lançamento e o documento.
> - Agrupamento por dia, semana ou mês; padrão 30 dias para trás e 90 para a
>   frente, porque o passado é a régua que diz se a projeção é plausível.
>
> **Saldo de partida** = o saldo inicial das contas bancárias (campo que a
> Conciliação já pede) mais o caixa anterior. Sem conta cadastrada começa em
> zero **e a tela avisa**.
>
> **Correção de segurança junto:** função `security definer` passa por cima do
> RLS, e a DRE e a lista de bens tinham ficado sem checagem de quem pode ler.
> Agora todas usam a mesma guarda (`can_see_clinic_finance`).
>
> **459 testes** (17 novos).

> **CORREÇÃO — A DRE SOMAVA QUASE O DOBRO (v0.204.1, migração 0226).**
> Conferência no razão contra os dados reais, antes de o teste terminar. Duas
> causas, as duas corrigidas:
>
> 1. **Liquidação não é fato gerador.** O razão grava duas linhas por venda, de
>    propósito: uma na competência (a parcela nasce) e outra no caixa (o cliente
>    paga). É o que permite DRE e fluxo de caixa lendo o mesmo razão — e a DRE
>    estava somando as duas. Parcela paga virava receita de novo; conta paga,
>    despesa de novo. Agora `receipt_cash` e `payable_cash` ficam de fora — são
>    exatamente as linhas que o **fluxo de caixa (FIN6.2)** vai ler.
>    Multa, juros, taxa de adquirente, boleto e extrato conciliado **continuam**:
>    nascem já pagos e são o único registro do fato.
> 2. **Venda cancelada continuava como receita** — 43 parcelas, R$ 10.941 de
>    receita fantasma. As contas a pagar já cancelavam o lançamento desde a
>    0194; o recebimento nunca fez. Gatilho nos dois sentidos (descancelar
>    devolve a receita), e parcela cancelada que já recebeu **mantém** a receita
>    — senão o dinheiro ficaria no caixa sem origem no resultado.
>
> **Renegociação não muda:** a parcela vira `renegociada`, não `cancelada`, e
> mantém o lançamento — a receita foi reconhecida na venda.

> **FIN6.1 — A DRE (v0.204.0, migração 0225).** A tela que responde **"o mês deu
> lucro?"** — em Financeiro › DRE.
>
> Por **competência**, como o dono decidiu: cada valor aparece no mês em que o
> fato aconteceu, não no mês em que o dinheiro entrou. A venda de março aparece
> em março mesmo que o cliente pague em junho. É isso que separa esta tela do
> fluxo de caixa, que responde outra pergunta e vem na 6.2.
>
> **Três coisas que fazem a diferença entre uma DRE que se lê e uma que se
> ignora:**
>
> - **Toda linha abre os lançamentos por trás** — a invariante do módulo desde o
>   FIN0 ("todo número chega ao documento") finalmente aparece na tela. Número
>   que não se explica não se usa para decidir.
> - **Análise vertical sobre a receita líquida** — é assim que se enxerga que o
>   material subiu de 8% para 13% mesmo com o faturamento crescendo. Sobre a
>   bruta, toda unidade pareceria mais eficiente do que é.
> - **Comparação com período do mesmo tamanho** — comparar janeiro (31 dias) com
>   fevereiro (28) mostraria uma queda de 10% que é só calendário.
>
> **Duas decisões de estrutura que evitam erro silencioso:** o sinal vem da
> direção do lançamento (entrada soma, saída subtrai), então cada subtotal é uma
> soma simples e nenhuma conta nova precisa ser cadastrada numa tabela de
> "soma/subtrai". E **estorno some dos dois lados**: filtrar só por status
> deixaria o contra-lançamento sozinho, e a receita estornada entraria como
> despesa.
>
> **Compra de bens e de estoque não aparecem na DRE** — viram ativo e entram no
> resultado aos poucos, pela depreciação e pelo consumo. A tela diz isso.
>
> **442 testes** (14 novos).

> **FIN6.0 — BENS E DEPRECIAÇÃO (v0.203.0, migração 0224).**
>
> **Comprar um bem não é gastar** — a mesma regra que já vale para o estoque.
> Uma cadeira de R$ 30 mil não afunda o mês em que foi comprada: ela entra como
> **ativo** e vira **R$ 250 por mês durante dez anos**, que é o que de fato
> custa usá-la. É essa conta que faz a DRE dizer a verdade sobre cada mês — sem
> ela, o mês da compra pareceria péssimo e os dez anos seguintes, bons demais.
>
> O dono escolheu **construir o cadastro de bens** em vez do lançamento manual
> que eu havia recomendado pelo prazo. A escolha é melhor: a DRE passa a
> consumir um número **calculado**, não digitado.
>
> **Regras travadas:**
>
> - **Depreciação linear, e a última parcela absorve o resíduo** — a mesma regra
>   das parcelas de venda. Sem ela, R$ 10.000 em 36 meses deixaria centavos
>   órfãos e o bem nunca zeraria.
> - **Começa no mês seguinte à entrada em uso** — que é diferente da data da
>   compra: equipamento comprado em dezembro e instalado em fevereiro só
>   deprecia a partir de março.
> - **Rodar duas vezes é seguro** (único por bem + mês) e **nunca deprecia além
>   do custo**.
> - **Vida útil com padrão por categoria, editável.** Padrão que ninguém pode
>   mudar vira número errado com cara de oficial.
> - **Baixa** para a depreciação e joga o valor restante no resultado — senão o
>   sistema depreciaria para sempre uma cadeira que já foi para o lixo.
>
> A tela mostra o número que a DRE vai usar: **quanto de depreciação por mês** —
> o custo fixo que a clínica carrega só por ter os equipamentos que tem, mesmo
> num mês sem gastar nada. Ele entra no ponto de equilíbrio (FIN6.3).
>
> **428 testes** (11 novos). **Próximo: FIN6.1 — a DRE.**

> **LEITURA DO XML DA NOTA FISCAL (v0.202.0, migração 0223).**
>
> **O problema não é ler a nota — é saber que item é aquele.** O fornecedor
> escreve `RESINA COMP Z350XT A2 4G 3M`; no cadastro está `Resina composta A2`.
> Nenhuma regra de texto faz um virar o outro: a mesma resina tem descrição
> diferente em cada distribuidor, e às vezes muda entre duas notas do mesmo
> fornecedor. Casar por nome seria a maneira certa de gravar material errado
> dando baixa em procedimento errado.
>
> **A saída é não usar o nome.** A nota traz códigos, e código não muda:
>
> 1. **GTIN** (código de barras) — identifica o produto **no mundo**: um
>    fornecedor novo já é reconhecido de primeira. Validado com dígito
>    verificador, porque a NF-e aceita "SEM GTIN" e alguns emissores põem lixo
>    ali — e um GTIN inválido virando chave amarraria dois produtos diferentes
>    ao mesmo item, sem ninguém perceber.
> 2. **CNPJ + código do produto** — aquele item naquele fornecedor.
> 3. **Descrição** — só **sugere**; nunca casa sozinha.
>
> **É a sua confirmação que cria o vínculo** — por isso o sistema acerta mais a
> cada nota. E o aprendizado é **da rede**: o que Cambé amarra, Londrina recebe
> pronto.
>
> A tela lê o arquivo, monta a nota (fornecedor pelo CNPJ, número, data e **os
> vencimentos, que saem das duplicatas**) e marca cada linha: *código de
> barras*, *já vinculado*, *sugestão — confira* ou *sem item*. **Nada é gravado
> antes de você confirmar**; ao confirmar, entra pela mesma porta da E4.
>
> **A mesma nota não entra duas vezes** (chave de 44 dígitos travada no banco):
> importar de novo dobraria o estoque **e** a conta a pagar. O XML fica guardado
> em bucket privado — é documento fiscal.
>
> **Padrão do nosso nome:** o que tem campo próprio não entra no nome. `Resina
> composta A2` — marca, embalagem e fator já são campos. Senão o mesmo item vira
> dois no consolidado da rede.
>
> **417 testes** (19 novos). **Fora do escopo:** download da SEFAZ (certificado
> A1), PDF/DANFE (exigiria OCR) e notas de serviço.

> **ESTOQUE E5 — INVENTÁRIO, REPOSIÇÃO E EXCESSO (v0.201.0, migração 0222).
> MÓDULO ESTOQUE COMPLETO.**
>
> **1. Inventário.** Você abre a contagem, conta a prateleira e informa o que
> achou. A **diferença não é um erro a apagar** — ela mede perda, furto, kit mal
> cadastrado e consumo fora do previsto. Por isso vira **ajuste com motivo**, ao
> lado do que o sistema esperava, e não uma correção silenciosa.
>
> **A contagem congela o esperado.** Entre contar a gaveta e aplicar a contagem
> pode ter havido um atendimento. Se o ajuste fosse *"deixe o saldo igual ao
> contado"*, ele **apagaria esse consumo legítimo**. O ajuste sai contra o que o
> sistema dizia **quando você começou a contar**.
>
> Contar e corrigir são atos diferentes: a folha fica aberta enquanto se conta e
> só vira ajuste quando aplicada — dá para descartar sem deixar rastro no saldo.
> **Sobra e falta aparecem separadas**: compensar as duas esconderia que faltou
> um item caro e sobrou um barato.
>
> **2. Lista de reposição.** O que comprar, em **embalagens** — é assim que se
> compra — e arredondado para cima: meia caixa não existe, e faltar custa mais
> que sobrar um pouco. Sem máximo definido, o alvo é o dobro do mínimo; repor só
> até o mínimo deixaria o item em alerta no dia seguinte.
>
> **3. Acima do máximo.** O alerta que faltava: falta todo mundo olha, sobra
> ninguém olha. Excesso é dinheiro parado — e, em material com validade, perda
> marcada para acontecer. A tela mostra quanto sobra e quanto isso vale.
>
> **398 testes** (10 novos). **Próximo: leitura do XML da nota fiscal.**

> **ESTOQUE E4 — A COMPRA ENTRA NA CONTABILIDADE (v0.200.0, migração 0221).**
> Até aqui o estoque andava sozinho: o material entrava e saía e o Financeiro
> não ficava sabendo. Esta etapa fecha o círculo, e é ela que faz o DRE do FIN6
> nascer certo em vez de nascer torto.
>
> **Comprar não é gastar.** A nota vira conta a pagar classificada em **6.1.01
> (Estoque de materiais)** — um ativo, que não entra no resultado. **Gastar é
> usar:** o consumo vira custo em **2.2.01**, com competência na data do
> procedimento. Sem isso, o mês da compra parece péssimo e o mês do uso parece
> ótimo.
>
> Como cada movimento também baixa o ativo, **o saldo de 6.1.01 é o valor do
> estoque** — e a tela compara os dois: *"prateleira R$ X · contabilidade R$ Y"*.
> Divergiu, algo escapou; melhor descobrir por um número do que por um balanço.
>
> **Perda não é custo de procedimento** (decisão do dono): consumo em 2.2.01,
> quebra/vencimento/inventário em **2.2.02**. Juntos, o custo dos seus
> procedimentos subiria por causa de material que caiu no chão — e o
> desperdício, que é o problema de verdade, ficaria escondido dentro do custo do
> serviço.
>
> **Uma tela só:** a nota de compra cria as entradas de estoque **e** as contas a
> pagar de uma vez, numa transação. Se a conta a pagar falhasse depois das
> entradas, o estoque subiria sem a obrigação e a conferência nunca mais
> fecharia. As parcelas têm de fechar com o total da nota.
>
> **Achado na primeira sincronização (19/09):** o treino tinha 5 fichas criadas
lá mesmo antes da 0260, com a mesma numeração `RIS-00000x` da produção para
pessoas DIFERENTES (conferido: nem CPF nem e-mail batem; nenhum cliente ligado).
O código é único e a cópia parou em "gravar a ficha no treino (código 23505)".
Conserto na rotina (não remendo): a ficha LOCAL que ocupa o número é renomeada
para `RIS-00000x-TREINO` e a da produção entra com o número certo — nada é
apagado, e o caso futuro (`000003`, `000007`, `000009`) se resolve sozinho.
Duas fichas COPIADAS com o mesmo número param a cópia com aviso (não deveria
acontecer: a produção não repete código).

**Limites declarados:** nota com serviço junto (frete) → só as linhas de
> estoque aqui · devolução ao fornecedor fica de fora · **entrada manual não
> contabiliza** (não há documento nem obrigação), e a conferência mostra a
> diferença em vez de escondê-la · nada retroativo.

> **ENVIAR PARA USO — UM CLIQUE, UMA EMBALAGEM (v0.199.0, migração 0220).**
>
> Pedido do dono: botão rápido em cada item, e **a embalagem sai inteira**.
> *"um tubo de resina, um frasco de adesivo, um pacote de algodão, um pacote de
> sugador não deve ser retirado 1 a 1 do estoque"* — está certo: ninguém retira
> 40 sugadores da caixa, retira a caixa.
>
> A 0219 já sabia abrir embalagem, mas só para itens fracionados (resina,
> adesivo) e com o botão escondido dentro do aviso. Agora o botão **usar** fica
> em cada item que vem em embalagem, e o saldo é lido em embalagem:
>
> > **Sugador** — 2 caixas fechadas **+ 1 em uso (~35%)**
>
> **O percentual é a leitura honesta:** o rendimento já é estimado, então
> "~35% do frasco" diz mais que "7 aplicações", que sugere uma precisão que a
> conta não tem.
>
> **Regra única do consumo:** sai do que está em uso; sem nada em uso, sai do
> fechado. A exceção é o item fracionado, onde o consumo sem nada aberto fica
> negativo de propósito — é o único jeito de o sistema dizer "usaram resina sem
> ninguém ter aberto tubo nenhum". Para sugador esse aviso seria ruído.
>
> Enviar um segundo pacote para a sala **não** encerra o primeiro: o acerto da
> sobra/falta só acontece quando a embalagem é dada por encerrada. O custo
> continua igual — enviar para uso não move valor, só muda de prateleira.

> **QUEM ABRE A EMBALAGEM É GENTE (v0.198.0, migração 0219).** Correção pedida
> pelo dono, e ele está certo:
>
> *"não permitir que o sistema abra o próximo sozinho (...) pode ser que o
> sistema vai achar que acabou um produto mas ainda não acabou."*
>
> A 0218 abria a embalagem seguinte quando a conta zerava. **O erro está na
> premissa:** o consumo do kit é *estimativa* — 0,2 g de resina, 1 aplicação de
> adesivo — e estimativa não sabe se o frasco acabou. Abrir sozinho fazia o
> sistema afirmar um fato físico que ele não tem como conhecer, e o saldo de
> embalagens fechadas passava a cair por conta própria.
>
> Agora: o consumo desconta do que está em uso e **pode ficar negativo** —
> negativo aqui não é erro, é a estimativa dizendo *"pela conta este frasco já
> deveria ter acabado"*. O sistema **avisa** ("confira o que está em uso") com
> três situações: *acabando*, *deve ter acabado* e *houve consumo sem nenhuma
> embalagem aberta*. Quem olha a bancada decide, com um botão **"Abrir frasco"**.
>
> **A troca é o momento da verdade,** e é onde a estimativa se acerta com a
> realidade: a sobra (ou a falta) da embalagem anterior vira um **ajuste
> registrado com motivo**, em vez de ser arrastada para a próxima — senão o erro
> de uma contamina todas as seguintes.

> **VENDA DIRETA BAIXA · FRASCO EM USO · KIT DE ATENDIMENTO (v0.197.0, 0218).**
>
> **1. Bug, e maior do que ele viu.** Na venda direta o procedimento já nasce
> concluído: a sessão é *criada* pronta, não criada e depois concluída. Os
> gatilhos escutavam só a *mudança* de status, então nunca eram acionados.
> **O mesmo buraco estava no repasse ao dentista (FIN5):** procedimento vendido
> na venda direta nunca gerou repasse. No banco: **68 sessões concluídas por
> venda direta, zero repasses, zero baixas.** Sem apuração retroativa (decisão
> do dono). Fica a regra: *gatilho de conclusão tem de ouvir a criação — há
> fluxo que nasce concluído*.
>
> **2. "1 frasco em uso" no lugar de "2,78 ml".** Ele está certo, e o problema é
> de leitura, não de conta: ninguém tem 2,78 ml de adesivo, tem **um frasco pela
> metade**. O saldo passa a ter dois números — **fechados** e **em uso** — e o
> consumo sai do frasco aberto. Quando ele acaba, o sistema **abre o próximo** e
> registra a abertura, então o "1 em uso" nunca é um número sem origem. A conta
> do custo não mudou em nada, como ele pediu.
>
> **3. Gorro, máscara e propé — são duas coisas.**
> - **Do paciente** (gorro, propé, babador): **kit de atendimento**, baixado
>   **uma vez por atendimento**. Quem faz três procedimentos na mesma consulta
>   não usa três gorros.
> - **Do profissional** (máscara e gorro dele, que veste de manhã e tira no fim
>   do dia): item de **uso geral**. Rastrear por paciente seria trabalho diário
>   sem retorno, e o número sairia errado do mesmo jeito.
>
> **A razão de fundo:** o custo da máscara que o dentista usa o dia inteiro **já
> está na hora de cadeira** do precificador — é estrutura, como aluguel e luz.
> Rateá-la também por procedimento contaria o mesmo custo duas vezes e inflaria
> o preço sugerido sem motivo.

> **ESTOQUE E3 — A BAIXA AUTOMÁTICA (v0.196.0, migração 0217).** É a etapa que
> dá sentido ao resto: sem ela o kit é uma tabela bonita e o saldo depende de
> alguém lembrar de digitar no meio do atendimento — que é exatamente como
> controle de estoque de clínica morre.
>
> **O gancho é o mesmo do repasse ao dentista:** a sessão passa a *concluída*.
> Nenhuma tela nova para o dentista; ele conclui como já faz, e o estoque se
> move sozinho. O movimento fica marcado como *"Sessão concluída — &lt;
> procedimento&gt;"*, então dá para ir do saldo até o atendimento que o gerou.
>
> **Cinco regras travadas:**
>
> 1. **Concluir de novo não consome de novo** (índice único por sessão + item).
>    Sem isso, um duplo clique viraria estoque negativo sem ninguém entender.
> 2. **Reabrir NÃO devolve o material** — ele foi usado de verdade; devolvê-lo
>    seria inventar gaze que não está mais na gaveta.
> 3. **Nunca bloqueia o atendimento** — sem saldo fica negativo e alerta; sem
>    kit não consome e segue.
> 4. **O que não tem kit fica visível:** a tela lista *"concluídos sem baixar
>    estoque (últimos 30 dias)"*. Silêncio aqui viraria rotina, e rotina vira
>    saldo que ninguém confia.
> 5. **O consumo é o previsto, não o medido** — usou duas anestesias? o registro
>    avulso corrige, e a tela diz isso.
>
> O mesmo item em dois kits vira **uma linha só** (soma antes de baixar). **Não
> há baixa retroativa:** ninguém sabe o que foi usado nas sessões antigas, e
> inventar consumo velho estragaria o custo médio de hoje.
>
> A conta do movimento saiu para uma função interna, e a porta pública ficou só
> com a guarda de papel — o gatilho e a tela passam a usar **a mesma conta**.
>
> **Falta:** E4 (entrada por nota + conta a pagar + as duas metades do razão) ·
> E5 (mínimo, inventário, alertas) · lote · transferência entre unidades.

> **CUSTO DE MATERIAL CALCULADO, NÃO GUARDADO (v0.195.0, migração 0216).**
>
> **O dono achou o bug somando na mão:** os kits do procedimento davam R$ 17,92
> e a Precificação mostrava R$ 11,69. A diferença era exatamente a linha da
> resina (0,2 × R$ 31,125 = R$ 6,23).
>
> **A causa foi desenho meu.** Na 0213 fiz o kit *escrever* o resultado num
> campo, para não mexer nas três telas que já liam aquele campo. Mas valor
> guardado é **foto**: fica certo no instante em que é tirada e envelhece
> sozinho — e todo caminho que muda o custo passa a ter de lembrar de tirar
> outra. Um não lembrou.
>
> E o buraco era maior que o caso dele. No banco: **Cambé** com R$ 11,69
> guardado contra R$ 17,92 real; **Roteiro** com **R$ 220,00** contra R$ 0,00. O
> da Roteiro expõe o defeito estrutural: o recálculo só cobria a **clínica
> ativa**, então salvar um kit **da rede** deixava as outras unidades com o
> número velho, e nada denunciava.
>
> **A correção não foi lembrar de tirar a foto em mais lugares — foi parar de
> guardar.** O material passa a ser calculado na leitura: kits do procedimento ×
> custo médio da unidade. Não existe "velho" porque não existe foto. O campo
> continua servindo para quem informa o valor à mão (procedimento sem kit), e
> com kit ele fica travado na tela, apontando o Estoque.
>
> **Regra que fica:** não cachear número derivado de dinheiro. Recalcular custa
> milissegundos; preço formado com custo velho custa margem.
>
> Junto: **Procedimentos** mostra os kits de cada procedimento com o custo de
> cada um e "ver itens" sem sair da tela; **Estoque** abre os detalhes do kit ao
> clicar, sem entrar no modo de edição.

> **KIT COM NOME PRÓPRIO + EDITAR/INATIVAR ITEM (v0.194.0, migração 0215).**
>
> **1. O kit deixou de ser filho do procedimento.** Ele era uma lista presa a
> UM procedimento — "Kit restauração" viraria três cópias (1, 2 e 3 faces), e
> manter cópias iguais é garantia de que uma fica desatualizada sem ninguém
> perceber. Agora o kit **tem nome**, existe sozinho e **se liga a vários
> procedimentos** (você marca todos numa lista, de uma vez). E **um
> procedimento pode ter mais de um kit** — o básico ("luva, sugador, babador")
> mais o específico; sem isso, o básico seria copiado dentro de cada kit, que é
> o mesmo problema com outro nome. O custo soma os kits ligados.
>
> **Nada do que estava cadastrado se perdeu:** cada kit da 0213 virou um kit
> nomeado "Kit — &lt;procedimento&gt;", com os itens copiados e o vínculo já
> criado. As tabelas antigas só saíram depois da cópia, no mesmo script.
>
> **2. Editar item** — nome, marca, categoria, embalagem e fator. Com duas
> travas:
>
> - **Mudar o fator não mexe no saldo.** Ele já está contado em unidades de
>   consumo; 240 sugadores continuam 240. O fator novo vale para as próximas
>   entradas.
> - **Mudar a unidade de consumo é BLOQUEADO** quando há saldo ou movimento
>   (trava no banco, `UNIT_LOCKED`). Trocar "unidade" por "grama" num item com
>   240 em estoque transformaria 240 sugadores em 240 gramas de nada — e levaria
>   junto o custo de todo procedimento que usa o item.
>
> **3. Excluir = inativar** quando o item tem movimento ou está num kit (mesma
> regra do catálogo de procedimentos): ele some das listas de lançamento e o
> histórico continua inteiro. Apagar de verdade, só o que nunca foi usado.

> **ESTOQUE — EMBALAGEM × CONSUMO, LOTE E MOVIMENTO DETALHADO (v0.193.0,
> migração 0214).** Cinco pedidos do teste do dono, e dois deles eram o mesmo
> problema — o mais grave que este módulo tinha.
>
> **1. Você compra num tamanho e consome noutro.** *"Pago R$ 25,00 na caixa de
> sugadores, mas vem 100 unidades."* A 0213 tratava os dois como iguais, então
> cada sugador entrava no procedimento por **R$ 25,00** — erro de 100 vezes, e
> silencioso: o preço sugerido sairia absurdo sem nada apontar o motivo.
>
> A correção é **um conceito só**: unidade de **CONTROLE** (o que se consome) +
> **fator de conversão** da embalagem. Resolve os três casos que ele levantou:
>
> | | compra | fator | controle | custo |
> |---|---|---|---|---|
> | sugador | caixa R$ 25,00 | 100 | unidade | R$ 0,25 |
> | resina | tubo R$ 180,00 | 4 | grama | R$ 45,00/g |
> | adesivo | frasco R$ 240,00 | 20 | aplicação | R$ 12,00 |
>
> O adesivo é o que prova a escolha: ninguém mede ml de adesivo na clínica — o
> que se sabe é **rendimento** ("um frasco dá 20 restaurações"). O fator aceita
> isso sem mecanismo novo. **O saldo vive sempre na unidade de controle**; a
> entrada é lançada como está na nota e o banco converte.
>
> **2. Lote e validade são da COMPRA, não do item.** A caixa de março tem lote e
> validade diferentes da de agosto — no item, a compra nova apagaria a
> informação da anterior. Vão no movimento de entrada, junto de fornecedor e
> nota fiscal, e a tela aponta o que vence primeiro. **Limite declarado:** o
> consumo ainda não escolhe lote (decisão do dono: depois da baixa automática).
>
> **3. Cadastro completo:** marca, categoria, embalagem, fator; e, **por
> unidade**, mínimo, máximo, onde fica guardado e fornecedor habitual.
>
> **4. Unidades viraram listas fechadas** — com campo livre, "un", "und", "UN" e
> "unid" viram quatro itens no consolidado da rede.
>
> **5. Movimento com data e hora**, quem lançou, as duas versões da quantidade
> ("1 caixa a R$ 25,00 = 100 un a R$ 0,25"), lote, validade, fornecedor, nota e
> saldo depois — mais **histórico por item**.
>
> Custo unitário passou a carregar 4 casas (R$ 180,00 ÷ 7 g = 2571,4286
> centavos/g): arredondar a cada movimento erraria sempre para o mesmo lado.
> Valor total continua em centavo inteiro. **388 testes** (8 novos).

> **ESTOQUE E1+E2 (v0.192.0, migração 0213).** Cadastro, saldo, movimentos e o
> **kit do procedimento**, em `/estoque`.
>
> **O desenho parte do jeito de este módulo morrer,** que o documento base já
> registrava: *"falta de baixa no uso"*. Se alguém precisar digitar o consumo no
> meio do atendimento, em três meses o saldo não vale nada. Por isso o **kit**
> nasce junto da fundação: é dele que a baixa automática (E3) vai sair.
>
> **O saldo é projeção, nunca um número digitado.** Tudo nasce em movimentos, e
> a única porta é uma função no banco que calcula, congela e projeta de uma vez
> — assim dá para descobrir *por que* um saldo está errado, não só que está.
>
> **Custo médio ponderado**, com a saída congelada no movimento: comprar mais
> caro amanhã não reescreve o que foi usado ontem (a regra que o repasse já
> seguia). O teste trava a diferença: 10 unidades a R$ 5,00 + 90 a R$ 10,00 dá
> **R$ 9,50**, não os R$ 7,50 da média simples.
>
> **Saída não é recusada por falta de saldo** — fica negativo e avisa. Travar
> aqui seria parar atendimento por causa de cadastro. O negativo é a informação:
> faltou dar entrada em alguma nota.
>
> **O kit alimenta o preço** escrevendo no mesmo campo que o precificador, a
> margem da negociação e a venda direta já liam — nenhuma das três precisou
> mudar, e o material passa a ser custo real em vez de estimativa. Comprar mais
> caro recalcula o custo de todo procedimento que usa o item.
>
> **Compra vira estoque, não despesa** (decisão do dono): material comprado em
> janeiro e usado em março não pode afundar janeiro. Entrou o grupo **6
> (Ativos)** no plano de contas, com a natureza `asset` — a única que não entra
> na DRE. **380 testes** (20 novos).
>
> **Falta:** E3 baixa automática · E4 entrada por nota + conta a pagar · E5
> mínimo, inventário e alertas · transferência entre unidades.

> **REPASSE POR NÍVEL + TAXA MÉDIA SUGERIDA (v0.191.0, migração 0212).**
>
> **1. Júnior × sênior deixou de ser invisível.** Só existia a pergunta "quanto
> ganha o Dr. Fulano"; faltava "quanto ganha *um* sênior" — e sem ela não há
> comparativo. Agora o repasse por nível aparece em **três lugares**: quadro
> **procedimento × nível** em Repasses (célula clicável para editar), **repasse
> por nível** dentro do cadastro do procedimento, e **margem por nível** no
> precificador ("no preço de hoje: Júnior 41% · Pleno 36% · Sênior 30%").
> Como o repasse é fixo, **trocar quem executa mexe na margem sem mexer no
> preço** — um procedimento saudável na mão do júnior pode dar prejuízo na do
> sênior, e essa conta não existia em lugar nenhum.
>
> Valor em **itálico** = veio do cadastro do procedimento, não do nível. Os dois
> mostram o mesmo R$; é essa diferença que denuncia a tabela pela metade.
> As três telas usam `payout_matrix`, que aplica os **mesmos quatro degraus da
> apuração** — mostrar uma conta e gravar outra seria pior que não mostrar nada.
>
> **2. A taxa média do pagamento agora é sugerida.** O sistema já sabia a
> resposta: `taxas de adquirente ÷ recebido` nos últimos 90 dias, direto do
> razão. Botão **"Usar esta taxa"**. Quando não há taxa lançada no período, ele
> **não sugere 0%** — diz que ainda não sabe, porque 0% seria lido como "não
> pago taxa".
>
> **3. Reajuste em massa e comissão em massa mudaram para a Precificação.**
> Mexer em preço sem ver custo e margem na mesma tela é exatamente o que o
> precificador existe para impedir. O catálogo ficou com o caminho apontado.
>
> Também: `payout_rate_for` ganhou o desempate **unidade vence rede** — sem ele,
> um valor da rede criado depois passaria por cima do contrato próprio da
> unidade. Nada recalcula repasse já apurado: o valor continua congelado.

> **PRECIFICADOR (v0.190.0, migração 0211).** Aba **Precificação** em
> Procedimentos — onde o dono decidiu que ela mora, porque o preço nasce do
> procedimento e quem simula é quem conhece a clínica por dentro. Simula, vê o
> custo real e **aplica o preço ali mesmo**, sem copiar número entre telas.
>
> **A conta separa dois tipos de custo,** e confundi-los é o erro clássico da
> precificação: o **direto** (material, laboratório, repasse, cadeira) não muda
> com o preço; o **proporcional** (imposto, taxa) sobe junto com ele. Por isso o
> preço sugerido usa markup — `custo ÷ (1 − imposto − taxa − margem)` — e não
> "custo + margem".
>
> Está travado em teste com o exemplo do porquê: custo R$ 200, imposto 6%, taxa
> 3%, margem 40%. "Custo + 40%" daria R$ 280 — que entrega **19,6%** de margem
> real, menos da metade do pretendido. A fórmula devolve **R$ 392,16**, que
> entrega os 40% de verdade.
>
> O custo de material também alimenta a **margem da negociação**, fechando o
> buraco declarado no FIN5. **360 testes.**
>
> **Limite:** não é controle de estoque — é o custo **padrão** informado por quem
> conhece a clínica. Quando o Estoque existir, ele substitui a estimativa pelo
> consumo real, sem mudar a estrutura. A tela avisa o que ficou de fora da conta
> (sem tempo de cadeira, sem custo-hora, sem repasse cadastrado).

> **FIN5 — REPASSE AO DENTISTA + ALERTA DE MARGEM (v0.188.0, migração 0209).**

> **FIN5 — REPASSE AO DENTISTA + ALERTA DE MARGEM (v0.188.0, migração 0209).**
>
> O repasse é **valor fixo por procedimento**, por nível do plano de carreira,
> com vigência. A apuração nasce quando a sessão é **concluída**, com
> competência na data do procedimento e **valor congelado** — reajustar a tabela
> não reescreve o que já foi produzido. O fechamento mensal aplica o **bônus
> sobre o total do período** (nunca por procedimento) e gera **duas contas a
> pagar por dentista**: fixo em 2.1.01 e bônus em 2.1.02, porque o plano de
> contas separa produção de premiação. O sistema **não paga ninguém** — quem
> paga é o Financeiro, com a alçada que já existe.
>
> **O alerta de margem** é a peça que o repasse fixo torna necessária: o
> dentista recebe o mesmo valor independente do preço fechado, então **cada real
> de desconto sai inteiro da margem**. A negociação mostra a conta ao vivo e
> avisa abaixo do mínimo — **sem bloquear**, porque o teto de desconto já é a
> trava e travar duas vezes só ensina a ignorar o aviso.
>
> **348 testes**, 11 novos só nas regras de repasse e margem.
>
> **Limites declarados:** material e laboratório **não entram** na margem (são
> do módulo de Estoque, que vem depois) — a tela diz isso em vez de apresentar
> margem incompleta como completa. Procedimento sem valor cadastrado apura
> **R$ 0,00 e aparece na lista** com aviso, em vez de sumir: silêncio aqui
> viraria dentista recebendo a menos.

> **Qual OPÇÃO o cliente comprou (v0.187.1, sem migração).** O dono abriu um
> plano com duas opções aprovadas e apresentadas, das quais o cliente comprou
> uma — e não tinha como saber qual. Precisava deduzir.
>
> Erro do meu desenho anterior: pus o código da venda no **cabeçalho do plano**,
> mas quem é comprada é a **opção**. Com duas ou três opções aprovadas, o código
> no topo não diz nada. O sistema já sabia (`plan_negotiations.option_id`) —
> só não mostrava.
>
> Agora a opção vendida traz o selo **"Comprada pelo cliente · PT-00003"** (ou
> **"Comprada — cancelada"**, em vermelho), no mesmo lugar dos selos de
> aprovação. Deduzir qual opção virou dinheiro é o tipo de dúvida que termina em
> tratamento errado executado.

> **O histórico do plano parava no Comercial (v0.187.0, migração 0208).** O dono
> abriu o Histórico de um plano já vendido E cancelado e viu quatro linhas:
> criado, enviado, aprovado, enviado ao Comercial. Depois disso, silêncio.
>
> A tabela de eventos existe desde a 0148, mas **só o clínico escrevia nela**.
> Aceite, código de venda, contrato, cobrança, pagamento, conclusão e
> cancelamento não chegavam ao histórico — quem abrisse a ficha meses depois não
> conseguiria contar a história do caso.
>
> O registro passa a ser por **gatilho**, não dentro de cada função: pega todos
> os caminhos, inclusive os que ainda vão existir, e nenhuma função nova precisa
> lembrar de registrar. Foi esquecer disso que criou o buraco. Cada evento leva
> o **código da venda** junto. Com reparo do que já aconteceu, usando a data
> verdadeira.
>
> Também: o **código da venda** aparece agora no cabeçalho de cada plano (com o
> selo **Plano cancelado** quando for o caso) e nos cartões do **Histórico do
> Comercial** — é ele que amarra plano, cobranças, termo e histórico.

> **O plano cancelado sumia de três telas (v0.186.1, sem migração).** O dono
> testou o cancelamento e achou três buracos — todos de **tela**, nenhum de
> dado: o banco estava certo (cartão em `cancelado`, negociação `cancelada`,
> código `PT-00003` intacto, paciente na Fase 6).
>
> 1. **Não aparecia no Histórico do cockpit.** A tela busca clientes das Fases 4
>    e 5 — e cancelar manda para a Fase 6/7. O caso saía da consulta inteira,
>    inclusive do Histórico, que existe justamente para guardar encerramentos.
>    Agora a busca abre exceção para quem tem cartão `cancelado`/`perdido`.
> 2. **Não havia onde ver o termo depois de efetivado.** O cartão do prontuário
>    só aparecia enquanto o termo estava em aberto; efetivado, sumia junto com o
>    link. Agora fica permanente, com **"Ver termo assinado"**.
> 3. **O plano cancelado "perdia" o código da venda.** Ele nunca foi perdido — a
>    aba Plano é que só carregava negociação `aceita`. O código amarra cobranças,
>    termo e histórico; sumir da ficha transforma o cancelamento num buraco.
>    Agora a aba mostra o código, o selo **Plano cancelado** e o link do termo.

> **Cancelar tratamento mudou de lugar — e aparecia em lugar nenhum (v0.186.0,
> migração 0207).** O dono perguntou "onde eu clico para cancelar?" e a resposta
> expôs dois erros meus.
>
> **O botão estava enterrado na tela de apresentação.** Errado por dois motivos:
> o paciente já está na Fase 5, então apresentação é passado e ninguém procura
> lá; e quem cancela é o **Gerente**, que não usa a tela do Consultor. Foi para
> o **prontuário, aba Plano** — junto do plano e das sessões, onde ele está
> quando decide. Termo em andamento aparece ali com atalho para continuar.
>
> **O cancelamento não marcava o cartão do cockpit.** A coluna "Cancelado" lê o
> `stage` do cartão, não a negociação — sem marcar, um plano cancelado sumia do
> quadro E do histórico, como se nunca tivesse existido. A 0207 marca o cartão,
> registra o evento na linha do tempo com o saldo do acerto, e repara os
> cancelamentos anteriores.
>
> O Histórico do cockpit (Aguardando iniciar / Tratamento iniciado / Cancelado /
> Perdido) **já existia** desde a 0203 — era só o cancelamento que não chegava
> lá.

> **Cancelamento de plano com TERMO ASSINADO (v0.185.0, migração 0206).** O dono
> corrigiu duas coisas da 0205 e pediu o documento.
>
> **O destino estava errado.** Eu mandava todo cancelamento para a Fase 4. Quem
> já estava em tratamento não volta para a fila comercial como caso novo: vai
> para a **Fase 6 (reavaliação com o Coordenador)** ou **Fase 7 (acompanhamento,
> com data de retorno obrigatória)** — o Gerente escolhe no ato. Quem **não**
> fechou continua na Fase 4, sem termo e sem pergunta.
>
> **A recusa por causa de dinheiro recebido saiu.** Ela existia porque não havia
> como resolver o já pago; agora existe o **termo de cancelamento**, que apura o
> acerto e é assinado pelo paciente.
>
> **Três passos, e nada é desfeito antes do último:** apurar (congela o acerto) →
> assinar → efetivar. Descartar no meio não deixa rastro no tratamento — é o que
> permite conversar com o paciente sem medo.
>
> **O acerto** (regras do dono): realizado cobrado **com o desconto** do
> contrato; multa de rescisão percentual configurável, **padrão 0%**, sobre o
> **não executado**; cliente devendo vira cobrança nova, clínica devendo vira
> conta a pagar em 1.9.03 com a forma decidida no Financeiro. Sessão concluída
> nunca é desfeita.
>
> O termo (`/cancelamentos/[id]/termo`) traz realizado, pendente, pago, estorno
> anterior, devido e o resultado, e **cita o contrato de origem** (`PT-`, data do
> fechamento). **337 testes**, 9 deles só na conta do acerto.
>
> **Limite declarado:** o sistema **não lê o contrato assinado** — não há texto
> armazenado. Ele aplica as regras configuradas e cita o documento; divergência
> é conciliada por gente, nas observações do termo.

> **Cancelar venda do Comercial + plano sem acréscimo (v0.184.0, migração
> 0205).** As duas assimetrias que faltavam do comparativo.
>
> **Cancelar** desfaz as sessões não realizadas e as cobranças em aberto, e
> devolve o cliente à **Fase 4** — de onde ele pode ser renegociado ou marcado
> como perdido, sem refazer avaliação e planejamento. **Com recebimento, não
> cancela** (`HAS_RECEIPTS`): dinheiro que entrou sai por estorno ou
> renegociação. É ato de **Gerente/Admin**, com motivo obrigatório.
>
> *Limite conhecido:* o benefício do programa **não** volta no cancelamento do
> Comercial (na venda direta volta). O consumo em `ppr_benefit_usages` não
> guarda vínculo com a negociação — nasce no atendimento, não no fechamento.
> Inventar o vínculo agora devolveria benefício errado; fica como pendência.
>
> **Plano de tratamento não tem acréscimo.** Trava no banco
> (`SURCHARGE_NOT_ALLOWED`), campo removido da tela e ajustes positivos antigos
> zerados. A venda direta mantém acréscimo, restrito ao Gerente.
>
> **E o aviso que faltava:** o dono deu baixa num cartão e não viu taxa nenhuma.
> Não era falha do cálculo — a adquirente que atende a unidade (Asaas rede) só
> tinha taxa de **boleto** cadastrada, e o sistema pulava **em silêncio**. O
> silêncio era decisão minha do FIN4c e estava errada: agora a baixa avisa
> *"a taxa não foi lançada: não há taxa de X cadastrada"*. Cadastro incompleto
> continua não derrubando a baixa, mas para de esconder despesa.

> **FIN4c — a taxa da adquirente nunca era lançada (v0.183.0, migração 0204).**
> Descoberto ao conferir o teste do boleto: `apply_acquirer_fee` existia no
> banco, a action existia no código e **nenhuma tela as chamava**. Na prática,
> toda baixa no cartão deixava de registrar a despesa da maquininha (2.4.01) e a
> data em que o dinheiro cai — o FIN4b estava pela metade.
>
> - **A baixa aplica a taxa sozinha.** A modalidade vem do **meio da baixa**,
>   não do meio da venda: parcela de boleto paga por PIX no balcão custou o PIX.
> - **Sem taxa cadastrada, a baixa não falha** — segue sem taxa. Erro aqui
>   assustaria a recepção por um problema que é de cadastro.
> - **O estorno reverte a taxa** (migração 0204), com a direção invertida: o
>   contra-lançamento antigo era "saída" fixa, o que dobraria a despesa em vez de
>   anulá-la. A taxa de **emissão de boleto não volta** — o banco cobrou por
>   emitir, e isso independe da baixa.
> - A tela mostra **taxa · líquido · data em que cai**, no aviso da baixa e no
>   histórico da cobrança.
>
> **328 testes.** Não lança retroativamente a taxa das baixas antigas: reescrever
> razão do passado é o que o módulo proíbe.
>
> **Teste do boleto (FIN4b.2) confirmado no banco:** 1 lançamento de taxa
> (R$ 1,99, origem `boleto_issue`), nenhum na baixa. **Não cobrou duas vezes.**

> **Entrou dinheiro numa venda que nunca foi fechada (v0.182.0, migração
> 0203).** O dono tentou fechar um plano e recebeu *"Esta venda já tem
> recebimento… o plano de cobrança não pode mais ser reescrito"*. O banco
> explicou:
>
> | PT-00003 | |
> |---|---|
> | Situação | Em negociação — **nunca aceita** |
> | Registro de fechamento | **não existe** |
> | Cobranças / baixas | 11 / 4 — **R$ 869,00 recebidos** |
>
> A trava que ele encontrou estava **certa** (reescrever cobrança já paga
> apagaria histórico). O problema era outro: a **regra de ouro** — *só é venda
> com documentos assinados E pagamento confirmado* — estava na documentação e na
> tela, mas **não no banco**. As cobranças nascem quando o plano de pagamento é
> salvo, ainda em negociação, e a aba Financeiro aceitava baixa nelas.
>
> Três correções:
>
> 1. **Baixa só com a venda fechada** (decisão do dono). Gatilho em
>    `payment_receipts` levanta `SALE_NOT_CLOSED`. Estorno e cobrança de
>    renegociação passam — desfazer não se bloqueia, e dívida renegociada já era
>    devida. Não invalida o que já foi recebido.
> 2. **A tela diz quando a cobrança travou**, com o caminho certo escrito
>    (renegociação na aba Financeiro), e nem tenta salvar o plano de cobrança.
> 3. **Cockpit do Consultor virou fila de trabalho**: o quadro vai até
>    *Fechamentos*; "Aguardando iniciar", "Tratamento iniciado", cancelados e
>    perdidos vão para o **Histórico**, com filtro por situação e valor da venda.
>
> Lição registrada no CLAUDE.md: **quando uma regra de negócio importa, ela mora
> no banco** — não na tela nem na documentação.

> **Paridade dos fluxos de venda (v0.181.0, migração 0202).** Duas das quatro
> assimetrias do comparativo, escolhidas pelo dono:
>
> **1. Desconto automático à vista no Comercial agora é do servidor.** Era
> calculado pela TELA; o servidor só conferia o teto. Se a tela errasse, o
> cliente **perderia os 5% em silêncio** — sem erro, sem aviso, sem ninguém
> perceber. É a mesma família do bug da venda direta, virada do avesso (lá o
> erro pelo menos travava o salvamento). Agora o servidor garante o piso nos
> dois fluxos. O desconto manual maior continua prevalecendo, e acréscimo
> lançado não é revertido pelo automático.
>
> **2. "Cobrança emitida" entrou no fechamento do Comercial.** Eram 3 passos na
> venda direta contra 2 no Comercial. Hoje seria só diferença de tela, mas é
> exatamente esse o passo que o **ASAAS** vai preencher sozinho — e o Comercial
> não teria onde encaixá-lo. Os três caminhos que geram cobrança (venda direta,
> Comercial, renegociação) agora falam a mesma língua. **A regra de ouro não
> mudou:** só contrato assinado + pagamento confirmado conclui a venda.
>
> Ficam em aberto, por decisão: **cancelar venda fechada pelo Comercial**
> (etapa própria antes do lançamento — exige decidir o que acontece com sessões
> agendadas, fase da jornada e benefício do programa) e **acréscimo em plano de
> tratamento** (recomendação: não ter; aguarda resposta do dono).

> **O sistema virava o dia às 21h (v0.180.0, migração 0201).** O dono viu uma
> parcela vencendo **hoje** já contada como atrasada, e a baixa dada em 06/08
> gravada como 07/08.
>
> **Causa, medida na hora:** às 21h45 de Londrina, `new Date().toISOString()`
> devolvia **2026-08-07**. App e banco usavam a data em **UTC**, e o Brasil está
> 3 horas atrás — das 21h à meia-noite o sistema inteiro já estava no dia
> seguinte. Nesse intervalo, parcela do dia entrava na conta de multa e juros, e
> a receita ia para o dia errado no fluxo de caixa.
>
> Correção em duas frentes: `src/lib/dates.ts` (`todayInBrazil()`) passa a ser a
> única fonte de "hoje" do app, e o **fuso do banco** vira `America/Sao_Paulo`,
> o que corrige de uma vez os ~40 usos de `current_date` nas funções do
> Financeiro. `public.today_br()` fica como forma explícita para funções novas.
> **325 testes**, incluindo o instante exato que causou o erro.
>
> **Não corrige dados já gravados:** as baixas que ficaram com 07/08 continuam
> assim — corrigir dinheiro por trás é contra a regra do módulo; o caminho é
> estornar e lançar de novo.
>
> **Revisão comparativa dos dois fluxos de venda** em
> `docs/COMPARATIVO-VENDAS.md`: o que é igual, o que difere por decisão e
> **quatro assimetrias** que parecem falha — desconto automático à vista
> calculado pela tela no Comercial (e pelo servidor na venda direta); não existe
> cancelar venda fechada pelo Comercial; passos de fechamento 3 × 2 (o
> "cobrança emitida" que o ASAAS vai preencher não existe no Comercial); e
> acréscimo só na venda direta.

> **A cobrança não sabia como seria paga (v0.179.1, migração 0200).** O dono fez
> uma venda direta em 2× no **boleto** e o botão "Registrar emissão" não
> apareceu.
>
> **Causa (confirmada no banco):** `payment_installments.payment_method` estava
> **nulo em todas as cobranças** do sistema. O meio de pagamento só existia na
> venda (`direct_sales.payment_method` = 'boleto'); a coluna da parcela só era
> preenchida se a tela mandasse um meio por cobrança — o que ela nunca faz.
> A premissa que eu usei no FIN4b.2 (a parcela sabe o meio) estava errada.
>
> Isso era maior que o botão: a aba Financeiro da ficha também deixava de
> mostrar como cada cobrança seria paga, e qualquer regra futura que dependa do
> meio (repasse, conciliação, projeção) leria nulo. Agora **a cobrança herda o
> meio da venda** ao salvar, com reparo das que já existiam — na venda direta e
> na negociação do Comercial.
>
> Também: o **meio de pagamento agora aparece no resumo** das duas telas
> ("2× de R$ 465,00 · Boleto"). Faltava nas duas — dava para ver o parcelamento
> sem saber se era boleto, PIX ou cartão, que é justamente o que muda taxa,
> prazo de liquidação e risco do benefício.
>
> E a elegibilidade do botão passou a ser **por cobrança**, olhando a adquirente
> daquela cobrança — não mais "alguma adquirente da unidade cobra na emissão".
> Duas adquirentes da mesma unidade podem cobrar em momentos diferentes (foi
> exatamente o caso no teste: Asaas da unidade no pagamento, Asaas da rede na
> emissão), e oferecer o botão na errada só daria erro.

> **FIN4b.2 — abrangência, taxa na emissão e edição de faixa (v0.179.0,
> migração 0199).** Três pedidos do dono depois do teste do FIN4b:
>
> 1. **Adquirente da rede.** O cadastro tinha dono obrigatório (uma unidade), e
>    a franqueadora que negocia uma tabela com o Asaas para a rede precisaria
>    recadastrar a mesma coisa em cada unidade — cada erro de digitação virando
>    caixa errado lá. Agora tem **abrangência**: só esta unidade / toda a rede /
>    unidades específicas. Rede e específicas são ato da **Franqueadora**; a
>    unidade vê com o selo `Rede` e não edita. Na escolha automática, **o
>    cadastro próprio da unidade ganha do padrão da rede** — quem tem contrato
>    próprio é quem paga aquela taxa. A **franquia gratuita conta por unidade**
>    (a fatura da adquirente chega por conta/CNPJ).
> 2. **Taxa de boleto na emissão.** A faixa passa a dizer se a taxa é cobrada
>    **no pagamento** ou **na emissão** — e "na emissão" é o custo que o sistema
>    perdia inteiro: boleto emitido e não pago ficava com custo zero. Na ficha,
>    a cobrança de boleto ganha **"Registrar emissão"**, que lança a despesa em
>    **2.4.01** na hora.
>
>    **A preocupação do dono virou a trava principal:** quando o ASAAS emitir
>    sozinho, o botão não pode fazer o custo ser lançado duas vezes. Então a
>    regra mora no **banco**, não na tela — a emissão recusa se a configuração
>    disser "no pagamento" (`FEE_NOT_ON_ISSUE`) ou se a baixa já cobrou; a baixa
>    **não cobra** quando a faixa diz "emissão", nem se a emissão não tiver sido
>    registrada; e a origem `boleto_issue` aponta para a **parcela** no índice
>    único do razão, então botão e webhook caem na mesma porta e o segundo
>    lançamento é impossível.
> 3. **Editar faixa de taxa.** Antes só dava para excluir — e excluir uma faixa
>    já usada apaga a explicação de números que foram ao razão. Agora: **editar**
>    (para consertar digitação, com aviso de quantas cobranças aquela faixa já
>    precificou), **encerrar a vigência** (o caminho certo quando a taxa mudou)
>    e **exclusão bloqueada** para faixa já usada (`RATE_IN_USE`, gatilho no
>    banco).
>
> **321 testes.** Adiado: **segunda via de boleto** (hoje o sistema cobra uma
> emissão por parcela; reemissão vira ação própria quando entrar).

> **Venda direta — desconto à vista aparecia sem explicação (v0.178.1, sem
> migração).** O dono lançou uma venda e viu o cabeçalho com R$ 1.596,00 e o
> painel com R$ 1.680,00, sem nada dizendo de onde vinham os R$ 84,00 — e ao
> salvar: *"A soma das cobranças precisa fechar exatamente com o valor da
> venda."*
>
> **Causa:** o SERVIDOR aplica o desconto automático à vista da regra comercial
> (5%) quando o cliente não é de programa e o pagamento é 1×; **a tela não
> aplicava**. O painel montava as cobranças sobre o valor cheio, e o banco
> recusava porque a soma não batia com o `final_cents` já descontado.
>
> Agora a prévia aplica a mesma regra do servidor, a linha do resumo diz
> **"Desconto à vista (5%)"** e um aviso explica que parcelando esse desconto
> não vale. Também: o desconto automático **não é mais relido como manual** ao
> reabrir a venda — ficava congelado e continuava valendo no parcelado.

> **FIN4b.1 — cadastro de taxas como a tabela real (v0.178.0, migração 0198).**
> O dono trouxe a tabela do Asaas e ela mostrou três buracos no modelo da 0197:
>
> 1. **Taxa fixa por transação** — "2,39% **+ R$ 0,29**", "R$ 1,99 por boleto",
>    "R$ 1,49 por PIX". Só percentual não representa a realidade: numa cobrança
>    de R$ 50 a parte fixa é a maior parte do custo (2,97% contra 2,42% numa de
>    R$ 1.000 — está em teste).
> 2. **Boleto e PIX também custam.** A 0197 só tinha modalidades de cartão, o
>    que fazia o sistema tratá-los como grátis. Agora as modalidades cobrem
>    boleto, PIX, débito, crédito à vista, crédito parcelado por faixa, cartão
>    voucher e recorrência.
> 3. **Franquia mensal** — "100 recebimentos gratuitos por mês".
>
> E o prazo passou a distinguir **dias corridos × dias úteis** ("1 dia útil" do
> boleto contra "32 dias" do cartão). **Feriado não é considerado** — não há
> calendário de feriados no sistema; em janeiro e no carnaval a data projetada
> sai otimista. Registrado como pendência.
>
> A tela mostra a prévia em **dois valores** (R$ 1.000 e R$ 50) justamente para
> a taxa fixa ficar visível. **310 testes.**
>
> **Adiado por decisão do dono:** antecipação de recebíveis (etapa própria) e
> tabela de tarifas de movimentação (transferência entra como despesa normal,
> lançada pela conciliação em 4.2.02).

> **FINANCEIRO — FIN4b: ADQUIRENTES ✅ (v0.177.0, migração 0197).** Dois erros
> que o sistema cometia todo dia com cartão: registrava o **valor cheio** (a
> maquininha desconta a taxa) e assumia que o dinheiro caía **no vencimento**
> (na prática é D+1 no débito, D+30 no crédito).
>
> Nova aba **Adquirentes**: cadastro por unidade, com **taxa e prazo por
> modalidade** (débito, crédito à vista, crédito parcelado por faixa de
> parcelas, recorrência) e **vigência** — renegociar a taxa não reescreve o que
> já foi recebido. Ao cadastrar, a tela mostra o efeito numa venda de R$
> 1.000,00: quanto entra e em que dia.
>
> A cobrança passou a guardar **`expected_settlement_date`** — quando o dinheiro
> cai de verdade. No boleto e no PIX é o próprio vencimento; no cartão é D+n da
> adquirente padrão da unidade. Sem isso a projeção 30/60/90 do DFC mentiria.
>
> Na baixa no cartão: o cliente paga o **bruto** (é o que quita a dívida dele),
> a **taxa vira despesa da unidade** (conta 2.4.01, decisão do dono) e a entrada
> de caixa passa a valer **na data da liquidação**.
>
> Regras puras em `src/lib/finance/acquirers.ts` com **301 testes** no total.
>
> **FIN4 completo.** Próximo: FIN5 — repasse de dentistas e split.

> **FIN4a — trava do extrato trocado + desfazer importação (v0.176.1, migração
> 0196).** O dono importou o **mesmo extrato em duas contas diferentes** e os
> lançamentos duplicaram. A chave anti-duplicidade da 0195 é única por CONTA —
> certo para o caso normal (duas contas podem ter movimentos iguais), mas
> deixava passar o erro real: escolher a conta errada. Resultado: o sistema
> mostrando o dobro do dinheiro.
>
> **Duas travas novas:** o OFX traz `<BANKACCTFROM><ACCTID>` — se não bate com
> o número da conta cadastrada, a importação para; e se as mesmas chaves já
> existem em **outra conta da unidade**, também para, dizendo em qual. Vale
> para CSV, que não identifica a conta. Ambas podem ser forçadas, mas aí é
> decisão consciente, com aviso na tela.
>
> **E o caminho de volta:** `Importações` lista os arquivos que entraram e
> permite **desfazer** um deles. Só apaga linha **pendente** — o que já foi
> conciliado é dinheiro conferido e exige desfazer a conciliação antes.

> **FINANCEIRO — FIN4a: CONCILIAÇÃO BANCÁRIA ✅ (v0.176.0, migração 0195).**
> Enquanto o saldo do sistema não bate com o do banco, o caixa é opinião — e a
> projeção do FIN6 mentiria.
>
> **Importa OFX e CSV.** O arquivo é lido **no navegador** (nenhum extrato sobe
> para o servidor) e chegam só as linhas limpas. No OFX o `FITID` do banco
> impede duplicar; no CSV a chave é data + valor + descrição + a ordem da
> repetição — dois pagamentos idênticos no mesmo dia continuam sendo dois.
>
> **Cada linha tem três saídas:** casar com um lançamento (o sistema sugere por
> valor exato e data próxima, mesmo dia primeiro), **lançar o que faltava** (já
> classificado e conciliado, para tarifa e rendimento) ou **ignorar com motivo**
> (transferência entre contas próprias sai do saldo do banco).
>
> Cards de **saldo pelo banco × saldo pelo sistema × diferença** — a diferença
> fica vermelha até fechar em zero. O saldo de abertura da conta é o ponto de
> partida.
>
> **Travas:** o valor tem de bater exatamente **e no mesmo sentido**
> (entrada/saída); um lançamento do razão só concilia com **uma** linha do
> extrato (índice único), senão o mesmo dinheiro fecharia duas vezes.
>
> Leitor e casamento em `src/lib/finance/reconciliation.ts` com **288 testes**
> no total — incluindo o caso que estraga conciliação: `1.234` é R$ 1.234,00,
> não R$ 1,23.
>
> **Próximo:** FIN4b — adquirentes (taxa do cartão e liquidação D+n).

> **FIN3 — tela das despesas recorrentes (v0.175.0, sem migração):** o botão
> **Recorrentes** em Contas a pagar cadastra aluguel, software e contabilidade
> (conta, centro de custo, fornecedor, valor, dia do vencimento e vigência) e
> **gera as contas do mês** com um clique. A mesma despesa nunca gera duas
> contas para o mesmo mês — índice único no banco, então clicar de novo é
> seguro. Dia 31 em mês curto cai no último dia.

> **FINANCEIRO — FIN3: CONTAS A PAGAR ✅ (v0.174.0, migração 0194).** O outro
> lado do caixa. Até aqui o sistema sabia tudo o que ENTRA e nada do que SAI —
> sem isso não existe DRE, nem fluxo de caixa, nem ponto de equilíbrio.
>
> **Toda despesa nasce classificada** (conta do plano de contas + centro de
> custo). É isso que faz a DRE fechar sozinha depois, em vez de alguém
> classificar tudo no fim do mês.
>
> **Alçada configurável** (decisão do dono): cada conta tem um modo —
> **Automática** (despesa contratada: nunca pede autorização nem olha o teto),
> **Sem autorização** (livre, mas respeita o teto) ou **Com autorização**
> (sempre exige). Cascata rede→unidade e geral→conta, com uma trava de
> governança: **a conta pesa mais que o escopo**, senão bastaria a unidade criar
> um teto geral para escapar da regra da rede sobre uma conta sensível — furo
> que os testes acharam antes de ir ao ar. **Quem lançou não autoriza a própria
> conta.**
>
> Também: fornecedores por unidade, despesas recorrentes (aluguel, software)
> que geram as contas do mês, pagamento total/parcial com estorno e motivo,
> cancelamento com motivo, e a tela com filtros por situação, período e
> fornecedor + cards de **a pagar · vencidas · a autorizar · pago no período**.
>
> **Multa e juros que NÓS pagamos são informados** (quem define é o fornecedor,
> não a nossa configuração) e vão para **4.2.01**, separados da despesa. No
> razão: competência no lançamento, caixa no pagamento. **Recepção não entra
> aqui** — pagar fornecedor não é ato de balcão.
>
> Regras puras em `src/lib/finance/payables.ts` com **269 testes** no total.
>
> **Próximo:** FIN4 — conciliação (OFX + adquirente).

> **v0.173.2 (sem migração):** a venda de origem no termo virou uma tabela com
> **valor de tabela × benefício por pagar em dia × valor contratado**, por
> procedimento e no total, mais a frase que **justifica** o "benefício perdido"
> do topo do documento — inclusive dizendo quais procedimentos ficaram sem
> custo e nunca voltam a ser cobrados.

> **v0.173.1 (sem migração):** o termo de renegociação passou a trazer as
> **vendas de origem** — código (`PT-…`/`VD-…`), tipo, data, procedimentos e
> total de cada uma — e cada cobrança substituída aparece com o código da venda
> de onde veio. O cliente reconhece o que está renegociando.

> **FIN2.4 — fechamento da renegociação (v0.173.0, migração 0193).** O dono
> pediu ZapSign + ASAAS na renegociação, "como no fechamento das vendas".
> **Correção de premissa:** o fechamento das vendas do core **não** chama
> ZapSign nem ASAAS — ele marca três etapas à mão. As integrações reais só
> existem no módulo Empresarial. Decisão do dono: a renegociação ganha o
> **mesmo fluxo manual**, para as duas entrarem juntas quando o core ganhar as
> integrações.
>
> A renegociação aplicada ganhou **Termo do acordo** (página imprimível em
> `/renegociacoes/[id]/acordo`, com a dívida apurada, as cobranças
> substituídas, o novo plano e as linhas de assinatura) e as três etapas —
> **acordo assinado / cobrança emitida / pagamento confirmado**. Assinado +
> confirmado = **acordo fechado** (a mesma regra de ouro da venda). Quem marca
> é quem atende no balcão (recepção, gerente, financeiro, admin).

> **FIN2.3 — o benefício corre risco em TODA promessa de pagamento (v0.172.0,
> migração 0192).** O dono mostrou a **VD-00038**: benefício de R$ 300,00,
> venda parcelada com vencimentos mensais, parcela 4 dias em atraso — e nada de
> benefício perdido. Conferi no banco: o cálculo estava certo (recuperável =
> R$ 300,00, já excluindo a limpeza gratuita). **O errado era a regra que eu
> escrevi na 0188:** ela olhava o RÓTULO do meio de pagamento e só aceitava
> `boleto` e `credito_recorrente`. A venda foi fechada em **PIX parcelado** —
> mesmo risco de um boleto. O critério do dono sempre foi o **risco**, não o
> nome: agora toda cobrança corre risco, **exceto no cartão**, onde a
> adquirente já garantiu o dinheiro.
>
> Também: o resumo da venda mostra **as cobranças dela e qual foi a clicada**
> ("você clicou na 2ª de 4"), e a aba ganhou **filtro por documento** (PT/VD/RN)
> para cliente com várias vendas.

> **FIN2.2 — código no fechamento + detalhe da renegociação (v0.171.0,
> migração 0191).**
>
> **Bug de capacidade encontrado por uma pergunta do dono** ("e quando passar de
> 99.999?"): o `lpad` do Postgres **TRUNCA** quando o número é maior que o
> tamanho pedido — `lpad('100000', 5, '0')` devolve `'10000'`. Na venda de
> número 100.000 o código sairia repetido, bateria no índice único e **o
> fechamento da venda falharia**. Não era "parar de contar", era quebrar. Agora
> o preenchimento é o maior entre 5 dígitos e o tamanho real: PT-00001 …
> PT-99999 … PT-100000 … e segue. A sequência é BIGINT — na prática não acaba.
>
> **O código nasce no FECHAMENTO**, não na criação: plano de tratamento em
> `aceita`, venda direta em `concluida` (assinado + pago). Negociação perdida
> não queima número. Os códigos dados pela 0190 a vendas que nunca fecharam
> foram devolvidos.
>
> **O código aparece** na venda direta, no painel de Negociação e em cada
> cobrança da ficha. **A renegociação detalhada:** clicando no `RN-…` aparecem
> as cobranças substituídas (parcela, vencimento, valor, código da venda de
> origem e quanto já fora pago) e as novas cobranças que nasceram dela.

> **FIN2.1 — correção da renegociação + código da venda (v0.170.0, migração
> 0190).** No teste da 0189 o dono viu que a renegociação era gravada mas
> **nada acontecia** — as parcelas antigas não viravam `renegociada`, as novas
> não nasciam, e por isso a MESMA parcela podia ser renegociada várias vezes.
> **Causa:** `save_renegotiation` já gravava a linha com status `aplicada`, e
> `apply_renegotiation` começava com `if status = 'aplicada' then return` — a
> guarda de idempotência barrava a própria primeira aplicação. Agora a guarda
> olha `applied_at`. As renegociações que ficaram pelo caminho foram marcadas
> como **canceladas** (não aplicadas retroativamente de propósito: aplicar
> todas duplicaria dívida). Também entrou trava para cobrança que já está numa
> renegociação **aguardando autorização**.
>
> **Juros do parcelamento (Tabela Price):** a renegociação ganhou o campo
> *Juros ao mês (%)*. Quanto mais tempo o cliente leva para quitar, mais paga —
> e o valor aparece antes de salvar. Entra no razão como receita financeira
> (4.1.01), separado do desconto.
>
> **Código da venda:** cada plano de tratamento (**PT-00001**), venda direta
> (**VD-00001**) e renegociação (**RN-00001**) tem código único. Ele aparece na
> cobrança e **abre o resumo**: procedimentos, preço de tabela, benefício
> aplicado e total — ou, na renegociação, a composição da dívida.

> **FINANCEIRO — FIN2: RENEGOCIAÇÃO ✅ (v0.169.0, migração 0189).** Na aba
> Financeiro da ficha, marcar as cobranças → **Renegociar**. A tela apura a
> dívida de hoje (o que falta das parcelas + benefício perdido + multa + juros),
> monta o novo parcelamento no **mesmo editor de entrada + parcelas** da venda,
> e mostra o que a diferença significa: **desconto** ou **acréscimo**.
>
> **As decisões travadas (dono, 04/08/2026):** a dívida nova nasce com **tudo**
> o que é devido — nada é perdoado por acidente; o que for perdoado é
> **desconto**, tem o **mesmo teto da regra comercial da unidade** e vira
> lançamento em **1.9.02 (Descontos concedidos)**, com motivo e autor. Acima do
> teto — ou qualquer desconto do **Financeiro da Franqueadora** — a
> renegociação fica **aguardando autorização do Gerente** e as cobranças só
> mudam quando ele aprovar (notificação nos dois sentidos). Recepção não
> renegocia.
>
> **Nada se apaga:** as antigas viram `renegociada` e continuam na ficha,
> ligadas por `renegotiated_by_id`; as novas nascem com `renegotiation_id`. A
> marca de que a parcela **esteve em atraso sobrevive** — senão renegociar
> zeraria a inadimplência da unidade.
>
> **Sem contar receita duas vezes:** as cobranças novas **não** geram
> lançamento de competência (a receita do serviço já foi reconhecida pelas
> originais). Só o que é novo entra no razão: multa e juros incorporados
> (4.1.01), benefício perdido incorporado (1.1.01) e o desconto (1.9.02).
>
> **Trava nova de segurança:** `save_payment_schedule` passou a **recusar**
> reescrever o plano de cobrança de uma venda que já tem baixa, pagamento ou
> renegociação — antes, editar a venda apagava as parcelas e levava junto o
> histórico do dinheiro (cascade).
>
> Regras puras em `src/lib/finance/renegotiation.ts` com **251 testes**.
>
> **Próximo:** FIN3 — contas a pagar.

> **FIN1.1 — atraso na lista de Prontuários (v0.168.0, sem migração):** o selo
> **"N cobranças em atraso"** passou a aparecer na linha do cliente, e a barra
> de filtros ganhou **"Somente com parcela em atraso"** — a fila de cobrança da
> recepção. Só quem enxerga o financeiro do cliente (Recepção, Gerente,
> Franqueado, Financeiro da Franqueadora, Admin Master) vê o selo e o filtro.

> **FIN1.1 — ajustes do teste (v0.167.0, sem migração):** o card **Recebido**
> passou a dizer o que tem dentro (`R$ 510,00 de parcelas + R$ 4,27 de multa e
> juros`) — o número sozinho parecia faturamento; o **atraso virou selo no
> cabeçalho da ficha** ("1 cobrança em atraso"), porque a barra de abas rola e o
> selo da aba Financeiro ficava fora da tela (a aba também fica vermelha); e a
> aba ganhou **filtro de período** (Tudo / Este mês / Mês passado / Este ano /
> Período específico) que vale para as cobranças **pelo vencimento** e para o
> recebido **pela data do dinheiro**.

> **FINANCEIRO — FIN1.1: PONTUALIDADE E DETALHAMENTO DA BAIXA ✅ (v0.166.0,
> migração 0188).** Cinco correções do teste do FIN1:
>
> 1. **A baixa guarda o detalhamento.** Antes o diálogo sugeria o *saldo* e o
>    banco recusava receber mais que ele — o que o cliente pagou de multa e
>    juros não tinha onde entrar. Agora cada recebimento é gravado repartido em
>    **principal / benefício perdido / multa / juros**, e o razão recebe uma
>    linha por natureza (multa e juros vão para **4.1.01**, receita financeira).
>    O campo já abre preenchido com o **valor atualizado**.
> 2. **Perda do benefício por falta de pontualidade.** Cliente de programa
>    (PPR+ / Empresarial) que paga por **boleto ou recorrência no cartão** só
>    tem o desconto porque paga em dia: atrasou, aquela parcela volta ao preço
>    sem benefício. **Cartão parcelado e à vista não perdem** (o dinheiro já
>    entrou). **Procedimento 100% gratuito nunca é cobrado** — sai da base. O
>    valor em risco é rateado entre as parcelas e **congelado** no fechamento
>    (`benefit_discount_cents`).
> 3. **Multa e juros integrais.** Recebimento parcial estava cortando multa e
>    juros na mesma proporção (desconto disfarçado). A base passou a ser o valor
>    **cheio** da parcela até ela ser quitada. *Revisa a decisão de 31/07.*
> 4. **Sem desconto na baixa:** valor menor vira baixa **parcial**, nunca
>    quitação. Perdoar diferença é ato de **renegociação** (FIN2).
> 5. **Filtro por situação** (Todas / Em aberto / Em atraso / Pagas /
>    Canceladas / Renegociadas, com contador) e **selo vermelho na aba
>    Financeiro** com o número de cobranças vencidas.
>
> Regras puras em `src/lib/finance/receivables.ts` (`allocateReceipt`,
> `matchesFilter`, `methodRunsLateRisk`) com **239 testes** no total, incluindo
> o caso exato do print do dono (R$ 1.000 com 5 dias de atraso → R$ 1.021,67; e
> R$ 500 recebidos → R$ 521,67, não R$ 510,83).
>
> **Próximo:** FIN2 — renegociação das parcelas em atraso.

> **FINANCEIRO — FIN1: CONTAS A RECEBER ✅ (v0.165.0, migração 0187).** A ficha
> do cliente ganhou a aba **Financeiro**: resumo (em aberto / em atraso com
> multa e juros / recebido no mês), lista das cobranças com a **origem**
> (negociação × venda direta), atraso em vermelho com **dias e valor
> atualizado**, e **baixa com valor parcial** — paciente pagando metade da
> parcela é rotina em clínica.
>
> **A parcela virou documento contábil.** Ela nasce com as **taxas congeladas**
> (multa/juros/carência do momento) e **gera lançamento no razão**: competência
> na criação (DRE) e caixa a cada baixa (DFC). A aba do cliente é uma *visão*
> sobre `financial_entries`, não uma base paralela.
>
> **Baixa = tabela `payment_receipts`.** A situação da parcela deixou de ser
> digitada e passou a ser **derivada** da soma das baixas (em aberto → parcial →
> paga). Isso trouxe de graça: **idempotência** (token por baixa — duplo clique
> não vira dois recebimentos), **estorno com motivo obrigatório**
> (contra-lançamento; a baixa original fica no histórico) e o registro de quem
> recebeu. `mark_installment_paid` (telas do I9) foi reescrita para usar o mesmo
> caminho — sem duas verdades.
>
> **Quem faz o quê:** recepção e gerente **dão baixa** (a recepção recebe no
> balcão — decisão do dono); **estorno** só gerente, Financeiro da Franqueadora
> ou Admin Master. Franqueado vê, não mexe.
>
> **Regras puras** em `src/lib/finance/receivables.ts` com **8 testes novos**
> (232 no total): saldo, valor atualizado, resumo e a ordem de abatimento da
> baixa parcial (**o principal primeiro**). A parcela também guarda
> `was_overdue` — a marca de que esteve em atraso **sobrevive à renegociação**,
> senão renegociar viraria forma de zerar a inadimplência da unidade (indicador
> 9.28). *A regra de multa e juros sobre o saldo foi revista na 0188.*

> **FIN0 — escopo da unidade corrigido ✅ (v0.164.1, migração 0186):** testando
> como Gerente, o dono viu telas abertas demais. Agora: **Configuração** mostra
> só a da própria unidade (sem o padrão da rede nem as outras unidades);
> **Centros de custo** viraram leitura para a unidade — quem define a árvore é a
> Franqueadora (RLS fechada na 0186, não só a tela) — e a unidade ganhou o
> **relatório de movimento por centro** (mês, entradas/saídas, com filtro e
> destaque de lançamento sem centro); **Plano de contas** na unidade lista só as
> contas que valem para ela e **esconde a coluna "Onde vale"**. Essa coluna
> passou a ser **editável** pela Franqueadora, e a 0186 corrigiu **1.2.02
> (Risarte Empresarial — adesão e mensalidade)** de unidade para
> **franqueadora**, com o grupo 1.2 virando "ambas".

> **MÓDULO FINANCEIRO — FIN0: FUNDAÇÃO ✅ (v0.164.0, migrações 0184 + 0185).**
> Base contábil sobre a qual todas as telas financeiras serão apenas *visões*.
> Especificação em `docs/financeiro/`; regras e decisões travadas na seção 8b do
> `CLAUDE.md`.
>
> **Duas migrações, nesta ordem:** a **0184** só cria o papel
> `finance_franchisor` (o Postgres não deixa criar e usar um valor de enum na
> mesma transação — mesma armadilha da 0096/0097); a **0185** traz a fundação.
>
> **O que entrou:** `clinics.ownership` (própria × franqueada, base do Resultado
> do Grupo × Faturamento da Rede); **`chart_of_accounts`** — plano gerencial
> único, 47 contas seedadas, com **fixo × variável** desde já (é o que permite
> ponto de equilíbrio) e `fiscal_account_code` em branco para o de-para futuro;
> **`cost_centers`** — por ÁREA, com as 5 da rede seedadas, código imutável,
> centro em uso não some (só desativa) e unidade só cria filho de centro da rede
> (trava no banco); **`financial_entries`** — o razão, com competência × caixa,
> `expected_settlement_date` para a projeção do DFC, rastreio por
> `source_type`/`source_id`, estorno por contra-lançamento e imutabilidade de
> lançamento liquidado; **`finance_settings`** em cascata (multa 2% + juros 1%
> a.m., carência, arredondamento; teto de 2% travado por *check* — limite do
> CDC); **`fiscal_periods`** (estrutura do fechamento, trava efetiva no FIN6);
> helpers de RLS `is_finance_franchisor()`, `finance_visible_clinic_ids()` e
> `can_post_finance()`.
>
> **Código:** `src/lib/finance/` (money, late-fees, accounts, access) — regras
> puras com **29 testes novos** (224 no total), incluindo tabela de casos fixos
> de multa/juros e a prova de que taxas congeladas não são reescritas.
> **Telas:** `/financeiro/configuracao` (cascata, mostrando herdado × próprio,
> com exemplo ao vivo), `/financeiro/centros-de-custo` (árvore) e
> `/financeiro/plano-de-contas`. Menu lateral ganhou **Financeiro** para Admin
> Master, Financeiro da Franqueadora, Gerente e Franqueado.
>
> **Próximo:** FIN1 — aba Financeiro na ficha do cliente (contas a receber),
> com baixa **parcial**, que é rotina em clínica.

> **J11: concluir atendimento voltou a funcionar no painel ✅ (v0.163.0,
> migração 0183):** "Não foi possível concluir o atendimento", sem motivo.
> Causa: a migração 0176 criou `conclude_attendance_partial` com um argumento
> novo (`p_extra_ids`), mas a versão antiga de 3 argumentos (0105) **continuou
> existindo** — `create or replace` com assinatura diferente CRIA outra função.
> Com duas versões, a chamada de 3 argumentos do painel de Atendimento ficava
> ambígua (**PGRST203**, confirmado chamando as duas assinaturas no banco).
> Concluir pela aba *Desenvolvimento clínico* funcionava porque de lá já iam os
> 4 argumentos. A 0183 **remove a versão antiga** (e lista no log qualquer outra
> função duplicada do projeto — a mesma armadilha pode se repetir). O app passou
> a mandar sempre os 4 argumentos e a **traduzir os erros**: NOTE_REQUIRED →
> "Descreva o atendimento no Desenvolvimento clínico antes de concluir",
> NOT_ALLOWED e APPOINTMENT_NOT_FOUND com texto próprio; o caso não mapeado
> agora diz o que fazer.

> **J10: aviso de cadastro incompleto se revalida ✅ (v0.162.1, sem migração):**
> depois de completar a ficha, o agendamento continuava mostrando o aviso
> antigo. O dado estava CERTO no banco (conferido: `registration_complete =
> true`, nenhum campo vazio) — era a tela restaurada pelo navegador com o
> estado anterior. Agora, **toda vez que o agendamento abre** com um cliente
> escolhido, o cadastro é conferido de novo no servidor
> (`getClientSchedulingInfo` no `actualOpen`), e o aviso ganhou o botão **"Já
> completei — conferir"** para revalidar na hora (útil quando se completa a
> ficha em outra aba). A trava de verdade continua no servidor, que recusa
> agendar cadastro incompleto.

> **J9: SDR vê a agenda REAL da unidade + cadastro abre editável ✅ (v0.162.0,
> sem migração):** o J8 tinha dado à SDR só um resumo com profissionais e
> horário. Agora, escolhendo a unidade no filtro, ela **entra na mesma tela da
> recepcionista** — a página passa a tratar aquela unidade como a clínica da
> agenda (`sdrUnitView`): salas, fechamentos por sala/profissional, dias
> avulsos, feriados decididos, dias não úteis e horário/almoço reais, e o botão
> de agendar liberado (o papel dela fica na matriz, por isso `canSchedule`
> considera o escopo). Cabeçalho mostra o nome da unidade + link "voltar para
> todas as minhas unidades". **Cadastro incompleto:** o botão do agendamento
> agora abre a ficha **já em edição** de verdade — só a prop do servidor não
> bastava porque, em ficha já visitada, o Next serve a página do cache de
> navegação; `ClientDataSection` passou a ler `?editar=1` também no navegador
> (`useSearchParams`), com o estado derivado da URL (sem efeito colateral).

> **J8: três ajustes do teste ✅ (v0.161.0, sem migração):**
> **(1) Prontuários mostram o PPR+** — selo dourado "★ PPR+ <plano>" ao lado do
> nome (o do Empresarial já existia) e nova opção **"Somente PPR+"** no filtro
> de Programa. O dado já existia em `clients.ppr_membership_id`/`ppr_active`
> (mantidos por gatilho); faltava exibir. **(2) Agenda da SDR** — ao escolher
> uma unidade no filtro, a SDR da franqueadora passa a ver a agenda **completa**
> daquela unidade (profissionais em coluna, salas e horário de funcionamento,
> via `getUnitSchedulingData`), em vez de só a lista de agendamentos; sem
> unidade escolhida, um aviso explica que ela está vendo todas e que escolher a
> unidade abre a agenda cheia. **(3) Cadastro incompleto no agendamento** — o
> link que não abria (o dialog engolia o clique) virou **botão "Completar o
> cadastro do cliente"**, que fecha o agendamento e abre a ficha **já em modo de
> edição** (`?editar=1` → `ClientDataSection startEditing`).

> **LOTE J — J7: o benefício do programa entra no VALOR da negociação ✅
> (v0.160.0, migração 0182):** bug relatado com print — no cockpit o valor final
> **não descontava** os benefícios (cartão dizia "cobertos R$ 1.500,00" e cobrava
> os R$ 7.280,00 cheios). Causa: a negociação nasce do orçamento do plano e
> ninguém aplicava o benefício por procedimento; o J3 só usava a lista de
> cobertos para tirá-los da base do desconto manual — o benefício em si nunca
> era concedido. Agora: `program_discount_cents` por item e no total, calculado
> no SERVIDOR pelo mesmo motor da venda direta (carência/limite/frequência), e
> `evaluate_negotiation_rules` calcula **final = subtotal − benefício +
> ajuste**. O desconto de pagamento do **PPR+** virou **automático** pela faixa
> do parcelamento escolhido (era um botão "aplicar desconto" manual, que
> congelava percentual antigo) e **cliente de programa não recebe desconto
> manual** (§7.5, igual à venda direta). O desconto manual passou a ser medido
> sobre a base descontável, não sobre o subtotal cheio. Na tela: cada item
> mostra o preço riscado + "★ −valor", e o resumo ganhou a linha "Benefício do
> programa".

> **LOTE J — J6: refinamento visual das duas telas do dinheiro ✅ (v0.159.0,
> sem migração):** venda direta e cockpit do consultor passaram a ser montadas
> com os MESMOS componentes, em **passos numerados**: venda direta = 1 O que
> foi vendido → 2 Como o cliente vai pagar → 3 Fechamento; cockpit = 1 O que o
> cliente aprovou → 2 Como o cliente vai pagar → 3 Quem decide e observações.
> Três componentes novos em `src/components/commercial/`: **FlowSection**
> (passo numerado com título e uma linha de ajuda), **MoneySummary** (um resumo
> só — entra apenas a linha que muda o total, com o valor final em destaque) e
> **PaymentFields** (a pergunta "como vai pagar?" + os campos daquele formato,
> componente único usado nas duas telas, o que impede as duas de divergirem).
> Também: selo "salvo/não salvo" no passo 2 em vez do aviso grande, "Cancelar
> venda" discreto no fim, campos maiores (h-9) e venda concluída/cancelada
> mostrando o resumo do dinheiro sem campos de edição.

> **LOTE J — J5: condição de pagamento do programa é automática ✅ (v0.158.0,
> migração 0181):** cliente do **Risarte Empresarial** ou do **PPR+** passa a
> ter automaticamente a condição diferenciada do programa na venda do
> tratamento — boleto liberado e parcelamento próprio. Descoberta: a condição
> do Empresarial **já existia** e é editada na ficha da empresa
> (`companies.payment_methods` = BOLETO/PIX/CARD e
> `default_max_installments`, padrão **24×**), mas era usada só na
> **mensalidade** do programa; a venda do tratamento continuava presa à regra
> da unidade (era a causa real do boleto não aparecer). Agora a regra efetiva é
> a da unidade **ampliada** pelos programas: formas de pagamento = **união** (o
> programa acrescenta, nunca tira) e parcelamento = o **maior** dos dois. Vale
> nas 4 pontas — ficha do cliente, lista de vendas diretas, validação do
> servidor e cockpit do consultor — e no banco (`empresarial_client_conditions`
> dentro de `evaluate_negotiation_rules`). Isso substitui o "libera todas as
> formas" provisório da 0180, que ignorava o que cada empresa contratou.
> `ruleWithProgramConditions` em `src/lib/commercial.ts` com 5 testes novos
> (195 no total).

> **LOTE J — J4: pagamento em UMA tela + cancelamento de verdade ✅ (v0.157.0,
> migração 0180):** feedback do teste do dono. (a) **Venda cancelada agora
> cancela os procedimentos** — a sessão do prontuário passou a guardar de qual
> venda veio (`treatment_sessions.direct_sale_id`, com preenchimento
> retroativo) e `cancel_direct_sale` cancela venda + procedimentos + cobranças
> e devolve o benefício do programa; procedimento cancelado aparece riscado
> ("Cancelado") e sai de todas as listas de pendentes. Reparo das vendas já
> canceladas incluído. (b) **Cobranças AO VIVO**: o plano aparece na tela antes
> de salvar (era preciso salvar para depois personalizar) e **um único botão**
> grava condições + cobranças exatamente como estão. (c) **Lista compacta em 2
> colunas** — 10 parcelas não viram uma tela inteira. (d) **Boleto no
> Empresarial**: cliente do programa vê TODAS as formas de pagamento da rede
> (decisão do dono), na tela e no banco. (e) **Paridade**: o cockpit passou a
> usar a mesma regra da venda direta (`effectiveRuleWithPpr`), então o PPR+
> amplia formas de pagamento nos dois.

> **LOTE J — J3: programas acima das regras no cockpit ✅ (v0.156.0, sem
> migração) — LOTE J (J1–J3) COMPLETO:** o cockpit do consultor passou a
> consultar a **camada única de programas** (PPR+ **e** Risarte Empresarial):
> procedimento coberto por **qualquer** programa não recebe desconto manual de
> novo (a base do desconto exclui os cobertos), o selo dourado mostra o
> programa certo (cliente Empresarial vê "cliente do programa" com a trava,
> sem faixas de parcelamento — o benefício dele é por procedimento), e o PPR+
> continua sobrepondo teto de desconto/parcelas da unidade. A parcela mínima
> do programa vale nas cobranças das duas telas (J1).

> **LOTE J — J2: mudar a data pergunta sobre as próximas ✅ (v0.155.0, sem
> migração):** no **Personalizar** (venda direta E cockpit do consultor, mesmo
> componente), mudar a **data** de uma cobrança que tem outras depois abre a
> pergunta: **"Só esta cobrança"** ou **"As seguintes acompanham"** (mesmo dia
> dos meses seguintes; dia 31 vira o último dia do mês curto). Mudar o **valor**
> continua recalculando as seguintes sozinho. Regra pura `resequenceDatesFrom`
> em `src/lib/payments.ts` com 4 testes novos (190 no total).

> **LOTE J — J1: entrada + parcelas no cockpit do consultor ✅ (v0.154.0,
> migração 0179):** a negociação do consultor ganhou a MESMA tela de pagamento
> da venda direta: pergunta única **"Como o cliente vai pagar?"** (À vista /
> Parcelado / Entrada + parcelas), campos condicionais (entrada, parcelas, 1º
> vencimento), **desconto automático à vista da unidade** (parcelado sem
> automático) e **Salvar negociação** que também grava as cobranças; elas
> aparecem em leitura com **Personalizar**. A 0179 também CONSERTA regressões
> da 0167/0177 em `evaluate_negotiation_rules`: voltou a gravar
> `subtotal_cents`/`final_cents`/`is_partial`, a filtrar pela **opção
> selecionada**, a **reabrir a rodada** (devolvida/aceita → em negociação ao
> salvar) e a zerar a autorização; e `ppr_client_conditions` ganhou
> `min_installment_cents` (a 0177 lia um campo que não existia — negociação
> parcelada estourava erro ao salvar). Reparo retroativo dos totais incluído.

> **I9b: o fechamento da venda ficou UMA tela só ✅ (v0.153.0, sem migração):**
> o dono apontou que a tela tinha valores repetidos, escolha contraditória
> ("à vista" com entrada logo abaixo) e **dois lugares para salvar**. Agora:
> **uma pergunta** — "Como o cliente vai pagar?" **À vista / Parcelado /
> Entrada + parcelas** — e só os campos daquele formato aparecem; **um resumo**
> (total → descontos → valor final → "como fica"); **um botão** — *Salvar
> pagamento*, que grava as condições **e** gera as cobranças no mesmo clique. As
> cobranças aparecem **em leitura**; quem quiser mudar data ou valor clica em
> **Personalizar** (aí sim há um "Salvar alterações", só nesse modo). E o que
> mais incomodava: **editar o valor de uma cobrança recalcula as seguintes**
> sozinho — entrada R$ 500 + 2ª parcela R$ 500 redistribui o resto para o plano
> continuar fechando com o total (`redistributeFrom`, 5 testes novos; 186 no
> total).

> **LOTE I — I9: entrada + parcelas personalizadas ✅ (v0.152.0, migração 0178)
> — LOTE I (I1–I9) COMPLETO:** a venda passa a ter **plano de cobrança**:
> **entrada** (valor livre) + **parcelas**, cada uma com **data de vencimento e
> valor próprios** — o que o dono pediu para o boleto. O editor gera o plano
> sozinho (entrada + nº de parcelas + 1º vencimento, mensal ou a cada N dias,
> com a sobra dos centavos na última) e **cada linha continua editável**. A soma
> **tem de fechar exatamente** com o valor da venda — regra garantida no banco
> (`TOTAL_MISMATCH`), não só na tela — e a **parcela mínima do meio de pagamento
> (I8) é respeitada** (a entrada é livre). Nova tabela
> `public.payment_installments` (entrada/parcela, vencimento, valor, situação,
> baixa) ligada à negociação **ou** à venda direta: ela é, de propósito, a
> **base do módulo Financeiro** (boletos em aberto, atraso e renegociação).
> Regras puras em `src/lib/payments.ts` com **14 testes** (181 no total).

> **LOTE I — I8: regra comercial (parcela mínima + desconto só à vista) ✅
> (v0.151.0, migração 0177):** em **Regras comerciais** entraram dois campos
> novos, no mesmo padrão cascata (rede → unidade): **valor mínimo da parcela por
> meio de pagamento** (boleto, cartão parcelado etc. — a unidade sobrescreve só
> os meios que ela definir) e **desconto automático à vista (%)**. As duas
> regras valem nos dois fluxos: a **negociação do consultor** e a **venda
> direta** recusam parcela abaixo do mínimo do meio escolhido (dizendo o valor
> da parcela e o mínimo), e o **desconto automático só existe à vista (1×)** —
> no parcelado não entra desconto nenhum sozinho: vale só o que o consultor
> aplicar à mão, dentro do desconto máximo da unidade. O automático nunca passa
> do teto, e o PPR+ continua **superior** (mínimo do plano prevalece quando é
> maior). Regras puras com **9 testes novos** (167 no total).

> **LOTE I — I7c: relógio do atendimento ✅ (v0.150.0, sem migração):** no
> Desenvolvimento Clínico, o dentista passou a ver **cronômetro do atendimento**
> (roda de segundo em segundo desde a chamada), **quanto o cliente esperou na
> recepção** e um **alerta da sala de espera** com o **nome** e o **tempo** de
> cada pessoa aguardando na unidade — em vermelho e piscando quando passa do
> limite de espera configurado para a unidade (o mesmo da tela Atendimento,
> padrão 20 min). Os nomes são clicáveis e abrem o prontuário.

> **LOTE I — I7b: o atendimento fecha pelo Desenvolvimento Clínico ✅ (v0.149.0,
> migração 0176):** o dentista **conclui o atendimento sem sair da aba** — marca
> o que foi feito, o que não foi (com motivo) e pode **executar uma sessão que
> não estava programada** para o dia (só as dele ou ainda sem dentista
> definido). **Só conclui depois de descrever** o Desenvolvimento Clínico — e
> essa trava está no banco (`NOTE_REQUIRED`), não só na tela. Agora existe
> **uma anotação por atendimento** (índice único), e o **resultado de cada
> atendimento fica registrado** em `attendance_session_outcomes`: no histórico,
> cada anotação mostra o que foi **finalizado** (✓), o que estava programado e
> **não foi** (com o motivo) e o que foi feito **fora do programado**. Esse
> registro era impossível antes: a sessão não realizada volta para "a agendar" e
> perdia o vínculo com o atendimento. A conclusão pela tela **Atendimento**
> continua funcionando igual.

> **LOTE I — I7: procedimentos do atendimento à vista ✅ (v0.148.0, sem
> migração):** o **Desenvolvimento Clínico** do prontuário abre com o quadro
> **"Procedimentos deste atendimento"** — as sessões ligadas ao atendimento em
> curso (ou ao próximo de hoje), com o procedimento, qual sessão é (nome do
> protocolo ou "Sessão 2 de 4"), a **etapa** do plano, o tempo previsto e se já
> está concluída; junto, o lembrete de que a baixa é confirmada na tela
> **Atendimento**. No **painel de Atendimento**, cada card passou a listar os
> mesmos procedimentos (antes só apareciam dentro do pop-up de conclusão), e o
> rótulo da sessão deixou de sumir quando o protocolo não tem nome próprio.

> **LOTE I — I6: Risarte Empresarial no prontuário ✅ (v0.147.0, migração 0175)
> — LOTE I (I1–I6) COMPLETO:** o selo do programa agora diz **por qual empresa**
> o cliente entrou — na **ficha**, na **lista de prontuários** e no **cockpit do
> Planner** (que precisa disso porque a empresa define os benefícios do
> orçamento). O nome da empresa é copiado para `clients.empresarial_company_name`
> pelo mesmo gatilho do selo, então nenhuma tela precisa conversar com o schema
> `empresarial`. A lista ganhou o filtro **"Somente Risarte Empresarial"**.
> E o que estava faltando: o bloco **titular ↔ dependentes** aparece nos **dois**
> prontuários (o do titular lista os dependentes; o do dependente mostra o
> titular e os demais dependentes), com **nomes clicáveis** que levam de uma
> ficha à outra, marcando quem está inativo e quem ainda **não é cliente**. Vem
> de `public.empresarial_client_family()`, com guarda de acesso igual à da ficha.

> **LOTE I — I5b: cadastro do Empresarial começa pelo CPF ✅ (v0.146.0, sem
> migração):** no cadastro de **colaborador** e de **dependente**, o **CPF é o
> primeiro campo** e, ao sair dele, o sistema **autopreenche** nome, telefone e
> e-mail quando a pessoa já é cliente da Risarte (avisando o código dela, que é
> mantido) — mesma ideia do cadastro do prontuário e do PPR+. O **modelo de
> planilha** ganhou a aba **"Dependentes"** (CPF do Titular · CPF do Dependente ·
> Nome · Parentesco · Telefone): a importação lê as duas abas de uma vez e liga
> cada dependente ao titular pelo CPF, sem duplicar quem já existe.

> **LOTE I — I5: origem do cadastro (código PRE) + fila da SDR ✅ (v0.145.0,
> migração 0174):** o colaborador **novo** cadastrado pelo Risarte Empresarial
> passa a receber o código **`PRE-00001`** (mesma ideia do `PPR-` do Programa de
> Prevenção); quem **já era cliente** da Risarte **mantém o código de sempre**.
> Todo cliente agora guarda **por onde entrou**: `origin_program`
> (unidade / empresarial / ppr), `origin_clinic_id` e `origin_at` — marca
> **imutável**, que transferência de unidade não apaga. Segunda parte: o
> colaborador que ainda **não é cliente da Risarte** entra na fila da **SDR**
> (ela faz o primeiro agendamento de todo cliente novo) e **não aparece** na
> lista da recepção até ter o primeiro horário marcado; a lista da SDR mostra o
> selo **"Novo · Empresarial · 1º agendamento"**. Quem já era cliente segue
> normalmente com a recepção. Busca por nome continua encontrando todo mundo.
> ⚠ Esta migração toca duas funções do schema `empresarial`
> (`complete_employee` e `link_dependent`) — autorizado pelo dono para o LOTE I,
> mudança mínima e numerada na faixa do core.

> **LOTE I — I4: cadastro incompleto ✅ (v0.144.0, migração 0173):** clientes que
> entram **pré-cadastrados** (Risarte Empresarial e integrações) agora são
> reconhecidos como tal. "Cadastro completo" é **a mesma régua do formulário de
> novo cliente** (decisão do dono): nome · CPF (ou "cliente sem CPF") ·
> nascimento · telefone · e-mail · CEP · endereço · número · bairro · cidade ·
> UF, e **menor de 18 exige responsável**. O resultado fica em
> `clients.registration_complete`, mantido por gatilho. Na prática: **selo
> "Cadastro incompleto"** na lista de prontuários e na ficha (com a lista do que
> falta), **filtro** "Somente cadastro incompleto" na lista, **aviso** no
> formulário de agendamento com link para o cadastro e — a barreira de verdade —
> **o servidor recusa agendar** enquanto faltar dado, dizendo o que falta. Vale
> para **todos os clientes** (decisão do dono), então clientes antigos sem
> e-mail ou CEP também aparecem no filtro: é a fila de faxina da base. A marcação
> "cliente sem CPF" passou a ser gravada (`clients.no_cpf`) — antes se perdia ao
> salvar. Regra pura em `src/lib/clients.ts` com 8 testes.

> **I2c (ajuste do teste):** o pop-up de informações do agendamento mostra o
> selo de **atendimento conjunto** e os nomes usando o que a agenda já carregou
> — não depende mais de uma segunda consulta para aparecer.

> **LOTE I — I3: prazos com unidade de tempo + SLA que desliga ✅ (v0.143.0,
> migração 0172):** em **Prazos (SLA)** cada prazo agora tem **quantidade +
> unidade** — minutos, horas, dias ou meses (1 mês = 30 dias) — e a mesma
> liberdade vale para as regras de **ativo/inativo**, que antes só aceitavam
> dias. O sistema converte tudo para minutos e passou a comparar em minutos
> (inclusive o recálculo de ativo/inativo no banco), então prazos menores que um
> dia finalmente funcionam. As colunas antigas (`hours` e `value_days`) seguem
> preenchidas por gatilho, para nada que ainda as leia quebrar. Segunda
> correção: o prazo **"Fechamento → início do tratamento" para de correr** assim
> que o cliente entra em **"Em Tratamento"** (ou finalizado/cancelado) — antes
> ficava vermelho para sempre mesmo com o tratamento já em andamento.

> **LOTE I — I2b: ajustes do teste ✅ (v0.143.0, sem migração):** o seletor de
> horário **não oferece mais** o horário em que o dentista está num atendimento
> conjunto (poupa a recepção de tentar e levar erro), e a tela **Meu Dia** —
> hoje, próximos 14 dias, produção e futuros — passou a incluir os atendimentos
> em que o dentista entra como **profissional adicional**, com o selo
> "atendimento conjunto".

> **LOTE I — I2: atendimento conjunto (H4.7), 4 correções ✅ (v0.142.0,
> migração 0171):** mesma família de erro do I1 — a regra de escrita de
> `appointment_participants` (0116) só liberava recepção, SDR e admin, então
> quando quem agendava era o **coordenador, o gerente ou o dentista** nenhum
> profissional adicional era gravado (card vazio, agenda do B vazia), embora o
> aviso ao B fosse disparado do mesmo jeito. Agora: (1) os adicionais são
> gravados por função de banco (`set_appointment_participants`) com a mesma
> régua do agendamento, que **recusa** incluir quem já tem atendimento no
> horário; (2) a trava de conflito passou a enxergar o profissional **adicional**
> — antes a agenda dele continuava "livre" e aceitava outro cliente no mesmo
> horário; (3) o aviso ao profissional agora diz **com quem** é o atendimento
> conjunto, o paciente, a data, a unidade e a **sala**, e leva para "Minha
> agenda"; (4) "Minha agenda" mostra **com quem** e **em qual sala**. O filtro
> por profissional na agenda da unidade também encontra quem entra como
> adicional. Falhas deixaram de ser silenciosas: viram aviso na tela.

> **LOTE I — I1: sessão agendada não volta para o formulário ✅ (v0.141.0,
> migração 0170):** a sessão que já tinha atendimento marcado continuava
> aparecendo como opção e podia ser agendada de novo. A **causa** era de
> permissão: quem agenda pode ser a recepção **ou a SDR**, mas a regra de
> escrita das sessões (migração 0058) só liberava recepção, coordenador e
> dentista — quando a SDR agendava, o "marcar como agendada" era barrado em
> silêncio e a sessão continuava "a agendar". Agora o vínculo passa por uma
> função de banco estreita (`link_appointment_sessions`, só mexe em situação e
> agendamento), que autoriza pela mesma régua do agendamento, **recusa**
> vincular sessão que já pertence a outro atendimento e devolve aviso na tela.
> O formulário também só oferece sessões realmente livres, e a migração
> **conserta os dados** que ficaram desencontrados (sessão presa a atendimento
> cancelado volta para "a agendar"; sessão vinculada a atendimento vivo passa a
> "agendada").

> **PPR+ — Painel: período, filtro no pop-up e crescimento refeito ✅
> (v0.140.0, sem migração):** o painel ganhou **filtro de período** (Hoje / Esta
> semana / Este mês / Últimos 3 meses / Tudo / período escolhido), que vale para
> o **movimento** (entradas, saídas e limpezas realizadas) — planos,
> beneficiários e receita continuam mostrando a situação de **hoje**, e o
> cabeçalho diz isso. Dentro dos pop-ups agora há **chips de filtro com
> contagem**: beneficiários por **titular × dependente**, planos por
> **ativo/aguardando/suspenso** e o movimento por **entraram × saíram**. O
> cartão de crescimento foi refeito: em vez de um percentual que virava "+100%"
> com 2 planos, mostra o **saldo do período** (`+2 plano(s)`, verde/vermelho),
> com "quantos entraram · quantos saíram", a comparação `base → hoje` e o
> percentual **só quando a base tem 5 planos ou mais** (regra pura
> `growthPercent`, com testes). O pop-up do movimento fecha com a **receita que
> entrou e a que saiu**. A mesma regra vale para a taxa de cada plano no quadro
> "Por plano".

> **PPR+ — Painel clicável + gráficos separados ✅ (v0.139.0, sem migração):**
> como no Dashboard do Comercial, **todo número do painel do PPR+ abre um
> pop-up com a lista por trás dele** — planos ativos (leva à adesão),
> beneficiários (leva ao prontuário), receita mensal (mensalidade de cada
> adesão, da maior para a menor), movimento do mês (quem entrou × quem saiu),
> cada plano do quadro "Por plano", e os cinco números da "Prevenção em dia"
> (em dia, sem usar o plano, limpezas realizadas, agendados em 7 dias e as
> liberações previstas em 7/30 dias, com selo "Já agendado" ou "Chamar"). O
> **gráfico de crescimento foi dividido em dois**, porque quantidade e dinheiro
> são grandezas diferentes: **"Planos vivos por mês"** (com o número em cima de
> cada barra e, embaixo, quantos entraram naquele mês) e **"Receita mensal por
> mês"** (valor em cima da barra, arredondado; o valor exato aparece ao passar o
> mouse).

> **PPR+ — PPR7: painel do programa + ranking ✅ (v0.138.0, sem migração) —
> MÓDULO PPR+ COMPLETO (PPR1–PPR7):** nova tela **PPR+ → Painel**, com filtro de
> unidade para a Franqueadora. Traz **planos ativos** (+ aguardando ativação e
> suspensos), **beneficiários** (titulares + dependentes), **receita mensal** com
> **ticket médio**, **crescimento do mês** (novos × cancelados), o **gráfico dos
> últimos 6 meses** (planos vivos e receita lado a lado), o quadro **por plano**
> (quantidade, receita, participação e quantos entraram no mês com a taxa) e o
> bloco **Prevenção em dia**: quem está **em dia com a limpeza** (usou nos
> últimos 3 meses ou já tem agendamento), quem está **sem usar o plano** (+4
> meses sem agendamento — a fila de ligar), limpezas realizadas, agendamentos dos
> próximos 7/30 dias e a **projeção de liberações** pela frequência do plano. Para
> a Franqueadora, o **ranking das unidades** por receita, planos, beneficiários,
> novos, cancelados e limpezas.

> **PPR+ — PPR6: mensalidades, inadimplência e Riso+ Social ✅ (v0.137.0,
> migração 0169):** nova tela **PPR+ → Mensalidades**: **gerar as cobranças do
> mês** (uma por adesão ativa, sem duplicar), **dar baixa** no pagamento e
> **aplicar a inadimplência** (suspende quem passou do prazo, cancela quem
> passou do limite de `ppr_settings`, avisando a recepção/gerente). A baixa da
> **primeira mensalidade** completa a regra de ouro (com o contrato, ativa o
> plano) e, quando o plano participa, credita os **pontos do Riso+ Social**
> proporcionais ao valor pago. Regularizou tudo? o plano **volta a ativo**
> sozinho. A tela da adesão passou a mostrar as **12 últimas mensalidades** com
> baixa ali mesmo. A migração também **conserta as vendas diretas abertas** que
> ficaram com o desconto congelado, e o fechamento avisa **"Condições não
> salvas"** quando o resumo do topo ainda não reflete a escolha atual.

> **CORREÇÃO — desconto da faixa ficava congelado ✅ (v0.136.1, migração 0168):**
> o desconto do PPR+ era gravado como valor fixo no momento do clique em
> "aplicar desconto do plano" (15% do à vista) e **não mudava ao trocar as
> parcelas** — em 18× (faixa sem desconto) os R$ 222 continuavam lá. Agora, para
> cliente com PPR+, o desconto da faixa é **100% automático**: a tela recalcula
> ao trocar o seletor de parcelas (18× → R$ 0) e o **servidor recalcula de novo
> ao salvar** (`setDirectSaleConditions` ignora o valor vindo da tela — nunca
> mais valor congelado). O botão "aplicar desconto do plano" saiu; no lugar, o
> selo "aplicado automaticamente: −R$ X" / "sem desconto nesta quantidade de
> parcelas". "À vista só PIX/depósito" também é validado no servidor. A migração
> 0168 fecha o lado do banco na **negociação**: o teto de desconto sobe só até o
> **percentual da faixa escolhida** (`ppr_client_tier_percent`) — 15% em 18× vai
> para autorização do Gerente — e o painel avisa quando o % aplicado ficou maior
> que o da faixa após trocar as parcelas.

> **Pagamento: seletor de parcelas + à vista de verdade ✅ (v0.136.0, sem
> migração):** as **parcelas viraram um seletor** (À vista (1×), 2×, 3×… até o
> máximo que o plano ou a unidade libera) — na venda direta e na negociação; nada
> de digitar número inválido. **À vista = 1×** e, nesse caso, a forma de
> pagamento fica limitada a **PIX ou depósito**. As faixas do plano passaram a
> ser exibidas como **intervalos claros** ("à vista (1×) 10% · 2× a 6× 15% · 7× a
> 12× 10% · 13× a 18× 5%"), acabando com a confusão de achar que 3× estava
> pegando o percentual do à vista. O fechamento da venda direta ganhou o **resumo
> do dinheiro**: **Valor total (sem descontos)**, **Total de descontos** (com o
> quanto veio do plano), acréscimo quando houver, **Valor final** e o
> parcelamento (ex.: 3× de R$ 444,00).

> **PPR+ — 7 ajustes do teste ✅ (v0.135.0, migração 0167):** (1) **parcelamento
> do plano liberado de verdade** — a recusa vinha da validação no BANCO
> (`evaluate_negotiation_rules`) e da action da venda direta, que ainda olhavam
> só a regra da unidade; as duas agora somam as condições do PPR+;
> (2) **boleto do plano aceito** mesmo quando a unidade não permite (união das
> formas); (3) **faixas de desconto aparecem no fechamento da venda direta**, com
> o botão "aplicar desconto do plano" e a base já sem os procedimentos cobertos;
> (4) **excluir dependente** com pop-up de confirmação explicando as consequências;
> (5) **notificação da adesão** para recepção, gerente e coordenador + **filtro
> PPR+** na central de notificações; (6) no novo dependente o **CPF é o primeiro
> campo** e puxa o cadastro (nome, nascimento e unidade), e quem entra pelo
> programa recebe **código PPR-00000** (`next_client_code_prefixed`, pronta
> também para o `PRE` do Empresarial); (7) nova tela **PPR+ → Sem agendamento**:
> a recepção vê os beneficiários que ainda não têm agendamento nem atendimento,
> com **há quanto tempo entraram** ("2 meses e 12 dias"), data de entrada, plano,
> titular/dependente (e quem é o titular) e botões de agendar/abrir prontuário.

> **PPR+ — o plano vence a regra da unidade ✅ (v0.134.0, sem migração):** nova
> regra pura `effectiveRuleWithPpr` (6 testes; 135 no total) usada na **venda
> direta** (lançamento, fechamento e lista) e na **negociação**: o PPR+ só
> **amplia** — mais parcelas (unidade 6× + plano 10× = **10×**), mais formas de
> pagamento (**boleto do plano vale mesmo se a unidade não aceita**) e teto de
> desconto maior. Nunca reduz o que a unidade já permitia. E o **desconto de
> pagamento não incide sobre procedimento que já tem benefício do plano**: a
> base do desconto passa a excluir os itens cobertos, com o aviso na tela ("os
> procedimentos já cobertos pelo plano (R$ X) não recebem desconto de novo").

> **CORREÇÃO URGENTE — venda direta fechava sozinha ✅ (v0.133.1, migração
> 0166):** o gatilho de "R$ 0,00 fecha sozinha" (0165) também disparava no
> **INSERT**, e como a venda nasce com `final_cents = 0` (o total só é gravado
> depois dos itens), **toda venda direta era concluída na hora** — mesmo com
> valor a pagar. Agora o gatilho só roda no **update do total** e só quando a
> venda **já tem itens**. A migração 0166 **reabre** as vendas fechadas por
> engano (reconhecidas por estarem fechadas, com valor > 0 e **sem ninguém**
> registrado como quem assinou/confirmou). **PPR+ — uma pessoa, um plano:** ao
> incluir um dependente, o CPF **puxa o cadastro existente** e autopreenche; se
> a pessoa já é beneficiária de um plano vivo, aparece o aviso vermelho e a
> inclusão é bloqueada (trava também no banco, `ALREADY_IN_PPR`) — para entrar
> em outro plano é preciso cancelar o atual.

> **PPR+ — PPR5b: brinde, aviso de benefício usado e fechamento correto ✅
> (v0.133.0, migração 0165):** (1) o **brinde** do benefício (escova a cada
> limpeza) aparece no lançamento da venda direta e na lista de itens do
> fechamento — "Entregar ao cliente: Escova nova"; (2) quando o benefício está
> em carência ou **já foi usado**, o aviso fica **destacado em âmbar** ("Benefício
> não liberado: Já utilizado. Libera em 25/11/2026 — o cliente paga o valor
> normal"), tanto no seletor quanto na linha do procedimento e no fechamento;
> (3) venda **sem valor a pagar (R$ 0,00)** agora **fecha sozinha** — contrato,
> cobrança e pagamento automáticos, venda concluída (gatilho no banco, também
> corrige as antigas); (4) com valor a pagar, **contrato e cobrança só liberam
> depois de definir a forma de pagamento** (trava na tela e no banco,
> `CONDITIONS_REQUIRED`). Além disso, a **negociação comercial** passou a mostrar
> as **condições do PPR+** (à vista, faixas por parcelamento, parcela mínima e o
> teto de parcelas do plano, acima da regra da rede) com o botão **"aplicar
> desconto"** para o percentual da forma de pagamento escolhida.

> **PPR+ — PPR5: motor de benefícios + unidades ✅ (v0.132.0, migração 0164):**
> nasceu a **camada única de programas** (`src/lib/programs.ts`): o orçamento e a
> venda direta perguntam uma vez só e recebem o **melhor benefício** entre PPR+ e
> Risarte Empresarial, procedimento a procedimento (nunca soma). O PPR+ resolve
> cobertura (isento/%), **carência a partir da ativação** e **frequência** (a
> limpeza só libera de novo depois de N meses), e plano suspenso/aguardando
> **bloqueia** com o motivo na tela. Cada procedimento coberto vendido **registra
> o uso** (`ppr_benefit_usages`) e agenda a próxima liberação; cancelar a venda
> devolve o benefício. **Regras de unidade (migração 0164):** o beneficiário fica
> vinculado a uma **unidade** (aparece no cartão); o **dependente pode ficar em
> outra unidade** (muda só a informação — o titular segue responsável pelo
> contrato e pagamento); na **transferência do titular** a nova unidade tem o
> botão **"Continuar o PPR+"**, que puxa plano e dependentes da adesão anterior e
> deixa as duas ligadas no histórico; e os **benefícios valem em toda a rede**
> (mesmo em atendimento compartilhado). **Falta o PPR5b:** aplicar o desconto à
> vista e as faixas do parcelado do plano dentro da **negociação comercial**.

> **PPR+ — PPR4: prontuário e cartão ✅ (v0.131.0, sem migração):** o prontuário
> ganhou o **selo PPR+** (plano + situação) na linha de pílulas e um **bloco do
> programa**: avisa quando está suspenso ou aguardando ativação, mostra se o
> cliente é **titular** (com a lista de dependentes e o parentesco, cada um
> clicável para abrir o prontuário) ou **dependente** (com o titular clicável),
> traz o código do cartão e os atalhos "Cartão do beneficiário" e "Ver adesão".
> Quem já teve plano cancelado vê o **histórico** ("fez parte do X até …"). O
> **cartão do beneficiário** (`/ppr/cartao/[beneficiarioId]`) sai em tamanho de
> cartão, navy com dourado, com nome, plano, vínculo, situação e o **código
> rastreável** — para imprimir ou salvar em PDF e mandar pelo WhatsApp. A tela
> **Validar cartão** (`/ppr/validar`) confere o código e responde na hora se os
> **benefícios estão liberados ou bloqueados**, listando o que o plano inclui.
> (QR code no cartão ficou para depois — hoje a validação é pelo código.)
> **Próximo: PPR5** — motor de benefícios ligado ao orçamento e à venda direta.

> **PPR+ — correção da adesão com dependente ✅ (v0.130.1, migração 0163):**
> "Adesão criada, mas falhou ao ligar os beneficiários" — no cadastro em lote o
> titular ia sem as colunas `relationship`/`is_extra` e os dependentes iam com
> elas; o PostgREST **exige as mesmas colunas em todas as linhas** e recusava o
> lote. Corrigido; além disso, se o cadastro dos beneficiários falhar a adesão é
> **desfeita** (não fica registro solto). A migração 0163 apaga as adesões órfãs
> (sem beneficiário, aguardando ativação e sem cobrança) do teste.

> **PPR+ — PPR3: venda, adesão e contrato ✅ (v0.130.0, sem migração):** o botão
> **"Oferecer PPR+"** aparece no **prontuário** (venda direta) e no **cockpit do
> consultor** (fluxo comercial), respeitando quem pode vender em cada fluxo. O
> pop-up mostra os planos com vantagens e preço, permite **incluir dependentes**
> (nome, nascimento, CPF opcional e parentesco — reaproveitando o cadastro se o
> CPF já existir na rede), escolher a **forma recorrente** e o **dia da
> cobrança**, e calcula a mensalidade com os **dependentes extras**. Quem já
> participa vê o **selo do plano**, que abre a adesão. Nova tela
> **`/ppr/adesoes`** (lista com filtros por situação e o total mensal ativo) e a
> tela da adesão com a **regra de ouro** (contrato assinado + 1ª mensalidade →
> **ativa**), beneficiários clicáveis com o **código do cartão**, inclusão/saída
> de dependente (recalculando a mensalidade), **suspender/reativar/cancelar**
> (Gerente) e o **histórico do plano**. O **contrato de adesão** sai pronto para
> imprimir em `/ppr/adesoes/[id]/contrato`.
> **Próximo: PPR4** — selo no prontuário (titular/dependentes) e cartão do
> beneficiário.

> **PPR+ — PPR2: seção dedicada + configuração ✅ (v0.129.0, sem migração):** o
> menu ganhou **PPR+ (Prevenção)**. A tela `/ppr` explica **o que é o programa**
> (descrição + os 6 objetivos) e mostra os **planos ativos** em cartões, com
> mensalidade, dependentes, vantagens e as condições de pagamento. Em
> `/ppr/configuracao` (Admin Master) dá para **criar/renomear/ativar planos**,
> editar **tudo** de cada um em `/ppr/configuracao/[planId]`: mensalidade,
> dependentes incluídos/extras e limite, desconto à vista, máximo de parcelas,
> **valor mínimo da parcela**, carência, formas de pagamento do tratamento e da
> mensalidade, Riso+ Social (com a régua de pontos), **vantagens** (texto da
> venda/contrato), **faixas de desconto por parcelamento** e **benefícios por
> procedimento ou especialidade** (isento/%, carência, "libera a cada N meses",
> limite de usos e brinde — a escova da limpeza). A tela também traz os prazos
> de **inadimplência** (suspende/cancela) no padrão cascata rede + unidade.
> **Próximo: PPR3** — botão "Oferecer PPR+", adesão com dependentes e contrato.

> **PPR+ — PPR1: fundação ✅ (v0.128.0, migração 0162):** começou o **Programa
> de Prevenção Riso+**, o módulo que antecede o Financeiro. Especificação
> completa em **`docs/PPR.md`** (o que é o programa, os 4 planos, o que é
> configurável, venda, situações, prontuário, motor de benefícios, cartão,
> dashboard, ranking, Riso+ Social e as **12 decisões do dono**). A migração
> 0162 cria toda a base: `ppr_plans` (+ vantagens, faixas de desconto por
> parcelamento e benefícios por procedimento), `ppr_settings` (inadimplência em
> cascata), `ppr_memberships`, `ppr_beneficiaries`, `ppr_charges`,
> `ppr_benefit_usages`, `ppr_events`, `ppr_social_points`, os campos
> `ppr_membership_id`/`ppr_active`/`referred_by_client_id` no cliente, a RLS de
> todas elas, os **4 planos já cadastrados** com valores e vantagens, e os
> gatilhos que mantêm o **selo PPR+ do prontuário** em dia (cancelou → sai do
> selo e fica só no histórico). As regras puras ficam em `src/lib/ppr/`
> (mensalidade, dependentes, parcela mínima, tabela de desconto, carência,
> frequência, inadimplência 30/90, pontos sociais e "melhor benefício" entre
> PPR+ e Empresarial), com **36 testes novos** (129 no total).
> **Próximo: PPR2** — seção `/ppr` com "Sobre o programa" + configuração.

> **Dashboard — quebra por origem nos 4 cartões do topo ✅ (v0.127.1, sem
> migração):** **TOTAL GERAL de vendas**, **TOTAL GERAL em R$**, **Aguardando
> fechamento** e **Valor aguardando** ganharam o mesmo pé de cartão dos
> indicadores consolidados: comercial × venda direta com % do total / ticket /
> valor. Os dois cartões "aguardando" continuam clicáveis (`DrillCard` aceita
> `parts`).

> **Dashboard — indicadores consolidados (comercial + venda direta) ✅
> (v0.127.0, migração 0161):** cinco indicadores que só olhavam o fluxo comercial
> passaram a somar as **vendas diretas**, sempre mostrando o **Geral** em
> destaque e, embaixo, quanto vem de cada origem: **Ticket médio da parcela**
> (agora inclui as vendas diretas parceladas), **Desconto concedido** (na venda
> direta soma o desconto manual + o do programa Empresarial), **Cancelados**
> (funil + vendas diretas canceladas, com data e quem cancelou na lista),
> **Por tipo de pagamento** (cada forma mostra a quebra comercial × direta) e
> **Ticket médio por tipo de cliente**. Regra da venda direta para o tipo de
> cliente (definida pelo dono): **Fase 1 ou Fase 2 = cliente novo**; qualquer
> outra fase = **cliente Risarte**. A migração 0161 grava **quem e quando**
> cancelou uma venda direta.

> **Dashboard — Total Geral + composição + período específico ✅ (v0.126.0, sem
> migração):** o topo agora abre com o **TOTAL GERAL de vendas** (quantidade e
> R$, somando **fluxo comercial + venda direta**, com ticket médio geral). A
> antiga seção separada de vendas diretas virou **"Composição das vendas"**: uma
> **barra proporcional** + **tabela comparativa** (qtd, **% da quantidade**,
> valor, **% do valor** e ticket médio de cada origem, com a linha TOTAL GERAL),
> e dois cartões clicáveis — **Vendas do fluxo comercial** e **Vendas diretas
> concluídas** — que abrem a lista de quem comprou. **Aguardando fechamento** e
> **Valor aguardando** passaram a **incluir as vendas diretas pendentes**, e na
> lista cada uma aparece com o selo **"Venda direta"** + o que falta (contrato/
> pagamento). O filtro de período ganhou **período específico (de/até)**. Regra:
> venda direta só conta como realizada com **contrato assinado + pagamento
> confirmado**.

> **Dashboard comercial — cartões que abrem a lista ✅ (v0.124.0/0.125.0, sem
> migração):** clicar no cartão abre um **pop-up com os clientes por trás do
> número** (nome, código, unidade, situação e valor de cada um, com o total no
> rodapé; cada linha abre o Cockpit do Consultor). Vale para **Vendas fechadas**
> (mostra "Concluída"/"Falta fechar" e o parcelamento), **Aguardando fechamento**
> e **Valor aguardando**, **Em follow-up** (tentativas + próxima data, marcando
> "Follow-up na clínica") e a **nova seção "Perdas e cancelamentos"** —
> **Perdidos** e **Cancelados** com **motivo, data e quem marcou**. Tudo respeita
> os filtros de unidade e período; cartão sem itens fica cinza e não clicável.
> Componente reutilizável `drill-card.tsx`.

> **Dashboard comercial — redesenho visual ✅ (v0.123.0, sem migração):** a tela
> foi reorganizada em **seções com título** (Resultado do período · Em aberto ·
> Ciclo de vendas · Pagamento/Pilar · Vendas diretas · Especialidade/Ranking).
> **Cabeçalho navy** com a marca, o contexto ("Todas as unidades · Este mês") e
> os **filtros embutidos** (chips dourados quando ativos). Os números viraram
> **cartões com ícone colorido, faixa de cor no topo e uma linha de contexto**
> (ex.: "ticket médio R$ X"), com **barra de progresso** na taxa de conversão.
> As listas (pagamento, pilar, especialidade, ranking) ganharam **barras
> proporcionais**, medalha nos 3 primeiros e "média" ao lado; o ciclo de vendas
> e o ticket por tipo de cliente ficaram em **caixas comparativas**. Sem mudança
> nos números — só apresentação.

> **Dashboard comercial v2 + preço da unidade visível ✅ (v0.122.0, sem
> migração):** (1) **Procedimentos:** no modo REDE a lista agora avisa quando
> alguma unidade tem **preço próprio** (selo azul "ajustado: Unidade R$ X" /
> "ajustado em N unidades", com o detalhe no tooltip) — antes o ajuste parecia
> ter sumido. (2) **Filtro "Todas" do dashboard corrigido** (ia explícito como
> `unidade=all`; trocar o período mantém a unidade). (3) Indicadores novos:
> **ticket médio da parcela**, **oportunidades aguardando fechamento**
> (quantidade **e** valor), **ciclo de vendas** (clientes novos: cadastro →
> início do tratamento; clientes Risarte: reavaliação/acompanhamento → novo
> tratamento, via `journey_phase_history`), **ticket médio por tipo de cliente**
> (novos × Risarte), **vendas por especialidade** e o **ranking completo de
> procedimentos mais vendidos** com filtro de origem (**Todos / Fluxo comercial /
> Vendas diretas**).

> **MÓDULO COMERCIAL — COM6: Dashboard comercial ✅ (v0.121.0, sem migração) —
> MÓDULO COMPLETO:** nova tela **`/comercial/dashboard`** (botão "Dashboard" no
> funil) com **filtros de unidade** (todas × específica) e **período**
> (hoje/semana/mês/tudo): indicadores de **vendas fechadas, valor total, ticket
> médio, taxa de conversão, oportunidades, perdas, em follow-up, parcelamento
> médio**; quadros **por tipo de pagamento** (com desconto total concedido) e
> **por pilar da metodologia**; e a seção **Vendas Diretas** (quantidade, valor
> total, ticket médio, nº de procedimentos e **ranking dos mais vendidos**).
> Consolidado (Admin/Franqueadora) ou por unidade (Gerente/Franqueado). Com isso
> o **Módulo Comercial (COM1–COM6) + Venda Direta v2 (VD1–VD3) estão completos**;
> falta apenas plugar as integrações reais (ZapSign/ASAAS/Meet/IA) e o módulo
> Financeiro (split + honorário do consultor).

> **VENDA DIRETA v2 — transparência do preço ✅ (v0.120.1):** o preço da venda
> direta usa o **preço da unidade** (`clinic_procedure_prices`) quando existe —
> o pop-up agora mostra "(preço da unidade) · padrão da rede R$ X" para não
> confundir com desconto.

> **VENDA DIRETA v2 — detalhes e discrição ✅ (v0.120.0, sem migração):** (1)
> **valor da parcela** aparece no fechamento e no detalhe ("Nx de R$ Y"). (2)
> Cliente do **Risarte Empresarial** mostra **valor original → desconto do
> programa → final** por item e no total. (3) A lista de procedimentos da venda
> direta ganhou **detalhes** (concluído por quem/quando, agendado com quem e
> para quando) + **quem fez o fechamento** (contrato/pagamento). (4) Tudo com
> **"Ver detalhes / Ocultar detalhes"** — some por padrão para não ocupar espaço,
> sem perder a informação; vendas concluídas já vêm recolhidas.

> **VENDA DIRETA v2 — ajustes 2 ✅ (v0.119.0, migração 0160):** (1) **Bug do
> procedimento que não aparecia:** o carregamento das vendas do cliente engolia
> um erro de consulta e escondia junto os procedimentos — agora os **itens são
> buscados em separado** (sem embed), os **procedimentos avulsos aparecem
> independentemente** da venda (com logs de erro), e o bloco na aba **"Sessões &
> Procedimentos"** mostra cada um com **Em aberto / Agendado / Concluído** (e a
> data de conclusão). (2) **Sem desconto para cliente de programa:** quem é do
> **Risarte Empresarial** (ou outro programa com desconto automático) **não
> recebe desconto manual** — bloqueado na RPC, na action e escondido na tela;
> quem **não** é de programa segue podendo receber desconto (dentro da regra).
> (3) **Campo de desconto/acréscimo reformulado:** virou **um único seletor**
> (Sem ajuste / Desconto R$ / Desconto % / Acréscimo R$) com **prévia do novo
> total** ao vivo, mostrando o **desconto máximo** permitido, e refletindo o que
> já está aplicado.

> **VENDA DIRETA v2 — ajustes de fluxo e bugs ✅ (v0.118.0, migração 0159):**
> (1) **Fluxo mais rápido:** o **fechamento** agora acontece **no próprio
> prontuário** — na aba **"Sessões & Procedimentos"** aparece o bloco **"Vendas
> diretas deste cliente"** com o pagamento + fechamento inline (não precisa mais
> ir até Comercial → Venda direta). (2) **Bug do desconto acumulado corrigido:**
> o desconto de **programa** (Empresarial) e o **manual** viraram colunas
> separadas; salvar as condições **substitui** o desconto manual (não soma) e o
> limite (%) é sempre sobre o **preço cheio** (subtotal − programa), nunca sobre
> o valor já descontado. (3) **Procedimentos aparecem na aba Sessões:** cada
> procedimento da venda direta vira uma sessão com estado **Em aberto / Agendado
> / Concluído**. (4) **Baixa automática:** venda de atendimento **já realizado**
> nasce **Concluída**, com a baixa no nome do **dentista do atendimento**.

> **VENDA DIRETA v2 — VD3: tela Comercial + fechamento + notificações ✅
> (v0.117.0, sem migração nova — usa a 0158):** a tela **Comercial → Vendas
> diretas** foi reescrita para o v2: **filtros de unidade** (todas × específica)
> e **período** (hoje/semana/mês/tudo), **resumo** (pendências / concluídas /
> total concluído / canceladas), e a **lista** separada em pendentes, concluídas
> e canceladas. Cada venda expande e mostra os itens + o **fechamento**: a
> **recepção/gerente** define as **condições de pagamento** (forma/parcelas
> **limitadas pela regra comercial**; **desconto** só dentro do configurado;
> **acréscimo só o Gerente** — bloqueio real na action) e faz o **fechamento em
> dois passos** (contrato assinado + cobrança emitida → pagamento confirmado;
> **R$ 0,00** = cobrança já conta como paga). **Painel de exceções** ("atendeu
> antes de vender") para gestão. As notificações ganharam a categoria/filtro
> **"Vendas Diretas"**. **Bug corrigido (VD2):** o seletor de atendimento no
> pop-up ficava vazio porque a query comparava o enum de status com o rótulo
> inválido `"canceled"` — agora os cancelados/faltas são filtrados no app.

> **VENDA DIRETA v2 — VD2: pop-up no prontuário ✅ (v0.116.0, migração 0158):**
> botão **"Venda Direta"** no prontuário, ao lado de "Novo agendamento", abrindo
> o **pop-up de lançamento**: vínculo **obrigatório** com um **atendimento** do
> cliente (se o atendimento já passou, o sistema marca sozinho e mostra o
> **alerta de fluxo invertido** — o Gerente e o Franqueado são avisados); lança
> **vários procedimentos** (só os que **aquele usuário** pode lançar, pela
> configuração do VD1); aplica o **desconto do programa** (Risarte Empresarial)
> mostrando **valor normal → desconto → valor final**, e avisa quando o total
> fica **R$ 0,00**. Ao lançar, cria os **procedimentos EM ABERTO** na aba
> **"Sessões & Procedimentos"** (que agora aparece em **qualquer fase**, não só
> na Fase 5) para o **dentista dar baixa**; notifica o **Consultor da unidade
> com o valor** e, quando quem lançou não pode fechar (Coordenador), aciona a
> **recepção**. Preços e descontos são **recalculados no servidor** (o navegador
> nunca define valor). RPCs: `create_direct_sale_v2`,
> `direct_sale_set_conditions`, `direct_sale_close_step`.
> **Correção do dono:** o Coordenador Clínico **apenas lança** (responsável
> técnico) — não define pagamento/parcelamento nem fecha; quem fecha é a
> **Recepcionista ou o Gerente**.

> **VENDA DIRETA v2 — VD1: configuração + base ✅ (v0.115.0, migração 0157):**
> a spec completa da Venda Direta (passada pelo dono em 23/07) está em
> **`docs/COMERCIAL.md` §7** — o COM5 v1 era uma versão simples e será
> substituída em 3 lotes (VD1 config/base → VD2 pop-up no prontuário + fechamento
> → VD3 tela Comercial + notificações + exceções). **VD1 entregue:** em
> **Procedimentos**, cada procedimento ganhou o seletor **"Autorizado para VENDA
> DIRETA"** + **quem pode lançar (Recepção / SDR)**, com **selo verde indicador**
> na lista; o **modelo de planilha** de importação ganhou as 3 colunas novas
> (Sim/Não) e as instruções. Base no banco: `direct_sale_items` (venda com
> **vários procedimentos**), vínculo com o **atendimento** (`appointment_id`),
> marca de **exceção** (atendeu antes de vender) e fechamento em **dois passos**
> (cobrança emitida → pagamento confirmado). Regras puras em
> `src/lib/direct-sale.ts` (quem lança, quem fecha, e a regra comercial que
> **bloqueia** o fechamento: desconto só dentro do configurado, **acréscimo só o
> Gerente**) — **19 testes novos** (91 no total).

> **MÓDULO COMERCIAL — COM5: Venda direta + ajustes ✅ (v0.114.0, migração
> 0156):** (1) **Venda direta na unidade** (`/comercial/venda-direta`): fluxo
> excepcional (urgência, consulta avulsa, limpeza) — **lista configurável** de
> procedimentos vendáveis (flag `procedures.direct_sale`, Admin configura na
> própria tela); a **Recepção fecha** (pagamento), o **Coordenador lança**
> (procedimento), o **Gerente faz os dois** — nada trava; tudo registrado
> (tabela `direct_sales`, entra nos números). Botão "Venda direta" no funil.
> (2) **Perdido/Cancelado** agora mostram **data e quem** marcou. (3) Na tela
> **Planos de Tratamento**, clientes em **Fase 4/5** ganharam o atalho **"Cockpit
> do Consultor"** (time comercial). (4) O funil abre com o filtro **"Todas"** por
> padrão quando a clínica ativa do Consultor é a Franqueadora.

> **MÓDULO COMERCIAL — Ajustes do funil ✅ (v0.113.0, migração 0155):**
> (1) **Escopo por unidade** — o funil `/comercial` agora mostra por padrão só a
> **unidade logada** (corrige o Gerente ver todas as unidades). O time comercial
> e o Admin têm **filtro** (Todas / unidade específica). (2) **Permissões** —
> Gerente/Franqueado da unidade só **VISUALIZAM** o funil (sem cockpit, sem
> botões); o cartão leva à **ficha**. Só quando o Consultor **libera o follow-up
> para a clínica** é que a unidade ganha a ação de **registrar tentativa** (ajuda
> nos contatos); o **fechamento continua sendo do Consultor**. (3) **Funil** — a
> coluna "Follow-up na clínica" saiu; virou um **indicador** ("Conduzido pela
> clínica") na coluna **Follow-up**. **Cancelados** e **Perdidos** viraram
> **botões** com a lista/detalhe. Sequência: A apresentar → Acontecendo agora →
> Apresentados → Follow-up → Fechamentos → Aguardando iniciar → Tratamento
> iniciado. (4) **Cronômetro** ao vivo em "Acontecendo agora". (5) **Histórico do
> funil** por cliente (`commercial_card_events`) — botão no cockpit. Tabela +
> colunas novas no cartão; RPC `commercial_transfer_followup`; guards
> `commercial_is_team`/`commercial_is_unit`.

> **MÓDULO COMERCIAL — COM4: Fechamento (regra de ouro) ✅ (v0.112.0, migração
> 0154):** quando o cliente aceita, aparece o **painel de Fechamento** (na
> apresentação e no cockpit) com o **resumo que vai no contrato** (valor,
> desconto/acréscimo, pagamento/parcelas, **aprovação parcial** = itens não
> aprovados + motivo, e o **resumo da apresentação** do COM2). Marcação
> **manual-primeiro** de **Contrato assinado** (ZapSign depois) e **Pagamento
> confirmado** (ASAAS depois). **Regra de ouro:** só quando os DOIS estão
> marcados a venda é concluída → o cliente vai à **Fase 5** (Aguardando iniciar
> tratamento) e disparam os avisos: **pop-up FORTE à recepção** (novo
> `TreatmentStartPopup` — falar com o cliente e agendar), **Coordenador**
> (acompanhar o tratamento) e **Gerente** (com o **VALOR** da venda). Quando a
> **1ª sessão** é concluída, o cliente vira **"Em Tratamento"** (já existia) e
> agora o **Consultor é avisado** (sai da sua lista ativa) + Gerente. Tabela
> `commercial_sales`; RPC `commercial_close_step`.

> **MÓDULO COMERCIAL — COM3: Kanban + Follow-up ✅ (v0.111.0, migração 0153):**
> a tela **`/comercial`** virou o **kanban do funil comercial** (10 colunas:
> A apresentar → Acontecendo agora → Apresentados → Follow-up → Fechamentos →
> Aguardando iniciar tratamento → Tratamento iniciado + Follow-up na clínica,
> Cancelado, Perdido). As colunas de fechamento e da Fase 5 são derivadas
> (negociação aceita/jornada); as demais vêm do **cartão** (`commercial_cards`).
> Cada cartão tem menu de ações (iniciar apresentação, marcar apresentado,
> iniciar/registrar follow-up, perder/cancelar com motivo), WhatsApp e atalho ao
> cockpit. **Follow-up com cadência configurável** pelo Admin em
> `/admin/regras-comerciais` (nº de tentativas, intervalo, prazo máximo — cascata
> rede→unidade, `commercial_followup_settings`); cada tentativa é **registrada**
> (`commercial_followup_attempts`, canal + resultado + observações) e, ao esgotar
> as tentativas/prazo, o cliente é **encaminhado à Gerente** (coluna "Follow-up na
> clínica" + notificação). O **histórico do plano** passou a aparecer também no
> painel de negociação (Consultor **e Gerente**, útil ao autorizar). Item
> **"Comercial"** no menu para o time comercial + Gerente.

> **MÓDULO COMERCIAL — COM2: Cockpit do Consultor ✅ (v0.109.0, migração 0151):**
> nova tela **`/comercial/[clientId]`** — a mesa de trabalho do Consultor durante
> a apresentação: cabeçalho com cliente/unidade/fase/pilar/selo Empresarial +
> consultor responsável; botões rápidos **WhatsApp** (conversa pré-preenchida),
> **Apresentação do plano** e **Ficha completa**; painel **Apresentação** com
> link do Meet (abrir em 1 clique), **link da gravação do início ao fim**
> (manual-primeiro: o Meet grava e o consultor cola o link; a transcrição por IA
> pluga aqui depois), **Resumo da apresentação** (vai no contrato do fechamento —
> COM4) e considerações; **Planos do cliente** com a situação de cada um;
> **Pendências** (procedimentos em aberto + revisão/reprovados do controle de
> qualidade); **Situação financeira** (placeholder ASAAS); e o **painel de
> negociação** (o mesmo do COM1) na coluna direita — só na Fase 4. A tela de
> apresentação ganhou o atalho "Cockpit do Consultor". Tabela
> `commercial_presentations` (uma mesa por cliente).

> **Negociação multi-plano + GUT colorida + histórico detalhado ✅ (v0.108.0,
> migração 0150):** (1) no painel de negociação os procedimentos ficam em **ordem
> de prioridade GUT** com as **pílulas oficiais coloridas** (Alta vermelho /
> Média amarelo / Baixa verde — mesmas faixas do Planner). (2) **Marcações por
> plano preservadas**: trocar entre plano principal e secundários não perde o que
> foi assinalado — todas as marcações acompanham a devolução; os **totais** da
> negociação contam só o plano selecionado. (3) **Histórico do plano mais
> detalhado**: registra também **"Plano editado"** (diagnóstico/opções/orçamento)
> com o usuário (no máx. 1 evento por autor a cada 30 min) e a linha mostra
> "por Fulano" em todos os eventos.

> **Fix: Replanejamento visível + selo dos excluídos ✅ (v0.107.1, sem
> migração):** dois furos do teste — (1) a situação do plano só aparecia na lista
> de chips quando havia 2+ planos; agora a **"Situação do plano"** aparece SEMPRE
> acima do editor (chip colorido, ex.: "Replanejamento (devolvido pelo
> Comercial)") e a tela **/planos ganhou o chip/contador "Replanejamento
> (Comercial)"**. (2) o selo "Não aprovado pelo cliente" dependia de o Consultor
> clicar "Salvar negociação" antes de devolver; agora **"Devolver ao
> planejamento" salva a negociação automaticamente antes** — os procedimentos
> assinalados acompanham o plano sempre.

> **Ajustes pós-teste da devolução ✅ (v0.107.0, migração 0149):** (1) **BUG
> corrigido** — negociação só existe com o cliente **na Fase 4**: fora dela o
> painel some e o banco bloqueia (WRONG_PHASE). (2) Procedimento excluído pelo
> cliente na negociação ganha o selo **"Não aprovado pelo cliente (Comercial)"**
> no próprio item do plano (editor e resumo). (3) Nova situação de plano:
> **"Replanejamento (devolvido pelo Comercial)"** — o plano devolvido nunca fica
> "aprovado"; refaz todo o ciclo (elaboração → aprovação do Coordenador →
> Comercial), e ao ser **reaprovado** a nota da devolução é limpa (a história
> fica no histórico do plano). (4) As considerações do Consultor **saíram** das
> "informações complementares do Coordenador" e ganharam **pop-up próprio
> "Devoluções do Comercial"** no cockpit do Planner. 68 testes.

> **Devolução ao planejamento completa + HISTÓRICO por plano ✅ (v0.106.0,
> migração 0148):** correção do feedback do dono — as informações da devolução
> não se perdem mais. (1) Ao devolver (Fase 4→3), o plano aprovado é **reaberto
> automaticamente** (mesmo plano, não um novo) e as **considerações do Consultor
> ficam gravadas NO PLANO**, exibidas num **destaque vermelho** no topo do editor
> (cockpit do Planner / ficha) até o plano ser reaprovado. (2) O Planner recebe
> notificação **"Plano DEVOLVIDO pelo Comercial"** que abre **direto o cockpit**
> (o aviso "Novo caso no Centro de Planejamento" também passou a abrir o
> cockpit). (3) **Histórico próprio por plano** (`treatment_plan_events` +
> gatilho automático): criado → enviado ao Coordenador → aprovado/devolvido →
> enviado ao Comercial → apresentado → aceito → em tratamento → concluído →
> devolvido pelo Comercial (com as considerações) → reaberto — com data e autor,
> visível no botão **"Histórico do plano"** junto ao editor (todas as telas).
> Backfill leve dos planos existentes.

> **MÓDULO COMERCIAL — COM1: Negociação + Regras comerciais ✅ (v0.105.0,
> migração 0147):** início do módulo Comercial (briefing em `docs/COMERCIAL.md`).
> (1) **Regras comerciais em cascata** (`/admin/regras-comerciais`, só Admin):
> desconto máx (%), parcelas máx e meios de pagamento — padrão da rede + ajuste
> por unidade. (2) **Painel de negociação** na tela de apresentação: o Consultor
> escolhe o plano (principal ★ ou secundário aprovado = carta na manga), desmarca
> procedimentos que o cliente não aprovou (**aprovação parcial**, guiada pela
> prioridade **GUT**, com **motivo obrigatório**), aplica desconto/acréscimo,
> define pagamento/parcelas e registra o **principal decisor**. Totais ao vivo.
> (3) **Fora da regra → autorização**: a negociação trava em "aguardando
> autorização", o **Gerente da unidade** é notificado e autoriza/nega na própria
> tela. (4) **"Cliente aceitou"** → notifica o Assistente Comercial (fechamento =
> COM4). (5) **Devolver ao planejamento (4→3)** com considerações obrigatórias
> que chegam ao Planner (nova transição na `move_client_phase`; a 4→5 também
> passou a aceitar o consultor da Franqueadora com escopo). (6) **Alerta ao
> Planner** no cockpit da Fase 3 com os procedimentos não aprovados em negociação
> passada. +12 testes unitários (regras comerciais) — total 67.

> **Testes automatizados — camadas 1 + 2 ✅ (v0.104.0, sem migração):** primeiro
> conjunto de **testes unitários** (Vitest, `npm test`, 55 testes em ~3s) travando
> as regras de negócio puras: matriz "quem move a jornada" (`allowedNextPhases`),
> pilar exibido por fase, SLA estourado, tipos de agendamento por fase (inclui
> REVISÃO/REFAÇÃO sempre disponíveis), máscaras CPF/CNPJ/telefone/CEP, dinheiro em
> centavos (formatar/parsear BRL, total do orçamento, preço em cascata), estágio
> do plano (lifecycle > status), categorias de notificação e cascata de SLA/
> inatividade. **CI no GitHub Actions**: a cada push no `main`, roda testes +
> build na nuvem (aba **Actions** do GitHub mostra ✅/❌). O portão de cada entrega
> agora é `npm run build` + `npm test`. E2E (Playwright + banco de teste) fica
> para a preparação de lançamento.

> **Cockpit — Bloco F: histórico completo em pop-ups ✅ (v0.103.0, sem migração):**
> abaixo do painel de status, uma barra "Histórico:" com 3 botões que abrem
> pop-ups sem sair do cockpit: **Desenvolvimento clínico** (anotações de evolução
> dos dentistas), **Atendimentos** (todos os agendamentos, mais recentes primeiro,
> com tipo/data/profissional/situação) e **Planos** (todos os planos com a situação
> de cada um). Cada botão mostra a contagem. Fecha o Bloco F do cockpit.

> **Cockpit — Bloco A: painel de status do cliente ✅ (v0.102.0, sem migração):**
> no topo do cockpit do Coordenador (`/avaliacao/[clientId]`), abaixo do cartão de
> identidade, um painel de status que fica visível durante toda a consulta:
> **andamento do tratamento (%) com barra**, **procedimentos finalizados × em
> aberto**, **último atendimento**, **próximos agendamentos** (contagem + data do
> próximo), **planos em andamento** e **financeiro** (placeholder "Em breve —
> integração ASAAS", até o módulo financeiro existir).

> **Aba "Sessões & Procedimentos" redesenhada ✅ (v0.101.0, sem migração):** a aba
> virou uma **única lista centrada em procedimentos** (fim da divisão em duas
> visões que confundia). No topo: **resumo compacto** (procedimentos concluídos,
> sessões feitas, qualidade, tempo/previsão) + **chips de status com contagem**
> (Em aberto / Agendados / Sem agendamento / Concluídos / Aprovados / Em revisão /
> Reprovados) que **filtram** a lista, além dos filtros de plano/procedimento/
> dentista. Cada procedimento é um cartão com **selo de estado + selo do controle
> de qualidade**, plano, dentista e progresso; ao expandir, mostra as sessões com
> data/profissional e os botões de **agendar** (por sessão ou várias juntas) e
> **sugerir datas da série** — tudo no mesmo lugar.

> **Bloco único "Sessões & Procedimentos" + agenda pré-carregada ✅ (v0.100.0,
> migração 0146):** (1) **refino da recepção** — a notificação para agendar a
> revisão/refação agora abre a **agenda já com o cliente e o tipo REVISÃO/REFAÇÃO
> selecionados** (link `/agenda?cliente=…&tipo=…`), em vez do prontuário. (2)
> **reformulação estética** da aba: os dois blocos separados (linha do tempo +
> procedimentos) viraram **um único cartão** "Sessões & Procedimentos" com
> **filtros compartilhados** (plano / procedimento / dentista) e uma chave para
> alternar **Linha do tempo × Procedimentos**. Na **linha do tempo** cada sessão
> mostra agora **de qual plano** faz parte (selo) e pode ser **filtrada**. Os
> "Tratamentos finalizados" entram no mesmo cartão. Nada de funcionalidade perdida
> (agendar, sugerir datas, agendar juntas, controle de qualidade continuam).

> **Dentista enxerga a ficha + refino do Coordenador + Planner (replan) ✅ (v0.99.0,
> migração 0145):** (A) **BUG corrigido** — o dentista designado para **revisar/
> refazer** um procedimento (controle de qualidade, Fase 6) não conseguia abrir a
> ficha quando ainda não havia agendamento com ele (caso "indicar outro dentista").
> A RLS agora libera o **dentista executor/indicado** de uma revisão/reprovação —
> a aba **Sessões & Procedimentos** aparece. (B) **Refino** — quando o procedimento
> reaberto é **refinalizado**, o **Coordenador é avisado** para refazer o controle
> de qualidade. (C) **Entrega 4 (Planner)** — procedimento **reprovado → "incluir no
> próximo plano"** agora pede o **motivo da troca** (inviabilidade clínica ×
> falha profissional) e, ao **enviar ao Centro de Planejamento**, leva ao **Planner**
> a lista dos procedimentos + motivo como informação complementar (não duplica).
> _Refino ainda pendente: notificação da recepção abrir a agenda já carregada com o
> tipo REVISÃO/REFAÇÃO automático._

> **Reabrir procedimento (backfill) + indicador insistente ✅ (v0.98.0, migração
> 0144):** (fix) os procedimentos marcados como revisão/reprovado-refazer ANTES da
> lógica de reabertura continuavam "finalizados" — a 0144 **reabre** os já marcados
> (revisão cria a sessão de Revisão; reprovado-refazer reabre as sessões). (Entrega
> 3) **indicador insistente** no topo do prontuário quando há procedimento para
> revisar/refazer — só desaparece quando 100% finalizado e aprovado. O **dentista**
> já vê a aba **Sessões & Procedimentos** (mesmo em Fase 6) para finalizar. _Refino
> pendente: avisar o Coordenador automaticamente ao refinalizar + agenda pré-
> carregada REVISÃO/REFAÇÃO na recepção._

> **Reabrir procedimento na revisão/refação ✅ (v0.97.0, migração 0143):** ao
> marcar **Revisão**, o procedimento volta a **"aberto"** (as sessões antigas ficam
> finalizadas; cria uma **sessão de Revisão** a agendar). Ao marcar **Reprovado →
> refazer**, **todas as sessões + o procedimento** voltam a **"aberto"**. Assim o
> procedimento reaparece como pendente na aba Sessões & Procedimentos e no checklist
> (só volta a avaliar quando refinalizado). Novos **tipos de agendamento REVISÃO e
> REFAÇÃO** (a recepção escolhe ao agendar). _Refino: a notificação abrir a agenda
> já carregada + o tipo automático virão em seguida._

> **Controle de qualidade não trava mais a jornada ✅ (v0.96.1, migração 0142):**
> reformulação — revisão/reprovação **não movem** a fase do cliente e **não
> bloqueiam** o envio ao planejamento (reverte a 0141). O cliente segue a jornada
> como o Coordenador definir, levando as pendências. O botão de qualidade só
> **avisa a recepção**. _Próximas entregas do lote: reabrir procedimento +
> agendamento REVISÃO/REFAÇÃO; aba liberada ao dentista + indicador insistente;
> pendência do Planner (replan). Financeiro adiado (regras registradas)._

> **Refação move para a Fase 5 ✅ (v0.96.0, migração 0141) — Entrega 5:** quando
> há procedimentos para **revisar** ou **reprovados para refazer** (mesmo dentista
> ou outro), o botão do controle de qualidade **"Enviar para refação"** avisa a
> recepção **e move o cliente para a Fase 5 (Início de Tratamento)** para reagendar
> a refação com o profissional escolhido. Se o reprovado for **"incluir no próximo
> plano"**, o cliente **fica na Fase 6** e só vai à Fase 3 quando o Coordenador
> enviar ao Centro de Planejamento. **Prioridade:** havendo refação, o **envio ao
> planejamento fica bloqueado** ("envie primeiro para refação"). O dentista
> indicado recebe a notificação com o prontuário. _Falta: o Planner consumir o item
> marcado p/ replanejar + os dados no envio (marca já existe)._

> **Sessões: complemento + "com sessões" + Tratamentos finalizados ✅ (v0.95.0,
> migração 0140):** (1) **complemento de sessões** — procedimentos incluídos no
> plano DEPOIS do início do tratamento não geravam sessões (função rodava uma vez);
> a `topup_treatment_sessions` gera só as que faltam ao abrir a ficha, então o
> procedimento passa a mostrar suas sessões. (2) o botão **"Com sessões"** agora
> **abre todas** as sessões automaticamente, com colapso individual. (3) **Entrega
> 4 — "Tratamentos finalizados":** quando um plano fica **100% aprovado** no
> controle de qualidade, aparece num card de histórico (nº de procedimentos + data
> da aprovação). _Falta a Entrega 5 (reprovado + outro dentista vê o prontuário
> como tarefa)._

> **Sessões & Procedimentos — centrada em procedimentos ✅ (v0.94.0, sem
> migração):** a aba agora lista **todos os procedimentos** dos planos aprovados
> (inclui os **sem sessão gerada** — corrige o "aparecia 4 de 5"). Cada procedimento
> mostra **de qual plano** faz parte, o **estado** (a agendar / em aberto / agendado
> / finalizado), o **status do controle de qualidade** + motivo, e o **dentista
> executor**. Um **toggle** "Procedimentos × Com sessões" abre as sessões de cada
> procedimento; e há **filtros** por **plano**, **procedimento** (busca) e
> **dentista**. _(Entrega 3 de 5 do lote checklist ↔ Sessões & Procedimentos.)_

> **Checklist — fix "aparecia em aberto" + status na aba Sessões ✅ (v0.93.0, sem
> migração):** (fix) a consulta das sessões no cockpit não desambiguava a FK
> `treatment_sessions ↔ appointments` (PGRST201) e voltava vazia — por isso todo
> procedimento aparecia "em aberto"; corrigido com o nome explícito da FK. **Entrega
> 2:** na aba **Sessões & Procedimentos**, cada procedimento mostra o **status do
> controle de qualidade** (Aprovado / Em revisão / Reprovado) definido pelo
> Coordenador, com o **motivo** (revisão/reprovado) — para o dentista que vai
> revisar/refazer ler.

> **Checklist de qualidade — só avalia finalizados ✅ (v0.92.0, migração 0139):**
> no checklist da reavaliação, **todos** os procedimentos do plano aparecem, mas
> só os **finalizados** (todas as sessões realizadas) podem ser avaliados
> (Aprovado/Revisão/Reprovado). Os **agendados** aparecem como "aguardando
> realização"; os **em aberto** ganham um botão **"Solicitar agendamento"** por
> procedimento (avisa a recepção). O RPC também bloqueia avaliar procedimento não
> finalizado. _(Entrega 1 de 5 do lote de ajustes do checklist ↔ Sessões &
> Procedimentos.)_

> **Checklist de qualidade — resolução de Revisão/Reprovação ✅ (v0.91.0, migração
> 0138):** ao marcar um procedimento como **Revisão** ou **Reprovado**, o motivo é
> **obrigatório**. **Revisão** → volta ao **dentista que executou** (sugerido pelas
> sessões, o Coordenador confirma), que recebe **aviso**; a recepção é chamada para
> agendar. **Reprovado** abre um **popup com 3 opções**: (1) o mesmo dentista refaz,
> (2) indicar outro dentista para refazer, (3) incluir no próximo plano (o Planner
> troca o procedimento). Cada opção dispara os **avisos** certos (executor e/ou
> indicado). No fim do checklist, o botão **"Solicitar agendamento à recepção"**
> avisa a recepção (uma vez). _Falta: levar o item marcado p/ replanejar + dados ao
> Planner no envio ao planejamento._

> **Cockpit do Coordenador — Bloco D: checklist de qualidade ✅ (v0.90.0, migração
> 0137):** na **reavaliação**, o passo 3 (Controle de qualidade) mostra o **último
> plano concluído** procedimento a procedimento; o Coordenador marca cada um como
> **Aprovado / Revisão / Reprovado** (com motivo). Quando o plano fica **100%
> aprovado**, ele é **travado** e não pede mais revisão (fica registrado no plano).
> As revisões/reprovações ficam registradas. _Próximo: painel de status do cliente
> (Bloco A)._

> **Cockpit do Coordenador — anamnese + gravação + Orientações (Admin) ✅ (v0.89.0,
> sem migração):** (1) a **anamnese** agora fica **embutida no passo 2** do roteiro,
> sem sair do cockpit. (2) a **gravação da consulta** virou a **primeira ação**: um
> card no topo ("inicie antes de começar"), logo após o consentimento. (3) nova tela
> **Admin › Orientações** (`/admin/orientacoes`) onde o Admin escreve, **com
> formatação**, as orientações de cada função — começando pelo Coordenador Clínico
> (Avaliação/Reavaliação); o texto aparece para o coordenador no cockpit (botão
> "Orientações", só leitura) e vale para **todas** as avaliações da rede. _Próximo:
> checklist de qualidade da reavaliação (Bloco D) e painel de status (Bloco A)._

> **Cockpit do Coordenador — ferramentas embutidas por passo ✅ (v0.88.0, sem
> migração):** cada passo do roteiro agora abre com a **ferramenta daquele momento
> embutida** — passo 2 = considerações, passo 3 = coleta de fotos/exames/link +
> galeria, passo 7 = gravação, passo 8 = enviar ao planejamento; os demais passos
> são só orientação. No topo da coluna ficam o **consentimento (LGPD)** e, na
> reavaliação, a **rodada atual + "Iniciar reavaliação"**. As peças foram extraídas
> em componentes reutilizáveis (`clinical-tools.tsx` + `clinical-upload.ts`), **sem
> alterar a área Clínico da ficha** (que segue usando a ClinicalSection). _Pendente:
> embutir a anamnese no passo 2 e o checklist de qualidade na reavaliação._

> **Cockpit do Coordenador — reformulação, Bloco B ✅ (v0.86.0→0.87.0, migração
> 0136):** **roteiro guiado** da avaliação/reavaliação. O cockpit detecta se o
> cliente está na **Fase 2 (Avaliação)** ou **Fase 6 (Reavaliação)** e mostra a
> **sequência de 8 passos** correspondente, em blocos **encolhe/expande**, com um
> botão **"Ir para as ferramentas"** que rola até a área de coleta. O roteiro é a
> **estrutura informativa** do fluxo — o coordenador **não preenche nada** nele
> (alguns passos, como o quebra-gelo, só orientam). Há uma **"Orientação da rede"**
> sobre a avaliação/reavaliação, **editável pelo Admin Master** (migração 0136,
> `clinical_guidance`), para o coordenador consultar rápido. Os próximos blocos
> (painel de status, gravação+roteiro, checklist de qualidade) penduram nesta
> espinha. _Adiados por dependência: situação financeira/inadimplência (aguarda
> módulo financeiro) e resumo automático por IA._

> **LOTE Avaliações & Planos — Entrega 4 (parte 4B) ✅ (v0.85.0, sem migração):**
> nova aba **"Desenvolvimento Clínico"** no prontuário, para o **dentista
> executor**: mostra o **plano aprovado** (referência da execução) + a **evolução
> clínica** (anotações do dentista), agora **separada** da aba Clínico (que passa
> a ser só a avaliação do Coordenador). Também: cockpit de avaliação com **rolagem
> independente** das colunas, editor de plano sem repetição de "Diagnóstico", e
> blocos do plano **recolhidos por padrão** na visualização (v0.84.1). _A pedido
> do dono, o refino visual de 4A+4B vem em seguida._

> **LOTE Avaliações & Planos — Entrega 4 (parte 4A) ✅ (v0.84.0, sem migração):**
> **Cockpit do Coordenador Clínico** — tela dedicada `/avaliacao/[cliente]` nos
> moldes do cockpit do Planner, em **2 colunas**: à esquerda o **espaço de
> avaliação** (consentimento, rodadas de avaliação com filtro, galeria de mídia,
> considerações, "Iniciar reavaliação", "Enviar ao Centro de Planejamento"); à
> direita os **planos** para **revisão/aprovação** (aprovar/reprovar por opção),
> em leitura. O Coordenador abre pelo **banner na aba Clínico** e pelo link
> **"Cockpit de avaliação"** no **cartão da Jornada** (Fases Conversão Clínica /
> Reavaliação). _Falta a parte 4B: aba "Desenvolvimento Clínico" do dentista
> executor (execução do plano aprovado)._

> **LOTE Avaliações & Planos — Entrega 3 ✅ (v0.83.0, migração 0135):**
> **avaliações/reavaliações versionadas** (rodadas). Antes, a coleta clínica
> (considerações + fotos/exames) se empilhava no cliente sem separar "quando".
> Agora cada avaliação é uma **rodada datada**: **Avaliação 1**, depois
> **Reavaliação 2**, **3**… Cada consideração e cada mídia entra na **rodada
> aberta**. Um botão **"Iniciar reavaliação"** (Coordenador) fecha a rodada atual
> — que fica **congelada e intacta** — e abre a próxima. Na aba **Clínico** há um
> cabeçalho "Rodada atual", **chips de filtro** por rodada (Todas · Aval. 1 ·
> Reaval. 2…) e uma **etiqueta** da rodada em cada consideração. **Backfill
> seguro:** tudo que já existe virou automaticamente a "Avaliação 1" — nada se
> perde. **Consentimento e anamnese continuam contínuos** (não repetem por
> rodada). _Adiado: agrupar a galeria de mídia por rodada (hoje é filtro) e a
> decisão "reavaliação × novo planejamento" ao fim da Fase 5._

> **LOTE Avaliações & Planos — Entrega 2 ✅ (v0.82.0, migração 0134):** o plano
> agora tem uma **linha do tempo única** (situação). Os 4 status internos
> (planejamento / aguardando aprovação / em revisão / aprovado pelo Coordenador)
> são os **primeiros passos** e um campo novo (`lifecycle`) **continua** depois de
> aprovado: **Aguardando apresentação → Apresentado → Aceito/Reprovado pelo cliente
> → Em tratamento → Concluído** (Cancelado/Suspenso ficam **reservados** — telas nas
> Fases 6/7). O `status` antigo **não muda** (segue guiando a fila e a trava 3→4).
> Cada plano mostra **etiqueta colorida** da situação (na ficha, no cockpit e nos
> chips de seleção); há **botões para avançar** a situação, liberados por papel
> (Planner → apresentação; Comercial → apresentado/aceito/reprovado; Dentista/
> Coordenador/Recepção/Gerente → em tratamento/concluído). Ao **enviar ao Comercial
> (3→4)**, os planos aprovados viram "Aguardando apresentação" **automaticamente**.
> Todo movimento fica registrado (`treatment_plan_status_events`) e o Planner é
> avisado quando o cliente aceita/reprova. _Adiado p/ Fase 5: refletir a nova
> situação também na tela `/planos` (hoje ela deriva da jornada)._

> **LOTE Avaliações & Planos — Entrega 1 ✅ (v0.81.0, sem migração):** fim do bug
> destrutivo + base de vários planos. (1) O prontuário/cockpit **listam TODOS os
> planos** do cliente (`loadClientPlans` + `PlanEditorSwitcher`); nenhum é
> escondido. (2) **Editar plano aprovado deixou de destruir**: saiu o "Reabrir"
> (que rebaixava pra rascunho); no lugar, **"Criar cópia para revisar"** gera um
> plano NOVO copiando o aprovado, que continua intacto. (3) **"Novo plano"** cria
> um plano adicional em branco. (4) `createTreatmentPlan(clientId, copyFromId?)`
> sempre cria novo (com duplicação opcional de opções/itens/etapas). O editor
> **remonta por `key`** ao trocar de plano (sem arrastar texto/auto-save entre
> planos). Próximas fases: status ricos, cockpit do coordenador, avaliações
> versionadas, cancelar/suspender, histórico e KPI.

> **Prontuário — aba Cadastro ✅ (v0.80.10, sem migração):** **Dados do cliente**
> reorganizados em seções (Identificação / Contato / Endereço / Observações) com
> ícone dourado + rótulo pequeno e valor em destaque; **ordem dos blocos** com os
> Dados do cliente **primeiro** e os complementos abaixo (Compartilhamento,
> Empresarial, Responsáveis, Dependentes); **Responsáveis** com avatar de iniciais
> e linha mais limpa; cabeçalhos com ícone. Só visual. (1ª aba da rodada do
> prontuário — vamos aba a aba.)

> **Chat Hub — painel de bloqueados ✅ (v0.80.9, sem migração):** o Admin tem um
> botão **"Bloqueados (N)"** no topo da coluna que abre um diálogo com **todos os
> usuários bloqueados** (nome + data) e **Desbloquear** por linha (action
> `listBlockedChatDetails`).

> **Chat Hub — coluna + grupo/individual ✅ (v0.80.8, sem migração):** a **coluna
> de conversas** ganhou fundo `bg-muted` (nítido, não confunde mais com o fundo da
> tela) e a área de leitura ficou `bg-card` (contraste claro). Na lista, **grupo ×
> individual** ficou evidente: equipe = **avatar navy sólido** + **faixa lateral +
> leve tinta azul** na linha + selo "EQUIPE"; individual = **iniciais em círculo
> branco com borda**.

> **Chat Hub — ajustes ✅ (v0.80.7, migração 0133):** (1) **reação única** por
> usuário/mensagem (clicar em outro emoji troca, não soma). (2) **citação clicável**
> — clicar na mensagem citada rola até a original e a destaca. (3) **Bloqueio no
> chat** (migração 0133 `chat_blocked_users`): só o **Admin Master** bloqueia/
> desbloqueia (no popup de membros); o bloqueado **perde o acesso à tela de Chat**.
> (4) **popup de membros** com botão **"Conversar"** por membro (abre conversa
> direta). (5) **coluna de conversas** com fundo distinto da área de leitura. (6)
> **conversa de equipe** com cor/selo "EQUIPE" (lista, cabeçalho e aviso acima do
> campo "vai para TODA a equipe") — reduz risco de mandar no grupo por engano.

> **Refino visual — Chat Hub ✅ (v0.80.6, sem migração):** cabeçalho com ícone de
> balão; **lista de conversas** repaginada estilo WhatsApp — **avatar em círculo**
> (equipe = ícone de grupo; direta = iniciais), **hora da última mensagem** à
> direita (fuso de São Paulo), prévia + selos de não lidas/importante numa 2ª
> linha; **estado vazio** com ícone e texto amigável. Só camada visual — tempo
> real, envio, anexos, reações e recibos intocados.

> **Refino visual — Notificações ✅ (v0.80.5, sem migração):** cabeçalho com
> **sino** + selo de **não lidas**; chips de categoria com **bolinha de cor** (as
> sem itens ficam escondidas) + chip **"Não lidas"** (filtra o que falta ler, via
> `?naolidas=1`); lista com **ícone da categoria em círculo colorido**, não lidos
> com **bolinha dourada**, e **agrupada por data** (Hoje / Ontem / Esta semana /
> Mais antigas) com hora no fuso de São Paulo (determinístico, sem divergência de
> hidratação). Novo mapa `NOTIFICATION_CATEGORY_DOT` em `src/lib/notifications.ts`.

> **Editor — nova opção por botão + carência ✅ (v0.80.4, sem migração):** o
> formulário de **nova opção de tratamento** virou um **botão "Adicionar opção"**
> (abre só ao clicar). O selo **★ Risarte Empresarial** passou a aparecer na
> **identificação do cliente** (cabeçalho do cockpit). Para o Planner: cada
> procedimento com benefício **em carência** (ou bloqueado) mostra um aviso âmbar
> ("Em carência até DD/MM") e a opção recolhida mostra **"N em carência"**.

> **Editor — opções recolhíveis + Resumo navegável ✅ (v0.80.3, sem migração):**
> cada **opção de tratamento recolhe/expande** (seta no cabeçalho; principal abre,
> alternativas recolhem por padrão). Recolhida, mostra um **resumo**: "Plano
> principal" (se for), **prioridade média**, nº de **procedimentos**, **etapas**,
> **sessões**, **tempo de cadeira**, **valor total** e **economia** (Risarte
> Empresarial). O **Resumo do tratamento** virou **navegável entre todos os planos**
> (setas ‹ ›) e ganhou **nº de procedimentos** + **prioridade média** por plano.

> **Editor — cartões de procedimento + etapas ✅ (v0.80.2, sem migração):** cada
> procedimento virou um **cartão nítido** (borda + fundo) com **faixa lateral
> colorida pela prioridade** (vermelho/âmbar/verde) e layout em linhas (nome+valor /
> prioridade / etapa+profissional). A **criação de etapas** virou uma seção
> **recolhível própria** ("Etapas do tratamento (opcional)"), separada do orçamento;
> os cabeçalhos de etapa nos grupos ficaram em **maiúsculas com ícone dourado**.

> **Cockpit + Editor — reformulação ✅ (v0.80.1, sem nova migração):** (1) **Editor
> de plano vira a área principal** em largura total; Resumo, Atendimentos,
> Evidências, Anamnese e Considerações viram uma **barra de botões que abrem
> pop-up** (`PopupCard`). Anamnese marca alerta no botão. (2) **Diagnóstico e
> objetivos** ficam num bloco **recolher/expandir**. (3) **Adicionar procedimento**
> some atrás de um botão **"+ Procedimento"**. (4) **Confirmação antes de excluir**
> opção/procedimento/etapa (`ConfirmDialog`). (5) **Selo Empresarial** virou linha
> discreta. (6) **GUT**: procedimentos **reordenam por prioridade** (maior no topo);
> cada opção mostra a **prioridade média** (`GutAverageBadge` — soma÷qtd →
> Alta/Média/Baixa + média); o selo aparece também em **Atendimentos e sequência**.
> (7) **Arquivos** (foto/raio-x/PDF/vídeo) **ampliam em tela cheia** (lightbox
> estendido + botão "Ampliar"). Prioridades são só para a equipe (nunca ao cliente).

> **Editor de Plano — GUT + auto-save + hierarquia ✅ (v0.80.0, migração 0132):**
> (A) **Hierarquia visual**: cada seção (Diagnóstico, Objetivos, Considerações,
> Opções) com título de ícone dourado; em leitura o texto do Planner vai num
> **painel próprio** (rótulo em cima), separando "campo" de "conteúdo escrito".
> (B) **Auto-salvamento**: Diagnóstico, Objetivos e Considerações **salvam sozinhos**
> (~1s após parar de digitar) com aviso "Salvando…/Salvo ✓"; sumiram os botões de
> salvar. (C) **Prioridade GUT por procedimento** (migração 0132: colunas
> `gut_gravity/urgency/tendency` em `treatment_plan_option_items`, 1..5, opcionais):
> o Planner define G/U/T por item; o sistema calcula **G×U×T** e mostra um **selo
> Alta/Média/Baixa + número** (cortes Alta≥45, Média 18–44, Baixa 1–17 em
> `src/lib/gut.ts`); selo aparece no editor, no resumo do Coordenador e no Resumo do
> tratamento. Ajuda o Comercial a priorizar numa negociação. (D) **Selo Risarte
> Empresarial no cockpit** (antes só na ficha): mostra o selo do programa + economia
> por opção também para o Planner. Apresentação do Comercial recebe o GUT numa
> rodada futura.

> **Cockpit — blocos recolher/expandir ✅ (v0.79.3, sem migração):** para a tela
> não ficar tão longa, cada bloco vira **recolhível** (clique no cabeçalho: seta
> gira, corpo some). Componente reutilizável `CollapsibleBlock`
> (`src/components/collapsible-block.tsx`). Aplicado em **Resumo do tratamento**,
> **Atendimentos**, **Evidências**, **Anamnese** e **Considerações**. Defaults que
> encurtam a tela: Evidências e Considerações **começam recolhidas** (com contador
> ao lado do título); a **Anamnese abre sozinha só quando há alerta de risco**
> (mostra o nº de alertas); Resumo/Atendimentos/Informações do Coordenador abrem
> normalmente. O **Editor do plano** fica sempre visível (é o trabalho principal).

> **Refino visual — Cockpit de Planejamento ✅ (v0.79.2, sem migração):**
> cabeçalho virou **cartão de identidade** (avatar com iniciais + faixa fina na
> **cor da fase** no topo + código/unidade/Fase/Situação/Pilar em uma linha e ações
> à direita), o alerta de **apresentação marcada** virou cartão de urgência (ícone
> em bolha + data por extenso + cronômetro), o **Resumo do tratamento** trocou as
> tags cinzas por **mini-cards com ícone** (sessões / cadeira / etapas), e as seções
> **Evidências / Anamnese / Considerações** ganharam ícone dourado no título; os
> **alertas da anamnese** ficaram com ícone de atenção. Só camada visual.

> **Cor da fase em todo o sistema ✅ (v0.79.1, sem migração):** componente
> reutilizável **`PhaseBadge`** + helper `phaseTintStyle` (`src/components/
> phase-badge.tsx`) que mostram a fase na **cor oficial suavizada** (fundo levinho
> + texto escurecido da própria cor — menos vivo). Aplicado onde a fase aparece:
> **Ficha** (pílula do cabeçalho + seção Jornada), **Agenda** (card + popup de
> informações), **Retornos**, **Prontuários** (lista), **Planejamento** (cockpit),
> **Planos**, e **Relatórios** (selos numerados + mapa de calor por cor da fase).
> O **kanban** ficou como estava (pedido do dono).

> **Refino visual — Jornada/Kanban ✅ (v0.79.0, sem migração):** cada coluna
> (fase) ganhou o **acento de cor oficial da fase** (definido pelo dono): faixa no
> topo + número tingido na cor. Cores em `PHASE_COLORS` (`src/lib/journey.ts`,
> reutilizável): Aquisição #ff5050, Conversão Clínica #ff914d, Centro de
> Planejamento #ffde59, Conversão Comercial #74cc00, Início de Tratamento #00bf63,
> Reavaliação #0cc0df, Acompanhamento #e2a9f1. O **contador da coluna** fica
> **vermelho com N ⚠** quando há SLA estourado. Filtros (unidade/pilar/status) num
> **bloco compacto**. Cards mantidos.

> **Relatórios — ajustes do feedback ✅ (v0.78.1, sem migração):** (1)
> **Agendamentos** menos "tudo igual": situação vira **barra segmentada** colorida
> (total grande + faixa proporcional por situação + legenda) e tipo/profissional/
> unidade em 3 colunas de barras. (2) **Rede por fase**: virou **mapa de calor**
> (intensidade da célula pela quantidade, via `color-mix` sobre `--primary`) +
> coluna **Total** por unidade + grande total. (3) **Produtividade**: números bem
> **maiores** (text-3xl, ícone ao lado) — corrige "dado pequeno em card grande".

> **Refino visual — Relatórios ✅ (v0.78.0, sem migração):** (1) filtros num
> **bloco compacto** e página em `max-w-6xl`. (2) **Agendamentos**: "por situação"
> com **pontinhos de cor** (paleta da Agenda) e "por tipo/profissional/unidade"
> com **barra de proporção** (`BarRow`) + número. (3) **Rede por fase**: cabeçalho
> com **selo numerado** da fase, zebra, célula 0 esmaecida e **linha Total
> destacada**. (4) **Produtividade**: os 5 números viram **cartões com ícone e cor**
> (aprovados=verde, devolvidos=âmbar, tempo médio=navy; `METRIC_TONE`). Só visual.

> **Atendimento — seletor de unidade + indicadores consolidados (H4.16) ✅
> (v0.77.0, sem migração):** (#4) **Admin** (e quem acessa >1 unidade) escolhe a
> unidade **na própria tela** (seletor `?unidade` no cabeçalho e na tela de
> "selecione uma unidade"), sem depender do menu lateral. (#5) opção **"Todas as
> unidades"** → mostra os **indicadores consolidados** de todas as unidades (o
> painel/sala de espera continua por unidade, com aviso para escolher uma).
> Helper `computeAttendanceMetrics(clinicIds[], scopeProvider, período)` reaproveitado
> para 1 unidade ou o consolidado. Quem tem só 1 unidade (recepção/gerente) segue
> exatamente igual (sem seletor).

> **Indicadores — filtro de profissional + rótulo de escopo (feedback) ✅
> (v0.76.3, sem migração):** (1) o filtro **por profissional** do cabeçalho agora
> também **filtra os indicadores** (antes só filtrava o painel): comparecimento,
> conclusão, tempos, produtividade e as ocorrências/trocas passam a respeitar o
> profissional escolhido (`scopeProviderId`). (2) o popup mostra o **escopo**: "Todos
> os profissionais da unidade" / "Profissional: Fulano" / "Somente os seus
> atendimentos" (dentista). Confirmado: dentista "puro" vê só os **seus**
> atendimentos (por `provider_user_id`); gestão vê todos.

> **Indicadores — visual do popup (feedback) ✅ (v0.76.2, sem migração):** cards
> eram muito parecidos e sobrava um sozinho. Reorganizado em **3 seções**: (1)
> **métricas principais** — Comparecimento (verde) e Taxa de conclusão (navy) com
> **barra de progresso** na cor; (2) **indicadores rápidos** — Espera média /
> Atendimento médio / Produtividade em 3 colunas com ícone; (3) **Ocorrências no
> período** num bloco 2×2 (Faltas/Cancelamentos/Desistências/Trocas) — preenche
> sem card órfão. Diálogo um pouco mais largo (`sm:max-w-xl`). `RateCard` +
> `MiniStat` no lugar do `StatCard`.

> **Indicadores — tirar repetição + 2 métricas (feedback) ✅ (v0.76.1, sem
> migração):** o card "Comparecimento" (% de concluídos) e "Concluídos" (nº)
> diziam o mesmo. Agora: **Comparecimento** = quem **apareceu** (check-in) ÷
> agendados, e **Taxa de conclusão** = **concluídos** ÷ agendados — a diferença
> mostra quem veio mas não concluiu. Adicionado **Tempo médio de atendimento**
> (do "chamar" ao "concluir"), fazendo par com o tempo médio de espera. Removido
> o card "Concluídos" repetido.

> **Atendimento — Indicadores (H4.15) ✅ (v0.76.0, sem migração):** botão
> **"Indicadores"** no cabeçalho abre um popup com os números do **período** (dia/
> semana/mês). **Permissão**: dentista vê só os **seus** atendimentos; Recepção/
> Coordenador/Gerente/Admin veem **todos** (aviso de escopo no popup). Cartões:
> **Comparecimento** (concluídos ÷ agendados), **Produtividade** (sessões
> finalizadas — `treatment_sessions` done no período), **Tempo médio de espera**
> (`called_at − checked_in_at`), **Concluídos/agendados**, e **Faltas /
> Cancelamentos / Desistiu de esperar / Troca de profissional** com **lista de
> clientes ao clicar** (troca mostra de→para, da tabela `appointment_provider_swaps`).
> Componente `attendance-indicators.tsx`; cálculo no `page.tsx`.

> **Atendimento — correções do teste (feedback) ✅ (v0.75.1, sem migração):**
> (1) **card na vertical**: dados em cima, botões numa faixa embaixo (o botão não
> fica mais em cima do texto; texto deixa de ficar amontoado nas colunas estreitas).
> (2) **cada coluna rola sozinha** (`max-h` + `overflow-y-auto` no conteúdo), não
> rola a tela toda. (3) **alerta** dos pendentes bem mais curto. (4) **bug do
> concluir**: ao concluir um atendimento de **dia anterior** (pendente), o card
> sumia — o filtro dos pendentes só pegava `scheduled/confirmed`; agora também
> puxa os **concluídos hoje** (`done_at` de hoje), então ficam na coluna
> Concluídos. O aviso "X pendências" conta só as ainda em aberto.
> **Adiado (recurso novo, a planejar):** botão **Indicadores** (popup com taxa de
> comparecimento, produtividade, tempo médio de espera, faltas/cancelamentos/
> desistências/trocas com lista ao clicar; dentista vê só os seus, recepção/
> coordenador/gerente veem todos).

> **Refino visual — Atendimento (sala de espera) ✅ (v0.75.0, sem migração):**
> (1) as 4 etapas viraram um **quadro de fluxo em 4 colunas** (chegar → espera →
> atendimento → concluídos), lendo da esquerda pra direita (`lg:grid-cols-4`,
> empilha em telas menores). (2) cada coluna com a **cor da etapa**: azul (chegar),
> âmbar (espera), violeta (atendimento), verde (concluídos) — acento no topo do
> cartão, ícone e contador coloridos (`ColumnCard` + config `STAGE`). (3) cartões
> dos clientes ganham **acento lateral** na cor da etapa (pendentes seguem em
> vermelho). (4) filtros num **bloco compacto** e página em `max-w-6xl`.

> **Fix — "pulo" da tela ao trocar de aba (de verdade) ✅ (v0.74.3, sem migração):**
> o `scrollbar-gutter: stable` estava no `html`, mas quem rola é o **`<main>`**
> (o `overflow-x-auto` do main força `overflow-y: auto`, então o main é o
> container de rolagem). Movido o `scrollbar-gutter: stable` para o `<main>` no
> layout — a barra vertical passa a ter espaço reservado sempre e o conteúdo não
> desloca ao trocar de aba (altura diferente entre abas fazia a barra aparecer/
> sumir e empurrar o cartão centralizado). Vale para todas as telas.

> **Ficha + largura geral (feedback do dono) ✅ (v0.74.2, sem migração):**
> (1) **pílulas diferenciadas**: Fase (navy) e **Pilar da metodologia** (dourado,
> NOVO) em destaque; unidade/nascimento/idade neutras mas com **ícone colorido**
> (evita ficarem "todas iguais"). (2) **"pulo" da tela ao trocar de aba/tela**
> resolvido com `scrollbar-gutter: stable` no `html` (reserva sempre o espaço da
> barra). (3) **largura padronizada**: telas de conteúdo/lista que estavam
> estreitas (3xl/4xl) foram para **`max-w-6xl`** (a dimensão da ficha) — admin/
> documentos, admin/sla, agenda/planejamento-anual, agenda/retornos, atendimento,
> meu-dia, minha-agenda, notificacoes. **Formulários focados** (2xl: cadastro,
> usuário, perfil, config da agenda, especialidades) e telas já largas (5xl+)
> ficam como estão; arquivos do **Empresarial** não foram tocados (projeto à parte).

> **Ficha — ajustes do cabeçalho (feedback do dono) ✅ (v0.74.1, sem migração):**
> (1) **barra de rolagem das abas escondida** (continua rolável). (2) ficha **bem
> mais larga** (`max-w-6xl`). (3) **cabeçalho reequilibrado**: identidade + selos
> à esquerda, **ações no topo-direito**, e as **pílulas numa faixa própria** de
> largura total (antes tudo empilhava de um lado). (4) pílulas de **nascimento**
> (`Nasc. dd/mm/aaaa`) e **idade** (`64 anos`, idade detalhada no title). (5)
> **tempo de cliente** entre parênteses na data (ex.: "Cliente desde 10/07/2026
> (há 6 dias)"). Helpers `shortAge` + `clientDuration`.

> **Refino visual — Ficha do cliente/prontuário ✅ (v0.74.0, sem migração):**
> (1) **Cabeçalho vira cartão de identidade**: avatar com iniciais (navy + inicial
> dourada; anel dourado no aniversário), nome + **código** em chip dourado, e
> **unidade / idade / fase da jornada** como **pílulas com ícone** (antes eram
> linhas soltas); selos e botões agrupados (Novo agendamento em destaque);
> **símbolo Risarte** como marca d'água discreta. (2) **Abas com acento dourado**:
> aba ativa com sublinhado dourado + ícone por aba (`prontuario-tabs.tsx`), em vez
> do bloco navy cheio. (3) Ficha **um pouco mais larga** (`max-w-3xl`). Helpers
> `initialsOf` + `PHASE_LABELS` no cabeçalho.

> **Agenda — arrastar: aviso de fim fora do horário ✅ (v0.73.1, sem migração):**
> ao arrastar para um horário que **começa dentro do expediente mas termina no
> almoço ou após o fechamento**, o diálogo de confirmação agora mostra um **aviso
> âmbar** (ex.: "termina após o fechamento (18:00)") — antes o `warn` do servidor
> era descartado no arrastar. Confirmar continua liberado (é aviso, não bloqueio);
> após gravar, o mesmo aviso vai num toast e o profissional é notificado (igual ao
> formulário). Helper `overrunWarning` em `agenda-drag.tsx`.

> **Agenda — arrastar o card p/ reagendar (H4.14) ✅ (v0.73.0, sem migração):**
> arrastar-para-remarcar **suave** (baseado em ponteiro: mouse E toque) nas grades
> **Semana por hora** (arrasta p/ outro dia/horário — antes não tinha) e **Dia por
> sala** (substitui o drag nativo, antes duro e sem confirmação). Um clique curto
> continua abrindo a ficha/informações (só vira arrasto após mover ~5px); o card
> segue o cursor com uma **prévia** e o alvo (dia/sala + horário, encaixe de 15 min)
> aparece com uma linha. Ao soltar, **confirmação rápida** (decisão do dono): mostra
> "de → para" e só grava no **Confirmar** — reusa `updateAppointment`, que valida
> fora do horário / dia fechado / cadeira lotada / conflito e recusa com o motivo.
> Módulo novo `agenda-drag.tsx` (`useCardDrag` + `DragPreview` +
> `RescheduleConfirmDialog`). Só card **futuro** arrasta.

> **Agenda — refino visual Bloco 3 ✅ (v0.72.1, sem migração):** (1) **feriado na
> régua de dias** (DayStrip) agora marca "Feriado" com ícone (antes só mudava de
> cor quando a unidade atendia). (2) ícone do feriado: emoji 🎌 trocado por **ícone
> Flag** (semana + dia). (3) filtros **Salas + Profissional** juntos num **bloco
> compacto** (menos espaço). ~~Adiado: arrastar o card p/ reagendar~~ → **feito na
> v0.73.0** (ver nota do H4.14 acima).

> **Agenda — refino visual Bloco 2 ✅ (v0.72.0, sem migração):** (1) **filtro por
> profissional** (`ProviderFilter`, `?profissional=userId`; filtra por profissional
> responsável; opções = staff com papel clínico/consultor/dentista). (2) botões
> secundários agrupados no menu **"Mais ações"** (`AgendaActionsMenu`: Configurar
> agenda / Planejamento anual / Retornos), deixando **Novo agendamento** em destaque
> e Fechar agenda à parte. (3) **nome do feriado** mais visível na semana (chip
> vermelho no cabeçalho do dia, sem truncar).

> **Agenda — refino visual Bloco 1 ✅ (v0.71.0, sem migração):** (1) **atendimento
> conjunto** agora mostra os **nomes** dos profissionais no bloco (era só "Conjunto
> +N"); `JointBadge` compartilhado. (2) **Situações com cor** no popup do
> agendamento (botões + selo da situação atual: azul/verde/cinza/vermelho/laranja).
> (3) **Barras de rolagem** ainda mais discretas (8px, mais transparentes). (4)
> **Cabeçalho da Agenda** redesenhado: cada info numa "pílula" com ícone (unidade ·
> período · **Semana X/total** · nº salas). **Bloco 2 pendente:** nome do feriado na
> linha do tempo (aguardando print do ponto exato), **filtro por profissional**, e
> agrupar/diferenciar os botões (dropdown "Mais ações").

> **Barras de rolagem refinadas ✅ (v0.70.1, sem migração):** em `globals.css`,
> scrollbars finas, arredondadas e discretas em **todas as telas** (Firefox via
> `scrollbar-width/color`; Chromium/Safari via `::-webkit-scrollbar`), com a cor
> derivada de `--muted-foreground`. **Agenda (cores dos blocos, legibilidade,
> cabeçalho):** pendente — feito com o dono olhando ao vivo (grade densa que não
> renderiza na prévia).

> **Sidebar minimizar/expandir ✅ (v0.70.0, sem migração):** botão de alternar no
> topo da sidebar; minimizada = só ícones (`w-16`), rótulos escondidos com tooltip
> (`title`), badges viram pontinho, trocador de clínica/versão ocultos, avatar/Sair
> compactos. Estado salvo em **cookie** (`risarte_sidebar_collapsed`), lido no layout
> (server) para não "piscar". `ChatNavItem`/`NotificationNavItem` ganharam prop
> `collapsed`.

> **Correção ativo/inativo + refino visual da Jornada ✅ (v0.69.0 · migração 0131):**
> **Bug:** o status ativo/inativo (regra da 0020) só era recalculado pelo cron diário
> (3h) — que pode não estar ligado; mover fase/agendar não atualizava na hora.
> **Fix (0131):** `recompute_client_activity_one(client)` + **gatilhos** — recalcula o
> cliente ao **mudar de fase** (trigger em `clients` OF journey_phase/phase_entered_at)
> e ao **criar/alterar/remover atendimento** (trigger em `appointments`); recálculo
> geral uma vez ao aplicar. **Visual da Jornada:** nº da fase na coluna; cartões com
> cantos suaves + hover + fundo vermelho suave no SLA estourado; **sub-status da
> Fase 5** em badge colorida (âmbar = aguardando iniciar, verde = em tratamento);
> **inativo** com borda tracejada + fundo acinzentado; **quadro com altura fixa** e
> colunas que rolam por dentro (barra horizontal sempre visível). Migração a rodar: **0131**.

> **Ajuste (v0.68.1):** a logomarca completa (texto grande branco) ficou "escrita
> demais"; login e sidebar voltaram ao formato **compacto** — **símbolo em dourado**
> (`RisarteMark` com `text-gold`) + "Risarte Odontologia" ao lado. `RisarteWordmark`
> segue disponível para uso futuro.

> **Rodada de refinamento visual (em andamento, guiada pelo dono):** (5) **Menu
> lateral + Logomarca Risarte** ✅ (v0.68.0) — a **logomarca/símbolo reais** da
> Risarte entraram (arquivos brancos em `public/`: `risarte-logo-branca.png` e
> `risarte-simbolo-branco.png`). Componente `RisarteWordmark`/`RisarteMark` usa a
> arte como **máscara** e pinta na cor atual (`bg-current` ← `text-*`), então a mesma
> arte vira branca (fundo navy), navy ou dourada (fundo claro) sem novo arquivo.
> Aplicado: **login** (logomarca branca no painel; navy no cabeçalho do celular),
> **sidebar** (logomarca branca no topo) e **hero da página inicial** (símbolo como
> marca d'água). Sidebar também ganhou **barra dourada** no item ativo + **avatar**
> do usuário no rodapé. Ver [[risarte-logo-usage]].
> (3) **Página
> inicial** ✅ (v0.67.0) — cabeçalho de boas-vindas (faixa navy + dourado): saudação
> pela hora (fuso SP), data por extenso, monograma do usuário, unidade ativa e selo
> Admin Master; cartões com ícones. Login: rodapé passou de "Sistema Risarte" para
> **"riSZon"**.
> (1) **Login**
> ✅ (v0.66.0) — painel de marca navy + dourado à esquerda (monograma R + tagline),
> cartão de acesso à direita, rodapé com versão; no celular vira coluna única.
> (2) **Base — fonte Geist** ✅ (v0.66.1) — corrigido o mapeamento em `globals.css`
> (`--font-sans`/`--font-heading` apontavam para si mesmos → app usava a fonte padrão
> do navegador); agora usa a **Geist** em todas as telas. Próximas telas a combinar
> com o dono.

> **H4.13 — Excluir especialidade ✅ (v0.65.1 · migração 0130):** na tela de
> Especialidades, além de editar/desativar, agora dá para **excluir**. Ao excluir,
> escolhe-se **mover os procedimentos/Risartanos para outra especialidade** OU
> deixá-los **sem especialidade** (RPC `delete_specialty` cascateia com segurança;
> dedup no array do staff). Migração a rodar: **0130**.

> **H4.13 — Bloco 2: Comissionamento em massa + regra ✅ (v0.65.0, sem migração) —
> H4.13 COMPLETO.** Novo painel **"Comissão em massa"** nos Procedimentos (Admin/
> Planner, modo rede): define **% e/ou R$ fixo** por **Todos / Especialidade / Pilar /
> Selecionados** (campo em branco não altera). Cada mudança fica no histórico do
> procedimento (`setCommissionBulk`). **Regra documentada na tela**: a comissão só é
> contabilizada com o procedimento **finalizado**; o **pagamento** é do **módulo
> financeiro (Fase 2)** — aqui é só o cadastro da regra.

> **H4.13 — Bloco 1: Especialidades gerenciáveis ✅ (v0.64.0 · migração 0129):**
> a especialidade deixou de ser texto livre e virou uma **lista padrão gerenciável**
> (tabela `specialties`, nível da rede, já populada + backfill do que existia). Tela
> nova **"Especialidades"** (a partir de *Procedimentos*, `/procedimentos/especialidades`,
> Admin Master + Dentista Planner): **adicionar · renomear · ativar/desativar ·
> reordenar**. **Renomear cascateia** (RPC `rename_specialty`) para os procedimentos
> e Risartanos que usavam o nome antigo. No **procedimento** a especialidade virou
> **lista suspensa** (mantém valor antigo se houver); no **Risartano** as opções vêm
> da lista ativa; **filtros** usam a lista. **Falta o Bloco 2** (comissionamento em
> massa + regra "comissão só com procedimento finalizado"). Migração a rodar: **0129**.

> **H4.11 — Ajustes do Modo apresentação ✅ (v0.63.1, sem migração):** (1) **tela
> cheia de verdade** (Fullscreen do navegador; sai no Esc/botão, e sair da tela
> cheia fecha o modo); (2) **não corta mais** — cada bloco rola dentro do slide
> (altura fixa + rolagem interna) e **cada foto vira um slide** só dela (imagem
> grande, sem cortar); (3) **seletor de fotos antes de apresentar** (todas/algumas,
> com atalhos "Todas"/"Nenhuma"). `buildSlides("scroll"|"present")` +
> `PhotoPicker` reaproveitado (Gamma e apresentação).

> **H4.11 Apresentação 2.0 — Bloco 2: layout 2.0 + Modo apresentação ✅ (v0.63.0,
> sem migração) — H4.11 COMPLETO.** A apresentação (`/apresentacao/[clientId]`) virou
> um **deck de verdade**: **capa 2.0** (marca Risarte + faixa dourada, nome grande,
> código · unidade · data, pilar em selo); cada bloco vira **slide com moldura**
> (título com acento dourado + **rodapé** com marca, paciente e numeração — também
> no PDF); **proposta com o total num cartão** navy em destaque; **fotos com
> legenda** em grade responsiva (lightbox mantido). **PDF** agora sai **um slide por
> página** + numeração. **Modo apresentação** (botão **"Apresentar"**): tela cheia,
> **um slide por vez**, navega pelas **setas do teclado** (→/espaço avança, ← volta,
> **Esc** sai) e por botões, com contador. Tudo em `presentation-view.tsx`
> (`CoverSlide`/`SlideShell` + array `slides`); **sem migração e sem mexer no Gamma**.

> **H4.11 Apresentação 2.0 — Bloco 1: Fotos no Gamma ✅ (v0.62.0, sem migração):**
> as **fotos/exames do paciente agora vão automáticas pro deck do Gamma**. Antes o
> app enviava `imageOptions: noImages`, que **apagava** as imagens embutidas —
> confirmado em teste real na API do Gamma. Agora, quando há fotos, usa
> `webAllImages` + instrução "usar só as imagens fornecidas": o Gamma **preserva só
> as nossas fotos** (sem imagem genérica) e **copia cada uma pro CDN dele** no
> momento da geração — por isso o link assinado (1h) basta e nada de paciente fica
> exposto depois (LGPD ok). Card **"Imagens e exames"** embutido em `buildInputText`.
> Na tela, ao clicar **"Gerar no Gamma"** aparece um **seletor de fotos** (todas
> marcadas por padrão; dá pra desmarcar) e depois **"Gerar deck (N fotos)"**.
> `generateGammaDeck(clientId, photoIds?)`. **Falta o Bloco 2** (layout 2.0 mais
> rico/responsivo da tela + PDF). Requer a `GAMMA_API_KEY` na Vercel pra usar o botão.

> **H4.9 Chat Hub — Lote 3 ✅ (v0.61.0 · migração 0128) — H4.9 COMPLETO.**
> **Insistência até visualizar:** quem envia pode marcar a mensagem como
> **importante** (botão ⚠️ no compositor → a bolha ganha o selo "Importante").
> Enquanto o destinatário não abrir a conversa: (1) **faixa fixa** no topo do
> Chat ("Você tem N importantes não lidas — Ver" pula pra conversa) + **marcador
> âmbar** no canal na lista; (2) **reaviso insistente** em qualquer tela — som
> duplo + pop-up **a cada 60s** (fora do /chat, onde a faixa avisa). Para na hora
> que ele abre a conversa (marca como lida). Coluna `chat_messages.important` +
> RPCs `chat_important_unread()` / `chat_important_unread_total()`. Migração a
> rodar: **0128**. **H4.9 fechado (Lote 1 + R1–R4 + Lote 2 + Lote 3; 0120–0128).**

> **H4.9 Chat Hub — Lote 2 ✅ (v0.60.0 · migração 0127):** **anexos** no chat —
> **arquivo** (clipe → escolhe o arquivo) e **gravar áudio** (microfone). Bucket
> privado `chat-media` (caminho `<channel_id>/<uuid>-nome`, link assinado 1h,
> policies por acesso ao canal); coluna de anexo em `chat_messages` (path/name/
> type/kind); `body` deixou de ser obrigatório (mensagem só com anexo). Render por
> tipo: **imagem** (miniatura clicável), **áudio** (player) e **arquivo** (link com
> baixar). `sendAttachment` + `getMessages` assina os links. Máx. 25 MB. **Falta o
> Lote 3** (insistência até visualizar) — e o H4.9 fecha. Migração a rodar: **0127**.

> **H4.9 Chat Hub — R4b ✅ (v0.59.0 · migração 0126) — H4.9 COMPLETO até o Lote 1.**
> **Configurar quem conversa com quem** (unidade ↔ franqueadora) por função:
> tabela `chat_contact_rules` (par franqueadora×unidade, ausência = permitido);
> tela do Admin **`/admin/chat`** (matriz de funções, salva automático). A trava
> entra em `ensure_direct_chat_channel` (via `chat_can_dm`) e o seletor "Nova"
> respeita a config (`chat_contacts` — inclui contatos cross-nível permitidos;
> mesma unidade sempre; Admin fala com todos). **H4.9 restante:** **Lote 2**
> (áudio/arquivos) e **Lote 3** (insistência até visualizar). Migração a rodar:
> **0126** (todas do Chat Hub: 0120–0126).

> **H4.9 Chat Hub — R4a ✅ (v0.58.0, sem migração nova):** **Admin/franqueadora →
> unidade específica.** No painel "Nova", quem tem escopo de rede vê a seção
> **"Enviar para uma unidade"** (Admin = todas as unidades; franqueadora = as do
> seu escopo — `listReachableUnits`). Por unidade: **"Chat da equipe"** (abre o
> canal da equipe — `openUnitChannel`) ou **"Individual"** (a mesma mensagem vai
> como conversa direta para **cada membro** — `broadcastToUnitMembers`, via
> `chat_channel_people` + `ensure_direct_chat_channel`). **Falta o R4b:** configurar
> **quem conversa com quem** entre unidade ↔ franqueadora (por função). Depois:
> **Lote 2** (áudio/arquivos) e **Lote 3** (insistência até visualizar).

> **H4.9 Chat Hub — R3 ✅ (v0.57.0 · migração 0125):** **reagir** a uma mensagem
> (emoji — `chat_reactions`, chips com contagem, tempo real) e **responder** uma
> mensagem específica (`chat_messages.reply_to` — citação com autor + trecho acima
> da resposta). Ações no hover de cada balão (reagir/responder); prévia de
> "respondendo" no compositor. `getMessages` agora traz reações + citação + nomes
> por RPC. **Correções pós-R2 (0124 + código):** RLS de `chat_reads` liberada p/
> ler a marca do outro (recibo **Lida** azul funciona) + realtime; `touch_presence`
> passou a disparar (`.then`) → "visto por último" funciona; unread conta a MINHA
> marca (fim do "2" fantasma). **Faltam:** R4 (Admin → unidade específica + config
> de contato unidade↔franqueadora), depois **Lote 2** (áudio/arquivos) e **Lote 3**
> (insistência até visualizar). Migrações a rodar: **0121–0125**.

> **H4.9 Chat Hub — Correções R2 ✅ (v0.56.0 · migração 0123):** (1) **recibos**
> agora comparam **por data** (timestamp banco `+00:00` × JS `Z` quebrava a
> comparação por texto) → **Lida** fica azul e **Entregue** não volta pra Enviada;
> (2) **nomes**: mensagens de quem é da franqueadora (Admin/Planner) apareciam
> como "colega"/sem nome porque a RLS de `profiles` barra → agora via RPC
> `chat_channel_people`/`chat_display_names` (SECURITY DEFINER, só p/ membros do
> canal); (3) **presença 3 estados**: online (verde) / **ausente** (âmbar, após 5
> min parado) / offline (**"visto por último"**, `getLastSeen` atualiza a cada 12s);
> (4) **carregamento mais rápido** (consultas por canal em paralelo); (5) dot de
> presença **na lista de contatos**; (6) **"Ver membros"** da equipe; (7) **busca**
> de pessoa/unidade e **filtro** de conversas; (8) **contagem online/ausente/offline
> para o Admin**. **Faltam:** R3 (reagir + responder mensagem), R4 (Admin → unidade
> específica + config de contato unidade↔franqueadora), depois **Lote 2** e **3**.
> Migração a rodar: **0123**.

> **H4.9 Chat Hub — Refinamentos R2 ✅ (v0.55.0 · migração 0122):** **presença** —
> **online agora** (bolinha verde) via Supabase Realtime Presence (canal
> "online-users"; o item do menu marca o usuário e faz ping) + **"visto por
> último"** persistido em `user_presence` (`touch_presence` a cada 60s). **Recibos**
> nas minhas mensagens: **✓ Enviada** → **✓✓ Entregue** (o outro está online ou foi
> visto após) → **✓✓ Lida** (azul, leu após). Cabeçalho da conversa direta mostra
> "online agora"/"visto por último…". `getChannelPeople` traz `lastSeenAt`. **Faltam:**
> R3 (reagir + responder mensagem), R4 (Admin → unidade específica + config de
> contato unidade↔franqueadora), depois **Lote 2** (áudio/arquivos) e **Lote 3**.
> Migração a rodar: **0122**.

> **H4.9 Chat Hub — Refinamentos R1 ✅ (v0.54.0 · migração 0121):** corrigido o
> **contador fantasma** (Admin/franqueadora mostravam dezenas de "não lidas" sem
> mensagens) — badge e lista agora usam o MESMO conjunto (`chat_my_channel_ids`):
> minhas equipes (todas as unidades onde tenho função) + escopo da franqueadora
> (exceto Admin) + diretos + já abertos. **Todas as equipes aparecem** mesmo logado
> em outra unidade. Cada mensagem/cabeçalho mostra **nome** (**"Você"** nas minhas),
> **função + unidade** e **foto** (bucket staff-photos; leitura liberada a
> autenticados). `getChannelPeople` (nome/função/unidade/foto assinada). **Faltam:**
> R2 (presença online + "visto por último" + entregue/lida), R3 (reagir + responder
> mensagem), R4 (Admin → unidade específica + config de contato unidade↔
> franqueadora). Migração a rodar: **0121**.

> **H4.9 Chat interno ("Chat Hub") — Lote 1 (texto) ✅ (v0.53.0 · migração 0120):**
> conversas internas da equipe em **/chat**. **Canal da unidade** (todos com acesso
> à unidade ativa) + **mensagens diretas 1:1**; a franqueadora fica conectada às
> unidades (vê/participa dos canais das unidades pelo escopo pleno). **Tempo real**
> via Supabase Realtime (a publicação é ligada na própria migração). **Badge de não
> lidas** no menu + **pop-up + som** quando chega mensagem (na tela do chat, o
> próprio Chat Hub cuida; fora dela, o item do menu). **Recibo de leitura** (visto)
> e **histórico**. Tabelas `chat_channels`/`chat_channel_members`/`chat_messages`/
> `chat_reads`; RLS por `can_access_chat_channel`; criação por RPC
> (`ensure_unit_chat_channel`/`ensure_direct_chat_channel`); badge por
> `chat_unread_total`. **Falta Lote 2** (áudio/arquivos) e **Lote 3** (insistência
> até visualizar). Migração a rodar: **0120**.

> **H4.8 Planejamento anual da REDE — COMPLETO (Blocos 1 e 2).** **Bloco 1
> (v0.51.0 · migração 0118):** a franqueadora define um calendário que vale para
> **todas** as unidades. Itens da rede = `agenda_plan_items` com `clinic_id NULL` +
> coluna `locked` (trava) + novo tipo `campaign` (informativo, não fecha). Em
> `/agenda/planejamento-anual` a franqueadora cria/edita (RPCs
> `create/update/delete_network_plan_item`, guarda `can_manage_network_plan` =
> Admin ou gestor da franqueadora). Cada item desce para a agenda de todas as
> unidades e bloqueia conforme a trava: **travado** = a unidade não abre por cima;
> **decisão da unidade** = pode liberar um dia avulso; **campanha** = só aviso. A
> tela de planejamento da unidade mostra o calendário da rede em leitura;
> `checkAgendaRules`/`day-strip`/agenda incluem os itens da rede. **Bloco 2
> (v0.52.0 · migração 0119):** **almoço padrão da rede** — a franqueadora define em
> `/agenda/configuracao` (linha `clinic_id NULL` de `clinic_agenda_settings`,
> `saveNetworkLunch`; a policy de escrita foi ampliada para permitir a linha NULL a
> quem gerencia a rede); a unidade herda por cascata e pode personalizar o próprio
> (o editor da unidade mostra o padrão da rede como referência). Migrações a rodar:
> **0118 e 0119**.

> **H4.7 Atendimento conjunto — COMPLETO (Blocos 1 e 2).** Um atendimento pode
> ter 2+ profissionais (cirurgia com auxiliar, 2 especialistas). **Bloco 1 (v0.49.0
> · migração 0116):** continua o **responsável principal** (pelo tipo); no
> agendamento há o campo **"Outros profissionais neste atendimento"**
> (dentistas/coordenadores da unidade, menos o principal); uma sala só; o **limite**
> de profissionais = **nº de cadeiras** da unidade; cada incluído recebe **aviso**
> (`notify_appointment_participants`); o detalhe do agendamento mostra o
> "Atendimento conjunto". Tabela `appointment_participants` + RLS. **Bloco 2 (v0.50.0
> · migração 0117):** o conjunto aparece na agenda de **TODOS** os participantes —
> na **Minha Agenda** do dentista (`provider_multi_unit_agenda` reescrita: traz
> também onde ele é adicional, com selo e papel) e nos **cards da agenda** (selo
> "Conjunto +N"); **aviso suave** se um profissional adicional já estiver ocupado no
> horário (`checkParticipantsBusy`, mesma unidade). Migrações a rodar: **0116 e 0117**.

> **H4.6 Bloco E — agenda multi-unidade (em andamento):** **E1 ✅ (v0.45.0,
> migração 0112)** — dias de atendimento do dentista por unidade (dias da semana
> + datas), no cadastro do Risartano (`staff_clinic_schedule`). **E2 ✅ (0113):**
> aviso de conflito entre unidades no agendamento (Recepção vê aviso vermelho;
> dentista é notificado). **E3 ✅ (0114):** agenda consolidada multi-unidade do
> dentista (`/minha-agenda`, cor por unidade). **E4 ✅ (0115):** aviso da próxima
> semana no fim de semana (aponta p/ Minha Agenda). **Bloco E e o H4.6 (Módulo do
> Dentista) COMPLETOS.**

> **H4.10 / H4.12 / H4.14 ✅ (paralelos ao teste do H4.6):** H4.14 (0110) status
> "Em Tratamento" automático na 1ª baixa; H4.10 (0.43.0) ficha em abas + barra
> lateral fixa; H4.12 (0111) câmera intraoral (captura → prontuário, Coordenador
> e Dentista). Migrações a rodar: **0110 e 0111**.

> **MÓDULO RISARTE EMPRESARIAL — CONSTRUÍDO (Fases 0–8, aguardando teste do dono).**
> Camada B2B (empresas parceiras → colaboradores viram clientes da Jornada), schema
> próprio `empresarial`. Plano aprovado 10/07/2026 (`docs/risarte-empresarial/`).
> Migrações **0096–0103**. Roteiro de teste: `docs/risarte-empresarial/ROTEIRO-TESTE.md`.
>
> - **Fase 0** — fundação: schema + 11 tabelas + RLS + papel `rislife_consultant` (0096–0097).
> - **Fase 1** — cadastros: menu Empresarial; empresas (KPIs/filtros); tela em abas;
>   colaboradores + dependentes; **ponte colaborador→cliente** por CPF (`complete_employee`/
>   `link_dependent`, copia `clinic_id`); **selo** na ficha (0098); import Excel; saída.
> - **Fase 2** — benefícios/preços: config da rede (`/empresarial/configuracoes`) +
>   override por empresa (aba Plano); **motor de benefícios** (cobertura/desconto/
>   frequência/limite/carência/parcelamento); mensalidade + simulador.
> - **Fase 3** — orçamento com benefício: `benefits.ts` (carência/frequência/limite);
>   valor cheio × com programa na ficha; registro de uso ao concluir sessão (0099).
> - **Fase 6** — comercial: funil kanban (`/empresarial/funil`) + linha do tempo +
>   "Hoje do consultor" + fechar→cria empresa; papel RisLife com RLS (0100).
> - **Fase 7** — dashboards: painel do cliente (uso/economia) na ficha; painel
>   consolidado (`/empresarial/painel`); economia por empresa na aba Financeiro.
> - **Fase 8** — Riso+ Social (aba, gatilhos, regra integral/parcial/nenhum) +
>   retenção 5 anos/anonimização (`run_retention`, cron) (0101).
> - **Fase 4** — financeiro/ASAAS: cobrança + split (`settle_billing`) + inadimplência
>   (`mark_overdue_and_suspend`, suspende + bloqueia benefícios); webhook idempotente
>   + Edge Function `asaas-webhook`; **pronto para plugar** `ASAAS_API_KEY` (0102).
> - **Fase 5** — contratos/ZapSign + proposta Gamma: aba Contratos; `zapsign.ts` +
>   Edge Function `zapsign-webhook`; proposta via Gamma (reusa a integração) (0103).
>
> **Pendências do dono:** aplicar **0096→0103** em ordem no SQL Editor + **Settings →
> API → Exposed schemas → `empresarial`**. Para ligar ASAAS/ZapSign/Gamma: cadastrar
> as chaves (`ASAAS_API_KEY`, `ZAPSIGN_API_TOKEN`, `GAMMA_API_KEY`) e fazer deploy das
> Edge Functions. Detalhe do motor de benefícios em `ADENDO-01-motor-de-beneficios.md`.

> **H4.5 Cockpit 2.0 — COMPLETO (Grupo 4).** Lotes 1–5: etapas; linha do tempo +
> resumo (previsto×realizado); sugerir profissional por sessão; juntar sessões
> (na Fase 5 e no planejamento, sessão a sessão, com tempo/sequência/profissional
> editáveis no cockpit); alertas/lembretes (selos + notificações à Recepção).
> Migrações 0087–0095. **Falta só o Pedido 3 do dono** (baixa parcial das sessões
> pelo dentista executor), combinado para o **H4.6**. Detalhe em `docs/ROADMAP.md`
> (fonte da verdade). Próximo: **H4.6 (Módulo do Dentista)**.

> **H4.6 Módulo do Dentista — EM ANDAMENTO.** Plano detalhado aprovado (10/07):
> a "casa" do dentista em blocos **A1 → A2 → A3 → B1/B2 → B3 → C → D → E** (E =
> agenda multi-unidade, item próprio depois). **A1 — Baixa parcial das sessões
> ✅ (v0.35.0, migração 0105):** ao concluir um atendimento COM sessões, abre "O
> que foi feito hoje?"; só o Dentista/Admin confirma o que foi feito; as
> confirmadas são liquidadas (tempo real rateado só entre elas), as não feitas
> voltam para "a agendar" (motivo opcional) e a Recepção é avisada
> (`conclude_attendance_partial`). **A2 — Desenvolvimento Clínico ✅ (v0.36.0,
> migração 0106):** no prontuário, o Dentista escreve as anotações do atendimento
> com salvamento automático ("Salvo às HH:MM"); as anotações viram uma linha do
> tempo (autor + unidade + data) visível a dentistas/Coordenador/Planner
> (`clinical_progress_notes`, append-only). **A3 — Procedimentos do cliente ✅
> (v0.37.0, migração 0107):** seção "Procedimentos" agrupando as sessões em Em
> aberto / Agendados / Finalizados; o Dentista tem o botão "Solicitar agendamento
> à Recepção" (`request_session_scheduling`, notifica a Recepção). **B1/B2 ✅
> (v0.38.0, sem migração):** rota `/meu-dia` (Hoje / Próximos / procedimentos em
> aberto do dentista); prontuário do dentista restrito aos seus pacientes (RLS +
> mensagem amigável `isDentistRestricted`); plano resumido SEM valores
> (`plan-summary-section`). **B3 ✅ (v0.39.0, sem migração):** bloco "Minha
> produção" na tela Meu Dia (filtro de período): concluídos, sessões finalizadas,
> tempo em cadeira realizado × previsto, espera média, em aberto, futuros, NPS
> ("ainda não disponível"). **Bloco B completo.** **Bloco C — Documentos ✅
> (v0.40.0, migração 0108):** o Dentista/Coordenador emite prescrição, atestado,
> declaração e orientações no prontuário (com modelos), e imprime/salva em PDF
> (`/documentos/[id]/imprimir`); modelos da rede geridos em `/admin/documentos`
> (franqueadora). Sem assinatura digital/envio (adiado). **Bloco D — Falar com
> quem planeja ✅ (v0.41.0, migração 0109):** seção "Pedidos ao coordenador"
> (sugerir reavaliação / pedir revisão do plano com alerta insistente + anexos);
> o Coordenador resolve (`clinical_requests`/`clinical_request_media` + RPCs).
> **H4.6 (Módulo do Dentista) COMPLETO** nos blocos A–D. **Falta:** o Bloco E
> (agenda multi-unidade, item próprio depois) e o **teste geral detalhado do
> H4.6** pedido pelo dono.

> Documento de continuidade entre sessões. Regras de negócio detalhadas ficam em
> `CLAUDE.md`; regras de código em `docs/ARQUITETURA-TECNICA.md`; jornada em
> `docs/JORNADA.md`; fila de pendências em `docs/BACKLOG.md`.

## 1. Fase atual e o que já foi concluído

Fase do plano: **MVP — núcleo clínico (completo)**. A espinha dorsal (Jornada do
Cliente em 7 fases + Centro de Planejamento) está pronta.

**Concluído e validado pelo dono:**
- Etapa 1 — Fundação (Next 16, login, RLS).
- Etapa 2 — Cadastros (clínicas, usuários, clientes, SLAs, máscaras).
- Etapa 3 — Base da Jornada (kanban, agenda, notificações, check-in, atendimento,
  decisões da Fase 5, ativo/inativo).
- LOTE D — ajustes do teste geral.
- Etapa 4 (4.1+4.2) — Coordenador Clínico (consentimento, fotos/exames/vídeo/áudio,
  considerações).
- LOTE E — correções pré-Etapa 5 (modelo SDR, jornada, conflitos de agenda,
  edição/transferência, compartilhamento entre unidades).

**Entregue (aguardando teste final do dono):**
- **Etapa 5 — Centro de Planejamento (completa):** 5.1 fila + estrutura do plano;
  5.2 orçamento por tabela de preços; 5.3/4.3 aprovação por opção + envio ao Comercial.
- **LOTE F (F1–F7):** filtros automáticos; ficha em leitura + botão Editar;
  autopreenchimento no cadastro; compartilhamento (notifica as 2 unidades +
  histórico + encerramento sem 404); **Procedimentos** (campos completos,
  busca/filtros, importação Excel, reajuste em massa, histórico, exclusão =
  desativar); aprovação por opção; fila por situação; central de notificações
  categorizada; **cockpit do Planner**.
- **LOTE B (B1–B6):** agenda **Dia/Semana/Mês**; **config de agenda por unidade**
  (horário + cadeiras); **Relatórios** (resumo de agendamentos, rede por fase sem
  nomes, contadores do Planner).

Migrações **0001–0045** escritas; **0001–0043 aplicadas**; **0044–0045 pendentes**.

## 2. O que está em andamento agora

### PRONTUÁRIO — reorganização do topo e das abas (28/10/2026, v0.369.0, sem migração)

Pedido do dono ao abrir a aba Desenvolvimento Clínico: "tela toda confusa com
muita informação misturada", o PPR+ em três lugares, um deles invisível no
modo escuro. Só tela: nenhuma migração, nenhuma regra de permissão.

- **Painel "Precisa de atenção"** (`atencao-painel.tsx`: `AtencaoPainel` +
  `AtencaoItem`): decisão obrigatória (`PendingDecision` virou linhas do
  painel, com Sim/Não inline), alertas da anamnese (uma linha por alerta, as
  etiquetas do que foi marcado), anamnese a preencher (`anamnesisNudge`),
  QC pendente, cobranças em atraso (ação "Ver financeiro" só para quem vê
  recebíveis), cadastro incompleto (ação `?aba=cadastro&editar=1`). A página
  conta (`avisosDaFicha`) e o painel some em zero. Saíram do cabeçalho os
  selos de atraso, cadastro incompleto e Empresarial — viraram linhas/cartão.
- **Faixa "Programas e tratamentos"** (`programas-faixa.tsx`): `PprClientCard`
  e `OrthoClientCard` reescritos sobre `components/prontuario/mini-cartao.tsx`
  (ícone, título, selo de situação, linha, miolo, ações); Empresarial ganhou
  o seu (`EmpresarialMiniCartao`); pessoas ligadas em `pessoa-chip.tsx`. A
  situação aparece só no selo; a explicação ("libera com contrato + 1ª
  mensalidade") vira linha cinza. O botão `PprOfferButton` do cabeçalho só
  aparece para quem ainda NÃO participa (o cartão tem "Ver adesão").
- **Abas em grupos** (`prontuario-tabs.tsx`, `GRUPOS`): título pequeno por
  grupo; aba sem grupo cai no último. **Aba inicial por papel**
  (`src/lib/prontuario/aba-inicial.ts`, teste com 5 casos): aviso > Admin
  (cadastro) > Coordenador (clinico) > Planner (plano) > Dentista
  (desenvolvimento) > cadastro. A `key` das abas segue sendo o `?aba=`.
- **Desenvolvimento Clínico:** ordem = procedimentos de hoje →
  `ClinicalProgressSection` → `<details>` odontograma (aberto só quando
  quem atende pode sugerir) → `<details>` resumo do plano (ou linha discreta
  "nenhum plano aprovado ainda").
- **Tons** (`src/lib/tons.ts`, `TOM`): âmbar/verde/azul/vermelho/laranja/
  neutro com `dark:`. `ORTHO_STATUS_TONE` (usado nas 4 telas da ortodontia)
  passou a derivar daí — ganhou o escuro de graça.
- ✅ Visto na tela em 28/10/2026 nos dois modos (servidor local na 3100 com
  `.env.test.local` e `.next-test`, ficha do treino com PPR+ aguardando +
  Ortodontia em tratamento + 2 alertas). Não visto com dentista logado (a
  regra da aba inicial tem teste). EV-259.

**Roteiro para o dono testar no treino:** abrir a ficha de um paciente com
PPR+ e ortodontia (ex.: Caio Henrique Martins) — ver o painel de atenção, a
faixa dos programas e os grupos de abas; alternar o tema (lua/sol na barra de
cima) e conferir os selos; entrar como Dentista e abrir uma ficha (deve cair
no Desenvolvimento Clínico); como Coordenador (Clínico); como Planner
(Plano); abrir um aviso do sino com "Abrir" (deve cair na aba do assunto);
num paciente com cadastro incompleto, clicar **Completar** no painel (abre o
Cadastro em edição).

### ORTODONTIA — ORTO2, os avisos da rotina diária (28/10/2026, v0.368.0, migração 0336)

O que ficou de fora da ORTO9, pedido pelo dono em seguida: os avisos de
**manutenção vencida sem agendamento**, **falta na última manutenção**,
**reavaliação vencida** e **mensalidade atrasada** na rotina diária da
ortodontia. Só banco; o app já categoriza pelo link (`/ortodontia/...`).

- **O registro.** `ortho_case_notices` (PK `case_id, kind, key`, fora da
  auditoria): um aviso por caso, assunto e fato. `_ortho_case_notify`
  (interna) grava o registro, e só se for novo insere as notificações para a
  lista de pessoas; `_ortho_recipients` (interna) resolve papéis da unidade
  (+ Financeiro da Franqueadora quando pedido, + pessoas avulsas).
- **A rotina** (`ortho_daily_alerts`, mesma assinatura; cron 11:00; sem
  usuário passa; à mão, Admin ou quem dá baixa): (0) marca `atrasada` o que
  venceu e não foi pago; (1) o lote (0335, inalterado); (2) para cada caso em
  tratamento ou acompanhamento da unidade: **manutenção vencida** — só em
  tratamento, prevista há mais de 7 dias (O4) sem agendamento e nada marcado
  à frente, **uma por vez** (a mais antiga; chave = a manutenção) → Recepção
  + Gerente; **faltou** — a última manutenção passada foi falta e nada marcado
  à frente (a mesma régua de `attentionReasons`) → Recepção + Gerente;
  **reavaliação/controle vencido** (chave = a data) → Coordenador + o
  ortodontista do caso; **mensalidade atrasada** (chave = a cobrança) →
  Gerente + Financeiro. Títulos "Ortodontia: …", link da ficha.

**Conferido:** `check-migrations 0336` OK; `migrar:teste` aplicou (221
tabelas, 671 funções) e a 0336 foi reaplicada por cima sem erro (conferência
1·2·1·1·1); ensaio em transação desfeita **14/14** (caso legado com 3
previstas vencidas → UM aviso; reavaliação e atrasada avisam para os papéis
certos, o dentista do caso recebe a reavaliação; a atrasada é marcada
sozinha; rodar de novo = 0; falta → aviso único; com agendamento futuro a
manutenção e a falta ficam quietas; data nova de reavaliação = fato novo;
sem login nada executa). `npm run verificar`, `npm test`, `npm run lint`: ver
a entrada da sessão no `CLAUDE.md`. **NÃO visto na tela.** ✅ **0336
APLICADA nos dois bancos** (o dono rodou na produção em 28/10/2026;
conferência 1·2·1·1·1) e só então o push 78662ae saiu.

**Roteiro para o dono testar no treino:** com um caso em tratamento que
tenha uma manutenção prevista vencida há mais de 7 dias e sem agendamento,
o Admin roda `select public.ortho_daily_alerts();` no SQL Editor do treino
→ a Recepção e o Gerente veem "Ortodontia: manutenção vencida sem
agendamento" no sino (aba Ortodontia), abrindo a ficha. Rodar de novo não
repete. Marcar uma falta sem nada marcado → "faltou à última manutenção".
Deixar a reavaliação no passado → o Coordenador e o ortodontista recebem.
Uma mensalidade vencida → vira Atrasada e o Gerente recebe. (A rotina roda
sozinha às 11h.)

### ORTODONTIA — ORTO9, mensalidades por lote (28/10/2026, v0.367.0, migração 0335)

Última etapa do pedido de 28/10/2026 (ORTO-PLANO §5). Entrega **R1 (baixa)**,
**R7**, **R8**, **R9** e as decisões **Q2**, **Q5**, **Q6**. Com ela, as 13
regras do pedido estão no sistema.

- **R7/R8 — o lote.** `ortho_billing_batches` (seq, N, mês inicial/final,
  valor, forma, pontualidade, situação ativo/encerrado, decisão
  renovar/nao_renovar). `_ortho_emit_batch` (interna) insere o lote e as N
  cobranças de uma vez (`ortho_charges.batch_id`; competência mês a mês, dia
  de vencimento das condições; `on conflict … do update` só liga a cobrança
  já existente ao lote); o primeiro mês nunca é anterior ao atual (o legado
  entra no meio); lote novo encerra o anterior e atualiza o acordo do caso.
  O lote nasce ao **iniciar** (`ortho_set_status` aguardando_inicio →
  em_tratamento) ou na abertura já em tratamento (gatilho
  `ortho_case_terms_batch` na irmã: as funções de abertura da 0334 ficaram
  como estavam). `ortho_generate_charges` (botão do mês) pula quem tem lote.
  `ortho_decide_batch` (Gerente/Coordenador/Financeiro; só em tratamento):
  renovar = lote novo a partir do mês seguinte ao último; não renovar =
  marca e registra. `ortho_emit_batch` (à mão): só sem lote ativo sem decisão
  (`BATCH_ACTIVE`) — os casos de antes e o retorno da suspensão.
- **R8 — a rotina diária.** `ortho_daily_alerts(p_clinic_id)` — sem usuário
  passa (cron `risarte-ortho-daily`, 11:00); à mão, Admin ou quem dá baixa.
  Para cada lote ativo sem decisão de caso em tratamento: dias até o
  vencimento da última cobrança → marco `d60`/`d30`/`d15`/`vencido`; um aviso
  por lote e marco (`ortho_notices`, excluída da auditoria); destinatários:
  Gerentes da unidade e Financeiro da Franqueadora; título "Ortodontia: lote
  de mensalidades termina em até N dias — renovar ou encerrar?" / "…terminou…",
  link do caso (categoria Ortodontia).
- **R1/Q6 — pontualidade na baixa.** `ortho_mark_charge_paid(uuid, boolean,
  text, date)` (assinatura antiga derrubada): `paid_on` ≤ `due_date` e
  pontualidade do lote (senão do caso) > 0 → `discount_cents` e
  `paid_amount_cents`; `PAID_ON_FUTURE`. `ortho_charge_ledger` liquida com o
  **líquido** e `cash_date = paid_on`; desfeita a baixa, o razão volta ao
  cheio. Tela: a baixa pede a data (padrão hoje, máximo hoje) e mostra o
  desconto e o líquido antes de confirmar; a lista mostra "pago R$ X
  (pontualidade)".
- **Q2 — reajuste anual.** `ortho_settings.annual_adjustment_percent`
  (`ortho_effective_settings` +1 coluna, `ortho_save_settings` +1 arg — drop
  + create); editor com o campo. A sugestão é da tela
  (`suggestedRenewalAmount`: só depois de 12 meses do início); o banco grava o
  que a tela mandar. No termo.
- **R9/Q5 — suspenso.** `ortho_cases.status` ganhou `suspenso` (check
  recriado; índice "um aberto por paciente" inclui; `ortho_case_sync_client`
  e `_ortho_open_from_sale` idem), `suspended_at`, `suspend_reason`.
  `ortho_set_status('suspenso')`: só de em_tratamento, motivo obrigatório;
  previstas sem agendamento canceladas, mensalidades dos meses seguintes
  canceladas, lotes ativos encerrados. Retomar (`em_tratamento`) completa o
  cronograma e **não** emite lote sozinho (a ficha pede). Interromper de
  suspenso. App: botões Suspender/Retomar, `ORTHO_STATUSES` + suspenso,
  Atenção com `suspenso` (primeiro da ordem), `lote_encerrado` e
  `lote_terminando` (`batchAttention`), `OrthoClientCard` fecha o cartão.
- **R9 — o termo.** `orthoClauses`: "Serão emitidas N mensalidades, por
  <forma>…novas…nas mesmas condições"; pontualidade; reajuste anual (percentual
  ou "sujeitas a reajuste anual"); suspensão e cancelamento. O termo da ficha
  mostra "Mensalidades emitidas por lote".

**Conferido:** `check-migrations 0335` OK; `migrar:teste` aplicou (220
tabelas, 669 funções) e a 0335 foi reaplicada por cima sem erro (conferência
2·4·1·4·1·1·1); ensaio em transação desfeita **28/28** (lote nasce pelo
gatilho da irmã a partir do mês atual; o botão do mês pula; pontualidade
950/18040 e razão líquido/cheio; data futura recusa; depois do vencimento
integral; rotina: d30 com 3 destinatários, repetir = 0, vencido; recepção
não roda nem decide; renovar emite lote 2 no mês seguinte e atualiza o
acordo; não renovar no histórico; suspender exige motivo e para tudo;
retomar sem lote automático; emitir à mão depois; de suspenso interrompe;
sem login nada executa). `npm run verificar`, `npm test`, `npm run lint`:
ver a entrada da sessão no `CLAUDE.md`. **NÃO visto na tela.** ✅ **0335
APLICADA NA PRODUÇÃO** em 28/10/2026 (o dono rodou; conferência
2·4·1·4·1·1·1, como esperado) e só então o push `e608fd2` saiu — a ordem
importava porque `ortho_effective_settings`, `ortho_save_settings` e
`ortho_mark_charge_paid` mudaram de assinatura e o app lê
`ortho_billing_batches` e as colunas novas de `ortho_charges`.
**O que ficou de fora:** ORTO2 (os avisos de manutenção vencida, falta,
reavaliação e mensalidade atrasada no sino) — a rotina diária agora existe e
é o lugar deles; ORTO4 (emissão real pelo ASAAS) segue com as integrações.

**Roteiro para o dono testar no treino:**

1. **Admin**, Configuração da Ortodontia: reajuste anual 8%; pontualidade
   sugerida 5%.
2. **Gerente**, caso aguardando início → **Iniciar tratamento**: na ficha, o
   bloco Mensalidades mostra "Lote 1: 12 mensalidades, mm/aaaa a mm/aaaa,
   última vence dd/mm" e as 12 linhas.
3. **Gerente**, Mensalidades → **Dar baixa** na primeira: a data vem hoje; se
   hoje ≤ vencimento, a tela mostra "desconto de R$ 9,50 — paga R$ 180,40";
   confirmar → a linha diz "pago R$ 180,40 (pontualidade)". Desfazer → volta.
4. **Gerente**, ficha do caso: **Emitir novas mensalidades** → quantas,
   valor (sugerido), forma, pontualidade → lote 2. Ou **Não será
   necessário**. Em Atenção, um caso com lote terminando em ≤60 dias aparece
   como "lote terminando".
5. **Gerente**: **Suspender** sem motivo recusa; com motivo → situação
   "Suspenso", previstas somem, mensalidades seguintes canceladas; **Retomar**
   → em tratamento, cronograma completo, a ficha pede o lote; **Interromper**
   de suspenso funciona.
6. **Termo**: as cláusulas de lote, pontualidade, reajuste e suspensão.
7. O aviso da rotina (60/30/15/vencido) só aparece quando houver lote nessa
   janela — ou o Admin roda `select public.ortho_daily_alerts()` no SQL
   Editor para forçar a conferência do dia.

### ORTODONTIA — ORTO8, do Comercial ao caso (28/10/2026, v0.366.0, migração 0334)

Terceira etapa do pedido de 28/10/2026 (ORTO-PLANO §5). Entrega **R1**
(configuração), **R2**, **R4**, **R5 parte comercial**, **R7** (registro da
forma) e as decisões **Q1** e **Q4**. **Absorve o ORTO5** do plano original.

- **R1/Q4 — a configuração.** `ortho_settings` ganhou
  `punctuality_discount_percent` (sugerido), `max_punctuality_discount_percent`,
  `min_monthly_fee_cents` e `legacy_entry_enabled` (nulo na unidade = herda).
  `ortho_effective_settings` (+4 colunas) e `ortho_save_settings` (+4 args)
  **derrubadas e recriadas**; a porta do legado só o Admin mexe (o Gerente
  manda nulo e ela fica como está). Editor com o bloco "O acordo comercial:
  pontualidade e limites" e, para o Admin, a porta.
- **R5/R7 — o acordo na negociação.** Tabela **`plan_negotiation_ortho`**
  (PK `negotiation_id`, ligação `plan_negotiation_ortho_negotiation_id_fkey`;
  mensalidade, `installments_count` 1–120, `billing_method` em
  pix_recorrente/debito_recorrente/credito_recorrente/cartao_parcelado/
  boleto/avista_periodo, dia, pontualidade, contenção, obs). Leitura = quem lê
  a negociação; escrita só por `save_negotiation_ortho` (Consultor com
  acesso à unidade, Gerente, Admin; negociação em
  em_negociacao/aguardando_autorizacao/devolvida), que **reavalia a regra na
  hora**. `_negotiation_ortho_violations` (mínimo, pontualidade máxima,
  contenção cobrada sem valor) entrou em `evaluate_negotiation_rules` — o
  resto da regra (0327) está inteiro. No app: `NegotiationBlock.ortho`
  (`negotiation-loader.ts`: proposta por opção, opções com Ortodontia,
  acordo, padrões/limites), o bloco **"Acordo ortodôntico"**
  (`ortho-agreement-block.tsx`) entre os passos 2 e 3 do painel, só quando a
  opção escolhida é de ortodontia; ação `saveNegotiationOrtho`; o orçamento
  impresso usa o acordo (origem `negociacao`). `ORTHO_BILLING_METHODS` em
  `constants.ts`.
- **R2/R4 — o caso nasce no fechamento.** `commercial_close_step` (0202,
  recriada igual) chama **`_ortho_open_from_sale`** dentro de um bloco de
  exceção (a ortodontia **nunca derruba a venda**; falha vira `raise
  warning`). A função: venda sem proposta e sem procedimento de Ortodontia →
  nada; paciente já com caso aberto → só liga a venda ao caso; senão insere
  `ortho_cases` (aguardando início, origem `venda`, tipo/meses/intervalo da
  proposta ou da configuração, **sem ortodontista** — Q3 cuida) +
  `ortho_case_terms` (do acordo, senão do padrão: mensalidade, dia,
  contenção, `installments_count`, `billing_method`,
  `punctuality_discount_percent`) + histórico + avisos **"Ortodontia: caso
  fechado — agendar a instalação"** para Gerente, Coordenador e Recepção
  (link do caso; categoria `ortodontia` no sino, pelo link `/ortodontia`). O
  retorno do fechamento traz `ortho_case_id`; o toast do painel de fechamento
  diz que o caso abriu.
- **R4/Q1 — sem venda não se abre caso; o legado tem porta própria.** O
  botão "Novo caso" saiu do Painel e da lista. `ortho_create_case` exige
  `p_negotiation_id` com `commercial_sales` fechada (`SALE_REQUIRED` /
  `SALE_NOT_CLOSED`) — é o caminho das vendas fechadas antes desta versão
  ("vendas sem caso" no Painel), e preenche o dinheiro pelo acordo.
  **`ortho_create_legacy_case`** (Gerente/Coordenador, `LEGACY_CLOSED` se a
  porta está fechada, `LEGACY_NOTE_REQUIRED`): origem `legado`, motivo no
  histórico. `ortho_cases.origin` (venda | legado; os casos antigos sem venda
  viraram legado). A tela `casos/novo` tem dois modos (`?negociacao=` ou
  `?legado=1`); sem nenhum, volta ao Painel. Link "Caso legado" no Painel
  enquanto a porta está aberta.
- **R4 — aguardando início com/sem horário.** `loadStartAppointments`
  (próximo início/sessão de tratamento agendado/confirmado por paciente);
  `attentionReasons` ganhou `startScheduled`; Painel com o KPI **"Aguardando
  início"** (lista com "instalação dd/mm" ou "sem horário"); Atenção diz a
  data ou "sem horário de instalação"; Início com o cartão
  **"Ortodontia: aguardando instalação sem horário"** (Recepção, Gerente,
  Coordenador; `contarOrtodontiaSemInstalacao`).

**Conferido:** `check-migrations 0334` OK; `migrar:teste` aplicou (218
tabelas, 663 funções) e a 0334 foi reaplicada por cima sem erro (conferência
4·1·4·1·1·1·0); ensaio em transação desfeita **24/24** (configuração e porta;
recepção não fecha acordo; fora do limite → 3 violações e
`aguardando_autorizacao`; dentro → gravado; fechamento abre o caso com a
proposta e o acordo, avisa os três papéis, o cliente vira "em ortodontia";
venda sem ortodontia não abre nada; `SALE_REQUIRED`/`SALE_NOT_CLOSED`; legado
com motivo, porta fechada recusa; backfill; sem login nada executa). **Achado
ao ensaiar, corrigido na própria 0334:** `text[] || 'literal'` sem `::text`
vira "malformed array literal" no Postgres. `npm run verificar`, `npm test`,
`npm run lint`: ver a entrada da sessão no `CLAUDE.md`. **NÃO visto na
tela.** ✅ **0334 APLICADA NA PRODUÇÃO** em 28/10/2026 (o dono rodou;
conferência 4·1·4·1·1·1·0, como esperado) e só então o push `87a51bc` saiu —
a ordem importava porque `ortho_effective_settings` e `ortho_save_settings`
mudaram de assinatura e o app lê `plan_negotiation_ortho` e
`ortho_cases.origin`.

**Roteiro para o dono testar no treino:**

1. **Admin**, Configuração da Ortodontia: pontualidade sugerida 5%, máxima
   10%, mensalidade mínima R$ 150,00; a porta do legado aberta.
2. **Consultor**, Apresentação de um paciente com opção de ortodontia
   aprovada: salvar a negociação; o bloco **"Acordo ortodôntico"** aparece;
   pôr mensalidade R$ 120,00 e pontualidade 15% → "fora do limite" → ao
   salvar, aguardando autorização do Gerente. **Gerente** autoriza (ou nega).
   Corrigir para R$ 189,90 e 5% → salvo sem pendência. Orçamento impresso
   com o acordo.
3. **Consultor**: cliente aceitou → fechamento: contrato assinado + pagamento
   confirmado → toast "caso ortodôntico foi aberto". **Gerente/Coordenador/
   Recepção**: aviso "Ortodontia: caso fechado — agendar a instalação" (aba
   Ortodontia do sino). Painel: "Aguardando início" com o paciente "sem
   horário"; Início: cartão "Ortodontia: aguardando instalação sem horário".
4. **Recepção** agenda o início de tratamento com um dentista → o Painel
   mostra "instalação dd/mm", o cartão do Início some, o dentista virou o
   responsável (ORTO7).
5. **Gerente**: o Painel não tem mais "Novo caso"; o link **"Caso legado"**
   abre o cadastro com o motivo obrigatório. **Admin** fecha a porta na
   Configuração → o link some e a tela recusa.

**Próxima etapa (aprovada):** ORTO9 (mensalidades por lote: avisos a
60/30/15 dias, renovar/encerrar, reajuste anual, pontualidade na baixa,
suspensão, cláusulas das mensalidades no termo — 0335).

### ORTODONTIA — ORTO7, do clínico ao plano (28/10/2026, v0.365.0, migração 0333)

Segunda etapa do pedido de 28/10/2026 (ORTO-PLANO §5; a ordem ORTO6→ORTO9 e
as decisões Q1–Q8 foram aprovadas pelo dono). Entrega as regras **R3** (quem
indica, quem define, quem aprova), **R5 parte clínica**, **R6** (prazo como
referência), **R10** (quem inicia) e a decisão **Q3**.

- **R3 — a indicação na avaliação.** `clinical_evaluations` ganhou
  `ortho_indicated`, `ortho_indication_note`, `ortho_indicated_by/_at`.
  `set_evaluation_ortho_indication(client, clinic, indicated, note)`: só o
  Coordenador da unidade (ou de uma unidade compartilhada) ou o Admin, na
  rodada ABERTA (`ensure_open_evaluation`), recusa rodada com o diagnóstico
  finalizado (`EVALUATION_LOCKED`); desfazer limpa tudo. No cockpit do
  Coordenador (`/avaliacao/[clientId]`), o bloco **"Ortodontia — indicar o
  tratamento?"** no passo 3 (exame clínico), abaixo do odontograma
  (`ortho-indication-block.tsx`, ação `setOrthoIndication` em
  `clinical-actions.ts`, que exige consentimento como as considerações). No
  cockpit do Planner, o `PopupCard` **"Ortodontia indicada"** com a rodada, a
  data, quem indicou e a observação. `EvaluationRound` carrega os campos.
- **R3/R5 — a proposta ortodôntica da opção.** Tabela **`treatment_plan_ortho`**
  (PK `option_id`, ligação `treatment_plan_ortho_option_id_fkey`; `plan_id`,
  `clinic_id`, `client_id`, `treatment_kind`, `planned_months` 1–120,
  `maintenance_interval_days` 7–180, `retainer_kind` em placa_removivel /
  fixa_colada / ambas / a_definir, `notes`). Leitura = a regra da opção
  (unidade com escopo da Franqueadora — o Consultor —, Planner, Admin);
  escrita só por `save_plan_option_ortho` / `delete_plan_option_ortho`
  (Planner ou titular, `_plan_is_editable` → senão `PLAN_LOCKED`). Entra na
  auditoria (`audit_attach_all`). `PlanOption.ortho` (`plan-loader.ts` embute);
  bloco **"Proposta ortodôntica"** (`ortho-proposal-block.tsx`) dentro da
  opção expandida: editor para o Planner com o plano editável (aparece sozinho
  quando a opção tem procedimento de Ortodontia; senão, botão "Adicionar"),
  leitura para o Coordenador/Admin; ações `savePlanOptionOrtho` /
  `removePlanOptionOrtho`. `condicoesOrtodonticas` ganhou `optionId`: sem caso,
  tipo/meses/intervalo/contenção vêm da proposta (origem `proposta`) e o
  dinheiro do padrão da unidade. `ortho_create_case` com negociação herda
  tipo/meses/intervalo da opção (`coalesce(p_*, v_p.*, padrão)`), e a tela
  Novo caso pré-preenche. `ORTHO_RETAINER_KINDS` em `constants.ts`.
- **R6/R10 — o termo.** `orthoClauses`: a primeira cláusula diz que o prazo é
  **referência**, não compromisso de data; cláusula nova de **quem inicia**
  (nome, ou "será designado(a) pela clínica") + outro ortodontista da equipe
  pode continuar sem alterar as condições; a cláusula da contenção cita a
  **contenção prevista** (salvo "a definir"). `OrthoTerms` ganhou
  `orthodontistName` e `retainerKind`; o termo da ficha mostra "Ortodontista
  que inicia o tratamento" e "Duração prevista (referência)".
- **Q3 — quem instala assume.** `ortho_appointment_sync`: caso aberto
  (aguardando início/em tratamento) **sem ortodontista** + agendamento de
  **início de tratamento ou sessão** com um profissional que é dentista ou
  coordenador da unidade → `orthodontist_id` = ele, histórico
  `ortodontista_definido`, e o agendamento liga como sempre. Retorno não
  define; quem não é dentista não assume. `ortho_update_case` registra
  `ortodontista_alterado` ("de → para", nomes de profissionais).

**Conferido:** `check-migrations 0333` OK; `migrar:teste` aplicou (217 tabelas,
659 funções) e a 0333 foi reaplicada por cima sem erro; ensaio em transação
desfeita **24/24** (coordenador indica, recepção e dentista não, desfazer
limpa; dentista e coordenador não definem a proposta, o Planner define e
atualiza, enviado → `PLAN_LOCKED`, rascunho remove; o caso pela venda herda a
proposta sem ortodontista; retorno/não-dentista não assumem, dentista da
instalação assume com histórico e o agendamento liga; a troca fica no
histórico e editar sem trocar não registra; sem login nada executa). A trava
da rodada com diagnóstico finalizado **não foi medida** (a 0310 recusa
simular a finalização por fora; a regra está escrita e é a mesma das
considerações). `npm run verificar`, `npm test`, `npm run lint`: ver a entrada
da sessão no `CLAUDE.md`. **NÃO visto na tela.** ✅ **0333 APLICADA NA
PRODUÇÃO** em 28/10/2026 (o dono rodou; conferência 4·1·3·1·1·1, como
esperado) e só então o push `f0dae5f` saiu — a ordem importava porque o
carregador do plano (`plan-loader.ts`) embute `treatment_plan_ortho` e o
cockpit da avaliação seleciona as colunas novas.

**Roteiro para o dono testar no treino:**

1. **Coordenador**, cockpit da avaliação de um paciente em Avaliação: no passo
   3, abaixo do odontograma, marcar **"Indicar tratamento ortodôntico"** com
   uma observação → Salvar. Desmarcar e salvar de novo → some.
2. **Planner**, cockpit do mesmo paciente: o cartão **"Ortodontia indicada"**
   com a observação. Na opção do plano com procedimento de Ortodontia, o
   bloco **"Proposta ortodôntica"** já aberto: tipo, meses, intervalo,
   contenção → Salvar. Enviar o plano → o bloco vira leitura.
3. **Coordenador**, Planos: a opção mostra a proposta; aprovar como sempre.
4. **Consultor**, orçamento impresso: o bloco "Condições do tratamento
   ortodôntico" com o tipo e os meses da proposta e a frase de origem.
5. **Gerente**, Ortodontia → Painel → "vendas sem caso" → Novo caso: o tipo,
   os meses e o intervalo já vêm da proposta; abrir sem ortodontista.
   Recepção agenda o **início de tratamento** com um dentista → na ficha, o
   dentista virou o responsável e o histórico diz de onde veio. Editar e
   trocar o ortodontista → histórico "de → para". Termo: "Ortodontista que
   inicia o tratamento", "Duração prevista (referência)" e as cláusulas novas.

**Próximas etapas (aprovadas):** ORTO8 (do Comercial ao caso — 0334), ORTO9
(mensalidades por lote — 0335).

### ORTODONTIA — ORTO6, a tela do ortodontista (28/10/2026, v0.364.0, migração 0332)

**O pedido de 28/10/2026** (texto do dono resumido em 13 regras em
`docs/ortodontia/ORTO-PLANO.md` §5): a ortodontia passa a entrar pelo fluxo
normal — Coordenador indica na avaliação, Planner define as características
no plano, Coordenador aprova, Consultor fecha o acordo dentro dos limites, o
caso nasce no fechamento; mensalidades por lote de N com avisos a 60/30/15
dias, desconto por pontualidade, reajuste anual, suspensão; termo com prazo
como referência e "quem inicia"; evolução no Desenvolvimento Clínico; alertas
do prontuário e atalhos na tela do ortodontista; **o dentista não vê valor**.
O dono aprovou a ordem **ORTO6 → ORTO7 → ORTO8 → ORTO9** e as respostas
propostas Q1–Q7, mudando a **Q8: o Coordenador vê os valores**.

**ORTO6 (esta entrega) — R11, R12, R13, Q8:**

- **R13 — o dinheiro sai do alcance do dentista NO BANCO.** `ortho_cases`
  perdeu `monthly_fee_cents`, `billing_day`, `installation_fee_cents`,
  `retainer_charged/_fee_cents/_terms`; nasceu **`ortho_case_terms`** (1:1,
  ligação `ortho_case_terms_case_id_fkey`), com regra de linha
  **`ortho_can_see_money`** = Admin, rede, Financeiro da Franqueadora,
  Gerente, **Coordenador**, Recepção, Franqueado. `ortho_charges_select` e
  `ortho_settings_select` passaram para a mesma régua; `ortho_refresh_delinquency`
  exige quem dá baixa. `ortho_create_case`/`ortho_update_case`/
  `ortho_generate_charges`/`ortho_deliver_retainers` leem e gravam na irmã
  (**mesmas assinaturas**). O histórico do caso (`ortho_events`, que o
  dentista lê) deixou de carregar o valor da contenção, inclusive o já gravado.
  No app: `CASE_SELECT` embute `terms:…` (`CASE_TERMS_EMBED`; para o dentista
  vem vazio → `terms_visible = false`), o selo do prontuário
  (`loadOrthoClientBadge.moneyVisible`) e a lista de casos escondem o valor,
  `ORTHO_MONEY_VIEW_ROLES` ganhou `clinical_coordinator`, e `permissions.ts`
  espelha a 0331 (Recepção/Franqueado fora da capacidade de baixa).
- **R11 — evolução no Desenvolvimento Clínico.** `clinical_progress_notes`
  ganhou `ortho_maintenance_id`; `ortho_save_evolution` chama
  `_ortho_mirror_evolution`: texto "Ortodontia — manutenção N realizada em …
  / Fio/arco / Observações / Próximo passo"; anotação aberta é atualizada;
  trancada (0315) ganha **adendo** com motivo; atendimento que já tem a
  anotação de quem atendeu recebe a evolução como adendo dela (uma por
  atendimento); vazia não gera; nada se apaga.
- **R12 — a tela do ortodontista.** `casos/[id]/page.tsx` mostra
  `AlertasDaAnamnese` (só Dentista/Coordenador/Gerente/Admin, a régua do
  prontuário) e os botões **Planos de tratamento** (`?aba=plano`) e
  **Desenvolvimento clínico** (`?aba=desenvolvimento`).
- **Achado no ensaio (defeito da 0329), corrigido na 0332:**
  `_ortho_complete_maintenance` quebrava com `record "v_rate" is not assigned`
  quando o caso não tinha procedimento de manutenção (nem na configuração) —
  e a agenda chama essa função ao concluir o atendimento. Agora o repasse
  nasce com zero (regra O5).

**Conferido:** `check-migrations 0332` OK; `migrar:teste` aplicou (216 tabelas,
656 funções) e a 0332 foi **reaplicada** por cima sem erro (conferência
1·0·0·1·1·1·0); ensaio em transação desfeita **30/30**, desta vez **com a
regra de linha valendo** (`set local role authenticated`, como a API): o
dentista vê o caso e não vê a irmã, as cobranças nem a configuração; o embed
vem vazio; Coordenador e Recepção veem; Coordenador não dá baixa; a evolução
nasce, atualiza, vira adendo nos dois casos; a entrega lê a irmã e o histórico
sai sem valor; editar grava na irmã; sem login nada executa. `npm run
verificar`, `npm test`, `npm run lint`: ver a entrada da sessão no `CLAUDE.md`.
**NÃO visto na tela.** ✅ **0332 APLICADA NA PRODUÇÃO** em 28/10/2026 (o dono
rodou; conferência 1·0·0·1·1·1·0, como esperado) e só então o push `a2ee907`
saiu — a ordem importava porque o app desta versão **lê `ortho_case_terms`**
(embutida em `CASE_SELECT`, no selo do prontuário e na proposta).

**Roteiro para o dono testar no treino:**

1. Entrar como **Dentista** (ortodontista de um caso): abrir a ficha do caso
   — sem mensalidade, sem bloco Mensalidades, sem valor da contenção; no
   prontuário, o cartão Ortodontia sem "R$ …/mês" e sem "em atraso"; a lista
   de casos sem valor; o Termo não abre.
2. Ainda como Dentista: **Registrar** a evolução de uma manutenção (fio,
   observações, próximo passo) → abrir o prontuário, aba **Desenvolvimento
   Clínico**: a anotação "Ortodontia — manutenção N…" assinada por ele.
   Corrigir a evolução no mesmo dia → a mesma anotação muda. Num atendimento
   já concluído → aparece como **adendo**.
3. Na ficha do caso: os **alertas da anamnese** no alto (paciente com alergia
   marcada na anamnese) e os botões **Planos de tratamento** e
   **Desenvolvimento clínico** abrindo a aba certa.
4. Entrar como **Coordenador**: vê a mensalidade, o bloco Mensalidades e a
   tela Mensalidades (sem botões de baixa).
5. Caso sem procedimento de manutenção: concluir uma manutenção (pela
   evolução ou pela agenda) funciona e o Repasse mostra a linha com zero.

**Próximas etapas (aprovadas):** ORTO7 (indicação na avaliação, proposta
ortodôntica no plano, "quem inicia", prazo como referência — 0333), ORTO8 (do
Comercial ao caso — 0334), ORTO9 (mensalidades por lote — 0335).

### ORTODONTIA — decisões O1/O2/O3 (28/10/2026, v0.363.0, migração 0331)

O dono respondeu às três perguntas abertas do módulo (ORTO-PLANO §4):

- **O1 — contenção.** *"A mensalidade é cobrada até a entrega das contenções.
  Quando for entregue as contenções o tratamento será considerado finalizado,
  e a partir daí entra como acompanhamento ortodôntico… deve ter como
  configurar se será ou não cobrado as contenções no final do tratamento e se
  for cobrado terá alguma condição especial."*
- **O2 — baixa.** *"Gerente da unidade e Financeiro. A recepção apenas
  visualiza a situação do cliente para ajudar tanto o gerente quanto o
  financeiro."*
- **O3 — atrasado.** *"Mantém, mas ao mostrar se está atrasado ou em
  tratamento deve aparecer a quantidade de faltas do paciente, assiduidade no
  tratamento. Conforme o cliente falta o prazo vai se estendendo."*

**O que mudou (0331 + código):**

- ⚠️ **`contencao` MUDOU DE SENTIDO**: deixou de ser "fase ativa sem
  cobrança" e virou **"tratamento finalizado (contenções entregues), em
  acompanhamento"**. `finished_at` = `retainer_delivered_at` = data da entrega;
  `finalizado` = **alta** (`discharged_at`). O Painel conta como finalizado
  quem entregou (`isFinished` = `contencao` ∪ `finalizado`); `caseTimeliness`
  compara a entrega com a previsão; em acompanhamento não se pede agendamento
  nem se conta atraso (só o controle/reavaliação vencida). Quem já estava em
  `contencao` antes da 0331 recebeu `finished_at` = data da última alteração.
- ⚠️ **A contenção é cobrável**: `ortho_settings.retainer_charge_enabled /
  retainer_fee_cents / retainer_terms` (cascata), copiados para
  `ortho_cases.retainer_*` ao abrir (`ortho_create_case` ganhou 3 argumentos
  com `default null`; `ortho_update_case` e `ortho_save_settings` idem —
  assinaturas antigas DERRUBADAS). `ortho_deliver_retainers(case, date,
  charge, amount, reason)` faz a entrega: status, datas, cancela mensalidades
  seguintes e previstas, gera `ortho_charges` com **`kind = 'contencao'`**
  (unicidade passou a `(case_id, reference_month, kind)`), marca o controle
  em `next_reevaluation_date`. `ortho_set_status('contencao')` delega.
  A conta 1.1.04 foi **renomeada** "Ortodontia — mensalidades e contenções";
  o razão descreve "Contenção ortodôntica MM/AAAA".
- ⚠️ **`ortho_can_settle` = Admin, Franqueadora/Rede, `finance_franchisor`
  (a 0329 o esquecia no banco), `unit_manager`.** Recepção e Franqueado saíram
  da guarda e da matriz (`delete` com `where`). No app: `canSettleOrtho`
  (baixa) ≠ `canViewOrthoMoney` (baixa ∪ Recepção/Franqueado só leitura). A
  tela Mensalidades abre para a Recepção **sem botões**.
- ⚠️ **As faltas prorrogam**: `ortho_cases.extension_days` = faltas ×
  intervalo, recalculado pelo gatilho `ortho_maintenances_extension` (insert/
  delete/update de status) e somado em `planned_end_date` pelo
  `ortho_case_before_write`. Marcar falta (tela ou agenda `no_show`) chama
  `ortho_plan_maintenances`, que acrescenta a vaga no fim. **A falta fica
  registrada**: cancelar o agendamento de uma falta só solta o agendamento;
  "prevista" a partir de "faltou" é *desfazer* (engano). `attendance()` em
  `regras.ts` dá realizadas, faltas, % e dias de prorrogação; ficha, lista,
  Painel (drills de no prazo / atrasados / faltas) mostram.
- **Termo e proposta** (`orthoClauses`): mensalidade até a entrega; entrega
  = finalizado + acompanhamento; contenção cobrada (valor + condição) ou
  incluída; cada falta prorroga N dias; assiduidade registrada.
- **Achado no ensaio, corrigido na própria 0331:** `ortho_plan_maintenances`
  calculava o próximo `seq` só entre as não canceladas → reabrir um caso depois
  da entrega (que cancela as previstas) violava `(case_id, seq)`. Agora o
  `seq` conta todas.

**Conferido:** `check-migrations 0331` OK; `migrar:teste` aplicou no treino
(215 tabelas, 653 funções) e a 0331 foi **reaplicada** por cima sem erro
(idempotente; conferência 1·6·3·1·0·1·1). **Ensaio no treino, transação
DESFEITA, 37/37** (`scratchpad/ensaio-orto-0331.mjs`, fora do repositório):
matriz sem Recepção/Franqueado; configuração da contenção na cascata; caso
nasce com a cópia; falta pela tela → +30 dias e vaga no fim, desfazer zera;
falta pela agenda → +30, cancelar o agendamento mantém a falta; Recepção vê a
mensalidade e NÃO dá baixa nem gera; Gerente e Financeiro da Franqueadora dão;
entrega (Recepção recusada) → `contencao`, `finished_at` hoje, controle em 6
meses, cobrança da contenção R$ 350,00 vencendo hoje com a condição nas notas,
razão 1.1.04 `open` "Contenção ortodôntica", mês seguinte cancelado,
previstas canceladas, cliente segue em ortodontia, não gera mais mensalidade,
entregar de novo recusa; alta → `discharged_at`, cliente sai; reabrir limpa;
editar troca a contenção; sem login nada executa. `npm run verificar`,
`npm test`, `npm run lint`: ver a entrada da sessão no `CLAUDE.md`.
**NÃO visto na tela.** ✅ **0331 APLICADA NA PRODUÇÃO** em 28/10/2026 (o dono
rodou; conferência 1·6·3·1·0·1·1, como esperado) e só então o push
`a652f8c` foi feito — a ordem importava porque o app desta versão exige as
assinaturas novas de `ortho_create_case`/`ortho_update_case`/
`ortho_save_settings`.

**Roteiro para o dono testar no treino (além do da ORTO1):**

1. Ortodontia → Configuração: ligar "Cobrar a contenção", R$ 350,00, condição
   "em até 3x sem juros" → Salvar.
2. Novo caso: o bloco "A contenção" já vem preenchido; abrir em tratamento.
3. Ficha do caso: marcar uma falta (ícone de calendário) → "término previsto
   … + 30 dias pelas faltas", assiduidade, uma manutenção a mais no fim.
4. Como Recepção: Mensalidades abre sem botões; na ficha, sem "Dar baixa".
5. Como Gerente: Gerar mensalidades → Dar baixa.
6. Ficha → **Entregar contenções** (cobrar, R$ 350,00) → situação "Em
   acompanhamento", Mensalidades mostra a linha "Contenção", DRE 1.1.04
   "Ortodontia — mensalidades e contenções"; Painel conta 1 finalizado.
7. Termo (botão Termo): cláusulas da entrega, da contenção e das faltas.
8. **Dar alta** → "Alta"; cartão do prontuário some.

### ORTODONTIA — ORTO1, o módulo inteiro (27/10/2026, v0.361.0, migração 0329)

Pedido do dono: *"criar o módulo de ortodontia… acompanhar todos os clientes
em tratamento ortodôntico… receita própria na DRE… mensalidade que não é
procedimento… o ortodontista recebe por manutenção realizada… acordos na
proposta e no contrato… acesso por função."* Plano, desenho e decisões
O1–O6 em `docs/ortodontia/ORTO-PLANO.md`.

**O desenho em uma frase:** cada paciente de ortodontia vira um **caso**
(`ortho_cases`, ORT-000001) com cronograma de **manutenções**
(`ortho_maintenances`), **mensalidades** (`ortho_charges`) e histórico
(`ortho_events`). Só um caso aberto por paciente.

**O que a equipe vê:** menu **Ortodontia** → Painel (números clicáveis, por
unidade para a rede), **Atenção** (a tela da Recepção: sem agendamento,
vencida, faltou, aguardando início, reavaliação vencida, pedido clínico,
término atrasado, mensalidade atrasada), Casos, Novo caso, a ficha do caso
(cronograma + evolução + mensalidades + indicações + histórico + Termo para
imprimir), Mensalidades, Configuração (cascata). Cartão **Ortodontia** no
prontuário e bloco **Condições do tratamento ortodôntico** no orçamento
impresso quando a opção tem procedimento de Ortodontia.

**Decisões de desenho que valem daqui em diante:**

- ⚠️ **A AGENDA LIGA SOZINHA** (`ortho_appointment_sync`, gatilho blindado em
  `appointments`): agendamento do paciente COM O ORTODONTISTA do caso (sessão,
  início, retorno) → manutenção prevista mais próxima (±45 dias) ou extra.
  `completed` → realizada (+ repasse); `no_show` → faltou; `cancelled` →
  prevista. Ao mexer nos status do agendamento, lembrar deste gatilho.
- ⚠️ **O REPASSE DO ORTODONTISTA ENTRA EM `provider_payouts`**: `session_id`
  passou a aceitar NULO e a linha aponta para `ortho_maintenance_id` (check:
  exatamente uma origem). `close_payout_month` não muda. Quem ler
  `provider_payouts` esperando `session_id` sempre preenchido precisa tratar o
  nulo (a tela de Repasses não lê a sessão — conferido).
- ⚠️ **A MENSALIDADE É UM LANÇAMENTO SÓ NO RAZÃO** (`ortho_charge_ledger`,
  conta `1.1.04 Ortodontia — mensalidades`): `open` na competência (DRE),
  `settled` + `cash_date` na baixa (fluxo realizado), volta a `open` ao
  desfazer, `cancelled` ao cancelar. Duas linhas (como as parcelas) fariam a
  DRE contar duas vezes — ela exclui liquidação só pelo NOME
  `receipt_cash`/`payable_cash` (0226). Limite v1: a mensalidade em aberto
  NÃO entra na projeção do fluxo de caixa nem na conciliação (ORTO4).
- ⚠️ **Só `em_tratamento` gera mensalidade** (O1): contenção e aguardando
  início não cobram. Finalizar/interromper/contenção cancela os meses
  seguintes.
- ⚠️ **Permissões novas SEMEADAS na matriz pela 0329** (lição da 0294):
  `modulo.ortodontia`, `modulo.ortodontia.painel`, `acao.ortodontia.gerir`,
  `acao.ortodontia.evoluir`, `acao.ortodontia.financeiro`. A Recepção nasce
  SEM o Painel e COM as mensalidades (O2 — decisão deixada para o dono).
- ⚠️ **As regras moram em `src/lib/ortodontia/regras.ts`** (25 testes):
  atrasado = término previsto + tolerância (O3); manutenção vencida = prevista
  há > 7 dias sem agendamento (O4); origem do paciente na ordem Indica → Riso+
  → Empresarial → indicação → unidade. O banco espelha o que precisa
  (`ortho_can_*`, `ortho_plan_maintenances`).
- ⚠️ **O orçamento lê a especialidade** (`/ortod/i` em `procedures.specialty`)
  para decidir se imprime as condições. Renomear a especialidade "Ortodontia"
  para algo sem "ortod" apaga o bloco.

**Conferido:** `check-migrations 0329` OK; `migrar:teste` aplicou a 0329 no
treino sem erro (215 tabelas, 649 funções) e **o dono rodou na PRODUÇÃO em
27/10/2026 com a conferência no esperado**; `npm run verificar` verde (build
do zero + tipos); `npm test` verde (2.903 testes); `npm run lint` zero.
**Ensaio no treino, transação DESFEITA, 35/35:** recepção não abre caso;
caso ORT-000001 em tratamento com 12 previstas; segundo caso recusado;
agendamento com o ortodontista liga sozinho à prevista mais próxima →
concluir = realizada + repasse em `provider_payouts` (R$ 0,00 — o treino não
tem tabela de repasse para o procedimento; a regra do zero vale), concluir de
novo não duplica; falta → faltou; gerar mensalidade → 1.1.04 `open` e a DRE
do mês mostra R$ 189,90; baixa → `settled` com `cash_date` (fluxo realizado);
desfazer → `open`; outro dentista não registra evolução, o ortodontista sim;
recepção dá baixa (O2) mas não finaliza; finalizar cancela previstas e o mês
seguinte (razão `cancelled`) e o cliente deixa de ser "em ortodontia"; sem
login nada executa. Roteiro em `scratchpad/ensaio-orto.mjs` (fora do repositório).
**NÃO visto na tela:** nenhuma tela foi aberta nesta sessão (o treino não tem
caso e não quis criar agendamento com profissional real). **Roteiro para o
dono testar no treino:**

1. Admin → Administração → Permissões: conferir as 5 permissões de Ortodontia.
2. Ortodontia → Configuração: mensalidade padrão, intervalo, procedimento da
   manutenção (um procedimento de Ortodontia com tabela de repasse).
3. Ortodontia → Casos → **Novo caso**: um paciente de teste, com um dentista
   de teste como ortodontista, "aparelho já instalado" marcado → a ficha abre
   com o cronograma.
4. Agenda: agendar sessão de tratamento do paciente com esse dentista → na
   ficha do caso a manutenção vira **Agendada**; concluir o atendimento →
   **Realizada**; Financeiro → Repasses mostra a linha do ortodontista.
5. Mensalidades → **Gerar mensalidades do mês** → **Dar baixa** → DRE da
   unidade mostra "Ortodontia — mensalidades"; fluxo de caixa mostra a entrada.
6. Atenção: tirar o agendamento → o paciente aparece em "Sem próximo agendamento".
7. Orçamento impresso de um plano com procedimento de Ortodontia → bloco
   "Condições do tratamento ortodôntico".

**Próximas etapas (plano §3):** ORTO2 avisos no sino; ORTO3 indicadores de
Metas pelo caso; ORTO4 ASAAS + projeção do fluxo; ORTO5 abertura automática
no fechamento da venda. **AP69** (Riso+ e Empresarial fora do razão) segue
aberto — a ortodontia entrou no razão de propósito.

### PRINT COM A LISTA ABERTA — "CAPTURAR COM TEMPO" (23/09/2026, v0.273.0 e v0.274.0, sem migração)

Pergunta do dono: *"quando quero fazer a captura de uma tela e quero mostrar
caixa de seleção aberta não consigo"*. **Entreguei errado na primeira vez, e
o teste dele achou no mesmo dia** — o registro fica assim de propósito.

**O que eu vi (certo, mas só metade):** para fotografar, o navegador exige um
clique e mostra o aviso de permissão; os dois fecham qualquer lista aberta.
Entreguei a contagem (0.273.0) e a lista continuou sem aparecer.

**O que faltava (a causa de verdade):** a captura de **aba** copia o *desenho
da página*, e **a lista aberta não é desenho da página** — o sistema
operacional a desenha por cima, em janela própria. Ela não está na aba, então
**não entra na foto por mais tempo que se espere**. Tempo resolvia o
fechamento; não resolvia a ausência.

**A correção (0.274.0):** a captura com tempo pede a **TELA INTEIRA**
(`displaySurface: "monitor"`), onde a lista existe. E, como a pessoa ainda pode
escolher "aba" na janela do navegador, a função **devolve o que foi escolhido
de fato** (`getSettings().displaySurface`): escolheu aba, o sistema avisa que o
print saiu sem a lista e diz o que fazer. **Sem essa régua, o sintoma voltaria
a ser "não funciona".**

**A segunda causa era a tela, não o código:** era um *interruptor* que
precisava ser ligado antes de capturar, e o próprio dono capturou sem
perceber que precisava ligá-lo (*"está muito confuso"*). Virou o botão
**Capturar com tempo**, que faz a coisa inteira. **Opção que depende de a
pessoa lembrar de ligar é opção que não existe.**

Na tela: contagem grande no alto (*"Abra agora o que você quer mostrar"*) que
some antes do obturador para não sair na foto; linha fixa de ajuda ao lado dos
botões; passo a passo numerado em *Como usar o print*. **8 segundos**, não 5 —
entre clicar em *Compartilhar* e ter a lista aberta há mover o mouse e achar o
campo.

Evidências **EV-112 a EV-116**. Manual §9.4 refeito (a explicação da 0.273.0
estava errada). Os dois testes novos foram provados quebrando o código de
propósito antes de valer.

**A lição, que é a mesma da régua:** eu conferi que a contagem acontecia e
conclui que o caso estava resolvido. **Conferi o meu mecanismo, não o
resultado que o dono pediu** — e o que ele pediu era ver a lista no print.

### A SALA DE ESPERA ACOMPANHA O TRABALHO CLÍNICO (23/09/2026, v0.272.0, migração 0270)

Relato **OC-00075** (Coordenador Clínico): *"não apertei na caixinha de CHAMAR
e fui direto para o atendimento... a caixinha 'em espera' não seguiu para 'em
atendimento'"*.

**O sistema fazia o combinado — e o combinado tinha um preço que só aparece no
uso.** Quem movia "em espera → em atendimento" era só o botão **Chamar**.
Pulado ele: o paciente fica marcado como esperando para sempre, o alerta de
espera longa dispara, os indicadores de tempo mentem e — o pior — **o
atendimento não pode nem ser concluído**, porque concluir exige ter chamado
(`NOT_CALLER`). O profissional fica preso num estado que não sabia que
precisava criar.

**Decisão do dono (23/09/2026), a mesma lógica da 0269:** o estado anda pelo
TRABALHO, não por um clique extra.

- **O primeiro ato clínico chama** — gravação, anamnese, foto ou consideração.
  **Abrir a tela não**: olhar uma ficha para conferir um dado não é atender, e
  mover estado por curiosidade criaria um desfazer para alguém.
- **Enviar ao Planejamento / Concluir a reavaliação encerram** o atendimento.

**Três cuidados que a função do banco carrega:**

1. **Só quem está EM ESPERA.** Atendimento sem check-in não é esquecimento do
   Chamar: é gente que não passou pela recepção — e o check-in é quem move a
   FASE (1→2). Chamar por cima pularia a passagem em silêncio.
2. **A mesma regra do botão** (H1.4): quem não podia chamar pelo painel também
   não chama escrevendo na ficha. Não se inventa permissão.
3. **Nunca derruba o ato clínico.** `start_clinical_attendance` devolve
   `chamado` / `sem_espera` / `nao_permitido` em vez de levantar erro — o
   registro da consulta vale mais que o estado da sala de espera. E a chamada
   acontece **depois** da escrita: ato recusado (sem consentimento, tipo
   inválido) não chama ninguém. *Eu tinha colocado antes, e corrigi ao reler.*

**Provado no treino com dois logins reais** (`prova-0075.mjs`, 8/8), no caminho
exato do relato: recepção faz o check-in → o Coordenador pula o Chamar e
escreve na ficha → vira "em atendimento" com `called_by` dele (que é o que lhe
permite concluir) → o envio ao Planejamento encerra.

⚠️ **Migração 0270 pendente na produção.**

### RESPONDER VÁRIOS RELATOS DE UMA VEZ (23/09/2026, v0.271.0, sem migração)

Pedido do dono: *"tem vezes que um usuário cria vários relatos de uma mesma
tela ou de mesmo tema, ou vários usuários relatam o mesmo problema — deve ter
como selecionar e solicitar o conjunto de alterações, ou simplesmente responder
todos ao mesmo tempo"*.

**Duas ações sobre a mesma seleção**, e é de propósito que estejam juntas: o
caminho real é *pedir a correção do conjunto → receber → responder o conjunto*.

- **Responder juntos** — a mesma mensagem, situação e versão em todos os
  escolhidos. **Sem vínculo entre eles** (decisão do dono): cada relato continua
  sendo o da pessoa que o abriu, ela lê a resposta na dela, e reabrir um não
  mexe nos outros.
- **Pedir a correção do conjunto** — `montarBriefingDoConjunto` (7 testes) junta
  N relatos num texto só. ⚠️ **O conjunto não é a soma dos textos:** cada relato
  vai inteiro, mas as instruções finais aparecem **uma vez**, no fim — repetidas
  N vezes viram ruído e quem lê para antes do terceiro. Antes dos blocos vai o
  que só existe no conjunto: quantos são, de que telas vieram e **quantas
  pessoas** relataram (um relato de cinco pessoas não é cinco relatos de uma).

**Um por vez, pela mesma porta da resposta individual.** Um `update ... in (...)`
seria mais rápido e erraria em três pontos: não gravaria a mensagem na conversa,
não exigiria resposta para encerrar (`ANSWER_REQUIRED`) e não trataria o relato
do **treino**, que vive no outro banco. Ambientes misturados são permitidos
(decisão do dono) — cada um é resolvido no banco dele.

**O que não foi feito volta dito, relato por relato** (a lição do §0): o lote
devolve `feitas` e `pulados` com o código e o motivo de cada um.

**A seleção atravessa abas e filtros**, e é derivada de TODOS os relatos, não da
lista visível — filtrar depois de escolher não pode fazer o escolhido sumir do
lote em silêncio.

**Provado no treino duas vezes:** pelo caminho do banco (3 relatos, mensagem em
cada conversa) e **pela tela** (2 relatos escolhidos → resposta, situação e
versão gravadas nos dois; briefing de 3 relatos com as instruções aparecendo uma
única vez).

### O FUNIL E A SALA DE ESPERA PASSARAM A SE FALAR (22/09/2026, v0.270.0, migração 0269)

Relato **OC-00073**, com o fluxo inteiro descrito pelo dono: a recepção agenda,
confirma, recebe e coloca **em espera**; o consultor vê isso no cartão, inicia a
apresentação (o cliente vira **em atendimento** na tela dela) e encerra (vira
**concluído**).

**O pedido tinha três partes, de naturezas diferentes** — e medir isso antes
mudou o que foi feito:

1. **"A recepção não vê o Comercial" — já era assim.** O módulo é liberado só
   para consultor, assistente, gerente e franqueado.
2. **"O consultor não vê o Atendimento" — era configuração, não código.** Mas
   com uma pegadinha: **a matriz de permissões TINHA uma linha gravada**
   liberando aquele menu, nos dois bancos. Linha de banco ganha de padrão de
   código, então mudar `permissions.ts` sozinho **não teria efeito nenhum**. A
   0269 apaga a linha (destrutivo declarado); o padrão mudou junto, para os
   próximos.
3. **As duas telas não se falavam — o trabalho de verdade.**

**Decisões do dono (22/09/2026):** cada estado tem UM dono (a recepção manda no
"em espera"; o consultor, no "em atendimento" e no "concluído") e
cancelado/perdido **também encerram** o atendimento — a apresentação acabou,
mesmo sem venda, e deixar o cliente na sala faria a recepção cobrar um
atendimento que já terminou.

**Quem move o atendimento é o `update_attendance`**, chamado de dentro do
`commercial_set_stage` — não um UPDATE por fora. Ele já guarda quem chamou,
quem concluiu, a hora, e as travas ("o cliente não pode estar em dois lugares",
"o profissional já está atendendo"). Um segundo caminho para a mesma coisa é
como os dois passam a divergir.

**Dois detalhes que só apareceram ao medir:** a consulta das apresentações
filtrava `starts_at >= agora`, então **a apresentação em andamento sumia do
quadro** justamente quando o cliente estava esperando (a janela agora começa 4h
atrás); e nenhuma das duas telas se atualizava sozinha — o quadro do Comercial
passou a se refazer a cada 45s, só com a aba à vista.

**Provado no treino com dois logins reais** (`prova-funil.mjs`, 9/9): recepção
fez o check-in → consultor moveu o cartão → atendimento virou `in_service` →
marcou apresentado → atendimento `done` e agendamento `completed`.

⚠️ **Migração 0269 pendente na produção.**

### A AGENDA DO COMERCIAL ONLINE É DELE, NÃO DA UNIDADE (22/09/2026, v0.269.0, migração 0268)

Relato **OC-00072**: *"por ser um atendimento online não depende exclusivamente
do atendimento da unidade... o consultor pode atender diversas unidades por
trabalhar de maneira remota"*.

**Buraco, não regra — e o próprio código provava.** A apresentação comercial já
era tratada como diferente em **três** pontos (não ocupa sala, ignora o almoço,
não conta cadeira). Faltava o quarto: ela ainda era recusada fora do horário da
unidade e nos dias em que a unidade fecha. Ninguém nunca escreveu que deveria
ser assim; a configuração da agenda (0043) nasceu pensando em cadeira e sala,
que é justamente o que o online não usa.

**A forma é a cascata de sempre** (SLA, preços, taxas): `online_agenda_settings`
com `user_id` nulo = padrão da REDE, `user_id` preenchido = jornada daquele
consultor. **Colunas anuláveis na linha do consultor**, pela lição da 0230 — com
NOT NULL + default a exceção nasceria congelada e a rede nunca mais a alcançaria.
Padrão semeado mais largo que o da unidade (**08h–20h, seg–sáb**): quem atende
remoto alcança o cliente fora do horário comercial.

**Decisões do dono (22/09/2026):** cascata rede → consultor; continuam
bloqueando apenas as **férias do próprio consultor** e o **fechamento que o
alcance**; configuram **Admin Master e Franqueadora** (o consultor não muda a
própria jornada — quem fecha a própria agenda sem ninguém ver some do funil sem
explicação).

**A régua da tela é a MESMA do servidor.** A lista de horários do diálogo também
passou a sair da jornada — senão o sábado do consultor não apareceria para
escolher e o servidor aceitaria algo que a tela não oferece.

**Provado no treino com o sistema rodando:** apresentação marcada para **domingo
27/09 às 21:00** (a unidade não abre domingo e fecha às 18h), com a lista de
horários indo até 21:45. **Contraprova no mesmo domingo:** tipo Retorno
(presencial) continuou recusado — *"A unidade não atende neste dia da semana."*

⚠️ **Migração 0268 pendente na produção.**

### A FAIXA DE GRAVAÇÃO SAI DO CAMINHO (22/09/2026, v0.268.0, sem migração)

Relato **OC-00069**, no dia seguinte à entrega da gravação automática: *"o pop-up
de gravação fica em cima da tela da avaliação clínica e não tem como mover"*.
**O defeito era meu desenho de ontem** — a faixa nascia larga (`inset-x` inteiro,
centralizada) justamente sobre a faixa do rodapé onde moram os botões de ação
das telas clínicas.

**O que NÃO podia mudar:** a decisão de 21/09 dispensou o consentimento formal
do áudio, mas em troca a gravação nunca é escondida. Então a faixa **encolhe e
se move — não fecha**. Encolhida (182 px em vez de 448), ela ainda mostra o
ponto vermelho piscando e o tempo correndo.

- **Nasce no canto** de baixo à direita, estreita.
- **Arrasta pela alça**, não pelo corpo: arrastar pelo corpo faria o clique em
  "Parar e salvar" virar arrasto por engano — e parar é o que mais importa
  acertar ali.
- **Lugar e tamanho ficam guardados no navegador** (conveniência de quem usa,
  não dado do sistema), sempre em `try/catch`: em janela anônima o
  `localStorage` levanta erro, e uma preferência de canto não pode derrubar uma
  gravação.
- **`limitarNaJanela` (4 testes)** impede a faixa de sair da tela ao arrastar e
  a traz de volta quando a janela encolhe — senão a posição de ontem, no monitor
  grande, esconderia o botão de parar no notebook de hoje.

**Conferido no treino com o sistema rodando:** arrastada de (1064,664) para
(250,150), encolhida, e **a gravação seguiu correndo (00:45) ao trocar de tela**,
salvando 848 KB na ficha.

### A GRAVAÇÃO DA CONSULTA CUIDA DE SI MESMA (21/09/2026, v0.267.0, sem migração)

Relato **OC-00060** (Coordenador Clínico). A razão dada pelo dono é o que
organizou o desenho: *"como está agora corre o risco de o avaliador esquecer de
ligar o gravador"* — e sem áudio não há transcrição nem resumo, que é o que
alimenta o planejamento. **Gravador que depende de memória humana falha
justamente no dia cheio.**

**Não era defeito — era ausência de automatismo.** A trava que existia e
precisava ser conferida antes era outra: o consentimento.

**A decisão de regra (dono + jurídico dele, 21/09/2026):** o **áudio da
avaliação e da reavaliação** não depende do consentimento registrado. Foto,
exame, vídeo, documento e anamnese continuam exigindo, e o áudio fora dessas
fases também. A exceção virou **função pura com teste**
(`dispensaConsentimento`, 7 casos) em vez de um `if` no meio da ação: dispensa
de LGPD espalhada em código cresce sozinha. Está registrada no **CLAUDE.md §6**
com data e autoria — regra que muda sem rastro vira mistério em dois meses.

**Onde a gravação mora: na barra de cima.** Foi a escolha do dono entre as duas
possíveis, e é a única que cumpre o pedido ao pé da letra — a consulta inteira
é trocar de tela (ficha, anamnese, fotos), e um gravador preso à tela seria
cortado em pedaços a cada clique de menu. **Provado no treino: a gravação
atravessou a navegação** (avaliação → prontuários) com o tempo correndo.

**Começa no clique de "Chamar"**, e não na abertura da tela seguinte, por uma
razão do navegador: `getUserMedia` só pergunta pela permissão do microfone a
partir de um gesto da pessoa. Para ao concluir o atendimento (pelos três
caminhos: conclusão simples, parcial e desistência), com **rede de segurança**
— de minuto em minuto pergunta ao banco se o atendimento ainda está aberto,
porque o "concluir" pode ser clicado em outra aba — e **teto de 2 horas**, que
salva o que gravou em vez de gravar a noite inteira.

**Um caminho só:** o gravador antigo de cada tela (`audio-recorder.tsx`) foi
**removido**. Mantê-lo deixaria o Coordenador gravar pela barra e pela tela ao
mesmo tempo, gerando dois arquivos com metade da conversa cada.

**Permissão negada agora FALA:** *"a consulta NÃO está sendo gravada"*, em vez
de silêncio com cara de normalidade.

### AGENDAR: PROCURAR O PACIENTE DIGITANDO (21/09/2026, v0.266.0, sem migração)

Relato **OC-00063** (recepção de Londrina): ao agendar só havia uma lista pronta
para rolar. O dono confirmou o peso: *"em uma clínica com mais de mil clientes
cadastrados isso fica inviável"*.

**O relato era a ponta.** Lendo o código, a tela da agenda carregava a lista com
**`.limit(300)`** e o agendamento a oferecia como se fossem todos: numa unidade
com mil cadastros o paciente procurado **podia não estar ali, calado**. Quem
está no balcão conclui que a pessoa não tem cadastro — e cadastra de novo, que
é como nasce prontuário duplicado. O mesmo corte tinha um segundo efeito
escondido: abrir a agenda por um aviso (`?cliente=…`) **não pré-selecionava** o
paciente se ele fosse o 400º em ordem alfabética, e o agendamento abria vazio
sem dizer por quê.

**O conserto reusa o que já existia**: `search_clients` (0251), a mesma busca do
Ctrl+K, que já sabe procurar por nome, código e CPF e já é filtrada pela RLS.
Escrever uma segunda busca aqui criaria duas réguas que um dia discordam. O que
a ação nova acrescenta é o recorte por **unidade** — agendamento é da unidade, e
oferecer cliente de outra seria oferecer erro. **Sem migração.**

Os 300 viraram **50**, declarados no código como "só o começo" — eles existem
para a unidade pequena continuar escolhendo sem digitar, como antes.

**Conferido no treino, com o sistema rodando** (não só no código): busca por
nome, por código (`CBE-00004`), por CPF (`345345`), cliente de outra unidade
recusado, a escolha carregando a fase e o resto do formulário, e o botão
"trocar de cliente" — caminho que a lista antiga nem permitia — sem quebrar.

### MODO ESCURO: A LETRA VOLTOU A APARECER (21/09/2026, v0.265.0, sem migração)

Dois relatos no mesmo dia — **OC-00053** (opções da caixa de seleção invisíveis)
e **OC-00061** (a agenda ilegível no escuro). O dono achou que fossem o mesmo
defeito; são a mesma **família** (cor escolhida para um tema, aplicada no
outro), com causas diferentes.

**OC-00053 — quem desenha a lista do `<select>` é o NAVEGADOR.** O sistema
trocava o tema pela classe `.dark` e **nunca declarava `color-scheme`**. Sem
isso o navegador desenha a listinha com o fundo claro do sistema operacional, e
a letra, que herda a cor do nosso tema, é quase branca. Branco sobre branco. Uma
linha em `globals.css` conserta a família inteira dos controles nativos: lista
do select, calendário do campo de data, barra de rolagem e autofill.

**OC-00061 — a agenda pintava mancha de papel branco.** `STATUS_STYLES` fixava
`bg-sky-50` e companhia, e o texto do cartão **não declara cor**. Medido no
navegador, pixel a pixel: **contraste 1.06** (1.0 é "cores idênticas"). Depois
do conserto, **5.9 a 11.8** — o mínimo recomendado para texto é 4.5.

**O defeito foi procurado no sistema inteiro**, não só onde o relato apontava:
**25 pontos** tinham mancha clara com letra herdada; 20 foram corrigidos com o
par escuro, 2 ganharam cor de letra, 1 é página de impressão (papel branco) e 1
foi declarado legítimo na própria linha (`tema-ok:`). Os outros **226 casos**
com letra escura declarada **não** foram tocados: são legíveis, só mais claros.

**Preso por teste** (`tema-escuro.test.ts`), e a régua foi provada quebrando a
agenda de propósito. **A primeira versão dela NÃO disparou** — olhava as linhas
vizinhas, e num mapa de estilos a vizinha é outro status, com o `dark:` dela.
Corrigida antes de valer: mais uma da série do §0d.

**De quebra, a varredura de telas explicou-se:** as 6 falhas de ontem eram os
usuários de teste do treino em **modo portal** (sem o ambiente "sistema"
liberado), não permissão errada no código — conferido entrando como Gerente e
Recepcionista no treino.

### RESPONDER UM RELATO VOLTOU A FUNCIONAR (21/09/2026, v0.264.0, migração 0267)

Achado do dono: em `/problemas`, responder ou mudar a situação devolvia **"Você
não tem permissão para isto."** — com ele sendo Admin Master, **nos dois
ambientes**. Estava assim **desde a 0264 (19/09)**: responder pela tela nunca
funcionou depois daquela entrega.

**A causa, medida e não deduzida.** Sob o login dele, `is_admin_master()`
devolvia `true` e mesmo assim `answer_system_report` recusava. A recusa vinha de
dentro, em `answer_system_report_como`, que perguntava o **papel da requisição**
(`mirror_writer_role()`) para saber por qual porta a chamada entrou — e o papel
continua `authenticated` quando uma função chama outra, **inclusive em security
definer**. A porta legítima batia na própria trava.

**Mais uma da série do §0d:** a régua media uma coisa *parecida* com a que
importava, e respondeu "não" com confiança.

**A separação certa já existia e não dependia de palpite:** `_como` nunca foi
concedida a `authenticated`. A 0267 tira a trava por papel e deixa o
**privilégio** explícito — inclusive tirando `anon`, que tinha execute por
herança e, sem a trava, poderia responder em nome de um Admin sem estar logado.

Provado no treino, 9 checagens (`prova-responder.mjs`): responde pela tela,
grava o autor certo, encerrar sem resposta continua recusado, a porta do
servidor não abre para usuário logado nem para quem não está logado, e o caminho
produção → treino continua funcionando.

**No mesmo lote, o print que faltava.** Relatando pela tela de Problemas só
havia "outra aba ou janela" e "anexar arquivo" — faltava justamente **"Ir até a
tela do problema"**, que é o caso de quem relata pela lista. O caminho existia
só no painel da boia, porque só ele sobrevive à navegação; agora a página
**entrega** o que já foi escrito (texto e anexos) para a barra da boia e sai de
cena — dois rascunhos vivos acabariam discordando. `levar-relato.ts`, 3 testes.

**Varredura de telas feita** (a boia mora na barra de cima, que está em toda
tela): 101 das 104 telas abriram para o Admin Master. As 6 falhas são de
permissão/dados do treino, sem relação com esta entrega — mas **duas merecem
conferência**: o Dentista não abriu `/estoque` e o Gerente não abriu
`/financeiro/dre`.

⚠️ **Migrações 0266 e 0267 pendentes na produção.**

### A JORNADA ANDA SOZINHA; À MÃO, SÓ O ADMIN (21/09/2026, v0.263.0, migração 0266)

Ordem do dono: *"na jornada do cliente o único que pode forçar o cliente mover
de uma fase é o admin"* + *"mover o cliente na jornada deve ser automático"*.

**O que mudou.** A matriz do `move_client_phase` perdeu tudo o que o sistema já
faz sozinho (1→2, 4→5, 5→6, 5→7, 5→3, 7→6) e ficou só com os **atos**, onde
mover é a consequência do trabalho recém-feito. Mantê-las à mão era oferecer um
atalho para pular justamente o trabalho que as dispara — dava para pôr o cliente
em "Início de Tratamento" sem venda fechada. O botão de mover, no kanban e na
ficha, agora só aparece para o Admin Master.

**A migração é matriz-only.** O corpo da 0266 é o da 0148 copiado verbatim (9
blocos de notificação, que uma reescrita minha já tinha perdido uma vez); a
igualdade fora da matriz foi provada por `diff`.

**Três buracos fechados na mesma entrega** (o dono aprovou: *"Sim, na mesma
entrega"*):
1. **Concluir a reavaliação** (6→7) — botão novo do Coordenador.
2. **Devolver ao Coordenador** (3→2 / 3→6) — botão novo do Planner, com motivo
   obrigatório (≥10 caracteres) que vira o aviso de quem recebe o caso de volta.
3. **Devolver ao Planejamento** (4→3) — **regressão achada medindo, não
   supondo**: `return_commercial_to_planning` move por dentro chamando o
   `move_client_phase`, e o Consultor passou a receber NOT_ALLOWED. O conserto
   **não** foi devolver 4→3 à matriz (aí ele moveria a fase pela API sem reabrir
   o plano, deixando o caso pela metade): a função marca a transação
   (`set_config('risarte.ato', …, true)`) e a matriz reconhece a marca. **O ato
   é autorizado; o movimento cru continua recusado** — provado nos dois sentidos.

**A auditoria passou a dizer se foi trabalho ou se foi mão** (`forcado`), o que
permite descobrir depois que uma fase andou sem o fato que deveria tê-la movido.

**Provado no treino com logins reais** (`prova-jornada.mjs`, 16/16; e
`prova-devolucao.mjs`, 2/2). **A régua errou primeiro**: procurava
`entity_type='client_phase'` e `details.para`, quando a auditoria grava
`client_journey` com `{from,to}` — mais uma da série do §0d.

**O mapa completo de quem move o cliente** (pedido do dono: *"mostre como e
quando o cliente se move em cada etapa"*) está em `docs/JORNADA.md` §4, montado
**perguntando ao banco** função por função, e no manual (Fluxo 2b).

⚠️ **Migração 0266 pendente na produção.**

### ENVIO DO ACESSO, PERFIL E FUNÇÃO PREVISTA (21/09/2026, v0.261.0–0.262.0)

Três pedidos do dono, sem migração:
1. **Mensagem pronta com os dados de acesso** na aba Acesso (copiar / WhatsApp /
   e-mail): endereço, login, senha provisória e TODAS as unidades com a função
   de cada uma. Texto em `mensagem-de-acesso.ts` (puro, 13 testes). A senha só
   entra quando acabou de ser criada/redefinida — o banco guarda o embaralhado,
   e a tela diz isso quando a mensagem sai sem senha. Recém-chegado recebe o
   endereço do TREINO (mandar o link do real que ele não abre seria começar
   errado).
2. **Perfil → Meu cadastro**: a pessoa vê a própria ficha (foto, código,
   unidade, função, regime, contato, endereço, dados pessoais). Só leitura:
   ficha de RH não se autodeclara. Conferido na produção.
3. **Lista de Risartanos**: quem ainda não tem função de ACESSO aparecia como
   "sem função definida" mesmo com a função escolhida no cadastro. Agora sai
   "Unidade · Função (prevista)". ⚠️ **Não observado no ar**: as 4 fichas da
   produção já têm função de acesso. Conferir no próximo cadastro sem acesso.

### QUEM ESTÁ SÓ NO INÍCIO RELATA (20/09/2026, v0.259.1) — achado por teste

Ao provar a régua de visibilidade com um login NÃO-Admin (pedido do dono), a
tela devolveu **307**: a pessoa em modo portal não abria /problemas. Ou seja, o
recém-chegado — que é quem mais tropeça — relatava no treino e não conseguia
acompanhar no sistema real. Corrigido: /problemas e /problemas/OC-xxxxx no
PORTAL_PATHS; a guarda das telas aceita quem está no portal; a **boia** entra na
barra de cima do modo portal; e a unidade do relato vem da FICHA quando não há
unidade ativa. O painel continua fora.

**Provado depois da correção** (login não-Admin, na produção): vê o próprio
relato do treino, **não** vê o de outra pessoa (404 no detalhe), painel barrado
(307). Os relatos de teste foram apagados no fim (EV-076).

### BOAS-VINDAS 3× E OS TEXTOS À VISTA (20/09/2026, v0.260.0, migração 0265)

Pedidos do dono: boas-vindas nos 3 primeiros logins, e os textos automáticos
visíveis em Orientações — *"daqui 2 semanas não vou lembrar mais o que eles
estão recebendo"*.
- **0265:** profiles.welcome_count. Mostra enquanto < 3, **no máximo uma vez por
  dia** (welcomed_at): o sistema não guarda contagem de logins, e contar cada
  abertura do Início gastaria as três no primeiro dia. Quem já tinha visto
  (0263) ficou com a contagem cheia — a equipe atual não recebe de novo.
- **src/lib/textos-automaticos.ts** virou a FONTE dos textos (boas-vindas nas
  duas versões + guia do treino), com negrito desenhado por <ComNegrito>. A
  janela, o guia e a tela de Orientações leem daí — uma cópia em Orientações
  divergiria na primeira correção, e a tela que existe para o dono conferir
  passaria a mentir. 8 testes novos, um deles prendendo o aviso de LGPD do
  treino contra reescritas.
- Em **Administração → Orientações**, bloco *O que o sistema já diz sozinho*, só
  leitura, dizendo QUANDO cada texto aparece.
- **No ar e conferido (20/09):** Orientações mostra os dois textos; a regra dos
  3 acessos provada na produção mexendo só no contador do dono e restaurando.
  ⚠️ A janela é desenhada pelo NAVEGADOR: procurar o texto dela no HTML dava
  sempre "não apareceu" (régua medindo a si mesma, §0d). O que se procura é o
  pedido de desenhar o componente, com as propriedades — está no script do
  arquivo de conferência.

### RELATAR PROBLEMA VALE NOS DOIS AMBIENTES (20/09/2026, v0.258.0, migração 0264)

Pedido do dono: *"relatar problema deve ser independente se o usuário está em
um ambiente de teste ou real"* — com alerta para o Admin, visão consolidada das
solicitações de cada pessoa e relatório consolidado.

**Caminho escolhido (o 3º que o dono propôs):** o relato NASCE onde a pessoa
está (com a captura de tela funcionando no treino) e a visão JUNTA mora no
sistema real. Isso vem de uma assimetria que não se deve mexer: a produção tem
a chave do treino; **o treino não tem a da produção**, e dar uma chave da
produção a um ambiente aberto ao aprendizado valeria mais que a conveniência.

- `src/lib/relatos-do-treino.ts`: lê os relatos do treino com a chave de
  serviço **reaplicando no código a régua da RLS de lá** (Admin vê tudo; cada
  pessoa vê o que relatou), reusando a MESMA consulta e o MESMO montador da
  tela (`carregarRelatos`/`montarRelato`), para as listas não divergirem.
- Lista de Problemas: os dois ambientes juntos, selo **Treino**, ordenados por
  data. Falha ao ler o treino vira aviso na tela (não derruba a lista).
- Detalhe: o relato do treino abre **na mesma tela** do sistema real, com
  conversa e anexos (URLs assinadas do Storage de lá).
- Responder: **0264** parte `answer_system_report` em duas — a porta da tela
  (exige Admin Master, mesma assinatura/retorno da 0257) e
  `answer_system_report_como(..., p_autor)`, só para chave de serviço e só com
  autor Admin Master naquele banco. A regra de negócio continua num lugar só.
  Sem anexo na resposta a relato do treino (o arquivo iria para o outro
  Storage) — a tela avisa e esconde o botão.
- Complementar/reabrir de relato do treino: link para abrir no treino (as
  funções de lá exigem `auth.uid()` de quem relatou).
- Boia: o número soma os dois (server action `contarPendentesDoTreino`, porque
  o navegador não tem — nem pode ter — a chave do treino).

**✅ No ar e conferido (20/09):** relato criado no treino apareceu na lista da
produção com selo, abriu na mesma tela, foi respondido pelo caminho da 0264
(resposta gravada no treino, com o Admin como autor) e a chamada anônima foi
recusada; painel consolidado bateu com o banco (8 = 8). Falta provar a régua
de visibilidade logado como NÃO-Admin (EV-076).

**⚠️ Limite declarado:** o aviso ao Admin não é instantâneo. O treino não
alcança a produção, então o número só muda quando o sistema real consulta (a
cada minuto, e a cada abertura de tela). Aviso na hora exigiria chave da
produção no treino — recusado de propósito.

**PAINEL CONSOLIDADO — opção (b), escolhida pelo dono (v0.259.0, sem migração).**
A conta saiu do banco (0258) e virou `montarPainel` em `painel-de-relatos.ts`
(pura, 17 testes novos: período pela data de registro em Brasília, aproveitado =
resolvido, tempos só de quem chegou lá, Admin fora dos rankings, parados sem
título, série por semana até 120 dias). `painel-dados.ts` busca as linhas dos
DOIS bancos com chave de serviço e **decide o escopo antes** (rede × unidades,
a mesma régua da 0258 — definer sem guarda entrega dado a quem pedir, 0227).
Unidades e pessoas do treino são traduzidas para os ids da produção (código da
unidade; ponte `mirror_user_map`), senão a mesma pessoa viraria duas linhas.
A tela ganhou os botões **Os dois / Só o sistema / Só o treino**, e avisa quando
não conseguir ler o treino em vez de somar errado.
**Por que a mediana exigiu isto:** mediana de dois conjuntos não se soma — só
se calcula sobre as linhas juntas.
⚠️ A função `system_reports_dashboard` (0258) continua no banco, sem uso pela
tela. Deixada de propósito (não se apaga o que ainda pode ser conferido contra
a conta nova); remover fica para quando o painel novo tiver rodado um tempo.

### INÍCIO MAIS CURTO E ADMINISTRAÇÃO QUE RECOLHE (19/09/2026, v0.257.0, sem migração)

Pedido do dono: botão para ocultar os itens da Administração na lateral; e o
Início "virou uma lista muito extensa" — paginar, categorizar, filtrar.
- A causa da lista: as **57 entregas** do changelog apareciam INTEIRAS no
  Início. Agora ele mostra as **3 últimas** (`NOVIDADES_NO_INICIO`).
- **Tela nova `/novidades`**: busca por palavra (sem acento/caixa, e filtrando
  LINHA a linha, não a entrega inteira), filtro por tipo e por ano, páginas de
  10. Regras puras em `changelog.ts` com 11 testes (`novidades.test.ts`).
  Filtros pelo `FilterForm` (aplicam sozinhos) e no endereço — link
  compartilhável. Atalho: botão no Início + ícone ✨ na barra de cima (fora do
  modo portal, que não abre outras telas).
- **Lateral:** "Administração" virou botão que abre/fecha (cookie
  `risarte_admin_aberto`), **fechada por padrão** (decisão do dono), aberta
  sozinha em `/admin/*` e quando a barra está minimizada (lá não há cabeçalho
  onde clicar).
- **Decisão do dono:** os cartões de pendências do Início NÃO foram agrupados
  por área — hoje são poucos e já vêm na ordem de urgência.
- **Conferido no ar (treino, 18 checagens).** ⚠️ E a régua errou TRÊS vezes
  antes de acertar — todas do lado do instrumento, não da tela: contei "Versão
  x.y.z" no HTML cru (o React parte o texto, §0d), depois contei junto o
  rodapé da lateral, e por fim busquei "estoque", palavra que não existe no
  changelog (ele começa em 25/08). Conferir a fonte ANTES de acusar a tela.

### BOAS-VINDAS E GUIA DO TREINO (19/09/2026, v0.256.0, migração 0263)

Pedido do dono: boas-vindas no primeiro login e, no Início do treino, como
usar o ambiente (à vontade, testar limites, sempre disponível).
- **Boas-vindas** (`BoasVindas`, janela): uma vez, no Início do sistema REAL;
  `profiles.welcomed_at` (0263) guarda quando fechou (`marcarBoasVindasVistas`,
  a própria pessoa). Texto muda: só-Início → "comece pelo treino"; liberado →
  "módulos no menu". A 0263 marca como vistas as de quem JÁ tinha entrado
  (`auth.users.last_sign_in_at`), para não receber veterano como novo.
- **Guia do treino** (`ComoUsarOTreino`): sempre no Início do treino, em
  `<details>` aberto (recolhe com um clique). Acrescentado por conta própria e
  dito ao dono: **nunca usar dados de pacientes reais no treino (LGPD)**.
- **No ar em 19/09.** Guia do treino conferido logado no treino: título,
  "teste os limites", "sempre disponível", aviso de LGPD, "a equipe vem do
  sistema real", `<details open>`, e ausente no sistema real.
- **A janela de boas-vindas ainda NÃO foi vista por ninguém**: os 2 perfis da
  produção já estavam marcados pela 0263 (ambos já haviam entrado). Conferir
  com o primeiro Risartano novo — ou zerando o `welcomed_at` do dono, se ele
  pedir.

### O CAMINHO DO RECÉM-CHEGADO (19/09/2026, v0.255.1, sem migração)

Fluxo do dono: cadastra no REAL, treina no TREINO, e só depois libera o REAL.
- **Defeito: sem o real, a pessoa não conseguia sair.** O modo portal não tem
  menu lateral, onde morava o Sair — e nem caminho para o Perfil (trocar a
  senha). Agora os dois ficam na barra de cima no modo portal (`BotaoSair`).
- **Defeito: desmarcar treino/Academy na criação do acesso não tinha efeito**
  (sem linha = liberado, 0259). `createUser` passa a gravar o "não".
- **Conferido com dado real (RIS-000002, consultora, sem o real e com treino):**
  no treino, login aberto, mesmas funções, sistema aberto (não cai no portal),
  Agenda/Jornada/Atendimento/Prontuários abrem.
- Já era assim: o formulário de criar acesso vem com o **treino marcado** e o
  login do treino nasce com a **mesma senha** (0.254).
- **Pendência fechada em 21/09:** o dono sincronizou com a página recarregada e
  o Admin Principal chegou ao treino (conferido: `is_owner = true` lá, e um só).
  A causa provável da primeira tentativa ter falhado: a aba estava aberta desde
  antes da publicação, e a Vercel executou o botão na versão antiga.

### ADMIN PRINCIPAL — outros Admins sempre abaixo do dono (19/09/2026, v0.255.0, migração 0262)

Pedido do dono: poder colocar mais alguém como Admin, sempre abaixo dele —
nunca altera as funções/permissões dele. Decisões (tela de perguntas): **só o
Principal dá/tira Admin**; **o acesso de qualquer Admin só o Principal altera**
(um Admin comum não mexe em outro Admin nem no próprio acesso); **a matriz de
permissões qualquer Admin edita**.

- `profiles.is_owner` (no máximo um, índice único). A 0262 marca o dono só se
  houver exatamente um Admin Master ativo; senão, marcar no SQL Editor.
  Transferir o posto só pelo SQL Editor (pela tela é recusado até para o dono).
- Travas no banco (`proteger_admins` em profiles, user_clinic_roles,
  role_unit_access, user_environments) para o que passa pela tela. Senha e
  bloqueio de login vão pela chave de serviço → guarda no servidor
  (`bloqueioDeHierarquia` em todas as ações de acesso que recebem a pessoa).
- Tela: bloco **Admin / Admin Principal** na aba Acesso, **Tornar/Retirar Admin**
  (com confirmação) só para o Principal; na ficha de um Admin, quem não é o
  Principal vê o acesso sem botões e a frase "só o Admin Principal altera".
- O treino recebe `is_owner` pela cópia (0260) e o trava.
- **Não coberto de propósito:** a FICHA de RH de um Admin (dados pessoais,
  unidade, desligar da equipe) segue a regra normal da ficha — o pedido foi
  sobre funções e permissões. Reabrir se o dono quiser a ficha dele travada.

**Conferido:** 8 testes puros; 0262 no treino; 16 checagens no banco com dois
Admins logados. **No ar (19/09):** 0262 rodada pelo dono na produção — marcou
exatamente um Principal (o único Admin ativo). Tela da produção conferida como
o dono (só leitura): a ficha dele mostra "Admin Principal", sem "Retirar
Admin", com os botões de acesso; a ficha RIS-000002 mostra "Tornar Admin".
(A primeira leitura, logo após a publicação, ainda não mostrou o bloco — a
segunda, minutos depois, sim.) **Pendente:** clicar Sincronizar treino para o
treino receber o Admin Principal.

### EXCLUSÃO DA FICHA DE TESTE RIS-000001 (19/09/2026, a pedido do dono)

Levantamento antes (219 tabelas da produção, 3 schemas, e 195 do treino, pelo
catálogo): só a ficha, 1 histórico, o login (inativo, não Admin), 1 função e 2
ambientes; **Academy limpo**. Cópia de segurança em
`backup-exclusao-RIS-000001-2026-09-19T15-53-10-945Z/` (fora do projeto).
Apagados na produção e no treino (ficha, histórico, login com função/ambientes,
ponte e presença do chat); **Auditoria mantida** e a exclusão registrada nela.
Varredura depois: nenhuma referência nos dois bancos.

### O TREINO É ESPELHO DA PRODUÇÃO (18/09/2026, v0.254.0, migrações 0260–0261)

Pedido do dono: o único lugar que cria acessos de verdade é a produção. No
treino, a lista e os acessos dos Risartanos aparecem (para quem tem permissão
de ver), mas **ninguém altera nada lá, nem o Admin**. Cadastra na produção e o
treino recebe a cópia de cada Risartano.

**Decisões do dono (tela de perguntas):** usuários de teste por função
**continuam entrando, mas fora da lista**; a ficha vai **inteira** (CPF e
endereço inclusive); a **matriz de permissões também é espelhada**.

**Como funciona** (`src/lib/espelho-treino.ts`, regras puras em
`src/lib/espelho.ts`):
- Cada ação da produção que mexe em Risartano, acesso, ambiente, perfil ou
  permissão agenda a cópia **daquela pessoa inteira** com `after()` — depois da
  resposta, nunca derruba o que foi salvo. Falha vira `mirror_state.pending` na
  produção, com aviso amarelo em Risartanos para o Admin.
- **Sincronizar treino agora** (`/admin/ambientes`, produção, Admin) copia tudo:
  permissões, todos os perfis, todas as fichas. É a primeira carga e o conserto.
- Pontes: pessoa pelo **e-mail** (gravada em `mirror_user_map`; login novo nasce
  com o **mesmo id** da produção); unidade pelo **código**, depois nome — a que
  falta é criada lá com o mesmo id; ficha/histórico/agenda com o **mesmo id**.
- No treino, `sistema` = "treino liberado" na produção (o recém-chegado tem de
  encontrar o sistema aberto lá). A ficha do treino mostra os ambientes **da
  produção** (`mirror_user_map.source_environments`).
- Login no treino: criado para todos, **aberto só se ativo e com treino
  liberado**; senha desconhecida até ser definida na produção (Redefinir senha /
  Perfil → Minha senha copiam).
- **Três barreiras de só-consulta no treino:** tela (`alcanceDoUsuario`,
  `adminEdita`, `somenteLeitura`), ações (`SOMENTE_CONSULTA_NO_TREINO`) e banco
  (gatilho `mirror_read_only`, ligado por `mirror_state.is_mirror`, que a
  primeira cópia liga). SQL Editor e scripts por conexão direta passam.
- Perfil no treino: nome, telefone e senha **não se trocam lá** (vêm do real).

**Conferido:** 14 testes puros novos (1127 no total); portão verde
(`npm run verificar`, lint, `check:destrutivo`); 0260 aplicada no treino;
**trava provada no banco do treino** (Admin logado recusado em
`set_permission`, `set_user_environment` e no próprio nome; chave de serviço
grava; estado restaurado).

**✅ NO AR E PROVADO (19/09, v0.254.1):** 0260/0261 rodadas na produção pelo
dono; primeira sincronização completa pela tela (3 logins, 2 fichas, 161 linhas
de permissão). Conferido comparando os dois bancos (fichas com campos iguais,
funções por unidade iguais, matriz idêntica, produção sem pendência) e abrindo o
treino logado (aviso de só consulta, nenhum botão de gravar, matriz travada,
fichas antigas e logins de teste fora da lista). Observação: RIS-000001 está
"fora da equipe" nos dois bancos, então só aparece com o filtro "todos".

**Texto do rodapé da ficha no treino corrigido (v0.254.2):** diz que a ficha é
cópia do sistema real e que se edita lá.

**Exceção do nível de carreira (0261, OK do dono):** `career_level_id` mora no
registro da função, mas é configuração financeira de cada ambiente (como as
tabelas de repasse). No treino a trava deixa passar a mudança que mexe SÓ nele
(Financeiro → Repasses), e a cópia **preserva** o nível de lá. Provado no banco
do treino.

**O que continua livre no treino (conferido no código):** clientes, jornada,
avaliação, planejamento, orçamento, vendas, agenda, atendimento, prontuário,
financeiro, estoque, compras — nenhuma dessas telas grava nas tabelas
trancadas. Efeitos esperados: dias de atendimento dos dentistas REAIS ficam
trancados no treino (fazem parte da ficha), e os profissionais reais passam a
aparecer nas agendas e listas das unidades do treino.

**Limites declarados:** ficha não se apaga na produção (desliga-se),
então nada é apagado no treino; depois de `npm run migrar:teste`/`seed:teste` no
banco do treino, rodar **Sincronizar** de novo.

### PROBLEMAS 2.0 (16/09/2026) — Parte A entregue (v0.247.0, migração 0256)

Pedido do dono: respostas difíceis de achar, tempo parado invisível, painel de
indicadores, anexo e captura de tela. Plano em três partes, decisões na tela de
perguntas: **painel para Admin + Franqueadora** (gerente/franqueado só a própria
unidade, sem ranking de pessoas), **quem relatou reabre com motivo**, **captura
real** (`getDisplayMedia` + colar + anexar) e ordem **A → B → C**.

**A — conversa, organização e relógio (0256):**
- **A causa da queixa era estrutural:** `system_reports.answer` era UM campo, e
  responder de novo apagava a anterior; a 0252 não zerava a marca de leitura na
  segunda resposta. Agora `system_report_messages` (sem política de escrita —
  só funções e gatilho), ordenada por `seq` (`now()` é o início da transação).
- Situação → linha na conversa por **gatilho** (vale para qualquer caminho de
  UPDATE); o motivo da reabertura chega por `set_config` LOCAL e vira uma linha
  só. Relógio: `status_changed_at`, `analysis_started_at`,
  `first_response_at`, `closed_at`, `reopened_count`.
- `module` em lista fechada (check), espelhada em `MODULOS` com teste que lê a
  migração. `moduloDaTela()` sugere pelo endereço.
- Portas novas: `add_system_report_comment` (só quem relatou, só aberto),
  `reopen_system_report` (só quem relatou, só encerrado, motivo ≥ 10),
  `mark_system_report_seen` (por relato). `answer_system_report` manteve a
  assinatura e passou a acrescentar; recusa `NOTHING_TO_SAVE`.
- Tela: `/problemas` virou índice (abas com contagem, busca por código em
  qualquer forma, filtros, cor da idade 0–2 / 3–7 / 8+ dias pelo tempo TOTAL);
  `/problemas/[codigo]` é o detalhe com a conversa. O instante do pedido vem do
  servidor como propriedade (`instanteDoPedido`).
- **Banco sem a 0256** (produção até o dono rodar): a leitura cai para as
  colunas da 0247 e a tela funciona como antes (`problemas-dados.test.ts`).
- Provado: 28 checagens no banco de teste (transação desfeita), telas logadas
  como Admin e recepção, registro ponta a ponta pelo formulário, varredura
  93/93 na produção.
- **Achado fora do escopo:** no celular (390 px) TODA tela fica com 506 px e o
  `<main>` com 134 px — a barra lateral não recolhe. Registrado em
  `docs/CORRECOES-TESTES.md`.

**B — anexos e captura (0257, v0.248.0):**
- Bucket privado `system-reports` com **tipo e tamanho travados no bucket**
  (10 MB; imagem, PDF, MP4/WebM). Caminho `<relato>/<uuid>.<ext>` — o nome
  original NÃO entra (pode citar paciente). Lista espelhada em
  `TIPOS_ACEITOS` com teste que lê a migração.
- `can_attach_to_system_report` é a régua única (Storage + função): quem
  relatou com o relato aberto, ou o Admin. Colega da unidade VÊ, não anexa.
  `system_report_of_path` compara o primeiro segmento por regex antes do
  cast (caminho malformado não derruba a política).
- `add_system_report_attachment` confere caminho do mesmo relato, arquivo
  existente em `storage.objects`, mensagem do próprio autor e teto de 10
  ativos. Remoção = lápide (`removed_at/removed_by`) + arquivo apagado pela
  API do Storage com a sessão da pessoa (SQL não apaga arquivo).
- `add_system_report_comment` e `answer_system_report` passaram a devolver o
  id da mensagem (drop + create) para o anexo se prender a ela.
- A boia virou **painel lateral** (Base UI Dialog) por cima da tela atual;
  durante a captura o painel fica `invisible` (não fecha, para não perder o
  texto). Captura = `getDisplayMedia` com `preferCurrentTab`, PNG; some no
  celular (`useSyncExternalStore`, sem divergir no servidor).
- Provado: 31 checagens pelo Storage com 4 sessões reais; fluxo inteiro no
  Chromium logado (captura inspecionada: mostra a agenda, sem o painel);
  varredura 93/93 na produção sem 0256/0257.
- ⚠️ `.next-telas` (pasta do servidor da varredura) NÃO está no ignore do
  eslint: com ela presente o lint acusa ~800 problemas que não são do código.
  Apagar depois de usar.

**B.2 — captura da tela ONDE o problema está (v0.249.0, sem migração).**
Queixa do dono após testar: *"vai capturar sempre a tela de onde relata o
problema"*. Três caminhos: **Capturar esta tela** (a aba atrás do painel),
**Ir até a tela do problema** (o painel fecha, uma barra no rodapé captura em
qualquer tela e volta ao relato) e **Outra aba ou janela** (lista do
navegador; único caminho nas páginas de relato, onde "esta tela" seria a
própria página).
- O rascunho mora no `ReportNavItem` (barra de cima, montada em toda tela) e
  o formulário virou controlável (`controle`). `Portal keepMounted`: fechar
  no X não apaga; Cancelar descarta.
- Tela e módulo seguem a última captura, salvo se editados à mão
  (`telaEditada`/`moduloEditado`).
- ⚠️ A barra é desenhada por `createPortal` no `body`: dentro do `<header>`
  com `backdrop-blur`, o `position: fixed` tomava o header como referência e
  a barra "do rodapé" apareceu cortada no alto. **Filtro/backdrop-filter cria
  bloco de contenção para fixed.**
- `nomeDaCaptura(data, tela)` leva a tela e troca segmento com cara de id
  por "ficha". `AjudaDoPrint` ("Como usar o print") junto dos botões.
- Provado logado no Chromium (27 checagens, inclusive a captura de outra aba
  via `--auto-select-tab-capture-source-by-title`); captura inspecionada sem a
  barra; varredura 93/93.

**C — painel de indicadores (0258, v0.250.0).** `/problemas/painel`.
- A conta inteira mora em `system_reports_dashboard(de, até, unidade)`
  (`security definer`, devolve jsonb) porque a RLS da 0247 mostraria à
  Franqueadora só a própria clínica, e o ranking precisa de nomes que a RLS de
  `profiles` esconde. **O escopo é decidido na função:** Admin ou qualquer
  papel numa clínica `franchisor` = rede com ranking de pessoas;
  `unit_manager`/`franchisee` = as próprias unidades, `por_pessoa` nulo;
  resto = `NOT_ALLOWED`. `podeVerPainelDeRelatos` (TS) só esconde o link.
- Réguas: período pela data de REGISTRO no fuso de Brasília; "solucionados" =
  dos relatados, quantos resolvidos hoje; respostas = mensagens escritas no
  período; tempos com mediana e média só de quem chegou lá; aproveitado =
  resolvido; relatos do Admin fora dos rankings; parados = abertos agora, sem
  título (LGPD); série semanal até 120 dias, mensal acima.
- Provado: 26 checagens com números calculados à mão (inclusive fronteira de
  fuso 23:30 do dia 31) e tela logada como Admin, Rede, Gerente e Recepção.
- Achados do teste visual, corrigidos: as barras usavam `bg-gold`, que no
  tema da Franqueadora vira marinho (duas barras iguais) — agora cores fixas;
  coluna "Pessoas" cortada no ranking de unidades — foi para baixo do nome.
- A 1ª varredura acusou 1 falha: `EPERM` no rename de manifesto do `next dev`
  (trava de arquivo do Windows), não código. A 2ª abriu 94/94, e o painel foi
  aberto direto na produção sem a 0258 (mostra o aviso da migração).

**PROBLEMAS 2.0 COMPLETO** (A, B, B.2, C).

### TRÊS AMBIENTES, UM LOGIN (17/09/2026, v0.253.0, migração 0259)

Pedido do dono: o Risartano acessa o **sistema real**, o **treino** e o
**Risarte Academy** com um login só; a tela de Início é o ponto de partida; quem
ainda não foi liberado no real vê só o Início; e todo recém-chegado treina antes.

**A correção de premissa, primeiro.** O Academy divide o MESMO projeto Supabase
da produção (schema `treinamento`, `auth.users` comum) — ali o login já é o
mesmo. O **treino tem banco próprio**: nenhuma linha da produção alcança o login
de lá. "Um login só" para o treino é **construído**: ao liberar, a produção cria
a pessoa naquele banco; ao trocar a senha, troca lá; ao retirar, bane lá.

**0259:** `environments` (rótulo + **endereço**, configuração editável em
`/admin/ambientes`) e `user_environments` (quem pode cada um), mais
`environment_allowed`, `set_user_environment` e `set_environment_url`.
- **Padrão:** treino e Academy **abertos**; sistema **fechado** (é o que se
  libera de propósito). Admin Master nunca se tranca para fora.
- **Backfill:** todo mundo que já tem função ganha `sistema` — sem isso a
  migração trancaria a equipe inteira no minuto em que subisse.

**Modo portal.** Sem `sistema`, só `/`, `/perfil` e `/manual` abrem. A barreira
fica em `getSessionContext()` (por onde TODA tela passa) e o caminho chega nela
por um cabeçalho `x-risarte-path` posto pelo **proxy** — componente de servidor
não enxerga o endereço, e ler o banco no proxy custaria uma consulta por clique
(lição do §0d). O layout desenha a casca reduzida; o Início vira portal (sem
pendências e sem o changelog, que tomava a tela inteira — achado olhando a foto).

**O treino, na prática** (`src/lib/treino.ts`): `liberarNoTreino` cria ou
reativa, dá a função do cadastro casando a unidade **pelo NOME** (os ids das
clínicas diferem entre bancos) e marca `sistema` lá; `bloquearNoTreino` bane;
`sincronizarSenhaNoTreino` espelha a senha. Exige `TREINO_SUPABASE_URL` e
`TREINO_SERVICE_ROLE_KEY` na Vercel da produção — **sem elas, liberar o treino
falha com mensagem clara em vez de marcar o acesso sem criar ninguém**.

**Senha própria** (`/perfil` → Minha senha): exige a **senha atual** (conferida
num cliente à parte, sem biscoitos) e troca pela **chave de serviço**.
`auth.updateUser()` girava os tokens no meio da resposta: a tela seguinte caía
sem sessão e o Perfil abria com "esta tela não conseguiu abrir" **com a senha
não trocada** — achado no teste logado.

**Limites declarados:** o Academy obedece ao código do Academy (outro
repositório); enquanto ele não ler `user_environments`, a marcação controla o
atalho, não a porta de lá. E recuperação de senha por link do Supabase não passa
pelo sistema, então não se espelha.

**Conferido:** 10 testes puros novos; portão verde; **varredura 103 telas × 8
perfis = 824 aberturas, zero falhas**; ponta a ponta logado no treino (modo
portal barra /agenda, /prontuarios, /financeiro e /risartanos; liberar o sistema
abre; retirar/liberar o treino grava e devolve a senha; troca de senha pelo
Perfil recusa a senha atual errada, aceita a certa e mantém a sessão).

⚠️ **A varredura acusou 5 falhas na primeira passada e elas eram do
instrumento**: eu editei arquivos (e rodei `npm run verificar`) com o servidor
de desenvolvimento no ar, e o Turbopack passou a servir *"module factory is not
available"* — 500 em telas sãs. Servidor reiniciado limpo, sem editar nada
durante: 824/824. **Régua medida durante obra não vale**; a próxima varredura
começa depois do último salvamento.

⚠️ **O provisionamento foi exercitado com UM banco fazendo os dois papéis** (o
treino apontando para si mesmo): cria login, dá função pelo nome da unidade,
marca o ambiente e bane. O que isso NÃO prova é o caso de dois projetos
distintos — e ali apareceu um efeito colateral só do teste: provisionar trocou a
senha da própria pessoa e derrubou a sessão dela.

### RISARTANOS + ACESSO NUMA TELA SÓ (17/09/2026, v0.251.0, SEM migração)

Pedido do dono: *"tem dois itens que precisamos unir num único: Risartanos e
Usuários (acesso), pois todo acesso é para um Risartano — preserve as permissões
e faça o refino estético"*.

**O que era:** `/risartanos` (cadastro de RH, `staff_members`) e
`/admin/usuarios` (login, `profiles` + `user_clinic_roles`). Mesma pessoa em
duas telas, ligadas só por um vínculo criado na 0079. A pergunta cara — *quem
saiu da equipe e continua entrando?* — exigia abrir as duas e comparar de cabeça.

**O que ficou:**
- **`/risartanos`** — uma linha por pessoa, com o selo da situação do acesso
  (com acesso / sem acesso / acesso desativado / **login ainda ativo** / cadastro
  incompleto), quatro atalhos-contador e filtros (busca, unidade, regime,
  situação, acesso).
- **`/risartanos/[codigo]`** — a ficha, endereçada pelo CÓDIGO (`RIS-000001`),
  com três seções: **Acesso ao sistema**, **Unidades e situação**, **Cadastro**.
  Saiu da janela pop-up: o formulário é longo e dividia rolagem com o acesso.
- **`/risartanos/novo`** e **`/risartanos/acesso/[userId]`** (login sem cadastro,
  só Admin — "Completar cadastro" abre o formulário preenchido e liga os dois).
- `/admin/usuarios`, `/novo` e `/[id]` **deixaram de existir**; as ações foram
  para `risartanos/acesso-actions.ts`, inteiras, com `requireAdminMaster()`.

**Regras preservadas (o pedido central):** ver a lista = Admin, Franqueadora/RH,
Gerente, Franqueado (matriz `modulo.risartanos` + RLS `can_see_staff`); editar
cadastro = RLS `can_manage_staff`; **login, senha e função continuam só do Admin
Master**. Quem não é Admin passou a VER o acesso (não a mexer) — é informação
que já estava na outra tela, agora no lugar certo.

**Decisões:**
- **Login sem cadastro não some da lista** — aparece com selo e botão de
  completar. Esconder deixaria a união pela metade (produção tem 1 caso: o
  próprio dono; o treino, 16 usuários de teste).
- **Ordem em três degraus:** login órfão (risco) no topo, equipe por nome no
  meio, cadastro incompleto no fim. Um "precisa de atenção" único faria a equipe
  de verdade começar embaixo de uma lista de pendências.
- **"Desligar da equipe"** (o `is_active` do cadastro) ganhou botão: a ação
  existia em `setStaffActive` desde a H4.1 e **não tinha interface** — sem ela,
  quem não tinha login nunca saía das listas.

**Refino pedido pelo dono no mesmo dia (v0.252.0, sem migração):**
- **Máscara ao digitar** em CPF, CEP e WhatsApp (o formulário veio do pop-up
  antigo sem ela; o servidor já mascarava, mas só depois de salvar).
- **Função na unidade virou campo do cadastro** (`staff_members.role_title`,
  coluna que existia sem uso), validada contra `rolesForClinicType` — a mesma
  lista do acesso, não texto livre. É a **função prevista**: quem decide o que a
  pessoa ABRE continua sendo `user_clinic_roles`.
- **Especialidades só para dentista** (`pedeEspecialidades`); trocar a função
  para não-dentista **limpa** as marcações no servidor — senão a pessoa
  continuaria sendo sugerida para uma sessão de Endodontia.
- **Ficha em duas abas** (`?aba=acesso`): Cadastro | Acesso, com "Unidades e
  situação" dentro do Acesso. **Sem cadastro completo não se cria acesso**
  (`faltaNoCadastro`); quem JÁ tem login não é escondido — recebe aviso, porque
  esconder não impediria nada e tiraria da tela quem entra no sistema hoje.
- **Ficha do acesso pré-preenchida**: unidade e função vêm do cadastro, e a
  senha provisória é sorteada **no servidor** (`crypto.getRandomValues` +
  `senhaSugerida`, sem 0/O e 1/l — senha é ditada por telefone). Sortear no
  desenho daria senha diferente entre servidor e navegador.
- **Acesso fora da unidade do cadastro pede autorização no ato** (decisão do
  dono entre três opções; a alternativa era um fluxo de aprovação pelo gerente
  da outra unidade). A auditoria recalcula `fora_da_unidade_do_cadastro` **no
  servidor** — quem responde isso não pode ser a tela que fez o pedido.
- Conferido ponta a ponta no treino: máscara, função gravada, especialidades
  condicionais, abas, ficha preenchida, botão travado sem autorização e a trava
  do cadastro incompleto. 31 testes puros.

**Conferido:** 23 testes novos (`src/lib/risartanos.ts`); portão verde (build do
zero, 1092 testes, lint); logado no treino como Admin, Franqueadora, Gerente e
Recepção (gerente: acesso em leitura, **404** em cadastro de outra unidade,
mandado ao Início em `/risartanos/acesso/[userId]`; recepção: fora das duas);
ponta a ponta no banco de teste: cadastrar → criar acesso (função gravada) →
completar cadastro de um login existente (vínculo gravado) → desligar e ver o
selo "Login ainda ativo". Dados de teste apagados depois.

### RODADA DE REFINAMENTO VISUAL E RELATOS (10/09/2026, v0.239.2 → 0.243.0)

Tudo entregue, no ar no treino, varredura de telas limpa (752 aberturas).

**Visual (sem migração):**
- **0.239.2** — barra lateral da Franqueadora: o texto sobre a turquesa dava
  **4,51:1**, o pior da paleta. Corrigido no claro **e** no escuro trocando o
  TEXTO (não o fundo, que aproximaria a Franqueadora do marinho das unidades).
  Hierarquia passou a ser por peso, não por opacidade. `npm run marca:contraste`
  ganhou duas partes: a escada de opacidade da lateral e a recusa de
  `opacity-NN` em elemento de texto (opacidade aninhada, invisível para a régua).
- **0.240.0** — tela de **Início** reformulada: respondia "quem é você"
  (clínicas, funções, unidades) e passou a responder "o que espera por você",
  por papel. Zero não vira cartão. A lista de cadastro foi para `/perfil`.
  `slaPrefilter` (src/lib/journey.ts) evita ler todo cliente ativo só para
  contar os atrasados.
- **0.241.0** — **`/financeiro` deixou de ser um `redirect` para a
  Configuração** e virou painel. A barra do módulo saiu de 18 abas iguais para
  5 diretas + 3 menus (Análise, Rede, Cadastros). `monthRangeOf` unificou o
  "mês corrente" que a DRE e o painel calculavam separado.

**Relatos dos usuários:**
- **OC-00004** (Empresarial 0.43.0, sem migração) — `/empresarial/cobrancas`:
  as cobranças de TODAS as empresas numa tela, baixa e geração em lote. **O
  sistema não emite boleto**: `createAsaasCharge` existe e não é chamada por
  lugar nenhum; a tela declara isso e o texto "ASAAS conectado" (que mentia)
  foi corrigido. **Achado em aberto:** não há índice único em (empresa, tipo,
  mês) — nada no BANCO impede duplicar a mensalidade. A guarda é do aplicativo
  e não cobre dois cliques simultâneos. **Decisão do dono pendente.**
- **OC-00005** (0.242.0 + 0.243.0, migrações **0253** e **0254**) — recebíveis
  e inadimplência. O Financeiro tinha *Contas a pagar* e não tinha o outro
  lado; a régua da inadimplência existia desde o FIN1 e vivia dentro da ficha
  de um paciente. Agora: `/financeiro/recebiveis` (unidade) e
  `/financeiro/recebiveis-da-rede` (Franqueadora).
  - **A taxa "saudável" NÃO é inventada pelo sistema.** O limite é
    configurável (`finance_settings.alert_overdue_percent`, cascata
    rede→unidade, padrão 5%) e a tela declara que é decisão da rede, não índice
    de mercado. Percentual e não reais, porque reais não comparam unidades de
    tamanhos diferentes.
  - **A taxa da REDE é soma/soma, nunca a média das taxas** — a média daria o
    mesmo peso a uma unidade com R$ 500 e a outra com R$ 500 mil.
  - **A ordem da rede é por quem estourou o limite e, entre essas, por VALOR
    vencido** — não pela maior taxa.
  - **Antecipação:** mostra quanto EXISTE por prazo; não mostra líquido,
    porque o desconto do banco não está cadastrado.
  - ⚠️ **Risco assumido, com trava:** as faixas de prazo existem em TypeScript
    (`finance/aging.ts`) e em SQL (0254). Há teste que LÊ a migração e compara
    os cortes — mexer num lado sem o outro quebra o portão.

**Instrumento novo:** `npm run qual:versao` diz qual versão está no ar (core
**e** Empresarial) e **grita** quando não consegue medir — quarta variação do
defeito do §0d, e a primeira em que o instrumento respondia com confiança a
pergunta errada.

**LOTE G — Agenda (em curso).** Entregue e aguardando teste do dono:
- **G1 — Salas + configuração na unidade:** nova tabela `clinic_rooms` (salas com
  nome por unidade), sala do Coordenador Clínico em `clinic_agenda_settings`,
  configuração da agenda liberada para a **Gerente de Unidade** (RLS + tela em
  `/agenda/configuracao`), e contagem de salas exibida na agenda. Migração 0044.
- **G2 — Agendar com sala:** agendamento passa a ter **sala** (`appointments.room_id`)
  e marca **ONLINE** (`is_online`) para apresentação comercial; regra de ocupação
  **por sala** (uma sala = um cliente por vez); o horário só oferece os **slots
  configurados** (15 min, dentro do funcionamento e dias abertos); encaixe
  (urgência/emergência) livre; sala/ONLINE aparece no **card**; sala padrão do
  Coordenador em avaliação/reavaliação. Migração 0045.

- **G3.1 — Grade de tempo + salas:** visão **Dia** vira grade com **colunas por
  sala** (+ coluna ONLINE / "Sem sala" quando houver) e **régua de tempo** lateral
  (hora + tiques de 15 min); **filtro de salas** por chips (`?salas=id,id,online`,
  vazio = todas) que vale para Dia/Semana/Mês (`day-room-grid.tsx`,
  `room-filter.tsx`). Sem nova migração.
- **G3.2 — Agendamento rápido:** clicar num espaço vazio de uma sala (visão Dia)
  abre o formulário já com **sala + data + horário** preenchidos; o formulário
  ganhou abertura controlada + valores iniciais. Sem nova migração.
- **G3.3 — Arrastar para remarcar:** card **futuro** pode ser arrastado para
  outro horário/sala na visão Dia (chama `updateAppointment`, mantendo duração).
  Filtro de salas agora **preservado** ao trocar de visão/navegar (`agendaHref`
  leva `salas`); mensagem da grade orienta quando não há apresentação ONLINE no
  dia. Sem nova migração.

- **G4 — Fechar agenda:** tabela `agenda_closures` (+ salas/profissionais) e
  `appointments.needs_reschedule`. Botão "Fechar agenda" (Recepção/Gerente/Admin)
  bloqueia período por **unidade / salas / profissionais** (motivo: pessoal,
  evento, manutenção, treinamento) via RPCs SECURITY DEFINER `create_agenda_closure`
  / `delete_agenda_closure`. Bloqueia novos agendamentos **inclusive encaixe**;
  agendamentos existentes no período são **sinalizados** (ícone de alerta no card)
  e geram **notificação** (categoria "Agenda") para a recepção remarcar; remarcar
  com sucesso limpa o alerta. Faixas de fechamento aparecem na visão Dia + banner
  com remover. Migração 0046.

Decisões do dono na G4: Recepção+Gerente+Admin fecham; fechamento bloqueia todos
(inclusive encaixe); afetados são sinalizados (sem cancelamento automático).

- **G5 — Dias de atendimento, feriados e dia avulso:** a agenda mostra **só os
  dias configurados** (Semana esconde dias sem atendimento; Dia mostra aviso
  "não atende"). **Liberar dia avulso** na Configurar agenda (uma ou várias
  datas + escalar quem atende, que recebe notificação) — tabela `agenda_open_days`
  (+ staff). **Feriados nacionais** (fixos + móveis via Páscoa, `lib/holidays.ts`)
  marcados na agenda; a Gerente **confirma** (haverá atendimento? Sim/Não →
  `clinic_holiday_decisions`) e recebe **notificação** de feriados próximos
  pendentes (`notify_pending_holidays`, idempotente). Feriado "não atende"
  bloqueia novos agendamentos; pendente apenas avisa (decisão do dono). RPCs
  `open_special_days`/`remove_special_day`/`decide_holiday`. Migração 0047.

- **G6 — Retornos e controles:** rota `/agenda/retornos` (botão na agenda, para
  Recepção/Gerente/Admin) — lista os **retornos e controles agendados** (tipos
  Retorno/Reavaliação no futuro) e os clientes em **Acompanhamento/Reavaliação
  sem agendamento futuro** ("a lembrar de reagendar", com última visita e botão
  Agendar). Sem nova migração.

**LOTE G (Agenda) COMPLETO (G1–G6).** Migrações do Lote G: **0044–0047**.

**Refinamentos da Agenda — GR1+GR2+GR5 entregues (sem migração, v0.8.0):**
- **GR1 — Agendamento inteligente:** duração mín. 15 min; **próximos horários
  disponíveis** (`getNextAvailableSlots`, 3 + "ver mais", clique confirma) por
  tipo/duração/profissional/sala respeitando dias/horários/feriados/fechamentos/
  ocupação; **"Ver agenda"** virou pop-up de mês com contagem por dia
  (`agenda-peek-dialog`, `getMonthDayCounts`) — clicar no dia preenche a data.
- **GR2 — Cards e arrastar:** ícone **i** no card abre detalhes em leitura
  (`appointment-info-dialog`); ao **arrastar** mostra o horário-alvo; visão
  **Semana** virou **grade de tempo** com régua hora/15min (`week-time-grid`,
  dias em colunas, só dias de atendimento).
- **GR5 — Retornos:** "a lembrar" mostra **dias sem atendimento** com cores/ícones
  pela inatividade do SLA (`resolveInactivity`), **ordenação** (padrão maior
  tempo primeiro) e **quem atendeu por último**.

- **GR3 — Fechamento de agenda (refino, migração 0048):** seletor de data+hora
  igual ao agendamento; **não permite período passado**; **editar** fechamento
  (`update_agenda_closure` com confirmação + histórico antes/depois em
  `agenda_closure_history` + recalcula afetados + notifica); **confirmar** antes
  de remover (`closure-controls`); clicar em área fechada **não abre** agendamento
  — só **aviso** (toast) com motivo e até quando; **ícones de fechamento** na
  Semana (`week-time-grid`) e no Mês (`month-grid`); feriados/dias avulsos também
  marcados no Mês.

- **GR4 — Dia avulso + almoço (migração 0049):** dia avulso ganha **horário de
  início/fim** (selects); **carimbo** (quem/quando liberou + antecedência do
  aviso); **editar** dias futuros (`update_special_day` com histórico
  `agenda_open_day_history` + notifica envolvidos), passados viram **histórico**
  (não edita/remove — bloqueado no RPC); botão **"Ver"** o dia na agenda;
  **horário de almoço** na config (`saveLunchBreak` + colunas em
  `clinic_agenda_settings`) bloqueia agendamento normal no almoço (encaixe livre)
  e aparece como **faixa "Almoço"** no Dia e na Semana; dia avulso em **destaque**
  no Dia/Semana/Mês. Admin Master também faz tudo (RPCs e telas liberadas).

- **GR6 — Planejamento Anual de Atendimento (migração 0050):** tela
  `/agenda/planejamento-anual` (Gerente/Admin) com seletor de ano, **resumo**
  (dias trabalháveis, horas estimadas, contadores por tipo, feriados
  trabalha/fecha/a-decidir), **visão dos 12 meses**, **confirmar feriados** ali,
  e **itens** (`agenda_plan_items`): Recesso, Férias coletivas, Férias
  individuais, Evento, Treinamento, Manutenção — com período, pessoas (férias
  individuais), histórico (`agenda_plan_item_history`) e notificação. Itens
  **fecham a agenda** no período (individuais = só as pessoas), inclusive
  encaixe; um **dia avulso** liberado passa por cima. Só edita/remove futuro.
  Marcação na agenda Dia (banner)/Semana/Mês. RPCs create/update/delete_plan_item.

**Refinamentos GR1–GR6 COMPLETOS.**

- **LOTE H — Cronômetros do Atendimento (sem migração, v0.8.4):** o painel
  `/atendimento` agora tem cronômetros **em tempo real** (tick a cada segundo,
  `attendance-panel.tsx`): **A chegar** liga cronômetro de **atraso** a partir do
  horário se não houve check-in; **Em espera** mostra **há quanto tempo** espera
  (desde o check-in) + se **chegou adiantado/atrasado** e a hora do check-in;
  **Em atendimento** mostra **há quanto tempo** está em atendimento (desde a
  chamada); **Concluído** mostra só o **horário de conclusão** + durações. Usa os
  carimbos já existentes (`checked_in_at`/`called_at`/`done_at`).

**LOTE PRONTUÁRIOS — em curso.**
- **P1 — Renomear + abas (sem migração, v0.8.5):** "Clientes" virou **Prontuários**
  no menu e nos títulos; a **rota** mudou de `/clientes` para `/prontuarios`
  (pasta renomeada + redirecionamento no `next.config.ts` para os links antigos
  não darem 404). A lista virou **abas** (usuário de unidade): **Ativos** (lista +
  filtros + aviso de início de tratamento), **Aniversariantes** (Hoje / Esta
  semana = próximos 7 dias / Este mês, com idade e telefone — `src/lib/birthdays.ts`),
  **Transferidos** e **Compartilhados** (antes eram blocos soltos no rodapé). O
  aviso automático de aniversário para a Recepção é a P2. Franqueadora segue com
  a visão de rede (sem abas de unidade). Sem nova migração.

- **P2 — Aniversariantes + aviso da Recepção (migração 0051, v0.8.6):** ao abrir
  o sistema (página **Início** e aba **Prontuários**), a **Recepção** da unidade
  recebe — **uma vez por dia** — uma notificação com os aniversariantes a
  parabenizar. **Antecipa fim de semana/feriado:** cobre hoje + a sequência de
  dias fechados imediatamente à frente, até o próximo dia de atendimento (usa a
  config da agenda + feriados + dias avulsos). RPC SECURITY DEFINER
  `notify_birthday_clients` (idempotente: dedupe pelo `link` com a data do dia).
  Nova categoria **"Aniversários"** na central de notificações.

- **P3 — Anamnese (migração 0052, v0.8.7):** nova seção **Anamnese** na ficha
  (logo abaixo da Avaliação clínica), preenchida pelo **Coordenador Clínico**
  (ou Admin) com 4 campos livres — **queixa principal, histórico de saúde,
  histórico odontológico, estilo de vida**. Atrás do **consentimento** (LGPD);
  **leitura** para Planner/Gerente/Admin (mesma RLS das considerações). Abre em
  **leitura** com botão **Editar**; guarda **versões anteriores**
  (`clinical_anamnesis_revisions`, "Histórico de versões"). Uma anamnese por
  cliente **por unidade** (a unidade compartilhada mantém a sua). Tabelas
  `clinical_anamnesis` (+ revisões) + RLS.

**LOTE PRONTUÁRIOS COMPLETO (P1–P3).** Migrações: **0051–0052**.

**LOTE ANAMNESE configurável (em curso) — feedback do dono + PDF da ficha.**
Decisões: Admin Master cria as **fichas-padrão da rede**; o Coordenador pode
**acrescentar perguntas** da sua unidade às fichas existentes (sem excluir as da
rede, sem criar fichas próprias). A anamnese de 4 campos (P3) será **substituída**.
- **A1 — Bug do consentimento (v0.8.8, sem migração):** botão **"Preencher
  anamnese"** libera o formulário ao registrar o consentimento, sem recarregar.
- **A2 — Configurador de fichas + ficha "Geral" (migração 0053, v0.8.9):** tabelas
  `anamnesis_templates` + `anamnesis_questions` (clinic_id NULL = pergunta da
  rede; preenchido = acréscimo da unidade) + RLS (Admin escreve a rede;
  Coordenador só acréscimos da sua unidade). Tela **Administração → Fichas de
  Anamnese** (`/admin/anamnese`) para criar/editar fichas e perguntas (tipos:
  Sim/Não, Sim/Não/Não sei, escolha única, lista de marcar, texto curto/longo),
  marcar **campo de detalhe ao "Sim"**, **obrigatória** e **alerta** (com
  mensagem/condição). Ficha **"Geral"** já semeada com as perguntas do PDF.
- **A3 — Preenchimento no prontuário (migração 0054, v0.9.0):** tabelas
  `anamnesis_fills` (versão imutável por preenchimento) + `anamnesis_answers`
  (respostas com a pergunta carimbada) + RLS — **Dentista** entra como
  visualizador (além de Planner/Gerente/Admin); Coordenador preenche. Na ficha,
  o componente `anamnesis-fill.tsx` substitui a anamnese de 4 campos: o
  Coordenador **escolhe a ficha**, responde **clicando** (Sim/Não, listas,
  texto), e pode **adicionar pergunta** (só para o cliente ou salvando na ficha
  da unidade via checkbox → vira pergunta `clinic_id` da unidade). **Alertas**
  das respostas aparecem numa **faixa no topo do prontuário** (`evaluateAlerts`).
  Cada save cria uma **nova versão** (histórico). A anamnese antiga (P3) saiu.
- **A4 — Obrigatoriedade + reavaliação + "sem alterações" (sem migração,
  v0.9.1):** envio ao **Centro de Planejamento** **bloqueado** (botão desabilitado
  + aviso na Avaliação clínica) enquanto a anamnese não estiver preenchida
  (1ª consulta) ou estiver vencida na **reavaliação** (Fase 6, >12 meses). Aviso
  no topo do prontuário cobrando o preenchimento/atualização. "Atualizar" abre a
  ficha **pré-preenchida** (já vinha da A3). Ao salvar sem mudar nada, registra a
  versão como **"sem alterações"** (`no_changes`, comparando a assinatura das
  respostas) — aparece no histórico e no aviso.

**LOTE ANAMNESE COMPLETO (A1–A4).** Migrações: **0053–0054**.

**LOTE PROCEDIMENTOS (em curso) — tempo estimado.**
- **PR1 — Tempo estimado no cadastro (migração 0055, v0.9.2):** coluna
  `procedures.estimated_minutes`; campo **"Tempo estimado (min)"** no cadastro/
  edição, exibição na lista, e na **importação Excel** (nova coluna "Tempo
  Estimado (min)" + larguras de coluna + aba "Instruções" no modelo). Tipo
  `Procedure.estimatedMinutes` propagado (ficha + cockpit do plano).
  Obs.: cabeçalho em negrito/cor no Excel exigiria trocar a lib (exceljs).

**Ampliação (feedback do dono) — "Protocolo de sessões".** Decisões: protocolo
**padrão da Rede** (Admin/Planner) + **personalização por unidade** (Coordenador
Clínico **e** Planner); o dentista **só marca finalizado** e o sistema **calcula
o tempo real** pelo atendimento (Lote H), **rateando por procedimento** quando o
agendamento tem vários. Etapas: **E1** protocolo da Rede; **E2** override por
unidade; **E3** planejamento com sugestões + médias reais (Rede/Unidade/dentista);
**E4** agendamento por sessão; **E5** execução/auditoria + médias derivadas.
- **E1 — Protocolo de sessões da Rede (migração 0056, v0.9.3):** tabela
  `procedure_sessions` (clinic_id NULL = Rede; preenchido = unidade) + RLS
  (Rede=Admin/Planner; unidade=Admin/Planner/Coordenador). No cadastro, botão
  **relógio** abre o **protocolo**: "sessão única" ou "várias sessões", cada
  sessão com **nome** + **tempo (seletor 15/15 min)**, com **soma automática** e
  contagem; salvar recalcula `procedures.estimated_minutes` (total da Rede). O
  campo solto de tempo do PR1 saiu do formulário (o total vem do protocolo; a
  importação ainda define um tempo de sessão única). Lista mostra "N sessões · Xh".
- **E2 + ajustes (sem migração, v0.9.4):** **protocolo por unidade** — no modo
  unidade, o relógio abre o protocolo da unidade (base = padrão da Rede; salvar
  cria a personalização; "Remover personalização" volta ao padrão). RLS já cobria
  (Admin/Planner/Coordenador). O **Coordenador Clínico** agora acessa
  `/procedimentos` **só no modo unidade** (sem catálogo/preços), restrito às suas
  unidades. Ajustes: o **relógio do protocolo** e o **histórico** ficam acessíveis
  também ao **editar** o procedimento; o **histórico** vira um painel reutilizável
  mostrado **só ao clicar** (`ChangeHistory`). Action `clearProcedureSessions`.
  Mais 2 ajustes (v0.9.5): concordância "1 sessão/2 sessões" e linha
  **Rede/Unidade** abaixo do nome do procedimento.
- **E3 — Planejamento com sugestões (migração 0057, v0.9.6):** o item do plano
  (`treatment_plan_option_items`) ganhou **planned_sessions** + **planned_total_minutes**.
  No editor do plano (ficha + cockpit), ao escolher um procedimento o sistema
  **sugere** sessões/tempo da **Unidade** (ou da **Rede**); o Planner **ajusta**
  por procedimento. Mostra a **base sugerida (Rede/Unidade)** e as **médias reais
  (unidade/dentista)** como "sem histórico ainda" (serão preenchidas na E5). Os
  valores planejados seguem para o agendamento por sessão (E4). `protocolByProcedure`
  carregado nas duas páginas; `BudgetItem` ganhou plannedSessions/plannedMinutes.
  Próximas: **E4** (agendamento por sessão), **E5** (execução/auditoria + médias).
- **Ajustes do planejamento (sem migração, v0.9.7):** **botão "Abrir cockpit"**
  na ficha (Planner); **Pilar da Metodologia** no editor do plano com **sugestão
  automática** (maior soma de valor por pilar, entre Saúde/Função/Estética/
  Prevenção) e **confirmação do pilar no envio** ao Coordenador (o Planner pode
  alterar; decisão final é dele) — `suggestTreatmentPillar` + `setTreatmentPillar`;
  ao colocar **2× o mesmo procedimento**, a sugestão de sessões/tempo **reescala
  (base × qtd)** e pede confirmação. (A visualização das sessões pelo Coordenador
  já veio na E3.)
- **E4a — Sessões a agendar na ficha (migração 0058, v0.9.8):** decisões do dono:
  agendar **nos dois lugares** (ficha + agenda) e **gerar na Fase 5**. Tabela
  `treatment_sessions` + `appointments.treatment_session_id` + RPC idempotente
  `ensure_treatment_sessions` (gera uma linha por sessão planejada da **opção
  principal aprovada** quando o cliente entra em Início de Tratamento, com o
  tempo de cada sessão). Painel **"Sessões do tratamento a agendar"** na ficha
  (`treatment-sessions-panel.tsx`): lista por procedimento + status; **"Agendar"**
  abre o formulário já com a **duração** da sessão (`AppointmentFormDialog` ganhou
  `initialDuration`). **E4b** (vínculo sessão↔agendamento + status + sugestão na
  agenda) e **E5** (execução + médias) a seguir.
- **E4b — Vínculo + sugestão na agenda (sem migração, v0.9.9):** ao agendar uma
  sessão, o `createAppointment` grava `appointments.treatment_session_id` e marca
  a sessão como **agendada** (`status='scheduled'`, `appointment_id`). No
  formulário da **Agenda**, ao escolher um cliente, aparecem **chips das sessões
  pendentes do plano** (`getClientPendingSessions`) — clicar preenche a duração e
  vincula o agendamento à sessão. `AppointmentFormDialog` ganhou
  `treatmentSessionId`. **E5** (execução + médias reais) a seguir.
- **E5 — Execução das sessões + médias reais (migração 0059, v0.10.0):** quando o
  dentista **conclui o atendimento** (painel `/atendimento` → `update_attendance`),
  as sessões ligadas ao agendamento viram **"Concluído"** com o **tempo real** de
  atendimento (chamada→conclusão). Quando o agendamento executou **mais de uma
  sessão/procedimento**, o tempo é **rateado** proporcionalmente ao tempo
  planejado de cada um (rateio igual quando não há tempo planejado) — helper
  `settle_treatment_sessions` chamado de dentro do `update_attendance`; colunas
  novas `treatment_sessions.actual_minutes` + `executed_by`. As médias reais
  alimentam: (a) o **editor do plano** — placeholder "sem histórico ainda" agora
  mostra a **média realizada na unidade** (`procedure_real_stats`, considera só
  tratamentos totalmente concluídos); (b) a **agenda** — ao marcar sessões + um
  dentista, mostra a **média real daquele dentista** por procedimento
  (`provider_procedure_minutes` / `getProviderProcedureStats`). O formulário da
  agenda passou a permitir **marcar mais de uma sessão** no mesmo horário (chips
  multi-seleção, duração soma sozinha → cria o caso do rateio;
  `createAppointment` lê `treatment_session_ids`). O painel da ficha mostra
  **"Concluído · durou X min"**. **Lote Procedimentos completo.**
- **Apresentação do plano — Camada 1 (interna) (sem migração, v0.10.1):** decisão
  do dono — **gerar pode ser interno OU externo (Gamma)**; **focar agora na
  Camada 1 (interna)**, deixando a integração com o Gamma para a Camada 2.
  Tela **"Modo Apresentação"** (`/apresentacao/[clientId]` + `presentation-view.tsx`)
  montada da **opção principal aprovada**: capa (cliente/unidade/data/**pilar do
  tratamento**), queixa/condição (diagnóstico + considerações clínicas), imagens
  (URLs assinadas, só dentro do sistema — LGPD), proposta (procedimentos,
  sessões, tempo, valor total) e próximas etapas. Botão **Baixar PDF** (impressão
  isolada via `@media print`). Entrada: botão **"Apresentação"** na ficha
  (Planner/Coordenador/Gerente/**Comercial**, quando o plano está aprovado) e no
  cabeçalho do **cockpit**. Acesso na página: Planner, Comercial, Coordenador,
  Gerente, Admin.
- **Apresentação — Camada 1.1 (mais detalhe) (migração 0060, v0.10.2):** o
  Planner passa a registrar **Objetivos do tratamento** e **Considerações do
  planejamento** no editor do plano (`treatment_plans.objectives` +
  `planning_notes`, action `savePlanNarrative`). A apresentação ganhou as seções
  **Objetivos**, **Considerações do planejamento** e **"Plano de tratamento —
  sessão por sessão"** (lista numerada de todas as sessões, com o nome/o que será
  feito + tempo, puxada do **protocolo** de cada procedimento — unidade > Rede;
  sem protocolo, cai na contagem planejada). Linguagem voltada ao cliente +
  **aviso de fluxo** (só na tela): "plano montado pelo Planner; o Consultor
  Comercial apresenta".
- **Apresentação — Camada 2 (Gamma) (sem migração, v0.10.3):** botão **"Gerar no
  Gamma"** na tela de apresentação. Integração com a **Generate API do Gamma**
  (`https://public-api.gamma.app/**v1.0**/generations`, header `X-API-KEY`,
  `GAMMA_API_KEY` em env): POST devolve `generationId`; o navegador faz **polling**
  de `getGammaStatus` até `completed`, que traz o **gammaUrl** (deck editável).
  Carregamento dos dados extraído para `presentation-data.ts` (compartilhado
  page+action); `actions.ts` monta o texto (markdown, 1 card por bloco com
  `---`), `imageOptions.source=noImages`, `textOptions.language=pt-br`. **Decisão
  do dono (achado técnico):** a API do Gamma **não insere as fotos específicas do
  paciente** — o deck é gerado **sem imagens**; o usuário **abre o gammaUrl,
  adiciona as fotos e exporta PPTX/PDF lá** (as fotos com qualidade seguem no PDF
  interno da Camada 1). Cada geração consome ~**3 créditos** da conta Gamma.
  `logAudit` action `export` entityType `presentation`. **Apresentação do plano
  (lote original) COMPLETA.** Pendência operacional: o dono deve cadastrar
  `GAMMA_API_KEY` nas **Environment Variables da Vercel** para funcionar no ar
  (no local já está no `.env.local`, fora do git).

**TESTE GERAL DO MVP (04/07/2026):** o dono rodou o roteiro completo
(`docs/ROTEIRO-TESTE-GERAL.md`) e devolveu ~60 pontos, todos registrados no
**LOTE H** do `docs/BACKLOG.md` em 4 grupos: **H1** bugs/segurança (10),
**H2** ajustes rápidos (12), **H3** melhorias médias (15), **H4** módulos novos
(14). Ordem combinada: H1 → H2 → priorizar H3/H4 com o dono.

**LOTE H1 — bugs do teste geral (em curso).**
- **H1a — Permissão/acesso (sem migração, v0.10.4):** corrige os 2 itens de
  acesso. **H1.1 Relatórios:** a tela `/relatorios` avaliava o papel de gestão
  em QUALQUER unidade do usuário e confiava só na RLS — uma recepcionista que é
  gerente em outra unidade via a rede toda. Agora o papel vale na **clínica
  ativa** (Admin = tudo; Franqueadora staff/planner/consultor = escopo de
  unidades via `user_full_access_clinic_ids`; Gerente = a unidade ativa;
  Franqueado = as suas) e TODAS as consultas (agendamentos, clientes, planos,
  seletor de unidade) filtram por `clinic_id` dentro do escopo; o item de menu
  (layout) segue a mesma regra. **H1.2 Apresentação p/ o Comercial:** o papel do
  Consultor fica na **Franqueadora** (com escopo de unidades), nunca na clínica
  do cliente — a checagem `hasRoleInClinic(clínica do cliente)` sempre falhava.
  Novo helper `hasRoleWithScopeForClinic` (`src/lib/auth.ts`, usa a RPC
  `user_full_access_clinic_ids`) aplicado em `presentation-data.ts` (acesso à
  tela/Gamma) e no `canPresent` da ficha (botão "Apresentação").
- **H1b — Regras de chamada no atendimento (migração 0061, v0.10.5):**
  **H1.3** um cliente não pode estar em **dois atendimentos ao mesmo tempo** —
  chamar quem já está "Em atendimento" em outro agendamento é bloqueado no
  banco (`CLIENT_BUSY`) e o card em espera troca o botão por "Em atendimento
  com outro profissional". **H1.4** quem chama o cliente é o **profissional do
  agendamento** (ou Admin); o Coordenador vê a sala de espera mas não chama
  cliente de outro profissional (`NOT_PROVIDER`; sem profissional definido vale
  a regra antiga por função). `update_attendance` reescrita (corpo da 0059 +
  travas); botão "Chamar" por linha no painel (`canCallRow`); mensagens pt-BR
  na action `updateAttendance`.
- **H1c — Sessões no agendamento + dia avulso (sem migração, v0.10.6):**
  **H1.5** as sessões do tratamento não "somem" mais: o pop-up **"i"** do card
  mostra as sessões vinculadas (`getAppointmentSessionOptions`); a **edição** do
  agendamento carrega os chips com as sessões vinculadas pré-marcadas + as
  pendentes do cliente (desmarcar devolve a sessão para "a agendar");
  `updateAppointment` sincroniza os vínculos (link/unlink + referência
  principal em `appointments.treatment_session_id`), só quando o formulário
  enviou o campo (arrastar para remarcar não mexe) e registra a mudança no
  audit. **H1.6** o seletor de horário do formulário passou a conhecer o **dia
  avulso** (oferece a janela própria do dia mesmo em dia da semana fechado) e o
  **feriado sem atendimento** (`getDaySchedule`), com aviso na hora de escolher
  a data ("Dia avulso liberado — atendimento das X às Y" / "Feriado sem
  atendimento nesta unidade", adiantando parte do H2.9). A grade do Dia passa
  `activeClinicId` ao editar.
- **H1d — Troca de unidade + autopreenchimento (sem migração, v0.10.7):**
  **H1.7** trocar de unidade no seletor agora **fecha a tela da unidade
  anterior** (`router.push("/")`, para uma ficha da unidade A não continuar
  aberta na B); e o usuário com **mais de uma unidade** (sem Franqueadora, que
  entra direto) **escolhe a unidade no login** numa tela de boas-vindas
  (`ChooseClinicWelcome`, mostrada pelo layout quando não há escolha explícita
  ainda) — `SessionContext.activeClinicExplicit` distingue a escolha real do
  padrão, e o padrão passou a priorizar a **Franqueadora**. **H1.9** o
  autopreenchimento por CPF agora traz **todos os dados** do cliente já
  existente (e-mail, endereço completo, etc.), não só nome/telefone/nascimento
  — `lookupCpfForRegistration` devolve um `ClientAutofill` (respeitando a RLS:
  sem acesso, campos vazios) e o formulário virou controlado nesses campos.

- **H1e — Teto de cadeiras pelo Admin (migração 0062, v0.10.8):** **H1.10** quem
  define quantas salas/cadeiras a unidade tem é o **Admin Master**, no cadastro
  da clínica (`clinics.max_rooms`, campo "Salas de atendimento (cadeiras)" só
  para unidades). A **Gerente** continua nomeando/ativando/desativando e
  escolhendo a sala do Coordenador em "Configurar agenda", mas o botão
  **"Adicionar sala"** some ao atingir o teto e a action `addRoom` bloqueia no
  servidor; o editor mostra "N de M cadeiras". Editar a clínica não deixa
  **reduzir** o teto abaixo das salas já criadas. Backfill: unidades existentes
  recebem `greatest(salas atuais, 4)`.
- **H1f — Encerrar compartilhamento na lista (sem migração, v0.10.9):** **H1.8**
  a aba **Compartilhados** dos Prontuários agora lista os compartilhamentos
  ativos da unidade nos **dois sentidos** (recebidos da outra unidade + enviados
  para outra) com **detalhes** (cliente, clínica dona, unidade compartilhada,
  motivo, desde quando, quem compartilhou) e um botão **Encerrar** por linha
  (`shared-clients-list.tsx` + `endClientShare`). Quem encerra: Recepção,
  Coordenador, Gerente ou Admin (o banco já permitia ambos os lados e já
  **notifica as duas unidades** ao iniciar/encerrar — migração 0038, nada novo
  no banco). O card da ficha (`ClientShares`) já tinha o Encerrar; o problema era
  achá-lo na lista. **LOTE H1 (Grupo 1 — bugs/segurança) COMPLETO (H1.1–H1.10).**

**LOTE H2 — ajustes rápidos do teste geral COMPLETO (sem migração, v0.11.0):**
**H2.1** aba "Ativos" → **"Clientes"** (a contagem soma ativos+inativos).
**H2.2** "Usuários" → **"Risartanos"** (menu + título; rota mantida). **H2.3**
envio do plano **sem etapa de confirmação** do pilar — só exige o pilar definido
(botão desabilitado + dica). **H2.4** depois de ir ao Comercial o **"Reabrir
para edição" some** (`canReopen` exige Fase 3; nota explicativa no lugar).
**H2.5/H2.6** trocar de visão na agenda parte de **HOJE** (Dia abre o dia de
hoje; Mês abre o mês atual) — `AgendaToolbar` usa `todayIso`. **H2.7** na visão
Semana, **clicar no dia** (cabeçalho) abre a visão Dia. **H2.8** card de **15
min** virou compacto de uma linha com o **nome do cliente** visível (Dia +
Semana; `compact` quando altura < 40px). **H2.9** encaixe em dia fechado mostra
**alerta âmbar na escolha da data** (complementa o aviso de feriado/dia avulso
do H1c). **H2.10** clicar em **dia/horário passado** não abre o pop-up — só um
aviso (Dia + Semana). **H2.11** o pop-up **"i"** ganhou **"Alterar situação"**
(cancelar/faltou etc.) para Recepção/Gerente/Admin em qualquer visão — e
cancelamento/falta **devolve as sessões do tratamento** para "a agendar"
(`updateAppointmentStatus`). **H2.12** já saíra no H1c (sessões no "i").

**H4.4 — Tela de Planos de Tratamento (sem migração, v0.11.1):** nova central
**"Planos de Tratamento"** no menu (`/planos`), para gestão/planner/comercial
(escopo por papel na clínica ativa, como /relatorios: Admin = tudo;
Franqueadora = escopo; Coordenador/Gerente = a unidade; Franqueado = as dele).
**Chips coloridos com contadores** por situação — Em planejamento / Aguardando
aprovação / Aprovado—no Centro / Fase comercial / Aguardando iniciar / Em
tratamento / Finalizado — clicáveis para filtrar (situação = status do plano +
fase/sub-status da jornada, `classify()`); **busca por cliente** + filtro de
unidade; tabela com selo colorido, fase, datas e ações (Ficha / Cockpit p/
Planner-Admin); bloco **"Relatório dos planos"**: totais (aprovados, chegaram
ao tratamento Fase 5+, ainda em negociação Fases 3–4) + quadro unidade ×
situação. Decisão do dono: H4.4 primeiro; depois seguir a ordem numérica do
backlog (H3.1 em diante).

## 3. Próximos passos (ordem de prioridade)

> **Roadmap completo com o "como construir" de cada item: `docs/ROADMAP.md`**
> (criado em 04/07/2026 a pedido do dono — ler antes de iniciar cada lote).

### A fila de HOJE (24/08/2026)

Financeiro (FIN0→FIN8), Estoque (E1→E5) e Compras (C1→C4) estão **completos**.
Ordem definida pelo dono: **testes automáticos primeiro, lançamento depois.**

1. ~~**Camada 1 — conferência dos dados**~~ ✅ `npm run check:dados` /
   **`Conferir Sistema.bat`**: 10 invariantes do razão, estoque, compras e taxas.
2. ~~**Camada 2 — varredura de telas**~~ ✅ `npm run check:telas` /
   **`Conferir Telas.bat`**: abre todas as rotas com o acesso de cada papel.
3. ~~**Camada 3 — ponta a ponta (Playwright)**~~ ✅ — banco de teste no ar e os
   **sete fluxos planejados cobertos**, incluindo a baixa automática do estoque.
   Detalhe abaixo.
4. ~~**Preparar o lançamento:** limpeza dos dados de teste~~ ✅ **EXECUTADA em
   28/08/2026** (detalhe abaixo). Depois: ZapSign e ASAAS, por decisão do dono
   **depois de publicar**.
5. ~~**Publicar o sistema**~~ ✅ **NO AR desde 31/08/2026** — detalhe abaixo.
6. ~~**Ambiente de treino**~~ ✅ `risarte-treino.vercel.app`, faixa amarela e
   **uma senha por papel** (`npm run senhas:treino`).
7. ~~**Matriz de permissões editável**~~ ✅ **v0.225.0 · migração 0246** —
   detalhe abaixo.
8. ~~**Manual dentro do sistema + diário do sistema**~~ ✅ **v0.226.0 ·
   migração 0247** — detalhe abaixo.

### MANUAL NO SISTEMA E DIÁRIO DO SISTEMA (04/09/2026, migração 0247)

**Ordem do dono:** *"toda alteração que fizermos no sistema a partir de agora
faça sempre atualização no manual"* + *"crie uma tela de log de atualizações,
bugs, erros e alertas"*.

**A regra virou a seção 0c do `CLAUDE.md`.** O gatilho é *"a equipe percebe na
tela?"* — não o tamanho da mudança. Tela, botão, texto, regra, permissão e
fluxo entram no manual; refatoração e script ficam só aqui.

**E ela deixou de depender de memória.** `src/lib/__tests__/changelog.test.ts`
recusa `APP_VERSION` sem entrada em `src/lib/changelog.ts`: **bumpar a versão
sem escrever a novidade quebra o portão de entrega.** Foi de propósito — regra
que depende de alguém lembrar some na primeira entrega apertada. (Provado ao
escrever: o teste falhou cobrando o bump de 0.225.0 → 0.226.0.)

**`/manual`** — o manual dentro do sistema, com índice lateral e busca sem
acento. Lê **o mesmo `.md`** que o Word (`outputFileTracingIncludes` no
`next.config.ts`): uma fonte, dois destinos, senão divergem e ninguém sabe qual
está certo. Antes disto o manual só existia como arquivo circulando por
mensagem — sempre haveria alguém operando pela versão de três meses atrás, sem
meio de saber disso.

**`/sistema`** — três abas, todas ligadas por link (`?aba=`), não por estado de
tela: assim a tela de erro manda a pessoa direto ao formulário preenchido.

- **Novidades** — vem do **código** (`changelog.ts`), não do banco. Código
  viaja sozinho para os dois ambientes; dado não viaja (seção 0b). Numa tabela,
  o treino mostraria lista vazia ou diferente da produção. Filtrada por papel:
  lista cheia de coisa que não é sua é lista que ninguém lê.
- **Problemas** — `system_reports`. **Fecha a lacuna que o próprio manual
  declarava na §9.6** ("não existe canal de suporte configurado"). E substitui
  o formulário de doze linhas da §9.4, que ninguém preenchia com paciente
  esperando: o sistema manda quem, função, unidade, tela, versão e navegador; a
  pessoa escreve só o que aconteceu. Código `OC-`.
- **Alertas** — **não calcula nada**: lê o que o FIN7.3 e o Estoque já
  apuraram. Recalcular criaria uma segunda régua para o mesmo número, e a hora
  em que as duas discordassem seria a hora em que alguém precisa confiar nelas.
  **Não abre porta nova:** cada fonte traz a guarda que já tem.

**Decisões do dono (04/09/2026):** os problemas são visíveis para **a unidade
inteira** (evita cinco relatos do mesmo caso, e o segundo já lê a resposta do
primeiro); e o manual **entra no sistema**, além do Word.

**Regras que ficaram no banco:** `answer_system_report` **recusa encerrar sem
resposta escrita** (`ANSWER_REQUIRED`) — encerrar em silêncio é o que faz uma
equipe parar de relatar. E o `reporter_role` é **congelado** no relato: quem
relatou como recepcionista e virou gerente não pode aparecer como gerente num
problema que viu no balcão.

**`src/app/(app)/error.tsx` — o sistema não tinha NENHUMA tela de erro.** Uma
exceção mostrava a tela crua do Next.js, em inglês, sem registro nenhum. Agora:
explicação em português, o código do erro (`digest`) e um botão que abre o
relato já preenchido. **Não grava sozinha** — erro em laço geraria centenas de
linhas iguais e afogaria os relatos de gente, que são os que têm contexto.
Captura automática fica para depois, com limite de repetição.

**Duas dívidas minhas, pagas no caminho:** o `lint` tinha 4 problemas que eu
mesmo introduzi na sessão anterior (o gerador do Word em `.cjs`, fora do padrão
`.mjs` do projeto). **O baseline do lint agora é ZERO** — antes era "3
pré-existentes", e três problemas de tolerância escondem o quarto.

**Ainda não tem:** anexar print, captura automática de erro, aviso quando o
problema muda de situação.

### MATRIZ DE PERMISSÕES EDITÁVEL (01/09/2026, migração 0246)

**`/admin/permissoes`, só o Admin Master.** Quem enxerga cada módulo estava
escrito dentro do código; agora vem da tabela `permission_matrix`. 23
capacidades em 4 grupos, 15 papéis.

**O que a matriz governa, e o que não governa.** As permissões vivem em duas
camadas: o **aplicativo** decide se o módulo abre (o `redirect("/")` no layout);
o **banco** decide, por RLS, o que a pessoa lê e escreve lá dentro — e essas
regras estão dentro de centenas de políticas, cada uma com a lista de papéis no
próprio texto. **A matriz governa a primeira camada.**

Consequência, escrita na própria tela: **desligar sempre funciona**; **ligar**
uma capacidade marcada com *"o banco também decide"* (Financeiro, Estoque,
Compras) abre a tela, mas os dados podem vir vazios. Sem esse aviso, o dono
mexeria achando que mudou a permissão — pior que não ter a tela.

**Decisões de desenho:**

- **A semente reproduz o que o código fazia antes** — ligar a funcionalidade não
  mudou o comportamento de ninguém. Conferido no banco depois de aplicar: 131
  linhas, 22 capacidades, **zero divergências** contra o padrão do código.
- **O Admin Master não entra na matriz.** Passa por cima sempre; poder tirar o
  próprio acesso criaria a porta trancada com a chave dentro.
- A matriz entra na **sessão**, carregada uma vez por requisição. Sem a tabela,
  cai no padrão do código — um sistema que perde todas as permissões porque uma
  consulta falhou é pior que um que mantém o comportamento antigo.
- As funções de acesso (`canViewFinance`, `canManageStock`, `isPurchaser`…)
  mantiveram as assinaturas: **nenhuma tela precisou mudar**.
- Escrita por `set_permission()`, com a guarda repetida **no banco** (testado: um
  visitante sem login recebe `NOT_ALLOWED`). Toda alteração vai para a auditoria.
- **Botão "voltar ao padrão"** por linha: matriz sem volta assusta, e aí ninguém
  experimenta.

**Erro corrigido junto (era meu, de 31/08):** o manual e a matriz em CSV diziam
que *Centro de Planejamento* e *Procedimentos* apareciam para todas as funções.
Sempre foram só do Dentista Planner e do Admin. O erro veio de leitura
incompleta do menu e apareceu ao montar esta tela.

**⚠️ Permissão é DADO: não viaja entre os ambientes.** Mudar na produção não
muda no treino. Ver a seção 0b do `CLAUDE.md`.

### O SISTEMA ESTÁ PUBLICADO (31/08/2026)

**Endereço da equipe: `https://risarte.vercel.app`** — Vercel, projeto `risarte`
na equipe `ri-sz-on`, servido de **São Paulo (gru1)**, publicando o `main`
automaticamente a cada push. O plano estava em **Pro Trial**; precisa virar Pro
antes do fim do teste (o gratuito proíbe uso comercial).

Guia clique a clique e processo de atualização: os dois documentos publicados
como artefato — *Publicar o riSZon* e *Lançamento do riSZon*.

**Segurança conferida antes de publicar, contra o banco de verdade:**
com a chave pública não se lê nenhuma tabela (a trava por linha funciona);
auto-cadastro **fechado** (`Signups not allowed for this instance`); todos os
baldes de arquivo privados.

**A publicação custou horas por causa de UM caractere — e a lição não é o
caractere.** O `NEXT_PUBLIC_SUPABASE_URL` foi cadastrado como
`https://…supabase.co/rest/v1/` (o dono copiou o endereço da API REST, que o
Supabase mostra colado ao Project URL). O login batia em
`…/rest/v1/auth/v1/token` e recebia **404**.

O que fez isso durar horas foi a **tela de login, que dizia "e-mail ou senha
incorretos" para QUALQUER falha** — inclusive 404 de configuração. Eu li a
mensagem como informação e fui atrás de senha, autopreenchimento e janela
anônima. Corrigido na **v0.224.0**: só a credencial inválida menciona e-mail e
senha (e é a mesma resposta para e-mail inexistente, preservando o sigilo);
tudo o mais diz o que é, e o desconhecido mostra o código. **Assim que a tela
disse 404, a causa apareceu em dois minutos.** Sete testes prendem a regra.

**Duas armadilhas da Vercel, para a próxima:**

- **Variável `NEXT_PUBLIC_` é embutida no código na MONTAGEM.** Mudar o valor
  não muda o site: exige republicar — e **com "Use existing Build Cache"
  desmarcado**, senão ela reaproveita o pacote antigo com o valor velho. Foi o
  que fez a primeira tentativa de correção não surtir efeito.
- **Variável marcada como `Secret` não pode ser lida depois**, nem pelo dono.
  As duas `NEXT_PUBLIC_` foram recriadas como **Config** (elas vão para o
  navegador por natureza; quem protege o dado é a RLS). Só a
  `SUPABASE_SERVICE_ROLE_KEY` é `Secret`.

**Pendente antes de abrir para a equipe:** efetivar o plano Pro (Vercel e
Supabase), backups diários, *leaked password protection*, verificação em duas
etapas na conta do Supabase, e o **ambiente de treino** (segundo projeto na
Vercel apontando para o banco de teste, com `NEXT_PUBLIC_AMBIENTE=treino`).

### Limpeza dos dados de teste — EXECUTADA em 28/08/2026

**Resultado conferido no banco, não só na tela:**

```
CLÍNICA:      RF — RISARTE Franchising (franchisor, own)
USUÁRIO:      o Admin Master, e mais nenhum
EMPRESA:      Agropecuária Inocente — 8 colaboradores, 14 dependentes,
              todos sem ficha de paciente e sem unidade (como previsto)
ZERADOS:      pacientes, agendamentos, sessões, razão, parcelas, contas a
              pagar, estoque, procedimentos, avisos, auditoria, fornecedores,
              meses fechados, adesões PPR+, Risartanos, contas bancárias
INTACTOS:     plano de contas (84), centros de custo (5), taxas da rede (6),
              especialidades (18), níveis de carreira (4), categorias de bens
              (6), modelos de documento (7), fichas de anamnese (2) com 36
              perguntas, planos PPR+ (4)
ARQUIVOS:     82 apagados do armazenamento; zero sobrando nos 9 baldes
NUMERAÇÃO:    contadores zerados — o próximo paciente será o CAM-00001
```

**Uma expectativa minha estava errada e vale registrar:** eu disse ao dono que
sobrariam 17 colaboradores; sobraram 8. Os 17 eram o total da REDE, espalhados
pelas 4 empresas — a Agropecuária sempre teve 8. Conferido contra a cópia de
segurança, empresa por empresa. **Número esperado que sai errado tem de ser
explicado, não arredondado.**

### ⚠️ O DANO COLATERAL — o Risarte Academy (31/08/2026)

Ao investigar três baldes de arquivo que eu havia chamado de "órfãos", apareceu
um **terceiro sistema**: o **Risarte Academy**
(`PROJETOS RISARTE/risarte-academy`), schema `treinamento`, **no mesmo banco**,
compartilhando os logins pelo `auth.users`. Ver a seção 0 do `CLAUDE.md`.

**O que se perdeu:** a limpeza apagou 19 usuários e a cascata levou junto as
matrículas, o progresso e 5 dos 7 certificados do Academy. Os **arquivos** (8
mídias de curso, 7 certificados, 4 capas) eu devolvi do backup; as **linhas**
não tinham cópia — os três backups anteriores nunca cobriram o `treinamento`.

**Encadeamento dos erros, para não repetir:**

1. Inventariei o banco lendo `supabase/migrations/` **deste** repositório e
   anunciei "159 tabelas" como se fosse o banco. Eram as nossas.
2. Vi três baldes sem referência **neste repositório** e concluí "órfãos" — a
   conclusão certa exigia perguntar *por que existem*, o que levou dez minutos
   quando finalmente foi feito.
3. `delete from auth.users` era território comum, e eu não sabia que era.

**Corrigido:** `scripts/backup-producao.mjs` passou a ler o catálogo do próprio
banco, schema por schema — **202 tabelas contra as 175 de antes**. E
`scripts/limpar-arquivos-de-teste.mjs` agora declara os três baldes como **de
outro sistema** e não os toca (o comentário anterior dizia o contrário, e teria
levado alguém a repetir o estrago).

**Limpeza do Academy (31/08/2026):** decisão do dono ao saber — tudo lá era
teste; ele recomeça limpo. `supabase/manutencao/limpeza-academy.sql`, ensaiado
no banco de teste com as 14 migrações do Academy aplicadas do zero. Ficaram de
pé as configurações (certificado, ranking, mural), o perfil e a permissão de
admin; conteúdo, atividade e arquivos zerados.

### Como ela foi preparada (mantido como registro)

**Cópia de segurança feita** (`npm run backup:producao`): 175 tabelas dos dois
schemas + os 9 baldes de armazenamento, gravados **fora do repositório** — o
script recusa gravar dentro, porque backup de dado de saúde no Git não se desfaz
pedindo desculpa.

**⚠️ DUAS TENTATIVAS NA PRODUÇÃO PARARAM COM ERRO (28/08/2026), e as duas foram
corrigidas.** Nada foi apagado nas duas vezes: a transação volta atrás inteira,
que é exatamente para isso que ela existe.

1. `23503 ppr_memberships_holder_client_id_fkey` — **o abraço**: a ficha aponta
   para a adesão do PPR+ (`clients.ppr_membership_id`) e a adesão aponta para a
   ficha (`holder_client_id`), as duas bloqueando. Nenhuma podia sair primeiro.
   Corrigido soltando o laço por um lado antes (`update clients set
   ppr_membership_id = null`).
2. `23503 ppr_plan_benefits_procedure_id_fkey` — faltava apagar as **coberturas
   do plano** ligadas a procedimento. O script já apagava as *vantagens*
   (`ppr_plan_perks`) e não as coberturas.

**A lição, e ela vale para a próxima operação destas:** os dois ensaios no banco
de teste passaram **por ausência** — lá não havia adesão de PPR+ nem cobertura
ligada a procedimento. *Ensaio que passa porque o caso não existe não é ensaio.*
Depois do segundo erro, em vez de corrigir e torcer, foi perguntado ao banco
quem BLOQUEIA a exclusão de cada tabela apagada por inteiro (`pg_constraint`,
regra `a`/`r`) — a resposta apontou exatamente uma pendência, a que faltava. Os
ensaios 3 e 4 passaram já com os dois casos montados de propósito.

**A ordem, quando o dono quiser** (com ninguém usando o sistema):

1. `npm run backup:producao` — uma cópia imediatamente antes.
2. `supabase/manutencao/limpeza-dados-de-teste.sql` no SQL Editor. **Não está em
   `supabase/migrations/` de propósito:** aquela pasta é reaplicada inteira ao
   reconstruir o sistema, e um arquivo que apaga dados morando lá seria uma
   bomba de efeito retardado.
3. `npm run limpar:arquivos -- --confirmar` — o SQL apaga o registro da mídia,
   nunca o arquivo (82 arquivos).

**Decisões do dono:** numeração dos pacientes recomeça do 1; o Chat perde as
mensagens e mantém os canais; fornecedores, contas bancárias, cadastro de
Risartano e o calendário de feriados saem; o **Empresarial é limpo junto** (não
havia como deixar de fora — `empresarial.employees.client_id` aponta para
`clients`, então apagar paciente quebraria o vínculo de qualquer jeito);
treinamento e certificados também saem.

**Conferido antes de entregar:** as 140 tabelas citadas existem, e as 45 que
ficam de fora são catálogo ou configuração — uma a uma.

**A auditoria dos códigos saiu daqui (migração 0245, aplicada).** O dono pediu
para verificar se algum código gerado zeraria ou pararia de gerar por causa dos
dígitos. **Oito dos doze quebravam:** o `lpad` do Postgres TRUNCA, e como esses
códigos têm índice único, o efeito não é "parar de contar" — é a **operação
falhar**. O pedido de compra (`PD-`, 4 dígitos) estouraria em pouco mais de um
ano com 200 unidades; foi para 7. E o cliente que entra pelo PPR+ tinha prefixo
do programa com contador **da unidade** contra índice único **da rede** — duas
unidades gerariam o mesmo código, e a limpeza (que zera todos os contadores
juntos) tornaria isso provável no primeiro cliente.

### Camada 3 — onde paramos (24/08/2026)

**Infraestrutura pronta.** Projeto Supabase de teste `bsnptybalszjjbhxeejo`
(sa-east-1), com as **249 migrações aplicadas do zero, sem erro** — primeira
prova de que a pasta de migrações reconstrói o sistema inteiro. Chaves em
`.env.test.local` (fora do Git). App de teste na **porta 3100**, o do dono
continua na 3000; portas, pasta de compilação (`.next-test`) e bancos separados.

```bash
npm run migrar:teste   # aplica as migrações do zero
npm run seed:teste     # 3 clínicas, 1 usuário por papel, catálogo, kits
npm run reset:teste    # limpa o movimento, mantém o cenário
npm run test:e2e       # roda os testes
```

Atalho para o dono: **`Assistir Testes.bat`** (vê o robô usando o sistema em
câmera lenta). Login do app de teste: `admin@example.com` (e os 15 papéis em
`<papel>@example.com`), senha em `.env.test.local`.

**Os sete fluxos planejados estão cobertos (26/08/2026).** Doze arquivos de
teste, do login ao fechamento de competência: jornada (Fases 1→3), avaliação,
planejamento com aprovação, fechamento com a **regra de ouro nos dois sentidos**
(`SALE_NOT_CLOSED` antes, aceita depois), o dinheiro (DRE antes da baixa ===
DRE depois — a correção da 0226 presa por teste), atraso com multa e juros,
split das taxas da rede, taxa da adquirente, cancelamento, **estoque**, compras
e fechamento de competência.

**O último buraco fechou: `10-estoque.spec.ts` está verde.** Ele prova a baixa
automática **completa** — o kit de ATENDIMENTO (gorro, babador) quando o
atendimento encerra, e o kit do PROCEDIMENTO quando a sessão é concluída, item
por item, na quantidade que o kit prevê. O que faltava era um passo do TESTE, não
do sistema: **agendar a SESSÃO** (aba *Sessões & Procedimentos*), não um horário
avulso. O atendimento é o horário; a sessão é o que vai ser feito nele — e sem
sessão vinculada não há o que concluir, logo não há por que o kit sair da gaveta.
O apoio `agendarSessao` (`e2e/apoio.ts`) faz esse caminho.

**Duas coisas aprendidas nessa investigação, e as duas custam caro quando
esquecidas:**

- **`.next-test` corrompida dá 404 em página que existe.** É o mesmo sintoma que
  o `CLAUDE.md` já descreve para o servidor do dono, e engana igual: parece
  permissão ou rota faltando. Agora a pasta é apagada a cada execução, **antes**
  do Playwright (`npm run test:e2e`). Apagar de dentro do `playwright.config.ts`
  **derruba a suíte inteira** — o config é lido de novo por cada processo de
  trabalho, com o servidor já no ar.
- **Aviso modal fechado pelo Esc apaga a tela inteira da árvore de
  acessibilidade** (item 3 da fila de correções). Os avisos passaram a ser
  fechados pelo **botão "Fechar"**, e `garantirTelaVisivel` confere se a tela
  voltou.

**Fila de correções em `docs/CORRECOES-TESTES.md`** — combinado com o dono:
achado não interrompe teste, tudo sai num lote no fim. **Lote 1 entregue**
(v0.220.0 · migração 0244); **lote 2 aberto** com os itens 3 (aria-hidden preso)
e 4 (cronômetro ao vivo desenhado no servidor).

**Testes do dono ainda pendentes:** painel de Compras (C4), recebimento (C3b),
aprovação (C3a, precisa fechar a RC-0001), Empresarial fases 0–8 (nunca testado),
Estoque (kit de atendimento, nota manual, inventário, XML).

### Histórico do LOTE H (concluído — mantido como registro)

1. **H3 em ordem numérica** (decisão do dono, 04/07): ~~H3.1~~ ✅ (v0.11.2,
   formulário reordenado); ~~H3.2~~ ✅ (v0.11.3, "Ver agenda" rica — por dia:
   agendamentos, horários livres p/ o contexto do formulário, feriados,
   fechados, dias avulsos, bloqueios do planejamento anual, com legenda;
   `getMonthAgendaPeek`); ~~H3.3~~ ✅ (v0.11.4, seletor de dias — régua rolável
   `day-strip.tsx` no topo da agenda com disponibilidade verde/vermelho por
   dia, feriados/fechados/avulsos/bloqueios evidentes; clicar abre a visão
   Dia); ~~H3.4~~ ✅ (v0.11.5, migração 0063 — Faltou/Cancelou no "A chegar",
   Desistiu na espera com estado `gave_up`, limite de espera configurável +
   alerta vermelho + notificações repetidas a cada 15 min via
   `notify_attendance_alerts`, aviso diário + banner p/ pendências de dias
   anteriores); ~~H3.5~~ ✅ (v0.11.6, check-in com confirmação — pop-up mostra
   cliente, horário/tipo, profissional e sala antes de registrar a chegada);
   ~~H3.6~~ ✅ (v0.11.7, migração 0064 — troca de profissional de última hora
   no A chegar/Em espera via `swap_appointment_provider`, registro +
   notificações + alerta de frequência); **H3.4b** ✅ (v0.11.8, migração 0065 —
   pendências de dias anteriores carregam para o painel de hoje com "Pendente
   desde DD/MM"; "em atendimento" não concluído bloqueia cadeira+profissional
   via PROVIDER_BUSY/ROOM_BUSY); ~~H3.7~~ ✅ (v0.11.9, migração 0066 —
   visibilidade da SDR: `sdr_accessible_client_ids`; Prontuários/Jornada da SDR
   "pura" só os clientes que ela tocou; ficha bloqueia os demais; agenda
   completa mas nome sem link p/ não-permitidos); ~~H3.8~~ ✅ (v0.12.0, WhatsApp
   manual p/ aniversariantes — painel na aba Aniversariantes com mensagem
   editável {nome} + botão por cliente, e botão no prontuário no dia do
   aniversário; `src/lib/whatsapp.ts`); ~~H3.9~~ ✅ (v0.12.1, migração 0067 — transferência
   notifica sempre o destino, recepção/gerente/coordenador; compartilhamento
   já cobria os 3 papéis das 2 unidades); ~~H3.10~~ ✅ (v0.12.2, migração 0068 —
   enviar ao Planejamento conclui o atendimento automaticamente + avisa a
   recepção + pop-up para agendar a apresentação comercial); ~~H3.11~~ ✅ (v0.12.3, migração 0069 — informações
   complementares ao Centro de Planejamento: card na ficha + notifica o Planner
   + selo "nova info" na fila até abrir o cockpit); ~~H3.12~~ ✅ (v0.12.4, migração
   0070 — mídias: renomear + anotar por foto/arquivo na galeria, excluir com
   confirmação); ~~H3.13~~ ✅ (v0.12.7, cockpit — anamnese em leitura + filtros
   unidade/pilar na fila + rolagem independente das colunas); ~~H3.14~~ ✅
   (v0.12.8, sem migração — sessão agendada na ficha mostra quando/com quem e é
   clicável → abre os detalhes do agendamento); ~~H3.15~~ ✅ (v0.12.9, migração
   0071 — Conversão Comercial verifica apresentação agendada: avisa
   consultor/assistente; sem agendamento → aviso forte à recepção + gerente +
   coordenador; banner/selo no `/planos`; categoria Comercial nas notificações).
   **GRUPO 3 (H3.1–H3.15) COMPLETO**. Em andamento: **AJUSTES PRÉ-GRUPO 4**
   (5 itens do dono) — ~~AJ1~~ ✅ (v0.12.10, migração 0072 — Admin exclui
   cadeira por soft delete; some do futuro, passado marca "(excluída)"); ~~AJ1b~~
   ✅ (v0.12.11, sem migração — cadeiras numa casa só: removido o número de
   `/admin/agenda` e o campo do cadastro da clínica; limite virou campo só do
   Admin em "Configurar agenda"); ~~AJ2~~ ✅ (v0.12.12, migração 0073 —
   agendamento fora do horário permitido: início dentro do horário, fim pode
   passar; alerta a quem agenda + notifica o profissional); ~~AJ3~~ ✅ (v0.12.13,
   sem migração — apresentação marcada + plano não pronto: cronômetro regressivo
   na fila/cockpit/planos, destaque vermelho); ~~AJ4~~ ✅ (v0.12.14, migração 0074
   — banner de /planos clicável filtra; botão "Pedir agendamento" avisa a
   recepção; pop-up na recepção verifica a cada 45s); ~~AJ5~~ ✅ (v0.12.15, sem
   migração — vitrine "Prontos para apresentar" no topo de /planos com selo
   "novo" + acesso rápido). **AJUSTES PRÉ-GRUPO 4 COMPLETOS (AJ1–AJ5).** Em
   andamento: **AJUSTES 2** — ~~AJ6~~ ✅ (v0.12.16, pop-up da recepção
   organizado); ~~AJ11~~ ✅ (v0.12.17, migração 0075 — Consultor recebe
   notificação de plano pronto, incl. franqueadora com escopo, + aviso de
   apresentação agendada); ~~AJ8~~+~~AJ9~~ ✅ (v0.12.18, sem migração — faixas
   cinza dos horários fora do expediente + respiro no topo da grade, Dia e
   Semana); ~~AJ10~~ ✅ (v0.12.19, sem migração — faixa de dias passado/1 ano,
   scroll do mouse, dia fechado mostra motivo + fechamento parcial = alerta);
   ~~AJ7~~ ✅ (v0.12.21, sem migração — "liberar dia avulso" também estende o
   horário de um dia normal: une com o normal, fim opcional, bloqueia o que já é
   normal; helper `effectiveDayHours` no servidor/seletor/faixa/visão Dia).
   **AJUSTES 2 COMPLETOS (AJ6–AJ11).** Iniciado o **GRUPO 4**: **H4.1 Risartanos
   Lote 1** ✅ (v0.13.0, migração 0076 — módulo base `/risartanos`: tabela
   `staff_members`, código automático, cadastro completo, histórico, ativar/
   inativar; acesso Admin+Gerente+Franqueadora); ~~Lote 1b~~ ✅ (v0.13.1,
   migração 0077 — foto do colaborador: bucket privado staff-photos + upload +
   URL assinada + avatar na lista, também no cadastro/v0.13.2); ~~Lote 2~~ ✅
   (v0.14.0, migração 0078 — vínculo Risartano↔cliente por CPF: colunas
   `staff_member_id`/`risartano_active` + gatilhos automáticos; cadastro
   autopreenche do RH (`lookup_risartano_by_cpf`); ficha destaca "★ É um
   Risartano"/"★ Ex-Risartano (inativo)"; inativação registrada no histórico do
   prontuário); ~~Lote 2b~~ ✅ (v0.14.1, migração 0079 — vínculo Risartano↔
   usuário de acesso por e-mail: `staff_members.user_id` + gatilhos + nome
   sincronizado; coluna Acesso em Risartanos, "Criar acesso" pré-preenchido,
   vincular/desvincular manual; `/admin/usuarios` renomeado "Usuários (acesso)"
   com coluna Risartano). Próximo: H4.1 Lote 3 (auditoria); depois H4.2+
   (módulos novos), um a um com o dono (`docs/ROADMAP.md`).
2. Depois, **H4 restantes** (módulos novos) na ordem numérica (H4.4 já feito).
3. **Rodada de refinamento visual** — tela por tela, guiada pelo dono.
2. **LOTE H2 (ajustes rápidos)** — 12 itens no `docs/BACKLOG.md`.
3. **H3/H4** — priorizar com o dono (melhorias médias + módulos novos).
4. **Rodada de refinamento visual** — tela por tela, guiada pelo dono.
5. **Fase 2 — módulo comercial e além:** apresentação gravada; assinatura digital
   (**ZapSign**) + pagamento (**ASAAS**) com a regra de ouro; **NPS**; WhatsApp
   manual; transcrição/resumo por **IA**; **dashboards com metas**.

## 4. Decisões de arquitetura importantes (com justificativa)

- **Stack fixa:** Next.js 16 (App Router) + Supabase + Vercel, região São Paulo.
  → integração simples, custo previsível, dado de saúde no Brasil (LGPD).
- **Banco único multi-tenant** (`clinic_id` + RLS em toda tabela de negócio).
  → pensado para 200 unidades sem refazer.
- **Segurança em 2 camadas, só o banco é confiável:** RLS do Postgres (barreira
  real) + guardas no app (esconder botões / erros amigáveis).
- **Config por unidade em cascata:** padrão da rede (clinic_id nulo) → override
  por unidade. Usado em SLA, prazos, tabela de preços e agenda.
- **Dinheiro em centavos (inteiro).** → evita erro de arredondamento.
- **LGPD:** consentimento antes de coletar; exclusão = anonimização (nunca apagar);
  mídia com URL assinada; relatórios da rede sem nomes; nunca dado pessoal em
  log/URL.
- **Sem migração de dados** (entrada dupla no início); **migrações aplicadas à
  mão** (SQL numerado, copiado em UTF-8, o dono cola no SQL Editor do Supabase).

## 5. Pendências, dúvidas em aberto e pontos de atenção

- **Migrações 0001–0060 aplicadas** (confirmado no teste geral de 04/07/2026).
- **Decisões tomadas pelo assistente no LOTE B (o dono confirma no teste):**
  cadeira lotada **bloqueia** o agendamento (exceto urgência/emergência) — se
  preferir só *avisar*, dá para mudar; tempo médio do Planner = criação→aprovação.
- **Fuso horário:** horários são guardados como digitados; pode haver pequena
  diferença em filtros de "hoje/semana" (servidor roda em UTC). Atenção na Fase 2.
- **Infra:** `gh` não funciona nesta rede; push por SSH
  (`git@github.com:Riszon/risarte.git`); operações de repositório o dono faz na web.

## 6. Como retomar numa próxima sessão

1. Pasta do projeto: `C:\Users\Jeferson\MVP RIZON\risarte` (git, branch `main`).
2. Ler `CLAUDE.md` (regras de negócio) e este `ESTADO_DO_PROJETO.md` (onde paramos).
3. Conferir, no rodapé da barra lateral, **versão** e **última migração**; se não
   baterem com este arquivo, aplicar as migrações pendentes.
4. Rodar o app: duplo-clique em **"Iniciar Risarte.bat"** (servidor independente
   do assistente).
5. Banco: o assistente escreve a migração e copia em UTF-8; o dono cola no SQL
   Editor do Supabase, **em ordem**.
6. Fluxo de trabalho: o assistente apresenta um plano curto → espera o OK →
   codifica → dá o roteiro de teste. **Backup definitivo = commit no Git.**

## 7. Protocolo de continuidade (combinado em 22/06/2026)

- **No início de cada sessão:** ler `CLAUDE.md` + este arquivo e dizer, em uma
  frase, onde paramos.
- **Ao final de cada etapa relevante:** atualizar este arquivo (o que foi feito +
  próximos passos).
- **Ao final da sessão:** lembrar o dono de **salvar no Git (commit)** — é o backup
  definitivo.
- **Idioma:** interface e textos em **pt-BR**; código em **inglês**.
