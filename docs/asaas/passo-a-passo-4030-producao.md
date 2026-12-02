# A 4030 na produção, passo a passo

A 4030 prepara o riSZon para **o estorno de uma cobrança paga no cartão de débito**, com o custo que o Asaas cobra (R$ 5,00) aparecendo antes do pedido e entrando no financeiro.

O que ela faz no banco:
- cria o campo do custo na Central, **já preenchido com R$ 5,00** (só o Admin Master muda);
- cria a conta **2.4.03 Tarifa de estorno (Asaas)** no plano de contas;
- faz o pedido de estorno decidir pelo meio que o pagador USOU: no débito, só depois de a cobrança estar "Recebida", só o valor total, pelo link do pagador;
- lança a tarifa como despesa da unidade quando a cobrança paga no débito vira "estornada";
- no distrato, recusa o estorno pelo Asaas de valor pago no débito (o caminho é o Pix da conta da unidade).

**Arquivos:**
- a migração: `supabase/migrations/4030_asa4_estorno_no_debito_com_custo.sql`
- o desfazer: `docs/asaas/desfazer-4030.sql` (provado no treino: aplica, roda de novo, desfaz, reaplica; também com quebra de linha do Windows)

## Passo 1 — A migração

No SQL Editor da produção, rode a `4030_asa4_estorno_no_debito_com_custo.sql` **inteira, de uma vez**. A última linha é a conferência:

| Coluna | Esperado |
|---|---|
| `custo_centavos` | **500** |
| `conta` | **1** |
| `gatilho` | **1** |
| `travas` | **true** |
| `porta` | **true** |
| `na_lista` | **true** |

Se der erro no meio, nada fica gravado. Me mande a mensagem. Se a mensagem começar com `ANCORA_FALTANDO`, uma função da produção está diferente do que eu esperava: não insista, me avise.

**Risco:** médio-baixo. Ela troca três funções do estorno que já estão em uso (a checagem do pedido, o registro do pedido e a leitura da ficha) e acrescenta uma linha em outras duas (o estorno com valor e a devolução do distrato). Para Pix, boleto e crédito o comportamento é o mesmo de antes; o ensaio conferiu. A tela atual da produção continua funcionando com a 4030 aplicada.

**Hoje na produção** só existe uma cobrança paga no débito (a da prova, VD-00002) e nenhum pedido de estorno de débito.

## Passo 2 — O código

Com o seu "pode", eu levo a 0.505.0 ao `main` e confiro de fora. Sem a 4030 o código novo se comporta como o antigo (não mostra o aviso do custo nem o campo na Central), então a ordem é a de sempre: a migração primeiro.

## Passo 3 — Conferir na tela (você, como Admin Master)

1. **Central › Rede › Taxas:** aparece "Estorno de pagamento no débito: quanto o Asaas cobra da unidade (R$)", com **5,00**.
2. **Ficha do cliente da prova (VD-00002, Cambé), na cobrança paga:** ao lado de "Pedir estorno" aparece "Pago no débito: só o estorno total, pelo link do pagador" e o custo de R$ 5,00. **Não precisa pedir o estorno**: abrir a janela e clicar em "Voltar" já mostra o aviso.

## O que NÃO foi provado

O pedido de estorno de débito no Asaas de verdade. O suporte não disse qual chamada da API faz esse pedido. O riSZon tenta primeiro a que devolve o link (a do boleto) e, se o Asaas recusar, a geral. O primeiro caso real vai mostrar qual vale; se as duas forem recusadas, a tela mostra a mensagem do Asaas e o estorno é feito pelo painel do Asaas. **Mesmo feito pelo painel, a tarifa é lançada**, porque o lançamento depende do aviso de estorno, e não do botão.

## Se precisar desfazer

Volte o código para a versão anterior primeiro. Depois rode `desfazer-4030.sql` inteiro. Conferência: `coluna 0 · conta 0 · gatilho 0 · travas 0 · migracoes_na_lista 35`. O desfazer **para sozinho** se já existir pedido de estorno de débito ou tarifa de estorno lançada, para não apagar informação.
