# A 4034 na produção, passo a passo

A 4034 faz o riSZon **enxergar o MED do Pix**: quando o pagador contesta um Pix no banco dele, o Asaas bloqueia o valor na conta da unidade. Até aqui o riSZon não sabia (spec seção 25).

O que ela faz no banco:
- cria o registro dos **bloqueios de saldo** que o Asaas avisar (MED, judicial, administrativo, reserva de recebíveis);
- põe a **marca do MED na cobrança**, sem mudar a situação: a cobrança continua paga e a baixa continua durante o bloqueio;
- manda os **avisos** do bloqueio e da liberação (Gerente, Financeiro e Admin Master; nos bloqueios sem cobrança, só o Financeiro e o Admin Master);
- na **devolução efetivada** de uma cobrança marcada, deixa o split "a conferir": a taxa da rede só vai "a cobrar" depois que a rotina de 10 minutos lê no Asaas se a parte da franqueadora voltou;
- dá às telas a leitura do MED, o filtro "Bloqueadas pelo MED" do Painel de cobranças e o saldo bloqueado.

**Nada de dinheiro muda no bloqueio.** A devolução sem MED continua exatamente como hoje.

**Arquivos:**
- a migração: `supabase/migrations/4034_asa_med_do_pix.sql`
- o desfazer: `docs/asaas/desfazer-4034.sql`

## Passo 1 — A migração

No SQL Editor da produção, rode a `4034_asa_med_do_pix.sql` **inteira, de uma vez**. A última linha é a conferência:

| Coluna | Esperado |
|---|---|
| `colunas` | **7** |
| `funcoes` | **7** |
| `avisos` | **true** |
| `telas` | **true** |
| `portas` | **true** |
| `na_lista` | **true** |
| `vizinhas_mantidas` | **3** |

`vizinhas_mantidas = 3` confirma que as linhas da 4031, da 4032 e da 4033 continuam na lista das migrações do Asaas.

Se der erro no meio, nada fica gravado. Me mande a mensagem. Se começar com `ANCORA_FALTANDO`, uma função da produção está diferente do que eu esperava: não insista, me avise.

**Risco:** baixo. Ela cria uma tabela e sete colunas novas, e muda por trecho cinco funções: o processamento dos avisos (um ramo novo, antes dos avisos de cobrança), o gatilho do estorno (só a cobrança marcada pelo MED muda de caminho), duas leituras de tela e o filtro do Painel. A tela atual da produção continua funcionando com a 4034 aplicada.

## Passo 2 — O código

Com o seu "pode", eu levo a versão ao `main` e confiro de fora. **Os avisos de bloqueio só começam a chegar depois do código no ar:** a rotina de 10 em 10 minutos atualiza o webhook de cada conta com os dois avisos novos.

## Passo 3 — Conferir na tela

1. **Painel de cobranças, aba Cobranças emitidas:** o filtro de situação tem "Bloqueadas pelo MED" (vazio enquanto não houver MED).
2. **Painel de cobranças, aba Divergências com o Asaas:** sem bloqueio, nada muda; com bloqueio, aparece o quadro "Saldo bloqueado no Asaas".

## O que NÃO foi provado

- **O MED de verdade.** Nem o sandbox simula. O ensaio no treino simula os avisos do Asaas com o formato da documentação. A prova real é o item C19 do roteiro da homologação, só com o seu "pode" na hora.
- **O que o Asaas faz com o split no MED** (pergunta 17). O riSZon não supõe: lê na cobrança do Asaas depois da devolução.

## Se precisar desfazer

Volte o código para a versão anterior primeiro. Depois rode `desfazer-4034.sql` inteiro. Conferência: `colunas 0 · trechos 0 · linha_4034 0 · vizinhas_mantidas 3`. O desfazer **para sozinho** se já houver bloqueio registrado ou cobrança marcada pelo MED, para não apagar informação.
