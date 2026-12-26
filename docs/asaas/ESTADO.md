# Estado da integração Asaas × riSZon

Documento de quem constrói a integração. A especificação (fonte da verdade,
com as decisões do dono) é `docs/integracao-asaas.md` — hoje na **versão 3**.

- **Tabelas:** `gateway_*` e `central_*`, no schema `public` ·
  **Migrações:** faixa **4000+** ·
  **Versão:** `ASAAS_VERSION` / `ASAAS_MIGRATION` em `src/lib/version.ts`.
- **Tudo em SANDBOX.** Nenhuma chave de produção entra antes da ASA7, e só com
  a aprovação explícita do dono na hora.
- **Branch:** `feat/asaas-integration`, num worktree separado
  (`C:/Users/Administrador/wt-asaas`). Cada fase aprovada entra no `main`,
  escondida atrás de permissão e com a trava de produção desligada.

## Onde estamos

| Fase | Situação | Migrações |
|---|---|---|
| **ASA0 — Fundação** | ✅ **concluída**: aprovada pelo dono e no `main` em 11/11/2026 (core 0.423.0); migrações nos dois bancos; webhook real recebido | **4000, 4001, 4002** |
| **ASA1, entrega 1** — abas Financeiro e Comercial, responsável financeiro, carência zero | ✅ **concluída**: aprovada pelo dono e no `main` em 11/11/2026 (core 0.427.0); 4003 nos dois bancos (produção pelo dono, conferência batida) | **4003** |
| **ASA1, entrega 2** — a cobrança de parcela, as travas e a quitação por valor menor | ✅ **concluída**: aprovada pelo dono e no `main` em 11/11/2026 (core 0.433.0, Asaas 0.3.0); 4004 nos dois bancos (produção pelo dono, conferência batida); testada pelo dono no projeto de teste | **4004** |
| **ASA2, entrega 1** — o aviso do Asaas vira baixa | ✅ **concluída: aprovada pelo dono em 11/11/2026, 4005 rodada na produção e `main` em 12/11/2026** (core 0.435.0, Asaas 0.4.0); 4005 no treino; ensaio 63/63; sandbox de ponta a ponta com Pix, boleto e cartão (pago pelo dono) dando baixa sozinhos; prova do pagamento atrasado ✅ em 12/11 (boleto de R$ 10,00 vencido em 11/11, pago com R$ 10,20 e baixa de R$ 10,20 = 10,00 + multa 0,20); produção conferida com o dono logado (Novidades 0.435.0, campo de arredondamento R$ 0,10 na Central, ficha do paciente sem erro) | **4005** |
| ASA2, entrega 2 — selo "Em atraso" e Painel de cobranças ("A receber do Asaas" e cobranças emitidas) | ✅ **aprovada pelo dono no treino em 12/11/2026** (core 0.437.0, Asaas 0.5.0; spec seção 17); 4006 no treino e na produção (o dono rodou em 12/11/2026; conferência bateu); ensaio 47/47 (provado quebrando o teto); no `main` | **4006** |
| ASA2, entrega 3 — a régua (aba Cobrança e comunicação) e o comprovante | ✅ **na produção (13/11/2026)**: 4007 rodada pelo dono, conferência bateu; main na 0.439.0; prova de envio real no sandbox OK (core 0.439.0, Asaas 0.6.0; spec 17.4 e 17.5); ensaio 78/78 (provado quebrando o D7); prova no sandbox sem envio 17/17; 2º lembrete fixo no dia (D9, aprovado) | **4007** |
| ASA3, entrega 1 — o split na emissão (aba Taxas da franquia) | ✅ **na produção (13/11/2026)**: 4008 rodada pelo dono, conferência bateu; main e produção na 0.440.0; (core 0.440.0, Asaas 0.7.0; spec seção 18); ensaio 51/51 (provado quebrando a conta a pagar); **prova no sandbox OK (13/11)**: Pix, boleto e cartão, 1 centavo por carteira, Asaas arredonda para baixo; ponta a ponta no projeto de teste OK (spec 18.5.1) | **4008** |
| ASA3, entrega 2 — a fila do split, o estorno pelo riSZon, o saldo, o webhook que se corrige e Taxas da franquia na unidade | ✅ **na produção (13/11/2026)**: 4009 rodada pelo dono, conferência bateu; main na 0.444.0; (core 0.444.0, Asaas 0.8.0; spec 18.7 a 18.7.7); ensaio 73/73 (provado quebrando); sandbox: fila, webhook e estornos (Pix, cartão e boleto com o celular e o e-mail do dono) OK; testada pelo dono no projeto de teste | **4009** |
| ASA3, entrega 3 — Repasses da franquia | 🟡 **construída (13/11/2026)**: core 0.446.0, Asaas 0.9.0; spec 18.8; 4010 no treino (2×); ensaio 59/59 (bate com o razão, a conta a pagar e o Painel de cobranças; provado quebrando o rateio e o resumo); 4010 na produção pelo dono em 14/11/2026 (conferência: funcoes 3, `{}`, 0, 0); no `main` e na produção (0.446.0) em 14/11/2026. **0.447.0 / Asaas 0.9.1 (14/11, sem migração):** botão "Atualizar saldo" (lê `/finance/balance` na hora, servidor + Vault, uso `balance_check_manual` com autor) — no `main` e na produção em 14/11/2026, a pedido do dono (sem o teste dele) | **4010** |
| **ASA4 — o pagamento no cartão de débito (4026)**: a baixa com a tarifa e o prazo do débito; a correção do split na hora (aviso + cron de 10 min); o excesso não corrigido vira crédito da unidade na cobrança mensal (6.4.01 / 6.4.02, fora do resultado); parcelado trava; o item "débito conferido" | 🟡 **4026 na produção (23/11/2026, commit 4d47fa45; conferência 11 · 2 · 3 · true · true; conferida por fora)**: core 0.490.0, Asaas 0.26.0; spec seção 23; ensaio 48/48 (provado quebrando: gatilho, evento, valor e a 4026 anterior); telas conferidas no projeto de teste em 23/11 — corrigidos o "A receber" (débito como "Cartão à vista"), o botão "habilitado" nas carteiras sem unidade e o Painel de repasses sem permissão de leitura (defeito da 4021, a 4026 devolve a permissão); o débito reconhecido pelo aviso e pelo valor líquido, e a discordância não corrige sozinha; desfazer provado com CRLF. **Código publicado com o "pode" do dono (23/11/2026):** `main` em 0c7d7052, e a produção mostra 0.490.0. **Conferido de fora:** as telas mandam para o login; a rotina e o aviso do Asaas recusam sem a senha (401); `split_debit_cases_read`, `gateway_declare_debit` e `franchise_payouts_read` barram quem não está logado (permission denied); as 2 tabelas novas não mostram nada a ele. **Falta:** (só com o "pode"), a prova de R$ 10,00 no débito e as perguntas `docs/asaas/perguntas-debito-asaas.txt` | **4026** |
| **Venda direta: o cartão à vista (4028, OC-00020)**: o cartão à vista pelo Asaas vale em 1× (crédito ou débito, na fatura), sem o desconto à vista automático; o botão "Cartão à vista" só 1× | ✅ **na produção (23/11/2026; renumerada em 25/11)**: era a "4027" deste branch, mas a 4027 da produção é a do OC-00183 (sessão de relatos), então passou a **4028**, core **0.492.0**, Asaas **0.28.0**, sobre o `main` da 0.491.0. A lista de migrações ganhou a 4027 do OC-00183 (`_card_block_summary|cancelado_a_mao`). Spec 19.11 (mudança de 23/11); ensaio 7/7 (provado quebrando: `sem`); provada com a função em CRLF (aplica, roda de novo, desfaz até `0 · 33`, reaplica; lista com 34). **4028 na produção (25/11/2026, pelo dono: `1 · true`)**, conferida de fora: a lista com 34, todas aplicadas (4027 e 4028 incluídas). ✅ **`main` 563aeb72 = 0.492.0 (25/11/2026), conferido de fora; OC-00020 respondido e resolvido (0.492.0), backlog AP190.** A prova de R$ 10,00 no débito pode retomar pelo botão "Cartão à vista" | **4028** |
| **Venda direta: o fecho sem informação errada (4029; relato do dono, 27/11/2026)**: na prova de R$ 10,00, a VD-00001 de Cambé ficou concluída e "paga" sem cobrança e sem dinheiro. Causa: a criação automática está desligada em Cambé (nenhuma unidade ligada na produção), a janela esperou 2 min e não ofereceu gerar, e "Confirmar que recebeu" só marcava os passos. Agora: (1) automática desligada → aviso + "Gerar a cobrança agora" na janela; (2) na unidade pronta o meio do Asaas não se confirma à mão (recusa em `closeDirectSaleStep`, vale para a tela antiga); fora dela pede confirmação e, no Pix, dá a baixa; (3) botões "Débito" e "Crédito à vista" — o combinado em `direct_sales.card_choice`, gravado pela porta `direct_sale_set_card_choice` (o app não grava direto na venda direta, AP139); (4) quadro final com o dinheiro real | 🟡 **construída (27/11/2026)**: core **0.497.0** (era 0.494.0; renumerada sobre o `main` da 0.496.0), Asaas **0.29.0**; **4029 na produção (27/11/2026, pelo dono: `1 · true · true`), conferida de fora (lista com 35, a coluna existe, sem login não executa);** 21 testes novos; a 4029 provada no treino (aplica, desfaz `0 · 0 · 34`, reaplica, repete); ensaio 11/11 (provado quebrando: `sem`). **A janela não foi clicada por mim** (só leitura no site de teste): falta o dono conferir no teste. ✅ **`main` ba6f53a0 = 0.497.0 (27/11/2026), conferido de fora.** **Falta:** o dono clicar a janela na produção (é a prova de Cambé) e decidir a VD-00001 (cancelar e refazer) | **4029** |
| **A prova de R$ 10,00 no débito (Cambé, 30/11/2026)**: VD-00002, cobrança `70f4d481…` (`pay_0_x86z2tn7oskc53`), emitida pelo botão "Gerar a cobrança agora" com o combinado "débito" | 🟡 **paga e baixada sozinha (30/11/2026, 20h47)**: aviso `PAYMENT_CONFIRMED` com `billingType` DEBIT_CARD; reconhecido por `aviso_e_valor`; líquido **R$ 9,53** (esperado 9,52: o Asaas cobrou R$ 0,47, 1 centavo a menos que 1,89% + 0,29 arredondado); baixa `cartao`/`debito`, tarifa R$ 0,47, crédito em 01/12; a venda concluiu sozinha. **A correção do split foi RECUSADA pelo Asaas (`invalid_action`, 1ª tentativa, 2 s depois do aviso)**: o split ficou o da emissão (17,4162% + R$ 0,05 = R$ 1,70; com o débito seria R$ 1,69). **Decisão do dono (30/11/2026): segue o crédito da unidade** (`split_excess_credits`, abatido na cobrança mensal). Sobra calculada: cerca de 0,087% do valor (R$ 0,86 em R$ 1.000,00). Ponto de atenção dito ao dono: unidade quase sem cobrança mensal acumula o crédito, e não há devolução em dinheiro. A janela nova da venda direta (0.497.0) foi usada pelo dono nesta prova e na VD-00003 (Pix, liquidada). **01/12/2026:** `PAYMENT_RECEIVED` às 00h03 (1 dia, não 3 dias úteis), cobrança liquidada, split liquidado em R$ 1,70 com sobra zero — **o crédito não nasceu** (a R$ 10,00 o repassado é igual ao devido), então o caminho do crédito na produção segue sem prova real. **Resposta do Asaas sobre o débito (João Lima, N1) registrada na spec 23.4, com as propostas (prazo em dias úteis, estorno do débito com link e R$ 5,00, distrato pelo Pix da unidade) à espera do "pode"; nada construído.** Divergências anotadas: a parte fixa (R$ 0,35 na resposta, R$ 0,29 na API e na prova de Cambé e Londrina) e o prazo (3 dias úteis na resposta, 1 dia na API e na prova). **Decisão do dono (01/12/2026): a prova NÃO será estornada; o custo de R$ 5,00 tem de ficar claro no pedido.** Conferido: o custo do estorno hoje NÃO entra no DRE, no fluxo de caixa nem na conciliação (o riSZon não registra custo de estorno nem lê o extrato); proposta de lançamento na spec 23.4.6. **Decisões do dono (04/12/2026, spec 23.6):** A, C e F confirmadas; B espera o Asaas; **o débito fica habilitado em Cambé**; a VD-00001 será cancelada pelo distrato (venda concluída). **Falta:** o Painel de repasses; o estorno dos R$ 10,00 (só com aviso antes); a VD-00001; mandar as perguntas ao Asaas | **4026 / 4029** |
| **Repasses da franquia: o saldo do Asaas é o do ambiente (relato do dono, 30/11/2026)**: logado em Cambé, o Admin Master via o saldo da franqueadora. Agora, dentro da unidade, só o saldo da conta Asaas dela (Admin Master, Gerente e Franqueado); o da franqueadora só no ambiente da franqueadora; o botão atualiza o saldo do ambiente | 🟡 **construída (30/11/2026), só código, sem migração:** commit eb3bbc5f; renumerada de 0.501.0 para 0.503.0 (01/12/2026, ae0f0250) e, com o `main` do cockpit na 0.503.0, para **0.504.0** (02/12/2026); Asaas 0.29.1; 10 testes novos. ✅ **`main` adcc75c9 = 0.505.0 (02/12/2026, com o "pode" do dono); a produção mostra 0.505.0 na tela de login.** ✅ **Tela conferida na produção em 02/12/2026 (0.506.0, com o dono logado como Admin Master):** no ambiente da franqueadora aparece "Saldo da conta Asaas da franqueadora (RISARTE Franchising)"; no ambiente de Cambé aparece só "Saldo da conta Asaas desta unidade (Risarte Cambé - Centro)", que estava "ainda não conferido" e, com "Atualizar saldo", leu o saldo de Cambé. Não conferido: a tela vista por Gerente e Franqueado. Avisado ao dono: o saldo da unidade é novidade para Gerente e Franqueado, e o filtro "Unidade: Todas" continua para quem vê a rede | — |
| **O estorno de pagamento no débito, com o custo (4030; aprovado pelo dono em 01/12/2026)**: o custo na Central (R$ 5,00 já preenchido; só o Admin Master muda); a conta 2.4.03 "Tarifa de estorno (Asaas)"; o pedido decide pelo meio usado (só depois de "Recebida", só o total, pelo link do pagador); o aviso do custo antes de confirmar; a tarifa lançada como despesa da unidade quando a cobrança vira "estornada" (também pelo painel do Asaas); no distrato, o débito vai pelo Pix da unidade | 🟡 **construída (01/12/2026)**: core **0.505.0** (era 0.504.0; renumerada sobre o `main` da 0.503.0 em 02/12/2026), Asaas **0.30.0**; spec 23.5; a 4030 no treino (aplica, roda de novo, desfaz `0 · 0 · 0 · 0 · 35`, reaplica; também em CRLF); ensaio 19/19 (provado quebrando: `gatilho` e `sem`); 21 testes novos. **A 4030 foi rodada pelo dono na produção em 02/12/2026: `500 · 1 · 1 · true · true · true`.** ✅ **`main` adcc75c9 = 0.505.0 (02/12/2026, com o "pode" do dono); conferido de fora: a tela de login mostra 0.505.0 e Central, Repasses da franquia e Novidades mandam para o login.** ✅ **Telas conferidas na produção em 02/12/2026 (0.506.0, com o dono logado como Admin Master):** Central › Rede › Taxas mostra o campo do custo com 5,00, editável; na ficha do cliente da prova (CBE-00002), a cobrança "pago no cartão de débito · dinheiro disponível" mostra "Pago no débito: só o estorno total, pelo link do pagador" e, na janela "Pedir o estorno total", o aviso em vermelho dos R$ 5,00 e o celular e o e-mail do pagador; a janela foi fechada por "Voltar", sem pedido. **Não provado:** o pedido real no Asaas (a rota da API é desconhecida: tenta a do link e, recusada, a geral). **Achado corrigido (04/12/2026, spec 23.6):** o estorno pelo Asaas já mantém a tarifa do recebimento lançada (provado no treino); a 0204 vale só para o estorno à mão, recusado nas baixas do Asaas. Era o que o dono decidiu: nada a construir | **4030** |
| **Central: o aviso de conta de teste (achado na conferência das telas, 02/12/2026)**: o alto da Central dizia, fixo no código, que "a conta Asaas ainda é só de TESTE (sandbox)", mesmo com as contas reais ativas. Agora o aviso só aparece quando alguma unidade que a pessoa vê tem conta do sandbox (`descricaoDaCentral`) | ✅ **na produção (02/12/2026), só código, sem migração:** core **0.507.1** (era 0.506.1; renumerada sobre o `main` da 0.507.0), Asaas **0.30.1**; 2 testes novos; `main` 46aeaddd, com o "pode" do dono; a tela de login mostra 0.507.1 e a Central, aberta com o dono logado, não mostra mais a frase. **Não conferido:** o aviso aparecendo no site de teste (contas do sandbox) | — |
| **ASA4B — a recorrência automática (Pix Automático e cartão recorrente): PLANO (pedido do dono, 04/12/2026)**: hoje a recorrência é só opção registrada na venda (PPR+, Ortodontia, plano de tratamento); o Empresarial cobra avulso. Plano em 4 entregas: Pix Automático nas mensalidades do PPR+ e da Ortodontia (a base), no plano de tratamento, na mensalidade do Empresarial, e o cartão recorrente | 📝 **plano escrito (04/12/2026), nada construído:** spec seção 24; 12 perguntas em `docs/asaas/perguntas-recorrencia-asaas.txt`. **Divergência achada:** a documentação do Asaas de hoje descreve só a autorização com primeiro pagamento (Jornada 3), sem split nesse pagamento; a especificação registrava a jornada sem pagamento inicial e com split (11/11/2026). **Decisões do dono (04/12/2026, spec 24.9):** cartão pelo token com a cobrança criada pelo riSZon (B1); a taxa da 1ª cobrança vira conta a pagar; Ortodontia com desconto; 3 novas tentativas pelo valor com desconto e, depois delas, a fatura com o valor cheio gerada sozinha (como, depende da pergunta 13); 2 novas ofertas; tentativas nos dias 2, 4 e 6; "débito recorrente" sai das vendas; chave por unidade; **nova ordem: Empresarial, PPR+ e Ortodontia, plano de tratamento, cartão.** **Falta:** as respostas do Asaas, a elegibilidade das contas, a tokenização do cartão e o "pode" para construir | — |
| **A resposta do Asaas sobre o Pix Automático e a tokenização (registrada em 15/12/2026)** | 📝 **registrada e analisada (spec 24.10), nada construído.** A adesão sem pagamento inicial não existe pela API; só a oferta automática na assinatura (Jornada 4) pode ter split no 1º pagamento, mas é de valor fixo, sem desconto e sem novas tentativas. Proposta: PPR+ pela assinatura, os outros pela autorização com pagamento imediato, com a 1ª cobrança "a cobrar". O riSZon não sabe o teto do paciente (só o piso, `minLimitValue`). **Achado: o riSZon não trata hoje o MED do Pix** (`BALANCE_VALUE_BLOCKED`): proposta de entrega própria antes do piloto. **Decisões do dono:** não enviar nem guardar o IP do paciente (saiu do termo; HTML e PDF refeitos); o item "Tokenização liberada" na prontidão de quem usar o cartão recorrente. **Decisão do dono (15/12/2026, 24.10.7): um caminho só, tudo pela autorização com pagamento imediato** (o 1º pagamento de cada contrato "a cobrar"; desconto, 3 tentativas e valor livre em todos; a oferta na assinatura não é usada). **O piso do teto (24.10.8):** uma margem por produto, editável na Central só pelo Admin Master, com explicação na tela; inicial PPR+ 15%, Ortodontia 15%, Empresarial 50%, plano de tratamento 20%. **O MED (24.10.9):** entrega própria antes do piloto, para todo Pix; o plano vai ao dono antes de construir. **A ordem (24.10.10):** o MED antes do piloto; depois Empresarial, PPR+ e Ortodontia, plano de tratamento, cartão recorrente. **Todas as decisões tomadas.** **Falta:** as perguntas 13 a 18 (as que travam a base: 13, 16 e 18), a conta da franqueadora com o Pix Automático liberado, os planos detalhados (MED e Empresarial) e o "pode" (`docs/asaas/perguntas-recorrencia-2-asaas.txt`) | — |
| **O MED do Pix (contestação pelo Mecanismo Especial de Devolução), entrega própria antes do piloto (decisão do dono, 15/12/2026)** | 🟡 **construído (15/12/2026; spec 25.9): core 0.516.0, Asaas 0.35.0, migração 4034.** A 4034 no treino (aplica, roda de novo, desfaz, reaplica, nas duas quebras de linha; mantém a 4031 a 4033); ensaio 26/26 (provado quebrando: `sem`); os ensaios da 4030 e da 4031 seguem passando; 15 testes novos. **A 4034 foi rodada pelo dono na produção em 15/12/2026: `7 · 7 · true · true · true · true · 3` (a 4031 a 4033 mantidas na lista).** ✅ **`main` ccfde91b = 0.516.0 com o "pode" do dono (15/12/2026); conferido de fora:** testes, build e as três Vercel com sucesso no GitHub; a tela de login mostra 0.516.0; o Painel de cobranças e a Central mandam para o login. ✅ **Tela conferida na produção (15/12/2026, com o dono logado):** o Painel de cobranças tem a situação "Bloqueadas pelo MED" (0 cobranças, como esperado) e a aba Divergências com o Asaas abre normal, sem o quadro do saldo bloqueado (não há bloqueio). **Falta:** a prova real (C19); o selo só aparece com um MED de verdade. **Não provado:** o MED de verdade e o split no MED (pergunta 17). Assinar os avisos de bloqueio de saldo; marca "Bloqueada pelo MED" na cobrança (sem situação nova; a baixa continua), selo em cinco telas, filtro no Painel de cobranças e aviso; desbloqueio; na devolução efetivada, o riSZon lê no Asaas o split antes de pôr a taxa "a cobrar"; bloqueios sem cobrança na Conciliação. | **4034** |
| **Venda direta v4, entrega 1 (23/12/2026; sessão na nuvem)** | ✅ no `main` (PR #38, 24/12/2026; core 0.532.0, Asaas 0.38.0, migração 4041 nos dois bancos). **Correção 0.533.0 (Asaas 0.39.0, migração 4042, 24/12/2026)**: a parcela com histórico de cobrança é cancelada, não apagada, ao trocar o pagamento (`save_payment_schedule`), quem fecha a venda direta lê as cobranças (`_sale_charges_can`), o link do parcelado na caixa Pagamento e a troca cancela o link vivo (`links-do-cartao.ts`); ver o bloco 0.533.0 do ESTADO. **Entrega 2, dividir o pagamento (0.534.0, Asaas 0.40.0, migração 4043)**: ver o bloco 0.534.0 do ESTADO: cancelar com motivo em qualquer ponto (`direct_sale_cancel`, `_direct_sale_cancel_mode`), a maquininha fecha a venda na baixa, o link do cartão parcelado não pago cai junto com a venda. ✅ 4041 no TREINO (ensaio 27/27, desfeito) e na PRODUÇÃO (o dono, 24/12/2026). Bloco 0.532.0 no `ESTADO_DO_PROJETO.md`. **A próxima migração do Asaas é a 4044.** 4042 e 4043 nos dois bancos. | **4043** |
| **ASA4B, entrega 1 — o Pix Automático no Empresarial e a base (pedido do dono, 15/12/2026)** | ✅ **plano aprovado inteiro pelo dono (spec 26.9, 18/12/2026), nada construído; migrações 4036 e 4037 reservadas no `CLAUDE.md` do `main` (a 4035 foi usada pela nuvem, o CAEPF).** Em duas partes: 1a, a adesão (a autorização, a Central, a oferta por pagador, a página do QR Code, o 1º pagamento sem split com a parte da RisLife a pagar); 1b, os débitos (a rotina mensal só para quem paga por Pix Automático, a cobrança vinculada 7 dias úteis antes, as novas tentativas, a recusa por teto, a suspensão que espera as tentativas). **Trava:** a pergunta 19 (como reconhecer o pagamento do QR Code inicial) e as 16, 18 e 20; a conta da franqueadora liberada. **Falta:** as respostas às perguntas 19 a 23 (`docs/asaas/perguntas-recorrencia-3-asaas.txt`), a conta da franqueadora liberada e o "pode" | — |
| **ASA4B, entrega 2 — o Pix Automático nas mensalidades do PPR+ e da Ortodontia (pedido do dono, 18/12/2026)** | ✅ **plano aprovado inteiro pelo dono (spec 27.7, 18/12/2026), nada construído; migração 4038 reservada no `CLAUDE.md` do `main`.** Sobre a base da entrega 1: "PIX recorrente" vira "Pix Automático" (o valor gravado fica); "débito recorrente" sai das vendas novas; a chave da unidade; a 1ª mensalidade como QR Code inicial (no PPR+, ativa a adesão); a cobrança vinculada 7 dias úteis antes; sem autorização, Pix avulso pelo link (não mais por fora); o desconto da Ortodontia com o valor cheio depois da 3ª tentativa; quem já tem Pix ou débito recorrente recebe a oferta (acréscimo do dono, 19/12/2026: também quem está no Pix pelo link); a troca de unidade do PPR+. **Achado:** hoje os meios recorrentes do PPR+ e da Ortodontia são cobrados por fora (a 24.1 estava errada sobre a Ortodontia; corrigida). **Falta:** a entrega 1 pronta, a pergunta 13, as contas de Cambé e Londrina liberadas, e o "pode" | **4038** (reservada) |
| **ASA4B, entrega 3 — o Pix Automático nas parcelas do plano de tratamento (pedido do dono, 18/12/2026)** | ✅ **plano aprovado inteiro pelo dono (spec 28.7, 18/12/2026), nada construído; migração 4039 reservada no `CLAUDE.md` do `main`.** O meio novo "Pix Automático" só na regra nova e com a chave da unidade; só em cronograma mensal no mesmo dia (até a pergunta 25); a entrada (ou a 1ª parcela) como QR Code inicial, fechando a venda; o atraso igual ao da Ortodontia (o valor cheio depois da 3ª tentativa); a renegociação mantém a autorização; o distrato a cancela; a troca de unidade não muda nada; piso do teto 20% sobre a maior parcela. **Achados:** não existe Pix recorrente no plano hoje; as parcelas podem ter datas livres; a troca de unidade não move parcelas nem cobranças. **Falta:** as entregas 1 e 2 prontas, as perguntas 13 e 25, e o "pode" | **4039** (reservada) |
| **ASA4B, entrega 4 — o cartão de crédito recorrente (pedido do dono, 18/12/2026)** | 🟡 **parte 1 (a base e o PPR+) construída em 19/12/2026 (spec 29.10 e 29.11): core 0.528.0, Asaas 0.37.0, migração 4040.** Sandbox: o token, a cobrança com o token e o split provados (perguntas 26 e 29 respondidas); ponta a ponta 3/3 pelo código do riSZon. Treino: ensaio 41/41 (quebrado 0/1); a 4040 aplica, roda de novo, desfaz e reaplica em CRLF. ✅ **A 4040 foi rodada pelo dono na produção em 19/12/2026: `1 · 5 · 3 · 2 · 3 · 1 · 15 · true · true · true · true · 0 · true`.** ✅ **`main` 28e9fc4a = 0.528.0 com o "pode" do dono (19/12/2026); conferido de fora:** no GitHub, os testes e o build e as publicações da produção e do Asaas com sucesso (a do treino ainda publicando na conferência); a tela de login da produção mostra 0.528.0. ✅ **Tela conferida na produção (19/12/2026, com o dono logado como Admin Master, no ambiente da franqueadora):** em Financeiro › Cobranças automáticas aparece o quadro "Cartão de crédito recorrente pelo Asaas", com "Tokenização liberada: ainda não", o botão "O Asaas liberou: marcar" e a chave travada ("Ligue antes as Mensalidades pelo Asaas"); nada foi clicado. Não conferido: o quadro numa unidade e a adesão. Achado pequeno: o quadro aparece também no ambiente da franqueadora, onde não há PPR+ para cobrar. **Falta:** a tokenização liberada pelo Asaas, a homologação e a parte 2 (4040a: Ortodontia e plano). (Plano: ✅ aprovado pelo dono (spec 29.8, 18/12/2026); migração 4040 reservada no `CLAUDE.md` do `main`; vem ANTES das entregas do Pix Automático ("Cartão antes", dono, 18/12/2026).** B1: a 1ª cobrança pelo link captura o token (com split); as seguintes, no vencimento, com o token, sem IP; 3 novas tentativas e depois Pix avulso com "Trocar o cartão"; quem já tem cartão recorrente entra só depois de a unidade confirmar que cancelou a recorrência de fora; chave da unidade e o item "Tokenização liberada" (conferido sozinho no 1º token); o token no cofre. **Achados:** o cartão recorrente nunca vai ao Asaas hoje (PPR+, Ortodontia, plano), e o PPR+ vende com ele marcado; não depende do Pix Automático (pode vir antes). **Falta:** a tokenização liberada, as perguntas 26 a 29, e o "pode" (não espera nada do Pix Automático). **Acréscimo 29.9 (18/12/2026):** quem já paga o PPR+ por assinatura do Asaas: o registro já hoje, o campo "Membro do PPR+ desde" (a carência não recomeça) e o botão "Trazer a assinatura do Asaas" (lê o token, cancela a assinatura, o riSZon cobra a seguinte); pergunta 30 | **4040** (reservada) |
| **"Membro do PPR+ desde" — trazer quem já era do PPR+ (core; pedido do dono, 18/12/2026)** | 🟡 **construído (18/12/2026; spec 30.8): core 0.524.0, migração 0448.** A 0448 no treino (aplica, roda de novo, desfaz, reaplica em CRLF); ensaio 28/28 (quebrado: 0/5); 14 testes novos; telas conferidas no treino como Gerente e Admin Master. ✅ **A 0448 foi rodada pelo dono na produção em 18/12/2026: `4 · true · true · true · true · true`.** ✅ **`main` 49e60df7 = 0.524.0 (18/12/2026, com o "pode" do dono); 5 verificações do GitHub com sucesso; a tela de login da produção mostra 0.524.0.** ✅ **Tela conferida na produção (18/12/2026, dono logado):** a caixa aparece no Oferecer PPR+; fechada sem registrar. **Comissão (dono, 18/12/2026): "não conta"** (spec 30.9; hoje o riSZon não calcula comissão de adesão, então nada a construir; regra registrada para o futuro). (Plano aprovado em 30.7.) A caixa "já era do PPR+" no cadastro (Gerente e Admin Master, com data, motivo e contrato); a carência conta da data original; não é venda nova (fora do Painel e da meta); não gera a 1ª mensalidade; ativa só com o contrato; correção depois com auditoria. **Achado:** hoje cadastrar quem já era membro recomeça a carência, conta como venda nova e, no boleto ou Pix com a unidade ligada, gera a 1ª mensalidade na hora. ✅ na produção | **0448** (core) |
| **Terceira resposta da equipe de integrações às perguntas de 16/11 (trazida pelo dono, registrada em 04/12/2026)**: estorno com `value` sai só da conta que emitiu e não mexe no split; parcelado abatido da 1ª parcela; 365 dias; mensageria por parcela; split na antecipação; contestação pelo parcelamento; limite de tentativas no link; boleto apagado e pago | 📝 **registrada e analisada (spec 19.41 e 19.41.6; 04/12/2026), nada construído.** Já atendem: a mensageria do parcelado (cadastro próprio sem avisos) e a antecipação (pelo `PAYMENT_SPLIT_DONE`). Não existem: a trava dos 365 dias e a recusa do cartão (o riSZon nem recebe o aviso). O estorno total com `value` mantém a taxa "retida" (sem "a cobrar") e exige saldo cheio só da unidade; depende da prova no sandbox (o aviso que volta). **Contradição** na contestação perdida (16/11 × agora) e dúvida do `value` no débito: perguntas 8 a 10 acrescentadas a `docs/asaas/perguntas-debito-asaas.txt`. **Prova no sandbox (04/12/2026, 19.41.8):** com `value` cheio e sem `splitRefunds`, o Asaas tratou como estorno TOTAL: o split do Pix já liquidado voltou da carteira que o recebeu (R$ 8,16), e o do cartão não creditado foi cancelado. **Contradiz a resposta do Asaas; o pedido 1 não funciona como descrito, e o riSZon de hoje está certo** (pergunta 11). Continua valendo o item 2 (ler o split no Asaas). **Falta:** o cartão já creditado (depois de 18/12), a resposta à pergunta 11 e a decisão sobre os itens pequenos (3, 4, 5, 6); as perguntas comerciais (o dono envia) | — |
| **A 4031 — o prazo do estorno do cartão (365 dias), o cartão recusado, a antecipação e a conta da mensageria (itens 3 a 6 da 19.41; aprovado pelo dono em 04/12/2026)** | 🟡 **construída (15/12/2026)**: core **0.515.0**, Asaas **0.34.0**; spec 19.41.9; a 4031 no treino (aplica, roda de novo, desfaz, reaplica, nas duas quebras de linha; mantém as linhas da 4032 e da 4033 da nuvem); ensaio 23/23 (provado quebrando: `sem`); 15 testes novos. **Número:** a 4031 vai à produção depois da 4032 e da 4033 e acrescenta só a própria linha na lista (posição 37, deixada livre pela nuvem). **A 4031 foi rodada pelo dono na produção em 15/12/2026: `3 · true · true · true · true · true · 2` (as linhas da 4032 e da 4033 mantidas).** ✅ **`main` babdb34d = 0.515.0 com o "pode" do dono (15/12/2026); conferido de fora:** a publicação concluiu às 16h42 (GitHub: testes, build e as três Vercel com sucesso), a tela de login mostra 0.515.0, e a Central e os Repasses da franquia mandam para o login. ✅ **Telas conferidas na produção (15/12/2026, com o dono logado):** Central › Rede › Cobrança e comunicação e a da unidade de Cambé com o texto novo da mensageria ("à parte, quando ela é recebida"; o parcelado não entra), e a estimativa de Cambé contando 2 cobranças pagas em 30 dias; Repasses da franquia sem "provável mensageria" (não há falta pequena no período, então "diferença pequena" não apareceu). Não conferido na tela: o prazo do cartão (nenhuma cobrança perto dos 365 dias) e as recusas (nenhum aviso ainda). **Não provado:** o aviso real de cartão recusado do Asaas | **4031** |
| **Correção 4018b + Taxas da rede** — a conta de taxa cancelada à mão não volta sozinha; a tela grava o acordo na unidade da caixa (entrega separada da cobrança mensal, pedido do dono) | ✅ **na produção (17/11/2026)**: o dono rodou a 4018b, e a conferência bateu (`true | 8`: as 8 contas de out e nov continuam canceladas). Core 0.472.1 no `main`, produção mostrando 0.472.1. Conferido de fora: a função barra o anônimo (401). Ensaio 6/6 (provado quebrando: 2 falhas sem a trava); suíte 4786 | **4018b** |
| **Correção 4018a** — a marca do "split a mais" (falso alarme nas mensalidades: o split liquidava antes de as linhas de taxa nascerem; a marca era o valor inteiro e nunca era limpa) | ✅ **na produção (16/11/2026)**: o dono rodou a 4018a, e a conferência bateu (`true | 0 | 0`); de fora, a função barra o anônimo (401). A consulta prévia na produção não achou nenhuma marca. Core 0.461.1, Asaas 0.18.1 (só no branch: a correção é só de banco); spec 20.17.9; ensaio 7/7 (provado quebrando com a regra antiga: 3 falhas); no treino, as 4 marcas (R$ 90,76) zeradas. O dinheiro sempre esteve certo. | **4018a** |
| **ASA6** — cobrança mensal às unidades e conciliação (4021 e 4021a): o "a cobrar" por origem e as taxas fixas, a prévia com a contestação, a emissão pela conta da franqueadora com a unidade pagadora, a baixa sem dobrar o razão, a conciliação do mês | 🟡 **4021 construída (16/11/2026)**: core 0.461.0, Asaas 0.18.0; plano aprovado com 1a–6a e os 4 complementos (spec 20.15); construção e diferenças na 20.16; ensaio 103/103 (provado quebrando: dobro, fora, reter, baixa); sandbox 4/4 pela conta raiz (a unidade pagadora só por e-mail, cancelar e reemitir, a baixa pelo aviso). A configuração nasce em branco. Relatório `docs/asaas/relatorio-4021-cobranca-mensal.md`. **Falta:** o teste do dono, a 4021 na produção (só com o "pode"), a consulta do saldo acumulado na produção (`docs/asaas/levantamento-taxas-acumuladas.sql`) e a 4021a na produção. **4021a (a Conferência das taxas) construída em 16/11/2026:** core 0.462.0, Asaas 0.19.0; spec 20.17.8 a 20.17.10; ensaio 27/27 (provado quebrando: dobro, fora, baixa, soma) | **4021, 4021a** |
| **ASA5** — o Risarte Empresarial pelo Asaas | 🟡 **construída (18/11/2026)**: core 0.487.0, Asaas 0.23.0, Empresarial 0.112.0; spec 22.9; decisões 1 a 12 do dono (spec 22.3); a mensalidade pela conta raiz com split de 50% do líquido para a RisLife; a implantação faturada pela RisLife na conta dela, sem split; o funil emite a implantação; o relatório do mês por link; o legado removido. Ensaio 64/64 (provado quebrando); sandbox 6/6; suíte 4974. **4023 na produção (o dono, 19/11/2026: `3 · true · true · true · 0`; conferido de fora: 401 nas 10 funções, as 3 tabelas sem leitura).** O roteiro do dono foi feito pelo servidor no sandbox (10/10, 19/11). **Falta:** o código no `main`, a conferência visual das telas e, da RisLife, a conta de produção, a chave mínima e o termo | **4023** |
| **ASA4, entrega 6** — distrato com checklist (4020): o Gerente avisado e decide; a checklist de 9 itens antes de efetivar; o acerto com os acordos de várias vendas e o pago nelas; a venda direta com pago; a devolução (estorno parcial pelo Asaas ou Pix da unidade); a taxa travada; os boletos e a forma 2; os pontos | ✅ **na produção (16/11/2026)**: core 0.459.1, Asaas 0.17.0; spec 19.35 a 19.36.1; ensaio 64/64 (provado quebrando: antes, proporcao, taxa, pontos, parcial); sandbox 4/4; `test:indica` 246/0; o roteiro do dono feito pela tela (A, B, C e D passaram; 4 defeitos achados e corrigidos). O dono rodou a 4020, e a conferência vista bateu (23 funções, 3 tabelas, 6 colunas, aviso de 60 dias, 0 cancelamentos abertos antes, distrato no cancelamento). `main` em 7d05d68f, produção mostrando 0.459.1. Conferido de fora: as 11 portas novas barram o anônimo (401), e as tabelas novas não mostram nada a ele. A correção das regras de acesso já tinha sido rodada antes, no mesmo dia. **Falta:** a 4020a (estorno parcial pelo Asaas). **Prova do cartão parcelado pedida em 17/11/2026** (conta raiz, parcelamento 3× R$ 100,00, estorno de R$ 120,00):
- **o Asaas repartiu o pedido:**
  - a parcela 1 inteira (R$ 100,00) foi estornada na hora (DONE, sem autorização), e o split dela, ainda "aguardando crédito", foi cancelado;
  - na parcela 2, R$ 20,00 ficaram PENDING, esperando a autorização do dono;
- **a diferença da 19.37:** a resposta dizia "só a parcela inteira". O sandbox aceitou também a parte de uma parcela;
- **sem pedido de autorização:** o painel da conta principal não mostra pedido de autorização para os R$ 20,00 (o dono conferiu em 17/11). No Pix de 16/11, a autorização apareceu. No cartão, o "PENDING" parece ser o processamento na rede do cartão, não a autorização do dono. **A confirmar:** uma nova leitura em 18/11, junto com a prova do atraso. **4020a (estorno de parte pelo Asaas) construída em 17/11/2026:** core 0.481.0, Asaas 0.20.0; spec 19.38.6 e 19.38.7; ensaio 38/38 (provado quebrando: parcial, taxa, parcela, confirma, régua); manual 13g.19; EV-383. Sandbox: o Asaas recusa o parcial do cartão no dia da aprovação (pedido "Não saiu", nada estornado). **Em 18/11, dois dias depois da aprovação, recusou de novo com a mesma mensagem** ("só pode ser estornada parcialmente no próximo dia"); nada foi estornado. O sandbox parece não processar o cartão no dia seguinte, então a prova foi para a homologação (roteiro, C6). **Releitura de 18/11 na conta raiz:** a parcela 2 continua com o estorno de R$ 20,00 em PENDING e o split "aguardando crédito", igual a 17/11. **Falta:** a prova do sandbox, o teste do dono e a 4020a na produção (só com o "pode"). | **4020, 4020a** |
| **ASA4, entrega 5** — reemissão da cobrança externa (4019): "Trazer para o riSZon" (achar a cobrança antiga no Asaas, conferir, cancelar e emitir nova ou adotar), "Não está no Asaas", a aba "Externas" no painel, o pagamento da antiga reconhecido | 📝 **plano aprovado inteiro e guardado (16/11/2026)**: volta antes da ASA7; o distrato (4020) vem primeiro; spec 19.34 a 19.34.10 (1a, 2a, 3 com ajuste, 4a, 5a; o carnê antigo entra na 4019; a assinatura antiga na 4019b; a taxa nas três situações; o aviso ao paciente; quem pode). Sondagem no sandbox: apaga parcela por parcela, não apaga carnê com parcela paga, a apagada pode ser restaurada, apagar a assinatura apaga as pendentes. Levantamento na produção: nenhuma marcada (não mede o Asaas das unidades). **Não construída:** o dono decide a prioridade frente ao distrato (4020) | **4019** |
| **ASA4, entrega 4** — mensalidades do PPR+ e da Ortodontia pelo Asaas, do jeito genérico (4018): o registro das origens e o caminho comum; boleto/Pix/cartão pelo link; a chave da unidade com "Avisei os clientes"; a recorrência espera a ASA4B; o PPR+ sem cancelamento automático aos 90 dias; a taxa retida; o selo | ✅ **na produção (16/11/2026)**: core 0.456.3, Asaas 0.16.0; spec 19.32 a 19.33; ensaio 49/49 (provado quebrando: retida, baixa, trava); sandbox 2/2; `test:indica` 246/0. O dono rodou a 4018, e a conferência vista bateu (2 origens, 29 funções, 0 unidades ligadas, 0 cobranças). `main` em 6ce70ffb, produção mostrando 0.456.3. Conferido de fora: as portas novas barram o anônimo (401). **Falta:** o teste do dono. **A prova do pago depois do vencimento** está em andamento: a 1ª etapa foi em 17/11/2026 (uma mensalidade do PPR+ de R$ 99,90 e uma da Ortodontia de R$ 176,00, com desconto de R$ 8,80 até o vencimento, emitidas no sandbox vencendo em 17/11, sem multa nem juros). **2ª etapa feita em 18/11/2026: passou.** As duas foram pagas vencidas pela simulação do sandbox e liquidadas pelo aviso. O PPR+ pagou R$ 99,90. A Ortodontia pagou R$ 176,00, sem o desconto de pontualidade. Sem multa nem juros, porque as duas foram emitidas sem eles. A taxa da rede foi calculada sobre o pago (`asaas-asa4-mensalidade-atraso.integracao.test.ts`, `ATRASO_ETAPA=pagar`). Nenhuma unidade ligou as mensalidades | **4018** |
| **Exceção 4017a** — cancelar venda com acordo de renegociação: acordo pendente se cancela ali; assinado de uma venda pede a exceção (Gerente ou Admin pede; Financeiro ou Admin autoriza, nunca quem pediu; 7 dias, uma vez); o acerto conta o pago no acordo; as parcelas abertas do acordo caem | ✅ **na produção (15/11/2026)**: core 0.455.1, Asaas 0.15.0; spec 19.30 a 19.31; ensaio 39/39 (provado quebrando: pago, autoriza, abertas); `test:indica` 246/0. O dono rodou a 4017a, e a conferência vista bateu (7 funções, 1 tabela, 3 colunas, cancelamento com a exceção). `main` em 530914c2, produção mostrando 0.455.1. Conferido de fora: as portas novas barram o anônimo (401), e a tabela não mostra nada a ele. **Falta:** o teste do dono pela tela | **4017a** |
| **ASA4, entrega 3** — renegociação assinada pela ZapSign (4017): salvar não aplica; o termo pela ZapSign com o responsável financeiro; a assinatura cancela os boletos antigos e cria os novos; prazo de 5 dias; pago antes cancela; cobrança externa com a confirmação do Gerente; um link por venda, do mesmo pagador; foto das parcelas e desconto por componente | ✅ **na produção (15/11/2026)**: core 0.454.1, Asaas 0.14.0; spec 19.28 a 19.29; ensaio 73/73 (provado quebrando: assinatura, pagamento, expira, falha); `test:indica` 246/0. O dono rodou a 4017, e a conferência vista bateu (24 funções, 2 tabelas, 0 renegociações antigas, 0 aguardando assinatura, pasta privada). `main` em 231d0671, produção mostrando 0.454.1. Conferido de fora: as portas novas barram o anônimo (401), e as tabelas novas não mostram nada a ele. **Falta:** o teste do dono pela tela e o envio real do termo (só com o "pode"). A exceção do cancelamento com acordo vem logo depois | **4017** |
| **Correção 4015a** — venda com acordo de renegociação em aberto não é cancelada (achado do plano da renegociação, 19.28.11) | ✅ **na produção (15/11/2026)**: core 0.453.1, Asaas 0.13.1. Ensaio 13/13 (provado quebrando). Levantamento e pré-conferência na produção sem nenhum caso. O dono rodou a 4015a, e a conferência vista bateu (2 funções, 3 gatilhos, 0 travados). `main` em 147a4705, produção mostrando 0.453.1; a função nova barra o anônimo. A exceção vem depois da 4017 | **4015a** |
| **ASA4, entrega 1B** — forma 2, "Todos os boletos agora": cadastro do carnê, lista com link, boleto que deixa de valer na mesma operação (com a confirmação), operação interrompida, alerta do boleto cancelado pago (4015) | ✅ **na produção (15/11/2026)**: core 0.452.0, Asaas 0.13.0; spec 19.25 a 19.27; ensaio 41/41 (provado quebrando); sandbox com 12 boletos 4/4. O dono rodou a 4015 (conferência vista: 13 funções, 5 tabelas, 0 vendas na forma 2, 0 boletos no carnê); `main` em 1aadbc34, produção mostrando 0.452.0; conferido de fora: as tabelas novas existem e o anônimo não lê nada, a escolha da forma barra o anônimo (401), a página `/boletos/` abre sem login com "Link não encontrado" para código inventado e com os cabeçalhos (noindex, no-store, no-referrer), o robots.txt tem `Disallow: /boletos/`. O teste do dono pela tela ficou para depois (as seis operações foram provadas só no banco). A escolha da forma na renegociação fica para a 4017 | **4015** |
| **ASA4, entrega 2, parte 2** — devolução por Pix com o termo e a autorização, contestação com prazo, link vencido de 7 em 7 dias, split pela tarifa do dia da aprovação, aviso da antecipação (4014) | ✅ **na produção (15/11/2026)**: core 0.451.0, Asaas 0.12.0; spec 19.24; ensaio 31/31 (provado quebrando); sandbox 2/2; antecipação e contestação não prováveis no sandbox (ASA7). O dono rodou a 4013 (conferência vista: 15 funções, 4 colunas, meio novo, 0 cobranças) e a 4014 (conferência vista: 9 funções, 4 colunas, pasta privada, 0 devoluções); `main` em d6381b1d, produção mostrando 0.451.0; conferido de fora: as portas novas respondem e barram o anônimo (401), a rota da régua recusa sem senha. O teste do dono no projeto de teste ficou para depois | **4014** |
| **ASA4, entrega 2, parte 1** — cartão parcelado pelo Asaas (4013): meio novo, bloco, nasce inteiro, baixa de cada parcela, split com a parte fixa rateada, taxa a reter, cancelar/estornar inteiro, custo no fechamento, chave da maquininha | ✅ **na produção (15/11/2026, com a parte 2)**: core 0.450.0, Asaas 0.11.0; spec 19.19 a 19.23; ensaio 34/34 (provado quebrando); ponta a ponta no sandbox 5/5; **falta:** teste do dono no projeto de teste, a 4013 (e depois a 4014) na produção pelo dono e o `main`; a parte 2 foi construída (linha acima) | **4013** |
| **ASA4, entrega 1** — venda direta pelo Asaas, dinheiro e permuta (4011); a cobrança nasce sozinha na assinatura e na venda direta, rotina, vigia, Cobranças da venda (4012) | ✅ **na produção (14/11/2026)**: core 0.449.0, Asaas 0.10.0; spec 19.11 a 19.18; 4011 e 4012 no treino; ensaios 60/60 e 44/44 (provados quebrando); **na produção (14/11/2026):** o dono rodou a 4011 (conferência vista, certa) e a 4012 (informou que rodou); `main` em 415508ae, produção mostrando 0.449.0; conferido de fora: funções e tabelas novas respondem, anônimo barrado (401), a rota das cobranças recusa sem senha. O teste do dono no projeto de teste ficou opcional (ele seguiu). O pg_net da produção (2º disparo) só com o "pode" do dono (19.14). A criação automática nasce **desligada** em todas as unidades | **4011, 4012** |

⚠️ **Antes de planejar qualquer fase, ler a seção 13 da especificação**: a
resposta escrita do Asaas (11/11/2026) e o que ficou para cada fase.
- **ASA3:** uma entrada de split por carteira com `percentualValue` e
  `fixedValue` juntos (confirmado). Mostrar ao dono os cálculos da compensação
  nos três casos (tarifa fixa, percentual com mínimo e máximo, boleto pago pelo
  QR Code PIX) e a diferença máxima por meio de pagamento **antes de implementar**.
- **ASA4B:** Pix Automático com jornada sem pagamento inicial e split desde a
  primeira parcela. Cartão recorrente pela **assinatura do Asaas**, com o token
  lido na consulta da cobrança e o IP do paciente guardado na contratação (o
  cartão nunca passa pelo riSZon; resposta do Asaas, 19.37). **Falta só a
  tokenização habilitada nas contas**, com o comercial do Asaas.
- **4018c na produção (17/11/2026):** a taxa retida no razão nas duas ordens do aviso e o Painel de repasses com as mensalidades (spec 19.40). O dono rodou, e a conferência bateu (`gatilho_novo 1 · linhas_sem_razao 0`). Desfazer: `docs/asaas/desfazer-4018c.sql`. O código ainda não foi publicado. A seguir, uma por vez: 4020a, 4021 e 4021a.
- **4020a na produção (17/11/2026):** o dono rodou, e a conferência bateu (`1 · 9 · true · true`). Desfazer: `docs/asaas/desfazer-4020a.sql`. A seguir: a 4021.
- **4021 na produção (17/11/2026):** o dono rodou, e a conferência bateu (`8 · 45 · true · 0 · 0 · true`): a configuração em branco, nenhuma unidade configurada, nenhum lote. Desfazer: `docs/asaas/desfazer-4021.sql`. A seguir: a 4021a.
- **4021a na produção (17/11/2026):** o dono rodou, e a conferência bateu (`2 · 9 · 0`). Desfazer: `docs/asaas/desfazer-4021a.sql`. **As cinco da sequência (0427 da Jornada, 4018c, 4020a, 4021, 4021a) estão na produção.** O código foi publicado com o "pode" do dono: `main` em c1996b75, e a produção mostra 0.481.0 (17/11/2026). **Conferido de fora:** 8 portas novas (estorno, limite, reabrir, aprovar, configuração, ignorar, confirmar e ler pedidos) e 3 leituras (lista, conferência e rodar agora) barram quem não está logado (401, permission denied); as 6 tabelas novas não mostram nada a ele. A seguir: a ASA7 (4022).
- **ASA7 (4022) construída em 18/11/2026:** core 0.484.0 (construída como 0.482.0; renumerada ao juntar o main 0.483.0), Asaas 0.22.0; spec 21.8; manual 13g.20; EV-389. A 4022 está no treino (conferência `3 · false · 0 · 11`). Ensaio 59/59, com a trava do treino (provado quebrando: interruptor, prontidao, fecha, copia). Sandbox 2/2: o levantamento de Londrina e Cambé, e a conciliação com o pagamento sem o aviso. Decisão do dono: **a Recepção não cancela cobrança à mão**; a prontidão da rede exige cinco marcas; o Painel de permissões ganhou o **teto do banco**. Roteiro: `docs/asaas/roteiro-homologacao.md`. **4022 na produção (18/11/2026):** a consulta prévia bateu (`0 · vazio · false · 0 · 0 · true · false · false`: nenhuma unidade pronta, nenhuma conta ativa). O dono rodou a 4022, e a conferência bateu (`3 · false · 0 · 11`). **Conferido de fora:** as 10 portas novas e as 3 tabelas novas barram quem não está logado (401, permission denied). Desfazer: `docs/asaas/desfazer-4022.sql`. **O código foi publicado com o "pode" do dono (18/11/2026):** o `main` 0.483.0 foi juntado na branch; a suíte deu 4927 aprovados e 3 só por tempo esgotado sob carga (68/68 quando rodadas sozinhas); o ensaio da 4022 deu 59/59; o build passou no projeto de teste. Agora o `main` está em 4c4cbf55, e a produção mostra 0.484.0. **Conferido de fora:** as telas novas mandam para o login, e a rotina `/api/cron/gateway-accounts` recusa sem a senha (401). **Falta:** o teste do dono pelas telas na produção e o interruptor (depois da parte A do roteiro).
- **Respostas do Asaas (16/11/2026, 19.37):** respondidas as perguntas 1, 5, 13, 14 e 15; em parte, a 6 e a 10; técnicas abertas: 2, 3, 4, 7, 8, 9, 11 e 12; com o comercial: 16 a 20 e a tarifa do débito. **Propostas aprovadas (1a a 5a):** a conferência do saldo antes do estorno total, a recusa e a régua do estorno pendente entram na 4020a; a marca do débito desabilitado entra na ASA7. O arredondamento do split por parcela foi conferido: igual ao Asaas.
- **4027 — parcelamento cancelado à mão não oferece "Gerar" de novo (23/11/2026, relato OC-00183; sessão "Relatos riSZon"):** core 0.491.0, Asaas 0.27.0. `_card_block_summary` (4014) passa a seguir `_card_block_has_charge` (4017): cancelado à mão (`cancelled_by`) → `pode_gerar` falso e `cancelado_a_mao` verdadeiro; a tela (`parcelamento-da-venda.tsx`) explica "Trocar meio". A regra do bloqueio não mudou. ✅ 4027 nos dois bancos (produção pelo dono em 23/11/2026). Só a função; mesma assinatura e retorno (create or replace inteiro, sem âncora). Ensaio no treino (venda 297e5756, desfeito) ok. ⚠️ O `migrar:teste` dessa entrega rodou de novo no treino 4018c–4026 (não estavam no `schema_migrations`); sem erro.
- **4025 — a conta da RisLife só para quem a cadastrou (21/11/2026, decisão do dono: "só a conta"):** core 0.489.0, Asaas 0.25.0. `gateway_accounts.visible_only_to` (a real da RisLife: Jeferson Lopes); a leitura das contas, a auditoria (`audit_changes`, `audit_logs`), o histórico da Central, as carteiras da aba Taxas, a aba Empresarial e o levantamento escondem a conta dos demais (o Edson, Admin Master, e o André, Financeiro); só quem a cadastrou liga ou muda o Empresarial pelo Asaas (`RISLIFE_ACCOUNT_HIDDEN`); uma conta nova da RisLife nasce restrita, e não nasce a segunda no mesmo ambiente. As cobranças do Empresarial continuam visíveis. O servidor enxerga sempre. Treino `0 · 3 · 6 · true` (duas vezes); ensaio 18/18 (provado quebrando `regra`); desfazer provado (`0 · 30`); suíte 4990. **1ª tentativa na produção (21/11) parou em `ANCORA_FALTANDO: corporate_settings_save (1)`, sem gravar nada** (as funções da produção têm quebra de linha do Windows; duas âncoras atravessavam linha). Refeita com todas as âncoras numa linha só, provada no treino com as funções em CRLF. **Débito:** a tarifa já vem do Asaas (1,89% + R$ 0,29; 3 dias); falta o riSZon reconhecer o pagamento no débito (nenhum tratamento de `DEBIT_CARD`).
- **Cambé e Londrina prontas para cobrar (21/11/2026, 16h12):** 4024 e 0.488.0 na produção (o dono: `1 · 0 · true · true`). **Londrina - Centro** (RISARTE ODONTOLOGIA LONDRINA LTDA, 32.042.156/0001-21) cadastrada hoje, prontidão 11/11, **antecipação automática LIGADA** (alerta). Levantamento de Londrina: **235 cobranças em aberto (R$ 63.758,26), 76 parcelamentos e 48 assinaturas** fora do riSZon. Cobranças automáticas e régua desligadas nas duas. A carteira antiga das duas entra no plano `plano-carteira-antiga-asaas.md`.
- **4024 — a antecipação automática vira alerta (21/11/2026, pedido do dono):** core 0.488.0, Asaas 0.24.0. O item da prontidão passa a `antecipacao_conferida` (só pede a leitura no Asaas); ligada, a Central mostra o alerta e a explicação, e o aviso aos administradores explica em vez de mandar desligar. A regra do dinheiro não muda (19.19.6). No treino: `1 · 0 · true · true`, duas vezes; ensaio 9/9 (provado quebrando `trava`: 4 reprovam); suíte 4990. Desfazer: `docs/asaas/desfazer-4024.sql`; passo a passo: `docs/asaas/passo-a-passo-4024-producao.md`. **Cambé não cobrava porque a marca "Pronta" foi desmarcada à mão em 20/11 às 17h09** (a antecipação estava desligada na última leitura). **Conta da RisLife na produção (21/11):** aprovada, carteira `5a961aa9-…`, webhook ok, sonda ok, levantamento vazio.
- **A conta da franqueadora na produção (21/11/2026):** RISARTE ADMINISTRACAO E GERENCIAMENTO COMERCIAL LTDA, aprovada, carteira `ef968176-…`, webhook, Pix, antecipação desligada, sonda da chave ok; prontidão completa; as 6 taxas da rede vão para a raiz. O Empresarial pelo Asaas continua desligado (sem data e sem a conta da RisLife). **0.487.2 (construída, não publicada):** a Central ganhou "Abrir o cadastro da conta real da RisLife" (Rede › Conta e tarifas › Carteiras de repasse) e a tela completa da conta para as carteiras; antes, a conta `recipient` só nascia por script.
- **Plano da carteira antiga do Asaas (20/11/2026):** `docs/asaas/plano-carteira-antiga-asaas.md`. A produção tem 51 pacientes de Cambé e **0 parcelas a receber** na rede: as 470 cobranças antigas não têm par no riSZon, então a 4019 (parcela a parcela) vira **migração em lote** (inventário só de leitura → decisões por grupo → ferramenta na Central → assinaturas na 4019b). Venda nova feita no riSZon pode ser cobrada pelo Asaas; o risco de dobro é só lançar no riSZon parcela de contrato antigo. Aguarda o "pode" do inventário e as 6 decisões.
- **Cambé - Centro, a unidade piloto (20/11/2026):** 0.487.1 publicada (a Central abre a conta real com o interruptor ligado). O dono criou `ASAAS_ALLOW_PRODUCTION=sim` na Vercel, ligou o interruptor ("Piloto em Cambé", 16h31), desativou a conta de teste e abriu a conta de produção: RISARTE ODONTOLOGIA CAMBE LTDA, aprovada, Wallet `4ea194c8-…`, webhook ativo, sonda da chave ok (as três leituras proibidas recusadas). **Prontidão 11/11; ainda não marcada "pronta".** Levantamento: **470 cobranças em aberto (R$ 104.409,00), 32 parcelamentos e 52 assinaturas criados fora do riSZon** (amostra: boletos vencidos desde 2019). Os avisos delas são ignorados (`ignorado_fora_do_riszon`). Risco: boleto em dobro se a equipe emitir pelo riSZon uma parcela que já tem boleto antigo: decidir a 4019/4019b antes de liberar a emissão à equipe; até lá, só as provas do dono.
- **A prontidão da rede completa na produção (20/11/2026):** 5 de 5 (a confirmação do Asaas anexada às 12h42; o termo declarado pelo dono às 15h18). A nota do termo foi gravada com o texto do botão; a pedido do dono, troquei só a nota, direto no banco (a data e o autor ficaram). Interruptor desligado; nenhuma conta Asaas vinculada. A seguir: a primeira unidade do piloto.
- **A5, o aviso de privacidade (20/11/2026):** minuta v1 em `docs/asaas/termo-de-privacidade.html` (e o PDF), com o Asaas como operador de pagamentos. **Decisão do dono: modelo misto** (a clínica controladora do atendimento; a franqueadora operadora no riSZon e controladora nos usos próprios: rede, royalties, segurança, programas e o Empresarial), até o jurídico dizer outra coisa. Preenchido (20/11): a RisLife (RISLIFE CORRETORA DE SEGUROS LTDA, 55.065.216/0001-27), o encarregado (André, risarteodontologia@gmail.com) e a publicação (com a equipe até existir a área do cliente). Falta: a revisão do advogado e o anexo de proteção de dados no contrato de franquia. A página pública do aviso no riSZon (link para a equipe mandar ao cliente) ficou para depois (dono, 20/11/2026). Só depois de publicado: a declaração na Central.
- **A4 na produção (19/11/2026):** a pedido do dono, gravei as cinco marcas na matriz (ver, emitir e cancelar para o Gerente; ver e emitir para a Recepção), direto em `permission_matrix` com a chave de serviço (sem autor; a trilha de alterações registra). Prontidão da rede: `permissoes_cobranca` ok, `saldo_minimo` ok (R$ 100,00), `migracoes` ok; faltam `confirmacao_asaas` (anexar) e `termo_privacidade`.
- **Resposta do Asaas ao A2 (19/11/2026):** confirmados os 5 itens do pedido (uso permitido como integração de ERP; sem BaaS, filiais ou subcontas; a chave mínima é a prática recomendada; sem contrato especial nem homologação; sem limite de contas). **Exigência:** manter arquivado o contrato de franquia que respalda o split. **Não coberto:** a RisLife (o respaldo do split dela é o contrato de parceria, a arquivar antes da ASA5). Veio do suporte N1 pelo atendimento (protocolo #2014369, também por e-mail); comprovante em PDF: `docs/asaas/confirmacao-asaas-A2.pdf`; guardar a conversa com data e protocolo e anexar na Central. Detalhe: `docs/asaas/resposta-asaas-A2.md`.
- **Segunda resposta do Asaas (17/11/2026, 19.39):** sem nenhum aviso de e-mail ou SMS ligado, não há mensageria. O comprovante do Asaas vem mesmo com os avisos desligados (ele já está na ficha desde a 4007; falta, como melhoria, nas mensalidades, na lista da forma 2, na cobrança mensal e no 1C). O sandbox não dispara WhatsApp: a prova vai para a ASA7. Os Correios ficam fora. **Aberto:** a mensageria no parcelado; o token no estorno de cartão; a repartição do estorno do parcelado.
- **ASA7:** decidir a lista de IPs autorizados (IP fixo da Vercel: US$ 100/mês
  por projeto, compartilhado). **Nunca** ativar a lista no Asaas sem IP fixo.
  **Na homologação, provar também o envio por WhatsApp** (o sandbox não dispara; 19.39).
  **Na homologação (ASA7), provar também:** a recusa do cartão **pelo banco emissor**
  no cartão parcelado (o sandbox só recusa por dado inválido ou cartão vencido; 19.19.7
  item 4): o paciente tenta de novo no mesmo link, sem parcelamento novo.
  E o **PDF do boleto sem login** (`bankSlipUrl`; no sandbox deu 504 em 4 tentativas,
  19.25): se abrir, a página da lista da forma 2 ganha "Baixar todos em PDF" (19.26.6).
  **Antes de ligar cada unidade (19.34.10):** o levantamento só de leitura no Asaas dela
  (cobranças, parcelamentos e assinaturas sem a referência do riSZon); depois, a 4019
  (reemissão, com o carnê antigo) e a 4019b (assinaturas antigas) ajustadas ao tamanho real.
- **ASA8:** a nota do paciente no primeiro de `PAYMENT_CONFIRMED` /
  `PAYMENT_RECEIVED` é proposta, a validar com o contador.

## OC-00052 — o CAEPF do Empresarial (Asaas 0.36.0, core 0.518.0, Empresarial 0.116.0, 16/12/2026; migração 4035)

- **O caso:** CAEPF cadastrado com o tipo CNPJ ia ao Asaas como CNPJ e voltava
  recusado. A regra da decisão 4 (matriz, senão CPF do responsável) só vale com
  o tipo CAEPF; o dono confirmou que fica o **CPF do responsável** (não o do
  titular do CAEPF).
- **4035** (nasceu 4034, renumerada: a 4034 é o MED do Pix): `_cnpj_ok`; `corporate_charge_prepare` para com `documento_invalido`
  (por âncora, aceita CRLF); ⚠️ **`corporate_charge_retry` lê de novo o pagador**
  (`_corporate_payer_of`) e atualiza `corporate_charges` e a descrição: ao
  recriar, partir da 4035; `_corporate_pending_registrations` mostra
  `documento_invalido`. Na lista da Central depois da 4033.
- Na lista da Central, posição 41, logo depois da 4034 (rodar depois dela).
- Provas: ensaio 8/8 no treino, desfeito (`docs/asaas/ensaio-4035.sql`; sem a
  4035, o "Tentar de novo" deixa passar o documento errado). ✅ 4035 no treino.
  ⏳ Produção: o dono roda. Não visto na tela; o sandbox não foi usado.

## AP201, 2ª parte — o contrato antigo passa para a regra nova e a entrada tem meio próprio (Asaas 0.33.0, core 0.510.0, 11/12/2026; migração 4033)

**Por quê.** O dono testou a 0.509.0 na produção com o contrato dos relatos OC-00045/46
(Cambé, aceito em 09/12/2026, cartão parcelado na maquininha, entrada R$ 3.000,00 + 6×,
sem assinatura e sem recebimento) e ele continuava "Fora do Asaas (balcão)". Conferido por
ele no banco: `payment_method = cartao_parcelado`, `method_rule` nulo, unidade pronta. É o
que a 4032 fazia de propósito (contrato antigo fica como está); o dono pediu o caminho
para trazê-lo.

**Dois achados ao construir**

- A negociação **aceita fica travada na tela**; o banco já sabia reabrir (0374:
  aceita → em negociação devolve as cobranças à proposta).
- **Contrato com entrada + "Cartão parcelado pelo Asaas" não fechava**: a entrada herdava
  o meio da venda, entrava no parcelamento e o aceite era recusado
  (`PARCELADO_ASAAS_VALORES`, provado no ensaio), com a frase genérica "não foi possível
  registrar o aceite".

**O que a 4033 faz** (não mexe em dado ao rodar; roda duas vezes)

- `negotiation_to_new_rule(negociação)`: só regra antiga, aceita ou aberta, e sem nada do
  que `_negotiation_new_rule_block` lista (contrato assinado ou pagamento marcado, venda
  fechada, recebimento, cobrança viva no Asaas, documento em assinatura). Quem pode: quem
  negocia (`_negotiation_can_negotiate`: Consultor com alcance, Gerente, Admin Master).
  Reabre a aceita, põe a marca `asa4`, troca `cartao_parcelado` por
  `cartao_parcelado_asaas` na negociação e na proposta, e a ENTRADA da maquininha vira
  `cartao` (à vista, link do Asaas). Grava em `audit_logs` (`plan_negotiation_new_rule`).
- `negotiation_can_go_to_new_rule(negociação)`: a tela pergunta se mostra o botão.
- A linha da 4033 na lista da Central (ordem 39, por âncora na linha da 4032).

**Na tela**

- Aba Negociação: quadro amarelo com **Passar para a regra nova (cartão pelo Asaas)**, com
  confirmação. Aba Fechamento: aviso que aponta para lá.
- Contrato novo, "Entrada + parcelas": campo **Como a entrada é paga** (Pix, boleto,
  cartão à vista). Obrigatório no cartão parcelado pelo Asaas (`faltaMeioDaEntrada`).
  ⚠️ **No contrato só a ENTRADA tem meio próprio** (`aplicarMeioDaEntrada`; o servidor
  recusa o resto em `savePaymentSchedule`). A proposta guarda o meio sempre preenchido;
  só é "próprio" o que difere do meio da venda (`parcelamentoDaNegociacao(…, meioDaVenda)`).
- O aceite traduz `PARCELADO_ASAAS_*`.

**Provado**

- `check-migrations 4033` sem problemas; ensaio no treino em transação desfeita
  (`docs/asaas/ensaio-4033.sql`) **19/19**, e a migração rodada duas vezes seguidas.
- `contrato-antigo-para-a-regra-nova.test.ts`: provado com 9 quebras, 9 reprovadas.
- 4033 aplicada no TREINO em 11/12/2026 (porta da nuvem; conferência 2 · 0 · 0 · true).
  Na produção, o dono rodou em 11/12/2026 (conferência 2 · 0 · 0 · true; não
  conferido de fora). No `main` pelo PR #6.

**NÃO provado**

- **Nada visto na tela.** A chamada pela API como usuário logado não foi exercitada.
- O contrato impresso (`envio-dados.ts`) escreve o meio da VENDA; o meio próprio da
  entrada não aparece no texto do contrato (item no backlog).
- Sandbox: pagar o link do cartão da entrada e o parcelamento de um contrato.

## AP201 — o cartão do contrato pelo Asaas e quem confirma o pagamento (Asaas 0.32.0, core 0.509.0, 09/12/2026; migração 4032)

🟡 **Construído num ramo (`claude/riszon-backlog-levantamento-f1q2is`), fora do `main`.** Feito
numa sessão na nuvem, a pedido do dono. Relatos OC-00045 e OC-00046 (produção, Cambé);
plano e decisões em `docs/asaas/PLANO-OC-00045-00046.md`.

**Decisões do dono (09/12/2026):** cartão no contrato vai pelo link do Asaas, sem opção
de maquininha; o "Cartão parcelado na maquininha" sai do contrato novo (o antigo segue
até a última parcela); a criação automática de Cambé **não** é ligada.

**O que mudou**

- **A marca do contrato novo:** `plan_negotiations.method_rule` (`asa4`; padrão da
  coluna). Na 4032, ficam na regra antiga (nulo) as negociações com contrato assinado,
  com algo recebido ou com `cartao_parcelado`. No treino: 2 na regra nova, 31 na antiga.
- **`_auto_charge_billing`** (troca por âncora): parcela `cartao` de negociação com a
  marca devolve `CREDIT_CARD`. Some o "Fora do Asaas (balcão)" do cartão do contrato; a
  criação automática (onde ligada) e o "Gerar cobrança no Asaas" passam a tratar o cartão.
- **`plan_negotiations_method_rule`** (gatilho): negociação com a marca recusa
  `cartao_parcelado` (METHOD_NOT_ALLOWED). A tela grava por `insert … on conflict
  (plan_id)`: havendo negociação antiga do mesmo plano, a linha proposta segue a regra
  antiga. A tela não muda a marca.
- **`_commercial_close_step_raw`** (troca por âncora): marcar "pagamento confirmado" à
  mão é recusado (ASAAS_CONFIRMS) quando `_negotiation_asaas_confirms` é verdadeiro:
  marca `asa4`, valor > 0, unidade pronta (`central_is_ready`), nada recebido, nenhuma
  cobrança `externa`, e a parcela da vez é do Asaas. O Admin Master passa. É a regra da
  venda direta (4029), aqui no banco.
- **`commercial_closing_mode(uuid)`**: a tela pergunta quem confirma (nulo sem login ou
  sem permissão).
- **Tela:** `src/lib/fechamento-do-contrato.ts` (`meiosDoContrato`, `passosDoPagamento`);
  painel de fechamento sem botão nos dois passos do pagamento quando o Asaas confirma;
  "Cobranças da venda" diz "Sem cobrança: gere na ficha" e mostra o aviso com o link
  quando a criação automática está desligada (antes dizia "Agendada para…" mesmo sem
  agendamento nenhum).

**Provado**

- `node scripts/check-migrations.mjs 4032`: sem problemas.
- Treino, pela porta de SQL, em transação desfeita: a migração roda duas vezes; ensaio
  `docs/asaas/ensaio-4032.sql` **21/21**; ida e volta com `docs/asaas/desfazer-4032.sql`
  deixa `_auto_charge_billing` e `_commercial_close_step_raw` iguais ao que eram.
- `fechamento-do-contrato.test.ts` (18 testes), provado quebrando 6 vezes.
- `npm test`, `npm run lint` (os 10 avisos já existiam) e `npm run verificar`.

**NÃO provado**

- **Nada visto na tela** (a nuvem não abre tela logada).
- **Sandbox:** pagar o link do cartão de uma parcela de contrato e ver a baixa fechar a
  venda. A baixa do Asaas (4005) não foi tocada.
- **A gravação como usuário logado** (`current_user = authenticated`): a porta do treino
  roda como dono do banco; o ramo "a tela não muda a marca" do gatilho não foi exercitado.
- A 4032 está aplicada NOS DOIS BANCOS (11/12/2026: treino pela porta da nuvem, produção
  pelo dono; conferência true · true · true · true · 0 nos dois; as âncoras casaram na produção). PR #5 unido ao `main` em 11/12/2026 (0.509.0 no ar nos dois sites).

**Pontas para a sessão do Asaas (PC)**

- A **4031** dela (aplicada no treino, sem push) recria a lista
  `gateway_asaas_migrations`: precisa levar a linha da 4032 (ordem 38).
- A 4032 não recria nada que a 4031 tocou (`sale_charges_read` fica como está).
- `sale_charges_read` devolve `agendada_para` mesmo com a criação automática desligada;
  a tela passou a olhar `automatica`. Corrigir na função fica para a sessão do Asaas (AP202).
- O treino tem migrações aplicadas fora do registro: 0443, 4030 e 4031 (AP203).
- Pergunta aberta ao dono: oferecer cartão também em 1× (à vista) no contrato. Hoje o
  1× do contrato é só Pix ou depósito (regra de 26/07/2026); não mexi (AP204).

## ASA3, entrega 3 — Repasses da franquia (Asaas 0.9.0, core 0.446.0, 13/11/2026)

### O que existe

- **4010** — só leitura, nenhuma tabela nova. Porta `franchise_payouts_read(de,
  ate, unidade, p_export)` devolve tudo num jsonb (resumo, saldo, recebido,
  media_rede, motivos_sem_split, taxas, cobrancas, a_receber,
  liquidado_no_periodo, divergencias, dispensas, unidades); com `p_export` grava
  `audit_logs` (`franchise_payouts`). Internas fechadas:
  `_franchise_payout_charge_fees` (cobrança × carteira × taxa, pela data do
  pagamento; rateio do `settled_cents` pelo maior resto; situação) e
  `_franchise_payout_receipts` (categoria de cada recebimento; `estornado` =
  recebido 0 com a taxa mantida). Permissão `modulo.repasses_franquia`
  (padrão vazio; teto Gerente, Franqueado, Financeiro da Franqueadora).
- **Tela:** `financeiro/repasses-da-franquia` (página e `planilha/route.ts`);
  modelo puro `src/lib/finance/repasses-franquia.ts`; item no grupo Rede
  (`soRepasses`; Gerente e Franqueado veem só ele no grupo).
- ⚠️ **Mensageria (ajuste 5):** falta acima da tolerância e ≤ Σp × R$ 0,99 (+1
  centavo por carteira) com a régua da unidade ligada = `mensageria` (nota).

### Provas

- `node scripts/asaas-ensaio-asa3-entrega3.mjs --confirmar` (treino, desfeito):
  59/59; `--quebrar=rateio` e `--quebrar=resumo` reprovam.
- `src/lib/__tests__/asaas-asa3-entrega3.test.ts`.

## ASA3, entrega 1 — o split na emissão (Asaas 0.7.0, core 0.440.0, 13/11/2026)

### O que existe

- **4008** — `network_fee_types.split_account_id` (destino de cada taxa; vazio
  = conta raiz do mesmo ambiente); `gateway_split_settings` (tolerância S5,
  multa e juros da cobrança à unidade, em branco); `charge_splits` (o enviado
  por carteira, com rateio por taxa, id do Asaas e o **liquidado** do aviso);
  `charges.split_applied/split_skip_reason`; `split_charges.retained_cents` e
  `charge_id`; `refresh_network_fee_payable` soma só o NÃO retido; razão
  `split_retained` (despesa da unidade) e `split_retained_revenue` (receita da
  franqueadora). A taxa da baixa com split JÁ NASCE retida
  (`_split_charge_born_retained`): a conta a pagar nem é criada; o apurado do
  mês mostra "pago no split" (`network_fee_summary.retained_cents`). `_gateway_split_retention` (gatilho na baixa e nos avisos);
  `_gateway_on_split_event` (gatilho em `gateway_webhook_events` ao processar
  `PAYMENT_SPLIT_*`; os guardados antes foram reprocessados). Portas
  `gateway_split_read/save`. S4: `network_fees_sem_pontualidade` (= 0).
- **Servidor:** `src/lib/asaas/split.ts` (puro: tarifa da janela, método B,
  teto, `decidirSplit`); `cobranca.ts` pede o plano (`_charge_split_plan`),
  manda `split` no `POST /payments` e grava com os ids
  (`_charge_save_split`). Split não gravado = cobrança NÃO marcada emitida
  ("Tentar de novo" acha pela referência e grava). Teto estourado = erro
  `split_teto` + aviso.
- **Tela:** Central → Rede → Taxas da franquia (`aba-taxas.tsx`,
  `split-form.tsx`); `/financeiro/taxas-da-rede` redireciona para lá quem
  configura a rede.

### Falta

- ✅ Prova no sandbox (13/11/2026, spec 18.5.1). O split precisa estar
  HABILITADO na conta principal (o dono habilitou no sandbox); sem isso o Asaas
  recusa a cobrança com split. Treino com as taxas iguais às da produção.
- Entrega 2: fila de atualização do split nas cobranças em aberto; estorno
  (D13); bloqueio dentro dos 2 dias úteis. Entrega 3: Painel de repasses.

## ASA2, entrega 3 — a régua de avisos do Asaas e o comprovante (Asaas 0.6.0, core 0.439.0, 12/11/2026)

### O que existe

- **4007** — `gateway_notification_rules` (os 8 avisos da rede, padrão D8),
  `gateway_notification_settings` (a declaração do termo, só o Admin; a
  versão da régua), `gateway_notification_units` (o botão de cada unidade;
  nenhuma nasce ligada), `gateway_notification_optouts` (por CPF, na rede
  toda; desligam Recepção, Gerente, Financeiro, Admin; religam Gerente,
  Financeiro, Admin). Portas `gateway_regua_read/save/declare_privacy/unit_set/
  unit_overview` e `gateway_optout_status/set`. `charges.receipt_url` pelo
  aviso de pagamento (as antigas preenchidas). `central_history(cobranca)`.
- **A FILA** mora em `gateway_customers.regua_*`: gatilhos marcam pendente
  (pagador novo, unidade ligada/desligada, régua, declaração, contato da ficha
  e do responsável, pedido de não receber, conta desativada).
  `_gateway_regua_queue` resolve no banco o que não pede Asaas e devolve o
  resto com o modo (`on`/`off`/`clear`); `_gateway_regua_done` só limpa o
  pendente se nada mudou depois do início da rodada; erro espera 10 min, 40
  min… até 6 h.
- **Servidor:** `src/lib/asaas/regua.ts` (puro: celular, `pacoteDosAvisos`,
  custo) e `regua-servidor.ts` (fila, a régua antes da cobrança nascer, saldo).
  Cron `/api/cron/gateway-regua` a cada 10 min, 50 pagadores por conta, sem
  insistir no 429. Saldo na rotina diária (`GET /finance/balance`) para quem
  tem WhatsApp na régua; zerado avisa Gerente e Admin. Tarifas de aviso
  gravadas na verificação da conta.
- ⚠️ **TRAVA FORA DA PRODUÇÃO (D10):** em conta sandbox, só o contato da lista
  `ASAAS_SANDBOX_CONTATOS_PERMITIDOS` (servidor; começa vazia) vai ao Asaas;
  sem contato permitido, o pagador fica com os avisos desligados. Está em
  `aplicarNoAsaas` (o único ponto que chama `updateCustomer`), para a fila e
  para a emissão. Depois de incluir um contato na lista, é preciso pôr o
  pagador na fila de novo (alterar o contato na ficha, ou desligar e ligar a
  unidade).
- ⚠️ **Canal só com o contato** (provado no sandbox): o Asaas recusa ligar
  e-mail de pagador sem e-mail. E-mail só com e-mail; SMS, WhatsApp e ligação
  só com celular.
- ⚠️ **Prazos reais do Asaas** (medidos no sandbox, 12/11/2026): 1º lembrete
  5/10/15/30; **2º lembrete só 0 (fixo no dia)**; vencida do dia só 0; 2º de
  vencida 1/7/15/30. **D9 (dono, 12/11):** o 2º lembrete fica fixo no dia; o
  banco só aceita 0 e o pacote não manda prazo nele.
- **Apagar o contato (D6):** `email: ""` e `mobilePhone: ""` no
  `PUT /customers/{id}` deixam os dois nulos (provado).

### Provas

- `node scripts/asaas-ensaio-asa2-entrega3.mjs --confirmar` (treino, desfeito): 78/78.
- `node scripts/asaas-prova-regua-sandbox.mjs --confirmar` (sandbox, sem envio:
  pagador sem celular, avisos desligados, e-mail `example.com`, apagado no fim): 17/17.
- `src/lib/__tests__/asaas-asa2-entrega3.test.ts`.

## ASA2, entrega 2 — selo "Em atraso" e Painel de cobranças (Asaas 0.5.0, core 0.437.0, 12/11/2026)

### O que existe

- **4006** — `finance_settings.overdue_badge_business_days` (rede, padrão 3,
  0–15); `overdue_badge_cutoff()` (o último vencimento que já conta como
  atraso hoje; usa `_payout_add_business_days`: fora fim de semana e feriado
  nacional); `client_overdue_badges(ids)` (dias desde o vencimento mais antigo
  em aberto, só das unidades em que quem pergunta pode ver; sem valor).
- **Permissões que o banco lê** (`_gateway_cap_clinics`, como a 0340):
  `acao.cobranca.selo_atraso` (padrão Gerente e Franqueado) e
  `modulo.painel_cobrancas` (padrão vazio = só o Admin). **Teto** em
  `_gateway_cap_ceiling`: o selo nunca alcança dentista, planner, TSB, ASB, SDR;
  o painel só Gerente, Franqueado e Financeiro. O Financeiro da Franqueadora vê
  a rede inteira; papel da franqueadora alcança as unidades do escopo
  (`user_full_access_clinic_ids`).
- **Painel:** `gateway_receivables_due(unidade)` (pagas e não liquidadas) e
  `gateway_charges_list(...)`; com `p_export` a leitura grava em `audit_logs`
  (`export`, `gateway_charges_panel`, com os filtros). Tela
  `financeiro/cobrancas` e planilha `financeiro/cobrancas/planilha`.
- **`charges.fee_cents` e `net_cents`**, gravados pelo gatilho
  `gateway_webhook_events_store_net` quando o aviso de pagamento é processado;
  as antigas preenchidas pela 4006.
- **Código:** `src/lib/finance/selo-atraso.ts` (corte, selos, `podeVerPainelDeCobrancas`),
  `src/components/selo-em-atraso.tsx`, `src/lib/finance/painel-cobrancas.ts`
  (agenda, filtros, planilha — puro e testado).

### Regras que quem mexer aqui precisa saber

- ⚠️ **"Em atraso" não se calcula no código:** pergunte `overdue_badge_cutoff()`.
  Multa e juros continuam desde o vencimento (`daysLate`), só o "atraso" do
  selo e dos avisos muda.
- ⚠️ **Não repita lista de papéis do selo no código:** o banco devolve vazio a
  quem não pode. Mudou o teto, mude `_gateway_cap_ceiling` e o teste.
- ⚠️ **Cartão parcelado no "A receber"** entra na ASA4, quando for provado se
  cada parcela do cartão traz a própria data prevista (16.8.1).

## ASA2, entrega 1 — o aviso do Asaas vira baixa (Asaas 0.4.0, core 0.435.0, 11/11/2026)

### O que existe

- **4005** — o aviso gravado pelo webhook é processado por
  `_gateway_process_event` (tenta, grava o resultado ou o erro; nunca levanta
  erro), `_gateway_apply_event` (o que cada aviso faz, seção 16.2) e
  `_gateway_on_paid` (D21 → baixa → taxa real → situação). Funções internas,
  todas só da chave de serviço: `_gateway_confirm_sale`, `_gateway_receipt`,
  `_gateway_apply_fee`, `_gateway_reverse_receipt`, `_gateway_bank_account`,
  `_gateway_notify`, `_gateway_process_pending`, `_gateway_overdue_summary`.
  Portas: `gateway_reprocess_event` (Admin), `gateway_surplus_apply` e
  `gateway_surplus_mark_refunded` (Gerente, Financeiro, Admin),
  `network_fee_waive_after_refund` (Financeiro, Admin).
- **Tabelas e colunas:** `gateway_payment_surpluses` (duplicidade);
  `payment_waivers.kind` (`dispensa` | `arredondamento`, este sem autor);
  `split_charges.kept_after_refund` e `waived_*`; `bank_accounts.gateway_account_id`
  (a conta "Asaas"); `charges.fine_cents`, `paid_cents`, `paid_on`,
  `credit_date`, `receipt_id`; `gateway_webhook_events.attempts`, `charge_id`,
  `result`; `*.payment_confirmed_source`; `finance_settings.gateway_rounding_tolerance_cents`.
- **`apply_receipt_split` recriada** (núcleo): não desfaz a taxa da rede
  mantida no estorno pelo Asaas (D13).
- **Emissão:** multa em reais (`fine` FIXED) e juros proporcionais ao valor
  cheio, calculados em `_charge_compute`.
- **Webhook** processa os pendentes da conta depois de gravar e sempre
  responde 200. **Rotina diária** (`rodarRotinaDosAvisos`): pendentes,
  resumo das vencidas e fila pausada (`interrupted`).

### Regras que quem mexer aqui precisa saber

- ⚠️ **A baixa do aviso não passa por `register_payment_receipt`** (que exige
  pessoa logada): `_gateway_receipt` repete a mesma regra. Mudou a regra de
  abatimento? Mude nas duas.
- ⚠️ **A trava da baixa manual é contornada só por `risarte.baixa_do_asaas`**,
  ligada dentro de `_gateway_receipt` e `_gateway_reverse_receipt`.
- ✅ **O valor pago vem de `payment.value`** do aviso — **provado em 12/11/2026**:
  no pagamento atrasado, `value` traz o total com multa e juros (10,20),
  `originalValue` o valor da emissão (10,00) e `interestValue` multa + juros
  somados (0,20).
- ⚠️ **Reaplicar a 4004 depois da 4005 quebra** (as funções de emissão mudaram
  de formato): o ensaio da ASA1 entrega 2 só confere a 4004 quando a 4005 já
  está no banco.

## ASA1, entrega 2 — a cobrança de parcela (Asaas 0.3.0, core 0.433.0, 11/11/2026)

### O que existe

- **4004** — `charges` (o `id` é o `externalReference` no Asaas; nasce com as
  origens e meios das próximas fases, recusados por regra na ASA1; UMA ativa
  por parcela pelo índice `charges_one_active_per_installment`; nunca apagada),
  `gateway_customers` (o pagador no Asaas por CONTA e CPF), `payment_waivers`
  (a dispensa: valor por natureza, autor, motivo; imutável),
  `finance_settings.overdue_reissue_max_days` (rede, padrão 7, 0–30).
  `installment_balance` passa a descontar a dispensa do que FALTA ("pago"
  continua sendo só o dinheiro que entrou; quitada com dispensa não corre mais
  juros). Portas: `charge_preview`, `charge_prepare`, `charge_retry_prepare`,
  `charge_cancel_check` (`cancel` / `counter`), `charge_mark_external` /
  `charge_unmark_external`, `register_payment_with_waiver`. Do servidor (só
  chave de serviço): `_charge_compute` (a conta, a mesma da prévia e da
  gravação), `_charge_for_gateway`, `_gateway_customer_save`,
  `_charge_mark_issued` / `_error` / `_cancelled`. Travas:
  `payment_installments_charge_lock` (valor, vencimento, benefício, multa,
  juros, meio, cliente, cancelar/renegociar, apagar) e
  `payment_receipts_charge_lock` (sem baixa manual com cobrança do Asaas
  ativa; a externa continua manual; a ASA2 libera a baixa dela com
  `set local risarte.baixa_do_asaas = '1'`). `_cpf_ok` confere os dígitos.
- **Servidor** (`src/lib/asaas/cobranca.ts`): `emitirNoAsaas` consulta o Asaas
  pela referência ANTES de criar (e de novo se o POST esgotar o tempo — nunca
  repete às cegas), acha o pagador pelo CPF ou cria (só nome + CPF,
  `notificationDisabled`), cria a cobrança com multa/juros/desconto sempre
  explícitos, lê o Pix ou a linha digitável. `cancelarNoAsaas` recusa a
  cobrança paga no Asaas e só grava depois de o Asaas confirmar. Endpoints em
  `api.ts`; o Asaas de mentira (`fake.ts`) guarda clientes e cobranças na memória.
- **Tela** (ficha › Financeiro): `cobranca-da-parcela.tsx` +
  `cobranca-actions.ts` (a permissão da tela `acao.cobranca.*` e a porta do
  banco em toda ação); a quitação por valor menor no **Registrar
  recebimento** (`registerReceipt` com `waiverReason`); o limite de dias na
  aba Financeiro da rede. Textos puros em `src/lib/cobrancas.ts`.

### Provas

- Ensaio no treino em transação desfeita **91/91**
  (`scripts/asaas-ensaio-asa1-entrega2.mjs --confirmar`), provado quebrando
  (sem a trava da baixa e sem congelar os juros na dispensa: 2 falhas).
- Prova real no sandbox (`npm run test:asaas`): cobrança Pix em nome da mãe
  (responsável financeira de um menor), uma só no Asaas pela referência,
  paga pelo sandbox; boleto com linha digitável cancelado por "recebeu no
  balcão"; a paga não se cancela; vencida reemitida em 3 dias com o valor
  atualizado e sem multa nova. Dados de TESTE ficaram no treino ("Teste
  Asaas ASA1 Paciente"); Londrina (sandbox) ficou com termo, split declarado e
  marcada como pronta.
- Régua `asaas-asa1-entrega2.test.ts` (20; inclui o tempo esgotado na emissão, de ponta a ponta com o Asaas de mentira): o corpo enviado ao Asaas, o tempo
  esgotado que não repete, o Asaas de mentira, as mensagens de todos os códigos
  do banco, nenhuma tela com campo de cartão, criar/cancelar só de `cobranca.ts`.
- Telas no servidor local: a ficha com a cobrança paga pela mãe, Link/Pix/
  WhatsApp, "Recebeu no balcão", "Dar baixa" escondido com cobrança ativa; o
  campo novo na aba Financeiro da rede.

### Regras que quem mexer aqui precisa saber

- ⚠️ **A conta do valor mora em `_charge_compute`** — a prévia e a gravação
  usam a mesma. Mudar regra de valor é lá.
- ⚠️ **Situação ativa = `emitindo`, `emitida`, `vencida`, `erro_emissao`,
  `externa`** — a mesma lista no índice, nas travas e em `SITUACOES_ATIVAS`
  (régua).
- ⚠️ **Código de recusa novo no banco precisa de mensagem em
  `src/lib/cobrancas.ts`** (régua).
- ⚠️ **A baixa vinda do Asaas (ASA2) liga `risarte.baixa_do_asaas`** na
  transação, senão a trava recusa.
- Achado do núcleo (fechar venda direta falhava desde a 0373) corrigido em
  outra sessão (core 0.431.0, migração 0399). O ensaio continua criando a
  venda já fechada sem os gatilhos (não é o que ele mede).
- A tela diz por que a parcela não oferece cobrança (`motivoSemCobranca` em
  `src/lib/cobrancas.ts`; a unidade pronta vem de `central_is_ready` no
  carregador). Os motivos de venda e pagador aparecem na prévia, ao clicar.

## ASA1, entrega 1 — abas Financeiro e Comercial e o responsável financeiro (Asaas 0.2.0, core 0.427.0, 11/11/2026)

### O que existe

- **4003** — `client_guardians.is_financial` com a regra de exclusão
  `client_guardians_one_financial` (no máximo um pagador por cliente,
  conferida no FIM do comando — o índice único comum recusava a troca do
  pagador num comando só, achado no ensaio); o pagador marcado sozinho no
  menor com um único responsável; `finance_settings_grace_zero` (carência
  presa em zero; a migração PARA com `GRACE_NOT_ZERO` se achar outro valor, sem
  mudar o dado); `central_history` com as abas `financeiro` e `comercial`.
- **Central por aba** (`src/lib/central/central.ts`): `podeVerAba`,
  `abasVisiveis`, `primeiraAba`. Conta = `modulo.central`; Financeiro =
  `canConfigureFinanceNetwork` (rede e todas as unidades) ou
  `canViewFinance` + função na unidade; Comercial = Admin Master. A Central
  aparece para quem vê alguma aba — o Gerente e o Franqueado passam a vê-la
  (só a aba Financeiro da própria unidade).
- **Aba Financeiro** (`central/aba-financeiro.tsx`, `central/financeiro-form.tsx`):
  herança campo a campo na unidade (vazio = segue a rede, `CampoHerdado`),
  carência só leitura, os alertas da unidade no pé. **Aba Comercial**
  (`central/aba-comercial.tsx`): os editores de Regras Comerciais com `escopo`
  e as condições dos programas só para leitura.
- `/financeiro/configuracao` e `/admin/regras-comerciais` redirecionam; o
  formulário antigo (`financeiro/configuracao/settings-form.tsx`) saiu.
- **Responsável financeiro** (`src/lib/responsaveis.ts`, `prontuarios/actions.ts`,
  `client-form.tsx`): o salvar atualiza por id em vez de apagar e recriar; o
  adulto pode ter um pagador opcional; a ficha mostra o selo.

### Regras que quem mexer aqui precisa saber

- ⚠️ **Componente de navegador da Central não importa `central.ts`** (ele
  importa `@/lib/auth`, que é de servidor, e a montagem quebra). A herança
  pura mora em `src/lib/central/heranca.ts`. Régua no
  `asaas-asa1-entrega1.test.ts`.
- ⚠️ **Aba nova = entrada em `ABAS_DA_CENTRAL`, ramo em `podeVerAba` e ramo
  em `central_history`.**
- ⚠️ **Os responsáveis vão SEMPRE no formulário**, também do adulto (antes,
  editar um adulto apagava os responsáveis de quando era menor).
- ⚠️ **Gravar a troca de pagador: quem deixa de ser vem primeiro**
  (`ordemDeGravacao`).
- ⚠️ **Banco de treino por IPv4:** o endereço direto (só IPv6) não respondeu
  deste PC em 11/11/2026. `scripts/test-db.mjs` aceita `TEST_DB_URL` pelo
  ambiente (o pooler `aws-0-sa-east-1.pooler.supabase.com`, usuário
  `postgres.<ref>`); a trava de produção vale igual.

### O que foi provado

- Ensaio no treino, transação desfeita: **25/25**
  (`scripts/asaas-ensaio-asa1-entrega1.mjs --confirmar`). `test:indica` 246/246.
- Testes: `asaas-asa1-entrega1.test.ts` + a suíte inteira (3.908) e o lint.
- Telas no servidor local contra o treino, por papel (só leitura): Admin vê as
  três abas nos dois níveis; os endereços antigos levam às abas; o Gerente vê
  só a aba Financeiro da própria unidade, só leitura, e é barrado no resto; o
  Financeiro edita a rede e é barrado em Comercial e Conta; a Recepção não abre
  a Central; a ficha mostra o selo do responsável financeiro.
- **Não visto:** salvar pela tela (multa por campo, troca de pagador no
  cadastro). A gravação está coberta pelo ensaio do banco e pela régua do
  código, não por clique.

## ASA0 — Fundação (Asaas 0.1.0, 10/11/2026)

### O que existe

- **4000** — `gateway_settings` (o interruptor de produção, desligado e **sem
  função que o ligue**), `gateway_accounts`, `gateway_key_usage`,
  `gateway_api_log`, `gateway_webhook_events`; o gatilho
  `gateway_accounts_guard` (recusa conta `production`, recusa trocar ambiente,
  dono ou endereço do webhook) e `gateway_accounts_no_delete`.
- **4001** — `card_acquirers.gateway_account_id`, `acquirer_rates.min_fee_cents`
  / `max_fee_cents` / `source`, e `_gateway_sync_fees`.
- **4002** — `central_unit_readiness`, `gateway_notices`, a lista de prontidão
  (`_central_readiness_raw` → `central_readiness`, `central_is_ready`), a queda
  automática da marcação, `_gateway_record_check`, `central_history` e o padrão
  das duas permissões.
- **Código:** `src/lib/asaas/` (cliente HTTP, travas de ambiente, tarifas,
  vinculação e verificação, rotina, Asaas de mentira), `src/lib/central/`
  (regras e leituras), `src/app/(app)/central/` (telas e ações),
  `src/app/api/webhooks/asaas/[ref]/` e `src/app/api/cron/gateway-accounts/`.
- **Roteiros:** `scripts/asaas-ensaio-asa0.mjs` (ensaio do banco, transação
  desfeita) e `scripts/asaas-sandbox-contas.mjs` (contas de teste).

### Regras que quem mexer aqui precisa saber

- ⚠️ **A CHAVE SÓ SAI DO VAULT EM `src/lib/asaas/account.ts`**
  (`credencialDaConta` → `_gateway_read_key`, que só responde à chave de
  serviço e grava cada uso). Há régua que reprova outra chamada
  (`asaas-asa0.test.ts`). Nada de `ASAAS_API_KEY` em código novo: a variável só
  existe no `.env.local`, para o roteiro das contas de teste.
- ⚠️ **NENHUMA REGRA DE ESCRITA em `gateway_*` e `central_*`.** Só função
  grava. O que a pessoa faz pela tela (abrir cadastro, termo, split, marcar
  pronta, desativar) é função guardada chamada COMO a pessoa; gravar a chave
  passa pelo servidor (precisa validar no Asaas antes) e o banco confere a
  permissão de novo (`_gateway_actor_can_link`).
- ⚠️ **O GERENTE SÓ GRAVA A CHAVE DEPOIS DO TERMO** — no banco. Na tela ele
  ainda precisa de `modulo.central` e `acao.central.vincular_conta`, que nascem
  **sem papel nenhum** (só o Admin Master).
- ⚠️ **PRODUÇÃO TEM DUAS TRAVAS:** o gatilho do banco e
  `recusaDeAmbiente` no cliente (`ASAAS_ALLOW_PRODUCTION=sim`, que não existe
  em lugar nenhum). Só a ASA7 mexe nisso.
- ⚠️ **TIMEOUT É RESULTADO DESCONHECIDO.** POST/PUT/DELETE nunca é repetido
  sozinho (`unknown_outcome`); 429 é repetido com espera para qualquer método,
  porque o Asaas recusou antes de processar. Erro 5xx num POST também não é
  repetido: quem chamar na ASA1 trata como desconhecido e consulta pelo
  `externalReference`.
- ⚠️ **O REGISTRO DAS CHAMADAS GUARDA O MODELO DA ROTA** (`/webhooks/{id}`),
  nunca o caminho preenchido, a consulta ou o corpo. Endpoint novo entra em
  `api.ts` com `path` de modelo e `params`.
- ⚠️ **TARIFA NUNCA É SOBRESCRITA:** a que mudou fecha a vigência
  (`valid_to`) e abre outra; tarifa `manual` não é tocada. Promoção com data de
  fim vira duas linhas (a promocional e a cheia do dia seguinte).
- ⚠️ **O ADQUIRENTE "ASAAS" NÃO É O PADRÃO DA UNIDADE** enquanto a integração
  não emite cobrança: as baixas manuais seguem com o adquirente de hoje.
- ⚠️ **PRONTIDÃO: item novo entra em `_central_readiness_raw`** (mesmas
  colunas) **e em `ITENS_DE_PRONTIDAO`** — a régua compara os dois. Lista vazia
  é "não consegui conferir", nunca "pronta". Toda emissão (ASA1 em diante)
  pergunta `central_is_ready(unidade)`.
- ⚠️ **ABA NOVA DA CENTRAL = uma entrada em `ABAS_DA_CENTRAL`** e um ramo em
  `central_history`. Nenhuma fase cria tela de configuração à parte.
- ⚠️ **A VERIFICAÇÃO "SEMANAL" RODA TODO DIA** e pega só a conta cuja última
  verificação tem 7 dias ou mais, ou falhou. Recusa da chave derruba a
  prontidão; falha passageira não derruba nada.
- ⚠️ **O ENSAIO DO BANCO USA UNIDADES SEM CONTA EM USO.** O treino tem as
  contas de teste do sandbox em Londrina, Cambé e na RISARTE Franchising; o
  ensaio usa a Unidade Teste, a Unidade Fake e a Franqueadora Teste. Se essas
  ganharem conta, ele diz NÃO MEDI.
- O cliente HTTP ANTIGO do Empresarial (`src/lib/empresarial/asaas.ts`) e a
  Edge Function `asaas-webhook` **não foram tocados**: saem na ASA5.

### O que foi provado, e como

- **Ensaio do banco** (`node scripts/asaas-ensaio-asa0.mjs --confirmar`):
  63 conferências, transação desfeita — quem abre conta, trava de produção,
  termo antes da chave do Gerente, ida e volta no Vault, uso registrado, regra
  de linha por papel (com o papel `authenticated`), webhook idempotente,
  tarifas com vigência, prontidão que cai sozinha, aviso ao Admin Master sem
  repetir, histórico por aba, desativação que apaga os segredos.
- **Testes** (`asaas-asa0.test.ts`, 48): travas de ambiente, cliente HTTP,
  tarifas, webhook, rotina, regras da Central e as réguas do segredo.
- **Prova de quebra:** 14 defeitos postos de propósito (8 no código, 6 no
  banco) — todos reprovados. A primeira rodada dos casos de banco "reprovou"
  pelo motivo errado (o ensaio tinha parado numa exceção por causa das contas
  de teste recém-criadas); o ensaio foi corrigido e a prova refeita.
- **Sandbox de verdade** (`npm run test:asaas`): as quatro contas de teste
  verificadas pelo caminho real do servidor (Vault → Asaas → tarifas). As
  tarifas vieram com promoção até 10/02/2027 e a cheia cadastrada para o dia
  seguinte.
- **Telas** (servidor local contra o treino, contas de teste, só leitura): a
  lista, a unidade com conta, a unidade sem conta, o nível Rede; nenhuma chave
  nem identificador do Vault no HTML; o Gerente de teste (sem a permissão) não
  abre nada.
- **Rota de webhook** (servidor local): sem token, token errado, endereço
  errado → 401; token certo → 200; o mesmo evento → 200 sem gravar de novo;
  corpo que não é evento → 400.
- **Portão:** `check-migrations` nas três, `npm run verificar`, `npm test`
  (3.860) e `npm run lint` verdes.

### O que NÃO foi provado

- **As telas num navegador** (foram conferidas pelo HTML que o servidor
  devolve, não olhando). Os botões (gravar chave, termo, marcar pronta,
  desativar) não foram clicados: as funções por trás estão no ensaio.
- **Vincular uma conta colando a chave pela tela** — as contas de teste
  entraram pelo roteiro. O caminho `vincularConta` só rodou com o Asaas de
  mentira nos testes; a parte de verificação rodou de verdade.
- `check:telas` completo não foi rodado (o disco C: está com ~12 GB livres).

### O projeto de teste na Vercel e o webhook real (10/11/2026)

- **`risarte-asaas`** (`https://risarte-asaas.vercel.app`): branch de produção
  `feat/asaas-integration`, região São Paulo, proteção padrão. Variáveis: só
  as três do Supabase de **treino** e `NEXT_PUBLIC_AMBIENTE=treino` (a chave de
  serviço marcada para Production e Preview — a Vercel não deixou desmarcar o
  Preview; é a do treino e as prévias ficam protegidas). Sem `CRON_SECRET`, sem
  ZapSign, sem chave do Asaas.
- ⚠️ **Projeto novo só monta a produção com um push na branch de produção.** O
  primeiro push foi antes de o projeto existir: foi preciso um commit vazio.
- ⚠️ **Variável sensível da Vercel não pode ser lida de volta.** A chave de
  serviço do treino se copia no Supabase (projeto de treino › Project Settings
  › API Keys › Legacy › `service_role`), nunca de outro projeto da Vercel. Sem
  ela a rota do webhook responde 500 e o log diz `service role key is not
  configured`.
- Conferido de fora: a página aponta para o banco de treino, a função roda em
  `gru1`, e a rota do webhook responde 401 sem token — o endereço de produção
  do projeto não passa pela proteção da Vercel.
- **Webhooks criados** nas quatro contas de teste pelo MESMO código do botão
  "Criar o webhook" (`ASAAS_WEBHOOK_BASE_URL=https://risarte-asaas.vercel.app
  npm run test:asaas`). Os avisos do Asaas sobre a fila vão para um endereço de
  teste (`ASAAS_WEBHOOK_EMAIL` muda).
- **Critério de aceite cumprido:** cobrança PIX de teste criada em Londrina
  (`--evento londrina`) → o Asaas chamou o endereço publicado → o evento
  `PAYMENT_CREATED` ficou gravado em `gateway_webhook_events` em segundos, com
  o identificador do evento e a nossa referência.

### Estado do treino (resíduos conhecidos)

- Quatro contas de teste ativas: a raiz na **RISARTE Franchising**,
  **Londrina**, **Cambé** e a carteira **RisLife Teste**, todas com webhook
  apontando para `risarte-asaas.vercel.app`. Cada uma (menos a RisLife) tem um
  adquirente "Asaas (teste)" com as tarifas, que **não** é o padrão da unidade,
  e uma chave Pix aleatória no sandbox.
- Prontidão de Londrina: só faltam "split habilitado" e "termo registrado"
  (os dois dependem de ato do Admin Master pela tela).
- Londrina tem dois eventos gravados: um de ensaio local (`evt_local_…`) e o
  `PAYMENT_CREATED` real da cobrança de R$ 5,00 de teste (em aberto no sandbox).

### Fechamento da ASA0 (11/11/2026)

1. ✅ Aprovada pelo dono.
2. ✅ 4000, 4001 e 4002 rodadas na produção pelo dono, nessa ordem, com as
   conferências batidas (5·13·2·0·false·0, 3·1·0, 7·1·2·0). ⚠️ A 4001 deu
   "Success. No rows returned" na primeira vez **sem ter entrado** — o editor
   rodou outra coisa; só a conferência à parte mostrou. Rodar migração: Ctrl+A,
   Delete, colar, clicar fora do texto, Run; e exigir ver a linha de conferência.
3. ✅ No `main` com a versão 0.423.0, a novidade e o manual 13g (a Central só
   para o Admin Master). A cópia solta de `docs/integracao-asaas.md` na pasta
   principal foi apagada antes (era idêntica à da branch).
4. Na produção a Central está vazia: nenhuma conta Asaas, trava de produção
   desligada. A verificação semanal roda todo dia e não encontra conta.

**A próxima fase é a ASA1** (cobrança avulsa e link), com plano e OK do dono antes.

⚠️ **Lição desta sessão:** texto com crases dentro de `node -e "…"` no Git Bash
vira substituição de comando — o shell tentou executar cada trecho entre
crases (nenhum rodou, todos falharam). Texto de documento se edita pela
ferramenta de edição, nunca por script de terminal.

### Perguntas ao gerente de contas do Asaas (do dono)

Lista única enviada pelo dono em 15/11/2026: `docs/asaas/perguntas-ao-asaas.txt`
(20 perguntas; 19.22). Hoje todas as unidades são contas vinculadas (D2); a
pergunta das subcontas é para o futuro. Antes estavam na Parte A: base do
percentual com desconto/multa, split em chargeback, tarifas e liberação do Pix
Automático e da tokenização, IP do pagador na cobrança com token, token
devolvido pela fatura.
