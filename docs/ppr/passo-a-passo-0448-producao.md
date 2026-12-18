# A 0448 na produção, passo a passo

A 0448 traz o **"Membro do PPR+ desde"**: cadastrar quem já era do PPR+ fora do riSZon sem recomeçar a carência, fora da venda nova (Painel e meta "Adesões ao PPR+") e sem gerar a 1ª mensalidade na assinatura. Spec: `docs/integracao-asaas.md`, seção 30.

**Não muda nenhum dado que já existe:** acrescenta 4 colunas vazias, uma regra, uma guarda, uma função e duas linhas em funções que já existem (a meta e a 1ª mensalidade).

**Arquivos:**
- a migração: `supabase/migrations/0448_ppr_membro_desde.sql`
- o desfazer: `docs/ppr/desfazer-0448.sql` (provado no treino, também com quebra de linha do Windows)

## Passo 1 — A migração

No SQL Editor da produção, rode a `0448_ppr_membro_desde.sql` **inteira, de uma vez**. A última linha é a conferência:

| Coluna | Esperado |
|---|---|
| `colunas` | **4** |
| `regra` | **true** |
| `guarda` | **true** |
| `funcao` | **true** |
| `meta` | **true** |
| `primeira_mensalidade` | **true** |

Ou seja: `4 · true · true · true · true · true`.

Se der erro no meio, nada fica gravado. Me mande a mensagem (se for `ANCORA_FALTANDO`, a função da produção está diferente da do treino; não force).

## Passo 2 — O código

Com o seu "pode", eu levo a versão ao `main` (renumerada sobre o `main` do dia, se outra sessão publicar antes) e confiro de fora.

## Passo 3 — Conferir na tela

Com você logado: a caixa "Este cliente já era do PPR+" no **Oferecer PPR+** (só Gerente e Admin Master). Cadastrar um cliente real trazido só quando você quiser.

## Se precisar desfazer

Rode `desfazer-0448.sql` inteiro. ⚠️ Apaga as datas "Membro desde" já gravadas. Conferência: `0 · false · false · false · false`.
