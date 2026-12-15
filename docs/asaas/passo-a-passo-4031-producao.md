# A 4031 na produção, passo a passo

A 4031 acerta quatro pontos da resposta da equipe de integrações do Asaas (spec 19.41 e 19.41.9):

- **o prazo do estorno de cartão:** o Asaas só estorna cartão de crédito até 365 dias depois do pagamento. Depois disso o riSZon recusa o pedido (estorno total, com valor, do parcelado) e, no distrato, manda a devolução para o Pix da conta da unidade;
- **o cartão recusado na fatura:** a partir da 2ª recusa da mesma cobrança, quem fechou a venda e o Gerente recebem o aviso com o limite do Asaas (2 tentativas por hora com o mesmo cartão, 3 cartões a cada 2 horas), no máximo um aviso a cada 2 horas;
- **a antecipação:** o aviso de antecipação do Asaas passa a marcar a cobrança;
- **a conta da mensageria** na Central (Cobrança e comunicação): as parcelas do cartão parcelado saem da contagem.

**Nada de dinheiro muda.** Ela não lança nada no razão.

**Arquivos:**
- a migração: `supabase/migrations/4031_asa4_prazo_do_cartao_recusa_e_antecipacao.sql`
- o desfazer: `docs/asaas/desfazer-4031.sql`

**A ordem dos números.** A 4031 vai depois da 4032 e da 4033, que já estão na produção. Não tem problema: ela não mexe no que a 4032 e a 4033 mexeram, e acrescenta só a própria linha na lista das migrações do Asaas (as linhas da 4032 e da 4033 ficam).

## Passo 1 — A migração

No SQL Editor da produção, rode a `4031_asa4_prazo_do_cartao_recusa_e_antecipacao.sql` **inteira, de uma vez**. A última linha é a conferência:

| Coluna | Esperado |
|---|---|
| `funcoes` | **3** |
| `prazo` | **true** |
| `recusa` | **true** |
| `mensageria` | **true** |
| `porta_fechada` | **true** |
| `na_lista` | **true** |
| `vizinhas_mantidas` | **2** |

Se der erro no meio, nada fica gravado. Me mande a mensagem. Se começar com `ANCORA_FALTANDO`, uma função da produção está diferente do que eu esperava: não insista, me avise.

**Risco:** baixo. Ela acrescenta uma linha de checagem em quatro portas do estorno (só recusa o cartão com mais de 365 dias), dois ramos novos na função dos avisos do Asaas, um campo a mais em duas leituras de tela e um filtro na contagem da mensageria. A tela atual da produção continua funcionando com a 4031 aplicada.

## Passo 2 — O código

Com o seu "pode", eu levo a versão ao `main` e confiro de fora. Sem a 4031 o código novo funciona como o antigo (não mostra o prazo nem as recusas).

**Os avisos de cartão recusado** só começam a chegar depois do código no ar: a rotina de 10 em 10 minutos atualiza o webhook de cada conta com os dois avisos novos.

## Passo 3 — Conferir na tela

1. **Central › Cobrança e comunicação:** o texto da mensageria diz "à parte, quando ela é recebida", e a estimativa não conta o parcelado.
2. **Repasses da franquia:** onde aparecia "provável mensageria" aparece "diferença pequena".
3. **Ficha do cliente, numa cobrança de cartão paga:** nada muda enquanto faltam mais de 30 dias para o prazo.

## O que NÃO foi provado

- **O aviso real de cartão recusado do Asaas.** O ensaio no treino simula o aviso; o Asaas de verdade só manda depois que o webhook for atualizado.
- **O prazo de 365 dias no Asaas real.** Ninguém tem uma cobrança de cartão com mais de 365 dias; o riSZon conta da data do pagamento no cartão, que é a da confirmação.
- **O débito** ficou de fora do prazo: o Asaas não informou o prazo do estorno no débito.

## Se precisar desfazer

Volte o código para a versão anterior primeiro. Depois rode `desfazer-4031.sql` inteiro. Conferência: `funcoes 0 · trechos 0 · linha_4031 0 · vizinhas_mantidas 2`.
