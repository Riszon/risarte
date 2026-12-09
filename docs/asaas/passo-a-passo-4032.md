# 4032 — passo a passo (AP201: o cartão do contrato pelo Asaas)

⚠️ **Banco e código andam juntos.** Com a 4032 no banco e a tela antiga no ar, a tela
ainda oferece "Cartão parcelado na maquininha" e o banco recusa ao salvar. Por isso:
rode a migração e publique o código no mesmo momento, primeiro no **treino**.

## Ordem

1. **Treino:** rodar `supabase/migrations/4032_asa4_cartao_do_contrato_pelo_asaas.sql`
   (SQL Editor do treino, ou `npm run treino:sql -- aplicar 4032`). A última tabela tem
   de mostrar `true · true · true · true · 0`.
2. **Publicar o ramo** (merge no `main`): os dois sites recebem o código.
3. **Produção:** rodar o mesmo arquivo no SQL Editor (Ctrl+A, Delete, colar, clicar fora
   do texto, Run). Mesma conferência: `true · true · true · true · 0`.
4. Se aparecer `ANCORA_FALTANDO`, **pare**: nada foi alterado. Mande a mensagem.

Desfazer (só se precisar): `docs/asaas/desfazer-4032.sql`, depois de voltar o código.

## Roteiro de teste na tela (treino, unidade pronta para o Asaas: Londrina)

Entre como Consultor Comercial (ou Admin de teste para os passos 1 a 5).

1. Comercial → um cliente com plano aprovado → aba **Negociação**. Escolha 2× ou mais.
   Na lista **Forma de pagamento** não deve existir "Cartão parcelado" da maquininha;
   deve existir **Cartão** e **Cartão parcelado pelo Asaas**.
2. Escolha **Cartão**, **Salvar negociação**, **Cliente aceitou**.
3. Aba **Fechamento**: "Cobrança emitida" e "Pagamento confirmado" aparecem **sem
   botão**, com o texto "O Asaas marca sozinho" (como Admin Master, o pagamento ainda tem
   botão).
4. Marque o contrato como assinado (com o papel anexado, ou pela assinatura digital).
5. Em **Cobranças da venda**: cada parcela mostra **"Sem cobrança: gere na ficha"** e o
   aviso azul com **Abrir a ficha** (criação automática desligada). Não pode aparecer
   "Fora do Asaas (balcão)".
6. Abra a ficha → aba **Financeiro** → na 1ª parcela, **Gerar cobrança no Asaas**. O meio
   já vem em cartão. Gere.
7. Volte ao Fechamento: "Cobrança emitida" marcado; em Cobranças da venda, a parcela com
   **Copiar link** e **WhatsApp**.
8. **Sandbox:** abra o link e pague com o cartão de teste. Em instantes "Pagamento
   confirmado" marca sozinho e aparece **Venda concluída!**.
9. **Contrato antigo:** abra um cliente com venda já fechada na maquininha. Nada muda:
   as parcelas seguem como estavam.
10. Como Consultor, numa venda nova pelo Asaas, não há como marcar o pagamento à mão.
    Numa unidade sem Asaas pronto (Unidade Teste), os botões continuam.
