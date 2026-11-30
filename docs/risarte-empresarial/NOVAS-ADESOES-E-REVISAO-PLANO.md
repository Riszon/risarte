# Novas adesões pagam a implantação + revisão do contrato e da proposta — PLANO

**Situação:** plano e texto aprovados pelo dono em 30/11/2026 (D1 a D3 como
recomendado). Etapa 2 construída (Empresarial 0.113.0, migração 1051): no
treino, ensaio 16/16; 1051 na produção pelo dono em 30/11/2026
(true·true·16·0·3·true, conferido de fora). Publicado.
**Pedido (30/11/2026):** deixar claro no contrato que toda nova adesão paga
primeiro a implantação e depois as mensalidades; revisar o contrato e a
proposta enviados à empresa.

## Decisões do dono (30/11/2026)

| # | Decisão |
|---|---|
| N1 | **Dependente novo sempre paga a implantação.** |
| N2 | **Acaba a opção "implantação só dos titulares"** na proposta: a implantação cobra titulares e dependentes sempre, inclusive na assinatura. |
| N3 | **Vale só para contratos novos.** As empresas que já estão no programa seguem o que combinaram; mudam pela revisão de contrato, com aditivo. |
| N5 | **Dependente que entra sem mudar o valor do pacote da família não paga implantação** (como o sistema já faz, 1050 R7). |
| N6 | **Atraso da cobrança à parte atinge só aqueles dependentes**, não a empresa. ⚠️ Etapa 2: `mark_overdue_and_suspend` (1005) não olha `employee_id` e suspenderia a empresa inteira; passa a bloquear só os dependentes daquele titular. |
| N7 | Na proposta, a mensalidade é dita **por titular e por dependente** (titulares pelo contratado; dependentes pelos cadastrados). |
| N4 | **Entra tudo da revisão** (9 pontos do contrato, 5 da proposta), com rascunho de ANS e LGPD para o advogado validar. |

## O que foi encontrado (produção, 30/11/2026)

- Contrato, cláusula 4ª §1º: "primeiro pagamento, no valor total das adesões,
  no ato da assinatura". Não fala em implantação nem de quem entra depois.
- Cláusula 3ª (inclusões): nada sobre pagamento.
- Proposta: "Implantação — o primeiro pagamento, cobrado ao iniciar o programa".
- Termo de inclusão: mostra "Implantação (uma vez)" sem a regra.
- O sistema já cobra a implantação do titular novo; a do dependente novo só
  na empresa que combinou "titulares e dependentes" (1050, R7).

## Etapa 1 — o texto (sem código)

Entrego o **contrato inteiro reescrito**, cláusula por cláusula, com o antes e
o depois lado a lado, para você e o advogado aprovarem. O que muda:

| Cláusula | Mudança |
|---|---|
| 4ª §1º | Passa a chamar **taxa de implantação**: pagamento único, 1 mensalidade de cada adesão (titulares e dependentes), na assinatura. As mensalidades começam depois. |
| 4ª (novo §) | **Toda nova adesão paga primeiro a implantação e só depois as mensalidades**; o benefício do novo beneficiário começa após esse pagamento. Dependente que muda o pacote da família (individual → familiar) paga a implantação do pacote novo. |
| 4ª (novo §) | **Quantidade contratada é o mínimo cobrado**, mesmo sem os cadastros; mínimo e máximo de adesões; o que acontece ao passar do contratado. |
| 4ª caput | Texto que serve também para **valor fixo** e **preço por quantidade** (ver D1). |
| 4ª §2º + 13ª | **Uma regra só de atraso** (ver D2). |
| 4ª (novo §) | **Quem cobra:** a implantação pode ser faturada por empresa parceira indicada pela RISARTE; os dependentes podem ser cobrados à parte do Titular ou de outro pagador. |
| 3ª × 5ª | Um prazo só para comunicar exclusão (ver D3). |
| 9ª | Carência da empresa e do titular combinadas na proposta, além das do Anexo I. |
| 10ª | "Exclusivamente o Anexo I" passa a admitir as vantagens e o Riso+ Social da proposta. |
| Título e 3ª §1º | Rascunho sem a linguagem de plano regulado pela ANS — **para o advogado decidir**. |
| Nova | Cláusula de **proteção de dados (LGPD)** — **rascunho para o advogado**. |

Na proposta (texto fixo e blocos editáveis):

- a regra da implantação das novas adesões, em uma frase;
- "Valor por vida ativa no mês" → cobrança pela quantidade contratada;
- "desconto em todo o tratamento" → "nos procedimentos do anexo";
- "a empresa não precisa administrar nada" → o que a empresa precisa fazer;
- seção nova **Condições do contrato**: reajuste anual, vigência, dia de
  vencimento e regra de atraso;
- "Mínimo de X adesões" com a consequência escrita.

## Etapa 2 — o sistema (depois do texto aprovado)

1. **Proposta:** sai a caixa "a implantação cobra também os dependentes".
   Proposta com dependentes = implantação com dependentes. Vale para toda
   proposta **ainda não assinada**; a assinada (travada) não muda.
2. **Empresa nova:** nasce sempre com "implantação cobra os dependentes".
   O botão **Implantação dos dependentes novos** (1050) passa a aparecer nela.
3. **Empresas atuais (N3):** nada muda no banco. Quem tem "só titulares"
   continua assim até uma revisão de contrato com aditivo.
4. **Contrato:** campos novos para o texto usar (quantidade contratada,
   mínimo e máximo, carência da empresa e do titular, e o da D1).
5. **Modelo da rede:** o texto aprovado entra por migração (1051) nos dois
   bancos, só se o modelo não tiver sido editado desde hoje; senão para e avisa.
6. **Termo de inclusão:** ganha a frase da implantação.
7. Manual do Empresarial (seções 6.4, 6.10, 11 e 12), novidades, testes.
   Empresarial 0.113.0.

**Não muda:** o valor da implantação (1 mês), a conta da mensalidade, o
pagador dos dependentes (1049), a cobrança pelo Asaas, contratos já assinados.

## D1 a D3 — aprovadas como recomendado (30/11/2026)

- **D1 — valor fixo e faixas no contrato.** Recomendo um campo
  `{{valores}}` que o sistema escreve conforme a proposta (por titular, valor
  fixo ou faixas), como já faz com a fidelidade. A alternativa é manter um
  texto só e o contrato de valor fixo continuar sendo ajustado à mão.
- **D2 — a regra de atraso.** Recomendo: suspensão aos 15 dias de atraso e
  rescisão aos 30, saindo a frase "no vencimento da segunda parcela".
- **D3 — exclusão de titular.** Recomendo: comunicada até o dia 10 vale para
  a mensalidade do mês seguinte, saindo os "30 dias de antecedência".

## Riscos

- Texto de contrato é jurídico: os rascunhos de ANS e LGPD **não** entram no
  modelo sem a aprovação do advogado.
- Leads com proposta aberta em "só titulares" passam a mostrar a implantação
  maior. Antes de publicar, listo quantos são.
- Importação de empresas por planilha: a coluna da implantação continua
  valendo como está (empresa antiga entra com o que já tinha).
