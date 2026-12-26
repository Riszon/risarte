# Venda direta v4: cancelar em qualquer ponto e dividir o pagamento

Pedido do dono, 23/12/2026:

> quando avança na venda direta não consigo cancelar uma venda direta; deve ter
> mais flexibilidade e facilidade para receber do cliente: parte em dinheiro e
> outra parte dividida no cartão; parte no boleto, parte em dinheiro e outra
> parte na permuta.

**Status: aprovado pelo dono em 23/12/2026 com as quatro recomendações (D1 a
D4). Entrega 1 no ar na 0.532.0 (migração 4041), corrigida na 0.533.0 (4042).
Entrega 2 autorizada por ele em 24/12/2026, com dinheiro, Pix, cartão, cartão
parcelado, boleto e permuta: construída na 0.534.0 (4043, nos dois bancos).** Base lida: core
0.531.0, Asaas 4040. Antecessor: `VENDA-DIRETA-V3-PLANO.md`.

## 1. O que existe hoje (lido no código; o item 5 foi provado no treino)

| # | Situação | Onde |
|---|---|---|
| 1 | Venda lançada sem o pagamento definido: a tela **não tem** botão de cancelar | `caixa.tsx`, `DefinirPagamento` |
| 2 | Esperando assinar/receber: "Cancelar venda" existe, escondido em "⋯ Mais" | `caixa.tsx`, `Fechamento` |
| 3 | Venda concluída: só o distrato. A Recepção só pede; o Gerente abre. Vale até para venda concluída sem dinheiro nenhum | `cancel_direct_sale` (4020), `ALREADY_CLOSED` |
| 4 | A SDR fecha a venda, mas não pode cancelá-la. O cancelamento não pede motivo | `cancelDirectSale` |
| 5 | **Defeito:** "Recebi na maquininha" é sempre recusado em venda aberta (`SALE_NOT_CLOSED`): o banco só fecha a venda no balcão com dinheiro ou permuta. Provado no treino em transação desfeita; com dinheiro, a mesma baixa entra | `enforce_sale_closed_before_receipt` (4011) |
| 6 | O banco **já aceita** um meio por parcela. Na tela, só por "Ajustar parcelas → Personalizar", uma parcela por vez | `PaymentScheduleEditor` |
| 7 | O 1º recebimento conclui a venda e a janela para: a 2ª parte do mesmo dia só se recebe em Recebíveis | `receberNoBalcao`, `etapaDoCaixa` |
| 8 | Só a 1ª parcela aberta tem botão: se ela é Pix, o dinheiro da 2ª espera | `receberNoBalcao` |
| 9 | **Defeito:** trocar o pagamento com o termo já enviado (sem assinar) mantém o termo antigo, com a forma antiga, e a tela diz "termo enviado" | `DefinirPagamento.salvar` |
| 10 | Permuta só o Gerente lança; a Recepção nem vê o botão | `meiosDaVendaNova`, gatilhos da 4011 |

## 2. Entrega 1: cancelar, e os dois defeitos

- Botão **Cancelar venda** à vista em toda etapa aberta, com motivo obrigatório
  e o aviso do que vai acontecer (termo cancelado na ZapSign, cobranças
  canceladas no Asaas, procedimento já feito volta a "cancelado").
- Venda com dinheiro ou concluída: conforme a decisão D1.
- A SDR cancela a venda que ela pode fechar, enquanto nada foi recebido.
- Maquininha: a baixa no balcão conclui a venda, como o dinheiro.
- Trocar o pagamento antes da assinatura cancela o termo antigo e envia o novo.

## 3. Entrega 2: dividir o pagamento

Em "Como paga", o botão **Dividir em mais de uma forma**. Cada linha é uma
parte: forma, valor, vezes, 1º vencimento. A última completa o total sozinha.

    Total R$ 1.000,00
      Dinheiro          R$ 300,00   hoje
      Cartão parcelado  R$ 700,00   3x de R$ 233,33
      + adicionar outra forma                         falta R$ 0,00

Depois do termo, a caixa Pagamento mostra **uma linha por parte**, cada uma com
o seu botão (Recebi em dinheiro / na maquininha / permuta; link ou QR do
Asaas), em qualquer ordem. O termo, o resumo e o comprovante listam as partes.

Limites: um parcelamento do cartão pelo Asaas por venda (dois cartões = um pelo
Asaas e outro na maquininha, ou à vista); a parcela mínima e o máximo de
parcelas valem para cada parte.

## 4. Decisões do dono

- **D1. Cancelar venda concluída.** *Recomendo:* sem dinheiro registrado,
  cancela direto. Recebida só no balcão, no mesmo dia e sem procedimento feito:
  o Gerente desfaz num botão, com motivo, e o sistema estorna. Nos outros casos
  (Asaas, outro dia, procedimento feito), continua o distrato.
- **D2. Quando a venda dividida conclui.** *Recomendo:* no 1º recebimento, como
  hoje, mas ela continua em "Para receber" até entrarem as partes de hoje.
  Alternativa: só concluir com todas as partes de hoje recebidas (mexe na regra
  que impede receber por venda não fechada).
- **D3. Permuta.** *Recomendo:* a Recepção monta a venda com a parte em
  permuta; só o Gerente confirma o recebimento dela.
- **D4. Desconto à vista na venda dividida.** *Recomendo:* o automático só
  quando tudo é à vista em Pix ou dinheiro, como hoje; o desconto manual segue
  até o teto. Alternativa: aplicar sobre a parte à vista.

## 5. Como será construído

Migração nova por entrega (numeração conferida na hora; mexe em funções da 4011
e da 4020, combinar com a sessão do Asaas). Ensaio no treino desfeito, testes
provados quebrando, manual, novidades e teste do dono no treino antes da
produção.
