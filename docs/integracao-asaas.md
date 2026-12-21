# Integração Asaas × riSZon — Especificação

Versão 3 · 10 de novembro de 2026 · Responsável: Jeferson Lopes (Risarte Odontologia)

Este arquivo é a fonte da verdade da integração. Fica em `docs/integracao-asaas.md` no repositório do riSZon.

**O que mudou da versão 2 para a 3.** A versão 3 registra as decisões tomadas na aprovação do plano final da ASA0 (10/11/2026) e o que a ASA0 entregou:

- **Taxa vigente no pagamento.** Vale o percentual da taxa da franquia e a tarifa do Asaas vigentes na data do pagamento. Quando uma taxa ou uma tarifa muda, o riSZon atualiza o split das cobranças em aberto. Isso substitui o "percentual congelado na emissão" (seção 4).
- **Rota mínima de webhook já na ASA0.** A ASA0 entrega a rota que confere o token, grava o evento bruto e responde 200, e a tabela `gateway_webhook_events`. O processamento continua na ASA2 (seção 7).
- **Chave fora da Vercel.** `ASAAS_API_KEY` fica só no `.env.local`, para o roteiro das contas de teste. Em tempo de execução, toda chave vem do Supabase Vault (seção 10).
- **Verificação semanal de cada conta.** Valida a chave, atualiza a situação e as tarifas e evita a desativação por 3 meses sem uso. Falha derruba a prontidão e avisa o Admin Master (seção 9.1).
- **Prontidão.** Entram "antecipação automática desligada, conferida pela API", "split habilitado" como declaração do Admin Master (confirmada sozinha pela ASA3 no primeiro split aceito) e "termo de autorização registrado" (data, quem assinou e observação; anexo e assinatura pelo ZapSign ficam preparados para depois).
- **Matriz 9.3.** A Recepcionista continua podendo registrar recebimento manual. O distrato continua só com o Gerente de Unidade e o Admin Master; o Financeiro da Franqueadora acompanha, sem concluir.
- **Baixa por PIX e boleto (ASA2).** `PAYMENT_RECEIVED` sem `PAYMENT_CONFIRMED` anterior é tratado como baixa e liquidação. Para a D21, a ordem é: marcar pagamento confirmado, fechar a venda, dar baixa.
- **Tarifas.** `acquirer_rates` ganhou o mínimo e o máximo da tarifa percentual (ASA0); a modalidade Pix Automático entra na ASA4B.
- **Pix Automático e cartão recorrente (ASA4B).** Registradas as restrições conferidas na documentação e a alternativa a avaliar (seção 5).
- **Régua.** O custo de SMS, WhatsApp e ligação fica com a conta da unidade; a aba Cobrança e comunicação mostra que cada canal é tarifado.

**Acréscimo à versão 3 — resposta escrita do Asaas (11/11/2026).** A equipe Sucesso de Integrações do Asaas respondeu por escrito às dúvidas técnicas. O registro completo está na **seção 13**; as seções 4, 5, 10, 11 e 12 foram ajustadas. Nada disso muda a ASA0. Em resumo:

- O split percentual incide sobre o valor efetivamente pago (passo 2 da prova do split cumprido).
- Uma entrada de split aceita `percentualValue` e `fixedValue` juntos (o formato da seção 4 está confirmado).
- Estorno total reverte o split; boleto pago pelo QR Code PIX é tarifado como PIX.
- O Pix Automático tem jornada sem pagamento inicial e aceita split com valor variável.
- A tokenização de cartão é nativa, sem liberação.
- A NFS-e de cobrança avulsa é pedida pelo riSZon.

**O que mudou da versão 1 para a 2.** A versão 2 incorpora o relatório de aderência do Claude Code (código real e documentação atual do Asaas) e as decisões tomadas em seguida:

- Reaproveita o que o riSZon já tem (taxas da rede, tarifas por meio de pagamento, split do Empresarial) em vez de criar tabelas paralelas.
- Toda unidade entra como conta vinculada; a criação de subconta fica desligada até o Asaas confirmar a viabilidade para franquias.
- Taxas percentuais incidem sobre todo recebimento, sem condições; SDR e tecnologia são valor fixo mensal.
- Pagamento confirmado apenas sinaliza a situação financeira; não há bloqueio clínico.
- Entram as mensalidades do PPR+ e da Ortodontia e a recorrência (Pix Automático e cartão de crédito recorrente).
- A prova do split passa a ter três passos, porque o sandbox não testa desconto nem multa.

---

## 1. Visão geral

O riSZon passa a emitir todas as cobranças da rede pelo Asaas, com baixa automática e split dos repasses à franqueadora já na origem. Todo recebimento — parcela de tratamento, renegociação, venda direta na clínica, mensalidade do PPR+ ou da Ortodontia, implantação ou mensalidade do Empresarial — nasce no riSZon, vira uma cobrança no Asaas e pode ser enviado ao pagador como link de pagamento.

**O que resolve**

- Fim da baixa manual de parcelas: o Asaas avisa o riSZon quando o pagamento entra.
- As taxas percentuais da franquia saem automaticamente da conta da unidade para a franqueadora, no próprio pagamento.
- Um único padrão de cobrança para as 2 unidades atuais e para as próximas.
- Menos inadimplência com cobrança recorrente automática (Pix Automático e cartão recorrente).
- Base real de recebimentos para o Módulo Financeiro.

**Escopo**

- Boleto, PIX e cartão de crédito (à vista e parcelado).
- Recorrência: Pix Automático e cartão de crédito recorrente.
- Link de pagamento para qualquer recebimento.
- Cobranças do Risarte Empresarial, emitidas pela franqueadora, com split para a RisLife.
- Split das taxas percentuais à franqueadora; cobrança mensal das taxas fixas.
- Lembretes pela régua nativa do Asaas até o WhatsApp da Risarte estar integrado ao riSZon.
- NFS-e pelo Asaas, em fase própria (ASA8).
- Central de Configuração: uma única tela para toda a configuração comercial e financeira.

**Fora desta integração:** remuneração de dentistas, antecipação de recebíveis, negativação, débito recorrente em cartão de débito ou em conta (o Asaas não oferece; o Pix Automático cumpre esse papel) e bloqueio de atendimento por falta de pagamento.

---

## 2. Decisões travadas

Vinte e duas decisões definem o desenho, fechadas entre 9 e 10 de novembro de 2026. Mudar qualquer uma delas exige revisar o modelo de dados.

| # | Tema | Decisão |
| --- | --- | --- |
| D1 | Quem recebe do paciente | O CNPJ da unidade emite e recebe todas as cobranças de paciente. |
| D2 | Contas Asaas | Toda unidade entra como **conta vinculada**: tem a própria conta Asaas e autoriza o riSZon a operá-la. Londrina e Cambé já têm conta. A Risarte Administração tem a conta raiz. A criação de subconta pela franqueadora fica construída, mas desligada, até o Asaas confirmar que é viável para franquias com CNPJ diferente. |
| D3 | Taxas percentuais (split) | Royalties, fundo de marketing, centro de planejamento e comercial são percentuais sobre **todo recebimento** de paciente, sem condições, e saem no split. |
| D4 | Base de cálculo | **Valor efetivamente pago pelo cliente** — com desconto, sobre o valor com desconto; com multa e juros, sobre o valor com multa e juros —, liquidado sempre no próprio split, sem acerto posterior. Percentuais configurados por unidade, com vigência. |
| D5 | Taxas fixas | SDR e tecnologia (sistema) são **valor fixo mensal por unidade**. Ficam fora do split e entram na cobrança mensal da franqueadora para a unidade. |
| D6 | Fundo de marketing | Por enquanto vai para a carteira da franqueadora; a carteira de destino é configurável para quando o fundo tiver conta própria. |
| D7 | Risarte Empresarial | A franqueadora emite as mensalidades das empresas. **Implantação: 100% RisLife, faturada pela própria RisLife na conta Asaas dela, sem split (dono, 18/11/2026). Mensalidade: 50% RisLife e 50% Risarte**, sobre o valor líquido da tarifa do Asaas quando paga pelo Asaas (dono, 18/11/2026; a baixa manual continua sobre o total). Percentuais configuráveis, com exceção por empresa. A unidade não recebe parte; a RisLife repassa ao consultor. |
| D8 | Pagador | A cobrança sai no CPF do responsável financeiro quando houver. Para menor, o responsável é obrigatório. Adulto pode ter um pagador opcional (cônjuge, pai, mãe). Exatamente um responsável fica marcado como financeiro. |
| D9 | Multa, juros e descontos | Vêm do que o riSZon já tem: multa, juros e arredondamento nas configurações financeiras; desconto à vista nas Regras Comerciais; pontualidade como benefício de programa, perdido no atraso; vouchers do Indica. **Carência fixa em zero** (11/11/2026): o Asaas não aplica carência, e o banco recusa outro valor (seção 14). |
| D10 | Cartão parcelado | A unidade absorve a tarifa. O máximo de parcelas vem das Regras Comerciais e das condições do programa do cliente. |
| D11 | Situação financeira | Pagamento confirmado **sinaliza** "em dia" ou "em atraso" na agenda e na ficha do cliente. O riSZon não bloqueia procedimento por falta de pagamento. |
| D12 | Distrato | Nada é cancelado no Asaas antes de o Gerente de Unidade concluir a checklist (pendências, procedimentos feitos × pagos, multa contratual). Só ao efetivar o distrato as cobranças em aberto são canceladas. |
| D13 | Devolução de repasse | Repasses já feitos à franqueadora **não são devolvidos** em distrato nem em estorno. Sem split (até a ASA3), a taxa da rede da baixa estornada continua devida; o Financeiro da Franqueadora e o Admin podem dispensá-la com motivo (16.5). |
| D14 | Comunicação | Régua nativa do Asaas agora; migra para o WhatsApp da Risarte no riSZon depois. |
| D15 | Gatilhos de cobrança | Contrato assinado no ZapSign; renegociação assinada; venda direta na clínica; mensalidades do PPR+ e da Ortodontia; implantação e mensalidade do Empresarial; cobrança mensal da franqueadora à unidade; link avulso. |
| D16 | Link de pagamento | Todo recebimento gerado no riSZon tem link copiável e enviável ao pagador. |
| D17 | Cobranças já existentes | As cobranças em aberto emitidas direto no Asaas **não são migradas**. Vão sendo reemitidas pelo riSZon aos poucos. |
| D18 | Nota fiscal | NFS-e pelo Asaas: a do paciente **a cada parcela recebida**; a de royalties e taxas, **uma nota mensal consolidada por unidade**. O Asaas entra como operador de dados no termo de privacidade. |
| D19 | Central de Configuração | Todas as configurações comerciais e financeiras ficam numa **única tela**, no padrão da rede e por unidade. As telas atuais passam a ser abas dela. |
| D20 | Recorrência | **Pix Automático** e **cartão de crédito recorrente** como meios de pagamento, para crediário, mensalidades do PPR+ e da Ortodontia e mensalidade do Empresarial. Não há débito recorrente. |
| D21 | Fechamento da venda | A confirmação de pagamento do Asaas para a primeira cobrança de um contrato fecha a venda automaticamente, no lugar da confirmação manual. |
| D22 | Reaproveitar o que existe | A integração estende as estruturas atuais (`network_fees`, `split_charges`, `acquirer_rates`, `empresarial.split_rules`, contas a pagar de taxa) em vez de criar tabelas paralelas. Nenhum valor pode ser lançado duas vezes no razão. |

**Regra de ouro:** o riSZon é a fonte da verdade de *o que* cobrar e *quanto repassar*; o Asaas é a fonte da verdade de *o que foi pago*. Nenhuma baixa é feita à mão quando a cobrança existe no Asaas.

---

## 3. Arquitetura de contas e carteiras

Cada unidade tem a própria conta Asaas e entra no riSZon como conta vinculada: o franqueado gera a chave de API na conta dele e o riSZon busca o identificador de carteira (walletId). A Risarte Administração tem a conta raiz, que emite o Empresarial e a cobrança mensal às unidades e recebe os splits.

**Dois fluxos de dinheiro**

```
Paciente ──paga──> Conta da unidade ──split──> Carteira da franqueadora
                   (CNPJ da unidade              (royalties, marketing,
                    emite e recebe)               planejamento, comercial)

Empresa ──paga──> Conta raiz da franqueadora ──split──> Carteira da RisLife
                  (emite o Empresarial)

riSZon: cria as cobranças via API e recebe os webhooks de todas as contas.
```

**Como cada conta entra no riSZon**

| Conta | Titular | Papel no fluxo | Origem no riSZon |
| --- | --- | --- | --- |
| Conta raiz | Risarte Administração | Emite o Empresarial e a cobrança mensal às unidades; recebe os splits | Chave de API cadastrada pelo Admin Master |
| Conta vinculada | Cada unidade (Londrina, Cambé e as próximas) | Emite e recebe todas as cobranças de paciente | Chave gerada pelo franqueado; o riSZon busca o walletId |
| Carteira de repasse | RisLife e outros recebedores | Só recebe split | Apenas o walletId é cadastrado |

**Por que não subcontas.** Depois do período de avaliação do Asaas, gerenciar a chave de uma subconta exige operação BaaS ou filiais com o mesmo prefixo de CNPJ. Franquias têm CNPJ diferente. A criação de subconta fica construída e desligada; no sandbox ela é usada só para criar as contas de teste.

**Cuidados obrigatórios**

- A chave de API dá acesso total à conta da unidade, inclusive a transferências. Exige termo de autorização do franqueado, registrado na Central.
- A chave é colada numa tela do riSZon que grava direto no Supabase Vault. Nunca passa por WhatsApp, e-mail ou chat, e nunca é exibida depois de gravada. Todo uso é registrado.
- Chave sem uso por 3 meses é desativada pelo Asaas; com 6 meses expira. A Central mostra o último uso e avisa antes.
- O split precisa ser habilitado à mão no painel de cada conta emissora (Integrações › Segurança).
- Cada conta precisa de uma chave Pix cadastrada; sem ela, o QR Code vale só até o fim do dia.
- Todas as chamadas ao Asaas saem do servidor, com a chave da conta certa por `clinic_id`.

---

## 4. Regras do split e das taxas

Os repasses percentuais incidem sobre o **valor efetivamente pago pelo cliente** e saem sempre no próprio split, no momento do pagamento, sem acerto posterior.

**Taxas da franquia**

| Taxa | Tipo | Como é cobrada |
| --- | --- | --- |
| Royalties | % sobre todo recebimento | Split |
| Fundo de marketing | % sobre todo recebimento | Split (carteira configurável) |
| Centro de planejamento | % sobre todo recebimento | Split |
| Comercial | % sobre todo recebimento | Split |
| SDR | Valor fixo mensal por unidade | Cobrança mensal da franqueadora à unidade |
| Tecnologia (sistema) | Valor fixo mensal por unidade | Cobrança mensal da franqueadora à unidade |

As taxas já existem no riSZon (`network_fees`, tela `/financeiro/taxas-da-rede`), com percentual por unidade, exceções, campanhas com data e o percentual congelado em cada recebimento (`split_charges`). A integração estende essa estrutura com a carteira de destino e a marca de "retido na origem". Hoje a unidade recebe tudo e paga a rede por conta a pagar mensal; com o split, a taxa percentual retida na origem **não** gera conta a pagar.

**Como o split é montado**

1. **Uma entrada por carteira.** O riSZon soma os percentuais de todas as taxas destinadas à mesma carteira e envia uma única entrada ao Asaas. O rateio por taxa fica registrado no riSZon (`charge_splits`).
2. **Percentual + compensação da tarifa.** O percentual nativo do Asaas incide sobre o valor líquido, depois da tarifa. Para o repasse fechar sobre o valor pago, a entrada leva `percentualValue` = soma dos percentuais e `fixedValue` = soma dos percentuais × tarifa do meio de pagamento. **Formato confirmado pelo Asaas (11/11/2026):** a mesma entrada aceita os dois campos, e o transferido é `fixedValue + netValue × percentualValue / 100`. O desenho exato da compensação para cada tipo de tarifa (fixa, percentual com mínimo e máximo, boleto pago pelo QR Code PIX) é da ASA3 — ver a seção 13.
3. **Tarifa conhecida na emissão.** Toda cobrança sai com o meio de pagamento definido. As tarifas vêm de `acquirer_rates`, preenchidas automaticamente pela consulta de tarifas do Asaas (`GET /myAccount/fees`), com vigência e fim de promoção: a tarifa promocional vale até a data de fim e a cheia já fica cadastrada para o dia seguinte. Tarifa que muda fecha a vigência da anterior; nada é sobrescrito. A tarifa percentual pode ter mínimo e máximo (PIX).
4. **Taxa vigente no pagamento.** Vale o percentual da taxa da franquia e a tarifa do Asaas vigentes na data do pagamento. A cobrança sai com os valores vigentes na emissão; quando uma taxa da franquia ou uma tarifa do Asaas muda (inclusive no fim de uma tarifa promocional), o riSZon atualiza o split das cobranças em aberto. Cobrança já paga não muda. Detalhe na ASA3.
5. **Arredondamento.** Parte fixa com 2 casas e percentual com até 4; a diferença de centavos fica com a unidade.
6. **Teto de segurança.** Antes de emitir, o riSZon confere que a soma dos repasses não passa do valor líquido no pior caso (maior desconto possível). Se passar, a cobrança não sai e o financeiro é avisado.
7. **Cartão parcelado.** O split é aplicado em cada parcela do cartão e liquidado a cada recebimento.
8. **Recebimento fora do split.** Dinheiro, maquininha física, cobranças antigas (D17) e qualquer pagamento sem split geram a conta a pagar de taxa que já existe hoje.
9. **Cobrança mensal à unidade.** Uma vez por mês, a conta raiz emite uma cobrança por unidade com as taxas fixas (SDR e tecnologia) e as contas a pagar de taxa do período. A nota mensal consolidada cobre essa cobrança e os splits recebidos no mês.
10. **Estorno.** O Asaas reverte o split automaticamente no estorno. Como repasses não são devolvidos (D13), o riSZon lança o valor revertido como conta a pagar da unidade.

**Formato da entrada: confirmado pelo Asaas (11/11/2026).** Uma entrada por carteira, com `percentualValue` e `fixedValue` juntos. O teste em sandbox vira só uma confirmação. As alternativas antigas (duas entradas para a mesma carteira, percentual ajustado) saem do desenho.

**Prova do split em três passos**

1. **Sandbox:** pagamento no prazo, nos três meios, e a confirmação do formato da entrada. O sandbox não testa desconto, multa nem juros em boleto e PIX.
2. ✅ **Confirmação por escrito do Asaas (11/11/2026):** o percentual incide sobre o `netValue` do valor efetivamente pago — com desconto, sobre o pago com desconto; com multa e juros, sobre o pago com encargos. Vale para boleto, PIX e cartão; no cartão parcelado, sobre o líquido de cada parcela. A antecipação reduz a base.
3. **Teste real com valores mínimos**, antes do piloto e com aprovação do Jeferson: três cobranças pagas com desconto, no prazo e com multa. Continua valendo, agora como conferência final.

**Empresarial**

- Usa as regras que já existem em `empresarial.split_rules` (padrão e exceção por empresa).
- **Implantação:** 100% para a carteira da RisLife. Como o Asaas só repassa até o valor líquido, a RisLife recebe o valor pago menos a tarifa.
- **Mensalidade:** 50% para a RisLife e 50% para a Risarte, sobre o valor pago. Hoje o cálculo é sobre o valor total; passa a ser sobre o pago.
- O cliente HTTP antigo e a Edge Function de webhook do Empresarial, nunca publicados, são aposentados em favor do cliente e da rota únicos.

**Exemplo ilustrativo** (percentuais e tarifa fictícios): boleto de R$ 1.000,00 com 5% de desconto até o vencimento, tarifa de R$ 2,00 e taxas que somam 8% para a carteira da franqueadora. A entrada vai como 8% + R$ 0,16.

- Pago no prazo, R$ 950,00 → líquido R$ 948,00 → 8% = R$ 75,84 + R$ 0,16 = **R$ 76,00**, exatamente 8% de R$ 950,00.
- Pago em atraso, R$ 1.020,00 → líquido R$ 1.018,00 → R$ 81,44 + R$ 0,16 = **R$ 81,60**, exatamente 8% de R$ 1.020,00.

---

## 5. Meios de pagamento

| Meio | Uso | Observação |
| --- | --- | --- |
| Boleto | Parcelas, mensalidades, Empresarial | Com QR Code Pix quando a conta tem chave Pix |
| PIX | Venda direta, parcelas, link | QR Code na tela ou no link |
| Cartão de crédito à vista ou parcelado | Tratamentos | Ocupa o limite inteiro; até 21x (Visa e Mastercard) ou 12x (demais), dentro do máximo das Regras Comerciais |
| Pix Automático | Crediário, PPR+, Ortodontia, Empresarial | O pagador autoriza uma vez e as cobranças seguintes são debitadas da conta dele |
| Cartão de crédito recorrente | Crediário, PPR+, Ortodontia | O cartão fica tokenizado e é cobrado todo mês; ocupa só o valor do mês |

**Regras da recorrência (D20)**

- O riSZon cria cada cobrança, uma a uma, vinculada à autorização do Pix Automático ou ao token do cartão. O Asaas não gera as cobranças sozinho. Assim o split, os descontos e a multa continuam sob controle do riSZon.
- **Pix Automático:** exige conta PJ aprovada e CNPJ ativo há pelo menos 6 meses; unidades novas só podem usar depois disso. A autorização é criada sem valor fixo, no modo em que o riSZon cria cada cobrança (`MANUAL`), para aceitar desconto, multa e renegociação. Fonte dos dois requisitos: https://docs.asaas.com/docs/faq-2. **O Asaas confirmou (11/11/2026)** que há jornada de autorização **sem pagamento inicial**. Com a autorização prevendo valor variável ou teto, cada cobrança do modo `MANUAL` pode ter valor diferente **e split**. A ASA4B usa essa jornada, e a primeira parcela também sai com split. Se a jornada sem pagamento inicial não estiver disponível numa conta, vale a regra anterior: a primeira parcela gera conta a pagar de taxa. Cada cobrança precisa ser criada entre 2 e 10 dias úteis antes do vencimento, e a autorização pode ser recusada pela instituição do pagador — os dois pontos entram no desenho da ASA4B. A elegibilidade de Londrina e Cambé está com o gerente de contas.
- **Cartão recorrente:** o riSZon guarda só o token devolvido pelo Asaas. Dados de cartão nunca passam pelo banco, pelo servidor nem pelos logs do riSZon.
  - **O Asaas confirmou (11/11/2026)** que a tokenização é nativa, sem liberação. O `creditCardToken` volta ao criar ou pagar uma cobrança com o objeto `creditCard`, e pode ser usado todo mês em `POST /v3/payments` com split.
  - ⚠️ **Mas obter o token enviando o objeto `creditCard` faria os dados do cartão passarem pelo servidor do riSZon, o que a regra proíbe.** Essa parte continua **em aberto**: o Jeferson aguarda do Asaas se o token volta quando o paciente digita o cartão na fatura do Asaas, e qual IP usar na cobrança automática.
  - Até lá, a ASA4B não implementa o cartão recorrente. Fica como alternativa a assinatura nativa do Asaas com split.
- **Falha no débito:** se o débito automático ou o cartão for recusado, a cobrança continua em aberto, o pagador recebe o link pela régua e o gerente da unidade é avisado.
- **Cancelamento:** o pagador pode cancelar a autorização no banco dele; o riSZon recebe o evento, marca o cliente e volta a cobrar por link.
- As tarifas dos dois meios entram em `acquirer_rates`, porque a compensação do split depende delas.

---

## 6. Fluxos de cobrança por gatilho

| Gatilho | Quem dispara | Conta emissora | O que o riSZon cria no Asaas |
| --- | --- | --- | --- |
| Contrato de tratamento assinado (ZapSign) | Automático, pelo webhook do ZapSign | Unidade | Uma cobrança por parcela ou um parcelamento no cartão, com split |
| Renegociação assinada (ZapSign) | Automático, pelo webhook do ZapSign | Unidade | Cancela as cobranças em aberto renegociadas e cria as novas, com split |
| Venda direta na clínica | Recepcionista ou Gerente de Unidade | Unidade | Cobrança avulsa com PIX na tela ou link para o cartão, com split |
| Mensalidade do PPR+ e da Ortodontia | Automático, no ciclo mensal | Unidade | Uma cobrança por mensalidade, com split |
| Implantação do Empresarial | Financeiro da Franqueadora, na adesão | Franqueadora | Cobrança com split de 100% para a RisLife |
| Mensalidade do Empresarial | Financeiro da Franqueadora, uma vez por mês | Franqueadora | Uma cobrança por empresa ativa, com split de 50% para a RisLife |
| Cobrança mensal à unidade | Financeiro da Franqueadora, uma vez por mês | Franqueadora | Uma cobrança por unidade: taxas fixas e contas a pagar de taxa |
| Link avulso | Quem tem permissão de cobrar | Unidade ou franqueadora | Cobrança avulsa no meio de pagamento escolhido por quem emite |

**Passos comuns a todo gatilho**

1. Definir o pagador: o responsável financeiro, quando houver; senão, o próprio cliente.
2. Sincronizar o pagador: buscar por CPF/CNPJ na conta emissora antes de criar; guardar o ID do Asaas.
3. Aplicar multa, juros e descontos conforme a D9. O benefício de pontualidade vai como desconto válido até o vencimento.
4. Criar a cobrança com `externalReference` = ID da cobrança no riSZon (tabela `charges`), que é estável. O ID da parcela não serve, porque hoje as parcelas são apagadas e recriadas antes do recebimento.
5. Travar a parcela que tem cobrança emitida: ela não pode mais ser apagada nem recriada.
6. Gravar o ID do Asaas, o link da fatura, a linha digitável e o PIX copia e cola.
7. Exibir na ficha do cliente com **Copiar link** e **Enviar pelo WhatsApp**.

**Regras de segurança dos fluxos**

- Renegociação só cancela as cobranças antigas depois da assinatura do novo contrato. Hoje a renegociação é manual; a assinatura no ZapSign entra na ASA4.
- **Distrato:** hoje `apply_plan_cancellation` cancela as parcelas em aberto ao efetivar. Passa a exigir a checklist concluída antes de efetivar; só então as cobranças são canceladas no riSZon e no Asaas. Repasses já feitos não voltam.
- **Cobranças antigas (D17):** a parcela com cobrança emitida direto no Asaas fica marcada como *cobrança externa*. Para reemitir, o usuário informa a cobrança antiga e o riSZon a cancela no Asaas, após confirmação, antes de criar a nova.
- Cobrança já paga nunca é cancelada nem editada pelo riSZon.
- Timeout é tratado como resultado desconhecido: o riSZon nunca repete uma criação sozinho; consulta o Asaas pelo `externalReference` antes.
- Falha de envio deixa a cobrança em *Erro de emissão*, numa fila de nova tentativa visível ao financeiro.
- Os gatilhos do Indica em `payment_installments` não podem ser quebrados: toda mudança ali exige `npm run test:indica`.

---

## 7. Webhooks, baixa automática e conciliação

**Eventos ouvidos e efeito no riSZon**

| Evento do Asaas | Significado | Efeito no riSZon |
| --- | --- | --- |
| `PAYMENT_CREATED` | Cobrança criada | Confirma o registro |
| `PAYMENT_CONFIRMED` | Pago, saldo ainda não disponível | Baixa da parcela (**Paga**); se for a primeira cobrança do contrato, fecha a venda (D21); atualiza a sinalização "em dia" |
| `PAYMENT_RECEIVED` | Valor disponível na conta | **Liquidada**; entra no fluxo de caixa |
| `PAYMENT_OVERDUE` | Venceu sem pagamento | **Vencida**; sinaliza "em atraso"; alerta ao gerente |
| `PAYMENT_UPDATED` / `PAYMENT_DELETED` | Alterada ou removida no Asaas | Atualiza ou cancela; registra a origem |
| `PAYMENT_REFUNDED` | Estornada | **Estornada**; split revertido vira conta a pagar da unidade; alerta ao financeiro |
| `PAYMENT_CHARGEBACK_REQUESTED` | Contestação no cartão | Alerta ao Financeiro da Franqueadora |
| `PAYMENT_SPLIT_DONE` | Repasse liquidado | Marca o repasse como liquidado e grava o valor |
| Bloqueio por divergência de split | Split maior que o líquido | Alerta urgente: 2 dias úteis para ajustar |
| Eventos do Pix Automático | Autorização ativada, recusada ou cancelada; débito agendado ou recusado | Atualiza a autorização do cliente |

No cartão de crédito, o `PAYMENT_RECEIVED` chega cerca de 32 dias após a confirmação; por isso a baixa usa o `PAYMENT_CONFIRMED` e o caixa usa o `PAYMENT_RECEIVED`. Em PIX e boleto o `PAYMENT_RECEIVED` pode chegar sem `PAYMENT_CONFIRMED` anterior: nesse caso ele é tratado como baixa e liquidação ao mesmo tempo (a provar em sandbox na ASA2).

**Ordem da D21.** Hoje o banco recusa baixa enquanto a venda não fecha. Na primeira cobrança de um contrato, o riSZon marca o pagamento como confirmado, deixa a venda fechar e só então dá baixa, nessa ordem.

**O que a ASA0 já entregou.** A rota mínima: confere o token, grava o evento bruto em `gateway_webhook_events` (o mesmo evento não entra duas vezes) e responde 200. Token errado ou endereço desconhecido recebe 401, sem ler o corpo. Quem processa o evento é a ASA2.

**Regras técnicas**

- Uma URL por conta: `/api/webhooks/asaas/[ref]`, com identificador opaco, para saber a conta de origem antes de comparar o token. O riSZon cria o webhook pela API, com token gerado por ele.
- Valida o cabeçalho `asaas-access-token`; token inválido é recusado.
- Grava o evento bruto e responde 200 em seguida. Só o 200 conta como sucesso, o prazo de resposta é de 10 segundos e 15 falhas seguidas pausam a fila.
- Processamento idempotente pelo ID do evento. Status só avança, nunca regride (exceto estorno).
- Evento de cobrança que não nasceu no riSZon é registrado e ignorado.
- A baixa usa a função que já existe (`register_payment_receipt`, idempotente por `client_token`).
- O riSZon monitora a fila e avisa o Admin Master se ela pausar.

**Conciliação diária.** Uma rotina noturna, no mesmo padrão da conferência do ZapSign, compara as cobranças do dia em cada conta Asaas com o riSZon. As divergências aparecem num painel para o financeiro resolver.

---

## 8. Modelo de dados

Princípio (D22): estender o que existe. O schema real é validado antes de cada migração. As migrações do Asaas usam a faixa própria 4000+ e são apenas aditivas.

**Estruturas existentes que a integração estende**

| Existente | Mudança |
| --- | --- |
| `network_fees` e tela `/financeiro/taxas-da-rede` | Carteira de destino por taxa; vira a aba Taxas da franquia |
| `split_charges` | Marca de "retido na origem", para não gerar conta a pagar em dobro |
| `acquirer_rates` | Adquirente "Asaas" ligado a cada conta, preenchido pela consulta de tarifas, com mínimo e máximo da tarifa percentual e a origem da tarifa (ASA0); a modalidade Pix Automático e o cartão recorrente entram na ASA4B. O adquirente "Asaas" não vira o padrão da unidade enquanto a integração não emite cobrança |
| `empresarial.split_rules` e `adhesion_billing` | Split sobre o valor pago; ligação com a cobrança nova |
| `payment_installments` | `charge_id`; trava da parcela com cobrança emitida |
| `ppr_charges` e `ortho_charges` | Ligação com a cobrança no Asaas |
| Responsáveis do cliente | Marca de responsável financeiro; IDs estáveis (hoje são apagados e recriados a cada edição); adulto pode ter responsável |
| `clinics` | Campos fiscais (ASA8) |
| `finance_settings` e `commercial_rules` | Sem mudança de dados; as telas viram abas da Central |
| Contas a pagar de taxa | Origem da cobrança mensal à unidade |

**Tabelas novas**

| Tabela | Para que serve |
| --- | --- |
| `gateway_accounts` | Uma linha por conta Asaas: dono, CNPJ, walletId, referência da chave e do token no Vault, modo, ambiente, último uso da chave, termo de autorização |
| Log de uso de chave e log de chamadas | Quem usou a chave, para quê e quando; método, rota, status e duração de cada chamada, sem corpo, chave ou CPF |
| `split_recipients` | Carteiras que podem receber split (franqueadora, fundo de marketing, RisLife) |
| `gateway_customers` | Vínculo do pagador com o cliente Asaas por conta; dono polimórfico (cliente, responsável ou empresa), porque não existe uma entidade única de pessoa |
| `charges` | Cada cobrança emitida, com origem, pagador, meio de pagamento, valor, valor pago, status e links; também as externas (D17) |
| `charge_splits` | O split enviado em cada cobrança, o rateio por taxa e o valor liquidado |
| `payment_authorizations` | Autorizações de Pix Automático por pagador e conta |
| `card_tokens` | Token do cartão recorrente (só o token) |
| `gateway_webhook_events` | Evento bruto e idempotência |
| `reconciliation_issues` | Divergências da conciliação |
| Checklist de distrato | Itens e conclusão antes de efetivar |
| `service_invoices` | NFS-e pedidas ao Asaas (ASA8) |

**Status da cobrança:** Rascunho → Emitida → Paga → Liquidada, com os desvios Vencida, Cancelada, Estornada, Em contestação e Erro de emissão.

---

## 9. Telas e permissões

### 9.1 Central de Configuração

Rotas `/central/rede/[aba]` e `/central/unidades/[unidade]/[aba]`, com uma entrada no menu Administração. Um registro de abas no código: cada fase acrescenta a sua, nenhuma cria tela de configuração à parte.

No nível **Rede**, a franqueadora define o padrão. No nível **Unidade**, cada campo mostra *herdado da rede* ou *personalizado*, com botão para voltar ao padrão. A herança segue o padrão já usado em `finance_settings`: campo vazio na unidade herda da rede.

| Aba | O que reúne | Origem | Fase |
| --- | --- | --- | --- |
| Conta e tarifas | Vínculo da conta Asaas, situação, walletId, chave (só gravação, com data do último uso), webhook, tarifas | Nova | ASA0 |
| Financeiro | Multa, juros, arredondamento e alertas; a carência aparece só para leitura, fixa em zero | `/financeiro/configuracao` | ASA1 |
| Comercial | Desconto à vista, máximo de parcelas, meios de pagamento aceitos, condições por programa | `/admin/regras-comerciais` | ASA1 |
| Cobrança e comunicação | Régua de lembretes do Asaas: avisos, canais e prazos, com o aviso de que cada canal (SMS, WhatsApp, ligação) é tarifado na conta da unidade | Nova | ASA2 |
| Taxas da franquia | Taxas percentuais e fixas por unidade, carteira de destino, vigências | `/financeiro/taxas-da-rede` | ASA3 |
| Empresarial | Percentuais da RisLife na implantação e na mensalidade, exceções | `/empresarial/configuracoes` | ASA5 |
| Fiscal | Inscrição municipal, código de serviço, alíquota, emissão de NFS-e | Nova | ASA8 |

As telas atuais viram componentes compartilhados: ações, tabelas e regras de acesso ficam onde estão; só a moldura muda. As rotas antigas redirecionam para a aba.

**Recursos da Central**

- **Prontidão da unidade:** uma função do banco devolve o que falta. Itens da ASA0: conta validada, walletId, webhook ativo, tarifas, chave Pix, split habilitado no painel, termo de autorização registrado e antecipação automática desligada (conferida pela API); as fases seguintes acrescentam os delas. O Asaas não informa pela API se o split está habilitado: na ASA0 o item é uma declaração do Admin Master, e a ASA3 o confirma sozinha no primeiro split aceito. O termo é registrado pelo Admin Master com data, nome de quem assinou e observação; o anexo e a assinatura pelo ZapSign ficam preparados para depois.
- **Verificação semanal:** uma rotina verifica cada conta uma vez por semana: valida a chave, atualiza a situação e as tarifas e mantém a chave em uso (o Asaas desativa a chave parada há 3 meses). Se a chave for recusada, a prontidão cai e o Admin Master é avisado. Falha passageira (rede, Asaas fora do ar) não derruba nada: a conta é tentada de novo no dia seguinte.
- **Termo antes da chave do Gerente:** o Gerente só grava a chave da própria unidade depois de o termo estar registrado e de a permissão ser liberada; até lá, só o Admin Master. O banco confere as duas coisas. "Pronta para cobrar" exige a lista completa e a marcação do Admin Master, que cai sozinha se um item voltar a faltar. O riSZon não emite cobrança de unidade que não esteja pronta.
- **Histórico:** leitura sobre a trilha de auditoria que já existe, filtrada pelas tabelas de cada aba.
- **Copiar de outra unidade:** ao configurar uma unidade nova (ASA7).

### 9.2 Demais telas

| Tela | Onde fica | Para quê |
| --- | --- | --- |
| Aba Financeiro do cliente | Ficha do cliente | Parcelas com status e pagador, situação "em dia" ou "em atraso", **Copiar link**, **Enviar pelo WhatsApp**, cobrança avulsa, recebimento manual, autorização de Pix Automático ou cartão recorrente, reemitir cobrança externa, iniciar distrato |
| Venda direta | Ficha do cliente (modal) | Valor, descrição e meio de pagamento; PIX na tela ou link |
| Faturamento do Empresarial | Empresarial | Implantações e mensalidades do mês por empresa, emissão em lote |
| Cobrança mensal às unidades | Franqueadora | Prévia por unidade e emissão com nota consolidada |
| Painel de cobranças | Unidade | A vencer, vencidas e pagas; cobranças externas a reemitir; débitos recorrentes recusados; distratos |
| Painel de repasses | Franqueadora | Repasse liquidado por unidade e taxa, conferido contra o percentual sobre o valor pago |
| Conciliação | Franqueadora | Divergências entre Asaas e riSZon |

### 9.3 Matriz de permissões

| Ação | Admin Master | Financeiro da Franqueadora | Gerente de Unidade | Recepcionista | Assistente Comercial | Consultor Comercial | Consultor RisLife |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Vincular conta Asaas | Sim | Não | Própria unidade, após o termo registrado | Não | Não | Não | Não |
| Marcar unidade como pronta | Sim | Não | Não | Não | Não | Não | Não |
| Editar taxas da franquia | Sim | Sim | Não | Não | Não | Não | Não |
| Editar multa e juros | Sim | Sim | Não | Não | Não | Não | Não |
| Editar Regras Comerciais | Sim | Não | Não | Não | Não | Não | Não |
| Ver cobranças e enviar link | Rede | Rede | Própria unidade | Própria unidade | Seus clientes | Seus clientes | Não |
| Emitir venda direta e link avulso | Sim | Sim | Própria unidade | Própria unidade | Não | Não | Não |
| Registrar recebimento manual | Sim | Sim | Própria unidade | Própria unidade | Não | Não | Não |
| Renegociar parcelas | Sim | Sim | Própria unidade | Não | Não | Não | Não |
| Iniciar e concluir distrato | Sim | Acompanha, sem concluir | Própria unidade | Não | Não | Não | Não |
| Emitir cobranças do Empresarial | Sim | Sim | Não | Não | Não | Não | Não |
| Emitir cobrança mensal às unidades | Sim | Sim | Não | Não | Não | Não | Não |
| Ver painel de repasses | Rede | Rede | Própria unidade | Não | Não | Não | Não |
| Ver pagamentos das empresas | Rede | Rede | Não | Não | Não | Não | Suas empresas |
| Resolver conciliação | Sim | Sim | Não | Não | Não | Não | Não |

A Recepcionista continua registrando recebimento manual, como hoje (`can_receive_payment`); todo recebimento manual gera conta a pagar de taxa. O distrato continua só com o Gerente de Unidade e o Admin Master, como hoje.

As permissões da Central (`modulo.central` e `acao.central.vincular_conta`) nascem sem papel nenhum: só o Admin Master a enxerga até serem liberadas em Administração › Permissões.

Toda ação de cobrança grava autor, data e motivo na auditoria.

---

## 10. Requisitos técnicos da implementação

| Requisito | Regra |
| --- | --- |
| Ambientes do Asaas | Sandbox em `https://api-sandbox.asaas.com/v3`, chave iniciada por `$aact_hmlg_`; produção em `https://api.asaas.com/v3`, chave `$aact_prod_`. Chave e URL do mesmo ambiente. |
| Autenticação | Cabeçalho `access_token` (não é `Authorization: Bearer`), mais `User-Agent` identificando o riSZon e `Content-Type: application/json`. |
| Cifrão na chave | No `.env.local`, barra invertida antes do cifrão (`\$aact_...`). No painel da Vercel, a chave vai como está. |
| Código | Worktree separado, branch `feat/asaas-integration`. Cada fase aprovada entra no main, escondida atrás de permissão e com a trava de produção desligada. |
| Banco | Banco de treino, migrações só aditivas na faixa 4000+, contas marcadas `environment = 'sandbox'`. A produção só recebe as migrações de uma fase depois de aprovada. |
| Trava de produção | O banco recusa conta `production` enquanto um interruptor, só do Admin Master e ligado na ASA7, estiver desligado (não existe função que o ligue até lá). O cliente HTTP recusa chave `$aact_prod_` e recusa chave e URL de ambientes diferentes; produção só passa com a variável `ASAAS_ALLOW_PRODUCTION=sim`, que não existe em nenhum ambiente até a ASA7. |
| Chave fora da Vercel | `ASAAS_API_KEY` e `ASAAS_BASE_URL` ficam só no `.env.local`, para o roteiro das contas de teste. Em tempo de execução toda chave vem do Vault, pela conta da unidade. Nenhum projeto da Vercel tem a chave do Asaas. |
| Webhook em teste | Terceiro projeto na Vercel, com a branch `feat/asaas-integration` como produção, só as três variáveis do Supabase de treino e `NEXT_PUBLIC_AMBIENTE=treino`, e região São Paulo. Sem `CRON_SECRET` (para as rotinas não rodarem em dobro no treino), sem ZapSign e sem chave do Asaas. O domínio de produção de um projeto fica fora da proteção de deployment, então o Asaas alcança o webhook sem token na URL. |
| Verificação semanal | Rotina diária na Vercel (`/api/cron/gateway-accounts`) que verifica cada conta quando a última verificação tem 7 dias ou mais, ou falhou. |
| Limites da API | 25.000 requisições por conta a cada 12 horas e 50 consultas simultâneas. Erro 429 com espera progressiva pelo `RateLimit-Reset`. Sem consultas repetidas: o estado vem por webhook. |
| Sem cobrança duplicada | Timeout é resultado desconhecido: consultar pelo `externalReference` antes de repetir. O gatilho do ZapSign também é idempotente. |
| Sem cliente duplicado | Buscar por CPF/CNPJ antes de criar o cliente no Asaas. |
| Meio de pagamento na emissão | Toda cobrança sai com o meio definido. A opção em que o pagador escolhe o meio fica desligada. |
| Antecipação | Antecipar um recebível reduz o repasse, porque o percentual passa a incidir sobre o líquido depois da antecipação (confirmado pelo Asaas em 11/11/2026). A antecipação automática fica desligada nas contas das unidades. |
| Lista de IPs autorizados | O Asaas recomenda restringir a chave por IP. Sem IP fixo de saída na Vercel, ativar a lista derruba a integração: **não ativar**. IP fixo custa US$ 100/mês por projeto e é compartilhado entre clientes; decisão de custo na ASA7 (seção 13.2, item 2). |
| Vault | O Supabase Vault nunca foi usado no riSZon. Conferir a extensão nos dois projetos antes da ASA0. A função que lê a chave responde só à chave de serviço. |
| Dados de cartão | Nunca passam pelo banco nem pelos logs do riSZon; só o token do Asaas é guardado. |
| Contas de teste | No sandbox, a conta raiz representa a franqueadora. Só no sandbox, um script cria as contas de teste de Londrina, Cambé e RisLife como subcontas da conta raiz, porque o sandbox não tem as contas reais, e as registra como contas vinculadas. Na produção, Londrina e Cambé são contas vinculadas (D2), não subcontas. Recusa rodar fora do sandbox e do banco de treino. |
| Enviar pelo WhatsApp | Enquanto o WhatsApp da Risarte não estiver integrado, o botão abre o WhatsApp com a mensagem e o link prontos. |

---

## 11. Passo a passo da integração

### Parte A — responsabilidade do Jeferson

- [x] Conta raiz da Risarte Administração no Asaas.
- [x] Contas Asaas de Londrina e Cambé.
- [x] Conta sandbox criada.
- [x] Especificação salva em `docs/integracao-asaas.md`.
- [x] `ASAAS_API_KEY` e `ASAAS_BASE_URL` no `.env.local` — e só lá: nenhum projeto da Vercel recebe a chave do Asaas.
- [x] Vault conferido nos dois bancos (`supabase_vault` 0.3.1 no treino e na produção).
- [x] Sandbox: "BaaS para subcontas" e "Autoaprovação de subcontas" ligadas (Menu do usuário › Minha conta › Configurações › Sandbox). A opção do período de avaliação não aparece nessa tela.
- [x] Terceiro projeto na Vercel (`risarte-asaas`), com a branch `feat/asaas-integration` como produção, para o webhook do sandbox — no ar em 10/11/2026; webhook real recebido.
- [x] **Equipe Sucesso de Integrações do Asaas — respostas técnicas por escrito (11/11/2026).** Registro completo na seção 13.
- [ ] **Gerente de contas do Asaas — ainda em aberto:**
  - Uso da chave de API da unidade pela franqueadora entre CNPJs distintos (contratual e regulatório).
  - **Para o futuro:** abrir as contas das novas unidades como subcontas da franqueadora, mesmo com CNPJ e titular diferentes. Hoje todas as unidades são contas vinculadas (D2); a criação de subconta está construída, mas desligada.
  - O split é revertido em caso de chargeback?
  - Tabelas de tarifas de cada conta e negociação pelo volume da rede.
  - Elegibilidade de Londrina e Cambé ao Pix Automático.
  - Parecer sobre o repasse de 100% da implantação do Empresarial à RisLife.
- [ ] **Equipe de integrações — ainda em aberto (ASA4B):** o token do cartão volta quando o paciente digita o cartão na fatura do Asaas? Qual IP informar na cobrança automática com token?
- [ ] **Em cada conta Asaas (raiz, Londrina, Cambé):** habilitar o split no painel (Integrações › Segurança, com 2FA — o Jeferson vai habilitar nas três), cadastrar uma chave Pix e manter a antecipação automática desligada. **Não** ativar a lista de IPs autorizados (seção 13.2, item 2).
- [ ] **Autorização dos franqueados:** termo ou aditivo em que cada unidade autoriza a franqueadora a operar a conta Asaas dela pelo riSZon e a receber os repasses por split.
- [ ] **Contador:** configuração da NFS-e em cada conta e tratamento fiscal do Empresarial, em que a Risarte emite a cobrança e repassa 100% ou 50% à RisLife.
- [ ] **Termo de privacidade:** incluir o Asaas como operador de dados de pagamento.
- [ ] **RisLife:** walletId da conta Asaas.
- [ ] **Homologação** com o financeiro (ASA7) e **teste real com valores mínimos** do split.
- [ ] **Produção:** chaves de produção cadastradas pela Central.
- [ ] **Régua do Asaas:** avisos e canais para pacientes e empresas.
- [ ] **Piloto:** uma unidade por 30 dias; depois a segunda.

### Parte B — fases de desenvolvimento

| Fase | Entrega | Critério de aceite (em sandbox) |
| --- | --- | --- |
| ASA0 — Fundação | Casca da Central (níveis, herança, histórico, prontidão) e aba Conta e tarifas; `gateway_accounts`, Vault, logs, cliente HTTP, vinculação de conta, tarifas pela consulta do Asaas, travas de ambiente; rota mínima de webhook e `gateway_webhook_events`; verificação semanal das contas; roteiro das contas de teste (migrações 4000 a 4002) | Vincular uma conta sandbox e ver walletId, tarifas e webhook ativos; um evento de teste chega; a chave não aparece em tela, log nem repositório; o Gerente só alcança a própria unidade, e só depois do termo; conta de produção é recusada; com o menu escondido e sem as migrações, a produção abre como hoje |
| ASA1 — Cobrança avulsa e link | Em duas entregas (seção 14). **Entrega 1:** abas Financeiro e Comercial (carência fixa em zero) e responsável financeiro com IDs estáveis. **Entrega 2:** `gateway_customers`, `charges`, cobrança de parcela existente (boleto, PIX ou cartão à vista pela fatura do Asaas), Copiar link e Enviar pelo WhatsApp, cancelar, cobrança externa, recebimento no balcão com cobrança ativa | Link gerado pelo riSZon pago no sandbox, no CPF do responsável quando houver; menus antigos abrem as abas novas; nenhuma cobrança duplicada |
| ASA2 — Webhooks e baixa | Rota por conta, idempotência, baixa pela função existente, fechamento da venda (D21), sinalização "em dia" ou "em atraso", aba Cobrança e comunicação; Painel de cobranças com a visão "A receber do Asaas" (16.8.1) | Pagamento simulado dá baixa, fecha a venda e atualiza a sinalização sem ação humana |
| ASA3 — Split | Aba Taxas da franquia sobre `network_fees`; `split_recipients`, `charge_splits`; marca de retido na origem; teto de segurança; painel de repasses, mostrando por unidade quanto foi recebido com split e quanto por fora (dinheiro, maquininha, cobrança externa), e as dispensas do período (quitação por valor menor) com valor, autor e motivo. Antes de implementar: os cálculos da compensação da tarifa nos três casos e a diferença máxima por meio de pagamento, para aprovação (seção 13.2, item 1); "Repasses a receber" no Painel de repasses (16.8.2) | No prazo, o repasse liquidado é exatamente o percentual sobre o valor pago, nos três meios; formato da entrada confirmado; nenhuma conta a pagar em dobro |
| ASA4 — Gatilhos de contrato | Emissão na assinatura; renegociação assinada no ZapSign; cartão parcelado; venda direta; mensalidades do PPR+ e da Ortodontia; reemissão de cobrança externa; distrato com checklist | Contrato de teste gera N cobranças corretas; distrato só cancela ao efetivar; `npm run test:indica` verde |
| ASA4B — Recorrência | Pix Automático (jornada sem pagamento inicial, com split desde a primeira parcela) e cartão de crédito recorrente: autorização, token, cobrança mensal vinculada, falha e cancelamento. O cartão recorrente vai pela assinatura do Asaas, com o token lido na consulta da cobrança depois que o paciente paga a fatura e o IP do paciente guardado na contratação: o cartão nunca passa pelo riSZon (resposta do Asaas, 19.37). **Falta só a tokenização habilitada nas contas, com o comercial do Asaas** | Autorização ativa gera débito no ciclo seguinte com split; recusa volta para o link |
| ASA5 — Empresarial | Aba Empresarial sobre `split_rules`; implantação e mensalidade com split para a RisLife; emissão em lote; aposentar o cliente e a Edge Function antigos | Implantação e mensalidade de teste pagas com o repasse correto, sobre o valor pago |
| ASA6 — Cobrança mensal e conciliação | Cobrança mensal a partir das contas a pagar de taxa e das taxas fixas; rotina de conciliação e painel | Fechamento de um mês de teste gera a cobrança certa por unidade, sem duplicar o razão |
| ASA7 — Homologação e produção | Interruptor de produção, roteiro com o financeiro, monitor da fila, Copiar de outra unidade, teste real do split | Piloto de 30 dias sem divergência aberta; Central de cada unidade pronta |
| ASA8 — NFS-e | Aba Fiscal, nota pedida pelo riSZon (`POST /v3/invoices`) a cada recebimento — no momento validado pelo contador (seção 13.2, item 4) —, nota mensal consolidada, webhooks de nota | Nota autorizada em sandbox para cada tipo |

Dependências: ASA2 depende de ASA1; ASA3 de ASA2; ASA4, ASA4B, ASA5 e ASA6 dependem de ASA3. A ASA5 pode andar em paralelo à ASA4.

**ASA5 — acréscimo do Jeferson (15/11/2026):** todo mês, a empresa recebe, junto com o boleto da mensalidade, a **lista de titulares e dependentes** daquele mês. Fica registrado para a ASA5, sem construir agora (19.32.8).

Método: plano aprovado antes do código, uma fase por vez, testes de cada fluxo, commit ao fim de cada sessão e `ESTADO_DO_PROJETO.md` atualizado.

---

## 12. Pontos pendentes de validação

- [x] **Formato da entrada de split** — uma entrada com `percentualValue` e `fixedValue` juntos, confirmado pelo Asaas (11/11/2026). Na ASA3, só a confirmação em sandbox.
- [x] **Base do percentual com desconto, multa e juros** — confirmado pelo Asaas (11/11/2026). Falta só o teste real com valores mínimos antes do piloto.
- [x] **Tarifa do boleto pago pelo QR Code Pix** — tarifado como PIX; pelo código de barras, como boleto (Asaas, 11/11/2026).
- [ ] **Compensação da tarifa nos três casos (ASA3):** cálculos e diferença máxima por meio de pagamento, apresentados ao Jeferson antes de implementar (seção 13).
- [ ] **Uso da chave entre CNPJs distintos e, para o futuro, subcontas de CNPJ e titular diferentes (gerente de contas).** Hoje todas as unidades são contas vinculadas (D2).
- [ ] **Split em chargeback (gerente de contas).** Estorno total reverte o split (Asaas, 11/11/2026).
- [ ] **Pix Automático (ASA4B):** a jornada sem pagamento inicial e o split com valor variável estão confirmados; faltam a elegibilidade de Londrina e Cambé (gerente de contas), a tarifa e o teste em sandbox.
- [ ] **Cartão recorrente (ASA4B):** a tokenização é nativa; em aberto, o token pela fatura do Asaas (sem o cartão passar pelo riSZon) e o IP da cobrança automática.
- [ ] **Lista de IPs autorizados na chave de API:** avaliada em 11/11/2026 (seção 13); decisão de custo do Jeferson, não antes da ASA7.
- [ ] **Momento da nota do paciente (ASA8):** proposta na seção 13, a validar com o contador.
- [x] **Webhook no terceiro projeto da Vercel (primeiro passo da ASA0)** — o Asaas alcança o endereço de produção do projeto sem token na URL (10/11/2026).
- [ ] **NFS-e (ASA8):** o riSZon chama `POST /v3/invoices` ao receber o pagamento (a emissão automática nativa é só para assinaturas — Asaas, 11/11/2026); faltam as regras de cada prefeitura e a configuração fiscal com o contador.

---

## 13. Resposta escrita do Asaas (11/11/2026) e o que ela muda

A equipe Sucesso de Integrações do Asaas respondeu por escrito às dúvidas técnicas. Nada disso muda a ASA0.

### 13.1 Confirmado pelo Asaas

| Tema | Resposta do Asaas | O que muda no riSZon |
| --- | --- | --- |
| Base do split percentual | Incide sobre o `netValue` do valor efetivamente pago: com desconto, sobre o pago com desconto; com multa e juros, sobre o pago com encargos. Vale para boleto, PIX e cartão; no cartão parcelado, sobre o líquido de cada parcela. A antecipação reduz a base. | Passo 2 da prova do split cumprido (seção 4). O teste real com valores mínimos continua antes do piloto, como conferência final. A antecipação automática continua desligada e é item de prontidão. |
| Formato da entrada | Uma entrada aceita `percentualValue` e `fixedValue` juntos para a mesma carteira: transferido = `fixedValue + netValue × percentualValue / 100`. | Uma entrada por carteira nesse formato (seção 4). O teste de formato em sandbox vira só confirmação. |
| Estorno | Estorno total reverte o split de todas as carteiras automaticamente. | Mantida a regra da D13: o valor revertido vira conta a pagar da unidade. Chargeback segue com o gerente de contas. |
| Tarifas da conta | `GET /v3/myAccount/fees` traz boleto, PIX, transferências e as faixas do cartão parcelado. | É a fonte que a ASA0 já usa (`acquirer_rates`, com vigência). |
| Boleto pago pelo QR Code PIX | Tarifado como PIX; pelo código de barras, como boleto. | Entra no desenho da compensação da ASA3 (13.2, item 1). |
| Pix Automático | Há jornada de autorização sem pagamento inicial. Com a autorização prevendo valor variável ou teto, cada cobrança do modo `MANUAL` pode ter valor diferente e split. | A ASA4B usa essa jornada; a primeira parcela também sai com split (seção 5). |
| Tokenização de cartão | Nativa, sem liberação. O `creditCardToken` volta ao criar ou pagar cobrança com o objeto `creditCard`, e pode ser usado todo mês em `POST /v3/payments` com split. | Ver 13.2, item 3: o jeito de obter o token conflita com a regra do riSZon. |
| Habilitar o split | Precisa ser habilitado no painel de cada conta emissora, com 2FA. | O Jeferson vai habilitar na raiz, em Londrina e em Cambé. Continua como declaração do Admin Master na Central até a ASA3 confirmar sozinha. |
| NFS-e de cobrança avulsa | O riSZon chama `POST /v3/invoices` ao receber o pagamento. A emissão automática nativa é só para assinaturas. | Confirma o desenho da ASA8 (13.2, item 4). |
| Chave sem uso | A chave só é desativada sem uso por 3 meses; uso contínuo, inclusive a verificação semanal, a mantém ativa. | Confirma a verificação semanal da ASA0. |

### 13.2 Para tratar nas fases

1. **ASA3 — compensação da tarifa.** Desenhar a compensação para três casos:
   - tarifa **fixa** (boleto, PIX fixo);
   - tarifa **percentual** (cartão; PIX percentual com mínimo e máximo);
   - **boleto que pode ser pago pelo QR Code PIX**, com tarifa diferente.

   **Regra:** o repasse nunca pode passar do percentual sobre o valor pago. Quando não der para fechar exato, a diferença máxima deve ser de centavos e a favor da unidade. **Mostrar os cálculos e a diferença máxima por meio de pagamento ao Jeferson antes de implementar.**

2. **Lista de IPs autorizados na chave de API.** O Asaas recomenda restringir a chave por IP. **Avaliação (11/11/2026, documentação da Vercel):**
   - **O que existe:** a Vercel tem IP fixo de saída ("Static IPs") nos planos Pro e Enterprise. Custa **US$ 100 por mês por projeto**, mais a transferência de dados cobrada por região.
   - **Os IPs não são exclusivos.** Saem de um conjunto compartilhado por um pequeno grupo de clientes da mesma região, então a lista não identifica o riSZon sozinha: a chave continua sendo a proteção principal.
   - **Alcance:** vale para todos os ambientes do projeto (produção e prévias), com até 3 regiões. Rotinas e funções passam por ele; a montagem só se ligada à parte. Não foi confirmado se São Paulo (gru1) está entre as regiões oferecidas.
   - **Sem IP fixo**, a Vercel não publica faixa de endereços. Ativar a lista no painel do Asaas derrubaria a integração.
   - **Recomendação:** não ativar a lista agora. Reavaliar na ASA7, antes das chaves de produção. Se o Jeferson decidir pelo custo, ligar o IP fixo **só no projeto de produção**, conferir que as chamadas saem pelos IPs novos e só então cadastrar a lista em cada conta de produção. As contas de sandbox ficam sem lista.

3. **ASA4B — cartão recorrente.** Obter o token enviando o objeto `creditCard` faria os dados do cartão passarem pelo servidor do riSZon, o que viola a regra. Em aberto, aguardando o Asaas: o token volta quando o paciente digita o cartão na fatura do Asaas? Qual IP usar na cobrança automática? Até a resposta, o cartão recorrente não é implementado.

4. **ASA8 — momento da nota do paciente.** No cartão, o `PAYMENT_RECEIVED` chega cerca de 32 dias depois da confirmação. **Proposta, a validar com o contador:** a nota do paciente sai no **primeiro** dos dois eventos (`PAYMENT_CONFIRMED` ou `PAYMENT_RECEIVED`).
   - **Na prática:** no cartão, sai na confirmação; no boleto e no PIX, os dois chegam juntos ou só chega o `RECEIVED`, e a nota sai nele. Assim o paciente não espera um mês pela nota de algo que já pagou, e a regra é uma só para todos os meios.
   - **Se houver estorno ou chargeback depois**, o riSZon pede o cancelamento da nota no Asaas e avisa o financeiro.
   - **A alternativa** — emitir só no `PAYMENT_RECEIVED` — atrasa a nota do cartão em cerca de 32 dias, mas evita cancelar nota em contestação.
   - **Para o contador decidir:** qual dos dois momentos a prefeitura e o regime de cada unidade aceitam.

### 13.3 Ainda com o gerente de contas do Asaas

- Uso da chave de API entre CNPJs distintos (contratual e regulatório).
- Para o futuro: subcontas para as novas unidades, com CNPJ e titular diferentes (hoje todas são contas vinculadas, D2).
- Split em chargeback.
- Tabelas de tarifas e negociação.
- Elegibilidade de Londrina e Cambé ao Pix Automático.
- Parecer sobre o repasse de 100% à RisLife.

A **D2** (todas as unidades como contas vinculadas) continua valendo.

---

## 14. Decisões da ASA1 (11/11/2026)

O plano da ASA1 foi aprovado em **duas entregas**, cada uma entrando no `main` separada: primeiro as abas Financeiro e Comercial e o responsável financeiro; depois a cobrança.

### 14.1 O que se cobra e como

- **Só parcela que já existe** (tratamento, venda direta, renegociação). Cobrança de valor livre fica para a ASA4.
- **Meio de pagamento:** quem emite escolhe entre boleto, PIX e cartão à vista, partindo do meio gravado na parcela. Parcela de cartão parcelado, cartão recorrente ou depósito não emite na ASA1.
- **Cartão só pela fatura do Asaas.** No cartão à vista, o pagador digita o cartão na fatura do Asaas, aberta pelo link. O riSZon não tem campo de cartão nem recebe dados de cartão em nenhuma rota.
- **Sem split até a ASA3.** O recebimento dessas cobranças (baixa na ASA2) gera a conta a pagar de taxa de hoje, para nenhum repasse se perder.
- **Pagador no Asaas:** criado com os avisos desligados e só com nome e CPF, até a ASA2 ligar a régua.
- **Uma cobrança ativa por parcela.** A mesma parcela pode ter várias cobranças ao longo do tempo (por exemplo, o saldo de um pagamento parcial), mas só uma ativa por vez. Não existe `charge_id` em `payment_installments`: a cobrança ativa sai da tabela de cobranças.
- **Modelo pronto para as próximas fases.** `charges` e `gateway_customers` nascem aceitando os meios Pix Automático e cartão recorrente (ASA4B), a empresa como pagadora (ASA5) e as origens PPR+, Ortodontia, Empresarial e cobrança mensal à unidade. Na ASA1 só parcela é emitida; o resto é recusado por regra.

### 14.2 Carência fixa em zero

- Na produção a carência já é zero na rede e nas unidades, e passa a ser **fixa em zero**: o Asaas não aplica carência, e multa e juros contam do dia seguinte ao vencimento.
- Na aba Financeiro, o campo fica só leitura, com o valor e a explicação: "o Asaas não aplica carência; multa e juros contam do dia seguinte ao vencimento".
- O banco recusa carência diferente de zero em `finance_settings`, na rede e na unidade.
- Proteção para dados antigos: parcela com carência maior que zero não é emitida pelo Asaas, com o motivo na tela.

### 14.3 Parcela vencida

- **Conferido no sandbox (11/11/2026):** o Asaas **recusa** vencimento no passado, nos três meios ("Não é permitido data de vencimento inferior a hoje"), e **aceita** vencimento hoje.
- ✅ **Regra aprovada pelo Jeferson (11/11/2026):**
  - quem emite escolhe a nova data, **de hoje até 7 dias corridos à frente**;
  - o valor sai atualizado com a multa e os juros que o riSZon já calcula **até a nova data**, não até o dia da emissão;
  - o desconto de pontualidade não vale (o benefício já foi perdido);
  - a cobrança reemitida vai **sem multa nova**, com os **juros mensais normais** a partir da nova data;
  - se a nova data também passar, a diferença de centavos que o Asaas cobrar a mais é registrada **como juros** na baixa (ASA2);
  - **acima do limite de dias a emissão é recusada**, com a indicação de que o caminho é a **renegociação**;
  - o limite é **configuração da rede** na aba Financeiro da Central, com **padrão 7**.

### 14.4 Pagamento no balcão com cobrança ativa

Quando o paciente paga em dinheiro ou maquininha uma parcela com cobrança emitida, a tela oferece uma ação única: cancelar a cobrança no Asaas e, com o cancelamento confirmado, abrir o recebimento manual. Se a cobrança já estiver paga no Asaas, a ação é recusada. Esse recebimento manual gera a conta a pagar de taxa da unidade, como hoje.

### 14.5 Recebimento manual — a regra pedida e a de hoje

**A regra pedida pelo Jeferson (11/11/2026):**

- a tela já traz o valor devido na data (parcela, menos o benefício de pontualidade se no prazo, mais multa e juros se em atraso), igual ao que o Asaas cobraria;
- a Recepcionista pode receber o valor devido ou um valor menor, como pagamento parcial; não pode dar desconto nem dispensar multa e juros;
- o Gerente de Unidade e o Admin Master podem quitar por valor diferente do devido, com motivo obrigatório e registro na auditoria;
- pagamento parcial é aceito: o valor pago é baixado e o saldo continua em aberto na parcela, podendo ganhar nova cobrança pelo Asaas;
- a conta a pagar de taxa é calculada sobre o valor efetivamente recebido.

**Como é hoje** (`register_payment_receipt`, 0188; `installment_balance`; `apply_receipt_split`, 0370), conferido no código em 11/11/2026:

| Ponto | Hoje | Diferença para a regra pedida |
| --- | --- | --- |
| Valor sugerido | A tela já abre com o saldo atualizado: parcela + benefício perdido + multa + juros na data (`updatedBalanceCents`). | Igual. |
| Quem recebe | Admin Master, Financeiro da Franqueadora, Gerente e Recepcionista da unidade (`can_receive_payment`). | Igual para receber. O Financeiro da Franqueadora também recebe hoje e não é citado na regra pedida — mantido como está. |
| Valor menor | Aceito como **pagamento parcial**: abate principal → benefício perdido → multa → juros; a parcela fica "parcial" e o saldo continua aberto. Multa e juros continuam sobre o valor cheio. | Igual. |
| Valor maior que o devido | Recusado (`AMOUNT_OVER_BALANCE`). | Igual. |
| Desconto ou dispensa na baixa | **Não existe**: "só quita quem paga tudo". Desconto hoje só por **renegociação** (Gerente, Financeiro com autorização do Gerente, Admin). | **Diferença:** a regra pedida cria a **quitação por valor menor**, só para o Gerente da unidade e o Admin Master, com motivo obrigatório e auditoria. |
| Conta a pagar de taxa | Sobre o valor recebido inteiro, inclusive multa e juros (`_apply_fee_split` com o valor da baixa). | Igual. |

**✅ Quitação por valor menor — aprovada pelo Jeferson (11/11/2026):**

- só o **Gerente da unidade** e o **Admin Master**, com **motivo obrigatório**;
- é um recebimento normal do valor pago, mais uma **dispensa** registrada com o motivo, que fecha o saldo;
- a dispensa abate primeiro os juros, depois a multa, depois o benefício perdido e por último o principal;
- só a parte de principal dispensada entra no razão como **Descontos concedidos (1.9.02)**. Multa, juros e benefício perdido nunca chegaram a ser lançados como receita, então dispensá-los não gera lançamento;
- a conta a pagar de taxa é calculada sobre o valor efetivamente recebido;
- **acréscimo:** toda dispensa fica visível para a franqueadora. Na ASA1, a dispensa é gravada com valor por natureza, autor, data e motivo, num registro que o painel consegue ler depois; na **ASA3**, o painel de repasses lista, por unidade, as dispensas do período com valor, autor e motivo.

**A diferença entre parcial e quitação por valor menor:** a Recepcionista recebe o valor devido ou um valor menor como **pagamento parcial** — o saldo continua em aberto, e ela não dá desconto nem dispensa multa e juros. A **quitação por valor menor** fecha o saldo e exige o Gerente da unidade ou o Admin Master.

### 14.6 Decididos em 11/11/2026

A regra da parcela vencida (14.3) e a quitação por valor menor (14.5) foram aprovadas, com os dois acréscimos: o limite de dias da reemissão (padrão 7, na aba Financeiro) e a dispensa visível para a franqueadora (painel de repasses da ASA3).

### 14.7 Permissões

- As três permissões novas da cobrança (ver, emitir, cancelar) nascem só com o Admin Master.
- Na liberação futura, conforme a matriz 9.3:
  - **Financeiro da Franqueadora:** ver, emitir e cancelar na rede toda;
  - **Gerente de Unidade:** ver, emitir e cancelar na própria unidade;
  - **Recepcionista:** ver e emitir na própria unidade;
  - **Assistente Comercial e Consultor Comercial:** ver e enviar o link dos clientes deles.

## 15. Registrado para a ASA4 (11/11/2026)

Pedido do Jeferson ao aprovar a entrega 2 da ASA1. Vale quando a ASA4 for planejada.

### 15.1 O Consultor Comercial não gera nem cancela cobrança

A geração é **automática na assinatura do contrato no ZapSign**. O consultor não tem botão de gerar nem de cancelar cobrança.

### 15.2 O cockpit do Consultor Comercial

Mostra as cobranças das vendas dele, com a situação de cada uma e os botões **Copiar link**, **Enviar pelo WhatsApp**, **Copiar Pix** e a **linha digitável**. Mostra também quando o pagamento da primeira cobrança foi confirmado e a venda fechou (D21).

### 15.3 O fluxo depois da assinatura, por meio de pagamento

- **Boleto:** a primeira cobrança é enviada automaticamente ao pagador; as seguintes são lembradas antes do vencimento, pela régua.
- **Pix:** o cockpit mostra o QR Code da primeira cobrança para pagamento na hora, e o mesmo Pix vai por link; as seguintes vão por link antes do vencimento. No Pix Automático (ASA4B), o pagador autoriza uma vez.
- **Cartão:** o pagador recebe o link da fatura do Asaas e digita o cartão lá. No parcelado, um único pagamento cobre o tratamento; no recorrente (ASA4B), a cobrança é mensal e automática.
- **Contrato com muitas parcelas:** o pagador não recebe todas de uma vez. Recebe só a primeira na assinatura e cada uma das seguintes perto do vencimento.
- **O envio automático usa a régua do Asaas**, ligada na ASA2. A aba Cobrança e comunicação da Central mostra o custo de cada canal.

## 16. Decisões da ASA2 (11/11/2026)

Plano aprovado pelo Jeferson em 11/11/2026, em **duas entregas**. **Entrega 1:** o aviso do Asaas vira baixa (processamento, baixa automática, fechamento da venda pela D21, estorno, duplicidade, avisos, reprocessar). **Entrega 2:** sinalização "em atraso" e a aba Cobrança e comunicação (régua). Migração da entrega 1: **4005**.

### 16.1 O que a documentação do Asaas mostrou

- **Pix não tem "confirmado":** chega só `PAYMENT_RECEIVED`. Boleto: `PAYMENT_CONFIRMED` e depois `PAYMENT_RECEIVED`. Cartão: confirmado no dia, recebido cerca de 32 dias depois.
- **Valor pago com multa e juros:** o Asaas devolve o valor original num campo à parte (`originalValue`); qual campo traz o total pago é provado no sandbox, com uma cobrança vencendo hoje e paga no dia seguinte (a prova leva dois dias).
- **Régua por pagador:** cada pagador no Asaas tem a própria configuração de avisos (eventos, antecedência, canais), editável pela API; não dá para criar nem apagar avisos, só ligar, desligar e trocar canal.
- **Custo de cada canal** vem de `GET /v3/myAccount/fees` (`notification`): no sandbox, SMS R$ 0,50, WhatsApp R$ 0,55, ligação R$ 0,55, Correios R$ 2,91 e mensageria R$ 0,99.

### 16.2 O que cada aviso faz

| Aviso do Asaas | Efeito no riSZon |
| --- | --- |
| Confirmado (boleto, cartão) | Fecha a venda se aberta (D21), dá a baixa; cobrança **Paga** |
| Recebido sem confirmado antes (Pix) | O mesmo e já **Liquidada** |
| Recebido depois de confirmado | **Liquidada**; a data em que o dinheiro cai é a real |
| Vencido | **Vencida**; entra no **resumo diário** da unidade (sem aviso individual) |
| Apagada no painel do Asaas | **Cancelada** com a origem registrada; a parcela destrava; aviso ao Gerente e ao Admin |
| Restaurada | Volta a valer se a parcela não tiver outra cobrança ativa; senão, só aviso |
| Alterada no painel do Asaas | Registra e avisa; se o pagamento vier com valor diferente do emitido, a baixa segue a regra do valor a maior ou a menor (16.3) |
| Estorno total | Estorna a baixa; a parcela volta a ficar em aberto; cobrança **Estornada**; **a taxa da rede continua devida** (16.5); aviso ao Financeiro da Franqueadora e ao Admin |
| Estorno parcial; contestação no cartão | Só avisa; o Financeiro trata à mão (**D**) |
| Chave ou conta com problema | Aviso ao Admin |

- O mesmo aviso nunca é processado duas vezes; a situação só avança (exceto estorno). Aviso de cobrança que não nasceu no riSZon é guardado e ignorado.
- **O webhook responde 200 depois de gravar o aviso**, mesmo que o processamento falhe ou demore. Erro de processamento nunca vira outra resposta, para a fila do Asaas não pausar.
- **Reprocessar o aviso com erro:** na rotina diária, quando chega o próximo aviso da mesma cobrança, e pelo botão **Reprocessar** na lista de avisos com erro (Central, aba Conta e tarifas, Admin).
- A rotina diária confere se o Asaas pausou a fila de avisos e avisa o Admin.

### 16.3 Valor pago diferente do esperado (A)

- **Na emissão:** a multa vai **em reais**, já calculada pelo riSZon sobre o valor cheio, e os juros vão **ajustados na mesma proporção** (juros da parcela × valor cheio ÷ valor da cobrança). Assim a diferença entre o Asaas e o riSZon fica em centavos.
- **A maior:** o que o Asaas cobrar a mais entra como **juros** na baixa (já aprovado na 14.3).
- **A menor até o limite (padrão R$ 0,10):** a parcela fecha sozinha, com a diferença registrada como **"arredondamento (automático)"** — não é dispensa. O limite é configuração da rede na aba Financeiro.
- **A menor acima do limite:** o saldo fica em aberto na parcela, com aviso ao Gerente.

### 16.4 A baixa automática

- **Ordem da D21 numa operação só:** confirma o pagamento na venda → a venda fecha (com a receita, o card comercial, o Indica e os avisos de sempre) → dá a baixa. O fechamento fica registrado com origem **Asaas**. Vale para venda comercial, venda direta e renegociação.
- A baixa segue a regra de sempre (principal → benefício perdido → multa → juros; taxa da rede sobre o valor pago). Quem deu a baixa: **"Asaas (automático)"**.
- **Conta "Asaas" (B):** cada unidade pronta ganha uma conta bancária "Asaas"; toda baixa automática entra nela, e a transferência ao banco aparece na Conciliação.
- **Taxa do Asaas (C):** a taxa e a data em que o dinheiro cai vêm do próprio aviso (valor menos valor líquido; data de crédito), não da tabela de tarifas.
- **Funções internas:** as versões de fechar venda, dar baixa, aplicar a taxa e estornar usadas pelo aviso respondem **só à chave de serviço**, fechadas para usuário logado e anônimo (provado no ensaio). As telas de hoje não mudam.

### 16.5 Estorno e a D13

- No estorno total, a baixa é estornada e a parcela volta a ficar em aberto, mas a **taxa da rede permanece devida** pela unidade (D13: repasse não volta em estorno).
- O **Financeiro da Franqueadora** e o **Admin Master** podem **dispensar essa taxa à mão**, com motivo obrigatório e registro na auditoria (ex.: pagamento em duplicidade devolvido).

### 16.6 Pagamento em duplicidade

- Pagamento de cobrança **já cancelada pelo riSZon** ou de parcela **já baixada** (ex.: boleto pago no banco e, antes da compensação, recebimento no balcão) **não gera baixa em dobro**.
- O riSZon registra **"pagamento em duplicidade"** com o valor, e avisa o Gerente da unidade e o Financeiro da Franqueadora, que decidem entre **devolver** ou **abater em outra parcela**.

### 16.7 Avisos (ajuste 3)

- Parcela vencida: **resumo diário por unidade** e o Painel de cobranças, sem aviso por parcela.
- Aviso individual só para o que exige ação: estorno, contestação, duplicidade, diferença a menor acima do limite, cobrança apagada ou alterada no painel do Asaas.

### 16.8 Entrega 2 — sinalização e régua

- **Selo "Em atraso" (E):** só para quem lida com pagamento — Recepcionista, Gerente de Unidade, Consultor e Assistente Comercial, Financeiro da Franqueadora e Admin Master. Dentistas e auxiliares não veem selo nem valores. Sem selo "Em dia". Aparece no cabeçalho da ficha, na agenda (card e janela do agendamento) e no cockpit da avaliação. Nenhum atendimento é bloqueado (D11).
- **Tolerância do selo:** a parcela só conta como "em atraso" para o selo depois de **3 dias úteis** do vencimento (compensação do boleto). Multa e juros não mudam. O prazo é configuração da rede.
- **Régua (F):** a aba Cobrança e comunicação nasce com **tudo desligado**. Uma unidade só liga algum aviso depois de o **Admin Master declarar na Central** que o termo de privacidade foi atualizado com o Asaas como operador. Ao ligar, o riSZon passa a mandar e-mail e celular dos pagadores daquela unidade ao Asaas e aplica a configuração em cada pagador. A aba mostra o custo de cada canal e uma **estimativa mensal** pelo número de cobranças da unidade.

### 16.8.1 Entrega 2 — Painel de cobranças e "A receber do Asaas" (pedido do Jeferson, 11/11/2026)

**Visão "A receber do Asaas"** — os valores **pagos** que o Asaas ainda **não liquidou** (cobrança Paga, ainda não Liquidada):

- total a receber e a **agenda por data prevista de liquidação**: hoje, próximos 7, 30 e 60 dias, e dia a dia;
- quebra por meio de pagamento: boleto, Pix, cartão à vista, cartão parcelado e, depois, recorrente e Pix Automático;
- no cartão parcelado, **cada parcela do cartão** com a sua data prevista;
- **valor bruto, taxa do Asaas e valor líquido**;
- por unidade para o **Gerente**; a rede toda, com filtro por unidade, para o **Admin Master** e o **Financeiro da Franqueadora**;
- quando chega o aviso de "recebido", o valor **sai** desta visão e **entra na conta "Asaas"** da unidade.

**Lista de cobranças** — todas as cobranças **emitidas pelo riSZon**, com filtro por situação, meio de pagamento, período e unidade. A tela diz com clareza que **cobranças criadas direto no painel do Asaas não aparecem**.

**De onde vêm os dados (conferido na documentação do Asaas em 11/11/2026):**

- **Data prevista de liquidação:** cada cobrança traz `estimatedCreditDate` (prevista) e `creditDate` (efetiva). O riSZon já grava a data no aviso de pagamento (`charges.credit_date`) e a corrige no aviso de "recebido". **Provado no sandbox** no Pix, no boleto e no cartão à vista (cartão de 11/11 com crédito previsto para 14/12).
- **Taxa e líquido:** o aviso traz `value` e `netValue`; a taxa é a diferença (já gravada na baixa).
- **Cartão parcelado:** o Asaas cria **uma cobrança por parcela do cartão**, cada uma com identificador e ciclo próprios. A documentação **não diz** se cada parcela traz a própria data prevista nem se o crédito é mês a mês — **a provar no sandbox quando o cartão parcelado for emitido (ASA4)**. Até lá, a visão mostra cartão parcelado vazio.

### 16.8.2 Registrado para a ASA3 — "Repasses a receber"

No Painel de repasses, a mesma lógica para a franqueadora: os **splits de cobranças já pagas que ainda não foram liquidados**, por data prevista, unidade e taxa, e os **já liquidados no período**.

**De onde vêm os dados (conferido na documentação do Asaas em 11/11/2026):** o split tem situação (`PENDING`, `AWAITING_CREDIT`, `DONE`, `CANCELLED`, `REFUNDED`, `BLOCKED_BY_VALUE_DIVERGENCE`…), valor e `creditDate` **só quando é pago**; o aviso `PAYMENT_SPLIT_DONE` chega por split. **O Asaas não informa data prevista para o split.** Proposta, a confirmar com o Jeferson antes de implementar: usar como data prevista a **data prevista de liquidação da cobrança** de origem (o split é creditado quando a cobrança é liquidada), e conferir a hipótese no sandbox na ASA3.

### 16.9 Provas

- Ensaio no treino em transação desfeita: cada aviso; o repetido; o fora de ordem; a D21 nas três origens; valor a maior, a menor dentro e fora do limite; estorno com a taxa mantida e a dispensa manual dela; duplicidade; as funções internas fechadas para logado e anônimo; `npm run test:indica`.
- Sandbox de ponta a ponta: Pix e boleto pagos pelo sandbox dão baixa e fecham uma venda de teste sozinhos; o pagamento atrasado em dois dias (**✅ 12/11/2026**: boleto de R$ 10,00 com multa de 2% e juros de 1% ao mês, vencido em 11/11 e pago em 12/11 — o Asaas mandou `value` 10,20, `originalValue` 10,00, `interestValue` 0,20; a baixa saiu de R$ 10,20 = 10,00 de principal + 0,20 de multa + 0,00 de juros, porque um dia de 1% ao mês sobre R$ 10 dá menos de meio centavo; `payment.value` é o campo certo e nada mudou no código); o **cartão pago pelo Jeferson** na página da fatura com o cartão de teste do Asaas (**G**).

## 17. Decisões da ASA2, entregas 2 e 3 (12/11/2026)

Plano aprovado pelo Jeferson em 12/11/2026. A ASA2 passa a ter **três entregas**: a 1 (4005, concluída), a **2** (migração **4006**: selo "Em atraso" e Painel de cobranças) e a **3** (migração **4007**: a régua, depois das respostas do Asaas às lacunas da 17.4).

### 17.1 Selo "Em atraso" (entrega 2)

- **Regra:** a parcela em aberto (ou parcial) conta como "em atraso" depois de **3 dias úteis** do vencimento. Dias úteis excluem sábado, domingo e **feriados nacionais** (a compensação bancária segue o calendário nacional). O prazo é configuração da rede, na aba Financeiro da Central. Multa e juros não mudam: contam desde o vencimento.
- **O texto do selo:** "Em atraso há N dias", com N contado **desde o vencimento**; o selo só aparece depois da tolerância. **Sem valor** no selo; o valor continua só na aba Financeiro, para quem já o vê.
- **Onde:** cabeçalho da ficha, card da agenda e janela do agendamento, cockpit da avaliação (no lugar do "Em breve"). Nenhum atendimento é bloqueado (D11).
- **Quem vê, em duas etapas por permissão:** primeiro, só **Admin Master, Gerente de Unidade e Franqueado** (própria unidade). Depois que o Jeferson liberar em Administração › Permissões, também **Recepcionista, Consultor e Assistente Comercial e Financeiro da Franqueadora**. **Dentistas, auxiliares e SDR nunca veem**, mesmo que a permissão seja marcada para eles.
- **Uma regra só:** o aviso "cobrança(s) em atraso" da ficha, o número vermelho da aba Financeiro e o filtro "em atraso" da lista de prontuários usam a mesma tolerância do selo. A aba Financeiro continua mostrando cada parcela como **vencida** desde o vencimento, com multa e juros.
- **Recepcionista na etapa 1 (decisão do Jeferson, 13/11/2026):** sem o selo, mas **continua vendo** o aviso "cobrança(s) em atraso" da ficha, o número vermelho da aba Financeiro e o filtro/marca de Prontuários (a cobrança da recepção, FIN1.1). Conferido no projeto de teste publicado por `npm run test:e2e:publicado`.
- **Manual:** o selo serve para a recepção tratar do pagamento **com discrição, fora da sala clínica**, e **não bloqueia** o atendimento.

### 17.2 Painel de cobranças (entrega 2)

- Em **Financeiro → Cobranças**, duas abas: **"A receber do Asaas"** (16.8.1) e **"Cobranças emitidas"** (todas as emitidas pelo riSZon, com filtros por situação, meio, período e unidade, link para a ficha e planilha; aviso de que as criadas direto no painel do Asaas não aparecem).
- A taxa do Asaas e o valor líquido passam a ser gravados em cada cobrança (antes só no lançamento contábil); as antigas são preenchidas pelos avisos já guardados.
- **Quem vê:** Gerente de Unidade e **Franqueado**, a própria unidade; Admin Master e Financeiro da Franqueadora, a rede com filtro por unidade. A Recepcionista não vê. **Na produção, o painel nasce visível só para o Admin Master** enquanto a integração estiver em testes.
- **Cada download da planilha fica na auditoria**, com quem baixou, quando e com quais filtros.

### 17.2.1 Ajustes do teste do dono (12/11/2026)

- **Dois sentidos para "em atraso":** na aba Financeiro, a parcela passada do vencimento é **"vencida"** ("vencida há N dias", o cartão e o filtro **Vencidas**); "em atraso" fica só para o que passou da tolerância (selo, aviso da ficha, número da aba, filtro de Prontuários).
- **Painel sem termos internos:** só aparecem os meios que o riSZon já emite (boleto, Pix, cartão à vista); os outros entram quando a fase deles existir.
- **Homônimos:** o código do prontuário aparece ao lado do nome no painel e na planilha (coluna **Prontuário**).
- **Auditoria:** os dois registros de cobrança ganharam nomes distintos ("emitir e cancelar" e "registro"); a exportação mostra os filtros com acento e por extenso.
- **Arredondamento automático do Asaas:** o máximo cai de R$ 5,00 para **R$ 1,00** (fecha saldo sem passar pelo Gerente).
- **Parcela "Cartão":** emite como **cartão à vista daquela parcela** (o paciente paga a parcela no cartão pela fatura do Asaas); o que não emite é o **cartão de crédito parcelado** (14.1). A janela de emissão agora diz isso.

### 17.3 Régua (entrega 3)

- A tela segue os **8 avisos fixos** do Asaas por pagador (cobrança criada; 2 lembretes antes do vencimento, em 0/5/10/15/30 dias; linha digitável; 2 avisos de vencida, no dia e em 1/7/15/30 dias; pagamento recebido; cobrança alterada), com os canais e-mail, SMS, WhatsApp e ligação. Correios fica fora.
- A **declaração do Admin Master** sobre o termo de privacidade é feita uma vez, para a rede; sem ela nenhuma unidade liga aviso.
- Ao ligar numa unidade, o riSZon manda e-mail e celular dos pagadores dela e aplica a régua um por um, em segundo plano; pagadores novos nascem com a régua. O telefone só vai como celular quando parecer celular (11 dígitos começando com 9); a tela mostra quantos pagadores estão sem e-mail ou sem celular.
- **Ao desligar**, os avisos são desligados; e-mail e celular **continuam no Asaas** e só são removidos quando a conta da unidade for **desvinculada**.
- **Desligamento individual por pagador**, para o paciente que pedir para não receber avisos, com registro de quem desligou e o motivo; a tela da unidade mostra quantos pagadores estão com os avisos desligados.
- **Quem edita:** só Admin Master e Financeiro da Franqueadora. O Gerente e o Franqueado veem a régua e a estimativa de custo da própria unidade.
- Custo: o preço de cada canal (`GET /myAccount/fees`) e uma estimativa mensal (cobranças da unidade nos últimos 30 dias × avisos ligados × preço).

### 17.4 Lacunas levadas ao Asaas pelo Jeferson — respondidas em 12/11/2026

1. **Mensageria (R$ 0,99 no sandbox):** é a tarifa dos avisos por **e-mail e SMS**, **uma vez por cobrança** (não por aviso) e descontada **só na compensação** do pagamento. **E-mail não é gratuito**: entra na mensageria.
2. **WhatsApp:** nativo, sem contratação nem modelos para aprovar. Sai dos **números oficiais do Asaas**; se o pagador responder, um assistente virtual do Asaas orienta a procurar a empresa (a resposta **não chega à clínica**). Tarifado **por disparo**. Exige `mobilePhone` válido, **saldo disponível** na conta da unidade no momento do envio e que o pagador não tenha bloqueado o número. Vem desligado por padrão.
3. **Sandbox:** e-mail e SMS são **enviados de verdade**. Toda prova no sandbox usa pagador **sem e-mail nem celular**, salvo a prova de envio, que só acontece com contato do Jeferson e com a aprovação dele na hora.
4. **Correios:** é por cobrança, só boleto com vencimento a mais de 15 dias. **Fica fora** da régua.
5. **Avisos desligados** (`notificationDisabled`): o Asaas não envia nada ao pagador, **nem a confirmação de pagamento**.

**Conferido no treino (12/11/2026):** os R$ 0,99 de diferença das cobranças de teste liquidadas (Pix de R$ 6,00 com líquido de R$ 5,01) são a **tarifa promocional do Pix** (R$ 0,99 até 10/02/2027, depois R$ 1,99; boleto também R$ 0,99), não mensageria: os pagadores de teste nasceram com os avisos desligados, e o `netValue` já vem com o desconto no aviso de cobrança criada.

**O que a documentação do Asaas mostrou (12/11/2026)**, sem contradizer a 17.3:

- Os 8 avisos por pagador, com os prazos: lembrete antes do vencimento (`PAYMENT_DUEDATE_WARNING`) em 0, 5, 10, 15 ou 30 dias; vencida (`PAYMENT_OVERDUE`) no dia e outro em 1, 7, 15 ou 30 dias. A API só liga, desliga, troca canal e prazo (`GET /v3/customers/{id}/notifications`, `PUT /v3/notifications/batch`); contato e `notificationDisabled` por `PUT /v3/customers/{id}`.
- Padrão do Asaas: e-mail e SMS em tudo, **ligação** nos dois avisos de vencida, WhatsApp desligado, e **e-mail para a conta da unidade** em "recebida" e "vencida". O riSZon grava todos os canais explicitamente; o padrão do Asaas nunca vale.
- **Cota:** 25.000 requisições **por conta** a cada 12 horas, 50 GET simultâneos por conta e limites próprios em alguns endpoints (429). O saldo da conta sai de `GET /v3/finance/balance`. **Não há aviso (webhook) de falha de envio de notificação.**
- O pagamento traz `transactionReceiptUrl` ("comprovante de confirmação, recebimento, estorno ou remoção"); os avisos de pagamento guardados no treino já o trazem.

### 17.5 Decisões da entrega 3 — a régua (12/11/2026)

Plano aprovado pelo Jeferson em 12/11/2026. Migração **4007**; core 0.439.0, Asaas 0.6.0. Começa já: na produção nenhuma unidade tem conta Asaas até a ASA7, então nada é enviado antes disso.

- **D1. Avisos para a unidade desligados.** Os e-mails e SMS que o Asaas manda para a conta da unidade (`*EnabledForProvider`) ficam desligados em todos os avisos: o riSZon já avisa (baixa automática, resumo diário, Painel de cobranças).
- **D2. Uma régua só, da rede.** Admin Master e Financeiro da Franqueadora definem os avisos, prazos e canais uma vez, na aba Cobrança e comunicação da Rede. A unidade só **liga ou desliga**. Régua por unidade fica para quando alguém pedir.
- **D3. Ao ligar numa unidade**, as cobranças já abertas passam a receber os **próximos** lembretes; "cobrança criada" não é reenviada. A tela avisa antes de confirmar.
- **D4. E-mail do responsável financeiro:** campo opcional no cadastro do responsável. Responsável que também é cliente usa o e-mail da ficha dele quando o campo estiver vazio.
- **D5. "Não receber avisos de cobrança" vale para o CPF na rede toda**, em todas as contas Asaas em que ele for pagador. Registra quem, quando e o motivo.
- **D6. Conta desativada** (`gateway_accounts.status = 'disabled'`) apaga e-mail e celular dos pagadores dela no Asaas; a forma de apagar é provada no sandbox antes.
- **D7. Quem desliga e quem religa os avisos de um pagador:** **desligar** — Recepcionista, Gerente de Unidade, Financeiro da Franqueadora e Admin Master, com motivo; **religar** — só Gerente, Financeiro e Admin.
- **D9. O lembrete do dia é fixo** (aprovado pelo Jeferson em 12/11/2026). Medido no sandbox: o Asaas aceita no 1º lembrete 5, 10, 15 ou 30 dias antes; o **2º lembrete só no dia do vencimento**; a vencida do dia só no dia; o 2º aviso de vencida 1, 7, 15 ou 30 dias depois. A documentação dava 0/5/10/15/30 para os dois lembretes. A tela mostra o 2º lembrete como "no dia", sem escolha.
- **Canal só com o contato** (medido no sandbox): o Asaas recusa ligar o e-mail de um pagador sem e-mail. E-mail só vai ligado com e-mail; SMS, WhatsApp e ligação só com celular. Quando o contato chega na ficha, o pagador volta à fila.
- **D10. Trava fora da produção** (pedido do Jeferson, 12/11/2026). O sandbox envia e-mail e SMS de verdade e o treino tem pacientes com contato que pode ser de gente real. Em toda conta que não é de produção, o servidor só manda ao Asaas o e-mail e o celular da **lista de permitidos** (variável `ASAAS_SANDBOX_CONTATOS_PERMITIDOS`, só no servidor, separados por vírgula), que **começa vazia**. Pagador sem contato permitido fica com os avisos **desligados** no Asaas (`notificationDisabled: true`), mesmo com a régua da unidade ligada. A trava é de código (`travaForaDaProducao`), não depende dos dados do treino. Para o envio real de teste, o Jeferson inclui o próprio e-mail e celular.
- **D8. Padrão inicial da régua da rede:** e-mail e SMS ligados em todos os avisos; WhatsApp só no primeiro aviso de vencida (o do dia); ligação desligada em tudo. A régua nasce assim, mas **nenhuma unidade nasce ligada** (16.8).

**Custo na tela (ajuste 1).** Dois blocos separados, com os preços lidos da conta **da unidade** (`GET /myAccount/fees`, `notification`):

- **E-mail e SMS (mensageria):** preço × cobranças **pagas** estimadas (as pagas da unidade nos últimos 30 dias), **uma vez por cobrança**, se houver qualquer aviso por e-mail ou SMS ligado. Explicação: "cobrada uma vez por cobrança, só quando ela é paga".
- **WhatsApp e ligação:** preço por disparo × avisos ligados naquele canal × cobranças emitidas nos últimos 30 dias, **paga ou não**. Explicação: "cobrado a cada envio".
- **Sem nenhum aviso de e-mail ou SMS ligado, não há mensageria** (resposta do Asaas de 17/11/2026, 19.39). Por isso não pagam mensageria: o cadastro sem avisos do cartão parcelado e o boleto de depósito do caixa (1C).

**WhatsApp sem trava (ajuste 2).** O canal fica disponível. A tela informa que a mensagem sai de um número do Asaas, que respostas não chegam à clínica e que o envio depende de saldo na conta Asaas da unidade. A unidade com WhatsApp ligado e **saldo zero** (lido de `GET /v3/finance/balance` na rotina diária das contas) ganha alerta na aba e aviso ao Gerente e ao Admin. O Asaas **não avisa falha de envio**: isso não aparece.

**Comprovante próprio (ajuste 4), na 4007.** A cobrança paga ganha o link do comprovante do Asaas (`transactionReceiptUrl`, gravado pelo aviso de pagamento e preenchido nas antigas pelos avisos guardados). Na ficha, a cobrança paga mostra **"Ver comprovante"** e **"Enviar comprovante pelo WhatsApp"** (abre o WhatsApp com a mensagem pronta para o telefone do pagador). Vale com a régua desligada e para quem pediu para não receber avisos — é a clínica quem envia.

**Aplicação em segundo plano.** Fila de pagadores processada por uma rotina a cada 10 minutos: até 50 pagadores por conta por vez, 3 chamadas cada (contato, leitura dos avisos, gravação). Pior caso: 50 × 3 × 6 × 12 = **10.800 chamadas a cada 12 horas por conta**, menos da metade da cota de 25.000; as outras rotinas (contas, emissão) somam poucas dezenas. Ao receber 429, a rotina para aquela conta até a próxima volta. Entram na fila: a unidade ligada ou desligada, a régua alterada, e-mail ou telefone alterados na ficha ou no responsável, o pedido de não receber avisos e a conta desativada. Pagador novo nasce já com a régua se a unidade estiver ligada.

**Celular:** só vai ao Asaas o número com DDD + 9 + 8 dígitos (11 dígitos, o terceiro é 9). A tela mostra quantos pagadores estão sem e-mail, sem celular ou com os avisos desligados.

**Provas.** Ensaio no treino em transação desfeita; testes das contas puras; sandbox **sem envio** (pagador sem e-mail nem celular): ler os 8 avisos, gravar e conferir, ligar e desligar `notificationDisabled`, apagar o contato (D6). Envio real só com aprovação do Jeferson na hora.

**Para a ASA3 (pedido do Jeferson):** verificar no sandbox se a mensageria reduz o `netValue` da cobrança (e portanto a base do split percentual) ou é debitada à parte, com uma cobrança paga com aviso por e-mail ligado para o contato do Jeferson, com a aprovação dele na hora. Se não ficar claro, o Jeferson pergunta ao Asaas.

**Prova de envio real (13/11/2026):** na emissão, a régua foi aplicada antes da cobrança (contato, leitura dos avisos e gravação da régua, depois `POST /payments`), e o Jeferson recebeu por e-mail e SMS os avisos de "cobrança criada" e de "pagamento recebido". Os outros pagadores de Londrina, sem contato na lista de permitidos, não receberam nada.

**Conferido no sandbox (13/11/2026, com a aprovação do Jeferson na hora):** cobrança Pix de R$ 8,00 do LDN-00068, com a régua aplicada (contato do Jeferson, e-mail e SMS ligados) antes da emissão, paga pela simulação do sandbox (`POST /v3/sandbox/payment/{id}/confirm`). O `netValue` veio R$ 7,01: só a taxa do Pix (R$ 0,99), igual às cobranças de teste com os avisos desligados. O extrato da conta (`GET /v3/financialTransactions`) tem só duas linhas para a cobrança ("Cobrança recebida" R$ 8,00 e "Taxa do Pix" −R$ 0,99): **nenhum débito de mensageria**, nem no `netValue` nem à parte. **Inconclusivo para a produção:** o sandbox pode não cobrar a mensageria. Antes do split da ASA3, o Jeferson pergunta ao Asaas se, na produção, a mensageria sai do `netValue` da cobrança (e entra na base do split) ou é debitada à parte no extrato.

---

## 18. Decisões da ASA3 — Split (13/11/2026)

Plano aprovado pelo Jeferson em 13/11/2026, em **três entregas**: (1) o split na emissão; (2) as cobranças em aberto (fila de atualização, divergência, estorno, bloqueio); (3) o Painel de repasses (recebido com split × por fora, dispensas, repasses a receber). O teste real com valores mínimos fica para antes do piloto, com a aprovação do Jeferson.

### 18.1 O que se mediu antes

- **Taxas da franquia na produção (13/11/2026):** royalty 6%, fundo de propaganda 2%, centro de planejamento 3%, comercial 6% (**17%** sobre cada real recebido); sistema e suporte R$ 250,00 e SDR R$ 550,00 por mês. Londrina e Cambé seguem a rede. Nenhuma campanha.
- **Tarifas do Asaas por conta** (`acquirer_rates`, com vigência): Pix e boleto R$ 0,99 até 10/02/2027 e R$ 1,99 depois (uma conta de teste já sem promoção); cartão à vista 2,99% + R$ 0,49 (promoção 1,99% + R$ 0,49).
- **Documentação do Asaas:** o split incide sobre o `netValue`; a carteira da própria conta emissora não entra; o split de cobrança em aberto muda por `PUT /v3/payments/{id}` reenviando `splits` (lista vazia **desliga** o split); split acima do líquido bloqueia a cobrança por 2 dias úteis e depois é cancelado; avisos `PAYMENT_SPLIT_DONE`, `PAYMENT_SPLIT_DIVERGENCE_BLOCK` e `PAYMENT_SPLIT_DIVERGENCE_BLOCK_FINISHED`.

### 18.2 A conta da compensação (S1, S2 e ajuste 1)

Para cada carteira com percentual **p** e tarifa **T = a × V + b** (a = parte percentual, b = parte fixa):

- `percentualValue` = **q = p ÷ (1 − a)**, arredondado **para baixo** em 4 casas;
- `fixedValue` = **F = q × b**, arredondado **para baixo** no centavo.

O Asaas transfere F + q × (V − aV − b) = p × V: **exato para qualquer valor pago**, com desconto ou com multa. Com tarifa fixa (Pix, boleto), a = 0 e a conta vira a da S1 (q = p, F = p × tarifa). **Boleto (S2):** usa a menor tarifa entre código de barras e QR Code Pix. **Tarifa percentual com mínimo e máximo:** a e b da faixa do menor valor possível.

Comparação no cartão (17%, uma ou duas carteiras; método A = percentual p e F pela tarifa do menor valor; método B = o adotado acima, a escolher pelo Jeferson):

| Parcela | Cenário | Diferença A | Diferença B |
|---|---|---|---|
| R$ 500 | no prazo | R$ 0,09 a 0,14 | R$ 0,01 a 0,02 |
| R$ 500 | multa 2% + juros 1% (30 dias) | R$ 0,14 a 0,21 | R$ 0,01 a 0,02 |
| R$ 5.000 | no prazo | R$ 0,85 a 1,28 | R$ 0,01 a 0,02 |
| R$ 5.000 | multa 2% + juros 1% (30 dias) | R$ 1,36 a 2,04 | R$ 0,01 a 0,02 |

As diferenças são sempre **a favor da unidade** (o repasse nunca passa do percentual). No método B o erro é de até **2 centavos por carteira**: até 1 pelo F arredondado para baixo e, em parcelas grandes (a partir de uns R$ 5.000), mais 1 pelo corte do percentual em 4 casas (0,0001% × líquido). O do método A cresce com o valor e passa da tolerância da S5. **Escolhido: método B** (Jeferson, 13/11/2026), uma fórmula só para Pix, boleto e cartão. **Proteção:** se houver mais de uma tarifa vigente entre a emissão e o vencimento (início ou fim de promoção), vale a menor parte percentual e a menor parte fixa; a fila da entrega 2 corrige quando a tarifa muda.

**Promoção com a cobrança em aberto (testes, 14,72% + 1,83%, Pix de R$ 500,00):** emitida na promoção (R$ 0,99) e paga depois do fim (R$ 1,99): repasse R$ 0,16 e R$ 0,03 abaixo do devido, a favor da unidade. O inverso (cheia na emissão, promoção começando antes do vencimento): pago na cheia, os mesmos R$ 0,16 e R$ 0,03 a favor da unidade; pago na promoção, até 1 centavo.

### 18.3 Decisões

- **S1.** F = percentual × tarifa, arredondado para baixo no centavo (generalizado em 18.2).
- **S2.** Boleto: a menor tarifa entre código de barras e QR Code Pix.
- **S3.** Mensageria **fora** do F. **Definitiva desde 16/11/2026:** o Asaas confirmou que a mensageria não entra no `netValue` (19.37).
- **S4. Não existe desconto de pontualidade nas taxas da franquia.** O split retém o **percentual cheio**. O recebimento fora do split vira conta a pagar de taxa e entra na cobrança mensal da franqueadora à unidade (ASA6): paga em dia, valor cheio; em atraso, com multa e juros. A **multa e os juros da cobrança à unidade** ficam configuráveis na aba Taxas da franquia, **no nível da rede**; os percentuais são do Jeferson, conforme o contrato de franquia.
  - **Hoje (13/11/2026):** o desconto de pontualidade está em `network_fees.punctuality_discount_percent` (rede e exceção da unidade), aplicado só no pagamento da conta a pagar até o vencimento (`payable_punctuality_discount`, 0235). Na produção, está **zerado** em todas as taxas (rede, Londrina e Cambé). As contas a pagar de taxa **não têm multa nem juros calculados**: só os campos para informar à mão o que foi pago (`paid_fee_cents`, `paid_interest_cents`, conta 4.2.01).
- **S5.** Diferença **a menor** de até **R$ 0,10 por cobrança** é absorvida, sem conta a pagar; acima disso, vira conta a pagar da unidade. O limite é configuração da rede. Repasse **a maior** vira divergência para o Financeiro da Franqueadora. **O valor que vale é o liquidado no aviso `PAYMENT_SPLIT_DONE`**: o riSZon grava e compara com o esperado (ajuste 2).
- **S6.** Só emite com split a unidade com o split habilitado declarado e a conta pronta; sem isso, a cobrança sai como hoje. O primeiro split aceito confirma o "split habilitado" na prontidão. A franqueadora não faz split para si mesma.
- **S7.** As quatro taxas percentuais vão para a carteira da conta raiz; o fundo de propaganda tem carteira configurável (D6), começando na raiz; RisLife na ASA5.
- **S8.** Data prevista dos "Repasses a receber": a data prevista de liquidação da cobrança de origem, conferida no sandbox.

### 18.3.1 A taxa retida já nasce paga (pedido do Jeferson, 13/11/2026)

A baixa de uma cobrança com split nasce com a taxa **retida** (`_split_charge_born_retained`, pela referência "Asaas <id>" da baixa): a conta a pagar de taxa do mês **nem é criada** quando tudo foi retido. Antes ela nascia e era cancelada logo depois ("sem valor apurado no mês"), dando a impressão de que o custo não existia. O apurado do mês (`network_fee_summary.retained_cents`) mostra **"pago no split"** em cada taxa; o custo está no razão (despesa da unidade, liquidada) e no resultado.

### 18.4 Entre a entrega 1 e a 2

Enquanto a fila de atualização não existir, uma mudança de taxa (percentual, campanha ou tarifa do Asaas) com cobrança em aberto **não muda o split já enviado**: a diferença cai na S5 (a menor, conta a pagar acima de R$ 0,10; a maior, divergência). O manual diz isso.

### 18.5 Prova

Percentuais de exemplo **diferentes por taxa e não redondos** (para pegar erro de rateio e de arredondamento), com um caso de **duas carteiras** (o fundo de propaganda com carteira própria). Sandbox: os três meios, o formato da entrada e o arredondamento do Asaas.

### 18.5.1 Prova no sandbox (13/11/2026, aprovada pelo Jeferson)

**Parte 1 — formato e arredondamento, direto na API** (`scripts/asaas-prova-split-sandbox.mjs`). Conta de teste de Londrina; pagador sem e-mail e sem celular, avisos desligados (nada enviado); split para a franqueadora (14,72%) e para a conta de teste **"Fundo de Propaganda Teste"** (1,83%). ⚠️ O caso de duas carteiras **só prova que o split funciona com o fundo em carteira própria, no futuro**: hoje o fundo vai para a franqueadora (D6), e a RisLife nunca é destino de taxa de paciente (D7). Pix e boleto pagos pela simulação do sandbox; cartão pela API com o cartão de teste publicado pelo Asaas. Antes, o Jeferson habilitou o split na conta principal do sandbox (sem isso o Asaas recusa a cobrança com split).

| Meio | Pago | Tarifa | Carteira | Enviado | Devido | Liquidado | Diferença |
|---|---|---|---|---|---|---|---|
| Pix | 8,17 | 0,99 | franqueadora | 14,72% + 0,14 | 1,20 | 1,19 | 0,01 |
| Pix | 8,17 | 0,99 | fundo (própria) | 1,83% + 0,01 | 0,15 | 0,14 | 0,01 |
| Pix | 500,00 | 0,99 | franqueadora | 14,72% + 0,14 | 73,60 | 73,59 | 0,01 |
| Pix | 500,00 | 0,99 | fundo (própria) | 1,83% + 0,01 | 9,15 | 9,14 | 0,01 |
| Pix | 1.234,56 | 0,99 | franqueadora | 14,72% + 0,14 | 181,73 | 181,72 | 0,01 |
| Pix | 1.234,56 | 0,99 | fundo (própria) | 1,83% + 0,01 | 22,59 | 22,58 | 0,01 |
| Boleto | 500,00 | 0,99 | franqueadora | 14,72% + 0,14 | 73,60 | 73,59 | 0,01 |
| Boleto | 500,00 | 0,99 | fundo (própria) | 1,83% + 0,01 | 9,15 | 9,14 | 0,01 |
| Boleto | 987,65 | 0,99 | franqueadora | 14,72% + 0,14 | 145,38 | 145,37 | 0,01 |
| Boleto | 987,65 | 0,99 | fundo (própria) | 1,83% + 0,01 | 18,07 | 18,06 | 0,01 |
| Cartão | 500,00 | 10,44 | franqueadora | 15,0188% + 0,07 | 73,60 | 73,59 | 0,01 |
| Cartão | 500,00 | 10,44 | fundo (própria) | 1,8671% + 0,00 | 9,15 | 9,14 | 0,01 |
| Cartão | 1.234,56 | 25,05 | franqueadora | 15,0188% + 0,07 | 181,73 | 181,72 | 0,01 |
| Cartão | 1.234,56 | 25,05 | fundo (própria) | 1,8671% + 0,00 | 22,59 | 22,58 | 0,01 |

- **Formato confirmado:** uma entrada por carteira com `percentualValue` e `fixedValue` juntos; o Asaas aceitou nos três meios.
- **Arredondamento do Asaas: PARA BAIXO** (trunca o percentual × líquido no centavo). Nos casos que distinguem os dois modos: 1,19690 → 1,19; 145,37635 → 145,37; 18,06588 → 18,06; 73,59604 → 73,59. A conta simulada do riSZon (`repasseSimulado`) passou a truncar também.
- **Resultado:** o repasse **nunca passou do devido**; a diferença foi de **1 centavo por carteira** em todos os casos (o truncamento do Asaas somado ao F para baixo), dentro da tolerância de R$ 0,10.
- **Cartão:** o split fica `AWAITING_CREDIT`/`PENDING` até a liquidação do cartão (cerca de 32 dias); o valor já vem calculado na cobrança.

**Parte 2 — de ponta a ponta no projeto de teste.** Taxas do treino iguais às da produção (royalty 6%, fundo 2%, planejamento 3%, comercial 6%; as quatro para a carteira da franqueadora; ficaram assim). Cobrança Pix de R$ 6,00 do LDN-00069 (responsável financeiro sem e-mail e sem telefone), emitida pelo caminho do servidor com a sessão da Recepcionista de teste e paga pela simulação do sandbox:
- **Split gravado:** uma carteira (franqueadora), 17% + R$ 0,16, com o id do Asaas; "split habilitado" de Londrina confirmado sozinho.
- **Avisos:** `PAYMENT_SPLIT_DONE` chegou **antes** do `PAYMENT_RECEIVED` e os dois foram processados sem erro (`split_liquidado`, `baixa`).
- **Liquidado R$ 1,01 × devido R$ 1,02** (17% de R$ 5,01 = 0,8517 → 0,85 + 0,16): 1 centavo, absorvido (S5).
- **Retido na origem:** as 4 taxas (R$ 0,36 + 0,12 + 0,18 + 0,36) retidas inteiras; as contas a pagar de taxa do mês ficaram **sem valor** — nada em dobro.
- **Razão:** 8 lançamentos liquidados — despesa da unidade (2.6.01 a 2.6.04) e receita da franqueadora (1.3.01, 1.3.03, 1.3.05, 1.3.06).

### 18.6 Pendências com o Asaas que afetam a ASA3

- [x] Mensageria no `netValue` (produção): **não entra**; é debitada à parte, no recebimento (resposta do Asaas, 16/11/2026, 19.37).
- [ ] Cartão de débito na fatura de cobrança `CREDIT_CARD` (se aceitar, a tarifa do débito entra como a menor).
- [x] Arredondamento do `percentualValue` × `netValue` — **para baixo** (medido no sandbox em 13/11/2026, 18.5.1).
- [ ] Split em chargeback (gerente de contas).

### 18.7 Entrega 2 — as cobranças em aberto (plano aprovado em 13/11/2026; migração 4009)

**Escopo:** (1) a **fila** que atualiza o split das cobranças em aberto quando a taxa do dia muda; (2) **estorno** total com split e **bloqueio** por divergência; (3) a **visão da unidade** na aba Taxas da franquia (D19) e o fim da tela antiga.

**Decisões (U1–U9, aprovadas como propostas, com os ajustes do Jeferson):**
- **U1. Gatilhos:** padrão da rede ou acordo da unidade (percentual, ligada/desligada); campanha criada, alterada ou apagada; destino da taxa; tarifa nova do Asaas (inclusive o fim da promoção em 10/02/2027); rodada diária. Mudança que não altera a conta **não** chama o Asaas.
- **U2. Rodada diária às 00:05 (Brasília).** Pagamento entre 00:00 e o fim da rodada, no dia da mudança, cai na S5.
- **U3.** Cobrança emitida sem split que passou a poder ter: a fila **acrescenta** o split.
- **U4. Nunca tirar o split automaticamente** (a lista vazia desliga tudo); aviso ao Financeiro. Taxa que vai a zero sai do split, as outras ficam. **Exceção (ajuste 3):** se **todas** as taxas da unidade forem a zero **por decisão registrada** (isenção ou campanha), o riSZon pode enviar a lista vazia **com confirmação do Financeiro ou do Admin e registro na auditoria**. Em qualquer outro caso, nunca.
- **U5.** Cartão confirmado fora da janela do Asaas (até 1 dia útil antes do crédito, sem antecipação): sai da fila; a diferença cai na S5.
- **U6. Estorno total com split (D13):** o retido já liquidado é estornado no razão (a unidade recebe de volta, a franqueadora devolve) e a taxa volta a ser devida na conta a pagar; a dispensa manual (16.5) continua. **Ajuste 4:** verificar na documentação e no sandbox o que acontece quando a carteira que recebeu o split não tem saldo para devolver; se o estorno falhar ou ficar pendente, o riSZon avisa o Financeiro. Estorno parcial e chargeback continuam à mão.
- **U7. Bloqueio por divergência:** o riSZon refaz o split para caber no líquido real e reenvia dentro dos 2 dias úteis; avisa se falhar. **Ajuste 5:** a diferença em relação ao devido segue a S5 (acima da tolerância, conta a pagar da unidade).
- **U8. "Atualizar agora"** na aba Taxas da franquia (Admin e Financeiro): roda a fila da unidade na hora. **Ajuste 6:** cada uso vai para a auditoria (quem, quando, unidade, quantas cobranças mudaram).
- **U9.** Visão da unidade na Central: Gerente e Franqueado só leem; a tela antiga sai.

**Ajustes:**
1. **Atualizar o split sem efeito para o pagador:** provar no sandbox que o `PUT /payments/{id}` só com o split não dispara o aviso "cobrança alterada" da régua, não muda o link da fatura, a linha digitável nem o Pix copia e cola, e não reinicia o registro do boleto. Se disparar ou mudar, **parar e apresentar a alternativa antes de construir a fila**.
2. **Ordem da fila:** primeiro as já vencidas e as de vencimento mais próximo. Estimar o tempo da fila no fim da promoção (10/02/2027) com o volume de uma unidade cheia.
7. **Histórico por cobrança:** na ficha, a cobrança mostra quando o split foi atualizado e por qual motivo (taxa, campanha, destino ou tarifa).

**Mantido:** fila a cada 10 minutos com até 50 cobranças por conta, parando no limite de chamadas.

**Prova do ajuste 1 (13/11/2026, sandbox):** `PUT /payments/{id}` só com o split, em Pix e boleto: link da fatura, PDF do boleto, nosso número, linha digitável, Pix copia e cola, vencimento e valor **iguais**, e **nenhum** `PAYMENT_UPDATED` (de onde nasce o aviso "cobrança alterada"); o boleto não foi registrado de novo. Controle (só o vencimento): veio `PAYMENT_UPDATED` e a linha digitável mudou. **Aprovado pelo Jeferson: a fila segue como planejada.** (`scripts/asaas-prova-split-put-sandbox.mjs --put`)

**Achado do ajuste 4 (13/11/2026, sandbox):** o estorno pedido pela API fica **`AWAITING_CRITICAL_ACTION_AUTHORIZATION`** até alguém da conta autorizar com o código (SMS). Por isso:

#### 18.7.1 O estorno nasce no riSZon (decisão do Jeferson, 13/11/2026)

1. Na ficha do paciente, a pessoa autorizada pede o **estorno total** de uma cobrança paga, com **motivo obrigatório**.
2. O riSZon envia o pedido ao Asaas pela API. A cobrança fica **"Estorno aguardando autorização"**, com a orientação de autorizar no Asaas (e o link para o lugar certo do painel, se houver).
3. A pessoa autoriza no Asaas com o código que recebe.
4. Com o aviso de estorno concluído, o riSZon aplica a **U6**: estorna a baixa e o retido no razão; a taxa volta a ser devida pela unidade (D13), com a dispensa manual do Financeiro e do Admin.

- **O riSZon nunca pede, recebe nem guarda o código de autorização.** A tela diz isso.
- **Permissão nova "Pedir estorno":** nasce com o Admin Master. Na Central, a unidade indica quem tem o acesso de autorização do Asaas — por padrão o **Franqueado**; o Admin Master pode liberar para o **Gerente** da unidade. Só essas pessoas veem o botão.
- Estorno **aguardando autorização há mais de 1 dia útil**: aviso a quem pediu e ao Financeiro da Franqueadora. Quem pediu pode **cancelar o pedido** enquanto pendente, se o Asaas permitir.
- Estorno **recusado ou com falha** (ex.: saldo insuficiente): a cobrança volta para "Paga"; aviso a quem pediu e ao Financeiro.
- Estorno feito **direto no painel do Asaas** continua tratado pelos avisos, como hoje. Estorno parcial e chargeback continuam à mão.
- **Auditoria:** pedido, autor, motivo e resultado.
- **A verificar (documentação e sandbox):** onde o titular autoriza a ação crítica (painel, aplicativo); se o pedido pendente pode ser cancelado pela API; o estorno de boleto (dados bancários do pagador) e de cartão confirmado; os avisos do Asaas em cada etapa. **Prova:** duas cobranças pela conta principal do sandbox (split para a carteira de Londrina, com saldo; e para a do Fundo de teste, sem saldo); o Jeferson autoriza no painel — **o código nunca passa pelo riSZon nem pela sessão**.

#### 18.7.2 Ritmo da fila (decisão do Jeferson, 13/11/2026)

- **150 cobranças por rodada** (10 min), parando no limite de chamadas; **as vencidas e as de vencimento mais próximo primeiro**. Estimativa: unidade com ~3.600 cobranças em aberto (300 contratos × 12 parcelas) → ~4 h no fim da promoção (10/02/2027), usando menos da metade da cota do Asaas.
- **Diferença causada por mudança de TARIFA do Asaas**, em cobrança paga enquanto ainda estava na fila aguardando atualização, é **absorvida** (sem conta a pagar). Vale **só para tarifa**; mudança de taxa da rede ou de campanha continua na S5.
- A tela mostra o **andamento da fila por unidade**: quantas faltam e a previsão de término.

#### 18.7.3 Prova do estorno com split (13/11/2026, sandbox, autorizado pelo Jeferson no painel)

Conta principal do sandbox, duas cobranças Pix de R$ 20,00 pagas e estornadas por inteiro (`scripts/asaas-prova-estorno-raiz-sandbox.mjs`):

| Caso | Split | Estorno | Split depois | Carteira que recebeu o split |
|---|---|---|---|---|
| E1 | 14,72% para Londrina (com saldo) | `DONE` | `REFUNDED` (R$ 2,79) | devolveu R$ 2,79 (2.739,44 → 2.736,65) |
| E2 | 1,83% para o Fundo de teste (**sem saldo**) | `DONE` | `REFUNDED` (R$ 0,33) | **ficou negativa: −R$ 0,33** |

- **Carteira recebedora sem saldo:** o estorno **não falha nem fica pendente**; o Asaas debita a carteira mesmo assim e ela **fica negativa**. Na rede, a carteira é a da franqueadora (conta raiz).
- **Avisos:** `PAYMENT_REFUNDED` (o Pix foi direto, sem `PAYMENT_REFUND_IN_PROGRESS`); **nenhum** `PAYMENT_SPLIT_CANCELLED` — o split aparece como `REFUNDED` dentro da cobrança.
- **Antes da autorização:** o pedido fica `AWAITING_CRITICAL_ACTION_AUTHORIZATION` e a cobrança continua `RECEIVED`. A autorização é pelo token SMS ou do aplicativo do Asaas.
- **Cancelar pedido pendente pela API: não existe** na documentação (o cancelamento aparece no extrato como `REFUND_REQUEST_CANCELLED`, sem aviso pelo webhook).
- **Boleto:** rota própria (`POST /payments/{id}/bankSlip/refund`) que devolve um link (`requestUrl`) para o **pagador** informar os dados bancários e enviar documentos; pode ser **negado** (`PAYMENT_REFUND_DENIED`, ainda não assinado pelo riSZon).
- **Cartão:** estornável confirmado ou recebido; até 10 dias úteis na fatura do pagador.

#### 18.7.4 Estorno — decisões finais (Jeferson, 13/11/2026)

1. **Saldo negativo:** depois de cada estorno com split, o riSZon confere o saldo da conta que recebeu e avisa o Financeiro da Franqueadora se ficou negativo; a rotina diária também confere. **Aviso preventivo:** saldo da conta da franqueadora abaixo de um **mínimo configurável na rede** avisa o Financeiro — nasce em branco (sem aviso) até o Jeferson definir. **Pendência com o Asaas:** o que acontece com conta de saldo negativo na produção (tarifa, bloqueio ou prazo para cobrir).
2. **Pedido pendente:** sem botão de cancelar (o Asaas não cancela pela API); a tela orienta a cancelar no painel do Asaas ou a não autorizar. A rotina diária consulta os pedidos pendentes: cancelado → a cobrança volta para "Paga" e avisa quem pediu; pendente há mais de 1 dia útil → o aviso de 18.7.1.
3. **Boleto:** o pedido mostra o link do Asaas com "Copiar link" e "Enviar pelo WhatsApp"; a cobrança fica **"Estorno aguardando o pagador"**; negado (`PAYMENT_REFUND_DENIED`) → volta para "Paga" e avisa quem pediu e o Financeiro. A tela explica que o pagador informa os dados bancários direto no Asaas e que o riSZon não recebe esses dados. O pagador é o **responsável financeiro**, quando houver.
4. **Pix e cartão:** pedido no riSZon, autorização no Asaas pelo titular, U6 com o aviso de concluído. O riSZon nunca pede o código.

#### 18.7.5 Webhook sem recriação manual (Jeferson, 13/11/2026)

- A verificação de cada conta compara os avisos assinados no Asaas com a lista que o riSZon espera e **corrige sozinha, pela API**.
- A mesma correção roda **logo depois de cada entrega** que muda a lista (a rotina de 10 minutos confere a versão da lista).
- Webhook desatualizado **derruba a prontidão** da unidade até ser corrigido, e a Central mostra o motivo.
- O botão manual "Criar o webhook" continua, como recurso.

#### 18.7.6 Prova da entrega 2 no sandbox (13/11/2026, código real do servidor)

- **Webhook que se corrige sozinho:** a rotina conferiu as 4 contas de teste com webhook e corrigiu a lista pela API (versão 2, com `PAYMENT_REFUND_DENIED`); o webhook de Londrina passou a ouvir o estorno negado. Sem clique de ninguém.
- **A fila:** cobrança de boleto do LDN-00066 emitida pelo caminho da tela (17% + R$ 0,16). Royalty do treino de 6% → 6,5%: a cobrança entrou na fila (motivo taxa); a rodada mudou o split no Asaas para **17,5% + R$ 0,17**; de volta a 6%, voltou para 17% + R$ 0,16. Link da fatura, nosso número, vencimento e valor **iguais**; nenhum `PAYMENT_UPDATED`; o histórico da cobrança registrou as duas atualizações. A mesma rodada **acrescentou o split (U3)** às 3 cobranças de teste de Londrina emitidas antes do split habilitado.
- **Estorno de boleto: LACUNA.** O Asaas recusou: *"Não é possível efetuar o estorno pois o seu cliente não possui um celular válido."* O estorno de boleto exige o **celular do pagador cadastrado no Asaas** (o riSZon cria o pagador só com nome e CPF; o celular só vai pela régua). **Parado para decisão do Jeferson** antes de adaptar.

#### 18.7.7 Estorno de boleto com o celular do pagador (Jeferson, 13/11/2026)

1. No pedido de estorno de boleto, o riSZon envia ao Asaas o **celular do pagador** que está na ficha (o responsável financeiro, quando houver). A tela mostra, antes de confirmar, **qual número** será enviado e avisa que o Asaas vai mandar um **SMS** com o link.
2. Sem celular válido na ficha, o botão fica desabilitado e explica que é preciso cadastrar antes.
3. Enviar o celular **não liga avisos**: os avisos do pagador ficam como estavam (`notificationDisabled` mantido). **Prova no sandbox com o celular do Jeferson, com a aprovação dele na hora.**
4. **Limpeza:** com a régua da unidade **desligada**, o celular é apagado no Asaas (`mobilePhone: ""`, o método da D6) quando o estorno é concluído, negado ou cancelado; com a régua ligada, fica.
5. Exige a **declaração do termo de privacidade** (a da régua). Sem ela, o estorno de boleto não sai pelo riSZon e a tela orienta a fazer no painel do Asaas.
6. No sandbox vale a **lista de permitidos** (D10).
7. **Auditoria:** celular enviado (por quem, quando) e apagado — **sem o número**.
8. O manual (13g.7) explica o passo a passo e o que o pagador recebe.

**Correção da 4008 dentro da 4009 (13/11/2026):** o razão da taxa retida lançava a receita numa "franqueadora qualquer" (com mais de uma clínica do tipo franqueadora, a conta bancária não batia e o aviso de split dava erro); e uma carteira recebedora **sem clínica** (o fundo com conta própria) fazia o razão recusar. Agora a receita vai para a clínica dona da conta que recebeu o split (sem clínica: a da conta raiz). Na produção ainda não há cobrança com split, então nada foi afetado.

**Prova do estorno de boleto (13/11/2026, celular do Jeferson, aprovada na hora):** o riSZon enviou o celular ao Asaas (`PUT /customers`, aceito; avisos do pagador continuaram **desligados**; nenhuma mensagem chegou ao Jeferson). O Asaas então recusou o estorno por OUTRO dado: *"Não é possível efetuar o estorno pois o seu cliente não possui um e-mail válido."* **O estorno de boleto exige celular E e-mail do pagador no Asaas.** **Decisão do Jeferson (13/11/2026): o e-mail vai junto, com as mesmas regras do celular** (mostrado antes de confirmar; sem e-mail válido, o botão diz o que falta; avisos como estavam; apagado no fim com a régua desligada; termo; lista de permitidos; auditoria sem o endereço). **E em todo erro o motivo aparece na tela** (o riSZon passa a mostrar a descrição do Asaas nos dados recusados — só na tela, nunca no registro). (A primeira tentativa foi feita no riSZon Treino, que roda a versão publicada, sem o botão; os dados gravados lá valeram porque o banco é o mesmo.)

**Prova do estorno de boleto concluída (13/11/2026, 19:25, com o celular e o e-mail do Jeferson, aprovada na hora):** boleto de R$ 6,00 do LDN-00066 (pagador: o responsável financeiro, com "Não receber avisos" ativo). O riSZon enviou celular e e-mail ao Asaas mantendo os avisos **desligados**; o Asaas aceitou o estorno (`AWAITING_CUSTOMER_EXTERNAL_AUTHORIZATION`) e devolveu o link; a ficha mostra "Estorno aguardando o pagador" com "Copiar link" e "Enviar pelo WhatsApp". O Jeferson recebeu **o link por e-mail** (nenhum SMS, nenhum aviso de cobrança). Auditoria sem os dados. Régua de Londrina ligada: o contato fica no Asaas (regra 4). **Cartão (R$ 7,00, mesmo paciente):** o estorno foi concluído na hora no sandbox, **sem pedir autorização do titular** (o Pix ficou aguardando o código); o riSZon desfez a baixa e marcou a cobrança como estornada.

**Achado (13/11/2026):** o "Estornar baixa" manual do riSZon desfaz a baixa de uma parcela **paga pelo Asaas** só no riSZon — no Asaas o pagamento continua recebido. A parcela fica "Em aberto" e "Paga pelo Asaas" ao mesmo tempo, com "Gerar cobrança no Asaas" de novo (risco de cobrar duas vezes). **Decisão do Jeferson (13/11/2026): bloquear.** Pessoa logada não estorna a baixa de cobrança paga pelo Asaas (gatilho `payment_receipts_block_manual_gateway_reversal`, erro `GATEWAY_RECEIPT`; a tela troca o botão pelo aviso); o aviso de estorno do Asaas continua desfazendo a baixa. A parcela de 16/11 do LDN-00066 teve a baixa refeita no treino.

### 18.8 Entrega 3 — Repasses da franquia (plano aprovado pelo Jeferson em 13/11/2026; migração 4010)

Painel da franqueadora e de cada unidade (9.2, 14.5 e 16.8.2) que lê o que as entregas 1 e 2 gravam. Quase sem tabela nova: portas de leitura, a tela e a planilha. **Nome: "Repasses da franquia"**, para não confundir com o "Repasses" dos dentistas.

**Partes do painel** (período, filtro de unidade):

0. **Resumo no topo (ajuste 3).** Uma linha por unidade: taxa devida no período, paga no split, a receber, em conta a pagar aberta e em conta a pagar vencida. Na visão da rede, com o total. **(ajuste 6)** No topo da visão da rede, o saldo atual da conta Asaas da franqueadora, com alerta de saldo negativo ou abaixo do mínimo.
1. **Recebido com split × por fora.** Por unidade: com split; Asaas sem split (com o motivo); por fora (dinheiro; maquininha e outros cartões; depósito e Pix manual; cobrança externa). Para cada parte: taxa devida, paga no split e na conta a pagar. **(ajuste 2)** O percentual de cada parte sobre o total recebido da unidade, comparado com a média da rede.
2. **Liquidado por unidade e taxa, conferido contra o percentual.** **(ajuste 1)** A conferência é **por cobrança**: o devido e o liquidado das MESMAS cobranças, nunca o total devido do período contra o total liquidado do período. O filtro é pela **data do pagamento**; o que ainda não foi liquidado aparece como "a receber", não como diferença. Falta dentro da tolerância (S5) = "absorvida". **(ajuste 5)** Enquanto o Asaas não responder se a mensageria sai do `netValue`, uma falta sistemática de até p × R$ 0,99 nas unidades com e-mail ou SMS ligados aparece com nota própria, não como divergência.
3. **Repasses a receber (16.8.2).** Splits de cobranças pagas ainda não liquidados, por data prevista (a data de crédito da cobrança, S8), unidade e taxa; depois da data prevista, marca "atrasado".
4. **Divergências e ocorrências.** Falta acima da tolerância (virou conta a pagar), repasse a maior, split cancelado ou bloqueado, estorno com a taxa de volta à conta a pagar (D13), dispensa de taxa no estorno. Cada linha com link para a ficha; nada se abate nem se dispensa aqui (ASA6).
5. **Dispensas do período (14.5).** Quitações por valor menor e arredondamentos: valor por natureza (principal, benefício, multa, juros), autor, data e motivo.
6. **Planilha** de cada parte; cada download na auditoria (quem, quando, filtros).

**Decisões:**
- **P1.** "Repasses da franquia", em Financeiro → Rede; Gerente e Franqueado veem a mesma tela só com a própria unidade.
- **P2.** Admin Master e Financeiro da Franqueadora: a rede inteira. Gerente e Franqueado: a própria unidade. Na produção nasce visível **só para o Admin Master** enquanto a integração estiver em testes; o dono libera em Administração → Permissões.
- **P3.** Mês atual por padrão; outro mês ou intervalo. Recebido pela data do pagamento; liquidado pela data em que o Asaas liquidou o split.
- **P4.** "A receber" pela data prevista de crédito; "atrasado" depois dela.
- **P5.** Divergências só mostram e levam à ficha.
- **P6.** Download da planilha na auditoria.
- **P7.** Categorias de "por fora": dinheiro; maquininha e outros cartões; depósito e Pix manual; cobrança externa; Asaas sem split.

**Provas:**
- Ensaio no treino (transação desfeita), provado quebrando: cada parte com números conhecidos (taxas não redondas, duas carteiras, falta acima da tolerância, repasse a maior, estorno, dispensa); quem vê o quê; planilha na auditoria. **(ajuste 4)** Os totais do painel batem com o razão (despesa da unidade e receita da franqueadora por taxa) e com o Painel de cobranças no mesmo período; divergência entre eles **reprova** o ensaio.
- Teste no projeto de teste com as cobranças já pagas das provas anteriores (sem nova cobrança paga no sandbox).

## 19. ASA4 — Gatilhos de contrato: PLANO (14/11/2026, APROVADO com ajustes — 19.9; revisão de 19.11 a 19.15 APROVADA em 14/11/2026 — 19.16)

Pedido do Jeferson (14/11/2026): entregas pequenas, cada uma com migração, ensaio e teste; envio da primeira cobrança automático e reenvio por quem fechou a venda; contratos assinados antes da ASA4 continuam manuais; contrato com muitas parcelas sem disparar o aviso de todas; idempotência do aviso da ZapSign.

### 19.1 O que a documentação do Asaas diz (conferido em 14/11/2026): três pontos que mudam o pedido

1. **"Cobrança criada" sai para TODA cobrança criada, na hora.**
   - O aviso é configurado por cliente (pagador), não por cobrança.
   - Não tem prazo: `scheduleOffset` só existe no lembrete antes do vencimento (0, 5, 10, 15, 30 dias) e no de vencida.
   - A cobrança não tem campo para calar o aviso. Só o cliente tem `notificationDisabled`, que cala tudo.
   - Fontes: docs.asaas.com/docs/notificacoes-padroes, /reference/criar-nova-cobranca, /reference/atualizar-notificacao-existente.
   - **Consequência:** criar todas as parcelas na assinatura com o aviso ligado manda o link de todas de uma vez. A alternativa está em 19.4.
2. **Não há histórico de envio por cobrança.**
   - Nenhum endpoint lista as mensagens enviadas de uma cobrança, e não há aviso (webhook) de mensagem enviada.
   - Existe só a **visualização**: `GET /payments/{id}/viewingInfo` (data em que o pagador abriu a fatura ou o boleto) e os avisos `PAYMENT_CHECKOUT_VIEWED` / `PAYMENT_BANK_SLIP_VIEWED`.
   - Também **não há endpoint de reenvio** da notificação.
   - Fontes: /reference/informacoes-sobre-visualizacao-da-cobranca, /docs/webhook-para-cobrancas.
   - A proposta está em 19.3.
3. **Existe um limite diário de criação de cobranças por conta.**
   - Ele é consultável em `GET /payments/limits`. O exemplo da documentação mostra 10; o valor real é definido por conta.
   - Além dele, a cota geral é de 25.000 chamadas por conta a cada 12 h.
   - Fontes: /reference/recuperando-limites-de-cobrancas-1, /reference/rate-e-quota-limit.
   - O impacto está em 19.5.

### 19.2 As entregas (cada uma com migração, ensaio no treino, prova no sandbox e teste na tela)

> **Revisão de 14/11/2026:** a nova ordem proposta, com o cartão parcelado logo depois da entrega 1, está em 19.13.

| Entrega | O que entrega | Migração |
|---|---|---|
| **1** | Cobrança nascendo na **assinatura do contrato de tratamento** (ZapSign) e na **venda direta**. A **primeira** é enviada pelo Asaas; as seguintes são criadas perto do vencimento (19.4). Também: registro de "link enviado"; avisos de link não enviado (régua desligada); **Cobranças da venda** no comercial (Copiar link, WhatsApp, Pix, situação e "venda fechada" pela D21). | 4011 |
| **2** | **Renegociação assinada**: o termo vai pela ZapSign; as cobranças antigas só são canceladas depois da assinatura do termo; as novas nascem pela mesma regra da entrega 1. | 4012 |
| **3** | **Cartão parcelado**: um pagamento no cartão cobrindo o tratamento (parcelamento do Asaas, split por parcela). Prova no sandbox das datas de crédito de cada parcela (pendência da seção 17). | 4013 |
| **4** | **Mensalidades do PPR+ e da Ortodontia** (`ppr_charges`, `ortho_charges`): criadas perto do vencimento pela mesma rotina da entrega 1. | 4014 |
| **5** | **Reemissão de cobrança externa**: a que foi paga por fora volta a ser cobrada pelo Asaas, sem duplicar. | 4015 |
| **6** | **Distrato com checklist** (D12): nada é cancelado no Asaas antes de o Gerente concluir a checklist; ao efetivar, cancela as cobranças em aberto de todos os tipos acima. **Precisa tratar também (19.28.12, Jeferson, 15/11/2026):** o acordo de renegociação com várias vendas e o valor já pago nas parcelas renegociadas, no acerto de cada venda. | 4016 (hoje 4020) |

**Por que essa ordem:**
- A 2 reaproveita o gatilho da assinatura logo em seguida.
- A 3 é o meio de pagamento mais usado depois de boleto e Pix.
- A 4 reaproveita a rotina "criar perto do vencimento".
- A 5 é pequena.
- O distrato fica por último porque precisa cancelar cobranças de todos os tipos.

### 19.3 Entrega 1: o envio, o reenvio e o registro

**Quem é "quem fechou a venda":**
- no contrato, o **Consultor da negociação** (`plan_negotiations.consultant_id`);
- na venda direta, **quem a registrou** (`direct_sales.created_by`).

**Régua ligada na unidade:**
- O aviso "cobrança criada" continua **ligado no padrão da rede** (já é assim desde a 4007), e o Asaas manda a **primeira** cobrança logo após a criação.
- A cobrança mostra **"Enviada pelo Asaas (e-mail/SMS) em DD/MM HH:MM"**. É o que o riSZon sabe com certeza: no momento da criação, a régua estava ligada, o pagador tinha contato e não estava na lista de recusa.
- **Não é confirmação de entrega**, porque o Asaas não expõe histórico (19.1 item 2).
- Quando o pagador abre a fatura, aparece **"Aberta pelo pagador em DD/MM"** (avisos `PAYMENT_CHECKOUT_VIEWED`/`PAYMENT_BANK_SLIP_VIEWED`).

**Régua desligada na unidade:** o Asaas não envia, e o primeiro envio fica com quem fechou a venda.

**Reenvio e primeiro envio pelo riSZon:**
- Botões: **Copiar link**, **Enviar pelo WhatsApp** (abre o WhatsApp com a mensagem pronta e o link), **Copiar Pix** e a **linha digitável**.
- Cada um **registra o envio** (cobrança, canal, quem, quando) numa tabela nova, `charge_link_sends`.
- A cobrança mostra o último envio: "Enviada pelo riSZon por Fulano (WhatsApp) em DD/MM HH:MM".

**Avisos de link não enviado (só com a régua desligada):**
- (a) **1 dia útil** depois da criação sem nenhum envio registrado → aviso para quem fechou a venda.
- (b) faltando **2 dias úteis** para o vencimento sem envio → aviso também para o **Gerente da unidade**, que pode enviar no lugar.
- Dias úteis contam os feriados nacionais (função do banco já existente, `_payout_add_business_days`).
- Roda na rotina que já passa a cada 10 minutos.

**Permissão de quem fechou a venda (conferido):**
- Hoje o Consultor, inclusive o da Franqueadora com escopo em todas as unidades, **lê as parcelas** da venda dele (0403, `can_see_sale_schedule`), mas **NÃO lê as cobranças** (`charges_select` = só quem vê o financeiro).
- A entrega 1 abre **uma porta própria**, `sale_charges_read`. Ela devolve, **só das cobranças daquela venda**: a situação, o vencimento, o valor, o link, o Pix, a linha digitável e o registro de envio.
- Quem passa por ela: quem fechou a venda, o Gerente da unidade, o Admin Master e o Financeiro da Franqueadora.
- **A regra de leitura das cobranças (0403) não muda.**
- O envio passa por outra porta, `charge_link_sent`, que confere a mesma coisa.

**Onde aparece:**
- Um bloco **Cobranças da venda** na tela do comercial do cliente (o cockpit atual, por cliente) e na venda direta.
- Situação por cobrança: *Agendada para DD/MM* (ainda não criada no Asaas, 19.4), *Aguardando pagamento*, *Paga*, *Vencida*, *Cancelada*.
- "**Venda fechada**" quando a D21 fechou a venda. O fechamento já existe: `_gateway_confirm_sale`, 4005.

### 19.4 Contrato com muitas parcelas: a alternativa (precisa da aprovação antes de construir)

Como o Asaas não permite calar o "cobrança criada" por cobrança (19.1 item 1), **criar todas as cobranças no Asaas na assinatura** faria o pagador receber o link de todas de uma vez.

**Proposta A (recomendada): criar no Asaas só a primeira na assinatura; as seguintes, por uma rotina diária, X dias antes de cada vencimento.**
- Na assinatura, **todas as parcelas já existem no riSZon** (como hoje) e aparecem na venda como *Agendada para DD/MM*.
- A **primeira** (a de vencimento mais próximo, e qualquer outra que vença dentro do prazo X) é criada na hora → o Asaas manda o link.
- As **seguintes** são criadas pela rotina diária **X dias antes do vencimento**. O "cobrança criada" do Asaas chega então perto do vencimento, que é exatamente o "link perto do vencimento" pedido. Depois vêm os lembretes normais da régua (10 dias antes e no dia).
- **X = 15 dias** no padrão da rede, configurável de 11 a 30.
  - X precisa ser **maior que o 1º lembrete** (10 dias); senão o pagador recebe dois avisos no mesmo dia.
  - O banco recusa X ≤ lembrete 1.
- O split, a multa, os juros e o desconto de pontualidade são calculados **no dia da criação**, com as taxas vigentes. A fila da ASA3 já trata mudança depois disso.
- Se a rotina falhar, a cobrança fica *Agendada* e o Financeiro é avisado; a próxima rodada tenta de novo (idempotente, 19.6).
- Vale também para a venda direta e, na entrega 4, para as mensalidades do PPR+ e da Ortodontia.

**Alternativas descartadas** (nenhuma das duas cumpre o pedido com segurança):
- **B:** criar todas com o pagador calado (`notificationDisabled`). O Asaas não mandaria nem a primeira, nem os lembretes.
- **C:** ligar o aviso, criar a primeira, desligar e criar as demais.
  - O momento em que o Asaas dispara o aviso não está documentado; desligar logo depois pode calar a primeira.
  - A troca vale para todas as cobranças do pagador, inclusive de outras vendas.

**A provar no sandbox antes de construir:**
- Sem envio real (pagador sem celular, e-mail example.com): o "cobrança criada" de uma cobrança com vencimento distante sai na criação, confirmando 19.1.
- Com aprovação na hora: um envio real para o e-mail do Jeferson, para ver a mensagem.

### 19.5 Cota e limite do Asaas num dia com muitas assinaturas

**Chamadas por cobrança criada: de 3 a 8.**
- procurar o pagador por CPF;
- aplicar a régua do pagador (3 chamadas, só quando muda);
- procurar pela referência antes de criar;
- criar;
- ler o QR Code do Pix.

**Com a proposta A:**
- Um dia com **30 assinaturas** numa unidade dá ≈ 30 cobranças × 8 = **240 chamadas**.
- Soma-se a rotina diária: as parcelas que chegam a X dias, cerca de 1 por contrato ativo por mês.
- Tudo muito abaixo das **25.000 a cada 12 h**.

**Sem a proposta A (todas na assinatura):**
- 30 contratos × 24 parcelas = **720 cobranças criadas no dia** (~2.300 chamadas).
- Cabe na cota, mas pode **estourar o limite diário de criação de cobranças** da conta (19.1 item 3).

**Proteção:**
- Antes de criar em lote, a rotina lê `GET /payments/limits`. Se faltar limite, para, deixa *Agendada* e avisa o Financeiro.
- Em resposta 429/403 do Asaas, espera e tenta na rodada seguinte, sem martelar.

**A conferir:**
- o limite diário real da conta sandbox (só leitura);
- o limite da produção (pergunta ao gerente de contas, para a ASA7).

### 19.6 Idempotência: o aviso da ZapSign duas vezes não gera cobrança em dobro

Três travas, todas no ensaio:
1. **ZapSign:** o evento repetido já é recusado pela chave do evento (`signature_events.event_key`, 0397). Volta `duplicate` e nada acontece.
2. **Gatilho:** a emissão automática é registrada **uma vez por venda** (índice único na negociação / venda direta). Um segundo pacote assinado da mesma venda (reenvio) não emite de novo.
3. **Cobrança:** continuam valendo o índice único "uma cobrança ativa por parcela" (4004) e a procura pela referência no Asaas antes de criar (4005).

O ensaio manda o mesmo aviso **duas vezes**, dois avisos **ao mesmo tempo** e um **segundo pacote** assinado da mesma negociação. Espera **uma** cobrança por parcela.

### 19.7 O que NÃO muda / regras

- **Contratos assinados antes da ASA4 continuam com emissão manual.**
  - A emissão automática só vale para pacote **assinado depois** da data em que a 4011 for ligada na unidade (gravada na configuração).
  - Nada é emitido em lote para os antigos.
- Só emite se a **unidade estiver pronta** (conta Asaas ativa) e a parcela for de **boleto ou Pix**.
  - Cartão parcelado fica para a entrega 3.
  - Parcela em dinheiro, maquininha ou depósito não vai ao Asaas.
- Continuam as travas da emissão manual: contrato assinado, pagador e CPF, carência zero e teto do split.
- Continua a **trava fora da produção**: o sandbox só envia para os contatos permitidos.
- A emissão automática roda **sem usuário**; o banco registra "assinatura do contrato" como origem.
- A emissão manual da ficha continua para os casos fora da regra.
- A RisLife nunca é destino de taxa de paciente.
- ⚠️ A 4004 recria `charges_select` com a regra antiga. A 4011 **não toca** nas regras de leitura, e o ensaio confere que a 0403 continua valendo.

### 19.8 Decisões pedidas ao Jeferson

1. **Proposta A** (19.4): criar no Asaas só a primeira na assinatura e as seguintes X dias antes do vencimento, no lugar de "todas na assinatura".
2. **X = 15 dias** no padrão da rede.
3. **"Enviada pelo Asaas"** = régua ligada + contato + sem recusa no momento da criação, com "Aberta pelo pagador" quando o Asaas avisar, já que não há histórico de envio na API (19.1 item 2).
4. **Venda direta:** a cobrança nasce quando o parcelamento da venda direta é salvo **e** o contrato está marcado como assinado na venda. A venda direta não passa pela ZapSign, e a emissão exige contrato assinado.
5. A **ordem das entregas 2 a 6** (19.2).

### 19.9 APROVAÇÃO (Jeferson, 14/11/2026)

**Plano aprovado**, com as cinco decisões de 19.8 como propostas:
1. A **proposta A** é o padrão.
2. O prazo padrão é de **15 dias**, configurável de 11 a 30.
3. "Enviada pelo Asaas" segue a regra de 19.3, e a tela diz que **não é confirmação de entrega**.
4. Na venda direta, a cobrança nasce com o parcelamento salvo e o contrato marcado como assinado.
5. A ordem das entregas 2 a 6 é a de 19.2.

**Ajustes:**
1. **Janela na assinatura.** Além da primeira, nasce na hora toda parcela que já vence dentro do prazo (15 dias).
2. **Meio de pagamento.**
   - A emissão automática vale só para **boleto, Pix ou cartão à vista**.
   - Dinheiro, maquininha ou depósito não geram cobrança no Asaas: nem na assinatura, nem na venda direta, nem na rotina.
   - Ver 19.10 item 1.
3. **Pagamento adiantado.** Uma parcela futura ainda sem cobrança continua podendo ser cobrada à mão pelo botão "Gerar cobrança no Asaas" da ficha.
4. **Reenvio guiado pelo "Aberta pelo pagador".**
   - Com a régua ligada: se a primeira cobrança não foi aberta até **1 dia útil antes do vencimento**, quem fechou a venda recebe um aviso para reenviar.
   - Com a régua desligada, valem os avisos de 19.3.
5. **Mudança do prazo.** O prazo novo vale só para as cobranças ainda não criadas.

**Acréscimo A: duas formas de emitir, escolhidas no fechamento da venda (só boleto).**
- **Forma 1, "Um boleto por mês"** (padrão): a proposta A.
- **Forma 2, "Todos os boletos agora"**:
  - Todas as parcelas em boleto são emitidas na assinatura, **sem nenhum aviso de criação**.
  - Os lembretes, o aviso do dia, o de vencida e a confirmação de pagamento continuam normais.
  - A entrega é feita por quem fechou a venda, numa mensagem só pelo riSZon.
- **Quem escolhe:** quem fechou a venda, o Gerente, o Financeiro da Franqueadora e o Admin Master. A escolha fica na auditoria.
- **Limite diário:** a emissão respeita o limite de criação de cobranças; o que passar sai no dia seguinte, com aviso na tela.
- **Troca de forma:**
  - de 1 para 2: emite o que falta;
  - de 2 para 1: cancela as não pagas, com confirmação.
- **Textos da tela** (para quem fecha e para o cliente): os do Jeferson, de 14/11/2026. O manual traz a mesma explicação, com o exemplo de um contrato de 12 parcelas.

**Acréscimo B: rotina diária em camadas.**
- Dois agendadores independentes.
- A folga do prazo recupera a falha, começando pelo vencimento mais próximo.
- Um vigia separado.
- A lista de pendências com o motivo, para o Gerente e o Financeiro.
- O botão "Rodar agora" na Central, com auditoria.
- A parada perto do limite diário.
- O mesmo desenho nas outras rotinas de que a cobrança depende.

### 19.10 O que a conferência de 14/11/2026 achou (antes de codificar)

**1. Venda direta paga na hora, no balcão: o parcelamento não diz onde a parcela é paga.**
- Os meios da parcela são: `pix`, `boleto`, `cartao`, `cartao_parcelado`, `credito_recorrente` e `deposito_avista` (0178).
- Não existe "dinheiro" nem "maquininha": dinheiro hoje é só meio do **recebimento**, não da parcela.
- `pix` e `cartao` tanto podem ser pagos pelo link do Asaas quanto no balcão (Pix na conta, maquininha).
- **Proposta:** cada parcela ganha **"Onde paga: Asaas (link) / Balcão"**.
  - Boleto é sempre Asaas.
  - Depósito é sempre Balcão.
  - Em Pix e cartão, quem monta o parcelamento escolhe; o padrão é Asaas no contrato e **Balcão na venda direta**.
- Na venda direta paga na hora: o parcelamento é salvo com "Balcão" → nenhuma cobrança vai ao Asaas → a Recepção dá a baixa como hoje (dinheiro, maquininha, Pix na conta).

**2. Forma 2: a prova "desligar, criar e religar não envia nada" NÃO dá para fazer sem envio real.**
- A API não tem histórico de mensagens enviadas (19.1 item 2).
- A documentação não diz se o aviso de criação sai na hora ou vai para uma fila que só olha a configuração no momento do disparo.
- Se for fila, religar cedo demais pode deixar sair todos os avisos.
- Desligar o aviso **do pagador** também cala a cobrança de **outra venda** dele criada no intervalo.
- **Alternativa proposta: um "cadastro do carnê" no Asaas.**
  - Na forma 2, o riSZon cria no Asaas um **segundo cadastro do mesmo pagador**, só para os boletos daquele contrato.
  - Nesse cadastro, o aviso "cobrança criada" nasce e **fica desligado para sempre**; os demais avisos seguem a régua.
  - Não há liga-desliga, não há corrida e outra venda do pagador não é afetada.
  - O que precisa ser provado no sandbox, **sem envio**: que o Asaas aceita dois cadastros com o mesmo CPF na mesma conta (pagador sem contato).
- **Prova com envio real, só com aprovação na hora, só para o e-mail do Jeferson (sem celular):**
  - uma cobrança de controle com o aviso ligado (o e-mail deve chegar);
  - três cobranças pelo caminho escolhido (nenhum e-mail de "cobrança criada" pode chegar em 30 minutos).
- Vale para os dois caminhos e prova também 19.1 item 1.

**3. Entrega dos boletos da forma 2: o Asaas não junta cobranças avulsas.**
- O carnê em PDF (`GET /installments/{id}/paymentBook`) só existe para o **parcelamento** do Asaas, que exige parcelas de valor igual. Não há carnê para cobranças avulsas, nem criação em lote.
- Cada cobrança devolve `bankSlipUrl` (o PDF do boleto) e `invoiceUrl`. A documentação não diz se são públicos nem se expiram.
- **Proposta: uma página do riSZon com a lista** (vencimento, valor, "Abrir boleto" e linha digitável de cada parcela).
  - O endereço é impossível de adivinhar e expira depois do último vencimento.
  - A página mostra só o primeiro nome do paciente.
  - Quem fechou a venda manda esse link numa mensagem só (WhatsApp ou cópia).
- Se o sandbox mostrar que o `bankSlipUrl` abre sem login, a página ganha **"Baixar todos em PDF"**: o riSZon junta os PDFs na hora, com o mesmo recurso que já junta os PDFs das assinaturas.

**4. Limite diário de criação de cobranças.**
- **Sandbox (lido em 14/11/2026, só leitura):** 5.000 por dia em cada conta (Franqueadora, Londrina, Cambé, Fundo de Propaganda Teste, RisLife Teste).
- **Produção:** pergunta do Jeferson ao Asaas, para Administração, Londrina e Cambé.
- Script: `scripts/asaas-prova-limites-sandbox.mjs`.

**5. Os agendadores.**
- **Treino:** o `pg_cron` está instalado (1.6.4), com 17 rotinas do banco; o `pg_net` (chamada HTTP de dentro do banco) está **disponível, mas não instalado**. Na produção, a conferir pelo Jeferson no SQL Editor.
- **Segundo agendador:** o `pg_cron` chama, pelo `pg_net`, o **mesmo endereço** da rotina na aplicação, em outro horário.
  - A senha da chamada é gerada pelo banco e guardada no Vault; ninguém a vê nem a copia.
  - **Ele não depende do cron da Vercel**, mas o trabalho (as chamadas ao Asaas) roda na aplicação, que está na Vercel.
  - Se a Vercel inteira cair, nenhum dos dois cria cobranças. Por isso existe o vigia.
- **O vigia é só banco** (`pg_cron`, sem Vercel). Ele confere a rodada do dia e as parcelas na janela sem cobrança e sem motivo, e avisa o Admin Master e o Financeiro da Franqueadora.
- Rodar a criação **inteiramente sem a Vercel** exigiria reescrever as chamadas ao Asaas numa função do Supabase, com dois códigos para o mesmo dinheiro. **Não recomendado.**
- **As rotinas de que a cobrança depende, hoje:**

| Rotina | Hoje | Proposta |
|---|---|---|
| Fila do split e virada do dia das campanhas (`gateway-split-diario`, 00:05) | só o cron da Vercel | 2º disparo pelo `pg_cron` às 01:35 + vigia |
| Fila da régua (`gateway-regua`, a cada 10 min) | só o cron da Vercel (a próxima rodada cobre a falha de uma) | vigia: sem rodada há 1 hora → aviso |
| Verificação das contas (`gateway-accounts`, diária às 06:40, cada conta a cada 7 dias) | só o cron da Vercel | 2º disparo pelo `pg_cron` às 08:10 + vigia |
| Preços agendados (`risarte-precos-agendados`, 00:05) | só `pg_cron` (banco) | vigia |
| **Nova:** criação das cobranças da proposta A | — | cron da Vercel às 07:00 + `pg_cron` às 09:30 + vigia às 11:00 |

- Toda rodada passa a ser gravada numa tabela de rodadas (rotina, início, fim, origem: Vercel, banco ou "Rodar agora", e números). É dela que o vigia lê.

**6. Em qual entrega entra a forma 2.**
- **Entrega 1:** o resto do plano, sem a forma 2.
- **Entrega 1B, logo depois:** a forma 2, com o caminho que passar na prova de 19.10 item 2.

**7. Prova sem envio do "cadastro do carnê" (14/11/2026): 6/6.**
- Script: `scripts/asaas-prova-cadastro-duplo-sandbox.mjs`. Londrina, sandbox, pagador sem contato, sem cobrança.
- O que passou:
  - o Asaas aceita um segundo cadastro com o mesmo CPF na mesma conta;
  - "cobrança criada" desligado só nele, com os demais avisos intactos;
  - o cadastro principal fica intocado.
- **Cuidado que entra no código:** a busca por CPF devolve **os dois**. A emissão normal precisa usar sempre o cadastro principal gravado em `gateway_customers` e nunca o do carnê, que é marcado como tal.
- **Falta, com envio real:** a prova de que nenhum e-mail de "cobrança criada" sai pelo cadastro do carnê.

### 19.11 Venda direta: Asaas, dinheiro ou permuta (APROVADA pelo Jeferson em 14/11/2026 com os ajustes A, B e C; revisão abaixo para aprovar antes de codificar)

**Aprovado:**
- o meio por parcela (Asaas, Dinheiro ou Permuta);
- a permuta como proposta;
- a baixa à mão só em dinheiro ou permuta;
- o contrato de tratamento só depois do cartão parcelado pelo Asaas, numa decisão própria.

Esta seção substitui "Onde paga: Asaas / Balcão" (19.10 item 1).

**Regra:**
- O Asaas é o canal oficial de pagamento.
- Na venda direta, toda parcela é paga pelo Asaas (boleto, Pix ou cartão), com duas exceções: **dinheiro** e **permuta**.
- **Exceção provisória (ajuste A):** até o cartão parcelado pelo Asaas estar pronto e aprovado (entrega 2, 19.13), a maquininha continua na venda direta **só para o cartão parcelado**.

**Como é hoje (conferido no código):**
- **O meio é da venda, não da parcela.**
  - O editor do parcelamento só mexe em data e valor, e a parcela herda o meio da venda (`save_payment_schedule`, 0374, linha 309).
  - O banco já aceita um meio por parcela; a tela é que não manda.
- **A maquininha:**
  - O adquirente é gravado na parcela ao salvar a venda (`apply_settlement_projection`, 0199), inclusive em boleto e Pix.
  - A taxa sai pelo meio da baixa (`applyFeeToReceipt`).
  - A baixa da ficha oferece qualquer meio para qualquer parcela.
- **"Depósito à vista"** (`deposito_avista`) é tratado igual ao Pix em tudo o que diz respeito à venda; não vai ao Asaas.
- **Permuta** não existe.
- **O dinheiro** tem a conta "Caixa (dinheiro)" por unidade (0317). Não existe "depositado / não depositado".
- **As taxas da rede** incidem sobre **o valor de cada baixa**, de qualquer meio, inclusive parcial (`_apply_fee_split`, 0370). O que não foi retido vira conta a pagar da unidade (4008).
- **Baixa à mão exige venda já fechada.**
  - A trava `payment_receipts_require_closed_sale` (0203) recusa a baixa em venda direta ou contrato sem `closed_at`.
  - Hoje, quem recebe em dinheiro precisa antes marcar "pagamento confirmado" à mão.
  - Só a confirmação do Asaas fecha a venda sozinha (`_gateway_confirm_sale`, 4005).
- **Baixa à mão em parcela com cobrança ativa no Asaas é recusada** (`CHARGE_IN_GATEWAY`, 4004).
  - Hoje é preciso antes clicar em "Recebeu no balcão", que confere no Asaas e cancela (`cancelarNoAsaas`).
  - Se o Asaas receber depois do cancelamento, o valor vai para "pagamentos em duplicidade" (4005).

**A regra da venda direta nova (entrega 1, migração 4011):**
1. **Meio por parcela**, numa coluna "Como paga" do parcelamento:
   - **Asaas** (padrão): boleto, Pix ou cartão à vista;
   - **Dinheiro**;
   - **Permuta**;
   - provisório: **Cartão parcelado (maquininha)**.
2. **Novos valores** `dinheiro` e `permuta` na parcela e na venda, e `permuta` na baixa. Só acrescentar; nada é apagado.
3. **Deixam de ser oferecidos na venda direta nova:** depósito à vista, crédito recorrente e o cartão de maquininha fora do cartão parcelado. Vendas e baixas antigas ficam como estão.
4. **Adquirente:** a venda direta nova só grava adquirente nas parcelas de cartão parcelado (maquininha).
5. **Baixa à mão de parcela de venda direta nova:**
   - aceita só **dinheiro** e **permuta**;
   - aceita **cartão parcelado** só nas parcelas desse meio, enquanto a maquininha for permitida;
   - o banco recusa o resto, só para baixas novas;
   - as parcelas pelo Asaas recebem a baixa pelo aviso do Asaas.
6. **Pago na hora, no balcão:**
   - **Dinheiro:** baixa com recibo, e o valor entra no Caixa.
   - **Pix:** QR Code na tela; o aviso do Asaas dá a baixa e fecha a venda.
   - **Cartão:** link da fatura do Asaas. O paciente digita o cartão lá, nunca no riSZon.
7. **O banco passa a conferir a regra do à vista** (hoje só a tela confere) — ver a tabela do ajuste B.

**Ajuste B: o desconto à vista, antes e depois.**
- **Como é hoje:** o desconto à vista **não depende do meio**, depende do **número de parcelas**.
  - Em **1×**: desconto automático da regra comercial (`commercial_rules.cash_discount_percent`, da unidade ou da rede, limitado ao teto). No PPR+, vale o percentual à vista do plano.
  - Em **2× ou mais**: nenhum desconto automático; só manual, até o teto. No PPR+, o percentual da faixa.
  - Só **Pix** e **depósito à vista** podem ser 1×, e por isso só eles têm o desconto à vista.
  - O dinheiro à vista é lançado hoje como "depósito à vista", com a baixa em dinheiro.
- **A regra nova** mantém o desconto pelo número de parcelas e **troca o depósito à vista pelo dinheiro**, com o mesmo percentual.

| Meio | Hoje, 1× | Hoje, parcelado | Venda direta nova, 1× | Venda direta nova, parcelado |
|---|---|---|---|---|
| Pix | desconto à vista automático | só manual, até o teto | **Asaas Pix:** o mesmo desconto à vista | o mesmo de hoje |
| Depósito à vista | **o mesmo do Pix** | só manual | não oferecido | não oferecido |
| Dinheiro | não é meio de venda (entra como "depósito à vista") | não é meio de venda | **exatamente o desconto do depósito à vista de hoje** (= o do Pix) | só manual, até o teto |
| Boleto | não permitido | só manual | não permitido (como hoje) | **Asaas boleto:** o mesmo de hoje |
| Cartão | não permitido | só manual | não permitido (como hoje) → **a partir da 4028 (OC-00020, decisão do dono em 23/11/2026): permitido**, sem o desconto à vista automático (só manual, até o teto) | **Asaas cartão à vista por parcela:** o mesmo de hoje (desde a 4027, só em "Ajustar parcelas") |

**Mudança de 23/11/2026 (4028, OC-00020):** o botão do caixa vira "Cartão à vista", só 1×; o paciente escolhe crédito ou débito na fatura do Asaas (4026). O cartão à vista não ganha o desconto à vista automático, porque tem tarifa. Parcelar é o "Cartão parcelado"; o cartão em várias cobranças mês a mês fica em "Ajustar parcelas". O banco (trava `direct_sales_method_rule`) passa a aceitar o cartão em 1×; o boleto e o cartão parcelado continuam recusados em 1× (`CASH_METHOD_ONLY`).

**Mudança de 27/11/2026 (4029, relato do dono na prova de R$ 10,00):** o botão "Cartão à vista" vira dois, **"Débito"** e **"Crédito à vista"**. Os dois geram a mesma cobrança de cartão (a API do Asaas não cria cobrança só de débito; a fatura mostra as duas opções). A escolha fica em `direct_sales.card_choice` como o **combinado**; o meio usado continua em `charges.paid_billing_type` (4026), e a tela mostra os dois. Se o débito não está marcado como habilitado na Central, o caixa avisa que a fatura pode oferecer só o crédito. **O fecho:** (a) parcela do Asaas sem cobrança e criação automática desligada → a janela avisa e oferece "Gerar a cobrança agora" (a mesma emissão da ficha), sem espera; (b) na unidade pronta, o meio do Asaas **não se confirma à mão** — quem confirma é o Asaas (a recusa mora em `closeDirectSaleStep`; passa quando já há recebimento ou cobrança paga por fora); (c) na unidade sem Asaas, "Confirmar que recebeu" pede confirmação, conclui a venda e, no Pix, dá a baixa (nos outros meios a baixa segue em Recebíveis); (d) o quadro final lê as parcelas e diz o recebido, o meio e o que falta — ou avisa "sem recebimento registrado".
| Cartão parcelado | não permitido | só manual (maquininha) | não permitido | maquininha até a entrega 2, depois Asaas: o mesmo de hoje |
| Crédito recorrente | não permitido | só manual | não oferecido | não oferecido |
| Permuta | não existe | não existe | **sem desconto à vista automático** (só manual, até o teto, e só pelo Gerente ou Admin Master) | só manual, até o teto |

- Os percentuais do PPR+ (à vista e por faixa) e a regra do Empresarial (sem desconto de pagamento) não mudam.
- "1×" é a venda inteira numa parcela. Entrada mais parcelas nunca teve desconto à vista, e continua sem.
- O contrato de tratamento não muda: continua com Pix e depósito à vista no 1×.

**Ajuste C: troca de meio e fechamento da venda.**
1. **Parcela prevista no Asaas, e o paciente paga em dinheiro no balcão.**
   - A Recepcionista registra a baixa em dinheiro, e **o próprio registro cancela a cobrança no Asaas**: uma ação só, no lugar de "Recebeu no balcão" e depois "Registrar baixa".
   - A ordem:
     1. confere no Asaas;
     2. se já foi paga lá, **recusa a baixa em dinheiro** e mostra "paga pelo Asaas em DD/MM";
     3. senão, cancela no Asaas, marca a cobrança como cancelada e registra a baixa.
   - Se o cancelamento falhar, nada é registrado e a tela diz por quê. Nunca fica "baixa em dinheiro com cobrança viva".
   - Se o paciente pagar o boleto depois do cancelamento, o valor cai em "pagamentos em duplicidade" (já existe), para devolução. Nunca vira segunda baixa.
   - **Valor:** a Recepcionista recebe o **valor devido** que o riSZon mostra, ou parte dele, e não dá desconto (regra já aprovada).
   - **Pagamento parcial:**
     - a cobrança do Asaas é cancelada do mesmo jeito;
     - o restante fica na parcela, com "Como paga: Asaas";
     - uma nova cobrança do restante nasce na hora, se a parcela vence dentro do prazo (15 dias), ou pela rotina.
   - A troca fica registrada (quem, quando, de qual meio para qual).
2. **Parcela prevista em dinheiro, e o paciente quer Pix, boleto ou cartão.**
   - A Recepcionista, o Gerente ou quem fechou a venda troca "Como paga" para Asaas (com o tipo), e a cobrança é **gerada na hora**, fora do prazo da rotina.
   - Pix mostra o QR Code; cartão abre o link da fatura.
3. **Troca para permuta:** só o **Gerente** ou o **Admin Master**, com descrição. Se houver cobrança ativa no Asaas, ela é cancelada antes, como no item 1.
4. **A baixa em dinheiro ou permuta fecha a venda, como a confirmação do Asaas: CONFIRMADO que hoje NÃO fecha.**
   - Hoje, a baixa à mão é recusada enquanto a venda não está fechada (0203).
   - **Proposta:** na venda direta nova e no contrato com a entrega 1, a baixa em dinheiro ou permuta de parcela da venda faz o mesmo que `_gateway_confirm_sale`:
     - marca "pagamento confirmado", com a origem "balcão" ou "permuta" e quem registrou;
     - se o contrato está assinado, **fecha a venda** (`closed_at`), com os mesmos efeitos de hoje: lançamentos da venda, fase do paciente, avisos e abertura da Ortodontia;
     - depois registra a baixa, tudo na mesma transação.
   - **Contrato não assinado:** a baixa é recusada, com "assine o contrato antes de receber". É a mesma regra da emissão no Asaas, que também exige contrato assinado.
   - **No contrato de tratamento:** vale do mesmo jeito, com a negociação aceita.
5. **Benefício de pontualidade na parcela por permuta: não se aplica (concordo com a proposta).**
   - O benefício é a parte do desconto do programa que o paciente **perde se atrasar** (`apply_sale_benefit_risk`, 0192): a parcela leva uma cota que volta a ser cobrada no atraso. Cartão fica de fora, porque não atrasa.
   - Pela regra de hoje, um meio novo entraria **com** risco. A 4011 põe a permuta junto do cartão: **nenhuma cota de benefício em risco**.
   - A parcela por permuta vale o combinado, sem perda por atraso, multa nem juros.

**Permuta (entrega 1):**
- **Baixa:** só o **Gerente da unidade** ou o **Admin Master**, com descrição obrigatória (o que foi trocado e com quem). Tudo vai para a auditoria.
- **Taxas:** as quatro percentuais incidem sobre o valor, como em toda baixa. Sem retenção, viram conta a pagar da unidade (ASA6).
- **Contabilidade:** receita como em qualquer baixa; o "recebido" entra numa conta **"Permutas"** por unidade, fora do caixa e da conciliação.
- **Painel de repasses:** categoria própria, **Permuta**, com a lista do período para o Financeiro da Franqueadora. Hoje, a permuta cairia em "externa".

**Dinheiro na entrega 1 (antes do boleto de depósito):**
- A baixa em dinheiro entra no Caixa da unidade, como hoje.
- O **painel do dinheiro parado** e o aviso de 2 dias úteis (19.12 item 7).
- **"Registrar depósito"** à mão (19.12, F5).

**Se a mesma regra valer para o contrato de tratamento: o que muda (NÃO alterar sem decisão).**
- **Cartão parcelado:** com a entrega 2, o contrato ganha o cartão parcelado pelo Asaas, ao lado da maquininha.
- **Crédito recorrente:** espera a ASA4B, que depende da resposta do Asaas sobre o token.
- **Outros pontos que leem o meio:** `BENEFIT_SAFE_METHODS`, o Empresarial (`CARD`), as mensalidades da Ortodontia e do PPR+, a renegociação, o painel do comercial e as categorias dos repasses.
- **Recomendação:** decidir depois da entrega 2.

### 19.12 Dinheiro: boleto de depósito (APROVADO o desenho pelo Jeferson em 14/11/2026, com os ajustes D, E e F; entrega própria, 1C)

**Aprovado:**
- entrega própria (1C);
- a unidade como pagadora;
- split em valor fixo;
- um boleto por depósito.

**O boleto de depósito, na entrega 1C:**
1. **"Gerar boleto de depósito"** para os recebimentos em dinheiro ainda não depositados (o caixa do dia). Valor = a soma.
   - Pela Recepcionista ou pelo Gerente, com auditoria.
2. **Pagador: a própria unidade**, com o CNPJ da conta, sem e-mail nem celular, com `notificationDisabled`.
   - O paciente nunca aparece.
   - Pessoa jurídica: boleto até R$ 500.000; pessoa física, até R$ 5.000.
   - Provado no sandbox, 8 de 8 (`scripts/asaas-prova-pagador-deposito-sandbox.mjs`).
   - **Na produção: pergunta ao Asaas (F2).**
3. **Quando o Asaas confirma:**
   - os recebimentos ficam "depositados";
   - o valor passa do Caixa para a conta Asaas (6.3.01, fora do resultado).
4. **Split em valor fixo:** retém a taxa ainda não paga daqueles recebimentos e abate a conta a pagar, sem cobrar em dobro (F1).
5. **Tarifa:** a do boleto pago.
   - Sandbox: R$ 0,99 até 10/02/2027, depois R$ 1,99.
   - Produção: a conferir (F6).
   - Emitir e cancelar é grátis.
6. **Limite (ajuste D):** confirmado; ver abaixo.
7. **Controle:**
   - painel por unidade com o dinheiro não depositado, por recebimento e por dias parado;
   - aviso ao Gerente e ao Financeiro da Franqueadora depois de **2 dias úteis**;
   - linha própria no Painel de repasses.
   - O painel começa na data em que a 4011 é ligada; o dinheiro antigo no Caixa não entra como "parado".

**Ajuste E: por que R$ 165,50 e não R$ 170,00.**
- O exemplo anterior usou as **taxas de teste do sandbox** (6,37 + 1,83 + 2,91 + 5,44 = **16,55%**), escolhidas diferentes de propósito para a prova da ASA3.
- As **taxas de produção** (18.1) são: royalty **6%**, fundo de propaganda **2%**, centro de planejamento **3%** e comercial **6%** = **17%**, todas para a conta da Franqueadora (decisão S7).
- A taxa incide sobre **o valor de cada baixa**, inclusive a parcial (`_apply_fee_split`).

**Exemplo com as taxas de produção, com um recebimento parcial:**
- **O caixa do dia:**
  - Recebimento A: parcela de R$ 700,00, paga inteira em dinheiro.
  - Recebimento B: parcela de R$ 500,00, paga **em parte**: R$ 300,00 em dinheiro. Os R$ 200,00 restantes ficam na parcela.
  - Caixa: **R$ 1.000,00**.

| Taxa | A (R$ 700,00) | B (R$ 300,00, parcial) | Total |
|---|---|---|---|
| Royalty 6% | 42,00 | 18,00 | 60,00 |
| Fundo de propaganda 2% | 14,00 | 6,00 | 20,00 |
| Centro de planejamento 3% | 21,00 | 9,00 | 30,00 |
| Comercial 6% | 42,00 | 18,00 | 60,00 |
| **Total 17%** | **119,00** | **51,00** | **170,00** |

- **Boleto de R$ 1.000,00**, com split fixo de **R$ 170,00** para a conta da Franqueadora e tarifa **T** (R$ 0,99 no sandbox; na produção, a conferir).
- **A unidade recebe R$ 1.000,00 − 170,00 − T = R$ 829,01** com T = 0,99, ou **R$ 828,01** com T = 1,99.
- **Razão da unidade:**
  - saída do Caixa de 1.000,00 e entrada na conta Asaas de 1.000,00 (fora do resultado);
  - taxa retida de 170,00 (`split_retained`);
  - tarifa T como despesa bancária.
- **Franqueadora:** receita de 170,00 (`split_retained_revenue`).
- **Conta a pagar de taxa da unidade:** 170,00 a menos. **Total cobrado: 170,00, uma vez só.**
- **Os R$ 200,00 restantes de B:** quando forem recebidos, geram mais R$ 34,00 de taxa, cobrados nessa baixa e em nenhuma outra.

**Ponto F1: a cobrança mensal (ASA6) com um boleto de depósito aberto.**
- **Regra:** cada taxa de cada recebimento tem **um dono só** de cada vez. O banco grava a situação dela:

| Situação da taxa | Quem cobra |
|---|---|
| **a pagar** | entra na próxima cobrança mensal |
| **no depósito** (boleto de depósito aberto) | o split do boleto; a cobrança mensal **não** a inclui |
| **retida** (boleto pago) | já paga, não entra em mais nada |
| **faturada** (já está numa cobrança mensal) | a cobrança mensal; o boleto de depósito **não** a inclui no split |

- **Como cada caso termina:**
  - Boleto de depósito vencido ou cancelado: a taxa volta de "no depósito" para "a pagar" e entra na próxima cobrança mensal, com o mês de origem.
  - A troca de situação é feita no banco, numa transação só, com a linha travada, e o ensaio confere a corrida (boleto e fechamento ao mesmo tempo).
- **A conta, com as taxas do exemplo:**
  - 30/11: caixa de R$ 1.000,00 → taxa R$ 170,00 → boleto de depósito gerado → a taxa fica "no depósito".
  - 01/12: a ASA6 fecha novembro. As taxas a pagar de novembro somam R$ 2.000,00, mais os R$ 170,00 do depósito. **A cobrança mensal sai de R$ 2.000,00**, sem os 170,00.
  - 02/12: o boleto é pago → R$ 170,00 retidos pelo split → a taxa fica "retida". **Total cobrado: 2.000,00 + 170,00, uma vez cada.**
  - Se, no lugar disso, o boleto vencer e for cancelado em 05/12: os R$ 170,00 voltam a "a pagar" e entram na cobrança de dezembro como "taxa de novembro (depósito não pago)".
  - **Caso inverso:** o dinheiro de 30/11 só é depositado em 03/12, depois do fechamento. Os 170,00 estavam "a pagar" em 01/12 e foram **faturados** na cobrança mensal. O boleto de 03/12 sai **sem split** desses 170,00, e a unidade recebe R$ 1.000,00 − T.
- Enquanto a ASA6 não existe, vale o mesmo para a conta a pagar de hoje: o split só retém taxa de conta a pagar ainda aberta, e a conta a pagar cai no mesmo valor.

**Limite do pagamento em dinheiro (ajuste D): CONFIRMADO na norma.**
- **Resolução CMN 4.648, de 28/03/2018** (DOU de 02/04/2018). Texto lido no original do Banco Central; a consulta de normativos do BC mostra "não revogada".
  - **Art. 1º:** as instituições financeiras não podem receber, a partir de 28/05/2018, boleto de valor **igual ou superior a R$ 10.000,00** pago com dinheiro em espécie.
  - **Parágrafo único:** boleto **abaixo** de R$ 10.000,00 em espécie só pode ser recusado se houver **indício de tentativa de burlar** essa proibição.
- **Regra no riSZon:**
  - **Nenhum boleto de depósito de R$ 10.000,00 ou mais.** O banco recusa a criação.
  - O caixa a depositar chegou a R$ 10.000,00 → aviso ao **Gerente** e ao **Financeiro da Franqueadora**. A tela diz o que fazer:
    - depositar o dinheiro **na agência, direto na conta bancária da unidade** (depósito em conta não é pagamento de boleto);
    - registrar o depósito com o comprovante (**"Registrar depósito"**, o mesmo da entrega 1);
    - as taxas desses recebimentos seguem para a cobrança mensal da unidade (ASA6), sem split.
  - **Não quebrar:** o riSZon nunca divide o caixa em vários boletos, e o banco recusa um segundo boleto de depósito com recebimentos do mesmo dia enquanto houver outro aberto. Dividir para ficar abaixo de R$ 10.000,00 é exatamente o "indício de burlar" do parágrafo único.
  - Continua o aviso **"pague na agência, não na lotérica"** acima de R$ 5.000,00.
  - O depósito é **diário**. O aviso de dinheiro parado continua em **2 dias úteis**, e o depósito diário mantém o caixa longe do limite.

**Ponto F2: a unidade como pagadora na produção.**
- O sandbox aceitou. A produção pode recusar, ou a área de risco pode estranhar, uma cobrança em que o pagador é o próprio dono da conta.
- **Pergunta para o Jeferson enviar ao Asaas:**

> Somos uma rede de clínicas em que cada unidade tem a sua própria conta Asaas, no CNPJ da unidade (conta vinculada), operada pelo nosso sistema pela chave de API, com autorização do franqueado. Cada unidade recebe pagamentos em dinheiro no balcão e precisa levar esse dinheiro à sua conta Asaas. Queremos emitir, uma vez por dia, um boleto na conta da unidade em que o **pagador é a própria unidade** (o mesmo CNPJ titular da conta), sem notificações (`notificationDisabled`), com split para a conta da franqueadora, e pagá-lo em dinheiro na agência ou na lotérica. Perguntas: (1) Na produção, a API aceita cobrança em que o CPF/CNPJ do pagador é o do titular da conta? (2) Esse uso (depósito do próprio caixa por boleto) é permitido pelos termos e pela análise de risco do Asaas, ou pode gerar bloqueio da conta? (3) O valor recebido cai como receita de cobrança normal, com a tarifa de boleto pago da nossa conta? (4) Se não for permitido, qual é o meio recomendado pelo Asaas para levar dinheiro em espécie para a conta (depósito, Pix a partir de outra conta, outro produto)?

- **Se a resposta for "não":** a 1C não sai como boleto.
  - O dinheiro é depositado na **conta bancária da unidade**, e o Gerente registra o depósito com o comprovante (entrega 1).
  - As taxas desses recebimentos seguem para a cobrança mensal (ASA6), sem split.
  - Não recomendo um "cadastro interno" pessoa física: o boleto ficaria limitado a R$ 5.000 e poria o CPF de alguém num pagamento que não é dele.

**Ponto F3: isolamento do boleto de depósito.**
- **Tipo próprio de cobrança** (`deposito_caixa`), sem parcela de paciente e sem venda.
- Não gera nota fiscal (a nota já é do atendimento), selo de atraso, multa, juros, desconto ou aviso: o cadastro tem `notificationDisabled`, e a cobrança nasce sem multa, sem juros e sem desconto.
- **Não fecha venda** (D21).
- **Não é receita nova:** no razão é transferência do Caixa para a conta Asaas (6.3.01, fora do resultado). Só a tarifa é despesa bancária.
- **Não aparece** na lista de recebíveis de pacientes, na régua, no Painel de recebíveis, nas Cobranças da venda nem na ficha. Aparece só no painel do dinheiro e no Painel de repasses, em linha própria.
- O ensaio confere cada um desses pontos.

**Ponto F4: boleto de depósito vencido sem pagamento.**
- **Vencimento:** no próximo dia útil.
- Se não foi confirmado até **3 dias úteis depois do vencimento** (o prazo da compensação do boleto), o riSZon:
  1. confere a situação no Asaas;
  2. se continua não pago, **cancela sozinho**;
  3. os recebimentos voltam a "não depositado";
  4. a taxa reservada volta a "a pagar" (19.12 item 4).
- Se o Asaas confirmar depois de cancelado (pago no último minuto), o aviso do pagamento é tratado: o depósito é registrado, e o Financeiro é avisado para conferir.
- O dinheiro parado continua contando dias desde o recebimento, não desde o boleto: o aviso de 2 dias úteis não "zera" com um boleto vencido.

**Ponto F5: "Registrar depósito" à mão, na entrega 1.**
- **A transferência entre contas do Financeiro NÃO serve como está** (conferido):
  - Ela só nasce de uma **linha do extrato importado** na Conciliação (`transfer_bank_transaction_with_cash_box`, 0317), marcando "É com o Caixa".
  - Não tem comprovante.
  - Não diz **quais** recebimentos foram depositados: move um valor solto.
  - A Recepção não a vê; quem a usa é o Admin Master, o Financeiro da Franqueadora e o Gerente.
- **Proposta: "Registrar depósito" no painel do dinheiro.**
  1. O **Gerente** (também o Financeiro da Franqueadora e o Admin Master) escolhe os recebimentos em dinheiro que foram depositados.
  2. Informa a data, a conta bancária da unidade e o **comprovante**, obrigatório: foto ou PDF, guardado em pasta privada, como os anexos de hoje.
  3. O riSZon lança a transferência do Caixa para o banco (6.3.01, fora do resultado), marca os recebimentos como "depositados" e registra na auditoria.
  4. O valor depositado precisa ser igual à soma escolhida; diferença só com justificativa.
- **Quando o extrato do banco for importado,** a Conciliação reconhece a linha como esse depósito e só a liga a ele, **sem lançar a transferência de novo**. O ensaio confere que o mesmo dinheiro não sai do Caixa duas vezes.
- **Desfazer:** só o Gerente e o Admin Master, com motivo. Os recebimentos voltam a "não depositado".
- As taxas desses recebimentos seguem **a pagar**, para a cobrança mensal (sem split).

**Ponto F6: tarifa de boleto da produção.**
- Não consigo ler: a chave de produção só existe a partir da ASA7.
- **Conferência do Jeferson antes da 1C:** no painel do Asaas da produção, Minha conta → Taxas → "Boleto pago". Ou a pergunta vai junto com a do F2.
- A 1C não começa sem esse valor anotado aqui.

**⛔ A 1C CONTINUA BLOQUEADA (registro de 15/11/2026, decisão do Jeferson):**
- Ela só começa com **as duas respostas** anotadas aqui:
  - **F6:** a tarifa de "Boleto pago" no painel de produção de **Londrina e de Cambé**. O Jeferson vai olhar e passar os valores.
  - **F2:** a resposta do Asaas sobre a unidade como pagadora (pergunta 11 da lista em `docs/asaas/perguntas-ao-asaas.txt`).
- A migração **4016 fica reservada** para ela.
- Enquanto isso, a próxima entrega é a da renegociação (4017, seção 19.28).

### 19.13 Nova ordem das entregas e das migrações (ajuste A, APROVADA)

**Pedido:** o cartão parcelado pelo Asaas vem logo depois da entrega 1, antes da renegociação. Até ele estar pronto e aprovado, a maquininha continua na venda direta **só para o cartão parcelado**.

| Ordem | Entrega | Antes | O que entrega | Migração |
|---|---|---|---|---|
| 1 | **1** | 1 | Meio por parcela (Asaas, dinheiro, permuta e, provisório, maquininha só no cartão parcelado); permuta; dinheiro no Caixa; painel do dinheiro parado; "Registrar depósito"; troca de meio (19.11). | **4011** |
| 1 | **1** | 1 | Gatilhos: cobrança na assinatura (ZapSign) e na venda direta, a rotina da proposta A, o envio e o reenvio, as Cobranças da venda, a tabela de rodadas, o 2º disparo e o vigia. | **4012** |
| 2 | **2, cartão parcelado** | 3 | Cartão parcelado pelo Asaas (parcelamento do Asaas, split por parcela, prova das datas de crédito da seção 17). Ao ser aprovado, a **chave da rede "maquininha na venda direta" é desligada**: a venda direta nova deixa de oferecer a maquininha. | **4013** |
| 3 | **1B, forma 2** | 1B | "Todos os boletos agora", com o cadastro do carnê e a página da lista. Depende da prova com envio real (19.15). | **4014** |
| 4 | **1C, boleto de depósito** | 1C | O dinheiro vai à conta Asaas por boleto, com split da taxa. Depende das respostas do Asaas (19.12, F2 e F6). | **4015** |
| 5 | **3, renegociação** | 2 | Renegociação assinada pela ZapSign. | **4016** |
| 6 | **4, mensalidades** | 4 | PPR+ e Ortodontia perto do vencimento. | **4017** |
| 7 | **5, reemissão** | 5 | Cobrança paga por fora volta ao Asaas. | **4018** |
| 8 | **6, distrato** | 6 | Distrato com checklist. | **4019** |

**Por que a entrega 1 tem duas migrações:**
- A 4011 (meios) é a base de tudo e pode ser testada sozinha na tela, sem Asaas.
- A 4012 (gatilhos) depende dela.
- Ambas sobem juntas para a produção, numa entrega só, com um teste só.

**O cartão parcelado na venda direta, nesse meio-tempo:**
- **Na entrega 1:** "Cartão parcelado (maquininha)" é o único caso de maquininha na venda direta nova.
  - O adquirente é gravado só nessas parcelas.
  - A baixa à mão aceita cartão parcelado só nelas.
  - Todo o resto já segue a regra nova.
- **Na entrega 2:** o cartão parcelado passa a sair pelo Asaas.
  - Depois do teste e da aprovação do Jeferson, o Admin Master desliga a chave.
  - As vendas antigas na maquininha continuam como estão até a última parcela.
- **No contrato de tratamento:** a entrega 2 também oferece o cartão parcelado pelo Asaas, **ao lado** da maquininha. Tirar a maquininha do contrato continua sendo decisão própria (19.11).

### 19.14 Agendador do banco na produção: o `pg_net` (ajuste G, APROVADO; instalação só com o "pode" na hora)

**Situação:** a produção tem o `pg_cron` e **não tem** o `pg_net` (conferido pelo Jeferson). Nada é instalado na produção sem a aprovação dele na hora.

**O passo (no dia da entrega, com o "pode" do Jeferson):**
1. No SQL Editor da produção: `create extension if not exists pg_net;`
   - O mesmo pode ser feito pelo painel: Database → Extensions → `pg_net` → Enable.
2. Conferência: `select extname, extversion from pg_extension where extname = 'pg_net';` → uma linha.
3. Só depois disso a migração da entrega cria as rotinas do `pg_cron` que chamam o endereço da aplicação.
   - A migração **não instala** a extensão. Se o `pg_net` faltar, ela para com um erro claro, sem criar nada pela metade.

**O risco:**
- O `pg_net` cria o esquema `net` e um processo do banco que faz as chamadas HTTP em segundo plano. As respostas ficam guardadas por 6 horas e depois são apagadas sozinhas.
- Ele é uma extensão oficial do Supabase, a mesma que os "Database Webhooks" usam.
- **Não mexe** em nenhuma tabela, regra ou função do riSZon.
- O uso é pequeno: algumas chamadas por dia.
- O que precisa de cuidado é a **senha da chamada**:
  - gerada pelo próprio banco e guardada no **Vault**;
  - ninguém a vê nem a copia;
  - a aplicação confere a mesma senha, lida do Vault pelo servidor;
  - a resposta da chamada não guarda dado de paciente.

**Como desfazer:**
1. Tirar as rotinas: `select cron.unschedule(jobname) from cron.job where jobname like 'risarte-gateway-%';`
2. Remover a extensão: `drop extension pg_net;`
   - Apaga o esquema `net` e as chamadas na fila.
   - Nenhum dado do riSZon é perdido.
3. O cron da Vercel continua sozinho, como hoje.

**Continuam valendo:**
- **Segredo no Vault:** a senha da chamada do banco para a aplicação e a chave do serviço de e-mail ficam no Vault. Nenhuma fica no código, no GitHub ou em log.
- **Vigia separado:** é só banco (`pg_cron`). Não chama a aplicação e não depende da Vercel.
- **Aviso por e-mail fora do aplicativo:**
  - Hoje o e-mail sai pela Resend, a partir da aplicação, na Vercel. Se a Vercel cair, o aviso no sino do riSZon ninguém vê e o e-mail da aplicação não sai.
  - Por isso o vigia manda o e-mail **direto do banco para a Resend, pelo `pg_net`**, sem passar pela Vercel.
  - A chave da Resend precisa estar no Vault: o Jeferson a grava ele mesmo no SQL Editor (`select vault.create_secret(...)`), sem mostrá-la a ninguém.
  - Sem o `pg_net`, o vigia só consegue avisar dentro do aplicativo.
- **O segundo disparo cobre também:**
  - a fila do split e a virada do dia das campanhas (`gateway-split-diario`): 2º disparo às 01:35;
  - a verificação das contas (`gateway-accounts`): 2º disparo às 08:10;
  - a criação das cobranças da proposta A: 2º disparo às 09:30.
  - A fila da régua não ganha 2º disparo, porque roda a cada 10 minutos; o vigia avisa se ficar 1 hora sem rodada.
  - Os horários estão em Brasília.

### 19.15 Prova com envio real (autorizada pelo Jeferson em 14/11/2026, com condições)

**Condições:**
- Só para o e-mail do Jeferson, sem celular.
- Aviso antes de disparar, e espera do "pode" dele.

**O que prova:**
- O cadastro do carnê (19.10 item 2): um cadastro com o aviso "cobrança criada" desligado não manda esse aviso.
- 19.1 item 1: o "cobrança criada" sai na hora, mesmo com vencimento distante.

**Onde:** conta sandbox de Londrina. O e-mail vem do Asaas em nome dela.

**Como:**
1. **Pagador de controle**: e-mail do Jeferson, sem celular.
   - Só o aviso "cobrança criada" por e-mail fica ligado; os demais avisos, desligados.
   - Uma cobrança de boleto de **R$ 5,00**, com vencimento daqui a 45 dias.
2. **Cadastro do carnê**: mesmo e-mail e mesmo CPF de teste do pagador de controle.
   - "Cobrança criada" desligado, e-mail e SMS.
   - Os demais avisos ficam como a régua, mas não disparam na janela da prova: o vencimento é daqui a 45 dias e o primeiro lembrete é aos 30 dias, no máximo.
   - Três cobranças de boleto: **R$ 5,01**, **R$ 5,02** e **R$ 5,03**, com vencimento daqui a 45, 75 e 105 dias.
3. **Espera de 30 minutos.** O Jeferson confere a caixa de entrada e o spam.
4. **Limpeza:**
   - os dois cadastros recebem `notificationDisabled` antes de qualquer remoção;
   - depois, as quatro cobranças são removidas;
   - o script confere que a remoção aconteceu.

**O que o Jeferson deve receber: 1 e-mail.**
- O aviso de nova cobrança de **R$ 5,00**, de Londrina (Teste).

**O que NÃO deve receber:**
- nenhum e-mail de **R$ 5,01**, **R$ 5,02** ou **R$ 5,03**;
- nenhum lembrete de vencimento, de vencida ou de pagamento;
- nada no celular.

**Resultado:**
- **Passou:** chegou exatamente o de R$ 5,00, e nenhum dos outros três em 30 minutos.
- **Falhou:**
  - chegou algum dos outros três → o cadastro do carnê **não** serve, e a forma 2 volta para decisão;
  - não chegou nem o de R$ 5,00 → a prova não vale (envio do sandbox), e repete com o "pode" do Jeferson.

**Fora da conta:** mensagens do Asaas sobre a própria conta (não de cobrança), se houver.

**Ensaio sem envio (14/11/2026):**
- Script: `scripts/asaas-prova-envio-real-sandbox.mjs --ensaio`.
- Resultado: **3 de 3**.
- O que confirmou:
  - os dois cadastros nascem sem celular nem telefone;
  - no controle, só "cobrança criada" fica ligado, e só por e-mail;
  - no carnê, "cobrança criada" fica desligado.
- O ensaio usou um e-mail example.com e não criou cobrança, então nada foi enviado.
- O disparo real (`--disparar`) espera o "pode" do Jeferson.

### 19.16 APROVAÇÃO da revisão (Jeferson, 14/11/2026)

- **Aprovadas as seções 19.11 a 19.15:**
  - venda direta;
  - desconto à vista;
  - troca de meio e fechamento da venda;
  - boleto de depósito com os pontos F1 a F6;
  - nova ordem das entregas;
  - agendador do banco;
  - prova com envio real.
- O Jeferson respondeu "segue" à pergunta "aprova a revisão de 19.11 a 19.15, ou tem ajustes?".
- **Continuam dependendo do Jeferson na hora:**
  - o "pode" do disparo real (19.15);
  - a instalação do `pg_net` na produção (19.14);
  - a migração no SQL Editor.
- **Continuam dependendo do Asaas:**
  - a pergunta F2;
  - a tarifa F6, que é condição da 1C.
- **A construção começa pela 4011** (entrega 1, parte 1).

**Resultado da prova com envio real (14/11/2026):**
- **Disparo:** às 18:24:44, com o "pode" do Jeferson.
- **O que chegou:** só o e-mail de **R$ 5,00** (controle). Nenhum de R$ 5,01, 5,02 ou 5,03 (carnê).
- **Limpeza:** às 18:26:43, 5 de 5. Os cadastros foram calados e depois as cobranças e os cadastros foram removidos.
- **⚠️ Janela observada: ~2 minutos, e não os 30 previstos.**
  - A resposta do Jeferson chegou cedo, e a limpeza rodou sem conferir o horário.
  - **O que a prova mostra mesmo assim:**
    - o aviso de criação sai em menos de 2 minutos, com vencimento a 45 dias (confirma 19.1 item 1);
    - no mesmo intervalo, o cadastro do carnê não mandou nada.
  - **Por que o resultado vale para o carnê:**
    - no cadastro do carnê, o aviso nasce desligado e nunca é religado;
    - mesmo que o Asaas use uma fila que só olha a configuração na hora de enviar, ela encontraria o aviso desligado;
    - o risco de fila era do caminho "desligar, criar e religar", descartado em 19.10.
  - **Se o Jeferson quiser a janela completa:** repetir com o mesmo script e limpar só depois de 30 minutos.
- **Conclusão:** o cadastro do carnê serve para a forma 2 (entrega 1B, migração 4015). **Prova aceita pelo Jeferson** (14/11/2026); em 15/11/2026, ele conferiu a caixa de entrada e o spam mais de 7 horas depois do disparo: nenhum dos 3 e-mails do carnê chegou (19.27).

### 19.17 Construção da entrega 1, parte 1 (4011), em 14/11/2026

**Situação:**
- Construída, aplicada no treino e enviada ao projeto de teste.
- A produção espera a parte 2 (4012): as duas sobem juntas, com um teste só (19.13).

**Provas:**
- **Ensaio no treino** (`scripts/asaas-ensaio-asa4-entrega1-meios.mjs`): **60 de 60**, numa transação desfeita.
- **Provado quebrando:**
  - `--quebrar=fechamento`: 6 falhas;
  - `--quebrar=permuta`: 6 falhas.
- **Testes:** 26 novos (`asaas-asa4-entrega1-meios.test.ts`).
- **Bateria:** `npm test` (com as réguas de auditoria e de tema escuro), lint e `npm run verificar` passaram.

**O que entrou:**
- Venda direta nova (`method_rule = 'asa4'`):
  - meio por parcela, com a coluna "Como paga";
  - à vista em Pix, dinheiro ou permuta;
  - depósito à vista e crédito recorrente recusados;
  - maquininha só no cartão parcelado, pela chave da rede;
  - adquirente só nessa parcela.
- Baixa à mão na venda nova só em dinheiro ou permuta (e cartão parcelado na parcela de maquininha).
- A baixa em dinheiro ou permuta **fecha a venda** (origem "balcão" ou "permuta"). Sem contrato assinado, é recusada.
- A baixa em dinheiro **cancela antes** a cobrança ativa no Asaas e é recusada se a cobrança já foi paga lá.
- **Troca de meio** ("Trocar meio" na ficha):
  - para permuta, só o Gerente ou o Admin Master, com descrição;
  - para Pix, boleto ou cartão, a cobrança é gerada na hora.
- **Permuta:**
  - entra na conta "Permutas";
  - fica **fora do fluxo de caixa, do saldo e da conciliação**;
  - não leva cota de benefício;
  - tem categoria própria e lista "Permutas do período" nos Repasses.
- **Dinheiro no caixa** (Financeiro → Dinheiro no caixa):
  - os recebimentos não depositados, com a marca "parado" depois de 2 dias úteis;
  - aviso diário pelo `pg_cron` (09:00) ao Gerente e ao Financeiro da Franqueadora;
  - "Registrar depósito" com comprovante obrigatório (pasta privada `depositos`) e motivo para diferença;
  - "Desfazer" pelo Gerente ou Admin Master, com motivo; recusado se já conciliado.
  - A tela avisa "agência" a partir de R$ 10.000 (Resolução CMN 4.648/2018) e "prefira a agência" acima de R$ 5.000.

**Decisões de construção, para o Jeferson conferir no teste:**
1. O cancelamento automático da cobrança na baixa em dinheiro vale para **qualquer** parcela com cobrança no Asaas, não só para a venda nova. Antes era preciso clicar em "Recebeu no balcão".
2. O fechamento pela baixa em dinheiro ou permuta vale para **toda** venda direta e todo contrato aceito.
3. Nas vendas antigas, a permuta também pode ser registrada, pelo Gerente ou pelo Admin Master, com descrição.
4. **Pagamento parcial em dinheiro de parcela que estava no Asaas:** a cobrança é cancelada, e o restante fica na parcela.
   - Na parte 1, a cobrança nova do restante sai pelo botão "Gerar cobrança no Asaas".
   - Na parte 2, sai sozinha (na hora, se vence dentro do prazo, ou pela rotina).
5. A tela "Dinheiro no caixa" fica no módulo Financeiro: Gerente, Financeiro da Franqueadora e Admin Master. A Recepção registra o dinheiro na ficha, como hoje.
6. A chave "maquininha no cartão parcelado" e o prazo do dinheiro parado já existem no banco (`sale_method_settings`), mas ainda **sem tela**. A chave só é desligada na entrega 2, e a tela entra com ela.

### 19.18 Construção da entrega 1, parte 2 (4012), em 14/11/2026

**Situação:**
- Construída, aplicada no treino e enviada ao projeto de teste, junto com a parte 1.
- **Versão:** core 0.449.0, Asaas 0.10.0.

**Provas:**
- **Ensaio no treino** (`scripts/asaas-ensaio-asa4-entrega1-gatilhos.mjs`): **44 de 44**, numa transação desfeita.
- **Provado quebrando:**
  - `--quebrar=marca`: 6 falhas;
  - `--quebrar=cancelada`: 1 falha.
- **O 2º disparo foi provado no ensaio criando o `pg_net` dentro da transação e desfazendo depois.** O treino continua sem o `pg_net`.
- **Testes:** 20 novos (`asaas-asa4-entrega1-gatilhos.test.ts`). A bateria inteira, o lint e o `npm run verificar` passaram.

**O que entrou:**
- **A marca da venda** (`sale_auto_charges`, uma por venda):
  - nasce quando o contrato é assinado (ZapSign ou papel) ou quando a venda direta nova é marcada como assinada;
  - só se a unidade já estava **ligada**. Venda assinada antes continua manual.
- **Proposta A:**
  - na hora, nascem as parcelas que vencem dentro do prazo (15 dias);
  - as seguintes nascem pela rotina (Vercel às 07:00; banco às 09:30, com o `pg_net`).
  - Contrato: boleto e Pix. Venda direta nova: boleto, Pix e cartão à vista.
  - Cobrança cancelada à mão não volta sozinha. O restante de um pagamento parcial em dinheiro volta.
- **Limite diário:** lido antes de criar (`GET /payments/limits`), com reserva de 10% (no mínimo 20) para a emissão manual. A rotina para depois de 3 erros seguidos na mesma conta.
- **Rodadas** gravadas (cobranças, split diário, contas, régua), lista de pendências com o motivo e "Rodar agora", na tela **Financeiro → Cobranças automáticas**.
- **Vigia** só no banco, de hora em hora.
- **Segundo disparo:**
  - `routine_second_dispatch_enable()` cria as rotinas onde o `pg_net` existe;
  - a senha é gerada no Vault e conferida pelo servidor;
  - o endereço da aplicação é configurado na tela.
- **Cobranças da venda:**
  - "Enviada pelo Asaas", "Aberta pelo pagador" e o registro dos envios;
  - avisos de link não enviado (régua desligada) e de primeira cobrança não aberta (régua ligada).

**O que falta antes da produção:**
1. **Teste do Jeferson no projeto de teste.** Para não enviar nada a ninguém:
   - ligar Londrina em Financeiro → Cobranças automáticas;
   - usar uma venda direta nova de um cliente com CPF e **sem** e-mail e celular.
2. **Na produção, nesta ordem:**
   1. a 4011;
   2. a 4012;
   3. o `main`.
3. **Endereço da aplicação e `pg_net`:**
   - o endereço só vale com o `pg_net`;
   - o `pg_net` da produção só com o "pode" do Jeferson (19.14), e depois `select public.routine_second_dispatch_enable();`.

**Prova de ponta a ponta no sandbox (14/11/2026, a pedido do Jeferson): 3 de 3, nada enviado a ninguém.**
- **Teste:** `src/lib/__tests__/asaas-asa4-entrega1.integracao.test.ts`, com `ASAAS_INTEGRACAO=sim`, banco de treino, conta sandbox de Londrina.
- **Pagador:** um cliente novo, com CPF de teste gerado na hora, **sem e-mail e sem celular**. O Asaas não tinha para onde mandar.
- **O que confirmou:**
  - o caminho real do servidor (`criarCobrancasAutomaticas` → `_charge_prepare_system` → `emitirNoAsaas`) criou no Asaas **só as 2 parcelas do prazo** (boleto em 5 dias e Pix em 10 dias); a de 40 dias ficou agendada;
  - cada uma com a referência do riSZon (`externalReference`), origem "venda_direta", sem usuário;
  - nenhuma marcou "Enviada pelo Asaas", porque o pagador não tinha contato;
  - **rodar de novo não criou nada** (idempotente);
  - as rodadas ficaram gravadas (origem "gatilho");
  - o limite diário foi lido antes (`GET /payments/limits`, 200).
- **Limpeza:** todas as cobranças da prova foram apagadas no Asaas (6 de 6, em 3 execuções), e a chave da unidade voltou como estava (desligada). Ficaram no treino 3 vendas de prova canceladas e 3 clientes "Prova ASA4 sem contato".
- ⚠️ **O sandbox do Asaas falhou hoje no QR Code do Pix para QUALQUER cobrança, inclusive uma antiga de 11/11:** "Ocorreu um erro desconhecido", depois de 30 segundos.
  - A cobrança Pix nasce assim mesmo, com o link da fatura (o paciente paga por ele), mas sem o "copia e cola".
  - É o comportamento da emissão de sempre (ASA1), não da 4012.
  - **Proposta para depois:** a rotina de 10 minutos tenta buscar de novo o QR Code que faltou.

### 19.19 Entrega 2 — cartão parcelado pelo Asaas: PLANO REVISADO (14/11/2026; APROVADO pelo Jeferson com ressalvas — 19.20)

**Aprovado pelo Jeferson (14/11/2026):**
- a prova com envio real, só para o e-mail dele, sem celular, num 3×, com aviso antes e o "pode" na hora (19.19.8);
- o meio separado da maquininha (`cartao_parcelado_asaas`);
- cancelar ou estornar só o parcelamento inteiro nesta entrega, com o ajuste E (19.19.5).

#### 19.19.1 O que o sandbox mostrou

Primeira prova (`scripts/asaas-prova-cartao-parcelado-sandbox.mjs`), que fecha a pendência da seção 17:

| Pergunta | O que o Asaas fez |
|---|---|
| Valor de cada parcela (3× de R$ 150,01) | R$ 50,00, R$ 50,00 e **R$ 50,01**: a sobra fica na **última** |
| Vencimentos | Mês a mês, no mesmo dia, a partir do 1º vencimento |
| Situação depois do pagamento | As parcelas ficam **confirmadas no mesmo dia** (o cartão é cobrado uma vez) |
| Crédito | **Mês a mês**, cerca de 30 dias depois de cada vencimento |
| Split | **Em cada parcela**, sobre o líquido dela, creditado com a parcela |
| Cancelar antes de pagar | `DELETE /installments/{id}` apaga o parcelamento inteiro |
| Estorno depois de pago | `POST /installments/{id}/refund`: todas as parcelas ficam estornadas |

**Prova da tarifa** (`scripts/asaas-prova-tarifa-parcelado-sandbox.mjs`, ajuste A):
- 3×, 6×, 12× e 21× de R$ 3.000,00, todos pagos com o cartão de teste;
- 8 parcelamentos, todos estornados no fim; pagador sem contato, apagado no fim.

**Prova do cartão recusado** (`scripts/asaas-prova-cartao-recusado-sandbox.mjs`): ver 19.19.7.

#### 19.19.2 Ajuste A — a conta do split no parcelado

**A parte fixa da tarifa (R$ 0,49) sai UMA vez por parcelamento, rateada entre as parcelas.** Medido no sandbox:

| Parcelamento | Soma das tarifas medida | Se a parte fixa saísse uma vez | Se saísse em cada parcela |
|---|---|---|---|
| 3× | R$ 75,18 | R$ 75,19 | R$ 76,17 |
| 6× | R$ 75,18 | R$ 75,19 | R$ 77,64 |
| 12× | R$ 90,12 | R$ 90,19 | R$ 95,58 |
| 21× | R$ 98,92 | R$ 99,19 | R$ 108,99 |

**A regra exata, conferida centavo a centavo nas 42 parcelas.** Para a parcela de valor **V**, num parcelamento de **n** parcelas, com a tarifa da faixa **a% + b**:

- tarifa da parcela = **a × V cortado no centavo + b ÷ n cortado no centavo**;
- líquido da parcela = V − tarifa da parcela.
- Exemplo, 3× a 2,49% + R$ 0,49: R$ 24,90 + R$ 0,16 = R$ 25,06 → líquido R$ 974,94.

**O Método B no parcelado.** É a fórmula da 18.2, com a parte fixa da parcela no lugar de b. A mesma entrada vale para todas as parcelas.
- `percentualValue` = **q = p ÷ (1 − a)**, cortado em 4 casas;
- `fixedValue` = **F = q × (b ÷ n cortado no centavo)**, cortado no centavo;
- o Asaas transfere, em cada parcela: F + q × líquido da parcela.

**A tabela pedida** (R$ 3.000,00, 17% para a franqueadora):
- as tarifas são as **cheias** do Asaas, que valem na produção sem promoção: 3,49% (2× a 6×), 3,99% (7× a 12×) e 4,29% (13× a 21×), sempre + R$ 0,49;
- a mesma conta com a promoção do sandbox (2,49%, 2,99% e 3,29%) **deu exatamente o que o Asaas cobrou e mandou para a franqueadora** em cada parcela.

| Parcelas | Valor da parcela | Tarifa da parcela | Líquido | q / F | A franqueadora recebe | 17% da parcela | Diferença (a favor da unidade) |
|---|---|---|---|---|---|---|---|
| 3× | R$ 1.000,00 | R$ 35,06 | R$ 964,94 | 17,6147% / R$ 0,02 | R$ 169,99 | R$ 170,00 | R$ 0,01 |
| 6× | R$ 500,00 | R$ 17,53 | R$ 482,47 | 17,6147% / R$ 0,01 | R$ 84,99 | R$ 85,00 | R$ 0,01 |
| 12× | R$ 250,00 | R$ 10,01 | R$ 239,99 | 17,7064% / R$ 0,00 | R$ 42,49 | R$ 42,50 | R$ 0,01 |
| 21× (1ª a 20ª) | R$ 142,85 | R$ 6,14 | R$ 136,71 | 17,7619% / R$ 0,00 | R$ 24,28 | R$ 24,28 | R$ 0,00 |
| 21× (21ª, com a sobra) | R$ 143,00 | R$ 6,15 | R$ 136,85 | 17,7619% / R$ 0,00 | R$ 24,30 | R$ 24,31 | R$ 0,01 |

- **Diferença:** de R$ 0,00 a R$ 0,01 por parcela, sempre a favor da unidade, dentro da tolerância de R$ 0,10 (S5). Medido no sandbox: o mesmo, nas 42 parcelas.
- **Custo da tarifa para a unidade em R$ 3.000,00:**

  | Parcelas | Com a tarifa cheia | Com a promoção do sandbox |
  |---|---|---|
  | 2× a 6× | R$ 105,18 | R$ 75,18 |
  | 12× | R$ 120,12 | R$ 90,12 |
  | 21× | R$ 128,95 | R$ 98,92 |

**De onde vêm as tarifas por faixa e onde ficam:**
- vêm da consulta de tarifas de cada conta no Asaas (`GET /myAccount/fees`, campos `upToSixInstallmentsPercentage`, `upToTwelveInstallmentsPercentage`, `upToTwentyOneInstallmentsPercentage`, as promoções `discount…` com `discountExpiration` e a parte fixa `operationValue`);
- ficam gravadas em `acquirer_rates`, por faixa (2–6, 7–12, 13–21), com a vigência: a promoção até o fim, e a cheia a partir do dia seguinte;
- aparecem na **Central → aba Conta e tarifas → "Tarifas do Asaas por meio de pagamento"** e em **Financeiro → Adquirentes**;
- ninguém digita: a Central lê da conta.
- **A tarifa que vale:** a da data da **aprovação do cartão**, porque o Asaas cobra o parcelamento inteiro de uma vez. Se a promoção acabar entre a criação e o pagamento, vale a proteção da 18.2: a menor parte percentual. A diferença fica a favor da unidade e cai na S5.
- ⚠️ **As tarifas reais de cada unidade na produção** só aparecem depois que a conta dela for lida pela Central. Os números cheios acima são os da tabela pública do Asaas.

#### 19.19.3 Ajuste B — a mensageria

O sandbox não mostrou nenhuma cobrança de mensageria: os pagadores não tinham contato, então nada foi enviado. A documentação pública só diz que o pacote de e-mail e SMS é descontado depois que o cliente paga. Ela **não diz**:
- se a mensageria sai uma vez ou por parcela;
- se entra no líquido usado no split.

**Na prova com envio real (19.19.8) eu meço três coisas:**
- o líquido de cada parcela contra a regra da 19.19.2;
- os lançamentos da conta (`GET /financialTransactions`), à procura da tarifa de mensageria;
- se ela aparece uma vez ou em cada parcela.

**O que muda conforme o resultado:**
- **Se a mensageria sair por parcela:**
  - o cartão parcelado usa sempre o **cadastro sem avisos** (o do carnê, 19.10 item 2);
  - o link vai **uma vez**, por quem fechou a venda (Cobranças da venda);
  - o comprovante ao paciente é o **do riSZon**.
- **Se sair uma vez:** o parcelamento usa o cadastro normal, com a régua da unidade.
- **Se o sandbox não cobrar mensageria:** eu digo isso, e o cartão parcelado fica no cadastro sem avisos até a resposta do Asaas. É o lado seguro: nunca se paga a mensageria em dobro.
  - **Pergunta para o Asaas:** "No parcelamento no cartão de crédito (`installmentCount`), a tarifa de mensageria (e-mail/SMS, R$ 0,99) é cobrada uma vez por parcelamento ou em cada parcela? Ela é descontada do `netValue` da parcela, e por isso entra na base do split, ou sai à parte do saldo da conta?"

#### 19.19.4 Ajuste C — a taxa das parcelas ainda não creditadas

**O problema:**
- as parcelas recebem a baixa todas juntas, na aprovação do cartão;
- o split só retém a taxa no crédito de cada uma, mês a mês;
- hoje a baixa com split já nasce com a taxa "retida" (18.3.1). No parcelado, isso diria "retida" para parcelas que só serão creditadas daqui a 20 meses.

**Três situações para a taxa de cada parcela (uma linha por parcela e por taxa, nunca duas):**

| Situação | Quando | Vira conta a pagar? | Entra na cobrança mensal (ASA6)? | Onde aparece |
|---|---|---|---|---|
| **a reter pelo split** | parcela confirmada, crédito no futuro, split agendado no Asaas | não | não | Painel de repasses, em "a receber pelo split", com a data prevista de cada crédito |
| **retida** | o Asaas liquidou o split da parcela (`PAYMENT_SPLIT_DONE`, valor gravado e comparado, S5) | não | não | Painel de repasses, "recebido com split"; no apurado do mês, "pago no split" |
| **a cobrar da unidade** | o split da parcela não aconteceu ou foi revertido: estorno, contestação perdida, divergência cancelada pelo Asaas, ou diferença acima de R$ 0,10 | sim | sim | Contas a pagar de taxa da unidade |

**Regras, para que nenhuma parcela seja cobrada duas vezes:**
1. A taxa da parcela é **uma linha por parcela e por taxa**. Um índice único no banco impede uma segunda linha.
2. A situação só anda para frente: "a reter" vira "retida" ou "a cobrar"; "retida" só vira "a cobrar" no estorno ou na contestação perdida. Nunca volta para trás.
3. A conta a pagar de taxa nasce **só** da situação "a cobrar", e uma vez só (ligada à linha).
4. O aviso repetido do Asaas não muda nada (a mesma idempotência dos avisos de hoje).
5. **Dispensa:** só o Financeiro da Franqueadora ou o Admin Master, à mão, com motivo, na auditoria (a porta da ASA3).

**O ensaio prova, quebrando** (ensaio no treino):
- um 12× aprovado gera 12 linhas "a reter" e nenhuma conta a pagar;
- o 1º crédito deixa 1 "retida", e o mesmo aviso de novo não muda nada;
- um split cancelado deixa 1 "a cobrar" e 1 conta a pagar; o aviso repetido não gera a segunda;
- o estorno no 5º mês: 4 "retidas" e 8 "a reter" viram "a cobrar" (19.19.5), sem nenhuma em dobro.

#### 19.19.5 Ajuste E — estorno e contestação

**A desistência no meio do tratamento, até a entrega 6.** Só existe o estorno inteiro. Proponho:
- **O caminho, sem mexer no cartão:**
  - o parcelamento continua;
  - a unidade devolve ao paciente a parte não usada, por **Pix da conta da unidade**;
  - a devolução fica registrada no riSZon como **devolução ao paciente**: conta a pagar paga, ligada à venda, com o comprovante.
- **Quem autoriza:** o Gerente pede, com o motivo e o valor; o **Financeiro da Franqueadora ou o Admin Master** autorizam.
- **A taxa da rede:** continua devida sobre o valor recebido, pelo split de cada parcela, normalmente.
- **O ônus da unidade:** devolve agora e recebe as parcelas mês a mês.
- **Alternativa:** a API do Asaas **aceita estorno parcial** do parcelamento (`POST /installments/{id}/refund` com `value`), e ele pode vir já nesta entrega, com a mesma autorização. Isso mudaria a decisão 3. **Recomendo o caminho acima**, e o estorno parcial na entrega 6, junto com o distrato.

**Estorno inteiro depois de meses, com a regra travada (a taxa continua devida).** Exemplo: 12× de R$ 250,00, tarifa cheia, estornado depois do 4º crédito.

| | Parcelas 1 a 4 (creditadas) | Parcelas 5 a 12 (ainda não creditadas) |
|---|---|---|
| A unidade já recebeu | 4 × R$ 239,99 = R$ 959,96 | nada |
| O split já repassou | 4 × R$ 42,49 = R$ 169,96 | nada (agendado) |
| No estorno, o Asaas | debita das contas que receberam, e reverte o split da franqueadora (R$ 169,96) | cancela o crédito e o split agendado |
| Tarifa do Asaas | não volta (R$ 40,04) | não volta (R$ 80,08) |
| Taxa da rede no riSZon | 4 × R$ 42,50 = **R$ 170,00 a cobrar da unidade** | 8 × R$ 42,50 = **R$ 340,00 a cobrar da unidade** |

- **Total a cobrar da unidade: R$ 510,00**, que são os 17% do valor confirmado.
- A unidade também perde a tarifa do Asaas: R$ 120,12.
- Se a conta da unidade não tiver saldo para o estorno, o Asaas recusa. O riSZon mostra "saldo insuficiente na conta da unidade", e nada muda.
- **Dispensa:** só o Financeiro da Franqueadora ou o Admin Master, à mão, com motivo.
- ⚠️ **Li a regra "a taxa continua devida" sobre o valor confirmado inteiro** (R$ 510,00). Se valer só para o que já foi creditado, seriam R$ 170,00.

**Contestação pelo titular do cartão (chargeback):**
- **Como chega:** avisos do Asaas `PAYMENT_CHARGEBACK_REQUESTED`, `PAYMENT_CHARGEBACK_DISPUTE` e `PAYMENT_AWAITING_CHARGEBACK_REVERSAL`.
  - A contestação perdida termina em `PAYMENT_REFUNDED`.
  - O prazo para mandar documentos vem em `deadlineToSendDisputeDocuments`.
- **O que o riSZon faz:**
  - marca as parcelas como **"em contestação"**, sem desfazer a baixa;
  - mostra o prazo;
  - avisa o Gerente da unidade, quem fechou a venda, o Financeiro da Franqueadora e o Admin Master: no aviso e de novo 2 dias úteis antes do prazo.
- **A defesa:** nesta entrega, pelo painel do Asaas, com o link na tela. O envio dos documentos pelo riSZon (`POST /chargebacks/{id}/dispute`, até 11 arquivos) fica para depois.
- **Perdida:** igual ao estorno inteiro, com a taxa a cobrar da unidade e a dispensa só à mão.
- **Ganha:** as parcelas voltam ao normal.
- **A documentação não diz:**
  - se a contestação é por parcela ou do parcelamento inteiro;
  - se o Asaas reverte o split já repassado.
  - **Pergunta para o Asaas:** "Num parcelamento no cartão com split, a contestação (chargeback) vem por parcela ou pelo parcelamento inteiro? Se o titular ganha, o Asaas reverte o split já creditado na carteira de destino (como no estorno) ou debita tudo da conta emissora? E as parcelas ainda não creditadas?"

#### 19.19.6 Ajuste D — antecipação de recebíveis

**O que a documentação diz** (docs.asaas.com, "Split em cobranças antecipadas"):
- na parcela antecipada, o split é calculado sobre o **líquido depois da antecipação**: a tarifa do Asaas e a taxa da antecipação saem antes;
- com antecipação automática e split de valor fixo, o Asaas usa a maior tarifa do cartão;
- o split de cobrança confirmada não muda depois de antecipada.

**O efeito na conta:**
- a franqueadora recebe **menos** que os 17%, porque a base cai;
- exemplo: parcela de R$ 250,00, antecipada 6 meses a cerca de 1,15% ao mês, perde cerca de R$ 17 de base. A franqueadora recebe uns R$ 3,00 a menos.

**Proposta:**
- a antecipação é escolha e custo da unidade;
- a diferença acima de R$ 0,10 vira "a cobrar da unidade" (S5), pelo valor liquidado no `PAYMENT_SPLIT_DONE`;
- a Central lê se a antecipação automática está ligada (`GET /anticipations/configurations`) e mostra o aviso na prontidão da unidade.

**A documentação não diz:**
- se o split da parcela antecipada é pago no dia da antecipação ou na data original;
- se a data prevista de crédito muda.

Na construção, eu tento a antecipação no sandbox (simulação e pedido). Se não der, fica a pergunta:
- **Pergunta para o Asaas:** "Numa parcela de cartão parcelado com split, antecipada (automática ou pedida), o split é creditado na carteira de destino no dia da antecipação ou na data original de crédito? O `estimatedCreditDate`/`creditDate` da cobrança muda? Qual evento avisa a liquidação do split nesse caso?"

#### 19.19.7 Os outros pontos

1. **Custo do parcelamento no fechamento.** Antes de confirmar, o Consultor vê uma tabela por número de parcelas:
   - a tarifa do Asaas que a unidade absorve;
   - os 17% da rede;
   - o que sobra para a unidade.
   - A conta usa a regra da 19.19.2 e as tarifas vigentes da conta da unidade.
2. **Teto de parcelas.**
   - O máximo vem da regra comercial (`max_installments` do plano, e a regra da rede e da unidade), que já existe e pode ser **menor** que o do Asaas.
   - O riSZon usa o menor entre a regra e 21×. Acima de 12×, avisa que só vale para Visa e Mastercard (confirmado na documentação).
   - O Asaas não tem um teto por conta (não está na documentação), e não precisa: o riSZon manda o número exato de parcelas.
3. **Link não pago.**
   - O link vale até ser pago ou cancelado. O cartão vencido continua pagável: a documentação mostra o caminho vencida → confirmada.
   - **Avisos:** os da entrega 1 (1 dia útil sem envio; 2 dias úteis antes do vencimento; não aberta). E mais: **vencido sem pagamento**, aviso no dia útil seguinte para quem fechou a venda e o Gerente.
   - **Sem cancelamento automático:** o Gerente cancela ou troca o meio.
   - **A venda só fecha com a aprovação do cartão** (`PAYMENT_CONFIRMED`, D21). Nenhum outro aviso fecha.
4. **Cartão recusado** (provado no sandbox):
   - no parcelamento criado sem cartão, como o do link, duas tentativas recusadas (número inválido e cartão vencido) não criaram nada;
   - a terceira, com o cartão aprovado, confirmou as 3 parcelas, com **o mesmo parcelamento e as mesmas parcelas** (3 cobranças no total).
   - ⚠️ O sandbox não tem um cartão "recusado pelo banco"; as recusas foram de validação. O limite de tentativas não está na documentação.
5. **Entrada em Pix ou dinheiro, e o resto no cartão parcelado:** funciona.
   - Só as parcelas com o meio "cartão parcelado pelo Asaas" formam o bloco. A entrada é uma cobrança à parte (Pix ou boleto, pela regra da entrega 1) ou dinheiro.
   - O editor exige que o bloco tenha parcelas seguidas, mês a mês, e mostra os valores iguais, com a sobra na última.
6. **Maquininha na venda direta:**
   - só o Admin Master desliga, na Central, depois do teste e da aprovação do Jeferson;
   - a chave `card_machine_direct_sale` (4011) muda por `sale_method_settings_set` (só Admin), com a auditoria;
   - a entrega 2 só põe a chave na tela;
   - as vendas antigas na maquininha continuam até a última parcela.

#### 19.19.8 Prova com envio real (autorizada; dispara só com o "pode" na hora)

**Como:**
- na conta de teste de Londrina, um pagador com **só o e-mail do Jeferson** (vindo de `PROVA_EMAIL`, nunca no código), **sem celular**;
- os avisos do pagador ficam só em **e-mail**, com SMS, WhatsApp e voz desligados;
- um parcelamento **3× de R$ 15,00**, pago pela API com o cartão de teste do Asaas. O e-mail do titular do cartão fica `@example.com`, que ninguém recebe;
- **Medido:**
  - quantos e-mails de "nova cobrança" saem;
  - quantos de "pagamento confirmado" saem;
  - a mensageria (19.19.3).
- **Limpeza:** desligo os avisos do pagador antes de estornar, para não sair e-mail de estorno; depois estorno e apago o pagador.

**O que o Jeferson deve receber:** **de 2 a 6 e-mails do Asaas**:
- "nova cobrança": 1, se for um por parcelamento, ou 3, se for um por parcela;
- "pagamento confirmado": 1 ou 3.

**O que NÃO deve receber:** nenhum SMS nem WhatsApp, nenhum e-mail de estorno ou de cancelamento, e nenhum lembrete de vencimento (as parcelas já nascem pagas).

#### 19.19.9 O que a entrega 2 faz (migração 4013)

1. **O meio novo:** `cartao_parcelado_asaas` nas regras de meio da 4011.
   - Na venda direta nova, na coluna "Como paga".
   - No contrato, ao lado da maquininha.
2. **Um bloco por venda:**
   - um parcelamento no Asaas, com valores iguais e a sobra na última;
   - datas mês a mês, no dia do 1º vencimento;
   - nasce **inteiro na assinatura**, pela mesma porta da entrega 1. O cartão é cobrado uma vez.
3. **A baixa:**
   - todas as parcelas do bloco recebem a baixa na aprovação, com a data prevista de crédito de cada uma vinda do Asaas;
   - a taxa nasce "a reter pelo split" (19.19.4);
   - a 1ª parcela fecha a venda.
4. **O split por parcela,** pela 19.19.2.
5. **O cálculo do custo no fechamento** (19.19.7, item 1).
6. **Cancelar e estornar só o parcelamento inteiro,** com a taxa "a cobrar" pela 19.19.5. A devolução ao paciente fica registrada.
7. **A contestação:** as parcelas ficam "em contestação", com os avisos e o prazo.
8. **A antecipação:** a leitura da configuração e o aviso na prontidão.
9. **O aviso do link vencido** sem pagamento.
10. **A chave da maquininha** na Central.
11. **Provas:**
    - o ensaio no treino, provado quebrando: as três situações da taxa, sem nada em dobro;
    - a prova de ponta a ponta no sandbox: venda direta com entrada em Pix e 3× no cartão, a baixa das 3, as datas de crédito, o split por parcela, o estorno e o cancelamento;
    - a prova com envio real (19.19.8).

#### 19.19.10 Decisões pedidas ao Jeferson

1. **Desistência até a entrega 6:** devolução por Pix da conta da unidade, registrada e autorizada pelo Financeiro da Franqueadora ou pelo Admin Master (recomendado)? Ou trazer o estorno parcial do Asaas já para esta entrega?
2. **Estorno inteiro:** a taxa continua devida sobre o **valor confirmado inteiro** (no exemplo, R$ 510,00), ou só sobre as parcelas **já creditadas** (R$ 170,00)?
3. **Link vencido:** sem cancelamento automático, só avisos, e o Gerente decide?
4. **O "pode" da prova com envio real (19.19.8):** de 2 a 6 e-mails para você, e nada no celular.

### 19.20 APROVAÇÃO do plano revisado da entrega 2 (Jeferson, 14/11/2026)

Aprovado o plano da 19.19, com as respostas **1a, 2a, 3a e 4a**. As ressalvas abaixo **valem por cima** da 19.19.

**1a. Desistência até a entrega 6: a unidade devolve por Pix e registra.**
- **Autorização:** só com a do Financeiro da Franqueadora ou do Admin Master.
- **Anexo obrigatório:** o registro exige o **distrato ou termo de devolução assinado**. Sem o anexo, a devolução não é registrada.
- **Aviso na tela:** o paciente pode contestar a compra no cartão depois de receber o Pix.
- **O cartão:** as parcelas continuam pagas, e a taxa da rede continua devida.

**2a. Estorno inteiro: a taxa continua devida sobre o valor confirmado inteiro.**
- Segue a regra travada.
- **Dispensa:** só o Financeiro da Franqueadora ou o Admin Master, à mão, com motivo.
- **Antes de confirmar, a tela do pedido de estorno mostra o que a unidade perde:**
  - o valor devolvido;
  - a tarifa do Asaas que não volta;
  - a taxa da rede que continua devida.

**3a. Link vencido: só avisos, e o Gerente decide.**
- **O aviso se repete a cada 7 dias** enquanto o link estiver aberto, para quem fechou a venda e para o Gerente.
- **A rotina diária do split cobre o parcelamento em aberto** (confirmado no sandbox, abaixo):
  - hoje, a virada do dia (`/api/cron/gateway-split-diario`, `_gateway_split_enqueue_daily` da 4009) põe na fila as cobranças cujo split muda no dia (campanha que começa ou acaba, fim de promoção de tarifa);
  - a fila (`rodarFilaDoSplit` em `src/lib/asaas/split-servidor.ts`) aplica parcela a parcela, por `PUT /payments/{id}`;
  - **A 4013 estende:** o parcelamento em aberto entra na fila **uma vez** (não por parcela) e é aplicado pela porta do parcelamento inteiro, `PUT /installments/{id}/splits`. Isso também vale para a tarifa que muda na Central (nova leitura de `/myAccount/fees`).
- **A tarifa usada em todas as parcelas é a do dia da aprovação do cartão:**
  - o Asaas calcula a tarifa do parcelamento inteiro na aprovação, e o líquido das parcelas sai dela;
  - na aprovação (`PAYMENT_CONFIRMED`), o riSZon lê o líquido de cada parcela e confere com a tarifa vigente naquele dia;
  - se o split enviado foi calculado com outra tarifa, o riSZon corrige o split do parcelamento inteiro (`PUT /installments/{id}/splits`). O sandbox aceitou essa troca **depois** do cartão aprovado.
  - **Exceção:** a parcela já antecipada, porque o Asaas não deixa mudar o split depois da antecipação. Aí vale a regra da antecipação, abaixo.

**Prova no sandbox da troca do split** (`scripts/asaas-prova-split-parcelamento-aberto-sandbox.mjs`; pagador sem contato, nada enviado; estornado e apagado):

| Passo | Resultado |
|---|---|
| Parcelamento 3× R$ 300 sem cartão, split 17,6147% + R$ 0,02 (tarifa cheia) | as 3 parcelas com esse split; repasse calculado R$ 17,16 (acima dos 17%: o líquido já era o da promoção) |
| `PUT /installments/{id}/splits` com 17,4341% + R$ 0,02 (promoção) | aceito; **as 3 parcelas** mudaram; repasse R$ 16,99 cada |
| `PUT /payments/{id}` só na 3ª parcela | aceito; só a 3ª mudou |
| Cartão aprovado | o split que valeu em cada parcela foi o último enviado |
| `PUT /installments/{id}/splits` depois de aprovado | aceito |

O líquido mostrado antes do pagamento (R$ 97,35) já era o da tarifa vigente, e ficou o mesmo depois da aprovação. O fim da promoção entre a criação e a aprovação não dá para provar no sandbox. Por isso, a conferência é feita na aprovação, como acima.

**4a. Prova com envio real:** autorizada. O resultado está na 19.21.

**Antecipação (aprovada):**
- A diferença vira **"a cobrar da unidade"**. É a **única exceção** à regra de a taxa sair sempre do split.
- **Aviso na Central,** na unidade com antecipação ligada: o que muda (a franqueadora recebe menos no split, e a diferença vira conta a pagar) e **quanto custa a mais**, com um exemplo pela taxa de antecipação da conta.
- Continuo tentando provar no sandbox **quando** o split da parcela antecipada sai.

**Pendências registradas:**
- Recusa do cartão **pelo banco**: não provada no sandbox. Entrou na lista da homologação (ASA7) em `docs/asaas/ESTADO.md`.
- As perguntas ao Asaas estão numa lista só, em 19.22.

### 19.21 Prova com envio real do cartão parcelado (14/11/2026, com o "pode" do Jeferson)

**Script:** `scripts/asaas-prova-envio-parcelado-sandbox.mjs`.
- **O ensaio antes,** sem criar cobrança nem enviar nada: o cadastro sem celular nem telefone, e só "cobrança criada" e "pagamento" ligados, só por e-mail ao pagador. Nenhum aviso para a conta.
- **O disparo,** às **22:42:39** de Brasília, na conta de teste de Londrina:
  - um pagador com só o e-mail do Jeferson;
  - um parcelamento **3× de R$ 15,00** criado sem cartão, como o do link da fatura;
  - pago pela API às **22:43:06**, com o cartão de teste do Asaas. O e-mail do titular do cartão é `@example.com`.

**Medido:**
- **As 3 parcelas,** de R$ 5,00, ficaram confirmadas na hora. O líquido de cada uma foi de R$ 4,72, **igual à regra da 19.19.2 sem mensageria** (R$ 0,12 + R$ 0,16 de tarifa).
- **Os lançamentos da conta** (`GET /financialTransactions`, novembro inteiro, 56 lançamentos) **não têm nenhuma tarifa de mensageria**: nem desta prova, nem da prova de envio da 19.16. Os únicos tipos são `PAYMENT_FEE`, `PAYMENT_RECEIVED`, `PAYMENT_REVERSAL`, `REFUND_REQUEST_FEE` e as transferências internas.
- **Conclusão: o sandbox não cobra mensageria.** Não dá para saber, por ele, se ela sai por parcela ou por parcelamento, nem se entra no líquido do split. Vale a 19.19.3: até a resposta do Asaas (19.22, pergunta 1), o cartão parcelado usa o **cadastro sem avisos**, o link vai uma vez por quem fechou a venda, e o comprovante ao paciente é o do riSZon.
- **E-mails recebidos pelo Jeferson (informado por ele):** **1** e-mail de "cobrança criada", que mostra o parcelamento inteiro (3× R$ 5,00), e **1** de "pagamento confirmado". Nenhum SMS, WhatsApp ou e-mail de estorno.
  - **O aviso do Asaas sai uma vez por parcelamento, não por parcela.** Isso responde a antiga pergunta 2, que saiu da 19.22.
  - O cadastro sem avisos continua no cartão parcelado até a resposta sobre a mensageria (19.22, pergunta 1). Se a mensageria também sair uma vez, o parcelado pode voltar ao cadastro normal, com a régua da unidade, com a aprovação do Jeferson.

**Limpeza (22:50:02, depois da contagem):** os avisos do cadastro foram desligados antes do estorno. Depois as 3 parcelas foram estornadas (REFUNDED) e o cadastro removido.

### 19.22 Perguntas ao Asaas (lista única, pronta para enviar)

**Lista completa e atualizada (15/11/2026):** `docs/asaas/perguntas-ao-asaas.txt`, com **20 perguntas** (1 a 15 para a equipe de integrações, 16 a 20 para o gerente de contas), cada uma com o contexto em uma linha. **Enviada pelo Jeferson** depois de corrigi-la:
- as unidades são **contas vinculadas** (conta própria no CNPJ da unidade, operada pela chave de API com autorização do franqueado), e não subcontas;
- acrescentou a pergunta 15, **split em assinatura**: dá para alterar o split de uma assinatura ativa e das cobranças já geradas e ainda não pagas?;
- a pergunta das subcontas (17) passou a ser sobre o futuro: abrir as contas das novas unidades como subcontas, mesmo com CNPJ e titular diferentes.
- Juntou as 8 perguntas abaixo e as outras que estavam espalhadas na especificação:
  - a mensageria nas cobranças avulsas (18.6);
  - o cartão de débito na fatura (18.6);
  - a F2 (19.12);
  - o limite diário da produção (19.5 e 19.15);
  - o token e o IP do cartão recorrente (ASA4B);
  - as perguntas ao gerente de contas (13.3).
- O split na contestação (13.3 e 18.6) entrou na pergunta 5 da lista.
- A tarifa de "Boleto pago" (F6) entrou na pergunta 18, mas o Jeferson vai lê-la no painel.
- **Numeração nova:** a lista de baixo é a antiga. Vale a numeração do arquivo.

**A lista antiga (as 8 perguntas da entrega 2 e da 1B):**

1. **Mensageria no parcelamento.** No parcelamento no cartão de crédito (`installmentCount`), a tarifa de mensageria (e-mail/SMS, R$ 0,99) é cobrada **uma vez por parcelamento ou em cada parcela**? Ela é descontada do `netValue` da parcela, e por isso entra na base do split, ou sai à parte do saldo da conta? Quando é cobrada: na confirmação do cartão ou no crédito de cada parcela?
2. **Split na antecipação.** Numa parcela de cartão parcelado com split, antecipada (automática ou pedida), o split é creditado na carteira de destino **no dia da antecipação ou na data original de crédito**? O `estimatedCreditDate`/`creditDate` da cobrança muda? Qual evento avisa a liquidação do split nesse caso?
3. **Contestação no parcelamento.** Num parcelamento no cartão, a contestação (chargeback) vem **por parcela ou pelo parcelamento inteiro**?
4. **Split na contestação.** Se o titular ganha a contestação, o Asaas **reverte o split já creditado** na carteira de destino (como no estorno) ou debita tudo da conta emissora? E nas parcelas ainda não creditadas, o split agendado é cancelado?
5. **Estorno de parcelamento com parcelas já creditadas.** No `POST /installments/{id}/refund` de um parcelamento com parte das parcelas já creditadas, de qual saldo sai o valor (da conta emissora inteiro, ou proporcional ao que cada carteira recebeu)? O que acontece se a conta emissora não tiver saldo? Há prazo máximo para estornar uma compra no cartão?
6. **Tentativas no link.** Na fatura de um parcelamento no cartão, depois de uma recusa do banco emissor, o pagador pode tentar de novo no mesmo link? Há limite de tentativas? A recusa gera alguma tarifa?
7. **Tarifa na aprovação.** A tarifa do cartão parcelado (percentual da faixa + parte fixa rateada) é calculada pela tabela vigente **no dia da aprovação** do cartão, mesmo que a cobrança tenha sido criada antes, durante uma promoção?
8. **Boleto removido e pago.** Depois do `DELETE /v3/payments/{id}` de um boleto, o Asaas faz a baixa dele no banco (CIP)? Em quanto tempo o código de barras deixa de ser pagável? Se o pagador pagar mesmo assim (código de barras ou QR Code Pix do boleto), o valor é creditado na conta? A cobrança volta (`PAYMENT_RESTORED`) e chega `PAYMENT_RECEIVED` com a mesma `externalReference`? *(acrescentada em 15/11/2026, 19.27)*

### 19.23 Construção da entrega 2, parte 1 (4013), em 14/11/2026

**Prova antes de desenhar: a referência de cada parcela** (`scripts/asaas-prova-referencia-parcelas-sandbox.mjs`; pagador sem contato, nada enviado):
- a referência (`externalReference`) do POST vai para **todas** as parcelas;
- cada parcela aceita a **sua** referência (`PUT /payments/{id}`), e o parcelamento continua o mesmo, com o split em cada parcela;
- depois do cartão aprovado, cada parcela **mantém** a sua referência.
- **Por isso o desenho é uma cobrança do riSZon por parcela,** cada uma ligada à sua parcela no Asaas e agrupadas por `charges.installment_block`. O aviso, a baixa, a tarifa e o split de hoje valem parcela a parcela, sem mudar o recebimento dos avisos.
- ⚠️ **Sandbox:** com parcelas de R$ 10, o cartão de teste foi recusado várias vezes ("Transação não autorizada"), com e sem a troca da referência; com R$ 100, aprovou. As provas usam valores maiores.

**O que a 4013 faz:**
1. **O meio `cartao_parcelado_asaas`:**
   - entra nas regras de meio de `direct_sales`, `payment_installments` e `plan_negotiations`;
   - a venda direta nova sempre o aceita;
   - a parcela do bloco **não vira cobrança sozinha** (`USE_O_PARCELAMENTO`) e não aceita baixa à mão (`PARCELADO_ASAAS_SO_PELO_ASAAS`);
   - as portas por parcela do cancelar e do estornar recusam a parcela do bloco.
2. **O bloco:**
   - `_card_block_check` confere o que o Asaas faz: 2 a 21 parcelas, 1º vencimento até o dia 28, mês a mês, valores iguais com a sobra na última. Roda dentro de `apply_settlement_projection`, ao salvar o parcelamento da venda direta ou do contrato.
   - A previsão de crédito é o vencimento + 30 dias; a data certa vem do Asaas na aprovação.
3. **Nasce inteiro:**
   - `_card_blocks_due` lista a venda marcada na assinatura (a marca da entrega 1), sem prazo;
   - `_card_block_prepare_system` (servidor) e `charge_block_prepare` (à mão, a mesma permissão da emissão por parcela) criam as cobranças do bloco, uma por parcela;
   - o valor é o devido em dia, sem desconto, multa nem juros;
   - `charge_block_retry` é o "Tentar de novo".
4. **O servidor** (`src/lib/asaas/parcelamento.ts`):
   - **o cadastro do pagador:** cadastro **sem avisos** do parcelamento (referência `riszon-parcelado:<bloco>`; a busca pelo CPF da régua o ignora);
   - **a criação:** o split pelo Método B com a parte fixa rateada; o parcelamento (`installmentCount` + `totalValue`), com a referência do bloco; tempo esgotado leva a nova consulta, nunca a repetir o POST;
   - **a gravação:** a conferência de cada parcela (valor e vencimento); a troca da referência de cada parcela pela da sua cobrança; o split e a emissão de cada uma;
   - **cancelar e estornar inteiro:** `DELETE /installments/{id}` e `POST /installments/{id}/refund`.
5. **A baixa:**
   - `_gateway_on_paid` grava a baixa como `cartao_parcelado`;
   - `_gateway_apply_fee` grava a tarifa como `credito_parcelado`;
   - a 1ª parcela fecha a venda.
6. **O split:**
   - `_charge_split_plan` manda o número de parcelas e a faixa;
   - `_charge_split_inputs` e `split.ts` usam a faixa do parcelado e b ÷ n.
7. **A taxa a reter:**
   - `_split_charge_awaiting` marca a taxa como a reter quando o split da parcela está agendado (enviado ou bloqueado) e sem valor liquidado;
   - `network_fee_summary` ganhou `awaiting_cents`; Taxas da rede mostra "a reter pelo split".
8. **As telas e o estorno:**
   - `card_block_fee_table` dá a tabela do custo no fechamento: venda direta e contrato (`components/commercial/custo-do-parcelado.tsx`);
   - `_card_block_summary` e o bloco do parcelamento nas Cobranças da venda (`components/commercial/parcelamento-da-venda.tsx`): um link só, gerar, tentar de novo, cancelar e estornar;
   - `card_block_refund_preview` mostra o que a unidade perde antes do estorno;
   - a chave da maquininha está na **Central › Rede › Comercial** (`sale_method_settings_set`, só o Admin Master, na auditoria).

**Provas:**
- **Ensaio no treino** em transação desfeita (`scripts/asaas-ensaio-asa4-entrega2.mjs --confirmar`): **34/34**.
- **Provado quebrando:**

  | Modo | Resultado |
  |---|---|
  | `--quebrar=bloco` | 3 falhas |
  | `--quebrar=parcela` | 5 falhas |
  | `--quebrar=areter` | 3 falhas |

- **Ponta a ponta no sandbox** (`asaas-asa4-entrega2.integracao.test.ts`, caminho real do servidor, pagador sem contato, cadastro sem avisos): **5/5**.
  - **A criação:** venda direta com entrada em Pix e 3× no cartão. A assinatura criou **4 cobranças**: a entrada e o parcelamento inteiro, com as 3 parcelas ligadas.
  - **No Asaas:** cada parcela com a referência da sua cobrança e com o split; o cadastro sem avisos, sem e-mail e sem celular.
  - **O pagamento:** com o cartão de teste. As **3 baixas chegaram sozinhas** pelo aviso do Asaas, como "cartão parcelado", com a tarifa do parcelado e 3 datas de crédito.
  - **O estorno inteiro:** as 3 parcelas ficaram estornadas. A taxa da rede ficou **mantida e devida** (R$ 17 por parcela de R$ 100, 0 retido), por isso virou a cobrar da unidade, como na regra 2a.
  - **O cancelamento:** um 2º parcelamento não pago foi cancelado inteiro.
  - **Limpeza:** as cobranças de teste foram estornadas ou canceladas no sandbox, incluindo as entradas em Pix.

**Ficou para a parte 2 (migração 4014):**
- a devolução por Pix registrada com o distrato ou termo anexado e a autorização (1a);
- a contestação com o prazo e o aviso repetido 2 dias úteis antes. Hoje a parcela já fica "em contestação" e o aviso sai (4005), mas sem o prazo;
- o aviso de antecipação ligada na Central;
- o aviso do link vencido a cada 7 dias (3a);
- a correção do split na aprovação pela tarifa do dia (`PUT /installments/{id}/splits`).
  - Até lá, a fila da virada do dia atualiza o split parcela a parcela (`PUT /payments/{id}`, provado) enquanto o parcelamento está em aberto.

**A nova numeração** (a entrega 2 ficou com duas migrações, 4013 e 4014; as seguintes andam um número):

| Entrega | Migração |
|---|---|
| 1B | 4015 |
| 1C | 4016 |
| Renegociação | 4017 |
| Mensalidades | 4018 |
| Reemissão | 4019 |
| Distrato | 4020 |

### 19.24 Construção da entrega 2, parte 2 (4014), em 15/11/2026

**O que a 4014 faz:**
1. **A devolução por Pix (1a):**
   - tabela `card_block_returns`; pasta privada `devolucoes` (ver e enviar: quem cuida das contas a pagar da unidade, o Financeiro e o Admin; apagar: ninguém);
   - **pedir:** `card_block_return_request` (Gerente, Financeiro ou Admin):
     - só no parcelamento pago;
     - o valor até o pago menos o já pedido ou autorizado;
     - o motivo;
     - o **termo assinado obrigatório**, conferido na pasta e da mesma unidade;
     - avisa o Financeiro e o Admin;
   - **decidir:** `card_block_return_decide` (só o Financeiro da Franqueadora ou o Admin Master):
     - autorizada vira conta a pagar 1.9.03, aberta, para pagar pelo Pix da unidade com o comprovante;
     - negada exige o motivo;
     - avisa quem pediu;
   - o parcelamento continua pago e a taxa da rede continua devida.
2. **A contestação com prazo:**
   - colunas `chargeback_deadline`, `chargeback_status` e `chargeback_checked_at`;
   - o servidor (`conferirContestacoes`) lê `GET /payments/{id}/chargeback` → `deadlineToSendDisputeDocuments`;
   - `chargeback_alerts_run` avisa uma vez por parcelamento: Gerente, quem fechou a venda, Financeiro e Admin. Avisa quando chega e 2 dias úteis antes do prazo.
3. **O link vencido:** `card_block_overdue_alerts_run` avisa quem fechou a venda e o Gerente no dia útil seguinte ao 1º vencimento e de 7 em 7 dias. Não cancela sozinho.
4. **O split na aprovação:**
   - `_card_blocks_split_to_check` lista os parcelamentos aprovados, ainda não conferidos e sem split liquidado;
   - o servidor (`conferirSplitDosParcelamentos`) refaz o split pela tarifa **do dia da aprovação**. Se for diferente do enviado, troca o split do parcelamento inteiro (`PUT /installments/{id}/splits`) e grava em cada parcela;
   - `split_checked_at` marca o parcelamento conferido.
5. **As telas:**
   - Cobranças da venda: a devolução (pedir com o anexo, autorizar ou negar, abrir o termo) e o prazo da contestação;
   - Central › Conta e tarifas: o aviso da antecipação ligada, com o que muda e o exemplo de custo.
6. **A rotina de 10 em 10 minutos** (`api/cron/gateway-regua`) roda o split na aprovação, a leitura das contestações e os dois avisos.

**Provas:**
- **Ensaio no treino** em transação desfeita (`scripts/asaas-ensaio-asa4-entrega2-parte2.mjs --confirmar`): **31/31**.
- **Provado quebrando:**

  | Modo | Resultado |
  |---|---|
  | `--quebrar=termo` | 7 falhas |
  | `--quebrar=autoriza` | 2 falhas |
  | `--quebrar=aviso` | 6 falhas |

- **Sandbox, pelo caminho real do servidor** (`asaas-asa4-entrega2-parte2.integracao.test.ts`, pagador sem contato): **2/2**.
  - **O split:** parcelamento emitido com a tarifa cheia (17,6147%) e aprovado na promoção. A conferência trocou o split das 3 parcelas no Asaas para 17,4341% e gravou no riSZon; rodar de novo não mexe.
  - **A contestação:** a leitura não quebra.
  - **Limpeza:** o parcelamento estornado no fim.
- **O que o sandbox não deixa provar:**
  - **A antecipação** (`scripts/asaas-prova-antecipacao-parcelado-sandbox.mjs`): o Asaas recusou a simulação e o pedido, porque a conta de teste não é aprovada para antecipar (`cannotAnticipate`). A pergunta 2 da 19.22 continua.
  - **A contestação:** o sandbox não simula. O prazo real só aparece na homologação (ASA7).

### 19.25 Entrega 1B — forma 2, "Todos os boletos agora": PLANO (15/11/2026; APROVADO com os pontos da 19.26; migração 4015)

**O que já estava aprovado:** o acréscimo A da 19.9, o cadastro do carnê (19.10 item 2, provado em 19.16) e a página com a lista (19.10 item 3).

**O que conferi antes de escrever:**
- **A fatura** (`invoiceUrl`) abre **sem login** no sandbox: HTML, 200.
- **O PDF do boleto** (`bankSlipUrl`) falhou no sandbox: 504 em 4 tentativas, durante cerca de 80 segundos (`scripts/asaas-prova-pdf-do-boleto-sandbox.mjs`). É a mesma instabilidade do QR do Pix (19.18). **Não dá para provar o "Baixar todos em PDF" agora.**
- **Seus textos da tela de 14/11** estão guardados e entram como estão.

**1. A escolha no fechamento:**
- Aparece quando a venda tem parcelas em **boleto** e a unidade está ligada em Cobranças automáticas.
- Vale no contrato (Fechamento) e na venda direta nova.
- **Forma 1, "Um boleto por mês"**, é o padrão: a entrega 1, como hoje.
- **Quem escolhe:** quem fechou a venda, o Gerente da unidade, o Financeiro da Franqueadora e o Admin Master. A escolha fica na auditoria.
- **Os textos** são os seus, para quem fecha e para o cliente, com o prazo da rede no lugar dos "15 dias".

**2. A emissão da forma 2:**
- Na assinatura, ou na hora da escolha se já assinado, nascem **todos os boletos em aberto** da venda.
- **O cadastro do carnê:** os boletos nascem num cadastro próprio no Asaas, o **cadastro do carnê**, um por pagador e por conta.
  - Nele, o "cobrança criada" fica **desligado para sempre**.
  - Os outros avisos (lembretes, aviso do dia, vencida e confirmação de pagamento) seguem a régua da unidade, com o mesmo contato do cadastro principal.
  - Quando a régua ou o contato do pagador mudam, a fila da régua aplica nos dois cadastros.
- **O cadastro principal** continua intocado: as outras vendas do pagador seguem normais.
- **A busca pelo CPF** ignora o cadastro do carnê, como já ignora o do cartão parcelado.
- **Pix e cartão da mesma venda** continuam na forma 1, pelo prazo.

**3. O limite diário:** cada boleto conta no limite. O que passar sai na rodada seguinte, sozinho, e a tela diz "N boletos saem amanhã (limite diário)".

**4. A entrega ao cliente, numa mensagem só:**
- **A página da lista** no riSZon:
  - **O endereço:** impossível de adivinhar (só o resumo do código fica gravado). Expira **5 dias depois do último vencimento**.
  - **O conteúdo:** só o primeiro nome do paciente e, para cada boleto, vencimento, valor, situação (a pagar, pago, vencido), **Abrir boleto** (a fatura do Asaas) e a linha digitável com "Copiar".
  - **Nunca mostra** CPF, endereço nem outra venda.
- **Nas Cobranças da venda,** quem fechou a venda tem:
  - **Copiar link da lista** e **WhatsApp**, com a mensagem pronta;
  - **Gerar novo link**, que invalida o anterior.
- **O envio fica registrado**, e cada boleto mostra "Na lista enviada por Fulano em…".
- **"Baixar todos em PDF":** fica **fora** até o PDF do boleto abrir sem login, no sandbox ou na homologação (ASA7).

**5. Trocar de forma** (as mesmas pessoas, com confirmação, na auditoria):
- **De 1 para 2:** emite pelo cadastro do carnê os boletos que faltam. Os já emitidos continuam onde estão.
- **De 2 para 1:**
  - cancela no Asaas os boletos **não pagos que vencem fora do prazo**;
  - os que vencem dentro do prazo ficam; a rotina recria os outros, um por mês, com o aviso de criação;
  - esse cancelamento não conta como "cancelado à mão";
  - a confirmação diz quantos serão cancelados.

**6. As Cobranças da venda e o painel:**
- **Cobranças da venda:** mostram a forma escolhida, a lista e o link.
- **A lista de pendências** (Financeiro → Cobranças automáticas): aponta o boleto da forma 2 que ficou para depois, com o motivo (limite diário, erro do Asaas…).

**7. As provas:**
- **Ensaio no treino**, provado quebrando: a escolha e quem pode; os 12 boletos de um contrato de 12 parcelas no cadastro do carnê; Pix e cartão fora; o limite diário deixando o resto para o dia seguinte; a troca de 2 para 1 cancelando só os de fora do prazo, sem marcar "à mão"; a página expirando e o link novo invalidando o antigo.
- **Ponta a ponta no sandbox,** sem envio (pagador sem contato):
  - 12 boletos no cadastro do carnê, com o "cobrança criada" desligado nele;
  - o cadastro principal intocado;
  - a página com os 12;
  - a troca de 2 para 1;
  - no fim, tudo cancelado.
- **Prova com envio real:** a do carnê já foi feita e aceita (19.16). Se você quiser, repito com 12 boletos para o seu e-mail, com a janela de 30 minutos completa. **Proposta: não repetir.**

**Decisões pedidas ao Jeferson:**
1. **De 2 para 1:** cancelar só os boletos **fora do prazo** (recomendado: não cancela e recria o que já vence logo)? Ou **todos os não pagos**, e os do prazo renascem com o aviso de criação?
2. **"Baixar todos em PDF"** fica fora até o PDF do boleto abrir sem login (recomendado)?
3. **A página expira 5 dias depois do último vencimento**, e "Gerar novo link" invalida o anterior?
4. **A forma 2 só para venda com a unidade ligada** (automática; recomendado)? Para a venda assinada antes de ligar, continua o botão manual por parcela.
5. **A prova com envio real de 12 boletos:** não repetir (recomendado), ou repetir com a janela de 30 minutos?

### 19.26 APROVAÇÃO da 1B e os pontos acrescentados (Jeferson, 15/11/2026)

**Aprovado o plano da 19.25,** com as cinco recomendações: 1a, 2a, 3a, 4a e 5a. Os pontos abaixo **valem por cima** da 19.25.

#### 19.26.1 Boleto que deixa de valer depois de entregue ao cliente

**A regra:**
- nenhum boleto de parcela que mudou ou deixou de existir continua pagável;
- o boleto é cancelado no Asaas **na mesma operação**, e, quando a parcela continua existindo com outro valor ou data, um boleto novo é emitido;
- a página da lista mostra a situação nova;
- quem fechou a venda e o Gerente recebem aviso para reenviar o link.

**O que já existe e segura tudo (4004):** enquanto a parcela tem cobrança viva no Asaas, o banco **recusa**:
- mudar o valor, o vencimento, o meio ou o pagador;
- cancelar, renegociar ou apagar a parcela (`payment_installments_charge_lock`, erro `CHARGE_ACTIVE`);
- dar baixa à mão (`payment_receipts_charge_lock`, erro `CHARGE_IN_GATEWAY`).

Ou seja: hoje nada muda com o boleto vivo; a operação é recusada. O que a 1B acrescenta é **cancelar no Asaas dentro da própria operação**, em vez de obrigar a cancelar antes, à mão.

**Caso a caso:**

| Caso | Hoje | Na 1B (a mesma operação) | A página da lista |
|---|---|---|---|
| **Renegociação** (o fechamento põe as parcelas como "renegociada") | recusado (`CHARGE_ACTIVE`) | o fechamento da renegociação cancela no Asaas os boletos em aberto das parcelas renegociadas e depois fecha. As parcelas novas seguem a forma 1 | o boleto fica "Substituído pela renegociação — não pague" |
| **Distrato** (hoje, o Cancelamento do plano; o distrato completo é da entrega 6) | recusado (`CHARGE_ACTIVE`) | aplicar o cancelamento cancela no Asaas os boletos em aberto e depois cancela as parcelas | "Cancelado — não pague este boleto" |
| **Quitação antecipada** | não há porta própria: ou o paciente paga os boletos antes do vencimento (o boleto vale; nada muda), ou a quitação é feita pela renegociação à vista | o primeiro jeito não muda nada; o segundo é o caso da renegociação | paga, ou substituída pela renegociação |
| **Dinheiro no balcão** | já cancela no Asaas antes da baixa (4011); se o boleto já foi pago lá, a baixa é recusada | o mesmo; no pagamento parcial, o boleto do **restante** nasce na hora pelo cadastro do carnê | "Pago no balcão"; o restante aparece com o boleto novo |
| **Permuta** | recusado (`CHARGE_IN_GATEWAY`) | a baixa em permuta (Gerente ou Admin) cancela no Asaas antes, como o dinheiro | "Pago (permuta)" |
| **Troca de vencimento ou de valor** (o "Personalizar" do parcelamento, que apaga e recria as parcelas; depois de qualquer baixa, só pela renegociação) | recusado (`CHARGE_ACTIVE`) | salvar o parcelamento novo cancela no Asaas os boletos em aberto da venda, salva, e a forma 2 emite os boletos novos pelo cadastro do carnê | o **mesmo link**, com os boletos novos; os antigos somem da lista |
| **Quitação por valor menor** (Gerente ou Admin) | recusado (`CHARGE_IN_GATEWAY`) | cancela no Asaas antes de dar a baixa | "Quitado por valor menor" |

**Na ordem segura:**
- **Primeiro cancela no Asaas, depois muda o riSZon.** Se o Asaas disser que o boleto já foi pago, nada muda, e a tela explica.
- Se o cancelamento passar e a mudança do riSZon falhar, o boleto já está cancelado (não pagável), e a parcela fica sem cobrança com o motivo na lista de pendências.
- Esses cancelamentos levam o motivo da operação ("renegociação", "cancelamento do plano", "parcelamento alterado", "dinheiro", "permuta", "valor menor") e **não contam como "cancelado à mão"**.

**O aviso de reenvio:** quando a lista muda (boleto cancelado, substituído ou novo), quem fechou a venda e o Gerente recebem "A lista de boletos de Fulano mudou: reenvie o link". É um aviso por lista por dia.

**O ensaio no treino, provado quebrando**, em cada um dos 6 casos:
- a operação com o boleto vivo é recusada;
- com o cancelamento na mesma operação, ela passa, e o boleto fica cancelado e fora da lista como pagável;
- o aviso de reenvio sai uma vez;
- **quebrando a trava:** com a trava tirada (`--quebrar=trava`), a operação passa com o boleto vivo, e o ensaio tem de reprovar.

#### 19.26.2 Split dos boletos futuros

**A rotina diária do split cobre todos os boletos em aberto da forma 2.**
- A virada do dia (`gateway-split-diario`, 00:05) põe na fila toda cobrança **emitida ou vencida** cujas entradas do split mudam no dia (`_charge_split_inputs`: a tarifa vigente sai da janela quando `valid_to` passa).
- A fila aplica no Asaas por `PUT /payments/{id}`, com 150 por conta a cada 10 minutos.
- O 2º disparo pelo banco e o vigia valem para ela (entrega 1).

**A conta, num boleto de R$ 500,00 da forma 2 que vence em 20/03/2027:**
- **Tarifa em Londrina:** R$ 0,99 até 10/02/2027 e R$ 1,99 a partir de 11/02/2027. Taxas da rede: 17%.

| Momento | Tarifa na janela | Split enviado | Se pago nesse período | A franqueadora recebe | 17% de R$ 500 | Diferença |
|---|---|---|---|---|---|---|
| Emitido em 15/11/2026 | de R$ 0,99 a R$ 1,99 (vale a menor, 18.2) | 17% + R$ 0,16 | até 10/02 (tarifa R$ 0,99; líquido R$ 499,01) | R$ 84,83 + R$ 0,16 = R$ 84,99 | R$ 85,00 | R$ 0,01 |
| 11/02/2027, a virada do dia refaz | só R$ 1,99 | 17% + R$ 0,33 | em 20/03 (tarifa R$ 1,99; líquido R$ 498,01) | R$ 84,66 + R$ 0,33 = R$ 84,99 | R$ 85,00 | R$ 0,01 |
| Se a virada **não** rodar | — | ficou 17% + R$ 0,16 | em 20/03 | R$ 84,66 + R$ 0,16 = R$ 84,82 | R$ 85,00 | R$ 0,18 |

- **Se a virada não rodar,** a diferença passa da tolerância de R$ 0,10 e vira **a cobrar da unidade** (S5).
- O vigia avisa no mesmo dia que a rotina não rodou, e a rodada seguinte corrige os boletos ainda não pagos.
- O ensaio da 1B prova que os 12 boletos de um contrato entram na fila da virada.

#### 19.26.3 Segurança da página da lista

| Item | Como fica | Estava na 19.25? |
|---|---|---|
| Link impossível de adivinhar | 32 bytes aleatórios (256 bits) no endereço; o banco grava **só o resumo** (SHA-256), nunca o código | sim |
| Pode ser revogado | **Revogar** e **Gerar novo link** (o anterior para na hora), por quem fechou a venda, o Gerente, o Financeiro e o Admin, na auditoria; expira sozinho 5 dias depois do último vencimento | sim (o "Revogar" sozinho é novo) |
| Cada acesso registrado | data e hora de cada abertura, com o resumo do IP (nunca o IP aberto) e o navegador abreviado. Quem fechou a venda vê "Lista aberta em…" | **novo** |
| Limite de tentativas | endereço errado: 20 por hora por IP, depois a página recusa (429). Endereço certo: 60 aberturas por hora, depois recusa até a hora seguinte | **novo** |
| Fora dos buscadores | `noindex, nofollow` na página e no cabeçalho (`X-Robots-Tag`), `/boletos/` fora do `robots.txt`, sem cache (`no-store`) e sem o endereço passado a outros sites (`Referrer-Policy: no-referrer`) | **novo** |
| Só os dados mínimos | primeiro nome, vencimento, valor, situação, "Abrir boleto" e linha digitável. Sem CPF, sem sobrenome, sem endereço, sem outra venda | sim |

- **Um cuidado que não depende do riSZon:** o "Abrir boleto" abre a fatura do **Asaas**, e ela mostra os dados do pagador que o boleto exige. É o mesmo que acontece hoje, quando o link vai sozinho.

#### 19.26.4 Avisos e contato

- **"Não abriu até 1 dia útil antes do vencimento",** na forma 2: conta **qualquer um dos dois**, o acesso à página da lista **ou** a abertura de uma fatura (o aviso `PAYMENT_CHECKOUT_VIEWED`/`PAYMENT_BANK_SLIP_VIEWED` do Asaas), para o 1º boleto que vence.
  - **Proposta:** os dois, porque o paciente pode abrir o boleto direto do link guardado.
  - Sem nenhum dos dois, quem fechou a venda recebe o aviso para reenviar.
- **Mudança de e-mail ou celular do pagador:** a fila da régua aplica no **cadastro principal e no do carnê**, no mesmo item, com o mesmo contato. No carnê, o "cobrança criada" continua desligado. Provado no ensaio (os dois na fila) e no sandbox (os dois com o contato novo).
- **Unidade com a régua desligada:**
  - o cadastro do carnê fica como o principal: sem contato e sem avisos;
  - **o primeiro envio do link é sempre de quem fechou a venda.** Na forma 2 isso vale com a régua ligada também, porque o Asaas nunca manda o aviso de criação;
  - **os alertas já aprovados valem para a lista:** 1 dia útil sem envio, aviso para quem fechou a venda; faltando 2 dias úteis para o 1º vencimento sem envio, também o Gerente;
  - o envio da lista conta como envio de cada boleto dela.

#### 19.26.5 A prova do cadastro do carnê (com envio real)

**Foi feita com envio real** (19.16):

| | |
|---|---|
| Data | **14/11/2026** |
| Disparo | 18:24:44, com o seu "pode" |
| Conta | sandbox de Londrina, só para o seu e-mail, sem celular |
| Saiu | **1 e-mail**: a "nova cobrança" de **R$ 5,00** (o controle, com o aviso ligado). Você confirmou "só o de R$ 5,00" |
| Não saiu | nenhum dos **3** do cadastro do carnê (**R$ 5,01, R$ 5,02 e R$ 5,03**) |
| Limpeza | 18:26:43 |

- **Conferência do Jeferson em 15/11/2026,** mais de 7 horas depois do disparo, incluindo o spam: **nenhum dos 3 e-mails do carnê** (R$ 5,01, R$ 5,02 e R$ 5,03) chegou. **A prova vale e não precisa repetir** (19.27).
- A decisão 5 continua (a).

#### 19.26.6 "Baixar todos em PDF"

Fica fora da 1B. O teste do PDF do boleto sem login entrou na lista da homologação (ASA7), em `docs/asaas/ESTADO.md`.

### 19.27 APROVAÇÃO da 19.26 e a construção da 1B (4015), em 15/11/2026

**Aprovado pelo Jeferson (15/11/2026):** a 19.26, com três pontos que entram na especificação e na construção, sem novo plano.

**1. Falha no meio da operação.**
- Se o boleto foi cancelado no Asaas e a mudança no riSZon falhou, a parcela **não fica sem boleto em silêncio**:
  - vira uma **operação interrompida** (`boleto_op_failures`);
  - **avisa quem fez e o Gerente** da unidade;
  - aparece em **Financeiro › Cobranças automáticas** com **Reemitir os boletos** e **Marcar como concluída** (com a nota do que foi feito);
  - nas Cobranças da venda, um aviso aponta para lá.
- O cancelamento da operação não conta como "à mão": a parcela que continua existindo volta à rotina, e a reemissão recria o boleto.

**2. O pagamento de um boleto que o riSZon cancelou.**
- **O que o Asaas faz:** a documentação **não diz**. Ela não fala em baixa no banco ao excluir, em pagamento depois da exclusão, em crédito na conta, nem em que aviso chega.
  - Ela só diz que a exclusão serve para a cobrança que não deve mais ficar disponível para pagamento, que a exclusão não manda `PAYMENT_BANK_SLIP_CANCELLED` e que existe a restauração (`PAYMENT_RESTORED`).
  - A pergunta foi para a lista (19.22, pergunta 8).
- **O que o riSZon faz hoje (desde a 4005):** um aviso de pagamento numa cobrança cancelada **não dá baixa**. O valor fica guardado como **pagamento em duplicidade** (`gateway_payment_surpluses`, motivo `cobranca_cancelada`), e a ficha oferece "abater em outra parcela" ou "devolvido".
- **Na 4015, o alerta da regra:** vai para o Gerente da unidade e o Financeiro da Franqueadora. Diz o **valor**, a **parcela** (número e vencimento) e o **que fazer**: "o dinheiro está na conta da unidade e não deu baixa; abata numa parcela em aberto ou registre a devolução".
- E se o Asaas avisar que **restaurou** uma cobrança cancelada (`PAYMENT_RESTORED`), sai um alerta na hora, antes de qualquer pagamento.

**3. Confirmação antes de cancelar.**
- As operações que agora cancelam boletos sozinhas mostram antes **"Esta operação cancela N boletos já entregues ao cliente…"**:
  - a baixa em dinheiro ou permuta;
  - a quitação por valor menor;
  - a renegociação (ao salvar e ao autorizar);
  - o cancelamento do plano;
  - salvar o parcelamento de novo (vencimento ou valor);
  - a troca da forma 2 para a 1.
- Sem o "sim", nada muda.
- **As permissões não mudam:** o servidor tenta a operação primeiro, e a permissão é conferida dentro dela, antes da trava. Só a operação que passou da permissão e parou na trava chega à confirmação e ao cancelamento.

**Decisões registradas:**
- **"Não abriu":** conta o acesso à página da lista **ou** a abertura de uma fatura. O acesso à lista marca "aberta" nos boletos dela.
- **A prova do carnê vale** (19.26.5): nenhum e-mail do carnê chegou em mais de 7 horas.
- **Renegociação de venda na forma 2:** no fechamento da renegociação, a escolha da forma é oferecida de novo. **Fica para a entrega da renegociação** (4017).

**O que a 4015 faz:**
1. **A forma na venda:** `direct_sales.boleto_mode` e `plan_negotiations.boleto_mode` (`mensal`, o padrão, ou `todos`).
   - `sale_boleto_mode_set` diz quem pode escolher: quem fechou a venda, o Gerente, o Financeiro e o Admin. A troca fica na auditoria.
   - A forma 2 exige a unidade ligada e pelo menos um boleto.
   - De 2 para 1, devolve os boletos do carnê que vencem **fora do prazo** (1a).
2. **A forma 2 na rotina:**
   - `_auto_charge_due` pega todos os boletos da venda na forma 2, sem prazo;
   - `_charge_prepare_system` marca `via_carne`;
   - `_auto_charge_cancelled_by_hand` ignora o cancelamento do sistema (`cancel_system`).
3. **O cadastro do carnê:**
   - fica em `gateway_carne_customers`; `_gateway_carne_save` põe a régua do pagador na fila;
   - o servidor (`cadastroDoCarne` em `src/lib/asaas/cobranca.ts`) cria o cadastro com a referência `riszon-carne:`, sem avisos e sem contato;
   - a fila da régua (`aplicarNoAsaas`) aplica o contato e os avisos nos dois cadastros, com o "cobrança criada" sempre desligado no carnê;
   - a busca pelo CPF ignora os cadastros auxiliares (`ehCadastroAuxiliar`).
4. **A lista:**
   - as tabelas `boleto_lists`, `boleto_list_accesses` e `boleto_list_misses`;
   - as portas `boleto_list_issue` (só o resumo do código), `boleto_list_revoke`, `boleto_list_sent` (o envio conta para cada boleto) e `_boleto_list_read` (limites, validade, registro, "aberta");
   - a página `/boletos/[código]`: pública, `noindex`, `X-Robots-Tag`, `no-store` e `no-referrer`, com `/boletos/` fora do `robots.txt`.
5. **"A lista mudou":** um aviso por lista por dia, a quem fechou a venda e ao Gerente, quando um boleto da lista é cancelado ou criado.
6. **O servidor** (`src/lib/asaas/boletos-da-operacao.ts`):
   - `comBoletosCancelados` faz a tentativa, a confirmação, o cancelamento no Asaas e no riSZon, a repetição e a pendência;
   - `cancelarBoletosDoSistema` cuida da troca de forma;
   - as cinco operações passam por ele (baixa, renegociação ao salvar e ao autorizar, cancelamento do plano, parcelamento);
   - as seis telas pedem a confirmação (`src/lib/confirmar-boletos.ts`).
7. **As telas:**
   - nas Cobranças da venda, a forma, com os seus textos para quem fecha e para o cliente, e a lista: gerar ou gerar novo link (o link aparece uma vez), Copiar, WhatsApp, Revogar e "aberta N vezes";
   - em Financeiro › Cobranças automáticas, as operações interrompidas.

**Provas:**
- **Ensaio no treino** em transação desfeita (`scripts/asaas-ensaio-asa4-1b.mjs --confirmar`): **41/41**. Cobre:
  - a escolha, quem pode, a unidade desligada e a auditoria;
  - os 12 boletos sem prazo pelo carnê, com o Pix no prazo;
  - a virada do split pegando os 12;
  - o carnê pondo a régua na fila;
  - a lista: o mínimo, o acesso registrado e "aberta", o limite de 20 por IP, o link novo invalidando o antigo, a revogação e o envio contando para cada boleto;
  - os 6 casos: com o boleto vivo, recusado; depois do cancelamento da operação, passa, e a lista mostra a situação nova;
  - o "à mão" contra o do sistema;
  - o aviso de reenvio, uma vez;
  - a troca de 2 para 1, só fora do prazo;
  - a operação interrompida, com o aviso, a lista de pendências e a conclusão;
  - o boleto cancelado pago, com valor, parcela e o que fazer, para o Gerente e o Financeiro;
  - a restauração;
  - as portas fechadas.
- **Provado quebrando:**

  | Modo | Resultado |
  |---|---|
  | `--quebrar=trava` | 8 falhas |
  | `--quebrar=mao` | 1 falha |
  | `--quebrar=pendencia` | 1 falha |
  | `--quebrar=lista` | 2 falhas |

- **Sandbox, 12 boletos, pelo caminho real do servidor** (`asaas-asa4-1b.integracao.test.ts`, pagador sem contato): **4/4**.
  - a assinatura criou os 12 de uma vez, todos pelo cadastro do carnê, sem "Enviada pelo Asaas";
  - no Asaas, os 12 estão num único cadastro `riszon-carne:`, sem contato e sem o aviso de criação; o cadastro principal não tem nenhum deles;
  - a página da lista mostrou os 12, com o link e a linha digitável;
  - na troca de 2 para 1, só os de fora do prazo foram cancelados no Asaas, como cancelamento do sistema;
  - no fim, os 12 ficaram cancelados.
- **O que não foi provado no sandbox:**
  - **A limitação:** os 6 casos não passaram pela tela, porque as portas exigem a sessão de quem faz. No banco, os 6 estão provados no ensaio. No servidor, o cancelamento é o mesmo da troca de forma, que foi provado no sandbox.
  - **O teste do Jeferson** cobre esses casos pela tela (roteiro no relatório).

### 19.28 Entrega 3 — renegociação assinada pela ZapSign: PLANO (15/11/2026; migração 4017; APROVADO com ajustes em 15/11/2026: 19.28.9 e 19.28.10; a construção espera o "pode" do Jeferson)

**Pedido do Jeferson (15/11/2026):**
- pular a 1C, que fica esperando o Asaas com a 4016 reservada;
- planejar a renegociação, com a escolha da forma oferecida de novo no fechamento;
- mostrar no plano:
  - o que acontece com as taxas da rede já retidas das parcelas renegociadas;
  - como fica a parcela vencida que entra na renegociação, com multa e juros;
  - o que muda para a venda na forma 2, com a página da lista.

**O que a especificação já decidiu:**
- D15 e 19.10, entrega 2: "as cobranças antigas só são canceladas depois da assinatura do termo; as novas nascem pela mesma regra da entrega 1";
- seção 7: "Renegociação só cancela as cobranças antigas depois da assinatura do novo contrato";
- 19.26.1: a renegociação cancela no Asaas os boletos das parcelas renegociadas na mesma operação, depois da confirmação;
- 19.27: na venda na forma 2, a escolha da forma é oferecida de novo no fechamento.

#### 19.28.1 Como funciona hoje (conferido no código)

1. **Quem faz:** `save_renegotiation` (0190). Pode renegociar o Gerente da unidade, o Financeiro da Franqueadora e o Admin Master (`can_renegotiate`).
2. **O valor de partida:** para cada parcela escolhida, `installment_balance` no dia, que dá:
   - o que falta do valor;
   - o benefício perdido (o desconto de pontualidade que deixa de valer com o atraso);
   - a multa: `late_fee_percent`, 2% por padrão, sobre o valor;
   - os juros: `monthly_interest_percent`, 1% ao mês por padrão, por dia de atraso.
3. **O desconto:** a diferença entre o original e o novo total.
   - Acima do limite da rede, ou dado por quem não é Gerente, espera a autorização do Gerente (`authorize_renegotiation`).
4. **Sem autorização pendente, a renegociação é aplicada na hora** (`apply_renegotiation`):
   - as parcelas antigas ficam "renegociada";
   - as novas nascem com `renegotiation_id`;
   - o razão recebe a multa e os juros incorporados (4.1.01), o benefício perdido (1.1.01) e o desconto (1.9.02) ou o acréscimo (4.1.01).
5. **Os boletos vivos das antigas (4015):** são cancelados no Asaas nessa mesma hora, depois da confirmação.
6. **O termo:** é **impresso** (`/renegociacoes/[id]/acordo`). As etapas "acordo assinado", "cobrança emitida" e "pagamento confirmado" são marcadas à mão.
7. **As parcelas novas não ganham cobrança sozinhas:** `_auto_charge_due` ignora parcela com `renegotiation_id`.
8. **Os meios da tela de renegociação** ainda são os antigos: boleto, Pix, recorrência no cartão, cartão parcelado (maquininha) e depósito.

**Diferença entre hoje e a especificação:** hoje o boleto antigo é cancelado **antes** de o paciente assinar. A 4017 inverte isso: nada antigo é cancelado antes da assinatura.

#### 19.28.2 O fluxo novo

1. **Montar e salvar.** É a mesma tela, com as mesmas pessoas e o mesmo cálculo.
   - Com desconto acima do limite, ou dado por quem não é Gerente: a autorização do Gerente vem **antes** do envio, como hoje.
2. **"Aguardando assinatura".**
   - A renegociação ganha esse estado novo.
   - **Nada muda nas parcelas antigas:** elas continuam em aberto, e os boletos delas continuam valendo.
   - As antigas ficam presas a ela: não entram em outra renegociação (`RENEGOTIATION_PENDING`, estendido a este estado).
   - Os valores ficam **congelados no dia do salvamento** (19.28.4).
3. **O termo pela ZapSign.**
   - Modelo novo nas Assinaturas: "Termo de renegociação", tipo `renegotiation`, origem `payment_renegotiation`.
   - O texto sai do termo impresso de hoje e nasce como **texto provisório**, como os outros modelos, até a revisão do jurídico.
   - O envio é o mesmo dos contratos, com os mesmos signatários e a mesma regra de autenticação.
   - **Antes de enviar,** a tela diz: "Quando o cliente assinar, N boletos já entregues serão cancelados." Se for 0, não pergunta.
4. **Assinado (webhook da ZapSign, a mesma porta do contrato):**
   1. Primeiro, o Asaas: os boletos vivos das antigas são cancelados (`comBoletosCancelados`, motivo "renegociação"). Se algum já estiver pago, tudo para (item 6).
   2. Depois, o banco, numa transação só:
      - as antigas ficam "renegociada";
      - as novas nascem;
      - os lançamentos do razão são feitos;
      - a etapa "acordo assinado" fica marcada, com a origem "assinatura digital".
   3. Por fim, as cobranças das novas nascem pela regra da entrega 1, com a forma escolhida (19.28.5).
   - O aviso repetido da ZapSign não aplica duas vezes: a guarda é o `applied_at`, que já existe.
5. **Recusado, cancelado ou vencido na ZapSign:**
   - a renegociação fica "não assinada";
   - as antigas voltam a poder ser renegociadas;
   - nada no Asaas muda;
   - quem enviou e o Gerente recebem um aviso.
6. **O paciente paga uma parcela antiga antes de assinar:**
   - qualquer baixa numa antiga **cancela a renegociação pendente**, porque o acordo deixou de bater;
   - o termo é cancelado na ZapSign;
   - quem negociou e o Gerente recebem o aviso "O cliente pagou uma parcela da renegociação antes de assinar: refaça o acordo".
   - Se o pagamento chegar **depois** da assinatura, com o boleto já cancelado, vale o alerta da 4015 ("Pagaram um boleto que o riSZon tinha cancelado").
7. **Falha no meio** (Asaas cancelou e o banco não aplicou): vira operação interrompida, com aviso e o botão "concluir", como na 4015.
   - **Termo assinado e não aplicado é a pior situação:** o aviso diz isso com essas palavras.
8. **Sem ZapSign (exceção).** Recomendo manter o termo impresso só como exceção:
   - só o Gerente ou o Admin Master;
   - com o PDF assinado anexado, obrigatório, numa pasta privada;
   - ao anexar, o caminho é o mesmo do item 4.

#### 19.28.3 As taxas da rede das parcelas renegociadas

- **Regra de hoje (`_apply_fee_split`, 0370):** a taxa da rede nasce em cada **baixa**, sobre o valor da baixa, uma vez só por baixa.
  - Ela não depende da parcela continuar viva: renegociar não devolve nem refaz taxa de baixa já feita.
- **O que já foi pago antes da renegociação:**
  - a taxa dessas baixas fica como está: retida pelo split, se a baixa veio pelo Asaas, ou na conta a pagar da unidade, se veio fora dele;
  - essas baixas eram dinheiro recebido, e a renegociação só trata o que falta.
- **O que falta e vai para as parcelas novas:**
  - paga taxa só quando cada parcela nova for paga, sobre o valor pago;
  - com o split na origem, se for pelo Asaas, ou na conta a pagar, se for em dinheiro.
- **Nunca em dobro:** a parcela antiga renegociada não tem mais baixa, então não gera taxa. O boleto antigo cancelado não liquidou split, então não há nada a desfazer no Asaas.
- **Multa e juros incorporados pagam taxa quando recebidos.** É o mesmo que acontece hoje quando a parcela atrasada é paga com multa: a base é o valor da baixa.
- **Desconto da renegociação:** reduz a base das taxas futuras. Não devolve taxa de baixa anterior.
- **Cartão parcelado pelo Asaas:** a parcela de um bloco continua sem poder ser renegociada (4015). É preciso cancelar ou estornar o parcelamento antes. Por isso, a "taxa a reter" do parcelado nunca entra numa renegociação.

**Exemplo com as taxas de produção (17%):**

| | Parcela A | Parcela B |
|---|---|---|
| Valor | R$ 500,00 | R$ 500,00 |
| Situação em 15/11 | venceu em 15/10, 31 dias de atraso, nada pago | vence em 15/12, R$ 300,00 já pagos em dinheiro |
| Taxa já cobrada | nenhuma | 17% de 300 = **R$ 51,00**, na conta a pagar da unidade |
| Entra na renegociação | 500,00 + multa 10,00 + juros 5,17 = **515,17** | **200,00** |

- **Renegociação:** 715,17 em 3 parcelas de **R$ 238,39**.
  - Taxa de cada parcela nova, se paga: 14,30 + 4,77 + 7,15 + 14,30 = **R$ 40,52**.
  - Nas três: **R$ 121,56**.
- **Total de taxa dessa dívida:** 51,00 + 121,56 = **R$ 172,56**.
  - Sem atraso nenhum, seriam 17% de 1.000,00 = R$ 170,00.
  - A diferença de R$ 2,56 é a taxa sobre os R$ 15,17 de multa e juros, com 1 centavo de arredondamento em cada uma das 4 taxas.
- **Com desconto de R$ 15,17** (o Gerente dispensa a multa e os juros): o novo total é 700,00, a taxa das novas é R$ 119,00, e o total volta a **R$ 170,00**.

#### 19.28.4 A parcela vencida, com multa e juros

- **No salvamento,** `installment_balance` calcula, no dia:
  - **multa:** `late_fee_percent` (2% por padrão) sobre o valor da parcela, mais o benefício perdido;
  - **juros:** `monthly_interest_percent` (1% ao mês por padrão), dividido por 30, vezes os dias de atraso, descontada a carência;
  - **benefício perdido:** o desconto de pontualidade, se a parcela tinha.
- **O termo mostra cada valor separado:** valor, benefício perdido, multa, juros, desconto e o novo total. Isso já existe no termo impresso.
- **Valores congelados no dia do salvamento:**
  - entre o salvamento e a assinatura, a multa e os juros **não** crescem no acordo;
  - o termo diz "valores calculados em dd/mm/aaaa".
- **Prazo do termo** (recomendação):
  - até **5 dias corridos**, e nunca depois do 1º vencimento novo;
  - vencido o prazo, o termo é cancelado e é preciso refazer o acordo, com o cálculo do dia.
  - Assim, os juros que o acordo deixa de cobrar são no máximo os de 5 dias.
- **Enquanto espera,** a parcela antiga continua com o boleto dela, que tem a multa e os juros do Asaas (`fine` e `interest`). Se o paciente pagar esse boleto, vale o item 6 de 19.28.2.
- **No razão, na aplicação:**
  - a multa e os juros entram como receita financeira (4.1.01), como hoje;
  - o benefício perdido entra em 1.1.01;
  - o desconto, em 1.9.02;
  - os juros do parcelamento novo (Tabela Price), em 4.1.01.
- **As parcelas novas,** se atrasarem, têm multa e juros próprios, pela mesma regra de qualquer parcela. No Asaas, a cobrança nova sai com a multa e os juros dela.
- **Dispensar multa e juros** é dar desconto. A regra de autorização continua a de hoje.

#### 19.28.5 A forma dos boletos e a página da lista (decisão 3b: um link só por venda)

- **A escolha da forma:** se as parcelas novas têm boleto, o fechamento oferece de novo "Um boleto por mês" ou "Todos os boletos agora", com os mesmos textos e as mesmas pessoas da 1B.
  - Já vem marcada a forma da venda de origem.
  - Se as antigas vierem de vendas com formas diferentes, vem marcado "Um boleto por mês".
  - A escolha fica gravada na renegociação (`payment_renegotiations.boleto_mode`) e vale para as parcelas novas.
- **Forma 2 na renegociação:** na assinatura, todos os boletos novos nascem de uma vez, pelo cadastro do carnê, como na 1B.
- **A página da lista (decisão 3b): um link só por venda.**
  - **A regra:** a lista da venda passa a mostrar os boletos novos da renegociação e marca os antigos como "Substituído pela renegociação — não pague". É a mesma regra da troca de vencimento.
  - O link continua o mesmo, e sai o aviso "A lista de boletos mudou: reenvie o link".
- **Como a lista acha as parcelas novas:** hoje ela lê as parcelas pela venda (`negotiation_id` ou `direct_sale_id`), e a parcela de renegociação não tem venda. Por isso, a 4017 grava na renegociação **as vendas de origem** (`origin_negotiation_ids` e `origin_direct_sale_ids`).
  - O cálculo é feito no salvamento e segue a cadeia: a renegociação de uma renegociação herda as vendas da primeira.
  - A lista da venda lê as parcelas dela e as das renegociações que vêm dela.
- **Nenhum impedimento de segurança.** A lista continua mostrando só o primeiro nome, o valor, o vencimento, a situação e o boleto, do mesmo cliente, com o mesmo código, o mesmo limite, a mesma revogação e fora dos buscadores.
  - O prazo da lista passa a ser o último vencimento das parcelas novas mais 5 dias.
- **Um ponto técnico para você decidir: a renegociação que junta parcelas de duas vendas** do mesmo cliente.
  - **(a) recomendado:** os boletos novos aparecem na lista de cada venda de origem, e as duas recebem o aviso "A lista mudou". O cliente que guardou qualquer um dos links vê tudo, e nenhum boleto fica sem lista.
  - **(b)** aparecem só na lista da venda mais recente, e a outra mostra as antigas como substituídas.
- **A venda que não tinha lista:** a venda estava na forma 1 e a renegociação escolheu a forma 2.
  - O botão "Gerar link da lista" aparece nas Cobranças da venda, como na 1B, e quem negociou envia.
- **Forma 1 na renegociação:** os boletos novos nascem um a um, perto de cada vencimento, pela rotina da entrega 1. Se a venda tem lista, eles aparecem nela quando nascem, e as antigas aparecem como substituídas.
- **Antes da assinatura:** a lista não muda, porque nada foi cancelado.

#### 19.28.6 Os meios das parcelas novas (decisão 4a, com permuta)

- **Entram:**
  - Pix, boleto e cartão à vista, pelo Asaas;
  - cartão parcelado pelo Asaas, com as regras do bloco (2 a 21 parcelas, mês a mês, nasce inteiro na assinatura);
  - dinheiro;
  - **permuta**, com o controle da 4011:
    - só o Gerente ou o Admin Master (`_is_manager_or_admin`);
    - descrição obrigatória (`PERMUTA_DESCRIPTION_REQUIRED`);
    - não vira cobrança, e a baixa é a da permuta.
- **Ficam fora:** a recorrência no cartão (ASA4B) e o depósito.
- **A maquininha (ponto 3 abaixo):** fica na renegociação enquanto a chave da rede "maquininha na venda direta" (`sale_method_settings.card_machine_direct_sale`) estiver ligada, com o adquirente como hoje.
  - Quando o Admin Master desligar a chave, ela sai da venda direta e da renegociação ao mesmo tempo.
- **Quitação antecipada à vista** continua sendo uma renegociação de 1 parcela, por Pix ou cartão.

#### 19.28.7 O que a 4017 faz

1. **A renegociação:**
   - estados novos: "aguardando assinatura", "não assinada" (recusada ou cancelada na ZapSign), "expirada" e "cancelada pelo pagamento";
   - colunas novas:
     - `boleto_mode`;
     - `sign_deadline`, o prazo do termo;
     - `origin_negotiation_ids` e `origin_direct_sale_ids`;
     - `external_confirmed_by`, `external_confirmed_at` e a lista das cobranças externas confirmadas;
   - `save_renegotiation` deixa de aplicar na hora;
   - `apply_renegotiation` só roda com o termo assinado (webhook) ou com o PDF anexado (exceção).
2. **A ZapSign:**
   - o tipo de modelo `renegotiation`, a origem `payment_renegotiation` e o modelo provisório;
   - o prazo de assinatura do documento igual ao `sign_deadline`;
   - `signature_apply_webhook` ganha o ramo da renegociação:
     - assinado → aplica;
     - recusado ou cancelado → "não assinada";
     - vencido → "expirada".
3. **A rotina diária:** expira a renegociação vencida sem assinatura, cancela o termo na ZapSign e avisa (ponto 2).
4. **A trava:** a baixa numa parcela presa a uma renegociação pendente cancela a renegociação, cancela o termo e avisa. Antes disso, a tela da baixa pede a confirmação (ponto 2).
5. **A cobrança externa:** a confirmação do Gerente antes do envio (ponto 1), com `charge_unmark_external` na mesma operação e na auditoria.
6. **As cobranças novas:**
   - `sale_auto_charges` ganha `renegotiation_id`;
   - `_auto_charge_due` aceita parcela de renegociação marcada;
   - o contrato da renegociação é o termo assinado;
   - `_sale_boleto_mode` lê a renegociação.
7. **A lista:** `_boleto_list_read`, o aviso "A lista mudou" e `boleto_list_issue` passam a seguir as vendas de origem (19.28.5).
8. **A tela:**
   - os meios (19.28.6);
   - a escolha da forma no fechamento;
   - o envio do termo com as duas confirmações (boletos que serão cancelados e cobranças externas);
   - o estado da renegociação na ficha, com "Reenviar", "Cancelar envio" e "Anexar termo assinado";
   - o aviso na baixa.
9. **O que muda de momento:** o cancelamento da 4015 na renegociação sai do salvamento e da autorização e passa para a assinatura.

#### 19.28.8 Provas

- **Ensaio no treino**, em transação desfeita, **provado quebrando**. Os modos pedidos pelo Jeferson:
  - `--quebrar=assinatura`: a assinatura deixa de cancelar os boletos antigos e de criar os novos → o ensaio tem de reprovar;
  - `--quebrar=pagamento`: a baixa na antiga antes da assinatura deixa de cancelar a renegociação → tem de reprovar;
  - `--quebrar=expira`: a rotina deixa de expirar o termo vencido → tem de reprovar;
  - `--quebrar=falha`: a falha no meio deixa de virar operação interrompida → tem de reprovar.
- **E os casos:**
  - salvar não cancela nada;
  - aviso repetido da ZapSign não aplica duas vezes;
  - recusa libera as antigas;
  - cobrança externa sem a confirmação recusa o envio, e a confirmação fica na auditoria;
  - taxa já retida intocada, e taxa das novas só na baixa, sobre o valor pago;
  - desconto no principal com a autorização de hoje;
  - multa e juros congelados;
  - o benefício (19.28.10, ponto 4);
  - a lista da venda com os boletos novos e as antigas marcadas, inclusive na renegociação de duas vendas;
  - a permuta só com Gerente ou Admin e com descrição;
  - a maquininha só com a chave ligada;
  - as permissões de hoje.
- **`npm run test:indica`**, além do `npm test`, do `lint` e do `verificar`.
- **Sandbox do Asaas, sem envio:** a renegociação de uma venda na forma 2, com 12 boletos. A assinatura simulada pela porta do webhook cancela os antigos, cria os novos pelo carnê, e a mesma lista mostra os dois.
- **ZapSign:** o envio real do termo só com o "pode" do Jeferson, para o e-mail dele.

#### 19.28.9 Decisões do Jeferson (15/11/2026)

1. **Prazo do termo: 1a.** Até 5 dias corridos, nunca depois do 1º vencimento novo.
2. **Termo impresso: 2a.** Só como exceção, pelo Gerente ou pelo Admin Master, com o PDF assinado anexado.
3. **Lista na forma 2: 3b.** Um link só por venda. A lista da venda mostra os boletos novos e marca os antigos como "Substituído pela renegociação — não pague".
4. **Meios: 4a, com a permuta.** Pix, boleto, cartão, cartão parcelado pelo Asaas, dinheiro e permuta (só o Gerente ou o Admin Master, descrição obrigatória). Ficam fora a maquininha, a recorrência e o depósito; a maquininha só sai quando a chave da rede for desligada (19.28.10, ponto 3).
5. **Parcela antiga paga antes da assinatura: 5a.** A renegociação e o termo são cancelados, com aviso para refazer.

#### 19.28.10 Os pontos acrescentados pelo Jeferson (15/11/2026)

**1. Cobrança antiga emitida fora do riSZon.**
- **Hoje:** a parcela com cobrança marcada como externa (`charge_mark_external`, 4004) trava a renegociação (`CHARGE_ACTIVE`), e a 4015 não a cancela, porque ela não está no Asaas pelo riSZon. A tela mostra só "Não foi possível salvar".
- **Na 4017:**
  - ao enviar o termo, a tela lista as cobranças externas das parcelas antigas, com parcela, vencimento, valor e a nota da marcação;
  - ela diz: "Estas cobranças foram emitidas fora do riSZon. Cancele cada uma no painel do Asaas antes de enviar o termo.";
  - **o Gerente** (ou o Admin Master) marca "Cancelei no painel do Asaas" em cada uma;
  - sem isso, o envio é recusado (`EXTERNAL_NOT_CONFIRMED`).
- **Na confirmação,** a marcação externa é desfeita (`charge_unmark_external`, motivo "cancelada no painel do Asaas para a renegociação"), na auditoria, com quem confirmou e quando.
- Se mesmo assim essa cobrança for paga, o pagamento não chega ao riSZon, porque ela é externa. A baixa é dada à mão, e aí vale a regra de pagamento antes ou depois da assinatura.

**2. Entre salvar e assinar.**
- **Na ficha:** a faixa "Renegociação aguardando assinatura", com o prazo e quem negociou.
  - Ela aparece para os papéis que lidam com pagamento (`can_receive_payment`): Recepção, Gerente, Financeiro da Franqueadora e Admin Master.
  - Em cada parcela presa, aparece a marca "Em renegociação".
- **Na baixa** de uma parcela presa, a tela avisa: "Esta parcela está numa renegociação aguardando assinatura. Registrar este pagamento cancela o acordo." A baixa só segue com a confirmação. Ela não amplia quem pode dar baixa.
- **Os avisos de cobrança vencida do Asaas nesses dias:**
  - **o que acontece:** a régua do Asaas é do cadastro do pagador, não da cobrança. Nesses até 5 dias, os boletos antigos continuam valendo e o Asaas continua mandando os avisos da régua (lembrete antes, no dia, vencida e novo aviso de vencida), conforme a régua da unidade. Isso é verdade: até assinar, o cliente deve aquelas parcelas.
  - **o que eu não recomendo:** desligar os avisos do cadastro nesses dias. Isso desliga os avisos de todas as outras cobranças do cliente e depende de religar depois. Mudar o vencimento dos boletos antigos também não: o Asaas manda "cobrança alterada" e muda a multa.
  - **a proposta:**
    - a mensagem que leva o termo diz, em uma linha: "Até você assinar, os boletos atuais continuam valendo. Se pagar algum deles antes de assinar, o acordo é cancelado e refeito.";
    - o prazo curto (5 dias) limita a sobreposição;
    - na assinatura, os antigos são cancelados e os avisos deles param.
- **Prazo vencido sem assinatura:**
  - a rotina diária marca a renegociação como "expirada" e cancela o termo na ZapSign;
  - nada muda nas parcelas antigas, nem os boletos delas;
  - as antigas voltam a poder ser renegociadas;
  - **quem negociou e o Gerente** recebem o aviso "Renegociação expirada sem assinatura: as parcelas antigas continuam valendo".
- **O responsável pelo envio:** **quem negociou** (`created_by`) envia e reenvia o termo e o link, como na venda. Ele recebe os avisos de recusa, expiração e assinatura, e o Gerente recebe cópia.

**3. O contrato de tratamento antigo e a maquininha.**
- **A regra:** a renegociação assinada a partir da 4017 segue a regra nova, mesmo que a venda seja antiga. As parcelas novas ganham cobrança automática pela regra da entrega 1.
  - Elas só nascem no Asaas se a unidade estiver ligada em Cobranças automáticas e com a conta pronta, como qualquer cobrança.
- **Em que ponto está o cartão parcelado pelo Asaas:**
  - o código e o banco estão na produção desde 15/11/2026 (4013 e 4014, versão 0.451.0);
  - mas **nenhuma unidade tem conta Asaas de produção**: as chaves de produção só entram na ASA7, com a sua aprovação;
  - você ainda não testou o parcelado pela tela.
  - **Ou seja: na produção, ele ainda não funciona de verdade.**
- **Por isso, a maquininha fica na renegociação até lá.**
  - Ela segue a mesma chave da rede que já controla a maquininha na venda direta.
  - A chave sai só com a decisão do Admin Master, depois de o parcelado funcionar na produção.
  - Assim a venda direta e a renegociação mudam juntas.

**4. O benefício de pontualidade.**
- **A regra de hoje** (conferida em `installment_balance` e `apply_renegotiation`):
  - **parcela antiga em dia:** entra pelo valor dela, que já é com o benefício. O benefício **não é perdido**, porque não houve atraso.
  - **parcela antiga vencida:** o benefício perdido (`benefit_discount_cents`) entra no valor de partida, separado no termo, e vai ao razão em 1.1.01, "Benefício perdido incorporado em renegociação".
    - O Gerente pode dispensá-lo como desconto, com a autorização de hoje.
  - **parcelas novas:** nascem **sem benefício em risco** (`benefit_discount_cents` = 0). Se atrasarem, pagam só a multa e os juros delas, sobre o valor da parcela.
- **Mantida.** A 4017 não muda essa regra, e o ensaio confere os três casos.

**5. O desconto no principal.**
- **Confirmado: continua com a autorização de hoje** (`save_renegotiation`):
  - desconto acima do limite da rede (`commercial_rules.max_discount_percent`, da unidade ou da rede) espera a autorização do Gerente;
  - qualquer desconto dado por quem não é Gerente também espera;
  - o Gerente decide em `authorize_renegotiation`, e só depois disso o termo é enviado.
- **Confirmado: a taxa da rede incide sobre o valor efetivamente pago.** A base é o valor de cada baixa (`_apply_fee_split`, `p_amount_cents` = `amount_cents` da baixa).
  - O desconto reduz o que será pago e, por isso, a taxa.
  - A taxa das baixas feitas antes da renegociação não muda.

**6. O ensaio:** os quatro modos de quebra pedidos e o `npm run test:indica` estão em 19.28.8.

#### 19.28.11 Várias vendas: decisão 3a com a condição do pagador e as respostas às dúvidas (15/11/2026)

**Decisão do Jeferson: 3a, com uma condição.**
- **A regra:** na renegociação de duas ou mais vendas, os boletos novos aparecem na lista de cada venda de origem, e todas recebem o aviso "A lista mudou".
- **A condição:** o boleto novo só aparece na lista de uma venda se o pagador dessa venda for o mesmo pagador da renegociação.
  - Se forem pagadores diferentes, a lista daquela venda mostra só as parcelas antigas como "Substituído pela renegociação — não pague", sem os boletos novos e sem valores do acordo.
  - O ensaio prova esse caso.
- **Aprovados como estão:**
  - os avisos do Asaas ligados entre salvar e assinar, com a frase no termo;
  - a maquininha sai da renegociação junto com a chave da venda direta;
  - o benefício de pontualidade e o desconto no principal seguem as regras de hoje.

**Como o riSZon sabe quem é o pagador (conferido):**
- O responsável financeiro é **do cliente**, não da venda: `client_guardians.is_financial`, no máximo um por cliente (4003).
- Cada cobrança grava o pagador do dia em que foi emitida: `charges.payer_kind`, `payer_guardian_id` e `payer_cpf` (4004).
- A renegociação exige o mesmo cliente (`CLIENT_MISMATCH`). Por isso, hoje, as vendas de uma mesma renegociação têm o mesmo pagador.
  - **A exceção real** é a troca do responsável financeiro entre a venda e a renegociação: os boletos da venda saíram no nome do responsável antigo, e os novos saem no nome do atual.
- **Na 4017:**
  - a lista guarda o pagador dela (`boleto_lists.payer_kind` e `payer_cpf`), o dos boletos da venda quando o link é gerado;
  - um boleto novo só entra na lista se o pagador dele for igual;
  - o ensaio troca o responsável financeiro e confere que a lista antiga não mostra os boletos novos nem valores do acordo.

**Dúvida 1. Quantas vendas uma renegociação pode juntar?**
- **Qualquer quantidade.** `save_renegotiation` não tem limite.
  - Ela exige o mesmo cliente, a mesma unidade e parcelas em aberto ou parciais.
  - Ela mistura vendas de plano, vendas diretas e parcelas de renegociações anteriores.
- **Achado:** ela **não confere se a venda de origem está fechada.** Dá para renegociar parcela de uma proposta que ainda não virou venda.

**Dúvida 2. Clientes diferentes com o mesmo responsável financeiro?**
- **Não dá hoje** (`CLIENT_MISMATCH`).
- **O que seria preciso** (não construir):
  1. a renegociação passar a ser **do pagador**, não do cliente, com a lista dos clientes de cada parcela;
  2. cada parcela nova ganhar um cliente, porque a ficha, o razão e as Cobranças da venda são por cliente. Ou as parcelas novas ficam divididas por cliente, uma linha de cada para cada vencimento, ou vem um conceito novo de "conta do responsável";
  3. o termo assinado pelo responsável, citando cada cliente e cada venda;
  4. no Asaas, o cadastro do pagador já é o do responsável, então a cobrança não muda. Muda a referência: hoje uma cobrança é de uma parcela de um cliente;
  5. a lista por venda (19.28.5) continua valendo, e a condição do pagador já cobre esse caso.
- É uma entrega à parte, com plano próprio, se você quiser.

**Dúvida 3. Como o valor pago na parcela nova é atribuído às vendas de origem?**
- **Hoje, não é atribuído a nenhuma venda**, e a 4017 não muda isso. A parcela de renegociação, por regra do banco (0189), não pertence a uma venda, porque pode juntar várias.
- **Comissão de quem vendeu:** o riSZon **não tem comissão de vendedor**.
  - O repasse do dentista é por procedimento realizado, por competência, e não lê pagamento nenhum.
  - As metas creditam o vendedor no fechamento, pelo valor da venda.
  - A "receita recebida" das metas é coletiva e conta todo pagamento, inclusive os da renegociação.
- **Indica +Risos:**
  - os pontos nascem no fechamento da venda de plano, pelo valor fechado, e ficam em carência;
  - a carência termina pela data ou mais cedo, quando a 1ª parcela da venda é paga;
  - a renegociação não muda pontos, nem com desconto;
  - **o efeito de hoje, que a 4017 mantém:** se a 1ª parcela da venda foi renegociada, ela nunca fica "paga". A liberação antecipada deixa de acontecer, e os pontos saem só pela data da carência;
  - o pagamento das parcelas novas não mexe no Indica.
  - O ensaio confere isso, e o `npm run test:indica` roda junto.
- **Relatórios por venda:**
  - nas Cobranças da venda, as parcelas antigas aparecem como "renegociada", e as novas aparecem na ficha, separadas, com o código da renegociação (RN-…);
  - o Painel de recebíveis e a taxa de atraso da unidade contam as novas e ignoram as "renegociada", para não contar a dívida duas vezes;
  - as taxas da rede contam todo pagamento recebido, sem olhar a venda.

**Dúvida 4. A venda cancelada depois da renegociação.**
- **Hoje há uma falha, e ela já existe na produção:**
  - o cancelamento do plano (`apply_plan_cancellation`, 0360) só cancela as parcelas "em aberto" da própria venda. As parcelas novas da renegociação que vieram dela **continuam em aberto e continuam sendo cobradas**;
  - o acerto conta só o dinheiro pago nas parcelas da própria venda e **ignora o que foi pago nas parcelas da renegociação**. O cliente pode ficar com uma parcela de acerto e com as parcelas da renegociação ao mesmo tempo: **cobrança em dobro**;
  - a venda direta fechada não tem cancelamento, e nenhuma função desfaz uma renegociação aplicada.
- Com a 4017, as parcelas novas passam a ter cobrança automática no Asaas, e essa falha fica mais grave.

**O que muda no desenho da 4017 (espera a sua aprovação):**

| | Proposta | Alternativa |
|---|---|---|
| **A. Cancelar venda com parcelas renegociadas** | **(a) recomendado:** o cancelamento do plano é **recusado** enquanto a venda tiver parcelas numa renegociação aplicada com parcelas novas em aberto (`RENEGOTIATED_OPEN`). A tela diz: "Esta venda tem parcelas no acordo RN-…, ainda em aberto. O cancelamento dela fica para o distrato." A solução completa vai para a entrega do distrato (4020). | **(b)** a 4017 resolve: o cancelamento cancela a parte das parcelas novas que veio dessa venda, na proporção, e o acerto conta o que foi pago nelas. Com uma venda só, é direto; com várias vendas, o acordo teria de ser dividido, e a renegociação muda de tamanho. |
| **B. Renegociar parcela de venda não fechada** | **(a) recomendado:** recusado (`SALE_NOT_CLOSED`). Só entra parcela de venda fechada ou de renegociação aplicada. | **(b)** deixar como hoje. |
| **C. A condição do pagador** | a lista guarda o pagador e só mostra boleto novo do mesmo pagador (acima). Já é a sua regra; está aqui só para registro. | — |

- **Hoje, na produção:** a recusa de A também protege a renegociação manual que já existe, porque a falha não depende da 4017.
  - Ela entra na 4017 e sobe junto.

#### 19.28.12 Aprovação de A(a) e B(a), com os ajustes da A (Jeferson, 15/11/2026)

**A. Cancelar venda com parcelas renegociadas: recusar por enquanto.** A solução completa fica para o distrato (4020).

**A.1 A correção na produção, separada da 4017: migração `4015a`** (`supabase/migrations/4015a_asa4_recusa_cancelar_venda_com_acordo_aberto.sql`, versão 0.453.1 (saiu como 0.452.1 e virou 0.453.1 porque a outra sessão publicou a 0.453.0 antes), Asaas 0.13.1).
- **O que faz:** recusa o cancelamento enquanto a venda tiver parcelas num acordo com parcela nova em aberto, seguindo a cadeia (acordo de acordo), ou numa renegociação esperando a autorização do Gerente.
- **Onde recusa** (gatilhos, para valer por qualquer caminho):
  1. ao abrir o termo de cancelamento do plano;
  2. ao efetivar, o que pega também o termo aberto antes da correção;
  3. ao cancelar a venda direta.
- **O erro e a tela:**
  - o banco recusa com `RENEGOTIATED_OPEN: RN-…`;
  - a tela diz o código do acordo, o motivo e a quem recorrer (`src/lib/acordo-em-aberto.ts`);
  - o manual (6.6) e o changelog (0.453.1) explicam.
- **A porta de exceção:** a marca `risarte.cancelar_com_acordo`, para a função autorizada da A.3. Só uma função do banco liga essa marca, nunca a tela.
- **Risco:**
  - um cancelamento legítimo de venda com acordo em aberto fica parado até a exceção (A.3) ou o distrato;
  - um termo de cancelamento já aberto nessa situação não consegue ser efetivado (a conferência da migração conta quantos são);
  - nenhum dado é alterado.
- **Desfazer:** apagar os 3 gatilhos e as 2 funções (o comando está no cabeçalho da migração). Nada mais muda.
- **Ensaio no treino** (`scripts/asaas-ensaio-4015a.mjs`): **13/13**. Provado quebrando: `--quebrar=trava`, sem os gatilhos, reprova 7 conferências.

**A.2 O levantamento do que já aconteceu:** `docs/asaas/levantamento-cancelamentos-com-acordo.sql`.
- É só leitura, para o SQL Editor da produção.
- Lista cada venda cancelada (plano ou venda direta) com parcelas renegociadas, com:
  - unidade, cliente, data e código do cancelamento;
  - a parcela de acerto;
  - os acordos, seguindo a cadeia;
  - as parcelas do acordo em aberto e o que foi pago nelas;
  - a parte do acordo que veio da venda;
  - o valor **possivelmente** cobrado a mais. É um teto para conferir caso a caso.
- Conferida no treino com um caso montado numa transação desfeita.
- **A correção de cada caso é proposta depois do resultado, e nada é alterado antes da aprovação do Jeferson.**

**A.3 O caminho de exceção até o distrato (PROPOSTA, espera aprovação; não está construído).**
- **Quem pede:** o Gerente, na própria tela do cancelamento recusado, com o botão "Pedir exceção ao Financeiro" e o motivo. Vai um aviso ao Financeiro da Franqueadora e ao Admin Master.
- **Quem autoriza:** só o **Financeiro da Franqueadora** ou o **Admin Master**. A porta nova é `plan_cancellation_with_agreement`.
- **Só para acordo de uma venda só.** Se o acordo juntou parcelas de outra venda, a exceção também é recusada, e o caso espera o distrato. Dividir um acordo de várias vendas é a parte grande, e é do distrato.
- **O que acontece com as parcelas do acordo em aberto:**
  - são canceladas na mesma operação;
  - os boletos delas são cancelados antes no Asaas, pelo caminho da 4015 (com a confirmação e a operação interrompida, se falhar no meio);
  - o acordo fica "encerrado pelo cancelamento da venda".
- **Como o acerto conta o que o cliente já pagou no acordo:** o "pago" do acerto passa a ser o pago nas parcelas da venda **mais** o pago nas parcelas do acordo, inclusive nos acordos da cadeia.
  - Assim, se o cliente deve, o acerto já desconta o que ele pagou no acordo; se a unidade devolve, a devolução já inclui o que ele pagou no acordo.
- **Na auditoria:**
  - quem pediu e quem autorizou;
  - o motivo;
  - os códigos dos acordos;
  - as parcelas canceladas;
  - o pago no acordo que entrou no acerto.
- **Tamanho:** médio. É uma porta nova e uma versão do acerto que soma o acordo, sem mexer no cancelamento normal.
  - **O mínimo que evita a cobrança em dobro** é exatamente isso, limitado ao acordo de uma venda só.
  - Recomendo construir na entrega seguinte à 4017, com o seu "pode". Até lá, vale a recusa da 4015a.

**Registrado na entrega do distrato (4020):** ela precisa tratar:
- o **acordo com várias vendas**: dividir a parte de cada venda pela proporção das parcelas de origem, ou cancelar o acordo inteiro e refazer o das outras vendas;
- o **valor já pago nas parcelas renegociadas**, que entra no acerto de cada venda, na mesma proporção;
- a cadeia de acordos.

**B. Renegociar parcela de venda não fechada: recusado** (`SALE_NOT_CLOSED`, na 4017).
- A tela diz: "Esta parcela é de uma venda que ainda não foi fechada. Feche a venda (contrato assinado) antes de renegociar."
- Parcela de renegociação aplicada continua aceita.

**Registros, sem construir:**
- **Renegociação de clientes diferentes com o mesmo responsável financeiro:** ideia para uma entrega futura (19.28.11, dúvida 2).
- **Relatório por venda de origem das parcelas renegociadas:** possível, porque a 4017 grava as vendas de origem.

**O ensaio da 4017 inclui também:**
- o cancelamento recusado com acordo em aberto;
- a renegociação de venda não fechada recusada;
- a troca do responsável financeiro entre a venda e a renegociação, com a lista antiga sem os boletos novos e sem valores do acordo.

#### 19.28.13 As renegociações no Financeiro: o que a 4017 grava para a tela futura

**Já existe plano?** Não.
- Hoje as renegociações aparecem só na ficha do cliente e como "origem: renegociação" no Painel de recebíveis.
- Nem o roteiro (ROADMAP) nem o documento do Financeiro têm uma tela de renegociações.
- Registrado no backlog do riSZon (pelo comando `npm run backlog`, item novo).

**O que o Jeferson quer ver** (por unidade e na rede, mês a mês, com comparação entre unidades):
- quanto a unidade tem em renegociação: valor, quantidade de acordos e de clientes, em aberto e pago;
- a situação dos acordos: aguardando assinatura, em dia, em atraso, quitados e expirados;
- o que foi dispensado: desconto no principal, multa, juros e benefício de pontualidade;
- o efeito no fluxo de caixa, no DRE e nos recebíveis.

**Quem vê:** o Gerente, só a sua unidade; o Financeiro da Franqueadora e o Admin Master, a rede.

**O que já é gravado hoje e serve de base:**
- **a renegociação** (`payment_renegotiations`): unidade, cliente, parcelas de origem, os totais de partida (principal, benefício perdido, multa, juros), o desconto total, o novo total, o percentual, os juros do novo parcelamento, quem fez, quando, quando foi aplicada e se precisou de autorização;
- **as parcelas antigas** continuam gravadas, com a data e o valor originais, como "renegociada" e ligadas ao acordo. A data original não se perde;
- **as parcelas novas,** com as datas e os valores novos e as baixas delas;
- **o razão:**
  - multa e juros incorporados (4.1.01);
  - benefício perdido (1.1.01);
  - desconto (1.9.02);
  - juros do parcelamento (4.1.01).

**O que faltava e entra na 4017, porque é barato gravar agora e caro recuperar depois:**
1. **A foto de cada parcela renegociada no dia do acordo** (tabela `payment_renegotiation_sources`), com:
   - a parcela, a venda de origem, o vencimento e o valor originais;
   - os dias de atraso;
   - o que faltava de principal, benefício, multa e juros naquele dia.
   - Hoje só existem os totais. A conta por parcela depende das taxas e da data, e depois não dá para refazer com certeza.
2. **O desconto separado por componente:** `discount_interest_cents`, `discount_fee_cents`, `discount_benefit_cents` e `discount_principal_cents`. Hoje é um número só.
   - **Regra proposta**, a mesma de qualquer acordo de cobrança: o desconto abate **primeiro os juros, depois a multa, depois o benefício perdido e, por último, o principal**.
   - A tela mostra a divisão antes de salvar, e o termo também.
   - **Precisa do seu "ok" na regra.** Se preferir outra ordem, é só trocar.
3. **As datas de cada mudança de estado:** enviado, assinado, recusado, expirado, cancelado pelo pagamento e encerrado. Cada uma com quem fez e o motivo.
4. **As vendas de origem** (`origin_negotiation_ids` e `origin_direct_sale_ids`), que já estavam no desenho (19.28.5).
- Com isso, a tela futura calcula sem gravar mais nada:
  - "em dia / em atraso / quitado", pelas parcelas novas;
  - o fluxo "de quais datas para quais datas", pela foto e pelas parcelas novas;
  - o efeito no DRE, pelo razão e pelo desconto por componente;
  - a parte da renegociação nos recebíveis.

#### 19.28.14 O levantamento na produção e as respostas 1a, 2a e 3a (Jeferson, 15/11/2026)

**O levantamento na produção (15/11/2026):**
- O Jeferson rodou `docs/asaas/levantamento-cancelamentos-com-acordo.sql` no SQL Editor da produção, e o resultado foi "Success. No rows returned".
- **Nenhum plano cancelado nem venda direta cancelada tinha parcelas de renegociação.** Não há caso de cobrança em dobro para corrigir.

**1a. A 4015a na produção: pode, com a pré-conferência antes.**
- **Dependências (conferido):** a 4015a só usa tabelas do núcleo que já existem na produção há meses, e nenhuma função da integração Asaas.
  - `payment_installments` (`status`, `renegotiated_by_id`, `renegotiation_id`), da 0187 e da 0189;
  - `payment_renegotiations` (`status`, `code`, `source_installment_ids`), da 0189 e da 0190;
  - `plan_cancellations`, da 0206;
  - `commercial_sales.cancelled_at`;
  - `direct_sales.cancelled`, da 0161.
  - Na produção já rodaram da 4011 até a 4015.
- **Pré-conferência só de leitura, antes de rodar** (`docs/asaas/pre-conferencia-4015a.sql`), com a mesma regra da 4015a escrita por extenso:
  - **parte 1:** cada termo de cancelamento já aberto (rascunho ou assinado) que vai travar, com unidade, cliente, termo e acordos;
  - **parte 2:** quantos ficam travados (termos abertos, planos e vendas diretas).
  - No treino, ela dá o mesmo número da função da 4015a: 2 planos, 0 termos, 0 vendas diretas.
- Se a parte 1 trouxer algum termo, decidimos cada um antes de rodar.
- **Até a exceção existir,** o cancelamento legítimo de venda com acordo em aberto vai para o Jeferson, caso a caso.

**2a. A ordem do desconto: juros, multa, benefício e principal**, a mesma da dispensa no recebimento manual (19.4, 4004).
- **Como é hoje no recebimento:** o pagamento cobre primeiro o principal, depois o benefício, a multa e os juros (0188). A dispensa leva o que sobrou, então ela cai primeiro nos juros, depois na multa, no benefício e, por último, no principal.
- **Na renegociação (4017):** o desconto é dividido na mesma ordem por uma função só (`_desconto_por_componente`), e o ensaio confere que ela dá o mesmo resultado da dispensa do recebimento para os mesmos valores.

**3a. O caminho de exceção: aprovado, para a entrega logo depois da 4017, antes das demais.** O ajuste do Jeferson:
- **Acordo que ainda não vale** (esperando a autorização do Gerente ou a assinatura do cliente) **não precisa da franqueadora**.
  - A tela oferece "Cancelar o acordo pendente".
  - Quem pode é a mesma pessoa que pode renegociar ou recusar a autorização.
  - Em seguida, o cancelamento da venda segue normal.
- **Só o acordo já assinado, com parcelas em aberto,** exige o Financeiro da Franqueadora ou o Admin Master.
- **A taxa da rede sobre o que o cliente já pagou no acordo continua devida.** Confirmado:
  - a taxa nasce em cada pagamento e só sai quando o pagamento é estornado;
  - o cancelamento não estorna pagamento: a devolução ao cliente vira conta a pagar;
  - é a regra D13, de que repasse feito não é devolvido em distrato.

**Aprovado para a 4017 (Jeferson, 15/11/2026):**
- as quatro coisas da 19.28.13: a foto de cada parcela renegociada, o desconto por componente, a data de cada mudança de situação e as vendas de origem;
- o AP169 registrado.
- **A construção da 4017 começa depois da 4015a na produção.**

### 19.29 Construção da renegociação assinada (4017), em 15/11/2026

**O que a 4017 faz** (`supabase/migrations/4017_asa4_renegociacao_assinada.sql`):
1. **A renegociação:**
   - estados novos: aguardando assinatura, não assinada, expirada e cancelada pelo pagamento;
   - `flow`: as de antes ficam "legado" e continuam como eram;
   - colunas da forma, do prazo, das vendas de origem, do pacote da ZapSign, da assinatura e do fim, e do desconto por componente.
2. **Salvar** (`save_renegotiation`) não aplica. A função confere:
   - venda fechada (contrato assinado) ou acordo aplicado (`SALE_NOT_CLOSED`);
   - os meios da venda direta nova (`_direct_sale_method_ok`; a maquininha só com a chave);
   - a permuta (Gerente ou Admin, com descrição);
   - a regra do cartão parcelado pelo Asaas nas parcelas novas (`_card_block_entries_check`);
   - o prazo (`FIRST_DUE_TOO_SOON`).
   - Grava a foto de cada parcela (`payment_renegotiation_sources`) e o desconto por componente (`_desconto_por_componente`).
3. **Autorizar** (`authorize_renegotiation`) vai para "aguardando assinatura". O acordo "legado" continua aplicando na autorização.
4. **Antes de enviar:**
   - `renegotiation_send_check` diz quantos boletos vivos e quais cobranças externas;
   - `renegotiation_confirm_external` é só do Gerente ou do Admin e fica na auditoria;
   - `renegotiation_mark_sent` recusa `EXTERNAL_NOT_CONFIRMED`.
5. **Assinado:** `renegotiation_apply_signed`.
   - Recusa `SOURCE_CHANGED`. Grava a assinatura, aplica e liga a cobrança automática das novas (`sale_auto_charges.renegotiation_id`, origem `renegociacao`).
   - Exceção: `renegotiation_attach_signed`, com a pasta privada `renegociacoes`.
6. **O fim sem assinatura** (`_renegotiation_end`), com os avisos:
   - `renegotiation_cancel_pending`;
   - `renegotiation_signature_status` (recusado, cancelado, vencido);
   - `renegotiation_expire_run` (a rotina);
   - o pagamento antes da assinatura (o gatilho em `payment_receipts`).
7. **O histórico** de cada situação (`payment_renegotiation_events`, por gatilho).
8. **A cobrança automática:**
   - `_auto_charge_billing` e `_auto_charge_due` aceitam a parcela do acordo, com a forma (`_installment_boleto_mode`);
   - `_charge_prepare_system` põe no carnê o boleto do acordo na forma 2;
   - o cartão parcelado do acordo nasce inteiro (`_card_block_*` com o terceiro argumento);
   - **as assinaturas de antes ficam como passagem para as novas**, para que rodar uma migração antiga de novo não crie duas versões.
9. **A lista da venda:** `_boleto_list_installments` e `boleto_lists.payer_guardian_id`. O boleto do acordo entra na lista da venda de origem só do mesmo pagador, e "a lista mudou" avisa as listas de origem.
10. **A trava da 4015a** conta também o acordo aguardando assinatura.

**O servidor:**
- `src/lib/renegociacao/termo.ts`: o termo pela ZapSign, com o documento do código (`termo-texto.ts`, texto provisório) e o responsável financeiro como signatário (`montarSignatarios` ganhou `pagador`).
- `src/lib/asaas/renegociacao.ts`:
  - `aplicarRenegociacaoAssinada`: os boletos vivos cancelados no Asaas pelo caminho da 4015, o banco, as cobranças novas;
  - `reagirAoTermo`, chamado pelo `webhook-apply.ts`;
  - `rotinaDasRenegociacoes`, na rota da régua: expira, cancela na ZapSign e aplica o assinado que o reprocesso pulou;
  - o aviso "Termo de renegociação assinado e NÃO aplicado".
- `criarCobrancasAutomaticas` ganhou `renegotiationId`.

**As telas:**
- a janela de renegociar: os meios, a descrição da permuta, a forma, o desconto por componente e a frase da espera;
- `termo-da-renegociacao.tsx`: enviar, ver o pacote, cancelar o acordo, anexar o termo assinado e confirmar as externas;
- a faixa "Renegociação aguardando assinatura", a marca "Em renegociação" e a pergunta na baixa.

**Provas:**
- **Ensaio no treino** (`scripts/asaas-ensaio-asa4-renegociacao.mjs --confirmar`): **73/73**. Provado quebrando:

  | Modo | Resultado |
  |---|---|
  | `--quebrar=assinatura` | 15 falhas |
  | `--quebrar=pagamento` | 3 falhas |
  | `--quebrar=expira` | 6 falhas |
  | `--quebrar=falha` | 2 falhas |

- Os ensaios anteriores foram ajustados para a 4017 e passam:
  - 4012: 44/44;
  - 4013: 34/34;
  - 4014: 31/31;
  - 1B: 42/42;
  - 4015a: 13/13.
  - O da 4011 já não rodava antes da 4017, porque rodar a 4011 de novo esbarra na regra de meio que a 4013 ampliou.
- **Régua:** `asaas-asa4-renegociacao.test.ts`.
- **Não provado aqui:**
  - o envio real do termo pela ZapSign (só com o "pode" do Jeferson, para o e-mail dele);
  - a assinatura pela ZapSign de ponta a ponta;
  - as telas pelo navegador (o roteiro do Jeferson).

### 19.30 A exceção: cancelar venda com acordo de renegociação — PLANO (15/11/2026; migração 4017a; AGUARDA APROVAÇÃO)

**De onde vem:**
- 19.28.12 A.3 e 19.28.14 3a, aprovados pelo Jeferson, para a entrega logo depois da 4017, antes das demais.
- Até o distrato (4020), a 4015a recusa o cancelamento da venda que tem parcelas num acordo que ainda não vale ou que ainda tem parcela em aberto. Esta entrega dá o caminho para os dois casos.
- **Numeração:** `4017a`, como a `4015a`, para não mexer na numeração aprovada (mensalidades 4018, reemissão 4019, distrato 4020).

#### 19.30.1 O que a tela mostra quando o cancelamento é recusado

- Hoje a tela diz o código do acordo e a quem recorrer (4015a).
- **Na 4017a:** a tela lista os acordos da venda, com:
  - o código;
  - a situação: aguardando autorização, aguardando assinatura ou assinado;
  - quanto está em aberto e quanto o cliente já pagou nele;
  - se o acordo juntou outras vendas.
- A porta nova é `sale_agreements_read`, só leitura, para quem pode cancelar a venda.
- Cada acordo vem com o caminho dele:

| O acordo | O caminho |
|---|---|
| **Ainda não vale** (aguardando autorização ou assinatura) | Botão **"Cancelar o acordo pendente"** (a porta da 4017, com o motivo). Pode quem pode renegociar ou quem negociou. Depois, o cancelamento da venda segue normal. Não precisa da franqueadora. |
| **Assinado, com parcela em aberto, só desta venda** | Botão **"Pedir exceção ao Financeiro"**, com o motivo. |
| **Assinado, juntando outras vendas** | Não há exceção. A tela diz: "Este acordo junta parcelas de outras vendas. O cancelamento fica para o distrato." |

#### 19.30.2 O pedido e a autorização

- **Pedir:** o Gerente da unidade ou o Admin Master, os mesmos que cancelam o plano hoje.
  - Na venda direta não fechada, também a Recepção, que hoje cancela a venda direta.
  - O pedido vai para a tabela nova `sale_cancel_exceptions`, com a venda, os acordos, o motivo, quem pediu e quando.
  - Aviso ao Financeiro da Franqueadora e ao Admin Master.
- **Autorizar ou negar:** só o Financeiro da Franqueadora ou o Admin Master, com a nota (`sale_cancel_exception_decide`).
  - Quem pediu não autoriza o próprio pedido, nem sendo Admin.
  - A decisão volta como aviso para quem pediu.
- **A autorização vale uma vez e por 7 dias.** Se o acordo mudar nesse meio-tempo (uma parcela paga, outro acordo), ela cai, e é preciso pedir de novo.
- **Tudo na auditoria:** pedido, decisão, uso, os acordos, as parcelas canceladas e o pago no acordo que entrou no acerto.

#### 19.30.3 O cancelamento com a exceção autorizada

**No plano (termo de cancelamento):**
1. **Abrir o termo** (`open_plan_cancellation`): com a exceção autorizada, o acerto passa a contar como "pago" o que o cliente pagou nas parcelas da venda **mais** o que pagou nas parcelas do acordo, seguindo a cadeia.
   - Se o cliente deve, o acerto já desconta o que ele pagou no acordo.
   - Se a unidade devolve, a devolução já inclui o que ele pagou no acordo.
   - O termo mostra a linha "pago no acordo RN-…".
2. **Efetivar** (`apply_plan_cancellation`), na mesma operação:
   - as parcelas do acordo **em aberto** são canceladas;
   - os boletos vivos delas são cancelados no Asaas antes, pelo caminho da 4015 (com a confirmação na tela e a operação interrompida, se falhar no meio);
   - o acordo fica **encerrado pelo cancelamento da venda**, com a data e quem fez;
   - a exceção fica marcada como usada.
3. As parcelas do acordo **já pagas** ficam como estão: são dinheiro recebido e entram no acerto (item 1).

**Na venda direta não fechada** (`cancel_direct_sale`): ela não tem termo nem acerto.
- **Recomendação:** a exceção só vale se o cliente **não pagou nada** no acordo. Então as parcelas do acordo em aberto são canceladas junto com as da venda, e acabou.
- Se ele já pagou alguma parcela do acordo, não há acerto na venda direta para devolver ou cobrar. O caso fica para o distrato, e a tela diz isso.

**A taxa da rede** sobre o que o cliente pagou no acordo continua devida (19.28.14, 3a). O cancelamento não estorna pagamento, e a devolução vira conta a pagar, como na regra D13.

#### 19.30.4 O que a 4017a faz

1. Tabela `sale_cancel_exceptions`: pedida, autorizada, negada, usada ou vencida.
2. As portas novas:
   - `sale_agreements_read`;
   - `sale_cancel_exception_request`;
   - `sale_cancel_exception_decide`;
   - e a regra "autorização válida para esta venda" (`_sale_cancel_exception_valid`).
3. **A trava da 4015a:** passa a deixar seguir quando há exceção autorizada e válida. Nesse caso só sobra acordo assinado, de uma venda só. Acordo pendente nunca passa: ele precisa ser cancelado antes.
4. **`open_plan_cancellation`:** soma o pago no acordo quando há exceção, e grava `agreement_paid_cents` no termo.
5. **`apply_plan_cancellation` e `cancel_direct_sale`:** cancelam as parcelas em aberto do acordo, encerram o acordo e marcam a exceção como usada.
6. **A tela:**
   - a lista dos acordos no cancelamento recusado, com os botões;
   - a fila "Pedidos de exceção" para o Financeiro e o Admin Master, na tela de Cobranças automáticas do Financeiro;
   - o termo com a linha do pago no acordo.

#### 19.30.5 Provas

**Ensaio no treino, provado quebrando:**
1. acordo pendente: cancelar o acordo e depois a venda;
2. acordo assinado, de uma venda: pedir, autorizar, abrir o termo com o pago no acordo e efetivar. As parcelas abertas do acordo são canceladas, e o acordo fica encerrado;
3. acordo de várias vendas: a exceção é recusada;
4. quem pediu não autoriza; a Recepção e o Gerente não autorizam;
5. a autorização vence em 7 dias e vale uma vez;
6. o acordo mudou depois da autorização: ela cai;
7. venda direta com pago no acordo: recusada;
8. a taxa já cobrada fica intocada.

**Modos de quebra:**
- `--quebrar=pago`: o acerto deixa de contar o pago no acordo;
- `--quebrar=autoriza`: qualquer um autoriza;
- `--quebrar=abertas`: as parcelas do acordo não são canceladas.

Também roda o `npm run test:indica`, porque o cancelamento reverte pontos em carência.

#### 19.30.6 Decisões para o Jeferson

1. **Prazo da autorização:**
   - (a) 7 dias, uso único (recomendado);
   - (b) sem prazo, uso único.
2. **Venda direta com pago no acordo:**
   - (a) fica para o distrato (recomendado);
   - (b) a 4017a cria uma conta a pagar de devolução do que ele pagou no acordo.
3. **Quem pede a exceção na venda direta:**
   - (a) os mesmos que cancelam hoje: Recepção, Gerente e Admin (recomendado);
   - (b) só o Gerente ou o Admin.
4. **Onde fica a fila de pedidos:**
   - (a) em Financeiro › Cobranças automáticas, junto das operações interrompidas, com aviso a cada pedido (recomendado);
   - (b) numa tela própria.

#### 19.30.7 APROVAÇÃO com ajuste e as confirmações (Jeferson, 15/11/2026)

**Decisões: 1a, 2a, 3b, 4a.**
1. **A autorização** vale por 7 dias e para um uso só.
2. **Venda direta em que o cliente já pagou parcela do acordo:** fica para o distrato. Até lá, o caso vai para o Jeferson.
3. **Quem pede a exceção**, no contrato e na venda direta: só o Gerente da unidade ou o Admin Master. A Recepção vê a mensagem com o motivo e a orientação de chamar o Gerente.
4. **A fila de pedidos** fica em Financeiro › Cobranças automáticas, com aviso a cada pedido.
   - **Confirmado:** o Financeiro da Franqueadora é papel da rede (`is_finance_franchisor`), então vê os pedidos de **todas as unidades**. Cada pedido gera aviso para todos os usuários do Financeiro da Franqueadora e para os Admin Master, como os avisos da 4015.
   - O Gerente vê só os pedidos da sua unidade.

**As confirmações pedidas:**
- **Parcela do acordo no cartão parcelado pelo Asaas:**
  - **Conta como paga no acerto desde a aprovação do cartão.** Confirmado no código: o aviso `PAYMENT_CONFIRMED` de cada parcela grava a baixa na aprovação (`_gateway_on_paid`, situação "paga"). O crédito mês a mês só muda para "liquidada", e a baixa já existe. Por isso o "pago no acordo" do acerto inclui o parcelamento aprovado inteiro.
  - **A devolução,** se o acerto der devolução: sai como **conta a pagar de devolução ao paciente (1.9.03), por Pix**, como no cancelamento de hoje e na devolução por Pix do cartão parcelado (4014). **Não se estorna o cartão:** o estorno devolveria o valor inteiro e o acerto contaria duas vezes.
  - **O cuidado:** a unidade recebe o cartão mês a mês, mas a devolução vence em 15 dias, como hoje. A tela do termo avisa: "Parte do pago no acordo foi no cartão parcelado: a unidade ainda vai receber R$ X nos próximos meses."
  - **Cartão do acordo ainda não aprovado** (o parcelamento existe, sem pagamento): na efetivação, ele é **cancelado inteiro no Asaas** (`DELETE /installments/{id}`, o mesmo de "Cancelar parcelamento" da 4013). Ele não tem pagamento, então nada entra no acerto.
- **Boleto do acordo pago no Asaas durante o cancelamento:** vale a regra da 1B. O servidor consulta cada boleto no Asaas antes de cancelar. Se algum já estiver pago, **nada é cancelado**, e a tela explica: "Um dos boletos já foi pago no Asaas: nada foi mudado. A baixa vem pelo aviso do Asaas." Com a baixa, o acordo mudou, e a autorização cai (19.30.2): é preciso abrir o termo de novo, com o novo pago.
- **Quem pediu não autoriza o próprio pedido, inclusive o Admin Master.** Quando quem pediu é o Admin Master, quem autoriza é o Financeiro da Franqueadora. O banco recusa a autorização por quem pediu (`SELF_APPROVAL`), seja qual for o papel.

**A situação das entregas anteriores (15/11/2026):**
- **4015a: rodada na produção.** O Jeferson rodou a pré-conferência (0 travados) e a 4015a, e a conferência vista bateu: 2 funções, 3 gatilhos, 0 planos, 0 termos. Produção na 0.453.1, conferida de fora.
- **4017: rodada na produção.** A conferência vista bateu: 24 funções, 2 tabelas, 0 antigas, 0 aguardando, pasta privada. Produção na 0.454.1, conferida de fora.
  - **Falta:** o teste do Jeferson pelas telas (o roteiro da 19.29) e o envio real do termo pela ZapSign, que só sai com o "pode" dele, para o e-mail dele.

#### 19.31 Construção da exceção (4017a), em 15/11/2026

**O que a 4017a faz** (`supabase/migrations/4017a_asa4_excecao_cancelar_venda_com_acordo.sql`):
1. O acordo ganha a situação "encerrada", e o termo de cancelamento ganha as colunas do pago no acordo, do cartão a receber e da exceção usada.
2. `_sale_agreements`: os acordos da venda, seguindo a cadeia, com o aberto, o pago, o cartão aprovado a receber e se o acordo junta outra venda. A tela lê por `sale_agreements_read`.
3. `sale_cancel_exceptions`, com as portas:
   - `sale_cancel_exception_request`: só o Gerente ou o Admin. Recusa `PENDING_FIRST`, `MULTI_SALE`, `DIRECT_SALE_PAID`, `ALREADY_REQUESTED` e `NOTHING_OPEN`, e avisa o Financeiro da Franqueadora e os Admin;
   - `sale_cancel_exception_decide`: só o Financeiro ou o Admin, recusa `SELF_APPROVAL` e vale 7 dias;
   - `sale_cancel_exceptions_read`: a fila, da rede para o Financeiro e o Admin, da unidade para o Gerente;
   - `_sale_cancel_exception_valid`: no prazo, não usada, sem acordo pendente e com o acordo igual ao do pedido.
4. A trava da 4015a deixa seguir com a exceção válida.
5. `open_plan_cancellation`, `apply_plan_cancellation` e `cancel_direct_sale`:
   - o texto de hoje (0360 e 0180), com os pontos da 4017a marcados;
   - o pago no acordo entra no acerto;
   - `_sale_agreements_close` cancela as parcelas abertas do acordo, encerra o acordo e marca a exceção como usada;
   - `EXCEPTION_INVALID` se ela caiu antes de efetivar.

**O servidor e as telas:**
- `src/lib/renegociacao/excecao.ts`: as parcelas abertas do acordo entram no cancelamento dos boletos (o caminho da 4015), e o cartão parcelado do acordo ainda não aprovado é cancelado inteiro no Asaas antes.
- O cancelamento da venda direta passou a cancelar os boletos vivos pelo mesmo caminho, com a confirmação.
- `acordos-da-venda.tsx` aparece no cancelamento do plano e da venda direta quando a recusa é por acordo.
- `pedidos-de-excecao.tsx` fica em Financeiro › Cobranças automáticas.
- O termo de cancelamento mostra a linha do pago no acordo e o cartão a receber.

**Provas:**
- **Ensaio no treino** (`scripts/asaas-ensaio-4017a.mjs --confirmar`): **39/39**. Provado quebrando:

  | Modo | Resultado |
  |---|---|
  | `--quebrar=pago` | 1 falha |
  | `--quebrar=autoriza` | 4 falhas |
  | `--quebrar=abertas` | 4 falhas |

- Os ensaios da renegociação (73/73) e da 4015a (13/13) seguem passando.
- `test:indica` 246/0.
- **Régua:** `asaas-4017a.test.ts`.
- **Não provado aqui:**
  - as telas pelo navegador;
  - o cancelamento do cartão parcelado do acordo no Asaas (o caminho é o da 4013, já provado no sandbox).

### 19.32 Entrega 4 — mensalidades do PPR+ e da Ortodontia pelo Asaas: PLANO (15/11/2026; migração 4018; APROVADO com ajustes — 19.32.5 a 19.32.9; a construção espera o "pode")

**O que a especificação já decidiu:**
- D15 e a seção 6: "Mensalidade do PPR+ e da Ortodontia | Automático, no ciclo mensal | Unidade | Uma cobrança por mensalidade, com split".
- A 19.2: elas são "criadas perto do vencimento pela mesma rotina da entrega 1" (a proposta A, com a janela da rede).
- O pagador é o responsável financeiro, se houver; senão, o cliente.
- Pix Automático e cartão recorrente são da ASA4B. Não há débito recorrente (D20).

#### 19.32.1 Como é hoje (conferido no código)

| | PPR+ (`ppr_charges`) | Ortodontia (`ortho_charges`) |
|---|---|---|
| **Como nasce** | Botão "Gerar mensalidades" do mês (`ppr_generate_charges`), à mão, sem rotina. A 1ª mensalidade não vira linha: o 1º pagamento é uma marca à mão. | No início do tratamento, o lote inteiro de uma vez (`_ortho_emit_batch`), e a renovação por lote. |
| **Meio** | A adesão só aceita **crédito, débito ou Pix recorrente**, todos da ASA4B. Não há boleto nem Pix avulso. | O caso tem `billing_method`: boleto (o padrão), Pix/débito/crédito recorrente, cartão parcelado ou à vista do período. |
| **Baixa** | À mão (`ppr_mark_charge_paid`): ativa a adesão no 1º pagamento, reativa a suspensa e credita os pontos do Riso+ Social. | À mão (`ortho_mark_charge_paid`), com o desconto de pontualidade até o vencimento. |
| **Atraso** | Botão à mão: marca atrasada, suspende em 30 dias e cancela em 90. | Só marca atrasada. |
| **Razão e taxa da rede** | Já entram: o razão (1.2.01) e a taxa da rede no pagamento (`_apply_fee_split`, origem `ppr_charge`). | Já entram (1.1.04 e a taxa, origem `ortho_charge`). |
| **Cancelamento** | Cancelar a adesão **não cancela** as mensalidades em aberto. | Finalizar, suspender ou interromper cancela as futuras. |

- **No Asaas:** a tabela `charges` já aceita a origem `ppr_charge` e `ortho_charge`, mas todo o resto (a lista, a emissão, a baixa pelo aviso, o split retido, as travas) só conhece a **parcela de venda**. Nada de PPR+ ou de Ortodontia vai ao Asaas hoje.

#### 19.32.2 O que a 4018 faz

1. **A ligação:** `charges.ppr_charge_id` e `charges.ortho_charge_id`, com:
   - uma cobrança viva por mensalidade;
   - a leitura (RLS) para quem vê o PPR+ ou a Ortodontia da unidade.
2. **A lista da rotina:** a mesma rotina das cobranças automáticas passa a incluir as mensalidades.
   - Mensalidade em aberto, da unidade ligada em Cobranças automáticas e com a Central pronta.
   - Dentro da mesma janela da rede (15 dias por padrão).
   - Só as que vencem a partir do dia em que a unidade foi ligada.
3. **A emissão:** o mesmo caminho da entrega 1.
   - O pagador é o responsável financeiro, se houver, senão o cliente; a régua do Asaas é a do cadastro.
   - O split vai com a taxa do dia.
   - A descrição: "Mensalidade PPR+ nov/2026" ou "Mensalidade da Ortodontia 3/24".
   - **Ortodontia:** o desconto de pontualidade vai como desconto do Asaas até o vencimento.
4. **A baixa pelo aviso do Asaas** (`_gateway_on_paid` ganha o ramo da mensalidade).
   - Faz o mesmo da baixa à mão, sem pedir usuário: ativa e reativa a adesão, credita os pontos e aplica o desconto de pontualidade.
   - A tarifa do Asaas vai como despesa bancária.
   - Restaurar, duplicidade e estorno seguem as regras da 4005 para essa origem.
5. **Sem taxa em dobro (D22):** a taxa da rede da mensalidade paga pelo Asaas com split nasce "retida", como a da parcela (hoje só a parcela é reconhecida). Sem isso, a unidade pagaria a taxa no split e de novo na conta a pagar.
6. **As travas:** com a cobrança viva no Asaas, a mensalidade não aceita baixa à mão, mudança nem cancelamento sem cancelar antes a cobrança. Vale o caminho da 4015, com a confirmação na tela.
   - Cancelar, suspender ou finalizar a adesão ou o caso cancela no Asaas as cobranças vivas das mensalidades que deixam de valer, na mesma operação.
   - **Corrige o achado:** cancelar a adesão do PPR+ passa a cancelar as mensalidades em aberto.
7. **A rotina:** a geração das mensalidades do PPR+ do mês passa a ser automática, no dia 1, na rotina das cobranças (hoje é um botão). A verificação de atraso do PPR+ também roda todo dia.
8. **A tela:** a situação da cobrança e o link aparecem nas Mensalidades do PPR+ e da Ortodontia, com "Copiar link" e "Enviar pelo WhatsApp", como nas Cobranças da venda.

#### 19.32.3 Decisões para o Jeferson

1. **O meio do PPR+.** Hoje a adesão só aceita meios recorrentes, que são da ASA4B.
   - (a) recomendado: a adesão passa a aceitar **boleto** e **Pix** (avulsos, um por mês, pelo Asaas). A recorrência entra na ASA4B. As adesões de hoje continuam com o meio delas, e a mensalidade sai por boleto até a ASA4B.
   - (b) o PPR+ espera a ASA4B, e a 4018 é só a Ortodontia.
2. **O meio da Ortodontia.**
   - (a) recomendado: **boleto e Pix** pelo Asaas. Os outros ficam como hoje, de fora, com baixa à mão:
     - o recorrente vai na ASA4B;
     - o cartão parcelado e o à vista do período não têm mensalidade a cobrar.
   - (b) só boleto.
3. **Multa e juros da mensalidade.** O PPR+ e a Ortodontia não têm multa nem juros configurados.
   - (a) recomendado: a cobrança sai **sem multa nem juros**, como é hoje. A regra de atraso do PPR+ (suspender e cancelar) e o desconto de pontualidade da Ortodontia continuam sendo o incentivo.
   - (b) usar a multa e os juros da unidade (2% e 1% ao mês, por padrão).
4. **A 1ª mensalidade do PPR+** (a que ativa a adesão).
   - (a) recomendado: na assinatura da adesão, a 1ª mensalidade nasce e vai ao Asaas, e o pagamento dela ativa a adesão sozinho.
   - (b) continua a marca à mão.
5. **O lote da Ortodontia na forma 2.**
   - (a) recomendado: as mensalidades da Ortodontia seguem a janela (um boleto por mês), sem a forma 2.
   - (b) oferecer "Todos os boletos agora" no lote.

#### 19.32.4 Provas

- **Ensaio no treino, provado quebrando:**
  - a lista da rotina, a emissão e a baixa pelo aviso;
  - a taxa da rede retida, sem duplicar;
  - as travas e os cancelamentos;
  - a ativação da adesão e os pontos.
  - **Modos de quebra:**
    - `--quebrar=retida`: a taxa volta a ser cobrada em dobro;
    - `--quebrar=baixa`: o aviso não dá baixa na mensalidade;
    - `--quebrar=trava`: a baixa à mão passa com a cobrança viva.
- **Sandbox, sem envio:** uma mensalidade de cada programa, emitida e paga pela simulação do sandbox, com o split.
- `npm run test:indica`, porque os pontos do Riso+ Social entram na baixa.

#### 19.32.5 APROVAÇÃO com ajustes (Jeferson, 15/11/2026) — o que mudou no plano

**Decisões: 1a, 2a com ajuste, 3a, 4a, 5a.**
1. **PPR+:** a adesão passa a aceitar boleto e Pix avulsos pelo Asaas. A recorrência entra na ASA4B.
2. **Ortodontia (ajuste):** boleto, Pix e **cartão de crédito à vista pelo link da fatura do Asaas**; dinheiro no balcão, pela regra já aprovada (4011); a maquininha só enquanto a chave da rede estiver ligada, saindo junto com a da venda direta.
   - **Os meios de hoje do caso de Ortodontia** (`ortho_case_terms.billing_method`) e o que acontece com cada um:

     | Meio de hoje | O que acontece na 4018 |
     |---|---|
     | `boleto` (o padrão) | Vai ao Asaas, um boleto por mês, pela janela. |
     | `pix_recorrente` | Passa a sair como **Pix avulso** pelo Asaas, uma cobrança por mês. A recorrência de verdade é da ASA4B. |
     | `credito_recorrente` | Passa a sair como **cartão de crédito à vista pelo link** do Asaas, um por mês. O paciente digita o cartão a cada mês até a ASA4B. |
     | `debito_recorrente` | Não existe no Asaas (D20). Passa a sair como **boleto**, e a tela avisa a unidade para combinar com o paciente. |
     | `cartao_parcelado` (maquininha) | Continua na maquininha, com a baixa à mão, **enquanto a chave da rede estiver ligada**. Desligada a chave, o caso novo não oferece mais esse meio; o caso antigo segue até o fim do lote. |
     | `avista_periodo` (pago de uma vez no período) | Não há mensalidade a cobrar: o pagamento é um só, como hoje, à mão. |

   - **Meios do caso novo:** boleto, Pix, cartão à vista pelo link, dinheiro e, só com a chave ligada, maquininha.
3. **Sem multa nem juros na mensalidade.**
   - O desconto de pontualidade da Ortodontia vai no boleto como **desconto do Asaas até o vencimento**. Quem paga depois paga o valor cheio.
   - A taxa da rede incide sobre o **valor efetivamente pago**.
   - **Prova no sandbox:** uma mensalidade paga até o vencimento (com o desconto) e outra depois (cheia), com o split e a taxa conferidos nas duas.
4. **A 1ª mensalidade do PPR+** nasce na assinatura da adesão, e o pagamento dela ativa a adesão sozinho.
5. **Ortodontia: um boleto por mês, pela janela.** "Todos os boletos agora" para a Ortodontia fica registrado como ideia, sem construir.

**Adesões e tratamentos que já existem (decisão do Jeferson):**
- Entram na rotina automática só a partir de uma **data que a unidade liga na Central** (Cobranças automáticas › "Mensalidades pelo Asaas a partir de…"). É uma chave separada da das vendas.
- **Antes de ligar,** a tela mostra quantos clientes passam a receber os avisos do Asaas: os titulares do PPR+ e os pacientes da Ortodontia com mensalidade a vencer depois da data, e quantos têm e-mail ou celular. A unidade marca **"Avisei os clientes"** para ligar. Fica na auditoria.
- **Nada muda sozinho.** Até a unidade ligar, tudo continua manual, como hoje.
- A adesão nova e o caso novo, depois de a unidade ligar, já nascem na rotina.

#### 19.32.6 Os pontos que faltavam

**1. O custo por mensalidade** (valores do treino: a mensalidade mediana do PPR+ é R$ 99,90 e a da Ortodontia, R$ 176,00).
- **Premissas:**
  - tarifas do Asaas **sem promoção**: boleto e Pix R$ 1,99; cartão à vista 2,99% + R$ 0,49;
  - mensageria R$ 0,99 por cobrança, se a régua da unidade tiver e-mail ou SMS ligado;
  - taxas da rede de produção, 17% no total (6 + 2 + 3 + 6), cada uma arredondada para baixo.
- **As tarifas de produção ainda dependem da resposta do Asaas** (pergunta 18 da lista).

| Mensalidade | Meio | Tarifa | Mensageria | Taxa da rede (17%) | Sobra para a unidade |
|---|---|---|---|---|---|
| PPR+ R$ 99,90 | Boleto | 1,99 | 0,99 | 16,98 | **79,94** |
| PPR+ R$ 99,90 | Pix | 1,99 | 0,99 | 16,98 | **79,94** |
| PPR+ R$ 99,90 | Cartão à vista | 3,48 | 0,99 | 16,98 | **78,45** |
| Ortodontia R$ 176,00 | Boleto | 1,99 | 0,99 | 29,92 | **143,10** |
| Ortodontia R$ 176,00 | Pix | 1,99 | 0,99 | 29,92 | **143,10** |
| Ortodontia R$ 176,00 | Cartão à vista | 5,75 | 0,99 | 29,92 | **139,34** |

- **Com o desconto de pontualidade** (exemplo de 5%, pago até o vencimento): a Ortodontia de R$ 176,00 é paga por R$ 167,20.
  - A taxa da rede cai para R$ 28,40, porque incide sobre o pago.
  - No boleto, sobram R$ 135,82.

**2. O cliente que para de pagar.**
- **A regra de hoje do PPR+** (`ppr_refresh_delinquency`, botão à mão):
  - a mensalidade vencida fica "atrasada";
  - com **30 dias** de atraso (`suspend_after_days`), a adesão fica **suspensa**;
  - com **90 dias** (`cancel_after_days`), é **cancelada**;
  - paga a pendência, a suspensa volta a ativa.
  - Os prazos são configuráveis em Configurações do PPR+.
  - Hoje a geração do mês inclui a adesão suspensa.
- **Proposta:**
  - **A verificação de atraso roda sozinha todo dia** (hoje é botão).
  - **Adesão suspensa não gera mensalidade nova.** A dívida que ela já tem continua cobrada pelo Asaas. Paga a pendência e reativada, a geração volta no mês seguinte, sem cobrar os meses da suspensão.
  - **Avisos:**
    - na suspensão e no cancelamento: ao Gerente e à Recepção da unidade;
    - quando a adesão chega a **2 mensalidades vencidas**: ao Gerente.
    - O paciente recebe os avisos da régua do Asaas.
  - **No cancelamento** (à mão ou pelos 90 dias):
    - as mensalidades de meses que **ainda não venceram** são canceladas, com o boleto cancelado no Asaas;
    - as **já vencidas** continuam como dívida, com o boleto valendo.
  - **Ortodontia:** continua só marcando atrasada, sem suspender sozinha (Q5 da Ortodontia). O Gerente decide suspender ou interromper o caso, e as mensalidades futuras caem como hoje, com o boleto cancelado no Asaas.

**3. As datas** (o nascimento da mensalidade e a janela).
- **O vencimento** é o **dia de cobrança da adesão** (`billing_day`, 1 a 28) de cada mês.
- **Proposta:** a mensalidade (a linha no riSZon) nasce **no dia 1 do mês anterior ao vencimento**. A cobrança no Asaas nasce pela janela, 15 dias antes do vencimento, como as parcelas.
  - Exemplo com o dia 10: a mensalidade de dezembro nasce em 1º/11, o boleto sai em 25/11 e vence em 10/12.
  - Gerando no dia 1 do **próprio** mês, as adesões com dia de cobrança até 15 teriam o boleto criado com menos de 15 dias, e o lembrete de 5 ou 10 dias antes poderia não sair.
- **A 1ª mensalidade do PPR+:**
  - vence no dia de cobrança do mês corrente, se faltarem ao menos 3 dias; senão, no do mês seguinte;
  - a cobrança nasce na hora da assinatura.

**4. A taxa da rede: as três situações já aprovadas** (17.3 e 4013), no lugar de "nasce como retida".
- **A reter pelo split:** a cobrança foi emitida com o split e ainda não foi paga. A taxa não entra na conta a pagar da unidade.
- **Retida:** pago pelo Asaas, o split liquidou. Não entra na conta a pagar.
- **A cobrar da unidade:** paga **por fora** (dinheiro, maquininha, baixa à mão) ou sem split. É a única que vira conta a pagar.
- **O que muda na 4018:** hoje essas três situações só reconhecem a **parcela de venda**. Elas passam a reconhecer a mensalidade (as origens `ppr_charge` e `ortho_charge` de `split_charges`).
- **A prova** (ensaio, provado quebrando com `--quebrar=retida`): a mesma mensalidade paga pelo Asaas não aparece na conta a pagar de taxa; paga em dinheiro, aparece uma vez; o total nunca é cobrado duas vezes.

**5. O selo "Em atraso".**
- **Hoje:** o selo (`client_overdue_badges`, 4006) só olha a **parcela de venda**. A mensalidade vencida não entra.
- **Proposta:** a mensalidade vencida do PPR+ e da Ortodontia **entra no selo**, pela mesma regra: N dias úteis depois do vencimento (padrão 3) e a mesma permissão `acao.cobranca.selo_atraso`.
  - **Dentista, Planner, TSB, ASB e SDR nunca veem**, mesmo marcados na matriz (regra da 4006, mantida).

**6. Riso+ Social e Indica +Risos.**
- A baixa pelo aviso do Asaas chama a **mesma** regra da baixa à mão: a ativação, a reativação e os **pontos do Riso+ Social**. O ensaio confere os pontos nas duas baixas.
- O Indica +Risos não lê mensalidade. O `npm run test:indica` roda junto.

**7. O levantamento na produção:** `docs/asaas/levantamento-ppr-cancelado-com-mensalidade-aberta.sql`.
- É só leitura. Lista as adesões do PPR+ canceladas com mensalidade em aberto ou atrasada, com unidade, titular, meses, valor e quantas já venceram.
- Conferido no treino (0 casos lá).
- A correção é proposta depois do resultado.

#### 19.32.7 Tipos novos de mensalidade: o caminho genérico

**O que seria preciso para um tipo novo, em linguagem simples:**
- **Do jeito "específico"** (PPR+ e Ortodontia escritos dentro do caminho comum):
  - cada tipo novo mexe em uns **8 pontos do caminho do Asaas**: a lista, a emissão, a descrição, a baixa pelo aviso, o estorno, as travas, o cancelamento e a taxa da rede;
  - são uns **3 a 4 dias** de trabalho, com risco de quebrar os tipos que já existem.
- **Do jeito "genérico"** (o caminho comum trabalha com a cobrança de qualquer origem; cada origem só informa o que é dela):
  - um tipo novo é **uma migração pequena**, com 4 funções da origem: quem paga, o valor e o vencimento; o que acontece na baixa; o que acontece no cancelamento; a lista do que vence;
  - mais a tela dele: **1 a 2 dias**;
  - o caminho do Asaas fica reaproveitado inteiro, sem mexer no que já funciona.

**A diferença na 4018:**
- O genérico deixa a 4018 uns **15 a 20% maior**: uma camada de "origem", com as 4 funções para o PPR+ e as 4 para a Ortodontia.
- **O risco é parecido**, porque a **parcela de venda continua no caminho de hoje**, intocada. O genérico vale para as origens novas (a mensalidade e as futuras).

**Recomendação:** construir a 4018 já genérica, como o Jeferson pediu, porque a alteração não é grande.
- `charges.source_id` passa a ligar a cobrança a qualquer origem (junto de `source_type`, que já existe).
- **O caminho comum** (a lista, a emissão, a baixa pelo aviso, as travas e o cancelamento) chama as funções da origem pelo tipo. Nenhuma regra presa a "PPR+" ou "Ortodontia" fica no caminho comum.
- **Cada origem informa:**
  - quem paga;
  - o valor, o desconto até o vencimento e o vencimento;
  - a descrição;
  - o que acontece na baixa e no cancelamento;
  - se a unidade ligou.

#### 19.32.8 O Risarte Empresarial continua na ASA5

- Não entra na 4018. Ele tem características próprias:
  - quem emite é a franqueadora, na conta dela;
  - o pagador é uma empresa (CNPJ);
  - o split vai para a RisLife: implantação 100%; mensalidade 50% RisLife e 50% Risarte, configurável;
  - a unidade não recebe nada.
- **Registrado na ASA5** (informação nova do Jeferson, 15/11/2026): todo mês, a empresa recebe junto com o boleto a **lista de titulares e dependentes** daquele mês.

#### 19.32.9 A situação das entregas anteriores (15/11/2026)

- **4015a: na produção.** O Jeferson rodou a pré-conferência (0 travados) e a 4015a, e a conferência bateu: 2, 3, 0, 0. Produção na 0.453.1, conferida de fora. O passo a passo foi entregue e executado.
- **4017 (renegociação): na produção.** A conferência bateu: 24, 2, 0, 0, true. Produção na 0.454.1, conferida de fora.
  - **Falta:** o teste do Jeferson pelas telas e o envio real do termo pela ZapSign, que só sai com o "pode" dele.
- **4017a (exceção do cancelamento, 1a, 2a, 3b, 4a): na produção.** A conferência bateu: 7, 1, 3, true. Produção na 0.455.1, conferida de fora.
  - **Falta:** o teste do Jeferson pelas telas.

#### 19.32.10 Aprovação com dois ajustes e o levantamento (Jeferson, 15/11/2026)

**O levantamento na produção (15/11/2026):** o Jeferson rodou `docs/asaas/levantamento-ppr-cancelado-com-mensalidade-aberta.sql`, e o resultado foi "Success. No rows returned". **Nenhuma adesão do PPR+ cancelada tem mensalidade em aberto.** Não há caso para corrigir.

**Aprovados como propostos:**
- **5, as datas:** a mensalidade nasce no dia 1 do mês anterior, e o boleto sai 15 dias antes do vencimento.
- **7, o selo "Em atraso":** a mensalidade vencida entra no selo, pela mesma regra de dias úteis. Dentista, Planner, TSB, ASB e SDR continuam sem ver, **inclusive pela API**: a porta do banco já recusa esses papéis.
- **9:** a 4018 genérica.
- **2, 3, 6 e 8:** de acordo.

**Ajuste 1 — o cancelamento do PPR+ não é automático:**
- A **suspensão aos 30 dias** de atraso roda sozinha, todo dia, e a unidade é avisada (Gerente e Recepção).
- **Aos 90 dias, o sistema não cancela sozinho.**
  - O Gerente recebe o aviso "Adesão com 90 dias de atraso" e decide: cancelar ou manter suspensa.
  - O aviso se repete a cada 7 dias enquanto não houver decisão. "Manter suspensa" registra a decisão e para o aviso.
- **Adesão suspensa não gera mensalidade nova.**
- **Quitado o que deve, a adesão é reativada:**
  - a baixa da última mensalidade vencida (pelo Asaas ou à mão) reativa a adesão, como hoje;
  - **a geração é retomada na hora:** se a mensalidade do próximo vencimento ainda não existe, ela nasce no mesmo dia; daí em diante, a regra do dia 1 do mês anterior;
  - **os meses da suspensão não são cobrados:** a adesão suspensa não usa os benefícios, e só a dívida de antes da suspensão é cobrada.
- **No cancelamento:** os meses que ainda não venceram são cancelados, com o boleto cancelado no Asaas, e os já vencidos continuam como dívida.
- **Mantido:** o aviso à unidade quando a adesão chega a 2 mensalidades vencidas.

**Ajuste 2 — quem paga por recorrência continua como está até a ASA4B:**
- **Não mudam quando a unidade liga a chave:** as adesões e os tratamentos que hoje estão em crédito, débito ou Pix recorrente continuam como hoje até a ASA4B.
  - Isso substitui, para os casos existentes, a tabela de meios da 19.32.5.
- **Entram agora:** os que já são boleto, e as adesões e os tratamentos novos (com boleto, Pix ou cartão à vista pelo link).
- **A tela da chave mostra separado:** quantos clientes entram agora e quantos ficam esperando a ASA4B.
- **Passar um cliente de recorrência para boleto ou Pix antes da ASA4B:** um a um, na adesão ou no caso, com a concordância do cliente registrada (a frase "O cliente concordou em pagar por boleto ou Pix", quem registrou e quando, na auditoria).
- **Como a recorrência é cobrada hoje, na prática:** o riSZon **não cobra** a recorrência. Não há integração com cartão, débito ou Pix recorrente.
  - A unidade cobra por fora (na maquininha, no banco ou no app dela) e dá a baixa à mão na tela de Mensalidades.
  - **É isso que continua igual** para esses clientes até a ASA4B: a mensalidade nasce no riSZon, a unidade cobra por fora e marca como paga.

**A construção começa agora, do jeito genérico.**

### 19.33 Construção das mensalidades pelo Asaas (4018), em 15/11/2026

**O caminho genérico** (`supabase/migrations/4018_asa4_mensalidades_pelo_asaas.sql`):
- **O registro das origens** (`charge_source_types`): cada origem informa 5 funções (a lista do que vence, os dados da cobrança, a baixa, o vencido para o selo, quem vê).
- **O caminho comum** só chama essas funções pelo nome registrado, sem regra de "PPR+" ou "Ortodontia" dentro dele (a régua de testes confere):
  - `_fee_charges_due`: a janela da rede, a cobrança viva, o cancelamento à mão, a unidade pronta, e a cobrança "imediata", que é a 1ª mensalidade;
  - `_fee_charge_prepare_system`: o pagador de sempre, sem multa nem juros, com o desconto até o vencimento;
  - `_gateway_on_paid_source`: a baixa pelo aviso, a tarifa como despesa bancária 2.4.01 e a duplicidade;
  - `_fee_source_lock`: a trava da mensalidade com o boleto vivo;
  - `fee_charges_read`: o link nas telas.
  - A parcela de venda continua no caminho de hoje (`_gateway_on_paid` só desvia o que não é parcela).
- **A taxa da rede:** `_split_charge_born_retained` e `_gateway_split_retention` passam a reconhecer a mensalidade. Paga pelo Asaas com split, ela fica "retida"; paga por fora, fica "a cobrar"; nunca em dobro.
- **O selo "Em atraso":** `client_overdue_badges` inclui as mensalidades vencidas, pela mesma regra e pela mesma permissão.

**O PPR+ e a Ortodontia:**
- **PPR+:**
  - boleto e Pix na adesão;
  - a 1ª mensalidade na assinatura, cobrada na hora;
  - `_ppr_generate_run`, no dia 1 do mês anterior, só na adesão ativa;
  - a reativação gera a próxima na hora;
  - o atraso sem cancelamento automático, com o aviso dos 90 dias a cada 7 dias e o de 2 vencidas;
  - "Manter suspensa";
  - cancelada, caem os meses que não venceram;
  - a passagem de recorrência com a concordância do cliente.
- **Ortodontia:**
  - boleto, Pix e cartão pelo link;
  - o desconto de pontualidade como desconto do Asaas;
  - a passagem de recorrência com a concordância do cliente.
- **A chave da unidade:** `fees_switch_preview` e `fees_switch_set`. A tela fica em Financeiro › Cobranças automáticas. A recorrência continua manual até a ASA4B.

**O servidor e as telas:**
- `criarCobrancasAutomaticas` emite as mensalidades.
- A rota diária gera as mensalidades e confere o atraso nas unidades ligadas.
- `src/lib/asaas/mensalidades.ts` cancela no Asaas antes de cancelar a adesão, encerrar o caso ou cancelar a mensalidade.
- As telas das Mensalidades mostram a situação, "Copiar link" e "WhatsApp"; a adesão e o caso ganham os botões novos.

**Provas:**
- **Ensaio no treino** (`scripts/asaas-ensaio-asa4-mensalidades.mjs --confirmar`): **49/49**. Provado quebrando:

  | Modo | Resultado |
  |---|---|
  | `--quebrar=retida` | 2 falhas |
  | `--quebrar=baixa` | 7 falhas |
  | `--quebrar=trava` | 5 falhas |

- **Sandbox** (`asaas-asa4-mensalidades.integracao.test.ts`): **2/2**. Pagador sem contato, nada enviado.
  - **PPR+:** a mensalidade de boleto foi ao Asaas pela rotina, sem multa nem juros. O pagamento simulado deu baixa pelo aviso do Asaas, e a taxa ficou retida.
  - **Ortodontia:** o desconto de 5% foi como desconto do Asaas até o vencimento (R$ 8,80, `dueDateLimitDays` 0). Pago até o vencimento, a baixa foi de R$ 167,20, e a taxa da rede incidiu sobre R$ 167,20.
- **Não provado no sandbox:** o pagamento **depois** do vencimento. O sandbox não aceita vencimento no passado, então essa prova precisa esperar um dia, como a de 12/11. No banco, o ensaio prova que o pago depois sai cheio.
- **Também passaram:**
  - os ensaios anteriores (renegociação 73/73, 4017a 39/39, 4015a 13/13, 1B 42/42, 4012 44/44, 4013 34/34, 4014 31/31), ajustados para rodar as migrações novas por cima;
  - `test:indica` 246/0.


### 19.34 Entrega 5 — reemissão da cobrança externa: PLANO (16/11/2026; migração 4019; APROVADO INTEIRO em 16/11/2026 — 19.34.1 a 19.34.10; o carnê antigo dentro da 4019, a assinatura antiga na 4019b; GUARDADO: volta antes da ASA7, 19.34.10)

**Como é hoje (4004, D17):**
- **Marcar:** "Marcar como cobrada fora" cria em `charges` uma cobrança `externa`, só com uma nota livre ("Onde e como foi cobrada"). O riSZon **não sabe qual é** a cobrança no Asaas.
- **Efeitos da marcação:**
  - a parcela fica travada (`CHARGE_ACTIVE`): não muda valor, data nem meio e não é renegociada (a 4017 pede a confirmação do Gerente);
  - a baixa continua à mão;
  - no painel de repasses, a parcela conta como "externa" (taxa da rede **a cobrar**).
- **Pagamento:** quando o paciente paga a cobrança antiga, o aviso do Asaas chega, mas é ignorado (`ignorado_fora_do_riszon`), porque ela não tem a referência do riSZon.
- **Saída:** o único jeito de sair é **Desfazer**, que apaga a marcação e **não toca no Asaas**. Se depois o riSZon emite outra cobrança, ficam **duas vivas**, e o paciente pode pagar as duas.

**Leitura da linha "a que foi paga por fora volta a ser cobrada pelo Asaas" (linha 5 da tabela):** entendo "a que foi **cobrada** por fora", isto é, emitida direto no painel do Asaas e ainda não paga. A paga continua com a baixa à mão, como hoje (o riSZon nunca cancela nem edita cobrança paga).

**O que a entrega faz:** um botão **"Trazer para o riSZon"** na parcela com cobrança externa (Gerente, Admin Master e quem já pode marcar e cancelar: `_charge_can('cancel')`).

1. **Achar a cobrança antiga.**
   - **Busca:** o servidor procura, na conta da unidade (pelo `clinic_id`), o pagador da parcela pelo CPF/CNPJ e lista as cobranças dele **em aberto e vencidas**, com valor, vencimento, meio e descrição.
   - **Escolha:** o usuário escolhe uma, ou cola o código (`pay_…`) ou o link da fatura.
2. **Conferir.** O servidor lê a cobrança no Asaas (`GET /payments/{id}`) e **recusa** quando ela:
   - não é dessa conta;
   - já foi paga ou confirmada → o caminho é a baixa à mão;
   - já tem a referência de outra cobrança do riSZon;
   - faz parte de um **parcelamento** ou de uma **assinatura** do Asaas → a tela orienta a cancelar no painel do Asaas, para não nascerem outras;
   - é de **outro pagador** (CPF/CNPJ diferente do pagador da parcela) → decisão 3.
3. **Mostrar e confirmar.** A tela mostra a cobrança antiga ao lado da parcela: valor, vencimento, meio e situação, com o pagador mascarado. Depois mostra o que vai acontecer (decisão 1), com a confirmação.
4. **Executar, nesta ordem:**
   - o riSZon grava o código do Asaas na cobrança externa e trava a operação;
   - fala com o Asaas;
   - só com o Asaas confirmado, fecha a externa e libera a parcela.
   - **Falha:** nada muda, e a tela diz o motivo.
   - **Tempo esgotado:** o riSZon relê a cobrança no Asaas antes de seguir (nunca repete sozinho).

**Depois da entrega:**
- **A cobrança antiga fica reconhecida.** Com o código gravado, o aviso de pagamento dela deixa de ser ignorado (decisão 4).
- **Painel de cobranças** (Financeiro › Cobranças), aba nova **"Externas"**: as parcelas em aberto com cobrança externa, por unidade, com vencimento, valor, nota, quem marcou, há quantos dias e o link para o cliente (é a lista "cobranças externas a reemitir" da seção 9).
- **Taxa da rede:** a externa conta como "a cobrar". Trazida para o riSZon com split, a taxa passa a nascer **retida**, sem cobrar duas vezes.
- **Auditoria:** quem trouxe, quando, o código antigo, o caminho escolhido e a cobrança nova.

**Decisões para o dono:**

**1. O que fazer com a cobrança antiga.**
- **(a) Cancelar e emitir nova (D17 ao pé da letra)** — recomendado:
  - o riSZon apaga a antiga no Asaas (`DELETE`) e só depois emite a nova pelo caminho normal, com split, multa e juros da regra e o desconto de pontualidade;
  - o paciente recebe um boleto ou link novo, e o antigo deixa de valer.
- **(b) Adotar a mesma cobrança:**
  - o riSZon põe a sua referência na cobrança antiga (`PUT /payments/{id}`, como a 4013 já faz no parcelado) e o split (`PUT` do split, como a 4009);
  - o paciente continua com o **mesmo** boleto, e a baixa passa a vir sozinha;
  - **só quando:** o valor e o vencimento batem com a parcela e ela não venceu. Senão, cai em (a).
  - **Risco:** a multa, os juros e o desconto continuam os que alguém digitou no painel, e não os da regra.
- **(c)** As duas, com o usuário escolhendo caso a caso; (b) só aparece quando bate.

**2. Quando a cobrança antiga não está no Asaas** (outro banco, carnê de papel, sem o código):
- **(a)** **"Não está no Asaas"**: o usuário confirma, numa caixa obrigatória, que a cobrança antiga foi cancelada ou não pode mais ser paga. A marcação é desfeita, com a confirmação na auditoria (igual à confirmação da 4017), e a parcela volta a aceitar a cobrança do riSZon. Recomendado.
- **(b)** Sem esse caminho: continua só o **Desfazer** de hoje.

**3. Cobrança antiga de outro pagador** (por exemplo, emitida no nome do paciente, e a parcela é do responsável financeiro):
- **(a)** Recusa, com o aviso. Recomendado: evita cancelar a cobrança errada.
- **(b)** Aceita, com uma segunda confirmação.

**4. A antiga é paga depois de cancelada** (pergunta 8 ao Asaas, ainda sem resposta: o boleto apagado pode ser pago?):
- **(a)** O riSZon reconhece o aviso pelo código gravado e **não dá baixa sozinho**. Avisa o Gerente e o Financeiro ("a cobrança antiga, cancelada, foi paga: cancele a nova e dê a baixa"), e a parcela ganha o alerta, como o boleto cancelado pago da 4015. Recomendado.
- **(b)** Dá a baixa sozinho e cancela a nova.
- **No caminho (b) da decisão 1,** a antiga **é** a do riSZon, e a baixa vem sozinha.

**5. A parcela vencida.** A cobrança nova segue a 14.3:
- data de hoje a 7 dias;
- multa e juros até a nova data;
- acima do limite, recusa com a indicação da renegociação.
- **(a)** Igual à 14.3. Recomendado.
- **(b)** Sem o limite de dias, só para a externa.

**Proposta técnica (4019):**
- **`charges`:**
  - `external_asaas_payment_id` (o código da antiga, único por conta);
  - `external_resolved_at`, `external_resolution` (`cancelada_no_asaas`, `adotada`, `fora_do_asaas`);
  - `reissued_from_charge_id` na cobrança nova.
- **Funções:**
  - `charge_external_bring_begin` (usuário: permissão, parcela em aberto, código, trava);
  - `_charge_external_bring_done` (só o servidor: fecha a externa e registra);
  - `charge_external_not_in_gateway` (decisão 2);
  - `gateway_external_charges_list` (a aba "Externas").
- **Redefinição:** `_gateway_apply_event` reconhece o código gravado (decisão 4).
- **Servidor:** `src/lib/asaas/reemissao.ts` (busca, conferência, cancelar ou adotar, emissão pelo caminho de `emitirCobranca`).
- **Tela:** o diálogo na parcela (`cobranca-da-parcela.tsx`) e a aba do painel.
- **Sem mudança** em `payment_installments` (o Indica não é tocado; mesmo assim, `test:indica` roda).

**Provas:**
- **Ensaio no treino**, provado quebrando:
  - `--quebrar=ordem`: a externa fecha antes do Asaas;
  - `--quebrar=paga`: aceita cancelar cobrança paga;
  - `--quebrar=duplicada`: duas vivas na parcela;
  - `--quebrar=aviso`: o pagamento da antiga ignorado.
- **Sandbox:**
  - crio uma cobrança direto pela API, sem a referência (como se fosse no painel), e a marco como externa;
  - "Trazer para o riSZon": a antiga apagada (relida como apagada), a nova emitida com split, o pagamento simulado dando baixa pelo aviso;
  - se (b) for aprovado, também a adoção.
  - Pagador sem contato: **nenhuma mensagem enviada**.
- **Levantamento na produção, só leitura:** `docs/asaas/levantamento-cobrancas-externas.sql` (quantas externas abertas por unidade, a mais antiga, quantas vencidas).

#### 19.34.1 Levantamento na produção (16/11/2026)

- `docs/asaas/levantamento-cobrancas-externas.sql`, rodado pelo dono no SQL Editor da produção: **"Success. No rows returned"**. Nenhuma parcela está marcada como cobrada fora.
- ⚠️ **Isso não mede as cobranças antigas que existem no Asaas das unidades**, só as que foram marcadas no riSZon. O uso real começa quando as unidades forem ligadas, na ASA7.

#### 19.34.2 Decisões do dono (16/11/2026)

A leitura "cobrada por fora, ainda não paga" está certa. A que já foi paga continua com a baixa à mão.

1. **(a)** Cancelar a cobrança antiga no Asaas e emitir uma nova, com split, multa, juros e desconto pela regra. A adoção (b) fica fora.
2. **(a)** O caminho **"Não está no Asaas"**, com a confirmação obrigatória registrada na auditoria.
3. **Com ajuste:**
   - **Aceita**, com uma segunda confirmação, só quando o CPF da cobrança antiga é o do **próprio paciente** ou o de um **responsável financeiro da ficha dele** (`client_guardians`).
   - Qualquer outro CPF é **recusado**, e a tela explica por quê.
   - A cobrança nova sai **sempre no nome do pagador atual do riSZon**.
4. **(a)** Se a antiga for paga depois de cancelada, o riSZon reconhece o aviso e **não dá baixa sozinho**. Avisa o **Gerente** e o **Financeiro da Franqueadora**.
5. **(a)** A parcela vencida segue a 14.3: a nova data vai de hoje até 7 dias. Acima disso, o caminho é a renegociação.

#### 19.34.3 O que o Asaas permite: prova no sandbox (16/11/2026)

Sondagem na conta sandbox de Londrina, com um cliente sem contato e os avisos desligados (nada enviado). Tudo o que ela criou foi apagado no fim.

**Parcelamento (carnê) de 4 boletos, criado pela API sem a referência do riSZon, como se fosse pelo painel:**

| Teste | Resultado |
|---|---|
| Apagar **uma parcela pendente** (`DELETE /payments/{id}`) | ✅ Aceito. Só ela fica apagada; as outras continuam pendentes e pagáveis. |
| Apagar a parcela **paga** | ❌ Recusado: "Só é possível remover cobranças pendentes ou vencidas." |
| Apagar o **parcelamento inteiro** (`DELETE /installments/{id}`) com uma parcela paga | ❌ Recusado: "Somente é possível remover parcelamentos com cobranças pendentes ou vencidas." |
| **Restaurar** a parcela apagada (`POST /payments/{id}/restore`) | ✅ Aceito. Ela volta a ser **pendente e pagável**. |

**Assinatura mensal de boleto:**

| Teste | Resultado |
|---|---|
| Apagar **só a cobrança** do mês | ✅ Aceito, mas a assinatura **continua ativa** e gera a do mês seguinte. |
| Apagar a **assinatura** (`DELETE /subscriptions/{id}`) | ✅ Aceito. As cobranças pendentes dela também ficam apagadas. |

**O que isso muda no plano:**
- **Carnê:** o caminho seguro é apagar **parcela por parcela**, só as pendentes ou vencidas. Apagar o parcelamento inteiro falha assim que uma parcela foi paga, que é o caso comum.
- **Restaurar:** qualquer um pode restaurar no painel a cobrança apagada. O riSZon passa a reconhecer o código gravado também no aviso de **restaurada**: avisa o Gerente e o Financeiro da Franqueadora ("a cobrança antiga voltou a valer: apague-a de novo no Asaas").
- **Assinatura:** apagar só a cobrança do mês não resolve. É preciso apagar a assinatura.

#### 19.34.4 Ponto 1: o carnê antigo do Asaas entra na 4019

É o caso mais comum. A cobrança avulsa vira um carnê de uma parcela só, e as duas usam o mesmo caminho.

1. **Achar.** A busca pelo CPF (19.34) mostra os **parcelamentos** do pagador, com quantas parcelas estão pagas, pendentes e vencidas. O usuário também pode colar o código de qualquer parcela, e o riSZon acha o carnê inteiro (`GET /installments/{id}/payments`).
2. **Casar.**
   - O riSZon propõe um **casamento**: cada parcela pendente ou vencida do Asaas com uma parcela **em aberto** do riSZon do mesmo cliente, pela ordem do vencimento. Mostra lado a lado o valor e o vencimento de cada uma, com a diferença destacada.
   - O usuário confirma ou troca o par.
   - As parcelas **pagas** no Asaas aparecem só para conferência. A baixa delas no riSZon continua à mão.
3. **Nada fica pagável.** **Toda** parcela pendente ou vencida do carnê precisa ter um par **ou** ser marcada "**apagar sem parcela no riSZon**" (só Gerente, Financeiro e Admin Master, com motivo). Sem isso, a operação é recusada.
4. **Executar,** uma parcela por vez:
   - o riSZon grava os códigos e trava;
   - apaga no Asaas as pendentes, uma a uma;
   - fecha as externas;
   - emite as novas. Cada parcela vai pelo seu caminho: a vencida pela 14.3, a futura pelo caminho normal.
5. **Falha no meio.** Se uma parcela foi paga no meio da operação (o Asaas recusa apagar), o riSZon **para nela**:
   - as já apagadas seguem, com a cobrança nova;
   - a paga fica marcada para baixa à mão;
   - as restantes continuam externas, com o motivo na tela.
   - Nunca ficam duas vivas na mesma parcela.

**Tamanho:** cabe na 4019. A avulsa é o mesmo caminho com uma parcela.

#### 19.34.5 Ponto 2: a assinatura antiga do Asaas — segunda etapa (4019b)

A assinatura do Asaas cobra a **mensalidade** (PPR+ ou Ortodontia), e não a parcela da venda. Por isso não passa pela marcação de cobrança externa. O risco real é na hora de **ligar as mensalidades** (4018): a mensalidade do riSZon e a assinatura antiga do painel cobrariam o mesmo mês **em dobro**.

- **Até a 4019b (agora, sem construir nada no banco):**
  - a tela de ligar as mensalidades (Financeiro › Cobranças automáticas) ganha o aviso: "Antes de ligar, cancele no painel do Asaas as assinaturas antigas dos clientes que entram";
  - o "Avisei os clientes" passa a dizer também "e cancelei as assinaturas antigas".
- **Na 4019b:**
  - ao ligar, o riSZon lista as **assinaturas ativas** da conta da unidade (`GET /subscriptions?status=ACTIVE`) e casa pelo CPF com os clientes que entram;
  - mostra a lista e apaga as escolhidas, com a confirmação (Gerente, Financeiro e Admin Master). As cobranças pendentes delas caem junto;
  - a que ficar ativa aparece no aviso. Sem confirmação, a mensalidade daquele cliente não liga.
- **Recomendação:** a 4019b vem junto da ASA7, antes da primeira unidade ligar as mensalidades.

#### 19.34.6 Ponto 3: a taxa da rede nas três situações já aprovadas

A taxa é **uma por parcela recebida**, e a situação dela depende de **por onde o dinheiro entrou**:

| Caminho | Taxa a reter pelo split | Retida | A cobrar da unidade |
|---|---|---|---|
| **Hoje,** externa paga à mão | — | — | ✅ |
| **Trazida,** cobrança nova emitida e não paga | ✅ (prevista no split) | — | — |
| **Trazida,** nova paga pelo Asaas com split | — | ✅ | — |
| **Trazida,** antiga paga depois de cancelada (decisão 4): a nova é cancelada e a baixa é à mão | — (o split da nova nunca roda) | — | ✅ |
| **"Não está no Asaas",** depois emitida e paga pelo Asaas | — | ✅ | — |

- **Sem cobrar em dobro.** O ensaio prova, em cada caminho, que a soma de retida mais a cobrar da parcela é **uma taxa só**.
- **Quebrando:** com `--quebrar=dobro`, a nova cancelada continua com a taxa retida, e o ensaio tem de reprovar.

#### 19.34.7 Ponto 4: o aviso ao paciente

- **Emissão:** a cobrança nova sai pelo caminho normal. O Asaas manda ao pagador o aviso de **cobrança criada**, com o boleto ou link novo, pela régua da unidade (4007).
- **Depois da operação, a tela avisa quem está operando:**
  - "O paciente vai receber o aviso do Asaas com o boleto novo. **O boleto antigo deixou de valer: oriente o paciente a descartá-lo.**"
  - Se o pagador está com "Não receber avisos" ou sem e-mail e celular: "**Nenhum aviso vai sair.** Envie você o boleto novo."
  - Os botões **Copiar link** e **Enviar pelo WhatsApp**.
  - No carnê, um link só com **todos os boletos novos**, pela lista do 1B (`/boletos/`).
- **Reenvio:** o responsável pelo reenvio é **quem fez a operação**. A auditoria guarda quem foi, quando e se o aviso do Asaas saiu ou não.

#### 19.34.8 Ponto 5: quem pode

| Ação | Recepcionista | Gerente | Financeiro (Franqueadora) | Admin Master |
|---|---|---|---|---|
| **Trazer para o riSZon** (achar, casar, apagar a antiga e emitir a nova) | ✅ | ✅ | ✅ | ✅ |
| **Não está no Asaas** | — | ✅ | ✅ | ✅ |
| **Aceitar outro pagador** (paciente ou responsável financeiro da ficha) | — | ✅ | ✅ | ✅ |
| **Apagar parcela do carnê sem par no riSZon** | — | ✅ | ✅ | ✅ |

**Como fica no sistema:**
- duas permissões novas no Painel de permissões:
  - `acao.cobranca.trazer_externa` (padrão nos quatro papéis);
  - `acao.cobranca.externa_excecao` (padrão: Gerente, Financeiro e Admin Master);
- o Recepcionista segue limitado à sua unidade.

#### 19.34.9 Ponto 6: a prioridade (recomendação)

- **Recomendo seguir antes para o distrato (4020) e as peças da exceção, e voltar à 4019 (com a 4019b) antes da ASA7.**
- **Por quê:**
  - o distrato é usado **o tempo todo**, mexe em dinheiro que volta e completa a exceção da 4017a;
  - a reemissão é uma ferramenta de **migração**, para trazer carnês e cobranças antigas no dia em que cada unidade liga o Asaas.
  - Antes da ASA7, um levantamento por unidade no Asaas (quantas cobranças e parcelamentos sem a referência do riSZon, só leitura, pela chave do Vault) mostra o tamanho real, e a 4019 pode ser ajustada a ele.
- **O plano 19.34 fica aprovado e guardado.** Nada dele é construído até o dono decidir.
- **Exceção:** o aviso das assinaturas na tela das mensalidades (19.34.5) é só texto e pode entrar já, no próximo pacote, se o dono quiser.

#### 19.34.10 Aprovação e o que fica para a ASA7 (16/11/2026)

- **Aprovada inteira** (19.34.1 a 19.34.9), com o carnê antigo dentro da 4019 e a assinatura antiga na 4019b. **Nada dela é construído agora.** Ela volta antes da ASA7. O distrato (4020) vem primeiro.
- **Ajuste na decisão 4 (antiga paga depois de cancelada):**
  - o aviso ao Gerente e ao Financeiro da Franqueadora já traz **o caminho pronto na tela**: cancelar a cobrança nova e dar baixa na parcela com o valor recebido, com a taxa da rede **a cobrar da unidade**;
  - o riSZon **não faz sozinho**: o Gerente confirma, e a confirmação fica na auditoria.
- **Entra já (0.459.1, junto com a 4020), sem migração:** o aviso das assinaturas na tela de ligar as mensalidades (19.34.5).
  - O aviso: "Antes de ligar, cancele no painel do Asaas as assinaturas antigas dos clientes que entram."
  - A marca passa a dizer: "Avisei os clientes e cancelei as assinaturas antigas."
- **Na lista da ASA7:**
  - o **levantamento só de leitura no Asaas de cada unidade** (cobranças, parcelamentos e assinaturas sem a referência do riSZon), antes de ligar a unidade;
  - a **4019 e a 4019b ajustadas** ao tamanho real que o levantamento mostrar.

### 19.35 Entrega 6 — distrato com checklist: PLANO (16/11/2026; migração 4020; APROVADO com ajustes em 16/11/2026 — 19.35.13; a 19.35.7 foi corrigida pelo ajuste 2; a construção espera o "pode")

#### 19.35.1 Como é hoje

**Contrato** (`open_plan_cancellation` e `apply_plan_cancellation`, última versão na 4017a):
- O Gerente ou o Admin Master abre o cancelamento. O acerto é:
  - feito = sessões feitas a preço de tabela × desconto;
  - multa = pendente × % do contrato;
  - devido = feito + multa;
  - diferença = devido − pago.
- O termo é assinado. Ao aplicar:
  - o riSZon cancela no Asaas os boletos vivos (`comBoletosCancelados`, com a confirmação);
  - cancela só as parcelas **em aberto** (a **parcial** fica para trás);
  - se o cliente deve, cria uma parcela; se a unidade devolve, cria uma conta a pagar 1.9.03, "definir a forma de devolução". **Nenhuma devolução sai pelo Asaas.**
- **Não existe checklist.** Nada obriga a conferir as pendências antes de efetivar (D12).

**Venda direta** (`cancel_direct_sale`):
- Recepção, Gerente ou Admin cancelam.
- O que já foi pago **não tem acerto, nem conta a pagar, nem devolução**.
- O cancelamento também desfaz as sessões **já feitas**.

**Acordo de renegociação:**
- O acordo de uma venda só tem a exceção (4017a).
- O acordo que **junta várias vendas** é recusado (`MULTI_SALE`).
- A venda direta com parcela do acordo paga também é recusada (`DIRECT_SALE_PAID`).

**Devolução:**
- Só existem o estorno **inteiro** pelo Asaas (cobrança avulsa e parcelamento do cartão) e a **devolução por Pix da conta da unidade** (4014, com o termo e a autorização do Financeiro).
- O aviso de estorno parcial (`PAYMENT_PARTIALLY_REFUNDED`) só manda "tratar à mão".

**Indica +Risos:** o cancelamento só estorna os pontos **na carência** (indicação "fechou"). Depois de "convertida" (1ª parcela paga), nada volta.

**Riso+ Social:** os pontos nascem da mensalidade paga do PPR+. O estorno de uma mensalidade pelo Asaas deixa os pontos, e a unidade desfaz à mão.

**Lista dos boletos (forma 2):** cancelar um boleto não revoga a lista. O Gerente é avisado para reenviar.

#### 19.35.2 O que o Asaas permite no estorno parcial: prova no sandbox (16/11/2026)

Sondagem na conta sandbox de Londrina, com um cliente sem contato (nada enviado) e o cartão de teste do sandbox.

| Meio | Estorno parcial | Resultado |
|---|---|---|
| **Pix** | `POST /payments/{id}/refund` com `value` | ✅ Aceito. Dois estornos parciais seguidos (R$ 5 + R$ 5 de R$ 20) também. Cada um fica **"aguardando a autorização"** (`AWAITING_CRITICAL_ACTION_AUTHORIZATION`): o titular da conta autoriza no painel do Asaas, como no estorno de hoje. O riSZon nunca pede o código. |
| **Boleto** | `POST /payments/{id}/refund` | ❌ "Somente é possível estornar cobranças cuja a forma de pagamento seja cartão de crédito ou Pix." O estorno do boleto (`bankSlip/refund`) é pelo link do pagador, e exige celular válido. |
| **Cartão parcelado** | `POST /installments/{id}/refund` com `value` | ⏳ No dia da aprovação: "Esta transação só pode ser estornada parcialmente **no próximo dia**." |
| **Cartão parcelado, uma parcela só** | `POST /payments/{id}/refund` | ❌ "Não é possível estornar individualmente esta cobrança." O parcial é sempre **do parcelamento**. |
| **Cartão à vista** | — | Não provado: o sandbox recusou o cartão de teste nas três tentativas (é o problema já registrado na 19.23: valores pequenos são recusados, e desta vez nem R$ 150 passou). |

**Consequências:**
- O estorno parcial pelo Asaas vale para **Pix e cartão**.
- O **boleto**, o dinheiro, a maquininha e o depósito continuam com a **devolução por Pix da conta da unidade** (4014).
- No cartão parcelado, o estorno parcial só vale **a partir do dia seguinte à aprovação**.
- **Falta provar antes de construir** (com o "pode", porque a autorização é sua, no painel do sandbox):
  - o parcial do parcelamento no dia seguinte: em quais parcelas o Asaas desconta e o que acontece com o split;
  - o parcial do Pix depois da autorização: se o Asaas devolve parte do split à franqueadora (decide a taxa, 19.35.6).
- Não contradiz a especificação (a 19.19 já dizia que o Asaas aceita o parcial do parcelamento), mas acrescenta a regra do "dia seguinte".

#### 19.35.3 O distrato não é automático: o Gerente é avisado e decide

- **Nenhum contrato é distratado sozinho.**
- **O que gera o aviso ao Gerente** (decisão 1):
  - o **pedido de distrato** registrado na ficha por qualquer papel que atende (Recepção, Gerente, Comercial), com o motivo;
  - o **contrato em atraso** há 60 dias ou mais (pela regra do selo), com o aviso repetido a cada 7 dias, como o do PPR+ aos 90 dias.
- **O Gerente decide:**
  - **Abrir o distrato**;
  - ou **Manter o contrato**, com o motivo. O aviso do atraso para até o próximo vencimento perdido.
- **Quem abre:** Gerente da unidade ou Admin Master, como hoje (matriz 9.3). O Financeiro da Franqueadora acompanha todos, sem concluir.

#### 19.35.4 A checklist (D12)

**Abrir o distrato não cancela nada.**
- As cobranças continuam vivas.
- O que for pago enquanto ele está aberto entra no acerto, que é recalculado na hora de efetivar.

**Cada item fica "Feito" ou "Não se aplica, com motivo"** (o modelo do fechamento das dívidas, 0408):

| # | Item | O que a tela mostra |
|---|---|---|
| 1 | **Pendências do tratamento** | Consultas futuras (canceladas ao efetivar), procedimentos em andamento, peças em laboratório |
| 2 | **Feitos × pagos** | O acerto, com as sessões feitas, o pago (incluindo a parte da venda nos acordos, 19.35.5) e a diferença |
| 3 | **Multa contratual** | O % do contrato e o valor. O Gerente não muda o %; a dispensa da multa é a do item 9 |
| 4 | **Acordos de renegociação** | Cada acordo da venda: a parte dela, o pago, o aberto e o que acontece com o acordo |
| 5 | **Cobranças no Asaas** | Os boletos vivos, os links de cartão e as listas da forma 2 que serão cancelados, para confirmar |
| 6 | **Devolução ao paciente** | O valor, por onde sai (19.35.6) e a autorização do Financeiro da Franqueadora |
| 7 | **Taxa da rede** | O que continua devido e em qual das três situações. Só informa: a dispensa é à mão, do Financeiro da Franqueadora ou do Admin Master |
| 8 | **Pontos** | Indica +Risos e Riso+ Social que voltam (19.35.8) |
| 9 | **Termo de distrato assinado** | O termo com o acerto (o fluxo de assinatura que já existe, anexado à venda) |

**Efetivar:** só com os 9 itens resolvidos e o termo assinado. **Antes disso, nada é cancelado no Asaas** (D12).

#### 19.35.5 O acordo de renegociação no acerto

- **A parte de cada venda:**
  - é a proporção do **principal das parcelas de origem** daquela venda no acordo (`payment_renegotiation_sources`);
  - na **cadeia** (acordo de acordo), a proporção se multiplica a cada elo.
- **O pago no acordo:**
  - o que o cliente pagou nas parcelas do acordo entra no "pago" de cada venda, **na mesma proporção**;
  - é o que a 4017a já faz para o acordo de uma venda só, agora para todos.
- **O acordo de várias vendas** (decisão 2):
  - **(a) reduzir.** As parcelas em aberto do acordo perdem a parte da venda distratada, na proporção, com os centavos na última. Os boletos vivos delas são cancelados e reemitidos com o valor novo, e o acordo continua para as outras vendas. A redução é a favor do pagador, então não pede assinatura nova: o pagador recebe o aviso do Asaas com os boletos novos e, na forma 2, a lista nova. Recomendado.
  - **(b) refazer.** O acordo inteiro é cancelado e um novo acordo das outras vendas sai, com assinatura pela ZapSign.
- **O acordo de uma venda só:** as parcelas em aberto caem, como na exceção da 4017a.
- **O acordo que ainda não vale:** é cancelado antes, sem a franqueadora (4017a).
- **Com o distrato, as recusas `MULTI_SALE` e `DIRECT_SALE_PAID` deixam de existir:** esses casos passam a ir pelo distrato, e a exceção continua para o resto.

#### 19.35.6 A devolução ao paciente: estorno parcial pelo Asaas

O valor a devolver é o resultado do acerto, e sai assim (decisão 3):
- **(a) Asaas primeiro, para as partes pagas por Pix ou cartão do Asaas:**
  - o estorno parcial sai nos pagamentos desses meios, **do mais recente para o mais antigo**, até o valor;
  - no cartão parcelado, sai pelo parcelamento e só a partir do dia seguinte à aprovação.
  - **O que faltar** (boleto, dinheiro, maquininha, depósito) vai pela **devolução por Pix da conta da unidade** (4014), com o termo do distrato já anexado.
  - Recomendado.
- **(b)** Sempre a devolução por Pix da conta da unidade.
- **(c)** O Gerente escolhe pagamento a pagamento.

**Em qualquer caso:**
- **Quem autoriza:** o Gerente pede, e o Financeiro da Franqueadora ou o Admin Master autorizam (como na 4014). No Asaas, o estorno ainda passa pela autorização do titular da conta, no painel.
- **Como fica registrado:** a devolução fica como **devolução ao paciente**, uma conta a pagar paga e ligada à venda. O meio é "estorno pelo Asaas" ou "Pix da unidade".
  - **O recebimento original não é desfeito.** A parcela continua paga, e por isso a taxa sobre o que entrou continua devida.
- **O aviso de estorno parcial do Asaas passa a ser tratado:** grava o estorno na cobrança e fecha a devolução pedida. O estorno parcial feito direto no painel continua com o aviso "tratar à mão".

#### 19.35.7 A taxa da rede: a regra travada

- **A taxa continua devida no distrato e no estorno** (D13), sobre tudo o que o cliente pagou.
- **Só o Financeiro da Franqueadora ou o Admin Master dispensam, à mão, com o motivo,** na auditoria. A porta de hoje (`network_fee_waive_after_refund`) passa a aceitar também a devolução do distrato.
- **Nas três situações:**
  - **a reter pelo split** (parcela em aberto com cobrança viva): a parcela é cancelada, e a linha "a reter" cai junto, porque nada foi recebido;
  - **retida:** continua retida. Se o Asaas devolver parte do split no estorno parcial (a provar, 19.35.2), essa parte vira **a cobrar da unidade**;
  - **a cobrar da unidade:** continua a cobrar.
- **O ensaio prova** que a soma de retida mais a cobrar de cada parcela recebida é **uma taxa só**, antes e depois do distrato.

#### 19.35.8 Os pontos

- **Indica +Risos** (decisão 5):
  - **(a)** No distrato da venda indicada, os pontos ainda **em carência** são estornados (como hoje). Os já **disponíveis** também são estornados. Se o embaixador já resgatou, fica um **lançamento negativo**, descontado dos próximos pontos, e o Financeiro é avisado. Recomendado.
  - **(b)** Como hoje: só os da carência. Os disponíveis ficam, e o caso aparece para o Financeiro.
- **Riso+ Social:** o estorno de uma mensalidade do PPR+ (pelo Asaas ou no distrato) passa a tirar os pontos dela sozinho, pelo mesmo caminho de quando a baixa é desfeita (`ppr_mark_charge_paid`).
- **`npm run test:indica`** roda antes de publicar. O ensaio prova os dois.

#### 19.35.9 A venda direta

Decisão 4:
- **(a)** Venda direta **sem nada pago** continua com o cancelamento simples, como hoje. **Com algo pago** (inclusive parcela do acordo), passa pelo distrato:
  - o acerto é feito × pago, **sem multa**, porque não há contrato com multa;
  - as sessões **feitas continuam feitas** (hoje o cancelamento as desfaz);
  - a devolução segue a 19.35.6.
  - Recomendado.
- **(b)** Igual, com a multa de uma tabela da rede.

#### 19.35.10 Os boletos em aberto e a forma 2

- **Ao efetivar, o riSZon cancela no Asaas, nesta ordem e com a confirmação do item 5:**
  - os boletos vivos das parcelas **em aberto e parciais** da venda;
  - os boletos das parcelas do acordo que caem (no acordo de várias vendas, os que são reemitidos com o valor menor);
  - o cartão parcelado ainda não aprovado.
- **Parcela parcial** (decisão 6): o saldo dela cai com as outras, e o que já foi pago entra no acerto.
- **Forma 2:**
  - a lista da venda é **revogada**, e a página `/boletos/` passa a mostrar "Cancelado — não pague este boleto" em cada um;
  - se o acordo de várias vendas continua, sai uma **lista nova** com os boletos reemitidos, e o Gerente é avisado para reenviar.
- **Falha no meio:** vale a regra da 1B. A operação para, os boletos já cancelados ficam registrados (`boleto_op_failures`), e o distrato não é efetivado pela metade.
- **Boleto cancelado e pago mesmo assim:** vale o alerta da 4015.

#### 19.35.11 Decisões para o dono

1. **O aviso ao Gerente:**
   - (a) pedido registrado + contrato em atraso há 60 dias, repetido a cada 7 dias (recomendado);
   - (b) só o pedido registrado.
2. **O acordo de várias vendas:**
   - (a) reduzir as parcelas abertas na proporção e reemitir (recomendado);
   - (b) cancelar e refazer o acordo das outras vendas com assinatura.
3. **A devolução:**
   - (a) estorno parcial pelo Asaas primeiro, o resto por Pix da unidade (recomendado);
   - (b) sempre Pix da unidade;
   - (c) o Gerente escolhe por pagamento.
4. **A venda direta com algo pago:**
   - (a) distrato com acerto, sem multa, e as sessões feitas ficam feitas (recomendado);
   - (b) com a multa de uma tabela.
5. **Indica +Risos depois de convertida:**
   - (a) estorna também os disponíveis, com o lançamento negativo se já resgatou (recomendado);
   - (b) só os da carência, como hoje.
6. **A parcela parcial:**
   - (a) o saldo cai com as outras (recomendado);
   - (b) fica em aberto para o Gerente decidir.
7. **O tamanho:**
   - (a) em duas partes (recomendado):
     - **4020:** aviso, checklist, acerto com os acordos, venda direta, boletos e forma 2, pontos; a devolução por Pix da unidade;
     - **4020a:** o estorno parcial pelo Asaas, com o aviso tratado, depois das duas provas do 19.35.2;
   - (b) tudo numa entrega só.

#### 19.35.12 Provas

- **Ensaio no treino**, provado quebrando:
  - `--quebrar=antes`: cancela no Asaas antes da checklist concluída;
  - `--quebrar=proporcao`: o acordo de várias vendas sem a proporção;
  - `--quebrar=taxa`: a taxa some na devolução;
  - `--quebrar=pontos`: os pontos ficam;
  - `--quebrar=lista`: a lista continua valendo.
- **Sandbox** (pagador sem contato, nada enviado):
  - o distrato com boletos vivos e com a forma 2;
  - na 4020a, o estorno parcial de Pix e de cartão parcelado, com o "pode" para a autorização no painel.
- **`test:indica`**, e os ensaios anteriores por cima.

#### 19.35.13 Aprovação com ajustes (Jeferson, 16/11/2026)

**Respostas: 1a, 2a, 3a com ajuste, 4a, 5b, 6a, 7a.** O que mudou no plano, ponto a ponto.

**1. Aviso ao Gerente (1a).**
- **Gatilhos:** o pedido de distrato registrado na ficha, ou o contrato em atraso há 60 dias, com o aviso repetido a cada 7 dias.
- **O prazo de 60 dias** fica configurável na Central › Financeiro, no nível da rede (`finance_settings`, padrão 60), com o histórico da Central.

**2. Acordo de várias vendas (2a).**
- As parcelas em aberto do acordo são reduzidas na proporção e reemitidas.
- **O termo de distrato descreve como o acordo fica:** a tabela das parcelas **antes e depois** (número, vencimento, valor), com o total que deixa de ser cobrado.
- ⚖️ **Esse trecho do termo é marcado para a revisão do jurídico.** No modelo, ele vem entre as marcas "[REVISÃO JURÍDICA]", e a lista dos textos a revisar ganha a linha dele.

**3. Devolução (3a com ajuste): quem autoriza.**

| Devolução | Quem pede no riSZon | Quem autoriza |
|---|---|---|
| **Estorno pelo Asaas** (Pix ou cartão) | Quem tem a liberação de estorno do Asaas (`acao.cobranca.estorno`), a regra já aprovada | **No painel do Asaas**, pelo titular da conta. **Não passa pela franqueadora.** |
| **Pix da conta da unidade** | O Gerente | O Financeiro da Franqueadora ou o Admin Master, com o termo de distrato anexado (como na 4014) |

- O Financeiro da Franqueadora **vê todas as devoluções, dos dois tipos**, de todas as unidades, na mesma lista.
- **Nos dois casos, a taxa da rede continua devida.** Só o Financeiro da Franqueadora ou o Admin Master dispensam, à mão.

**4. Venda direta com algo pago (4a).** O distrato faz o acerto sem multa, e as sessões feitas continuam feitas.

**5. Indica +Risos (5b).**
- **Como hoje:** só os pontos em carência são estornados. Os já disponíveis ficam, e o caso aparece para o Financeiro na lista do distrato.
- **A regra do programa não muda nesta entrega.**
- A ideia de rever os pontos depois da conversão foi para o **backlog (AP170)**, para o dono decidir no Indica +Risos.

**6. Parcela parcial (6a).** O saldo dela cai com as outras, e o que foi pago entra no acerto.

**7. Duas partes (7a).**
- **4020** agora.
- **4020a** depois das duas provas do estorno parcial (19.35.14).
- Até a 4020a, a devolução do distrato sai pela **devolução por Pix da conta da unidade**. Depois dela, o estorno pelo Asaas vem primeiro.

**Ajuste 2: o cartão parcelado já aprovado (corrige a 19.35.7).**
- No parcelado aprovado, **as parcelas já estão pagas** no riSZon. A taxa delas fica **"a reter pelo split"** até cada crédito mensal do Asaas.
- **No distrato, essas linhas não caem:** continuam a reter, e viram retidas a cada crédito.
- **Só cai a taxa "a reter" de parcela em aberto,** que não foi recebida (por exemplo, o boleto vivo cancelado).
- **O ensaio inclui o caso:** um parcelado 12× aprovado, distratado no 3º mês, mantém as 12 linhas, com as 2 retidas e as 10 a reter, e nenhuma cai.

A 19.35.7 passa a dizer:
- **a reter pelo split, de parcela em aberto** (não recebida): cai com a parcela;
- **a reter pelo split, de parcela paga** (cartão parcelado aprovado): **não cai**; vira retida a cada crédito;
- **retida:** continua retida. Se o Asaas devolver parte do split no estorno parcial, essa parte vira a cobrar da unidade;
- **a cobrar da unidade:** continua a cobrar.

**Ajuste 3: o prazo do distrato aberto.**
- Distrato aberto e não efetivado gera **aviso ao Gerente a cada 7 dias**.
- **Depois de 30 dias** sem efetivar, o **Financeiro da Franqueadora** também é avisado, também a cada 7 dias.
- **Nada expira sozinho.** O distrato só sai do aberto quando é efetivado ou descartado, com o motivo.

**Ajuste 4: a multa do contrato (item 3 da checklist), a regra de hoje.**
- **De onde vem o %:** da configuração comercial, em cascata: o da unidade, se houver, senão o da rede, senão zero (`cancellation_penalty_percent`). A multa incide sobre o **não executado**.
- **Quem muda o %:** só o **Admin Master**, na Central (configuração comercial da rede ou da unidade). A mudança fica no **histórico da Central** (auditoria de `commercial_rules`) e vale para os cancelamentos abertos depois dela.
- **No cancelamento em si, não há dispensa da multa:**
  - o acerto grava o % e o valor no momento da abertura (`plan_cancellations.penalty_percent` / `penalty_cents`);
  - ninguém altera esses valores na tela.
- **Depois de efetivado:**
  - o que o cliente deve vira uma parcela da venda;
  - essa parcela aceita a **quitação por valor menor** (4004): Gerente ou Admin Master, com motivo obrigatório, na auditoria. O principal dispensado vai ao razão (1.9.02).
  - É o único caminho de hoje para "perdoar" a multa, e é por parcela, não por regra.
- **A 4020 mantém isso.** O item 3 mostra o %, a origem (rede ou unidade), o valor e, num texto, como ela pode ser dispensada depois. Nada muda na regra.

**Confirmações:**
- **O valor do acerto gera a taxa da rede quando é recebido.** O que o cliente paga (feito + multa − já pago) vira uma parcela da venda, e a baixa dela passa pelo mesmo caminho de toda baixa:
  - pelo Asaas com split: a reter, depois retida;
  - à mão: a cobrar da unidade.
  - **O ensaio prova.**
- **Ortodontia.**
  - **Hoje o cancelamento não mexe no caso nem nas mensalidades** (`apply_plan_cancellation` não toca `ortho_cases`). **A 4020 acrescenta:**
    - no distrato da venda com caso de Ortodontia (`ortho_cases.negotiation_id`), o caso passa a **interrompido**;
    - as **mensalidades futuras do lote** caem, com o boleto cancelado no Asaas antes, pelo caminho da 4018;
    - as vencidas continuam como dívida e aparecem no item 2.
  - **PPR+:** a adesão tem o cancelamento próprio, fora do distrato.
- **Entre abrir e efetivar:**
  - os avisos do Asaas continuam saindo, e os boletos continuam valendo;
  - o termo diz ao cliente: "As cobranças em aberto continuam valendo até a assinatura deste termo";
  - o que for pago nesse intervalo entra no acerto, recalculado ao efetivar.
- **O Empresarial fica fora desta entrega.**

#### 19.35.14 As duas provas do estorno parcial (para a 4020a)

Preparadas no sandbox, pelo caminho do riSZon (cobranças com split). Pagador sem contato: nada é enviado.
- **Pix:**
  - uma cobrança Pix de Londrina, paga pela simulação;
  - o estorno parcial pedido pelo riSZon fica **aguardando a autorização**;
  - o dono autoriza **no painel do sandbox**, digitando ele mesmo o código no Asaas. O riSZon não pede nem registra o código.
  - Depois, o riSZon lê o que voltou: o aviso `PAYMENT_PARTIALLY_REFUNDED` e o split.
- **Cartão parcelado:**
  - um parcelado de Londrina aprovado em 16/11;
  - o estorno parcial só é aceito **no dia seguinte** (17/11);
  - depois, a mesma leitura: em quais parcelas o Asaas descontou e o que aconteceu com o split.

**Preparo feito (16/11/2026, 09:27), na conta sandbox de Londrina:**
- A venda direta do cliente "Prova 4020a estorno parcial sem contato" (`779f8b03…`), sem contato: entrada em Pix de R$ 100,00 e 3× de R$ 100 no cartão parcelado pelo Asaas, pelo caminho do riSZon, com split. Ela **não pode ser cancelada** até as provas acabarem.
- **Pix** (`pay_0_blm0obr9otp97u`, cobrança `6d9f6cf4…`):
  - pago pela simulação, com a baixa pelo aviso e o split de R$ 16,99 liquidado (`DONE`);
  - o estorno parcial de **R$ 30,00** foi pedido e está **aguardando a autorização** (`AWAITING_CRITICAL_ACTION_AUTHORIZATION`).
- **Cartão parcelado** (parcelamento `febf5a8a…`): aprovado com o cartão de teste, e as 3 parcelas com a baixa. O estorno parcial fica para **17/11**.

### 19.36 Construção do distrato (4020), em 16/11/2026

**Versões:** core 0.459.1, Asaas 0.17.0, migração 4020. O aviso das assinaturas (0.456.4) vai junto. Construída no treino e no projeto de teste; **não está na produção**. A produção espera o roteiro de teste do dono (4017, 4017a e 4018) e o "pode".

**O banco (4020):**
- **O pedido e o atraso:**
  - `distrato_requests`, `distrato_request` (Recepção, Gerente, Coordenação, Comercial) e `distrato_request_keep` (Gerente ou Admin, com motivo);
  - `_distrato_watch_run` na rotina diária: o atraso de N dias (`finance_settings.distrato_overdue_days`, padrão 60, na Central), o pedido e o distrato aberto, a cada 7 dias; depois de 30 dias aberto, também o Financeiro.
- **A checklist:** `distrato_checklist` (8 itens; o 9º é o termo assinado), `distrato_checklist_set` e `_distrato_ready`, que recusa `CHECKLIST_INCOMPLETE` e `SETTLEMENT_CHANGED`.
- **O acerto com os acordos:**
  - `_distrato_share` (a proporção do principal da origem, multiplicada na cadeia), `_distrato_agreements`, `_distrato_agreement_plan` e `_distrato_apply_agreements` (cai ou reduz, com os centavos na última; o plano fica em `plan_cancellations.agreement_changes`);
  - `open_plan_cancellation` conta a parte da venda no pago e recusa `PENDING_FIRST` com acordo que ainda não vale;
  - a trava da 4015a deixa abrir o distrato (o distrato trata os acordos).
- **A venda direta:** `open_direct_sale_distrato` (sem multa) e `_apply_direct_sale_distrato` (as sessões feitas ficam); `cancel_direct_sale` recusa `DISTRATO_REQUIRED` com algo pago.
- **Efetivar** (`apply_plan_cancellation`):
  - a checklist;
  - a parcial cai;
  - os acordos;
  - a Ortodontia (`_distrato_ortho`: o caso interrompido, as futuras caem);
  - o Indica convertido avisa o Financeiro;
  - a devolução não vira conta sozinha: o Gerente é avisado para pedir.
- **A devolução:** `distrato_refunds`, `distrato_refund_request` (o termo na pasta `devolucoes`) e `distrato_refund_decide` (Financeiro ou Admin, nunca quem pediu; conta a pagar 1.9.03); `devolucoes_read` junta as três devoluções (distrato, cartão parcelado e estorno pelo Asaas).
- **Riso+ Social:** o aviso de estorno da mensalidade do PPR+ (`_gateway_apply_event`) tira os pontos dela; a mensalidade continua paga, como na 4018.
- **As leituras:** `distrato_read`, `distratos_read` e `distrato_sale_status`.

**O servidor e as telas:**
- **Efetivar** (`cancellation-actions.ts`): confere a checklist **antes** de cancelar qualquer boleto; cancela no Asaas os boletos das parcelas em aberto e parciais, as dos acordos (o cartão parcelado não aprovado, inteiro) e as mensalidades futuras da Ortodontia; depois reemite as parcelas reduzidas dos acordos.
- **Telas:**
  - o termo vira "Termo de distrato", com o acordo antes e depois ([REVISÃO JURÍDICA]) e a frase das cobranças valendo até a assinatura; a checklist; a devolução com o anexo;
  - o "Pedir distrato" e a decisão na ficha e na venda direta;
  - "Distratos e devoluções" em Financeiro › Cobranças automáticas;
  - o prazo do aviso na Central.

**Refinamentos na construção (para o dono saber):**
- **Pagamento depois do termo** (19.35.4 dizia "recalculado ao efetivar"): para o termo assinado continuar valendo o que diz, o efetivar é **recusado** (`SETTLEMENT_CHANGED`), e a tela orienta a descartar e abrir de novo. Assim o número do termo assinado é sempre o número efetivado.
- **A lista da forma 2** (19.35.10 dizia "revogada"): a lista **continua no ar** e mostra cada boleto como "Cancelado" (a revogação faria a página recusar o link inteiro). A prova no sandbox mostrou "pago, cancelado, cancelado, cancelado".
- **Venda direta já concluída:** a 1ª baixa fecha a venda direta, e o cancelamento simples já recusava a venda concluída. O caminho dela agora é o distrato, e a mensagem diz isso.
- **A quebra `--quebrar=lista`** do plano virou **`--quebrar=parcial`** (a parcial não cai), porque a lista não é revogada.

**Provas:**
- **Ensaio no treino** (`scripts/asaas-ensaio-asa4-distrato.mjs --confirmar`): **63/63**. Provado quebrando:

  | Modo | O que quebra | Resultado |
  |---|---|---|
  | `--quebrar=antes` | efetiva sem a checklist | 3 falhas |
  | `--quebrar=proporcao` | a parte da venda vira 100% | 4 falhas |
  | `--quebrar=taxa` | a taxa some no distrato | 2 falhas |
  | `--quebrar=pontos` | o estorno deixa os pontos | 1 falha |
  | `--quebrar=parcial` | a parcial não cai | 1 falha |

  O ensaio prova:
  - o pedido e a decisão;
  - o aviso do atraso (sem repetir no mesmo dia; o "manter" para o aviso);
  - a proporção (57,84% no cenário) e a redução do acordo de duas vendas, sem encerrar o acordo;
  - a parcial;
  - o pagamento depois do termo;
  - o acordo pendente;
  - a Ortodontia;
  - a venda direta com o cartão parcelado aprovado: as linhas **a reter** não caem;
  - a devolução (termo, valor, quem autoriza, conta 1.9.03, a lista do Financeiro);
  - o Riso+ Social;
  - o Dentista sem acesso.
- **Sandbox** (`asaas-asa4-distrato.integracao.test.ts`): **4/4**, pagador sem contato, nada enviado. Venda direta na forma 2 com 4 boletos vivos e a lista:
  - o 1º pago pela simulação, com a baixa pelo aviso;
  - o cancelamento simples recusado;
  - abrir o distrato não apaga nada no Asaas;
  - sem a checklist, recusado;
  - com a checklist, os 3 boletos em aberto apagados no Asaas, o pago intocado, e a lista "pago, cancelado, cancelado, cancelado".
- **Também passaram:**
  - os ensaios anteriores: renegociação 73/73, 4017a 39/39, 4015a 13/13, 1B 42/42, mensalidades 54/54, 4013 34/34, 4014 31/31, 4012 43/43, 4011 60/60;
  - os ajustes: a 4015a aceita `PENDING_FIRST`; a 4011 neutraliza, na transação, o meio da 4013; as mensalidades ganharam os papéis do selo;
  - `test:indica` 246/0; a suíte, 4554 testes.
- **O teste dos papéis** (pedido do dono, no treino):
  - Dentista, Planner, ASB, TSB e SDR não veem o selo "Em atraso" da mensalidade vencida, nem pela porta do banco; o Gerente vê;
  - a Recepção não pede a exceção (a tela mostra a orientação de chamar o Gerente);
  - quem pediu não autoriza o próprio pedido, nem o Admin Master.

**Ajuste das provas da 4020a (16/11/2026):**
- **O achado:** as subcontas do sandbox (Londrina, Cambé, RisLife, Fundo) foram criadas pela API com e-mail fictício (`@example.com`, `scripts/asaas-sandbox-contas.mjs`), então **ninguém entra no painel delas** para autorizar uma ação crítica.
- **O preparo de Londrina:** o estorno de R$ 30,00 do Pix `pay_0_blm0obr9otp97u` fica pendente para sempre no sandbox. Nada mudou no riSZon: a baixa e a taxa continuam.
- **Na produção é diferente:** cada unidade tem a sua conta, com o titular de verdade, que autoriza no próprio painel (18.7.1).
- **As provas, refeitas pela conta principal do sandbox** (a que o dono acessa, como na prova de 13/11), com o split de 17% para a carteira de Londrina: `scripts/asaas-prova-estorno-parcial-raiz-sandbox.mjs`.
  - **Pix:** `pay_0_w36c3upvx52rdg`, R$ 100,00 pago, split de R$ 16,66 liquidado. O estorno parcial de R$ 30,00 está **aguardando a autorização** no painel da conta principal.
  - **Cartão parcelado:** parcelamento `64cff44d…`, 3× de R$ 100,00, aprovado em 16/11 (split de R$ 16,37 por parcela, ainda pendente). O estorno parcial de R$ 120,00 é pedido em 17/11 (`--pedir-cartao`).
  - **A leitura:** `--ler` mostra os estornos, o split e os avisos que chegaram.

**Resultado da prova do Pix (16/11/2026, 12:06, autorizado pelo Jeferson no painel da conta principal):**

| | Antes | Depois do estorno parcial de R$ 30,00 |
|---|---|---|
| Cobrança | `RECEIVED`, R$ 100,00 | continua `RECEIVED`, R$ 100,00 (líquido R$ 98,01) |
| Estorno | `AWAITING_CRITICAL_ACTION_AUTHORIZATION` | `DONE`, R$ 30,00, com o comprovante e o identificador do Pix |
| Split para a carteira de Londrina (17%) | `DONE`, R$ 16,66 | **continua `DONE`, R$ 16,66; nada devolvido** (`refundedSplits` vazio) |

**Os avisos que chegaram** (pela ordem): `PAYMENT_CREATED`, `PAYMENT_SPLIT_DONE`, `PAYMENT_RECEIVED`, `PAYMENT_PARTIALLY_REFUNDED`.
- O último traz a cobrança inteira, com a lista `refunds`: valor, situação, data efetiva, comprovante e o identificador do Pix.
- Não veio aviso do split.
- O riSZon ignorou todos, como devia, porque a cobrança não é dele (foi criada direto na conta principal).

**O que isso decide para a 4020a:**
- **No estorno parcial do Pix, o Asaas não mexe no split.**
  - O valor estornado sai inteiro da conta que emitiu a cobrança (na rede, a unidade).
  - A parte da franqueadora fica com ela.
  - **A taxa da rede continua "retida"**, sem virar "a cobrar": isso bate com a regra travada (a taxa continua devida no estorno; 19.35.7).
  - É diferente do estorno **inteiro** (18.7.3), em que o split volta (`REFUNDED`) e a taxa vira "a cobrar".
- **O aviso basta para a 4020a:** a lista `refunds` do aviso traz o valor e o comprovante, e o riSZon grava a devolução como paga por estorno, sem desfazer o recebimento.
- **Falta:** a prova do cartão parcelado (estorno parcial do parcelamento em 17/11).

**Levantamento da Ortodontia na produção (16/11/2026, rodado pelo dono no SQL Editor):**
- `docs/asaas/levantamento-ortodontia-em-venda-cancelada.sql`: **"Success. No rows returned"**.
- Nenhuma venda cancelada tem caso de Ortodontia ainda ativo ou mensalidade em aberto. **Não há o que corrigir nos dados de hoje.**
- Daqui para a frente, a 4020 cuida disso no distrato: o caso fica interrompido e as mensalidades futuras caem.

#### 19.36.1 O roteiro do dono, feito pela tela (16/11/2026)

- **Pedido do dono:** "faça você mesmo o roteiro teste". O roteiro único (4017, 4017a, 4018 e a seção 4 da 4020) foi feito pela tela do projeto de teste, com o Playwright (`e2e-publicado/roteiro-dono-*.spec.ts`; o preparo em `roteiro-dono.preparo.integracao.test.ts`).
- **Resultado:** todos os passos passaram, com 4 defeitos achados e corrigidos no caminho. O passo a passo está em `docs/asaas/relatorio-roteiro-do-dono-16-11.md`.

**Os defeitos e as correções:**
1. **A renegociação abria com o 1º vencimento em hoje,** que o banco sempre recusa (`FIRST_DUE_TOO_SOON`). Agora abre uma semana à frente, e a data mínima é amanhã. **Está na produção hoje.**
2. **Regras de acesso que chamavam funções fechadas para o usuário logado.**
   - **As regras:** a pasta `renegociacoes` (4017), `sale_cancel_exceptions` (4017a), `boleto_lists` e `boleto_list_accesses` (4015), e `distrato_checklist` (4020).
   - **O efeito:** o "Anexar termo assinado" falhava sempre.
   - **A correção:** `grant execute` em `_is_manager_or_admin` e `_boleto_mode_can`, dentro da 4020 e separada em `docs/asaas/correcao-producao-regras-de-acesso.sql`. O ensaio do distrato confere que não volta (64/64).
   - **Está na produção hoje.**
3. **A Recepção não via o "Pedir distrato"** (ela não tem a aba Plano). O pedido foi também para o topo da aba Financeiro.
4. **A venda direta concluída não mostrava o distrato.** Passou a mostrar.

**Para o dono:** ver, emitir e cancelar cobranças pelo Asaas nascem só com o Admin Master (ASA1). Antes de ligar as unidades, libere esses direitos aos outros papéis no Painel de permissões.

**A correção 2 na produção (16/11/2026):**
- **A conferência:** o dono rodou `docs/asaas/correcao-producao-regras-de-acesso.sql` no SQL Editor da produção, e a conferência bateu: as duas funções liberadas (`true`, `true`) e **0 regras quebradas**.
- **De fora** (sem login), as duas funções continuam barrando o anônimo (401), e `boleto_lists` e `sale_cancel_exceptions` não mostram nada a ele.
- **O efeito:** o "Anexar termo assinado" da renegociação volta a funcionar na produção.
- **Continua fora da produção:** a correção 1 (o 1º vencimento da renegociação) é código e vai com a 4020.

**A 4020 na produção (16/11/2026):**
- **A conferência:** o dono rodou a 4020 no SQL Editor da produção, e a conferência bateu: 23 funções novas, 3 tabelas, 6 colunas, o aviso de 60 dias, 0 cancelamentos abertos antes e o distrato no cancelamento.
- **A publicação:** `main` em 7d05d68f (com o `main` da outra sessão junto), e a produção mostra **0.459.1**.
- **Conferido de fora:** as 11 portas novas barram o anônimo (401), e as tabelas novas não mostram nada a ele.
- **Junto com a 4020 foram:** a correção do 1º vencimento da renegociação e o aviso das assinaturas antigas.

### 19.37 Respostas do Asaas à primeira lista (Isadora, equipe de integrações, 16/11/2026) — APROVADO (1a a 5a, com o ajuste de 19.37.5)

#### 19.37.1 O que o Asaas respondeu

1. **Mensageria:**
   - não entra no `netValue`: é debitada à parte, no extrato, quando a cobrança é recebida;
   - o `netValue` desconta só a tarifa do meio de pagamento, e a base do split não muda.
2. **Arredondamento:**
   - o split percentual é sobre o `netValue`, e cada recebedor recebe no mínimo R$ 0,01;
   - nos parcelamentos, os centavos das primeiras parcelas são arredondados para baixo, e a diferença vai para a última.
3. **Cartão de débito:**
   - se a conta tiver o débito habilitado, a fatura de uma cobrança `CREDIT_CARD` também oferece o débito;
   - desabilita-se no painel, em Minha conta › Configurações › Configurações do sistema › "Disponibilizar recebimento por Cartão de Débito".
4. **Estorno:**
   - a autorização é exigida quando o titular tem o token de ações críticas ativo, inclusive pela API;
   - no Pix, dá para dispensar o token com a validação de saque via webhook (opção de estornos Pix);
   - não dá para cancelar o estorno pela API. Ele cai se o titular recusar ou se a autorização não vier em **30 dias**, e o valor volta ao saldo;
   - no estorno **total** com split, o valor do split é descontado de quem recebeu. **Se essa carteira não tiver saldo, o estorno é recusado**;
   - avisos: `PAYMENT_REFUND_IN_PROGRESS`, `PAYMENT_REFUNDED`, `PAYMENT_PARTIALLY_REFUNDED` e, no Pix recusado, `PAYMENT_REFUND_DENIED` com o motivo em `additionalInfo.denialReason`. **Não há aviso enquanto o pedido espera a autorização.**
5. **Cartão recorrente:**
   - nunca mandar o IP do servidor: guardar o IP do paciente na contratação e usar nas cobranças seguintes;
   - o indicado é a assinatura do Asaas;
   - o `creditCardToken` vem pelo `GET /v3/payments/{id}`, depois que o paciente paga a fatura;
   - na produção, depende da tokenização habilitada na conta.
6. **Split em assinatura:** `PUT /v3/subscriptions/{id}` atualiza o split das próximas cobranças e, com `updatePendingPayments: true`, também o das pendentes.
7. **Contestação:**
   - perdida ou não contestada: a cobrança é estornada por inteiro, e o split é estornado de todas as contas;
   - ganha: a cobrança volta ao status anterior, e os repasses são restabelecidos.
8. **Comercial:** a chave de API entre CNPJs, as subcontas, as tarifas, o volume, o Pix Automático, o split de 100% e a tarifa do débito ficam com o time comercial. O Jeferson trata com eles.

#### 19.37.2 As 20 perguntas: o que ficou respondido

| # | Pergunta | Situação |
|---|---|---|
| 1 | Mensageria nas cobranças avulsas | ✅ **Respondida**: fora do `netValue`, debitada à parte no recebimento |
| 2 | Mensageria no parcelamento no cartão (uma vez ou por parcela) | ⏳ Aberta |
| 3 | Split na antecipação do cartão parcelado | ⏳ Aberta |
| 4 | Contestação no parcelamento: por parcela ou pelo parcelamento | ⏳ Aberta |
| 5 | Split na contestação | ✅ **Respondida**: perdida, o split é estornado de todas as contas; ganha, é restabelecido. *Ficou aberto:* as parcelas ainda não creditadas |
| 6 | Estorno de parcelamento com parcelas já creditadas | 🟡 **Em parte**: no estorno total, o split sai de quem recebeu, e sem saldo é recusado. *Ficaram abertos:* a conta que emitiu sem saldo e o prazo máximo para estornar |
| 7 | Novas tentativas no link do parcelamento | ⏳ Aberta |
| 8 | Tarifa do parcelado: dia da criação ou da aprovação | ⏳ Aberta |
| 9 | Boleto removido e pago mesmo assim (CIP) | ⏳ Aberta |
| 10 | Cartão de débito na fatura de cartão | 🟡 **Em parte**: sim, se a conta tiver o débito habilitado, e dá para desabilitar. *A tarifa do débito* ficou com o comercial |
| 11 | A unidade como pagadora do próprio boleto | ⏳ Aberta |
| 12 | Limite diário de criação de cobranças na produção | ⏳ Aberta |
| 13 | Token do cartão pela fatura do Asaas | ✅ **Respondida**: pelo `GET /v3/payments/{id}` depois do pagamento, com a tokenização habilitada na conta |
| 14 | IP na cobrança com token | ✅ **Respondida**: o IP do paciente na contratação, nunca o do servidor |
| 15 | Split em assinatura | ✅ **Respondida**: `PUT /v3/subscriptions/{id}`, e `updatePendingPayments: true` para as pendentes |
| 16 | Chave de API entre CNPJs | ⏳ Com o comercial |
| 17 | Subcontas para as novas unidades | ⏳ Com o comercial |
| 18 | Tarifas e negociação pelo volume da rede | ⏳ Com o comercial |
| 19 | Pix Automático em Londrina e Cambé | ⏳ Com o comercial |
| 20 | Split de 100% para a RisLife | ⏳ Com o comercial |

**Resumo:**
- **Respondidas:** 1, 5, 13, 14 e 15.
- **Em parte:** 6 e 10.
- **Técnicas abertas:** 2, 3, 4, 7, 8, 9, 11 e 12.
- **Com o comercial:** 16 a 20, mais a tarifa do débito.
- **Respostas que não eram perguntas da lista:** o arredondamento (item 2) e os avisos do estorno (item 4).

#### 19.37.3 O que muda, ponto a ponto (propostas: nada é construído antes da aprovação)

**1. Estorno recusado quando a carteira que recebeu o split não tem saldo.**
- **O que valia (prova de 13/11 no sandbox, 18.7.3, caso E2):** o estorno total foi feito, e a carteira sem saldo ficou **negativa** (−R$ 0,33).
- **O que o Asaas responde para a produção:** o estorno é **recusado**.
- **Qual vale:** a resposta escrita do Asaas, para a produção. O sandbox não reproduz a regra de saldo da produção (como não reproduz a tarifa e a antecipação). O riSZon passa a tratar os dois casos: a recusa (o que a produção faz) e o saldo negativo (o que já está construído na 4009 e continua como rede de segurança).
- **Proposta (a), a reserva:** o **saldo mínimo da conta da franqueadora** já existe na Central (aba Taxas da franquia, 4009), com o aviso ao Financeiro da Franqueadora quando o saldo fica abaixo. Ele nasceu **em branco**. A proposta é dar um valor a ele.
  - **Sugestão de partida:** o maior repasse de split que a franqueadora recebeu num único dia nos últimos 90 dias, × 2, mostrado na tela como referência.
  - **Quem decide o número:** o dono. A tela mostra a referência.
- **Proposta (b), conferir antes de pedir:** antes de um estorno total, o riSZon calcula a parte da franqueadora naquela cobrança (o split que ela recebeu) e lê o saldo dela no Asaas. Sem saldo, o pedido **não vai** ao Asaas, e a tela diz:
  > "A conta da franqueadora não tem saldo para devolver R$ X, a parte dela nesta cobrança, e o Asaas recusaria o estorno. Avise o Financeiro da Franqueadora para repor o saldo da conta Asaas da franqueadora; depois, peça o estorno de novo."
  - O Financeiro da Franqueadora recebe o aviso na hora.
- **Proposta (c), a recusa que vier mesmo assim:** a recusa do Asaas (na resposta do pedido ou pelo `PAYMENT_REFUND_DENIED`, com o motivo):
  - a cobrança volta para "Paga";
  - a tela mostra a mesma orientação, com o motivo do Asaas;
  - quem pediu, o Gerente e o Financeiro são avisados.
- **RisLife (registrar na ASA5):**
  - **O risco:** a carteira da RisLife recebe 100% da implantação e 50% da mensalidade do Empresarial. O estorno total de uma implantação precisa de **todo** o valor no saldo da RisLife.
  - **Na ASA5:** o mesmo saldo mínimo (configurável na Central), o mesmo aviso e a mesma conferência antes do pedido, valendo para a carteira da RisLife.
- **Efeito no distrato (4020): nenhum.** A devolução do distrato sai por Pix da conta da unidade, fora do Asaas, e não mexe no split.
- **Efeito no estorno parcial (4020a):**
  - **Pela prova de 16/11 (19.36.1):** no estorno **parcial** do Pix, o Asaas **não mexe no split**, e o valor sai todo da conta da unidade. Então a reserva da franqueadora não entra; o que conta é o **saldo da unidade**.
  - **Proposta:** antes de pedir o parcial, o riSZon lê o saldo da conta da unidade. Sem saldo, não pede, e a tela orienta a usar a devolução por Pix da conta da unidade (o caminho que já existe).
  - **O cartão parcelado:** a prova de amanhã (17/11) diz se, no parcial do parcelamento, o Asaas mexe no split. Se mexer, a conferência da proposta (b) passa a valer também para ele.

**2. Cartão de débito desabilitado nas contas das unidades (decisão do dono).** ⚠️ **Mudou em 21/11/2026 (seção 23, migração 4026):** o débito passa a ser escolha de cada unidade; o item da prontidão vira "débito conferido".
- **A API não permite ler essa configuração.** Procurei na documentação (`/v3/myAccount` e as rotas de conta e de configuração) e não há campo nem rota que diga se o débito está habilitado. O Asaas também não disse que há.
- **Proposta:** vira um **item de conferência à mão**:
  - **Na Central** de cada unidade (aba Conta e tarifas), a marca **"Cartão de débito desabilitado no painel do Asaas"**, com quem conferiu e quando (Gerente ou Admin Master; na auditoria).
  - **Na verificação semanal das contas:** unidade sem a marca, ou com a marca há mais de 90 dias, gera aviso ao Gerente e ao Admin Master ("confira no painel do Asaas que o débito está desabilitado"). A falta da marca **derruba a prontidão** da unidade para a produção.
  - **Na lista da ASA7:** "desabilitar o débito no painel de cada unidade (Minha conta › Configurações › Configurações do sistema) e marcar na Central".
  - **Para o Asaas:** entra na próxima lista a pergunta "há como ler pela API se o débito está habilitado?". Se houver, a marca passa a ser conferida sozinha.

**3. O estorno esperando a autorização** (não há aviso nesse estado, e o pedido cai em 30 dias).
- **Hoje (4009):** a rotina diária consulta os pedidos pendentes e avisa quando passa de 1 dia útil. O pedido cancelado volta a cobrança para "Paga".
- **Proposta, a régua do pedido pendente:**
  - **Consulta:** todo dia, a rotina lê no Asaas cada estorno pedido (`GET /v3/payments/{id}`, a lista `refunds`).
  - **1 dia útil sem autorização:** aviso a **quem pediu e ao Gerente** da unidade: "o estorno de R$ X espera a autorização do titular no painel do Asaas".
  - **A cada 7 dias**, o mesmo aviso; no **25º dia**: "o pedido cai em 5 dias se não for autorizado".
  - **Caiu** (30 dias sem autorização, ou recusado pelo titular):
    - o pedido fica **"Caiu sem autorização"** (ou "Recusado pelo titular"), e a cobrança volta para "Paga";
    - quem pediu, o Gerente e o Financeiro da Franqueadora são avisados;
    - se o estorno era a devolução de um distrato (4020a), a devolução volta para "pedir", e a tela oferece a devolução por Pix da conta da unidade.
  - **Na tela:** a ficha e a lista de devoluções (Financeiro › Cobranças automáticas) mostram, para cada pedido pendente, **há quantos dias espera** e **em quantos dias cai**.

**4. Estorno de Pix sem o token (validação de saque via webhook): não usar agora.**
- **Agora:** a autorização continua humana, no painel do Asaas.
- **Registrado como possibilidade futura:** o Asaas manda a requisição de estorno Pix ao riSZon, que valida e aprova sozinho. Exige o webhook de autenticação, a regra de quem pode estornar e quanto, e a decisão do dono.

**5. ASA4B, o desenho indicado pelo Asaas (registrado, sem construir).**
- **O cartão recorrente** vai pela **assinatura do Asaas**, com o split.
- **O IP do paciente:**
  - é guardado na **contratação** (quando ele paga a primeira fatura) e usado nas cobranças seguintes; nunca o do servidor;
  - **entra no termo de privacidade**: o riSZon guarda o IP do paciente para a cobrança recorrente no cartão.
  - ⚠️ **Substituído em 15/12/2026 (24.10.4, item 1):** o riSZon não envia o `remoteIp` (o Asaas disse que não é obrigatório) e não guarda o IP do paciente; o item saiu do termo.
- **O token:** o `creditCardToken` vem pela consulta da cobrança (`GET /v3/payments/{id}`) depois do pagamento da fatura. Os dados do cartão nunca passam pelo riSZon, o que resolve o bloqueio que existia (13.2).
- **Na produção:** depende da **tokenização habilitada** em cada conta, pelo comercial do Asaas. Entra na lista da ASA7.
- **A troca das taxas da rede numa assinatura ativa:** `PUT /v3/subscriptions/{id}` com `updatePendingPayments: true`.

**6. A mensageria: nada muda na fórmula do split.**
- **Confirmado:** a mensageria não está no `netValue`. **S3 fica definitiva:** a mensageria fica fora do F, e a base do split continua o `netValue` (só a tarifa do meio).
- **A tabela de custo por cobrança** (17.4 e o "Custo na tela"):
  - **e-mail e SMS:** R$ 0,99 por cobrança, uma vez, **debitada à parte no extrato quando a cobrança é recebida** (não no `netValue`);
  - **WhatsApp e ligação:** por disparo, como já estava.
  - A frase da tela passa a ser: "cobrada uma vez por cobrança, à parte, quando ela é recebida".
- **Continua aberta:** a mensageria por parcela no cartão parcelado (pergunta 2). Até a resposta, o parcelado continua no cadastro sem avisos (19.19.3).

**Um ponto para conferir, achado na resposta do arredondamento (item 2):**
- **O Asaas:** nos parcelamentos, arredonda para baixo os centavos do split das primeiras parcelas e põe a diferença na última.
- **A conferência:** se a previsão do split por parcela do riSZon (4013, "parte fixa rateada") faz a mesma conta. Se não fizer, a diferença de centavos fica dentro da tolerância de R$ 0,10 (S5) e não gera divergência, mas a previsão deve espelhar o Asaas.
- **Proposta:** conferir no ensaio e, se precisar, ajustar a previsão na 4020a.

#### 19.37.4 Decisões para o dono

1. **O saldo mínimo da franqueadora:**
   - (a) a referência na tela, com o número decidido pelo dono (recomendado);
   - (b) um valor fixo agora (diga qual).
2. **Conferir o saldo antes do estorno total e o tratamento da recusa (1b e 1c):**
   - (a) sim (recomendado);
   - (b) só o tratamento da recusa.
3. **A marca do débito na Central e a verificação semanal (2):**
   - (a) como proposto, derrubando a prontidão (recomendado);
   - (b) só o aviso, sem mexer na prontidão.
4. **A régua do estorno pendente (3):**
   - (a) como proposta: 1 dia útil, a cada 7 dias, o aviso do 25º dia e a queda aos 30 (recomendado);
   - (b) outro ritmo (diga qual).
5. **Onde construir:**
   - (a) os itens 1 e 3 entram na **4020a**, porque mexem no estorno; o item 2 entra na **ASA7** (recomendado);
   - (b) uma entrega própria, antes da 4020a.

#### 19.37.5 Aprovação (Jeferson, 16/11/2026)

**Respostas: 1a, 2a, 3a, 4a, 5a.**
1. **O saldo mínimo da franqueadora:** a tela mostra a referência, e o dono decide o número na Central.
2. **O estorno total:** o saldo é conferido antes, e a recusa do Asaas é tratada.
3. **A marca do débito na Central:** sem ela, a unidade sai da prontidão para a produção.
4. **Os avisos do estorno pendente:** com 1 dia útil, a cada 7 dias, no 25º dia, e a queda aos 30.
5. **Onde construir:** os itens 1 e 3 na **4020a**; o item 2 na **ASA7**.

**Ajuste: a tela da unidade não mostra o saldo da franqueadora.**
- **Quando o estorno não pode ser pedido por falta de saldo da franqueadora,** a tela da unidade diz:
  > "O estorno pelo Asaas está temporariamente indisponível. O Financeiro da Franqueadora já foi avisado. Enquanto isso, você pode esperar o aviso de que o estorno voltou a ficar disponível, ou combinar com o Financeiro a devolução por Pix da conta da unidade."
- **O valor do saldo e a parte da franqueadora** aparecem só para o Financeiro da Franqueadora e o Admin Master (no aviso e na tela deles).
- **Quando o saldo volta ao mínimo,** quem pediu recebe o aviso "o estorno voltou a ficar disponível".

**O arredondamento por parcela: conferido no sandbox (16/11/2026).**
- **O teste:** a conta principal do sandbox, com o split do riSZon para a carteira de Londrina (17,4341% + R$ 0,02), em 3× de R$ 1.000,00 (333,33 + 333,33 + 333,34), no cartão e no boleto. Os dois parcelamentos foram apagados depois.

| Parcela | Cartão: líquido | Split do Asaas | Previsão do riSZon | Boleto: líquido | Split do Asaas | Previsão do riSZon |
|---|---|---|---|---|---|---|
| 1 (R$ 333,33) | 321,54 | 56,07 | 56,07 | 331,34 | 57,78 | 57,78 |
| 2 (R$ 333,33) | 321,54 | 56,07 | 56,07 | 331,34 | 57,78 | 57,78 |
| 3 (R$ 333,34) | 321,55 | 56,07 | 56,07 | 331,35 | 57,78 | 57,78 |

- **Diferença: R$ 0,00 em todas.** O Asaas calcula o split de cada parcela sobre o líquido dela, cortado no centavo, como o riSZon prevê.
- **Os centavos que vão para a última** são os do **valor das parcelas** (333,34), e não os do split. O riSZon já faz assim desde a 4013 (`PARCELADO_ASAAS_VALORES`). **Nada a ajustar.**
- **O limite da conferência:** ela usou o líquido informado pelo Asaas. A previsão do líquido pelo riSZon (a tarifa) já é conferida na tolerância de R$ 0,10 (S5).

**A tabela de fases foi corrigida:** o cartão recorrente da ASA4B não está mais bloqueado pela regra do cartão. Falta só a tokenização habilitada nas contas, com o comercial do Asaas.

### 19.38 A 4020a — o estorno parcial pelo Asaas: PLANO (17/11/2026; APROVADO com 1a–4a e os três cuidados; CONSTRUÍDA em 17/11/2026 — 19.38.6 e 19.38.7)

#### 19.38.1 A prova do cartão parcelado (17/11/2026, 12:09, conta principal do sandbox)

**O pedido:** estorno de **R$ 120,00** do parcelamento `64cff44d…` (3× de R$ 100,00, aprovado em 16/11, split de 17% + R$ 0,16 por parcela para a carteira de Londrina, ainda "aguardando crédito").

**O que o Asaas fez:**

| Parcela | Estorno | Split da rede (R$ 16,37) | Aviso |
|---|---|---|---|
| 1 | **R$ 100,00, `DONE` na hora**, sem autorização | **`CANCELLED`** (motivo `PAYMENT_REFUNDED`) | `PAYMENT_REFUNDED` |
| 2 | **R$ 20,00, `PENDING`** | continua `AWAITING_CREDIT` | nenhum até agora |
| 3 | nenhum | continua `AWAITING_CREDIT` | — |

**O que isso diz:**
1. **O Asaas reparte o pedido:** primeiro as parcelas inteiras, a partir da primeira; o resto como **parte** da parcela seguinte.
   - A resposta da equipe (19.37) dizia "só a parcela inteira". **O sandbox aceitou também a parte de uma parcela.**
   - Em vez de recusar a parte, o riSZon segue o que o Asaas faz e mostra antes como o pedido vai ser repartido. Na próxima lista, a pergunta vai à equipe: a parte da parcela é aceita na produção?
2. **No cartão, não há autorização do titular.** O painel da conta principal não pediu nada (o dono conferiu em 17/11). No Pix, a autorização apareceu (16/11).
   - O `PENDING` do cartão é o **processamento na operadora**. A parcela 2 ficou assim na leitura de hoje; a próxima leitura é em 18/11.
3. **A parcela estornada inteira, ainda sem crédito:** o split é **cancelado**, e a taxa da rede daquela parcela deixa de ser retida.
   - Pela regra travada (D13: a taxa continua devida no estorno), ela vira **"a cobrar"** e entra na cobrança mensal.
   - É o mesmo caminho da 4009 (split cancelado → "a cobrar").
4. **A parte da parcela:** pelo Pix (19.36.1), a parte estornada sai inteira da conta da unidade, e o split da rede não muda. No cartão, a confirmação vem quando a parte ficar `DONE`.

#### 19.38.2 O que a 4020a faz

**A. O estorno parcial, por quem e onde:**
- **Na ficha** (bloco "Cobrança pelo Asaas" da parcela paga), o botão **"Estornar parte"**: o valor, o motivo e a confirmação, que mostra:
  - quanto sai da conta da unidade;
  - que a taxa da rede continua devida.
- **No distrato:** a devolução passa a oferecer o **estorno pelo Asaas primeiro** (19.35), quando a cobrança paga foi pelo Asaas e cobre o valor. A **devolução por Pix da conta da unidade** continua como alternativa.
- **Quem pede:** os mesmos papéis do estorno total (Central, "quem pede estorno": franqueado ou Gerente), o Financeiro da Franqueadora e o Admin Master.

**B. O cartão parcelado:**
- O pedido vai pelo parcelamento, e a tela mostra antes como o Asaas reparte, por exemplo:
  > "a parcela 1 inteira (R$ 100,00) e R$ 20,00 da parcela 2"
- **Parcela inteira estornada:**
  - a cobrança dela vira "Estornada";
  - a baixa dela é desfeita, como no estorno total (18.7.3);
  - a taxa da rede vira "a cobrar".
- **Parte da parcela:**
  - a parcela continua paga;
  - a devolução fica registrada;
  - a taxa continua.

**C. O Pix:**
- O pedido fica **"Aguardando a autorização do titular"** no painel do Asaas.
- O riSZon nunca pede nem guarda o código.

**D. O que chega do Asaas:**
- **Os avisos:**
  - `PAYMENT_PARTIALLY_REFUNDED` com a lista `refunds`: valor, situação, comprovante e o identificador do Pix;
  - `PAYMENT_REFUNDED`, na parcela inteira.
- **O que o riSZon grava:**
  - a devolução como **paga por estorno**, sem desfazer o recebimento da parte;
  - no distrato, a devolução fica "Paga pelo Asaas", com o comprovante.
- **A leitura do dia** (a mesma da 4009), para o caso de o aviso não chegar.

**E. A régua do pedido pendente** (19.37, item 3, aprovado):
- **Pix, esperando a autorização:**
  - o aviso a quem pediu e ao Gerente com 1 dia útil;
  - o mesmo aviso a cada 7 dias;
  - no 25º dia: "cai em 5 dias";
  - **Caiu ou foi recusado:** o pedido fica "Caiu sem autorização" (ou "Recusado pelo titular"), a cobrança volta para "Paga", e no distrato a devolução volta para "pedir", com a devolução por Pix da unidade.
- **Cartão, em processamento:** o aviso ao Financeiro se passar de 5 dias úteis, porque não há o que o titular faça.
- **Na tela:** há quantos dias espera e em quantos dias cai.

**F. O saldo** (19.37, item 1, aprovado):
- **No parcial:** antes de pedir, o riSZon lê o **saldo da conta da unidade** (o parcial sai todo dela). Sem saldo, não pede, e a tela orienta a devolução por Pix da conta da unidade.
- **No total:**
  - antes de pedir, o riSZon lê o **saldo da franqueadora** e a parte dela na cobrança (o split volta);
  - sem saldo, não pede;
  - a tela da unidade diz só "temporariamente indisponível…" (o ajuste do dono, 19.37.5);
  - o Financeiro e o Admin veem o saldo e a parte;
  - quem pediu é avisado quando o saldo voltar ao mínimo.
- **A recusa que vier mesmo assim** (`PAYMENT_REFUND_DENIED`, ou recusa na resposta):
  - a cobrança volta para "Paga";
  - a tela mostra o motivo;
  - quem pediu, o Gerente e o Financeiro são avisados.

**G. O arredondamento por parcela** (19.37): o ensaio confere que a previsão do split do riSZon no parcelado faz a mesma conta do Asaas (os centavos na última). Se não fizer, a previsão é ajustada.

#### 19.38.3 A prova

**No ensaio, provado quebrando:**
- `parcial`: o parcial desfaz a baixa;
- `taxa`: a taxa some no parcial;
- `parcela`: a parcela inteira não vira "a cobrar";
- `saldo`: pede sem saldo;
- `regua`: a queda dos 30 dias não volta a cobrança.

**O ensaio também cobre:**
- o aviso de cada tipo, com o pagamento real do Pix de 16/11 e o do cartão de hoje como modelo;
- quem pede e quem não pede;
- a tela da unidade sem o saldo da franqueadora.

**No sandbox, pelo caminho do riSZon, na conta de Londrina:**
- **Cartão parcelado:** o pedido real e a leitura dos avisos. Não precisa de autorização.
- **Pix:** o pedido real, que fica "aguardando a autorização". A subconta de Londrina não tem painel acessível (19.36.1), e a conclusão já foi provada pela conta principal em 16/11.

#### 19.38.4 Decisões para o dono

1. **Onde se pede:**
   - (a) na ficha ("Estornar parte") e na devolução do distrato, com o estorno pelo Asaas primeiro (recomendado);
   - (b) só no distrato.
2. **O cartão parcelado:**
   - (a) seguir o Asaas: parcelas inteiras primeiro e a parte da seguinte, mostrado antes de confirmar (recomendado);
   - (b) só parcelas inteiras: o riSZon recusa pedir a parte de uma parcela.
3. **O cartão em processamento:**
   - (a) o aviso ao Financeiro depois de 5 dias úteis (recomendado);
   - (b) outro prazo (diga qual).
4. **Quem pede:**
   - (a) os mesmos do estorno total (os papéis da Central), o Financeiro e o Admin (recomendado);
   - (b) só o Financeiro e o Admin.

**Já aprovados (19.37.5), só entram aqui:**
- a conferência do saldo antes do estorno total;
- a recusa;
- a régua do pendente;
- a tela da unidade sem o saldo da franqueadora.

#### 19.38.5 Tamanho

- **A migração:** uma, a 4020a, com o valor do parcial, a lista dos estornos e a régua.
- **O servidor:** o pedido e a leitura.
- **A tela:** o botão na ficha, a confirmação com a repartição do parcelado e a devolução do distrato.
- **A prova:** o ensaio quebrado e o sandbox.

#### 19.38.6 Aprovação (17/11/2026)

O dono aprovou com **1a, 2a, 3a e 4a** e três cuidados:

1. **O cartão sem autorização do Asaas.**
   - Todo estorno de cartão (parcial ou total) tem a confirmação reforçada: o valor, o paciente, a repartição, o aviso "no cartão o estorno sai na hora e não pode ser desfeito" e o motivo.
   - Acima de um valor da Central (rede; em branco = todos), quem pede não confirma sozinho: o Gerente ou o franqueado confirma.
2. **A repartição é previsão.** Depois do estorno, o riSZon grava o que o Asaas fez, lido da API; se for diferente, avisa quem pediu e o Financeiro.
3. **A parcela estornada inteira, fora do distrato:** a baixa é desfeita e ela fica encerrada como "Estornada", sem voltar a ser cobrada sozinha. Só o Gerente reabre, com motivo. No distrato, é cancelada com as outras. A taxa da rede continua devida ("a cobrar").

Decidido também: o parcial na ficha e no distrato, sempre com motivo; o cartão em processamento avisa o Financeiro depois de 5 dias úteis; quem pede = os papéis do estorno total, o Financeiro da Franqueadora e o Admin Master. As duas perguntas novas ao Asaas estão na 19.39.

#### 19.38.7 Construção (17/11/2026; core 0.481.0, Asaas 0.20.0, migração 4020a)

**O banco (4020a):**
- `gateway_split_settings.card_refund_confirm_above_cents` (em branco = todo estorno de cartão) e `card_refund_limit_save`/`card_refund_limit_read` (Admin Master e Financeiro da Franqueadora).
- `refund_requests`: o pedido, com o valor, o motivo, a previsão (`expected_split`), o que o Asaas fez (`actual_split`, `split_differs`) e a situação (`confirmar`, `enviar`, `enviado`, `cancelado`, `falhou`, `sem_saldo`).
- `refund_request_preview`, `refund_request_create`, `refund_request_confirm` (quem pediu não confirma: SELF_CONFIRM), `refund_request_cancel`.
- `charge_refunds` ganha o valor, o pedido, o comprovante e a situação "caiu".
- O aviso `PAYMENT_PARTIALLY_REFUNDED` (`_charge_refund_partial_event`): a parcela continua paga, a taxa continua.
- A parcela "Estornada": `payment_installments.refund_closed_at` (gatilho na baixa desfeita pelo estorno), `installment_refund_reopen` (Gerente ou Admin, com motivo).
- A régua: Pix no 1º dia útil, a cada 7 dias, no 25º dia e a queda aos 30 (`_refund_fell`); cartão há mais de 5 dias úteis, aviso ao Financeiro.
- O distrato: `distrato_refund_request` com a forma `estorno_asaas` e a cobrança; `distrato_refund_decide` cria o pedido já confirmado pelo Financeiro.
- A 4021 foi regerada para conter o ramo do aviso parcial: a 4020a e a 4021 podem ser rodadas em qualquer ordem.

**O servidor:** `src/lib/asaas/estorno-parcial.ts` lê o saldo, chama o Asaas (`refundPaymentValue`, `refundInstallmentValue`), lê cada parcela e grava a repartição real; a rotina do dia (`gateway-split-diario`) roda a régua.

**A tela:**
- "Estornar parte" na cobrança paga e no cartão parcelado;
- "Pedidos de estorno" e "Parcelas estornadas" no topo da aba Financeiro da ficha;
- o limite na Central;
- a forma e a cobrança na devolução do distrato.

**As provas:**
- Ensaio `scripts/asaas-ensaio-4020a-estorno-parcial.mjs`: 38/38, provado quebrando (parcial 36/37, taxa 36/37, parcela 35/37, confirma 33/37, régua 33/38).
- Os vizinhos passaram: distrato 64/64, 4021 106/106, conferência 28/28, mensalidades 54/54.
- Testes de unidade, a suíte inteira (4820), tsc e eslint limpos.
- **Sandbox (17/11/2026, o parcelado de Londrina 3× R$ 100,00 aprovado em 16/11):**
  - o pedido de R$ 120,00 pelo Admin, confirmado pelo Gerente, foi ao Asaas;
  - o Asaas **recusou**: "Esta transação só pode ser estornada parcialmente no próximo dia".
  - O pedido ficou "Não saiu" com o motivo, e nada foi estornado. A recusa foi tratada como deve.
  - A mensagem agora explica em palavras de quem pede: "peça de novo amanhã".
  - **A prova é repetida em 18/11** (`asaas-4020a-estorno-parcial.integracao.test.ts`).

**Na produção (17/11/2026):** o dono rodou a 4020a no SQL Editor depois da 4018c, e a conferência bateu: `tabela_nova 1 · funcoes_novas 9 · limite_em_branco true · aviso_ligado true`. Desfazer: `docs/asaas/desfazer-4020a.sql`. O código só sobe com a publicação do `main`, depois da 4021a.

**Fato novo do Asaas (sandbox):** no cartão, o estorno **parcial** não é aceito no mesmo dia da aprovação da transação. (O total no mesmo dia não foi provado.) Não contradiz a especificação; entra no manual (13g.19).

### 19.39 Segunda resposta do Asaas (João Lima, suporte N1, 17/11/2026) — só o que é novo

A resposta confirma o que já estava registrado sobre a mensageria (17.4), o WhatsApp (17.4), o sandbox e os avisos desligados (17.4). **Nada é construído agora.**

**O que é novo:**
1. **A mensageria com os avisos desligados.**
   - **A regra:** se todos os avisos de e-mail e SMS do pagador (ou da cobrança) estiverem desligados, a tarifa de mensageria (R$ 0,99) **não é cobrada**.
   - **Na tabela de custo** (17.4, "Custo na tela"), não pagam mensageria:
     - o cartão parcelado emitido no cadastro sem avisos (19.19.3);
     - o boleto da forma 2 no cadastro do carnê, que tem o "cobrança criada" sempre desligado, quando os outros avisos do pagador também estão desligados;
     - o boleto de depósito do caixa (1C), que nasce no cadastro sem avisos.
2. **O comprovante do Asaas** (`transactionReceiptUrl`) vem na cobrança paga **mesmo com os avisos desligados**.
   - **Onde já está:** desde a 4007, ele é gravado (`charges.receipt_url`), e a ficha mostra "Ver comprovante" e "Enviar comprovante pelo WhatsApp" na parcela paga pelo Asaas (17.4, ajuste 4). Isso vale para o pagador sem avisos e para o cartão parcelado (parcela por parcela).
   - **Onde caberia, como melhoria (sem construir agora):**
     - (a) nas telas das **mensalidades do PPR+ e da Ortodontia** (4018), que ainda não mostram o link;
     - (b) na **página da lista da forma 2** (`/boletos/…`), em cada boleto pago;
     - (c) no **demonstrativo da cobrança mensal** (4021), depois de paga;
     - (d) no **boleto de depósito do caixa** (1C), quando ele existir.
   - **Em todos:** "Ver comprovante do Asaas", ao lado do comprovante próprio do riSZon.
3. **WhatsApp no sandbox:** o sandbox **não dispara WhatsApp**. A prova do envio por WhatsApp entra na **lista da homologação (ASA7)**: não pode ser provada antes.
4. **Correios** (só registro, fora do projeto):
   - **como:** o boleto impresso pela API, com `postalService: true`;
   - **preço:** R$ 2,91 por carta;
   - **exige:** o endereço completo e o vencimento a mais de 15 dias.

**O que continua aberto:**
- **A mensageria no cartão parcelado:** uma vez pelo parcelamento, ou em cada parcela? Esta resposta não resolve, e a pergunta continua na lista ao Asaas. Até a resposta, o parcelado segue no cadastro sem avisos (19.19.3).
- **As demais perguntas** técnicas e comerciais de 16/11 seguem sem resposta (19.37.2).
- **A lista ao Asaas ganha:**
  - na produção, o estorno de cartão pela API exige o token de ações críticas? (19.38, cuidado 1);
  - a repartição do estorno do parcelado entre as parcelas, que contradiz a resposta de 16/11 (19.38.1).

### 19.40 A 4018c — a linha de taxa que nasce retida, e o levantamento da causa (17/11/2026; APROVADA pelo dono em 17/11/2026)

**O achado:** o ensaio da 4010 (Repasses da franquia), rodado de novo depois de juntar o `main`.
- As 16 linhas de taxa das mensalidades pagas pelo Asaas com split em Londrina (provas de 15 e 16/11, R$ 90,80) estavam retidas, mas sem o lançamento no razão.
- Na produção nada foi afetado, porque nenhuma unidade tem conta Asaas.

**A causa (a terceira vez, depois do aviso de split a mais e da marca dos R$ 90,76):**
- O aviso do split do Asaas pode chegar **antes** da baixa que cria as linhas de taxa.
- A conferência do split roda no aviso e, na parcela, de novo quando o recebimento é ligado à cobrança.
- **Na mensalidade, depois que as linhas nascem, nada a roda.**

**O levantamento: tudo o que depende de a linha existir no momento do aviso**

| O que depende | Antes da 4018c (aviso antes da baixa) | Agora |
|---|---|---|
| O razão: a despesa da taxa retida na unidade e a receita na franqueadora | não lançava | **corrigido** (4018c: gatilho + as 16 linhas do treino) |
| A passagem de "a reter" para "retida" | a linha nascia retida pelo valor cheio, mesmo quando o Asaas repassou menos | **corrigido**: a retenção fica no que o Asaas repassou |
| A conta a pagar de taxa | a diferença do repasse menor não ia para a conta a pagar | **corrigido**: vai "a cobrar" |
| A marca e o aviso de "split a mais" | com a linha ausente, a 4018a esperava; depois, nunca recalculava | **corrigido**: recalcula com as linhas, sem o aviso falso no meio da baixa |
| O Painel de repasses (4010) | **não via as mensalidades em ordem nenhuma**: nem o recebido, nem o devido, nem o liquidado, nem o "a receber" | **corrigido** (4018c): as mensalidades entram pelo Asaas, e as pagas por fora entram na categoria "Mensalidade (fora do Asaas)" |
| A Conferência das taxas (4021a) | olhava as linhas, não o razão: não acharia o defeito | **corrigido**: a divergência nova "Sem lançamento no razão" (20.17.11) |
| A cobrança mensal (4021) | usa as linhas: a retida não é cobrada de novo | **certo** |
| O estorno (4020a) | depende das linhas, que existem antes de qualquer estorno (só se estorna o que foi pago) | **certo** |
| O resumo das taxas (Taxas da rede) | lê as linhas de qualquer origem | **certo** |
| Os totais da nota fiscal (ASA8) | não existe ainda | **a fazer na ASA8**: usará as linhas e o razão; a divergência nova protege |

**A correção (migração 4018c):**
- Um gatilho **adiado**: no fim da transação, com todas as linhas da baixa presentes, a conferência do split roda para a cobrança.
- Rodar a cada linha inserida conferiria um pedaço das linhas. A primeira congelaria, e o "split a mais" seria falso, como na 4018a. **O ensaio prova que isso não acontece.**
- As linhas retidas que já existem sem lançamento passam pela conferência.
  - **Na produção, a conferência deve dar `gatilho_novo 1 · linhas_sem_razao 0`.**
- As duas leituras do Painel de repasses passam a ver as mensalidades.
- **Desfazer:** `docs/asaas/desfazer-4018c.sql`. Tira o gatilho e volta as leituras do painel; os lançamentos no razão ficam, porque corrigem o razão.
- **Na produção (17/11/2026):** o dono rodou a 4018c no SQL Editor, e a conferência bateu: `gatilho_novo 1 · linhas_sem_razao 0`. Foi a primeira da sequência depois da 0427 da Jornada. O código (o rótulo "Mensalidade (fora do Asaas)") só sobe com a publicação do `main`.

**As provas:**
- **O ensaio novo** (`scripts/asaas-ensaio-4018c-taxa-retida-no-razao.mjs`): 24/24. Ele prova **as duas ordens com o mesmo resultado** (a baixa antes do aviso e o aviso antes da baixa), o repasse menor, o repasse maior e nenhum aviso falso.
  - Quebrado (sem o gatilho), ele reprova 8.
- **O ensaio da 4010:** 59/59, conferindo o painel de hoje (com a 4018c). As quebras antigas (rateio e resumo) continuam reprovando.

### 19.41 Terceira resposta da equipe de integrações às perguntas de 16/11 (registrada em 04/12/2026) — só registro; nada construído

Trazida pelo dono em 04/12/2026. Até esta data ela não estava registrada em lugar nenhum (conferido na especificação, nas branches e nas pastas de trabalho). **Nada é construído antes da análise de 19.41.4 e do "pode" do dono.**

#### 19.41.1 O que o Asaas respondeu

1. **Estorno.**
   - No estorno **com `value`**, o valor sai **só da conta que emitiu**, e o split não é mexido. A falta de saldo de quem recebeu o split não trava.
   - Com `value` (mesmo o valor cheio) e **sem `splitRefunds`**, o estorno é tratado como **parcial** e sai só da conta que emitiu. Sem saldo nessa conta, a API devolve: "Para cancelar esta venda, é necessário ter saldo disponível em conta para realizar o estorno."
   - Para reverter parte do split, usa-se `splitRefunds`.
   - No **chargeback perdido**, o valor é debitado da conta que emitiu, que pode ficar negativa.
2. **Parcelado:** o estorno é abatido **da 1ª parcela em diante**.
3. **Prazo do estorno no cartão:** até **365 dias** da confirmação, à vista ou parcelado.
4. **Mensageria no parcelado:** cada parcela é uma cobrança, então a mensageria é cobrada **em cada parcela**, quando ela é recebida.
5. **Antecipação:** o split é calculado sobre o valor líquido, depois das taxas e da antecipação, e é **liquidado quando a antecipação é processada**.
6. **Contestação no parcelado:** vem pelo **parcelamento inteiro**. Perdida, a cobrança é estornada e o split das parcelas é cancelado.
7. **Nova tentativa no link:** a cobrança continua em aberto e o pagador pode tentar de novo. Limite: **até 2 tentativas por hora com o mesmo cartão** e **até 3 cartões diferentes a cada 2 horas** por pagador.
8. **Boleto apagado (`DELETE`) e pago mesmo assim:** o QR Code Pix passa a ser recusado. Pelo código de barras, não há regra fixa: às vezes o valor cai na conta e é preciso estornar; às vezes o pagamento não se conclui e o valor volta ao pagador. O atendente disse que vai confirmar.

#### 19.41.2 As perguntas de 16/11 (19.37.2) depois desta resposta

| # | Pergunta | Antes | Agora |
|---|---|---|---|
| 2 | Mensageria no parcelamento no cartão | ⏳ Aberta | ✅ **Respondida**: em cada parcela, quando recebida (item 4) |
| 3 | Split na antecipação do cartão parcelado | ⏳ Aberta | ✅ **Respondida**: sobre o líquido depois da antecipação, liquidado quando ela é processada (item 5) |
| 4 | Contestação no parcelamento | ⏳ Aberta | ✅ **Respondida**: pelo parcelamento inteiro (item 6) |
| 5 | Split na contestação | ✅ Respondida em 16/11 | ⚠️ **Contradição** (19.41.3) |
| 6 | Estorno de parcelamento com parcelas creditadas | 🟡 Em parte | ✅ **Respondida**: com `value`, sai só da conta que emitiu; prazo de 365 dias; abatido da 1ª parcela em diante (itens 1 a 3) |
| 7 | Novas tentativas no link | ⏳ Aberta | ✅ **Respondida**: 2 por hora com o mesmo cartão, 3 cartões a cada 2 horas (item 7) |
| 8 | Tarifa do parcelado: dia da criação ou da aprovação | ⏳ Aberta | ⏳ **Com o comercial** (o dono envia) |
| 9 | Boleto removido e pago mesmo assim | ⏳ Aberta | 🟡 **Em parte**: o Pix é recusado; o código de barras não tem regra fixa; o atendente vai confirmar (item 8) |
| 11 | A unidade como pagadora do próprio boleto | ⏳ Aberta | ⏳ **Com o comercial** (o dono envia; trava a 1C) |
| 12 | Limite diário de criação de cobranças | ⏳ Aberta | ⏳ **Com o comercial** (o dono envia) |

Também da 19.39: **a repartição do estorno do parcelado entre as parcelas** está respondida (da 1ª parcela em diante). **O token de ações críticas no estorno de cartão pela API, na produção,** continua aberto.

#### 19.41.3 O que não fecha

1. **A contestação perdida.** Três versões:
   - 16/11 (19.37.1, item 7): a cobrança é estornada por inteiro, e **o split é estornado de todas as contas**;
   - agora, item 1: **o valor é debitado da conta que emitiu**, que pode ficar negativa;
   - agora, item 6 (parcelado): **o split das parcelas é cancelado**.
   Pergunta à equipe de integrações (8, em `docs/asaas/perguntas-debito-asaas.txt`). Até a resposta, o riSZon trata os dois cenários (19.41.4, item 2).
2. **O estorno com `value` no cartão de débito.** A resposta de 01/12 (23.4) diz que no débito o split é revertido. Não se sabe se o estorno com `value` e sem `splitRefunds` também vale para o débito (o estorno no débito vai pelo link do pagador). Pergunta 9.
3. **O estorno total de hoje e o saldo de quem recebeu o split.** Em 16/11 (19.37.1, item 4), "no estorno total com split, o valor do split é descontado de quem recebeu; sem saldo, o estorno é recusado". A resposta nova explica a diferença: sem `value`, é o estorno total, que reverte o split; com `value`, é parcial e não mexe no split. Não é contradição, mas é o que sustenta a proposta 1 abaixo e precisa da prova no sandbox.

#### 19.41.4 O que o dono pediu (04/12/2026): A ANALISAR antes de construir

O dono pediu a análise de cada ponto e o que muda, antes de qualquer construção. **Analisados em 04/12/2026: ver 19.41.6 e 19.41.7.**

1. **Estorno sempre com `value` e sem `splitRefunds`** (total ou parcial, Pix ou cartão).
   - A parte da franqueadora fica com ela: cumpre a regra travada (a taxa continua devida no estorno) direto no Asaas, sem a linha "a cobrar" que hoje recupera a taxa.
   - O saldo que importa passa a ser só o da unidade: conferir antes de pedir e traduzir a mensagem de falta de saldo da API.
   - A analisar: o que muda na **4009** (estorno total), na **4020** (distrato) e na **4020a** (estorno parcial); o que é simplificado e o que deixa de ser preciso (por exemplo, a conferência do saldo da franqueadora antes do estorno total).
   - O **Painel de repasses** e a **Conferência das taxas** passam a mostrar a taxa como "retida" depois do estorno, e não como "a cobrar", com a conta mostrada ao dono.
   - **Exceção a confirmar:** o débito (19.41.3, item 2).
   - **Prova no sandbox:** estorno com `value` cheio, sem `splitRefunds`, numa cobrança Pix e numa de cartão, com o split já liquidado; a franqueadora mantém a parte dela.
2. **Contestação:** tratar no riSZon os dois cenários (o split revertido das carteiras, ou o valor inteiro debitado da conta que emitiu).
3. **Mensageria no parcelado:** conferir que a regra aprovada (19.19: o parcelado sempre no cadastro sem avisos, o link uma vez só por quem fechou a venda, o comprovante do riSZon e o `transactionReceiptUrl`) já está assim, ou dizer o que falta; atualizar a tabela de custo.
4. **365 dias:** o riSZon recusa, com a explicação, o pedido de estorno de cartão depois de 365 dias da confirmação; no distrato, o pagamento no cartão fora do prazo é devolvido pelo Pix da conta da unidade.
5. **Antecipação:** conferir que o "a reter" passa a "retida" pelo aviso, e não pela data prevista, e que a diferença de taxa vira "a cobrar da unidade", como aprovado.
6. **Nova tentativa no link:** quando o cartão é recusado várias vezes, o aviso a quem fechou a venda explica o limite (2 tentativas por hora com o mesmo cartão, 3 cartões a cada 2 horas).
7. **Boleto apagado e pago mesmo assim:** o alerta ao Gerente e ao Financeiro já existe (4015). Completar com o caminho: quando o valor cai na conta, a tela oferece dar baixa numa parcela em aberto do mesmo paciente ou devolver (o estorno de boleto é pelo link ao pagador, com celular válido).

#### 19.41.5 Ainda com o Asaas

- **Comercial (o dono envia):** a tarifa do parcelado no dia da criação ou da aprovação; a unidade como pagadora do boleto de depósito (F2, trava a 1C); a tarifa da recusa do cartão; o limite diário.
- **Equipe de integrações:** o boleto depois do `DELETE` (o atendente vai confirmar), a contradição da contestação e o estorno com `value` no débito (perguntas 8 a 10 da lista do débito).

#### 19.41.6 A análise (04/12/2026): o que muda em cada pedido — PROPOSTA, nada construído

Conferido no código, nas migrações e nas funções do banco de treino em 04/12/2026.

##### 1. Estorno sempre com `value` e sem `splitRefunds`

**Como é hoje:**

| Caminho | Chamada ao Asaas | O que acontece com o split |
|---|---|---|
| Estorno total (4009), Pix ou cartão à vista | `POST /v3/payments/{id}/refund` **sem `value`** | O Asaas tira a parte do split de quem recebeu. No riSZon, o aviso `PAYMENT_REFUNDED` chama `_gateway_split_refunded`: a taxa deixa de ser "retida" (lança a contrapartida no razão e zera `retained_cents`) e **vira "a cobrar" da unidade** (`refresh_network_fee_payable`, com `kept_after_refund`). |
| Estorno total do cartão parcelado (4014) | `POST /v3/installments/{id}/refund` **sem `value`** | Igual, parcela por parcela. |
| Estorno parcial (4020a), cobrança ou parcelado | `POST /v3/payments/{id}/refund` ou `/installments/{id}/refund` **com `value`, sem `splitRefunds`** | Já é o caminho pedido: sai só da conta da unidade, e a taxa continua "retida". A parcela continua paga. |
| Distrato (4020) pelo Asaas | O estorno parcial (4020a) | Igual ao parcial. |
| Estorno no débito (4030) | `bankSlip/refund` e, recusado, `refund` **sem `value`** | O split é revertido (resposta de 01/12). |
| Boleto (4009) | `bankSlip/refund` (link ao pagador) | O split é revertido. |

Antes do estorno total, o riSZon lê o **saldo da franqueadora** e a parte dela na cobrança; sem saldo, não pede, e a unidade vê "temporariamente indisponível" (19.37, F).

**A conta, numa cobrança Pix de R$ 1.000,00** (tarifa R$ 1,99; líquido R$ 998,01; as quatro taxas de 17% sobre o líquido, cada uma arredondada para baixo: 59,88 + 19,96 + 29,94 + 59,88 = **R$ 169,66**; a unidade recebe **R$ 828,35**):

| | Hoje (sem `value`) | Proposto (`value` = 1.000,00, sem `splitRefunds`) |
|---|---|---|
| Sai da conta da unidade no Asaas | R$ 830,34 | **R$ 1.000,00** |
| Sai da conta da franqueadora | R$ 169,66 | **nada** |
| Taxa da rede no riSZon depois do estorno | **"a cobrar"** R$ 169,66 (conta a pagar da unidade, ou a cobrança mensal) | **"retida"** R$ 169,66; nada a cobrar |
| Resultado final da unidade | −R$ 171,65 (depois de pagar a conta a pagar) | −R$ 171,65 (na hora) |
| Resultado final da franqueadora | +R$ 169,66 (depois de receber) | +R$ 169,66 (na hora) |
| Saldo que precisa existir | unidade R$ 830,34 **e** franqueadora R$ 169,66 | **só a unidade, R$ 1.000,00** |

O dinheiro final é o mesmo. Muda **quando** e **quem adianta**: a franqueadora deixa de devolver e cobrar depois; a unidade precisa ter o valor cheio no saldo.

**No Painel de repasses e na Conferência das taxas** (a mesma cobrança, depois do estorno):

| Coluna | Hoje | Proposto |
|---|---|---|
| Taxa devida | 169,66 | 169,66 |
| Paga no split | 0,00 (estornada) | **169,66** |
| A cobrar / foi para a conta a pagar | 169,66 | **0,00** |
| Conferência: devido × liquidado | 169,66 × 0,00 (diferença coberta pela conta a pagar) | **169,66 × 169,66** |

**O que muda no riSZon:**
- **4009 (estorno total):**
  - o pedido passa a mandar `value` com o valor pago, sem `splitRefunds`;
  - **deixa de ser preciso:** ler o saldo da franqueadora antes do estorno, o "temporariamente indisponível" na tela da unidade, o aviso a quem pediu quando o saldo da franqueadora volta ao mínimo, e a marca de "saldo a conferir" na conta da franqueadora depois do estorno;
  - **passa a ser preciso:** ler o **saldo da unidade** antes de pedir (o que a 4020a já faz no parcial) e traduzir a recusa do Asaas ("Para cancelar esta venda, é necessário ter saldo disponível em conta para realizar o estorno.") em "A conta Asaas da unidade não tem saldo para devolver R$ X agora. Devolva pelo Pix da conta da unidade ou espere o saldo.";
  - o aviso do estorno deixa de chamar `_gateway_split_refunded` quando o split não foi mexido: a taxa fica "retida", sem conta a pagar.
- **4014 (parcelado):** o estorno total passa a `/installments/{id}/refund` com `value` cheio. O Asaas abate da 1ª parcela em diante.
- **4020a (os pedidos de estorno, `src/lib/asaas/estorno-parcial.ts`) e 4020 (distrato):**
  - o **parcial** já está no formato pedido e já lê o saldo da unidade antes de pedir: nada muda;
  - o **total pelo pedido** (sem valor) hoje lê o **saldo da franqueadora** (`decidirSaldo`, a parte da rede) e chama a rota sem `value`. Passa a mandar `value` cheio e a ler só o saldo da unidade, como o parcial. A situação "Parado: temporariamente indisponível" (`sem_saldo` pela franqueadora) deixa de existir; a falta de saldo passa a ser só a da unidade.
- **O ponto crítico — o aviso que volta.** O Asaas diz que o estorno com `value` cheio é "tratado como parcial". Se o aviso for `PAYMENT_PARTIALLY_REFUNDED`, o riSZon hoje mantém a parcela **paga** (é a regra do parcial). Para o estorno total com `value`, a baixa tem de ser desfeita (a parcela volta a ficar em aberto, ou é cancelada, como hoje). **Só a prova no sandbox mostra qual aviso chega e com que status a cobrança fica** (`REFUNDED` ou não). O desenho do aviso depende disso.
- **A dispensa da taxa pelo Financeiro.** Hoje, depois do estorno, o Financeiro pode dispensar a taxa "a cobrar": basta não cobrar. Com a taxa retida, **a franqueadora já está com o dinheiro**: dispensar passa a significar **devolver** à unidade. Proposta: a dispensa vira um crédito da unidade na cobrança mensal (o mesmo mecanismo do excesso do débito, 4026: contas 6.4.01 e 6.4.02).
- **Exceções:**
  - **Boleto:** o estorno é pelo link ao pagador, que não aceita `value`; continua revertendo o split. Fica como hoje (a taxa vai "a cobrar").
  - **Débito:** a confirmar (pergunta 9). Até a resposta, como hoje.
- **O token de ações críticas** (19.39) continua aberto: vale igual com ou sem `value`.

**Prova no sandbox, antes de construir:**
1. Pix de valor baixo, split liquidado, estorno com `value` cheio e sem `splitRefunds`: conferir o saldo das duas contas antes e depois, o aviso que chega (`PAYMENT_REFUNDED` ou `PAYMENT_PARTIALLY_REFUNDED`), o status final da cobrança e o status do split na cobrança.
2. O mesmo num cartão à vista **já creditado** e num **ainda não creditado** (o cartão só cai cerca de 32 dias depois: não se sabe de onde o Asaas tira o valor antes do crédito).
3. O mesmo no parcelado, com uma parcela creditada e outras não.
4. A conta da unidade sem saldo: conferir a mensagem de recusa.

##### 2. A contestação perdida, nos dois cenários

**Como é hoje:** a contestação marca a cobrança "em contestação" e avisa. Perdida, o Asaas estorna a cobrança, e o riSZon trata como o estorno total: desfaz a baixa e **supõe que o split voltou** (`_gateway_split_refunded`: a taxa vira "a cobrar" da unidade).

**Os dois cenários:**

| | A: o split volta das carteiras (resposta de 16/11) | B: tudo sai da conta da unidade (resposta nova, item 1) |
|---|---|---|
| Quem perde a parte do split | A franqueadora devolve; a unidade paga depois, como "a cobrar" | A unidade, na hora; a franqueadora fica com a parte |
| O riSZon hoje | **Certo** | **Errado:** cria "a cobrar" de uma taxa que a franqueadora não devolveu. A unidade pagaria a taxa duas vezes |

**Proposta: decidir pelo que o Asaas fez, e não por suposição.** Quando chega o estorno de uma cobrança com split (por contestação ou não), o riSZon lê a cobrança no Asaas e olha a situação de cada split:
- split **estornado/cancelado** → cenário A, como hoje (a taxa vai "a cobrar");
- split **mantido** → cenário B, como no estorno com `value` (a taxa fica "retida");
- sem resposta do Asaas → a cobrança fica marcada "split a conferir", e o Financeiro é avisado; nada é lançado até conferir.

O mesmo mecanismo serve ao item 1: o riSZon deixa de depender de qual chamada fez e passa a seguir o que o Asaas registrou. Falta confirmar, no sandbox, **qual campo da cobrança traz a situação do split** depois do estorno, e a resposta da pergunta 8.

**No parcelado ("o split das parcelas é cancelado"):** se valer só para as parcelas ainda não liquidadas, a taxa delas nunca foi "retida": nada a cobrar. As já liquidadas seguem a regra acima. Pergunta 8.

**A conta da unidade pode ficar negativa** (resposta nova, item 1). O riSZon já avisa o saldo negativo da conta que recebe o split (18.7.4); a proposta estende o aviso à **conta da unidade**, lida na rotina de saldos.


##### 3. Mensageria no parcelado

**Como é hoje:** a regra aprovada **já está construída**, até mais segura que a especificação:
- cada parcelamento usa um **cadastro próprio no Asaas, sem avisos e sem e-mail nem celular** (referência `riszon-parcelado:<parcelamento>`, `src/lib/asaas/parcelamento.ts` e `api.ts`). A especificação falava em usar o cadastro do carnê, mas desde a 4015 o do carnê recebe a régua; o cadastro à parte evita isso;
- não há caminho em que o parcelado saia com avisos ligados;
- o link vai uma vez, por "Cobranças da venda", e o comprovante na ficha é o `transactionReceiptUrl` do Asaas ("Ver comprovante" e envio pelo WhatsApp).

**O que falta (pequeno, sem migração de dinheiro):**
1. **A tela de custo da régua** (Central › Cobrança e comunicação) **conta cada parcela paga do parcelado como se pagasse mensageria** (`paid_30d` conta todas as cobranças pagas). Passa a tirar da conta as cobranças de cadastros sem avisos (o parcelado e o cadastro sem avisos em geral).
2. **O texto da tela** passa a dizer: "A mensageria é cobrada uma vez por cobrança, à parte, quando ela é recebida. No cartão parcelado ela seria cobrada em cada parcela: por isso o parcelado vai sem avisos." Sai "descontada na compensação", que contradiz a 19.37 (a mensageria não entra no líquido).
3. **O Painel de repasses** ainda chama de "provável mensageria" a falta pequena no split (4018c), partindo da ideia de que a mensageria sai do líquido. Pela 19.37 ela não sai. Proposta: a falta pequena passa a se chamar "diferença de arredondamento ou de antecipação". O dinheiro não muda (ela já vai para a conta a pagar acima da tolerância).
4. **Na especificação**, a 19.19.3 e a 19.37 ainda dão a pergunta como aberta e guardam a alternativa "se sair uma vez, volta ao cadastro normal". A alternativa cai.

##### 4. Prazo de 365 dias no estorno de cartão

**Como é hoje:** **não há trava de prazo** em nenhum pedido de estorno (estorno total, parcial, parcelado, distrato, devolução do parcelado). A cobrança guarda `paid_on`, que vem da data de pagamento do cliente e só cai na data de confirmação do Asaas (`confirmedDate`) em último caso; a data de confirmação **não é guardada à parte**.

**Proposta:**
1. **Guardar a data da confirmação** (`charges.confirmed_on`, gravada pelo aviso `PAYMENT_CONFIRMED`; para as antigas, preenchida com `paid_on`). No cartão, as duas costumam ser o mesmo dia, mas o prazo do Asaas conta da confirmação.
2. **Recusar** o pedido de estorno de cartão (à vista, parcelado, débito) quando passar de 365 dias da confirmação, nas checagens do banco (`charge_refund_check`, `refund_request_create`, `card_block_refund_check`), com a explicação: "O Asaas só estorna cartão até 365 dias depois da confirmação (confirmado em dd/mm/aaaa). Devolva pelo Pix da conta da unidade."
3. **Avisar antes:** a partir de 335 dias, a ficha mostra "estorno pelo Asaas até dd/mm/aaaa".
4. **No distrato,** a cobrança de cartão fora do prazo não aparece na lista do estorno pelo Asaas, e o banco recusa, como já faz com o débito (`DEBITO_USE_O_PIX`): a devolução vai pelo Pix da conta da unidade.

##### 5. Antecipação

**Como é hoje (já atende ao pedido):**
- A taxa da cobrança com split já nasce "retida" na baixa; o "a reter" (split ainda não liquidado) passa a "retida liquidada" **pelo aviso `PAYMENT_SPLIT_DONE`** do Asaas, que grava o valor e a data da liquidação. **Não é pela data prevista.** Na parcela antecipada, o aviso chega quando a antecipação é processada, e o riSZon segue o aviso.
- **A diferença de taxa já vira "a cobrar da unidade":** se o split liquidado for menor que o devido além da tolerância de R$ 0,10, a parte retida é reduzida e a diferença vai para a conta a pagar da unidade (4018a e 4018c), em qualquer ordem dos avisos.
- A 4024 transformou a antecipação automática ligada num alerta da Central (com exemplo da diferença); não mexe em dinheiro.

**O que falta (pequeno):**
1. O aviso `PAYMENT_ANTICIPATED` é assinado, mas não tem efeito. Proposta: marcar a cobrança como antecipada, para o Painel de repasses chamar a falta de "antecipação" (hoje pode aparecer como "provável mensageria", item 3).
2. O alerta da Central acrescenta: "Na parcela antecipada, o split é liquidado na data da antecipação, sobre o valor que sobra depois dela."
3. Atualizar a 19.19.6 da especificação, que ainda dá a pergunta como aberta.


##### 6. Cartão recusado no link: o aviso com o limite

**Como é hoje:** o riSZon **não recebe** a recusa do cartão. Os avisos `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED` e `PAYMENT_REPROVED_BY_RISK_ANALYSIS` não estão na lista que o riSZon assina no Asaas (`src/lib/asaas/api.ts`), e `_gateway_apply_event` não tem caso para eles (cairiam em "sem efeito"). Ninguém é avisado, e as recusas não são contadas. As telas da venda direta e do parcelado não falam de recusa. A especificação (seção 5) diz que, no cartão recusado, o Gerente é avisado: **não foi construído.**

**Proposta:**
1. Assinar os dois avisos (a rotina de 10 minutos atualiza o webhook de cada conta sozinha, subindo a versão da lista).
2. No aviso de recusa, a cobrança continua aberta; o riSZon **conta a recusa** (pelos avisos já gravados em `gateway_webhook_events`, sem tabela nova).
3. **Na 2ª recusa da mesma cobrança**, avisar quem fechou a venda (`_sale_closer`: o consultor, ou a recepção na venda direta) e o Gerente, uma vez por cobrança a cada 2 horas:
   > "O cartão do paciente foi recusado de novo na fatura de [cobrança]. O Asaas aceita até 2 tentativas por hora com o mesmo cartão e até 3 cartões diferentes a cada 2 horas. Se o limite acabar, o paciente espera ou paga por Pix ou boleto, se a unidade trocar o meio."
4. Na tela da venda direta (caixa) e do parcelado, a faixa da cobrança mostra "Cartão recusado N vezes" com o mesmo texto do limite.
5. **Pequeno.** Sem migração grande: a lista de avisos, um caso na função dos avisos e as duas telas.

##### 7. Boleto apagado e pago mesmo assim

**Como é hoje (boa parte já existe):**
- Pago depois de apagado, o valor vai para "pagamento em duplicidade" (`gateway_payment_surpluses`), **sem baixa**, e o Gerente e o Financeiro são avisados (4005 e o gatilho da 4015). Saem **dois avisos** para o mesmo fato, e o da 4015 diz "boleto" mesmo quando a cobrança era Pix ou cartão.
- **A tela existe**, na ficha do paciente (Financeiro › pagamento em duplicidade), para o Gerente, o Financeiro e o Admin Master:
  - **"Abater em outra parcela"**: só oferece parcelas em aberto do mesmo paciente e dá a baixa na conta Asaas da unidade. **Já atende ao pedido**, com uma trava: a parcela não pode ter cobrança viva no Asaas.
  - **"Devolvido"**: **só registra uma anotação** ("Faça a devolução no painel do Asaas e registre aqui como foi devolvido"). Não pede estorno nenhum ao Asaas.

**Proposta:**
1. **"Devolver" passa a pedir o estorno do boleto pelo link ao pagador** (`POST /v3/payments/{id}/bankSlip/refund`), com as mesmas exigências do estorno de boleto de hoje (celular válido, e-mail e o termo de privacidade). O link aparece na ficha para copiar e enviar pelo WhatsApp; a duplicidade fica "devolução pedida" e fecha sozinha com o aviso do estorno.
   - Precisa de uma checagem própria, porque a de hoje (`charge_refund_check`) só aceita cobrança paga, e a apagada está "cancelada".
   - **Não confirmado:** se o Asaas aceita o estorno de uma cobrança apagada e paga depois (pergunta 10). Até a resposta, fica também a saída de hoje (devolver pelo painel ou pelo Pix da conta da unidade e registrar).
2. Juntar os dois avisos num só, com o texto certo para cada meio.
3. Os textos da tela e dos avisos trocam "devolução no painel" por "estorno pelo link ao pagador, com celular válido".


##### 19.41.7 Resumo e decisões para o dono

| # | Pedido | Situação hoje | Tamanho da mudança |
|---|---|---|---|
| 1 | Estorno sempre com `value` | O parcial já é assim; o total reverte o split e cria "a cobrar" | **Grande**: muda o estorno em uso (4009, 4014, pedidos da 4020a), o aviso do estorno e a dispensa da taxa. **Prova no sandbox antes** |
| 2 | Contestação nos dois cenários | Supõe que o split volta (certo só no cenário A) | **Média**: ler a situação do split no Asaas no estorno; serve também ao item 1 |
| 3 | Mensageria no parcelado | **Já construída**; a tela de custo conta errado | Pequena (tela, texto, nome no Painel) |
| 4 | 365 dias | Sem trava | Pequena/média (uma coluna, três checagens, o distrato) |
| 5 | Antecipação | **Já atende** pelo aviso | Pequena (marca da antecipação, texto) |
| 6 | Limite de tentativas no link | O riSZon nem recebe a recusa | Pequena/média (dois avisos, contagem, aviso a quem vendeu, duas telas) |
| 7 | Boleto apagado e pago | Tela e "abater" existem; "Devolvido" é só anotação | Média (o estorno pelo link numa cobrança cancelada; depende da pergunta 10) |

**Decisões:**
1. **Estorno total com `value`:** fazer a prova no sandbox agora (quatro casos de 19.41.6, item 1, em valor baixo), antes de decidir construir?
2. **A dispensa da taxa depois do estorno** passa a ser um crédito da unidade na cobrança mensal (o dinheiro já está com a franqueadora)?
3. **A unidade precisa ter o valor cheio no saldo** para o estorno total. Aceito, sabendo que a unidade sem saldo devolve pelo Pix da conta dela?
4. **Ordem proposta:** primeiro os pequenos e independentes (3, 5, 4, 6), numa entrega só; depois a prova e a decisão do 1 e do 2 juntos; o 7 depois da pergunta 10.

#### 19.41.8 A prova no sandbox do estorno com `value` cheio (04/12/2026, conta principal do sandbox) — FEITA (o cartão já creditado fica para depois de 18/12)

Script: `scripts/asaas-prova-estorno-value-cheio-sandbox.mjs` (saldos em `docs/asaas/prova-value-cheio-saldos.json`). Todas as cobranças com 17% de split para a carteira de Londrina; estorno com `value` igual ao valor pago e **sem `splitRefunds`**.

| Caso | Cobrança | Antes do estorno | Resultado |
|---|---|---|---|
| **Pix** R$ 50,00 | `pay_0_qfhmwnevnvdvo4` | Recebido; split R$ 8,16 **liquidado** (`DONE`) | ✅ Autorizado pelo dono no painel (04/12, 19h48). Cobrança **`REFUNDED`**; aviso **`PAYMENT_REFUNDED`**; split **`REFUNDED`**. **O split VOLTOU de Londrina:** no pedido, a conta principal reservou R$ 50,00 (2.626,07 → 2.576,07); na conclusão, Londrina perdeu **R$ 8,16** (3.801,15 → 3.792,99) e a principal recebeu os R$ 8,16 (→ 2.584,23). Saída líquida da principal: R$ 41,84 = 50,00 − 8,16 |
| **Cartão à vista** R$ 50,00 | `pay_0_2yjygfsblun654` | Confirmado; split R$ 8,16 **aguardando o crédito** | ✅ Estornado **na hora, no mesmo dia da aprovação, sem pedir autorização**. Cobrança `REFUNDED`; aviso **`PAYMENT_REFUNDED`**; split **`CANCELLED`** (motivo `PAYMENT_REFUNDED`). Nenhum saldo mudou |
| **Parcelado** 3× R$ 30,00 | parcelamento `f594245a…` | Confirmado; split R$ 4,89 por parcela, aguardando o crédito | ✅ Igual ao à vista: as 3 parcelas `REFUNDED`, 3 avisos **`PAYMENT_REFUNDED`**, split das 3 **`CANCELLED`**. Nenhum saldo mudou |
| **Cartão já creditado** | — | — | ❌ **Não dá para provar agora:** o cartão do sandbox só é creditado cerca de 32 dias depois. O primeiro parcelado do sandbox com crédito previsto é o da prova de 16/11 (por volta de 18/12/2026) |

**O que já se sabe (cartão ainda não creditado):**
1. Com `value` cheio, o cartão ainda não creditado **não é tratado como parcial**: a cobrança vira `REFUNDED` e o aviso é o `PAYMENT_REFUNDED`, o mesmo do estorno total de hoje.
2. **O split é cancelado,** e a franqueadora **não fica** com a parte dela: o dinheiro nunca chegou a nenhuma conta. Para esse caso, mandar `value` não muda nada em relação a hoje, e a taxa da rede tem de ir "a cobrar" da unidade, como hoje.
3. Fato novo: no cartão, o estorno com o valor cheio **é aceito no mesmo dia** da aprovação e **sem a autorização** do titular no sandbox (o parcial não era aceito no mesmo dia, 19.38).
4. **Consequência para o desenho:** o riSZon não pode decidir pela chamada que fez. Tem de **ler a situação do split no Asaas** (`split[].status`: `CANCELLED`, `REFUNDED` ou `DONE`) e decidir por ela, que é a proposta do item 2 (19.41.6).

**O Pix (o caso que importava, o split já liquidado) contradiz a resposta do Asaas:**
- A resposta de 04/12 diz que o estorno com `value`, mesmo cheio e sem `splitRefunds`, "é tratado como parcial e sai só da conta que emitiu", sem mexer no split.
- **No sandbox, com o valor cheio, o Asaas tratou como estorno TOTAL:** a cobrança ficou `REFUNDED`, o aviso foi o `PAYMENT_REFUNDED` e **o split foi devolvido pela carteira que o recebeu**, exatamente como o estorno sem `value` de hoje.
- O estorno **parcial** (valor menor que o pago) continua como a prova da 4020a mostrou (16/11, 19.35): sai só da conta que emitiu, e o split fica.

**Conclusão: o pedido 1 (19.41.4) não funciona como foi descrito.**
- Mandar `value` cheio sem `splitRefunds` **não** deixa a parte da franqueadora com ela, nem no Pix já liquidado, nem no cartão ainda não creditado.
- **O que o riSZon faz hoje está certo para o estorno total:** o split volta, e a taxa vai "a cobrar" da unidade.
- Não há o que construir no item 1 enquanto o Asaas não explicar a diferença (pergunta 11 da lista do débito). **Não proponho** o contorno de mandar o valor menos um centavo: o paciente não receberia tudo, e a regra do Asaas pode mudar.
- **Continua valendo o item 2** (ler a situação do split no Asaas depois do estorno, em vez de supor): é o que protege o riSZon tanto na contestação quanto numa eventual mudança de comportamento do Asaas.
- **As decisões 2 e 3 de 19.41.7** (a dispensa vira crédito; a unidade precisa do saldo cheio) **perdem o objeto**: com o split voltando, a dispensa continua sendo "não cobrar", e a franqueadora continua precisando de saldo para o estorno total.
- **Falta:** o cartão já creditado (a partir de 18/12, com o parcelado da prova de 16/11) e a resposta do Asaas à pergunta 11.

#### 19.41.9 Os itens 3 a 6 construídos (aprovados pelo dono em 04/12/2026; core 0.515.0, Asaas 0.34.0, migração 4031)

**O que ficou:**
1. **O prazo de 365 dias (item 4).**
   - `_card_refund_deadline`: a data do pagamento no cartão de crédito + 365 dias. A data do pagamento (`paid_on`) é a da confirmação no cartão, por isso não foi criada a coluna `confirmed_on` que a análise propunha.
   - Recusam com `CARD_REFUND_EXPIRED`: o estorno total (`charge_refund_check`), o estorno com valor (`refund_request_create`) e o do parcelado (`card_block_refund_check`). O distrato recusa com `CARTAO_FORA_DO_PRAZO_USE_O_PIX` e a lista do distrato tira essas cobranças.
   - A ficha (`charge_split_history.cartaoEstornoAte`) e a prévia do parcelado (`estorno_ate`) leem a data. Nos 30 últimos dias a tela avisa "Estorno pelo Asaas só até dd/mm/aaaa"; depois, trava o botão e manda para o Pix da unidade.
   - **O débito ficou de fora:** o Asaas não informou o prazo dele.
2. **O cartão recusado (item 6).**
   - O riSZon assina `PAYMENT_CREDIT_CARD_CAPTURE_REFUSED` e `PAYMENT_REPROVED_BY_RISK_ANALYSIS` (versão 4 da lista; a rotina de 10 minutos atualiza o webhook de cada conta).
   - A recusa é contada pelos avisos já gravados (`gateway_webhook_events.charge_id`), sem tabela nova; índice novo por cobrança e evento.
   - Da 2ª recusa em diante, o Gerente e quem fechou a venda (`_sale_closer`) recebem o aviso com o limite, no máximo um a cada 2 horas por cobrança. A cobrança continua aberta.
   - As Cobranças da venda (e a venda direta, que usa a mesma lista) e o bloco do parcelado mostram "Cartão recusado N vezes" com o limite, enquanto a cobrança está aberta.
3. **A antecipação (item 5).** O aviso `PAYMENT_ANTICIPATED` marca `charges.paid_anticipated`. O alerta da Central diz que, na parcela antecipada, o split é liquidado na data da antecipação.
4. **A mensageria (item 3).** A estimativa da Central tira as parcelas do parcelado (`installment_block is null`). O texto troca "descontada na compensação" por "à parte, quando ela é recebida". O Painel de repasses chama a falta pequena de "diferença pequena" (arredondamento ou antecipação), e não mais "provável mensageria". A classificação no banco não mudou.

**A ordem dos números.** Enquanto a 4031 era construída aqui, a sessão da nuvem fez a 4032 e a 4033 (AP201), já na produção, deixando a posição 37 da lista para a 4031. A 4031 **acrescenta só a própria linha** à lista das migrações (não reescreve a lista), e o desfazer tira só ela. Nenhuma das duas mexe nas funções da 4031.

**Provas:**
- a 4031 no treino: aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha (Unix e Windows, também uma aplicada e a outra desfazendo), mantendo as linhas da 4032 e da 4033;
- ensaio `scripts/asaas-ensaio-4031-prazo-recusa-antecipacao.mjs`: 23/23, em transação desfeita (provado quebrando: `sem`, falha);
- 15 testes novos; dois testes de texto da 4030 atualizados (a linha da tela mudou de formato).

**O que NÃO está provado:** o aviso de recusa do Asaas de verdade (simulado no treino); o prazo de 365 dias no Asaas de verdade; as telas abertas no navegador.

## 20. ASA6 — Cobrança mensal às unidades e conciliação: 4021 e 4021a CONSTRUÍDAS (16/11/2026; ver 20.15 a 20.17.10)

### 20.1 O que já existe (levantado no código em 16/11/2026)

**As taxas:**
- **Os tipos** (`network_fee_types`):
  - **percentuais:** royalty, fundo, planejamento e comercial;
  - **fixas:** **sistema** (tecnologia) e **sdr**;
  - cada um com a conta da unidade (2.6.x) e a da franqueadora (1.3.x), e o destino do split (`split_account_id`; vazio = a conta da franqueadora).
- **Os valores** (`network_fees`): o padrão da rede e a exceção da unidade, com o percentual, o valor fixo mensal e o dia de vencimento. Hoje estão **zerados** (o dono passa os valores do contrato).
- **Sem desconto de pontualidade** (S4, travado no banco).

**Por recebimento** (`split_charges`), uma linha por taxa, com o devido e o retido. As três situações saem do banco:

| Situação | Quando |
|---|---|
| **a reter** | o split foi enviado e o Asaas ainda não liquidou (cartão parcelado, mês a mês) |
| **retida** | o Asaas liquidou o split |
| **a cobrar** | devido − retido > 0 |

**De onde nasce o "a cobrar":**
- recebimento à mão: dinheiro, maquininha, depósito, Pix manual, permuta e cobrança externa;
- cobrança do Asaas sem split;
- split cancelado, recusado ou com diferença acima de R$ 0,10 (S5), o que inclui a antecipação;
- estorno: o recebimento estornado mantém a taxa (D13);
- distrato: a taxa do que entrou continua devida.

**A conta a pagar de taxa** (`refresh_network_fee_payable`):
- é **uma por unidade, taxa e mês**, com a soma do "a cobrar" do mês (ou o valor fixo);
- vence no mês seguinte, no dia configurado;
- espelha a receita da franqueadora no razão (`network_fee_revenue`).
- As taxas fixas nascem no dia 1, pela rotina e pelo botão "Gerar taxas fixas do mês".

**O que mais existe:**
- **Multa e juros da cobrança à unidade:** os campos estão na Central (aba Taxas da franquia), **em branco e sem uso**.
- **As telas:** "Taxas da rede" (o apurado do mês) e "Repasses da franquia" (o devido, o pago no split, o que foi para conta a pagar, as divergências e as dispensas).
- **A cobrança:** `charges.source_type` já aceita `franchise_monthly`, mas nada a cria. O pagador só pode ser cliente, responsável ou empresa; **a unidade como pagadora não existe**.

**O que falta:**
- a entidade da cobrança mensal (o lote, os itens, a prévia, a emissão e a baixa);
- a marca de que cada "a cobrar" já foi **faturado** (sem ela, nada impede cobrar duas vezes, F1);
- a unidade como pagadora, emitida pela conta da franqueadora;
- a multa e os juros aplicados;
- a baixa que liquida as contas a pagar da unidade e a receita da franqueadora (sem ela, o razão dobraria);
- a conciliação do mês e a tabela de divergências (`reconciliation_issues`, prevista e nunca criada).

### 20.2 Regras travadas (do dono)

- As taxas percentuais (royalties 6%, fundo 2%, planejamento 3%, comercial 6%) saem pelo **split sempre que possível**. A cobrança mensal recebe **só o "a cobrar da unidade"**.
- **SDR e tecnologia** são taxas **fixas mensais por unidade**.
- **Sem desconto de pontualidade.** Em atraso, multa e juros.
- A taxa continua devida no **estorno** e no **distrato**. Só o Financeiro da Franqueadora ou o Admin Master **dispensam**, à mão.
- **Permuta e dinheiro** geram "a cobrar".
- No cartão parcelado, a taxa **"a reter pelo split" nunca entra** na cobrança mensal.
- **Do contrato de franquia** (o dono passa; nada é inventado):
  - a multa e os juros;
  - o dia de vencimento e o período de apuração;
  - os valores de SDR e de tecnologia.
  - Todos configuráveis na Central, **na rede e na unidade**.

### 20.3 De onde vem cada linha da cobrança

A cobrança mensal de uma unidade, para o período P, tem **dois blocos**:

**A. Taxas fixas do período:** SDR e tecnologia, pelo valor da unidade (ou o da rede).

**B. Taxas percentuais "a cobrar"**, uma linha por recebimento e por taxa, com a **origem**:

| Origem | O que é | Base |
|---|---|---|
| **Dinheiro** | recebido no balcão | o valor recebido |
| **Maquininha** | cartão na maquininha da unidade | o valor recebido |
| **Depósito / Pix manual** | depósito ou Pix direto na conta da unidade | o valor recebido |
| **Permuta** | serviço em troca | o valor da permuta |
| **Cobrança externa** | cobrada fora do riSZon (D17) | o valor recebido |
| **Asaas sem split** | a cobrança do Asaas saiu sem split (com o motivo) | o líquido |
| **Split que falhou** | split cancelado, recusado ou liquidado a menos que R$ 0,10 abaixo (S5) | a diferença |
| **Antecipação** | parcela antecipada com o split a menor | a diferença (pela S5) |
| **Estorno** | o recebimento estornado: a taxa continua devida (D13) | o valor estornado |
| **Distrato** | a taxa do que o cliente pagou, no distrato | o valor recebido |
| **Mensalidades** | PPR+ e Ortodontia pagas à mão ou sem split | o valor pago |

- **Cada linha** guarda a data, a parcela ou mensalidade, o paciente (código e nome abreviado; decisão 6), o meio, a base, o percentual e o valor.
- **Fica fora:** o "a reter" (cartão parcelado à espera do crédito) e o que foi **dispensado**.
- **A dispensa** (só Financeiro ou Admin, com motivo) aparece no demonstrativo como linha zerada, com o motivo.

**Dentro do período:** entra o "a cobrar" com o **mês de competência** igual a P. O mês segue a regra de hoje: o mês do recebimento, ou o mês aberto se o recebimento caiu num mês fechado.

**O que chega depois do fechamento** (decisão 4) entra na **cobrança do mês seguinte**, na seção **"Ajustes de meses anteriores"**, com o mês de origem:
- um estorno do mês passado;
- um split que o Asaas recusou depois;
- a diferença de uma antecipação.

### 20.4 O demonstrativo que a unidade recebe

Uma página (e a planilha) por unidade e período, para ela conferir linha a linha:

1. **O cabeçalho:** a unidade (razão social e CNPJ), o período, o vencimento, o número da cobrança e a situação.
2. **Resumo:**

   | | Valor |
   |---|---|
   | Taxas fixas (SDR, tecnologia) | R$ … |
   | Royalties a cobrar | R$ … |
   | Fundo de marketing a cobrar | R$ … |
   | Centro de planejamento a cobrar | R$ … |
   | Comercial a cobrar | R$ … |
   | Ajustes de meses anteriores | R$ … |
   | **Total a pagar** | **R$ …** |
   | *(informativo)* Retido pelo split no período | R$ … |
   | *(informativo)* A reter (cartão parcelado, nos próximos meses) | R$ … |
   | *(informativo)* Dispensado no período | R$ … |

3. **O detalhe por origem:** as tabelas da 20.3, com o subtotal de cada origem e de cada taxa.
4. **O retido pelo split** (informativo): por taxa, o que o Asaas já repassou no período. A unidade vê que essa parte **não está sendo cobrada de novo**.
5. **Em atraso:** a multa e os juros, calculados até o dia, pelo contrato.
6. **Os botões:** baixar a planilha, **Contestar** (por linha) e o link de pagamento.

### 20.5 O fluxo do mês

| Quando | O que acontece | Quem |
|---|---|---|
| **Fim do período** | O período fecha para a cobrança: o riSZon monta a **prévia** de cada unidade (os itens congelados) | rotina |
| **Prévia** (dias 1 a N do mês seguinte; decisão 1) | O Financeiro confere a prévia de cada unidade. A unidade vê a sua prévia e pode **contestar linhas** | Financeiro; Gerente |
| **Conferência** | O Financeiro resolve as contestações (aceita: dispensa a linha; recusa: com o motivo) e **aprova** a prévia | Financeiro ou Admin |
| **Emissão** | A cobrança vai ao Asaas pela **conta da franqueadora**, com a unidade como pagadora, e cada item fica **faturado** | Financeiro ou Admin |
| **Pagamento** | O aviso do Asaas dá a baixa: as contas a pagar de taxa da unidade daquele período ficam **pagas** e a receita da franqueadora **realizada**, sem lançar duas vezes | rotina |
| **Atraso** | Multa e juros pelo Asaas; avisos (20.7) | rotina |

**O congelamento (a regra contra o dobro):**
- cada "a cobrar" entra em **um item só** (um índice único no banco, pela linha de taxa e pelo período da cobrança);
- depois de faturado, ele não volta a nenhuma prévia;
- a taxa fixa da unidade e do período também entra uma vez só (índice único);
- se a cobrança for **cancelada antes de paga** (para reemitir), os itens voltam a "a cobrar" e entram na prévia nova.

### 20.6 Como a cobrança é emitida

- **A conta:** a da **franqueadora** (a conta raiz do Asaas).
- **O pagador:**
  - é a **unidade**: razão social e CNPJ da clínica, num cadastro novo do pagador do tipo "unidade";
  - **o e-mail:** o e-mail financeiro da unidade, configurável na Central;
  - **os avisos do Asaas:** só por e-mail (cobrança criada, vencendo e vencida). Sem SMS e sem WhatsApp, porque o pagador é empresa.
- **O meio** (decisão 2):
  - boleto com o QR Code Pix (a unidade paga como preferir);
  - a multa e os juros do contrato vão como multa e juros do Asaas;
  - **sem desconto**.
- **O split** (decisão 5): se o **fundo de marketing** tiver conta própria (`split_account_id`), a parte do fundo vai por split para ela; o resto fica na franqueadora. Hoje o fundo usa a conta da franqueadora, e não há split.
- **No riSZon:** a cobrança aparece para o Gerente e o franqueado da unidade, com "Copiar link"; o Gerente recebe o aviso da emissão.
- **A baixa:** o aviso de pagamento liquida as contas a pagar de taxa da unidade daquele período (com a multa e os juros na conta de despesa financeira) e realiza a receita da franqueadora.

### 20.7 Contestação e falta de pagamento

**Contestação** (decisão 1):
- **Na prévia** (antes da emissão):
  - o Gerente marca a linha, escreve o motivo e pode anexar um comprovante;
  - o Financeiro decide: **aceita** (a linha é dispensada, com o motivo, na auditoria) ou **recusa** (com o motivo);
  - a cobrança só sai sem nenhuma contestação aberta.
- **Depois da emissão:** a contestação aceita vira **crédito** na cobrança do mês seguinte (linha negativa, com a origem). O boleto emitido não é mexido.

**Falta de pagamento** (decisão 3):
- **Vencida:** multa e juros pelo Asaas; aviso ao Gerente e ao franqueado da unidade e ao Financeiro, **a cada 7 dias**.
- **30 dias:** o aviso sobe para o Admin Master, e a unidade aparece em **"Em atraso com a rede"** no painel da conciliação.
- **Nada é bloqueado sozinho**: a decisão é do Financeiro ou do Admin, fora do sistema (como a regra do distrato).

### 20.8 A conciliação do mês

**Por unidade e na rede**, o painel do mês mostra:

| | Valor |
|---|---|
| **Devido** (todas as taxas do período) | R$ … |
| = Retido pelo split | R$ … |
| + A reter (cartão parcelado) | R$ … |
| + Faturado na cobrança mensal | R$ … |
| + Dispensado | R$ … |
| + Ainda não faturado (ajustes que vão para o mês seguinte) | R$ … |
| **Diferença** | **R$ 0,00** |

**A rotina noturna:**
- confere essa conta por unidade;
- confere que **cada linha de taxa tem um dono só** (retida, a reter, faturada, dispensada ou ainda a cobrar; F1);
- grava em `reconciliation_issues` o que não bater: uma linha em dois donos, uma linha sem dono depois do fechamento, uma cobrança paga com valor diferente do faturado, ou um split liquidado a mais (S5).
- O painel mostra as divergências abertas, com o caminho de cada uma.

**A prova:**
- **No ensaio:** um mês com todas as origens da 20.3 e todos os casos (estorno depois do fechamento, distrato, parcelado a reter, dispensa, contestação aceita), quebrado de propósito:
  - `--quebrar=dobro`: a mesma linha faturada duas vezes;
  - `--quebrar=fora`: uma linha "a cobrar" que não entra;
  - `--quebrar=reter`: o "a reter" faturado;
  - `--quebrar=baixa`: a baixa sem liquidar a conta a pagar.
- **No sandbox:** a emissão pela conta da franqueadora com a unidade como pagadora, o pagamento simulado e a baixa.

### 20.9 Ligação com a nota fiscal (ASA8, sem construir)

- Cada item da cobrança guarda a **taxa** e o **mês**, e a cobrança guarda o **total por taxa**. É o que a nota consolidada precisa.
- A nota consolidada do mês (14.x e 3.x) cobre **a cobrança mensal e o retido pelo split do mês**: o total por taxa vem da conciliação (retido + faturado).
- **Na ASA8:** o código de serviço de cada taxa (um campo reservado no tipo de taxa) e a nota pedida pelo riSZon.

### 20.10 O que a 1C muda depois

- **Hoje:** o dinheiro do caixa gera "a cobrar", que vai para a cobrança mensal.
- **Com a 1C** (o boleto de depósito pago pela unidade, com o split fixo):
  - a taxa desse dinheiro passa a ser **retida no depósito**, com um dono novo, "no depósito" (F1), e **não entra** na cobrança mensal;
  - o depósito que não for pago (F4) volta a "a cobrar" e entra na cobrança mensal.
- **A ASA6 já nasce com os donos da F1:** a 1C só acrescenta um dono, sem mexer na cobrança mensal.

### 20.11 Quem vê e quem faz

| | Gerente (só a sua unidade) | Franqueado (a sua) | Financeiro da Franqueadora | Admin Master |
|---|---|---|---|---|
| Ver a prévia, o demonstrativo e a cobrança | ✅ | ✅ | ✅ (a rede) | ✅ |
| Contestar linha | ✅ | ✅ | — | — |
| Decidir a contestação, dispensar linha | — | — | ✅ | ✅ |
| Aprovar e emitir a cobrança | — | — | ✅ | ✅ |
| Painel da conciliação | a sua | a sua | a rede | a rede |
| Configurar na Central (multa, juros, vencimento, período, valores fixos, e-mail financeiro) | — | — | ✅ | ✅ |

### 20.12 A configuração na Central (rede e unidade)

Os campos nascem **em branco**. **Sem eles, a cobrança mensal não sai**, e a tela diz o que falta.

| Campo | Rede | Unidade | Onde fica hoje |
|---|---|---|---|
| Multa por atraso (%) | ✅ | ✅ (exceção) | existe só na rede (`unit_charge_fine_percent`) |
| Juros ao mês (%) | ✅ | ✅ | existe só na rede (`unit_charge_interest_percent`) |
| Dia de vencimento | ✅ | ✅ | existe por taxa (`due_day`); passa a ser **um** para a cobrança |
| Período de apuração | ✅ | — | novo (o padrão proposto é o mês calendário, a confirmar pelo contrato) |
| Dias da prévia (a janela de contestação) | ✅ | — | novo |
| Valor de SDR e de tecnologia | ✅ | ✅ | existe (`network_fees.amount_cents`) |
| E-mail financeiro da unidade | — | ✅ | novo |

### 20.13 Decisões para o dono

1. **A prévia antes da emissão:**
   - (a) a prévia fica aberta à unidade N dias (configurável) para contestar; a cobrança sai depois da conferência do Financeiro (recomendado);
   - (b) sem prévia: a cobrança sai no fechamento, e a contestação vira crédito no mês seguinte.
2. **O meio:**
   - (a) boleto com o QR Code Pix (recomendado);
   - (b) só Pix.
3. **A falta de pagamento:**
   - (a) multa e juros, avisos a cada 7 dias, o Admin aos 30 dias, sem bloqueio automático (recomendado);
   - (b) com bloqueio de alguma função da unidade (diga qual).
4. **O que chega depois do fechamento:**
   - (a) entra no mês seguinte, como "Ajustes de meses anteriores" (recomendado);
   - (b) reabre a cobrança do mês.
5. **O fundo de marketing:**
   - (a) se o fundo tiver conta própria, a parte dele vai por split na cobrança mensal (recomendado);
   - (b) tudo na conta da franqueadora, com o repasse ao fundo por fora.
6. **O paciente no demonstrativo:**
   - (a) o código do paciente e o nome abreviado (recomendado, pela LGPD; a unidade já tem a ficha);
   - (b) o nome completo.

### 20.14 Tamanho e entregas

- **4021:** o lote e os itens, a prévia, a contestação, a emissão, a baixa, a configuração e o demonstrativo.
- **4021a:** a conciliação noturna, `reconciliation_issues` e o painel.
- **Prova** como na 20.8: ensaio quebrado de propósito e sandbox com a conta da franqueadora.

### 20.15 Aprovação do dono (16/11/2026) — as seis decisões, os quatro complementos e as confirmações

**Aprovado:** 1a, 2a, 3a, 4a, 5a e 6a (20.13), com os quatro complementos abaixo. **A 4021 pode ser construída**; a 4021a (conciliação) vem em seguida.

#### 20.15.1 Complemento 1 — o saldo acumulado antes da 4021

**O problema:** desde a ASA3, a produção já cria contas a pagar de taxa (uma por unidade, taxa e mês) que ninguém cobrou. A primeira cobrança mensal não pode trazê-las sozinha.

**A consulta:** `docs/asaas/levantamento-taxas-acumuladas.sql`, só leitura, roda o dono na produção. Mostra, por unidade, taxa e mês, as contas a pagar de taxa em aberto, com o total por unidade.

**A regra:**
- a **primeira cobrança mensal** de cada unidade **não inclui nada anterior por conta própria**;
- o que estiver em aberto antes do 1º período da cobrança mensal é o **saldo anterior**, mostrado **em separado** na tela do Financeiro;
- o Financeiro ou o Admin decide, **por unidade**, com o motivo e na auditoria:
  - **incluir** o saldo na próxima cobrança (uma linha "Saldo anterior", com o mês de origem);
  - **parcelar** em N cobranças mensais (uma linha por mês, "Saldo anterior — parcela k de N");
  - **dispensar** (as contas a pagar ficam canceladas com o motivo, e a receita da franqueadora cai junto).
- Sem a decisão, o saldo anterior **fica parado**: não entra em nenhuma cobrança.

#### 20.15.2 Complemento 2 — o silêncio da unidade na prévia

- Se a unidade **não conferir nem contestar** dentro da janela, a prévia segue para a aprovação do Financeiro e a cobrança sai.
- **A tela da unidade diz isso com clareza**, com a data:
  > "Confira até DD/MM. Sem contestação até essa data, a cobrança segue para aprovação e é emitida."
- **Os avisos à unidade** (Gerente e franqueado):
  1. na **abertura** da prévia;
  2. **1 dia útil antes do fim** da janela.
- A unidade pode marcar **"Conferi, está de acordo"**: a prévia fica pronta para a aprovação antes do prazo.

#### 20.15.3 Complemento 3 — o mês incompleto

- **Na Central, um campo (em branco):** "Taxas fixas no mês incompleto (início ou saída da unidade)":
  - **cheio**: a taxa fixa inteira;
  - **proporcional aos dias**: a taxa fixa × dias de operação ÷ dias do mês, arredondada ao centavo.
- **A unidade** ganha a data de início e a data de saída da cobrança da rede.
- **Sem a escolha, nenhuma cobrança sai** (a tela diz o que falta), mesmo que o mês seja cheio.

#### 20.15.4 Complemento 4 — o reconhecimento da receita e a nota (pendente do contador)

**Pendente do contador:**
- quando a franqueadora reconhece a receita da taxa: **no fechamento** (competência) ou **no pagamento** (caixa);
- quando sai a nota consolidada dos royalties.

**O que a 4021 faz:**
- marca a decisão como **pendente** na Central ("Reconhecimento da receita da taxa: a definir pelo contador");
- **prepara o razão para os dois jeitos:**
  - a receita da franqueadora (`network_fee_revenue`) continua nascendo **em aberto** no fechamento, como hoje;
  - a baixa grava a **data do pagamento** e a ligação com a cobrança;
  - escolhido "no pagamento", a receita passa a valer na data do pagamento; escolhido "no fechamento", na data de competência. É uma leitura, sem relançar nada.
- **Não bloqueia a construção** nem a cobrança.

#### 20.15.5 Confirmações (do plano)

| Pergunta do dono | Confirmação |
|---|---|
| Mês sem nada a cobrar | **Não gera cobrança.** A prévia mostra "Nada a cobrar neste mês" e fica registrada. |
| Valor abaixo do mínimo do Asaas | **Não gera cobrança.** O valor **acumula** para o mês seguinte (os itens voltam a "a cobrar"). O mínimo do Asaas é R$ 5,00 para o boleto; ele é conferido na emissão. |
| Tarifa do boleto e da mensageria | **São da franqueadora**: a cobrança sai da conta raiz, e a tarifa é descontada dela pelo Asaas. Não vira linha da unidade. |
| Multa e juros da cobrança em atraso | **Não geram taxa sobre taxa.** Vão para a receita financeira da franqueadora e para a despesa financeira da unidade, fora do split e fora da apuração das taxas. |
| Contestação aceita depois da emissão | Vira **crédito** na cobrança do mês seguinte, uma linha negativa com a **linha de origem** identificada (a taxa, o mês e o recebimento). O boleto emitido não muda. |
| Quem não vê | **Dentista, Planner, ASB, TSB, SDR e Recepcionista** não veem a cobrança mensal nem o demonstrativo. Veem só o Gerente e o franqueado (a sua unidade), o Financeiro da Franqueadora e o Admin Master (a rede). |

#### 20.15.6 A configuração (complemento da 20.12)

- **Os valores do contrato nascem em branco:** multa, juros, dia de vencimento, período de apuração, janela da prévia, regra do mês incompleto, SDR, tecnologia e o e-mail financeiro.
- **Por unidade, também em branco:** o 1º mês da cobrança mensal (liga a unidade) e o início e a saída das atividades (o mês incompleto).
- **Sem eles, nada é emitido**, e a tela diz o que falta.
- **No treino e no sandbox:** valores de exemplo podem ser usados, **identificados como exemplo** (na própria configuração: "Exemplo — não é do contrato"). Na produção, nenhum valor é preenchido pelo riSZon.

#### 20.15.7 A ordem aprovada

1. **4020a:** o estorno parcial pelo Asaas, os itens 1 e 3 da 19.37 e o ajuste da tela da unidade.
2. **ASA6:** a 4021 (agora) e a 4021a (conciliação).
3. **ASA7:** as peças que preparam o piloto (as do sandbox, depois da 4021a).
4. **O piloto em Londrina.**
5. **ASA4B, ASA5 e ASA8:** durante o piloto. A ASA5 só depois de combinar com a sessão das 1046 e 1047.

### 20.16 A construção da 4021 (16/11/2026): o que foi feito e as diferenças do plano

**Versões:** core 0.461.0, Asaas 0.18.0, migração 4021. No treino e no projeto de teste; **não está na produção**.

**Onde fica:**
- **Central › Rede › Taxas da franquia**, quadro "Cobrança mensal às unidades": os campos da rede e, por unidade, o e-mail financeiro, o 1º mês da cobrança mensal, o início e a saída das atividades e as exceções de multa, juros e vencimento. Todos em branco.
- **Financeiro › Rede › Cobrança da rede** (`/financeiro/cobranca-da-rede`): a lista dos meses, o demonstrativo, a contestação, a decisão, a aprovação e a emissão, o cancelamento para reemitir e o saldo anterior.
- **A rotina do dia** (o cron das cobranças): abre a prévia do mês que fechou, manda os lembretes e os avisos de atraso. **Nunca emite**: a emissão é sempre do Financeiro ou do Admin.

**Refinamentos (diferenças do plano):**

1. **O crédito do mês seguinte é compensação.**
   - **O plano:** dizia "linha negativa na cobrança do mês seguinte".
   - **O que foi feito:** a linha negativa continua no demonstrativo, com a linha de origem. Na baixa, o crédito paga parte das contas de taxa do mês **sem saída de caixa**, e o boleto vem menor.
   - **Por quê:** assim o caixa da unidade é igual ao boleto pago, e a despesa por competência fica certa.
2. **O caixa da franqueadora vai num lançamento próprio, só de caixa** (o mesmo modelo do recebimento de parcela).
   - **O que fica igual:** a receita da taxa por competência continua no lançamento do mês.
   - **Por quê:**
     - mudar o lançamento da receita para "liquidado" o travaria (o razão não deixa mudar valor de lançamento liquidado);
     - um recebimento atrasado daquele mês seria recusado depois;
     - os dois jeitos do contador (20.15.4) ficam prontos: no fechamento, a competência; no pagamento, o caixa.
3. **O mês fechado na contabilidade.**
   - **A regra do razão:** um mês fechado não aceita mudança de valor (PERIOD_CLOSED).
   - **A dispensa:** a contestação aceita ou o saldo anterior dispensado num mês fechado entram no **mês aberto**, como ajuste, nos dois lados (a despesa da unidade e a receita da franqueadora). É a mesma regra do recebimento que chega atrasado.
   - **A taxa fixa:** se o 1º mês da cobrança estiver fechado e sem a conta da taxa fixa, a prévia não abre, com a mensagem. O Financeiro reabre o mês ou muda o 1º mês.
4. **A janela e o vencimento.**
   - **A janela:** vai do dia 1 do mês seguinte (ou do dia em que a prévia abriu, se depois) por N dias.
   - **O vencimento:** o dia configurado do mês seguinte. Se já passou na hora da aprovação, é amanhã, porque o Asaas não aceita vencimento no passado.
5. **Cancelar para reemitir.**
   - Só a última cobrança da unidade, e só se não estiver paga.
   - Não se cancela a que tem contestação depois da emissão.
   - Cancelada no Asaas, a prévia do mês volta a ser montada.
6. **A contestação de uma linha que já tem parte cobrada em outro mês** é recusada, com a orientação de dispensar pela tela das taxas. A dispensa inteira devolveria também a parte já cobrada.
7. **Os campos antigos de multa e juros** da cobrança à unidade (aba Taxas, sem uso) **não foram copiados**. A configuração nasce em branco, e os campos antigos saíram da tela.
8. **O pagamento a menor não dá a baixa sozinho:** avisa o Financeiro e o Admin. O pagamento de uma cobrança já cancelada também avisa.
9. **As tabelas novas não têm leitura direta.** Tudo passa pelas funções, que conferem o papel de novo. Nenhuma regra de acesso chama função fechada.
10. **O 1º mês da cobrança mensal** é o campo que liga a unidade. O que estiver antes dele é o saldo anterior. O início e a saída das atividades servem só para o mês incompleto.

**A prova:**
- **Ensaio:** `scripts/asaas-ensaio-asa6-cobranca-mensal.mjs`, 103/103. Provado quebrando:

  | Modo | O que quebra | Resultado |
  |---|---|---|
  | `--quebrar=dobro` | a mesma linha faturada duas vezes | 8 falhas |
  | `--quebrar=fora` | uma linha "a cobrar" de fora | 6 falhas |
  | `--quebrar=reter` | o "a reter" faturado | 14 falhas |
  | `--quebrar=baixa` | a baixa sem liquidar as contas | 9 falhas |

- **Sandbox:** `asaas-asa6-cobranca-mensal.integracao.test.ts`, 4/4, pela conta raiz.
  - A unidade (CNPJ) foi a pagadora, só com o e-mail.
  - A cobrança foi cancelada e reemitida.
  - Paga pela simulação, a baixa veio pelo aviso do Asaas.
  - A tarifa ficou com a franqueadora.

### 20.17 A 4021a — a conciliação da rede: PLANO (16/11/2026; AGUARDA APROVAÇÃO)

**O que ela responde:** "toda taxa da rede de cada unidade, em cada mês, está em um lugar só, e o dinheiro bate?". A 4021a só **confere e mostra**. Ela não cobra, não dispensa e não muda nenhum lançamento.

#### 20.17.1 A conta do mês (por unidade e na rede)

Para cada unidade e cada mês, do 1º mês da cobrança mensal até o último mês fechado:

| | |
|---|---|
| **Devido** | as taxas percentuais do mês (todas as linhas não estornadas) + as taxas fixas do mês |
| = **Retido pelo split** | o que o Asaas já repassou |
| + **A reter** | o cartão parcelado à espera do crédito |
| + **Faturado** | o que está numa cobrança mensal (prévia, aprovada, emitida ou paga) |
| + **Dispensado** | contestação aceita, saldo anterior dispensado, dispensa no estorno |
| + **Ainda a cobrar** | o que entra na próxima prévia (os ajustes) |
| **Diferença** | **tem de ser R$ 0,00** |

E o dinheiro, por cobrança paga:
- **pago no Asaas** = faturado + multa e juros;
- o **caixa da unidade** (contas de taxa pagas pela cobrança) = faturado − créditos compensados;
- o **caixa da franqueadora** = o mesmo valor.

#### 20.17.2 A rotina da noite e as divergências

Uma rotina por noite, pelo cron das cobranças, grava em `reconciliation_issues` (tabela nova) **o que não bater**:

| Tipo | Quando | O caminho na tela |
|---|---|---|
| **Linha em dois donos** | uma linha faturada a mais do que vale (cobrada duas vezes, ou cobrada e retida, ou cobrada e dispensada) | o crédito entra sozinho na próxima prévia; a divergência fecha quando ele for faturado |
| **Linha sem dono** | uma linha do mês, já existente quando a prévia abriu, que não foi faturada nem está como "ainda a cobrar" | refazer a prévia, ou dispensar com motivo |
| **Pago diferente do faturado** | a cobrança paga a menor, ou paga sem a baixa completa | a baixa à mão nas Contas a pagar |
| **Caixa diferente** | o caixa da unidade ou o da franqueadora não bate com a cobrança paga | revisão do Financeiro |
| **Split a mais** | o Asaas repassou mais do que o devido (S5, acima da tolerância da Central) | a devolução à unidade, decidida pelo Financeiro |
| **Conta a pagar desatualizada** | a conta de taxa do mês não bate com as linhas dela (mês fechado sem o ajuste) | o ajuste no mês aberto |
| **Diferença da conta do mês** | a soma da 20.17.1 não fecha em zero | revisão do Financeiro |

**Como a lista se mantém:**
- A divergência **fecha sozinha** quando o problema some (marcada "resolvida pela rotina").
- Ela **não se repete:** uma só por tipo, linha e mês. O valor é atualizado.
- **"Em atraso com a rede":** as cobranças vencidas há 30 dias ou mais aparecem numa lista à parte, sem virar divergência. O aviso já sai pela 4021.

#### 20.17.3 O painel

- **A conta do mês:** por unidade e na rede, o mês escolhido, cada parcela da conta clicável, mostrando as linhas.
- **As divergências abertas:** o tipo, a unidade, o mês, o valor, desde quando, e o caminho.
- **"Em atraso com a rede":** unidade, mês, valor e dias de atraso.
- **A planilha:** do mês e das divergências.

#### 20.17.4 A prova

**No ensaio:**
- **o mês limpo:** todas as origens da 20.3 e os casos da 4021 (estorno depois do fechamento, contestação aceita antes e depois da emissão, parcelado a reter, saldo anterior parcelado, crédito compensado, mês fechado) — **zero divergências**, e a conta do mês fecha em R$ 0,00;
- **cada defeito plantado gera a divergência certa:** a linha cobrada duas vezes, a linha de fora, o "a reter" cobrado, a baixa sem as contas, o split a mais e a conta a pagar desatualizada;
- **cada uma fecha sozinha** quando o defeito é desfeito.

**Provado quebrando:** cada conferência da rotina desligada de propósito tem de reprovar.
- `--quebrar=dobro`: não vê a linha em dois donos;
- `--quebrar=fora`: não vê a linha sem dono;
- `--quebrar=baixa`: não vê o pago diferente;
- `--quebrar=soma`: a conta do mês sem uma parcela.

**No sandbox:** não há chamada nova ao Asaas. A prova é a mesma cobrança paga da 4021, conferida pela rotina.

#### 20.17.5 Decisões para o dono

1. **Onde fica o painel:**
   - (a) uma aba **"Conciliação"** dentro de Financeiro › Rede › Cobrança da rede (recomendado). O "Conciliação" de hoje é o do banco, e um segundo com o mesmo nome confundiria;
   - (b) uma tela separada, "Conciliação da rede".
2. **Ignorar uma divergência:**
   - (a) o Financeiro ou o Admin marcam "Ignorar", com o motivo (na auditoria). Se o valor mudar, ela volta a abrir (recomendado);
   - (b) não se ignora: só fecha quando o problema some.
3. **O aviso:**
   - (a) um resumo por dia ao Financeiro da Franqueadora, só quando aparecer divergência nova (recomendado);
   - (b) um aviso por divergência;
   - (c) nenhum: só o painel.
4. **A unidade vê:**
   - (a) o Gerente e o franqueado veem a conta do mês e as divergências da sua unidade, só leitura (recomendado);
   - (b) só o Financeiro e o Admin.
5. **Desde quando:**
   - (a) do 1º mês da cobrança mensal de cada unidade (recomendado). Antes dele, a conta não fecha por definição: é o saldo anterior;
   - (b) desde a ASA3 (novembro de 2026), só informativo.
6. **A tolerância:**
   - (a) zero centavo na conta do mês e na cobrança paga; o split a mais usa a tolerância que já está na Central (R$ 0,10) (recomendado);
   - (b) a mesma tolerância da Central para tudo.

#### 20.17.6 A ordem depois da 4021a

**Seguindo o que você aprovou:** as peças da ASA7 no sandbox, o piloto em Londrina, e a ASA4B, a ASA5 e a ASA8 durante o piloto.

**A 4020a** (o estorno parcial pelo Asaas) depende da prova do cartão parcelado de amanhã. A ordem entre ela e a 4021a fica com você.

#### 20.17.7 Tamanho

- **A construção:** uma migração (4021a): a tabela, a rotina, as leituras e a marca de ignorar.
- **A tela:** a aba do painel.
- **A prova:** o ensaio com os defeitos plantados.
- **Sem chamada nova ao Asaas.**

#### 20.17.8 Aprovação do dono (16/11/2026), com ajustes

**Aprovado:** 1a a 6a, com os ajustes:
1. **A aba** fica dentro de "Cobrança da rede" e se chama **"Conferência das taxas"**. O mesmo nome vale no manual e nos avisos.
2. **Ignorar:** o Financeiro da Franqueadora ou o Admin Master ignoram, com o motivo; se o valor mudar, a divergência reabre. **As ignoradas ficam numa lista própria, sempre visível,** com quem ignorou e quando.
3. **O aviso:** um resumo por dia ao Financeiro, só quando aparecer divergência nova.
4. **A unidade vê:** o Gerente e o franqueado veem a conta e as divergências da própria unidade, só leitura.
5. **Desde quando:** a conferência parte do 1º mês da cobrança mensal de cada unidade, o que o dono ligar na Central. **Nenhum mês fixo.** A cobrança mensal depende da conta de produção (ASA7) e dos valores do contrato, ainda em branco.
6. **A tolerância:** zero na conta do mês e na cobrança paga; o split a mais usa os R$ 0,10 da Central.

**A ordem:**
1. a explicação dos R$ 90,76 (20.17.9);
2. a 4021a;
3. a prova do cartão parcelado (17/11);
4. a 4020a;
5. as peças da ASA7 que preparam o piloto.

#### 20.17.9 Os R$ 90,76 de "split a mais" no treino: falso alarme, com defeito real na marca

**O que se viu:**
- São **10 splits liquidados**, todos com a mesma regra:
  - para a conta raiz: 17%, mais R$ 0,16 fixos;
  - tarifa de R$ 0,99, no Pix e no boleto.
- **Em todos os 10, a rede recebeu 1 centavo a MENOS do que o devido,** a favor da unidade, como a regra aprovada.
- **Só 4 estavam marcados "a mais":** as mensalidades do PPR+ e da Ortodontia (4018), R$ 16,97 + R$ 28,41 + R$ 28,41 + R$ 16,97 = R$ 90,76.
- **A marca era o valor inteiro recebido, não uma diferença.**

**A causa:**
1. Na mensalidade, o aviso do split liquidado chega **antes** de as linhas de taxa nascerem (cerca de 1 segundo antes, na baixa).
2. `_gateway_split_retention` só pula a cobrança sem recebimento quando ela também não tem origem. A mensalidade tem origem, então a função conferiu com o devido = 0 e marcou tudo como "a mais".
3. Também mandou o aviso "Split: repasse acima do devido": 20 avisos no treino.
4. Quando as linhas nasceram, a conferência rodou de novo e viu "recebeu menos que o devido". Mas a marca nunca é limpa, só gravada.

**Na parcela** isso não acontece: sem o recebimento, a função para antes.

**O que o defeito afeta:**
- **O dinheiro não:** o retido, a conta a pagar e o razão ficaram certos.
- **Afeta a marca e o aviso:** e a 4021a mostraria uma divergência falsa.

**Na produção:**
- **O código está lá:** 4009 e 4018.
- **Nenhuma unidade ligou as mensalidades,** então não deve haver marca. Consulta só de leitura: `docs/asaas/levantamento-split-a-mais.sql`.

**A correção proposta (entrega própria, antes da 4021a):**
- **Na `_gateway_split_retention`:**
  - sem linha de taxa ligada à cobrança, não confere o "a mais" (espera as linhas);
  - a marca é sempre recalculada (o maior entre recebido − devido e zero), então fica limpa quando as linhas chegam;
  - o aviso só sai quando o "a mais" passa da tolerância da Central (R$ 0,10).
- **No treino:** a conferência roda de novo nas 4 cobranças, e as marcas ficam zeradas.
- **A prova:**
  - um ensaio com o split liquidado antes das linhas (sem marca e sem aviso);
  - o mesmo depois das linhas (zero);
  - um "a mais" de verdade, acima de R$ 0,10 (marca e aviso);
  - provado quebrando, com a regra antiga de volta, o ensaio reprova.

**Construída em 16/11/2026, a pedido do dono ("Pode construir"):**
- **Versões:** migração `4018a_asa3_marca_do_split_a_mais.sql`, core 0.461.1, Asaas 0.18.1.
- **Ensaio:** `scripts/asaas-ensaio-4018a-marca-do-split.mjs`, 7/7. Com a regra antiga de volta, 3 falhas.
- **No treino:** as 4 marcas (R$ 90,76) zeradas, conferência `true | 0 | 0`. A prova do "mês limpo" da 4021a parte do zero.
- **Na produção:** só a migração, sem código. Ela não depende da 4021.
- **A consulta só de leitura na produção** (rodada pelo dono em 16/11/2026): "No rows returned". Nenhuma marca de split a mais; o defeito não chegou a marcar nada lá.
- **A 4018a na produção** (rodada pelo dono em 16/11/2026): a conferência bateu (`true | 0 | 0`). Conferido de fora: a função continua fechada para quem não está logado (401, permission denied).

#### 20.17.10 A construção da 4021a (16/11/2026)

**Versões:** core 0.462.0, Asaas 0.19.0, migração 4021a. No treino e no projeto de teste; **não está na produção**. Depende da 4021.

**Onde fica:** Financeiro › Rede › Cobrança da rede › aba **Conferência das taxas**:
- a conta do mês por unidade, e as linhas da unidade com um clique;
- as divergências abertas, com o caminho;
- as **ignoradas**, numa lista própria, com quem ignorou e quando;
- "Em atraso com a rede";
- a planilha;
- o "Conferir agora" (Financeiro ou Admin).

**A rotina** roda pelo cron das cobranças.

**Refinamentos:**
1. **O caixa da cobrança paga** casa pelo **lote**: o pagamento de cada conta de taxa guarda o lote (coluna nova `payable_payments.franchise_batch_id`, ajustada na 4021, que ainda não está na produção). Casar pelo texto da referência confundiu, no ensaio, um pagamento antigo da prova do sandbox, com o mesmo texto e a mesma data.
2. **O faturado do mês** é somado à parte, de todas as linhas da cobrança mensal do mês. Por isso a conta do mês é uma conferência de verdade: uma linha de cobrança sem taxa nem conta de origem faz a diferença aparecer.
3. **O "split a mais"** conta os pagamentos desde o 1º mês da unidade, mesmo no mês corrente.

**A prova:**
- **Ensaio:** `scripts/asaas-ensaio-asa6-conferencia.mjs`, 27/27.
  - **O mês limpo** (setembro e outubro, com retido, a reter, crédito aceito depois da emissão, estorno depois do fechamento e duas cobranças pagas): zero divergência, e a conta fecha em R$ 0,00 nos dois meses.
  - **Os 8 defeitos plantados** geram cada um a sua divergência. O resumo sai uma vez.
  - **Ignorar:** reabre quando o valor muda.
  - **Quem vê:** o Gerente vê a sua unidade; não vê Cambé; o Dentista não vê nada.
  - **Desfeitos os defeitos,** todas fecham sozinhas.
- **Provado quebrando:**

  | Modo | Resultado |
  |---|---|
  | `dobro` | 3 falhas |
  | `fora` | 1 falha |
  | `baixa` | 1 falha |
  | `soma` | 4 falhas |

- **A 4021** continua 103/103.

#### 20.17.10a A 4021 na produção (17/11/2026)

- O dono rodou a 4021 depois da 4018c e da 4020a, e a conferência bateu: `tabelas_novas 8 · funcoes_novas 45 · configuracao_em_branco true · unidades_configuradas 0 · lotes 0 · ramos_ligados true`.
- Antes de mandar, foi conferido que a função do aviso do Asaas da 4021 é idêntica à da 4020a, que a apuração mantém a regra da 4018b e que a leitura da cobrança só acrescenta a unidade pagadora.
- Desfazer: `docs/asaas/desfazer-4021.sql`.

#### 20.17.11 A divergência "Sem lançamento no razão" (17/11/2026, pedido do dono depois da 4018c)

- **O pedido:** quem achou o defeito da 4018c foi o ensaio da 4010, não a rotina da noite.
- **A divergência nova** é `sem_razao`, com três casos:
  - a linha de taxa retida sem a despesa na unidade e a receita na franqueadora, do mesmo valor;
  - a conta a pagar de taxa (cobrada) sem a despesa e a receita do mesmo valor, contando os ajustes de mês fechado. A taxa fixa dispensada não entra: a despesa é cancelada, e o pago vira crédito;
  - o pagamento da conta de taxa (pago) sem o caixa. A compensação de crédito não entra, porque não tem caixa.
- **Onde vale:** em toda unidade com conta Asaas ativa ou com a cobrança mensal ligada, em qualquer mês.
- **O resto** é o comportamento das outras divergências: ela fecha sozinha, e o Financeiro ou o Admin ignoram com motivo.
- **Provada plantando o defeito:**
  - o ensaio da 4021a deu 31/31;
  - quebrado (a rotina sem a conferência do razão), ele reprova as 3 novas;
  - as quebras antigas continuam reprovando.
- **Na produção, a conferência da 4021a fica** `tabelas_novas 2 · funcoes_novas 9 · divergencias 0`.
- **Rodada na produção pelo dono em 17/11/2026,** depois da 4021, e a conferência bateu: `2 · 9 · 0`. Desfazer: `docs/asaas/desfazer-4021a.sql`.
- **Publicado (17/11/2026):** com o "pode" do dono, o código da 4018c, da 4020a, da 4021 e da 4021a subiu na 0.481.0 (`main` c1996b75). Conferido de fora: as portas novas barram quem não está logado (401) e as tabelas novas não mostram nada a ele.

### 20.18 O teste do dono (17/11/2026, v0.462.0): achados e correções (core 0.462.1)

1. **"Caixa diferente" de −R$ 800,00 em Londrina, 10/2026:**
   - **Não foi falha da baixa.** A baixa lançou os dois caixas: R$ 800,00 da unidade (`payable_cash`) e R$ 800,00 da franqueadora (`receipt_cash`).
   - **A causa:** a cobrança de exemplo foi paga antes de existir o vínculo de cada pagamento com o lote (`payable_payments.franchise_batch_id`, criado no ensaio da 4021a). A conferência não achou o vínculo.
   - **A correção:** a 4021 liga ao lote os pagamentos já feitos (pela unidade, pela referência e pela data). No treino, a divergência fechou sozinha.
2. **Fixas de Cambé dando "falta o valor":**
   - **O acordo de Cambé** (R$ 250,00 e R$ 350,00) foi gravado em 13/11 na clínica **da franqueadora**, não em Cambé.
   - **O defeito** é de Financeiro › Taxas da rede (FIN8.1, também na produção): entrando pela franqueadora, a caixa mostrava a 1ª unidade, mas a tela gravava na clínica ativa.
   - **Corrigido:** a unidade padrão agora é a mesma que a caixa mostra. No treino, o acordo foi movido para Cambé.
   - **Consulta só de leitura para a produção:** `docs/asaas/levantamento-acordo-na-franqueadora.sql`.
   - **Rodada na produção pelo dono em 17/11/2026:** "Success. No rows returned". Nenhum acordo gravado na clínica da franqueadora; nada a corrigir.
3. **As fixas do mês corrente:** elas só ganham a conta a pagar no dia 1º (ou na prévia). Agora a Conferência mostra a taxa fixa **prevista** (o valor da Central) até a conta nascer, e a tela diz isso.
4. **"Gerar taxas fixas do mês":**
   - **Ele fica:** não gera em dobro (uma conta por unidade, taxa e mês).
   - **A correção:** antes, ele reabriria uma conta **cancelada à mão** (como as de outubro e novembro da produção). Agora a conta cancelada à mão não volta sozinha, nem pelo botão, nem pela apuração; só a cancelada pela própria apuração ("Sem valor apurado no mês") é refeita.
5. **Dois vencimentos:**
   - **Com a cobrança mensal ligada na unidade** (do 1º mês em diante), a conta de cada taxa vence no dia da cobrança mensal.
   - **O "vence dia" de cada taxa** vale só sem ela. A tela de Taxas da rede diz isso.
6. **O aviso da unidade errada:** a caixa de escolha abre na unidade mostrada; o saldo anterior mostra o nome e o que falta **daquela** unidade; trocar a unidade abre o saldo dela.
7. **O texto do saldo mínimo:** "sem saldo, o Asaas recusa o estorno" (não "fica negativa").

**As correções 2 e 4 na produção, separadas (pedido do dono, 17/11/2026):**
- **A entrega:** a migração `4018b_asa3_conta_cancelada_a_mao.sql` e a tela de Taxas da rede, na 0.472.1, feita a partir do `main`, sem a cobrança mensal.
- **A produção:** o dono rodou a 4018b, e a conferência bateu (`true | 8`). Depois o `main` foi publicado, e a produção mostra 0.472.1.
- **Conferido de fora:** a função barra quem não está logado.
- **A 4021:** ela redefine a mesma função com a mesma trava.

**O teste de ponta a ponta em Cambé, 10/2026 (17/11/2026), pelas telas do projeto de teste:**
1. **A prévia:** 14 linhas, R$ 727,28, conferida linha a linha pelo dono. O Admin não contesta, e aprovar antes da conferência é recusado.
2. **O Gerente de Cambé** (pela tela):
   - vê só Cambé;
   - contestou "Royalty · Maquininha · 20/10" (R$ 16,46);
   - o "Conferi" foi recusado com a contestação aberta.
3. **O dono aceitou a contestação:** a linha foi dispensada, e o total caiu para R$ 710,82. Depois o Gerente conferiu.
4. **O dono aprovou e emitiu**, na caixa de confirmação nova: vencimento 25/11/2026, aviso para `financeiro.cambe@example.com`.
5. **O pagamento simulado no sandbox:**
   - a baixa veio pelo aviso do Asaas, e a cobrança ficou liquidada;
   - o caixa da unidade e o da franqueadora deram R$ 710,82 cada;
   - a tarifa (R$ 1,99) ficou com a franqueadora;
   - as seis contas de taxa de outubro ficaram pagas;
   - a conferência de outubro fecha em R$ 0,00, sem divergência.

**Dois achados no caminho:**
- **No treino, a 4018b tinha sido aplicada depois da 4021**, e a função das contas de taxa voltou à versão sem a dispensa. Na produção, a ordem é a certa: a 4018b já, a 4021 depois, e a 4021 traz as duas regras. Reaplicada a 4021 no treino.
- **A conta de taxa reduzida depois de paga ficava "parcial":** a situação não acompanhava o valor. Corrigido na 4021: a situação é recalculada pelo pago, e o ensaio confere (parcial ao ganhar uma linha, paga ao dispensá-la).

**O teste de papéis:**
- **Pela API:** `scripts/asaas-teste-papeis-cobranca-mensal.mjs --confirmar`, 14/14.
  - O Gerente lê e contesta só a própria unidade, mas não aprova nem decide.
  - Dentista, Planner, ASB, TSB, SDR e Recepcionista não veem a lista, o demonstrativo, a conferência, as tabelas nem a cobrança, e não contestam.
- **Pela tela:** no `e2e-publicado/conferencia-4021.spec.ts`.

**O treino preparado para o teste de ponta a ponta,** em Cambé (`scripts/asaas-preparar-teste-cobranca-mensal.mjs`):
- **O que foi criado:**
  - um CNPJ de exemplo;
  - o e-mail `financeiro.cambe@example.com`;
  - o 1º mês = 10/2026;
  - o Gerente de teste também Gerente de Cambé;
  - três recebimentos à mão em 20/10/2026: dinheiro (CBE-00055), maquininha e depósito (CBE-00033).
- **A prévia de outubro** (conferida num ensaio desfeito): tecnologia R$ 250,00, SDR R$ 350,00 e 12 linhas "a cobrar" com a origem e o paciente. Total R$ 727,28.
- **O pagamento:** simulado por `scripts/asaas-sandbox-pagar-cobranca-mensal.mjs "Risarte Cambé - Centro" --confirmar`.

## 21. ASA7 — As peças que preparam o piloto: PLANO (17/11/2026; APROVADO em 17/11/2026, com a decisão 1 trocada para (b) e quatro acréscimos — 21.6 e 21.7; CONSTRUÇÃO AUTORIZADA)

**O que entra:** só o que pode ser construído e provado no **sandbox**, antes de qualquer chave de produção. A chave de produção, o interruptor ligado e a primeira unidade de verdade **não entram**: cada um espera a sua aprovação, na hora.

### 21.1 O que já existe

- **A trava de produção** (4000): o banco recusa conta `production` enquanto `gateway_settings.production_enabled` for falso. **Não há função que ligue.** O cliente recusa uma chave de produção numa conta sandbox.
- **A prontidão por unidade** (4002, 4009): conta validada, walletId, tarifas, webhook ativo, chave Pix, antecipação desligada, split habilitado, termo registrado e "Pronta para cobrar".
- **O monitor da fila** (4005): a rotina diária confere se o Asaas pausou os avisos de alguma conta e avisa o Admin Master. **Está pronto.**
- **A conferência das taxas da rede** (4021a). Ela **não** compara as cobranças dos pacientes com o Asaas.

### 21.2 As peças (migração 4022)

1. **O interruptor de produção.**
   - Fica na aba Conta e tarifas (rede). Só o Admin Master liga, com o motivo e a confirmação reforçada; desligar volta à trava.
   - **Ligar não liga nenhuma unidade.** Cada unidade continua precisando da própria conta de produção, da prontidão completa e do "Pronta para cobrar".
   - **Construído desligado:** no treino, a prova liga e desliga numa transação desfeita. Na produção, ninguém liga sem o seu "pode".
2. **A marca do débito desabilitado** (19.37, item 2, já aprovada). Um item novo da prontidão, marcado pelo Admin Master com a data: "Desabilitei o débito no painel do Asaas da unidade (Minha conta › Configurações › Configurações do sistema)". Sem ela, a unidade sai da prontidão.
3. **O levantamento da unidade antes de ligar** (19.34.10).
   - Um botão na Central da unidade (Admin Master): "Levantar o que já existe no Asaas desta conta". Ele só lê, pela chave do Vault.
   - **O que conta:** as cobranças em aberto, os parcelamentos e as assinaturas ativas sem a referência do riSZon, com o total e os 20 mais antigos.
   - O resultado fica gravado com a data e alimenta o tamanho real da 4019 e da 4019b.
4. **A conciliação diária das cobranças** (a regra técnica da seção 7, "Conciliação diária", que ainda não existe).
   - Toda noite, em cada conta ativa, o riSZon lê no Asaas as cobranças **criadas, pagas ou mudadas nos últimos 3 dias** e compara com o riSZon.
   - **As divergências:**
     - paga no Asaas e aberta no riSZon (o aviso não chegou);
     - valor ou situação diferentes;
     - cancelada de um lado só;
     - cobrança do riSZon que não existe no Asaas;
     - cobrança nova no Asaas sem a referência do riSZon (criada no painel).
   - **O comportamento é o da 4021a:** cada divergência fecha sozinha quando o problema some, e só o Financeiro ou o Admin ignora, com motivo.
   - **Nada é baixado sozinho:** a divergência mostra o caminho (reprocessar o aviso ou conferir no painel).
5. **Copiar de outra unidade** (9.1).
   - Na Central da unidade nova, o Admin Master escolhe a unidade de origem e marca os blocos. **Construído (18/11/2026): só dois blocos, Comercial e Financeiro** (o Financeiro leva a multa e os juros da unidade). A régua e a maquininha ficaram fora (21.8, item 4).
   - A tela mostra cada valor que vai ser copiado antes de gravar, e o histórico registra "copiado de …".
   - **Nunca copia:** a conta Asaas, a chave, o walletId, os termos, as marcas da prontidão, as taxas da franquia e a cobrança mensal (são do contrato de cada unidade, 20.15.6).
6. **O roteiro da homologação** (documento, sem código): `docs/asaas/roteiro-homologacao.md`, com tudo o que só a produção prova, cada item com o valor mínimo, quem faz e como desfazer:
   - o split real com valores mínimos;
   - o envio por WhatsApp;
   - a recusa do cartão pelo banco emissor;
   - o PDF do boleto sem login;
   - o token de ações críticas no estorno do cartão;
   - a repartição do estorno do parcelado;
   - o parcial do cartão no dia seguinte;
   - a mensageria no parcelado;
   - a tokenização, para a ASA4B.

   Junto vai o passo a passo de ligar a primeira unidade, com o risco e como desfazer em cada passo (ajuste G).

### 21.3 Decisões para o dono

1. **O interruptor:**
   - (a) liga só o Admin Master, com motivo, e cada unidade continua precisando da própria prontidão (recomendado);
   - (b) além disso, ele só liga quando todas as migrações do Asaas estiverem na produção.
2. **O levantamento:**
   - (a) obrigatório: sem ele, a unidade não fica "Pronta para cobrar" (recomendado);
   - (b) opcional, só informativo.
3. **A conciliação diária:**
   - (a) toda noite, olhando 3 dias para trás, numa aba "Divergências com o Asaas" do Painel de cobranças, e um resumo por dia ao Financeiro só quando aparecer divergência nova (recomendado);
   - (b) só o painel, sem aviso.
4. **Quem vê a conciliação:**
   - (a) o Financeiro da Franqueadora e o Admin Master veem tudo; o Gerente e o franqueado veem só a própria unidade, sem ignorar (recomendado);
   - (b) só o Financeiro e o Admin.
5. **Copiar de outra unidade:**
   - (a) só os blocos de 21.2, item 5, nunca as taxas (recomendado);
   - (b) também as taxas da franquia, marcadas "copiado de …, conferir".
6. **A lista de IPs autorizados** (decisão de custo, antes das chaves de produção):
   - (a) continua desligada, sem IP fixo (recomendado enquanto não houver IP fixo);
   - (b) contratar o IP fixo da Vercel (US$ 100/mês) só no projeto de produção, e ligar a lista depois de conferir.

### 21.4 A prova

- **O ensaio quebrado:**
  - o interruptor fica desligado depois do ensaio;
  - o débito sem marca derruba a prontidão;
  - a cópia não leva o que não deve;
  - as divergências da conciliação nascem e fecham.
- **O sandbox:**
  - o levantamento em Londrina e Cambé;
  - a conciliação com um pagamento feito pelo painel do sandbox, sem o aviso.

### 21.5 Tamanho

- **A migração:** uma, a 4022.
- **O servidor:** duas leituras novas do Asaas: a lista de cobranças por data e a lista de assinaturas e parcelamentos.
- **A tela:** a aba das divergências, o botão do levantamento, a cópia e o interruptor.
- **O documento:** o roteiro da homologação.
- **Depois dela:** a 4019 e a 4019b, ajustadas pelo levantamento, e então o piloto em Londrina.

### 21.6 Aprovação (17/11/2026)

O dono aprovou o plano com as recomendações **1a, 2a, 3a, 4a, 5a e 6a**:
1. O interruptor: liga só o Admin Master, com motivo; cada unidade continua precisando da própria prontidão.
2. O levantamento é obrigatório: sem ele, a unidade não fica "Pronta para cobrar".
3. A conciliação diária: toda noite, 3 dias para trás, na aba "Divergências com o Asaas" do Painel de cobranças; um resumo por dia ao Financeiro só quando aparecer divergência nova.
4. Quem vê: o Financeiro da Franqueadora e o Admin Master veem tudo; o Gerente e o franqueado, só a própria unidade, sem ignorar.
5. Copiar de outra unidade: só os blocos de 21.2, item 5; nunca as taxas.
6. A lista de IPs autorizados continua desligada, sem IP fixo.

### 21.7 A troca e os acréscimos do dono (17/11/2026), antes de codificar

**1. A decisão 1 passa a ser (b):**
- O interruptor de produção só o Admin Master liga, com motivo.
- **E só quando todas as migrações do Asaas estiverem na produção.**
- A tela mostra a lista das migrações do Asaas, cada uma com "na produção" ou "falta". O banco confere cada uma pela marca que ela deixa (a função ou a tabela que ela cria), não por uma lista digitada.
- Com alguma faltando, o botão fica desabilitado, e o motivo fica escrito ao lado.

**2. A chave de produção com permissões mínimas** (compensa a lista de IPs desligada).

O que o Asaas permite ([Gerenciamento de permissões de chaves de API](https://docs.asaas.com/docs/gerenciamento-de-permissões-de-chaves-de-api), lido em 17/11/2026):
- **Permissão por recurso:** cada chave tem uma lista de permissões, uma por recurso, com o nível "só ler" (READ) ou "ler e escrever" (READ_WRITE).
  - Há recursos próprios para transferências (TRANSFER), Pix enviado (PIX_TRANSACTION), pagamento de contas (BILL), QR Code pago (PIX_DEBIT), recarga de celular, antecipação, subcontas etc.
  - **Não há permissão separada de "saque":** o saque é a transferência.
- **Onde se define:** a chave da conta é criada no painel web (Integrações › Chaves de API), só por administrador, e as permissões são definidas nessa criação ou na edição.
  - Nas subcontas, as permissões também são definidas pela API.
- **⚠️ Sem as permissões definidas, a chave nasce com tudo em "ler e escrever".** O Asaas diz que definir as permissões poderá se tornar obrigatório.
- **Pedido fora da permissão:** o Asaas recusa com 403 `insufficient_permission` e diz qual permissão faltou.
- **Ler as permissões de uma chave:** a documentação não mostra nenhuma forma de a chave ler as próprias permissões. Por isso, a conferência é pela recusa (abaixo).

**A chave de cada unidade terá só o que o riSZon usa** (tirado das chamadas que o código faz hoje):

| Recurso | Nível | Para quê |
|---|---|---|
| Clientes (CUSTOMER) | ler e escrever | o pagador |
| Notificações (CUSTOMER_NOTIFICATION) | ler e escrever | a régua de avisos |
| Cobranças (PAYMENT) | ler e escrever | emitir, cancelar, ler, boleto, Pix e linha digitável |
| Estornos (PAYMENT_REFUND) | ler e escrever | o estorno total e o parcial |
| Parcelamentos (INSTALLMENT) | ler e escrever | o cartão parcelado |
| Chargeback (CHARGEBACK) | só ler | a contestação |
| Chaves Pix (PIX_ADDRESS_KEY) | só ler | a prontidão (chave Pix cadastrada) |
| Config. de antecipação (ANTICIPATION_CONFIG) | só ler | a prontidão (antecipação desligada) |
| Extrato e saldo (FINANCIAL_TRANSACTION) | só ler | o saldo antes do estorno |
| Dados da conta (ACCOUNT_INFO) | só ler | o walletId, as tarifas e a situação da conta |
| Webhooks (WEBHOOK) | ler e escrever | o aviso do Asaas |

- **Sem nenhuma permissão** (nem ler): transferências, Pix enviado, pagamento de contas, QR Code pago, recarga, antecipação, subcontas, garantia, Serasa, notas fiscais e o resto.
- **Assinaturas e cartão (tokenização)** entram só com a ASA4B. **Notas fiscais** entram só com a ASA8. Cada uma com a sua aprovação.

**Na prontidão da unidade** (item obrigatório):
- O Admin Master marca "A chave foi criada com as permissões mínimas", com a data.
- O riSZon confere sozinho, só com leituras e sem mexer em nada: ele pede ao Asaas a lista de transferências, a de Pix enviados e a de contas pagas. **As três têm de ser recusadas por falta de permissão (403).**
  - Se alguma responde, a chave tem permissão demais, e a unidade sai da prontidão.
- A conferência roda ao gravar a chave e na verificação semanal das contas.

**Na homologação:** a mesma prova na chave de produção, antes da primeira cobrança.

**A prova no sandbox precisa de uma chave nova com as permissões mínimas** (numa subconta de teste). **Criar a chave é com a sua aprovação na hora.**

Se o Asaas não respeitar a restrição na produção (por exemplo, a chave responder à lista de transferências), eu te aviso, e você reavalia o IP fixo antes do piloto.

**3. A conciliação diária, mais a varredura semanal.**

**Toda noite** (os 3 dias para trás), em cada conta ativa:
- a lista das cobranças **criadas** nos 3 dias e a das **pagas** nos 3 dias (o Asaas não tem filtro por "alterada");
- e a leitura uma a uma das cobranças do riSZon que mudaram nos 3 dias e não apareceram nas listas (as canceladas de um lado só).

**Toda semana:** todas as cobranças **em aberto** de cada conta ativa (aguardando pagamento, vencidas e confirmadas ainda não recebidas), comparadas com o riSZon. Isso acha o que os 3 dias não alcançam.

**O custo em chamadas** (o Asaas lista até 100 por página; o limite é de 25.000 chamadas a cada 12 horas, **por conta**):

| Rotina | Unidade pequena (300 em aberto, 30 novas e 30 pagas em 3 dias) | Unidade grande (3.000 em aberto, 300 novas e 300 pagas em 3 dias) |
|---|---|---|
| Diária | ~3 a 5 chamadas | ~8 a 15 chamadas |
| Semanal | ~5 chamadas | ~35 chamadas |
| Uso do limite de 12 h da conta | **< 0,1%** | **< 0,2%** |

- A cota é de cada conta. As rotinas das unidades não somam no limite da raiz. A raiz faz só a conciliação das cobranças mensais da rede.
- As rotinas rodam uma conta por vez, longe do limite de 50 leituras ao mesmo tempo.
- **O Asaas pede que não se acompanhe a situação consultando a API, e sim pelos avisos.** As rotinas não fazem isso: são uma conferência por noite e uma por semana, e os avisos continuam sendo o caminho principal.

**4. A prontidão da rede**, conferida antes de o interruptor ligar (com qualquer item faltando, o interruptor não liga):
1. **A confirmação por escrito do Asaas** sobre o uso da chave da unidade pela franqueadora.
   - O Admin Master **anexa o documento** (PDF ou imagem), que fica numa pasta privada, com a data e quem anexou.
   - Sem o anexo, falta o item.
2. **O saldo mínimo da franqueadora definido** na Central (o campo que já existe, 19.37). Em branco, falta.
3. **As permissões de cobrança na matriz: ver, emitir e cancelar para o Gerente; ver e emitir para a Recepção** (cinco marcas; decisão do dono em 18/11/2026, 21.8 item 2). O riSZon confere a matriz, e falta o item se alguma das cinco não estiver liberada. *(Antes: seis marcas, com cancelar para a Recepção. O banco nunca aceitou a Recepção no cancelar, desde a 4004.)*
4. **O termo de privacidade publicado**: a declaração que já existe (4007), com a data. Sem ela, falta.
5. **Todas as migrações do Asaas na produção** (item 1 acima).

**5. O roteiro da homologação ganha:**
- **Desligar uma unidade no meio do piloto:**
  - o passo a passo (a chave das cobranças automáticas e das mensalidades desligada, depois o "Pronta para cobrar" retirado);
  - o que acontece com as cobranças já emitidas: continuam valendo no Asaas, os avisos continuam chegando e dando baixa, e nenhuma nova é emitida;
  - os boletos na mão dos pacientes continuam pagáveis e dão baixa;
  - como cancelar em lote, se a decisão for parar tudo, com o aviso ao paciente.
- **O estorno recusado por falta de saldo da franqueadora:** a mensagem da unidade, o aviso ao Financeiro e a liberação quando o saldo volta (19.37.5).
- **O boleto cancelado e pago mesmo assim:** o alerta, e o caminho de devolver ou aceitar (4015).
- **O limite diário de criação de cobranças:** quanto a conta aceita por dia (`/payments/limits`), o que a tela mostra perto do limite, e o que acontece com a emissão em lote quando o limite acaba.

**O resto do plano (21.2) continua como aprovado:** o levantamento obrigatório (2a), a conciliação com resumo diário (3a), quem vê (4a), a cópia sem as taxas (5a) e a lista de IPs desligada (6a).

### 21.8 A construção (18/11/2026) e as decisões do dono

**Situação:** a 4022 está construída e no banco de treino (conferência `3 tabelas · produção desligada · 0 migrações faltando · 11 itens`). Não está na produção.

**1. As provas**
- **Ensaio** `scripts/asaas-ensaio-4022-pecas-do-piloto.mjs`: **59/59** no treino, numa transação desfeita.
  - Provado quebrando: `interruptor` (3 reprovam), `prontidao` (1), `fecha` (1) e `copia` (1).
  - **A trava do treino:** o ensaio desliga gatilhos (`session_replication_role`) para transformar uma conta de sandbox em conta de produção. Por isso ele confere, antes de gravar qualquer coisa, que os dois endereços (o da API e o do banco) são do projeto de treino (`bsnptybalszjjbhxeejo`). Depois de conectar, confere que o banco tem os quatro perfis de teste e nenhuma conta de produção. Qualquer outro banco é recusado (saída 3), sem tocar em nada.
- **Sandbox** (`asaas-4022-pecas-do-piloto.integracao.test.ts`, 18/11/2026):
  - **O levantamento:** Londrina tem 8 cobranças em aberto fora do riSZon (R$ 345,00), 26 parcelamentos e nenhuma assinatura. Cambé não tem nada. 4 chamadas por conta.
  - **A conciliação com o pagamento sem o aviso:** a fila de avisos de Londrina foi pausada no Asaas. Uma cobrança do riSZon foi recebida em dinheiro pelo Asaas (o que o painel faz), e outra foi criada direto no Asaas.
    - Sem o aviso, a cobrança continuou "vencida" no riSZon. A conciliação achou "paga no Asaas" e "criada fora do riSZon" (25 chamadas) e não baixou nada.
    - Com a fila reativada, o Asaas reenviou o aviso, e a cobrança foi liquidada em 5 s. A de fora foi apagada. Na rodada seguinte, as duas divergências fecharam sozinhas.
- **Três defeitos achados pelo ensaio e corrigidos na migração:**
  - o nome `sort_order` ambíguo (a leitura do interruptor quebrava para todos);
  - o teto `_gateway_cap_ceiling`, que não cobre as permissões de cobrança e zerava os papéis (o item nunca passava);
  - a lista da cópia (`malformed array literal`).
- **Dois defeitos achados pela prova no sandbox e corrigidos:**
  - **A divergência que não fechava:** a rodada só conferia o que voltava nas listas, e a cobrança apagada no painel não volta. Agora cada rodada relê, uma a uma, as cobranças das divergências abertas ou ignoradas (até 200).
  - **O falso "valor diferente":** depois de paga, o Asaas grava o valor com o desconto de pontualidade (R$ 176,00 vira R$ 167,20). O valor agora só se compara com as duas pontas em aberto. O recebido de verdade já é conferido pela baixa. Teste novo: `asaas-conciliacao-regras.test.ts`.

**2. A Recepção não cancela cobrança à mão** (decisão do dono, 18/11/2026)
- O banco continua como está desde a 4004: cancelam o Admin Master, o Financeiro da Franqueadora e o Gerente (`_charge_can('cancel')`).
- **O cancelamento automático continua valendo para a Recepção.** Na baixa em dinheiro, a trava da 4004 recusa a baixa manual enquanto o boleto está ativo (`CHARGE_IN_GATEWAY`). O "Recebeu no balcão" cancela o boleto pelo caminho `counter` (quem recebe pagamento, `can_receive_payment`: Gerente e Recepção) e libera a baixa. No aplicativo, esse caminho exige só "ver cobranças". **Provado no ensaio:** a Recepção é recusada no cancelar e passa no balcão, o Gerente passa no cancelar, e a baixa manual com o boleto ativo é barrada.
- **A prontidão da rede passa a exigir cinco marcas** (21.7, item 4).
- **O Painel de permissões não oferece marca que o banco recusa.** Cada permissão pode ter um **teto do banco** (`teto` em `src/lib/permissions.ts`):
  - a visão por função não lista a permissão;
  - a visão por permissão diz "o banco não aceita esta permissão para: …";
  - a grade mostra "—";
  - a gravação descarta o papel fora do teto e registra isso na auditoria.
- **Os tetos gravados**, iguais às guardas do banco e presos por um teste (`permissoes-teto-do-banco.test.ts`):

| Permissão | O banco aceita |
|---|---|
| Central de Configuração | Gerente, Financeiro |
| Central: gravar a chave | só o Gerente |
| Cobranças: emitir | Gerente, Recepção, Financeiro |
| Cobranças: cancelar | Gerente, Financeiro |
| Selo "Em atraso" | Gerente, Franqueado, Recepção, Consultor, Assistente comercial, Financeiro |
| Painel de cobranças | Gerente, Franqueado, Financeiro |
| Estorno | Franqueado, Gerente |
| Repasses da franquia | Gerente, Franqueado, Financeiro |

- "Cobranças: ver" não tem teto: segue quem lê a parcela.
- **Na matriz da produção** (lida pela cópia do treino em 18/11): nenhuma marca do Asaas fora do teto. As três de cobrança ainda não estão dadas a ninguém.
- **As outras permissões** que dependem do banco também têm tetos (Dívidas, Financeiro, Estoque, Compras, Ortodontia, Metas e Rita). O levantamento está no relatório de 18/11. Elas ainda não têm o `teto` gravado: aguarda a decisão do dono.

**3. Os 11 itens da prontidão da unidade**
1. conta validada; 2. walletId; 3. webhook ativo; 4. tarifas lidas; 5. chave Pix; 6. split habilitado; 7. termo registrado; 8. antecipação automática desligada; 9. **débito desabilitado** (novo); 10. **chave com as permissões mínimas** (novo; só na produção); 11. **levantamento feito** (novo; não vale para a franqueadora).

**4. Copiar de outra unidade: só Comercial e Financeiro** (com a multa e os juros)
- **A régua ficou fora** porque não é da unidade. As regras de aviso (`gateway_notification_rules`) e o termo de privacidade valem para a rede inteira, então não há nada da unidade para copiar.
- **A maquininha ficou fora** porque é o contrato de cada unidade. As adquirentes, as taxas e a padrão de cada unidade (`card_acquirers`, `card_acquirer_clinics`) são do credenciamento dela. Copiar levaria as taxas de outro contrato para o fechamento da unidade nova.
- **Nunca copia:** a conta Asaas e a chave, os termos, as marcas da prontidão, as taxas da franquia, a cobrança mensal e a maquininha.

**5. O teste pelas telas** (projeto de teste, construída como 0.482.0 e publicada como 0.484.0, com o dono logado; 18/11/2026)
- **Central › Rede › Conta e tarifas:** o interruptor está desligado, e o botão "Ligar a produção" fica desabilitado enquanto falta a prontidão da rede (2 itens: a confirmação do Asaas e as cinco marcas). As 28 migrações aparecem "neste banco". O quadro "Antes de ligar" da franqueadora mostra só a chave (no sandbox, não se aplica).
- **Central › Londrina:** o quadro "Antes de ligar" mostra o débito faltando e o levantamento feito (8 cobranças, R$ 345,00; 26 parcelamentos). A cópia mostra a prévia dos dois lados, e "Copiar" só se habilita com um bloco marcado.
- **Painel de cobranças › Divergências com o Asaas:** as divergências de Londrina, com o caminho de cada uma e os botões "Ver a ficha" e "Ignorar".
- **Admin › Permissões:**
  - na visão por função, a Recepcionista não tem "Cobranças: cancelar";
  - na visão por permissão, "Cobranças: cancelar" oferece só o Gerente e o Financeiro e lista as outras 13 funções em "o banco não aceita";
  - na grade, essas funções aparecem com "—".
- **Três defeitos de apresentação, corrigidos:**
  - a prontidão da rede listava o nome técnico da permissão (`acao.cobranca.ver · Gerente`), e agora usa o nome da tela;
  - o detalhe da divergência vinha cru (`asaas: CONFIRMED, criada: 2026-11-16, referencia: null`), e agora vem em palavras;
  - a tela citava números de migração ("4019"), e agora não cita mais.
- **Os dois falsos "valor diferente"** fecharam sozinhos na rodada seguinte, com a regra corrigida.
- **⚠️ Um efeito da 4022 que precisa de decisão antes da produção:** com os itens novos, toda unidade marcada como "Pronta para cobrar" perde a marca até ter o débito marcado e o levantamento feito. No treino, Londrina perdeu a marca às 11:09.

**6. O que falta**
- O teste do dono pelas telas, no projeto de teste.
- A 4022 na produção, só com o "pode".
- Ligar o interruptor, só com a prontidão da rede completa e o "pode".
- O roteiro da homologação: `docs/asaas/roteiro-homologacao.md`.

## 22. ASA5 — O Risarte Empresarial pelo Asaas: CONSTRUÍDA (18/11/2026; plano e decisões aprovados; ver 22.9)

**O que é:** as empresas do Empresarial passam a ser cobradas pelo Asaas, com a baixa pelo aviso do Asaas. A geração das cobranças continua como hoje (na ficha da empresa e no lote).
- **A mensalidade** sai pela conta raiz da franqueadora, com o split para a RisLife na origem.
- **A implantação** (decisão do dono, 18/11/2026) é **faturada pela RisLife**: sai na **conta Asaas da própria RisLife**, operada pelo riSZon como a conta de uma unidade, e a RisLife recebe 100% direto, **sem split** (ver 22.3, decisão 1).

### 22.1 O que já existe (levantado em 18/11/2026, com a sessão do Empresarial)

- **O Empresarial (schema `empresarial`):**
  - `adhesion_billing` é a cobrança. `billing_type` é IMPLANTATION ou MONTHLY, com `total_amount_cents`, `due_date`, `status` (PENDING, PAID ou OVERDUE) e o cancelamento e o estorno em colunas próprias.
  - **O pagador** é a empresa (`company_documents`: CNPJ, CPF, CAEPF, CNO ou NIF; com `billing_model = 'por_cnpj'`, sai um boleto por documento). **Desde a 1049**, os dependentes podem ser cobrados à parte (`employee_id`, `payer_name`, `payer_document`), no CPF do titular ou de outro pagador.
  - **A geração é manual:**
    - `generateBilling` na ficha da empresa;
    - `gerarMensalidadesEmLote` na tela de cobranças;
    - os dois usam a conta por vidas `computeMonthlyBreakdown`.
    - Não há rotina mensal.
  - **A baixa é manual:** `settle_billing`, porta sobre `_settle_billing_raw` (1041). Ela calcula o split **sobre o total**, tira a suspensão e dispara três gatilhos: o razão (1040), quem baixou (1043) e o início do contrato no 1º pagamento (1044). Aceita chamada sem usuário (o caminho do aviso).
  - **O razão (1040):**
    - só a mensalidade paga entra: a receita bruta na franqueadora e a parte da RisLife como custo;
    - **`split_at_source = true`** (a marca do Asaas): o custo nasce quitado;
    - **`split_at_source = false`**: o custo vira conta a pagar à RisLife, sem fornecedor ligado;
    - a implantação fica fora do razão (100% RisLife).
  - **`split_rules`:** padrão da rede e exceção por empresa. No treino, implantação 100% RisLife e mensalidade 50% RisLife.
  - **Atraso:** o pg_cron `empresarial_overdue` (04:00) marca OVERDUE pelo vencimento e suspende a empresa com mais de 5 dias.
  - **A implantação paga no funil** (`post_lead_implantation`) nasce já paga: o dinheiro entrou fora.
  - **Quem cuida das cobranças:** `empresarial.pode('acao.empresarial.cobrancas')`, isto é, a equipe e o Financeiro da Franqueadora, e o Admin Master.
- **O legado do Asaas no Empresarial (nunca usado):**
  - `src/lib/empresarial/asaas.ts`: só `isAsaasConfigured()` é usada, para um aviso em duas telas; `createAsaasCharge` nunca é chamada;
  - a Edge Function `supabase/functions/asaas-webhook`: nada a chama, e em 03/11 ela não estava publicada;
  - a tabela `asaas_webhook_events` e a coluna `adhesion_billing.asaas_billing_id`, vazias no treino.
- **A integração nova já prevê o Empresarial:**
  - em `charges`, as origens `corporate_implementation` e `corporate_monthly` e o pagador `company`;
  - em `gateway_customers`, o dono `company`;
  - a conta raiz da franqueadora;
  - as carteiras de repasse (a RisLife Teste no sandbox);
  - o registro de origens da 4018 (`charge_source_types`: as funções de vencimento, dados, baixa, atraso e visibilidade);
  - a conciliação da 4022 (a conta raiz entra sozinha).

### 22.2 As peças (migração 4023 e telas do Empresarial)

0. **A conta Asaas da RisLife, vinculada** (decisão 1). A RisLife passa a ser uma conta **operada** pelo riSZon, como a de uma unidade, e não só uma carteira de repasse:
   - a RisLife gera a chave de API com as permissões mínimas (as mesmas das unidades) e assina o termo de autorização; a chave vai para o Vault;
   - o webhook dela é cadastrado pela API, com o endereço próprio (`webhook_ref`), e entra na fila de avisos como as outras contas;
   - a prontidão dela na Central: o débito desabilitado, a chave mínima, o webhook, a régua de avisos e o levantamento do que já existe (as mesmas marcas das unidades, sem as de cobrança da clínica);
   - o walletId sai da própria conta (a consulta da carteira com a chave dela): a carteira de repasse da mensalidade passa a ser a mesma conta;
   - hoje a conta `recipient` não tem clínica e não emite. A 4023 deixa uma conta `recipient` com chave emitir cobranças **só** da origem `corporate_implementation`.
1. **O Empresarial como origem do caminho comum** (`charge_source_types`). As duas origens apontam para `adhesion_billing.id`, uma cobrança no Asaas por linha:
   - **a mensalidade** (`corporate_monthly`) sai pela **conta raiz**, com a clínica da franqueadora; a baixa (`settle_fn`) liga `split_at_source = true` **antes** de chamar `empresarial.settle_billing`. Assim o custo da RisLife nasce quitado, e não vira conta a pagar;
   - **a implantação** (`corporate_implementation`) sai pela **conta da RisLife**, sem split. A baixa chama `empresarial.settle_billing` como hoje: a implantação já fica fora do razão da franqueadora (100% RisLife), e o início do contrato no 1º pagamento (1044) continua disparando;
   - o atraso e a visibilidade seguem a decisão 5.
2. **O pagador:** um cliente do Asaas por documento **em cada conta** (`gateway_customers`, dono `company`): a mesma empresa vira um cliente na conta da RisLife (implantação) e outro na conta raiz (mensalidade). Na cobrança à parte dos dependentes (1049), o cliente sai de `payer_document`/`payer_name`.
   - **A empresa recebe cobranças de dois emissores:** a implantação em nome da RisLife e as mensalidades em nome da franqueadora. A mensagem de boas-vindas e a régua avisam isso.
   - **A inclusão de dependentes segue a regra de hoje (1049, confirmada pelo dono em 18/11/2026).** Quem paga os dependentes é escolhido no titular e vale para todos os dependentes dele:
     - a **empresa**;
     - o **próprio titular**, no CPF dele;
     - **outro** pagador, com nome e CPF ou CNPJ.
   - **A cobrança vai ao mesmo pagador** tanto na implantação quanto na mensalidade dos dependentes:
     - a implantação dos dependentes incluídos sai na **conta da RisLife**;
     - a mensalidade sai na **conta raiz**, com o split;
     - quando quem paga não é a empresa, cada pagador recebe uma cobrança própria, no mesmo clique de hoje.
   - **O contato para os avisos do Asaas:**
     - empresa: o e-mail e o celular da empresa;
     - titular: o e-mail e o celular do titular (o celular é obrigatório no cadastro, e o e-mail não);
     - outro pagador: o e-mail e o celular novos do cadastro do titular (decisão 12).
   - **A régua de avisos ao pagador** é a da rede (4007).
3. **O split da mensalidade para a carteira da RisLife**, lido de `split_rules` (exceção da empresa, senão o padrão), na hora da emissão. A base segue a decisão 2. **A implantação não tem split.**
   - Se uma exceção de split der à RisLife **menos de 100% da implantação**, a emissão pelo Asaas é recusada para aquela empresa (a implantação dela continua manual) até o dono decidir. O levantamento mostra se isso existe.
4. **A emissão** (decisão 3): ao gerar a cobrança, na ficha ou no lote, ela sai no Asaas na hora, com o link, o boleto e o Pix na tela da empresa.
5. **As travas**, como as da 4004 para a parcela. Com cobrança ativa no Asaas:
   - editar o valor ou o vencimento, cancelar ou excluir a linha do Empresarial passa a **cancelar no Asaas primeiro**;
   - a baixa manual é recusada; o "recebeu por fora" cancela no Asaas e dá a baixa, como o balcão da 4004;
   - o estorno da cobrança paga sai **pelo Asaas** (o caminho da 4009 e da 4020a), na conta que emitiu:
     - a mensalidade: com a conferência do saldo da franqueadora **e da carteira da RisLife** (19.37: o saldo mínimo, o aviso e a conferência antes do pedido);
     - a implantação: na conta da RisLife, com a conferência do saldo dela. A franqueadora não entra.
6. **O Relatório detalhado do mês** (o pedido do dono de 15/11/2026; decisão 6): o relatório da aba Titulares, guardado como foto quando a mensalidade é gerada e enviado à empresa por link seguro, junto com o boleto.
7. **Ligar a rede inteira, com data de início** (decisão 7), na Central, aba Empresarial. As cobranças anteriores continuam manuais, e cada uma ganha o botão "Emitir no Asaas".
7b. **O funil e a inclusão de vidas** (decisão 8): a implantação do funil e a do termo de inclusão saem no Asaas, na conta da RisLife. `post_lead_implantation` deixa de criar a cobrança já paga quando o Asaas está ligado.
8. **Aposentar o legado:**
   - tirar o cliente antigo e a Edge Function do código;
   - trocar os dois avisos das telas;
   - ajustar o teste que lia a Edge Function (`webhook-asaas.test.ts`);
   - a tabela `asaas_webhook_events` e a coluna `asaas_billing_id` são apagadas, só se estiverem vazias (decisão 11);
   - **o dono confere no painel do Supabase** que a função `asaas-webhook` não está publicada na produção.
9. **A conta a pagar à RisLife que ainda nascer** (baixa manual, `split_at_source = false`) passa a apontar para o fornecedor RisLife. A duplicidade no cadastro de fornecedores é resolvida antes.
10. **A Central, aba Empresarial** (seção 9, já prevista):
    - os percentuais da RisLife e as exceções (hoje em `/empresarial/configuracoes`; a tela fica lá, e a Central mostra e leva a ela);
    - a conta da RisLife (vínculo, chave, webhook, prontidão) e a carteira dela;
    - o saldo mínimo da carteira.

### 22.3 Decisões do dono (18/11/2026)

Respondidas pelo dono em 18/11/2026, menos a 11, que espera a explicação do legado. O detalhe de cada opção está em `docs/asaas/decisoes-asa5.md`.

1. **A implantação é faturada pela RisLife,** na conta Asaas dela (peça 0). A RisLife recebe 100% direto, sem split. A pergunta 20 ao Asaas caiu.
   - **1.1 Os dois emissores (opção c):** a empresa fica sabendo **só pelo contrato**: a implantação vem da RisLife, e as mensalidades vêm da franqueadora. Nem a mensagem nem a descrição da cobrança explicam isso.
     - A cláusula entra no modelo de contrato do Empresarial. É combinada com a sessão do Empresarial, porque o contrato é dela.
     - **As empresas já cadastradas (dono, 18/11/2026: opção c):** nada é feito. Os contratos já assinados ficam como estão, sem aditivo nem comunicado. A mensalidade delas continua vindo da franqueadora; só uma implantação nova (a inclusão de vidas) sai em nome da RisLife.
2. **A tarifa da mensalidade (opção b):** a RisLife recebe **50% do valor depois da tarifa**, e a tarifa fica dividida entre as duas. É o split percentual puro do Asaas, sem compensação.
   - **Muda a D7** ("50% sobre o valor pago"): a D7 passa a dizer "50% do líquido".
   - O razão lança o que o Asaas repassou de fato.
   - A baixa manual (fora do Asaas, sem tarifa) continua com 50% do total.
3. **A emissão sai ao gerar a cobrança (opção a),** na ficha ou no lote, já com link, boleto e Pix.
4. **O pagador com CAEPF, CNO ou NIF:**
   - a cobrança sai no **CNPJ da matriz** (o documento principal da empresa, `company_documents.is_primary`);
   - sem matriz com CNPJ, sai no **CPF do responsável** (`responsible_cpf`);
   - sem nenhum dos dois, a emissão é recusada, e a tela diz o que falta no cadastro.
   - A descrição da cobrança cita o documento original (CAEPF, CNO ou NIF) a que ela se refere.
5. **Atraso e suspensão (opção c):**
   - a rotina do Empresarial continua marcando o atraso pelo vencimento e suspendendo depois de 5 dias;
   - o aviso de vencida do Asaas só confirma;
   - se os dois não baterem (a rotina diz vencida e o Asaas diz paga, ou o contrário), a conciliação da 4022 mostra a divergência nova "Atraso diferente no Empresarial".
6. **O relatório do mês:** é o **"Relatório detalhado"** que já existe na aba Titulares da empresa (`/empresarial/[companyId]/relatorio`: a empresa, os titulares e os dependentes). Ele vai à empresa **todo mês, junto com o boleto**:
   - uma foto do relatório é guardada quando a mensalidade é gerada, para mostrar o que foi cobrado naquele mês;
   - o link seguro vai na descrição da cobrança e na mensagem;
   - a página abre sem login, com código, e baixa em PDF.
7. **Ligar a rede inteira de uma vez (opção b):** um interruptor só, na Central (aba Empresarial), com a data de início.
   - Dali em diante, toda cobrança gerada sai no Asaas.
   - As cobranças em aberto de antes continuam manuais, e cada uma ganha o botão "Emitir no Asaas".
   - Ficam fora as empresas que não têm documento aceito (decisão 4).
   - **As empresas antigas e as novas emitem do mesmo jeito** depois da data de início. Na 1ª cobrança, o cliente do Asaas é criado sozinho.
   - **Antes de ligar,** a Central mostra a lista das empresas com pendência no cadastro (sem documento aceito, sem e-mail ou sem celular) para correção.
8. **A implantação vai pelo Asaas também no funil e na inclusão de vidas** (muda o que o plano dizia):
   - **No funil:** hoje o comercial registra que a implantação foi paga por fora, e `post_lead_implantation` cria a cobrança já paga. Com o Asaas ligado, o funil **emite a implantação na conta da RisLife**, e a baixa vem pelo aviso do Asaas. O fechamento do lead segue o fluxo do funil (combinado com a sessão do Empresarial).
   - **Na inclusão de titular ou dependente** (o termo de inclusão e a "implantação do acréscimo"): a cobrança sai no Asaas, na conta da RisLife, como qualquer implantação.
   - **O que já foi pago por fora antes de ligar** continua registrado como hoje.
9. **A regra própria abaixo de 100% na implantação acaba (opção b):** toda implantação vai 100% para a RisLife.
   - A 4023 trava o campo da implantação em 100% nas regras próprias.
   - A exceção existente é ajustada com o seu "pode" (o levantamento mostra quantas existem).
   - As regras próprias da mensalidade continuam.
10. **A conta a pagar à RisLife da baixa manual aponta para o fornecedor RisLife (opção a),** depois de resolver a duplicidade do cadastro.
12. **O contato do "outro pagador" dos dependentes (opção a, dono em 18/11/2026):**
   - o titular ganha os campos de e-mail e celular do outro pagador (`dependents_payer_email` e `dependents_payer_phone`), com pelo menos um dos dois obrigatório quando o pagador é "outro";
   - quem já está cadastrado como "outro" sem contato aparece na lista de pendências antes de ligar (decisão 7);
   - é uma mudança no schema do Empresarial (migração da faixa 10xx ou dentro da 4023): é combinada com a sessão do Empresarial antes.
11. **O legado sai inteiro (opção b):**
   - o cliente antigo (`src/lib/empresarial/asaas.ts`) e a Edge Function `asaas-webhook` saem do código;
   - os dois avisos das telas passam a ler a integração nova;
   - o teste `webhook-asaas.test.ts` é ajustado;
   - **a 4023 apaga a tabela `empresarial.asaas_webhook_events` e a coluna `adhesion_billing.asaas_billing_id`**, só se as duas estiverem vazias. A migração confere antes e para com erro se houver qualquer linha;
   - antes, o levantamento na produção mostra se estão vazias, e o dono confere no painel do Supabase que a função não está publicada.

### 22.4 O que depende de fora

- **O Asaas:** a confirmação por escrito do item A2 passa a citar também a conta da RisLife (outro CNPJ operado pela franqueadora). A pergunta 20 (split de 100%) caiu.
- **O contador:** o parecer sobre a mensalidade (a franqueadora emite e repassa 50% à RisLife) e a nota (ASA8). A implantação faturada pela RisLife simplifica: a nota é dela.
- **A RisLife:**
  - a conta Asaas dela na produção;
  - a chave de API com as permissões mínimas e o termo de autorização assinado;
  - o débito desabilitado no painel dela.
  - O walletId sai da própria conta, com a chave.

### 22.5 Com a sessão do Empresarial

- A 4023 cria funções no `public` e só **chama** as do Empresarial (`settle_billing`, `_settle_billing_raw`, `computeMonthlyBreakdown`). A trava em `adhesion_billing` é um gatilho novo, combinado antes.
- As telas do Empresarial que mudam: a ficha da empresa (aba cobranças), `cobrancas/` (lote e baixa), `configuracoes/` (aviso) e `relatorio/` (a lista do mês). **Cada uma é avisada à sessão do Empresarial antes**, porque `version.ts` e `ESTADO_DO_PROJETO.md` são compartilhados.

### 22.6 A prova

- **Ensaio no treino** (transação desfeita):
  - a emissão nas duas origens;
  - o pagador à parte dos dependentes;
  - a baixa pelo aviso com `split_at_source`, o razão, a suspensão tirada e o início do contrato;
  - as travas (editar, cancelar, excluir, baixa manual);
  - a lista congelada;
  - o legado aposentado;
  - tudo provado quebrando.
- **Sandbox:**
  - a conta da RisLife Teste vinculada com chave (se a de hoje for só carteira, o dono cria uma conta sandbox para ela);
  - uma implantação paga **na conta da RisLife Teste**, sem split, com a baixa e o início do contrato;
  - uma mensalidade paga **pela conta raiz**, com o split certo para a RisLife Teste;
  - uma cobrança à parte de dependentes, no CPF;
  - o estorno nas duas contas, com a conferência do saldo de cada uma;
  - o link da lista do mês.
- **O teste do dono** no projeto de teste.

### 22.7 Tamanho

Um pouco maior que a 4018: uma migração (4023), a conta da RisLife operada (o vínculo e a emissão por uma conta `recipient`), a troca nas telas de cobrança do Empresarial, a página da lista do mês e a aba Empresarial da Central.

### 22.8 Antes de aprovar

Rodar na produção `docs/asaas/levantamento-asa5.sql` (só lê). Ele traz:
- quantas empresas e cobranças existem;
- os documentos (se há CAEPF, CNO ou NIF);
- quem paga os dependentes;
- as exceções de split (e se alguma dá à RisLife menos de 100% da implantação);
- se o legado gravou algo.

No treino, ele deu: 10 empresas ativas, 15 cobranças em aberto (R$ 2.513,90), 1 exceção de split e a regra padrão 100 / 50.

**Na produção (rodado pelo dono em 18/11/2026):**
- 12 empresas ativas e 0 suspensas;
- documentos: 12 CNPJ, 0 CPF e 1 CAEPF, CNO ou NIF;
- 0 empresas sem documento aceito: a que tem CAEPF, CNO ou NIF tem o CNPJ da matriz ou o CPF do responsável (decisão 4);
- 1 empresa com um boleto por CNPJ;
- dependentes: 2 titulares pagam os próprios dependentes, e 0 têm outro pagador (a decisão 12 não deixa pendência antiga);
- cobranças: 3 em aberto (R$ 1.017,90), 1 paga e 3 mensalidades nos últimos 3 meses;
- 0 exceções de split (a decisão 9 não tem nada a ajustar) e a regra padrão 100 / 50;
- o legado vazio: 0 avisos e 0 códigos antigos (a decisão 11b pode apagar a tabela e a coluna);
- 0 carteiras de repasse: a RisLife ainda não está cadastrada; ela entra com o vínculo da conta (peça 0).

### 22.9 A construção (18/11/2026; core 0.487.0, Asaas 0.23.0, Empresarial 0.112.0, migração 4023)

**O banco (4023):**
- **As tabelas novas:**
  - `corporate_gateway_settings`: a data de início e a conta da RisLife;
  - `corporate_charges`: o pagador, o split e o relatório de cada cobrança, como valiam na emissão;
  - `corporate_monthly_reports`: a foto do relatório do mês, aberta por um código de 64 caracteres.
- **A emissão (`corporate_charge_prepare`):** nunca levanta erro por regra de negócio; devolve o motivo, e a geração no Empresarial nunca falha por causa do Asaas.
  - A mensalidade sai pela conta raiz, com split percentual para a carteira da RisLife.
  - A implantação sai pela conta `recipient` da RisLife, sem split.
  - Ligado = `enabled_from` até hoje. A linha gerada antes da data só sai pelo botão (`p_manual`).
- **O pagador (`_corporate_payer_of`):** o documento da linha; CAEPF, CNO ou NIF vão para a matriz, senão para o CPF do responsável; os dependentes à parte (1049) usam o contato do titular ou do outro pagador.
- **A baixa (`_corporate_event`, ramo inserido em `_gateway_apply_event` sem reescrevê-la):**
  - Na mensalidade, liga `split_at_source` antes de `_settle_billing_raw` e grava a parte da RisLife que o Asaas repassou. É o `totalValue` do split do aviso; sem ele, 50% do líquido, arredondado para baixo.
  - A tarifa da mensalidade vai para 2.4.02 da franqueadora; a da implantação fica fora do razão.
  - A implantação do funil sela o 1º pagamento do lead. A trava `guard_lead_signatures` ganhou a exceção da marca `risarte.baixa_do_asaas`, inserida com âncora (combinado com a sessão do Empresarial: quem recriar a função parte da 4023).
  - O aviso de vencida só marca a cobrança (5c). O de apagada deixa a linha em aberto, para emitir de novo.
- **As travas (`_corporate_billing_lock` em `adhesion_billing`):**
  - Com cobrança viva, a linha não muda de valor, vencimento ou pagador, nem é baixada, cancelada ou excluída. Só passa de PENDING para OVERDUE e de volta.
  - Paga pelo Asaas, a baixa só se desfaz depois do estorno pelo Asaas (`CHARGE_PAID_IN_GATEWAY`).
- **As outras peças:**
  - **O funil:** `corporate_lead_implantation_issue`, uma implantação por lead.
  - **A Central:** `corporate_settings_read` e `_save`, com as pendências do cadastro e as divergências de atraso.
  - **O estorno:** `corporate_refund_check`.
  - **A leitura das cobranças:** `charges_select_corporate`.
  - **O legado:** removido; a migração para com erro se ele tiver dado.
  - **A implantação:** travada em 100% RisLife.
  - **O outro pagador:** o e-mail e o celular, com pelo menos um obrigatório.
  - **A lista das migrações:** a 4023 entrou.

**O código:**
- `src/lib/asaas/empresarial.ts`: a emissão (o pagador com os avisos do Asaas ligados e o split percentual), "Emitir no Asaas", "Tentar de novo", o cancelamento antes de mexer e o estorno com a conferência dos dois saldos.
- **O Empresarial:**
  - a geração na ficha, no lote e nos dependentes novos (1050) emite depois de gravar;
  - editar, cancelar, excluir e a baixa manual cancelam no Asaas primeiro;
  - o estorno sai pelo Asaas;
  - a aba Cobranças mostra a situação, o emissor, a fatura, o boleto, o Pix e o relatório;
  - o funil emite a implantação, e o "pago por fora" é recusado com o Asaas ligado;
  - o formulário do pagador dos dependentes pede o e-mail e o celular;
  - o campo da implantação fica fixo em 100%.
- **A página pública `/relatorio-do-mes/[código]`:** sem login, fora dos buscadores e sem cache.
- **A aba Empresarial da Central** (só no nível da rede).
- **O legado:** `src/lib/empresarial/asaas.ts` e `supabase/functions/asaas-webhook` saíram.

**A prova:**
- **O ensaio** `scripts/asaas-ensaio-4023-empresarial.mjs`: 64/64. Quebrado de propósito: split 3 falhas, trava 6, pagador 3, data 1.
- **O sandbox** `asaas-asa5-empresarial.integracao.test.ts`: 10/10 (19/11/2026: o roteiro do dono, pelo servidor, porque o login das telas ficou no celular).
  - A mensalidade de R$ 100,00 pela conta raiz, com split de 50% para a RisLife Teste: líquido R$ 98,01, RisLife R$ 49,00, franqueadora R$ 51,00, sem conta a pagar.
  - A implantação de R$ 50,00 pela conta da RisLife Teste, sem split, fora do razão.
  - Os dependentes à parte no CPF do outro pagador.
  - A cobrança cancelada no Asaas e depois no Empresarial.
  - Recebeu por fora: cancelada no Asaas e baixada à mão; a parte da RisLife virou conta a pagar de R$ 50,00 (50% do total).
  - Editar: a antiga apagada no Asaas e a nova emitida com R$ 120,00.
  - O relatório do mês: o link na descrição da cobrança no Asaas e a página pública aberta (200).
  - O funil: a implantação de R$ 70,00 pela RisLife Teste, paga, selou o 1º pagamento do lead sozinha.
- **A suíte:** 4974.

**O que não foi provado no sandbox:**
- o estorno pelo riSZon (a conferência dos dois saldos), que só tem o ensaio;
- as telas em si (a Central, a aba Cobranças, o cartão do funil): a conferência visual fica para o dono, logado no projeto de teste.

**Diferença do plano:** as duas origens não entraram em `charge_source_types`. Aquele caminho é o do paciente (cliente e responsável financeiro); o Empresarial seguiu o modelo da ASA6 (4021), com um ramo próprio no aviso.

**Falta:**
- o teste do dono no projeto de teste;
- ~~a 4023 na produção~~ **feita pelo dono em 19/11/2026** (consulta prévia ok; conferência `3 · true · true · true · 0`; conferida de fora);
- da RisLife: a conta de produção, a chave mínima e o termo;
- a cláusula dos dois emissores no modelo de contrato (texto do dono, nos dois ambientes).
- **antes do commit que leva ao main:** chamar a sessão do Empresarial, que escreve o manual do Empresarial (seções 9 e 12 e o funil, a partir da 13g.21), regera o .docx e confirma a versão do Empresarial; e a linha "⚠️ Ao recriar guard_lead_signatures, partir da 4023" no ESTADO e no CLAUDE.md.

### 22.10 O Pix Automático no Empresarial (registrado em 15/12/2026; nada construído)

O Asaas confirmou (15/12/2026, spec 24.10.1, item 11) que **uma empresa (CNPJ) pode autorizar o Pix Automático como pagadora, sem restrição.** A mensalidade do Empresarial pode, então, ser debitada por Pix Automático, **pela conta da franqueadora** (a mesma que emite a mensalidade hoje). Pelo desenho da ASA4B (24.10.3, item 1), ela vai pela autorização com pagamento imediato (Jornada 3), porque o valor muda com as vidas: a 1ª mensalidade sai sem split e a parte da RisLife dessa 1ª vira "a cobrar". A conta da franqueadora precisa estar elegível (item da Central, 24.10.3, item 3). É a 1ª entrega da ASA4B (24.9, item 8).

## 23. O pagamento no cartão de débito: CONSTRUÍDA (21/11/2026; core 0.490.0, Asaas 0.26.0, migração 4026)

**Muda a decisão anterior (19.37, item 2):** o débito deixa de ter de ficar desabilitado. Cada unidade escolhe, e o item da prontidão vira "Cartão de débito conferido" (desabilitado ou habilitado, marcado pelo Admin Master). Na conta da franqueadora (cobrança mensal e Empresarial) o débito continua desabilitado; um pagamento no débito lá só avisa o Financeiro e o Admin Master. O débito recorrente continua fora (D20).

### 23.1 O problema (a conta com as tarifas da produção)

As tarifas de Cambé e Londrina: crédito à vista 2,39% + R$ 0,29; débito 1,89% + R$ 0,29 (crédito em 3 dias). Taxas da rede: 17%. O split da emissão (Método B, pelo crédito) é 17,4162% + R$ 0,05.

| Valor pago | Devido (17%) | Pago no crédito | Pago no débito, sem correção | Corrigido |
|---|---|---|---|---|
| R$ 100,00 | R$ 17,00 | R$ 16,99 | R$ 17,08 (+0,08) | R$ 16,99 |
| R$ 500,00 | R$ 85,00 | R$ 84,99 | R$ 85,43 (+0,43) | R$ 84,99 |
| R$ 1.000,00 | R$ 170,00 | R$ 169,99 | R$ 170,86 (+0,86) | R$ 169,99 |
| R$ 3.000,00 | R$ 510,00 | R$ 509,99 | R$ 512,61 (+2,61) | R$ 509,99 |

Sem correção, passa da tolerância (R$ 0,10) a partir de R$ 127,00, contra a unidade.

### 23.2 Decisões do dono (21/11/2026): opções 1 + 3

1. **A correção sai na hora.** O aviso do pagamento com `billingType = DEBIT_CARD` grava o meio usado e põe a cobrança na fila da correção. O servidor manda o split novo ao Asaas no próprio aviso (até 3 por aviso, 4 segundos) e tenta de novo a cada 10 minutos. O split novo tem as MESMAS taxas da emissão e a tarifa do débito (17,3274% + R$ 0,05). Para quando o Asaas aceita, quando recusa (definitivo) ou no dia do crédito.
   - **Sexta à noite:** o aviso chega na hora e a correção sai em segundos. Se falhar (rede, limite), tenta de 10 em 10 minutos durante o fim de semana. O Asaas é quem diz se ainda aceita (até 1 dia útil antes do crédito). Se recusar ou o crédito chegar, o caminho é o crédito da unidade.
   - **Véspera de feriado:** o mesmo. O feriado só encurta ou alonga a janela do Asaas, e o riSZon não depende de calcular o dia útil: tenta até o Asaas recusar ou o dinheiro cair.
2. **O excesso que não foi corrigido é da unidade.** Vira crédito (`split_excess_credits`), fora da receita da franqueadora e da base da nota dos royalties. A receita da franqueadora fica no devido. O razão:
   - **no split liquidado:** unidade, saída de R$ X na 6.4.01 "Split a mais a receber da franqueadora"; franqueadora, entrada de R$ X na 6.4.02 "Split a mais a devolver às unidades". As duas fora do resultado (família 6);
   - **na cobrança mensal paga:** a taxa paga com o crédito vira despesa da unidade e receita da franqueadora, sem caixa (o dinheiro já tinha ido no split). A 6.4.01 recebe a entrada de R$ X e a 6.4.02 a saída de R$ X: as duas zeram;
   - **crédito maior que a cobrança:** a cobrança do mês fica "acumulada" (nada é cobrado nem usado), e tudo entra no mês seguinte.
3. **A unidade enxerga.** Painel de repasses, parte "Pagamentos no cartão de débito": "split corrigido — pago no débito" (o que deixou de ir a mais) ou "crédito — split a mais no débito" (o valor, e se já foi creditado). No demonstrativo da cobrança mensal, a linha "Crédito — split a mais no débito". Na cobrança e na parcela: "Pago no cartão de débito".
4. **Débito em cobrança parcelada:** trava. Não corrige nem credita sozinho; avisa o Financeiro, e a Conferência das taxas mostra o split a mais até ele tratar. Pergunta ao Asaas em `docs/asaas/perguntas-debito-asaas.txt`.
5. **Conta da franqueadora:** o débito continua desabilitado. A Central mostra a marca para conferir; um pagamento no débito lá avisa.
6. **Cobrança antecipada:** o split não muda depois de antecipada. A antecipada não entra na fila e, se a recusa vier do Asaas, também cai no crédito.

### 23.2.1 O reconhecimento por duas formas (ajuste do dono, 21/11/2026)

O riSZon reconhece o débito pelo aviso (`billingType = DEBIT_CARD`) E pelo valor líquido: a tarifa cobrada (pago − líquido) bate com a tarifa do débito da conta, e não com a do crédito à vista (tolerância de 1 centavo). Só na cobrança de cartão à vista; no parcelado vale só o aviso, e trava.
- **As duas dizem débito**, ou o aviso diz e o valor não decide: débito, com a correção.
- **Discordam** (só o valor diz débito, ou o aviso diz débito e o valor diz crédito): a cobrança fica marcada como débito, mas o riSZon NÃO corrige sozinho. Avisa o Financeiro e o Admin Master, e a Conferência das taxas mostra o split a mais.
- **A Conferência do mês** não conta o crédito do débito como taxa faturada (ele é o 6.4.01), para não acusar diferença.

### 23.3 A prova

- **Ensaio** `scripts/asaas-ensaio-4026-debito.mjs`: 46/46 (as duas formas de reconhecer e as duas discordâncias, aceita, recusada → crédito com o razão, crédito sem mudança, parcelado travado, antecipada, erro de passagem e prazo, a cobrança mensal com o crédito usado e o acumulado, a prontidão). Provado quebrando: `gatilho` (sem o crédito: 6 falhas), `evento` (sem o reconhecimento: 7) e `valor` (só o aviso: 2).
- **Produção simulada:** as 10 funções com quebra de linha do Windows: a 4026 aplica, roda de novo, desfaz até zero e volta a aplicar.
- **Falta, a prova de R$ 10,00** (condições do dono): só depois da 4026 na produção e da unidade marcada; o dono digita o cartão; aviso antes e "pode"; estorno no fim. Responde como o aviso descreve o débito (`billingType`), se a correção do split é aceita e como funciona o estorno. Se a correção não for aceita, a opção 3 vira o caminho normal e a conta volta ao dono antes de seguir.
- **O débito continua desabilitado no painel do Asaas de todas as unidades** até a 4026 estar na produção e a prova passar.


### 23.4 A resposta do Asaas sobre o débito e o resultado da prova (01/12/2026)

Respondeu João Lima, suporte N1 (texto colado pelo dono em 01/12/2026). **Nada desta seção está construído: são propostas à espera da aprovação do dono.**

#### 23.4.1 O que o Asaas respondeu

1. **Tarifa:** a padrão do débito é 1,89% + R$ 0,35 por recebimento. No extrato e na consulta da cobrança aparece separada, como no crédito.
2. **Prazo:** 3 dias úteis para o valor ficar disponível.
3. **Split:** a mesma regra do crédito. O percentual é sobre o valor líquido, e o repasse acontece quando o valor compensa.
4. **Identificação:** a cobrança CREDIT_CARD ou UNDEFINED paga no débito passa a `billingType = DEBIT_CARD`, na consulta e nos avisos de confirmação e de recebimento.
5. **Estorno:** só para cobrança "Recebida" e com saldo na conta. O sistema gera um link seguro para o pagador informar os dados bancários e o documento. Até 3 dias úteis; custa R$ 5,00. O split é revertido entre as contas.
6. **Contestação:** o débito também está sujeito a chargeback, com notificação e bloqueio cautelar do valor.
7. **Configuração:** a habilitação é global para a conta, só pela tela Minha conta › Configurações › Configurações do sistema. Não há rota de API nem parâmetro por cobrança.

#### 23.4.2 O que a prova de R$ 10,00 mediu (Cambé, VD-00002, `pay_0_x86z2tn7oskc53`)

| Momento | O que aconteceu |
|---|---|
| 30/11, 20h41 | Cobrança CREDIT_CARD emitida, split 17,4162% + R$ 0,05 (R$ 1,70), líquido previsto R$ 9,48 |
| 30/11, 20h47 | `PAYMENT_CONFIRMED` com `billingType = DEBIT_CARD`, líquido R$ 9,53 (tarifa R$ 0,47), crédito previsto 01/12. Reconhecido por `aviso_e_valor`. Baixa automática, modalidade débito. A venda concluiu sozinha |
| 30/11, 20h47 (2 s depois) | A correção do split (`PUT /v3/payments/{id}`) foi **recusada: `invalid_action`** |
| 01/12, 00h03 | `PAYMENT_RECEIVED`; cobrança "liquidada"; split liquidado em R$ 1,70 |

- **A pergunta "o Asaas aceita corrigir o split?" está respondida: não aceitou.** Decisão do dono (30/11/2026): segue o crédito da unidade (23.2, item 2).
- **O crédito não nasceu nesta prova:** a R$ 10,00 o repassado (R$ 1,70) é igual ao devido (17% = R$ 1,70); a sobra some no arredondamento. O caminho do crédito na produção continua sem prova real.
- **Tarifa medida: R$ 0,47**, coerente com 1,89% + R$ 0,29 (R$ 0,479, cortado no centavo). Com R$ 0,35 seriam R$ 0,53.
- **Prazo medido: o dinheiro caiu no dia seguinte** (pago na segunda à noite, recebido na terça 00h03), e não em 3 dias úteis.

#### 23.4.3 Onde a resposta e a produção não batem

| Assunto | O Asaas respondeu | A API da conta diz (`GET /v3/myAccount/fees`) | A prova mediu |
|---|---|---|---|
| Parte fixa da tarifa | R$ 0,35 (padrão) | Cambé e Londrina: R$ 0,29; a terceira conta (pela data, a franqueadora): R$ 0,35 | R$ 0,29 |
| Prazo | 3 dias úteis | `daysToReceive = 1` nas três contas | 1 dia |

O riSZon não tem tarifa de débito escrita no código: lê a de cada conta pela API todo dia (06h40) e grava em `acquirer_rates` com vigência. O split usa a tarifa da conta; a baixa usa o líquido que o Asaas informa no aviso. O "3 dias" está só no texto da 23.1, num comentário da 4026 e num prazo reserva da fila da correção (`paid_on + 3`, dias corridos, usado quando o aviso não traz a data do crédito).

#### 23.4.4 O que muda (PROPOSTA, à espera do "pode")

**A. Tarifa: nada muda.** Fica a regra: vale a tarifa lida da conta. O R$ 0,35 é o padrão; Cambé e Londrina têm R$ 0,29 (pergunta ao Asaas: é promocional, e até quando).

**B. Prazo em dias úteis.**
- As tarifas do Asaas são gravadas hoje como dias **corridos** (`settlement_business_days = false`): a sincronização não marca. Proposta: marcar como dias úteis as modalidades que o Asaas conta em dias úteis (o débito, pela resposta; o crédito e o boleto, confirmar com o Asaas), e a previsão passa a usar `add_business_days` (já existe, com os feriados nacionais).
- O prazo reserva da fila (`paid_on + 3`) passa a `add_business_days(paid_on, dias da conta)`.
- **Depois de pago, nada muda:** a previsão do dinheiro e o fluxo de caixa usam a data do crédito que o próprio Asaas manda no aviso.
- **Antes de pago**, uma cobrança de cartão é prevista como crédito: o débito só se conhece no pagamento.
- **Janela da correção do split:** na prática não muda nada. O Asaas recusou na primeira tentativa, e a recusa é definitiva; a fila não chega a esperar o prazo.
- Antes de construir: perguntar ao Asaas qual prazo vale (os 3 dias úteis da resposta ou o 1 dia da API e da prova).

**C. Identificação: nada muda.** Confirmada pelo Asaas e pela prova. A segunda forma (pela tarifa cobrada) continua, como proteção.

**D. Estorno de cobrança paga no débito: hoje é tratado como crédito, e isso precisa mudar.** A checagem do banco (`charge_refund_check`) devolve o meio da EMISSÃO (`billing_type` = CREDIT_CARD) e não olha `paid_billing_type`. Uma cobrança paga no débito cai no caminho do cartão de crédito: aceita o pedido com a cobrança só "paga" (ainda não recebida), manda `POST /v3/payments/{id}/refund`, permite valor parcial, e não fala em link, prazo nem custo.

| Ponto | Proposta |
|---|---|
| Só depois de "Recebida" | O banco passa a decidir pelo meio USADO. No débito, recusa enquanto a cobrança não estiver "liquidada", com a mensagem "Pago no débito: o estorno só pode ser pedido depois que o Asaas liberar o valor, previsto para dd/mm" (a data do crédito do aviso) |
| O link do pagador | No boleto o riSZon já faz: chama `POST /v3/payments/{id}/bankSlip/refund`, recebe o link, guarda no pedido (`charge_refunds.request_url`), mostra na ficha para copiar e enviar, e a cobrança fica "aguardando o pagador". Exige celular e e-mail do pagador na ficha. **Não se sabe qual chamada devolve o link no débito** (a do boleto, a do cartão, ou outra): pergunta ao Asaas. A proposta é o mesmo caminho e a mesma tela do boleto, com um tipo novo "débito" |
| O aviso antes de confirmar | "Estorno de pagamento no débito: o pagador recebe um link para informar os dados bancários; o valor volta em até 3 dias úteis; o Asaas cobra R$ 5,00 da unidade." Os R$ 5,00 entram como despesa da unidade (tarifa de estorno), lançados quando o estorno concluir |
| O split | Revertido pelo Asaas. A taxa da rede continua devida e vira "a cobrar", pela regra travada que já existe (4009). Nada muda |
| Estorno parcial | Não se sabe se existe no débito: pergunta ao Asaas. Até a resposta, o débito só tem o estorno total (o parcial é recusado com explicação, como no boleto) |
| Saldo | Sem saldo na conta da unidade o Asaas recusa; a mensagem que já existe ("use a devolução por Pix da conta da unidade, ou espere o saldo") serve |

**E. Distrato com valor pago no débito.** Proposta: a devolução padrão é o **Pix da conta da unidade** (`pix_unidade`, que já é o padrão do distrato). Motivos: não custa R$ 5,00, não depende de o pagador preencher um link, não espera a cobrança ficar "Recebida" e aceita qualquer valor (o acerto do distrato quase nunca é o valor cheio). O estorno pelo Asaas fica como opção só para o valor total de uma cobrança já recebida. No Pix da unidade o split não é revertido: a taxa da rede daquele recebimento continua paga, como hoje.

**F. Contestação: nada muda.** O riSZon trata a contestação pelo nome do aviso (`PAYMENT_CHARGEBACK_REQUESTED`, `PAYMENT_CHARGEBACK_DISPUTE`, `PAYMENT_AWAITING_CHARGEBACK_REVERSAL`), sem olhar o meio: a cobrança vai para "em contestação" e o Gerente, o Financeiro e o Admin Master são avisados. Vale igual para o débito. Não foi provado com uma contestação real de débito.

**G. A prova de R$ 10,00.** A cobrança já está "Recebida" (01/12, 00h03), então o estorno já pode ser pedido.

| Opção | O que prova | O que custa |
|---|---|---|
| 1. Estornar pelo painel do Asaas, com o riSZon só observando | Como o link chega ao pagador, o prazo real, a cobrança dos R$ 5,00, quais avisos o Asaas manda, se o riSZon desfaz a baixa e põe a taxa "a cobrar" sozinho, e o split revertido | R$ 5,00 e o dono preencher os dados bancários |
| 2. Estornar pelo botão do riSZon como está hoje | Só mostra o que o caminho do crédito faz com um débito (pode ser recusado ou ficar num estado errado) | R$ 5,00, e o risco de um pedido preso |
| 3. Não estornar | Nada sobre o estorno. Os R$ 10,00 ficam como receita real de Cambé (R$ 1,70 já foram à franqueadora) | Nada |

Recomendação: a opção 1, antes de construir a parte D. Ela dá os fatos (rota, avisos, custo) que hoje são só a palavra do suporte.

#### 23.4.5 Perguntas ao Asaas (as abertas e as novas)

1. A fatura de um parcelamento no cartão oferece o débito? (aberta desde 21/11)
2. O split de uma cobrança paga no débito pode ser alterado em algum momento ou por outra chamada? (medido: `invalid_action` 2 s depois da confirmação)
3. Prazo do débito: 3 dias úteis (resposta) ou 1 dia (a API da conta e a prova)?
4. Parte fixa de R$ 0,29 em Cambé e Londrina: é promocional? Até quando?
5. Estorno no débito pela API: qual chamada, o que ela devolve (o link?), e o que acontece se for pedida antes de "Recebida"?
6. Existe estorno parcial no débito?
7. Os R$ 5,00 do estorno: aparecem em qual aviso ou lançamento do extrato?
8. O crédito e o boleto também contam o prazo em dias úteis?


#### 23.4.6 Decisões do dono (01/12/2026) e o custo do estorno no financeiro

1. **A prova de R$ 10,00 não será estornada.** Os R$ 10,00 ficam como receita real de Cambé (VD-00002). O caminho do estorno no débito fica sem prova real até o primeiro caso ou até uma prova própria.
2. **O custo de R$ 5,00 tem de ficar claro na hora de pedir o estorno** (já está na proposta D da 23.4.4: o aviso antes de confirmar).

**O custo aparece nos relatórios financeiros? Hoje, NÃO.** Conferido no código em 01/12/2026:
- O riSZon não tem nenhum registro do custo de um estorno (nem de débito, nem de outro meio). Não há coluna, lançamento nem conta para isso.
- O riSZon não lê o extrato do Asaas. Ele só conhece o que vem nos avisos da cobrança (pago, líquido, tarifa do recebimento, estorno).
- **A tarifa do RECEBIMENTO aparece:** cada baixa pelo Asaas lança "Taxa do Asaas — débito" na conta 2.4.01 "Taxa de adquirente (cartão)", despesa direta da unidade, como saída, com a data do crédito. Ela entra no DRE e no fluxo de caixa. Na prova: R$ 0,47.
- **No estorno**, o aviso do Asaas desfaz a baixa, e o lançamento da tarifa do recebimento é desfeito junto (regra da 0204). Se o Asaas NÃO devolver essa tarifa no estorno do débito, o riSZon fica mostrando R$ 0,47 a menos de despesa do que o real. Pergunta ao Asaas.
- **Consequência hoje, num estorno de débito:** o DRE e o fluxo de caixa da unidade ficam sem os R$ 5,00, e o saldo da conta Asaas no riSZon (a conta do dinheiro e a conciliação) fica R$ 5,00 acima do saldo real.

**Proposta (à espera do "pode", junto com a parte D):**
- Quando o estorno de um pagamento no débito **concluir**, o riSZon lança a despesa "Tarifa de estorno do Asaas — débito", como saída, na conta Asaas da unidade, com a data da conclusão. Conta do plano: a 2.4.01 (a mesma das taxas do Asaas) ou uma conta nova só para tarifa de estorno, à escolha do dono. Entra no DRE, no fluxo de caixa e na conciliação.
- O valor (R$ 5,00) fica na Central, na aba das taxas do Asaas, editável só pelo Admin Master, porque a API de tarifas da conta não informa esse valor. Se o Asaas passar a informar num aviso ou no extrato, vale o informado.
- Se o pedido de estorno for cancelado ou recusado, nada é lançado.
- A tela do pedido mostra o custo antes de confirmar, e o comprovante do estorno na ficha mostra o custo lançado.

**Perguntas a mais ao Asaas:**
9. No estorno de uma cobrança paga no débito, a tarifa do recebimento (1,89% + a parte fixa) é devolvida à conta, ou fica cobrada além dos R$ 5,00?
10. Os R$ 5,00 são cobrados no pedido ou só quando o estorno conclui? E se o pagador não preencher o link?


### 23.5 O estorno no débito com o custo: CONSTRUÍDO (01/12/2026; core 0.505.0 — era 0.504.0 até a junção com o `main` da 0.503.0 —, Asaas 0.30.0, migração 4030)

Aprovado pelo dono em 01/12/2026 ("pode construir o estorno do débito com custo lançado; já preencha este custo na Central"). Construído sem a resposta do Asaas sobre a chamada da API (23.4.5, pergunta 5).

**O que ficou:**
1. **O custo na Central.** `gateway_split_settings.debit_refund_fee_cents`, nasce com **R$ 5,00**. Central › Rede › Taxas, campo "Estorno de pagamento no débito: quanto o Asaas cobra da unidade". Lê quem configura a rede; **só o Admin Master grava** (`debit_refund_fee_save`), com auditoria.
2. **A conta do plano:** **2.4.03 "Tarifa de estorno (Asaas)"**, despesa direta da unidade, filha de 2.4 "Taxas de recebimento". Escolhida a conta nova (e não a 2.4.01) para o custo dos estornos aparecer separado no DRE.
3. **O pedido decide pelo meio USADO.** `charge_refund_check` devolve `coalesce(paid_billing_type, billing_type)`. No débito: recusa enquanto a cobrança não estiver "liquidada" (`DEBIT_NOT_RECEIVED`) e exige o termo de privacidade, o celular e o e-mail do pagador, como no boleto (o link vai para ele).
4. **Só o estorno total.** O estorno com valor (4020a) recusa o débito (`DEBITO_PELO_ESTORNO_TOTAL`).
5. **O pedido fica "aguardando o pagador"** (tipo `debito` em `charge_refunds`), com o link na ficha para copiar e enviar pelo WhatsApp, quando o Asaas devolver o link.
6. **A chamada ao Asaas:** primeiro `POST /v3/payments/{id}/bankSlip/refund` (a que devolve o link); se o Asaas RECUSAR o pedido (erro 4xx, fora 401 e 429), `POST /v3/payments/{id}/refund`. Erro de rede ou do servidor não tenta a segunda. **Não provado no Asaas real.**
7. **O aviso antes de confirmar**, na janela do pedido: o custo (o valor da Central), pago pela unidade e lançado como despesa; o link do pagador; até 3 dias úteis. Antes de "Recebida", o botão fica travado com a data prevista.
8. **O lançamento.** Gatilho em `charges`: quando uma cobrança com `paid_billing_type = DEBIT_CARD` vira "estornada", entra **uma** saída na 2.4.03, com a data do dia, na conta do dinheiro do Asaas da unidade (`source_type = debit_refund_fee`, uma por cobrança). Vale também para o estorno feito pelo painel do Asaas, porque depende do aviso, e não do botão. O pedido guarda o valor (`charge_refunds.fee_cents`) e a ficha mostra.
9. **O distrato.** `distrato_refund_request` recusa o estorno pelo Asaas de cobrança paga no débito (`DEBITO_USE_O_PIX`), e a tela não lista essa cobrança: a devolução vai pelo Pix da conta da unidade.

**Provas:** ensaio `scripts/asaas-ensaio-4030-estorno-debito.mjs` 19/19 no treino, em transação desfeita (provado quebrando: `gatilho`, 3 falhas; `sem`, tudo falha); a 4030 aplica, roda de novo, desfaz (`0 · 0 · 0 · 0 · 35`) e reaplica, também com as funções e os arquivos em CRLF; 21 testes novos.

**O que NÃO está provado nem resolvido:**
- O pedido real no Asaas (qual rota vale, se devolve o link, o que o aviso traz).
- Se os R$ 5,00 são cobrados no pedido ou na conclusão. O riSZon lança na conclusão.
- ~~**A tarifa do recebimento no estorno.**~~ **Corrigido em 23.6 (04/12/2026):** o estorno pelo Asaas já mantém a tarifa do recebimento lançada; a 0204 vale só para o estorno à mão, que é recusado nas baixas do Asaas.
- O prazo em dias úteis (23.4.4-B) não foi construído: espera a resposta do Asaas.
- A tela não foi aberta no navegador: só as regras foram testadas.


### 23.6 Decisões do dono sobre as pendências do débito (04/12/2026) e uma correção

**Decisões:**
- **23.4.4-A, C e F: confirmadas** (vale a tarifa lida da conta; o débito é reconhecido pelo aviso e pela tarifa; a contestação de débito segue a regra das outras cobranças). Nada muda.
- **23.4.4-B (prazo em dias úteis): espera a resposta do Asaas** (pergunta 4 da lista do débito).
- **O débito fica habilitado em Cambé** (no painel do Asaas e na Central), como está desde a prova de 30/11/2026. Consequência conhecida: a cobrança de cartão paga no débito sai com o split calculado pela tarifa do crédito, e a diferença vira crédito da unidade na cobrança mensal (4026).
- **A VD-00001 de Cambé deve ser cancelada.** A venda está concluída, e a venda concluída só sai pelo **distrato** (o cancelamento recusa com `ALREADY_CLOSED`). Não foi feito: falta o dono abrir o distrato (ou entrar no navegador do riSZon para eu fazer).
- **A reemissão da cobrança externa (4019)** fica para depois da recorrência.
- **A tarifa do recebimento no estorno: o dono escolheu manter a tarifa lançada no estorno pelo Asaas.**

**Correção (04/12/2026): o achado da 23.4.6 e da 23.5 estava errado.** Eu escrevi que o riSZon desfaz a tarifa do recebimento junto com a baixa no estorno, em qualquer meio (0204). Conferido no banco de treino:
- O **estorno pelo Asaas** passa por `_gateway_reverse_receipt` (4005), que desfaz só a entrada (`receipt_cash`, `receipt_benefit`, `receipt_late_fee`) e **mantém a tarifa** (`acquirer_fee`) lançada. Provado no treino em transação desfeita: uma cobrança de R$ 320,00 com tarifa de R$ 6,40; depois do estorno, a entrada ficou desfeita e a tarifa continuou como despesa.
- Nas **mensalidades**, no **Empresarial** e na **cobrança mensal da rede**, a tarifa (`gateway_fee_charge`) também não é desfeita por nenhuma função.
- A **0204** vale só para o estorno feito à mão (`reverse_payment_receipt`), e o estorno à mão de uma baixa do Asaas é recusado (`GATEWAY_RECEIPT`).
- A tela do estorno do cartão parcelado já mostra "Tarifa do Asaas que não volta" (4013).
- **Conclusão:** o riSZon já faz o que o dono decidiu e o que a documentação do Asaas diz. **Nada a construir.** No estorno de um pagamento no débito, a despesa da unidade fica com as duas tarifas: a do recebimento e a do estorno (R$ 5,00, 4030).

## 24. ASA4B — A recorrência automática (Pix Automático e cartão recorrente): PLANO (04/12/2026; nada construído; a construção espera as respostas do Asaas e o "pode" do dono)

Pedido do dono em 04/12/2026 ("monte o plano"), depois de perguntar se o Empresarial e as mensalidades já cobram por recorrência. Este plano substitui o que a seção 5 (D20) e a 19.37 diziam sobre a ASA4B onde houver diferença; as diferenças estão marcadas em 24.2.

### 24.1 Como é hoje (conferido no código em 04/12/2026)

**A recorrência existe só como opção registrada na venda.** O riSZon guarda o meio combinado, mas não debita nem cobra sozinho. Não há autorização de Pix Automático, token de cartão nem chamada ao Asaas para isso (as tabelas `payment_authorizations` e `card_tokens` da seção 9 nunca foram criadas). `charges.billing_type` já aceita `PIX_AUTOMATIC` e `CREDIT_CARD_RECURRING`, sem uso.

| Produto | O meio "recorrente" que a venda aceita | O que acontece de fato |
|---|---|---|
| Mensalidade do PPR+ (`ppr_memberships.payment_method`) | `credito_recorrente`, `debito_recorrente`, `pix_recorrente` | Cobrada por fora do riSZon. A tela da adesão avisa e oferece passar para boleto ou Pix pelo Asaas, um por mês, com a concordância do cliente (4018). |
| Mensalidade da Ortodontia (`ortho_case_terms.billing_method`) | Os mesmos três | Cobrada por fora do riSZon, com a baixa à mão (o "ajuste 2" da 4018, 19.32.10). ⚠️ *Corrigido em 18/12/2026 (27.1):* esta linha dizia que, na unidade ligada, o Pix recorrente saía como Pix avulso, o cartão recorrente pelo link e o débito recorrente como boleto; essa era a tabela original da 19.32.5, substituída pelo ajuste 2. |
| Plano de tratamento (`payment_installments.payment_method`) | `credito_recorrente` | A parcela não é cobrada pelo Asaas (`METODOS_SEM_COBRANCA_NA_ASA1`); a tela avisa. |
| Empresarial (`empresarial.adhesion_billing`) | Não há meio recorrente | Mensalidade e implantação saem avulsas pelo Asaas (link, boleto e Pix), geradas à mão na ficha ou no lote, sem rotina mensal (seção 22). |

**O que já serve à ASA4B:** o caminho genérico das mensalidades (4018: origem, lista, emissão, baixa pelo aviso, travas, cancelamento), a rotina diária das cobranças automáticas com a janela de 15 dias, a chave da unidade "Mensalidades pelo Asaas a partir de…", o split por cobrança com a taxa do dia, a régua e a prontidão da Central.

### 24.2 O que o Asaas oferece (documentação lida em 04/12/2026) e o que diverge da especificação

**Pix Automático** (docs.asaas.com: `pix-automatico`, `pix-automatico-implementacao`, `faq-2`, retentativas, fluxos de webhook):
- **A API usa a "Jornada 3":** `POST /v3/pix/automatic/authorizations` com `immediateQrCode`. O pagador lê **um QR Code que junta o primeiro pagamento e a autorização**. Depois do pagamento, o banco do pagador confirma a autorização e ela fica `ACTIVE` (`PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED`).
- **Pode pagar e não autorizar:** se o banco do pagador não mandar a confirmação, chega `…AUTHORIZATION_REFUSED` depois do `PAYMENT_RECEIVED`. O pagamento vale; o débito automático não liga. Saída indicada: nova autorização no ciclo seguinte, com o valor do ciclo no `immediateQrCode`.
- **Quem cria as cobranças:** modo `MANUAL` (a aplicação cria cada cobrança com `pixAutomaticAuthorizationId`, `billingType: PIX`) ou `SUBSCRIPTION` (o Asaas gera, com valor fixo obrigatório).
- **Prazo:** no modo `MANUAL`, cada cobrança é criada **entre 2 e 10 dias úteis antes do vencimento**.
- **Valor:** sem valor fixo na autorização, o modo `MANUAL` aceita valor diferente a cada cobrança, "conforme as condições autorizadas pelo pagador".
- **Split:** vale nas cobranças do modo `MANUAL`. **No QR Code inicial, não.**
- **Falha no débito:** o banco tenta de novo no mesmo dia. Com `retryPolicy = ALLOW_THREE_IN_SEVEN_DAYS` (**só na criação da autorização**), a aplicação pode pedir até 3 novas tentativas em 7 dias corridos, com o mesmo valor (`POST /v3/pix/automatic/paymentInstructions/{id}/retries`). Esgotadas, a cobrança fica vencida e pode ser paga pela fatura; a autorização continua.
- **Pagar por outro meio:** permitido até a véspera; bloqueado das 22h da véspera até o dia do débito.
- **Elegibilidade:** conta PJ aprovada, sem pendência, CNPJ ativo há pelo menos 6 meses, sem restrição no Pix. Pode mudar (`PIX_AUTOMATIC_RECURRING_ELIGIBILITY_UPDATED`); a conta que perde a elegibilidade pode ter autorizações canceladas.
- **Oferta automática em assinaturas** (liberada em produção em 29/10/2026): a assinatura do Asaas com Pix ou boleto oferece o Pix Automático na cobrança vigente, sem autorização obrigatória. Não vale para assinatura com desconto.

**Cartão recorrente** (docs: assinatura com cartão, split em assinaturas; resposta do Asaas, 19.37):
- A assinatura (`POST /v3/subscriptions`, `CREDIT_CARD`) cobra o cartão sozinha em cada vencimento, com `creditCardToken` no lugar do cartão e `remoteIp` do pagador (nunca o do servidor).
- O split da assinatura é um molde copiado para cada cobrança nova; mudar o molde não muda as cobranças já geradas.
- O token vem pela consulta da cobrança depois que o paciente paga a fatura (19.37). Na produção, depende da **tokenização habilitada em cada conta** pelo comercial do Asaas.

**As divergências com a especificação:**

| Ponto | O que a especificação registra | O que a documentação diz hoje |
|---|---|---|
| Primeiro pagamento | "O Asaas confirmou (11/11/2026) que há jornada de autorização sem pagamento inicial" (seção 5 e 13) | A API usa a Jornada 3: o QR Code inicial reúne o primeiro pagamento e a autorização. Não achei a jornada sem pagamento na documentação. |
| Split no primeiro pagamento | "A primeira parcela também sai com split" | "No QR Code inicial, o Split não pode ser utilizado." |
| Débito recorrente | Não existe no Asaas (D20) | Confirma: o Pix Automático é o débito em conta; não há débito recorrente no cartão. |

Enquanto o Asaas não responder (24.7), o plano assume a documentação: **há primeiro pagamento e ele sai sem split.** A seção 5 já previa a consequência: a taxa da rede dessa primeira cobrança vira conta a pagar da unidade.

### 24.3 O desenho proposto

**A. Pix Automático, no modo em que o riSZon cria cada cobrança (`MANUAL`).** Mantém a D20: o split com a taxa do dia, o desconto e o valor de cada mês continuam com o riSZon, e a cobrança passa pelo caminho genérico que já existe.

1. **A autorização nasce com a primeira cobrança do contrato.** Uma autorização por contrato (a adesão do PPR+, o caso de Ortodontia, a negociação do plano, a empresa do Empresarial) e por conta Asaas. Sem valor fixo e com as retentativas ligadas.
   - **PPR+:** a 1ª mensalidade já nasce na assinatura da adesão e o pagamento dela ativa a adesão (4018). Ela passa a ser o QR Code inicial.
   - **Ortodontia:** a 1ª mensalidade do caso.
   - **Plano de tratamento:** a entrada ou a 1ª parcela do crediário.
   - **Empresarial:** a 1ª mensalidade. A implantação não serve de primeiro pagamento, porque sai na conta Asaas da RisLife e a mensalidade sai na conta da franqueadora (24.7, pergunta 6).
2. **Quem já é cliente** (adesão, caso ou contrato em andamento): a autorização é oferecida na próxima cobrança, que sai com o QR Code composto. Um a um, com a concordância do cliente, como a passagem para boleto ou Pix de hoje.
3. **Enquanto a autorização não fica ativa,** a cobrança do mês sai como hoje (Pix avulso pelo link). Recusada depois do pagamento: o pagamento vale e a oferta se repete no ciclo seguinte, até o limite de tentativas que o dono definir (24.5, decisão 4).
4. **Com a autorização ativa,** a rotina diária cria a cobrança do mês ligada à autorização **7 dias úteis antes do vencimento** (dentro da faixa de 2 a 10). A janela de 15 dias corridos de hoje pode passar de 10 dias úteis, por isso o Pix Automático ganha a própria janela, contada em dias úteis.
5. **O valor de cada mês** é o da mensalidade ou parcela. Na Ortodontia, o desconto de pontualidade (24.5, decisão 3).
6. **Falhou o débito:** o riSZon pede as novas tentativas (proposta: no 2º, no 4º e no 6º dia depois do vencimento). Esgotadas, a cobrança segue vencida, o pagador recebe o link pela régua e o Gerente é avisado (regra da seção 5). A autorização continua para o mês seguinte.
7. **Cancelou a autorização no banco:** o riSZon recebe o aviso, marca o contrato, volta a cobrar por link e avisa a unidade.
8. **Cancelou, suspendeu ou finalizou o contrato no riSZon:** o riSZon cancela a autorização no Asaas na mesma operação, junto com as cobranças vivas (regra da 4018).
9. **A conta perdeu a elegibilidade:** a Central mostra o alerta, e os contratos da conta voltam ao link.

**B. Cartão de crédito recorrente.** Dois caminhos; a escolha é do dono (24.5, decisão 1).

| | B1. Token + cobrança criada pelo riSZon | B2. Assinatura do Asaas |
|---|---|---|
| Como funciona | O paciente paga a 1ª cobrança digitando o cartão na fatura do Asaas. O riSZon lê o token e, todo mês, cria a cobrança com o token e o split do dia. | O riSZon cria a assinatura com o token; o Asaas gera e cobra todo mês. |
| Valor e desconto | Livres a cada mês | Fixos; mudar exige atualizar a assinatura |
| Split | O do dia, por cobrança (como hoje) | Molde na assinatura; a troca de taxa da rede exige atualizar cada assinatura e cada cobrança pendente |
| Caminho no riSZon | O genérico da 4018, sem mudar | Novo: a cobrança nasce no Asaas e o riSZon precisa reconhecê-la pelo aviso |
| O que a especificação diz | D20: "o riSZon cria cada cobrança" | 19.37: "o indicado é a assinatura do Asaas" (aprovado em 16/11/2026) |

Nos dois, o cartão nunca passa pelo riSZon, e os dois dependem da tokenização habilitada nas contas e de saber qual IP mandar (24.7, perguntas 9 e 10). **Recomendação: B1**, pelo valor e pelo split livres e por não abrir um segundo caminho de cobrança; mas a 19.37 aprovou a assinatura, então fica como decisão.

**C. "Débito recorrente".** Não existe no Asaas. Proposta: a opção sai das vendas novas; quem tem contrato com esse meio é chamado a autorizar o Pix Automático (que é o débito em conta) ou continua no boleto, como a 4018 já faz na Ortodontia.

**D. Os nomes na venda.** "PIX recorrente" passa a se chamar **"Pix Automático"** nas telas. No Pix, "recorrente" é outra coisa: a transferência agendada pelo próprio pagador, que o riSZon não controla.

**E. As telas.**
- **Venda** (adesão do PPR+, caso de Ortodontia, negociação do plano): ao escolher Pix Automático, a janela da 1ª cobrança mostra o QR Code composto e explica ao cliente que ele está autorizando os débitos seguintes.
- **Ficha do cliente / da adesão / do caso / da empresa:** a situação da autorização (aguardando, ativa, recusada, cancelada, com o motivo), a data do próximo débito e os botões "Oferecer de novo" e "Cancelar a autorização".
- **Painel de cobranças:** os débitos recusados e as retentativas (o quadro "débitos recorrentes recusados" previsto na seção 10).
- **Central:** em Conta e tarifas, o item de prontidão "Pix Automático: conta elegível" (lido do Asaas) e a tarifa do meio; em Cobrança e comunicação, os dias das retentativas.

**F. Os dados (migração 4031, e uma do Empresarial na faixa 1000+).**
- `payment_authorizations`: conta, pagador, contrato de origem, situação, motivo, datas, a política de retentativa.
- `card_tokens`: só o token, o cliente do Asaas e o IP guardado na contratação.
- `charges`: a ligação com a autorização e a instrução de pagamento (situação, tentativa).
- Os avisos novos do Asaas (`PIX_AUTOMATIC_RECURRING_*`) na fila de avisos, com a assinatura do webhook de cada conta atualizada pela API.
- A tarifa do Pix Automático em `acquirer_rates`, porque a compensação do split depende dela.

### 24.4 As entregas, em ordem

| Entrega | O que entra | Depende de |
|---|---|---|
| **1. Pix Automático nas mensalidades do PPR+ e da Ortodontia** | A base inteira (autorização, avisos, janela em dias úteis, retentativas, cancelamento, telas, prontidão) sobre o caminho genérico da 4018 | Elegibilidade de Cambé e Londrina; perguntas 1 a 5, 7 e 8; teste no sandbox |
| **2. Pix Automático no plano de tratamento (crediário)** | A parcela ligada à autorização; a renegociação e o distrato cancelam ou trocam a autorização | Entrega 1 |
| **3. Pix Automático na mensalidade do Empresarial** | A rotina mensal que o Empresarial não tem hoje (a geração com antecedência), uma autorização por pagador (por CNPJ e dependentes à parte), a conta da franqueadora | Entrega 1; perguntas 6 e 11; a sessão do Empresarial |
| **4. Cartão de crédito recorrente** | O token, o IP, a cobrança mensal (B1) ou a assinatura (B2), a falha e a troca de cartão | Tokenização habilitada nas contas; perguntas 9 e 10; decisão 1 |

A entrega 1 é a maior, porque carrega a base. As outras reaproveitam.

### 24.5 Decisões para o dono

1. **Cartão recorrente: B1 (token + cobrança do riSZon) ou B2 (assinatura do Asaas)?** Recomendo B1.
2. **A taxa da rede da primeira cobrança** (sem split no QR Code inicial): vira conta a pagar da unidade, como a seção 5 já previa? Ou a unidade prefere que a 1ª cobrança saia por Pix comum com split e a autorização seja oferecida só na 2ª?
3. **Desconto de pontualidade da Ortodontia no Pix Automático:** o débito cai no vencimento, então o paciente sempre paga em dia. O valor debitado é o já descontado?
4. **Autorização recusada depois do pagamento:** oferecer de novo quantas vezes antes de deixar o contrato no link? Proposta: 2.
5. **As retentativas:** nos dias 2, 4 e 6 depois do vencimento, ou outra cadência?
6. **"Débito recorrente":** tirar das vendas novas e chamar os contratos existentes para o Pix Automático (proposta C)?
7. **Quem liga:** uma chave por unidade na Central ("Pix Automático a partir de…"), separada da chave das mensalidades, como foi na 4018?
8. **A ordem das entregas** (24.4): o Empresarial em 3º, ou antes do plano de tratamento?

### 24.6 Provas previstas

- **Sandbox, de ponta a ponta:** autorização criada, QR Code pago, autorização ativa, cobrança do mês seguinte debitada com split, valor diferente no 3º mês.
- **Os desvios:** pagou e o banco não autorizou; débito recusado e retentativa; autorização cancelada pelo pagador; cobrança paga por outro meio antes do débito; contrato cancelado no riSZon.
- **O ensaio no treino,** em transação desfeita, provado quebrando, como nas outras entregas; a migração aplica, roda de novo, desfaz e reaplica, também em CRLF.
- **Na produção,** uma prova de valor baixo com a conta do dono, como a do débito.

### 24.7 O que depende do Asaas (perguntas em `docs/asaas/perguntas-recorrencia-asaas.txt`)

1. A jornada sem pagamento inicial existe na API?
2. O split no primeiro pagamento.
3. A elegibilidade das contas (Cambé, Londrina, franqueadora, RisLife) e a permissão da chave de API mínima.
4. A tarifa do Pix Automático e o que o `netValue` traz.
5. O valor variável: existe teto por débito ou condição que o pagador define?
6. Uma autorização vale só na conta que a criou?
7. Os campos da autorização (periodicidade, fim, contrato) e o cancelamento pela API.
8. O Pix Automático no sandbox: dá para simular a ativação, a recusa e o débito?
9. A tokenização do cartão nas contas de produção.
10. O IP na cobrança com token quando o paciente digitou o cartão na fatura do Asaas.
11. Empresa (CNPJ) como pagadora no Pix Automático.
12. Estorno e contestação de um débito do Pix Automático.

### 24.8 O que não sei

- Se os bancos das empresas do Empresarial oferecem a autorização do Pix Automático em conta PJ.
- Quantos contratos existem hoje, na produção, em cada meio "recorrente": não medi.
- A página de referência dos campos da autorização não abriu (404 em 04/12/2026); os campos de periodicidade, fim e teto estão na pergunta 7.
- A documentação do Asaas muda: as páginas lidas tinham de 1 a 4 meses.

### 24.9 Decisões do dono (04/12/2026)

1. **Cartão recorrente: B1.** O riSZon cria cada cobrança com o token do cartão (o valor, o desconto e o split do dia, pelo caminho genérico da 4018). A assinatura do Asaas (B2, aprovada na 19.37) fica descartada para o cartão recorrente.
2. **A primeira cobrança do Pix Automático** (o QR Code que autoriza, sem split): **a taxa da rede dela vira conta a pagar da unidade**, como a seção 5 previa.
3. **Ortodontia: o débito sai com o desconto de pontualidade.** Ajuste do dono: **se o cliente não tiver saldo no dia, ele entra em atraso e perde o desconto.**
   - ⚠️ **Conflito com as novas tentativas:** pela documentação do Asaas, a nova tentativa sai "sempre com o mesmo valor da cobrança original" (o valor com desconto).
   - **Decisão do dono (04/12/2026, segunda resposta): fazer as 3 novas tentativas e, depois delas, gerar a fatura com o valor cheio, automaticamente.**
   - **Como fica:**
     1. Débito no vencimento, com desconto. Falhou: a cobrança fica vencida.
     2. Novas tentativas nos dias 2, 4 e 6, **pelo valor com desconto** (regra do Asaas). Se uma passar, o cliente fica com o desconto.
     3. Na recusa da 3ª tentativa (aviso do Asaas com `retryAttempt` 3), o riSZon põe o valor cheio na frente do cliente e manda o link pela régua e pelo WhatsApp, sem ninguém da unidade agir. A autorização continua para o mês seguinte.
   - **Como o valor cheio aparece (depende da pergunta 13):**
     - (a) Se a fatura da própria cobrança vencida já mostrar o valor cheio (o desconto do Asaas vale só até o vencimento), o riSZon só manda o link dela.
     - (b) Se não mostrar, o riSZon cancela a cobrança vencida e emite uma nova, Pix ou boleto avulso, com o valor cheio, pelo caminho das mensalidades (4018), e manda o link.
     - Nos dois casos é automático. Não está provado: depende do teste no sandbox.
   - **Na janela das tentativas** (do vencimento ao 6º dia), se o cliente pagar pela fatura, paga o valor que a fatura mostrar (pelo caso (a), o cheio). O Asaas bloqueia o pagamento por outro meio das 22h da véspera até o dia de cada tentativa.
   - Sem desconto (PPR+, Empresarial e as outras origens), as tentativas da decisão 5 seguem iguais, e depois da 3ª o link é o da própria cobrança.
4. **Autorização recusada depois do pagamento:** oferecida de novo **2 vezes**; depois, o contrato fica no link.
5. **Novas tentativas** nos dias **2, 4 e 6** depois do vencimento.
6. **"Débito recorrente" sai das vendas novas;** os contratos que têm esse meio são chamados para o Pix Automático.
7. **Uma chave por unidade** na Central ("Pix Automático a partir de…"), separada da chave das mensalidades.
8. **Nova ordem das entregas:** (1) **Empresarial**, (2) PPR+ e Ortodontia, (3) plano de tratamento, (4) cartão recorrente.
   - Consequência: a **entrega 1 carrega a base inteira** (autorização, avisos, janela em dias úteis, novas tentativas, cancelamento, telas, prontidão) **e** a rotina mensal que o Empresarial não tem hoje (a geração da mensalidade com antecedência), além de uma autorização por pagador (por CNPJ e os dependentes cobrados à parte).
   - A mensalidade do Empresarial sai pela **conta da franqueadora**: é essa conta que precisa estar elegível ao Pix Automático primeiro (pergunta 3).
   - Depende da sessão do Empresarial (o schema `empresarial`, faixa 1000+).

**O que não muda:** nada é construído antes das respostas do Asaas que travam a entrega 1 (perguntas 1 a 5, 7, 8, 11 e 13) e do "pode" do dono.


### 24.10 A resposta do Asaas sobre o Pix Automático e a tokenização (registrada em 15/12/2026) — nada construído

Trazida pelo dono em 15/12/2026. Junto, li a documentação que ela cita (15/12/2026): a oferta automática em assinaturas, a referência "Criar uma autorização", os motivos de recusa e os avisos de bloqueio de saldo.

#### 24.10.1 O que o Asaas respondeu

1. **Adesão:** pela assinatura, com a **oferta automática** do Pix Automático; o pagador escolhe na hora de pagar.
2. **Split:** não pode no QR Code inicial da autorização. Pode nas cobranças do modo `MANUAL`, enviado em cada cobrança vinculada. A assinatura também aceita split.
3. **Elegibilidade:** conta PJ aprovada, sem pendências cadastrais, CNPJ ativo há pelo menos 6 meses, sem restrições no Pix. Pode mudar com o tempo. **Não há chamada para consultar.**
4. **Tarifa:** a mesma do Pix avulso, inclusive na autorização. O `netValue` já vem com a tarifa descontada.
5. **Valor máximo:** o pagador pode definir no banco um teto. Cobrança acima é recusada (`PIX_AUTOMATIC_RECURRING_PAYMENT_INSTRUCTION_REFUSED`, motivo `MAXIMUM_AMOUNT_EXCEEDED`).
6. **Autorização:** vale só na conta que a criou.
7. **Campos e cancelamento:** referência "Criar uma autorização".
8. **Sandbox:** `/v3/pix/qrCodes/pay` não autoriza o Pix Automático; o consentimento é dado pela interface (Pix › Transferências › Pix copia e cola › Pagar, marcando "Autorizo o uso de Pix Automático para os próximos pagamentos deste serviço"). **Não dá para simular** a recusa, o débito do ciclo seguinte nem a recusa do débito.
9. **Tokenização:** liberada por conta, a pedido. O token serve para outras cobranças da mesma conta.
10. **IP:** `remoteIp` não é obrigatório; se enviado, tem de ser o do comprador.
11. **Empresa pagadora:** pode autorizar o Pix Automático, sem restrição.
12. **Contestação do Pix:** pelo **MED** (Mecanismo Especial de Devolução). No bloqueio chega `BALANCE_VALUE_BLOCKED` com `type = PIX_INFRACTION`; se a devolução for efetivada, a cobrança vira estornada (`PAYMENT_REFUNDED`).

#### 24.10.2 O que a documentação acrescenta (lida em 15/12/2026)

**Há dois caminhos, e eles não se misturam:**

| | Jornada 3: autorização com pagamento imediato (`POST /v3/pix/automatic/authorizations`) | Jornada 4: oferta automática na assinatura (`POST /v3/subscriptions`) |
|---|---|---|
| A 1ª cobrança | O QR Code imediato (`immediateQrCode`, **obrigatório**): **sem split** | A 1ª cobrança da assinatura, com o QR Code composto. **Leva o split do molde da assinatura? A confirmar (pergunta 14)** |
| A autorização | Obrigatória, junto com o pagamento | Opcional: o pagador escolhe depois de pagar ou agendar; se não autorizar, a oferta volta nas próximas cobranças |
| Quem cria as cobranças seguintes | O riSZon (`MANUAL`), uma a uma, com o split e o valor do dia | O Asaas (`SUBSCRIPTION`), pelo molde da assinatura |
| Valor de cada mês | Livre (sem `value` na autorização) | **Fixo.** Mudar `value`, `cycle`, `nextDueDate` ou o meio da assinatura **cancela a autorização** |
| Desconto | Por cobrança (a confirmar no débito, pergunta 13) | **Proibido:** assinatura com desconto não recebe a oferta |
| Novas tentativas | Até 3 em 7 dias (`ALLOW_THREE_IN_SEVEN_DAYS`) | **Nenhuma** (`NOT_ALLOWED`): recusado o débito, a cobrança fica pendente e é paga avulsa |
| Piso do teto do paciente | `minLimitValue`: o paciente não pode pôr teto abaixo dele | Não há |
| Chave de API | Precisa da permissão `PIX_AUTOMATIC:WRITE` | Idem para cancelar a autorização |

**Os motivos de recusa** que importam ao riSZon: `MAXIMUM_AMOUNT_EXCEEDED` (passou do teto), `PAYMENT_OVERDUE` (sem saldo), `ACCOUNT_CLOSED` e `ACCOUNT_BLOCKED` (conta do paciente), `AMOUNT_MISMATCH`, `DUE_DATE_MISMATCH`, `RECEIVED_TOO_EARLY` e `RECEIVED_TOO_LATE` (erro do riSZon na data ou no valor).

**Os avisos de bloqueio de saldo:** `BALANCE_VALUE_BLOCKED` e `BALANCE_VALUE_UNBLOCKED`, com `balanceData.type` (`PIX_INFRACTION` é o MED; há também `JUDICIAL`, `ADMINISTRATIVE` e `CONTRACTUAL_EFFECT`), o valor e o `paymentId` (pode vir vazio).

**A elegibilidade** tem um aviso (`PIX_AUTOMATIC_RECURRING_ELIGIBILITY_UPDATED`, `ELIGIBLE`/`INELIGIBLE`), mas a documentação diz que é "utilizado em operações com subcontas". Não se sabe se chega às contas vinculadas por chave (pergunta 15).

#### 24.10.3 O que muda no desenho (PROPOSTA, à espera da aprovação do dono)

**1. Split desde o primeiro pagamento.**
- **A adesão sem pagamento inicial não existe pela API:** o `immediateQrCode` é obrigatório na Jornada 3. A informação de 11/11/2026 (24.2) não vale.
- **Só a Jornada 4 pode ter split no 1º pagamento**, se a assinatura levar o molde do split desde a 1ª cobrança (pergunta 14). Mas a Jornada 4 tem quatro limites que batem em decisões já tomadas:
  - **valor fixo:** a mensalidade do Empresarial muda com as vidas, e cada mudança cancelaria a autorização (o paciente teria de autorizar de novo);
  - **sem desconto:** a Ortodontia com desconto de pontualidade não recebe a oferta;
  - **sem novas tentativas:** contraria a decisão das 3 tentativas (24.9, itens 3 e 5);
  - **o Asaas gera as cobranças:** o riSZon passa a reconhecer cobranças que não criou (o caminho que o dono recusou no cartão, 24.9 item 1).
- **Proposta: um caminho por produto.**

  | Produto | Caminho | O 1º pagamento | Por quê |
  |---|---|---|---|
  | **PPR+** (valor fixo por plano, sem desconto) | **Jornada 4**, se a pergunta 14 confirmar o split na 1ª cobrança | **Com split** | Cabe em todos os limites. O reajuste anual cancela a autorização: a tela avisa antes (item 2) |
  | **Ortodontia** (desconto de pontualidade) | **Jornada 3** (`MANUAL`) | Sem split: a taxa da rede dessa 1ª vira **"a cobrar"** da unidade | A Jornada 4 proíbe desconto |
  | **Empresarial** (valor muda com as vidas) | **Jornada 3** (`MANUAL`) | Sem split: a taxa vira **"a cobrar"** | Na Jornada 4 cada mudança de valor cancelaria a autorização |
  | **Plano de tratamento** (parcelas) | **Jornada 3** (`MANUAL`) | Sem split: a taxa vira **"a cobrar"** | Renegociação muda valores |

  Se a pergunta 14 disser que a assinatura **não** leva o split na 1ª cobrança, o PPR+ também vai pela Jornada 3, e todos têm a 1ª cobrança "a cobrar".
- **A tela mostra a 1ª sem split:** na ficha da cobrança, "Primeiro pagamento do Pix Automático: o Asaas não permite o split aqui. A taxa da rede (R$ X) vai para a conta a pagar da unidade."; no Painel de repasses, a linha aparece como "a cobrar — 1º Pix Automático".

**2. O teto do paciente.**
- **O riSZon não consegue saber o teto.** O paciente o define no banco dele; nem a resposta nem a documentação mostram um campo com esse valor (pergunta 16, para confirmar).
- **O que o riSZon controla é o piso do teto** (`minLimitValue`, só na Jornada 3): o paciente não consegue pôr teto abaixo dele. **Proposta:** piso = valor da mensalidade + 20% (a margem é decisão do dono). No PPR+ pela Jornada 4 não há piso.
- **Recusa por teto (`MAXIMUM_AMOUNT_EXCEEDED`):**
  - aviso a quem fechou a venda e ao Gerente: "O banco do paciente recusou o débito de R$ X de [mês]: passou do valor máximo que o paciente definiu no Pix Automático.";
  - a cobrança continua aberta; a tela oferece **"Mandar o Pix deste mês"** (o link da própria cobrança, pago como Pix avulso) e **"Gerar boleto deste mês"** (cancela a cobrança Pix e emite um boleto do mesmo valor);
  - a recusa por teto **não gasta** as novas tentativas: elas repetiriam o mesmo valor e seriam recusadas de novo.
- **Antes de um reajuste** (PPR+, Ortodontia, Empresarial): onde o reajuste é feito, a tela avisa "N pacientes pagam por Pix Automático. Se o novo valor passar do teto que o paciente definiu no banco, o débito será recusado: oriente o paciente a rever o valor máximo." No PPR+ pela Jornada 4, o aviso diz também que o reajuste cancela a autorização e o paciente autoriza de novo na próxima cobrança.

**3. A elegibilidade.**
- **Item de conferência à mão na Central de cada unidade**, como o do débito (`debito_conferido`): "**Pix Automático liberado no painel do Asaas**", marcado pelo Admin Master, com quem conferiu e quando.
- **Unidade sem a marca não oferece** o Pix Automático: a venda mostra só boleto e Pix avulso, com a explicação.
- **Unidade nova:** só fica elegível **6 meses depois da abertura do CNPJ**. A Central mostra a data prevista, se o CNPJ tiver a data de abertura cadastrada.
- **A chave de API mínima** das unidades precisa da permissão `PIX_AUTOMATIC:WRITE` (criar e cancelar a autorização): **cada unidade terá de trocar a chave antes de usar.** Entra no mesmo item da Central.
- Se a pergunta 15 confirmar o aviso de elegibilidade nas contas vinculadas, a marca cai sozinha quando a conta ficar inelegível, com aviso ao Admin Master.

**4. Paciente que muda de unidade.**
- A autorização é da conta da unidade antiga e não acompanha. **Proposta, na transferência do contrato (PPR+, Ortodontia):**
  1. **na unidade antiga:** o riSZon cancela as cobranças ainda não vencidas (cancelar a cobrança cancela a instrução do débito); a que já tem débito **agendado** para os próximos 2 dias úteis fica na unidade antiga, e o débito acontece lá;
  2. **depois**, o riSZon cancela a autorização na conta da unidade antiga;
  3. **na unidade nova:** a próxima mensalidade sai com o QR Code de autorização (Jornada 3 ou 4, pelo produto); o paciente autoriza de novo;
  4. **sem cobrar duas vezes:** a mensalidade do mês da transferência existe uma vez só (numa unidade ou na outra), e a tela da transferência mostra qual.
- A ficha do paciente avisa a unidade nova: "Este paciente pagava por Pix Automático na unidade X. Ele precisa autorizar de novo na primeira mensalidade daqui."

**5. A contestação pelo MED: vale para todo Pix, já.**
- **Hoje o riSZon NÃO trata o MED.** `BALANCE_VALUE_BLOCKED` e `BALANCE_VALUE_UNBLOCKED` não estão na lista de avisos assinados (`src/lib/asaas/api.ts`) e nenhuma função os trata (`_gateway_apply_event` ignora o que não começa com `PAYMENT_`). Um Pix contestado hoje: o valor fica bloqueado no Asaas e o riSZon não sabe; se a devolução for efetivada, chega `PAYMENT_REFUNDED` e o riSZon trata como estorno, sem saber que foi MED.
- **Proposta: entrega própria, antes do piloto** (não depende do Pix Automático):
  1. assinar os dois avisos;
  2. no bloqueio com `PIX_INFRACTION` e cobrança identificada: a cobrança fica **"Bloqueada pelo MED"** (como a "em contestação" do cartão), com o valor e a data; aparece na ficha e no **Painel de cobranças**; aviso ao Gerente e ao Financeiro;
  3. no desbloqueio: a cobrança volta ao normal, e o aviso diz que o MED foi encerrado a favor da unidade;
  4. se a devolução for efetivada (`PAYMENT_REFUNDED`): segue o caminho do estorno de hoje (a baixa é desfeita; a taxa da rede continua devida e vira "a cobrar" se o split tiver sido revertido; o riSZon lê no Asaas a situação do split, como proposto em 19.41.6, item 2);
  5. bloqueio **sem** cobrança identificada, ou dos tipos `JUDICIAL`, `ADMINISTRATIVE` e `CONTRACTUAL_EFFECT`: aviso ao Admin Master e ao Financeiro, com o valor; a Conciliação mostra o saldo bloqueado.
- Pergunta 17: no MED, o split é revertido das contas que receberam?

**6. O Empresarial (ASA5).** A empresa pode pagar por Pix Automático (pergunta 11 respondida), pela conta da franqueadora. Registrado em 22.10.

**7. A homologação (ASA7).** O sandbox não simula a recusa, o débito do ciclo seguinte nem a recusa por teto: entram no roteiro (`docs/asaas/roteiro-homologacao.md`, itens C15 a C18).

#### 24.10.4 Decisões do dono (15/12/2026)

1. **IP do paciente: (a)** o riSZon **não envia** o `remoteIp` e **não guarda** o IP do paciente. O item saiu do termo de privacidade (`docs/asaas/termo-de-privacidade.html`, seção 4). **Substitui** a decisão de 16/11/2026 (19.37.5). O PDF do termo foi gerado de novo a partir do HTML (15/12/2026, mesmas 4 páginas).
2. **Tokenização:** o dono pede ao Asaas a liberação nas contas de Cambé e Londrina. Na prontidão da unidade entra o item **"Tokenização liberada"**, exigido **só** para a unidade que for usar o cartão recorrente.

#### 24.10.5 Decisões que ficam para o dono

1. **Um caminho por produto** (24.10.3, item 1): PPR+ pela assinatura (Jornada 4, se a pergunta 14 confirmar), e Ortodontia, Empresarial e plano de tratamento pela autorização com pagamento imediato (Jornada 3), com a 1ª cobrança "a cobrar". Aprova?
2. **No PPR+ pela Jornada 4 não há novas tentativas** (regra do Asaas): aceita que, recusado o débito, o paciente pague pelo link?
3. **A margem do piso do teto** (`minLimitValue`): mensalidade + 20%?
4. **A entrega do MED antes do piloto** (24.10.3, item 5), separada da ASA4B?
5. **A ordem das entregas** (24.9, item 8) continua: Empresarial primeiro. Com a resposta, o Empresarial vai pela Jornada 3 e tem a 1ª mensalidade "a cobrar".

#### 24.10.7 Decisão do dono: um caminho só (15/12/2026)

**Decisão: opção A — tudo pela autorização com pagamento imediato (Jornada 3, `MANUAL`).** Discutidas as três opções (A: um caminho só; B: tudo pela assinatura com oferta automática; C: o misto proposto em 24.10.3, item 1), o dono escolheu a A.
- **Vale para todos os produtos** (Empresarial, PPR+, Ortodontia, plano de tratamento): o riSZon cria cada cobrança, com o valor e o split do dia; desconto de pontualidade; as 3 novas tentativas (24.9, itens 3 e 5); o piso do teto do paciente (`minLimitValue`).
- **O 1º pagamento de cada contrato sai sem split** (regra do Asaas no QR Code inicial): a taxa da rede dele vira "a cobrar" da unidade, uma vez por contrato, e a tela mostra isso (24.10.3, item 1). O dinheiro não se perde: vai para a conta a pagar e a cobrança mensal da rede o recolhe.
- **A oferta automática na assinatura (Jornada 4) não é usada.** O riSZon cria as assinaturas sempre com `pixAutomaticAuthorizationMode = DISABLED`, se um dia criar alguma, para o Asaas não oferecer um segundo caminho ao paciente.
- **Caem:** a decisão 24.10.5-2 (PPR+ sem novas tentativas) e o aviso do reajuste que cancelaria a autorização da assinatura (24.10.3, item 2). Fica o aviso do teto antes de qualquer reajuste.
- **A pergunta 14 continua na lista:** se um dia o Asaas aceitar o split no QR Code inicial, a opção A fica com split desde o 1º pagamento, sem mudar o caminho.
- Os itens 3, 4 e 5 de 24.10.5 foram decididos em 24.10.8, 24.10.9 e 24.10.10.

#### 24.10.8 Decisão do dono: o piso do teto, uma margem por produto (15/12/2026)

**Decisão:** uma margem por produto, editável na Central, com explicação detalhada de como funciona.

**Os valores iniciais** (o dono escolheu "como na tabela"; nas faixas, ficou o valor de cima, que recusa menos):

| Produto | Margem inicial | Por quê |
|---|---|---|
| PPR+ | **15%** | Cobre o reajuste anual do plano |
| Ortodontia | **15%** | Cobre o reajuste do caso; o valor com desconto é menor e não pesa |
| Empresarial | **50%** | As vidas: um dependente a mais pode aumentar bastante a mensalidade |
| Plano de tratamento | **20%** | Cobre uma renegociação das parcelas |

**Como funciona no riSZon:**
- Ao criar a autorização do Pix Automático, o riSZon manda ao Asaas o **piso do teto** (`minLimitValue`) = valor da cobrança × (1 + margem do produto), arredondado para cima no real. Ex.: PPR+ de R$ 99,90 com 15% → piso de R$ 115,00.
- O piso vale **para aquela autorização**. Mudar a margem na Central vale para as **autorizações novas**; as que já existem ficam com o piso de quando foram criadas (o Asaas não aceita mudar o piso de uma autorização ativa; a confirmar na pergunta 16).
- **Onde fica:** Central › Rede › Cobrança e comunicação, quadro "Pix Automático: o teto do paciente". Lê quem configura a rede; **só o Admin Master altera**, com auditoria (quem, quando, de quanto para quanto). Limites: de 0% a 200%.

**A explicação na tela** (texto a usar no quadro, revisto com o dono antes de construir):

> **O teto do paciente no Pix Automático.** Quando o paciente autoriza o Pix Automático, o banco dele pode pedir um **valor máximo** por débito. Se uma mensalidade passar desse valor, o banco recusa o débito, e a unidade tem de cobrar aquele mês por Pix ou boleto.
>
> **O que esta margem faz:** ela define o **menor valor máximo** que o paciente consegue escolher. O riSZon calcula assim: valor da cobrança + a margem do produto. Exemplo: mensalidade do PPR+ de R$ 99,90 com margem de 15% → o paciente não consegue pôr um valor máximo abaixo de R$ 115,00.
>
> **O que ela não faz:** não obriga o paciente a ter valor máximo, não impede um valor máximo mais alto e não muda o valor cobrado. O riSZon **não fica sabendo** qual valor máximo o paciente escolheu: só sabe quando o banco recusa um débito.
>
> **Como escolher:** margem maior deixa espaço para reajustes e variações (menos recusas), mas mostra ao paciente um valor máximo mais alto na hora de autorizar. Margem menor assusta menos, mas um reajuste pode passar do teto.
>
> **Quando a mudança vale:** só para as autorizações feitas depois. Quem já autorizou fica com o piso de quando autorizou. Antes de um reajuste, a tela avisa quantos pacientes pagam por Pix Automático, para a unidade orientar cada um a rever o valor máximo no banco.

#### 24.10.9 Decisão do dono: o MED antes do piloto, em entrega própria (15/12/2026)

**Decisão:** a contestação do Pix pelo MED vira **uma entrega própria, antes do piloto**, separada da ASA4B. Vale para **todo Pix** emitido pelo riSZon (parcela, venda direta, mensalidade, Empresarial, cobrança mensal da rede), não só para o Pix Automático.

**O que entra** (o desenho de 24.10.3, item 5):
1. assinar `BALANCE_VALUE_BLOCKED` e `BALANCE_VALUE_UNBLOCKED` (a versão da lista de avisos sobe; a rotina de 10 minutos atualiza o webhook de cada conta);
2. bloqueio `PIX_INFRACTION` com a cobrança identificada: a cobrança fica **"Bloqueada pelo MED"**, com o valor e a data, na ficha e no Painel de cobranças, com aviso ao Gerente e ao Financeiro;
3. desbloqueio: a cobrança volta ao normal, com aviso de que o MED foi encerrado a favor da unidade;
4. devolução efetivada (`PAYMENT_REFUNDED`): o caminho do estorno de hoje, com a taxa da rede devida; ela vai "a cobrar" se o split tiver sido revertido, lido no Asaas (19.41.6, item 2);
5. bloqueio sem cobrança identificada, ou judicial, administrativo ou de efeito contratual: aviso ao Admin Master e ao Financeiro, com o valor; a Conciliação mostra o saldo bloqueado.

**Antes de construir:** o plano da entrega (migração, telas, provas) vai ao dono para aprovação, como as outras. A pergunta 17 (o split no MED) não trava a entrega: o item 4 lê no Asaas o que aconteceu com o split.

**O que não dá para provar no sandbox:** o MED de verdade. Entra no roteiro da homologação (item a acrescentar quando o plano for aprovado).

#### 24.10.10 Decisão do dono: a ordem continua, com o Empresarial primeiro (15/12/2026)

**Decisão:** a ordem de 24.9, item 8, continua, agora com o caminho único (24.10.7):

| Ordem | Entrega | O que carrega |
|---|---|---|
| — | **O MED do Pix** (24.10.9) | Entrega própria, **antes do piloto**; não depende da ASA4B |
| 1 | **Empresarial** | A base inteira do Pix Automático (autorização, avisos, janela em dias úteis, novas tentativas, piso do teto, recusa por teto, cancelamento, telas, item da Central) e a rotina mensal que o Empresarial não tem hoje; uma autorização por pagador; pela **conta da franqueadora**, que tem de ser a primeira com o item "Pix Automático liberado" marcado |
| 2 | **PPR+ e Ortodontia** | Reaproveita a base; a transferência de unidade (24.10.3, item 4) |
| 3 | **Plano de tratamento** | A parcela ligada à autorização; renegociação e distrato |
| 4 | **Cartão recorrente** | O token com a cobrança criada pelo riSZon (B1), sem IP; o item "Tokenização liberada" na Central |

**Com isto, todas as decisões de 24.10.5 estão tomadas.** A construção da 1ª entrega espera: o plano detalhado aprovado pelo dono; as respostas às perguntas 13 a 18 que travam a base (13, o desconto; 16, o teto; 18, a permissão da chave); a conta da franqueadora com o Pix Automático liberado; e o "pode".

#### 24.10.6 O que não sei

- Se a 1ª cobrança da assinatura com oferta leva o split (pergunta 14).
- Se o aviso de elegibilidade chega às contas vinculadas (pergunta 15).
- Se dá para ler o teto do paciente (pergunta 16).
- Se o split é revertido no MED (pergunta 17).
- Se o débito da Jornada 3 sai pelo valor com desconto (pergunta 13, ainda sem resposta).
- Quais permissões a chave mínima precisa para o Pix Automático, e se `PIX_AUTOMATIC:WRITE` permite movimentar saldo (pergunta 18).

As perguntas 13 a 18 estão em `docs/asaas/perguntas-recorrencia-2-asaas.txt`.
- O que acontece com as cobranças já geradas de uma assinatura quando o split do molde muda (a documentação diz que não mudam; o riSZon precisaria atualizar cada uma, como na troca das taxas da rede).

## 25. O MED do Pix (contestação pelo Mecanismo Especial de Devolução): CONSTRUÍDO (15/12/2026; core 0.516.0, Asaas 0.35.0, migração 4034; ver 25.9)

Decidido pelo dono em 15/12/2026 (24.10.9): entrega própria, antes do piloto, para **todo Pix** que o riSZon emite.

### 25.1 Como é hoje (conferido no código em 15/12/2026)

- **O riSZon não recebe o MED.** Os avisos `BALANCE_VALUE_BLOCKED` e `BALANCE_VALUE_UNBLOCKED` não estão na lista que ele assina no Asaas (`src/lib/asaas/api.ts`).
- **A rota dos avisos aceita qualquer aviso** (`src/app/api/webhooks/asaas/[ref]/route.ts` grava o evento bruto). Mas `_gateway_apply_event` ignora o que não começa com `PAYMENT_` ("sem efeito"). Hoje, um bloqueio que chegasse seria gravado e esquecido.
- **Se a devolução do MED for efetivada,** chega `PAYMENT_REFUNDED` e o riSZon trata como estorno comum:
  - desfaz a baixa;
  - **supõe que o split voltou** e põe a taxa da rede "a cobrar" da unidade (`_gateway_split_refunded`).
  - Se no MED o Asaas tirar tudo da conta da unidade e deixar o split com a franqueadora (pergunta 17), a unidade pagaria a taxa duas vezes.
- **A contestação do cartão** é o modelo: a cobrança fica "Em contestação", a baixa continua, e o Gerente, o Financeiro e o Admin Master são avisados (4005, 4014).

### 25.2 O que o Asaas manda (documentação, 15/12/2026)

- `BALANCE_VALUE_BLOCKED` e `BALANCE_VALUE_UNBLOCKED`, com:
  - `account.id`;
  - `balanceData.value` e `balanceData.date`;
  - `balanceData.description`;
  - `balanceData.type`: `PIX_INFRACTION` é o MED; os outros tipos são `JUDICIAL`, `ADMINISTRATIVE` e `CONTRACTUAL_EFFECT`;
  - `balanceData.paymentId`: a cobrança, que pode vir vazia (sempre vazia no judicial e no administrativo).
- Devolução efetivada: `PAYMENT_REFUNDED` na cobrança (resposta do Asaas, 15/12/2026).
- **O sandbox não tem ação para simular o MED** (há para o chargeback do cartão, não para o MED).

### 25.3 O desenho

**1. Os avisos.** O riSZon passa a assinar `BALANCE_VALUE_BLOCKED` e `BALANCE_VALUE_UNBLOCKED` (versão 5 da lista). A rotina de 10 minutos atualiza o webhook de cada conta sozinha.

**2. O registro de cada bloqueio** (tabela nova `gateway_balance_blocks`): conta, tipo, valor, data, descrição, a cobrança (quando houver), bloqueado em e desbloqueado em. Um bloqueio por aviso; o desbloqueio fecha o bloqueio aberto da mesma conta, tipo, valor e cobrança.

**3. A cobrança bloqueada pelo MED** (`PIX_INFRACTION` com a cobrança achada pelo `paymentId`):
- **marca na cobrança, sem mudar a situação** (colunas `med_blocked_at` e `med_blocked_cents`). A cobrança continua "Paga" ou "Liquidada", e a baixa continua, como na contestação do cartão. Assim nenhum relatório, baixa ou conta a pagar muda por causa do bloqueio: o dinheiro está retido, não devolvido.
  - *Alternativa descartada:* uma situação nova "bloqueada_med". Ela obrigaria a mexer em todas as telas e regras que conhecem as situações (estorno, conciliação, painéis, Empresarial) e a guardar a situação anterior para voltar no desbloqueio.
- **onde aparece:**
  - na ficha (Financeiro, a parcela e a cobrança): um selo vermelho "**Bloqueada pelo MED**", com o valor bloqueado, a data e a explicação: "O pagador contestou este Pix no banco dele (MED). O Asaas reteve R$ X na conta da unidade enquanto analisa. Se a devolução for confirmada, o valor volta ao pagador e a baixa é desfeita; se não, o valor é liberado.";
  - no **Painel de cobranças**, aba Cobranças emitidas: o mesmo selo na linha e um filtro novo "Bloqueadas pelo MED";
  - nas telas das mensalidades (PPR+ e Ortodontia), nas Cobranças da venda e na cobrança do Empresarial: o mesmo selo.
- **o aviso:** ao Gerente da unidade e ao Financeiro da Franqueadora (e ao Admin Master): "**Pix contestado pelo pagador (MED)** — O Asaas bloqueou R$ X da cobrança de [paciente], paga em dd/mm. Acompanhe pelo painel do Asaas. A baixa continua até a decisão."
  - Na cobrança mensal da rede (a unidade é a pagadora) e no Empresarial: o mesmo aviso, ao Financeiro e ao Admin Master.

**4. O desbloqueio** (`BALANCE_VALUE_UNBLOCKED` da mesma cobrança):
- a marca sai (`med_unblocked_at`) e o selo vira "MED encerrado: valor liberado em dd/mm" (fica no histórico da cobrança);
- aviso aos mesmos: "O Asaas liberou os R$ X que estavam bloqueados pelo MED. Nada muda na baixa."

**5. A devolução efetivada** (`PAYMENT_REFUNDED` numa cobrança marcada):
- o caminho do estorno de hoje: a baixa é desfeita, a cobrança vira "Estornada" e o aviso diz "**Devolução pelo MED efetivada**";
- **a taxa da rede: o riSZon passa a ler no Asaas o que aconteceu com o split**, em vez de supor:
  - na cobrança marcada pelo MED, o aviso do estorno **não** põe a taxa "a cobrar" na hora: a cobrança fica "**split a conferir**";
  - a rotina de 10 minutos lê a cobrança no Asaas (`GET /v3/payments/{id}`, o `split[].status`):
    - **split devolvido ou cancelado** → como hoje: a taxa vai "a cobrar" da unidade;
    - **split mantido** com a franqueadora → a taxa fica "retida": nada a cobrar;
  - sem resposta do Asaas em 24 horas → aviso ao Financeiro para conferir à mão, e nada é lançado.
- O mesmo mecanismo serve depois à contestação do cartão (19.41.6, item 2), **fora desta entrega**: ali o comportamento de hoje continua.

**6. Os bloqueios sem cobrança, ou de outro tipo** (`JUDICIAL`, `ADMINISTRATIVE`, `CONTRACTUAL_EFFECT`, ou `PIX_INFRACTION` sem `paymentId` achado):
- aviso ao Admin Master e ao Financeiro: "**Asaas: saldo bloqueado na conta [unidade]** — R$ X, motivo: [tipo e descrição]. Confira no painel do Asaas.";
- a **Conciliação** (Central › Peças do piloto, 4022) ganha a linha "Saldo bloqueado no Asaas", por conta, com os bloqueios abertos;
- nada muda no razão.

**7. A permissão.** Ver e filtrar o MED: quem já vê as cobranças. Não há botão de ação: a defesa no MED é feita no painel do Asaas.

### 25.4 Os números

- **Migração 4034** (a próxima livre da faixa do Asaas; a 4031, a 4032 e a 4033 estão nos dois bancos). Ao aprovar, a reserva vai para o `CLAUDE.md` do `main`, para as sessões da nuvem não usarem o mesmo número.
- A 4034 acrescenta só a própria linha à lista das migrações (posição 40), como a 4031, a 4032 e a 4033.
- Funções alteradas por trecho, com âncora (`ANCORA_FALTANDO` se a produção estiver diferente): `_gateway_apply_event` (o ramo dos dois avisos, antes do filtro dos `PAYMENT_`), `_gateway_event_refund` (o "split a conferir" na cobrança marcada) e as leituras das telas (a ficha, o Painel de cobranças, as Cobranças da venda). As leituras do Painel e da conciliação recebem os campos novos.

### 25.5 As provas

- **Ensaio no treino**, em transação desfeita, provado quebrando: aviso de bloqueio com e sem cobrança; o selo e o aviso; o desbloqueio; a devolução efetivada com o split devolvido (taxa "a cobrar") e com o split mantido (taxa "retida"); o aviso repetido não duplica; um bloqueio judicial.
- **A migração** no treino: aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha; mantém as linhas da 4031 a 4033.
- **Testes** da tela e das regras puras.
- **O MED de verdade não dá para provar** (nem no sandbox): entra no roteiro da homologação como C19 ("um Pix de R$ 10,00 contestado pelo dono no banco dele"), a fazer só com o "pode" do dono na hora.

### 25.6 Tamanho

Média: a tabela, três colunas na cobrança, dois ramos nos avisos, a leitura do split pela rotina, o selo em cinco telas, o filtro no Painel e a linha na Conciliação.

### 25.7 Decisões para o dono

1. **Marca na cobrança, sem situação nova** (25.3, item 3): aprova? A baixa continua durante o bloqueio, como na contestação do cartão.
2. **A leitura do split no Asaas** (25.3, item 5) só para o MED nesta entrega, com a contestação do cartão depois?
3. **Quem é avisado:** o Gerente, o Financeiro da Franqueadora e o Admin Master no MED de cobrança da unidade; o Financeiro e o Admin Master nos bloqueios sem cobrança. Aprova?
4. **Reservar a 4034** no `CLAUDE.md` do `main` agora (só documento, sem código), para as sessões da nuvem não usarem o número?

### 25.8 Aprovação (Jeferson, 15/12/2026)

**O plano foi aprovado inteiro, com as 4 decisões como propostas:** a marca na cobrança sem situação nova (a baixa continua durante o bloqueio); a leitura do split no Asaas só para o MED nesta entrega; os avisos ao Gerente, ao Financeiro e ao Admin Master (e só ao Financeiro e ao Admin Master nos bloqueios sem cobrança); a 4034 reservada no `CLAUDE.md` do `main`. **A construção espera o "pode".**

### 25.9 A construção (15/12/2026; core 0.516.0, Asaas 0.35.0, migração 4034)

Construída com o "pode" do dono (15/12/2026), como no plano aprovado (25.3 e 25.8).

**O que ficou:**
1. **Os avisos:** `BALANCE_VALUE_BLOCKED` e `BALANCE_VALUE_UNBLOCKED` assinados (versão 5 da lista). Tratados em `_gateway_balance_event`, chamada por `_gateway_apply_event` antes do filtro dos avisos de cobrança.
2. **O registro:** `gateway_balance_blocks`, um bloqueio por aviso (`event_id` único). O desbloqueio fecha o bloqueio aberto da mesma conta, tipo, cobrança e valor (ou, sem valor igual, o mais antigo da mesma cobrança). Fora da auditoria de alterações, como o evento bruto do webhook.
3. **A marca na cobrança:** `charges.med_blocked_at`, `med_blocked_cents`, `med_unblocked_at`, sem situação nova. A cobrança é achada pelo `paymentId` do aviso na mesma conta.
4. **Os avisos às pessoas** (`_gateway_notify`): "Pix contestado pelo pagador (MED)" e "MED encerrado: valor liberado" ao Gerente (só na cobrança da unidade), ao Financeiro e ao Admin Master; "Asaas: saldo bloqueado na conta" e "saldo desbloqueado" (bloqueio sem cobrança ou de outro tipo) ao Financeiro e ao Admin Master.
5. **A devolução efetivada:** o gatilho do estorno (`_gateway_event_refund`), na cobrança marcada, não chama `_gateway_split_refunded`: grava `med_split_check_since` e avisa "Devolução pelo MED efetivada". A rotina de 10 minutos (`conferirSplitsDoMed`, em `split-servidor.ts`) lê a cobrança no Asaas: algum split `REFUNDED`, `CANCELLED` ou `REFUSED` → "devolvido" (a taxa vai "a cobrar"); todos `DONE` → "mantido" (a taxa fica retida); senão espera. Com 24 horas sem decidir, o Financeiro é avisado uma vez (`_charge_med_split_late`). A devolução **sem** MED segue exatamente como antes.
6. **As telas:** o selo (`src/components/financeiro/selo-do-med.tsx`, textos em `src/lib/asaas/med.ts`) na ficha, no Painel de cobranças, nas mensalidades do PPR+ e da Ortodontia, nas Cobranças da venda (e na venda direta) e no Empresarial. A leitura é `charges_med_read` (quem vê a cobrança). O filtro "Bloqueadas pelo MED" do Painel usa a situação de mentira `bloqueada_med` em `gateway_charges_list`. A aba Divergências com o Asaas mostra o quadro "Saldo bloqueado no Asaas" (`gateway_balance_blocks_read`, Admin Master, Financeiro e quem vê o financeiro da unidade), com os abertos e os liberados nos últimos 30 dias.
7. **A homologação:** o item C19 do roteiro.

**Provas:**
- a 4034 no treino: aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha, mantendo as linhas da 4031 a 4033;
- ensaio `scripts/asaas-ensaio-4034-med-do-pix.mjs`: 26/26, em transação desfeita, processando os avisos como a rotina real (`_gateway_process_event`); provado quebrando (`sem`: falha);
- os ensaios da 4030 (19/19) e da 4031 (23/23) continuam passando com a 4034 aplicada;
- 15 testes novos; a bateria completa, os tipos, o lint e o build.

**O que NÃO está provado:** o MED de verdade (C19); o que o Asaas faz com o split no MED (pergunta 17; o riSZon lê em vez de supor); as telas abertas no navegador (não há MED no treino).

## 26. ASA4B, entrega 1 — O Pix Automático no Empresarial (e a base para os outros produtos): PLANO APROVADO (18/12/2026; migrações 4036 e 4037 reservadas; nada construído)

Pedido do dono em 15/12/2026 ("monte o plano do Empresarial com Pix Automático"). Segue as decisões de 24.9 e 24.10.7 a 24.10.10: um caminho só (a autorização com pagamento imediato, `MANUAL`), o piso do teto por produto (Empresarial 50%), as 3 novas tentativas, o Empresarial como 1ª entrega.

### 26.1 Como é hoje (levantado em 15/12/2026)

- **A mensalidade nasce à mão:** alguém clica em "Gerar" na ficha da empresa (`generateBilling`) ou no lote (`gerarMensalidadesEmLote`). **Não há rotina mensal.** O valor é recalculado a cada geração (vidas, faixas, termos de inclusão): muda mês a mês. O vencimento é o `companies.due_day` (1 a 28, padrão 5). Um registro por empresa, documento, titular (dependentes à parte) e mês.
- **Os pagadores de um mês:** o documento principal da empresa; com `billing_model = 'por_cnpj'`, um por documento que paga; e um por titular que paga os próprios dependentes (1049). O cliente do Asaas fica em `gateway_customers`, um por conta e documento.
- **A cobrança pelo Asaas** (4023): se o Asaas do Empresarial estiver ligado, sai na hora da geração, **sempre boleto** (com o Pix do link), pela **conta da franqueadora**, com split de 50% do líquido para a RisLife; o link do relatório do mês vai na descrição.
- **A baixa** pelo aviso (`_corporate_event`): `split_at_source = true` e a parte da RisLife nasce quitada no razão (1040). **Sem split**, o razão já cria a **conta a pagar à RisLife** (`split_at_source = false`).
- **Atraso:** o pg_cron das 4h marca a mensalidade vencida e **suspende a empresa com mais de 5 dias de atraso** (a cobrança à parte suspende só os dependentes dela).
- **Quem cuida:** a equipe de cobranças do Empresarial (`is_program_finance`) e o Admin Master; a configuração é do Admin Master e do Financeiro da Franqueadora (Central › Empresarial).
- **Achado à parte** (fora deste plano): a especificação diz que a mensalidade usa a régua da rede (4007), mas o código não aplica a régua no Empresarial (`aplicarRegua: undefined`); ficam só os avisos padrão do Asaas.

### 26.2 O que a documentação mostra do 1º pagamento (15/12/2026)

`POST /v3/pix/automatic/authorizations` com `immediateQrCode` (`originalValue`, `expirationSeconds` obrigatórios; `description` opcional). A resposta traz o id da autorização, o **QR Code** (`payload` copia e cola e `encodedImage`) e o `conciliationIdentifier` do pagamento imediato. **Não há vencimento, referência externa nem split no 1º pagamento**, e não há link de fatura do Asaas: o riSZon tem de mostrar o QR Code ao pagador.

**Ponto aberto que trava a construção:** como o riSZon reconhece o pagamento do QR Code inicial quando ele chega (o aviso `PAYMENT_RECEIVED` de uma cobrança que o riSZon não criou). Pergunta 19.

### 26.3 O desenho

**A. A base do Pix Automático (migração 4036; servirá ao PPR+, à Ortodontia e ao plano de tratamento)**

1. **A autorização** (tabela `payment_authorizations`, a da seção 9): a conta, o cliente do Asaas, o pagador (empresa e documento, ou titular dos dependentes), a origem (o contrato), o id do Asaas, a situação (aguardando o pagador, ativa, recusada, cancelada, expirada, com o motivo), o piso do teto enviado, o QR Code e a validade, quantas vezes foi oferecida.
2. **As chamadas ao Asaas:** criar e cancelar a autorização (`MANUAL`, sem `value`, `retryPolicy = ALLOW_THREE_IN_SEVEN_DAYS`, `frequency = MONTHLY`, `minLimitValue` = valor × (1 + margem do produto), arredondado para cima no real); criar a cobrança com `pixAutomaticAuthorizationId`; ler a instrução de pagamento; pedir a nova tentativa.
3. **Os avisos** (assinados, versão 6 da lista): `PIX_AUTOMATIC_RECURRING_AUTHORIZATION_*` (criada, ativada, recusada, cancelada, expirada), `…_PAYMENT_INSTRUCTION_*` (criada, agendada, recusada, cancelada) e `…_ELIGIBILITY_UPDATED`. Tratados antes do filtro dos avisos de cobrança, como na 4034.
4. **A Central:**
   - **Rede › Cobrança e comunicação:** o quadro "Pix Automático: o teto do paciente", com a margem por produto (PPR+ 15%, Ortodontia 15%, Empresarial 50%, plano de tratamento 20%), editável só pelo Admin Master, com o texto aprovado (24.10.8);
   - **na conta Asaas** (a da franqueadora primeiro): o item "**Pix Automático liberado no painel do Asaas**", marcado à mão pelo Admin Master, com quem e quando; inclui trocar a chave de API pela que tem a permissão do Pix Automático (pergunta 18). Sem a marca, nada oferece o Pix Automático. Se o aviso de elegibilidade chegar (pergunta 15) e disser "inelegível", a marca cai e o Admin Master é avisado.
5. **A recusa do débito** (`PAYMENT_INSTRUCTION_REFUSED`):
   - **sem saldo** (`PAYMENT_OVERDUE`): a rotina pede as novas tentativas nos dias 2, 4 e 6 depois do vencimento (o pedido vai até as 23h59 da véspera); esgotadas, a cobrança fica vencida e o pagador paga pelo link;
   - **acima do teto** (`MAXIMUM_AMOUNT_EXCEEDED`): sem novas tentativas (repetiriam o mesmo valor); aviso com o valor e o motivo; a tela oferece "Mandar o Pix deste mês" e "Gerar boleto deste mês";
   - **conta do pagador encerrada ou bloqueada:** aviso; a autorização é tratada como perdida e o pagador volta ao boleto;
   - **erro de data ou valor do riSZon** (`DUE_DATE_MISMATCH`, `AMOUNT_MISMATCH`, `RECEIVED_TOO_EARLY`/`LATE`): aviso ao Admin Master; é defeito a corrigir.
6. **A autorização cancelada pelo pagador:** aviso; o pagador volta ao boleto a partir da próxima mensalidade; a oferta pode ser feita de novo.

**B. O Empresarial (migração 4037, faixa do Asaas; o Empresarial em si muda pouco)**

1. **A escolha por pagador.** Na aba Cobranças da empresa, cada pagador (o documento, ou o titular dos dependentes) mostra "Boleto" ou "Pix Automático", com a situação da autorização. O botão "**Oferecer Pix Automático**" (só com a conta da franqueadora liberada) prepara a oferta.
2. **O 1º pagamento é a mensalidade do mês da adesão.**
   - Ao oferecer, o riSZon **cancela o boleto vivo** dessa mensalidade (se houver) e cria a autorização com o QR Code imediato no valor dela, válido até o fim do dia do vencimento (pergunta 20).
   - **A página da autorização** (pública, por link seguro, como o relatório do mês): o QR Code, o copia e cola, o valor, a explicação ("ao pagar, o seu banco pede para autorizar os próximos débitos; você pode definir um valor máximo, que não pode ficar abaixo de R$ X") e o contato da Risarte. A equipe manda o link por WhatsApp ou e-mail (botões "Copiar link" e "Enviar pelo WhatsApp").
   - **Pago e autorizado:** a baixa sai pelo aviso, como hoje, mas **sem split**: a parte da RisLife vai para a **conta a pagar à RisLife** pelo caminho que o razão já tem (1040). A tela mostra "1º pagamento do Pix Automático: o Asaas não permite o split aqui; a parte da RisLife foi para a conta a pagar".
   - **Pago e não autorizado** (o banco não confirmou): a mensalidade fica paga; a oferta volta na mensalidade seguinte (no máximo 2 vezes, 24.9 item 4; depois, boleto).
   - **Não pago até o fim do vencimento** (o QR Code expira): a autorização é recusada, e o riSZon emite o boleto da mensalidade na hora, pelo caminho de hoje. A oferta conta como uma das 2.
3. **A rotina mensal** (nova, só para quem paga por Pix Automático): o Empresarial hoje não gera sozinho. Para cada pagador com autorização ativa, a rotina diária:
   - **gera a mensalidade** (o mesmo cálculo de hoje, com o relatório do mês) **15 dias antes do vencimento**;
   - **cria a cobrança vinculada à autorização** (Pix, com o split da RisLife) **7 dias úteis antes do vencimento** (o Asaas aceita de 2 a 10);
   - se a mensalidade do mês **passar do piso do teto** que foi enviado na autorização, avisa a equipe ("pode ser recusada se o valor máximo que a empresa definiu for menor; oriente a empresa") antes de criar a cobrança.
   - **Os outros pagadores** (boleto) continuam como hoje: gerados à mão (decisão 1).
4. **O atraso e a suspensão.** Hoje a empresa é suspensa com mais de 5 dias de atraso, e as novas tentativas vão até o 6º dia. Proposta: para quem paga por Pix Automático, **a suspensão espera o fim das tentativas** (7º dia) (decisão 3).
5. **Quem é avisado:** a equipe de cobranças do Empresarial, o Financeiro da Franqueadora e o Admin Master (no Empresarial não há Gerente de unidade nem vendedor da venda).
6. **O fim do contrato, a suspensão definitiva ou a troca de pagador** (documento retirado, titular desligado): o riSZon cancela a autorização no Asaas na mesma operação, junto com as cobranças vivas.
7. **Os dependentes cobrados à parte** (o CPF do titular): a mesma oferta, uma autorização por titular.

### 26.4 Duas partes, para reduzir o risco

| Parte | O que entra | Migração |
|---|---|---|
| **1a — a adesão** | A base (autorização, chamadas, avisos de autorização), a Central (margem e item da conta), a oferta, a página do QR Code, o 1º pagamento com a parte da RisLife a pagar, a recusa e a expiração | 4036 |
| **1b — os débitos** | A rotina mensal, a cobrança vinculada, os avisos de instrução, as novas tentativas, a recusa por teto, o cancelamento pelo pagador, a suspensão que espera as tentativas | 4037 |

A 1b só vai à produção depois de a 1a ter uma adesão de verdade (a da homologação, C15/C16).

### 26.5 As provas

- **Sandbox:** criar a autorização pela API e pagar o QR Code pela interface do sandbox, marcando "Autorizo o uso de Pix Automático" (a resposta do Asaas, 24.10.1, item 8): prova a adesão, o aviso de ativação e a baixa do 1º pagamento (com a pergunta 19 respondida). **O sandbox não simula** o débito do ciclo seguinte, a recusa nem a recusa por teto.
- **Ensaio no treino**, em transação desfeita, provado quebrando: os avisos simulados no formato da documentação (ativada, recusada, cancelada, instrução recusada por saldo e por teto), as novas tentativas, a rotina mensal, a suspensão.
- **A migração** aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha, mantendo a lista da 4031 à 4035.
- **Homologação:** C15 a C18 com uma empresa de teste paga pelo dono (R$ 10,00).

### 26.6 O que trava a construção

1. **Pergunta 19** (como reconhecer o pagamento do QR Code inicial) — sem ela, a baixa do 1º pagamento não tem como ser ligada à mensalidade.
2. **Perguntas 16** (ler o teto), **18** (a permissão da chave) e **20** (a validade máxima do QR Code).
3. **A conta da franqueadora com o Pix Automático liberado** e a chave nova.
4. O "pode" do dono.

A pergunta 13 (o desconto) não trava: a mensalidade do Empresarial não tem desconto.

### 26.7 Os números e as outras frentes

- **Migrações 4036 e 4037.** A 4035 foi usada pela sessão da nuvem (o CAEPF do Empresarial, OC-00052), que mexe em `corporate_charge_prepare` e `corporate_charge_retry`: a 4036 e a 4037 partem dela. As linhas da lista ficam nas posições 42 e 43.
- O código do Empresarial muda pouco (a aba Cobranças, a geração pela rotina, a suspensão). Não há sessão ativa no Empresarial hoje; a versão do Empresarial sobe junto (0.116.0).

### 26.8 Decisões para o dono

1. **A rotina mensal só para quem paga por Pix Automático**, e os de boleto continuam gerados à mão? (Ou a rotina para todas as empresas, aposentando o lote manual.)
2. **As antecedências:** a mensalidade gerada 15 dias antes do vencimento, e a cobrança vinculada 7 dias úteis antes?
3. **A suspensão espera o fim das novas tentativas** (7º dia) para quem paga por Pix Automático?
4. **O 1º pagamento é a mensalidade do mês da adesão,** pelo QR Code (o boleto vivo dela é cancelado)?
5. **A página pública do QR Code**, mandada pela equipe por WhatsApp ou e-mail?
6. **Quem é avisado:** a equipe de cobranças do Empresarial, o Financeiro da Franqueadora e o Admin Master?
7. **Em duas partes** (1a, a adesão; 1b, os débitos)?

### 26.9 Aprovação (Jeferson, 18/12/2026)

**O plano foi aprovado inteiro, com as 7 decisões de 26.8 como propostas:**
1. a rotina mensal só para quem paga por Pix Automático; os de boleto continuam gerados à mão;
2. a mensalidade gerada 15 dias antes do vencimento, e a cobrança vinculada 7 dias úteis antes;
3. a suspensão espera o fim das novas tentativas (7º dia) para quem paga por Pix Automático;
4. o 1º pagamento é a mensalidade do mês da adesão, pelo QR Code (o boleto vivo dela é cancelado);
5. a página pública do QR Code, mandada pela equipe por WhatsApp ou e-mail;
6. os avisos à equipe de cobranças do Empresarial, ao Financeiro da Franqueadora e ao Admin Master;
7. em duas partes: 1a (a adesão, 4036) e 1b (os débitos, 4037).

**Os números:** a 4035 foi usada pela nuvem (o CAEPF do Empresarial); a 4036 e a 4037 ficam reservadas no `CLAUDE.md` do `main`.

**A construção espera:** a resposta à pergunta 19 (como reconhecer o pagamento do QR Code inicial) e às 16, 18 e 20; a conta da franqueadora com o Pix Automático liberado e a chave nova; e o "pode" do dono.

## 27. ASA4B, entrega 2 — O Pix Automático nas mensalidades do PPR+ e da Ortodontia: PLANO APROVADO (18/12/2026; migração 4038 reservada; nada construído)

Pedido do dono em 18/12/2026. Usa a base da entrega 1 (seção 26: a autorização, os avisos, as novas tentativas, a recusa por teto, a Central) e segue as decisões de 24.9 e 24.10.7 a 24.10.10. **Só começa depois de a entrega 1 estar construída e provada.**

### 27.1 Como é hoje (levantado em 18/12/2026)

**PPR+**
- **A venda** escolhe o meio da mensalidade entre boleto, Pix, cartão de crédito recorrente, débito recorrente e Pix recorrente (o padrão da tela é o **cartão recorrente**), e o dia da cobrança (1 a 28).
- **A 1ª mensalidade** nasce quando o contrato é assinado, só para boleto ou Pix e com a unidade ligada; sai no Asaas **na hora**. A baixa dela ativa a adesão.
- **As seguintes** nascem sozinhas no dia 1 do mês anterior (rotina diária das 7h), só para adesão ativa, boleto ou Pix, e unidade ligada; a cobrança vai ao Asaas pela janela de 15 dias.
- **O valor** é o da adesão; muda quando entra ou sai dependente. Não há reajuste anual automático.
- **Atraso:** suspende aos 30 dias; aos 90 avisa o Gerente a cada 7 dias (não cancela).
- **O pagador:** o responsável financeiro, senão o titular.

**Ortodontia**
- **O caso** tem o meio no acordo da venda e no lote: Pix recorrente, débito recorrente, cartão recorrente, cartão parcelado, boleto, à vista no período, Pix, cartão e dinheiro.
- **As mensalidades** nascem **todas de uma vez**, no lote (no fechamento da venda e na renovação). Vão ao Asaas pela janela de 15 dias.
- **O desconto de pontualidade** vai ao Asaas como desconto até o vencimento; a baixa o refaz se pago em dia.
- **O valor** é fixo no lote; muda na renovação (reajuste anual sugerido depois de 12 meses).
- **Atraso:** só marca atrasada; não há suspensão automática.

**Os meios "recorrentes" hoje (correção da 24.1)**
- **Nem no PPR+ nem na Ortodontia** o Pix recorrente, o débito recorrente e o cartão recorrente vão ao Asaas: a tradução do meio para o Asaas (`_ppr_fee_billing`, `_ortho_fee_billing`) não os reconhece, e a mensalidade **é cobrada por fora** pela unidade, com a baixa à mão. É o "ajuste 2" da 4018 (19.32.10).
- ⚠️ **A 24.1 estava errada** ao dizer que, na Ortodontia, o Pix recorrente sai como Pix avulso, o cartão recorrente pelo link e o débito recorrente como boleto: essa era a tabela original da 19.32.5, substituída pelo ajuste 2.
- **Trocar de meio:** um a um, só para boleto ou Pix (PPR+) ou boleto, Pix ou cartão (Ortodontia), com a concordância do cliente registrada. Não existe caminho para voltar a um meio recorrente.

**A troca de unidade**
- O PPR+ do titular muda de unidade **cancelando a adesão na unidade antiga e fazendo uma nova** na nova, ligada à antiga ("Continuar o PPR+"); o cancelamento derruba as mensalidades futuras e as cobranças vivas.
- **A Ortodontia não tem transferência de caso.** A transferência do cliente não mexe em PPR+, Ortodontia nem cobranças.

### 27.2 O desenho

**1. O meio "Pix Automático".**
- Na tela, o "PIX recorrente" passa a se chamar **"Pix Automático"** (venda do PPR+, acordo e renovação da Ortodontia, adesão, caso, contratos). **O valor gravado continua `pix_recorrente`** (sem migrar dados; decisão 1).
- **"Débito recorrente" sai das vendas novas** (24.9, item 6). Quem já tem continua com o meio gravado e é chamado para o Pix Automático (item 6 abaixo).
- **"Cartão recorrente" fica** nas vendas, como hoje, até a entrega 4.

**2. A chave da unidade** (24.9, item 7): Central › Cobranças automáticas ganha "**Pix Automático a partir de…**", separada da chave das mensalidades. Para ligar, a unidade precisa:
- da conta Asaas com o item "Pix Automático liberado" marcado (CNPJ com pelo menos 6 meses) e a chave de API nova (entrega 1);
- da chave das mensalidades já ligada;
- de marcar "Avisei os clientes", depois de ver quantos entram (como na 4018).

**3. A adesão (a 1ª mensalidade é o QR Code inicial).**
- **PPR+ novo com Pix Automático:** a 1ª mensalidade, que hoje nasce na assinatura e sai na hora, sai como **QR Code inicial da autorização** (a página do QR Code da entrega 1, mandada pela Recepção por WhatsApp). Paga e autorizada: a adesão é ativada como hoje, e as seguintes são debitadas.
- **Ortodontia nova com Pix Automático:** a 1ª mensalidade do lote sai como QR Code inicial, quando entra na janela.
- **A taxa da rede dessa 1ª** vai "a cobrar" da unidade (o QR Code inicial não aceita split; 24.10.7), e a tela diz isso.
- **Paga sem autorizar:** a mensalidade fica paga; a oferta volta na seguinte, no máximo 2 vezes; depois, Pix avulso pelo link (decisão 2).
- **Não paga até o vencimento:** a autorização é recusada; sai o Pix avulso pelo link, como uma mensalidade comum.

**4. As mensalidades seguintes.**
- **Com a autorização ativa:** a cobrança vinculada à autorização (Pix, com o split do dia) é criada **7 dias úteis antes do vencimento** (a janela própria do Pix Automático; as outras continuam nos 15 dias corridos). O débito acontece no vencimento.
- **Sem autorização ativa** (aguardando, recusada, cancelada pelo cliente): **a mensalidade sai como Pix avulso pelo link**, pela janela de hoje, e não mais por fora (decisão 2).

**5. A recusa do débito** (o mecanismo da entrega 1):
- **sem saldo:** novas tentativas nos dias 2, 4 e 6;
- **PPR+ e Ortodontia sem desconto:** esgotadas as tentativas, o link da própria cobrança vai pela régua;
- **Ortodontia com desconto de pontualidade** (24.9, item 3): o débito e as 3 tentativas saem com o desconto; recusada a 3ª, o riSZon põe o **valor cheio** na frente do cliente e manda o link, sozinho. Como o valor cheio aparece depende da pergunta 13;
- **acima do teto:** sem tentativas; aviso; "Mandar o Pix deste mês" e "Gerar boleto deste mês";
- **o PPR+ suspende aos 30 dias** como hoje: as tentativas terminam no 6º dia, sem conflito.

**6. Quem já tem meio recorrente (cobrado por fora hoje).** Quando a unidade liga a chave do Pix Automático:
- **Pix recorrente e débito recorrente:** a próxima mensalidade de cada um sai como **QR Code inicial** (a oferta do Pix Automático), e a unidade avisa o cliente. A tela da chave mostra a lista antes de ligar. O débito recorrente passa a `pix_recorrente` com a concordância registrada (o mesmo registro da troca de meio de hoje).
- **Cartão recorrente:** continua por fora até a entrega 4 (decisão 3).

**7. O piso do teto** (24.10.8): PPR+ 15% e Ortodontia 15% sobre a mensalidade, enviados na autorização.
- **PPR+:** quando entra dependente e a mensalidade passa do piso, a tela avisa ("pode ser recusado se o valor máximo que o cliente definiu for menor; oriente o cliente").
- **Ortodontia:** na renovação do lote com reajuste, a tela avisa quantos clientes pagam por Pix Automático e se o valor novo passa do piso.

**8. O fim e a pausa.**
- **Adesão cancelada, caso finalizado ou interrompido, distrato:** a autorização é cancelada no Asaas na mesma operação, junto com as cobranças vivas (o caminho de hoje).
- **PPR+ suspenso e caso suspenso:** a autorização **fica** (não há cobrança nova para debitar); na reativação, as mensalidades voltam a ser debitadas.

**9. A troca de unidade.**
- **PPR+:** o caminho de hoje (cancelar na unidade antiga e "Continuar o PPR+" na nova) já cancela a autorização na antiga; a 1ª mensalidade na nova sai como QR Code inicial (24.10.3, item 4). A tela da adesão nova avisa: "Este cliente pagava por Pix Automático na unidade X. Ele precisa autorizar de novo."
- **Ortodontia:** fora desta entrega (não há transferência de caso; decisão 5).

**10. Os avisos** (decisão 4): à **Recepção e ao Gerente** da unidade, como os do atraso do PPR+ hoje.

**11. As telas.**
- **Adesão do PPR+ e caso da Ortodontia:** a situação do Pix Automático (aguardando, ativa, recusada, cancelada, com o motivo), o próximo débito, "Oferecer Pix Automático", "Mandar o link do QR Code" e "Cancelar o Pix Automático".
- **Mensalidades (PPR+ e Ortodontia):** na cobrança, "Pix Automático · débito em dd/mm", a recusa e as tentativas.
- **Central:** a chave da unidade e a lista de quem entra.

### 27.3 As provas

- **Ensaio no treino**, em transação desfeita, provado quebrando: a adesão do PPR+ pelo QR Code (ativa a adesão), a 1ª da Ortodontia, a mensalidade com autorização (7 dias úteis), sem autorização (Pix avulso), a recusa com e sem desconto, o valor cheio depois da 3ª tentativa, o teto, o cancelamento e a suspensão, a troca de unidade do PPR+, a chave da unidade e a lista de quem entra.
- **A migração** aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha, mantendo a lista.
- **Sandbox:** só a adesão (o QR Code pago pela interface com "Autorizo"); o débito e as recusas não são simulados.
- **Homologação:** C15 a C18 com uma adesão de PPR+ de teste paga pelo dono numa unidade.

### 27.4 O que trava

1. **A entrega 1 construída e provada** (a base).
2. **A pergunta 13** (o desconto da Ortodontia no débito e nas tentativas) e as que travam a entrega 1 (19, 16, 18, 20).
3. **As contas de Cambé e Londrina** com o Pix Automático liberado (CNPJ com 6 meses) e as chaves de API novas.
4. O "pode" do dono.

### 27.5 Tamanho e números

- **Média:** a base já existe; entram a chave da unidade, a tradução do meio, a janela de 7 dias úteis, a oferta para quem já tem meio recorrente, o desconto da Ortodontia, os avisos e as telas.
- **Uma migração: a 4038**, reservada no `CLAUDE.md` do `main` na aprovação (18/12/2026). As outras sessões passam a usar a 4039. A linha da lista fica na posição 44.
- Mexe em telas do PPR+ e da Ortodontia (frentes do core): sem sessão ativa nelas hoje.

### 27.6 Decisões para o dono

1. **O nome muda e o valor gravado fica:** "PIX recorrente" vira "Pix Automático" nas telas, e o banco continua com `pix_recorrente` (sem migrar dados)?
2. **Sem autorização ativa, a mensalidade sai como Pix avulso pelo link** (e não mais cobrada por fora)? Vale também depois das 2 ofertas recusadas.
3. **O cartão recorrente continua por fora** até a entrega 4?
4. **Os avisos à Recepção e ao Gerente** da unidade?
5. **A Ortodontia sem troca de unidade** nesta entrega (não existe transferência de caso hoje)?
6. **Quem já tem Pix recorrente ou débito recorrente** recebe a oferta na próxima mensalidade quando a unidade ligar a chave, com o débito recorrente passando a Pix Automático?

### 27.7 Aprovação (Jeferson, 18/12/2026)

**O plano foi aprovado inteiro, com as 6 decisões de 27.6 como propostas:**
1. "PIX recorrente" vira "Pix Automático" nas telas; o valor gravado continua `pix_recorrente`, sem migrar dados;
2. sem autorização ativa (também depois das 2 ofertas recusadas), a mensalidade sai como Pix avulso pelo link, e não mais cobrada por fora;
3. o cartão recorrente continua por fora até a entrega 4;
4. os avisos vão à Recepção e ao Gerente da unidade;
5. a Ortodontia fica sem troca de unidade nesta entrega;
6. quem já tem Pix recorrente ou débito recorrente recebe a oferta na próxima mensalidade quando a unidade ligar a chave, e o débito recorrente passa a Pix Automático com a concordância registrada.

**Acréscimo do dono (19/12/2026, "Sim, inclua"):** quem está no **Pix pelo link** (`pix`, "PIX (pelo Asaas, um por mês)") também recebe a oferta do Pix Automático, do mesmo jeito do item 6 (na próxima mensalidade depois de a unidade ligar a chave; a autorização com a concordância registrada; recusada, continua no Pix pelo link). Motivo: enquanto o Pix Automático não existe, o cliente que o escolhe na adesão é cadastrado no Pix pelo link (orientação dada ao dono em 19/12/2026), e não pode ser esquecido quando a entrega sair. Vale para o PPR+ e para a Ortodontia. Nada construído.

**O número:** a 4038, reservada no `CLAUDE.md` do `main`.

**A construção espera:** a entrega 1 (seção 26) construída e provada; a resposta à pergunta 13 e às que travam a entrega 1; as contas de Cambé e Londrina com o Pix Automático liberado e as chaves novas; e o "pode" do dono.

## 28. ASA4B, entrega 3 — O Pix Automático nas parcelas do plano de tratamento: PLANO APROVADO (18/12/2026; migração 4039 reservada; nada construído)

Pedido do dono em 18/12/2026. Usa a base da entrega 1 (seção 26) e as peças da entrega 2 (seção 27: a chave da unidade, o desconto com o valor cheio depois da 3ª tentativa). **Só começa depois das entregas 1 e 2 construídas e provadas.**

### 28.1 Como é hoje (levantado em 18/12/2026)

- **Os meios da parcela:** Pix, boleto, cartão (à vista pelo link), cartão parcelado (maquininha, só na regra antiga), cartão parcelado pelo Asaas, crédito recorrente e depósito à vista; na venda direta, também dinheiro e permuta. **Não existe Pix recorrente nem "crediário" no plano.** O "crédito recorrente" é só um rótulo: nada o cobra, e o banco recusa emitir cobrança para ele.
- **Na negociação do consultor,** todas as parcelas têm o meio da negociação (só a entrada pode ter meio próprio, 4033). **Na venda direta da regra nova,** cada parcela tem o seu meio (4011).
- **O cronograma:** entrada opcional e N parcelas iguais, mês a mês no mesmo dia, mas **dá para mudar a data e o valor de cada uma** (a soma fecha com o total). O máximo de parcelas vem das Regras Comerciais.
- **A cobrança:** com o contrato assinado e a unidade ligada, a rotina diária emite cada parcela pela janela de 15 dias (Pix, boleto e, na regra nova, cartão). Há também a forma 2 (todos os boletos de uma vez, no carnê) e o cartão parcelado pelo Asaas (um bloco só). O pagador é o responsável financeiro; a conta é a da unidade.
- **Multa e juros:** 2% e 1% ao mês; e o **desconto** é a perda do benefício de programa por atraso (vale até o vencimento).
- **Atraso:** o selo "Em atraso" depois de 3 dias úteis, a régua, a reemissão até 7 dias; com 60 dias, o Gerente é avisado para decidir o distrato. **Não há suspensão do tratamento** no sistema.
- **Renegociação:** assinado o acordo, os boletos vivos das parcelas antigas são cancelados e as parcelas novas entram na rotina.
- **Distrato:** as parcelas em aberto caem, com as cobranças vivas canceladas antes.
- **Trocar meio:** só na venda direta da regra nova (na negociação, recusado).
- **Troca de unidade do cliente:** move o plano de tratamento, mas **não as parcelas nem as cobranças**: elas continuam na conta Asaas da unidade de origem.

### 28.2 O desenho

**1. O meio novo "Pix Automático"** (`pix_automatico` nas parcelas, na negociação e na venda direta).
- Oferecido **só na regra nova** (negociação `asa4` e venda direta `asa4`) e **só com a chave da unidade ligada** (a da entrega 2).
- Na negociação, vale para **todas as parcelas** (a entrada pode ter meio próprio, como hoje). Na venda direta, por parcela.
- **Não combina** com a forma 2 (todos os boletos de uma vez) nem com o cartão parcelado: a tela não oferece.

**2. O cronograma mensal.** A autorização do Pix Automático é mensal (`MONTHLY`), e o Asaas recusa débito com "vencimento incompatível com as regras da recorrência" (`DUE_DATE_MISMATCH`). Até o Asaas dizer o que é compatível (pergunta 25), **o Pix Automático só é oferecido em cronograma mensal no mesmo dia** (no máximo uma parcela por mês). Mudar a data de uma parcela tira o Pix Automático dela (volta a Pix avulso), com o aviso na tela. Valores diferentes são aceitos (a autorização não tem valor fixo).

**3. O 1º pagamento (o QR Code inicial).**
- **Com entrada:** a entrada é o QR Code inicial, pago no fechamento (a página do QR Code da entrega 1, mostrada na tela e mandada ao cliente). O pagamento dela fecha a venda, como hoje (D21).
- **Sem entrada:** a 1ª parcela é o QR Code inicial, quando entra na janela.
- **A taxa da rede desse 1º pagamento** vai "a cobrar" da unidade (o QR Code inicial não aceita split; 24.10.7), e a tela diz isso.
- **Pago sem autorizar, ou recusado:** o que já vale na entrega 2 — a parcela fica paga (ou sai como Pix avulso), a oferta volta na parcela seguinte no máximo 2 vezes, e depois as parcelas saem como **Pix avulso pelo link**.

**4. As parcelas seguintes:** com a autorização ativa, a cobrança vinculada é criada **7 dias úteis antes do vencimento**, com a multa, os juros e o desconto do benefício, como hoje. Sem autorização ativa, Pix avulso pela janela de hoje.

**5. O atraso** (o mesmo da Ortodontia, 24.9 item 3): o débito e as 3 novas tentativas (dias 2, 4 e 6) saem **pelo valor do vencimento** (com o benefício); recusada a 3ª, o riSZon põe o **valor cheio** (sem o benefício, com multa e juros) na frente do cliente e manda o link, sozinho. Depende da pergunta 13. **Acima do teto:** sem tentativas; aviso; "Mandar o Pix desta parcela" e "Gerar boleto desta parcela". Nada muda no selo "Em atraso" nem no aviso dos 60 dias.

**6. O piso do teto** (24.10.8): **20%** sobre **a maior parcela** do cronograma. Se uma renegociação criar parcela acima do piso, a tela avisa ("oriente o cliente a rever o valor máximo no banco").

**7. A renegociação.** O acordo é do mesmo pagador e da mesma conta: **a autorização continua**, e as parcelas novas do acordo com Pix Automático são debitadas por ela. As parcelas antigas são canceladas como hoje (o cancelamento da cobrança cancela o débito agendado). O acordo segue a regra do cronograma mensal (item 2).

**8. O distrato e o cancelamento do plano:** a autorização é cancelada no Asaas na mesma operação, junto com as cobranças vivas (o caminho de hoje).

**9. A troca de unidade do cliente:** as parcelas e as cobranças continuam na conta da unidade de origem (o comportamento de hoje), e **a autorização também**: os débitos seguem para a unidade de origem até o fim do contrato. Nada muda nesta entrega (decisão 6).

**10. Trocar o meio de um contrato que já existe para Pix Automático:** **fora desta entrega** (decisão 5). Hoje só a venda direta da regra nova troca meio; a negociação não troca.

**11. Os avisos** (decisão 7): à **Recepção, ao Gerente e a quem fechou a venda** (como no cartão parcelado vencido, 4014).

**12. As telas.**
- **Negociação** (painel da negociação e o fechamento) e **venda direta** (o caixa): o meio "Pix Automático", com o aviso do cronograma mensal e do 1º pagamento sem split.
- **Ficha do cliente** (a parcela e a cobrança) e **Cobranças da venda:** a situação da autorização, "Pix Automático · débito em dd/mm", a recusa, as tentativas, "Mandar o link do QR Code", "Cancelar o Pix Automático".
- **O crédito recorrente** continua como está até a entrega 4.

### 28.3 As provas

- **Ensaio no treino**, em transação desfeita, provado quebrando: venda com entrada pelo QR Code (fecha a venda e ativa a autorização), venda sem entrada, parcela com autorização (7 dias úteis), sem autorização (Pix avulso), atraso com o benefício e o valor cheio depois da 3ª tentativa, teto, renegociação mantendo a autorização, distrato cancelando, cronograma com data mudada (tira o Pix Automático).
- **A migração** aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha, mantendo a lista.
- **Sandbox:** só a adesão (o QR Code pago pela interface com "Autorizo").
- **Homologação:** uma venda de teste com o dono como cliente, em duas parcelas.
- **`npm run test:indica`** verde (a venda e o fechamento mexem no Indica).

### 28.4 O que trava

1. **As entregas 1 e 2** construídas e provadas.
2. **As perguntas 13 e 25** e as que travam a entrega 1 (19, 16, 18, 20).
3. O "pode" do dono.

### 28.5 Tamanho e números

- **Média para grande:** o meio novo atravessa a venda (negociação, fechamento, venda direta, cronograma), a emissão e a renegociação; a base do Pix Automático já existe.
- **Uma migração: a 4039**, reservada no `CLAUDE.md` do `main` na aprovação (18/12/2026). As outras sessões passam a usar a 4040. A linha da lista fica na posição 45.
- Mexe em telas do comercial (frente do core): sem sessão ativa nelas hoje.

### 28.6 Decisões para o dono

1. **O meio "Pix Automático" só na regra nova** (negociação e venda direta `asa4`) e só com a chave da unidade ligada?
2. **Só com cronograma mensal no mesmo dia** até o Asaas responder a pergunta 25 (mudar a data de uma parcela tira o Pix Automático dela)?
3. **O 1º pagamento:** a entrada, se houver; senão, a 1ª parcela?
4. **O atraso igual ao da Ortodontia:** as 3 tentativas pelo valor do vencimento e, depois, o valor cheio (sem o benefício, com multa e juros), sozinho?
5. **Sem trocar o meio de contratos que já existem** nesta entrega?
6. **A troca de unidade não muda nada:** as parcelas, as cobranças e a autorização seguem na unidade de origem?
7. **Os avisos à Recepção, ao Gerente e a quem fechou a venda?**
8. **O piso do teto em 20% sobre a maior parcela?**

### 28.7 Aprovação (Jeferson, 18/12/2026)

**O plano foi aprovado inteiro, com as 8 decisões de 28.6 como propostas:**
1. o meio "Pix Automático" só na regra nova (negociação e venda direta `asa4`) e só com a chave da unidade ligada;
2. só com cronograma mensal no mesmo dia até a resposta da pergunta 25 (mudar a data de uma parcela tira o Pix Automático dela);
3. o 1º pagamento é a entrada, se houver; senão, a 1ª parcela;
4. o atraso igual ao da Ortodontia: as 3 tentativas pelo valor do vencimento e, depois, o valor cheio (sem o benefício, com multa e juros), sozinho;
5. sem trocar o meio de contratos que já existem nesta entrega;
6. a troca de unidade não muda nada: as parcelas, as cobranças e a autorização seguem na unidade de origem;
7. os avisos à Recepção, ao Gerente e a quem fechou a venda;
8. o piso do teto em 20% sobre a maior parcela.

**O número:** a 4039, reservada no `CLAUDE.md` do `main`.

**A construção espera:** as entregas 1 e 2 construídas e provadas; as respostas às perguntas 13 e 25 e às que travam a entrega 1; e o "pode" do dono.

## 29. ASA4B, entrega 4 — O cartão de crédito recorrente: PARTE 1 (PPR+) NA PRODUÇÃO (19/12/2026; core 0.528.0, Asaas 0.37.0, migração 4040; nenhuma unidade ligada)

Pedido do dono em 18/12/2026. Segue as decisões de 24.9 (item 1: **B1**, o token com a cobrança criada pelo riSZon), 24.10.4 (sem IP; o item "Tokenização liberada") e 24.10.10. **Não depende do Pix Automático**: usa o caminho genérico das cobranças (4018) e o cartão que já existe (4031). Pode ser construída antes das entregas 1 a 3, se o dono quiser (decisão 1).

### 29.1 Como é hoje (levantado em 18/12/2026)

- **Onde o "cartão recorrente" (`credito_recorrente`) é gravado:**
  - **PPR+:** é o meio que a tela de venda já traz marcado;
  - **Ortodontia:** no acordo da venda, no caso e no lote;
  - **plano de tratamento:** na negociação do consultor;
  - **venda direta da regra nova:** não é oferecido;
  - **Empresarial:** não usa.
- **Em nenhum lugar ele vira cobrança no Asaas:** a mensalidade ou a parcela fica "esperando" e é cobrada por fora pela unidade, com a baixa à mão; a emissão à mão é recusada (`METHOD_NOT_SUPPORTED`).
- **O cartão à vista pelo link** (`CREDIT_CARD`) já é emitido: o paciente digita o cartão na fatura do Asaas, e **o cartão nunca passa pelo riSZon** (há um teste que proíbe os campos do cartão nas telas). O riSZon **não lê nem guarda** o token; não existe tabela de token.
- **A baixa do cartão** acontece na confirmação (`PAYMENT_CONFIRMED`); o recebimento (`PAYMENT_RECEIVED`) só liquida.
- **A recusa do cartão** (4031) é contada por cobrança e avisa o Gerente e quem fechou a venda a partir da 2ª; a cobrança não muda de situação. **O estorno do cartão** tem o limite de 365 dias (4031).
- **A validade do cartão:** não há nada no riSZon (nem aviso de cartão vencendo).
- **A prontidão da unidade na Central** tem 11 itens; "Tokenização liberada" ainda não existe.

### 29.2 O desenho

**1. O meio.** O "cartão recorrente" que já existe passa a ser cobrado pelo Asaas no PPR+, na Ortodontia e no plano de tratamento (só na regra nova), **com a chave da unidade ligada**. Venda direta e Empresarial ficam fora (decisão 5).

**2. A chave da unidade e a prontidão.**
- Central › Cobranças automáticas ganha "**Cartão recorrente a partir de…**", separada das outras chaves.
- Na prontidão da unidade entra o item **"Tokenização liberada"**, marcado pelo Admin Master quando o Asaas liberar a conta; exigido **só** para ligar esta chave (24.10.4).
- **A conferência sozinha:** no 1º cartão pago da unidade, se o Asaas não devolver o token, o riSZon desmarca o item, avisa o Admin Master ("a tokenização não está liberada nesta conta") e a cobrança seguinte daquele contrato sai pelo link de novo.

**3. O 1º pagamento (a captura do token).**
- A 1ª cobrança do contrato com cartão recorrente sai como **cartão pelo link** (o paciente digita o cartão na fatura do Asaas, como hoje):
  - **PPR+:** a 1ª mensalidade, que nasce na assinatura do contrato e sai na hora; a baixa dela ativa a adesão, como no boleto e no Pix;
  - **Ortodontia:** a 1ª mensalidade do lote, quando entra na janela;
  - **plano de tratamento:** a 1ª parcela no cartão recorrente (a entrada pode ter meio próprio).
- **Na confirmação,** o riSZon consulta a cobrança no Asaas (`GET /v3/payments/{id}`) e guarda o **token**, a **bandeira** e os **4 últimos dígitos**. **O número do cartão nunca passa pelo riSZon.**
- **Diferente do Pix Automático, esta 1ª cobrança leva o split** (é uma cobrança comum): nada vai "a cobrar".
- **Pago no débito** (quando a unidade aceita o débito na fatura, 4026), **ou sem token na resposta:** o pagamento vale, a cobrança seguinte sai pelo link de novo, e a tela mostra "o cartão não ficou guardado" (decisão 6).

**4. As cobranças seguintes.**
- **No dia do vencimento,** na rotina das 7h, o riSZon cria a cobrança no Asaas com o token (`creditCardToken`, sem o cartão e **sem IP**, 24.10.4), com o valor, o desconto e o split do dia. O cartão é cobrado na hora (decisão 2).
- **Por que no vencimento e não antes:** a cobrança com token é cobrada na criação; criada antes, o paciente pagaria antes do vencimento. A rotina de 15 dias continua valendo para os outros meios.
- **O paciente vê** a cobrança na fatura do cartão; o riSZon manda o recibo pelo aviso do Asaas, como hoje.

**5. A recusa.**
- **Novas tentativas com o mesmo cartão nos dias 2, 4 e 6** depois do vencimento (as mesmas do Pix Automático, 24.9 item 5), sempre uma por dia, dentro do limite do Asaas (2 tentativas por hora com o mesmo cartão). Como tentar de novo numa cobrança recusada depende da pergunta 26.
- **Ortodontia e plano de tratamento com desconto ou benefício:** as tentativas saem pelo valor do vencimento; recusada a 3ª, o valor cheio (sem o benefício, com multa e juros), como no Pix Automático (24.9 item 3 e 28.2 item 5).
- **Esgotadas as tentativas:** o riSZon cancela a cobrança do cartão e emite um **Pix avulso** pelo link, pelo caminho de hoje, e manda ao cliente junto com "**Trocar o cartão**" (decisão 3). A fatura de cartão não aceita Pix, por isso a troca.
- **O PPR+ suspende aos 30 dias** como hoje: as tentativas terminam no 6º dia, sem conflito.
- O aviso da recusa de hoje (4031) continua; a partir da 2ª recusa da mesma cobrança, a unidade é avisada (item 9).

**6. "Trocar o cartão".**
- Na adesão, no caso, na negociação e na ficha: "**Mandar o link para trocar o cartão**". A **próxima cobrança** do contrato sai como cartão pelo link; paga, o token novo substitui o antigo (o antigo fica guardado como substituído, para a auditoria).
- **Não existe tela para digitar o cartão no riSZon** (a regra do cartão: o cartão nunca passa pelo riSZon).
- **O cartão venceu:** o riSZon não sabe a validade; o Asaas recusa, e o caminho é o da recusa (item 5). Se o Asaas atualizar o cartão sozinho (pergunta 28), nada muda.

**7. Quem já tem cartão recorrente (cobrado por fora hoje).**
- Quando a unidade liga a chave, a tela mostra a lista dos contratos com cartão recorrente (PPR+, Ortodontia, plano) e pede, **para cada um ou para todos**, a confirmação "**Cancelei a cobrança recorrente fora do riSZon**" (a recorrência da maquininha ou de outro sistema), **para não cobrar em dobro** (decisão 4).
- Confirmado, a próxima mensalidade ou parcela daquele contrato sai como cartão pelo link (a captura do token), e a unidade avisa o cliente. Sem a confirmação, o contrato continua por fora.

**8. O fim, a pausa e a troca de unidade.**
- **Adesão cancelada, caso finalizado ou interrompido, distrato, plano cancelado:** as cobranças vivas são canceladas como hoje, e **o token é desativado** (nenhuma cobrança nova usa).
- **PPR+ suspenso:** o token fica; na reativação, as cobranças voltam a usar o token.
- **Renegociação do plano:** o pagador e a conta são os mesmos; as parcelas novas no cartão recorrente usam o mesmo token.
- **Troca de unidade:** o token só vale na conta que o criou (24.10.1, item 9). **PPR+:** a adesão nova na unidade nova começa pelo link (o aviso na tela, como no Pix Automático). **Ortodontia:** não há transferência de caso. **Plano de tratamento:** as parcelas e o token seguem na unidade de origem (28.2 item 9).

**9. Os avisos:** à **Recepção e ao Gerente** da unidade; no plano de tratamento, também a **quem fechou a venda** (como nas entregas 2 e 3). Avisos: o cartão não ficou guardado, a recusa esgotada (com o Pix avulso mandado), o token trocado, a tokenização não liberada (ao Admin Master).

**10. O estorno e a contestação:** sem mudança. Cada cobrança do cartão recorrente é uma cobrança de cartão à vista: o estorno de até 365 dias (4031) e a contestação de hoje valem para ela.

**11. As telas.**
- **Venda** (PPR+, acordo da Ortodontia, negociação do plano): o cartão recorrente passa a dizer "o 1º pagamento é pelo link; os seguintes são cobrados no cartão guardado, no dia do vencimento".
- **Adesão, caso, negociação e ficha:** "Cartão guardado: Visa final 1234 · desde dd/mm", a próxima cobrança, as recusas e as tentativas, "Mandar o link para trocar o cartão".
- **Central:** a chave da unidade, o item "Tokenização liberada" e a lista de quem entra.

**12. O termo de privacidade:** ganha uma frase: "No cartão recorrente, o cartão fica guardado no Asaas; o riSZon guarda só um código (token), a bandeira e os 4 últimos dígitos, e o usa para cobrar as mensalidades e parcelas no vencimento." O PDF é gerado de novo.

### 29.3 Os dados (uma migração)

- **`card_tokens`:** a conta, o cliente do Asaas, o pagador, o contrato de origem (adesão, caso, negociação), o **token guardado no cofre do Supabase** (como a chave de API da unidade), a bandeira, os 4 últimos dígitos, a situação (ativo, substituído, desativado) e as datas.
- **`charges`:** a ligação com o token e o número da tentativa.
- **`gateway_auto_charge_units`:** a data "cartão recorrente a partir de…".
- **`gateway_accounts`:** a marca "Tokenização liberada" (quem marcou, quando) e o item na prontidão.
- **Sem mudar a regra do banco dos meios:** `credito_recorrente` continua o valor gravado.

### 29.4 As provas

- **Ensaio no treino**, em transação desfeita, provado quebrando: a 1ª mensalidade do PPR+ pelo link (ativa a adesão e guarda o token), a cobrança no vencimento com o token e o split, a recusa e as 3 tentativas, o valor cheio e o Pix avulso, a troca do cartão, o pago no débito sem token, o cancelamento desativando o token, a chave da unidade com a confirmação da recorrência antiga.
- **A migração** aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha, mantendo a lista.
- **Sandbox (dá para provar quase tudo):** a captura do token pela fatura com o cartão de teste, a cobrança com o token e o split, a recusa com o cartão de teste de recusa, a nova tentativa (pergunta 26), o token de uma conta usado em outra (deve recusar).
- **Homologação:** uma adesão de PPR+ de teste com o cartão do dono, por 2 meses; o estorno das duas.
- **Testes:** a guarda de hoje (os campos do cartão proibidos nas telas) continua passando.

### 29.5 O que trava

1. **A tokenização liberada** nas contas de Cambé e Londrina (o dono pediu ao Asaas).
2. **As perguntas 26 a 29** (a nova tentativa, o débito, a atualização do cartão, a cobrança com token no vencimento).
3. O "pode" do dono.

### 29.6 Tamanho e números

- **Média:** o caminho das cobranças já existe; entram o token, a cobrança no vencimento, as tentativas, a troca do cartão, a chave, a prontidão e as telas de três produtos.
- **Uma migração: a 4040**, reservada no `CLAUDE.md` do `main` na aprovação (18/12/2026). As outras sessões passam a usar a 4041.
- Mexe em telas do PPR+, da Ortodontia e do comercial (frentes do core): sem sessão ativa nelas hoje.

### 29.7 Decisões para o dono

1. **A ordem:** como não depende do Pix Automático, o cartão recorrente pode vir **antes** das entregas 1 a 3 (o PPR+ já vende com ele marcado, e a tokenização deve sair antes da liberação do Pix Automático). Constrói primeiro o cartão recorrente, ou mantém a ordem (por último)?
2. **A cobrança com o token no dia do vencimento** (às 7h)?
3. **A recusa:** 3 novas tentativas (dias 2, 4 e 6) com o mesmo cartão; depois, o Pix avulso pelo link (com o valor cheio onde há desconto ou benefício) e o link para trocar o cartão?
4. **Quem já tem cartão recorrente** só entra depois de a unidade confirmar que cancelou a recorrência fora do riSZon (contrato a contrato ou todos de uma vez)?
5. **Onde vale:** PPR+, Ortodontia e plano de tratamento (regra nova); venda direta e Empresarial ficam fora?
6. **Pago no débito ou sem token:** a cobrança seguinte sai pelo link de novo, com o aviso "o cartão não ficou guardado"?
7. **Os avisos** à Recepção e ao Gerente; no plano, também a quem fechou a venda?
8. **A frase nova no termo de privacidade** (item 12)?

### 29.8 Aprovação (Jeferson, 18/12/2026)

**O plano foi aprovado inteiro ("Aprovo"), com as decisões 2 a 8 de 29.7 como propostas:**
2. a cobrança com o token no dia do vencimento, às 7h;
3. a recusa: 3 novas tentativas (dias 2, 4 e 6) com o mesmo cartão; depois, o Pix avulso pelo link (com o valor cheio onde há desconto ou benefício) e o link para trocar o cartão;
4. quem já tem cartão recorrente só entra depois de a unidade confirmar que cancelou a recorrência fora do riSZon;
5. vale no PPR+, na Ortodontia e no plano de tratamento (regra nova); venda direta e Empresarial ficam fora;
6. pago no débito ou sem token: a cobrança seguinte sai pelo link de novo, com o aviso;
7. os avisos à Recepção e ao Gerente; no plano, também a quem fechou a venda;
8. a frase nova no termo de privacidade (o PDF gerado de novo).

**A decisão 1 (a ordem), confirmada pelo dono em 18/12/2026: "Cartão antes".** O cartão recorrente é construído **antes** das entregas do Pix Automático. Substitui a ordem de 24.10.10 e 24.9 item 8:

| Ordem | Entrega | Migração |
|---|---|---|
| — | O MED do Pix | 4034 (no ar) |
| 1 | **Cartão de crédito recorrente** (seção 29) | 4040 |
| 2 | Pix Automático no Empresarial, a base (seção 26) | 4036 e 4037 |
| 3 | Pix Automático no PPR+ e na Ortodontia (seção 27) | 4038 |
| 4 | Pix Automático no plano de tratamento (seção 28) | 4039 |

- Os números das migrações não mudam: a lista de cada uma acrescenta só a própria linha, então a 4040 pode ser aplicada antes da 4036.
- **Consequência nas seções 27 e 28:** onde elas dizem "o cartão recorrente continua por fora até a entrega 4", passa a valer "o cartão recorrente já é cobrado pelo Asaas (seção 29)"; nada mais muda nelas.

**O número:** a 4040, reservada no `CLAUDE.md` do `main`.

**A construção espera:** a tokenização liberada nas contas de Cambé e Londrina; as respostas às perguntas 26 a 29; e o "pode" do dono. **Não espera** nenhuma resposta sobre o Pix Automático.

### 29.10 O que o sandbox respondeu (19/12/2026, construção começou com o "pode" do dono)

Prova `scripts/asaas-prova-token-cartao-sandbox.mjs` (conta de teste de Londrina e de Cambé, pagador sem contato, cartão de teste publicado pelo Asaas; tudo estornado e apagado no fim):

| | Pergunta | Resposta do sandbox |
|---|---|---|
| A | A 1ª cobrança paga no cartão devolve o token? | **Sim.** `creditCard.creditCardToken`, `creditCardBrand` (VISA) e `creditCardNumber` (os 4 últimos) vêm na resposta do pagamento e no `GET /payments/{id}`. A tokenização veio liberada no sandbox. |
| B | **Pergunta 29:** a cobrança criada com `creditCardToken` (sem remoteIp) é cobrada na criação? | **Sim, na hora**, nasce `CONFIRMED`, **mesmo com o vencimento 10 dias à frente**. Confirma o desenho: criar só no dia do vencimento. |
| C | **Pergunta 26:** como tentar de novo? | Numa cobrança de cartão **pendente** (criada sem token), `POST /payments/{id}/payWithCreditCard` com **só o `creditCardToken`** (sem remoteIp) paga a cobrança. É o caminho escolhido: a cobrança nasce pendente no vencimento e é paga com o token; recusada, **a mesma cobrança** é tentada de novo nos dias 2, 4 e 6 (sem cobrança nova), e o link dela continua valendo para o paciente pagar. |
| D | O token de uma conta vale em outra? | **Não.** Na conta de Cambé: `invalid_creditCard: CreditCardToken … não encontrado`. Confirma 29.2 item 8. |
| E | A cobrança com token leva o split? | **Sim** (1 split na cobrança, `CONFIRMED`). |

- **Continuam com o Asaas:** a 27 (pagamento no débito na fatura gera token?), a 28 (cartão vencido ou reemitido; o motivo da recusa) e a 30 (token de assinatura criada no painel). A 26 e a 29 estão respondidas no sandbox; se o e-mail ainda não foi, podem sair dele (ou ficar, para confirmar na produção).
- **A recusa com token não foi provocada** no sandbox (o cartão de teste aprova): o caminho da recusa é provado no ensaio do treino com o aviso simulado.

### 29.11 A construção da parte 1: a base e o PPR+ (19/12/2026, com o "pode" do dono)

- **Dividida em duas partes**, para caber numa entrega provada: a **4040** (a base e o **PPR+**, que já vende com o cartão recorrente marcado) e a **4040a** (a Ortodontia e o plano de tratamento, com o valor cheio depois da 3ª tentativa). O desenho de 29.2 vale para as duas.
- **Versão:** core **0.528.0** (a 0.527.0 está numa branch da nuvem), Asaas **0.37.0**, migração **4040**, evidência **EV-435**.
- **O caminho escolhido pelo sandbox (29.10 C):** a cobrança com o token nasce **pendente** no dia do vencimento (`CREDIT_CARD`, sem token) e é paga pelo riSZon com `payWithCreditCard` só com o token. Recusada, **a mesma cobrança** é tentada de novo nos dias 2, 4 e 6 (`_card_attempt_record`); falha do Asaas ou da rede não conta como tentativa. Esgotada, o riSZon cancela a cobrança do cartão no Asaas, emite o **Pix de recurso** (vence em 2 dias) e a próxima mensalidade sai pelo link do cartão.
- **O token:** lido no `GET /payments/{id}` depois do pagamento pelo link (no aviso do Asaas, com até 3 segundos, e nas rotinas de 10 em 10 minutos e das 7h), guardado com `vault.create_secret`; a tabela `gateway_card_tokens` não tem regra de leitura (só as funções); o token é **apagado do aviso do Asaas guardado** (`gateway_webhook_events`). Só `src/lib/asaas/cartao-recorrente.ts` lê o token (teste).
- **"Tokenização liberada"** ficou **fora da prontidão geral** da Central (senão travaria as unidades que não usam o cartão): fica no quadro do cartão, em Financeiro › Cobranças automáticas, e só é exigida para ligar a chave do cartão. Desmarca sozinha no 1º cartão pago da conta sem token.
- **A geração do mês e a 1ª mensalidade na assinatura** passam a incluir o cartão recorrente pelo Asaas (só a partir da data da chave; mensalidade sem cobrança viraria atraso).
- **Provas:** a prova do token no sandbox (29.10); o ensaio `scripts/asaas-ensaio-4040-cartao-recorrente.mjs` **41/41** no treino (quebrado: 0/1); a 4040 aplica, roda de novo, desfaz e reaplica em CRLF, e os ensaios da 4031, 4034 e 0448 seguem passando; **a prova de ponta a ponta no sandbox** (`asaas-4040-cartao-recorrente.integracao.test.ts`, 3/3): adesão nova → 1ª mensalidade pelo link → paga com o cartão de teste → a baixa pelo aviso do Asaas ativou a adesão → o token guardado (VISA final 4444) → a mensalidade seguinte cobrada no cartão guardado pelo riSZon, **com o split**; estornadas no fim.
- **O termo de privacidade:** a frase de 29.2 item 12 entrou (versão 2, 19/12/2026) e o PDF foi gerado de novo.
- **Não provado:** a recusa real com o token (o cartão de teste do sandbox aprova; a recusa foi provada no ensaio com o resultado simulado); a tentativa numa cobrança já vencida no Asaas (`OVERDUE`); as perguntas 27, 28 e 30 continuam com o Asaas.
- ✅ **A 4040 foi rodada pelo dono na produção em 19/12/2026: `1 · 5 · 3 · 2 · 3 · 1 · 15 · true · true · true · true · 0 · true`** (o esperado). A chave e a tokenização nascem desligadas: nada mudou para as unidades.
- ✅ **`main` 28e9fc4a = 0.528.0 com o "pode" do dono (19/12/2026); conferido de fora:** no GitHub, os testes e o build e as publicações da produção e do Asaas com sucesso (a do treino ainda publicando na conferência); a tela de login da produção mostra 0.528.0.
- ✅ **Tela conferida na produção (19/12/2026, com o dono logado como Admin Master, no ambiente da franqueadora):** em Financeiro › Cobranças automáticas aparece o quadro "Cartão de crédito recorrente pelo Asaas", com "Tokenização liberada: ainda não", o botão "O Asaas liberou: marcar" e a chave travada ("Ligue antes as Mensalidades pelo Asaas"); nada foi clicado. Não conferido: o quadro numa unidade e a adesão. Achado pequeno: o quadro aparece também no ambiente da franqueadora, onde não há PPR+ para cobrar.
- **Falta:** a tokenização liberada pelo Asaas em Cambé e Londrina, a homologação com o cartão do dono (29.4) e a parte 2 (4040a).

### 29.9 Acréscimo: quem já paga o PPR+ por uma assinatura do Asaas (pedido do dono, 18/12/2026)

**A situação:** há clientes do PPR+ que já pagam com cartão recorrente por uma **assinatura criada no painel do Asaas**, na conta da unidade, fora do riSZon. O dono quer trazê-los para o riSZon sem refazer a adesão. Respondido ao dono em 18/12/2026; ele pediu para acrescentar ao plano.

**1. Já hoje (sem construir nada), o registro da adesão.**
- A unidade cadastra a adesão com o meio "cartão recorrente", o mesmo dia de cobrança, o valor, o titular e os dependentes; marca "Contrato assinado" (com o contrato já assinado anexado) e "1ª mensalidade confirmada". A adesão fica ativa.
- **Não há cobrança em dobro:** o riSZon não gera mensalidade para o cartão recorrente hoje (29.1); a assinatura do Asaas continua cobrando, como "por fora".
- ⚠️ **A carência:** o riSZon grava a ativação com a data de hoje, e a carência dos benefícios (`grace_period_days`, contada de `activated_at` em `src/lib/ppr/benefits.ts`) recomeça. Para quem é membro há tempo, isso tira benefícios a que já tem direito. Resolvido no item 2.

**2. A data original da adesão (entra nesta entrega, ou antes, se o dono quiser).**
- A adesão ganha o campo **"Membro do PPR+ desde"** (`member_since`), preenchido só no cadastro de quem já era membro, com a data do contrato original. Não pode ser futura.
- **A carência passa a contar dessa data** quando ela existir; sem ela, de `activated_at`, como hoje.
- **Quem pode:** Gerente e Admin Master, com o motivo e a auditoria (quem, quando, a data). A tela da adesão mostra "Membro desde dd/mm/aaaa (adesão trazida para o riSZon em dd/mm/aaaa)".
- Nada muda nas mensalidades, na suspensão nem nos relatórios de vendas (a venda continua sendo a data do cadastro; a adesão trazida **não conta como venda nova** para comissão, com a marca "trazida de fora").

**3. Com o cartão recorrente construído, a passagem da assinatura (sem o paciente digitar o cartão de novo).**
- Na adesão, o botão "**Trazer a assinatura do Asaas**" (Gerente e Admin Master):
  1. o riSZon procura no Asaas, pelo CPF do pagador, o cliente e as assinaturas dele na conta da unidade (`GET /v3/subscriptions?customer=`), e mostra: valor, dia, cartão (bandeira e final), última cobrança paga;
  2. a pessoa confere e escolhe a assinatura;
  3. o riSZon lê o token na última cobrança paga da assinatura (`GET /v3/payments/{id}`, pergunta 30) e o guarda como o cartão da adesão;
  4. **o riSZon cancela a assinatura no Asaas** (`DELETE /v3/subscriptions/{id}`) **só depois** de a mensalidade do mês dela estar paga, e cobra a partir da seguinte, no mesmo dia; as cobranças pendentes da assinatura são canceladas junto, e o riSZon confere que nenhuma ficou viva.
- **Sem o token** (a pergunta 30 diz que não vem, a tokenização não estava liberada quando o cartão foi digitado, ou o pagador do riSZon não é o mesmo cliente do Asaas): o caminho de 29.2 item 7 (a próxima mensalidade pelo link, o paciente digita o cartão uma vez), com a assinatura cancelada pela unidade antes.
- **O pagador precisa ser o mesmo:** o riSZon só oferece o token se o cliente do Asaas da assinatura for o mesmo do pagador da adesão (o responsável financeiro, senão o titular). Se não for, o caminho é o link.
- **Os dois registros:** a assinatura cancelada fica anotada na adesão (o id, o valor, a data), e a confirmação "Cancelei a cobrança recorrente fora do riSZon" de 29.2 item 7 é marcada sozinha, porque foi o riSZon que cancelou.
- A chave de API da unidade precisa ler e cancelar assinaturas (permissão a conferir com a chave mínima, 4022).

**4. As provas.** No sandbox: criar uma assinatura com cartão de teste pelo painel, pagar a 1ª, trazer para o riSZon (o token lido, a assinatura cancelada, a mensalidade seguinte cobrada com o token e o split). No ensaio do treino: a carência contada de `member_since`, a adesão trazida fora da comissão.

**5. Decisões aprovadas junto com o pedido ("Sim, acrescente", 18/12/2026):** a data original para a carência, e a passagem da assinatura com o riSZon cancelando a assinatura no Asaas. **Proposto, a confirmar na construção:** a adesão trazida não conta como venda nova para a comissão.

## 30. "Membro do PPR+ desde": trazer para o riSZon quem já era do PPR+ — NA PRODUÇÃO (18/12/2026; core 0.524.0, migração 0448)

Pedido do dono em 18/12/2026, a partir de 29.9 item 2. **É do core** (o PPR+), não do Asaas: a migração é da faixa do core e a versão é a `APP_VERSION`. Não depende de nenhuma entrega do Asaas e pode ser construído já (decisão 1).

### 30.1 Como é hoje (levantado em 18/12/2026)

- **A adesão ativa** quando a unidade marca "Contrato assinado" e "1ª mensalidade confirmada"; o riSZon grava `activated_at` com a **data de hoje** (`pprCloseStep`, `src/app/(app)/ppr/actions.ts`).
- **A data de ativação é usada em quatro coisas:**
  1. **a carência dos benefícios:** conta de `activated_at` (`benefitAvailability`, `src/lib/ppr/rules.ts`; a maior entre a carência do plano e a do benefício);
  2. **a venda:** o Painel do PPR+ conta como "adesão nova" a ativada no período, e a meta "Adesões ao PPR+" conta pela data de ativação e por quem vendeu (`sold_by`, a pessoa que cadastrou) (`ppr_adhesions` nas Metas, 0318/0427). A transferência de unidade já fica de fora (`transferred_from_id`);
  3. **o que o cliente e a equipe veem:** "Ativo desde" (Painel, adesão), "ativo desde" (validar o cartão), "Beneficiário desde" (cartão do beneficiário), "desde" (selo do cliente);
  4. **a 1ª mensalidade:** na unidade ligada, assinado o contrato de boleto ou Pix, a 1ª mensalidade nasce e sai na hora (4018).
- **Não existe** jeito de registrar quem já era membro: cadastrar hoje recomeça a carência, conta como venda nova (no Painel e na meta, para quem cadastrou) e, no boleto ou Pix com a unidade ligada, gera uma mensalidade na hora, que o cliente pode já ter pago fora.

### 30.2 O desenho

**1. O cadastro "Já é membro".** No cadastro da adesão, a caixa "**Este cliente já era do PPR+ (adesão feita fora do riSZon)**", só para o Gerente e o Admin Master. Marcada, pede:
- **"Membro do PPR+ desde"** (a data do contrato original; não pode ser futura);
- **o motivo** (texto curto; ex.: "assinatura do Asaas desde 2025");
- **o contrato assinado** anexado (o que já existe).

**2. A ativação.** A adesão trazida ativa só com o contrato anexado: o "1ª mensalidade confirmada" é marcado sozinho, com a nota "paga fora do riSZon antes de trazer" (decisão 5). `activated_at` continua a data de hoje (quando entrou no riSZon).

**3. A carência:** conta de "Membro desde" quando existir; sem ele, de `activated_at`, como hoje (decisão 3). Vale para o titular e os dependentes que vieram junto; o dependente incluído depois segue a regra de hoje.

**4. Não é venda nova** (decisão 4):
- fica fora das "adesões novas" do Painel e da meta "Adesões ao PPR+" (como a transferência);
- quem cadastrou fica registrado (`sold_by`), mas não ganha a adesão na meta;
- entra normalmente no estoque (ativos, vidas) e na receita das mensalidades.

**5. A 1ª mensalidade:** a adesão trazida **não gera mensalidade na assinatura do contrato**. A cobrança pelo riSZon começa na geração normal do mês seguinte (boleto ou Pix com a unidade ligada); no cartão recorrente, continua por fora até a entrega 4 (e a passagem da assinatura, 29.9). A tela avisa: "o riSZon cobra a partir da mensalidade de mm/aaaa; confira que o cliente não vai pagar essa também fora".

**6. O que se vê:**
- **cartão do beneficiário, validar o cartão, selo do cliente, Painel:** "Membro desde dd/mm/aaaa" (a data original);
- **a adesão:** "Membro desde dd/mm/aaaa · no riSZon desde dd/mm/aaaa · trazida por Fulano (motivo)";
- **a lista de novos beneficiários:** aparece com o selo "trazido de fora".

**7. Corrigir depois** (decisão 6): numa adesão já ativa, o Gerente e o Admin Master podem marcar "**Já era membro desde…**" (para quem for cadastrado antes deste recurso existir, ou por engano). A meta do mês em que a adesão foi ativada perde essa adesão. Desmarcar ou mudar a data: só o Admin Master. Tudo com auditoria (quem, quando, de, para, motivo).

### 30.3 Os dados (uma migração do core)

- `ppr_memberships`: `member_since` (data), `brought_reason`, `brought_by`, `brought_at`; regra do banco: `member_since` não futura e não depois de `activated_at`.
- **A meta "Adesões ao PPR+":** a função das Metas (a versão mais recente, 0427) passa a ignorar a adesão com `member_since`, como já ignora a transferida (a mesma regra do Painel, AP70).
- **A 1ª mensalidade:** o gatilho `ppr_memberships_first_fee` (4018) não gera a mensalidade quando `member_since` existe.
- **Uma função** `ppr_membership_mark_brought(id, data, motivo)` para marcar e corrigir, com as permissões e a auditoria.

### 30.4 As provas

- **Testes de unidade:** a carência contada de `member_since` (com e sem), a regra de "adesão nova" do Painel.
- **Ensaio no treino**, em transação desfeita, provado quebrando: a adesão trazida ativa só com o contrato, não gera a 1ª mensalidade, fica fora da meta, aparece no estoque; a correção depois tira da meta; quem não é Gerente nem Admin Master é recusado; data futura é recusada.
- **A migração** aplica, roda de novo, desfaz e reaplica, nas duas quebras de linha.
- **Na tela, logado:** cadastrar uma adesão trazida no treino e ver o cartão e o benefício sem carência.

### 30.5 Tamanho, número e o que trava

- **Pequeno:** um campo, uma caixa no cadastro, uma ação de correção, três regras (carência, meta, 1ª mensalidade) e os textos.
- **Uma migração do core**, a próxima livre no `main` na construção (hoje a **0448**; conferir antes, porque o core é usado por várias sessões).
- **Trava:** só o "pode" do dono.

### 30.6 Decisões para o dono

1. **Construir já**, separado do cartão recorrente (para a unidade cadastrar os clientes de fora sem perder a carência)?
2. **Só o Gerente e o Admin Master** cadastram a adesão trazida, com a data, o motivo e o contrato?
3. **A carência conta da data original**, para o titular e os dependentes que vieram junto?
4. **Não é venda nova:** fora das adesões novas do Painel e da meta, sem crédito na meta para quem cadastrou?
5. **Ativa só com o contrato** (o 1º pagamento marcado sozinho como "pago fora")?
6. **Corrigir depois:** marcar "Já era membro desde…" numa adesão já ativa (Gerente e Admin Master); desmarcar ou mudar a data, só o Admin Master?

### 30.7 Aprovação

**Aprovado pelo dono em 18/12/2026 ("Aprovo"), as 6 decisões como propostas em 30.6.** Nada construído.

- Construir separado do cartão recorrente; é do core e não espera nenhuma entrega do Asaas.
- **Número:** a próxima livre no `main` na construção. Em 18/12/2026 a última no `main` e em todas as branches remotas é a 0447, então seria a **0448**; conferir de novo antes de construir (o core é usado por várias sessões e não tem reserva no `CLAUDE.md`).
- **Trava:** só o "pode" do dono para construir.
- **Era a pendência da 29.9:** a comissão da adesão trazida (decidida em 30.9: não conta).

### 30.8 Construção (18/12/2026, com o "pode" do dono)

- **Versão e número:** core **0.524.0** (a 0.523.0, DOC5a, entrou no `main` durante a construção; renumerar se outra sessão publicar antes), migração **0448** (conferida livre no `main` e em todas as branches remotas), evidência **EV-429** (a EV-428 é da DOC5a).
- **O banco (0448):** as 4 colunas; a regra (`member_since` não depois da ativação); a guarda (quem grava pela API não muda esses campos); `ppr_membership_mark_brought`; a meta e a 1ª mensalidade alteradas por âncora. **Mudar a data mantém quem trouxe e o motivo original** (achado na conferência da tela: a 1ª versão trocava "trazida por" pelo Admin Master); o motivo da mudança vai para o histórico. Desfazer: `docs/ppr/desfazer-0448.sql`; passo a passo: `docs/ppr/passo-a-passo-0448-producao.md`.
- **O código:** a caixa no Oferecer PPR+ (Gerente e Admin Master); `markPprBrought` e os botões na adesão ("Já era membro desde…"; "Mudar a data" e "Desmarcar" só para o Admin Master); "Desmarcar pagamento" recusado na adesão trazida; a carência por `pprGraceStart` (o dependente incluído depois da ativação segue a ativação); `pprIsNewSale` no Painel; "Membro desde" no Painel, na adesão, no cartão, no validar e no selo; o selo "trazido de fora" nos novos; o manual (13g.16) e as Novidades.
- **Provas:** a 0448 no treino aplica, roda de novo, desfaz e reaplica em CRLF; ensaio `scripts/ppr-ensaio-0448-membro-desde.mjs` **28/28** (quebrado: 0/5); 14 testes novos (`ppr-membro-desde.test.ts`); suíte 5474, tipos, lint e build sem erro.
- **Na tela, no treino (logado como Gerente e como Admin Master):** cadastrar a adesão trazida (a caixa, a data, o motivo, o aviso); a 1ª mensalidade "paga fora"; ativou só com o contrato; "cobra a partir de 01/2027"; "Desmarcar pagamento" recusado com a mensagem; cartão, validar, selo e Painel com "desde 10/03/2025"; o Painel com 0 entradas no mês; mudar a data e desmarcar como Admin Master, com o histórico. A adesão de teste foi apagada do treino depois.
- **Não conferido na tela:** o selo "trazido de fora" na lista de novos (o cliente de teste não aparecia nela por já ter agendamento); o texto novo de "Ativação do plano" na adesão trazida (feito depois da conferência; só tipos); o benefício sem carência na tela do Planner (provado nos testes).
- ⚠️ **Achado à parte (não desta entrega):** desde 15/12/2026 `src/app/documentos/[id]` e `src/app/(app)/documentos/[codigo]` dão a mesma rota com nomes diferentes; o `next dev` e o `next start` no PC recusam ("different slug names"), a Vercel publica normal. Para a conferência, o build local foi feito com a pasta renomeada só durante o build e restaurada (nada disso no commit).
- ✅ **A 0448 foi rodada pelo dono na produção em 18/12/2026: `4 · true · true · true · true · true`** (o esperado).
- ✅ **`main` 49e60df7 = 0.524.0 com o "pode" do dono (18/12/2026); conferido de fora:** as 5 verificações do GitHub com sucesso e a tela de login da produção mostra 0.524.0.
- ✅ **Tela conferida na produção (18/12/2026, com o dono logado como Admin Master):** no Oferecer PPR+ de um cliente de Cambé aparece a caixa "Este cliente já era do PPR+ (adesão feita fora do riSZon)" com a explicação; a janela foi fechada sem registrar. Não conferido na produção: o cadastro de uma adesão trazida de verdade e a tela vista pelo Gerente.

### 30.9 Comissão da adesão trazida — decisão do dono (18/12/2026)

- **"Não conta."** A adesão trazida de fora do riSZon (`member_since` preenchido) **não conta para comissão**, como já não conta no Painel nem na meta.
- **Hoje não há o que construir:** o riSZon não calcula comissão de adesão do PPR+ (conferido em 18/12/2026: só existe a conta 2.5 "Comissão comercial" do financeiro, lançada à mão; nenhuma regra lê `ppr_memberships`).
- ⚠️ **Regra para o futuro:** qualquer comissão, bônus ou ranking de adesões do PPR+ que vier a ser construído usa a mesma régua de venda nova: `pprIsNewSale` no código (`src/lib/ppr/rules.ts`) e, no banco, `transferred_from_id is null and member_since is null` (como a meta `ppr_adhesions`).
- Fecha a proposta pendente da 29.9.
