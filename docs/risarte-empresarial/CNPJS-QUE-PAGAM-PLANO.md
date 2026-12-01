# Os CNPJs que pagam já no fechamento — PLANO

**Situação:** plano e decisões D1 a D3 aprovados pelo dono em 01/12/2026.
Etapa 1 entregue (Empresarial 0.114.0, migração 1052): ensaio 45/45 no
treino; 1052 na produção pelo dono em 01/12/2026, conferida de fora.
Etapa 2 (Asaas) não começou.

**Pedido (01/12/2026):** *"quando a empresa está no funil e indo para o
fechamento, e a empresa tem mais de 01 cnpj que fará o pagamento, precisa ter
como fazer esta emissão de cobrança já no fechamento, como é feito quando já
tem um empresa constituida"*.

## O que foi encontrado

- A proposta já perguntava "Uma empresa ou um conjunto de CNPJs?", mas o lead
  só tinha um CNPJ e um pagamento.
- Na empresa cadastrada, "um boleto por CNPJ" só divide quando os titulares
  estão cadastrados e ligados a cada CNPJ. A implantação pela quantidade
  contratada sai em uma cobrança, no CNPJ principal.
- A empresa criada pelo funil nascia sem documento em `company_documents`.
- AP194 (backlog): com o Asaas do Empresarial ligado o funil trava (a emissão
  exige a empresa, e a empresa exige o pagamento). Visto no código; o Asaas
  do Empresarial está desligado na produção.

## Decisões do dono (01/12/2026)

| # | Decisão |
|---|---|
| D1 | O valor de cada CNPJ é **sugerido pela quantidade** de titulares e dependentes dele; pode ser ajustado, e **a soma fecha** com a implantação da proposta. |
| D2 | O selo "1º pagamento" só marca quando **todos** os CNPJs pagaram. |
| D3 | O contrato **lista os CNPJs participantes**, escrito pelo sistema. |

## Etapa 1 — feita (0.114.0 / 1052)

1. **Proposta:** quadro **CNPJs que pagam** (os outros CNPJs; o do lead é o
   principal e fica com o que sobra).
2. **1º pagamento:** uma linha por CNPJ, com data, valor e forma; a soma é
   conferida no último.
3. **Criar empresa:** os CNPJs viram os documentos da empresa, e cada
   pagamento vira a Implantação paga do seu CNPJ.
4. **Contrato e proposta impressa:** os CNPJs participantes.

**Como a D3 foi feita:** a lista entra no fim do campo
`{{base_de_cobranca}}` (cláusula quarta), sem mexer no modelo aprovado. O
preâmbulo (a qualificação da contratante) continua só com o CNPJ principal;
para a lista ir também para lá é preciso mudar o texto do modelo, com
aprovação do texto.

**Não mudou:** lead de um CNPJ só, o valor da implantação, a mensalidade e as
empresas atuais.

## Etapa 2 — a fazer, com a sessão do Asaas

Emitir a cobrança de cada CNPJ pelo Asaas antes de a empresa existir, o que
também resolve o AP194. As funções de emissão (4023) são da sessão do Asaas.

## Fora do pedido, anotado

- A mensalidade cobrada pela quantidade contratada (sem os titulares
  cadastrados) continua em uma cobrança só, no principal. A quantidade de cada
  CNPJ já fica guardada em `company_documents.contracted_holders`.
- Empresas antigas criadas pelo funil seguem sem documento principal.
