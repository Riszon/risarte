# A 4040 na produção, passo a passo

A 4040 traz o **cartão de crédito recorrente pelo Asaas no PPR+** (spec `docs/integracao-asaas.md`, seção 29): a 1ª mensalidade pelo link do cartão, o cartão guardado no cofre, as seguintes cobradas nele no vencimento, as novas tentativas (dias 2, 4 e 6), o Pix de recurso e o link para trocar o cartão.

**Nada muda sozinho na produção:** a chave "Cartão recorrente a partir de…" nasce **desligada** em todas as unidades, e "Tokenização liberada" nasce **desmarcada**. Enquanto ninguém ligar, o cartão recorrente continua cobrado por fora, como hoje.

**Arquivos:**
- a migração: `supabase/migrations/4040_asa4b_cartao_recorrente_ppr.sql`
- o desfazer: `docs/asaas/desfazer-4040.sql` (provado no treino, também com quebra de linha do Windows)

## Passo 1 — A migração

No SQL Editor da produção, rode a `4040_asa4b_cartao_recorrente_ppr.sql` **inteira, de uma vez**. A última linha é a conferência:

| Coluna | Esperado |
|---|---|
| `tabela` | **1** |
| `colunas_cobranca` | **5** |
| `colunas_chave` | **3** |
| `colunas_conta` | **2** |
| `colunas_adesao` | **3** |
| `coluna_mensalidade` | **1** |
| `funcoes` | **15** |
| `mensalidade_le_o_cartao` | **true** |
| `pix_de_recurso` | **true** |
| `geracao_inclui_o_cartao` | **true** |
| `na_lista` | **true** |
| `portas_internas_abertas` | **0** |
| `tabela_fechada` | **true** |

Ou seja: `1 · 5 · 3 · 2 · 3 · 1 · 15 · true · true · true · true · 0 · true`.

Se der erro no meio, nada fica gravado. Me mande a mensagem (se for `ANCORA_FALTANDO`, uma função da produção está diferente da do treino; não force).

## Passo 2 — O código

Com o seu "pode", eu levo a versão ao `main` e confiro de fora.

## Passo 3 — Ligar numa unidade (só depois de o Asaas liberar a tokenização)

1. Você (Admin Master) marca **"Tokenização liberada"** na unidade, em Financeiro › Cobranças automáticas.
2. O Gerente liga **"Cartão recorrente a partir de…"**.
3. Para quem já paga no cartão recorrente por fora: cancelar lá e marcar **"Cancelei a cobrança recorrente fora do riSZon"**.
4. **Homologação (29.4):** uma adesão de teste com o seu cartão por 2 meses; o estorno das duas.

## Se precisar desfazer

Rode `desfazer-4040.sql` inteiro. ⚠️ Os cartões guardados se perdem (voltam a ser cobrados por fora). Conferência: `0 · 0 · false · false · false`.
