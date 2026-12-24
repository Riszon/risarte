# Manual de Treinamento — riSZon

> **Como este material foi produzido.** Tudo aqui saiu do código deste
> repositório, por extração automática (rotas, itens de menu, condições de
> acesso, mensagens de tela, ações de servidor) e leitura dos arquivos citados.
> Onde não foi possível confirmar, está escrito **"Não identificado no código
> analisado"** — e não substituído por descrição genérica.
>
> Números desta análise: **84 rotas**, **30 itens de menu**, **179 mensagens de
> tela**, **384 ações de servidor**, **16 papéis**. Ver
> [`evidencias-riSZon.md`](evidencias-riSZon.md).
>
> **Este manual muda junto com o sistema.** Desde 04/09/2026 vale a regra de que
> toda entrega que a equipe percebe na tela atualiza o manual no mesmo dia — e o
> texto que está em *Menu → Manual* é sempre o da versão no ar.
>
> **Limitação declarada:** a análise é do código, não da aplicação em execução.
> Posições visuais (onde cada botão fica na tela) **não foram confirmadas** e
> precisam de validação na interface. Ver [`lacunas-riSZon.md`](lacunas-riSZon.md).

---

## Índice

1. [Resumo executivo](#1-resumo-executivo)
2. [Início rápido](#2-início-rápido)
3. [Visão geral do riSZon](#3-visão-geral-do-riszon)
4. [Perfis, papéis e funções](#4-perfis-papéis-e-funções)
5. [Matriz de permissões](#5-matriz-de-permissões)
6. [Scripts de treinamento por função](#6-scripts-de-treinamento-por-função)
7. [Mapeamento da interface](#7-mapeamento-da-interface)
8. [Fluxos principais de uso](#8-fluxos-principais-de-uso) — inclui **o cliente que volta depois de perdido**
9. [Erros, falhas e mau funcionamento](#9-erros-falhas-e-mau-funcionamento)
10. [Mensagens do sistema](#10-mensagens-do-sistema)
11. [Segurança e boas práticas](#11-segurança-e-boas-práticas)
12. [Glossário](#12-glossário)
13. [Perguntas frequentes](#13-perguntas-frequentes)
13b. [Para o Admin Master: alterar permissões](#13b-para-o-admin-master-alterar-permissões)
13c. [Para o Admin Master: a Auditoria](#13c-para-o-admin-master-a-auditoria)
13f. [A assistente virtual (Rita)](#13f-a-assistente-virtual-rita)
13g. [A Central de Configuração](#13g-a-central-de-configuração)
13h. [Documentos da unidade](#13h-documentos-da-unidade)
13i. [POPs e orientações: ler e confirmar](#13i-pops-e-orientações-ler-e-confirmar)
13j. [Documentos da equipe (por pessoa)](#13j-documentos-da-equipe-por-pessoa)
13k. [Equipamentos e seus laudos](#13k-equipamentos-e-seus-laudos)
13l. [Franquia e contratos](#13l-franquia-e-contratos)
14. [Checklists](#14-checklists)
15. [Novidades, problemas e alertas](#15-novidades-problemas-e-alertas) — inclui o **relógio**

---

## 1. Resumo executivo

*Uma página, para gestores e responsáveis pelo treinamento.*

**O que é.** O riSZon é o sistema de gestão da rede Risarte Odontologia. Ele
acompanha cada paciente por uma sequência de **7 fases** — da primeira conversa
até o acompanhamento depois do tratamento — e, ao redor dessa sequência, reúne
agenda, prontuário, orçamento, negociação, financeiro, estoque e compras.

**O problema que resolve.** Hoje cada etapa vive numa planilha ou na cabeça de
alguém. No riSZon, cada paciente está sempre **em uma fase, com um responsável
e um prazo**, e a passagem de uma fase para outra **avisa automaticamente quem
faz o próximo passo**. Quando o prazo estoura, o caso fica marcado em vermelho
nas listas.

**Para quem.** Hoje: 1 franqueadora + unidades, com **16 funções** diferentes
(da recepção ao financeiro da rede). O sistema foi desenhado para crescer até
200 unidades.

**O que ele NÃO faz** (limites declarados no próprio código): não envia
mensagem de WhatsApp automaticamente; não assina contrato digitalmente ainda
(ZapSign previsto, não conectado); não cobra por meio de gateway ainda (ASAAS
previsto, não conectado); não funciona sem internet; não tem portal para o
paciente.

**O que muda na prática.** A recepção deixa de anotar em papel quem precisa ser
chamado; o coordenador vê a fila de avaliações com prazo; o planner recebe o
caso já com fotos e anamnese; o consultor sabe qual plano foi aprovado; o
gerente vê o resultado da unidade sem pedir relatório para ninguém.

**Riscos para quem está começando.** Dois, e ambos estão tratados neste manual:
(a) o menu mostra mais itens do que a pessoa realmente consegue usar — a
proteção de verdade está no banco de dados, não no menu; (b) muitas ações do
financeiro e do clínico **não podem ser desfeitas** — geram um lançamento de
correção em vez de apagar.

**Tempo estimado de treinamento por função:** 40 a 90 minutos, conforme a
função (ver [seção 6](#6-scripts-de-treinamento-por-função)).

---

## 2. Início rápido

*As cinco primeiras coisas que um usuário novo deve fazer.*

1. **Entrar.** Abra o endereço do sistema, informe o e-mail e a senha que o
   administrador cadastrou. **Não existe "criar conta"** — todo acesso é criado
   por um administrador, na ficha do Risartano (evidência:
   `src/app/login/login-form.tsx`,
   `src/app/(app)/risartanos/acesso-actions.ts` → `createUser`).
2. **Confira em que unidade você está.** No alto da barra lateral esquerda
   aparece a **assinatura da Risarte** e, logo abaixo, o nome da clínica ativa e
   *"Sua função aqui: …"*. Se você atende em mais de uma unidade, é por ali que
   se troca.
   > **A cor da tela diz onde você está.** Ver [seção 2.1](#21-a-cor-da-tela-diz-onde-voce-esta).
3. **Olhe o menu da esquerda.** Ele é a lista do que você pode abrir.
4. **Comece pelo "Início".** É a primeira tela, e ela responde a uma pergunta
   só: **o que espera por você agora**. Ver [seção 2.2](#22-a-tela-de-inicio).
5. **Ache a versão do sistema** no rodapé da barra lateral (ex.: *"Versão
   0.238.0 · migração 0252"*). É essa informação que o suporte pede quando algo
   dá errado.

### 2.1. A cor da tela diz onde você está

O sistema tem **três ambientes**, e cada um tem a sua cor. Não é enfeite: é para
você saber, sem ler nada, em que parte da Risarte está trabalhando.

| Onde você está | Assinatura | Cor |
|---|---|---|
| Numa **unidade** (Cambé, Londrina…) | Risarte **Odontologia** | azul-marinho |
| Na **Franqueadora** | Risarte **Franchising** | turquesa |
| No **Risarte Empresarial** | Risarte **Empresarial** | bordô |

A cor segue a **unidade ativa**, e as telas do **Empresarial** usam a cor delas
mesmo quando você está com uma unidade escolhida — o Empresarial é um lugar, não
um chapéu.

> **O aviso de TREINO continua mandando mais que a cor.** Se você estiver no
> ambiente de treino, a faixa amarela e o nome da aba avisam, e isso vale acima
> de qualquer cor. Errar entre treino e produção custa mais caro que errar entre
> Franqueadora e unidade.

**As cores das fases da Jornada não mudaram.** As sete continuam exatamente como
eram — vermelho na Aquisição, laranja na Conversão Clínica, e assim por diante.

**Claro ou escuro.** O botão de lua/sol na barra de cima troca a aparência. A
escolha fica guardada **no seu computador**: se você entrar de outra máquina,
escolhe de novo.

> **Se alguma letra sumir no modo escuro, é defeito — relate.** Isso aconteceu
> em dois lugares: os **cartões da agenda** (corrigido em setembro de 2026) e
> as **opções das caixas de seleção**.
>
> A caixa de seleção precisou de **duas** correções, e vale saber por quê: na
> primeira, o sistema passou a avisar o navegador de que estava no tema escuro
> — necessário, mas insuficiente. Quem desenha aquela listinha que abre é o
> navegador, e ele só respeita o aviso quando a lista **não tem cor própria**.
> Como as nossas caixas eram transparentes, ele continuava pintando de branco,
> e a letra clara sumia. Na segunda correção, as opções ganharam fundo e letra
> declarados, nos dois temas. Agora existe uma verificação que **abre a tela
> num navegador de verdade** e mede se dá para ler — a primeira verificação só
> lia o código, e por isso não pegou nada.
>
> **Reabrir um relato quando o problema continua é o certo a fazer.** Foi uma
> reabertura que mostrou que a primeira correção estava pela metade. Se você
> encontrar outro canto assim, use a **boia** — é exatamente o tipo de coisa
> que só quem usa o sistema todo dia percebe.

### 2.2. A tela de Início

A tela de Início responde a **uma pergunta**: *o que espera por você agora?*
Ela tem três partes, sempre nesta ordem.

**No alto:** a saudação, a data, a unidade em que você está e a sua função ali
— tudo numa linha só. Ao lado, **dois ou três atalhos** do que você mais faz
para começar o dia (a recepção vê *Cadastrar cliente* e *Abrir a agenda*; o
dentista vê *Meu Dia*). Para ver a lista completa das suas clínicas e funções,
clique em **"ver minhas funções"** — ela mora no seu Perfil.

**No meio: "O que espera por você".** Cartões com um número, o que aquele número
significa e o caminho para resolver. Eles mudam conforme a sua função:

| Se você é… | Pode ver, por exemplo |
|---|---|
| Recepção | Agendamentos de hoje, quem já fez check-in e ainda está esperando |
| Dentista | Os seus atendimentos de hoje |
| Coordenador Clínico | Planos aguardando a sua aprovação, casos com prazo estourado |
| Dentista Planner | A fila do Centro de Planejamento |
| Consultor Comercial | Follow-ups com a data de retorno vencida |
| Gerente / Franqueado | Prazo estourado, compras a aprovar, entregas a receber, itens abaixo do mínimo |
| Comprador da Franqueadora | Listas das unidades esperando, rodadas de negociação abertas |

> **Cartão zerado não aparece.** Se não há nada esperando naquele assunto, o
> cartão some — em vez de mostrar um "0". Um zero pendurado em todo cartão vira
> paisagem, e aí ninguém repara mais nos que **não** são zero. Quando não há
> nada pendente em nada, a tela diz isso com todas as letras.

> **O número do cartão é o mesmo da tela para onde ele leva.** Se o cartão diz
> "3 esperando", ao abrir você encontra três. Cada contagem usa a mesma régua da
> tela de destino, nunca uma conta separada.

> **Cartão com um traço (—)** *(desde a 0.410.0)*. Se o sistema não conseguiu
> contar aquele assunto naquele momento, o cartão aparece com um traço no lugar
> do número e a frase **"Não foi possível contar agora. Abra para conferir."**
> Ele não diz zero: abra a tela para ver se há algo esperando. O mesmo vale
> para as etapas **Aprovar** e **Receber** de Compras e para a boia de relatos.
> *Desde a 0.411.0* vale também para o **sino** (fica o último número
> conhecido; sem número, aparece o traço), para o cartão **Contas aguardando
> autorização** do Financeiro, para o "offline" do Chat e para o consumo e a
> fila de e-mails da assinatura digital.

**Minhas metas.** Quem participa de alguma meta ativa vê, no alto, um cartão
para cada uma (até quatro), com a barra da equipe e — na meta individual — a
**sua** barra ("Você"). Ver [seção 2.7](#27-metas-smart).

**Embaixo: "O que mudou no sistema"** — as **três últimas** entregas que
alcançam a sua função. A lista completa, com busca e filtros, está em **Ver
todas as novidades** (ou no ícone ✨ da barra de cima). Ver
[seção 15](#15-novidades-problemas-e-alertas).

**O que NÃO está mais aqui:** a lista das suas clínicas, das suas funções e das
unidades sob sua responsabilidade. Isso é cadastro, não muda de um dia para o
outro, e agora fica no **Perfil** (clique no seu nome, no rodapé do menu
lateral). A primeira tela do dia é para o trabalho que espera por você.

### 2.3. A porta do Financeiro

**O Financeiro abre num Painel**, não na Configuração. Ele responde às duas
perguntas que o módulo separa de propósito — e que são diferentes:

- **"O mês deu lucro?"** é competência: a venda de março conta em março, mesmo
  que o cliente pague em junho.
- **"Tenho dinheiro?"** é caixa: o que entrou e o que ainda vai entrar, por dia.

É por serem diferentes que existe clínica lucrativa que quebra.

**No alto, três números** da sua unidade no mês: resultado (com a comparação
contra o mês anterior de mesmo tamanho), receita líquida com a margem, e o
saldo em caixa de hoje.

**No meio, "O que precisa de você"** — só o que existe:

| Cartão | O que ele diz |
|---|---|
| O caixa fica negativo | O primeiro dia em que a projeção fica no vermelho |
| A receber vencido | O que passou do vencimento (não entra na projeção) |
| A pagar vencido | Contas da unidade em atraso |
| Contas aguardando autorização | Não são pagas antes da decisão de quem tem alçada |
| Alertas em aberto | Avisos do acompanhamento diário ainda não resolvidos |

**Embaixo, os caminhos agrupados** pela pergunta que respondem: *O mês deu
lucro?*, *Tenho dinheiro?*, *A rede* e *Cadastros*.

**Quem lança e quem consulta.** Ver o Financeiro não é o mesmo que lançar
nele. Quem **grava** é decidido pelo banco, e a tela segue o banco:

| O quê | Quem grava |
|---|---|
| Contas a pagar, conta bancária e conciliação da unidade | Gerente da unidade, Financeiro da Franqueadora, Admin Master |
| Fornecedores das unidades que a pessoa gerencia | Gerente da unidade, Financeiro da Franqueadora, Admin Master |
| Fornecedores da rede toda ou só da Franqueadora, e a lista de tipos de fornecedor | Financeiro da Franqueadora, Admin Master |
| Multa, juros e centros de custo (regras da rede) — multa e juros ficam na **Central de Configuração › Financeiro** | Financeiro da Franqueadora, Admin Master |

Quem abre a tela sem poder gravar vê **"Só consulta"** e o nome de quem faz.
**A conta bancária se cadastra em Financeiro → Conciliação → "Cadastrar conta
bancária"** — é ela que dá o saldo de abertura ao Fluxo de caixa, que avisa e
leva até lá quando não há conta.

**Importar o extrato do banco** (Conciliação → escolha a conta → **Importar
extrato**). Aceita **OFX** (o preferido: cada lançamento traz um identificador
do banco, e importar o mesmo arquivo de novo não duplica nada) e **CSV** (o
sistema acha as colunas de data, descrição e valor pelo cabeçalho). Desde a
versão 0.322.0:

- **Os acentos saem certos qualquer que seja o banco.** O sistema descobre
  sozinho se o arquivo veio em UTF-8 (o Inter) ou em Latin-1 (a maioria dos
  outros) — antes lia tudo como Latin-1, e "Transferência" virava
  "TransferÃªncia".
- **Linha com data que não existe** (por exemplo, dia e mês trocados) fica de
  fora e é contada no aviso de linhas ignoradas — antes ela fazia a importação
  inteira falhar.
- Se o extrato for de **outra conta** (o próprio OFX diz qual é), o sistema
  avisa e só importa se você confirmar em **Importar mesmo assim**. Importou na
  conta errada? **Desfazer**, na lista de importações.

> **"Não foi possível importar o extrato" (relato OC-00103).** Até a
> atualização 0298, a importação falhava assim para todo arquivo, por um
> defeito do sistema — não do arquivo nem da sua função. Se a mensagem voltar
> a aparecer depois da 0298, relate o problema com o arquivo à mão.

**Conciliar: cada linha do extrato com o que o sistema já sabe** (relato
OC-00108; desde a versão 0.325.0; **Pagar conta** desde a 0.326.0, relato
OC-00110). Cada linha pendente tem botões, e escolher o
certo é o que impede o mesmo dinheiro de entrar duas vezes:

| A linha do banco é… | Botão | O que acontece |
|---|---|---|
| Um recebimento ou pagamento que **já está no sistema** com o mesmo valor (a baixa da parcela do paciente, a conta paga) | **Casar (N)** — aparece quando há lançamento do mesmo valor perto da data | só liga os dois; não cria nada |
| Um pagamento de uma **conta a pagar que ainda está em aberto**, com o mesmo valor | **Pagar conta (N)** — aparece quando há conta em aberto com o saldo exato da linha | a conta recebe a baixa com a **data do extrato** e a linha fica conciliada com o pagamento, de uma vez. A despesa já estava na DRE desde que a conta foi lançada: pagar não lança de novo |
| **Vários lançamentos juntos** — o depósito da maquininha é a soma das vendas menos as taxas | **Vários** | você marca os lançamentos (até 7 dias da data da linha) e só concilia quando a soma bate no centavo |
| Dinheiro **entre contas da própria clínica** — resgate ou aplicação de investimento, transferência de uma conta para outra | **Transferência** | lança na conta **6.3.01** (aplicações e transferências), já conciliada. **Não é receita nem despesa:** fica fora da DRE e, no Fluxo de caixa, aparece como investimento |
| O **depósito do dinheiro do caixa** no banco (ou um **saque** para o caixa) | **Transferência** → marque **É com o Caixa** | lança as **duas pontas** de uma vez: entra no banco e sai do Caixa (ou o contrário), na conta 6.3.01 — fora da DRE |
| Algo que o sistema **não sabia** — rendimento da aplicação, tarifa do banco, uma receita que não passou pelos Recebíveis | **Lançar** | cria o lançamento, na conta que você escolher, já conciliado. **Na DRE ele entra no mês da linha do extrato** — a janela diz qual |
| Uma linha que **não pertence** a esta conciliação (linha repetida no extrato, lançamento que o próprio banco desfez) | **×** (Ignorar) | a linha sai desta conta, com o motivo registrado |

- **O recebimento do paciente nasce na baixa da parcela**, em Recebíveis. Na
  Conciliação ele só é **casado** — nunca lançado de novo. Se você abrir o
  **Lançar** numa linha que parece já estar no sistema, a janela avisa
  ("Isto parece já estar no sistema") e oferece **Conciliar com este**.
- **"Conciliei e não apareceu na DRE"** (relato OC-00110). O lançamento criado
  pela linha entra na DRE na **data do extrato**: uma linha de 02/09 lançada em
  outubro está na DRE de **setembro**. Na DRE, escolha o período do extrato. A
  janela do Lançar e a confirmação dizem o mês.
- **Conta de fornecedor que já está em Contas a pagar não se lança aqui** — a
  despesa dela já está na DRE desde que ela foi lançada, e lançar de novo
  contaria duas vezes (e a conta continuaria em aberto). Com o mesmo valor, use
  **Pagar conta**; a janela do Lançar avisa quando existe conta em aberto do
  mesmo valor. Pagou com multa, juros ou só uma parte? Pague em **Contas a
  pagar** (lá se informam multa e juros) e depois case a linha com **Vários**.
  O **Desfazer** da Conciliação solta só a conciliação: a conta continua paga
  (para desfazer o pagamento, use o estorno em Contas a pagar).
- **Ignorar não é para transferência.** A linha ignorada não entra no saldo
  pelo banco, e o saldo deixa de bater com o extrato. Para resgate, aplicação
  ou transferência, use **Transferência**, que mantém o saldo certo.
- **As contas que aparecem no Lançar são as da unidade escolhida no alto da
  tela.** A conta bancária da clínica precisa estar cadastrada **na unidade**
  (não na Franqueadora); senão as contas de receita de paciente não aparecem.
- **Errou?** **Desfazer** devolve a linha para pendente e solta todos os
  lançamentos que estavam casados com ela, inclusive os do **Vários**.
- A tela lê o extrato e os lançamentos **inteiros**, por maior que seja a
  conta (antes parava nas primeiras 1.000 linhas). Se a leitura falhar, um
  aviso vermelho diz que os saldos podem estar incompletos.

#### Fornecedores: a ficha, onde vale e o histórico *(desde a 0.405.0)*

**Financeiro → Cadastros → Fornecedores.** Clicar num fornecedor abre a
**ficha**, com duas abas: **Dados** e **Histórico**.

**A ficha.** Identificação (nome como aparece nas listas, razão social,
CNPJ/CPF, tipo, inscrições estadual e municipal), contato (pessoa, telefone,
WhatsApp, e-mail, e-mail financeiro para notas e boletos, site), endereço,
pagamento (forma e prazo padrão, **conta padrão do plano de contas**, banco,
agência, conta, titular, chave PIX, outras condições) e observações.
**Obrigatórios: nome, CNPJ/CPF, tipo e onde vale** (marcados com \*).

- Ao sair do campo CNPJ/CPF, a ficha **avisa se já existe fornecedor com o
  mesmo documento** em qualquer lugar da rede — antes de cadastrar outro, veja
  se não basta ampliar onde o existente vale.
- CNPJ ou CPF com dígito verificador errado **só avisa**; não impede salvar.
- A **conta padrão** é sugerida em **Contas a pagar**: ao escolher o
  fornecedor numa conta nova, a conta do plano de contas vem preenchida (se
  ainda estiver vazia e se valer naquela unidade).

**Onde vale.** Cada fornecedor vale em um destes:

| Opção | Aparece para |
|---|---|
| **Só a Franqueadora** | a Franqueadora |
| **Todas as unidades** | todas as unidades e a Franqueadora |
| **Unidades escolhidas** | só as unidades marcadas |

A lista de fornecedores de **Contas a pagar**, **Estoque** (inclusive a
importação de nota fiscal) e **Bens** mostra os que valem na unidade ativa.
O **Gerente** cadastra e altera só fornecedores das unidades que gerencia;
fornecedor da rede toda, só da Franqueadora, ou que vale também em outra
unidade é do **Financeiro da Franqueadora** (para o Gerente ele aparece em
"Só consulta"). O Financeiro da Franqueadora pode clicar em **"Ver todos os
fornecedores da rede"**. Comprador, Coordenador e ASB também **enxergam** os
fornecedores que valem na unidade deles (nas listas de Compras e Estoque).

**Tipos.** O botão **Tipos** (Financeiro da Franqueadora e Admin Master)
edita a lista da rede: renomear, mudar a ordem, criar e desativar. Tipo
desativado some da escolha, mas continua nos fornecedores que já o usam.

**Histórico.** No alto da ficha: **quando e por quem** o fornecedor foi
cadastrado e alterado pela última vez. A aba **Histórico** mostra cada
alteração — quem, quando, e o campo **antes → depois** — e quando ele passou a
valer ou deixou de valer numa unidade. Vê o histórico quem vê o fornecedor. O
registro automático começou em 09/10/2026: o que aconteceu antes não aparece.

#### Quem lançou e quem deu baixa *(desde a 0.406.0)*

Todo lançamento do Financeiro diz **quem fez e quando**, no próprio
lançamento:

| Onde | O que aparece |
|---|---|
| **Contas a pagar** | Na linha: *"lançada por Fulano"*. Autorizada, recusada ou cancelada: *"Cancelada por Beltrano em 09/11/2026 às 14:32: motivo"*. O botão do **relógio** abre quem lançou, cada pagamento (com quem deu a baixa e quando foi registrada) e o **Histórico completo**. A **observação** escrita ao lançar aparece na própria linha, abaixo de quem lançou *(desde a 0.517.2)* |
| **Relatório de contas pagas** (PDF e planilha) | Colunas **Lançada por** e **Baixa por** |
| **Recebíveis → Visão geral** | Coluna **Lançada / baixa**: quem lançou a parcela e quem deu a última baixa, com o **Histórico** |
| **Conciliação** | *"Conciliada por…"*, *"Ignorada por…"*, *"Conciliação desfeita por…"* (data e hora), o **Histórico** de cada linha do extrato e, nas importações, quem importou e quem desfez |
| **DRE e Fluxo de caixa** (ao abrir uma linha) | Quem lançou cada lançamento |
| **Fechamento** | Quem fechou e **quem reabriu** o mês |

- **"pelo sistema"** = o lançamento nasceu de uma rotina (taxas da rede,
  mensalidade do PPR+, cobranças do Empresarial), sem pessoa.
- **"autor não registrado"** = o lançamento é de antes de o sistema guardar
  quem fez. Cancelamentos e linhas ignoradas ou desfeitas desde 09/10/2026
  foram recuperados da auditoria.
- **Histórico completo** = tudo o que mudou no lançamento: quem, quando e o
  campo **antes → depois**. Vê o histórico quem vê o Financeiro da unidade. O
  registro automático começou em 09/10/2026: o que aconteceu antes não
  aparece.
- As mensalidades da **Ortodontia** e as cobranças do **Empresarial** ficam
  nas telas delas e ainda não mostram quem deu a baixa.

#### As mensalidades no Financeiro e as taxas da rede *(desde a 0.404.0, AP69)*

- **A mensalidade do PPR+ entra no Financeiro da unidade**, na linha
  **"PPR+ — mensalidades" (1.2.01)** da DRE, no mês de referência, assim que
  é gerada; a **baixa** leva o valor para o **fluxo de caixa** do dia;
  desfazer a baixa volta; cancelar tira da DRE. É o mesmo caminho da
  mensalidade da Ortodontia (seção 2.8).
- **As taxas percentuais da rede** (royalty, fundo de propaganda,
  planejamento, comercial e as demais em %) valem sobre **toda receita da
  unidade**: além do que o paciente paga de tratamento, agora também sobre a
  **mensalidade do PPR+** e a **mensalidade e a contenção da Ortodontia**.
  A conta é a mesma: o percentual do **dia da baixa**, sobre o **valor que
  entrou** (na Ortodontia, já com o desconto de pontualidade), somando na
  conta a pagar do mês de cada taxa. **Desfazer a baixa** tira a taxa; pagar
  de novo a devolve.
- **Mês fechado:** dar ou desfazer a baixa de uma mensalidade de um mês já
  fechado é permitido — o resultado daquele mês não muda, só o caixa.
  Cancelar a cobrança ou mudar o valor dela continua barrado, como qualquer
  lançamento de mês fechado.
- **Na Franqueadora, o Risarte Empresarial** *(desde a Empresarial 0.98.0)*: a
  mensalidade paga por uma empresa entra **inteira** na linha 1.2.02 da DRE da
  Franqueadora, e a parte da RisLife como custo na **2.5.02** — quitada quando
  o split vier pelo ASAAS, ou como **conta a pagar à RisLife** (dia 10 do mês
  seguinte) na baixa manual. A implantação, 100% da RisLife, não entra.
  Detalhe no manual do Risarte Empresarial, seção 12.

#### Em qual conta o dinheiro está *(desde a 0.342.0, AP51)*

Cada recebimento e cada pagamento passa a dizer **em qual conta** o dinheiro
entrou ou saiu — e por isso cada conta da Conciliação soma **só o que é dela**.
Antes, com duas contas na unidade (corrente e aplicação, por exemplo), o
"Saldo pelo sistema" de cada uma somava o dinheiro das duas, e o dinheiro
recebido **em espécie** no balcão aparecia como diferença contra o banco.

- **Ao receber** (aba Financeiro da ficha do cliente) e **ao pagar** (Contas a
  pagar → **Pagar** e **Pagar a nota**) aparece o campo **Entrou em** /
  **Saiu de**, já preenchido: **Dinheiro** vem com o **Caixa (dinheiro)**;
  cartão, Pix e boleto vêm com a **conta principal** da unidade. Dá para
  trocar antes de confirmar. Trocar a forma de pagamento troca a sugestão.
- **A conta principal** se marca em Conciliação → **Editar conta** → **Conta
  principal**. É uma por unidade; marcar uma desmarca a outra. Com uma conta
  bancária só, ela já é a principal.
- **O Caixa** é uma conta da unidade que **o sistema cria sozinho** na primeira
  baixa em dinheiro. Na Conciliação ele não tem extrato: o número **No Caixa,
  pelo sistema** é o dinheiro que deve estar na gaveta — o que entrou em
  dinheiro, menos o que foi pago em dinheiro e o que foi depositado. Conte e
  compare.
- **Depositou o dinheiro no banco?** Na linha do depósito no extrato:
  **Transferência** → **É com o Caixa**. O dinheiro sai do Caixa e entra no
  banco, sem mexer no resultado.
- **O extrato manda.** Casar um lançamento com a linha de uma conta (Casar,
  Vários, Pagar conta) leva o lançamento para aquela conta — o extrato é a
  prova de onde o dinheiro está. Estorno volta pela mesma conta do original, e
  a taxa da maquininha sai da conta em que o recebimento entrou.
- **O que já estava lançado** antes desta versão conta como da conta principal;
  os recebimentos e pagamentos antigos **em dinheiro** passaram para o Caixa.
  Se a unidade tiver várias contas e nenhuma principal, a tela avisa quantos
  lançamentos ficaram sem conta: marque a principal e eles passam a contar
  nela.
- **Nada muda na DRE, no Fluxo de caixa nem no Painel da rede** — eles somam
  todas as contas da unidade, como antes.

**As contas pagas** (Contas a pagar; relato OC-00110, desde a versão 0.326.0).
Na lista, o filtro **Pagas** mostra as contas já quitadas — mas o período da
lista é pelo **vencimento**. Para saber **o que foi pago e quando**, use o
quadro **Relatório de contas pagas**, no alto da tela: escolha *Pago de … até*
e clique em **Relatório (PDF)** ou **Planilha**. Uma linha por pagamento, pela
**data do pagamento**: fornecedor, descrição, conta, vencimento, forma, valor,
multa e juros, desconto, total pago e se o pagamento **já foi conferido com o
banco** (conciliado). Pagamento estornado não entra. Na DRE, a despesa continua
entrando pela competência da conta, não pela data do pagamento.

**Filtrar por conta do plano de contas** (desde a versão 0.499.0, relato
OC-00021). Na lista de Contas a pagar, ao lado do filtro de fornecedor, a lista
**Todas as contas** escolhe uma conta do plano — por exemplo **2.3 ·
Laboratório** — em vez de procurar fornecedor por fornecedor. Escolher um
**grupo** (como 2.3) mostra as contas dele **e as de todas as contas abaixo
dele** (2.3.01, 2.3.02…). A lista só oferece as contas que têm algum lançamento
na unidade. O quadro **Relatório de contas pagas** tem o mesmo filtro (**Conta**):
o PDF e a planilha saem só com os pagamentos daquela conta, e o cabeçalho diz
qual conta foi escolhida.

**A nota fiscal (XML) e as contas a pagar dela** (Estoque → **Importar nota
fiscal (XML)**; desde a versão 0.324.0, relato OC-00109). Ao importar, os
**produtos** entram no estoque, cada um com o **valor real** da nota; e as
**parcelas** viram contas a pagar — **uma conta por parcela**, não por
produto.

- **De onde vêm as parcelas.** O XML traz as **duplicatas** que o fornecedor
  emitiu (vencimento e valor de cada uma) e diz a **forma de pagamento**. A
  tela de importação mostra isso no quadro **Como vai ser pago**, e você pode
  trocar antes de confirmar: **Como veio na nota**, **À vista** (uma conta, na
  data do pagamento) ou **Em várias vezes** (quantas e o 1º vencimento — uma
  por mês). A forma escolhida fica anotada em cada conta. A soma sempre fecha
  com o total da nota: a última parcela absorve os centavos.
- **Como a conta aparece.** *"Compra de material — NF 2852836 · parcela 1/12 ·
  boleto (17 itens)"*: o número da nota, **qual parcela é**, a forma (quando
  informada) e quantos produtos a nota tem. Os R$ 137,33 de cada linha são o
  valor **da parcela**, não de um produto. (Antes a descrição não dizia
  "parcela" e trazia "itemns" — as contas antigas foram corrigidas.)
- **Pagar a nota inteira de uma vez.** Na parcela de uma nota com mais de uma
  em aberto, **Pagar a nota (N)**: escolha a data, a forma e o comprovante, e
  todas as parcelas em aberto recebem a baixa do que falta delas. Cada uma
  continua na lista, como paga. Multa, juros ou valor diferente numa parcela
  pedem o **Pagar** daquela parcela; parcela aguardando autorização fica de
  fora.

> **O número do painel é o mesmo da tela para onde ele leva.** O resultado do
> mês no painel é o mesmo lucro líquido da DRE, do mesmo período — as duas usam
> a mesma conta, não duas parecidas.

**Na Franqueadora a tela é outra:** em vez do resultado de uma unidade, o
**resumo da rede** — quantas unidades estão no vermelho e no amarelo, quais
pedem atenção primeiro e por quê, e quanto das taxas está em aberto. Esse
resumo mostra o **retrato da última apuração dos alertas**, e diz na tela
quando ela foi; apurar na hora é botão do Painel da rede.

#### O Painel da rede por área *(desde a 0.341.0, relato OC-00121)*

Em **Rede → Painel da rede** (Admin Master e Financeiro da Franqueadora), no
alto, o **mês e o ano** — valem para todas as abas — e oito abas:

| Aba | O que mostra de cada unidade | Vermelho | Amarelo |
|---|---|---|---|
| **Visão geral** | os alertas e as taxas da rede (o painel de sempre) | caixa negativo previsto ou taxa vencida | o que ainda dá para resolver |
| **Contas a pagar** | o que deve **hoje**, o que vence no mês e o que pagou no mês | conta vencida | conta esperando autorização |
| **Recebíveis** | o que tem a receber **hoje** e o que recebeu no mês | inadimplência acima do limite da unidade | vencido dentro do limite |
| **Fluxo de caixa** | saldo no início, entradas, saídas e saldo no fim do mês | o saldo fica negativo em algum dia do mês | sai mais do que entra, com o saldo aguentando |
| **DRE** | receita líquida, resultado e **margem** do mês | prejuízo | margem mais de 2 pontos abaixo da margem da rede |
| **Hora clínica** *(desde a 0.362.0)* | a **hora clínica** (custo fixo por mês, horas de cadeira, ocupação esperada e real, hora real) nos **3 meses fechados** até o mês escolhido | — | hora mais de 10% acima da hora da rede |
| **Repasses** *(desde a 0.434.0)* | o repasse dos dentistas no mês (pela finalização do procedimento): repasse, quanto ele representa da produção, descontos, pago, a pagar, vencido e o número de dentistas; **Baixar planilha** no alto | repasse com conta **vencida sem pagar** | relatório parado na aprovação ou ocorrência de falha sem decisão |
| **Equipe e coberturas** *(desde a 0.468.0)* | quem cobre quem: coberturas agora, equipe em acúmulo, dias-pessoa, função sem titular e o tempo de quem cobre — o mesmo painel de **Risartanos → Equipe e coberturas** (seção 2.5) | função sem titular há mais de 30 dias, emenda acima de 60 dias, revisão vencida há mais de 15 dias, limite passado ou previsão de contratação vencida | cobertura em andamento |

Cada aba é uma **tabela em colunas** (desde a 0.341.1, relato OC-00122). A
primeira linha, **Rede**, traz o total nas **mesmas colunas** das unidades —
o número de cada unidade fica logo abaixo do número da rede. Na coluna
principal (a pagar, a receber, entradas, receita líquida) aparece também
**quanto a unidade representa da rede** (*"60% da rede"*). No celular a tabela
rola para o lado com o dedo, e o nome da unidade fica fixo à esquerda. Abaixo
da linha Rede vêm as unidades **na ordem de atenção**
(a pior primeiro), cada uma com uma bolinha e a **frase que explica a cor** —
por exemplo *"Saldo fica negativo em 08/10 (-R$ 2.000,00)"* ou *"Puxa a rede
para baixo: margem de 12%, −8 p.p. da média"*. Bolinha cinza é **sem dado**
(nenhuma conta, nada a receber, sem receita): unidade calada não é unidade em
dia.

> **Os números são os da tela da unidade.** A rede soma as mesmas contas que o
> Contas a pagar, os Recebíveis, o Fluxo de caixa e a DRE de cada unidade
> fazem — por isso, ao abrir a unidade, o número é o mesmo.

> **No DRE a cor é a margem, não o valor.** Em reais a unidade grande sempre
> pareceria melhor e a pequena sempre pior. A margem da rede é o resultado de
> todas dividido pela receita de todas — não a média das margens. A soma da
> aba é **comparação**: ela não é o resultado da Franqueadora (esse está no
> **Consolidado**).

> **Na Hora clínica, a conta é a da Precificação** (veja *A hora clínica
> calculada*, na parte do Admin Master): custo fixo ÷ (horas de cadeira × ocupação esperada). A
> hora da rede é o custo de todas dividido pelas horas de todas. Unidade sem
> custo fixo lançado ou sem agenda nos 3 meses fica cinza, mostra o valor
> provisório digitado e **não entra na média**. Ali, **Abrir na unidade** leva
> ao **Ponto de equilíbrio** dela, nos mesmos 3 meses, com o custo conta a
> conta.

> **No Fluxo de caixa não existe "saldo da rede".** O dinheiro de uma unidade
> não paga a conta da outra; por isso a linha Rede mostra um traço nos saldos
> e diz **quantas unidades ficam negativas** no mês. Nos Recebíveis, a coluna
> **Limite** também fica com traço na linha Rede: cada unidade tem o seu.

**Abrir na unidade.** Cada linha tem o botão **Abrir na unidade** (na Visão
geral, ele aparece ao clicar na unidade). Ele troca a unidade de trabalho —
como o **Trabalhar na clínica** — e abre o relatório do **mesmo assunto e do
mesmo mês** naquela unidade. No alto do Financeiro aparece a faixa *"Você abriu
… pelo Painel da rede"* com o botão **Voltar para a rede**, que devolve à
franqueadora de onde você saiu, na mesma aba e no mesmo mês. Trocar de unidade
pelo seletor apaga a faixa. Os **Recebíveis** abrem sem filtro de data (lá a
data filtra pelo vencimento, e esconderia o atrasado). Na aba **Repasses**, ele
abre o **Histórico de repasse** da unidade no mesmo mês. O mesmo botão está nas
telas **Recebíveis da rede** e **Consolidado**.

O **Financeiro da Franqueadora trabalha sempre com todas as unidades**
*(desde a 0.414.0)*. Em Risartanos, a escolha **Específicas** deixou de ser
oferecida para essa função — o sistema sempre deu a ela o financeiro de todas
as unidades, e a tela prometia um limite que não existia. Para limitar alguém
a algumas unidades, use uma função da própria unidade.

**A barra de abas encolheu.** As telas de todo dia ficaram à mostra (Painel,
DRE, Fluxo de caixa, Recebíveis, Contas a pagar, Conciliação) e o resto entrou
em três menus: **Análise**, **Rede** (só na Franqueadora) e **Cadastros**. O
menu fica aceso quando você está numa tela dele.

#### Levantamento de Dívidas *(desde a 0.442.0)*

Em **Financeiro → Rede → Levantamento de Dívidas** ficam as dívidas que a
**rede deve** a terceiros — bancos, fornecedores, tributos, telefonia, aluguel
— de cada unidade e da própria franqueadora. **Não é a inadimplência dos
pacientes** (essa continua em Recebíveis). Só o **Financeiro da Franqueadora**
e o **Admin Master** entram: mesmo marcando outra função em Permissões, o
sistema não entrega esses dados a mais ninguém.

**As abas:**

| Aba | Para quê |
|---|---|
| **Painel** | A primeira que abre *(desde a 0.454.0)*: os números e os gráficos de quanto a rede deve. Veja *O Painel*, abaixo. |
| **Dívidas** | A lista, com busca, filtros (devedor, situação, faixa de atraso, **restrição** e **proposta**; em **Mais filtros**, credor, tipo do credor, categoria, natureza, etiqueta, prioridade, responsável, período de vencimento e **só as que pedem conferência**), ordenação (inclusive pelo **desconto da proposta**), os **selos** e os totais — que **respeitam os filtros**. |
| **Acordos** | Os acordos de renegociação *(desde a 0.453.0)*: os que **esperam aprovação**, os **quebrados** e os **em andamento**, com o saldo a pagar e as parcelas dos próximos 30 dias. Veja *Renegociar dívida*, abaixo. |
| **Credores** | Quanto se deve a cada credor e **com quem se fala**: atendente, assessoria de cobrança, advogado ou cartório. |
| **Qualidade dos dados** | O que falta completar nas dívidas *(desde a 0.448.0; veja Importar planilha, abaixo)*. |
| **Configurações** | A regra de inadimplência, o prazo para a **conta vencida virar dívida**, a data de implantação do riSZon em cada CNPJ, categorias e subcategorias, naturezas, etiquetas e os cartórios de protesto. |

**A conta vencida vira dívida sozinha** *(desde a 0.496.0)*. Toda conta do
**Contas a Pagar** que venceu e não foi paga entra no levantamento sem ninguém
cadastrar, **no dia seguinte ao vencimento** (o prazo fica em Configurações →
**Conta vencida vira dívida depois de (dias)**):
- **Uma dívida por unidade e fornecedor** — por exemplo, "Contador · 5 contas,
  R$ 3.750,00". A conta desse fornecedor que vencer depois entra na **mesma**
  dívida, enquanto ela estiver aberta (sem acordo e não quitada).
- Ela já vem com a etiqueta **Automática — Contas a Pagar**, a situação (em
  atraso ou inadimplente, pela regra de sempre), a **categoria** tirada da
  conta (laboratório → "Laboratório e prótese", energia → "Utilidades",
  contador → "Serviços de terceiros") e a origem **"já está no Contas a
  Pagar"**: **não lança nada novo** no financeiro, então não pesa duas vezes na
  DRE nem no caixa.
- **Pague (ou cancele) a conta no Contas a Pagar**, como sempre. Paga, a dívida
  fica **Quitada — encerrada** sozinha; cancelada, a conta sai da dívida (e a
  dívida sai, se não sobrar conta). A dívida automática pode ser negociada,
  receber proposta, protesto e acordo como qualquer outra.
- **Ficam de fora:** conta ainda **aguardando autorização**, conta já ligada a
  uma dívida ou a um acordo, saldo de implantação, as contas internas da rede
  (taxas da franquia, royalties e fundo, comissão, **repasse dos dentistas**) e
  a **devolução ao paciente**.
- Conta vencida **sem fornecedor** não vira dívida (toda dívida tem credor):
  ela aparece em **Qualidade dos dados → Conta vencida sem fornecedor**.
  Informe o fornecedor na conta e ela entra.
- Excluiu uma dívida automática (por exemplo, a conta já tinha sido paga e só
  faltava a baixa)? As contas dela **não voltam** a virar dívida.
- **Não há aviso novo** por conta vencida: os números aparecem no Painel.

**Nova dívida.** Os campos obrigatórios são só quatro: **devedor** (a unidade
ou a franqueadora que deve), **credor**, **valor** e **vencimento**; o resto se
completa depois. O **credor é o mesmo cadastro de Fornecedores** — se ele não
estiver na lista, **Credor não está na lista? Cadastrar** pede nome, CNPJ e
tipo, e ele passa a existir em Financeiro → Cadastros → Fornecedores também.
A **natureza** vem da categoria escolhida. As **etiquetas** se criam na hora,
digitando e apertando Enter. Dívidas do mesmo contrato ou pedido (por exemplo,
os boletos de uma compra) podem ficar num **grupo**. Uma linha que junta várias
dívidas (uma oferta do Serasa, por exemplo) leva a **quantidade de dívidas
reunidas** e a marca **Desdobrar depois**.

**A origem do lançamento** diz de onde a dívida vem:

- **A — Anterior à implantação:** a dívida nasceu antes de o riSZon ser
  implantado naquele CNPJ (o saldo de abertura);
- **B — Nova:** nasceu depois e ainda não foi lançada no Financeiro;
- **C — Já está no Contas a Pagar.**

O sistema **sugere** A ou B pela **data em que a dívida nasceu** (emissão ou,
sem ela, a competência) comparada com a **data de implantação** — nunca pelo
vencimento: uma dívida contratada antes da implantação é A mesmo que a parcela
vença depois. Escolher diferente da sugestão pede uma **justificativa**, que
fica no histórico. A origem decide o que vai para o Contas a Pagar da unidade
(veja *A dívida no Contas a Pagar*, abaixo).

**A situação muda sozinha.** Pelo vencimento: **A vencer**; do 1º dia de atraso
até o prazo da regra (padrão **30 dias**), **Em atraso**; depois,
**Inadimplente**. A virada acontece toda madrugada e fica no histórico como
"mudou sozinha". O prazo pode ser diferente **por tipo de credor** (ex.:
tributos e bancos com prazo menor) e **por devedor**; o do tipo de credor vale
mais. **Mudar situação** marca à mão o que só gente decide: **Em negociação**,
**Contestada** (dívida não reconhecida), **Em discussão judicial** e
**Baixada/Cancelada** — as três últimas pedem **motivo**, ao entrar e ao sair.

**Os selos da lista** *(desde a 0.443.0)*: **Negativada**, **Protestada**,
**Judicial**, **Proposta vencendo** (a validade termina nos próximos dias —
o aviso da regra da rede, padrão 7), **Desdobrar** e **Conferir** / **Nunca
conferida** (ninguém conferiu a dívida no Serasa ou com o credor há mais de 60
dias — o prazo se muda em Configurações).

**Os totais embaixo da lista** seguem a regra que a planilha antiga errava:
**dívida sem proposta não é 100% de desconto.**

| Total | Conta |
|---|---|
| **Economia potencial** | valor devido − proposta, **só das dívidas com proposta**; o desconto médio também |
| **Sem proposta** | o que ainda não tem proposta — pendência de negociação |
| **Estimado para regularizar** | a proposta, quando há; senão o valor devido |
| **Custo total para regularizar** | o estimado + as custas para cancelar os protestos |

A proposta (e as custas) de um **grupo** é repartida entre as dívidas dele pelo
valor de cada uma; assim, ao filtrar, o total traz só a parte de cada dívida.

**O detalhe da dívida** (clique no código **DV-…**) tem as abas **Dados**,
**Contas a Pagar**, **Restrições**, **Propostas**, **Contatos**, **Anexos** e **Histórico**, e no
alto os botões **Registrar proposta**, **Registrar contato** e **Conferida
hoje** (grava a data da última conferência).

| Aba | O que se lança |
|---|---|
| **Restrições** | **Negativação** (órgão, data, valor, se está no Serasa Limpa Nome, no CNPJ ou no sócio — **só o nome** do sócio — e a data da baixa); **Protesto** (cartório, protocolo, data, valor, **custas para cancelar**, carta de anuência e o cancelamento; pode ser do **grupo inteiro**; o cartório se cadastra na hora); **Ação judicial** (processo, vara, comarca, fase, valor da causa, advogado, bloqueio, penhora, busca e apreensão, encerramento); **Notificação extrajudicial** (data). Corrigir = editar (vai para o histórico). Lançado por engano = **remover com motivo** — o registro fica guardado. |
| **Propostas** | Cada proposta é um registro novo: a nova **substitui** a ativa e **nada se apaga nem se edita** — o histórico mostra a evolução das ofertas. Valor, à vista ou parcelado, forma, validade, origem (Serasa Limpa Nome, credor, assessoria, feirão, advogado) e a condição como veio. O desconto e a economia saem sozinhos; proposta **maior** que a dívida dá aviso. **Recusar** (com motivo) ou **Expirou**; a vencida sai de "ativa" sozinha na madrugada. |
| **Contatos** | A linha do tempo com o credor: cada ligação, WhatsApp, e-mail, visita ou carta, com quem, quando e o resumo. **Só cresce** — para corrigir, registre outro. Marcar **Conferi a dívida neste contato** grava a conferência. Embaixo, os contatos de cobrança do credor. |
| **Anexos** | Contrato, boleto, notificação, proposta, comprovante, quitação, anuência, termo de acordo, custas. PDF ou imagem até 10 MB, numa pasta **privada**: abrir gera um link que vale **10 minutos**. Remover pede motivo e o arquivo continua guardado. |

O **Histórico** mostra tudo o que aconteceu, campo a campo — quem mudou,
quando, o valor de antes e o de depois — inclusive restrições, propostas e
anexos, e ninguém consegue editar nem apagar essa trilha. **Excluir** pede
motivo e **não apaga**: a dívida sai da lista e continua guardada, com quem
excluiu, quando e por quê.

> **Configurações sem programação.** Categorias, subcategorias, naturezas e
> etiquetas se criam, renomeiam, reordenam e **desativam**. Desativada some das
> opções de novas dívidas e **continua aparecendo nas antigas**. As contas do
> plano de contas de cada categoria e a forma de reconhecer desconto e encargos
> de acordos estão marcadas **"a validar com o contador"**.

**A dívida no Contas a Pagar** *(desde a 0.445.0)*. Cada dívida vira título no
**Contas a Pagar da unidade que deve** — e é por lá (ou pela aba **Contas a
Pagar** da dívida) que se registra o pagamento. O que acontece depende da
origem:

| Origem | O título | Na DRE |
|---|---|---|
| **A — Anterior à implantação** | 1 título com o **valor atualizado**, na conta de saldo da categoria (**5.5.01 Saldo de implantação**, ou **5.3.01** para empréstimo, capital de giro e antecipação), com o selo **Saldo de implantação** | **Não entra.** A despesa é de antes do riSZon; só entram os juros e a multa pagos depois (conta 4.2.01) |
| **B — Nova** | 1 título com o **valor original**, na conta de despesa da categoria, na competência da dívida | **Entra** no mês da competência |
| **C — Já está no Contas a Pagar** | nenhum novo: na aba **Contas a Pagar** da dívida, **Buscar títulos em aberto**, marcar os que são desta dívida e **Vincular** | o que já estava |

- **Antes de salvar**, o formulário mostra o que será criado (*"Será criado 1
  título… na conta…"*). Marque **Gerar já no Contas a Pagar ao salvar**, ou
  gere depois pelo botão **Gerar no Contas a Pagar** da aba. As dívidas A e B
  que ainda não estão no Contas a Pagar (as cadastradas antes desta versão,
  por exemplo) aparecem num aviso azul no alto da lista, com **Gerar no Contas
  a Pagar** para todas de uma vez; a que não puder ser gerada (falta a conta,
  mês fechado) fica listada com o motivo.
- **Título parecido.** Se já existe no Contas a Pagar da unidade um título do
  mesmo credor, com o mesmo vencimento e valor (ou o mesmo número de
  contrato), o formulário avisa: se for a mesma dívida, use a **origem C** e
  vincule — para não lançar em dobro.
- **Editar a dívida** (valor, conta, vencimento, credor) **atualiza o título**
  enquanto ele não tiver pagamento. Com pagamento, a mudança é recusada —
  estorne o pagamento no Contas a Pagar antes. **A origem não muda** depois de
  gerado o título: exclua a dívida e lance de novo.
- **Registrar pagamento** na aba da dívida: valor pago, **juros e multa**
  (vão para a despesa financeira do mês do pagamento), data, forma e a conta
  de onde o dinheiro saiu. O **valor devido** da lista passa a descontar o
  que já foi pago; pago tudo, a dívida vai para **Quitada — pendências de
  baixa** e ganha o **checklist de encerramento** (veja *Encerramento*,
  abaixo).
- **Excluir a dívida** cancela o título que ela gerou e solta os vinculados.
  Se o título gerado já tiver pagamento, a exclusão é recusada.

**No Financeiro da unidade.** O título aparece em **Contas a pagar** com o selo
**Saldo de implantação** e o link **Dívida DV-…**, e o filtro **Com o saldo de
implantação / Sem / Só o saldo** separa uns dos outros. Título de dívida que entrou num acordo aparece como **Renegociada (acordo)**,
com filtro próprio **Renegociadas**: ele não se paga nem se cancela mais por
ali — o que se paga são as parcelas do acordo. Para não inundar a
unidade de avisos, **o saldo de implantação vencido não entra no "Vencidas"**:
aparece numa linha à parte (*"+ R$ X do saldo de implantação"*), no cartão
**Dívidas antigas vencidas** do Painel e no aviso do **Fluxo de caixa**. No
fluxo, o que se paga dessas dívidas fica na coluna própria **Dívidas
(implantação e acordos)**, separada da operação. **A DRE, o ponto de
equilíbrio, as metas, a hora clínica e o orçado × realizado não mudam** com o
saldo de implantação.

**Saldo de abertura do passivo** (link no alto do Levantamento): para o
contador, por CNPJ, todas as dívidas de origem A com credor, categoria, conta,
o saldo na implantação e o que já foi pago depois — **Ver e salvar em PDF** ou
**Planilha**.

**Importar planilha** *(desde a 0.448.0)*. No alto do Levantamento,
**Importar planilha** traz muitas dívidas de uma vez — a primeira carga é a
planilha que o Financeiro já usava. Só o Financeiro da Franqueadora (e o
Admin Master) importa.

**A planilha-modelo** *(refeita na 0.456.2)*. **Baixar planilha-modelo**
entrega uma planilha vazia com as mesmas colunas e as listas de escolha
(devedor, categoria, natureza, situação, origem):
- Ela abre na aba **Como preencher**: o passo a passo, uma tabela com cada
  coluna (o que colocar, se é obrigatório e um exemplo) e os cuidados que
  evitam erro na conferência. Passar o mouse no título de uma coluna mostra a
  mesma explicação.
- Na aba **Dívidas**, uma linha por dívida; o **nº (#)** se preenche sozinho
  quando a linha tem dados.
- **Dívida protestada:** marque **Protestada? = Sim** e preencha ali o
  **Cartório** e as **Custas**. Ela aparece **sozinha** na aba **Protestos**,
  na mesma linha, com devedor, credor, cartório, custas, "Já está" = Sim e o
  nº da dívida (em cinza, travados: para mudar, mude na aba Dívidas). Na aba
  Protestos complete só o que é do protesto (em amarelo): quantidade de
  títulos, valor protestado (já vem com o da dívida; troque se for outro),
  protocolo, data, carta de anuência e observações.
- **Protesto que não está na aba Dívidas:** use a parte livre no fim da aba
  Protestos (fundo azul claro, depois da faixa escura), com "Já está" = Não ou
  Verificar.
- Uma dívida com "Protestada? = Sim" **e** a linha dela na aba Protestos vira
  **um** protesto só, o da aba Protestos (com os detalhes de lá).

1. **Escolha o arquivo** (.xlsx, .xls ou .csv). O sistema lê a planilha no seu
   computador, acha as abas das **dívidas** e dos **protestos** e diz qual
   coluna vai para qual campo, pelo **modelo** escolhido (o padrão é o da
   planilha da rede). Coluna com outro nome? Escolha na lista ao lado de cada
   campo e, se quiser, **Salvar modelo** com um nome, para a próxima vez. As
   colunas **Desconto**, **Economia**, **Tem proposta?** e **Valor estimado**
   não entram: o sistema calcula.
2. **Conferir.** Nada é gravado ainda: abre a **conferência linha a linha**,
   que fica guardada (dá para fechar e voltar depois, em **Importações**). Cada
   linha aparece com ✔ (certa), ⚠ (aviso) ou ✖ (erro ou decisão pendente):

| O que a conferência pega | O que fazer |
|---|---|
| **CNPJ do devedor errado** (o dígito não confere — o "arrastar" do Excel) ou **devedor não achado** | **Corrigir** e escolher o devedor; a conferência mostra o cadastrado mais parecido |
| **Dois cadastros com o mesmo CNPJ** | corrigir o cadastro das unidades; a linha não entra enquanto isso |
| **Credor a identificar** ("Detalhar", ou a própria Risarte como credor) | **Corrigir** com o credor real ou **Ignorar** |
| **Credor novo** | ele é cadastrado em Fornecedores ao gravar; com **só a raiz do CNPJ** (8 dígitos) ou sem CNPJ, fica a pendência de completar |
| **Categoria ou subcategoria nova** | é criada ao gravar (aparece no resumo) |
| **Repetida** no próprio arquivo ou **igual a uma dívida já cadastrada** | a já cadastrada vem sugerida como **Ignorar** |
| **Título parecido no Contas a Pagar** da unidade | se for a mesma conta, **Vincular** (origem C) em vez de lançar de novo |
| **Vencimento igual à data de referência** | parece a data do levantamento: confira o vencimento real |
| **Grupo de dívidas** | entra como **uma** dívida marcada **Desdobrar**; informe a quantidade reunida |
| **Proposta** | vira a primeira do histórico; vencida entra como **expirada**; maior que a dívida avisa |
| **Protesto** com "Já está" = Sim e o nº da dívida | fica ligado àquela dívida |
| **Protesto** com "Não" | vira **dívida nova**, protestada (e avisa se o mesmo credor está na aba Dívidas, para não somar duas vezes) |
| **Protesto "Verificar"** | segura a gravação até você decidir: **Vincular**, **Criar dívida nova** ou **Ignorar** |

   Em cada linha, a coluna **Decisão** troca a sugerida (Importar, Vincular,
   Ignorar…), e **Corrigir** muda o devedor, o credor, valores, datas, a origem,
   os títulos a vincular ou a dívida do protesto — só nesta importação; a
   planilha não muda. **Ignorar as linhas com erro** marca todas de uma vez.
   **Conferir de novo** refaz tudo com o cadastro de agora (por exemplo,
   depois de corrigir o CNPJ de uma unidade). **Descartar o lote** desiste.
3. **O resumo** mostra quantas linhas vão entrar, quantas são origem A (saldo
   de implantação, **fora da DRE**), B (despesa) e C (vinculam), os credores e
   categorias que serão criados e os **totais por CNPJ**: total no arquivo,
   ignorado e a importar — para comparar com a aba *Resumo por CNPJ* da
   planilha.
4. **Gravar a importação.** Só com nenhuma linha pendente. É **um lote só**:
   se o sistema recusar uma linha, nada é gravado e a mensagem diz qual. Cada
   dívida leva a etiqueta **Importação dd/mm/aaaa** e, no histórico, *"Entrou
   pela importação da planilha"*. Marcando **Gerar já os títulos no Contas a
   Pagar**, as dívidas A e B viram título na hora (a que não puder fica
   listada com o motivo). Depois de gravar, a coluna **Entrou no sistema**
   confere, por CNPJ, se o que entrou **bate** com o que estava para entrar.
5. **Desfazer a importação** (com motivo): exclui todas as dívidas do lote,
   cancela os títulos gerados e solta os vinculados. **Só enquanto nenhum
   título do lote tem pagamento.** Credores e categorias criados ficam no
   cadastro.

**Qualidade dos dados** (aba nova do Levantamento): o que falta completar nas
dívidas — credor **sem CNPJ completo**, **"A classificar"**, **vencimento igual
à data do levantamento**, **sem nº de contrato**, **sem valor original**,
**grupo para desdobrar** e **sem conferência recente**. Cada item abre a lista,
com o link para a dívida. Quitadas e baixadas não entram.

**Renegociar dívida** *(desde a 0.453.0)*. No detalhe da dívida, o botão
**Renegociar dívida** (ou a aba **Acordos**) registra o acordo fechado com o
credor, em três passos:

1. **O que entra:** esta dívida e, se quiser, outras do **mesmo credor e do
   mesmo devedor** (o grupo dela aparece marcado como "mesmo grupo"). Só entra
   dívida que já está no Contas a Pagar. A **base** do acordo é o que **falta
   pagar** em cada título.
2. **Condições:** data do acordo, **total combinado**, **entrada**, número de
   parcelas e o 1º vencimento → **Montar as parcelas** (mensais; a última
   absorve o arredondamento; dá para mudar a data e o valor de cada uma). Se
   houver proposta ativa, ela já preenche o total. Também: forma de pagamento,
   canal, com quem se negociou e a **tolerância para quebra** (vazia = a da
   rede, 3 dias úteis; preencha se o termo disser outra).
3. **Impacto:** a conta que o sistema **vai gravar**, antes de gravar —
   quantos títulos viram **"renegociado"**, as parcelas que nascem na conta
   **5.5.02** (fora da DRE), o **desconto obtido** (receita financeira,
   conta 4.1.03) ou os **encargos** (despesa financeira, 4.2.01) e quando
   entram (na data do acordo, ou a cada parcela paga — é a regra da rede).
   **Confirmar o acordo.**

Ao confirmar, os títulos antigos ficam como **Renegociada** no Contas a Pagar
(saem do "a pagar" e do fluxo previsto; **nada se apaga**), as parcelas do
acordo aparecem lá como contas a pagar normais, e a proposta usada vira
**aceita**. A dívida passa a **Acordo em andamento**. **Cada parcela se paga
com Registrar pagamento** (na aba Acordos ou no Contas a Pagar) — o mesmo
pagamento de sempre. A dívida renegociada **não pode mais ser editada nem
excluída**: o que vale é o acordo.

- **Acordo acima do valor de aprovação** (configurável; desligado de fábrica):
  fica **Aguardando aprovação** e **nada é gerado** até o **Admin Master**
  aprovar. Ele recebe o aviso; quem registrou não aprova o próprio acordo.
  **Recusar** pede o motivo e a dívida volta ao que era.
- **Parcela atrasada:** no dia seguinte ao vencimento chega o aviso
  *"parcela do acordo em atraso"*. Passada a tolerância sem pagamento, o
  acordo fica **Quebrado** (aviso também ao Admin Master). Pagou a parcela,
  volta a **Em andamento**; tudo pago, **Cumprido**.
- **Acordo quebrado:** **Renegociar de novo** (um acordo novo com o que falta
  pagar; o quebrado vira "substituído") ou **Credor restabeleceu a dívida**
  (o credor não aceitou e voltou a cobrar): as parcelas em aberto viram
  renegociadas, nasce um título de **o que faltava antes do acordo menos o que
  foi pago nele**, e o desconto que tinha entrado no resultado **sai com data
  de hoje** (nunca no mês do acordo, que pode estar fechado).
- **Desfazer acordo** (com motivo): só **enquanto nenhuma parcela foi paga**.
  As parcelas são canceladas, o desconto sai e os títulos voltam a ficar em
  aberto.

**Encerramento** *(desde a 0.453.0)*. Quitada a dívida (todos os títulos — ou
todas as parcelas do acordo — pagos), a aba **Encerramento** traz o checklist
**só com o que se aplica** a ela: **termo de quitação**; **baixa da
negativação** (com o **prazo do credor**, em dias úteis depois do último
pagamento — a regra da rede); **protesto cancelado**; **processo extinto**.
Cada item se marca **feito** (com a data e, se quiser, o comprovante da aba
Anexos) ou **não se aplica** (com o motivo). Tudo resolvido, a dívida vai para
**Quitada — encerrada**.

**O Painel** *(desde a 0.454.0)*. No alto, numa linha só, os filtros que valem
para tudo o que está embaixo: **Devedor** (**Rede consolidada** ou um CNPJ),
**Etiqueta** e **Sem as contestadas e judiciais**. Dívida baixada nunca entra.

- **Os números, em três blocos** *(desde a 0.456.1)*:
  - **Quanto se deve:** o **Total devido** em destaque (com quanto disso está
    contestado ou na Justiça) e uma barra que separa o que **tem proposta** do
    que **ainda não tem**; ao lado, **Estimado para regularizar** (a proposta,
    quando há; senão o devido), **Custo total para regularizar** (com as
    custas de cartório), **Economia potencial** e o desconto médio (**só onde
    há proposta**), **Propostas atuais** e **Sem proposta**.
  - **O que pede atenção** (cada um com a sua cor e o seu ícone): quantas
    dívidas e quanto **em atraso**, **inadimplentes**, **negativadas**,
    **protestadas** e **com ação judicial**; embaixo, os **CNPJs com
    restrição**.
  - **O que já foi resolvido e o que está em acordo:** **Já quitado**,
    **Economia já obtida** (o desconto dos acordos em dia ou cumpridos) e
    **Acordos valendo** (saldo, parcelas dos próximos 30 dias e quantos estão
    quebrados).
- **Todo número abre a lista do que o forma** *(desde a 0.456.1)*: clique no
  cartão (ou no CNPJ com restrição) e aparecem as dívidas — ou os acordos —
  que somam aquele valor, com o total no rodapé, seguindo o filtro do Painel.
  O código abre a dívida.
- **Os gráficos:** **evolução mensal do saldo devedor** (na rede, uma linha
  para a rede e uma para cada CNPJ; marcando **Ver também o quitado no mês e
  as dívidas novas**, as barras do mês), **quanto se deve por credor,
  categoria ou natureza**, **faixas de atraso** (pelo título mais antigo em
  aberto), **evolução por categoria** e o **comparativo entre devedores**.
  Passar o mouse mostra o valor exato; **Ver os números** abre a tabela.
- **O passado é a fotografia do mês**, guardada no dia 1º do mês seguinte —
  não muda depois. O mês corrente (marcado com *) é calculado na hora; o
  quitado dele aparece quando o mês fecha. Enquanto não houver fotografia, o
  gráfico avisa **"Sem histórico ainda"** e mostra só o mês corrente.

- **Saúde financeira** *(desde a 0.455.0)*, no Painel: para cada CNPJ (e a
  rede), o **devido**, a **receita bruta média por mês** dos 3 meses fechados
  (pela DRE dele), quantos **meses de receita** a dívida representa, as
  **parcelas de acordo que vencem neste mês** e o **comprometimento** (essas
  parcelas ÷ a receita média), e o **custo financeiro** dos 3 meses (juros,
  multas e encargos, conta 4.2.01). CNPJ sem receita lançada aparece como
  **"sem dados"** — nunca zero. Na rede, cada dívida é comparada com a receita
  do próprio CNPJ.

**Exportar a lista** *(desde a 0.455.0)*. Na aba **Dívidas**, **PDF** e
**Planilha** levam **exatamente o que está na tela**: os mesmos filtros, a
mesma ordem e os mesmos totais do rodapé, com o filtro escrito no alto do
documento. O PDF abre a página de impressão (**Salvar em PDF**).

**"E se eu pagar à vista?"** *(desde a 0.455.0)*. Na aba **Propostas** da
dívida, em cada proposta ativa: escolha a data e **Ver no caixa** mostra o
caixa da unidade devedora nos próximos 90 dias, **sem pagar** e **pagando à
vista** — o menor saldo, o saldo no fim e um gráfico. Os títulos da dívida que
venceriam nesse período deixam de sair (o pagamento à vista os substitui).
**É só um cenário: nada é gravado e o Fluxo de caixa não muda.** Se o caixa
já fica negativo mesmo sem pagar, a tela avisa.

**Card "Dívidas da unidade"** *(desde a 0.455.0, desligado)*. No Painel do
Financeiro de uma unidade pode aparecer um card só com números: quanto a
unidade deve, em atraso e inadimplente, quantas têm restrição e os acordos
valendo. Ele **nasce desligado**: para o **Gerente** ou o **Franqueado**
verem, o Admin marca **"Ver as dívidas da própria unidade (card)"** em
Permissões. Cada um vê só a sua unidade, e nunca credor, contato, anexo ou a
dívida uma a uma. Outros papéis marcados ali continuam sem ver.

**Simulador de quitação** *(desde a 0.456.0)*. Na aba **Dívidas**, marque as
dívidas (a caixa no começo de cada linha; a do cabeçalho marca todas as que
aparecem) e clique **Simular quitação**. O simulador mostra quanto custa
quitar o conjunto (a proposta, quando há, senão o devido — mais as custas de
cartório), a economia e, **para cada CNPJ**, a **ordem sugerida**:
prioridade, depois as com restrição (negativada, protestada, judicial), o
maior desconto e a proposta que vence antes. Informe o **valor disponível**
de cada CNPJ — ou **Usar o caixa projetado** (o menor saldo previsto para os
próximos 30 dias, para não deixar o caixa negativo) — e ele marca o que cabe,
na ordem; o que não cabe é pulado e as seguintes ainda são tentadas. Cada CNPJ
paga com o próprio caixa. É só um cenário: nada é gravado.

**Os avisos** *(desde a 0.453.0 e a 0.456.0)*. Chegam no sino, na categoria
**Dívidas da rede**, para o **responsável** da dívida; sem responsável, para
os **Financeiros da Franqueadora**. O **Admin Master** recebe só os
críticos. Cada aviso vem **uma vez**.

| Aviso | Quando | Admin Master? |
|---|---|---|
| Proposta vencendo | nos dias da regra antes da validade (7 e 2, na rede) | não |
| Parcela do acordo vencendo | 3 dias antes | não |
| Parcela do acordo em atraso | no dia seguinte ao vencimento | não |
| Acordo quebrado | passada a tolerância | **sim** |
| Acordo aguardando aprovação | ao registrar | **sim** (é quem aprova) |
| Novo protesto ou nova ação judicial | ao lançar (a importação da planilha não avisa um a um) | **sim** |
| Vira inadimplente em breve | os dias da regra antes do prazo (5, na rede) | não |
| Encerramento parado | quitada há mais dias que a regra (15, na rede) e o checklist ainda pendente | não |
| Baixa da negativação não confirmada | passado o prazo do credor | não |
| Próxima ação vencida | a data da próxima ação passou | não |

Quem fez a ação não recebe o próprio aviso. Os dias de cada aviso ficam em
**Configurações** (regra da rede ou do devedor).

### 2.4. Recebíveis e inadimplência

A aba **Recebíveis** é o outro lado do Contas a pagar: o que a unidade tem **a
receber**.

Ela tem uma **barra de abas**, e cada aba responde uma pergunta diferente:

| Aba | Uma linha por | Serve para |
|---|---|---|
| **Visão geral** | cobrança | conferir o financeiro |
| **Inadimplentes** | pessoa | **ligar e cobrar** |
| **Rede inteira** | unidade | comparar as unidades (só na Franqueadora) |

A terceira aba é a mesma tela que fica em **Rede → Recebíveis da rede**; ela
ganhou um atalho aqui porque é aqui que a pergunta aparece.

**No alto da visão geral:** quanto há a receber, quanto já venceu, a **taxa de
inadimplência** e quanto foi recebido no mês. Na tabela, a coluna **Lançada /
baixa** diz quem lançou cada parcela e quem deu a última baixa (ver *Quem
lançou e quem deu baixa*, na seção 2.3).

> ⚠️ **O quadro "Vencido" mostra só o principal**, sem multa e juros. É de
> propósito: a taxa de inadimplência divide o vencido pelo que há a receber, e
> os dois lados precisam ser a mesma coisa — somar encargos só em cima faria a
> unidade parecer pior a cada dia que a dívida ficasse parada, mesmo sem
> nenhuma cobrança nova atrasando. **O valor que se cobra da pessoa**, esse sim
> com multa e juros, está na aba **Inadimplentes** e na coluna *Com multa e
> juros* da tabela.

**As empresas do Empresarial** *(desde a 0.438.0)*. Nos Recebíveis da
**Franqueadora** e em **Recebíveis da rede**, no fim da tela, o bloco
**Empresas (Empresarial)** mostra as mensalidades e implantações das empresas
que ainda não foram pagas: quanto há a receber, quanto venceu, a
**inadimplência das empresas** e a lista, com a empresa, a cobrança, o
vencimento e há quantos dias está em atraso. Esses números são da Franqueadora
e ficam **fora** da inadimplência dos pacientes e dos totais de cima. O valor é
o da cobrança, sem multa nem juros. A baixa continua em **Empresarial →
Cobranças**.

**Duas escadas de prazo**, e elas não se misturam de propósito:

| Escada | Responde | Para que serve |
|---|---|---|
| **A vencer, por prazo** | o que vence em 30, 60, 90 dias | é o que existe para **antecipar** |
| **Vencido, por tempo de atraso** | há quanto tempo cada parte venceu | é o que existe para **cobrar** |

> **Por que separadas.** O que vence semana que vem e o que está parado há seis
> meses pedem decisões opostas: uma é sentar com o banco, a outra é ligar para
> o cliente. Numa escada só, as duas apareceriam lado a lado.

**Sobre antecipar:** a tela mostra **quanto existe**, não quanto entraria na
conta. O desconto que o banco cobra para antecipar depende de negociação e não
está cadastrado no sistema — mostrar um valor líquido seria prometer dinheiro
que não chega.

**A taxa de inadimplência** é o **vencido dividido pelo que há a receber** —
não sobre o faturamento, senão ela cairia em todo mês de venda forte mesmo com
a cobrança piorando. Ela é comparada com um limite definido pela **rede**, no campo **Teto da
inadimplência (%)** na **Central de Configuração › Financeiro** (o menu
**Financeiro → Cadastros → Configuração** leva até lá) — no mesmo bloco de
multa e juros. Na unidade, deixar o campo **vazio** quer dizer *"sigo o padrão
da rede"*; preencher cria uma exceção só para ela.

> ⚠️ **O limite não é um índice de mercado.** Nenhum sistema sabe qual taxa é
> "saudável" para a sua clínica: depende do ticket, do meio de pagamento e da
> praça. O número é uma decisão da rede, e serve para comparar unidades na
> mesma régua — não para dizer que a Risarte está certa ou errada diante do
> mercado.

**Cartão a cartão, o que entra na conta:** só cobranças que ainda devem alguma
coisa. Paga, cancelada ou substituída por renegociação fica na ficha do
cliente — aqui ela inflaria o total sem ser dívida. E **cartão não conta como
atrasado enquanto não liquidou**: a adquirente paga em D+30, e cobrar antes
disso acusaria de inadimplência o que é só prazo combinado.

#### A aba Inadimplentes — a fila de ligação

É a lista de quem cobrar hoje. **Uma linha por pessoa**: quem deve cinco
parcelas aparece **uma vez**, com a soma — ninguém liga cinco vezes para a mesma
pessoa.

Cada linha traz o **nome**, o **telefone** (clicar disca; o ícone ao lado abre o
WhatsApp), o **valor devedor com multa e juros**, há quantos dias está o
**atraso mais antigo** e o **último contato**. Quem tem parcela ainda a vencer
mostra isso ao lado, para dar a dívida inteira na mesma conversa.

**Quatro quadros no alto:** pessoas a cobrar, quantas ainda **não foram
contatadas**, quantas **prometeram e não pagaram**, e quantas estão **sem
telefone no cadastro**.

**Registrar contato** abre a janela do retorno. Escolha o que aconteceu:

| Resposta | O que acontece |
|---|---|
| Não atendeu · Falei com a pessoa · Sem condições agora · Número errado | fica registrado |
| **Prometeu pagar** | pede a **data**; passado o dia sem pagamento, a pessoa volta **destacada em vermelho** |
| Diz que já pagou | a tela lembra de conferir na **Conciliação** antes de cobrar de novo |
| Contesta a dívida · Pediu para renegociar | acordo não se fecha no telefone: quem decide é o **Gerente**, em Renegociações |

> ⚠️ **O registro não se edita nem se apaga.** É a sequência de tentativas que
> prova que a unidade cobrou. Errou ao digitar? **Registre de novo** — a
> correção também entra no histórico, e a tela sempre mostra o último.

**Quem não aparece na lista:** quem só tem parcela **a vencer** (a vencer não é
atraso) e as cobranças **sem paciente vinculado** — sem pessoa não há para quem
ligar. Essas últimas aparecem contadas num aviso, para não sumirem em silêncio.

#### Relatórios: PDF e planilha

As abas têm os botões **Relatório (PDF)** e **Planilha**, no alto à direita.
Os dois levam junto o filtro que estiver na tela: o relatório é sempre o que
você está vendo.

- **Relatório (PDF)** abre uma **página de relatório** — um documento, não a
  tela. No alto vêm a marca, a unidade, o período, quem gerou e quando; depois
  a linha da margem, os números de destaque, a tabela com a linha de **TOTAL**
  e as notas de rodapé. Nessa página há o botão **Salvar em PDF**, que chama a
  janela de impressão do navegador.
- **Planilha** baixa um `.xlsx` formatado: cabeçalho fixo ao rolar, filtro nas
  colunas, larguras certas e a linha de total. O dinheiro e as datas vão como
  **número e data de verdade**, não como texto — dá para somar, ordenar e
  filtrar no Excel sem redigitar nada.

> **Na janela de impressão, marque *Gráficos de fundo***. Sem isso o navegador
> imprime só o texto e o cabeçalho da tabela sai sem a faixa azul. A barra do
> Financeiro e o menu lateral **nunca** saem no papel.

**Filtro por período**, nas duas abas: escolha *vencimento de* e *até*. Quando
há filtro, aparece um aviso de que aquilo é **um recorte**.

> ⚠️ **O recorte não é o total da unidade.** Os quadros do alto e a **taxa de
> inadimplência** continuam sendo da unidade inteira, sempre. Taxa de um pedaço
> de calendário não é taxa de ninguém — e um relatório de março lido como se
> fosse a inadimplência toda leva a decisão errada.

**Todo relatório traz a linha da margem:** *"Dentro do limite de 7% definido
pela rede"* ou *"ACIMA do limite…"*.

> ⚠️ Ele diz **"dentro do limite"**, nunca **"saudável"**. O número é a decisão
> que a rede tomou, não uma referência de mercado — um relatório que se dá nota
> não ajuda a decidir nada.

**Na Franqueadora há um seletor de unidade** na aba Inadimplentes: dá para abrir
a fila de cobrança de qualquer unidade **sem trocar a unidade ativa**. E na aba
**Rede inteira** os mesmos dois botões exportam o quadro de todas as unidades,
com quem passou do próprio limite.

**Na Franqueadora há a visão da rede:** menu **Rede → Recebíveis da rede**. Ela
mostra todas as unidades lado a lado — a receber, vencido, a taxa de cada uma e
o limite dela — mais os totais da rede e as duas escadas de prazo somadas.
Cada linha tem **Abrir na unidade** (desde a 0.341.0): entra na unidade e abre
os Recebíveis dela, com a faixa **Voltar para a rede**.

> **A ordem da lista é "quem pede atenção primeiro".** Quem estourou o limite
> vem na frente e, entre essas, **quem tem mais dinheiro vencido** — não quem
> tem a maior taxa. Uma unidade com R$ 300 vencidos e 100% de inadimplência
> aparece pior que uma com R$ 80 mil e 12%, e é atrás dos R$ 80 mil que se vai
> primeiro. A taxa diz se a unidade está doente; o valor diz o tamanho do
> problema.

> **A inadimplência da REDE não é a média das taxas das unidades.** É o vencido
> de todas dividido pelo que todas têm a receber. Na média, uma unidade pequena
> com tudo vencido pesaria igual a uma grande em dia, e a rede pareceria muito
> pior do que é. Se você conferir somando com o dedo, some os dois totais — não
> tire a média das colunas.

### 2.5. Risartanos: a equipe e o acesso na mesma ficha

Antes havia **duas** telas para a mesma pessoa: *Risartanos* (o cadastro de RH)
e *Usuários (acesso)* (o login). Quem quisesse saber **se alguém que saiu ainda
entra no sistema** precisava abrir as duas e comparar de cabeça. Agora é uma só:
**Risartanos**.

**A função no gênero da pessoa** *(desde a 0.416.0)*. Na ficha do Risartano
e em **Meu cadastro**, a função segue o **gênero** preenchido na ficha:
*Coordenadora Clínica*, *Consultora Comercial*, *Encantadora (SDR)*. Ficha sem
gênero (ou "Outro" / "Prefiro não informar") mostra o nome de sempre. Nos
filtros e na matriz de permissões, onde se fala da função e não de alguém, o
nome não muda.

**A lista.** Cada linha é uma pessoa: foto, código (`RIS-000001`), unidades com
a função em cada uma, regime e, à direita, o **selo do acesso**:

| Selo | O que quer dizer |
|---|---|
| **Com acesso** | entra no sistema normalmente |
| **Sem acesso** | está no cadastro, mas não tem login (a linha mostra a unidade e a **função prevista** no cadastro) |
| **Acesso desativado** | tem login, e ele está bloqueado |
| **Login ainda ativo** | 🔴 **saiu da equipe e continua entrando** — resolva |
| **Cadastro incompleto** | entra no sistema, mas não tem ficha de Risartano |

Os quatro atalhos no alto (*Toda a equipe*, *Com acesso*, *Sem acesso*,
*Precisa de atenção*) são filtros de um clique. A lista vem ordenada por risco:
quem saiu e continua com login aparece **em cima**; os cadastros incompletos
ficam no fim, como lista de pendências.

**As medalhas de certificação** (desde a versão 0.349.0). Embaixo do e-mail,
cada pessoa mostra **uma medalha por função em que cumpriu a missão de
certificação** — *Recepcionista*, *Coordenador Clínico*… Passe o mouse para ver
a data. **Dourada** = ela tem aquela função hoje; **mais clara, com borda
tracejada** = já foi certificada nela e mudou de função (continua à vista de
propósito: é o que serve para remanejar alguém ou **cobrir um colega que
faltou**). **×2** quer dizer que ela passou duas vezes (a segunda foi
reciclagem). O filtro **Certificado em…** mostra só quem tem aquela medalha —
inclusive quem mudou de função. Quem vê as medalhas é quem já vê a lista
(Admin, Franqueadora, Gerente e Franqueado da unidade); a própria pessoa vê as
dela no **Início**.

**A ficha** (clique em qualquer linha) mostra, no alto, a seção
**Certificações**: cada medalha com o histórico — a data, se foi a certificação
ou uma reciclagem, e se foi automática ou aprovada pelo Admin. Abaixo dela, a
ficha tem **duas abas**:

**Aba Cadastro** — dados pessoais, contato, endereço, contrato e a **função na
unidade**. Três coisas ajudam a errar menos:

- **CPF, CEP e WhatsApp mostram a máscara enquanto você digita.** Os pontos e
  traços aparecem sozinhos; dígito a mais ou a menos fica visível na hora. Se
  o CPF não confere, aparece um aviso em âmbar embaixo do campo: dá para
  salvar, mas confira com o documento (com CPF inválido a pessoa não pode ser
  testemunha nem assinar pela Risarte na assinatura digital).
- **A função é obrigatória** e é ela que vai preencher o acesso depois.
- **As especialidades só aparecem para Dentista.** Para recepção, TSB ou
  gerente a lista nem é mostrada — e quem deixa de ser dentista perde as
  marcações (senão continuaria sendo sugerido para uma sessão de Endodontia).

**Aba Acesso** — o e-mail de entrada, as funções por unidade, a senha
provisória, os botões de ativar/desativar e as **unidades e situação** (ativar
ou inativar a pessoa **em cada unidade** — ela pode ter parado em Londrina e
continuar em Cambé — e **desligar da equipe**, que é o cadastro inteiro).
**Só o Admin Master mexe no acesso**; Gerente, Franqueado e Franqueadora/RH veem
para saber o que está valendo.

**Funções de apoio: ajudar em outra função na mesma unidade** *(desde a
0.464.0)*. Cada pessoa tem **uma função principal** em cada unidade (o cargo
dela). Quando alguém precisa ajudar em outra função (um colega de férias, uma
função que a unidade não tem), o Admin Master usa, na aba **Acesso**, o botão
**Adicionar função de apoio** e escolhe:

- a **unidade** (só as unidades onde a pessoa já tem a função principal) e a
  **função de apoio**;
- o tipo: **Cobertura temporária** (com **começa em** e **último dia**, até
  90 dias, contando coberturas emendadas) ou **Acúmulo fixo** (sem data de fim,
  para a unidade que não tem quem faça a função);
- o **motivo** (férias, licença, falta, desligamento/vaga aberta, unidade sem a
  função, outro) e uma explicação. Para *vaga aberta*, a **previsão de
  contratação**.

O que vale:

- A pessoa **soma** o que as funções podem fazer na unidade. No Início aparece
  *"Você está cobrindo Recepção em Cambé até 29/11"*, e o menu mostra a função
  com *(apoio)*. A pessoa recebe um aviso no sino quando a cobertura começa, 2
  dias antes de acabar e quando acaba.
- **A cobertura temporária termina sozinha** no dia seguinte ao último dia, e
  libera o sistema real daquela função **pelo período**, sem missão. Ela não
  entra em turma de certificação.
- **O acúmulo fixo** passa pelo portão como qualquer função (missão) e é
  **revisto a cada 90 dias**: o botão **Revisado** empurra a próxima revisão.
  Revisão vencida aparece em vermelho.
- **A função de apoio também aparece no riSZon TREINO** *(desde a 0.524.2)*,
  já a partir do dia em que é dada (mesmo a agendada): é lá que a pessoa
  pratica e cumpre a missão daquela função. Encerrar ou cancelar a cobertura
  tira a função do treino também.
- No máximo **duas funções de apoio** por pessoa na unidade, sem repetir função.
  **Comprador e Financeiro da Franqueadora nunca juntos** (quem compra não é
  quem paga).
- **Encerrar agora** (com motivo) tira a função de apoio na hora. A cobertura
  agendada que ainda não começou se **cancela**. Nada se apaga: fica o
  histórico de quem cobriu o quê, quando e por quê.
- Repasse, nível de carreira, metas e prêmio do Indica continuam pela **função
  principal**. A lixeira da lista de funções vale só para a principal.
- Quem deixa a função principal na unidade, ou é desligado, tem as coberturas
  encerradas sozinhas.
- **Função de apoio na Franqueadora** *(desde a 0.498.0)*: ela alcança as
  mesmas unidades da função principal da pessoa ("todas", ou a mesma lista).
  Se a principal não alcança unidade nenhuma, a de apoio fica com "todas".
  O alcance pode ser mudado depois, como o de qualquer função.

Com duas funções na unidade, o bloco **"Sistema real em cada unidade"** mostra
uma linha por função: a pessoa pode estar aberta em uma e fechada na outra.

**Equipe e coberturas: o acompanhamento** *(desde a 0.468.0)*. Em
**Risartanos**, o botão **Equipe e coberturas** (e, para a Franqueadora, a aba de
mesmo nome no **Painel da rede**) mostra, mês a mês, se alguma unidade está
trabalhando com a equipe **enxuta demais** ou **sobrecarregando** alguém. O
Admin Master, a Franqueadora/Rede e o Financeiro da Franqueadora veem a rede
inteira; o **Gerente** e o **Franqueado** veem só a própria unidade.

- **Por unidade**, uma bolinha e a frase que explica a cor: coberturas agora
  (e o limite), quantas pessoas da equipe estão em acúmulo (e o limite em %), os
  **dias-pessoa** de cobertura no mês (a soma dos dias de todas as coberturas) e
  os motivos. **Vermelho** quando uma função está **sem titular** (feita só por
  apoio) há mais de 30 dias, quando temporárias **emendadas** passam de 60 dias
  seguidos, quando um acúmulo fixo está **sem revisão** há mais de 15 dias depois
  do vencimento, quando a unidade passa de um limite ou quando a **previsão de
  contratação** venceu. **Amarelo** quando há cobertura em andamento.
- **Por pessoa que cobre**, o tempo médio por dia no sistema **antes** (os 30 dias
  anteriores à cobertura) e **durante** a cobertura, e quantos dias ela entrou
  **fora do horário** da unidade. Tempo 30% maior que o de antes, ou 5 dias fora
  do horário, aparecem em vermelho como **sinal de sobrecarga**.
- ⚠️ **Não é ponto eletrônico.** O sistema vê o que acontece dentro dele: hora
  extra se confere na folha. O painel diz **para onde olhar**; a conclusão é uma
  conversa com a unidade. Quem trabalha em duas unidades soma o tempo das duas.
- **Os avisos** chegam no sino, na aba **Equipe e coberturas**, para o Admin
  Master, a Franqueadora/Rede e o Gerente e o Franqueado da unidade: função sem
  titular há mais de 30 dias, emendada passando de 60 dias, revisão vencida
  (de novo a cada semana depois de 15 dias), unidade acima do limite (uma vez por
  mês) e sinal de sobrecarga (uma vez por mês, por pessoa). **Os limites só
  avisam**: passar deles não impede a cobertura.

**Admin Principal e outros Admins.** O dono do sistema é o **Admin Principal**.
Ele pode tornar outras pessoas **Admin** — na aba **Acesso** da ficha, botão
**Tornar Admin** (e **Retirar Admin**). Um Admin faz tudo no sistema, em todas as
unidades, mas fica **sempre abaixo do Admin Principal**:

- só o **Admin Principal** dá ou tira o Admin de alguém;
- o **acesso de qualquer Admin** — login, senha, funções, ambientes, desativar —
  só o Admin Principal altera. Um Admin não mexe no acesso de outro Admin, nem
  no próprio, e nunca no do Admin Principal. Na ficha de um Admin, os botões de
  acesso só aparecem para o Admin Principal;
- a **matriz de permissões** qualquer Admin pode alterar.

A trava não é só da tela: o sistema recusa a alteração mesmo que alguém tente
por outro caminho.

**Primeiro o cadastro, depois o acesso.** Enquanto faltar dado no cadastro, a
aba Acesso diz **o que falta** em vez de oferecer um login — e não existe outro
caminho para criar acesso sem a ficha completa.

> **Antes de cadastrar, peça os dados à pessoa.** O texto pronto (WhatsApp e
> e-mail) está em `docs/treinamento/mensagem-cadastro-risartano.md`, com a
> lista exata do que o formulário exige.

> **RG e Nacionalidade** (desde a versão 0.390.0) são opcionais na ficha. Vão
> no **contrato de adesão** do Empresarial quando é essa pessoa quem assina
> pela Risarte (o Consultor RisLife responsável ou quem envia): sem o RG, o
> envio do contrato para e diz o que falta.

**Cadastrar alguém novo:** botão **Novo Risartano**. Ao salvar, a ficha já abre
na aba **Acesso**, com tudo preenchido a partir do cadastro: e-mail, a unidade,
a função escolhida e uma **senha provisória sugerida** pelo sistema (sem letras
e números que se confundem ao ditar por telefone). Ao Admin sobra conferir e
clicar em **Criar acesso**.

**Cada pessoa vê o próprio cadastro.** No **Perfil** (clique no seu nome, no
rodapé do menu), o bloco **Meu cadastro** mostra o que a Risarte tem sobre
você: foto, código, unidade, função, regime de contrato, contato, endereço e
dados pessoais. É **só leitura** — ficha de RH não se corrige sozinha; se algo
estiver errado, fale com a gestão da sua unidade. O que você mesmo altera
(nome de tratamento, telefone e senha) continua logo acima, na mesma tela.

**Enviar os dados de acesso.** Depois de criar o acesso (ou redefinir a senha),
a aba **Acesso** mostra uma **mensagem pronta** com:

- o **endereço** do sistema (ou do treino, para quem ainda não foi liberado no
  real);
- o **login** (o e-mail) e a **senha provisória**;
- **todas as unidades** da pessoa, com a **função em cada uma**;
- o que ela deve fazer no primeiro acesso (trocar a senha no Perfil).

Três botões: **Copiar**, **WhatsApp** (abre a conversa com o número do cadastro)
e **E-mail** (abre o programa de e-mail já preenchido).

> ⚠️ **A senha provisória só existe naquele instante** — o sistema guarda apenas
> uma versão embaralhada dela. Se a mensagem aparecer sem senha, é porque ela
> não foi criada agora: use **Redefinir senha** para gerar outra. E mande a
> senha por um canal separado do resto da mensagem, nunca num grupo.

> ⚠️ **Acesso em outra unidade pede autorização.** Dar função numa unidade
> diferente da unidade do cadastro exige que o Admin autorize no ato — a pessoa
> passa a ver os dados daquela unidade, e o registro vai para a Auditoria.

> **O e-mail é o que amarra os dois lados.** Ao cadastrar um Risartano com o
> mesmo e-mail de um login que já existe, o sistema liga os dois sozinho.

**Quem já tinha login e não tinha cadastro** aparece com o selo *Cadastro
incompleto* e o botão **Completar cadastro**, que abre o formulário já com nome
e e-mail preenchidos.

> **Cadastrar e alterar Risartanos é SÓ no sistema real.** No treino a tela
> Risartanos mostra a mesma equipe, com as mesmas fichas e os mesmos acessos,
> mas **só para consulta** — veja "No treino, a equipe é cópia do sistema real",
> na seção 2.6.

### 2.6. Os três ambientes

O Risartano usa **um login só** em três lugares:

| Ambiente | O que é |
|---|---|
| **riSZon** | o sistema do dia a dia — agenda, prontuário, jornada, financeiro |
| **riSZon Treino** | o mesmo sistema com **dados de mentira**, para aprender sem medo. A **faixa amarela fica no topo o tempo todo**, mesmo rolando a tela — se ela estiver lá, você não está no sistema de verdade |
| **Risarte Academy** | cursos, vídeos, provas e certificados |

**O ponto de partida é sempre a tela de Início do riSZon.** Lá aparecem os
atalhos para o treino e para o Academy — cada um abre em **uma aba própria**.
Clicar de novo volta para a aba que já está aberta, em vez de abrir outra: dá
para ir e voltar o dia inteiro sem encher o navegador.

**Quem chega novo entra antes de ser liberado no sistema de verdade.** Nesse
período ele vê **só a tela de Início**, com os atalhos: o menu dos módulos nem
aparece, e digitar o endereço de outra tela devolve para o Início. No alto, à
direita, ficam o **Perfil** (para trocar a senha) e o botão **Sair**. É assim
que o treinamento começa: primeiro o treino, depois o sistema real.

**Boas-vindas.** Nos **3 primeiros acessos** ao riSZon (uma vez por dia)
aparece uma janela de boas-vindas: o que é o sistema, o próximo passo (para
quem ainda está só no Início, é o **riSZon Treino**), onde trocar a senha e
onde está o Manual. Depois do terceiro, ela não volta.

> **Para o Admin Master:** o texto exato dessas mensagens fica em
> **Administração → Orientações**, no bloco *O que o sistema já diz sozinho* —
> junto com o guia do treino. É só consulta, para você saber o que a equipe
> está recebendo sem precisar lembrar de cabeça.

**O caminho de quem chega:**

1. O Admin **cadastra** a pessoa no sistema real e **cria o acesso** com o
   **riSZon Treino marcado** (já vem marcado) e o **riSZon desmarcado**. O login
   do treino nasce com a **mesma senha**.
2. No treino, a pessoa entra com **tudo o que a função dela permite** — agenda,
   jornada, atendimento, o que for da função. No sistema real ela vê só o
   Início.
3. Quando ela **cumpre a missão de certificação**, o sistema real abre sozinho
   (ou depois da aprovação do Admin, conforme a configuração) — veja *Quando
   você cumpre a missão*. Sem missão definida para a função, o Admin libera à
   mão: **Liberar** no **riSZon** (ficha → aba Acesso). Em todos os casos ela
   usa o sistema real **nas unidades em que a função dela estiver liberada**
   (veja abaixo).

> Desmarcar o treino ou o Academy na hora de criar o acesso agora vale: a
> pessoa fica **sem** aquele ambiente até alguém liberar.

**Para quem libera (Admin Master):** na ficha do Risartano, aba **Acesso**, há
os três ambientes com **Liberar** / **Retirar**.

- **riSZon** — sem ele, a pessoa fica só no Início.
- **riSZon Treino** — liberar **abre o login dela no treino**, com o mesmo
  e-mail, e o sistema mostra uma **senha provisória do treino** para você anotar
  e passar por um canal seguro. Retirar **bloqueia** o login de lá (não apaga
  nada do que ela fez treinando).
- **Risarte Academy** — libera os cursos.

> **O treino e o Academy já vêm liberados** para quem ganha acesso: são os
> lugares de aprender. O que se libera caso a caso é o sistema de verdade.

#### O sistema real abre em cada unidade pela função que você tem nela

O **riSZon** liberado na ficha é a **porta**. Com a porta aberta, cada unidade
ainda abre ou fica fechada **pela função que a pessoa tem naquela unidade**:

- **Uma missão por função.** Quem é recepcionista em Cambé e em Londrina
  cumpre a missão de recepção **uma vez** e fica liberado nas duas.
- **Funções diferentes, missões diferentes — e cada uma libera sozinha.** Quem
  é recepcionista em Cambé e gerente em Londrina: cumpriu a de recepção, Cambé
  abre; Londrina continua fechada até cumprir a de gerência. Uma não espera a
  outra.
- **Liberação coletiva:** se a unidade tem uma turma coletiva de novatos em
  andamento, ela só abre quando **o grupo inteiro** cumprir — mesmo para quem
  já é certificado em outra unidade.
- **Função sem metas definidas não barra ninguém.** Enquanto as metas de uma
  função estiverem em branco em Administração → Certificação, a unidade abre
  normalmente para quem tem aquela função.
- **Quem já trabalhava quando esta regra entrou (versão 0.293.0) continua
  trabalhando**: cada unidade + função que já existia ficou registrada como
  *liberada antes do portão*. A regra vale para o que mudar dali em diante —
  por exemplo, uma recepcionista que passa a ser **gerente** na mesma unidade
  precisa da missão de gerência (se ela tiver metas).

**Unidade fechada some da sua lista de unidades.** Para você não achar que foi
defeito, o **Início** mostra o quadro **"Unidades ainda fechadas no sistema
real"**, com a unidade, a função e o motivo (*aguardando a missão desta
função*, *aguardando o grupo da unidade cumprir*). Se **nenhuma** unidade
estiver aberta, você fica só no Início, como quem acabou de chegar.

> **"Não foi possível conferir…"** — se o sistema não conseguir consultar a
> liberação naquele instante, ele **fecha** em vez de abrir, e avisa no Início.
> Recarregue a página em instantes.

**Para o Admin Master:** na ficha do Risartano, aba **Acesso**, o bloco
**"Sistema real em cada unidade"** mostra cada unidade com a função, **Aberto**
ou **Fechado** e o motivo.

- **Liberar sem missão** — aparece nas unidades que aguardam missão. Serve
  para o caso que a régua não prevê (por exemplo, alguém experiente vindo de
  outra rede). **O motivo é obrigatório** e fica registrado.
- **Retirar liberação** — aparece nas liberadas *antes do portão* ou *sem
  missão*. A unidade volta a exigir a missão. Nada é apagado: a retirada fica
  registrada. **Missão cumprida não se retira** — é fato histórico.
- **O interruptor riSZon, acima, vence tudo:** retirado, a pessoa fica fechada
  em **todas** as unidades, com certificado ou sem.

**Trocar a senha:** em **Perfil → Minha senha**, **no riSZon**, informando a
senha atual. A nova vale no riSZon **e no treino**. Dentro do treino a troca de
senha, nome e telefone não é feita: lá eles vêm do sistema real. (Recuperação
por link de e-mail, se um dia existir, não se espelha.)

#### Como usar o riSZon Treino

Na tela de Início do treino há sempre o quadro **"Este é o riSZon Treino —
aqui é para testar"** (dá para recolher com um clique). O recado dele:

- **É o mesmo sistema**, com as mesmas telas e regras, só que com **dados de
  mentira**. Nada do que se faz no treino chega ao sistema real, a um paciente
  ou ao caixa de uma unidade.
- **Fique à vontade e teste os limites:** cadastre pacientes inventados,
  agende, remarque, avalie, planeje, venda, dê baixa, cancele — e tente o
  caminho errado de propósito para ver o que o sistema responde.
- **O treino fica sempre disponível**, não só no treinamento inicial. Na dúvida,
  ou antes de fazer algo novo no real, faça primeiro no treino.
- ⚠️ **Nunca use dados de pacientes reais no treino** (nome, CPF, telefone,
  fotos, exames): são dados de saúde protegidos pela LGPD. Invente tudo.
- **CPF inventado não passa na assinatura digital**, que confere os dígitos
  como no sistema real. No cadastro do cliente e no do responsável, o treino tem
  o link **Gerar CPF de teste**, que preenche um número válido. Em cliente já
  cadastrado, abra **Editar**, gere o CPF e salve. O link não existe no sistema
  real.

#### No treino, a equipe é cópia do sistema real

**Quem cadastra e altera Risartanos, logins, funções, ambientes e permissões é
só o sistema real.** O treino recebe uma **cópia** de tudo, sozinho, a cada
alteração — e lá dentro essas telas são **só para consulta**, para todo mundo,
inclusive o Admin Master:

- **Risartanos** mostra a mesma equipe, com as mesmas fichas, fotos, unidades e
  acessos. Não há botão de novo cadastro, de editar nem de mexer no acesso. No
  alto aparece o aviso **Só consulta no treino**, com a hora da última cópia.
- **Matriz de permissões** mostra as mesmas permissões do sistema real, sem
  poder salvar. Cada função vê no treino exatamente o que veria no real.
- Na aba **Acesso** da ficha, os três ambientes aparecem **como estão no
  sistema real**.
- **Exceção: o nível de carreira do dentista** (Financeiro → Repasses) é do
  treino, como as tabelas de repasse: define-se lá mesmo, e a cópia não apaga o
  que foi definido.
- Os **usuários de treino por função** (a senha da recepção, a do gerente…)
  continuam entrando normalmente, mas **não aparecem** na lista de Risartanos:
  eles não são pessoas da equipe.
- **Fichas criadas no treino antes desta mudança** (cadastros de teste) também
  saem da lista. Se o número delas coincidia com uma ficha do sistema real, elas
  ganharam o final **-TREINO** (ex.: `RIS-000001-TREINO`); nada foi apagado.

**O seu login no treino** é criado junto com a cópia, com o **mesmo e-mail**.
Enquanto a senha não for definida no sistema real, você não consegue entrar lá:
troque a sua em **Perfil → Minha senha** (no riSZon) ou peça ao Admin Master
para redefinir — a senha nova passa a valer nos dois. Quem está **desativado**
no sistema real, ou teve o **treino retirado**, fica com o login do treino
bloqueado.

**Para o Admin Master:** em **Administração → Ambientes** fica o quadro **O
treino é cópia deste sistema**, com a hora da última cópia e o botão
**Sincronizar treino agora**, que copia tudo de uma vez. Use-o na primeira vez e
sempre que aparecer o aviso amarelo **"Alguma alteração de Risartanos ou
acessos não chegou ao treino"** na tela Risartanos. A cópia nunca atrapalha o
que você salvou no sistema real: se o treino estiver fora do ar, o seu cadastro
fica salvo e só a cópia fica pendente.

**Endereços:** ficam em **Administração → Ambientes** (só o Admin Master). O
Risarte Academy só mostra o atalho depois que o endereço dele for preenchido —
enquanto estiver em branco, o cartão não aparece.

### O portão: por que o sistema real começa fechado

**Todo Risartano novo entra primeiro no treino.** O riSZon real nasce
**fechado** para quem acaba de chegar — não é falha de cadastro, é a regra:
ninguém opera na base de verdade antes de aprender numa base onde errar não
custa nada. É isso que evita as duas coisas que mais atrapalham: gente
despreparada mexendo no sistema real, e o sistema real enchendo de cliente
inventado e pagamento de mentira.

**O que libera é cumprir a sua missão no treino.** Cada função tem metas
próprias, escolhidas entre **as ações que o sistema realmente consegue
contar** — a recepção cadastra pessoas, faz primeiros agendamentos, registra
check-ins e consentimentos; o coordenador conclui avaliações, avalia opções de
plano e preenche as fichas de anamnese (em **Ficha do cliente → Anamnese →
Preencher**, ou **Atualizar**); o dentista conclui sessões e escreve evoluções; o comercial faz
apresentações e fecha contratos; a **ASB** e a **TSB** cuidam do material —
enviam a lista de compras (para a franqueadora ou local), dão entrada, mandam
material para uso, fazem o inventário e acertam o saldo — e pedem indicação
(as duas têm a mesma lista desde a versão 0.385.0). Três delas valem para **todas** as funções:
relatar um problema, enviar uma sugestão e usar o chat — e a tela recomenda
meta **1** para as três (relato inventado para bater número dá trabalho a quem
responde; mensagem de chat em quantidade mede conversa, não competência). São
**87 ações ao todo, em 13 funções**, e
cada função só enxerga as suas. As metas valem para a **rede inteira**: não
existe unidade com régua mais fácil.

**Cada ação vem explicada**, para quem configura não precisar adivinhar: o que
exatamente é contado, **em qual tela** a pessoa faz aquilo, e se aquilo
**depende de outra pessoa** ter feito algo antes (não dá para receber
mercadoria sem alguém ter feito o pedido). As ações aparecem separadas em
**trabalho do dia a dia** e **acontece de vez em quando** — comece pelas
primeiras.

> **Até a versão 0.348.1, dois itens nunca contavam** (OC-00134): as
> *Anamneses clínicas preenchidas* do Coordenador contavam uma tela antiga de
> anamnese, que saiu quando vieram as fichas, e os *Lançamentos no razão* do
> Financeiro da Franqueadora contavam uma tela que não existe. Agora contam as
> fichas de anamnese e os lançamentos feitos na **Conciliação** (Lançar ou
> Transferência). Quem já tinha feito não precisa refazer: entra na conta o que
> foi feito **depois do aceite da missão**. O item de anamnese saiu da lista do
> Dentista — só o Coordenador consegue preencher a ficha.

> **"Lançamentos pela Conciliação"** (nome desde a 0.424.0, relato OC-00176;
> antes, "Lançamentos no razão"). O item conta só os lançamentos que você
> cria em **Financeiro → Conciliação → Lançar** (ou Transferência), a partir de
> uma linha do extrato. O cadastro de **bens** também lança no razão (compra
> do bem), mas **não conta** neste item.

> **Se a missão de uma função tiver só ações que dependem de terceiros**, a
> tela avisa. Quem tiver aquela função ficaria travado sem ter como resolver
> sozinho, e o portão viraria castigo por algo que não é dela.

**Para o Admin Master:** as metas ficam em **Administração → Certificação**,
uma função por vez (as já configuradas aparecem abertas; as demais abrem no
clique). Lá também se escolhe:

- **De quem depende a liberação** — só da própria pessoa (*individual*), ou de
  todos os participantes da unidade terem cumprido (*coletiva*);
- **O que acontece ao cumprir** — o sistema real abre sozinho (*automática*),
  ou o Admin Master recebe um aviso e confirma (*aprovação*).

**Na liberação coletiva, é preciso dizer QUEM participa** — por **cargo**
(toda recepcionista e todo coordenador da unidade, e quem for contratado
depois entra sozinho) ou por **pessoa** (estas cinco, pelo nome, e quem chegar
depois não entra sozinho). Isso existe por um motivo prático: sem a lista, a
liberação esperaria *todo mundo* da unidade, e bastaria uma pessoa de férias
ou recém-contratada para travar a equipe inteira sem ninguém entender por quê.

> **Grupo vazio não quer dizer "todo mundo".** Quer dizer que ainda falta
> escolher — e, enquanto faltar, a liberação coletiva não acontece. A tela
> avisa.

> **"As regras foram salvas, mas o grupo não"** (AP48). Até a atualização
> 0299, salvar o grupo falhava sempre assim, por um defeito do sistema: as
> regras eram gravadas e o grupo não. Depois da 0299 o grupo salva. Se a
> mensagem voltar, relate o problema.

### ⚠️ A missão só começa quando você aceita

**Esta é a parte mais importante desta seção.** A certificação **não fica
valendo o tempo todo**.

Primeiro você usa o ambiente de treino **à vontade**, para aprender: cadastre
paciente de mentira, erre, apague, refaça, teste todos os botões. **Nada disso
é contado.** É para isso que o treino existe.

Depois, quando a liderança abrir uma **turma**, você recebe um **aviso no
sino** (*"Você foi convocado para a certificação"*) e aparece um quadro na sua
tela de **Início do sistema REAL** dizendo **o que exatamente você vai precisar
cumprir**. Você lê com calma. Sem pressa — enquanto não clicar, continua nada
sendo contado.

> ⚠️ **O quadro da convocação aparece no sistema REAL, não no treino** (relato
> OC-00003). A certificação é guardada no real, e é lá que você aceita e
> acompanha. **A missão você cumpre trabalhando no treino** — e o que faz lá
> aparece no quadro do real. Quem entrar só no treino não vê o quadro: isso não
> é defeito. Quem ainda está com o sistema real fechado também entra no real e
> cai direto no Início, onde o quadro está — e o **sino** aparece também para
> ele, com os avisos da certificação.

**Tem mais de uma função, em turmas diferentes?** Aparece **um quadro para cada
missão**, um embaixo do outro, cada um com a **função e a unidade** no título
(*"Função: TSB · Unidade: Risarte Cambé - Centro"*) e o seu próprio botão
**"Aceitar e começar a missão"**. Aceite cada uma quando estiver pronto — elas
são contadas separadamente. (Até a versão 0.328.0 só a convocação mais recente
aparecia, e a outra ficava sem ter como ser aceita — relato OC-00111.)

**A mesma função em duas unidades é UMA missão.** Se você é, por exemplo,
dentista em Cambé e em Londrina e foi convocado nas duas, aparece **um quadro
só** — *"Função: Dentista · Unidades: Cambé e Londrina"*. Aceitar começa a
missão nas duas, e cumprir vale para as duas, com **um certificado**. Na
liberação coletiva você conta no grupo de **cada** unidade, e libera as duas de
uma vez. (Se você já tinha aceitado numa delas, a outra passa a contar a partir
do mesmo momento — nada do que você fez se perde.)

**Quando estiver pronto, clique em "Aceitar e começar a missão".** A partir
desse instante — e só dele — o que você fizer no treino conta para a sua
certificação. O que você fez antes, aprendendo, não entra.

> **Por que assim?** Porque a prova precisa medir o que você faz *sabendo* que
> está sendo medido. Contar o período de aprendizado faria a certificação ser
> conquistada por quem brincou bastante, não por quem aprendeu.

**Depois de começar, o cartão mostra o seu progresso** — cada critério com uma
barra e quanto falta: *"3 de 5"*, *"1 de 3"*. A contagem é feita no ambiente de
treino e **só considera o que você fez depois do clique**.

Duas regras que valem a pena saber:

- **Fazer mais num critério não compensa outro.** Vinte cadastros não ensinam
  a fazer check-in. Cada critério precisa ser atingido.
- **Se aparecer "não deu para medir", o seu trabalho não sumiu.** Quer dizer
  que o sistema não conseguiu falar com o ambiente de treino naquele momento.
  Tudo o que você fez continua lá, e aparece quando a medição voltar. Enquanto
  algum critério não puder ser conferido, a missão **não** é dada por
  cumprida — nada é liberado no escuro.

**Na liberação coletiva, você vê a sua equipe.** Logo abaixo do quadro da
missão, no Início, aparece **"Sua equipe na certificação"**: cada colega da
unidade com nome, função e situação — *ainda não aceitou*, *em andamento* (com
o percentual e a hora da última medição), *cumpriu*, *aguardando aprovação* ou
*certificado* — e quantos já cumpriram (*"2 de 5"*). A unidade só abre quando
todos cumprirem; o quadro mostra por quem o grupo está esperando. O percentual
dos colegas é a **última medição** feita (quando cada um abriu o Início ou
conferiu a missão), não uma medição deste instante — por isso a hora aparece.

**Para o Admin Master:** a lista de cada turma mostra, pessoa por pessoa, o
progresso de quem já começou. E o quadro **Acompanhamento da certificação**, no
alto de Administração → Certificação, junta **todas as turmas abertas**: cada
equipe (unidade) com *"N de M cumpriram"* e uma barra, e cada pessoa com a
situação e o percentual da última medição. Filtre por turma, unidade, função e
situação. **Medir agora** mede a unidade no treino naquele momento e atualiza
os números.

**Quem sai da equipe não segura a unidade** (desde a versão 0.457.0). Quando a
pessoa é **desligada** (cadastro desativado) ou **deixa a função naquela
unidade**, o sistema a **dispensa sozinho** da turma aberta, e a unidade para
de esperar por ela. Para os outros casos (licença, afastamento), use
**Dispensar** ao lado da pessoa no Acompanhamento e escreva o motivo. A pessoa
dispensada aparece como *Dispensado* e não conta no *"N de M"*. Quem já cumpriu
a missão não pode ser dispensado: o certificado dela continua valendo.

**Para o Admin Master:** as turmas ficam na mesma tela de Certificação. Escolha
**uma unidade, várias, ou marque "Rede toda"** — com muitas unidades, há uma
busca pelo nome. Escolha o tipo, confira a lista que o sistema monta, **agrupada
por unidade** (ele já pula quem tem certificação), e desmarque quem não deve
entrar agora — férias, afastamento, quem acabou de chegar.

Três coisas para saber sobre turmas de várias unidades:

- **É uma turma só**, com um código só — não uma por unidade.
- **Cada unidade é liberada quando o SEU grupo cumprir.** Numa turma da rede
  toda, Cambé não fica esperando Londrina.
- **Uma unidade pode estar em mais de uma turma aberta** (desde a versão
  0.457.0). Não é preciso encerrar a turma atual para convocar uma pessoa
  nova: escolha a unidade, deixe marcada só quem deve entrar e convoque. Ao
  lado da unidade aparece o código da turma que já está aberta nela, só como
  informação.
- **Quem já está numa turma aberta na mesma função não é convocado de novo**:
  na lista ele aparece apagado, com *"já na turma TR-…"*. É a mesma missão; ela
  continua na turma onde começou.
- **Quem já é certificado em outra função pode aproveitar as tarefas em
  comum** (desde a versão 0.459.0, só em turma de novatos). Na lista, abaixo
  da pessoa, aparece *"Já certificado em Dentista: N tarefa(s) em comum"* e
  duas opções: **Missão completa** (já vem marcada) ou **Só as tarefas
  diferentes**. Uma tarefa só é aproveitada quando a outra certificação exigiu
  **pelo menos o mesmo número**: se o Dentista fez 5 chamadas e o Coordenador
  exige 15, as 15 continuam valendo. A escolha fica gravada na convocação.
  Na missão da pessoa, a tarefa aproveitada já aparece cumprida, com *"Aproveitada
  da certificação de …"*. Quem faz duas missões ao mesmo tempo não precisa
  disso: a tarefa feita uma vez já conta nas duas.

Na lista de turmas, **abra uma unidade para ver o progresso de cada pessoa**:
ele é medido no treino na hora em que você abre, para a tela continuar rápida
mesmo com a rede inteira numa turma.

**Enquanto não houver turma aberta, ninguém tem missão** — e está certo assim.

### A reciclagem e o seu acesso ao sistema real

Quando a turma é de **reciclagem**, o Admin escolhe uma de três coisas — e o
que ele escolher **aparece na sua tela de Início desde o primeiro dia**:

| Escolha | O que acontece com você |
|---|---|
| **Continua trabalhando** | Nada muda. A reciclagem fica como pendência. |
| **Prazo até uma data** | Você trabalha normalmente até lá. Passou a data sem concluir, o acesso ao sistema real é suspenso automaticamente. |
| **Suspende agora** | Você fica sem acesso ao sistema real já na convocação, e volta ao concluir. |

**O prazo nunca chega de surpresa:** a data aparece no cartão da convocação
desde o dia em que você é chamado, com a frase dizendo o que acontece depois
dela.

**Se o seu acesso for suspenso**, o caminho de volta é um só: concluir a
reciclagem no treino. O Admin também pode **encerrar a turma**, e isso devolve
o acesso de todo mundo que ela havia suspendido.

> **O sistema nunca dá acesso a quem não tinha.** Se você já estava bloqueado
> por outro motivo — desligamento, afastamento —, a reciclagem não mexe nisso,
> nem para tirar nem para devolver.

### Quando você cumpre a missão

**A conferência acontece sozinha** em três momentos: quando você abre o
**Início**, quando clica em **"Conferir minha missão"** no cartão (use depois de
fazer o último item no treino, para saber na hora) e quando o Admin abre a sua
unidade na lista da turma.

Cumprida a missão, o cartão do Início muda, e o que acontece depende de como o
Admin configurou a liberação:

| Liberação | O que acontece |
|---|---|
| **Automática** | O certificado é gravado na hora e o sistema real abre nas unidades onde você tem aquela função. |
| **Aprovação do Admin** | O cartão diz *"Missão cumprida — aguardando aprovação"*. O Admin confere os seus números e aprova; aí o sistema real abre. Você não precisa fazer mais nada no treino. |
| **Reciclagem** (qualquer configuração) | O certificado novo é gravado na hora e, se o seu acesso estava suspenso por causa dela, **ele volta sozinho**. |

**A sua medalha.** Com o certificado gravado, o Início do sistema real passa a
mostrar o quadro **Sua certificação**, com uma medalha por função em que você
cumpriu a missão. Os seus gestores veem as mesmas medalhas na lista de
Risartanos (ver 2.5).

Duas coisas que valem nos dois casos:

- **Na liberação coletiva, a unidade abre quando o grupo todo cumprir.** Você
  já está certificado, mas aquela unidade espera os colegas — o Início mostra
  isso no quadro das unidades fechadas.
- **Se o Admin tiver fechado o seu acesso ao sistema real à mão** (na ficha), a
  certificação é registrada, mas o acesso não abre sozinho: o Admin é avisado e
  decide.

> **"Não deu para medir" nunca libera.** Se o ambiente de treino não responder
> na hora da conferência, nada é registrado — nem para liberar, nem para
> negar. O seu trabalho continua lá, e a próxima conferência encontra.

**Para o Admin Master:** com a liberação por aprovação, quem cumpriu aparece no
alto de **Administração → Certificação**, em **"Aguardando a sua aprovação"**,
agrupado por unidade e com os **números que a pessoa atingiu** em cada critério.
Aprove uma pessoa ou **todos de uma unidade de uma vez** — útil na coletiva,
onde a unidade só abre quando o grupo inteiro for aprovado. Dois cliques não
geram dois certificados. Você recebe um aviso no sino sempre que alguém entra
nessa fila, e também quando alguém cumpre a missão mas está com o acesso
fechado na ficha.

### 2.7. Metas (SMART)

O menu **Metas** (logo abaixo do Início) reúne as metas da rede e da sua
unidade, com uma **barra que mostra quanto já foi feito** — medida direto do
sistema, sem ninguém digitar número.

**Quem vê o quê.** Todo Risartano vê as metas em que **participa**. Gerente,
Franqueado e Coordenador veem todas as metas da(s) sua(s) unidade(s). A
Franqueadora e o Admin Master veem todas as da rede. Rascunho só aparece para
quem pode editar.

**Quem cria.** A **Franqueadora/Rede** e o Admin Master criam metas da rede
toda ou de várias unidades. O **Gerente** e o **Franqueado** criam metas da
**própria unidade**. As outras funções acompanham.

#### O painel

Cinco abas: **Ativas · A iniciar · Pausadas · Finalizadas · Canceladas** (e
**Rascunhos**, para quem tem algum). Os filtros acima dos cartões escolhem a
unidade, o indicador e **"Só as metas em que participo"**. Cada cartão mostra:

- o percentual e a **barra**. A cor é o **ritmo**: verde, no ritmo; âmbar,
  um pouco atrás; vermelho, atrás. O traço fino marca **onde a equipe deveria
  estar hoje**; o traço dourado marca a meta quando existe **Super Meta**;
- o realizado e o alvo ("R$ 11.250,00 de R$ 15.000,00");
- "no ritmo atual, termina em X%" e os dias que faltam;
- no Início, a sua posição: **"Sua unidade: 3º de 12"** (meta de várias
  unidades, pela unidade em que você está trabalhando) e **"Você: 2º de 8"**
  (meta individual) — quando a meta mostra o ranking;
- o **reconhecimento** combinado, quando há ("Reconhecimento: jantar da
  equipe"). Meta atingida ganha o **selo de troféu** e continua no seu Início
  por **7 dias** depois do fim.

**Como a barra é calculada.**

| A meta é… | O percentual é… |
|---|---|
| **Aumentar** até um valor | o realizado ÷ o alvo (passa de 100% quando supera) |
| **Reduzir** até um valor (ex.: faltas de 8% para 5%) | quanto já caiu ÷ quanto precisava cair. Em 6,5%, a barra mostra 50% |
| **Individual** | a média dos participantes, cada um contando até 100% |
| **Mensal**, depois de encerrada | meses atingidos ÷ meses |
| **No máximo** (limite — ex.: cancelamentos do Riso+) | quanto do limite já foi usado ("3 de 5" = 60%). Aqui **menos é melhor**: verde enquanto o uso acompanha o prazo, âmbar quando passa dele, vermelho quando estoura o limite |

> **O ritmo conta os dias já encerrados — até ontem.** No primeiro dia a meta
> aparece "Começando", não "atrás": o dia ainda está acontecendo.

> **Números do financeiro só para a gestão.** Numa meta financeira (vendas,
> ticket médio, receita, produção do dentista, inadimplência — inclusive a taxa
> em %), quem não enxerga o financeiro da unidade vê **o percentual da meta**,
> com o aviso "Números do financeiro só para a gestão". O seu próprio número
> você sempre vê.

> **Fotografia: inadimplência e vidas.** Alguns indicadores não somam: valem
> **o número de cada dia** (a taxa de inadimplência de hoje, as vidas ativas no
> Riso+ hoje). Neles o cartão diz **"Hoje (fotografia do dia)"**; o sistema
> guarda uma foto por dia, o gráfico mostra a evolução, e o **resultado da
> meta é o valor do último dia do prazo**. Como não existe histórico guardado
> de antes, a linha de base é o valor do dia em que a meta foi criada. Essas
> metas valem para o período inteiro (não mês a mês).

#### Criar uma meta — os cinco passos do SMART

Em **Metas → Nova meta**. No alto do passo S dá para **começar de um
modelo** (no início: Mês do Riso+, Avaliações do mês, Reduzir faltas,
Ortodontia no trimestre, Inadimplência abaixo do limite, Ocupação da cadeira,
Novos clientes e Ticket médio). O modelo preenche o indicador, o recorte, o
período e os textos; **revise cada passo** — nada é publicado sozinho. Ou fique
em "Começar do zero".

> **Os modelos são editáveis.** O Admin e a Franqueadora/Rede cuidam deles em
> **Metas → Modelos**: criar, editar e desativar (o desativado some da Nova
> meta e pode ser reativado). Mudar um modelo **não muda** as metas que já
> nasceram dele — a meta copia os campos ao ser criada.

Cada passo é uma letra; o círculo fica marcado
quando ela está completa, e você pode ir e voltar entre os passos. Ao lado, a
**meta por extenso** é escrita enquanto você preenche, por exemplo: *"Fechar
R$ 15.000,00 em vendas por mês na Risarte Centro, de 01/01/2027 a
31/03/2027."*

1. **S — Específica.** O nome; **o que vai ser medido** (o indicador — veja a
   lista abaixo); o **recorte** opcional (tipo de agendamento, especialidade,
   plano do Riso+, origem do cliente, origem da venda, especialidade nas
   vendas e na produção); **de onde os números
   vêm** (rede toda, unidades escolhidas ou a sua unidade); **quem participa**
   (toda a equipe, por função, pessoas escolhidas — dá para combinar); e
   **como** a meta vai ser alcançada.
2. **M — Mensurável.** A direção (aumentar ou reduzir), o **tipo de meta** —
   coletiva (um número de todos), individual (cada um com o seu alvo) ou as
   duas — e o **valor-alvo**. Na individual: o mesmo alvo para cada um, ou um
   total dividido entre todos. Opcional: **Super Meta** e o ajuste do alvo de
   **cada unidade** (meta de várias unidades) ou de **cada pessoa**. Quando o
   sistema tem o histórico, ele mostra uma **sugestão de alvo**: o histórico
   **+10%** (numa meta de reduzir, **−10%**) — o limite do "Realista". O botão
   **Usar a sugestão** aparece enquanto o alvo está em branco; o número é seu.
3. **A — Atingível.** O sistema mostra o **histórico** do mesmo indicador e
   dá um selo: **Realista** (até 10% acima do histórico), **Desafiador** (até
   30%) ou **Muito acima do histórico** — nesse caso é obrigatório explicar
   por que é possível. Diga também os **recursos** que a equipe terá.
4. **R — Relevante.** O **objetivo estratégico** e **por que esta meta importa
   agora**. Opcional: o **reconhecimento** ao atingir a meta e ao atingir a
   Super Meta ("jantar da equipe", "folga no aniversário"). **É só texto**: nada
   vai ao Financeiro nem à folha — o prêmio, se houver, é pago fora do sistema.
   Em meta de várias unidades (ou individual), a caixa **Mostrar o ranking**
   vem marcada; desmarque para a ficha não mostrar posições.
5. **T — Temporal.** Início, fim e se o alvo vale **para o período inteiro** ou
   **para cada mês**. Opcional: **marcos intermediários** ("1º mês com pelo
   menos 20 novos clientes").

**Repetir uma meta: Duplicar.** Na ficha de uma meta publicada, **Duplicar**
abre um rascunho igual, com o **período seguinte** já preenchido: uma meta de
outubro (dia 1 ao último dia) vira novembro; um trimestre vira o trimestre
seguinte; fora disso, o mesmo número de dias logo depois do fim. Se o período
seguinte já passou, ele começa no período de hoje. O **alvo vem copiado**, e ao
lado dele aparece a **sugestão pelo histórico** mais recente, quando há
histórico — revise antes de publicar. O nome ganha "(cópia)" para você trocar.
Só aparece para quem pode criar aquela meta.

Na **Revisão**, **Publicar meta** (ou **Salvar rascunho**). Faltando uma letra,
o sistema diz qual e leva até ela.

> **Quem participa por função ou "toda a equipe" muda sozinho.** Quem entra na
> equipe durante a meta entra na meta. Escolher pessoas fixa a lista.
>
> **Com participantes escolhidos, conta só o que eles fizeram.** Uma meta de
> agendamentos para as recepcionistas não conta o que o gerente agendou.

#### Depois de publicada

- **A iniciar → Ativa → Finalizada** acontecem **sozinhas pela data**.
- **Pausar** e **Cancelar** (no alto da meta) pedem o **motivo**. Enquanto
  pausada, os dias **não contam para o ritmo**, e o prazo final **não se
  estende sozinho** — se precisar de mais tempo, edite o fim. Cancelar é
  definitivo.
- **Editar** continua possível, mas **toda alteração pede motivo** e aparece
  no **Histórico** da meta. Indicador, recorte, abrangência, tipo de meta,
  direção e periodicidade **não mudam** — isso seria outra meta: cancele e
  crie uma nova.
- **Ao terminar o prazo, o resultado é congelado** na madrugada seguinte e não
  muda mais. Até lá, a meta aparece como **"Finalizada — apurando"**.
- Rascunho pode ser **descartado** (apagado): ninguém da equipe chegou a vê-lo.

**A ficha da meta** mostra o **reconhecimento** combinado, a barra grande, o
gráfico **realizado × esperado** dia a dia (com "Ver os números"), o **mês a
mês** (meta mensal), os **participantes** com o número de cada um (meta
individual ou com participantes escolhidos), o quadro **por unidade**, os
**marcos**, as cinco letras do SMART e o **histórico**.

**Campeonato entre unidades.** Numa meta de várias unidades com o ranking
ligado, o quadro vira **Campeonato entre unidades**: o **pódio** (1º, 2º e 3º)
e a posição de cada uma. A posição é pelo **percentual do alvo de cada
unidade**, não pelo número bruto — assim a unidade pequena compete com a
grande. Empate divide o lugar (duas em 1º, a seguinte é 3º). Numa meta de
**limite**, quem usou **menos** fica na frente. Os participantes da meta
individual aparecem na mesma ordem, com a posição.

#### Avisos no sino

A meta avisa sozinha — **uma vez só** cada aviso, e **nunca com valor em R$**
(só o percentual). Clicar no aviso abre a meta. Na central de notificações, os
avisos de meta têm a aba própria **Metas**.

| Aviso | Quem recebe | Quando |
|---|---|---|
| **Nova meta** | os participantes | na hora da publicação |
| **A meta começou** | os participantes | na madrugada do início (meta publicada "A iniciar") |
| **Faltam 3 dias** | os participantes | na madrugada, 3 dias antes do fim |
| **Marco atingido** | os participantes | na madrugada seguinte |
| **Meta atingida** / **Super Meta atingida** (antes do prazo) | os participantes e quem criou | na madrugada seguinte |
| **Meta encerrada**, com o resultado e o reconhecimento | os participantes e quem criou | quando o resultado é congelado |
| **Meta atrás do ritmo** | **só quem criou e os gestores** | na madrugada, no máximo 1 vez por semana |

> O "atrás do ritmo" não vai para a equipe de propósito: avisar todo mundo que
> está atrás desanima mais do que ajuda. Quem cria e quem gere decide o que
> fazer.
>
> As metas de **ocupação e horas ociosas da cadeira** (medidas pela conta do
> Planejamento Anual) não recebem "atrás do ritmo" nem "atingida antes do
> prazo": o banco não mede a cadeira durante a meta. Os outros avisos valem.

#### Resultados das metas

Em **Metas → Resultados**: as metas **encerradas** num período (padrão: os
últimos três meses), com filtro **De / Até** e por **unidade**.

- **No alto:** metas encerradas, atingidas, Super Meta, não atingidas e a
  **taxa de atingimento**. A taxa conta só as metas **com dados para apurar** —
  meta sem dados não conta como fracasso.
- **Por unidade:** cada meta em que a unidade teve registro, pelo **alvo
  dela**; unidade sem nenhum registro na meta não entra.
- **Por indicador** e **por objetivo estratégico**.
- **Quem mais atinge** (metas individuais): só para quem cria metas, e só com
  as metas que a pessoa pode editar. Os outros veem **"Você: atingiu X de Y"**.
- **A lista das metas**, com o resultado e o percentual de cada uma.
- **Planilha:** baixa o mesmo relatório em Excel (fica registrado na
  Auditoria).

> O relatório mostra **só percentuais**: os valores em R$ ficam na ficha de
> cada meta, para quem pode vê-los. Meta mensal: o percentual é a média dos
> meses, e ela só conta como atingida se atingiu em todos. O resultado é o
> **congelado** no fim da meta — não muda mais.

#### O que dá para medir (indicadores)

| Indicador | O que conta | Número de quem |
|---|---|---|
| Vendas fechadas (R$) e (quantidade) | Vendas de plano e vendas diretas fechadas (contrato + pagamento). Cancelada não conta | O consultor da negociação (venda direta: quem lançou) |
| Ticket médio das vendas | Soma das vendas ÷ quantidade | Idem |
| Agendamentos marcados | Pela data em que foram **marcados**. Cancelado não conta; falta conta | Quem marcou |
| Atendimentos concluídos | Atendimento terminado | O profissional do horário |
| Avaliações realizadas | Atendimento concluído do tipo Avaliação | O profissional do horário |
| Taxa de comparecimento / de faltas | Dos horários que já passaram **e tiveram desfecho**, quantos % vieram / faltaram | Quem marcou |
| Check-ins na recepção | Chegadas registradas | Quem registrou |
| Retornos e reavaliações marcados | Agendamentos de Retorno e Reavaliação marcados | Quem marcou |
| Procedimentos executados | Sessões de tratamento concluídas (recorte por especialidade) | O dentista que executou |
| Novos clientes | Cadastros, pela unidade onde nasceram (recorte por origem) | Quem cadastrou |
| Adesões ao Riso+ | Adesões **ativadas** (contrato + 1º pagamento); transferência não conta | Quem vendeu |
| Vendas por especialidade | Recorte em Vendas (R$ e quantidade): em R$, a **parte** da venda que é da especialidade (o desconto se reparte na mesma proporção); em quantidade, a venda com ao menos um procedimento dela | O consultor |
| Taxa de conversão | Das negociações abertas no período, quantas % já foram aceitas (a mesma conta do painel do Comercial) | O consultor |
| Receita recebida (caixa) | Recebimentos do período, sem os estornados | A unidade (só coletiva) |
| Receita faturada (DRE) | Receita bruta − deduções, pela conta da DRE. Sem gráfico dia a dia (a DRE é por período) | A unidade (só coletiva) |
| Taxa de inadimplência / Valor inadimplente | **Fotografia** — a mesma conta da tela do Financeiro | A unidade (só coletiva) |
| Recuperação de inadimplência | Recebido **depois do vencimento**, de parcelas que ficaram vencidas | A unidade (só coletiva) |
| Produção do dentista (R$) | O repasse dos procedimentos concluídos — o procedimento conta quando a última sessão dele termina (o mesmo da tela de Repasses) | O dentista |
| Opções de plano aprovadas | Aprovadas pelo Coordenador | O Planner que montou o plano |
| Novos clientes que avaliaram | Cadastrados no período que já fizeram a avaliação | Quem cadastrou |
| Cancelamentos do Riso+ | Adesões canceladas — meta de **no máximo**. Transferência não conta | A unidade (só coletiva) |
| Vidas no Riso+ | **Fotografia** — titulares e dependentes das adesões ativas | A unidade (só coletiva) |
| Indica +Risos — indicações recebidas / convertidas / novos Embaixadores | Registradas; convertidas pela data do fechamento (a régua do Indica); Embaixadores cadastrados | Quem registrou / converteu / cadastrou |
| Empresarial — empresas que aderiram | Empresas que entraram em **Fechado (ganho)** no funil, pela unidade principal da empresa | O consultor RisLife |
| Empresarial — vidas incluídas | Titulares e dependentes incluídos no convênio | A unidade (só coletiva) |
| Desconto médio concedido (%) | Desconto ÷ valor de tabela das vendas de plano fechadas, ponderado pelo valor. Meta típica: reduzir | O consultor |
| Vendas canceladas | Vendas de plano e diretas canceladas — meta de **no máximo** | A unidade (só coletiva) |
| Margem líquida / Margem de contribuição (%) | A mesma conta da DRE / do Ponto de equilíbrio. Várias unidades: ponderado (o lucro de todas ÷ a receita de todas) | A unidade (só coletiva) |
| Ponto de equilíbrio atingido (%) | Receita líquida ÷ ponto de equilíbrio (100% = empatou); visão contábil ou de caixa. A ficha mostra quanto falta **em R$ e em atendimentos** | A unidade (só coletiva) |
| Recebimento em dia (%) | Das parcelas que venceram no período, quantas foram pagas até o vencimento | A unidade (só coletiva) |
| Ocupação da cadeira (%) / Horas ociosas | A **mesma conta do Planejamento Anual**. Horas ociosas é meta de **no máximo** | A unidade (só coletiva) |
| Tratamentos concluídos | Clientes que entraram na Fase 6 (reavaliação) | A unidade (só coletiva) |
| Conversão da Jornada | Dos clientes avaliados no período, quantos % já fecharam venda | A unidade (só coletiva) |
| Clientes reativados | Atendidos no período depois de mais tempo sem atendimento que os "dias sem atendimento" da Administração | A unidade (só coletiva) |
| Certificações concluídas | Certificados emitidos pelo portão de certificação | A pessoa certificada |
| Relatos e sugestões enviados | Relatos e sugestões registrados — use para incentivar quem nunca relatou, não para competir | Quem relatou |

**O Painel do PPR+ conta igual** *(desde a 0.410.0)*: "entrou" no período é a
adesão **ativada** (contrato + 1º pagamento) — a criada e ainda não ativada
aparece só em "aguardando ativação" —, e a transferência de unidade não conta
como entrada nem como saída. O painel e a meta mostram o mesmo número.

**Ortodontia, PPR+ e a receita bruta** (versão 0.398.0, migração 0365). A
lista do passo S ganhou os grupos **Ortodontia** e **PPR+** (adesões,
cancelamentos e vidas do Riso+ mudaram para o grupo PPR+), e o grupo
Financeiro ganhou a receita bruta em linhas:

| Indicador | O que conta | Número de quem |
|---|---|---|
| Novos casos de ortodontia | Casos iniciados no período — a régua do Painel da Ortodontia (a data de início; sem início, a de abertura) | O **Coordenador Clínico** que fez a última indicação de ortodontia do cliente antes de o caso começar (caso antigo sem indicação: só coletiva) |
| Pacientes em tratamento ortodôntico | **Fotografia** — os casos em tratamento hoje | A unidade (só coletiva) |
| Tratamentos ortodônticos finalizados no prazo | Finalizados no período (contenções entregues ou alta) até a previsão de término — que já carrega as faltas — mais a tolerância da unidade | A unidade (só coletiva) |
| Receita de ortodontia | A **parte de Ortodontia** dos recebimentos de procedimentos (proporcional ao valor dos procedimentos de cada venda) **+** as mensalidades e contenções de ortodontia pagas | A unidade (só coletiva) |
| % da receita de ortodontia na receita bruta | Receita de ortodontia ÷ receita bruta | A unidade (só coletiva) |
| Inadimplência da ortodontia | Das cobranças de ortodontia que **venceram no período** (até ontem) — mensalidades, contenções e a parte de orto das parcelas —, quantos % do valor não foram pagos. Meta de reduzir | A unidade (só coletiva) |
| Receita com PPR+ | Mensalidades do PPR+ pagas, pela data do pagamento | A unidade (só coletiva) |
| % da receita de PPR+ na receita bruta | Mensalidades do PPR+ pagas ÷ receita bruta | A unidade (só coletiva) |
| Inadimplência das mensalidades do PPR+ | Das mensalidades que **venceram no período** (até ontem), quantos % do valor não foram pagos. Meta de reduzir | A unidade (só coletiva) |
| Receita bruta da unidade | Procedimentos (particular) **+** procedimentos (Empresarial) **+** ortodontia (procedimentos e mensalidades) **+** mensalidades do PPR+. Diferente da "Receita recebida", que não soma as mensalidades | A unidade (só coletiva) |
| Receita de procedimentos — particular | Recebimentos de procedimentos (fora a parte de orto) de quem **não** estava no Empresarial no dia do recebimento | A unidade (só coletiva) |
| Receita de procedimentos — Empresarial | O mesmo, de quem **estava** no Empresarial no dia do recebimento | A unidade (só coletiva) |
| Recebimentos de clientes do Empresarial | Tudo o que os clientes do Empresarial pagaram — procedimentos, ortodontia e PPR+. **Linha à parte: não soma** com as outras | A unidade (só coletiva) |

> **Empresarial é o vínculo de cada data.** O sistema guarda quando o cliente
> entrou e saiu de uma empresa do programa. Um recebimento conta como
> Empresarial se, **naquele dia**, o cliente estava no programa — quem sai
> continua Empresarial nos recebimentos de antes da saída.

> **A composição na ficha.** A ficha de uma meta de receita (bruta, das
> linhas, de ortodontia, de PPR+ e dos dois percentuais) mostra a
> **composição da receita bruta** do início da meta até hoje: as quatro linhas
> que somam (a ortodontia aberta em procedimentos e mensalidades) e a linha à
> parte do Empresarial. Só para quem vê o financeiro da meta.

> **Ortodontia nos procedimentos = a especialidade "Ortodontia".** A parte de
> procedimentos da receita e da inadimplência de orto é achada pela
> especialidade do cadastro de procedimentos. Em **Procedimentos →
> Especialidades** ela tem o selo **usada pelas Metas**, e renomear ou excluir
> mostra um aviso com o que para de achar. Os novos casos, os pacientes em
> tratamento e as mensalidades vêm do módulo de Ortodontia e não dependem do
> nome.

> **Ocupação e horas ociosas usam a conta do Planejamento Anual.** O número
> da meta é o mesmo da tela **Agenda → Planejamento anual** no mesmo período.
> Por isso o resultado final dessas duas é gravado na **primeira vez que a
> meta é aberta depois do fim do prazo** (até lá ela aparece "apurando"), e
> elas valem para o período inteiro, não mês a mês. Uma meta da rede inteira
> com muitas unidades demora um pouco mais para abrir.

> **Ponto de equilíbrio em R$ e em atendimentos.** Em percentual, o ponto de
> equilíbrio financeiro e o operacional são o mesmo número. A ficha da meta
> mostra as duas leituras: "faltam R$ 8.400 para empatar" e "faltam 23
> atendimentos", pela margem média por atendimento do período.

**Evidência:** EV-209 e EV-210 (etapa 1); EV-211 e EV-212 (etapa 2); EV-213 e EV-214 (etapa 3); EV-293 e EV-294 (ortodontia, PPR+ e receita bruta).

### 2.8. Ortodontia

**Desde a versão 0.361.0 (migração 0329).** O item **Ortodontia** do menu
acompanha todos os pacientes em tratamento ortodôntico da unidade. A ideia é
uma só: **cada paciente de ortodontia vira um caso**, com ortodontista, tipo de
aparelho, cronograma de manutenções, mensalidade e situação — e o sistema mostra
quem está no prazo, quem atrasou, quem faltou, quem precisa de agendamento e
quanto a ortodontia rende.

**O que é diferente de um tratamento comum.** A ortodontia **não é um
procedimento com preço fechado**: o paciente paga uma **mensalidade de
tratamento**, devida todo mês **com ou sem comparecimento à manutenção** (regra
da rede, escrita na proposta e no termo), **do início até a entrega das
contenções** (desde a versão 0.363.0). E o **ortodontista recebe por
manutenção realizada**: cada manutenção concluída gera uma linha no Repasse,
pela tabela de repasse do procedimento de manutenção configurado.

#### As telas

| Tela | Quem usa | O que faz |
|---|---|---|
| **Painel** (`/ortodontia`) | Gerente, Coordenador, Franqueado, Franqueadora, Admin | Os números: em tratamento, aguardando início, em acompanhamento; **no prazo × atrasados** (cada lista mostra as faltas e a **assiduidade** do paciente); sem agendamento; novos, finalizados (= contenções entregues), faltas e manutenções realizadas no período; **previsão de término** (3, 6 e 12 meses); receita recebida, prevista e inadimplência (para quem vê dinheiro); **de onde vêm os pacientes** (Indica +Risos, Riso+, Empresarial, indicação de cliente, direto); a evolução mês a mês; e, para a rede, a tabela **por unidade**. Todo número abre a lista por trás. |
| **Atenção** (`/ortodontia/atencao`) | **Recepção** (é a tela dela), e todos | Quem precisa de ação agora: **sem próximo agendamento**, **manutenção vencida** (prevista há mais de 7 dias sem agendar), **faltou na última**, **aguardando início**, **reavaliação vencida**, **pedido clínico em aberto**, **término atrasado** e, para quem vê dinheiro, **mensalidade atrasada**. Cada linha tem o WhatsApp, o botão **Agendar** (abre a agenda com o paciente) e o atalho para o caso. Em dia, o paciente não aparece. |
| **Casos** (`/ortodontia/casos`) | Todos do módulo | A lista com busca (paciente, código, ortodontista) e filtros por situação. O Dentista vê só os casos em que é o ortodontista. |
| **Abrir o caso da venda / Caso legado** (`/ortodontia/casos/novo`) | Gerente, Coordenador, Admin | Desde a 0.366.0 **não existe "Novo caso"**: o caso nasce sozinho no fechamento da venda. Esta tela fica para dois casos: **vendas fechadas antes da 0.366.0** ainda sem caso (o Painel lista, botão "Abrir caso": tipo, meses e intervalo vêm da proposta do Planner, o dinheiro do acordo da negociação) e o **caso legado** (paciente que já estava em tratamento antes do sistema — link "Caso legado" no Painel, motivo obrigatório, enquanto o Admin deixar a porta aberta). Marcando **"O aparelho já foi instalado"**, o caso nasce **em tratamento** e o cronograma é gerado na hora. |
| **A ficha do caso** (`/ortodontia/casos/[id]`) | Todos do módulo | Logo no alto, os **alertas da anamnese** do paciente (desde a 0.364.0, para o Dentista, o Coordenador e o Gerente). Situação e prazo (com a barra do tempo), os motivos de atenção, o **cronograma** manutenção a manutenção (prevista, agendamento ligado, situação, quem fez e a **evolução**: fio/arco, observações, próximo passo), as **mensalidades** com baixa (só para quem vê dinheiro), as **indicações** que o paciente trouxe, a origem dele e o **histórico**. Botões: **Prontuário**, **Planos de tratamento** e **Desenvolvimento clínico** (abrem a aba certa do prontuário — desde a 0.364.0), **Agendar**, **Termo** (imprimir/PDF), **Editar**; e as mudanças de situação (abaixo). |
| **Mensalidades** (`/ortodontia/mensalidades`) | **Gerente** e **Financeiro da Franqueadora** (dão baixa), Franqueadora, Admin; **Coordenador, Recepção e Franqueado só veem** | **Gerar mensalidades do mês** (uma por caso em tratamento, não duplica), **Dar baixa** (com a forma de pagamento), desfazer a baixa (desde a 0.485.0 pede confirmação), **Marcar atrasadas** e, para o Gerente/Coordenador, cancelar com motivo. A cobrança da **contenção** (quando cobrada) aparece aqui com a etiqueta "Contenção". Desde a 0.363.0 a Recepção abre a tela **sem botões**: vê a situação de cada paciente para ajudar o Gerente e o Financeiro. Desde a 0.483.0 o **Financeiro da Franqueadora** abre a tela e dá baixa também com uma unidade escolhida no seletor (antes era mandado para Atenção e a baixa era recusada). |
| **Configuração** (`/ortodontia/configuracao`) | Admin (rede) e Gerente (a própria unidade) | O padrão da rede e o ajuste por unidade: mensalidade padrão, meses previstos, intervalo das manutenções, reavaliação a cada N meses, tolerância do prazo, dia de vencimento, o **procedimento da manutenção** (de onde sai o valor do repasse), **a contenção no fim do tratamento** (cobrar ou não, valor, condição especial) e, desde a 0.366.0, **o acordo comercial**: desconto por pontualidade sugerido, **pontualidade máxima** e **mensalidade mínima** (fora disso o Gerente autoriza) e, só para o Admin, a **porta do caso legado**. O que estiver aqui sai no termo do paciente. |

#### A situação do caso

**Aguardando início** (caso aberto, aparelho ainda não instalado) → **Em
tratamento** (desde a 0.469.0 **o caso começa sozinho quando a instalação é
concluída** no atendimento, na data da instalação; o botão **Iniciar
tratamento** continua para o caso que começou sem passar pela agenda. Os dois
geram o cronograma a partir da data e emitem o lote de mensalidades) → **Entregar contenções** → **Em
acompanhamento** → **Dar alta** → **Alta**. A qualquer momento,
**Interromper** (com motivo obrigatório: desistência, transferência…). Em
tratamento pode ser **Suspenso** (desde a 0.367.0, com motivo; retoma ou
interrompe). Alta ou interrompido pode ser **reaberto** por quem gere. Só
existe **um caso aberto por paciente** (suspenso conta como aberto).

**A entrega das contenções finaliza o tratamento** (desde a 0.363.0, decisão
da rede). Na ficha do caso, o Gerente/Coordenador clica **Entregar
contenções**, confirma a data e, se a contenção for cobrada, o valor: o sistema
registra o tratamento como **finalizado naquela data**, cancela a mensalidade
dos meses seguintes e as manutenções previstas, gera a **cobrança da
contenção** (quando cobrada) e marca o **controle da contenção** para daqui a
um intervalo de reavaliação. O paciente passa a **Em acompanhamento**: continua
"em ortodontia" (aparece no cartão do prontuário, pode ter manutenção extra e
agendamento), mas **sem mensalidade**. **Dar alta** encerra o acompanhamento.
Se houver **controles já agendados**, a janela da alta os lista *(desde a
0.485.0)*: eles ficam na agenda, e quem dá a alta marca os que devem ser
cancelados, se o dentista não precisa mais ver o paciente. Nenhum vem marcado.
**Encerrar sem contenção** existe para o caso raro (mudança de cidade, por
exemplo) e também finaliza. O Painel conta como **finalizado** quem entregou
as contenções, na data da entrega.

**No prazo × atrasado:** o caso é "atrasado" quando passou da **data prevista de
término + a tolerância** configurada (30 dias por padrão) e ainda está em
tratamento. Finalizado (contenções entregues) compara a data da entrega com a
prevista.

**Cada falta prorroga o término previsto** (desde a 0.363.0): uma falta a uma
manutenção empurra a data prevista de término em **um intervalo de manutenção**
(30 dias por padrão), porque a etapa não realizada precisa ser refeita, e o
cronograma ganha a vaga correspondente no fim. A ficha do caso, a lista de casos
e o Painel mostram a **assiduidade** do paciente (manutenções realizadas ÷
realizadas + faltas) e quantos dias as faltas prorrogaram — assim, ao ver um
caso "atrasado" ou "em tratamento", você vê junto quantas vezes o paciente
faltou. A falta **fica registrada**: para reagendar, basta **Agendar** — o novo
horário liga-se à próxima prevista. **Desfazer falta** é só para a falta
marcada por engano (desfaz a prorrogação).

#### Como a agenda e o cronograma se falam

- Ao iniciar o caso, o sistema gera as **manutenções previstas**: uma a cada
  intervalo (30 dias por padrão), do início até o término previsto.
- A recepção agenda a manutenção em Agenda com o tipo **Manutenção
  ortodôntica** (desde a 0.476.0). O tipo só aparece para quem tem caso
  **em tratamento** ou **em acompanhamento** — o controle da contenção usa o
  mesmo tipo —, e os botões **Agendar** da ficha do caso e da tela Atenção já
  abrem com ele escolhido. O sistema **liga sozinho** o agendamento à
  manutenção prevista mais próxima (até 45 dias de diferença) — ou cria uma
  manutenção extra. Ela passa a **Agendada**.
- **Só esse tipo vira manutenção.** Sessão de tratamento e retorno não entram
  mais no cronograma do caso, mesmo com o ortodontista. Se alguém escolher
  sessão ou retorno com o ortodontista de quem tem caso aberto, a janela
  pergunta se não é manutenção e oferece **Trocar para Manutenção
  ortodôntica**. Os agendamentos que já estavam ligados a uma manutenção
  continuam ligados.
- **Outro dentista ou o Coordenador** pode fazer a manutenção (o termo já diz
  que outro ortodontista da equipe pode continuar): ela entra no cronograma do
  caso e o **repasse vai para quem fez**.
- **Outro tratamento junto com a ortodontia** (uma restauração, uma limpeza,
  um implante): são **dois atendimentos seguidos no mesmo dia**, cada um com o
  seu tipo e o seu repasse — a mesma consulta não é sessão do plano e
  manutenção ao mesmo tempo. A agenda ajuda: ao agendar a **sessão do plano**
  numa semana em que o paciente tem manutenção prevista, a janela avisa e, ao
  salvar, **já prepara a manutenção no mesmo dia, logo em seguida** (com o
  ortodontista do caso e o horário em que a sessão termina). O contrário
  também: ao agendar a manutenção de quem tem sessões do plano a agendar, ela
  prepara a sessão em seguida. Confira o profissional e o horário e salve, ou
  clique **Agora não**.
- **Sessão de um plano nunca é manutenção** (desde a 0.469.0). Se o
  agendamento leva uma sessão do plano de tratamento — a instalação do
  aparelho, uma restauração, uma limpeza, uma radiografia, inclusive de um
  plano complementar feito no meio da ortodontia —, ele é pago e contado pelo
  plano, e o cronograma da ortodontia não se mexe. Antes, quando o dentista
  era o mesmo ortodontista, essa sessão virava manutenção, puxava a prevista
  mais próxima e, na instalação, pagava **dois repasses**.
- **A instalação é a sessão do plano.** Concluí-la paga **um repasse só** (o
  do procedimento do plano) e **inicia o caso** sozinho; as manutenções
  contam a partir dela. Desde a 0.486.0 a instalação **só é agendada com a
  1ª mensalidade paga** (a agenda recusa: *"A 1ª mensalidade da ortodontia
  ainda não foi paga. Dê a baixa antes de agendar a instalação do
  aparelho."*). Se uma instalação antiga for concluída sem a 1ª paga, o caso
  espera e começa sozinho quando ela for paga, **com a data da instalação**.
- **Concluir o atendimento** marca a manutenção como **Realizada** e gera o
  **repasse** do ortodontista. **Não compareceu** marca **Faltou** (e prorroga
  o término previsto). "Faltou" só aparece **depois do horário** do
  atendimento *(desde a 0.485.0, na agenda inteira)*. Cancelar o agendamento
  devolve a manutenção a **Prevista** — mas uma falta já registrada fica como
  falta (só solta o agendamento). A manutenção que **nasceu do agendamento**
  (manutenção extra, controle da contenção) é **cancelada** junto *(desde a
  0.485.0; antes ficava uma "prevista" que ninguém tinha marcado)*.
- Quando o profissional do agendamento não é o ortodontista do caso, ou o
  agendamento veio antes do caso, use **Vincular** (ícone de elo) na linha da
  manutenção, na ficha do caso.
- O ortodontista (ou o Coordenador) registra a **evolução** no botão
  **Registrar** / **Evolução** da manutenção — e pode marcar como realizada por
  ali uma manutenção feita sem agendamento. Desfazer uma realizada é do
  Gerente/Coordenador e só antes do fechamento do repasse do mês.
- **A evolução vai também para o Desenvolvimento Clínico** (desde a 0.364.0):
  cada evolução registrada vira uma anotação no prontuário, assinada por quem
  registrou ("Ortodontia — manutenção N: fio/arco…, observações…, próximo
  passo…"). Corrigir no mesmo dia atualiza a anotação; se ela já estiver
  **trancada** (atendimento concluído ou dia encerrado), a correção entra como
  **adendo**, e se o atendimento já tem a anotação de quem atendeu, a evolução
  entra como adendo dela — uma anotação por atendimento, nada se apaga.
- **Manutenção extra** (bráquete solto, urgência): botão na ficha do caso.
- Se o caso ainda não tem **procedimento de manutenção** (nem na
  Configuração), a manutenção é concluída do mesmo jeito e o repasse nasce com
  **valor zero** — para alguém perceber e configurar (corrigido na 0.364.0:
  antes dava erro e travava a conclusão do atendimento).

#### Do clínico ao plano: quem indica, quem define, quem aprova (desde a 0.365.0)

A ortodontia entra pelo caminho normal do paciente — e cada papel faz a sua
parte:

1. **O Coordenador Clínico indica.** Na avaliação ou na reavaliação, no passo
   do exame clínico (logo abaixo do odontograma), marca **"Indicar tratamento
   ortodôntico"** e escreve o que observou. É uma **sugestão**, não uma
   decisão: dá para desfazer enquanto a rodada não tem o diagnóstico
   finalizado. A Recepção e o Dentista não marcam.
2. **O Dentista Planner define.** No cockpit dele aparece o cartão
   **"Ortodontia indicada"** (com a observação do Coordenador). Ao montar a
   opção do plano com um procedimento de Ortodontia, o bloco **"Proposta
   ortodôntica"** pede o **tipo de aparelho**, os **meses previstos**
   (referência), o **intervalo das manutenções** e a **contenção final**
   (placa removível, fixa colada, ambas ou a definir). Só o Planner (ou o
   titular) preenche, e só com o plano em rascunho/devolvido — enviado,
   tranca com o plano.
3. **O Coordenador aprova** a opção como sempre: a proposta vai junto. Não há
   passo novo.
4. **O Consultor Comercial vê** a proposta nas Condições do tratamento
   ortodôntico do orçamento impresso (tipo, meses, contenção prevista) e
   fecha o acordo — mensalidade, contenção cobrada ou não, descontos e forma
   entram na próxima etapa (ORTO8).
5. **O caso** aberto a partir da venda **já nasce** com o tipo, os meses e o
   intervalo da proposta; o ortodontista pode ficar em branco até a
   instalação.

**Quem inicia o tratamento.** O termo diz o nome do(a) ortodontista que
**inicia** (ou "a ser designado(a) pela clínica") e que, por necessidade da
clínica ou do paciente, **outro(a) ortodontista da equipe pode continuar**,
sem mudar as condições. Caso sem ortodontista escolhido: **quem conclui a
instalação** passa a ser o responsável — fica no histórico do caso (desde a
0.469.0; antes bastava agendar, e uma sessão de outro procedimento agendada
antes da instalação definia o ortodontista errado). **Agendar não define.**
Fora de plano (o caso legado), vale o **Início de tratamento** concluído por
um dentista ou Coordenador da unidade. Trocar o responsável em **Editar**
também fica registrado (de quem → para quem).

**O prazo é uma referência.** O termo passou a dizer que os meses previstos
são uma estimativa, e não um compromisso de conclusão em data certa: a
duração real depende da resposta de cada paciente, da colaboração e da
assiduidade.

#### Do Comercial ao caso: o acordo e o fechamento (desde a 0.366.0)

6. **O Consultor fecha o acordo.** Na negociação (Apresentação ou Comercial),
   quando a opção escolhida é de ortodontia, aparece o bloco **"Acordo
   ortodôntico"**: **mensalidade**, **quantas mensalidades** neste lote,
   **como são emitidas** (PIX recorrente, débito recorrente, cartão de
   crédito recorrente, cartão parcelado, boleto ou à vista do período), **dia
   de vencimento** (o das mensalidades seguintes), o **1º vencimento**
   *(desde a 0.486.0; não pode ficar no passado; em branco vale o próximo
   dia de vencimento; na 0.530.1 foi corrigido um defeito que recusava
   qualquer data escolhida com "1º vencimento: escolha uma data.")*, **desconto por pontualidade** (para quem paga até o
   vencimento) e se a **contenção é cobrada** (valor e condição). Os valores
   vêm da Configuração da Ortodontia e a proposta do Planner aparece ao lado
   como referência. O botão grava o acordo sobre a negociação salva.
7. **Os limites (Q4).** A Configuração da Ortodontia tem a **mensalidade
   mínima** e a **pontualidade máxima** (rede e unidade). Fora disso — ou
   contenção "cobrada" sem valor — a negociação cai em **aguardando
   autorização do Gerente**, pelo mesmo caminho de hoje: o Gerente autoriza
   ou nega, e só então o cliente pode aceitar.
8. **O caso nasce no fechamento.** Contrato assinado **e** pagamento
   confirmado (a regra de ouro) numa venda com ortodontia: o **caso
   ortodôntico nasce sozinho**, em **Aguardando início**, com tipo, meses e
   intervalo da proposta do Planner e mensalidade, lote, forma, pontualidade
   e contenção do acordo do Consultor — e sem ortodontista (quem instala
   assume). **As mensalidades nascem junto** *(desde a 0.486.0)*: a 1ª no 1º
   vencimento do acordo, as seguintes no dia de vencimento de cada mês, e
   nenhuma nasce vencida. O Gerente, o Coordenador e a Recepção recebem
   **"Ortodontia: caso fechado — agendar a instalação"** (categoria
   Ortodontia no sino), dizendo quando vence a 1ª mensalidade, além do pop-up
   de sempre da Recepção. O tratamento só começa com o **contrato assinado**,
   a **1ª mensalidade paga** e a **instalação**. Venda sem ortodontia não abre nada. Se o
   paciente já tinha caso aberto, a venda só é ligada a ele.
9. **Aguardando início, com ou sem horário.** O Painel ganhou o número
   **Aguardando início**: cada paciente mostra **"instalação dd/mm"** (há
   início ou sessão de tratamento marcados) ou **"sem horário"**. A tela
   Atenção diz o mesmo — e, enquanto a 1ª mensalidade não for paga, mostra
   **"Aguardando início (falta pagar a 1ª mensalidade)"**; a ficha do caso
   diz o que falta para começar *(desde a 0.486.0)* —, e o Início do Gerente, do Coordenador e da Recepção
   mostra o cartão **"Ortodontia: aguardando instalação sem horário"**.
10. **Quem já estava em tratamento antes do sistema (Q1).** Entra como **caso
    legado**: link "Caso legado" no Painel (Gerente/Coordenador), motivo
    obrigatório (fica no histórico), marcado como legado. O Admin **abre ou
    fecha essa porta por unidade** na Configuração da Ortodontia — feche
    quando os pacientes antigos estiverem cadastrados. Os casos abertos antes
    da 0.366.0 sem venda por trás já estão marcados como legado.

#### As mensalidades por lote: avisos, renovação, pontualidade, reajuste e suspensão (desde a 0.367.0)

11. **O lote.** O acordo diz quantas mensalidades são emitidas por vez (12,
    por exemplo). Ao **iniciar o tratamento**, as N mensalidades nascem de
    uma vez, uma por mês, cada uma na sua competência da DRE. A ficha do
    caso mostra o lote que vale: quantas, de que mês a que mês e quando vence
    a última. Caso antigo sem lote: o botão **"Gerar mensalidades do mês"**
    continua funcionando só para ele, ou a ficha emite um lote de uma vez.
    Caso legado: o lote começa no mês atual, não no início de antes do
    sistema.
12. **Os avisos (60, 30, 15 dias).** Uma rotina diária confere os lotes. A
    **60 dias** do vencimento da última mensalidade, e de novo a **30** e a
    **15**, e quando ela **vence** sem decisão, o **Gerente** e o
    **Financeiro da Franqueadora** recebem o aviso "Ortodontia: lote de
    mensalidades termina em…" (um por marco, sem repetir; categoria
    Ortodontia no sino). A tela Atenção mostra **"lote terminando"** e, depois
    do fim, **"sem mensalidades assumidas"**.
13. **Decidir.** Na ficha do caso: **"Emitir novas mensalidades"** abre o
    lote seguinte (quantas, valor, forma, pontualidade) — o valor vem
    **sugerido com o reajuste anual** (percentual da Configuração) quando o
    tratamento já passou de 12 meses, e pode ser alterado; **"Não será
    necessário"** registra que o tratamento está finalizando neste lote.
    A janela diz **em que mês o lote novo começa** *(desde a 0.483.0)*: o mês
    seguinte ao último já coberto (o fim do lote em andamento ou a última
    mensalidade que não foi cancelada), nunca antes do mês atual.
14. **A pontualidade na baixa.** Dar baixa pede a **data do pagamento**.
    Pago até o vencimento, o **desconto de pontualidade** do acordo entra
    sozinho (a tela mostra o líquido antes de confirmar); depois do
    vencimento, vale o valor cheio. A DRE e o fluxo de caixa valem o
    líquido; desfeita a baixa, o cheio volta.
    **Mensalidade de um mês já fechado** *(desde a 0.414.0)*: a baixa com
    desconto passa (antes dava erro). A receita do mês fechado fica cheia,
    como estava quando fechou, e o desconto entra em **Descontos concedidos**
    (1.9.02) no mês do pagamento — o caixa mostra o valor que entrou de
    verdade. Se o mês do pagamento também já estiver fechado, o desconto entra
    no dia em que a baixa foi lançada.
    **Quem deu a baixa** *(desde a 0.415.0)*: na lista de Mensalidades e na
    ficha do caso, a mensalidade paga mostra *"Baixa por Fulano em 10/11/2026
    às 14:32"*. Mensalidade paga antes de o sistema guardar o nome aparece
    como *"autor não registrado"*.
15. **Suspender (Q5: nunca automático).** Lote terminou e o paciente não
    assumiu as próximas mensalidades, ou outro motivo da unidade: o Gerente
    ou o Coordenador clica **Suspender** e escreve o motivo. As manutenções
    previstas param, as mensalidades dos meses seguintes saem e o caso fica
    **Suspenso** (continua "em ortodontia", parado). **Retomar** volta a
    tratamento e completa o cronograma — aí a ficha pede um lote novo, que
    começa **no mês da retomada**, e esse mês é cobrado *(desde a 0.483.0;
    antes o lote novo começava depois do lote que a suspensão cancelou, e o
    paciente ficava meses sem mensalidade)*.
    **Interromper** continua possível. Em Atenção o caso aparece como
    "Tratamento suspenso".
16. **No termo.** Quantas mensalidades por lote e por qual forma; que novas
    serão emitidas se o tratamento continuar; o desconto de pontualidade; o
    reajuste anual; e que, sem assumir as novas mensalidades, o tratamento é
    suspenso e pode ser cancelado.

#### Os avisos no sino (desde a 0.368.0)

A mesma rotina diária (11h) confere cada caso em tratamento ou em
acompanhamento e avisa **uma vez por fato**, com o link da ficha do caso
(categoria **Ortodontia** no sino):

| Aviso | Quando | Para quem |
|---|---|---|
| **Manutenção vencida sem agendamento** | Manutenção prevista há mais de 7 dias, sem agendamento e nada marcado para a frente — **uma por vez** (a mais antiga; agendada ou cancelada ela, a seguinte avisa) | Recepção e Gerente |
| **Faltou à última manutenção — reagendar** | A última manutenção passada foi falta e não há nada marcado depois | Recepção e Gerente |
| **Reavaliação vencida** (ou controle da contenção) | A data da próxima reavaliação passou | Coordenador e o ortodontista do caso |
| **Mensalidade atrasada** | Venceu e não foi paga — a rotina marca como atrasada sozinha | Gerente e Financeiro da Franqueadora |
| **Lote de mensalidades terminando / terminou** | 60, 30 e 15 dias do fim e depois de vencido (0.367.0) | Gerente e Financeiro da Franqueadora |

Nada se repete: o mesmo fato (a mesma manutenção, a mesma cobrança, a mesma
data de reavaliação) avisa uma vez só. A tela Atenção continua mostrando
tudo isso em lista.

#### O que o ortodontista vê — e o que não vê

Desde a 0.364.0, **o Dentista não vê nenhum valor da ortodontia**: nem a
mensalidade, nem as cobranças, nem o que o paciente pagou — na ficha do caso,
na lista de casos, no cartão do prontuário e no termo. Não é só a tela que
esconde: o banco deixou de entregar esses números a ele (as condições
financeiras do caso vivem numa tabela própria, lida só por quem vê dinheiro).
Quem **vê** a situação financeira: o Gerente, o **Coordenador** (desde a
0.364.0), a Recepção, o Franqueado, o Financeiro da Franqueadora e a
Franqueadora/Rede. Quem **dá baixa**: o Gerente e o Financeiro (O2).

Para o ortodontista entender o que os outros profissionais propõem e fazem, a
ficha do caso tem os botões **Planos de tratamento** e **Desenvolvimento
clínico** (abrem a aba certa do prontuário) e mostra, no alto, os **alertas da
anamnese** (alergia, gestante, medicamentos, sangramento…), os mesmos do
prontuário.

#### A mensalidade e a DRE

- A mensalidade é **devida independentemente do comparecimento**, **do início
  até a entrega das contenções**. Essas regras — e se a contenção é cobrada ou
  incluída, e que cada falta prorroga o término — estão escritas nas
  **Condições do tratamento ortodôntico** que saem no **orçamento impresso**
  (quando o plano tem procedimento de Ortodontia) e no **Termo do tratamento
  ortodôntico** da ficha do caso.
- **Gerar mensalidades do mês** cria uma cobrança por caso **em tratamento**
  (em acompanhamento e aguardando início não cobram) com vencimento no dia
  configurado. Entregar as contenções, dar alta ou interromper cancela as
  mensalidades dos meses **seguintes**.
- **A contenção** (desde a 0.363.0): se a Configuração (ou o caso) diz que ela
  é cobrada, **Entregar contenções** gera uma cobrança própria, com o valor
  combinado, vencendo na entrega — ela aparece em Mensalidades com a etiqueta
  "Contenção" e recebe baixa como qualquer outra.
- Cada cobrança (mensalidade ou contenção) entra na **DRE da unidade** na linha
  **"Ortodontia — mensalidades e contenções" (1.1.04)**, no mês de
  competência, assim que é gerada; a **baixa** leva o valor para o **fluxo de
  caixa** do dia; desfazer a baixa volta; cancelar tira da DRE. Desde a
  0.404.0 a baixa também gera as **taxas da rede** (royalty, fundo etc.)
  sobre o valor pago — seção 2.3.
- **Quem dá baixa** (desde a 0.363.0): o **Gerente da unidade** e o
  **Financeiro da Franqueadora** (e o Admin). A Recepção e, desde a 0.364.0,
  o **Coordenador** **veem** a situação de cada paciente — na ficha do caso,
  em Atenção ("mensalidade atrasada") e na tela Mensalidades, sem botões —
  para ajudar quem cobra. O **Dentista não vê valor nenhum**.
- A **instalação do aparelho** continua sendo cobrada pelo plano/venda normal
  (linha "Procedimentos — plano de tratamento"); no caso ela é só informativa.

#### Ortodontia, Metas, Indica +Risos, Riso+ e Empresarial

O Painel mostra **de onde vêm** os pacientes de ortodontia: se chegaram por uma
indicação do **Indica +Risos**, se são beneficiários do **Riso+ (PPR+)**, se são
colaboradores do **Empresarial**, se vieram por **indicação de cliente** (o
"indicado por" da ficha) ou **direto**. Na ficha do caso, o bloco **Indicações**
lista quem o paciente trouxe. As **Metas** continuam medindo os procedimentos
de Ortodontia (modelo "Ortodontia no trimestre"); indicadores pelo caso vêm na
próxima etapa do módulo.

#### No prontuário

A ficha do paciente ganhou o cartão **Ortodontia** (situação, ortodontista,
próxima manutenção e, só para quem vê dinheiro, a mensalidade e as
mensalidades em atraso) com o botão **Abrir o caso ortodôntico**. Sem caso, o
cartão não aparece. Na aba **Desenvolvimento Clínico** aparecem as evoluções
da ortodontia (desde a 0.364.0).

**Evidência:** EV-235 a EV-242; contenção, baixa e faltas (0.363.0): EV-243 a
EV-245; a tela do ortodontista (0.364.0): EV-246 a EV-248; do clínico ao plano
(0.365.0): EV-249 a EV-251; do Comercial ao caso (0.366.0): EV-252 a EV-254;
mensalidades por lote (0.367.0): EV-255 a EV-257; os avisos da rotina
(0.368.0): EV-258; sessão de plano não é manutenção e a instalação inicia o
caso (0.469.0): EV-368; o tipo Manutenção ortodôntica e os atendimentos
seguidos (0.476.0): EV-375.

### 2.9. O prontuário: o que você vê primeiro *(desde a 0.369.0)*

A ficha do paciente foi reorganizada para dizer, em dois segundos, **quem é**,
**o que precisa de atenção** e **de que programas participa** — e só então as
abas. De cima para baixo:

1. **O cabeçalho.** Nome, código, situação, os botões de ação (indicar,
   oferecer o PPR+ a quem ainda não participa, venda direta, novo
   agendamento, apresentação) e as pílulas: fase e pilar da jornada, o
   odontograma em miniatura, unidade, nascimento e idade.
2. **Precisa de atenção.** Um painel só, com **uma linha por aviso** e o
   botão da ação ao lado: as **tarefas do fim do tratamento** (desde a
   0.467.0: a pergunta "necessita de reavaliação?", com os botões na própria
   linha; o contato do Coordenador com o cliente; a reavaliação a agendar; a
   avaliação a agendar depois de uma urgência — ver o Fluxo 2c), os **alertas da anamnese**
   (o que foi marcado, ex.: "Diabetes" — o botão **Ver anamnese** abre a aba
   Clínico **já na anamnese**, desde a 0.491.0, relato OC-00184), a **anamnese a preencher ou
   atualizar**, o **controle de qualidade pendente**, as **cobranças em
   atraso**, o **cadastro incompleto** (com o botão **Completar**, que já
   abre o cadastro em edição) e, desde a 0.506.0, o **PPR+ sugerido pelo
   Coordenador** na avaliação, enquanto o cliente não participa (só para quem
   pode ver a avaliação). Sem nada a avisar, o painel não aparece.
3. **Programas e tratamentos.** O **PPR+ (Riso+)**, a **Ortodontia** e o
   **Empresarial**, lado a lado, em cartões pequenos: a situação dita **uma
   vez** (o selo colorido), uma linha de contexto, a família ou a próxima
   manutenção, e os botões (**Cartão**, **Ver adesão**, **Abrir o caso**).
   Só aparece o que o paciente tem.
4. **As abas, em quatro grupos.** *Pessoa* (Cadastro, Jornada, Histórico),
   *Clínico* (Clínico, Odontograma, Desenvolvimento Clínico, Linha do tempo),
   *Tratamento* (Plano, Sessões & Procedimentos, Pedidos, Documentos) e
   *Dinheiro* (Financeiro, Indica +Risos). Os nomes das abas são os de sempre.

   **A aba Clínico é um resumo, só para consulta** *(desde a 0.507.0)*. Ela
   mostra o consentimento, as rodadas (com o filtro por rodada), as fotos e
   exames, as considerações e o que o Coordenador indicou (ortodontia) e
   sugeriu (PPR+). Não se registra mais nada da avaliação por ali: o
   Coordenador usa o botão **Abrir avaliação**, que leva ao Cockpit de
   Avaliação. A anamnese e as informações complementares ao Planner continuam
   na aba, como antes.

> **A ficha abre na aba do seu trabalho.** O **Dentista** cai no
> **Desenvolvimento Clínico**, o **Coordenador** no **Clínico**, o **Planner**
> no **Plano**; Recepção, Gerente, Comercial e Admin, no **Cadastro**. O
> "Abrir" de um aviso continua mandando: ele leva à aba do assunto.

> **Desenvolvimento Clínico, para quem atende.** A aba começa pelo que importa
> no atendimento: os procedimentos de hoje e o campo da evolução. O
> **odontograma do atendimento** e o **resumo do plano aprovado** ficam
> recolhidos logo abaixo — um clique abre (o odontograma já vem aberto quando
> é você quem está atendendo e pode sugerir um achado).

> **Modo escuro.** Os selos de situação (amarelo "aguardando", verde "ativo",
> vermelho "suspenso", azul "contenção") passaram a ter a versão escura. Antes
> o fundo claro do selo sumia no tema escuro.

**Evidência:** EV-259.

## A barra de cima

**O que você usa de dentro de qualquer tela mora no alto**, e não no menu
lateral. O menu da esquerda é só o caminho entre os módulos.

**Na ponta esquerda: a seta ← (Voltar).** Volta para a **tela anterior** em
que você estava, do jeito que ela estava — a mesma aba, os mesmos filtros.
Exemplo: na Auditoria, aba **Ações**, você abre a ficha de um cliente; a seta
traz você de volta à aba Ações, sem passar pelo Início (desde a versão
0.317.0).

- Ela faz o mesmo que a seta do navegador (ou **Alt + ←**): use a que preferir.
- Ela volta à tela **anterior**, não à "tela de cima": quem veio da Auditoria
  para a ficha volta para a Auditoria, não para a lista de clientes.
- **Apagada** quer dizer que não há tela anterior do sistema nesta aba — por
  exemplo, logo depois de entrar, ou numa aba que você acabou de abrir.
- **O que estava digitado e não foi salvo se perde ao voltar**, como ao clicar
  em qualquer item do menu. Salve antes.

**Logo depois: "Procurar paciente".** O caminho mais curto para uma ficha:
clique (ou **Ctrl + K**), digite, escolha com as setas e abra com **Enter**.
Procura por **nome**, pelo **código** (ex.: `CAM-00001`) e pelo **CPF** —
inclusive digitando só os números, sem pontos nem traço.

> **Dois pacientes com o mesmo nome?** A lista mostra o código e a unidade de
> cada um, para você escolher sem precisar abrir as duas fichas.

**À direita, a data e a hora** — sempre no **horário de Brasília**, que é o que
o sistema usa para decidir se um horário já passou, quando uma parcela vence e a
que mês um lançamento pertence. Se o relógio do seu computador mostrar outra
coisa, quem manda é este.

**E os desenhos:**

| | O que é |
|---|---|
| Lua / Sol | **Claro ou escuro** — troca a aparência do sistema. A escolha fica no seu computador |
| Antena, com número verde | **Quem está online** — **só o Admin Master vê este desenho.** O número é quantas pessoas estão online agora; um clique abre a lista (veja a [seção 13c](#13c-para-o-admin-master-a-auditoria)) |
| Balão de conversa | **Chat** da equipe, com o número de mensagens não lidas |
| Sino | **Notificações**, com o número de avisos não lidos |
| Triângulo | **Alertas do sistema** — o que o financeiro e o estoque estão avisando |
| Boia | **Relatar um problema** — abre um painel ao lado da tela em que você está. Dali também se chega aos relatos e respostas. **Tem número** (veja abaixo) |
| Ponto de interrogação **?** | **Ajuda desta tela** — abre ao lado o passo a passo da tela em que você está: para que serve, quem faz, os passos com o nome dos botões e o que costuma confundir, com o link para a parte do manual que explica. Desde a versão 0.318.0; já escrito para **Compras**, **Agenda**, **Atendimento**, **Jornada** e a **ficha do cliente** (desde a 0.321.0), e vai sendo escrito tela a tela — onde ainda não há, ele diz isso e oferece o manual |
| Livro | **Manual** — este texto, sempre na versão que está no ar |

> **O número da boia não quer dizer a mesma coisa para todo mundo.** Para o
> **Admin Master** ele é a fila dele: os relatos abertos e em análise, de todas
> as unidades. Ele some quando ele responde.
>
> Para **todo o resto**, ele conta as **respostas que você ainda não leu** nos
> relatos que **você** abriu. Cada uma deixa de contar quando você abre
> **aquele relato** — não basta entrar na lista.
> Contar a fila inteira para quem não responde seria pendurar no seu ícone um
> número sobre o qual você não pode fazer nada.

> **O "Abrir" do aviso leva direto ao assunto.** Na tela de Notificações, o
> **Abrir** de um aviso sobre um cliente abre o prontuário **na aba do
> assunto** — "Pedido respondido" cai em **Pedidos**, "Plano aprovado" em
> **Plano**, "Sessão atrasada" em **Sessões & Procedimentos**, renegociação em
> **Financeiro**, compartilhamento e transferência em **Histórico**, mudança de
> fase em **Jornada**. Se a sua função não tem aquela aba, o prontuário abre
> na primeira. Abrir um aviso não lido também o marca como lido (o botão mostra
> "Abrindo…" enquanto isso). As decisões pendentes ("necessita reavaliação?")
> não têm aba: elas ficam no painel **Precisa de atenção**, no topo do
> prontuário, acima das abas (seção 2.9).

> **Aviso longo abre inteiro** (desde a 0.508.0). Quando o texto de um aviso
> não cabe em duas linhas (como a mensagem que o Centro de Planejamento deixa
> ao devolver um caso), aparece **Ver mensagem completa** logo abaixo: o
> texto abre inteiro, com os parágrafos e os itens como foram escritos.
> **Mostrar menos** fecha de novo.

> **Avisos da assistente virtual** (desde a versão 0.408.0). Os avisos que
> começam com **"Rita:"** são da assistente de atendimento pelo WhatsApp que
> está sendo preparada, e ficam na categoria **Assistente virtual** das
> Notificações. Hoje a Rita está desligada em toda a rede, então eles ainda não
> aparecem. Quando ela for ligada numa unidade:
>
> - **"Rita: pausada em …"** — a assistente parou sozinha porque sumiu um dado
>   de que ela precisa (o link do mapa, o horário, a avaliação, ou ninguém
>   ativo para receber as transferências). O aviso diz o que falta. Recebem o
>   **Gerente da unidade** e o **Admin Master**.
> - **"Rita: desligada em …"** — alguém desligou pela tela, com o motivo.
>   Recebem o Gerente e o Admin Master (menos quem desligou).
> - **"Rita: ligada em …"** — o Admin Master ligou a assistente na unidade;
>   recebe o Gerente.
>
> O **Abrir** desses avisos leva à tela da assistente, **Assistente virtual**
> (seção 13f), na unidade do aviso.

> **Por que o triângulo não tem número.** O que é urgente já chega pelo sino: os
> alertas do financeiro disparam notificação. O triângulo é para consultar a
> lista completa quando você quiser. (Contar tudo o que ele mostra sairia caro e
> daria um número diferente do que a tela apresenta — número que não bate com a
> tela é pior que número nenhum.)

**No celular**, para a barra caber na tela, o relógio não aparece e **tema,
alertas, novidades e manual** ficam no botão **⋯** (no canto direito). A seta,
a busca, o **?**, o chat, os avisos e a boia continuam à vista.

**As novidades do sistema ficam na tela de Início** — a primeira que você vê ao
entrar. Ver [seção 15](#15-novidades-problemas-e-alertas).


**Se algo não aparecer para você**, não é defeito: é permissão. Ver
[seção 13](#13-perguntas-frequentes).

---

## 3. Visão geral do riSZon

### 3.1. O que o sistema faz

O riSZon organiza o caminho do paciente em **7 fases**. Cada paciente está
sempre em **uma fase** e com um **sub-status** dentro dela, e o tempo em cada
fase fica registrado.

| # | Fase | O que acontece | Quem costuma agir |
|---|---|---|---|
| 1 | **Aquisição** | Entrada do cadastro | Recepção, SDR |
| 2 | **Conversão Clínica** | Avaliação, fotos, exames, anamnese | Coordenador Clínico |
| 3 | **Centro de Planejamento** | Diagnóstico, plano, orçamento, aprovação | Dentista Planner + Coordenador |
| 4 | **Conversão Comercial** | Apresentação, negociação, fechamento | Consultor Comercial |
| 5 | **Início de Tratamento** | Agendamento do início | Recepção |
| 6 | **Reavaliação** | Controle de qualidade | Coordenador |
| 7 | **Acompanhamento** | Prevenção, retorno, resgate | Recepção, SDR |

**Evidência:** `CLAUDE.md` seção 3; a fase fica em `clients.journey_phase` e o
histórico em `journey_phase_history`; a movimentação é validada pela função
`move_client_phase` no banco.

**Regra que atravessa tudo:** *só é venda com documento assinado **e** pagamento
confirmado*. Essa regra não está apenas na tela — está imposta pelo banco de
dados, que recusa registrar recebimento de uma venda não fechada com o erro
`SALE_NOT_CLOSED` (evidência: `CLAUDE.md` §8b; migração 0203).

### 3.2. Os módulos

Além da jornada, o sistema tem módulos que aparecem no menu conforme a função:

| Módulo | Rota | O que resolve |
|---|---|---|
| Agenda | `/agenda` | Marcar e acompanhar horários, por dia/semana/mês (a semana começa no domingo, desde a 0.416.0) |
| Atendimento | `/atendimento` | Chegada, chamada e conclusão do atendimento do dia |
| Prontuários | `/prontuarios` | A ficha completa do paciente |
| Centro de Planejamento | `/planejamento` | Fila de casos a planejar, com prazo |
| Procedimentos | `/procedimentos` | Catálogo: preço, protocolo de sessões, comissionamento. Cadastro e preço só do Admin Master; o Planner consulta, edita as sessões e sugere procedimento novo. **Grupos** (o Admin e o Planner montam) lançam vários procedimentos de uma vez no plano |
| Planos de Tratamento | `/planos` | Visão gerencial dos planos |
| Metas | `/metas` | Metas SMART da rede e da unidade, com a barra do realizado (ver [seção 2.7](#27-metas-smart)) |
| Comercial | `/comercial` | Funil de negociação e fechamento |
| Financeiro | `/financeiro` | Abre no **Painel** (ver [seção 2.3](#23-a-porta-do-financeiro)); dentro dele, DRE, fluxo de caixa, contas, taxas, repasses |
| Estoque | `/estoque` | Itens, kits, saldo, inventário |
| Compras | `/compras` | Requisição, cotação, pedido, recebimento |
| PPR+ | `/ppr` | Programa de prevenção |
| Ortodontia | `/ortodontia` | Os pacientes em tratamento ortodôntico: casos, cronograma de manutenções, mensalidade e a lista de quem precisa de atenção (ver [seção 2.8](#28-ortodontia)) |
| Empresarial | `/empresarial` | Convênio com empresas parceiras. **Funil**: o quadro comercial de 8 fases, da captação à implantação — clicar no nome da empresa abre o levantamento, a simulação da proposta, a apresentação em PDF, o registro do envio e, no fechamento, a conferência do consultor e os passos da implantação. **Painel**: conversão fase a fase, tempo em cada fase, quem está parado e o desempenho por consultor e por canal. **Agenda**: as reuniões do programa. **Cobranças**: as de todas as empresas. **Boas-vindas**: a fila de ligação da recepção/SDR em cada empresa. ⚠️ **Este módulo tem MANUAL PRÓPRIO**, no botão **Manual** dentro dele (ou `/empresarial/manual`): titular, faixa, carência, proposta, termo de inclusão e cobrança estão explicados lá, não aqui |
| Risartanos | `/risartanos` | A equipe: cadastro, unidades e **acesso ao sistema** na mesma ficha (ver [seção 2.5](#25-risartanos-a-equipe-e-o-acesso-na-mesma-ficha)) |
| Relatórios | `/relatorios` | Indicadores de agenda, rede e produtividade |
| Manual | `/manual` | Este manual, sempre na versão do sistema no ar |
| Alertas | `/alertas` | O que o sistema está avisando, e o relógio |
| Problemas | `/problemas` | Relatar e acompanhar problemas, dúvidas e sugestões |
| Administração | `/admin/*` | Clínicas, permissões, prazos, regras, modelos (o **acesso** de cada pessoa saiu daqui: mora na ficha do Risartano) |

### 3.3. O que **não** faz parte do escopo

Confirmado no código como **previsto mas não conectado**:

- **Assinatura digital (ZapSign)** — variáveis `ZAPSIGN_API_TOKEN` e
  `ZAPSIGN_BASE_URL` existem, sem integração ativa.
- **Pagamento online (ASAAS)** — variáveis `ASAAS_API_KEY` e `ASAAS_BASE_URL`
  existem, sem integração ativa.
- **WhatsApp automático** — o envio é manual, com mensagem pronta para copiar
  (`src/lib/whatsapp.ts`).
- **Funcionamento sem internet** — o sistema é online.
- **Portal do paciente** — não existe.

### Evidências analisadas

| Arquivo | Elemento | Conclusão |
|---|---|---|
| `CLAUDE.md` | §3 Jornada | As 7 fases e quem move cada uma [EV-001] |
| `src/app/(app)/**/page.tsx` | 87 rotas | Lista completa de telas [EV-002] |
| `src/components/app-sidebar.tsx` | 29 itens | Menu e condições [EV-003], [EV-267] |
| `.env.example`, código | `ZAPSIGN_*`, `ASAAS_*` | Variáveis existem, integração não [EV-011] |

---

## 4. Perfis, papéis e funções

O sistema tem **15 papéis** guardados por clínica (`user_clinic_roles`), mais
o **Admin Master**, que não é um papel e sim uma marca no perfil da pessoa
(`profiles.is_admin_master`). Evidência: `src/lib/roles.ts`.

**Uma pessoa pode ter funções diferentes em unidades diferentes.** O que ela vê
depende da **unidade ativa** no momento.

### 4.1. Regra estrutural: função pertence a um ambiente

Cada papel só pode ser atribuído a uma clínica do tipo certo — e isso é
**imposto pelo banco**, não só escondido na tela (evidência: `src/lib/roles.ts`,
`FRANCHISOR_ROLES` / `UNIT_ROLES`, e a função `isRoleAllowedForClinicType`).

| Ambiente | Papéis |
|---|---|
| **Franqueadora** | SDR, Dentista Planner, Consultor Comercial, Assistente Comercial, Franqueadora/Rede, Consultor RisLife, Financeiro da Franqueadora, Comprador da Franqueadora |
| **Unidade** | Recepcionista, Coordenador Clínico, Dentista, Gerente de Unidade, TSB, ASB, Franqueado |

Se alguém tentar dar a função "Recepcionista" a uma pessoa na Franqueadora, o
sistema recusa com o erro `ROLE_NOT_ALLOWED_FOR_CLINIC_TYPE`.

### 4.2. As duas camadas de proteção — e por que isso importa para você

Este é o conceito mais importante deste manual, e o que mais gera confusão:

> **O menu esconde. O banco de dados barra.**

O menu da esquerda mostra ou esconde itens conforme a sua função — isso é
conforto, para você não se perder. **A proteção de verdade está no banco**, com
uma regra por linha (chamada RLS) que decide o que cada pessoa consegue ler e
escrever, mesmo que tente por fora da tela.

**Consequência prática, confirmada na análise:** os itens **Início, Jornada,
Agenda, Atendimento e Prontuários** aparecem no menu para todas as funções — não
há filtro por papel neles. O que muda é **o que você encontra lá dentro**. Um
TSB abre `/prontuarios` e vê a tela, mas os dados seguem as regras do banco.

> **Correção (01/09/2026).** A primeira versão deste manual dizia que *Centro de
> Planejamento* e *Procedimentos* também apareciam para todos. **Estava errado:**
> eles sempre foram só do Dentista Planner e do Admin Master. O erro veio de
> leitura incompleta do menu, e foi encontrado ao construir a tela da matriz de
> permissões. A matriz em CSV também foi corrigida.

Evidência: `src/components/app-sidebar.tsx` (`NAV_ITEMS` sem condição por papel;
`PLANNER_ITEMS` sob a condição do Planner); `docs/ARQUITETURA-TECNICA.md`
§"Autenticação e RBAC".

> **A partir da migração 0246, isto é editável.** Quem vê cada item passou a vir
> da **Matriz de permissões** (`/admin/permissoes`), e o Admin Master muda pela
> tela — sem precisar de alteração no código. Ver
> [seção 5](#5-matriz-de-permissões).

**Única exceção encontrada no menu:** quem tem **apenas** o papel *Dentista* na
unidade ativa **não vê "Jornada"**, e ganha dois itens próprios, *Meu Dia* e
*Minha Agenda* (evidência: `app-sidebar.tsx`, variável `dentistOnly`).

### 4.3. Ficha de cada papel

> **Legenda de confiança:** ✅ confirmado no código · ⚠️ parcialmente confirmado
> (a regra existe, mas o comportamento de tela precisa de validação) ·
> ❔ não identificado.

#### Admin Master

- **O que é:** marca global no perfil, não um papel de clínica.
- **Usa quem:** o responsável pelo sistema (hoje, o proprietário).
- **Vê:** todos os itens do menu, incluindo o bloco **Administração** — que é
  exclusivo dele (✅ `app-sidebar.tsx`: `{isAdminMaster && (…)}`).
- **Pode:** criar clínicas, criar usuários, redefinir senha, configurar prazos,
  regras comerciais, agenda, fichas de anamnese, modelos de documento e ver a
  auditoria. É o **único** que cadastra, altera e precifica procedimentos, e é
  quem decide as **sugestões de procedimento novo** dos Planners (em
  **Procedimentos → Sugestões de novos procedimentos**: aprovar e cadastrar,
  pedir mais informações ou recusar). Também é quem configura a **base do
  odontograma** em **Administração → Odontograma** (veja abaixo).
- **Atos clínicos do odontograma — só o titular** (decisão do dono, D6): o
  Admin Master que **não** é o Admin Principal **vê** o diagnóstico e o
  plano (com preços), mas **não** sugere, não define, **não monta nem envia
  plano** (desde a 0.337.0 também o plano; o banco recusa) e, desde a
  0.339.0, **não escreve evolução clínica nem conclui atendimento** (lê
  tudo). O titular faz tudo, como o Planner.
- **Riscos:** é o único que pode apagar configuração da rede inteira. Um engano
  aqui atinge todas as unidades.
- **Depende de:** ninguém.

**Regras Comerciais — validade do orçamento** (desde a 0.338.0; desde a
0.427.0 as Regras Comerciais ficam na **Central de Configuração › Comercial**,
e o menu Administração → Regras Comerciais leva até lá). O campo **Validade do
orçamento impresso (dias)** diz até quando vale
o orçamento que o cliente assina, contado do dia da impressão. Fica no
**Padrão da rede** e, se preciso, no ajuste de cada unidade (a unidade vence a
rede). **Em branco, vale 15 dias** (decisão do dono, G2). Aceita de 1 a 365.

**Administração → Odontograma** (versão 0.332.0, só o Admin Master). É a
base do odontograma que está chegando ao riSZon, em quatro abas:

- **Situações do dente** — as 5 oficiais da TUSS (Hígido, Cariado,
  Restaurado, Ausente, Extração indicada) e as da Risarte (código **RZ-…**:
  canal tratado, coroa, implante, prótese, selante…). Em cada uma: onde se
  marca (face, coroa, raiz, dente inteiro, entre dentes), se é achado do
  exame ou efeito de um procedimento, e o **símbolo** que aparece no desenho.
  **Nova situação** cria uma da Risarte. Desde a 0.337.0, a marca **"Achado a
  tratar"** decide o que aparece em **vermelho** já no diagnóstico (decisão
  do dono). Veio marcada em: Cariado, Extração indicada, Restauração
  insatisfatória, Cárie incipiente, Lesão cervical não cariosa, Fratura,
  Endodontia insatisfatória/lesão periapical, Raiz residual, Mobilidade,
  Recessão gengival, Bolsa periodontal e Lesão de furca — ajuste aqui o que a
  rede considerar diferente. A tabela mostra o selo **"a tratar"**.
- **Faces dos dentes** — que faces podem ser marcadas em cada dente
  (marque/desmarque e **Salvar** na linha).
- **Regiões** — que dentes cada região seleciona de uma vez (sextante, arco,
  grupo de dentes). Região sem dentes é tecido ou osso (língua, palato…).
- **Procedimentos** — a **regra** de cada procedimento: onde se marca (face,
  dente, região, arcada ou sem marcação), quantas faces, dentição, dentes
  compatíveis, situações que **impedem** (ex.: restauração em dente ausente)
  e que são **exigidas** (ex.: coroa sobre implante exige implante), e o
  **efeito** depois de realizado (ex.: exodontia deixa o dente ausente).
  Filtros: **Só os sem regra** e **Só confiança baixa**.

O que é **oficial da TUSS** (código e nome) não muda, e **nada se apaga**:
situação se desativa; procedimento que não aparece no dente fica como "sem
marcação". Toda alteração fica na Auditoria.

**Preço com data — o reajuste agendado** (versão 0.333.0, só o Admin Master).
Ao mudar um preço, dá para escolher **a partir de quando** ele vale:

- **Hoje** (o padrão): o preço muda na hora, como sempre.
- **Uma data futura**: o reajuste fica **agendado**. Até a data, continua valendo
  o preço atual; na madrugada do dia, o sistema troca o preço sozinho. O cartão
  do procedimento mostra o selo azul *"R$ X a partir de dd/mm"*.
- **Data no passado não é aceita**: o passado fica como foi.

Funciona em três lugares: **Editar** o procedimento (campo *O preço vale a
partir de*), o **preço da unidade** (campo *a partir de*, ao lado do valor) e o
**Reajuste de preços em massa**, na Precificação (campo *Vale a partir de*;
agendado, o percentual é calculado sobre o preço de hoje).

No cartão aberto, o quadro **Preço no tempo** mostra os reajustes agendados
(com **Cancelar**) e, em **Ver histórico de preço**, todo preço que o
procedimento já teve, com a data, a origem e quem mudou. O histórico nasce em
20/10/2026 (o que veio antes não estava registrado) e **não pode ser alterado**.

Se a troca da madrugada falhar, a tela de Procedimentos avisa *"reajuste
atrasado"* e o Admin tem o botão **Aplicar agora**. Um reajuste atrasado **não
passa por cima** de um preço mudado à mão depois da data marcada: ele é
cancelado, com o motivo.

**Precificação no preço normal e no preço mínimo** (versão 0.357.0). Em
**Procedimentos → Precificação**, cada procedimento com **Preço mínimo** mostra
na linha a margem nos dois preços (*preço R$ 150,00 · 95% · mín R$ 110,00 ·
93,18%*). Ao abrir, a tabela **Preço normal × Preço mínimo** mostra a conta
inteira — preço, custo direto, imposto + taxa e a margem em R$ e em % — e a
comparação por nível mostra os dois (*Júnior: 95% · no mínimo 93,18%*). As
cores são as de sempre: verde na meta, âmbar abaixo dela, vermelho no
prejuízo.

**Margem desejada e margem mínima** (versão 0.358.0). Em *Custos e metas*,
ao lado da **Margem desejada** fica a **Margem mínima**. O **preço normal** se
mede pela margem **desejada**; o **preço mínimo**, pela margem **mínima** — a
tabela mostra a linha **Meta** com as duas. Em branco, o preço mínimo se mede
pela desejada. A mínima não pode passar da desejada (a tela não deixa salvar).

> **A margem mínima é a mesma do alerta de margem** da negociação e da venda
> direta: salvar aqui **liga aquele aviso** para o Comercial (ele avisa, não
> bloqueia). Ela vale para a unidade em que você está; em **Regras
> comerciais**, *Remover ajuste* da unidade apaga também a margem mínima dela,
> e volta a valer a da rede. Desde a versão 0.359.0 a conta do alerta é **a
> mesma desta tela** (cadeira, material, laboratório, repasse e imposto + taxa
> média): o mesmo percentual vale a mesma coisa nos dois lugares.

**A hora clínica calculada** (versão 0.362.0). Em *Custos e metas*, a **hora
de cadeira** não é mais digitada: o quadro **Hora clínica** mostra o valor
calculado para a unidade e a conta inteira:

> **hora clínica = custo fixo ÷ (horas de cadeira × ocupação esperada)**

- **Custo fixo:** a média dos **últimos 3 meses fechados** (em outubro:
  julho, agosto e setembro), das contas marcadas como **fixo** no Plano de
  contas — pessoal, aluguel, contas, administrativo, marketing — **mais a
  depreciação dos bens**. É o mesmo custo fixo do **Ponto de equilíbrio**.
  Material, laboratório, repasse, taxa e imposto **não entram**: eles já são
  somados em cada procedimento.
- **Horas de cadeira:** as do **Planejamento Anual** (horário da unidade ×
  cadeiras, descontados feriados, recessos e fechamentos de agenda).
- **Ocupação esperada:** quanto das horas de cadeira a unidade deve ocupar
  (**80%** se ninguém mudar). O campo fica no quadro; mudar o número refaz a
  conta na hora, e **Salvar configuração** guarda para a unidade.
- **Hora real:** a mesma conta pelas horas **trabalhadas de verdade**
  (atendimentos concluídos). É só comparação — o preço usa a ocupação
  esperada, para um mês fraco não encarecer todos os preços.

Mês sem custo fixo lançado ou sem agenda fica fora da conta (a tela diz *"1 de
3 meses tinham custo e agenda"*). **Sem nenhum dado**, vale o **Valor
provisório (R$/h)** digitado, e o quadro diz em amarelo o que falta. A
**negociação** e a **venda direta** usam a mesma hora desta tela. Na
**Franqueadora** não há cadeira: lá o campo continua digitado.

O filtro **Mostrar**, no alto da lista, separa: **Na margem desejada ou
acima**, **Abaixo da margem desejada** (pelo preço normal), **Abaixo da margem
no preço mínimo** — desde a 0.358.0, **Abaixo da margem mínima no preço
mínimo** (o pior caso da negociação) — e **Sem preço** (não há margem para
comparar). Cada opção mostra quantos são. O filtro usa as **margens** e os
custos que estão na tela, e o nível
escolhido em *Simular com* — mudou um deles, a lista muda junto, mesmo antes
de salvar.

#### Recepcionista *(unidade)*

- **Objetivo:** porta de entrada e organização do dia.
- **Pode:** cadastrar paciente, agendar, registrar chegada, chamar, solicitar
  anamnese, receber o aviso de fechamento para agendar o início do tratamento.
- **Não vê:** Financeiro, Compras (✅ `canViewFinance` não inclui
  `receptionist`; `canViewPurchases` também não).
- **Não vê no menu, mas o item aparece:** Centro de Planejamento e Procedimentos
  (⚠️ ver [4.2](#42-as-duas-camadas-de-proteção--e-por-que-isso-importa-para-você)).
- **Riscos:** cadastrar paciente duplicado — mitigado pelo sistema, que
  reconhece o CPF já existente e autopreenche.
- **Depende de:** Coordenador (avaliação) e Consultor (fechamento).

#### Coordenador Clínico *(unidade)*

- **Objetivo:** avaliar o paciente e preparar o caso para o planejamento.
- **Pode:** registrar consentimento (obrigatório antes de qualquer coleta),
  subir fotos/exames, gravar áudio, enviar ao Centro de Planejamento, e
  **aprovar ou reprovar** cada opção do plano.
- **Vê também:** Planos de Tratamento (✅ `planRoles` inclui
  `clinical_coordinator` na unidade), Estoque (✅ é papel clínico).
- **Não vê:** Financeiro, Compras, Comercial — **por padrão**. Com "Criar
  requisição de compra" ligada na matriz de permissões, ele vê Compras e
  **monta e envia a lista de compras da unidade** (desde a versão 0.320.0;
  antes a tela mostrava só consulta). Receber o pedido não: cria conta a pagar.
- **Riscos:** aprovar plano sem ler o orçamento. Ele vê **o total** de cada
  opção, não o preço item a item (✅ regra do LOTE F4).
- **Evolução clínica (desde a 0.339.0, decisão do dono D8b/H4):** no
  atendimento em que **ele é o profissional**, o Coordenador escreve o
  Desenvolvimento Clínico, dá baixa nas sessões e sugere achado no dente —
  igual ao dentista. No atendimento de outro profissional, só lê.
- **Depende de:** Dentista Planner (que monta o plano).

#### Dentista Planner *(franqueadora)*

- **Objetivo:** transformar o caso em diagnóstico, plano e orçamento.
- **Pode:** criar plano com opções, lançar procedimentos, classificar o pilar,
  pedir aprovação, enviar ao Comercial.
- **Vê também:** Procedimentos (catálogo), Relatórios, Planos de Tratamento.
  No catálogo ele **consulta** tudo e **edita direto só as sessões** de cada
  procedimento (o protocolo da rede); procedimento que falta, ele **sugere**.
- **Não vê:** Estoque (de propósito: material é com o Coordenador, a TSB e a
  ASB).
- **Não pode:** avaliar paciente, agendar, negociar; cadastrar, alterar ou
  precificar procedimento (só o Admin Master — desde a versão 0.330.0); lançar
  item fora do catálogo ou mudar o preço de um item no orçamento.
- **Riscos:** enviar ao Comercial sem aprovação — o sistema barra.
- **Depende de:** Coordenador (aprovação) e Admin Master (procedimento novo).

#### Dentista (executor) *(unidade)*

- **Objetivo:** executar o plano aprovado.
- **Menu diferente dos outros:** ✅ **não tem "Jornada"**, e ganha **Meu Dia** e
  **Minha Agenda**.
- **Pode:** ver a agenda dele, chamar o paciente, escrever o Desenvolvimento
  Clínico e concluir o atendimento. Desde a 0.339.0 vê o **dente** de cada
  sessão e o **odontograma do atendimento**, e **sugere** achado novo durante o
  tratamento (o Planner decide).
- **Não vê:** Financeiro, Comercial, Compras, Relatórios, **Estoque** (de
  propósito: o material do procedimento é baixado sozinho ao concluir a
  sessão; o que sair fora do previsto é lançado pela TSB, pela ASB ou pelo
  Coordenador).
- **Riscos:** concluir atendimento sem escrever o Desenvolvimento Clínico — o
  sistema **não deixa** (✅ regra I7b).
- **Depende de:** Recepção (que registra a chegada).

#### Consultor Comercial *(franqueadora)*

- **Objetivo:** apresentar o plano e fechar a venda.
- **Pode:** negociar, aplicar desconto dentro do teto, definir forma de
  pagamento, marcar contrato assinado e pagamento confirmado.
- **Vê também:** Comercial, Relatórios, Planos de Tratamento.
- **Não vê:** Financeiro, Estoque, Compras.
- **Riscos:** desconto acima do teto — o sistema avisa e, acima do limite,
  exige autorização.
- **Depende de:** Planner (plano aprovado).

#### Gerente de Unidade *(unidade)*

- **Objetivo:** enxergar e responder pela unidade.
- **Vê praticamente tudo da unidade:** Financeiro ✅, Estoque ✅, Compras ✅,
  Comercial ✅, Relatórios ✅, Planos ✅, Risartanos ✅, Empresarial ✅.
- **Pode:** lançar dinheiro (`canPostFinance`), dar entrada e fazer inventário
  de estoque (`canManageStock`), criar requisição de compra
  (`canManagePurchaseRequests`), autorizar contas dentro da alçada. No plano
  de tratamento, **vê o preço item a item** (decisão do dono, D7; desde a
  0.336.0 — antes via só os totais), sem editar.
- **Não pode:** configurar o que vale para a rede inteira
  (`canConfigureFinanceNetwork` exclui o gerente) nem cadastrar item no catálogo
  de estoque (`canManageStockCatalog`).
- **Riscos:** é quem mais executa ação irreversível no financeiro.

#### Franqueado *(unidade)*

- **Objetivo:** acompanhar a unidade que possui.
- **Vê:** Financeiro ✅, Estoque ✅, Compras ✅, Comercial ✅, Relatórios ✅.
- **Não pode lançar dinheiro:** ⚠️ `canPostFinance` **não** inclui `franchisee`
  — o comentário no código diz *"franqueado é somente leitura"*.

#### Financeiro da Franqueadora *(franqueadora)*

- **Pode:** tudo do financeiro, inclusive **configurar a rede**
  (`canConfigureFinanceNetwork` ✅), o catálogo de estoque
  (`canManageStockCatalog` ✅) e ver Compras.
- **Trabalhar no financeiro de uma unidade (desde a 0.340.1, relato
  OC-00120):** no **Trabalhar na clínica**, além da Franqueadora, aparecem as
  **unidades do escopo** dele (Todas, ou as específicas marcadas na função).
  Escolha a unidade e o Financeiro inteiro — contas a pagar, baixas,
  conciliação, DRE — passa a ser o dela, como para o Gerente. Fora do
  Financeiro, as telas da unidade continuam seguindo o que a função dele
  permite (ele não vira gerente nem recepção ali).
- **Pela rede (desde a 0.341.0, OC-00121):** no **Painel da rede**, as abas
  Contas a pagar, Recebíveis, Fluxo de caixa e DRE comparam as unidades, e
  **Abrir na unidade** faz a troca e abre o relatório dela (seção 2.3).
- **Não pode:** aprovar a própria conta lançada (regra de alçada, FIN3).
- **Compras:** entra na mesa de negociação; **aprova a compra da própria
  Franqueadora** (desde a versão 0.318.0) e recebe a entrega. **Não aprova a
  compra de uma unidade** — quem paga é ela, e quem aprova é o gerente dela.
  Passo a passo no Fluxo 5 (seção 8).

#### Comprador da Franqueadora *(franqueadora)*

- **Objetivo:** negociar compras pela rede.
- **Vê:** Compras ✅ (é o único, além do Admin, que entra na mesa de
  negociação — `isPurchaser`).
- **Regra estrutural:** *quem compra não é quem paga*. Ele **não** tem acesso
  ao Financeiro (✅ `canViewFinance` não o inclui).

#### SDR (Encantador) *(franqueadora)*

- **Pode:** cadastrar clientes e agendar, inclusive em outra unidade; vê os
  clientes que cadastrou.
- **Não pode:** mover fases (botões removidos), atos clínicos ou comerciais.
- **Vê:** Empresarial ✅ (`canViewEmpresarial` inclui `sdr`).

#### Assistente Comercial *(franqueadora)*

- **Pode:** enviar documentos e link de pagamento, acompanhar status.
- **Vê:** Comercial ✅. **Não vê** Relatórios nem Planos (⚠️ não está em
  `reportRoles` nem em `planRoles`).

#### Franqueadora/Rede *(franqueadora)*

- **Vê:** Relatórios ✅, Planos ✅, Risartanos ✅, Empresarial ✅ — e
  Financeiro, Estoque e Compras quando o Admin liga na matriz de permissões
  (na produção estão ligados desde antes de 14/10/2026).
- **Não grava** no Financeiro, no Estoque nem nas Compras: é função de
  **consulta**, e o banco recusa. As telas abrem com **"Só consulta"** e dizem
  quem faz. Quem lança pela Franqueadora é o **Financeiro da Franqueadora**
  (relatos OC-00094 a OC-00099).

#### Consultor RisLife *(franqueadora)*

- **Objetivo:** fazer o contato e a venda do programa Empresarial (B2B) às
  empresas.
- **Vê:** Empresarial ✅ — **só as empresas e os leads em que é o consultor
  responsável** (desde a versão 0.390.0; lead sem responsável fica com o
  gestor do programa) —, Assinaturas (os pacotes dessas empresas e leads),
  Metas, Manual e o chat.
- **Assina o contrato de adesão** das empresas dele pela Risarte, e o texto o
  cita com os dados da ficha de Risartano dele (RG e nacionalidade inclusos).
  O detalhe do que ele faz no programa está no manual do Empresarial, seção 3.
- **Não vê paciente** (desde a versão 0.387.0): nem cadastro, agenda,
  atendimento, prontuário, plano, negociação ou resumo da apresentação — o
  banco não entrega, mesmo que alguém abra o endereço da tela. Quando titulares
  e dependentes vão às unidades, quem acompanha é a unidade; o consultor fica
  sabendo do uso pelos relatórios do Empresarial.
- **Continua vendo a equipe** (Risartanos, certificação) e conversando no chat
  como antes.

#### TSB e ASB *(unidade)*

- **Pode:** consumo avulso de estoque ✅ (são papéis clínicos) e **pedir
  indicação** na ficha do cliente.
- **Não fazem:** registrar chegada, chamar paciente, preencher anamnese,
  enviar foto ou exame, nem ser o profissional responsável ou registrar o
  desfecho do atendimento — o sistema não deixa, e por isso essas ações
  também não estão na missão delas (ASB desde a versão 0.331.1, TSB desde a
  0.385.0).
- **Quando a matriz liga** (ASB desde a versão 0.320.0, TSB desde a 0.385.0):
  **entrada e inventário de estoque** da unidade, e **montar e enviar a
  lista de compras**. Não registram nota de compra, não mexem em mínimo nem em
  kit, e não recebem pedido — esses criam conta a pagar ou mudam a
  configuração.
- **A missão de certificação das duas é a mesma** (desde a versão 0.385.0):
  o material, a lista de compras e o pedido de indicação.
- **Não vê:** Financeiro, Comercial, Relatórios, Planos (e Compras, por padrão).

### Evidências analisadas

| Arquivo | Elemento | Conclusão |
|---|---|---|
| `src/lib/roles.ts` | `USER_ROLES`, `ROLE_LABELS` | 15 papéis + rótulos [EV-004] |
| `src/lib/roles.ts` | `FRANCHISOR_ROLES`/`UNIT_ROLES` | Papel pertence a um ambiente [EV-005] |
| `src/app/(app)/layout.tsx` | `canViewReports`, `canViewPlans`, `canViewComercial`, `canViewStaff` | Condições de menu [EV-006] |
| `src/lib/finance/access.ts` | `canViewFinance`, `canPostFinance`, `canConfigureFinanceNetwork` | Três níveis distintos [EV-007] |
| `src/lib/stock-access.ts` | `CLINICAL_ROLES`, `canManageStock`, `canConsumeStock` | Gestão × atendimento [EV-008] |
| `src/lib/purchases-access.ts` | `isPurchaser`, `canManagePurchaseRequests` | Comprar ≠ pagar [EV-009] |
| `src/components/app-sidebar.tsx` | `dentistOnly` | Única exceção de menu por papel [EV-010] |

---

## 5. Matriz de permissões

> **Desde 01/09/2026 a matriz é EDITÁVEL no sistema.** Admin Master →
> **Administração → Permissões** (`/admin/permissoes`). Marque ou desmarque por
> função e salve; vale para toda a rede.
>
> **Duas coisas que a tela avisa, e que valem repetir aqui:**
> **desligar** uma permissão sempre funciona; **ligar** uma marcada com o selo
> *"o banco também decide"* abre a tela, mas os dados podem vir vazios — nessas,
> a regra do banco continua a mesma até ser ajustada. E o **Admin Master não
> aparece na matriz**: ele passa por cima sempre, para não existir a porta
> trancada com a chave dentro.

A matriz completa (16 papéis × 27 colunas) está em
[`matriz-permissoes-riSZon.csv`](matriz-permissoes-riSZon.csv), e foi **calculada
aplicando as mesmas condições booleanas do código**, não deduzida pelo nome do
papel.

**Como ela foi montada:** para cada papel, simulou-se uma pessoa que tem
**apenas aquele papel**, na clínica compatível com ele, e rodaram-se as funções
reais (`canViewFinance`, `canViewStock`, etc.). Quem acumula funções vê a soma.

### Resumo — visibilidade dos módulos principais

| Papel | Financeiro | Estoque | Compras | Comercial | Relatórios | Planos | Admin |
|---|---|---|---|---|---|---|---|
| Admin Master | SIM | SIM | SIM | SIM | SIM | SIM | **SIM** |
| Gerente de Unidade | SIM | SIM | SIM | SIM | SIM | SIM | não |
| Franqueado | SIM | SIM | SIM | SIM | SIM | SIM | não |
| Financeiro da Franqueadora | SIM | SIM | SIM | não | não | não | não |
| Comprador da Franqueadora | não | não | SIM | não | não | não | não |
| Consultor Comercial | não | não | não | SIM | SIM | SIM | não |
| Assistente Comercial | não | não | não | SIM | não | não | não |
| Dentista Planner | não | não | não | não | SIM | SIM | não |
| Coordenador Clínico | não | SIM | não | não | não | SIM | não |
| Dentista | não | não | não | não | não | não | não |
| TSB / ASB | não | SIM | não | não | não | não | não |
| Recepcionista | não | não | não | não | não | não | não |
| SDR | não | não | não | não | não | não | não |
| Franqueadora/Rede | não | não | não | não | SIM | SIM | não |
| Consultor RisLife | não | não | não | não | não | não | não |

**Ler assim:** "SIM" quer dizer *o item aparece no menu para essa função*. Não
quer dizer que a pessoa possa fazer tudo lá dentro — as colunas de **ação** da
planilha (lançar dinheiro, dar entrada no estoque, criar requisição) mostram a
diferença.

### Ações — quem pode de fato executar

| Ação | Quem pode |
|---|---|
| Ortodontia — ver o módulo | Admin, **Gerente**, **Coordenador**, **Recepção**, Franqueado, Franqueadora/Rede, Financeiro da Franqueadora, **Dentista** (só os casos em que é o ortodontista) |
| Ortodontia — ver o Painel (os números) | Admin, **Gerente**, **Coordenador**, Franqueado, Franqueadora/Rede, Financeiro da Franqueadora (a Recepção cai na tela Atenção) |
| Ortodontia — abrir, editar, iniciar, entregar contenções, dar alta, interromper o caso | Admin, **Gerente**, **Coordenador** |
| Ortodontia — indicar na avaliação/reavaliação (0.365.0) | Admin, **Coordenador** (sugestão; o Planner decide no plano) |
| Ortodontia — a proposta ortodôntica da opção do plano (0.365.0) | **Dentista Planner** e o titular, com o plano em rascunho/devolvido; o Coordenador aprova junto com a opção |
| Ortodontia — o acordo ortodôntico da negociação (0.366.0) | **Consultor Comercial** (e o Gerente, o Admin); fora do limite, o **Gerente** autoriza |
| Ortodontia — caso legado (0.366.0) | **Gerente**, **Coordenador** (motivo obrigatório), enquanto o **Admin** deixar a porta aberta na unidade |
| Ortodontia — registrar a manutenção e a evolução | Admin, **Coordenador**, o **Dentista** que é o ortodontista do caso |
| Ortodontia — mensalidades (gerar, dar baixa) | Admin, **Gerente**, Franqueadora/Rede, **Financeiro da Franqueadora** (desde a 0.363.0: a Recepção e o Franqueado só **veem** a situação; desde a 0.364.0 o **Coordenador** também vê, e o **Dentista não vê valor nenhum** — nem o banco lhe entrega) |
| Lançar/editar dinheiro | Admin, Financeiro da Franqueadora, **Gerente** |
| Configurar financeiro da REDE | Admin, Financeiro da Franqueadora |
| Entrada e inventário de estoque | Admin, Financeiro da Franqueadora, **Gerente**, **ASB** (na unidade dela, desde a 0.320.0) e **TSB** (desde a 0.385.0) |
| Consumo avulso de estoque | Os acima **+ Coordenador, TSB, ASB** |
| Cadastrar item no catálogo | Admin, Financeiro da Franqueadora |
| Criar requisição de compra | Admin, **Gerente**, **Coordenador Clínico** e **ASB** (na unidade deles, desde a 0.320.0) e **TSB** (desde a 0.385.0) |
| Mesa de negociação de compras | Admin, **Comprador**, Financeiro da Franqueadora |
| Aprovar compra e gerar o pedido | Admin, **Gerente** da unidade; na compra da **própria Franqueadora**, o **Financeiro da Franqueadora** |
| Receber a entrega | Admin, Financeiro da Franqueadora, **Gerente** |
| Configurar PPR+ | **Só Admin** |
| **Mover o cliente de fase à mão** | **Só Admin** (as demais funções movem pelos atos do fluxo — seção 8, Fluxo 2b) |

**Repare na diferença que mais confunde:** o Franqueado **vê** o Financeiro mas
**não lança** nada; o Gerente vê e lança. É proposital.

---

## 6. Scripts de treinamento por função

Cada roteiro segue a mesma estrutura. Comece pelo da sua função.

> **Antes de qualquer roteiro — 5 minutos de conceitos**
>
> - **Fase:** em que ponto do caminho o paciente está. Sempre uma só.
> - **Sub-status:** o detalhe dentro da fase (ex.: "aguardando aprovação").
> - **SLA:** o prazo daquela fase. Estourou, o caso fica **vermelho** nas listas.
> - **Unidade ativa:** a clínica em que você está trabalhando agora. Aparece no
>   alto da barra lateral.
> - **Prontuário:** a ficha do paciente, com abas.

### 6.1. Recepcionista

**Objetivo:** cadastrar pacientes, organizar a agenda e conduzir a chegada.
**Pré-requisitos:** acesso criado pelo administrador; saber em que unidade
trabalha. **Duração estimada:** 60 minutos.

> **Antes de cadastrar, procure.** Use **Procurar paciente** no alto do menu
> (ou **Ctrl + K**) e digite o CPF, o nome ou o código. Se a pessoa já existe na
> rede, você a abre em dois segundos — e evita o cadastro repetido, que é o erro
> mais comum do balcão. A mesma busca funciona na lista de Prontuários.

**Tarefa 1 — Cadastrar um paciente**

1. Menu **Prontuários** → botão de novo cadastro (rota `/prontuarios/novo`).
2. **Comece pelo CPF.** O sistema procura antes de deixar você digitar o resto:
   se o paciente já existir na rede, ele **autopreenche** (evidência: LOTE F1).
3. Preencha nome, nascimento, telefone, e-mail e endereço.
   - **Paciente sem e-mail** (desde a versão 0.494.0, relato OC-00025): marque
     **Cliente sem e-mail**, logo abaixo do campo. Ele deixa de ser
     obrigatório, e o cadastro conta como completo. Use só quando a pessoa
     **não tem** e-mail (muitos idosos). Se ela só não lembra, deixe sem marcar
     e complete depois. Quando alguém preenche um e-mail, a marcação sai
     sozinha. Vale também ao **editar** um cadastro. O **CEP e o endereço
     continuam obrigatórios**: sem eles a agenda não marca.
4. **Responsáveis e quem paga** (desde a versão 0.427.0):
   - **Paciente menor de 18 anos:** cadastre ao menos um responsável e marque
     **Responsável financeiro (paga as cobranças)** em um deles. Com um só
     responsável, ele já vem marcado. As cobranças saem no CPF de quem estiver
     marcado.
   - **Paciente adulto:** o bloco **Responsável financeiro (opcional)** serve
     para quando outra pessoa paga o tratamento (cônjuge, pai, mãe). Sem
     ninguém ali, as cobranças saem no CPF do próprio paciente.
   - Só um responsável pode estar marcado como financeiro: marcar um desmarca
     o outro.
5. Clique em **Cadastrar cliente**.
6. **Resultado esperado:** o sistema abre a ficha do paciente e ele nasce na
   fase **Aquisição**, com um código próprio (ex.: `CAM-00001`).

> **Cuidado:** o CPF é a trava contra paciente repetido. Digitar com pontuação
> ou sem dá no mesmo — o sistema compara só os números (migração 0244).

> **CPF inválido: o sistema avisa, mas deixa salvar** (desde a versão 0.377.0).
> Se os 11 dígitos não conferem (erro de digitação, número inventado), aparece
> embaixo do campo, em âmbar: *"Este CPF não é válido (os dígitos não
> conferem)…"*. O mesmo aviso vale para o CPF do **responsável** e do
> **Risartano**. Dá para salvar, mas **confira com o documento**: com CPF
> inválido, o envio para assinatura digital fica bloqueado. Enquanto não for
> corrigido, a ficha do cliente mostra no painel **Precisa de atenção** a linha
> **"CPF inválido no cadastro"**, dizendo de quem é (do cliente ou de qual
> responsável), com o botão **Corrigir**. O aviso some sozinho quando o CPF
> certo é salvo.

**Tarefa 2 — Agendar**

1. Na ficha do paciente, botão **Novo agendamento**; ou pelo menu **Agenda**.
2. **Procure o cliente digitando** — nome, código do prontuário (`CBE-00006`)
   ou CPF. A busca alcança **todos** os cadastros da unidade, não só os que
   aparecem na lista inicial. Escolheu errado? O **X** ao lado do nome troca.
3. Preencha o resto: tipo, profissional, sala, duração, data e horário.
4. **O sistema recusa** horário fora do funcionamento da unidade, dia fechado ou
   sala lotada — exceto urgência/emergência.

> **Reavaliação para quem está no Centro de Planejamento** (desde a 0.421.0,
> relato OC-00170). Quando falta algo para o Planner montar o plano (foto,
> raio-X…), agende o tipo **Reavaliação** com o Coordenador. Na chegada, o
> cliente **continua no Centro de Planejamento** — a reavaliação só serve para
> o Coordenador complementar o que falta. O tipo automático da fase continua
> sendo a Apresentação Comercial.

> **O profissional precisa atender aquele tipo de compromisso** *(desde a
> 0.412.0, conferido também pelo banco)*. A janela só oferece quem pode; se,
> ao trocar o profissional — inclusive na **troca de última hora** do
> Atendimento —, a pessoa escolhida não tiver na unidade a função daquele
> tipo, aparece **"O profissional escolhido não atende este tipo de
> compromisso nesta unidade"** e nada é alterado.

> **Sala ocupada é recusada pelo próprio banco** (desde a versão 0.396.0): se
> duas pessoas tentarem marcar a mesma sala, o mesmo profissional ou o mesmo
> cliente no mesmo instante, só a primeira entra; a segunda vê **"Esta sala já
> está ocupada neste horário"** (ou a mensagem do profissional / do cliente).
> Urgência e emergência continuam encaixando. **Encostar não é ocupar**
> *(desde a 0.524.2)*: o atendimento que termina às 10h00 e o próximo que
> começa às 10h00 na mesma sala cabem os dois; e um encaixe já marcado não
> ocupa a sala para quem agenda depois. A lista de **Próximos horários
> disponíveis** passou a seguir o calendário brasileiro: antes, no servidor,
> ela podia sugerir um dia fechado (domingo) e pular a sexta.

> **Recesso com horário avulso: vale só o avulso** (desde a versão 0.321.0).
> Num dia fechado pelo **Planejamento anual** — recesso, férias coletivas,
> evento, treinamento ou manutenção —, liberar um horário avulso abre **só a
> janela dele**: liberar das 08h às 12h numa segunda de recesso abre das 08h
> às 12h, e não a segunda inteira. A lista de **Próximos horários disponíveis**
> segue a mesma regra. Período lançado pela **rede com trava** não abre nem com
> horário avulso; e as férias de um profissional fecham só a agenda dele.
> (Antes, a agenda tratava o dia de recesso como dia normal e aceitava o
> horário inteiro — contrariando a regra combinada para o horário avulso.)
5. **Resultado esperado:** a janela fecha e o horário aparece na agenda.

> **Quem atende depende do tipo.** Numa Avaliação o sistema oferece só o
> Coordenador. Isso não é erro: é a regra da fase.

**Os avisos que cobram um agendamento.** Dois avisos abrem por cima da tela
quando há alguém esperando a recepção agendar: **"Fechamento! Iniciar
tratamento"** (a venda fechou) e **"Agendar apresentação comercial"**.

1. Cada cliente do aviso tem um botão só: **Abrir agenda** — ele leva à agenda
   com o cliente já escolhido.
2. Agende normalmente (tipo **Início de Tratamento** ou **Apresentação
   Comercial**).
3. **Resultado esperado:** o aviso **some sozinho**, em até um minuto — por
   qualquer caminho que você tenha agendado (pelo aviso, pela agenda ou pela
   ficha).
4. **Fechar** (ou o **X**) só **adia**: o aviso volta em **15 minutos**, até o
   agendamento existir. Aviso de um cliente novo abre na hora.
5. **Cada cliente aparece uma vez só**, mesmo que tenha recebido dois pedidos
   (por exemplo, "Agendar apresentação" e depois "URGENTE"). Ao agendar, todos
   os pedidos daquele cliente saem juntos.

> **Início cancelado ou falta: o aviso volta.** Se o início do tratamento for
> **cancelado**, ou o paciente **faltar**, e ele não tiver outro início
> agendado, o aviso "Fechamento! Iniciar tratamento" volta para a recepção,
> com o motivo embaixo do nome (*"O paciente faltou ao início agendado."*).
> Remarcar a data não traz o aviso — o início continua agendado. A
> **apresentação comercial** cancelada não volta sozinha: quem decide tentar de
> novo é o Comercial, pelo botão **Pedir novo agendamento**.

> **Por que não existe mais "Já agendei" nem "Marcar todos como agendados"**
> (relato OC-00080, 27/09/2026): os dois apagavam o aviso sem ninguém conferir
> a agenda — e até "Abrir agenda" apagava no clique, antes de agendar. O
> lembrete podia ser calado sem o paciente ser agendado. Hoje quem tira o aviso
> é o próprio agendamento. Um agendamento criado já **cancelado**, ou de outro
> tipo (sessão, retorno), **não** tira o aviso.

**Tarefa 3 — Receber o paciente no dia**

1. Menu **Atendimento**.
2. **Confirmar a presença** (quando o paciente confirma por telefone ou
   mensagem): no cartão **A chegar**, botão **Confirmar**. O cartão ganha o
   selo verde **Confirmado** e o botão some — é a mesma situação "Confirmado"
   da agenda. (Relato OC-00076.)
3. Botão **Registrar chegada** → confira profissional, horário e sala com o
   paciente na frente → **Confirmar chegada**.
4. **Quem chama é o profissional**, não a recepção.
5. **O paciente desmarcou?** No menu **⋯** do cartão, **Cancelar agendamento**
   (ou, na **Agenda**, clique no agendamento → **Cancelado**). A janela pergunta
   **Quem desmarcou?** — **Paciente**, **Clínica** ou **Comercial**, obrigatório
   — e tem um **Motivo** opcional. *(Desde a versão 0.520.0, relato OC-00053;
   antes o menu dizia só "Cancelou em cima da hora" e não guardava quem
   desmarcou.)* Quem desmarcou aparece no detalhe do agendamento (com quem
   cancelou e quando) e em **Relatórios**, embaixo dos agendamentos por
   situação: **Cancelados, por quem desmarcou**. Os cancelados antes desta
   versão, e os que o sistema cancela sozinho (a transferência de unidade, por
   exemplo), aparecem como **Sem registro**.

> **O Atendimento mostra os atendimentos de HOJE** (e as pendências de dias
> anteriores). **Cliente que chegou adiantado** — o horário era de outro dia —
> aparece **em espera no dia em que chegou**, com o selo "Marcado para …"
> (desde a 0.493.0, relato OC-00190; antes ele só aparecia quando era chamado).
> **Cliente transferido de unidade:** a transferência cancela os agendamentos
> da unidade antiga que ainda estavam em aberto — os futuros e, desde a
> 0.493.0 (relato OC-00188), também os que já passaram sem ninguém resolver.
> Assim eles não viram pendência numa unidade que não atende mais o cliente. A confirmação feita na véspera continua pela **Agenda**: clique
> no agendamento → **Confirmado**. Não confunda **Confirmar** (o paciente disse
> que vem) com **Confirmar chegada** (o paciente está na sua frente).

> **O paciente do Comercial tem marca própria** (versão 0.351.0, relatos
> OC-00135/OC-00136). A apresentação comercial fica na **mesma** agenda e no
> **mesmo** Atendimento da unidade, e isso é regra da rede: é você quem
> confirma, dá a chegada e acompanha a apresentação de perto, e duas agendas
> separadas atrapalhariam esse acompanhamento. Para não confundir os
> pacientes, o cartão da apresentação comercial tem **contorno rosa
> (fúcsia)**, o tipo **Apresentação Comercial** escrito nessa cor com o ícone
> de apresentação e, no Atendimento, o selo **Comercial** ao lado do nome. Vale
> no Atendimento e em todas as vistas da Agenda (dia, semana e mês). A **cor de
> fundo** continua dizendo a situação, como antes: azul é agendado, verde é
> confirmado.

> **A apresentação comercial anda sozinha depois da chegada** (versão 0.418.0,
> relato OC-00146; regra do dono, 10/11/2026). Você **registra a chegada**
> também da apresentação online (o cliente pode vir à clínica e o consultor
> entrar por vídeo). Quando o consultor **inicia** a apresentação no funil, o
> cartão vai para **Em atendimento**; quando ele **finaliza** (apresentado,
> venda concluída, follow-up, cancelado ou perdido), vai para **Concluídos**.
> Vale também quando a chegada foi num agendamento de **outro dia** — antes,
> esse caso ficava **Em espera** para sempre. **O que ficar em "A chegar" ou
> "Em espera" é apresentação que não aconteceu:** reagende e converse com o
> Comercial para entender o que houve.

**Tarefa 4 — Atender o pedido do Comercial**

Quando o Consultor não consegue realizar a apresentação (o cliente não
compareceu, pediu para remarcar), ele envia um pedido que chega no **seu sino de
avisos**: *"Agendar apresentação: «nome do cliente»"*, com o motivo. Clique no
aviso, abra a ficha e agende — o Comercial vê a nova data no cartão dele
automaticamente, e não precisa ser avisado de volta.

**Erros frequentes:** tentar cadastrar sem CPF; agendar fora do horário da
unidade; fechar o aviso de "agendar apresentação" achando que ele some — ele
só sai quando a apresentação é agendada (Fechar adia 15 minutos).

**Como confirmar que deu certo:** o paciente aparece na lista de Prontuários com
a fase correta, e o horário aparece na Agenda.

**Exercício sugerido (no ambiente de treino):** cadastre um paciente fictício,
agende uma avaliação para hoje e registre a chegada.

**Checklist final:** ☐ cadastrei ☐ agendei ☐ registrei chegada ☐ sei onde ver a
fase do paciente ☐ sei que não sou eu quem chama

**Reagendar o tratamento (desde a 0.474.0).** Quando um cliente em tratamento
tem sessão pendente e nada agendado há 30 dias (prazo em Prazos), a ficha
dele mostra no "Precisa de atenção" a tarefa **Reagendar o tratamento**, e
você recebe o aviso no sino. Ligue ou mande mensagem:

- **Conseguiu marcar?** Agende a sessão (botão **Agendar sessão**): a tarefa
  some sozinha.
- **Não conseguiu?** Clique em **Registrar tentativa**, diga como foi e se
  falou com o cliente. Depois de **3 tentativas**, a tarefa passa ao
  Coordenador.
- **Falou e o cliente não quer marcar?** Escreva o que ele disse e marque
  **encaminhar ao Coordenador já**.

### 6.1a. Venda direta: o caixa da recepção

*(desde a versão 0.463.0)*

A venda direta é para o que não passa por avaliação, planejamento e
Consultor: limpeza, consulta, urgência, restauração, conserto ou manutenção
de prótese. Ela começa e termina **na mesma janela**.

**Onde abrir**

- **Atendimento** — botão **Vender** no cartão do paciente. O atendimento já
  vem escolhido. *(É o caminho do dia a dia.)*
- **Prontuário** — botão **Venda Direta**, no alto. Se o cliente tem
  atendimento hoje, ele já vem escolhido; se não, escolha na lista.
- **Atendimento → Para receber** — a lista das vendas diretas **em aberto**
  da unidade, com o que falta em cada uma e o botão **Continuar**. A venda em
  aberto também aparece em **Precisa de atenção**, no prontuário.

**Passo a passo**

1. **O que** — clique no atalho do procedimento (os mais vendidos da unidade)
   ou procure outro. Mude a quantidade na linha, se precisar.
2. **Como paga** — o **Pix à vista já vem marcado**. Para trocar, clique em
   outro meio; as parcelas mostram o valor de cada uma. Só aparece o que a
   regra da unidade permite. **À vista é só Pix, dinheiro ou permuta**; os
   outros meios começam em 2×. *(Desde a 0.531.0)* cada botão diz, embaixo
   do nome, **onde o pagamento é recebido**: **link do Asaas** (Pix, cartão à
   vista, cartão parcelado e boleto: o paciente paga pelo link, QR Code ou
   boleto, e a baixa é automática), **na clínica** (dinheiro e maquininha: o
   pagamento é recebido aqui e você registra em **Recebi**) ou **sem
   cobrança** (permuta). **O paciente vai passar o cartão na maquininha da
   clínica?** Escolha **Maquininha**, nunca Pix nem Cartão parcelado: esses
   dois geram link. O desconto do programa e o desconto à vista
   entram sozinhos. **Dar desconto** e **Ajustar parcelas** (datas, valores,
   meio de cada parcela) abrem só se você clicar.
3. **Finalizar: assinar e receber** — a venda é lançada, o **termo da venda
   vai para a assinatura digital (ZapSign)** e a janela passa para o
   fechamento.
4. **Termo** *(desde a versão 0.465.0)* — assina o cliente (ou o
   responsável, se for menor); não há testemunha.
   - **Assinar agora neste aparelho:** abre o termo para o cliente assinar
     ali, no aparelho do balcão.
   - **Enviar por WhatsApp:** abre a conversa com o link, para o cliente
     assinar no celular dele.
   - Assinou, a caixa **fica verde sozinha** (a janela confere a cada poucos
     segundos). Ninguém marca nada.
   - **Sem internet ou sem celular:** **Assinado em papel (anexar a foto)**.
     Tire a foto do termo assinado (ou envie o PDF) e clique em **Anexar e
     marcar assinado**. Sem o arquivo, não dá para marcar.
   - Recusado ou vencido (o link vale 3 dias): aparece o motivo e **Enviar o
     termo de novo**.
   - Faltou CPF, data de nascimento ou contato no cadastro: o termo não sai e
     a janela diz o que completar; depois, **Enviar o termo**.
5. **Pagamento**
   - **Dinheiro, permuta ou maquininha:** **Recebi R$ …**. É a baixa da
     cobrança: entra no Financeiro e a venda é concluída. Só libera depois do
     termo assinado.
   - **Pix, boleto ou cartão pelo Asaas** *(desde a versão 0.472.0)*: depois do
     termo assinado, a cobrança aparece na própria caixa (leva alguns
     segundos para nascer no Asaas).
     - **Pix:** o **QR** para o cliente apontar o celular, **Copiar Pix** e
       **Enviar por WhatsApp**.
     - **Boleto e cartão:** **Abrir o link para pagar** (para pagar ali no
       balcão), **Linha digitável** (boleto) e **Enviar por WhatsApp**.
     - Pagou, a venda fica **concluída sozinha** — não precisa recarregar.
     - Parcelado: a janela mostra a parcela da vez; as outras ficam em
       **Todas as cobranças da venda** e em Recebíveis.
     - Se a unidade ainda não usa o Asaas (ou a cobrança automática está
       desligada), **Confirmar que recebeu**.

**Sem atendimento hoje? Atender agora (encaixe)** *(desde a versão 0.475.0)*:
toda venda direta é ligada a um atendimento. Se o cliente chegou sem horário,
no bloco **Atendimento** do caixa clique em **Atender agora (encaixe)**:

1. Escolha **Avaliação** ou **Urgência**.
2. Escolha **quem vai atender** (os profissionais da unidade que atendem
   esse tipo) e a **duração** (30 min já vem marcado).
3. **Criar o encaixe e continuar** — o atendimento nasce agora (o próximo
   horário de 5 em 5 minutos), por cima da agenda, e já fica escolhido na
   venda.

- **Sem sala:** o encaixe pode ficar sem sala. Quem atender escolhe a sala
  ao **Chamar** (veja abaixo).
- **Cadastro incompleto:** o encaixe não é criado. O bloco diz o que falta
  e oferece **Completar cadastro**.
- Quem cria o encaixe é a Recepção ou a SDR (quem agenda na Agenda).

**Chamar sem sala** *(desde a versão 0.475.0)*: na tela **Atendimento**, ao
clicar em **Chamar** num atendimento presencial sem sala marcada, abre
**Em qual sala?** com as salas da unidade. Escolha uma livre — a que tem
alguém em atendimento fica bloqueada. Unidade sem sala cadastrada chama como
antes.

**Chamar em outra sala** *(desde a versão 0.520.0, relato OC-00055)*: o
paciente chegou, mas a sala marcada está ocupada (o atendimento anterior
atrasou) ou em manutenção. Quem chama tem duas saídas:

- Clicar em **Chamar** como sempre: se a sala marcada estiver ocupada, a
  janela **Em qual sala?** abre sozinha, dizendo isso.
- Ou, antes, no menu **⋯** do cartão, **Chamar em outra sala**.

A janela mostra cada sala e a situação dela agora: livre, **em atendimento**
ou **reservada neste horário** (outro paciente marcado nela no mesmo horário).
Só a **livre** pode ser escolhida: uma sala atende um paciente por vez, e o
banco recusa a reservada. O paciente vai para a sala escolhida e o atendimento
começa nela. Encaixe e urgência passam por cima da reserva, como na agenda.

**Venda concluída** *(desde a versão 0.472.0)*: **Enviar comprovante por
WhatsApp** abre a conversa com o cliente e o texto pronto (unidade,
procedimentos, total, como pagou, data, código). Revise e envie.

Fechou a janela no meio? A venda fica em **Para receber**; **Continuar**
abre onde parou.

**Quem faz o quê**

- **Recepção, Gerente e SDR** lançam e fecham — e enviam o termo da venda
  direta, sem precisar da permissão geral de "Enviar para assinatura".
- A **SDR** faz isso nas unidades que ela atende *(desde a versão 0.533.0)*,
  pela ficha do cliente, e só com os procedimentos liberados para a SDR. Gerar a
  cobrança à mão e receber na clínica continuam com a Recepção e o Gerente.
- **Coordenador Clínico** só lança os procedimentos: o botão dele é **Enviar
  para a recepção**, e a venda vai para a fila **Para receber**.
- **Atendimento já concluído ou de outro dia:** a venda entra como
  **exceção** sozinha (o certo é vender antes de atender), e o Gerente e o
  Franqueado são avisados. Não há mais caixa para marcar.

**Cancelar venda** *(desde a versão 0.532.0)*: o botão fica **à vista** em
todas as etapas. Clique, leia o aviso do que vai acontecer, escreva o
**motivo** (obrigatório) e confirme. O termo ainda não assinado é cancelado na
ZapSign e as cobranças em aberto deixam de valer. O que dá para fazer depende
de o cliente já ter pago:

| Como a venda está | O que fazer | Quem |
|---|---|---|
| Nada recebido (aberta ou concluída) | **Cancelar venda** | Quem fecha a venda na unidade |
| Recebida **hoje, na clínica** (dinheiro, permuta ou maquininha), sem procedimento feito | **Desfazer a venda**: o recebimento é estornado no Financeiro e a venda é cancelada | Gerente ou Admin Master |
| Paga pelo **Asaas**, recebida em **outro dia**, com **procedimento feito**, com dinheiro já **depositado** ou com pagamento num acordo | **Distrato** (seção 13g.17). A tela diz qual é o motivo | Gerente ou Admin Master |

- **Desfazer não devolve o dinheiro sozinho:** devolva ao cliente e, na
  maquininha, cancele a venda no próprio aparelho.
- **Procedimento já feito** numa venda que ainda não concluiu passa a
  **cancelado** no prontuário; numa venda concluída, continua como feito.

**Dividir em mais de uma forma** *(desde a versão 0.534.0)*: o cliente paga uma
parte em dinheiro e o resto no cartão, por exemplo. Em **Como paga**, clique em
**Dividir em mais de uma forma**:

1. Em cada linha, escolha a **forma**, o **valor**, em quantas **vezes** e o
   **vencimento**. As formas são: dinheiro, Pix, cartão à vista, cartão
   parcelado, cartão na maquininha, boleto e permuta.
2. A **última linha completa o total** sozinha. Para mais uma forma, clique em
   **Adicionar outra forma**.
3. Finalize como sempre. O termo sai com todas as parcelas e a forma de cada uma.
4. Com o termo assinado, a caixa **Pagamento** mostra **uma linha por forma**:
   **Recebi R$ …** para o que é pago na clínica, e o QR Code ou o link para o que
   é pago pelo Asaas. Receba em **qualquer ordem**.

- A venda **conclui no primeiro recebimento** e continua em **Para receber**
  enquanto falta alguma parte de hoje. As parcelas futuras ficam em Recebíveis.
- **Permuta:** a Recepção pode montar a parte; só o **Gerente** confirma que
  recebeu.
- **Desconto à vista automático:** só quando todas as partes são de hoje, em Pix
  ou dinheiro. Com cartão, boleto, permuta ou parcela, vale só o desconto dado à
  mão, até o teto da unidade.
- Só **um** cartão parcelado pelo Asaas por venda. Se o cliente usa dois cartões,
  o segundo vai em cartão à vista ou na maquininha.
- O máximo de parcelas e a parcela mínima valem para **cada parte**.

**Trocar a forma de pagamento** *(botão à vista desde a versão 0.533.0)*: o
cliente ia pagar no cartão e resolveu pagar em dinheiro, Pix ou na maquininha?
Clique no botão, escolha a forma nova e salve. Vale com o termo assinado ou não,
enquanto nada foi recebido. Se já existe um link ou boleto valendo, a tela avisa
que ele será cancelado e pede a confirmação.

**Cartão parcelado:** depois do termo assinado, a caixa **Pagamento** mostra o
link único do parcelamento, com **Copiar link** e **WhatsApp**. Se o link ainda
não existe, clique em **Gerar parcelamento no Asaas**.

**Se a caixa Pagamento mostrar um aviso amarelo** *(desde a versão 0.533.0)*:

| O aviso | O que fazer |
|---|---|
| Não foi possível ler a cobrança | **Tentar de novo**. Se continuar, avise o Admin |
| Faltam as parcelas, ou elas não são da forma escolhida | **Definir o pagamento de novo** e escolher como o cliente paga |

Com o termo já enviado e ainda não assinado *(desde a versão 0.532.0)*: o termo
antigo é cancelado e **um novo sai sozinho**, com a forma certa. Avise o cliente
para usar o link novo. Se nada mudou, o termo que ele já tem continua valendo.
Se o cliente acabou de assinar, a troca é recusada: espere a caixa Termo ficar
verde e reabra a venda.

**Em "⋯ Mais"**: abrir o distrato; **desmarcar o
termo** é só do Gerente e pede o **motivo**, que fica na Auditoria *(desde a
versão 0.478.0; conferido também pelo banco desde a 0.500.0)*.

**O código da venda** *(desde a versão 0.500.0)*: toda venda direta ganha o
código **VD-…** assim que é lançada (antes, só ao concluir). É o código que
aparece no caixa, na fila **Para receber**, no termo enviado para assinatura e
nos avisos — use-o para falar de uma venda com o cliente e com a equipe.

**Outras portas para o mesmo caixa** *(desde a versão 0.478.0)*: na **Agenda**,
abra os detalhes do agendamento e clique em **Vender (venda direta)** — o
atendimento já vem escolhido. Em **Comercial → Venda direta**, cada venda em
aberto tem **Abrir no caixa**.

**Erros frequentes:** tentar receber antes do termo assinado; procurar o
fechamento na aba Sessões & Procedimentos (ela mostra só os procedimentos e
uma linha por venda, com **Abrir**).

**O termo não se marca à mão.** Desde a versão 0.465.0, o termo da venda
direta só fica assinado pela ZapSign ou pelo papel anexado — o sistema recusa
qualquer outro jeito. Venda de R$ 0,00 (o programa cobre tudo) continua
fechando sozinha, sem termo.

**O texto do termo é provisório** (o PDF sai marcado assim) até a revisão do
jurídico.

### 6.2. Coordenador Clínico

**Objetivo:** avaliar e preparar o caso. **Duração:** 60 minutos.

**O Painel do Coordenador (desde a 0.501.0).** É a sua tela de trabalho: você
entra nela ao abrir o sistema (o Início fica em **Início e novidades**, no topo
do painel) e ela está no menu, logo abaixo do Início. De cima para baixo:

- **Agora na clínica:** quantos clientes aguardam na recepção, as suas
  avaliações de hoje e os horários do dia.
- **Depende de você agora:** seis filas, uma aberta por vez. A primeira com
  pendência abre sozinha. Em cada linha, o botão da ação.

  | Fila | O que é | Ação |
  |---|---|---|
  | **Planos para aprovar** | Enviados pelo dentista planner. O selo fica em destaque com 3 dias úteis ou mais | **Abrir plano** |
  | **Decisões do fim** | O dentista respondeu "Não sei" na pergunta da reavaliação | **Decidir** |
  | **Reavaliações** | Tratamentos terminados esperando a sua avaliação; as sem horário vêm primeiro | **Avaliar**, **Pedir à recepção** |
  | **Contatos a fazer** | Feedback do fim do tratamento e possível abandono | **Registrar contato** |
  | **Centro de planejamento** | Casos que o planner devolveu para você, com a mensagem que ele deixou (desde a 0.508.0; a longa abre em **Ver mensagem completa**) | **Abrir avaliação** |
  | **Riscos a registrar** | Cancelamento com procedimento começado e não terminado | **Registrar riscos** |

- **Clientes na jornada:** as sete fases com a contagem, cada uma na cor que
  ela tem no quadro da Jornada. A barra embaixo e o percentual ao lado do nome
  mostram a parte daquela fase no total de clientes da unidade. Clicar numa fase
  abre a lista dos clientes.
- **Indicadores** do período escolhido no topo (**Hoje**, **Mês** ou
  **Período**): sem agendamento (com a lista de quem está há mais tempo
  parado), tratamento (em tratamento, aguardando iniciar, quem fechou,
  revisões e refações) e a clínica (cadeira ocupada e horas ociosas,
  atendimentos, faltas, satisfação e qualidade). Os números com seta abrem a
  lista.
- **Desempenho por dentista:** atendimentos, procedimentos aprovados na
  qualidade, planos esperando você, refações em aberto e satisfação.

O painel não mostra valores em dinheiro. O Gerente da unidade também vê o
painel; cada ação continua sendo de quem já podia fazê-la.

**Pedir à recepção** *(desde a 0.502.0)*. Quem marca horário é a Recepção. Por
isso, nas filas e nas listas do painel, onde o cliente está sem horário, o
Coordenador e o Gerente veem **Pedir à recepção** em vez de **Agendar**: as
recepcionistas da unidade recebem um aviso (*"Pedido de agendamento: nome do
cliente"*, na aba **Agenda** das Notificações) com o tipo de horário, e o aviso abre a Agenda com o cliente e o
tipo já escolhidos. O pedido do mesmo cliente vai uma vez por dia, e o aviso
sai sozinho quando o horário é marcado. Se a unidade não tiver recepcionista
cadastrada, a tela avisa. E quem abre a Agenda por um atalho com o cliente
escolhido, mas não marca horário, vê a frase *"Quem marca o horário é a
Recepção"* em vez de um formulário que não abre. O Admin Master vê o
painel de qualquer unidade (desde a 0.501.1): com a Franqueadora selecionada, a
tela pede para escolher a unidade no seletor do menu lateral.

1. Menu **Atendimento** → **Chamar** o paciente (é você quem chama numa
   avaliação). **A gravação da consulta começa neste clique** — uma faixa
   aparece no rodapé mostrando o tempo correndo — e o sistema já abre o
   **Cockpit de Avaliação** (`/avaliacao/[clientId]`).

   **Como a tela está organizada** *(desde a 0.503.0)*. O roteiro de 8 passos
   recolhidos saiu; tudo fica à vista, em três partes:

   - **No alto, o paciente:** nome, código, fase, se o **consentimento** está
     registrado, os **alertas da anamnese** e a linha **Programas** — se o
     cliente participa do **PPR+** (plano, titular ou dependente, situação),
     do **Empresarial** (com o nome da empresa), se tem caso de **Ortodontia**
     e se é do **Indica +Risos** (embaixador ou indicado). Ao lado, os botões
     **Gravar a consulta**, **Roteiro** (os momentos da consulta, na ordem, e as
     orientações da rede, para consultar) e **Ficha completa**.
   - **No meio, quatro áreas**, a um clique: **Anamnese**, **Exame clínico**
     (ortodontia, controle de qualidade e odontograma), **Fotos e exames** e
     **Plano**. A área feita ganha um ✓; a que falta, um ponto (vermelho
     quando impede o envio). Trocar de área não apaga o que você digitou na
     outra. A tela abre na Anamnese enquanto faltar consentimento ou
     anamnese; depois, no Exame clínico.
   - **Embaixo, a barra de conclusão**, sempre visível: o que já foi feito e o
     que falta (clique num item e a tela abre onde ele se resolve) e o botão
     **Enviar ao Centro de Planejamento**. Só a anamnese impede o envio; o
     resto é lembrete.

   À direita ficam as **Considerações clínicas**, a **Rodada**, o **Resumo do
   cliente** e o **Histórico**.

   **A avaliação se faz só aqui** *(desde a 0.507.0)*. A aba **Clínico** da
   ficha do cliente virou um resumo para consulta, com o botão **Abrir
   avaliação**: consentimento, considerações, fotos e exames, ortodontia, PPR+
   e o envio ao Planejamento não se registram mais pela ficha.
3. **Registrar consentimento** (área **Anamnese**) — obrigatório para **fotos, exames, vídeos e
   anamnese**. **Nada disso é coletado antes** (exigência de LGPD imposta pelo
   sistema). A **gravação de áudio da avaliação e da reavaliação** é a única
   exceção: ela não espera o consentimento, por orientação do jurídico da
   Risarte (decisão de 21/09/2026).
4. Área **Anamnese** → escolher a ficha de anamnese → preencher →
   **Salvar anamnese**. Quando uma resposta pede atenção (uma doença, uma
   alergia, uso de remédio), o topo do prontuário mostra **Alertas da
   anamnese** — a mensagem **e o que foi marcado** (ex.: *"Condição de saúde
   relevante marcada"* com as etiquetas **Diabetes** e **AIDS**; *"Alergia a
   medicamento"* com **Dipirona**, se você escreveu no "Especifique").

> **Escreva no "Especifique".** É esse texto que aparece no alerta e chega ao
> Planner. "Alergia a medicamento" sem dizer qual obriga alguém a perguntar de
> novo ao paciente.

> **Quem vê o alerta:** só quem já pode ler a anamnese — equipe clínica,
> Planner, Gerente da unidade e Dentista. A recepção não vê (dado de saúde).
5. Área **Fotos e exames**: subir fotos, radiografias e exames, ou colar o
   link do escaneamento. **São dois cliques:** escolher os arquivos monta a
   lista; só **Enviar arquivo(s)** salva. Enquanto houver arquivo escolhido e
   não salvo, aparece em âmbar *"Os 3 arquivos escolhidos ainda não foram
   salvos. Clique em …"*, e o navegador pergunta antes de fechar a página.
   Durante o envio, a tela mostra **"Enviando 2 de 5 · nome do arquivo"**, com
   uma barra — vídeo grande pode levar alguns minutos; não feche a tela. O que
   falhar fica na lista para tentar de novo, com o motivo num aviso. *(Desde a
   versão 0.520.0, relato OC-00054: antes o único sinal era o botão dizer
   "Enviando...".)*
5a. **Ortodontia — indicar o tratamento?** No alto da área **Exame clínico**:
   marque **Indicar tratamento ortodôntico para este paciente** e **Salvar
   indicação**. É uma sugestão para o Planner, que define o caso no plano. Não
   indicar também é resposta: nunca impede o envio. O quadro só aparece na
   avaliação (Fase 2) e na reavaliação (Fase 6); fora delas a tela avisa que
   o odontograma é só leitura.

   **PPR+ — sugerir o programa de prevenção?** *(desde a 0.506.0)* Ao lado do
   quadro da ortodontia: marque **Sugerir o PPR+ para este paciente**, escreva
   o que você observou (opcional) e **Salvar sugestão**. A sugestão aparece
   para o **Consultor**, no cockpit da apresentação, e na **ficha do cliente**,
   no painel **Precisa de atenção**, até o cliente entrar no programa. Não é
   venda, não gera aviso no sino e nunca impede o envio. Se o cliente já
   participa, o quadro mostra **Já participa** e não deixa sugerir. Como na
   ortodontia, depois que o Planner finaliza o diagnóstico da rodada a
   sugestão não muda mais; numa nova rodada você sugere de novo.
5b. **Odontograma — o que você encontrou em cada dente** (desde a 0.335.0, na
   área **Exame clínico**; a própria tela traz os quatro passos escritos acima
   do desenho). Toque no dente (ou em
   vários, ou escolha uma **região** — sextante, arcada…), escolha as
   **faces** (para cárie, restauração…) ou deixe sem face (ausente, coroa,
   canal…), escolha a **situação** e **Sugerir**. A lista só oferece o que cabe:
   com face, só situações de face; o sistema avisa se um dos dentes não tem a
   face escolhida (ex.: Oclusal num incisivo). **A sua marca é uma SUGESTÃO**
   (fica tracejada): quem define é o Planner. Enquanto ele não decidiu, dá
   para **Desfazer** em *Minhas sugestões esperando o Planner*. Na
   reavaliação, o desenho já vem com o que estava definido: sugira só o que
   mudou — inclusive **Sugerir retirar** uma marca que não vale mais. Quando
   o Planner **finaliza**, você recebe **um aviso** com o resumo (quantas
   aceitas, ajustadas e rejeitadas). ⚠️ **Rodada finalizada fica trancada**:
   as considerações, fotos e exames dela não se editam nem se apagam mais (os
   botões de lápis e lixeira somem). O que você registrar depois entra numa
   rodada nova, com o título **"Registros após o diagnóstico"**.
6. **Enviar ao Centro de Planejamento**, na barra de baixo. O sistema **para a gravação, espera
   o áudio ser salvo na ficha e só então envia** — o Planner recebe o caso já
   com o áudio. É também o que encerra o atendimento, **seja quem for que
   tenha chamado** o paciente.

> **A avaliação termina AQUI, no cockpit — não no Atendimento** (relatos
> OC-00085 e OC-00086, 27/09/2026). No painel de Atendimento, o cartão de uma
> avaliação ou reavaliação em andamento tem **Abrir avaliação**, e não
> **Concluir**: concluir por lá encerrava a consulta sem avaliação nenhuma, e
> o envio pelo cockpit deixava o áudio gravando.
>
> **Avaliação interrompida** (o paciente passou mal, precisou sair): no cartão,
> menu **…** → **Encerrar sem enviar**, com o **motivo** (obrigatório). O
> atendimento fecha, a gravação é salva, e o paciente continua aguardando o
> envio ao Planejamento, para terminar depois. O motivo fica no histórico do
> agendamento, na ficha. Só quem chamou (ou o Admin) pode encerrar assim.
>
> **O áudio não foi salvo?** Se a gravação falhar ao ser salva, o envio **não
> acontece** e o sistema avisa. Clique em Enviar de novo para enviar sem o
> áudio — é uma decisão sua, não um acidente.

**Segunda tarefa — aprovar plano.**

*Onde ver se há plano esperando por você* (qualquer um dos três serve):

- **Início** → cartão **Planos aguardando sua aprovação** (só aparece quando
  há algum) → **Abrir**. Ele leva a **Planos de Tratamento**, já filtrado.
- Menu **Planos de Tratamento** → filtro **Aguardando aprovação** → **Ficha**
  na linha do cliente.
- **Sino** → aviso **Plano aguardando aprovação** → **Abrir**.

Por qualquer um deles, o prontuário do cliente abre **direto na aba Plano**.

*Como aprovar:*

1. Na aba **Plano**, as opções de tratamento já aparecem **abertas** enquanto
   o plano aguarda a sua aprovação (se alguma estiver recolhida, clique na
   setinha ao lado do nome).
2. Em cada opção, confira os procedimentos, o **odontograma da opção** (quando há
   procedimento por dente) e **Atendimentos e sequência**, que já vem aberto: a
   ordem dos atendimentos, as sessões de cada um e o tempo de cadeira, só para
   ler. Para pedir mudança, escreva nas **Considerações** e reprove a opção. No
   fim de cada opção ficam o campo **Considerações** e os botões **Aprovar opção**
   e **Reprovar opção**.
3. Decida **todas** as opções — cada uma precisa da sua decisão.
4. Com todas decididas e **pelo menos uma aprovada**, o plano fica
   **Liberado para apresentar** e o Planner envia ao Comercial. Se **todas**
   forem reprovadas, volta ao Planner para revisão.

> **"Liberado" não é "vendido"** *(desde a 0.409.0)*. O selo do plano diz
> **Liberado para apresentar** (antes dizia "Aprovado") e o de cada opção,
> **Liberada para apresentar**: o Coordenador liberou o plano para o Comercial
> apresentar. **Aprovado pelo cliente é o contrato assinado** — só então a
> opção ganha o selo **Comprada pelo cliente** (ver a seção 6.5). O botão do
> Coordenador continua se chamando **Aprovar opção**.

> **Reprovar exige considerações escritas** — o sistema não deixa reprovar em
> branco (migração 0042). É o que orienta o Planner a corrigir.

> **Abriu a aba Plano e não há botão de aprovar?** Um destes três: o Planner
> **ainda não enviou** o plano para aprovação (a situação do plano não diz
> "Aguardando aprovação do Coordenador"); o plano **já foi avaliado**; ou você
> está em **outra unidade** que não a do cliente (confira no alto do menu).

**Terceira tarefa — abrir um plano complementar** (desde a versão 0.389.0).
Quando o cliente **já está em tratamento** (Fase 5) e precisa de algo que não
contratou — por exemplo, espera os meses do enxerto e quer adiantar outra
etapa —, abra a ficha → aba **Plano** → **Abrir plano complementar**. Escreva
as **informações clínicas** (o que viu, o que indica e por quê) e confirme. O
cliente **não muda de fase**, e o plano vendido **continua valendo**.

1. Os Planners recebem o aviso **"Plano COMPLEMENTAR para montar"**. O botão
   aparece quando o cliente tem um plano **vendido** (negociação aceita), mesmo
   que a situação do plano não tenha sido marcada à mão (desde a versão 0.392.0).
2. O Planner monta e envia: você recebe **"Plano COMPLEMENTAR aguardando
   aprovação"** e aprova como qualquer plano (opção por opção).
3. Aprovado, o Consultor Comercial apresenta o complemento ao cliente, negocia
   e fecha a venda dele (desde a versão 0.391.0). O cliente segue na Fase 5 o
   tempo todo, e a venda original continua valendo.

> **Um complemento por vez.** Enquanto um estiver em montagem ou aprovação, o
> botão diz que é preciso aprová-lo antes de abrir outro. Depois de aprovado,
> pode haver outros ao longo do tratamento (Complemento 1, 2…).

> **Onde ver.** Na aba **Plano**, uma faixa violeta mostra o **plano vendido**
> e os **complementos**, cada um com a situação (clique para abrir). Na
> **Jornada**, o cartão do cliente ganha a etiqueta **"Complemento 1 ·
> aguardando aprovação"** (ou a situação do momento).

**Cuidado:** você vê **o total** de cada opção, não o preço item a item. Isso é
proposital: sua aprovação é clínica, não comercial. Desde a 0.336.0 vale
também na **Apresentação** (antes ela mostrava o preço de cada item ao
Coordenador). Cada item mostra **o dente ou a região** onde acontece.

> **A faixa atrapalhando? Mova ou encolha.** Ela aparece no **canto de baixo à
> direita**. Arraste pela **alça** (o pontilhado à esquerda) para onde preferir,
> ou clique no **tracinho** para encolhê-la a uma etiqueta pequena com o tempo.
> O sistema lembra onde você deixou, **neste computador**, para a próxima
> consulta. O que ela **não** faz é fechar: enquanto grava, o ponto vermelho e o
> tempo continuam à vista — é o que garante que ninguém seja gravado sem saber.

> **Esqueceu de apertar "Chamar"? O sistema resolve (v0.272.0).** Se você for
> direto para a ficha e começar a trabalhar, o **primeiro registro** — a
> gravação, a anamnese, uma foto ou uma consideração — já coloca o paciente
> como **Em atendimento**. E quando você **Enviar ao Centro de Planejamento**
> (ou **Concluir a reavaliação**), o atendimento é **encerrado** sozinho.
>
> Duas coisas que ele **não** faz, de propósito: **abrir a ficha não chama
> ninguém** (olhar não é atender), e quem **não passou pela recepção** continua
> fora — é o check-in que move a fase do cliente na jornada, e pular esse passo
> esconderia a passagem.

> **A gravação cuida de si mesma.** Ela **começa** quando você chama o paciente
> para uma avaliação ou reavaliação e **para** quando você envia ao
> Planejamento, conclui a reavaliação ou encerra sem enviar — não existe mais o
> risco de esquecer de ligar ou de desligar. E se a avaliação for enviada por
> **outra pessoa** ou em **outra aba**, a gravação percebe em até um minuto
> que o paciente mudou de fase, e para e salva sozinha — inclusive a iniciada
> pelo botão **Gravar a consulta** da ficha. A
> faixa do rodapé mostra o tempo e continua lá enquanto você navega: pode abrir
> a anamnese, subir fotos, ver o histórico, que a gravação não é cortada.
>
> **Na primeira vez em cada computador**, o navegador pede permissão para o
> microfone — permita. Se você negar (ou se o microfone estiver desligado), o
> sistema avisa **em destaque** que a consulta não está sendo gravada; ele não
> finge que gravou. Nesse caso, resolva o microfone e use o botão **Gravar a
> consulta**, na tela de avaliação.
>
> **Se o paciente pedir para parar**, use **Parar e salvar** na faixa: o que já
> foi gravado é guardado na ficha, e nada mais é registrado a partir dali.
>
> **Sessões de tratamento, urgências e retornos não são gravados
> automaticamente** — só avaliação e reavaliação, que são as que viram
> transcrição e resumo para o planejamento.

**Terceira tarefa — a reavaliação:** quando o paciente volta para a revisão e
**não precisa de plano novo**, use **Concluir a reavaliação** na mesma tela de
avaliação. Ele vai para o **Acompanhamento** sem passar pelo Planejamento.
Precisando de plano novo, o botão é o mesmo de sempre: **Enviar ao Centro de
Planejamento**.

**Quarta tarefa — o fim de cada plano (desde a 0.467.0).** Você é o
responsável pelo sucesso do tratamento, e o sistema não deixa o cliente ser
esquecido no fim. Quando um plano termina, quem executou responde se o cliente
precisa de reavaliação (ver 6.4). Depois disso, as tarefas aparecem na ficha
do cliente, no painel **Precisa de atenção**, e no seu sino:

- **"Decisão do Coordenador: necessita de reavaliação?"** — quem executou
  respondeu "Não sei". Responda Sim ou Não.
- **"Contatar o cliente e colher o feedback"** — quem executou respondeu
  "Não". Ligue ou mande mensagem e clique **Registrar contato**: como falou,
  se conseguiu falar e o que o cliente disse. Depois, escolha:
  - **Chamar para revisar** → a Recepção agenda a reavaliação;
  - **Aguardar o retorno** → sem outro tratamento em andamento, o cliente vai
    para o **Acompanhamento**, com o retorno sugerido para 6 meses (você pode
    mudar a data);
  - **Precisa de novo planejamento** → sem outro tratamento em andamento, o
    cliente vai para o **Centro de Planejamento**.

  Não atendeu? Registre a tentativa: a tarefa continua aberta. Depois de **3
  tentativas** sem falar com o cliente, dá para encerrar **sem contato** (o
  cliente vai para o Acompanhamento).
- **"Aguardando a reavaliação com o Coordenador"** — a Recepção está agendando
  a consulta. Sem outro tratamento em andamento, o cliente já está na
  **Reavaliação**; com outro tratamento (por exemplo, a ortodontia), a consulta
  acontece **sem mudar a fase**, e concluí-la encerra a tarefa.

Enquanto nada aconteceu, você pode **mudar a resposta** de quem executou
(**Mudar para Sim** ou **Mudar para Não**).

**Uma decisão por cliente (desde a 0.473.0).** O cliente tem **uma** decisão
do fim aberta por vez; a linha diz tudo o que terminou ("Terminou: plano e
venda direta"). As **considerações de quem executou** aparecem na linha —
leia antes da reavaliação. Se o cliente **já tinha horário com você**, a
reavaliação é nele e a linha mostra a data e os dias que faltam; com mais de
30 dias, aparece o aviso e o botão **Pedir reavaliação mais próxima** (a
Recepção é avisada com prioridade). Na reavaliação, cada plano continua com
o seu controle de qualidade.

**O controle de qualidade em cinco níveis (desde a 0.471.0).** Na
reavaliação, você avalia **cada procedimento** do plano que terminou, no
cockpit de avaliação (o botão **Avaliar procedimentos** da ficha leva até
lá). Ele aparece também com o cliente ainda em tratamento, quando outro
tratamento continua.

| Nível | O que acontece |
|---|---|
| **Excelente** | Aprovado; quem executou recebe o aviso |
| **Bom** | Aprovado |
| **Aceitável** | Aprovado |
| **Revisar** | Abre uma sessão de revisão com quem executou (motivo obrigatório) |
| **Refazer** | Reabre o procedimento: o mesmo dentista refaz, outro refaz, ou vai para o próximo plano (motivo obrigatório) |

Com todos os procedimentos em Excelente, Bom ou Aceitável, a tarefa da
reavaliação some sozinha. Na **ortodontia** e na **venda direta**, que não têm
procedimentos de plano para avaliar, use **Registrar reavaliação** na própria
ficha: um nível só, com o motivo quando for Revisar ou Refazer. As avaliações
antigas aparecem como Bom (era Aprovado), Revisar (era Revisão) e Refazer (era
Reprovado).

**No contato com o cliente**, quando conseguir falar, marque também a
**satisfação de 0 a 10** e se o cliente **tem queixa**. Com queixa, o único
próximo passo é **Chamar para revisar**.

**Concluir a reavaliação** pede a **data do retorno** (em branco, o sistema usa
daqui a 6 meses) e avisa a Recepção. O botão recusa enquanto houver
procedimento sem avaliar ou com Revisar/Refazer em aberto: espere a revisão ou
a refação e avalie de novo.

**O abandono de tratamento (desde a 0.474.0).** Quando a Recepção não consegue
reagendar um cliente parado (3 tentativas) ou ele diz que não quer marcar, a
tarefa chega a você: **Possível abandono**. Contate o cliente
(**Registrar contato**). Se ele voltar, basta agendar: a tarefa some. Se não
voltar, clique em **Registrar abandono** e escreva **os riscos clínicos que
você informou ao cliente**, por qual meio (ligação, mensagem, pessoalmente,
carta ou e-mail) e em que data. É a proteção jurídica da clínica: fica no
prontuário, não apaga nada e não muda a venda. Depois disso, o Gerente decide.

**Clientes sem próximo passo.** Na **Jornada**, o botão **Clientes sem próximo
passo** lista quem está na Fase 5 ou 6 **sem horário marcado e sem nenhuma
tarefa aberta**, com o motivo (sessões sem horário, ortodontia suspensa,
plano complementar parado, reavaliação sem horário) e os dias desde a última
atividade. A ortodontia em tratamento protege o cliente da lista; a suspensa,
não. O plano complementar só protege enquanto tem movimento (30 dias, em
Prazos). Em cada linha: **Abrir ficha** ou **Iniciar contato**, que abre a
tarefa de contato com você.

**O cancelamento passa por você (desde a 0.477.0).** Duas tarefas novas na
ficha:

- **Cancelamento: registrar os riscos informados ao cliente.** Quando o plano
  cancelado tem procedimento começado e não terminado, o termo só pode ser
  assinado depois do seu registro: os riscos que você explicou ao cliente, por
  qual meio e em que data. O registro sai impresso no termo.
- **Depois da efetivação:** se o cliente foi para a Reavaliação, você avalia o
  que foi feito (**Registrar reavaliação**, um nível só); se foi para o
  Acompanhamento, você contata o cliente (**Registrar contato**), como no fim
  do tratamento.

### 6.3. Dentista Planner

**Objetivo:** montar plano e orçamento. **Duração:** 75 minutos.

1. Menu **Centro de Planejamento** → a fila vem **priorizada** (apresentação
   comercial mais próxima primeiro).
2. Abra o caso → cockpit em duas colunas: evidências à esquerda, plano à direita.
   No cartão **Anamnese**, os alertas vêm primeiro, dizendo **o que** foi
   marcado (ex.: **Diabetes**, **AIDS**, **Dipirona**); abaixo, a ficha por
   seção, com pergunta e resposta lado a lado e **em vermelho só o que
   disparou alerta** — as outras opções marcadas aparecem em cinza.
2b. **Odontograma — diagnóstico por dente** (desde a 0.335.0; o quadro fica
   acima do plano e já vem aberto quando há sugestão). Para cada sugestão do
   Coordenador: **Aceitar**, **Ajustar** (troca a face ou a situação — a
   sugestão original fica guardada e ligada) ou **Rejeitar** (o motivo é
   recomendado: o Coordenador vai ver). **Aceitar todas** decide a lista de
   uma vez. Você também marca **direto** (toque no dente → faces → situação →
   **Marcar como definido**). Com tudo decidido, **Finalizar diagnóstico** da
   rodada: a partir daí **nada daquela rodada muda** — marcas, considerações,
   fotos e exames ficam trancados. Precisou corrigir depois? Marque de novo: o
   sistema pede o **motivo do adendo** e guarda o original. Enquanto houver
   sugestão pendente ou nenhuma rodada finalizada, o cockpit mostra o aviso
   **"Diagnóstico a definir"** — desde a 0.336.0 o plano pode ser montado,
   mas **o envio para aprovação só passa com o diagnóstico definido**. Na
   fila, o filtro **Com sugestões a definir** e o selo **"N a definir"**
   mostram quem está esperando.
3. **Iniciar plano de tratamento** → escreva o **Diagnóstico**.
4. **Adicionar opção de tratamento** (marque uma como principal).
5. Dentro da opção, **Procedimento** → escolha do catálogo → **Item**. O nome
   e o **preço vêm do catálogo** da unidade e não se digitam — não existe mais
   "item personalizado". Não achou o procedimento? **Sugira à rede** (o link
   fica logo abaixo da lista; veja adiante).
   **Onde o procedimento acontece** (desde a 0.336.0). Depois de escolher o
   procedimento, aparece o lugar, conforme a regra dele:
   - **por dente / face:** toque nos dentes no desenho (e nas faces, se o
     procedimento for de face — "2 faces" pede duas). **Vários dentes viram
     um item por dente** (quantidade 1 cada): o cliente pode aceitar um dente
     e não outro, e a baixa sai no dente certo. O sistema **recusa** o que
     não cabe (face que o dente não tem, nº de faces, dentição, grupo de
     dentes — ex.: selante não se faz em incisivo) e **avisa** quando a
     situação do dente não combina (ex.: restauração num dente marcado como
     ausente; implante num dente que não está ausente nem com extração
     planejada). Com aviso, o item só entra com o **motivo**, que fica à
     vista no item. O que a **mesma opção** já planeja conta: implante no 36
     + reabertura no 36 passa.
   - **por região / arcada:** escolha a região (sextante, hemiarco…) ou a
     arcada (superior, inferior, as duas).
   - **sem marcação** (consulta, exame…): como sempre, com quantidade.
   Cada opção tem o **Odontograma desta opção**: o diagnóstico em azul/cinza
   e, em **vermelho**, o que ela planeja. Itens lançados antes desta versão
   aparecem com **"sem dente — indique antes de enviar"**: remova e lance de
   novo com o lugar.
5b. **Grupo** (desde a 0.350.0) — para lançar de uma vez procedimentos que
   andam juntos (ex.: **exodontia + implante**, **canal + restauração**). Ao
   lado de **Procedimento**, clique em **Grupo** → escolha o grupo → toque nos
   dentes **uma vez só**: cada dente recebe todos os procedimentos de dente do
   grupo. Se algum é de **face**, escolha as faces dele ali mesmo; se é de
   **região**, escolha a região. A lista **Vai entrar no plano** mostra cada
   item, dente a dente, com o preço do catálogo, e o botão diz quantos itens
   vão entrar (**Lançar 4 itens**). Entram todos ou nenhum.
   - Cada procedimento vira um **item normal** do plano: preço do catálogo,
     sessões do protocolo, a mesma regra do dente (inclusive o aviso de
     situação e o motivo). Dá para editar ou remover um item sem mexer nos
     outros.
   - O item mostra a etiqueta com o **nome do grupo** de onde veio. O
     orçamento, a apresentação e a negociação continuam **item a item**, como
     sempre — o grupo é ferramenta de quem planeja.
   - **A ordem do grupo importa:** o procedimento que prepara o dente vem
     antes. Na exodontia + implante, o implante entra sem aviso porque a
     extração do mesmo dente já está planejada.
   - Procedimento do grupo que não está no catálogo da unidade (ou foi
     desativado) **fica de fora**, e a tela diz qual.
6. Classifique o **pilar** (1 dos 6) → **Salvar pilar**.
7. Clique em **Prioridades** e defina a de cada procedimento:
   - **Um clique** em **Alta**, **Média** ou **Baixa** preenche as três notas
     (Alta = 4·4·4; Média = 3·3·3; Baixa = 2·2·2). Para outra combinação, abra
     **Ajustar notas** e dê Gravidade, Urgência e Tendência de 1 a 5.
   - **A lista salva sozinha** e nada muda de lugar enquanto você trabalha. Ao
     clicar em **Concluir**, os cartões voltam ordenados pela prioridade.
   - **O mesmo procedimento** ainda sem nota, em outro dente ou em outra opção,
     recebe a mesma nota com a marca **Repetida**. Se você corrigir a origem, a
     repetida acompanha. Clicar nela confirma a nota e tira a marca. Uma nota que
     você deu nunca é trocada pela repetição.
   - O procedimento lançado depois já entra com a nota de um igual do plano.
8. Monte e **confirme** os **Atendimentos e sequência** de cada opção (botão no
   alto do cockpit) — veja abaixo.
9. **Enviar para aprovação do Coordenador**. O banco confere: diagnóstico por
   dente **finalizado** e sem sugestão pendente, o **dente ou região** de cada
   procedimento que se marca na boca, a **prioridade de todos os procedimentos de
   todas as opções** (a tela diz quantos faltam) e a **sequência confirmada** de
   todas as opções. ⚠️ **O preço de cada item congela
   no envio**, pelo preço do catálogo daquele dia (se houve reajuste durante
   o planejamento, vale o do dia do envio).
10. Liberado (o selo diz **Liberado para apresentar**), **Enviar ao Comercial**.

**Plano enviado ou aprovado não se edita** (desde a 0.336.0 o banco recusa
por qualquer caminho; o antigo "Reabrir para edição" saiu). Para mudar:
**Criar nova versão** — ela copia tudo, inclusive os dentes e os atendimentos, e nasce como
"Plano v2" em rascunho. Enquanto a v2 não for aprovada, a v1 **continua
valendo** (é ela que o Comercial apresenta); quando a v2 é aprovada, a v1
fica **substituída**, guardada para consulta. Procedimento que não combina
mais com o diagnóstico de hoje não é copiado — a tela avisa quantos ficaram
de fora.

**Plano com a venda cancelada** (desde a versão 0.388.0). O plano fica
guardado como registro do que foi vendido, com o aviso vermelho **"A venda
deste plano foi cancelada"**. Para o cliente comprar de novo, **crie uma nova
versão**: o **Enviar ao Comercial** recusa o plano da venda cancelada. A versão
nova nasce com o aviso **"Este cliente teve uma venda cancelada"**, que mostra
a venda, a data e o motivo — e o Consultor vê o mesmo aviso na negociação.

**Plano complementar** (desde a versão 0.389.0). Quando o cliente já está em
tratamento (Fase 5), o **Coordenador Clínico** pode abrir um **plano
complementar** — um plano novo, separado, só com o que se acrescenta. Você
recebe o aviso **"Plano COMPLEMENTAR para montar"** com as informações
clínicas do Coordenador. Na ficha → aba **Plano**, a faixa violeta leva ao
complemento (o plano vendido continua aberto por padrão). Monte como qualquer
plano, confirme os **Atendimentos e sequência** no cockpit e **envie para
aprovação** — no complemento o envio funciona com o cliente na Fase 5. O plano
vendido não muda e não é substituído.

**Atendimentos e sequência** — é onde você diz **como o tratamento vai ser
executado**: o que é feito no mesmo horário, em que ordem e por quem. O botão
fica no alto do cockpit, mostra **Configurado** ou **Pendente** e vale para o
**plano selecionado** na tela.

- **Uma aba por opção do plano** (a principal primeiro). Cada opção tem a sua
  configuração, e **todas** precisam estar confirmadas para enviar.
- Cada linha mostra o **dente e as faces, ou a região**, e a **prioridade**.
- **Ordem:** arraste o cartão, use as setas ou digite a **posição** no número
  do cartão. Com as notas de prioridade preenchidas, **Ordenar por prioridade**
  sugere a ordem; depois é só ajustar.
- **No mesmo horário:** marque as sessões e clique em **Juntar no mesmo
  atendimento**. **Separar** tira a sessão do atendimento.
- **Tempo do atendimento:** quando o cartão tem mais de uma sessão, digite o
  **total** que ele leva de verdade — dez sessões de 60 minutos no mesmo horário
  não levam 600 — e o sistema **reparte entre as sessões**. Dá para acertar uma
  sessão isolada depois, no campo dela.
- **Profissional** de cada sessão, na lista ao lado dela.
- **Salva sozinho:** a tela muda na hora e o rodapé diz **Salvando…** e **Tudo
  salvo**. Se aparecer **Não salvou**, clique para tentar de novo.
- **Confirmar sequência:** revise e clique, opção por opção, mesmo que a ordem
  sugerida esteja boa. **Sem isso o plano não vai para o Coordenador.** Se entrar
  ou sair um procedimento, ou mudar a quantidade ou o número de sessões, a opção
  volta a ficar **Pendente**.
- **Botão no fim da página** (desde a 0.421.0, relato OC-00154): perto do
  botão de envio, **Abrir Atendimentos e sequência** abre a janela sem subir a
  página. Na ficha do cliente, ele leva ao Cockpit de Planejamento com a
  janela já aberta.
- **Confirmar não tranca** (relato OC-00157): depois de confirmada, a
  sequência ainda se arruma — arrastar, juntar e separar — até você **enviar
  ao Coordenador**. Desde a 0.418.0 a própria tela diz isso ao lado de
  "Sequência confirmada".
- **Opção sem procedimento não tem sequência** (relato OC-00152): a proposta
  ortodôntica é um anexo da opção, não um procedimento. Uma opção só com ela
  não abre **Atendimentos e sequência** e trava o envio — inclua o
  procedimento de **Ortodontia** nela. Desde a 0.418.0 o aviso perto do botão
  de envio diz exatamente isso.
- **Depois de enviar, a sequência tranca**, como o resto do plano. Para mudar,
  crie uma nova versão: ela leva os atendimentos e a sequência junto, e você
  confirma de novo.
- **O tempo que você monta aqui vale em todas as telas:** o resumo do plano, a
  aprovação, a negociação e a apresentação ao cliente mostram os atendimentos, as
  sessões e o tempo desta sequência. Até você confirmar, o número aparece como
  **estimativa**.

> **As sessões do tratamento saem do que o cliente comprou.** Quando o
> tratamento começa, o sistema cria as sessões da **opção comprada** (principal
> ou alternativa), só dos **procedimentos que ele levou** e **na sequência que
> você confirmou**. Numa compra parcial, o que ficou de fora não vira sessão.
> **Plano só aprovado não tem sessão:** a aba Sessões & Procedimentos fica sem
> os procedimentos dele até a venda.

**Cuidados:** o sistema exige procedimentos lançados em cada opção para enviar;
plano de tratamento **não tem acréscimo** (o preço vem do orçamento aprovado);
depois de enviado ou aprovado o plano fica em leitura — para mudar, use
**Criar nova versão**, que passa por nova aprovação.

**Procedimento que não está no catálogo — sugira à rede.** Desde a versão
0.330.0 o Planner não cadastra procedimento e não lança item livre: o
orçamento usa só o catálogo da rede, com o preço dele. Quando o caso pede algo
que não está lá:

1. Clique em **Sugira à rede** (no plano, abaixo da lista de procedimentos) ou
   em **Sugerir novo procedimento** (em **Procedimentos**).
2. Preencha **nome**, **especialidade**, **pilar**, **quantidade de
   sessões**, **tempo total** (opcional) e a **justificativa** — por que a
   rede deve ter esse procedimento.
3. **Enviar à rede.** A sugestão ganha um código (`SP-`) e o Admin Master
   recebe o aviso no sino.
4. Acompanhe em **Procedimentos → Sugestões de novos procedimentos**. O Admin
   pode **pedir mais informações** (você recebe o aviso; clique em
   **Responder à rede**, escreva a resposta e, se quiser, corrija os campos),
   **recusar** (com o motivo) ou **aprovar** — aprovar já cadastra o
   procedimento no catálogo, com o preço que ele definir, e as sessões que você
   sugeriu viram o protocolo. A partir daí ele aparece na lista do plano.

Se o nome já existe no catálogo, o sistema recusa a sugestão e manda escolher
na lista. **As sessões de um procedimento que já existe** você mesmo ajusta:
em **Procedimentos**, no **relógio** (Protocolo de sessões) da linha do
procedimento — a mudança vale direto para a rede. O **tempo de cadeira** do
procedimento é a **soma das sessões da rede**, e é ele que a **Precificação**
usa para o custo da cadeira *(desde a 0.530.1, o sistema mantém essa soma
sozinho: salvar o cadastro do procedimento não apaga mais o tempo; antes,
salvar o cadastro logo depois do protocolo deixava o procedimento "sem tempo de
cadeira" na Precificação)*.

**Como ler a lista de Procedimentos** (versão 0.331.0). Os procedimentos vêm
em **blocos por especialidade**, cada um com a quantidade; clique no título
para abrir ou fechar (os botões **Abrir todos** e **Fechar todos** ficam no
alto). Cada procedimento é um cartão com **uma linha de resumo**:

- **preço** (ou "sem preço") e o **tempo** / as sessões;
- **sobra** — quanto fica do preço depois do material do kit e do maior
  repasse entre os níveis. Em vermelho quando é negativa. Não é a margem
  completa: cadeira, imposto e taxa estão na **Precificação**;
- **uso** — em quantos planos ele entrou nos últimos 90 dias;
- **falta …** (amarelo) — o que ainda falta para ele estar pronto para o
  orçamento: preço, tempo, pilar ou repasse. **Completo** (verde) quando não
  falta nada. O botão **Só os com pendência** mostra apenas os incompletos.

Clique no cartão para ver os detalhes (faixa de preço, repasse, repasse por
nível, kits, sessões, histórico e os botões de editar); abre um por vez. Os
**inativos** ficam numa seção própria no fim da lista, em cinza e riscados,
com o botão **Reativar** à vista — eles não aparecem no orçamento nem na venda.

**Especialidades** (Procedimentos → Especialidades). A especialidade
**Ortodontia** tem o selo **usada pelas Metas**: é por ela que as metas de
ortodontia acham os procedimentos de orto. Ao **renomear** ou **excluir**,
aparece um aviso com a lista do que para de achar (versão 0.398.0).
Desativar não afeta as metas.

**O repasse ao dentista em R$ ou em %** (versão 0.352.0). No cartão aberto, a
linha **Repasse** mostra o valor e quanto ele é do preço padrão — por exemplo,
*R$ 150,00 (30% do preço)* — e o **Repasse por nível** mostra o mesmo par para
cada nível (*Júnior: R$ 50,00 · 8,2%*). Quem cadastra (o Admin Master) digita
**o valor ou o percentual**, no cadastro do procedimento ou no **Editar** do
repasse por nível: digitou um, o outro aparece ao lado, calculado sobre o
preço padrão. O que fica gravado é sempre o **valor em R$** (regra da rede: o
repasse é valor fixo). Por isso, **se o preço mudar depois, o repasse continua
o mesmo e o percentual muda** — um reajuste de preço não aumenta o repasse de
ninguém sem alguém decidir. Sem preço padrão, o campo de percentual fica
apagado (não há sobre o que calcular).

**Procedimento "Sem repasse"** *(desde a 0.417.0)*. No formulário, embaixo do
repasse, a caixa **Sem repasse** marca o procedimento que **não paga o
dentista de propósito** (a consulta de avaliação, por exemplo). Marcado, ele
não aparece como pendência em Financeiro → Repasses nem entra no relatório de
repasse, e os valores do cadastro e os por nível deixam de valer para ele. Na
lista, a linha Repasse mostra *sem repasse*. Só o Admin Master grava.

**O repasse também sobre o preço mínimo** (versão 0.355.0). Quando o
procedimento tem **Preço mínimo**, a linha mostra os dois percentuais — por
exemplo, *R$ 7,50 (5% do preço · 6,82% no mínimo)* — e cada nível também
(*Júnior: R$ 7,50 · 5% do preço · 6,82% no mínimo*). No formulário, embaixo do
par R$ ⇄ %, aparece *"No preço mínimo (R$ 110,00): 6,82%"*. Como o repasse é
fixo, o percentual no mínimo é sempre o maior: é o peso do repasse no pior
caso, quando o procedimento sai pelo menor preço.

**O preço mínimo do procedimento trava a negociação** (versão 0.356.0). Se o
desconto do Comercial deixar um procedimento abaixo do **Preço mínimo**, a
negociação fica **aguardando autorização** do Gerente, como o desconto acima
do teto. Duas regras:

- Se a **unidade tem preço próprio menor** que o mínimo da rede, vale o preço
  dela — só o desconto abaixo disso pede autorização.
- O procedimento lançado por um **grupo com preço de pacote ou com mínimo
  próprio** segue a regra do grupo, não a do procedimento. Grupo sem desconto
  e sem mínimo não muda nada: vale o mínimo do procedimento.

**O preço dentro da faixa** *(desde a 0.416.0)*. O **preço máximo** do
procedimento passou a valer: o preço padrão, o preço da unidade e o preço
agendado não podem passar dele (*"O preço passa do máximo do procedimento…"*).
Na **venda direta**, ao salvar as condições, o desconto que deixa um
procedimento abaixo do **mínimo** — ou o acréscimo que passa do **máximo** — é
recusado com o nome do procedimento e os valores. Como na negociação, vale o
menor entre o mínimo e o preço da unidade (a unidade com preço próprio abaixo
do mínimo já decidiu aquele preço). A negociação não aceita acréscimo, então
nela o máximo só depende do preço da unidade.

**Na venda direta, o preço é sempre o do catálogo** *(desde a 0.425.0)*. Ao
lançar, o sistema confere cada procedimento: o preço tem de ser o do catálogo
da unidade (ou o da rede, se a unidade não tem preço próprio), o procedimento
tem de estar liberado para a venda direta pela sua função, e o desconto do
programa só vale para cliente do Empresarial ou do PPR+. Se o preço mudou
enquanto a tela estava aberta (um reajuste aplicado, por exemplo), aparece
*"O preço de um procedimento mudou desde que a tela abriu. Atualize a página e
lance de novo."* Depois de lançada, o valor da venda só muda pelas condições
(desconto e acréscimo), nunca à mão.

**Assistente virtual no procedimento** (versão 0.403.1). Na lista, a
etiqueta **Assistente virtual** marca o que a futura assistente de atendimento
pelo WhatsApp **pode oferecer** ao paciente. Abra o cartão (setinha) para ver
o quadro **Assistente virtual**: se ela pode oferecer, o **papel** (avaliação
de quem é novo, consulta de quem já é cliente ou urgência) e o **nome que o
paciente vê**. **Só o Admin Master muda** (botão **Alterar**); o Planner vê. A
assistente nunca informa preço de tratamento — só o da avaliação e o da
consulta. Já vêm marcadas a **Consulta odontológica inicial** (avaliação de
quem é novo) e a **Consulta odontológica** (quem já é cliente); as duas
**urgências** ela reconhece e passa para a equipe. **Urgência nunca entra no
rol** *(desde a 0.414.0)*: com o papel "Urgência", a caixa "pode oferecer"
some e o sistema recusa a combinação.

**Comissão em massa** *(Precificação; desde a 0.414.0)*. Preencha **um** dos
dois campos: o valor em R$ **ou** o percentual. O que fica gravado é sempre o
valor em R$, como no cadastro do procedimento: o percentual é calculado sobre
o **preço padrão de cada procedimento** do escopo (10% num procedimento de
R$ 400,00 grava R$ 40,00; num de R$ 150,00, R$ 15,00). Só o procedimento sem
preço padrão guarda o percentual. O histórico de cada procedimento diz o
valor gravado e de qual percentual ele veio.

**Grupos de procedimentos** (versão 0.350.0). Em **Procedimentos → Grupos**,
o Planner e o Admin Master montam os grupos que o plano oferece no botão
**Grupo**. Os grupos valem para a **rede inteira**.

1. **Novo grupo** → dê um **nome** (ex.: "Implante + prótese sobre
   implante") e, se quiser, uma descrição de quando usar.
2. Escolha os procedimentos **na ordem em que entram no plano** — o que
   prepara o dente vem antes. As setas mudam a ordem; o **×** tira da lista.
   Um grupo junta de 2 a 30 procedimentos, sem repetir.
3. A **quantidade** vale para procedimento que não se marca no dente
   (consulta, exame…). Procedimento de dente entra **uma vez por dente**
   escolhido no plano.
4. **Criar grupo.** O cartão do grupo mostra o **Preço do pacote** — o total
   pelo preço padrão da rede, um de cada.

**Preço do pacote — desconto ou acréscimo** (versão 0.353.0). Quem define é o
**Admin Master** (o Planner vê o preço, mas não muda — como no catálogo). No
cartão do grupo, **Definir preço e mínimo** (ou **Alterar**): escolha
*Desconto* ou *Acréscimo* e digite **o percentual ou o total do pacote** — o
outro aparece sozinho (ex.: R$ 1.400,00 por R$ 1.260,00 = 10% de desconto).
**Salvar preço do pacote** grava o **percentual**; apagar o percentual volta
cada item ao preço do catálogo.

**De onde sai o desconto** (versão 0.360.0). No mesmo lugar, escolha:

- **Um pouco de cada** — o mesmo percentual em todos (como era).
- **De um procedimento só** — escolha o procedimento e digite o **total do
  pacote**: o desconto inteiro sai dele, e os outros ficam pelo preço de
  tabela (ex.: canal R$ 950,00 + restauração R$ 450,00 por R$ 1.260,00,
  tirando só do canal = canal R$ 810,00).
- **Escolher o preço de cada um** — digite o preço de cada procedimento no
  pacote; o percentual de cada um aparece ao lado.

A tela mostra a prévia antes de salvar, e o cartão do grupo mostra **Sai
de: …**. Fica gravado o percentual de cada procedimento, então continua
valendo para qualquer número de dentes. O desconto não pode passar do preço
do procedimento (a tela avisa "não fecha"). Editar o grupo (ou usar
**Vincular a grupo**) mantém o percentual de quem fica; quem sai e volta
perde o seu.

**Preço mínimo do pacote** (versão 0.354.0), no mesmo lugar e também só do
Admin Master: digite o **% da tabela ou o total mínimo** (ex.: 85% de R$
1.400,00 = R$ 1.190,00). Ele **trava a negociação**: se o desconto do Comercial
deixar o pacote abaixo do mínimo, a negociação fica **aguardando autorização**
do Gerente, como o desconto acima do teto. O mínimo não pode ficar acima do
preço do pacote (a tela não deixa salvar). Em branco = sem mínimo.

**Repasse ao dentista no pacote** (versão 0.354.0). Abra a linha no cartão do
grupo: cada procedimento com o preço **no pacote** e o repasse de cada nível,
em R$ e em % desse preço, mais o total do pacote. Quando o grupo tem **preço
mínimo**, aparece a coluna **Mínimo** e o percentual também sobre ele (versão
0.355.0) — por exemplo, *R$ 100,00 · 11,7% do pacote · 12,38% no mínimo*. É o
mesmo repasse do cadastro do procedimento, na unidade em que você está; em
vermelho, o que ainda não tem repasse. Como o repasse é fixo, o desconto do
pacote **aumenta** o percentual.

**Vincular um procedimento a um grupo sem abrir o grupo** (versão 0.354.0).
No cartão aberto do procedimento (em **Procedimentos**), a linha **Grupos:**
mostra em quais grupos ele está. **Vincular a grupo** abre a lista: marcar põe
o procedimento no **fim** do grupo, com quantidade 1 (a ordem e a quantidade
se ajustam no editor do grupo); desmarcar tira. Um grupo precisa de pelo menos
2 procedimentos — para desfazer um grupo, inative ou exclua o grupo.

- **No plano,** cada procedimento lançado pelo botão **Grupo** entra com o
  preço do catálogo da unidade **já ajustado** pelo percentual — por isso vale
  para qualquer número de dentes. O item mostra *"1 × R$ 855,00 (de ~~R$
  950,00~~, pacote)"* e a opção mostra a linha **Pacote …: de … por …**. O
  diálogo do botão **Grupo** já mostra o total do pacote antes de lançar.
- **O preço vale no ENVIO para aprovação:** se o Admin mudar o percentual
  antes do envio, o plano pega o novo; depois de enviado, não muda mais.
- Procedimento lançado à mão (sem o botão Grupo) fica com o preço do
  catálogo, mesmo que esteja num grupo.
- O **repasse ao dentista não muda** (é valor fixo): o desconto do pacote sai
  da margem da clínica. O Comercial negocia a partir do preço do pacote, com
  o desconto e o teto de sempre.

**Inativar** tira o grupo do plano; o que já foi lançado não muda.
**Excluir** só funciona com grupo que nunca foi usado num plano — usado, o
sistema pede para inativar. Procedimento desativado no catálogo aparece
riscado no grupo e não entra no plano; edite o grupo para tirá-lo. E um
procedimento que está num grupo não pode ser excluído do catálogo: tire do
grupo antes (ou desative).

**Quando faltar informação para planejar**, não devolva o caso em silêncio: use
**Devolver ao Coordenador**, na aba Plano, e escreva o que falta (foto, exame,
consideração). Escolha **Conversão Clínica** quando for só dado faltando, ou
**Reavaliação** quando o caso precisar ser examinado de novo. O Coordenador
recebe o aviso com o seu motivo — sem ele, o caso volta igual.

> **Desde a 0.341.2 esse aviso chega de verdade.** Antes, o sistema mudava a
> fase, mas o recado com o motivo não era entregue (AP58). Se aparecer o
> alerta *"o recado com o motivo não foi entregue"*, o caso voltou mesmo assim:
> avise o Coordenador pelo chat.

### 6.4. Dentista (executor)

**Objetivo:** executar e registrar. **Duração:** 40 minutos.

Seu menu é diferente: **não tem Jornada**, e tem **Meu Dia** e **Minha Agenda**.

**Meus repasses** *(desde a 0.420.0)*. No menu **Repasses** você confere o que
vai receber. Cada unidade em que você atende tem o seu relatório. Ele aparece
quando quem responde pela equipe conferiu e enviou — o sino avisa.

1. Abra o relatório: o seu **nível** na unidade e, para cada procedimento, a
   **data de finalização**, o **procedimento**, o **cliente**, o **valor** e o
   link **ver atendimento**.
2. Está tudo certo? **Aprovar tudo** → **Confirmar e enviar**.
3. Algo errado? Marque **Contestar** na linha, escolha o motivo (*valor
   diferente do combinado*, *não fui eu que fiz* ou *outro*) e **explique** — é
   obrigatório. Depois **Enviar minha resposta**.
4. **O que você não contestar fica aprovado** e liberado para pagamento, mesmo
   com outra linha em discussão. A tela mostra quantos e quanto antes de você
   confirmar; depois de enviar, não dá para desfazer.
5. Faltou um procedimento? Escreva em **Está faltando algum procedimento neste
   relatório?**. Se proceder, ele entra no seu próximo relatório.

- **Prazo: 5 dias úteis.** Você recebe um lembrete no 3º. O sistema **não
  aprova por você**: sem a sua resposta, o pagamento não é liberado.
- A resposta à sua contestação aparece na própria linha. Se discordar e
  **contestar de novo**, a decisão passa ao Financeiro da Franqueadora, que
  conversa com a unidade e com você antes de decidir *(desde a 0.436.0)*. A
  decisão vem com uma **Orientação do Financeiro**, na própria linha.
- **Valor novo proposto pelo Financeiro** *(desde a 0.436.0)*: se o Financeiro
  decidir pagar outro valor, a linha volta para você com **Aceitar R$ …** ou
  **Não concordo**. O valor novo só vale quando você aceita. Se não concordar
  (explicar é obrigatório), volta **uma última vez** ao Financeiro, e a decisão
  dele passa a ser final.
- **Procedimento adiado** *(desde a 0.436.0)*: quando um procedimento volta no
  relatório seguinte, a linha diz de qual relatório veio e, se foi decisão do
  Financeiro, o motivo e a orientação.
- Você só vê os **seus** relatórios.
- **O pagamento** *(desde a 0.422.0)*: o repasse é pago no **dia 15**. O que
  você aprovou até o dia 10 entra no pagamento do mesmo mês; depois disso, no
  do mês seguinte. O relatório mostra **Pagamento programado para** a data e,
  depois, **Pago em** — e o sino avisa nos dois momentos. Um procedimento
  ainda em análise é pago à parte, quando for resolvido.
- **Desconto por falha** *(desde a 0.432.0)*: quando quem responde pela equipe
  confirma falha sua num procedimento já pago, o valor volta como **linha
  negativa** no seu próximo relatório, com o motivo — o sino avisa. Você pode
  contestar como qualquer linha. Refazer o seu próprio procedimento não gera
  desconto (você não recebe de novo). Se o desconto passar do repasse do
  pagamento, o resto vai para o relatório seguinte; se consumir tudo, o
  pagamento aparece como **Compensado pelo desconto**.
- **O gráfico do seu repasse** *(desde a 0.434.0)*: no alto de Meus repasses,
  os últimos 12 meses, somando todas as unidades em que você atende, já com
  os descontos. Você vê o seu repasse; a produção (os valores de venda) fica
  com o Financeiro e o Gerente.

**No Meu Dia (desde a 0.480.0)**, além da produção, dois quadros do fim do
tratamento no período escolhido: **Clientes satisfeitos** (quantos % deram nota
9 ou 10 no contato do Coordenador, e quantos tiveram queixa) e **Suas notas
técnicas** (quantos % dos seus procedimentos avaliados pelo Coordenador foram
aprovados, com a contagem de Excelente, Bom, Aceitável, Revisar e Refazer).

1. **Meu Dia** → seus atendimentos.
2. **Atendimento** → **Chamar**.
3. Ficha do paciente → aba **Desenvolvimento Clínico** → descreva o que foi
   feito. **Espere aparecer "Salvo às…"**.
4. **Concluir atendimento** → marque o que foi feito; o que não foi volta para
   "a agendar", com motivo.

> **O botão de concluir só libera depois da anotação.** Não é travamento: é a
> regra de que atendimento sem registro não encerra.

> **Depois de concluir, você continua na ficha** (de propósito: ainda pode
> faltar a prescrição ou o atestado). O aviso "Atendimento concluído" traz o
> botão **Voltar ao Atendimento**, para chamar o próximo com um toque (desde a
> versão 0.495.0, relato OC-00191).

**Prescrição, atestado e outros documentos.** Na ficha, bloco **Documentos** →
**Novo documento**: escolha o tipo (e um modelo, se houver), escreva e clique
em **Emitir e imprimir**. A versão para imprimir ou salvar em PDF abre numa aba
nova. **Na Prescrição não há campo de título** (desde a 0.495.0, relato
OC-00192): o cabeçalho impresso já diz "PRESCRIÇÃO", e todos os remédios saem
com a mesma letra. Escreva um remédio por bloco: nome e dose na 1ª linha, como
tomar na 2ª. Na lista da ficha, ela aparece como "Prescrição", com a data. Os
outros tipos (atestado, declaração, orientações) continuam com título.

**Os procedimentos do cliente na ficha (desde a 0.418.0, relatos
OC-00172/OC-00173).** Na aba **Sessões & Procedimentos** você vê a lista dos
procedimentos do plano aprovado, com as sessões de cada um — **sem os
valores**, que continuam fora da sua função. Até a 0.417.0 a lista aparecia
**vazia (0/0)** para o dentista, com o tempo de cadeira preenchido ao lado: era
defeito, não falta de venda.

**Atendimento iniciado antes do dia marcado.** Se a recepção registrou a
chegada e você chamou hoje um paciente cujo horário era de **outro dia**, o
**Desenvolvimento Clínico** mostra os procedimentos **daquele atendimento**
para dar baixa (o cartão do Atendimento diz "Marcado para …"). Até a 0.417.0
a ficha procurava só o atendimento com data de hoje e não mostrava nada.

**O que acontece automaticamente ao concluir:** o material do kit **baixa do
estoque** e, quando a sessão concluída é a **última do procedimento**, o
repasse do procedimento é apurado. Você não digita nada disso.

**A pergunta do fim do plano (desde a 0.467.0).** Quando a sessão que você
concluiu é a **última de um plano** (o plano original, um complemento ou uma
venda direta), abre na hora uma janela: *"Este cliente necessita de consulta de
reavaliação com o Coordenador Clínico?"*. Ela **não fecha sem resposta**:

- **Sim** → a Recepção agenda a reavaliação com o Coordenador.
- **Não** → o Coordenador liga ou manda mensagem para o cliente e registra como
  foi.
- **Não sei** → o Coordenador decide.

A mesma pergunta fica na ficha do cliente, no painel **Precisa de atenção**, e
no sino, até alguém responder. Se o plano tiver um procedimento marcado como
**reavaliação obrigatória** (prótese, implante, reabilitação…), a pergunta não
aparece: a reavaliação já fica pedida. O Coordenador pode mudar a sua
resposta enquanto o próximo passo não aconteceu. A revisão e a refação pedidas
pelo controle de qualidade **não** repetem a pergunta.

**Uma decisão por cliente (desde a 0.473.0, relato OC-00185).**

- **Uma só.** Se o cliente terminou mais de uma coisa (por exemplo, o plano e
  uma venda direta), a janela diz tudo o que terminou e você responde **uma
  vez**. O que terminar depois, enquanto a decisão está aberta, **entra nela**
  — mesmo que você já tenha respondido.
- **Venda direta só depois de fechada.** Uma venda direta ainda em aberto
  (sem termo assinado ou pagamento confirmado) não abre a pergunta.
- **Pelo Atendimento ou pela ficha.** Concluindo pela ficha, a janela abre
  igual; e abre de novo sempre que você entra na ficha com a decisão
  pendente.
- **Considerações para o Coordenador.** No **Sim** e no **Não sei**, escreva
  o que o Coordenador deve olhar com mais atenção (pelo menos 10 letras). No
  **Não**, é opcional. O Coordenador lê, mas não edita.
- **O cliente já tem horário com o Coordenador?** A janela mostra a data, a
  hora e quantos dias faltam. Respondendo **Sim**, a reavaliação fica **nesse
  horário** — a Recepção não marca outro. Se faltam **mais de 30 dias**, a
  janela avisa e pede para escolher: **manter** o horário ou **pedir uma
  reavaliação mais próxima** (a Recepção é avisada com prioridade).

> **O kit do atendimento e o mês fechado** (desde a 0.458.0, relato OC-00181).
> O kit de atendimento (gorro, babador) é baixado no **dia do atendimento**.
> Se esse mês **já foi fechado** no Financeiro — um atendimento antigo que só
> está sendo concluído agora —, a baixa entra no **dia de hoje**, e o motivo
> guarda a data original. A **apresentação comercial não consome o kit** (o
> cliente não senta na cadeira). Antes, concluir um atendimento de mês fechado
> dava só *"Não foi possível atualizar o atendimento"*; se algum mês fechado
> ainda barrar, a tela agora diz *"O mês deste lançamento já está fechado no
> Financeiro"*.
>
> **Desde a 0.491.0 (relato OC-00186) isso vale para todos.** Até a 0.490.0 o
> desvio para o dia de hoje só acontecia quando quem concluía tinha acesso ao
> Financeiro (Admin, Gerente): o **dentista e o Coordenador** continuavam
> recebendo *"Não foi possível concluir o atendimento"* num atendimento de mês
> fechado. A tela do Desenvolvimento Clínico também passou a dizer quando é o
> mês fechado.

**O repasse é por procedimento, não por sessão** (desde a versão 0.386.0).
Um procedimento de 3 sessões entra no repasse **uma vez**, com o valor da
tabela, quando as 3 estiverem concluídas — antes disso, nada aparece em
Repasses. Se o plano tem o mesmo procedimento em dois dentes, cada dente conta
quando as sessões dele terminam. O repasse vai para quem concluiu a **última
sessão**, na data dela. Sessão de **revisão** não gera repasse, e um
procedimento **refeito** não é pago de novo.

**Venda cancelada no meio do procedimento** *(desde a 0.430.0)*. Quando o
Gerente cancela a venda, as sessões que ainda não foram feitas são canceladas
— e o procedimento interrompido é pago **pelo que foi feito, proporcional às
sessões concluídas**: fez 2 de 3, recebe 2/3 do repasse do procedimento. Vai
para quem concluiu a última sessão feita, na data dela. Em **Financeiro →
Repasses** a linha mostra *"pago em parte: 2 de 3 sessões (venda cancelada)"*.
Se nenhuma sessão do procedimento foi feita, não há repasse.

**O dente de cada sessão e o odontograma do atendimento (desde a 0.339.0).**

- Cada sessão mostra **onde** é: *"Implante — Dente 46 · Sessão 2 de 3"*,
  *"Selante — 16 (O)"*. Vale na lista de sessões da ficha, no atendimento de
  hoje e na tela **Atendimento**.
- Na aba **Desenvolvimento Clínico**, durante o atendimento, aparece o
  **Odontograma do atendimento**: em **azul** o que já foi feito (com o
  símbolo), em **vermelho** o que falta do tratamento e o achado que pede
  tratamento.
- **Viu algo novo na boca?** Toque no dente, escolha a face e a situação e
  clique **Sugerir**. A sugestão fica presa a esta sessão e vai para o
  Planner decidir (aceitar, ajustar ou rejeitar). Durante o atendimento só se
  **sugere marca nova** — retirar uma marca continua com o Planner. Enquanto
  ninguém decidiu, **Desfazer** apaga a sua sugestão.

> **Quando o procedimento passa a contar como feito:** na **última** sessão
> daquele dente. Um implante de 3 sessões só vira implante no desenho quando a
> 3ª é concluída (decisão do dono, H1). E o feito **resolve o achado** do mesmo
> lugar: a restauração na face O do 16 tira do vermelho a cárie da face O do
> 16, que fica no histórico como **"tratado em …"** (H2). Nada é apagado: o
> desenho é recalculado a cada vez — se uma sessão voltar a pendente, o efeito
> sai sozinho.

**A evolução tranca (desde a 0.340.0, decisão do dono J1).** Enquanto o
atendimento está aberto, escreva e corrija à vontade. **Concluiu o
atendimento, a anotação tranca** (a anotação sem atendimento tranca no fim do
dia em que foi escrita). Para corrigir depois: botão **Adendo** na própria
anotação → o que corrigir + o **motivo** → **Registrar adendo**. O adendo
aparece logo abaixo da original, com o seu nome e a data; a original não muda
e não some. O mesmo vale para os **documentos clínicos**: emitido, não muda —
errou, emita outro.

**Quem conclui o atendimento:** quem atendeu — quem **chamou** o paciente
(ou, se ninguém chamou pelo painel, o profissional do agendamento). Outro
dentista da unidade não conclui o atendimento de um colega (até a 0.339.0 o
banco deixava, quando ninguém tinha chamado — corrigido).

### 6.5. Consultor Comercial

**Objetivo:** negociar e fechar. **Duração:** 60 minutos.

**Tarefa 1 — Enquanto a apresentação ainda não aconteceu**

Na coluna **A apresentar** (desde a 0.421.0, relato OC-00169), quem **já
chegou** à clínica vem **em cima**, pela hora da chegada; depois, os que têm
apresentação marcada, da **mais próxima** para a mais distante; por último,
quem está **sem agendamento**. Os filtros no alto da coluna — **Todos · Hoje ·
Próximos 3 dias · Sem agendamento** — mostram só o que você pede ("Hoje" e
"Próximos 3 dias" incluem quem já está na clínica). O quadro se atualiza
sozinho a cada 45 segundos.

Cada cartão mostra:

- **quando é a apresentação** e com quem — ou, em **vermelho**, *"Sem
  apresentação marcada"*, que é o caso que trava o funil;
- o selo verde **Confirmado** quando a Recepção confirmou a presença do
  cliente (na Agenda ou no Atendimento). **Sem o selo**, a apresentação está
  marcada mas ninguém confirmou ainda — vale uma mensagem antes;
- **quantas tentativas** já houve e **o que aconteceu da última vez**;
- o **valor da negociação**, como está **salvo**. Quando a negociação foi
  devolvida ao Centro de Planejamento e o plano voltou reaprovado, o valor ao
  lado vem com o selo âmbar **"rodada anterior · falta salvar"** *(desde a
  0.527.0)*: é o valor da rodada antiga. Abra a negociação, revise e
  **salve** — só então o cartão passa a mostrar o valor novo.

Quando o cliente não comparece, pede para remarcar, ou você fala com ele sem
conseguir remarcar: **Registrar acontecimento**. Escolha o tipo, escreva o que
houve, e pronto — entra no *Histórico do funil* com data, hora e o seu nome.

> **O tipo é o que faz o sistema contar.** É por ele que o cartão diz *"3ª
> tentativa · 2 não comparecimentos"*. Se tudo fosse texto livre, ninguém
> saberia quais casos mais falham.

**Quando não há mais o que tentar: Marcar como perdido** (ou *cancelado*), com o
motivo — que é obrigatório.

> ⚠️ **Isso move o cliente para o Acompanhamento (Fase 7)** e o marca como
> **inativo**. Não é um efeito colateral: é o objetivo.
>
> Enquanto ele ficasse parado na Fase 4, a recepção **não conseguiria nem
> agendar uma reavaliação** se ele ligasse meses depois — só uma apresentação
> comercial ou uma urgência. Na Fase 7 ele volta a ser agendável pelo caminho
> certo. Ver [Fluxo 4](#fluxo-4--o-cliente-que-volta-depois-de-perdido).
>
> **Nada se perde:** o caso continua no *Histórico* do Comercial, com o motivo,
> a data e quem marcou, e a passagem de fase fica registrada na jornada.

**Registro não se apaga.** Errou? Registre outro corrigindo — o histórico é a
memória do caso, e memória que se reescreve não serve de prova.

**Precisa de uma nova data?** Botão **Pedir agendamento**: o aviso vai para a
**Recepção da unidade do cliente**, que tem a agenda e o telefone dele. Escreva
o motivo — é o que ela vai usar ao ligar. Enquanto ela não marcar, o cartão
mostra *"Aguardando a Recepção agendar"*. **Um pedido por dia por cliente:**
clicar de novo não gera um segundo aviso.

Quando a Recepção marcar, **o cartão mostra sozinho** e o histórico ganha a
linha *"Apresentação remarcada para …"*.

**O cockpit do caso (`/comercial/[clientId]`), desde a 0.382.0.** No alto fica
o **Próximo passo**, uma frase que diz o que fazer agora, e o **caminho da
venda** em quatro etapas: **1. Apresentação**, **2. Negociação e aceite**,
**3. Contrato** e **4. Pagamento**. Cada etapa mostra se já foi feita (✓ verde),
se é a da vez (contorno dourado) ou se vem depois. Clicar numa etapa abre a aba
dela. Abaixo, quatro abas:

| Aba | O que tem |
|---|---|
| **Apresentação** | O registro da apresentação (quando ela ainda não aconteceu), o link do Meet, o link da gravação, o **resumo** e as suas considerações |
| **Negociação** | O painel da negociação: o que o cliente aprovou, como vai pagar, o aceite |
| **Fechamento** | O resumo do que vai no contrato, o envio para assinatura, **quem já assinou e quem falta**, e os três passos (contrato, cobrança, pagamento) |
| **Cliente** | Os planos do cliente com a situação de cada um e as pendências |

O cockpit **abre sozinho na aba da vez**: na Negociação enquanto você negocia,
no Fechamento depois do aceite. O que você digitou numa aba **não se perde**
ao trocar de aba, mas só fica gravado quando você salva.

**PPR+ sugerido pelo Coordenador** *(desde a 0.506.0)*. Quando o Coordenador
sugeriu o PPR+ na avaliação e o cliente ainda não participa, o cockpit mostra
uma faixa verde com a rodada, a data, quem sugeriu e a observação. Ofereça o
programa pelo botão **Oferecer PPR+**, no alto. A faixa some quando o cliente
entra no programa ou quando o Coordenador desfaz a sugestão.

**Depois da venda fechada** (desde a 0.418.0, relato OC-00171), o cliente já
está no Início de Tratamento e o cockpit **mostra o que foi feito**: a faixa
marca a negociação aceita, o contrato e o pagamento como feitos, abre no
**Fechamento** com "Venda concluída!" e diz **de que jeito o contrato foi dado
como assinado** — pela assinatura digital ou **marcado à mão** (papel), com a
data. A Negociação fica só para leitura. Até a 0.417.0 a faixa dizia "Ainda
não salva" e "Depois do aceite" para uma venda fechada, e parecia que o
cliente tinha pulado etapas.

> **Marcar "Contrato assinado" à mão exige o papel** (desde a 0.421.0, relato
> OC-00171; decisão do dono). É para o contrato assinado **no papel**: ao
> marcar, abre a janela **Contrato assinado no papel** — escolha a **foto ou o
> PDF** do contrato assinado (até 10 MB) e clique **Anexar e marcar como
> assinado**. Sem o arquivo, o sistema responde *"Para marcar o contrato à
> mão, anexe a foto ou o PDF do contrato assinado"* e não marca. O papel fica
> em **Ver o papel assinado**, no Fechamento, e na aba **Documentos** do
> paciente (**Contratos assinados no papel**). Desmarcar continua livre. Pela
> assinatura digital, o contrato continua marcando sozinho.

**Terminou de apresentar? Clique em Finalizar apresentação** (desde a
v0.512.0). Enquanto a apresentação está acontecendo, a aba **Apresentação** do
cliente mostra o botão **Finalizar apresentação** ao lado de *Salvar
apresentação*. Um clique faz três coisas: salva o que está na tela, leva o
cartão para **Apresentados** e tira o cliente de **Em atendimento** na tela da
recepção. Você fica livre para chamar o próximo, **sem esperar o aceite** — o
cliente pode levar dias para decidir, e o lugar não fica preso com ele.

**Para finalizar, o resumo tem de estar preenchido, sempre.** Sem ele o
sistema responde *"Escreva o resumo da apresentação antes de finalizar"* e
nada muda. Vale também pelo quadro do Comercial: o item do menu do cartão
(antes *Marcar como apresentado*, agora **Finalizar apresentação**) recusa com
*"Falta o resumo da apresentação. Abra o cliente, escreva o resumo na aba
Apresentação e finalize por lá."* Follow-up, Cancelado e Perdido não pedem o
resumo.

**O resumo da apresentação é obrigatório para o aceite** (0.382.0): sem ele,
o **aceite do cliente não é registrado** — o sistema responde *"Escreva o
resumo da apresentação antes de registrar o aceite"*.

**O contrato pode ser enviado sem o resumo** (0.383.0), para quando ele é
assinado na hora da negociação. O resumo vai na **Cláusula 12ª** do contrato:
se já estiver escrito no envio, aparece lá; se não estiver, o contrato diz que
ele *"não estava registrado até a data da assinatura"*. Nesse caso a aba
Fechamento mostra um aviso amarelo antes do botão de envio — escreva o resumo
antes de enviar, se der tempo.

Depois do aceite, o resumo pode ser **corrigido, mas não apagado**: ele é o
registro do que o cliente ouviu e aceitou.

**Quem assinou e quem falta.** Quando o contrato vai pela assinatura digital, a
aba **Fechamento** mostra o número do pacote, a situação e duas listas:
**Assinaram** (com dia e hora) e **Faltam** (com *Pendente* ou *Abriu o link*),
na ordem em que a ZapSign chama: cliente, testemunhas, representante da Risarte.
A tela se atualiza sozinha enquanto alguém ainda precisa assinar. Quando todos
assinam, **"Contrato assinado" marca sozinho**: não precisa clicar. Marque à
mão só se o contrato foi assinado no papel. Quem não tem a permissão *Ver
pacotes e documentos* vê um aviso no lugar das listas.

**Tarefa 2 — Negociar e fechar**

> No alto de **O que o cliente aprovou** aparece o tamanho do tratamento, como
> *"6 atendimentos · 19 sessões · 7h15 de cadeira"*. O número muda na hora quando
> você desmarca um procedimento. **Atendimentos e sequência**, logo abaixo, mostra
> o que acontece em cada atendimento, só para ler. A ficha do cliente, aba
> **Plano**, mostra a mesma sequência. Se aparecer a palavra **estimativa**, o
> Planner ainda não definiu a ordem: o número pode mudar.

1. Menu **Comercial** → seu funil → abra o caso (`/comercial/[clientId]`).
2. Aba **Apresentação**: escreva o **resumo** e clique em **Salvar
   apresentação**.
3. Aba **Negociação**: escolha a **forma de pagamento** → **Salvar
   negociação** → **Cliente aceitou** (o botão só habilita depois de salvar).
4. Aba **Fechamento**: **Enviar para assinatura** (ou **Imprimir orçamento
   para assinar**). Acompanhe quem assinou ali mesmo. Depois, o pagamento:
   veja **O pagamento no Fechamento**, logo abaixo. O contrato mandado pela aba Documentos da ficha,
   com a negociação já aceita, também fecha a venda *(desde a 0.485.0)*. Se um
   contrato já foi assinado por um pacote que não marcou a venda, o aviso
   "Este documento já foi assinado por todos" traz **Usar este pacote no
   fechamento**: o contrato fica marcado sem o paciente assinar de novo.
   Desde a 0.483.0 o envio e a situação da
   assinatura aparecem também para o Consultor e o Assistente Comercial que
   moram na Franqueadora, nas unidades do acesso deles (antes a tela dizia
   *"A situação da assinatura digital não aparece para a sua função"*).

> **A regra de ouro:** só é venda com os dois. O banco recusa receber dinheiro
> de venda não fechada.

**O pagamento no Fechamento** *(desde a 0.509.0)*. Os passos **Cobrança
emitida** e **Pagamento confirmado** funcionam de dois jeitos:

- **Quando quem confirma é o Asaas** (contrato novo, unidade pronta para cobrar
  pelo Asaas, parcela em Pix, boleto ou cartão): os dois passos **não têm
  botão**. A cobrança criada no Asaas marca "Cobrança emitida", e o pagamento
  que cai marca "Pagamento confirmado" e conclui a venda. Você envia o link em
  **Cobranças da venda**, logo abaixo do Fechamento.
- **Nos outros casos** (unidade sem Asaas, contrato antigo, depósito, valor
  zerado): você marca à mão, como antes.

Se a unidade **ainda não cria a cobrança sozinha**, o quadro **Cobranças da
venda** mostra *"Sem cobrança: gere na ficha"* e um aviso azul com o link
**Abrir a ficha**. Com o contrato assinado, abra a ficha do cliente, aba
**Financeiro**, e clique em **Gerar cobrança no Asaas** na parcela. Depois a
cobrança aparece no quadro, com os botões de enviar o link.

Recebeu de outro jeito (o paciente pagou fora do link)? Na ficha, aba
Financeiro, marque a parcela como **Já cobrada fora do riSZon**. O Admin Master
ainda consegue marcar "Pagamento confirmado" à mão.

**O cartão no contrato** *(desde a 0.509.0)*. No contrato novo, a parcela em
**Cartão** é cobrada pelo **link do Asaas**, como na venda direta. O **Cartão
parcelado na maquininha** saiu da lista do contrato novo: use **Cartão
parcelado pelo Asaas**. Contrato assinado antes, na maquininha, continua igual
até a última parcela. À vista (1×) o contrato segue só com Pix ou depósito.

**A entrada do contrato** *(desde a 0.510.0)*. No contrato novo, em **Entrada +
parcelas**, o campo **Como a entrada é paga** deixa escolher **Pix**, **Boleto**
ou **Cartão de crédito à vista (link do Asaas)**. Sem escolher, a entrada é paga
do mesmo jeito das parcelas. No **Cartão parcelado pelo Asaas** a escolha é
**obrigatória**: o parcelamento do cartão só aceita parcelas iguais, mês a mês,
e a entrada tem outro valor, então ela é cobrada à parte. Sem a escolha, o
**Salvar negociação** avisa e não salva.

**As datas do Cartão parcelado pelo Asaas** *(desde a 0.531.0)*. A **1ª
parcela do cartão vence até o dia 28** do mês, e as outras vencem mês a mês,
no mesmo dia. Se a data escolhida cair no dia 29, 30 ou 31, a lista de
cobranças mostra o aviso em vermelho e o **Salvar negociação** não salva:
escolha uma data **até o dia 28** ou **a partir do dia 1º do mês seguinte**.
A entrada não entra nessa regra (ela é cobrada à parte, pelo meio escolhido).
Em **Personalizar**, só a 1ª parcela do cartão tem data própria: ao mudar a
data dela, as outras parcelas do cartão acompanham sozinhas.

**Contrato antigo que ainda não foi assinado** *(desde a 0.510.0)*. O contrato
aceito antes da 0.509.0 com o cartão na maquininha mostra, em **Cobranças da
venda**, *"Fora do Asaas (balcão)"*. Se ele **ainda não foi assinado, não
recebeu nada, não tem cobrança no Asaas e não está em assinatura**, a aba
**Fechamento** mostra um aviso amarelo e a aba **Negociação** mostra o botão
**Passar para a regra nova (cartão pelo Asaas)**. Ao confirmar:

1. a negociação aceita **volta a ficar aberta** (as cobranças voltam a ser só a
   proposta);
2. o **Cartão de crédito parcelado** (maquininha) vira **Cartão parcelado pelo
   Asaas**, e a entrada, se houver, fica em **cartão à vista**; você pode
   trocá-la para Pix ou boleto;
3. você confere o pagamento, clica em **Salvar negociação** e depois em
   **Cliente aceitou** de novo.

Não dá para voltar à regra antiga. Quem pode: o Consultor, o Gerente da unidade
e o Admin. Contrato já assinado ou com recebimento **não** tem o botão: ele
segue como está até a última parcela.

**Salvar a negociação não é vender** *(desde a 0.407.0; cobrança no aceite desde a 0.409.0)*.
O **Salvar negociação** guarda o parcelamento **proposto** (o que aparece em
**Cobranças**, no painel) **dentro da negociação**. Enquanto ela está aberta —
em negociação, em follow-up, esperando o cliente decidir — ele é só a proposta:

- **nenhuma cobrança existe ainda**: nada aparece em **Recebíveis**, no
  **Fluxo de caixa**, nos painéis, nas Metas nem na aba **Financeiro** da ficha,
  e nada fica "em atraso", mesmo que a data da 1ª parcela passe;
- **não entra na DRE** como receita;
- a opção do plano **não** ganha o selo **Comprada pelo cliente**.

Pode salvar quantas vezes precisar: refazer o parcelamento **não soma a venda
de novo** em lugar nenhum. O **orçamento impresso** mostra a proposta.

**No "Cliente aceitou" as cobranças nascem**, a partir da proposta salva: elas
passam a aparecer no Financeiro (é delas que sai a cobrança emitida antes da
assinatura) e a opção do plano mostra **Aceita — aguardando assinatura**. Se o
valor mudou depois do último salvar, o aceite avisa *"O parcelamento salvo não
soma o valor final"*: clique em **Salvar negociação** e aceite de novo. Se o
cliente pedir para mudar depois do aceite, salvar a negociação de novo devolve as
cobranças (sem dinheiro recebido) para a proposta, até o novo aceite.

**A receita entra na DRE só com a venda fechada** (contrato assinado e
pagamento confirmado), no mês do fechamento — e só então a opção vira
**Comprada pelo cliente**.

**Depois do fechamento, quem agenda é a Recepção.** O cliente passa sozinho
para a fase **Início de Tratamento** na Jornada, e a Recepção recebe o aviso
**"Fechamento! Iniciar tratamento"**, que fica na tela dela até o início ser
agendado (fechar o aviso só adia 15 minutos). Você não precisa agendar nada.
Para conferir se o seu cliente já tem horário, veja o cartão dele na
**Jornada**: ele mostra o próximo agendamento ou, em amarelo, **"Sem
agendamento"**. **Clicar na marca abre a agenda:** no dia do agendamento,
para ver; ou, se não houver horário, a agenda da unidade — e para quem agenda
(Recepção e SDR) já com o **Novo agendamento** aberto e o cliente escolhido. Se
ficar sem horário mais tempo do que devia, avise a Recepção da unidade.

**Cuidado:** desconto acima do teto da unidade fica **aguardando autorização**,
e a cobrança não muda até alguém autorizar. O mesmo vale para o **pacote
abaixo do mínimo** (versão 0.354.0): se o plano tem procedimentos de um grupo
com preço mínimo e o desconto deixa o pacote abaixo dele, o painel avisa
*"Pacote … abaixo do mínimo"* antes de salvar, e o Gerente precisa autorizar.
O mesmo vale para o **preço mínimo de cada procedimento** (versão 0.356.0):
*"<procedimento> abaixo do mínimo"*. O benefício do programa (PPR+,
Empresarial) não conta — é direito do cliente.

**O presente de boas-vindas do Indica +Risos (desde a 0.395.0).** Quando o
cliente chegou por uma **indicação** do Indica +Risos, o painel da negociação
mostra a faixa *"Presente de boas-vindas Indica +Risos: 10% (IND-…) — válido
até dd/mm"*. Ele vale **60 dias depois do comparecimento à avaliação**, **uma
vez só** e **só no primeiro tratamento** (não vale no plano complementar).

- **Salve a negociação** e clique em **Aplicar**. O sistema calcula os 10% sobre
  o que o cliente pagaria (depois do benefício do programa) e mostra a linha
  **★ Presente de boas-vindas Indica +Risos** no resumo. **Tirar** desfaz.
- Depois de aplicar ou tirar, **salve a negociação de novo** para as parcelas
  acompanharem o total novo.
- O presente é **benefício do programa**, por fora da regra comercial: ele
  **não conta no limite de desconto** e não pede autorização do Gerente.
- No **aceite**, o presente fica **usado** e não aparece em outra negociação.
- Fora da validade, a faixa diz *"vencido em dd/mm"*; antes da avaliação, *"vale
  depois da avaliação"*; e o botão não aparece.

**O quadro "Margem da venda"** (embaixo do resumo da negociação e na venda
direta) mostra quanto sobra para a clínica no preço negociado. Desde a versão
0.359.0 ele conta **tudo o que a Precificação conta**: o repasse do dentista,
a **hora de cadeira** (a hora clínica calculada da unidade, desde a 0.362.0, pelos minutos planejados de cada item — na negociação, desde a 0.414.0, pelos minutos da **sequência de sessões montada**, o mesmo total que a tela mostra), o **material e o
laboratório** dos kits e o **imposto + taxa média** sobre o preço — por isso o
desconto corta também o imposto. Na compra parcial, só os itens aceitos
entram *(desde a 0.412.0, isso vale também para o repasse do dentista: o
repasse dos itens que o cliente tirou não entra mais na conta)*. Abaixo da **margem mínima** da unidade o quadro fica amarelo; com
prejuízo, vermelho. É aviso, não bloqueio. **Quando o item ainda não tem
dentista definido**, o repasse dele é estimado pelo **maior valor** entre o
**nível de carreira mais caro** cadastrado para aquele procedimento e o
**repasse padrão** do procedimento (o de quem não tem nível) *(desde a 0.527.0,
na negociação e na venda direta; o padrão entrou na comparação na 0.529.1)* —
antes ele só via o valor do próprio procedimento, e um repasse cadastrado só
por nível entrava como R$ 0,00. Com o dentista
definido, vale o repasse dele. Na conclusão da sessão o repasse de verdade é o
de quem fez; a margem é só a estimativa da venda. Se aparecer *"Não consegui ler os
custos da unidade"*, a margem mostrada conta só o repasse — a real é menor.

**O odontograma na apresentação e no aceite (desde a 0.338.0).**

- **Slide "O seu odontograma":** o desenho da boca do cliente. Azul é o que já
  existe; **vermelho** é o que o plano faz (e o achado que pede tratamento, como
  cárie). Embaixo, a lista por dente: *"16 (O) — Selante"*. O slide **Proposta
  e investimento** também vem por dente.
- **Alternativas:** a apresentação abre **só na opção principal**. Se o plano
  tem outras opções aprovadas, aparece o botão **Mostrar alternativa: …** —
  cada uma entra como um slide com o seu desenho e o seu total. Clicar de novo
  esconde.
- **O que o cliente NÃO vê:** as anotações clínicas do Coordenador (as da
  avaliação) não vão para a apresentação nem para o deck do Gamma — são
  registro interno. O cliente vê o diagnóstico do plano, o odontograma e as
  considerações do planejamento.
- **No aceite:** cada caixinha diz o dente (*"Selante — 16 (O)"*). Ao lado, o
  **Odontograma do aceite**: tocar num dente marca ou desmarca **todos** os
  itens daquele dente. O que ficou de fora aparece em **cinza tracejado**. A
  aprovação parcial continua pedindo o motivo.

**O orçamento impresso.** Depois de **Salvar negociação**, o botão
**Orçamento** (no alto do painel) abre o documento para imprimir ou salvar em
PDF; no fechamento, o mesmo documento está em **Imprimir orçamento para
assinar**. Ele traz o desenho do que foi aceito, os procedimentos por dente, o
total (subtotal, benefício do programa, desconto e, desde a 0.395.0, o
presente de boas-vindas do Indica +Risos), o pagamento, o que ficou de
fora com o motivo, a **validade** e as linhas de assinatura. Quando o plano tem
procedimentos de um **grupo com preço de pacote**, o orçamento e a apresentação
mostram também a linha **Pacote …: de R$ … por R$ …** (versão 0.353.0) — os
procedimentos continuam um a um, já com o preço do pacote.

**O que sai no papel** *(desde a 0.531.0)*. No alto do orçamento, a faixa **O
que sai no papel** tem dois botões: **Odontograma** e **Valor de cada
procedimento**. Clique para tirar (☐) ou pôr de volta (☑) antes de imprimir.
Sem o valor de cada procedimento, a lista sai só com o procedimento, o dente
e as sessões; **o subtotal, os descontos e o total saem sempre**. A faixa não
aparece na impressão, e a escolha não muda nenhum valor.

> **O orçamento lê o que está SALVO**, não o que está na tela. Mudou alguma
> coisa? Salve antes de abrir. Enquanto a negociação estiver aguardando a
> autorização do Gerente, o papel sai com o aviso de que os valores ainda
> podem mudar — não colha assinatura antes.
>
> **Validade:** 15 dias a partir do dia em que foi impresso, salvo se o Admin
> configurou outro prazo para a rede ou para a unidade.
>
> O orçamento impresso é o papel para assinar **no papel**. Pela assinatura
> digital vai o **contrato** com as cláusulas e o resumo da apresentação (ver
> [13d](#13d1-enviar-um-documento-para-o-paciente-assinar-0374)).

**Versão nova do plano durante a negociação.** Se o Planner fizer uma versão
nova do plano e ela for aprovada antes do aceite, a negociação da versão
anterior é **encerrada** com a situação **"Substituída por nova versão do
plano"** — você recomeça na versão nova (o painel já abre nela). Venda já
aceita não muda: o que foi vendido vale.

**Plano complementar** (desde a versão 0.391.0). Quando o cliente já está em
tratamento e o Coordenador aprova um **plano complementar**, você recebe o
aviso **"Plano complementar para apresentar"**, e o quadro do Comercial mostra
a coluna **Complementos**, no começo. O cartão abre o cockpit no **modo
complemento** (a faixa violeta no alto diz isso):

- A aba **Apresentação** é a **do complemento** — link do Meet, gravação e
  resumo próprios. A apresentação da venda original continua guardada como
  estava.
- A aba **Negociação** mostra **só os itens do complemento**, com forma de
  pagamento e parcelas próprias. O resumo da apresentação do complemento é
  exigido para registrar o aceite.
- A aba **Fechamento** fecha a venda do complemento (contrato e pagamento),
  como qualquer venda. O contrato leva os itens e o resumo do complemento.
- O cliente **não muda de fase**: ao fechar, a Recepção recebe **"Complemento
  fechado — agendar"**. O cartão sai da coluna Complementos.
- **As sessões do complemento nascem no fechamento** (desde a versão 0.392.0),
  só dos itens comprados, com a sequência que o Planner montou. Elas aparecem
  na ficha do cliente → **Sessões & Procedimentos**, com o nome **Complemento
  1** (2, 3…), ao lado das do plano original — que continuam iguais. A
  Recepção agenda as duas juntas.
- No modo complemento não há **Devolver ao planejamento** — o cliente está em
  tratamento. Para **sair do modo complemento**, use o link na faixa violeta.

**Venda cancelada e compra de novo** (desde a versão 0.388.0). Cancelada a
venda, o cliente compra de novo por uma **versão nova do plano**, com uma
**negociação nova** — a negociação cancelada não reabre. No alto da negociação
nova aparece o aviso **"Este cliente teve uma venda cancelada"**, com a venda,
a data e o motivo.

> **Você trabalha no funil; a sala de espera é da recepção.** As duas telas se
> falam sozinhas desde a v0.270.0:
>
> | A recepção faz | Você vê / o que acontece |
> |---|---|
> | Recebe o cliente e coloca **em espera** | O cartão mostra **Em espera** e há quantos minutos |
> | — | Você move o cartão para **Acontecendo agora** → o cliente vira **Em atendimento** na tela dela |
> | — | Você clica em **Finalizar apresentação** (na aba Apresentação do cliente ou no menu do cartão; exige o resumo) ou marca **Follow-up** (arrastando o cartão ou pelo item **Iniciar follow-up** do menu dele), **Cancelado** ou **Perdido** → o atendimento é **concluído** sozinho |
> | — | Você registra o **aceite do cliente** sem ter finalizado antes → o atendimento é **concluído** sozinho (rede de segurança, desde a v0.511.0). Se a negociação for reaberta depois, o atendimento não volta |
> | — | A **venda é concluída** (contrato + pagamento confirmados, por você ou pela Assistente) → o atendimento é **concluído** sozinho |
>
> **Follow-up só encerra o que estava acontecendo:** mandar para follow-up um
> cliente que nem foi apresentado não marca a apresentação como feita. E quem
> encerra é **quem chamou o cliente** (ou o Admin): se outra pessoa tentar, o
> sistema avisa e o cartão não muda.
>
> **Um atendimento aberto de cada vez.** Enquanto você tiver um atendimento
> sem concluir, o sistema não deixa chamar outro cliente — é o que mantém a
> sala de espera confiável. A recusa diz **com quem e de quando** é o
> atendimento aberto, e ele aparece em **Em atendimento** na tela da recepção,
> **seja de que dia for** (com o selo *Marcado para…* quando a apresentação
> era de outro dia e foi iniciada antes). Fechar venda em follow-up não
> depende de chamar ninguém: contrato e pagamento não passam pela sala de
> espera.
>
> Por isso o menu **Atendimento** não aparece mais para você: o que você
> precisa saber já está no cartão. O quadro se atualiza sozinho a cada 45
> segundos, então o que a recepção fizer chega até você sem recarregar nada.

> **A sua agenda não é a da unidade.** A apresentação comercial é **online**:
> não ocupa sala nem cadeira, e **não depende de a unidade estar aberta**. Você
> atende várias unidades de onde estiver, e quem manda nos seus horários é a
> **Agenda do Comercial** (Administração → Agenda do Comercial), configurada
> pelo Admin Master ou pela Franqueadora. O padrão da rede é **segunda a sábado,
> das 8h às 20h**; se a sua jornada for outra, peça a configuração própria.
>
> **O que ainda impede uma apresentação:** as suas férias (planejamento anual),
> um fechamento de agenda que inclua você, e um horário em que você já tem outro
> compromisso. Feriado da unidade, não.

**Quando o plano não serve para a negociação** — o paciente pediu algo mais
barato, mudou de ideia sobre o escopo, ou o orçamento não cabe no que ele pode
pagar —, use **Devolver ao Planejamento** e escreva as considerações. O plano
**reabre** para o Planner com o seu texto em destaque, a negociação é encerrada,
e o cliente volta para o **Centro de Planejamento**. É o único jeito de fazer
esse caminho: a fase não se move à mão. **Exceção: plano com a venda
cancelada** (desde a versão 0.388.0). Ele **não reabre** — é o registro do que
foi vendido. O cliente volta ao Centro de Planejamento do mesmo jeito, e o
Planner recebe o aviso para criar uma **versão nova**.

### 6.6. Gerente de Unidade

**Objetivo:** responder pela unidade. **Duração:** 90 minutos (é a função com
mais telas).

**O abandono de tratamento: a sua decisão (desde a 0.474.0).** Quando o
Coordenador registra o abandono de um cliente, a ficha mostra **Abandono
registrado: o Gerente decide**, com os riscos informados. Clique em
**Decidir**:

- **Acompanhamento (Fase 7) com retorno**: o cliente vai para a Fase 7 com a
  data do retorno (sugerida: daqui a 6 meses). As sessões pendentes ficam
  abertas para quando ele voltar. A Recepção e o Coordenador são avisados.
- **Cancelamento formal**: a tarefa continua com você até o termo de
  cancelamento ser aberto (aba **Plano** da ficha), com o acerto financeiro de
  sempre.

Se o cliente agendar antes da sua decisão, a tarefa some sozinha. A lista
**Clientes sem próximo passo** (botão na Jornada) também é sua.

**O Painel do Coordenador também é seu (desde a 0.501.0).** No menu, logo
abaixo do Início: as filas do que espera o Coordenador, os clientes por fase,
quem está sem agendamento, a ocupação da cadeira e o desempenho por dentista
(ver 6.2). Você vê tudo; as ações clínicas continuam com o Coordenador.

**Tarefa parada volta a avisar (desde a 0.480.0).** Toda tarefa do fim do
tratamento (a decisão do dentista, a do Coordenador, a reavaliação sem horário,
o contato, o abandono) que fica parada **3 dias úteis da unidade** avisa de
novo quem responde, e **você também recebe o aviso**. Os dias úteis pulam o fim
de semana e os feriados nacionais, estaduais e da cidade da unidade, menos o
feriado em que a unidade decidiu atender. O prazo muda em **Prazos**.

**Indicadores para as Metas.** Quatro novos, no grupo Clínico e Clientes: taxa
de refação, clientes satisfeitos (nota 9 ou 10), decisões do fim em até 3 dias
úteis e clientes sem próximo passo (a fotografia do dia).

Módulos: Financeiro, Estoque, Compras, Comercial, Relatórios, Planos,
Risartanos, Empresarial.

**O prontuário completo do paciente (desde a 0.340.0, decisão do dono J3).**
Quando o paciente pede os dados dele (LGPD), numa transferência, numa
auditoria ou por ordem judicial: ficha do paciente → aba **Linha do tempo** →
**Prontuário completo** → escolha o **motivo** (em "Outro", escreva qual) →
**Gerar e abrir** → **Imprimir / salvar em PDF**.

- O documento traz: paciente, consentimentos, **todas** as versões da
  anamnese, as avaliações (considerações, diagnóstico por dente com o carimbo
  de quando foi finalizado, **fotos e radiografias impressas**; áudio, vídeo e
  outros arquivos na lista), o odontograma de hoje e o que foi feito, os
  planos (versões), a evolução com os adendos e os documentos emitidos.
- O rodapé diz **quem gerou, quando e por quê**. Cada geração e cada abertura
  ficam registradas. O link vale **24 horas**; depois, gere de novo.
- Só o **Gerente da unidade** e o **Admin Master** geram. O documento é dado
  sensível de saúde: entregue só a quem tem direito.

**Rotinas mensais:**
1. **Fechamento de competência** (`/financeiro/fechamento`) — trava o mês.
   A conferência **não bloqueia**: ela lista pendências e o botão vira "fechar
   mesmo assim". Só a **depreciação não rodada** é alerta grave.
2. **Inventário de estoque** — a diferença encontrada vira ajuste **com motivo**.
3. **Requisição de compra** — a lista vem do que o Estoque aponta em falta.

> **Cuidado central:** no financeiro **nada se apaga**. Lançamento liquidado
> gera um **contra-lançamento** com motivo. Conferir antes de salvar vale mais
> aqui do que em qualquer outra tela.

#### Repasses: as pendências e o "Recalcular" (desde a 0.417.0)

Em **Financeiro → Repasses**, o primeiro quadro é **Pendências do repasse**:
tudo o que foi feito na unidade e ainda não virou repasse com valor, **com o
motivo escrito**. Vale para todos os meses, não só o que está na tela.

| O que aparece | O que quer dizer | O que fazer |
|---|---|---|
| **Apurados com R$ 0,00** — "A tabela já tem valor…" | O procedimento foi concluído antes de o nível do dentista ou o valor da tabela existirem. | **Recalcular** (na linha) ou **Recalcular os zerados que já têm valor** (todos de uma vez). |
| **Apurados com R$ 0,00** — "O dentista está sem nível…" | Falta o nível de carreira do dentista na unidade. | Definir o nível em **Nível no plano de carreira**, na mesma tela, e recalcular. |
| **Apurados com R$ 0,00** — "Não há valor de repasse…" | O nível do dentista não tem valor para aquele procedimento **na data em que ele foi feito**. | Cadastrar o valor com **início até a data do procedimento** e recalcular; ou marcar o procedimento como **Sem repasse** no cadastro. |
| **Em andamento** | Procedimento de várias sessões: mostra quantas foram concluídas. | Nada: entra sozinho quando a última sessão terminar. |
| **Concluídos sem procedimento do catálogo** | Item antigo do plano, escrito em texto livre. O sistema não sabe quanto pagar. | Avisar o Planner; não gera repasse sozinho. |

- **Recalcular só existe para o que saiu com R$ 0,00.** Repasse que já tem
  valor fica congelado: mudar a tabela depois não reescreve o que foi feito.
- O recálculo usa a tabela que vale **na data do procedimento** e fica
  registrado (quem e quando).
- Repasse que já entrou em **fechamento** (os meses fechados pelo caminho
  antigo, até a 0.421.0) não é alterado nem apagado, e uma sessão que já tem
  repasse não pode ser apagada.

#### Relatórios de repasse (desde a 0.419.0)

Em **Financeiro → Análise → Relatórios de repasse** fica a lista do que vai ser
pago a cada dentista. **Um relatório por dentista, por unidade** — quem atende
em duas unidades tem um relatório em cada uma.

**Quem faz o quê.** Quem **gera e ajusta** é o **Financeiro da Franqueadora**
(ele escolhe a unidade em *Trabalhar na clínica*). O **Gerente** e o
**franqueado** acompanham os relatórios da própria unidade. O dentista ainda
não vê o relatório nesta versão.

**Gerar.** Escolha o **mês do relatório**. O quadro mostra, por dentista,
quantos procedimentos com valor estão esperando e quanto somam. Entra tudo o
que foi finalizado **até o último dia do mês escolhido** e ainda não está em
relatório — inclusive o que ficou de meses anteriores. **Gerar relatório** faz
o de um dentista; **Gerar o de todos os dentistas**, o da unidade inteira.

- Procedimento apurado com **R$ 0,00 não entra**: a linha avisa quantos
  ficaram de fora. Resolva em Repasses → Pendências e gere de novo.
- Cada dentista tem **um rascunho por vez**. Gerar de novo **completa** o
  rascunho com o que apareceu depois; nada é duplicado.
- **Um procedimento só entra em um relatório por vez.** O sistema recusa
  qualquer tentativa de colocá-lo em dois.

**O relatório aberto** mostra o número (RP-000001), o dentista, a unidade, o
mês, o **nível do dentista** na hora da geração e, para cada procedimento:
**data de finalização, procedimento, cliente e valor**. O link **ver
atendimento** abre o prontuário do cliente — só para quem já tem acesso a
prontuário; o relatório não dá esse acesso. **Imprimir / salvar em PDF** usa a
impressão do navegador.

**Excluir um procedimento do relatório** (só no rascunho): **Excluir** → escolha
o tipo → escreva o **motivo** (obrigatório) → **Confirmar**.

| Tipo | O que acontece |
|---|---|
| **Adiar** | Sai deste relatório e **volta no próximo**. |
| **Não pagar** | Fica fora de **todos** os relatórios. Aparece no quadro *Fora de vez — "não pagar"*, na lista de relatórios, até alguém clicar **Voltar a pagar** e escrever o motivo. |

**Devolver ao relatório** desfaz a exclusão enquanto o relatório é rascunho.
**Cancelar o rascunho** (com motivo) solta os procedimentos para um novo
relatório; o que estava em "não pagar" continua em "não pagar".

**Quem fez o quê**, no fim da tela, é a linha do tempo do relatório: gerado,
adiado, não pagar, devolvido, cancelado — com a pessoa e a hora.

#### A aprovação do repasse: quem responde pela equipe e o dentista (desde a 0.420.0)

O relatório de repasse só fica liberado para pagar depois de **duas
aprovações**: a de quem responde pela equipe e a do dentista. Tudo acontece
dentro do sistema e fica registrado.

**O caminho.**

| Etapa | Quem age | O que faz |
|---|---|---|
| **Rascunho** | Financeiro da Franqueadora | **Enviar para aprovação** (no relatório) ou **Enviar os rascunhos para aprovação** (todos da unidade, na lista). |
| **Com o aprovador** | Gerente — ou o Coordenador clínico, na unidade sem Gerente | Confere, tira procedimento com motivo se precisar, e **Aprovar e enviar ao dentista**; ou **Devolver ao Financeiro**, com motivo. |
| **Com o dentista** | O dentista | Aprova ou contesta cada procedimento, em **Repasses → Meus repasses**. |
| **Em contestação** | O aprovador | **Responder** a cada linha contestada — ou confirmar **Estou ciente** do valor novo proposto pelo Financeiro. |
| **Com o Financeiro (decisão)** | Financeiro da Franqueadora | **Resolver a divergência**: segue o roteiro (conversa com a unidade e com o dentista) e decide: manter, pagar com outro valor ou tirar do relatório. |
| **Aprovado** | — | Liberado para pagar. |

**Quem aprova no lugar do Gerente.** Unidade **com** Gerente: o Gerente.
Unidade **sem** Gerente: o Coordenador clínico. **Ninguém aprova o próprio
relatório**: quando o relatório é de quem aprovaria (o Coordenador que também
atende), a conferência passa ao **Financeiro da Franqueadora** — e tem de ser
uma pessoa **diferente da que enviou** o relatório (outro Financeiro ou o
Admin Master). O relatório mostra, no alto, quem é o aprovador.

**Para o aprovador (menu Repasses → Para eu aprovar).** A lista mostra os
relatórios da sua equipe; os que esperam você vêm primeiro, marcados
**Conferir** ou **Responder contestação**. O sino avisa quando chega um.

- **Um relatório por vez.** Não existe aprovar vários de uma vez.
- Para tirar um procedimento: **Excluir** → **Adiar** (volta no próximo
  relatório) ou **Não pagar** (fica fora até o Financeiro reverter) → motivo.
- **Você não altera valor.** Se o valor está errado, na contestação escolha
  **Pedir a decisão do Financeiro** e explique.
- Depois de enviado ao dentista, o relatório não é mais ajustado.

**Responder a uma contestação.** Em cada linha contestada aparece o motivo do
dentista. **Responder** → escolha:

| Resposta | O que acontece |
|---|---|
| **Manter** | Volta ao dentista com a sua resposta (obrigatória). O prazo dele recomeça. |
| **Excluir do relatório** | O dentista tem razão: o procedimento sai (adiar ou não pagar), com motivo. |
| **Pedir a decisão do Financeiro** | Vai ao Financeiro da Franqueadora, que decide — é o caminho para corrigir valor. |

Se o dentista **contestar de novo a mesma linha**, ela vai direto ao
Financeiro da Franqueadora. **O Financeiro vai procurar você** antes de decidir
(WhatsApp, ligação ou Chat): é o momento de contar o lado da unidade.

**Valor novo do Financeiro** *(desde a 0.436.0)*. Quando o Financeiro decide
pagar outro valor, a linha volta para você marcada **Valor novo — a unidade
confirma**. **Ver o valor novo** mostra o valor, o motivo e a orientação;
**Estou ciente** (comentário opcional) passa a linha ao dentista, que aceita
ou não. O valor só vale depois do aceite do dentista.

**"O dentista avisou que falta procedimento".** O aviso aparece no alto do
relatório. O relatório **não é reaberto**: se o procedimento procede, ele entra
no próximo relatório do dentista.

**Para o Financeiro da Franqueadora: o roteiro da divergência** *(desde a
0.436.0)*. Na lista de relatórios, a linha diz de quem é a vez e quantos
procedimentos **esperam a sua decisão**. No relatório, **Resolver a
divergência** abre o passo a passo:

1. **Entender:** o que o dentista disse em cada contestação, a resposta da
   unidade e o valor de hoje — tudo no mesmo lugar.
2. **Conversar com a unidade:** quem aprova a equipe (o Gerente; sem Gerente,
   o Coordenador clínico). Os botões **WhatsApp** (abre com uma mensagem pronta
   citando o relatório e o procedimento), **Ligar** e **Chat** ficam ao lado do
   nome. O telefone vem da ficha do Risartano. Depois, **Registrar a conversa**:
   por onde conversou e o que foi combinado — ou **Não consegui contato**, com
   o que tentou.
3. **Conversar com o dentista:** os mesmos botões e o mesmo registro.
4. **Decidir:** só se libera com as duas conversas registradas (o sistema
   recusa sem elas). **Manter o valor**; **Pagar com outro valor** (o valor
   novo vai para a unidade confirmar e para o dentista aceitar — só vale
   depois do aceite); ou **Tirar deste relatório** (**Adiar** volta no próximo
   relatório **com o mesmo valor**; **Não pagar** fica fora). Para mudar o
   valor, use sempre **Pagar com outro valor** — adiar não muda valor.
5. **Orientar:** a **orientação** para a unidade e o dentista é obrigatória e
   vai junto com a decisão: o que foi combinado e como evitar a divergência da
   próxima vez.

Se o dentista **não aceitar** o valor proposto, a linha volta **uma última
vez**: o roteiro recomeça (as conversas de antes ficam visíveis, mas não
contam) e, nessa rodada final, **Pagar com outro valor** grava e libera direto.
O valor antigo fica guardado e aparece riscado. Divergência parada **3 dias
úteis** com o Financeiro: o sino lembra. Depois de enviado, o Financeiro não
mexe mais nas linhas — só decide o que chegar a ele.

**O prazo do dentista: 5 dias úteis** (sábado, domingo e feriado nacional não
contam). No 3º dia útil o dentista recebe um lembrete; vencido o prazo, o
aprovador é avisado. **O sistema nunca aprova sozinho.**

**A parte aprovada já pode ser paga.** Quando o dentista contesta só algumas
linhas, as outras ficam **liberadas para pagar** enquanto a discussão continua.
O relatório mostra quanto já está liberado.

#### O pagamento do repasse pelo relatório (desde a 0.422.0)

O que foi aprovado **por quem responde pela equipe e pelo dentista** vira
**conta a pagar**. Quem gera é o **Financeiro da Franqueadora**.

**Gerar a conta a pagar.**

- **No relatório:** o cartão **Pagamento** mostra quanto está liberado e ainda
  sem conta. **Gerar conta a pagar** cria **uma conta** com todos esses
  procedimentos.
- **Na lista de relatórios:** **Gerar as contas a pagar** faz o mesmo para
  todos os relatórios da unidade que têm algo liberado — uma conta por
  relatório.

A conta nasce em **Financeiro → Contas a pagar**, já aberta (não passa pela
autorização de contas a pagar: o aprovador e o dentista já aprovaram), na conta
**2.1.01**, com o nome do dentista e o número do relatório (RP-000001). Ela
entra no resultado (DRE) pelo **mês do relatório**. O dentista é avisado pelo
sino.

**O vencimento é o dia 15.** O que foi liberado **até o dia 10** vence no dia
15 **do mesmo mês**; o que foi liberado **depois do dia 10**, no dia 15 **do mês
seguinte**. Se a conta for gerada depois do dia 15 que valeria, ela vence no
dia em que foi gerada.

**Pagar.** Em **Contas a pagar**, como qualquer outra conta. Quando a conta
fica **paga**, o relatório mostra **Pago**, com a data, para o Financeiro, para
o aprovador e para o dentista — e o dentista é avisado. Se o pagamento for
**estornado**, o relatório deixa de mostrar "pago".

**Aprovação parcial.** Quando o dentista contesta uma linha, as outras já
podem ir para uma conta. Resolvida a contestação, a linha entra em uma
**segunda conta** do mesmo relatório. O cartão Pagamento lista todas.

**O que o sistema não deixa fazer.**

- Um procedimento **não entra em duas contas**: gerar de novo só leva o que
  ainda não foi.
- Procedimento que está em uma conta **não muda de valor nem sai do
  relatório**.
- Só entra em conta o que está **liberado para pagar**.
- **Ninguém gera a conta do próprio repasse.**
- Conta com pagamento registrado **não se cancela**.

**Cancelar a conta a pagar** (em Contas a pagar, com motivo, só enquanto não
tem pagamento): os procedimentos voltam para **"Liberado — ainda sem conta a
pagar"** e podem ir para uma conta nova. O cancelamento fica na linha do tempo
do relatório.

> **O "Fechar o mês" de Repasses saiu** nesta versão, junto com o **bônus do
> período em percentual** que só ele aplicava. O repasse é pago apenas pelos
> Relatórios de repasse. Os meses já fechados pelo caminho antigo continuam
> como estão. Um bônus, enquanto não houver regra nova, é lançado à mão em
> Contas a pagar, na conta **2.1.02**.
>
#### Falha do dentista: a ocorrência e o desconto (desde a 0.432.0)

Quando um procedimento que **já tem repasse** dá problema, o sistema abre uma
**ocorrência**. O desconto só acontece se quem aprova a equipe decidir que foi
**falha do próprio dentista**.

**Onde a ocorrência nasce.**

| Origem | Quando |
|---|---|
| **Controle de qualidade** | O Coordenador **reprova** um procedimento que já tem repasse. |
| **Venda cancelada** | A venda é cancelada (termo efetivado) e tinha procedimentos com repasse. |
| **À mão** | No relatório de repasse, **Registrar falha** na linha do procedimento, com o que aconteceu (uma reclamação, um acordo de devolução com o cliente). Ao abrir, a tela explica quando usar, quem decide e as saídas possíveis, com exemplos *(desde a 0.436.0)*. |

O sino avisa quem decide e o Financeiro da Franqueadora.

**Quem decide:** o **Gerente** da unidade; sem Gerente, o **Coordenador
clínico**; nunca o próprio dentista. Sem ninguém na unidade, o Financeiro da
Franqueadora. **Uma ocorrência por vez.**

**Decidir** (em **Repasses → Ocorrências de falha** → **Decidir**): escolha
**Foi falha do dentista** ou **Não foi falha do dentista** e escreva o motivo.
A tela diz, antes de confirmar, o que vai acontecer:

| Situação do procedimento | "Foi falha" faz |
|---|---|
| Reprovado para **refazer com o mesmo dentista** | Nada a descontar: ele refaz sem receber de novo. |
| Repasse **já em relatório, em conta a pagar ou pago** | **Desconto** no próximo relatório do dentista: uma linha negativa, com o motivo. |
| Repasse **ainda fora de relatório** | O repasse deixa de ser pago. |

- **Quanto se desconta:** o valor pago pelo procedimento. Você pode descontar
  **menos** (escreva o valor); **nunca mais** do que foi pago.
- **Refeito por outro dentista:** confirmada a falha do primeiro, **quem refez
  recebe** o repasse do procedimento.
- **"Não foi falha"** encerra a ocorrência e nada muda no repasse.
- **Falha não é contestação:** valor errado ou "não fui eu que fiz" é o
  dentista quem contesta, no relatório dele. A falha é para procedimento que
  precisou (ou vai precisar) ser refeito por erro do dentista.
- **Um procedimento só é descontado uma vez.**
- **Ocorrência sem decisão não trava nada.** Depois de 3 dias úteis, quem
  decide recebe um lembrete.

**O desconto no relatório.** A linha negativa entra no próximo relatório do
dentista **junto com repasse** (desconto sozinho não abre relatório) e passa
pelas mesmas aprovações: o dentista vê o motivo e pode contestar. Na
**decisão do Financeiro**, corrigir um desconto é **descontar menos**.

**Na conta a pagar**, o desconto abate o repasse. Se o desconto for **maior**
que o repasse liberado, o que cabe entra agora e **o resto passa para o próximo
relatório**, até zerar. Se o desconto consumir todo o repasse, o pagamento fica
**Compensado pelo desconto**, sem conta a pagar.

#### O histórico do repasse e a evolução de cada dentista (desde a 0.434.0)

Em **Financeiro → Análise → Histórico de repasse** (Financeiro da Franqueadora,
Gerente e franqueado, na unidade em que estão trabalhando). Escolha o período
(**De** e **Até**, até 36 meses; sem escolher, os últimos 12) e clique em
**Ver**.

**Os números.**

| Coluna | O que é |
|---|---|
| **Produção** | O **valor vendido** dos procedimentos: o preço no plano com o desconto da negociação repartido; na venda direta, o valor final do item. Manutenção de **Ortodontia** não tem produção (não se aplica). |
| **Repasse** | O repasse apurado. Fica de fora o que está em "não pagar", "sem repasse" e o que teve falha confirmada antes de entrar em relatório. |
| **Descontos** | As linhas negativas por falha do dentista. |
| **Líquido** | Repasse menos os descontos. |
| **Pago** | O que já foi pago (ou compensado pelo desconto). |
| **A pagar** | O que tem pagamento programado mais o que ainda espera relatório ou aprovação. |

O **mês** é o da **finalização do procedimento** — o mesmo da DRE e do
relatório de repasse. O desconto entra no mês em que a falha foi decidida.

- **Mês a mês:** a unidade inteira em cada mês do período (mês sem repasse
  aparece zerado).
- **Dentistas lado a lado:** cada dentista no período, **em ordem de nome**
  (não é ranking), com o quanto o repasse representa da produção.
- **Baixar planilha:** a mesma tabela, dentista por dentista e mês a mês.

**A evolução de um dentista.** Clique no nome dele: o **gráfico** dos meses do
período, com a **produção** (barra contornada) e o **repasse** (barra cheia)
lado a lado — passe o mouse num mês para ver os valores —, os totais e a tabela
mês a mês. **Imprimir / salvar em PDF** usa a impressão do navegador.

#### Configurar agenda: horário por dia e feriados da unidade (desde a 0.403.0)

Em **Agenda → Configurar agenda**, dois cartões novos no fim da página:

- **Horário por dia da semana.** Cada dia com abertura, fechamento e almoço
  próprios (o almoço é opcional: deixe os dois campos vazios). Enquanto a
  unidade não salvar o dela, segue o **padrão da rede** (o Admin Master
  muda o padrão na Franqueadora). **Voltar ao padrão da rede** desfaz o
  horário próprio.
  ⚠️ **A agenda da equipe ainda usa o horário do primeiro cartão**
  ("Horário de atendimento"). O horário por dia é o que a assistente virtual
  vai informar aos pacientes quando for ligada; ele passará a valer na agenda
  numa próxima etapa.
- **Feriados da unidade (próximos 12 meses).** Os feriados nacionais já vêm
  cadastrados. Em cada um, clique **Vai atender** ou **Não vai**. A mesma
  decisão vale para a agenda da equipe naquele dia. **Para a assistente
  virtual, feriado sem decisão = unidade fechada.** Para cadastrar um feriado
  **da cidade ou do estado** da unidade: data, nome, "Vale para" e
  **Cadastrar**.

**Dados públicos da unidade** — o que se pode dizer a um paciente (nome
público, **link do mapa**, ponto de referência, estacionamento,
acessibilidade, WhatsApp da unidade, idade mínima para atender criança e as
cidades e bairros atendidos) — ficam com o Admin Master, em **Administração →
Clínicas → Dados públicos**.

**O almoço: o da rede vale para quem não definiu o seu** *(desde a 0.414.0)*.
No cartão **Horário de almoço** da unidade, a caixa **Seguir o padrão da
rede** mostra o almoço que a franqueadora definiu. Marcada, a unidade segue a
rede — se a rede mudar o almoço, a unidade muda junto, mesmo tendo horário de
funcionamento próprio. Desmarcada, a unidade escolhe: **Fechar a agenda no
horário de almoço** (com o horário dela) ou deixar sem almoço. Antes, bastava
a unidade ter horário próprio para não seguir o almoço da rede.

#### Planejamento anual: quantas horas a unidade pode trabalhar — e quantas trabalhou

**Onde:** Agenda → **Mais ações** → **Planejamento anual**
(`/agenda/planejamento-anual`). **Quem vê:** a Gerente da unidade e o Admin.

A tela tem duas contas de **horas possíveis**:

- **Horas de funcionamento** — o relógio da unidade. Um dia das 08h às 18h
  vale 10 horas (o almoço, se configurado, sai da conta).
- **Horas de cadeira** — as horas de funcionamento vezes o número de cadeiras
  ativas. Duas cadeiras num dia de 10 horas são 20 horas de cadeira. **É sobre
  elas que a ocupação é calculada.**

**O que aumenta e o que reduz as horas possíveis:**

| Você faz… | Onde | Efeito |
|---|---|---|
| Libera um **horário avulso** | Configurar agenda | **Aumenta.** Num dia que a unidade não abre, vale o horário liberado. Num dia normal, vale só o que passou do horário de sempre (liberar das 18h às 20h soma 2 horas) |
| **Fecha a agenda** da **unidade toda** | Agenda → Fechar agenda | **Reduz** as duas contas, pelo tempo fechado dentro do horário de atendimento |
| **Fecha a agenda** de uma **sala** | Agenda → Fechar agenda | **Reduz só as horas daquela cadeira**; a unidade continua aberta |
| **Fecha a agenda** de um **profissional** | Agenda → Fechar agenda | **Não reduz** — a cadeira continua disponível para outro. Aparece numa linha à parte |
| Decide que um **feriado fecha** | Planejamento anual | **Reduz** o dia inteiro |
| Lança **recesso, férias coletivas, evento, treinamento ou manutenção** | Planejamento anual | **Reduz** os dias do período — os da unidade e os lançados pela **rede** |

O quadro **Como se chega às horas possíveis** mostra essa conta linha por
linha, com o sinal de cada parcela. Se um número parecer errado, é ali que se
confere.

**O outro lado — o que aconteceu na agenda:**

- **Horas agendadas:** tudo o que está marcado na cadeira e não foi cancelado.
- **Horas trabalhadas:** o **tempo marcado na agenda** de cada atendimento
  **concluído**. Não é o relógio entre chamar o paciente e concluir.
- **Ocupação da agenda:** agendadas ÷ horas de cadeira do período inteiro.
- **Ocupação realizada:** trabalhadas ÷ horas de cadeira **dos dias até hoje**.
  Num período que ainda não começou, aparece um traço — não 0%.

> **Atendimento sem desfecho não conta como trabalhado.** Se o dia passou e
> ninguém concluiu o atendimento nem marcou a falta, ele aparece na linha
> *"Dia já passou e ninguém registrou o desfecho"* e a ocupação realizada fica
> menor do que foi de verdade. **Concluir os atendimentos no sistema é o que
> faz esse número dizer a verdade.**

**Ficam fora da ocupação**, e a tela diz quanto foi: os agendamentos
**cancelados** (o horário voltou a ficar livre) e o atendimento **online**,
que não usa cadeira.

**Período:** os campos **De** e **Até**, ou os atalhos *Ano*, *Este mês*,
*Mês passado* e *Do início do ano até hoje*. Com mais de um mês no período,
aparece a tabela **Mês a mês**.

**Três avisos que a própria tela dá:**

1. **Feriado ainda sem decisão conta como dia normal**, porque a agenda aceita
   agendamento nele. Decidir os feriados acerta a conta.
2. **Os dias que já passaram são calculados com o horário e as cadeiras de
   hoje.** O sistema não guarda como a agenda estava configurada no passado.
3. **Unidade sem sala cadastrada** em Configurar agenda usa o número de
   cadeiras da configuração, e a tela avisa. Cadastrar as salas faz o número
   seguir as cadeiras de verdade.

**Evidência:** EV-160 a EV-162; `src/lib/horas-da-agenda.ts`;
`src/app/(app)/agenda/planejamento-anual/`.

**Cancelar o tratamento é por venda** (desde a versão 0.393.0). Na ficha →
aba **Plano**, cada venda do cliente tem o seu botão: **Cancelar · Plano
original** e **Cancelar · Complemento 1** (2, 3…). Cada uma tem o seu termo e o
seu acerto, e o cancelamento só para as sessões e as cobranças **daquela**
venda.

- Se o cliente **segue em tratamento com outra venda** (o plano original ou um
  complemento com sessão por fazer), a fase **não muda**: o termo não pede o
  destino e o cliente continua na Fase 5. Cancelar o plano original **não**
  cancela o complemento.
- Se **não sobra tratamento**, o termo pede o destino como sempre:
  **Reavaliação** (Fase 6) ou **Acompanhamento** (Fase 7, com a data de
  retorno).
- **Desde a 0.477.0, a fase é decidida na efetivação**, não na abertura do
  termo. Ao clicar em **Efetivar cancelamento**, o sistema confere de novo se
  sobra tratamento (outra venda, venda direta, ortodontia ou complemento). Se
  sobra, o cliente fica na Fase 5. Se não sobra, o termo pergunta para onde ele
  vai (o retorno do Acompanhamento é sugerido em 6 meses), e o Coordenador é
  chamado: avaliação na Reavaliação, contato no Acompanhamento. O plano passa a
  aparecer como **Cancelado**.
- **Procedimento começado e não terminado:** o botão **Marcar termo como
  assinado** fica travado até o Coordenador registrar os riscos informados ao
  cliente. O registro sai impresso no termo.
- **Venda com parcelas num acordo de renegociação ainda em aberto não é
  cancelada** (desde a versão 0.453.1). Isso vale também para o acordo que
  espera a autorização do Gerente. A tela diz o código do acordo (RN-…) e
  explica o motivo: o cancelamento deixaria as parcelas do acordo sendo
  cobradas e não contaria o que o cliente já pagou nelas. O cancelamento de
  venda com acordo fica para o distrato; até lá, fale com o Financeiro da
  Franqueadora ou com o Admin Master. Vale também para a venda direta.


### 6.7. Demais funções

**SDR:** cadastrar e agendar; não move fases. **Assistente Comercial:** enviar
documentos e acompanhar. **TSB/ASB:** apoio clínico e consumo de estoque.
**Franqueado:** leitura da própria unidade. **Financeiro da Franqueadora:**
configuração da rede e visão consolidada. **Comprador:** mesa de negociação.
**Consultor RisLife:** venda do programa Empresarial às empresas; não vê paciente (seção 4.3).

Para essas funções, os passos seguem os módulos descritos na
[seção 7](#7-mapeamento-da-interface). ⚠️ Roteiros detalhados
**não foram escritos** por falta de validação em tela — registrado nas lacunas.

---

## 7. Mapeamento da interface

> ⚠️ **Localização visual não confirmada no código.** A posição de cada botão na
> tela deve ser validada na interface em execução. O que está confirmado é: a
> rota, quem pode abrir, e o que a ação faz.

### 7.1. Entrada e autenticação

| Item | Rota | Quem | O que faz |
|---|---|---|---|
| Tela de login | `/login` | todos | E-mail + senha. **Não há auto-cadastro nem "esqueci minha senha"** |
| Botão **Entrar** | `/login` | todos | Autentica; erro genérico não revela se o e-mail existe |
| Botão **Sair** | barra lateral, rodapé | todos | Encerra a sessão **deste aparelho** e registra a saída |

**Evidência:** `src/app/login/login-form.tsx`; `src/app/login/actions.ts`
(`iniciarAcesso` abre o acesso do dia e grava a entrada na auditoria);
`src/app/auth/encerrar/route.ts` (a saída).

**O sistema desconecta sozinho em dois casos** (desde a versão 0.305.0):

- **Ficou sem uso.** Depois de um tempo sem clicar, digitar ou rolar a tela —
  **60 minutos** como padrão, e o Admin pode definir outro tempo para cada
  função —, o sistema desconecta. **Dois minutos antes** aparece a pergunta
  *"Você ainda está aí?"*, com a contagem: qualquer clique ou tecla mantém
  você conectado. Deixar o sistema aberto **não** conta como uso.
- **Virou o dia.** O acesso vale para a **data** em que foi feito. No primeiro
  clique do dia seguinte o sistema pede a senha de novo — é assim que fica
  registrado cada dia em que você acessou.

Nos dois casos você volta para a tela de login, que **diz o motivo**. Não é
defeito e não é queda do sistema.

> **Salve antes de sair da mesa.** O que estava digitado e não foi salvo se
> perde quando o sistema desconecta.

> **Em atendimento com a gravação ligada, o sistema não desconecta** — nem
> por inatividade, nem pela virada do dia. Enquanto a faixa **Gravando**
> estiver na tela, você continua conectado, mesmo sem tocar em nada.

> **Mais de uma aba aberta?** Mexer em uma mantém todas conectadas. Sair
> desconecta só o aparelho em que você clicou em Sair.

> **Para o Admin Master:** o tempo de cada função fica em **Administração →
> Sessão e inatividade** (em branco, a função segue o padrão; quem tem mais de
> uma função fica com o menor tempo). E em **Administração → Auditoria**, a
> aba **Acessos** mostra um registro por login: o dia, a hora de entrada, a
> saída e o motivo (saiu, inatividade, virada do dia), o **tempo em uso**, o
> **tempo parado**, o navegador e o endereço de internet. O passo a passo da
> Auditoria está na **seção 13c**.

### 7.2. Barra lateral (o menu)

29 itens, agrupados (o item **Assinaturas** entrou na versão 0.373.0, para quem
tem a permissão do grupo "Assinaturas digitais" — seção 13d). O bloco
**Administração** só aparece para o Admin Master e
vem **fechado**: clique no título "Administração" para abrir ou fechar (a seta
mostra como está), e o sistema lembra a sua escolha. Numa tela de administração
ele abre sozinho. Há também um botão para **minimizar** a barra (a preferência
fica guardada), e o **seletor de unidade** no alto para quem atende em mais de
uma.

No rodapé: seu nome, seu e-mail, a **versão do sistema** e o botão **Sair**.

**No celular** (tela estreita), o menu fica **escondido** para a tela ter a
largura inteira. Toque no **☰**, no canto esquerdo da barra de cima: o menu
abre por cima da tela e **fecha sozinho** quando você escolhe um item (ou toca
fora dele). Em computador e tablet, nada muda (desde a versão 0.319.0).

### 7.3. Telas por área

**Cadastros e consultas:** `/prontuarios`, `/prontuarios/novo`,
`/prontuarios/[id]`, `/procedimentos`, `/risartanos`, `/risartanos/novo`,
`/risartanos/[codigo]` (a ficha), `/risartanos/acesso/[userId]` (login sem
cadastro, só Admin).

**Jornada e clínico:** `/jornada`, `/avaliacao/[clientId]`, `/planejamento`,
`/planejamento/[clientId]`, `/planos`, `/atendimento`, `/meu-dia`,
`/minha-agenda`, `/agenda`.

**Comercial:** `/comercial`, `/comercial/[clientId]`,
`/apresentacao/[clientId]`, `/cancelamentos`, `/renegociacoes/[id]/acordo`.

**Financeiro (21 telas):** `/financeiro` e as subtelas `adquirentes`, `bens`,
`centros-de-custo`, `conciliacao`, `configuracao`, `consolidado`,
`contas-a-pagar`, `dre`, `fechamento`, `fluxo-de-caixa`, `fornecedores`,
`orcamento`, `painel-da-rede`, `plano-de-contas`, `ponto-de-equilibrio`,
`repasses`, `taxas-da-rede`.

**Estoque e compras:** `/estoque`, `/compras`.

**Ortodontia (desde a versão 0.361.0):** `/ortodontia` (Painel), `/ortodontia/atencao`,
`/ortodontia/casos`, `/ortodontia/casos/novo`, `/ortodontia/casos/[id]` (a ficha do
caso), `/ortodontia/casos/[id]/contrato` (o termo para imprimir),
`/ortodontia/mensalidades`, `/ortodontia/configuracao`.

**Programas:** `/ppr`, `/empresarial`.

**Administração (9 telas):** `/admin/clinicas`, `/admin/permissoes`,
`/admin/sla`, `/admin/regras-comerciais` (leva à Central › Comercial), `/admin/agenda`, `/admin/anamnese`,
`/admin/orientacoes`, `/admin/documentos`, `/admin/chat`, `/admin/auditoria`,
`/admin/odontograma` (desde a versão 0.332.0).
O antigo `/admin/usuarios` **não existe mais**: o acesso de cada pessoa mora na
ficha dela, em `/risartanos`.

**Ajuda:** `/manual`, `/alertas`, `/problemas`.

**Outros:** `/notificacoes`, `/perfil`, `/chat`, `/relatorios`, `/documentos`.

#### Na ficha do cliente: a aba Odontograma (desde a versão 0.334.0; marcas desde a 0.335.0)

A ficha do cliente (`/prontuarios/[id]`) tem a aba **Odontograma**, entre
**Clínico** e **Desenvolvimento Clínico**, e uma **miniatura** no cabeçalho,
na linha da fase e do pilar — clicar nela abre a aba. Quando há sugestão do
Coordenador esperando o Planner, a miniatura mostra **"N a definir"**.

- **O que mostra:** o desenho da boca, dente a dente, na notação de dois
  algarismos (11 a 48 os permanentes, 51 a 85 os de leite), com as **marcas
  do diagnóstico** (desde a 0.335.0): o que está **definido** e, tracejado, o
  que ainda é **sugestão**. Desde a 0.336.0 entra também, em **vermelho**, o
  que o **plano que vale** planeja (a versão aprovada mais nova; sem
  aprovada, a mais nova). O filtro **Todos / Só definidos / Só sugestões / Só
  o plano** troca o que aparece. Desde a 0.339.0, o que já foi **feito** no
  tratamento entra em **azul** (com o símbolo e "feito em …") e sai do
  vermelho; o achado que ele tratou some do desenho e fica no histórico como
  **"tratado em …"**. Desde a 0.340.0, a aba **Linha do tempo** (ao lado)
  junta tudo o que foi registrado no atendimento clínico, por dia, e o botão
  **"ver o odontograma neste dia"** (ou o campo da data) mostra a boca **como
  estava** naquele dia. Embaixo: o **diagnóstico por rodada** (Avaliação 1,
  Reavaliação 2…), com o selo **"Finalizado em … por …"**, e o **Histórico das
  marcas** (quem sugeriu, quem decidiu, quando e o motivo).
- **Na ficha é só leitura.** Quem marca faz isso nos cockpits: o Coordenador
  **sugere** na avaliação (seção 6.2) e o Planner **define** no Centro de
  Planejamento (seção 6.3). A aba traz os botões que levam até lá, para quem
  pode usar.
- **Como ler:** a vista é **de frente para o paciente** — o lado direito dele
  fica à **esquerda** da tela. Em cada dente: **V** (vestibular, a face de
  fora), **P** ou **L** (palatina ou lingual, a de dentro), **M** (mesial,
  voltada para o meio da boca), **D** (distal) e, no centro, **O** (oclusal,
  nos dentes de trás) ou **I** (incisal, nos da frente). O quadro **Como ler o
  desenho** explica as cores: **vermelho** = a realizar (do plano) **ou achado
  a tratar** (cárie, fratura, lesão… — desde a 0.337.0, decisão do dono),
  azul = existente ou já feito, cinza com X = ausente, contorno tracejado =
  sugestão ainda não definida. A cor sempre vem com o símbolo da situação.
- **Dentição:** os botões **Permanente**, **Decídua** e **Mista** trocam o
  desenho. Se o Coordenador ou o Planner já **registraram** a dentição do
  paciente, ela abre assim ("Dentição registrada no odontograma do
  paciente"); senão, pela idade da ficha (até 5 anos, decídua; de 6 a 12,
  mista; depois, permanente). Sem data de nascimento, abre na permanente. Na
  ficha, trocar o botão não grava nada; nos cockpits, quem marca grava.
- **Quem vê:** Admin Master, Dentista Planner, Coordenador Clínico, Dentista,
  Gerente da unidade e Consultor Comercial. **Não veem:** Assistente
  Comercial (decisão do dono: só precisa do que serve para documento e
  pagamento), Recepção e SDR — para eles a aba e a miniatura não aparecem.
- **Se aparecer "Não foi possível carregar os dentes agora":** a leitura da
  referência falhou. Recarregue a página; se continuar, relate pela boia. O
  sistema não mostra um desenho vazio no lugar, para ninguém achar que o
  paciente não tem registro.
- **No celular**, o desenho rola de lado dentro do quadro.

A lista completa das 87 rotas, com as guardas de acesso encontradas em cada
página, está em
[`inventario-funcionalidades-riSZon.json`](inventario-funcionalidades-riSZon.json).

### 7.4. Ações do sistema

Foram encontradas **384 ações de servidor** (as operações que gravam ou alteram
dados). Elas estão catalogadas no inventário JSON, com o arquivo de origem de
cada uma.

⚠️ **Não foi produzida a descrição individual das 384 ações.** Seria material
de referência técnica, não de treinamento, e exigiria validação em tela.
Registrado nas lacunas.

### 7.5. Listas com busca

Nas telas de **Compras, Estoque e Financeiro**, as listas que crescem com a
rede — **fornecedor, item do estoque, conta do plano de contas, centro de custo
e procedimento** — têm um campo de busca (a lupa) no alto (desde a versão
0.316.0):

1. **Clique na lista.** Ela abre com o cursor já no campo *"Digite para
   procurar…"*.
2. **Digite parte do nome.** Não precisa de acento nem de maiúscula, e vale
   digitar pedaços de palavras, em qualquer ordem: *"anest lido"* acha
   *"Anestésico lidocaína 2%"*; *"royal"* acha *"2.6.01 · Royalties"*.
3. **Escolha.** A primeira que atende fica destacada: **Enter** escolhe ela.
   Também dá para clicar na que quiser, ou descer com as setas.
4. **Esc** fecha a lista sem mudar a escolha. Dentro de uma janela (como a
   *Nova conta a pagar*), fecha só a lista — a janela continua aberta, com o
   que já estava preenchido.

Se nada atender, a lista diz *"Nada encontrado com essa busca."* — o nome
procurado não está nessa lista.

O filtro de **fornecedor** de Contas a pagar e o de **centro de custo** da
**DRE** e do **Ponto de equilíbrio** também têm a busca, e aplicam assim que
se escolhe.

**Fora desses módulos (desde a versão 0.321.0)**, as mesmas listas que crescem
com a rede também ganharam a busca:

- a **pessoa**, nos filtros da **Auditoria** (todas as abas que filtram por
  pessoa) — escolheu, o filtro aplica;
- o **procedimento do catálogo**, no plano de tratamento do prontuário, na
  **venda direta** e nos **benefícios** do PPR+;
- o **dentista**, na avaliação de qualidade da reavaliação e nos filtros das
  abas de procedimentos e de tratamento da ficha;
- o **profissional**, no filtro do **Atendimento** — escolheu, o filtro aplica.

**Continuam como eram, de propósito:** as listas curtas (unidade de medida,
tipo de movimento, mês, conta bancária), em que rolar é mais rápido que
digitar.

**Evidência:** `src/components/ui/lista-com-busca.tsx` e `src/lib/busca.ts`;
EV-171, EV-172 e EV-182.

---

## 8. Fluxos principais de uso

### Fluxo 1 — Primeiro acesso

**Papel:** qualquer. **Pré-condição:** administrador criou o seu acesso.

1. Abra o endereço do sistema.
2. Informe e-mail e senha.
3. **Se você tem acesso a mais de uma unidade** e não é da Franqueadora, o
   sistema pede para escolher a unidade **antes** de mostrar qualquer tela
   (evidência: `layout.tsx`, `ChooseClinicWelcome`).
4. **Resultado:** você cai na tela Início.

**Erros possíveis:** ver [seção 9](#9-erros-falhas-e-mau-funcionamento).

### Fluxo 2 — Do cadastro ao fechamento (a jornada completa)

**Papéis:** cinco pessoas diferentes. **Este é o fluxo central do sistema.**

1. **Recepção** cadastra o paciente → nasce na **Aquisição**.
2. **Recepção** agenda a avaliação e faz o **check-in** quando o paciente chega
   → o sistema move sozinho para **Conversão Clínica**. (Não existe mais botão
   para mover aqui: quem move é a chegada do paciente.)
3. **Coordenador** registra consentimento → anamnese → fotos → **Enviar ao
   Centro de Planejamento** → paciente vai para a **Fase 3**.
4. **Planner** monta plano + orçamento + pilar → **Enviar para aprovação**.
5. **Coordenador** aprova a opção.
6. **Planner** **Envia ao Comercial** → **Fase 4**.
7. **Consultor** negocia → **Cliente aceitou** → marca **Contrato assinado** e
   **Pagamento confirmado** → venda fechada → **Fase 5**.
8. **Recepção** recebe aviso e agenda o início do tratamento.
9. **Dentista** executa, escreve o Desenvolvimento Clínico e conclui →
   **estoque baixa e, na última sessão do procedimento, o repasse é apurado
   automaticamente**.
10. **Na última sessão do plano**, o sistema pergunta a quem executou se o
    cliente precisa de reavaliação, e o **Coordenador** cuida do resto até o
    cliente ir para a Reavaliação ou o Acompanhamento (Fluxo 2c, desde a
    0.467.0).

**Evidência:** este fluxo está coberto por teste automatizado ponta a ponta
(`e2e/01-jornada.spec.ts` a `e2e/10-estoque.spec.ts`), o que confirma que cada
passo funciona como descrito.

**Pontos de decisão:** o Coordenador pode **reprovar** (volta ao Planner com
orientações); o cliente pode **não aceitar** (vai para follow-up).

### Fluxo 2b — Quem move o cliente de fase (e quando)

**A fase anda sozinha.** Ela é a consequência do trabalho que acabou de ser
feito — não é um campo que alguém arrasta quando lembra. Se a fase pudesse ser
mudada à mão, ela passaria a dizer o que a pessoa achou, e não o que aconteceu.

**O sistema move sozinho quando:**

| O cliente vai de | para | quando |
|---|---|---|
| Aquisição | Conversão Clínica | a recepção faz o **check-in** da **avaliação** |
| Conversão Comercial | Início de Tratamento | a **venda fecha** (contrato assinado **e** pagamento confirmado) |
| Conversão Comercial | Início de Tratamento | check-in da **1ª sessão** |
| Conversão Comercial | Acompanhamento | o consultor marca a negociação como **perdida** |
| Início de Tratamento | Reavaliação | o último plano termina e a resposta é **Sim** (ou o Coordenador escolhe **Chamar para revisar**) |
| Início de Tratamento | Acompanhamento | o último plano termina, a resposta é **Não** e o Coordenador registra **Aguardar o retorno** (ou **sem contato** depois de 3 tentativas) |
| Início de Tratamento | Centro de Planejamento | o último plano termina e o Coordenador registra **Precisa de novo planejamento** |
| Reavaliação | Acompanhamento ou Planejamento | **Concluir a reavaliação** ou **Enviar ao Centro de Planejamento** |
| Acompanhamento | Reavaliação | check-in de uma **reavaliação** |
| Acompanhamento | Início de Tratamento | check-in de uma **sessão** |
| qualquer fase | Reavaliação ou Acompanhamento | **cancelamento de plano** efetivado (o Gerente escolhe o destino) — desde a 0.393.0, só quando não sobra outra venda em tratamento (o plano original ou um complemento); senão a fase não muda |

**E há cinco botões que movem — porque mover é a consequência do que você
acabou de fazer:**

| Botão | Quem clica | O cliente vai |
|---|---|---|
| **Enviar ao Centro de Planejamento** | Coordenador Clínico | para o Planejamento |
| **Concluir a reavaliação** | Coordenador Clínico | para o Acompanhamento |
| **Enviar ao Comercial** | Dentista Planner | para a Conversão Comercial |
| **Devolver ao Coordenador** (pede o motivo) | Dentista Planner | de volta à avaliação ou à reavaliação |
| **Devolver ao Planejamento** (pede as considerações) | Consultor Comercial | de volta ao Planejamento |

> **Os dois "devolver" pedem o motivo escrito de propósito.** Antes o caso
> voltava e ninguém sabia por quê — então voltava igual, e o tempo perdido
> aparecia no SLA como lentidão de quem recebeu. Agora quem recebe o caso de
> volta recebe junto o que falta.

**E se a fase estiver errada mesmo assim?** Só o **Admin Master** pode mover um
cliente à mão, em qualquer sentido. É a válvula para o caso que a regra não
previu — e toda passagem forçada fica marcada na auditoria como forçada, para
depois se saber que aquela fase andou sem o fato que deveria tê-la movido.

> **Não encontrou o botão de mover?** Ele não sumiu por engano: se você não é
> Admin Master, a fase muda pelo seu trabalho. Quando ela parecer travada, o
> que falta é um passo do fluxo — o check-in que não foi feito, a decisão que
> ninguém respondeu, o pagamento que não foi confirmado.

> **Urgência não leva mais à Fase 5** (desde a 0.467.0). Quem chega pela
> urgência ainda não tem tratamento: o check-in não muda a fase, e ao concluir
> o atendimento a Recepção recebe a tarefa **"Agendar a avaliação completa"**.
> Ela some quando a avaliação é agendada; o check-in da avaliação leva à
> Conversão Clínica, como para qualquer cliente novo.

### Fluxo 2c — O fim do tratamento *(desde a 0.467.0)*

**Os princípios:** o cliente **nunca pode ser esquecido**, e o responsável pelo
sucesso do tratamento é o **Coordenador Clínico**. Por isso o fim de cada plano
abre uma tarefa com dono, que só some quando é resolvida.

**Quando acontece.** Na última sessão concluída de cada plano: o plano
original, cada plano complementar, a venda direta (desde a 0.473.0, só a venda
**fechada**). Na ortodontia, na **entrega
das contenções** — concluir a **instalação** do aparelho não abre a pergunta
(desde a 0.470.0); num plano com instalação e outros procedimentos, ela abre
quando os outros terminam. A situação do plano passa sozinha para **Em tratamento** (na
1ª sessão) e **Concluído** (na última).

**Fim de um plano × fim do tratamento.** O cliente só sai do Início de
Tratamento quando **não sobra nada**: nenhuma sessão por fazer, nenhum plano
complementar sendo montado ou negociado, nenhuma ortodontia em andamento
(aguardando início, em tratamento ou suspensa). Se ainda sobra algo — por
exemplo, terminou o implante e a ortodontia continua —, a pergunta e o contato
acontecem igual, mas o cliente **continua na Fase 5**. Quando não sobra nada,
ele passa a **"Tratamento Finalizado"** e sai da Fase 5 conforme a resposta.

**O passo a passo:**

1. **Quem executou responde** (janela no Atendimento ou na ficha; ver 6.4):
   *"Este cliente necessita de consulta de reavaliação com o Coordenador
   Clínico?"* — **uma decisão por cliente**, com as considerações para o
   Coordenador no Sim e no Não sei (desde a 0.473.0).
2. **Sim** → a Recepção agenda a reavaliação — **a não ser que o cliente já
   tenha horário com o Coordenador**: aí a reavaliação é nele (mais de 30 dias:
   manter ou pedir uma mais próxima). Sem outro tratamento, o cliente
   vai para a **Reavaliação**; com outro tratamento, a consulta acontece dentro
   da Fase 5.
3. **Não** → o **Coordenador** contata o cliente e registra (ver 6.2): chamar
   para revisar, aguardar o retorno ou novo planejamento.
4. **Não sei** → o Coordenador decide.

**O "Tratamento Finalizado" à mão** saiu para quem não é Admin Master: o
sistema marca sozinho.

**Procedimento com reavaliação obrigatória.** O Admin Master marca, no cartão
do procedimento (Procedimentos), **"Reavaliação presencial obrigatória no fim
do plano"**. Com ele no plano, a pergunta não aparece e a reavaliação já fica
pedida.

**O controle de qualidade** (desde a 0.471.0): cinco níveis por
procedimento na reavaliação, satisfação e queixa no contato, e a saída da
Reavaliação só com tudo aprovado (ver 6.2).

**O abandono e a lista** (desde a 0.474.0): sessão pendente sem nada agendado
há 30 dias vira tarefa da Recepção (reagendar); 3 tentativas levam ao
Coordenador (contato e registro de abandono com os riscos informados); o
Gerente decide entre a Fase 7 com retorno e o cancelamento formal. Agendar
encerra a tarefa em qualquer etapa. A lista "Clientes sem próximo passo"
mostra quem ficou sem horário e sem tarefa (ver 6.1, 6.2 e 6.6).

**O cancelamento** (desde a 0.477.0): a fase é decidida na efetivação pela
mesma regra ("sobra tratamento?"); o Coordenador registra os riscos quando há
procedimento interrompido (antes da assinatura) e é chamado depois (avaliação
ou contato); o plano vira "Cancelado" (ver 6.2 e 6.6).

**Prazos e indicadores** (desde a 0.480.0): a tarefa parada volta a avisar
depois de 3 dias úteis da unidade, chegando também ao Gerente; o Meu dia do
dentista mostra a satisfação dos clientes dele e as notas técnicas; as Metas
ganham quatro indicadores do fim do tratamento (ver 6.4 e 6.6).

Com isso o plano do fim do tratamento está completo. Depois dele vem a
integração com o WhatsApp, para colher a satisfação do cliente sem depender da
ligação do Coordenador.

### Fluxo 3 — Encerrar a sessão

Botão **Sair** no rodapé da barra lateral. A saída fica registrada na
auditoria. Se você não sair, o sistema desconecta sozinho depois do tempo de
inatividade da sua função, e sempre na virada do dia (seção 7.1).

### Fluxo 4 — O cliente que volta depois de perdido

**Papéis:** Consultor Comercial, Recepção, Coordenador Clínico.

Nem todo cliente que some some para sempre. Este é o caminho de volta.

1. **Consultor** marca **perdido** (ou cancelado), com o motivo. O sistema move
   o cliente para o **Acompanhamento (Fase 7)** e o marca como **inativo**.
2. Meses depois, **o cliente liga**. A **recepção** agenda uma **Reavaliação** —
   que é um tipo disponível na Fase 7.
3. O cliente **comparece**, e o **check-in sozinho** o leva para a **Reavaliação
   (Fase 6)**. No mesmo instante ele volta a ser **ativo**.
4. **Coordenador** reavalia e envia ao **Centro de Planejamento**.
5. Novo plano, nova aprovação, e o cliente **volta ao Comercial** — agora com um
   orçamento que reflete a boca dele hoje, não a de um ano atrás.
6. **O cartão reabre sozinho** e o cliente reaparece em **A apresentar**,
   começando uma **rodada nova**: sem o motivo da perda e com as tentativas
   zeradas.

> **Por que passar de novo pela avaliação.** Quando muito tempo se passa desde a
> última, o plano antigo já não descreve o paciente. Reapresentar aquele
> orçamento seria negociar sobre uma fotografia vencida.

> **A fase manda no cartão.** Sair do funil encerra o cartão; entrar no funil
> reabre. Não existe botão para isso, e é de propósito — dois jeitos de dizer a
> mesma coisa acabariam discordando.
>
> **Rodada nova não apaga história:** as tentativas e o motivo da perda anterior
> continuam no **Histórico do funil**. O que zera é o contador da rodada, para o
> cartão não abrir dizendo *"4ª tentativa"* sobre um cliente com quem ninguém
> falou ainda desta vez.

**Se o cliente voltar logo**, sem necessidade de nova avaliação: o Admin Master
move a fase direto para a Conversão Comercial — e o cartão reabre do mesmo
jeito.

### Fluxo 5 — Compras: pedir, negociar, aprovar e receber

A regra que organiza tudo: **a negociação é da rede, o dinheiro é da unidade.**
A Franqueadora negocia por todas; cada unidade aprova, é faturada, paga e
recebe a sua parte. Por isso **quem aprova é quem paga**.

| Passo | Tela | Quem faz | O que fazer |
|---|---|---|---|
| 1. Pedir | Compras → **Pedir** | Gerente, Coordenador Clínico, ASB ou TSB da unidade (e o Admin) | **Gerar lista de compras** (o sistema sugere o que está abaixo do mínimo) → ajustar as quantidades, **Acrescentar item** se faltar algo → **Enviar à Franqueadora** |
| 2. Negociar | **Mesa de negociação** | Comprador, Financeiro da Franqueadora, Admin | **Abrir rodada** com as listas recebidas → **Incluir na cotação** os fornecedores com o preço de cada um → escolher o fornecedor de cada item → **Fechar rodada** |
| 3. Aprovar | Compras → **Aprovar** | Gerente da unidade (e o Admin). Na compra da **própria Franqueadora**: o **Financeiro da Franqueadora** | **Aprovar** ou **Recusar** cada item (recusar pede o motivo) → **Gerar pedidos** (um por fornecedor) |
| 4. Receber | Compras → **Receber** | Gerente da unidade, Financeiro da Franqueadora, Admin — **não** o Coordenador, a ASB nem a TSB: receber cria a conta a pagar | Quando a entrega chega, conferir pela nota → **Registrar entrega**: o material entra no estoque e a conta a pagar nasce sozinha |

> **Lista vazia é reaproveitada** *(desde a 0.412.0)*. Se a unidade já tem uma
> lista em **Rascunho** sem nenhum item, do mesmo tipo (compra local ou não),
> o **Gerar lista de compras** devolve essa mesma lista em vez de criar outra
> — com o que estiver abaixo do mínimo naquele momento. Lista que já tem item
> não é mexida: gerar de novo cria uma lista nova, como sempre.

**Cada lista diz quem pediu e em que pé está.** Em Compras → **Pedir**, logo
abaixo do código, aparece *"Pedida por Fulana, Gerente de Unidade · Risarte
Cambé - Centro · 26/10/2026 10:47"*, e depois do envio *"Enviada por … em …"*.
A terceira linha diz de quem é a vez:

| Situação da lista | O que quer dizer | Tem algo para aprovar? |
|---|---|---|
| **Rascunho** | Só a unidade vê; ainda não foi enviada | Não |
| **Enviada** | Está com a Franqueadora, esperando entrar numa rodada de negociação | **Não** — a aprovação só nasce quando a Franqueadora fecha a negociação |
| **Em negociação** | A Franqueadora está cotando com os fornecedores | Não, ainda |
| **Concluída** | Negociada — a parte da unidade foi para **Aprovar** (link na própria linha) | **Sim** |

> **"Enviada" não é "esperando a minha aprovação".** Se a lista está Enviada e
> não há nada em Aprovar, o sistema está certo: falta a Franqueadora juntar a
> lista numa rodada e fechá-la. Quem faz isso recebe o aviso no sino.

**Os avisos no sino** (categoria **Compras**, desde a versão 0.348.0):

- **Lista enviada** → avisa o **Comprador**, o **Financeiro da Franqueadora** e
  o **Admin Master**, com quem enviou, a unidade, a hora, quantos itens e a
  previsão. **Abrir** leva à Mesa de negociação. Compra local não avisa: ela
  não passa pela Franqueadora.
- **Rodada fechada** → avisa **quem aprova** em cada unidade que tem parte na
  rodada (o gerente; na compra da própria Franqueadora, o Financeiro da
  Franqueadora). Se a unidade não tem gerente, o aviso vai ao Admin Master.
  **Abrir** leva a Compras → Aprovar — confira se a unidade escolhida no menu é
  a do aviso.

**Quando há algo para aprovar, toda tela de Compras avisa:** uma faixa dourada
no alto (*"3 itens negociados pela Franqueadora esperam a aprovação desta
unidade"*) com o botão **Aprovar agora**.

> **Item sem decisão não vira pedido.** O sistema não aprova sozinho: o
> dinheiro é da unidade. Quem não decide vê, na coluna **Decisão**, quem
> decide (por exemplo, *"Decide: o gerente da unidade ou o Admin"*).

> **A Franqueadora também compra para si.** Quando a unidade da compra é a
> própria Franqueadora, quem aprova é o **Financeiro da Franqueadora** — ela
> não tem gerente (desde a versão 0.318.0; antes, só o Admin aprovava).

O **Painel de compras** mostra quanto a negociação conjunta economizou e quanto
foi comprado por fora. O passo a passo de cada tela também está no botão
**?** da barra de cima (ver *A barra de cima*).

### Fluxos com evidência parcial

⚠️ **Exclusão de registros:** o sistema **não apaga paciente** — a exclusão é
**anonimização** (`status = anonymized`), por exigência de guarda legal do
prontuário. Para procedimentos e itens de estoque, "excluir" significa
**inativar** quando já houve uso.

---

## 9. Erros, falhas e mau funcionamento

### 9.1. Como reconhecer

O sistema avisa por **mensagens que aparecem no canto superior direito**
(sucesso em verde, erro em vermelho) e por mensagens dentro do formulário.

**E existe um terceiro caso, mais raro e mais assustador:** a tela não abre e
aparece uma caixa vermelha dizendo *"Esta tela não conseguiu abrir"*. Ela
mostra em que tela você estava, a versão do sistema e um **código do erro** — e
traz três botões: *Tentar de novo*, *Registrar este problema* (que já abre o
formulário preenchido com esses dados) e *Voltar ao Início*.

> **Isso não é culpa de quem está olhando, e nada do que já estava salvo se
> perde.** Se acontecer duas vezes seguidas, registre — é o botão do meio.

> **Sem "Código do erro", a falha foi no seu aparelho** (desde a 0.493.0,
> relatos OC-00189/OC-00022): quase sempre a conexão caiu no meio — por
> exemplo, ao trocar do Wi-Fi para o 4G/5G no celular. A caixa diz isso em
> "Origem"; tente de novo. E, se a conexão cair enquanto você envia um
> relato, o sistema avisa *"A conexão caiu antes da resposta. Confira na lista
> se o relato foi registrado antes de enviar de novo"* — o texto que você
> escreveu continua no formulário.

### 9.2. Antes de chamar o suporte — 6 verificações

1. **É preenchimento?** Algum campo obrigatório em branco ou com formato errado?
2. **É permissão?** O botão não aparece, ou some ao clicar? Provavelmente a sua
   função não tem essa ação. Confira na [matriz](#5-matriz-de-permissões).
3. **É a unidade errada?** Veja no alto da barra lateral se a unidade ativa é a
   que você quer.
4. **É conexão?** Se a mensagem falar em servidor ou internet, teste abrir outro
   site.
5. **A tela está velha?** Recarregue com **Ctrl + Shift + R**.
6. **Já aconteceu antes?** Se for a primeira vez, tente de novo **uma vez**.

### 9.3. Quando NÃO repetir a ação

⚠️ **Não repita** se a ação envolve **dinheiro** (receber, pagar, fechar venda)
e você **não tem certeza** de que falhou. Repetir pode gerar lançamento em
dobro. Confira antes se o registro já existe.

O sistema tem travas contra duplicidade em vários pontos (mesma nota fiscal,
mesma emissão de boleto, mesma sessão consumindo kit duas vezes), mas **conferir
custa menos que corrigir**.

### 9.4. Como relatar um problema

**Barra de cima → a boia.** Abre um painel **ao lado** da tela em que você
está — ela continua à vista, e é ela que a captura de tela vai fotografar. O
painel já traz a tela e a parte do sistema preenchidas. Na própria tela de
Problemas, o botão é **"Relatar um problema"**.

> **Você não preenche o que o sistema já sabe.** Quem você é, sua função, a
> unidade, a tela, a versão e o navegador vão junto automaticamente. Até a
> versão anterior deste manual mandava copiar um formulário de doze linhas à
> mão — ninguém preenche isso com paciente esperando, e o relato chegava sem o
> que o torna encontrável.

**Você escreve três coisas, e só:**

1. **Um resumo em uma linha** — *"a agenda não deixa marcar no sábado"*.
2. **O que aconteceu** — o passo a passo: o que você fez e o que o sistema
   respondeu. **Se apareceu uma mensagem, copie o texto exato dela.**
3. **O que você esperava** — opcional, mas é o que separa **defeito** de
   **regra do sistema**. Muita coisa que parece erro é o sistema fazendo o que
   foi combinado.

Você ainda escolhe **o que é** (algo deu errado / dúvida / sugestão), **em que
parte do sistema** aconteceu e **quanto atrapalha** (atrapalha pouco /
atrapalha o trabalho / impede de trabalhar).

> **A parte do sistema já vem sugerida** quando você chega pelo botão
> *Registrar este problema* da tela de erro — o sistema sabe de que tela você
> veio. Confira mesmo assim: às vezes o problema é da tela anterior. Essa
> escolha é obrigatória porque é ela que permite contar, por exemplo, quantas
> sugestões a Agenda recebeu.

**Mostrar o problema — anexos e captura de tela.** No fim do formulário há
três jeitos de capturar, porque o problema nem sempre está na tela atrás do
painel:

| Botão / gesto | Quando usar | O que faz |
|---|---|---|
| **Capturar esta tela** | O problema está na tela atrás do painel | O painel sai da frente por um instante e a tela vira imagem, do jeito que estava |
| **Ir até a tela do problema** | O problema está em **outra tela do sistema** | O painel vira uma **barra no rodapé**. Navegue pelo menu até a tela do problema e clique em **Capturar** (pode tirar vários prints, de telas diferentes). Depois, **Voltar ao relato** |
| **Outra aba ou janela** | O problema está aberto em **outra aba** do navegador ou em **outro programa** | O navegador mostra a lista do que está aberto; escolha e clique em **Compartilhar** |
| **Anexar arquivo** | Você já tem o arquivo | Imagem, PDF ou vídeo (MP4/WebM), do computador ou do celular |
| **Ctrl+V** | Você já tirou o print | Cola em qualquer campo do formulário (tecla **Print Screen**, ou **Win+Shift+S** para recortar um pedaço) |
| **Capturar com tempo** | O print precisa mostrar uma **lista, menu ou calendário ABERTO** | Fotografa a **tela inteira** depois de uma contagem de **8 segundos** — é nesse tempo que você abre o que quer mostrar |
| **Arrastar** | — | Solta o arquivo em cima da área dos anexos |

> **No modo "Ir até a tela do problema" nada se perde.** O que você escreveu e
> os prints ficam guardados enquanto você navega. E, se você não tiver mudado
> à mão os campos *Em que tela* e *Parte do sistema*, eles passam a ser os da
> tela onde você capturou — é lá que o problema está.

> **Fechar o painel no X não apaga o relato**: ao abrir a boia de novo, ele
> está lá (o painel avisa *"Relato começado em …"*). Para desistir de vez, use
> **Cancelar**.

> **Deu erro ao registrar? O texto fica.** Se aparecer *"Não foi possível
> registrar agora"*, o que você escreveu continua no formulário — é só tentar
> de novo. Os campos só são limpos quando o relato é registrado (aparece o
> código, como *OC-00012*).

> **Financeiro da Franqueadora trabalhando numa unidade:** o relato fica
> registrado na **Franqueadora** (a unidade da sua ficha), já que você não tem
> função naquela unidade. A tela onde o problema aconteceu vai junto no relato.

**Na primeira captura o navegador pede permissão** para ver a tela. É só
permitir: o sistema tira uma única foto e para de ver na mesma hora. O arquivo
recebe o nome da tela de onde veio (ex.: *captura-agenda-20260917-0930.png*).

**Precisa mostrar uma lista, um menu ou um calendário ABERTO?** Use
**Capturar com tempo**:

1. Clique em **Capturar com tempo**.
2. Na janela do navegador, escolha a aba **Tela inteira**, clique na imagem da
   sua tela e depois em **Compartilhar**.
3. Aparece uma **contagem grande no alto da tela**: *"Abra agora o que você quer
   mostrar"*. **É nesse tempo que você abre a lista** — são **8 segundos**.
4. A contagem some e a foto sai sozinha, com tudo aberto.

> **Por que tem de ser "Tela inteira", e por que os outros botões não servem.**
> Quando o navegador fotografa só a **aba**, ele copia o desenho da página — e a
> lista aberta **não é desenho da página**: é uma janelinha que o Windows põe
> por cima. Na foto da aba ela simplesmente não existe, por mais tempo que se
> espere. Fotografando a tela inteira, entra tudo o que está no monitor,
> inclusive ela. Se você escolher uma aba por engano, **o sistema avisa depois
> da foto** em vez de deixar você achar que não funcionou.

> ⚠️ **A tela inteira mostra tudo o que está no seu monitor** — outras janelas
> abertas, inclusive. Antes de capturar assim, feche ou minimize o que não tem a
> ver com o problema.

**Não sabe por onde começar?** Clique em **Como usar o print**, logo abaixo dos
botões — o passo a passo está ali.

**Relatando pela tela de Problemas** (menu → **Problemas** → *Relatar um
problema*), você tem **três** caminhos, não dois:

- **Ir até a tela do problema** — o mais direto. O que você já escreveu vai
  para a **barra no rodapé**, o formulário sai de cena, você navega até a tela
  com defeito, clica em **Capturar** (quantas telas quiser) e depois em
  **Voltar ao relato**. Nada do que você digitou se perde.
- **Capturar de outra aba ou janela** — quando o problema está em outra aba do
  navegador ou em outro programa.
- **Anexar arquivo** — quando você já tem o print salvo.

Não existe **Capturar esta tela** aqui, e é de propósito: "esta tela" seria a
própria página do relato.

Até **5 por envio**, **10 MB cada**, e no máximo **10 por relato**. Cada anexo
aparece como miniatura antes de enviar, com um **X** para tirar da lista. O que
não pode entrar é recusado **com o motivo** (tipo ou tamanho).

> **No celular não existem os botões de captura** — o navegador do telefone
> não oferece isso para páginas. Tire o print pelo próprio aparelho e use **Anexar
> arquivo**.

> ⚠️ **O print mostra o que estava na tela, inclusive dado de paciente.** Quem
> vê o relato vê os anexos (a sua unidade e o suporte). Se aparecer paciente que
> não tem a ver com o problema, tire da lista antes de enviar. Enviou por
> engano? **Remover** tira o anexo — veja a seção 15.2.

**Ao salvar, o relato ganha um código** (ex.: `OC-00012`). Pela boia, você
continua na tela em que estava e o aviso traz o botão **Abrir**; pela tela de
Problemas, o sistema abre a página do relato. É por esse código que se fala do
caso depois, sem recontar tudo — e a página tem endereço próprio
(`/problemas/OC-00012`), que pode ser enviado a quem precisa ver.

### 9.5. Categorias

| Categoria | Como reconhecer | Primeira ação |
|---|---|---|
| **Acesso** | Não consegue entrar | Confira e-mail/senha; peça redefinição ao admin |
| **Permissão** | Botão ausente, ou "Você não tem permissão para isto" | Confira a matriz; talvez seja unidade errada |
| **Validação** | Mensagem no próprio campo | Corrija o preenchimento |
| **Dados** | Número que não bate | **Não corrija na mão** — registre e avise |
| **Interface** | Tela em branco, botão que não responde | Ctrl+Shift+R |
| **Indisponibilidade** | "Não consegui falar com o servidor" | Teste a internet; aguarde e tente de novo |
| **Inesperado** | Mensagem com código | Registre o código |

### 9.6. Quando escalar

Escale **imediatamente** se: (a) o problema envolve dinheiro lançado errado;
(b) alguém viu dado de paciente que não deveria; (c) mais de uma pessoa está
travada; (d) o sistema inteiro não abre.

**O canal é o próprio sistema:** *Menu → Sistema → Problemas*. Marque a
gravidade como **"Impede de trabalhar"** nos casos acima — é assim que o seu
relato sobe na fila.

> **E se o sistema inteiro não abrir?** Aí não dá para relatar por dentro dele.
> Nesse caso avise a Franqueadora pelo caminho de sempre, com o horário e o que
> você estava fazendo.

---

## 10. Mensagens do sistema

Foram catalogadas **179 mensagens de tela**: 141 de sucesso, 30 de erro, 6 de
aviso e 2 informativas. A lista completa está no inventário JSON.

### 10.1. Como interpretar

| Cor/tipo | Significa | O que fazer |
|---|---|---|
| **Sucesso** (verde) | A ação foi concluída e gravada | Nada. Pode seguir |
| **Erro** (vermelho) | A ação **não** foi concluída | Corrija e repita — exceto o caso da [seção 9.3](#93-quando-não-repetir-a-ação) |
| **Aviso** (amarelo) | Concluiu, mas há algo a conferir | Leia antes de seguir |

### 10.2. Mensagens de sucesso frequentes

`Configuração salva.` · `Prazos salvos.` · `Usuário criado com sucesso.` ·
`Senha redefinida.` · `Regra comercial salva.` · `Opção adicionada.` ·
`Datas sugeridas para toda a série.` · `Atendimento concluído.`

**Padrão útil:** *"Ajuste removido — vale o padrão da rede"* aparece quando você
apaga uma exceção da unidade. Não é erro: significa que aquela unidade voltou a
seguir a regra geral.

### 10.3. Erros de preenchimento (você resolve)

| Mensagem | Significa | O que fazer |
|---|---|---|
| `Arquivo vazio.` | O arquivo não tem conteúdo | Escolha outro |
| `Arquivo muito grande (máximo 25 MB).` | Passou do limite | Reduza o arquivo |
| `Nenhuma linha válida (confira Nome e CPF).` | A planilha não tem dados aproveitáveis | Confira as colunas |
| `Não foi possível ler a planilha.` | Formato não reconhecido | Use o modelo (botão "Baixar modelo") |
| `Cadastre uma clínica antes de atribuir funções.` | Falta pré-requisito | Crie a clínica primeiro |
| `Este usuário já tem função em todas as clínicas.` | Nada a adicionar | Nenhuma ação |

### 10.4. Erros do financeiro traduzidos

O sistema traduz os erros do banco de dados para linguagem clara
(`src/lib/finance/errors.ts`):

| Código | Mensagem ao usuário |
|---|---|
| `PERIOD_CLOSED` | *Este mês já foi fechado — o resultado dele não muda mais. Para lançar aqui, peça à Franqueadora para reabrir o período.* |
| `PERIOD_NOT_ENDED` | *O mês ainda não terminou. Só dá para fechar depois do último dia.* |
| `EARLIER_PERIOD_OPEN` | *Existe mês anterior ainda aberto com movimento. Feche os meses em ordem.* |
| `REASON_REQUIRED` | *Escreva o motivo da reabertura.* |
| `NOT_ALLOWED` | *Você não tem permissão para isto.* |
| `ACCOUNT_NOT_ANALYTIC` | *Esta conta é um grupo e não recebe lançamento.* |
| `ACCOUNT_NOT_FOUND` | *Conta não encontrada no plano de contas.* |
| `UNIT_LOCKED` | *O item já tem movimento: a unidade de medida não pode mais mudar.* |

> **Se aparecer um código sem tradução**, o sistema mostra o código. Anote-o no
> chamado — é o que identifica a causa.

### 10.5. Erros de equipamento

`Seu navegador não permite gravar áudio aqui.` e `Não foi possível acessar o
microfone.` — o navegador precisa de permissão para o microfone, e a página
precisa estar em endereço seguro (https).

### 10.6. "Não foi possível conferir … Nada foi alterado"

Esta mensagem aparece quando o sistema **precisava conferir alguma coisa antes
de agir e não conseguiu** — por exemplo, *"Não foi possível conferir quantos
titulares a empresa já tem ativos agora. Nada foi alterado — tente de novo em
instantes."*

**O que ela quer dizer:** o sistema preferiu **não fazer** a ter de adivinhar.
Nada foi gravado, cobrado ou apagado; você não precisa desfazer nada. Quase
sempre é uma falha momentânea de conexão — tente de novo em alguns segundos.
Se continuar, relate o problema.

**Por que o sistema é assim:** antes, quando essa conferência falhava, ele
seguia em frente **como se a resposta fosse zero**. Nas travas, isso é
perigoso: "já existe cobrança deste mês?" virava "não" e a empresa podia ser
cobrada duas vezes; "quantos titulares já estão ativos?" virava "zero" e o
limite contratado deixava de valer. Hoje, quando não consegue conferir, ele
para e avisa.

Aparece em: cobrança mensal do Empresarial (ali a empresa fica na lista das
**puladas**, com o motivo), cadastro de titular e de dependente do Empresarial,
documentos da empresa, dependentes do PPR+, salas e cadeiras da agenda,
exclusão de procedimento, cadastro de cliente e cadastro de Risartano.

> **PPR+: um caso diferente.** Ao incluir ou retirar um dependente, se a
> mensalidade não puder ser recalculada naquele momento, o dependente **entra
> (ou sai) normalmente** e aparece um aviso dizendo que a mensalidade **ficou
> com o valor anterior**. Abrir a adesão de novo não corrige: **relate o
> problema com o código da adesão**, para o valor ser acertado. (Antes, nesse
> mesmo caso, o sistema gravava a mensalidade como se não houvesse dependente
> nenhum — e a adesão passava a cobrar menos, sem ninguém saber.)

> **Nas telas de números: "Não foi possível ler … agora"** (desde a versão
> 0.321.0). Em **Relatórios**, **Centro de Planejamento** e **Planos de
> Tratamento**, se a leitura de uma parte dos dados falhar, a tela mostra um
> aviso vermelho no alto — *"Não foi possível ler todos os dados agora — os
> números abaixo podem estar incompletos"* — em vez de mostrar uma conta pela
> metade como se fosse a inteira. Recarregue a página; se continuar, relate o
> problema. Essas telas também
> passaram a somar **todos** os registros: antes, acima de 1.000, a conta
> parava em 1.000 sem aviso.

---

## 11. Segurança e boas práticas

### 11.1. Regras do sistema (impostas, não sugeridas)

- **Não existe auto-cadastro.** Todo acesso nasce de um administrador.
- **Acesso desativado é barrado na hora.** Quem for desativado vê um aviso ao
  abrir qualquer tela e é convidado a sair — o que ele já registrou continua no
  sistema; o que muda é a entrada.
- **Consentimento antes da coleta.** Gravação e coleta de dados clínicos só
  começam depois do consentimento registrado, com data e hora.
- **Paciente não se apaga.** A exclusão é anonimização — guarda legal do
  prontuário.
- **Todo acesso a prontuário é registrado** em auditoria.
- **Toda alteração é registrada pelo próprio sistema**, com o conteúdo de
  antes e de depois e o nome de quem fez — em todos os cadastros. Não depende
  de ninguém lembrar, e o registro **não pode ser editado nem apagado**, nem
  pelo Admin. Só o Admin Master consulta (seção 13c).
- **Mídia clínica abre só por link assinado**, que expira. Nunca é pública.
- **Cada pessoa vê apenas a sua unidade** — imposto pelo banco.
- **O gerente de uma unidade nunca vê o financeiro de outra.**

### 11.2. Recomendações (boa prática, não regra do sistema)

> Estas são recomendações gerais, não políticas oficiais da empresa.

- Não compartilhe a sua senha. Se alguém precisa entrar, peça um acesso próprio
  — a auditoria registra **quem** fez cada coisa.
- Saia do sistema em computador compartilhado.
- Confira antes de salvar em telas de dinheiro: **nada se apaga**.
- Não fotografe telas com dado de paciente.
- O aviso que cobra um agendamento só sai quando o agendamento existe. Se
  precisar da tela, use **Fechar** — ele volta em 15 minutos (seção 6.1).

---

## 12. Glossário

| Termo | O que é | Exemplo no sistema |
|---|---|---|
| **Jornada** | O caminho de 7 fases do paciente | Tela "Jornada" mostra o quadro por fase; cada cartão diz o próximo agendamento ou "Sem agendamento" (em amarelo), e o clique abre a agenda |
| **Fase** | Onde o paciente está agora | "Centro de Planejamento" |
| **Sub-status** | Detalhe dentro da fase | "Aguardando Aprovação" |
| **SLA** | Prazo daquela fase | Estourou → selo vermelho |
| **Pilar** | Classificação do plano (1 de 6) | Saúde, Estética, Prevenção… |
| **Unidade ativa** | A clínica em que você está trabalhando | Alto da barra lateral |
| **Prontuário** | A ficha do paciente | `/prontuarios/[id]` |
| **Kit** | Conjunto de materiais de um procedimento | Baixa sozinho ao concluir a sessão |
| **Competência** | O mês a que o valor pertence | Diferente da data do pagamento |
| **Caixa** | Quando o dinheiro entrou ou saiu | Base do fluxo de caixa |
| **Alçada** | Até quanto alguém pode autorizar | Contas a pagar |
| **Adquirente** | A empresa da maquininha | Cobra taxa e paga em D+n |
| **Repasse** | O que o dentista recebe por procedimento | Valor fixo por nível |
| **Split** | A parte da franqueadora em cada recebimento — parcela de tratamento e, desde a 0.404.0, mensalidade do PPR+ e da Ortodontia | Royalty, fundo, etc. |
| **RLS** | Regra do banco que decide quem vê cada linha | É a proteção de verdade |
| **Migração** | Uma alteração na estrutura do banco | "migração 0245" no rodapé |

---

## 13. Perguntas frequentes

**Como acesso o sistema?**
Com o e-mail e a senha que o administrador cadastrou. Não existe "criar conta".

**Esqueci minha senha.**
❔ **Não existe tela de "esqueci minha senha"** no sistema. Peça ao
administrador, que redefine em Admin → Usuários.

**Um botão não aparece para mim. É defeito?**
Provavelmente não. É permissão, ou você está na unidade errada. Confira a
unidade ativa no alto da barra lateral e a [matriz](#5-matriz-de-permissões).

**Vejo um item de menu mas a tela vem vazia.**
Normal. O menu mostra o item, mas os **dados** seguem a sua permissão. Ver
[4.2](#42-as-duas-camadas-de-proteção--e-por-que-isso-importa-para-você).

**Como sei se minha ação foi concluída?**
Pela mensagem verde no canto e pelo dado aparecendo na tela. Em dúvida,
recarregue e confira — **não repita ação de dinheiro** sem conferir.

**Errei um preenchimento. Como corrijo?**
Depende. Cadastro: use **Editar**. Financeiro: **não se apaga** — gera-se um
lançamento de correção. Peça ajuda ao Gerente.

**Como troco de unidade?**
Pelo seletor no alto da barra lateral, se você tiver acesso a mais de uma.

**Quando aciono o suporte?**
Depois das 6 verificações da [seção 9.2](#92-antes-de-chamar-o-suporte--6-verificações),
e **imediatamente** se envolver dinheiro errado ou dado de paciente exposto.

**Como evito duplicidade?**
Sempre comece o cadastro **pelo CPF** — o sistema avisa se o paciente já existe.

**O que é aquele número no rodapé?**
A versão do sistema. Informe-a ao pedir suporte — e, se quiser saber o que
mudou nela, está em *Sistema → Novidades*.

**Onde vejo o que mudou no sistema?**
*Menu → Sistema → Novidades*. Aparece o que muda **para a sua função** — o que
é de outra função não enche a sua lista.

**Este manual está atualizado?**
O que está em *Menu → Manual* está, sempre: ele muda junto com o sistema. Um
arquivo Word que você recebeu há meses, não necessariamente — confira a versão
na capa dele contra a que aparece no rodapé do menu.

---

## 13b. Para o Admin Master: alterar permissões

**Onde:** Administração → **Permissões** (`/admin/permissoes`). Só você entra.

**Três jeitos de olhar, no alto da tela:**

| Visão | Para quê |
|---|---|
| **Por função** | Escolha uma função à esquerda (o número ao lado diz quantas permissões ela tem) e veja todas as permissões com uma **chave** de liga/desliga |
| **Por permissão** | Escolha uma permissão e veja, em duas colunas, **quem tem** e **quem não tem** |
| **Grade completa** | Tudo de uma vez: uma linha por permissão, uma coluna por função |

**Para achar rápido:** a caixa **Procurar permissão** (não precisa de acento),
o filtro de **grupo** e a opção **Só as diferentes do padrão**.

**O que cada permissão faz.** Todo item diz, em português simples:

- **o que é** (a frase embaixo do nome);
- **Se liberado** — o que a pessoa passa a ver e fazer (o menu, a tela, os
  botões, as ações);
- **Se bloqueado** — o que some ou é recusado.

Na visão **Por função**, abra *"O que muda ao liberar ou bloquear"* embaixo de
cada item; na visão **Por permissão**, os dois quadros já aparecem no alto.

> **Itens de menu só escondem o atalho.** Vários deles (Jornada, Agenda,
> Atendimento, Prontuários, Planejamento, Procedimentos, Planos, Comercial,
> Relatórios, Risartanos) tiram o item do menu, mas a tela em si confere a
> FUNÇÃO da pessoa, não esta permissão: quem tem o endereço ainda abre. O texto
> de cada um diz isso.

**As permissões do Empresarial** (grupo *Ações — Empresarial*, desde a
0.460.0):

| Permissão | Quem tem de fábrica | O que libera |
|---|---|---|
| **Gerir o programa (todas as empresas)** | Equipe da Franqueadora | cadastrar e importar empresas, editar qualquer empresa, mudar a situação, o funil de todos e o Painel |
| **Trabalhar na própria carteira** | Consultor RisLife | funil, propostas, contratos e edição só das empresas e leads de que é o responsável |
| **Cobranças das empresas** | Equipe e Financeiro da Franqueadora | gerar, dar baixa, cancelar e estornar cobranças e o Acordo de cobrança |
| **Cadastrar titulares e dependentes** | Equipe da Franqueadora, Consultor RisLife, SDR, Recepção, Gerente, Franqueado | incluir, importar, inativar e reativar titulares e dependentes (nas empresas que a pessoa alcança) |
| **Configurações do programa** | Equipe da Franqueadora | preços e divisão padrão, benefícios, vantagens e modelos da rede |

Estas valem **por completo**: o banco lê a mesma matriz, então liberar para
outra função funciona de verdade (por exemplo, dar *Gerir o programa* ao
Gerente faz ele ver e editar todas as empresas). O que a matriz não muda é o
**alcance**: quem tem só a carteira continua limitado às empresas e aos leads
de que é o responsável.

**Como salvar:** marcar **não grava**. Tudo o que você mudou — em qualquer das
três visões — fica numa **barra no rodapé** ("3 alterações em 2 permissões"),
com a lista do que muda ("Recepcionista passa a ter Financeiro"). Clique em
**Salvar** para gravar tudo, ou em **Descartar** para desfazer. Vale para toda
a rede, e passa a valer na próxima tela que a pessoa abrir (peça para ela
recarregar).

**"Diferente do padrão" não é erro.** É o aviso de que a permissão está
diferente do padrão. O padrão é o **original do sistema** até você fixar
outro. Se a diferença é de propósito:

- **Tornar padrão** (na permissão) — o que está valendo vira o padrão. O aviso
  some, e o **Voltar ao padrão** passa a voltar para essa escolha. **Ninguém
  ganha nem perde acesso** ao tornar padrão.
- **Tornar tudo padrão** (no alto) — faz isso de uma vez para todas as
  diferentes, depois de mostrar a lista e pedir confirmação.
- Só dá para tornar padrão o que já está **salvo**: com alteração na barra,
  salve ou descarte antes.
- Na visão **Por permissão**, o rodapé mostra o padrão, quando foi fixado e,
  se for diferente, o **original do sistema** — com **Usar o original como
  padrão** para voltar atrás.

**Três coisas para saber antes de mexer:**

1. **Você não aparece na matriz.** O Admin Master passa por cima de todas as
   permissões, sempre — senão daria para trancar a porta com a chave dentro.
2. **Desligar sempre funciona.** É seguro e imediato.
3. **Ligar** uma permissão com o selo **"o banco também decide"** (Financeiro,
   Estoque, Compras) abre a tela para a pessoa, **mas os dados podem vir
   vazios** — a regra do banco continua a mesma até ser ajustada. E se a
   **ação** for de gravar (lançar, cadastrar, montar lista, configurar) e o
   banco não aceitar aquela função, a tela abre **só para consulta**, com o
   aviso de quem faz. Para lançar pela Franqueadora, a função certa é
   **Financeiro da Franqueadora**; mudar a regra do banco é ajuste de código —
   peça.

**Se errar:** **Voltar ao padrão** (o **↺** na grade) põe o padrão de volta na
barra de alterações — e só vale depois de **Salvar**.

**Fica registrado:** toda alteração vai para a Auditoria, com quem mudou, quando
e quais funções passaram a ter a permissão.

> ⚠️ **No treino, as permissões são cópia do sistema de verdade.** Mude aqui,
> no sistema de verdade: a mudança (e o padrão que você fixar) chega ao treino
> sozinha. No treino a tela é só consulta, e o banco de lá recusa gravar.

---

## 13c. Para o Admin Master: a Auditoria

**Onde:** **Administração → Auditoria**. Só o Admin Master entra — e é o
banco que garante isso, não a tela.

**Para que serve:** responder "quem fez o quê, quando, e o que havia antes".
São sete abas, e a Auditoria abre na primeira (**Painel de uso**). Trocar de
aba mantém a pessoa escolhida.

### Aba Painel de uso — o retrato do uso do sistema

É a que abre. Responde, sem você precisar procurar: **quem está usando o
sistema, quem parou, e o que merece a sua atenção**.

**Filtros (no alto):** os últimos **7, 30 ou 90 dias**; a **unidade**; a
**função**.

> **O que "unidade" quer dizer aqui:** entram as pessoas que **têm função**
> naquela unidade. Quem tem função em duas unidades aparece nas duas, com os
> mesmos números — a pessoa entra no sistema, não numa unidade.

**De cima para baixo:**

1. **Os números.** Quantas pessoas **entraram** (de quantas têm acesso),
   quantas **não entraram** (e quantas **nunca** entraram na vida), a **média
   de dias com acesso**, o **tempo em uso** e a **atividade** (ações nas telas
   mais alterações). Embaixo de cada um, a seta ▲ ou ▼ compara com o período
   anterior do mesmo tamanho. **Sem período anterior, não aparece seta** — o
   painel não inventa uma alta.
2. **O que merece atenção.** O painel lê os números e aponta o que foge do
   esperado. Clique no item para ver **quem** e **quanto**. Cada um tem um selo:
   - **Olhar hoje** — acesso criado há 3 dias ou mais e **nunca usado**
     (acesso sem dono é porta aberta).
   - **Acompanhar** — quem **não entra há 15 dias ou mais**; quem **caiu pela
     metade** no uso, comparado com ele mesmo; quem foi **desconectado por
     inatividade 3 vezes ou mais** (deixa a tela aberta e sai); quem **excluiu**
     ou **exportou** 5 vezes ou mais.
   - **Para saber** — quem fica **conectado por horas quase sem usar**; quem
     **entra e não registra nada**.

   Sem nada fora do esperado, a lista diz isso e fica vazia.
3. **Pessoas que entraram, por dia.** Uma barra por dia. Pare o mouse na barra
   para ver o dia, as pessoas, os acessos e as ações.
4. **Os seis rankings**, cada um com os cinco primeiros:
   - **Quem mais acessou** — em quantos dias do período entrou.
   - **Quem ficou mais tempo conectado** — com o tempo em uso ao lado.
   - **Quem mais teve atividade** — ações nas telas mais inclusões, alterações
     e exclusões.
   - **Quem menos interagiu** — entre quem entrou: quem fez menos coisas.
   - **Quem menos acessou** — entre quem entrou ao menos uma vez.
   - **Há mais tempo sem entrar** — quem **nunca entrou** vem primeiro.

   Clique no **nome** para abrir o dia a dia da pessoa.
5. **Uso por função** e **uso por unidade.** Quantos entraram, a média de dias,
   de tempo em uso e de ações. Clique na função ou na unidade para filtrar o
   painel por ela.
6. **Quando o sistema é usado.** Dia da semana × hora: quanto mais escura a
   casa, mais movimento. A frase em cima diz o **pico** e quanto acontece
   **fora de segunda a sexta, das 7h às 19h**.

> ⚠️ **Ranking não é veredito.** Tempo em uso não é produtividade: quem atende
> na cadeira toca pouco na tela. Por isso existe o **uso por função** — compare
> a pessoa com a média de quem faz o mesmo trabalho, e com ela mesma no período
> anterior.

> ⚠️ **Quem entra em cada lista:** os rankings de "menos" e o "há mais tempo sem
> entrar" contam só quem tem **acesso ativo** (quem foi desligado não aparece).
> Os de "mais" contam todo mundo que usou o sistema no período.

> ⚠️ **O registro de acessos começou em 09/10/2026.** Antes disso só existe a
> data do último login de cada pessoa — é ela que o painel usa para dizer "há
> quantos dias não entra" de quem ainda não voltou desde então.

### Aba Online agora — quem está no sistema neste instante

O Painel de uso responde "como o sistema vem sendo usado". Esta aba responde
"e **agora**?". São quatro listas:

| Lista | Quem aparece |
|---|---|
| **Online** | Está com o sistema aberto e mexeu nele nos **últimos 5 minutos** |
| **Ausente** | Está com o sistema aberto, mas sem clicar nem digitar há mais de 5 minutos |
| **Saiu** | Entrou hoje e não está conectado agora — clicou em Sair, ou caiu por inatividade |
| **Não entrou hoje** | Tem acesso ativo e ainda não entrou hoje |

Para quem está online ou ausente, a linha mostra a **função e a unidade**, **em
qual tela** a pessoa está, **a hora em que entrou** e **há quanto tempo foi a
última atividade**. Para quem saiu, a hora em que entrou e até quando esteve.

A página **se atualiza sozinha a cada minuto**, e diz no alto a hora da última
leitura. O botão **Atualizar agora** lê na hora.

**O mesmo aparece em dois outros lugares:**

- **Na barra de cima**, o desenho de **antena com um número verde** — quantas
  pessoas estão online. Um clique abre a lista de quem está conectado (online
  e ausentes), em qualquer tela.
- **No alto do Painel de uso**, o quadro **Agora**, com os quatro números e o
  atalho **Ver quem**.

> **"Em qual tela" é o módulo, não o endereço.** O sistema registra *Agenda*,
> *Prontuários*, *Financeiro*, *Administração › Auditoria* — nunca qual
> paciente a pessoa está vendo. Isso continua na aba **Ações**, com as regras
> dela.

> **"Não informada"** na coluna da tela quer dizer que aquele acesso começou
> antes de o sistema passar a registrar a tela. Some sozinho na próxima vez
> que a pessoa trocar de tela.

> **A última atividade pode estar até um minuto atrás do que aconteceu.** A
> tela avisa o banco no máximo uma vez por minuto.

> **A bolinha do Chat pode discordar por instantes.** O Chat usa os mesmos 5
> minutos, mas conta também o movimento do mouse; esta lista conta clique,
> tecla, toque e rolagem — o mesmo sinal que decide a desconexão por
> inatividade.

> **Quem está "ausente" há muito tempo vai cair sozinho.** Passado o tempo de
> inatividade da função (60 minutos, se ninguém mudou), o acesso é encerrado e
> a pessoa passa para **Saiu**. Ver *Sessão e inatividade*.

> **Só o Admin Master vê.** O resto da equipe continua vendo apenas a bolinha
> ao lado de cada contato, dentro do Chat.

### Aba Alterações — o que mudou, campo a campo

Cada linha é **uma** inclusão, alteração ou exclusão: a data e a hora, quem
fez, o tipo de cadastro e **qual registro** (o código e o nome; quando o
registro não tem nome próprio — um agendamento, uma parcela —, aparece **de
qual cliente** ele é). Numa alteração, a linha já adianta **quais campos**
mudaram.

1. **Clique na linha** para abrir. Aparece a tabela **Campo · Antes ·
   Depois**. Numa inclusão há só o valor gravado; numa exclusão, **o que
   existia**.
2. Use os filtros no alto: **pessoa**, **cadastrou / alterou / excluiu**,
   **em qual cadastro**, **período** e a caixa **código ou nome do registro**
   (digite e aperte Enter).
3. Dentro da linha aberta: **Abrir o prontuário do cliente** e **Ver tudo o
   que mudou neste cliente** (a história inteira daquele cliente, de todos os
   cadastros ligados a ele).
4. A lista traz 200 por vez; no fim há **Ver as 200 anteriores**.

**Quem é "Sistema"?** Nem toda gravação é feita por uma pessoa logada:

- **Sistema (rotina automática)** — tarefas agendadas e regras do próprio
  banco (a cobrança que vence, o aviso que sai sozinho).
- **Sistema (em nome de alguém)** — o servidor gravando depois de conferir a
  permissão da pessoa. A ação **dela** aparece no mesmo horário, na aba Ações.
- **Rita (assistente virtual)** (desde a versão 0.397.0) — a assistente de
  atendimento pelo WhatsApp que está sendo preparada. **Ainda não grava nada**;
  quando começar, o que ela fizer aparece com o nome dela, e ela pode ser
  escolhida no filtro de pessoas. Ela não é uma pessoa da equipe: não entra no
  sistema, não aparece na lista de Risartanos e não conta no Chat.

**O que você vê em português e o que não:** nomes dos cadastros, dos campos
mais comuns, sim/não, dinheiro, datas, funções, fases e situações saem em
português. **Campo pouco usado pode aparecer com um nome meio torto** (ele é
traduzido palavra a palavra) — pare o mouse em cima para ver o nome técnico.
Valor que o sistema não sabe traduzir aparece **como foi gravado**; nunca é
inventado.

**O que fica de fora, e por quê:** no fim da aba há a lista **"O que NÃO
entra nesta lista"**, com o motivo de cada item — o que já é histórico, o que
é calculado a partir de outro cadastro (o saldo do estoque, por exemplo: o
que conta é o movimento, e ele é registrado), o chat da equipe e os registros
técnicos. **Senha e token nunca são gravados:** aparecem como "oculto".

> ⚠️ **A auditoria guarda o conteúdo completo, inclusive dado pessoal e de
> saúde** (decisão da direção, 09/10/2026). Por isso ela é só do Admin Master
> e não deve ser fotografada nem copiada para fora do sistema. **Quando um
> cliente é anonimizado, o que foi registrado antes continua aqui.**

> ⚠️ **Começa em 09/10/2026.** O que foi alterado antes dessa data não tem o
> "antes e depois" — só o registro da ação, na aba Ações.

**Se aparecer o aviso "N cadastro(s) ainda não estão sendo registrados":** foi
criado um cadastro novo no sistema e ele ainda não entrou na auditoria. Avise
o suporte (botão de relato) — é um ajuste rápido.

### Aba Ações — o que cada pessoa fez nas telas

Consultou uma ficha, exportou um relatório, entrou, saiu. Filtros: pessoa,
ação, tipo de registro e período. Quando o registro é um cliente, o nome do
tipo é um atalho para o prontuário.

### Aba Acessos — um registro por login

O dia, a hora em que entrou, como saiu (saiu, inatividade, virada do dia), o
**tempo em uso**, o **tempo parado**, o navegador e o endereço de internet.
Embaixo, o último login de cada pessoa.

**Até quando o acesso conta:** até a **última atividade** da pessoa — ou até o
clique em **Sair**. Quando é o sistema que encerra (inatividade, virada do
dia), ele só percebe no próximo clique, que pode ser no dia seguinte; esse
intervalo **não** entra como tempo parado. "Parado" são as pausas **dentro** do
acesso.

### Aba O dia de uma pessoa

1. Escolha a **pessoa** e o **dia** (ou use **← dia anterior** / **dia
   seguinte →**).
2. No alto, o resumo: quando **entrou**, a **última atividade**, o tempo **em
   uso** e **parado**, quantas **ações nas telas** e quantas **alterações**
   (quantas inclusões, alterações e exclusões, e em quantos registros).
3. Embaixo, **o dia em ordem**, do primeiro ao último ato. As linhas com a
   seta são alterações: clique para ver o antes e o depois.

O botão **Auditoria** na ficha de acesso de um Risartano abre direto nesta
aba, com a pessoa escolhida.

### Aba Relatório de atividade — os números, com planilha

Responde "quem usou o sistema, quanto e para quê" num período.

1. Escolha **De** e **até** (sem escolher, vêm os últimos 7 dias; o máximo é
   92 dias — pedindo mais, o relatório fica com os 92 mais recentes **e
   avisa**), a **pessoa** (ou todas), a **unidade**, a **função** e a leitura:
   - **Resumo por pessoa** — uma linha por pessoa, somando o período:
     **dias com acesso** (em quantos dias ela entrou, de quantos do período),
     **acessos**, tempo **em uso** e **parado**, quantas vezes **caiu por
     inatividade**, **ações** nas telas, e quanto **cadastrou, alterou e
     excluiu**. Quem mais usou vem primeiro. Clique no **nome** para ver o dia
     a dia daquela pessoa.
   - **Dia a dia** — uma linha por pessoa e por dia, com a hora em que
     **entrou** e a **última atividade**. Clique na **data** para abrir "O dia
     de uma pessoa" e ver o que ela fez, em ordem.
2. No fim, **Com acesso ativo e sem nenhum acesso no período**: quem pode
   entrar e não entrou nem uma vez (só aparece no relatório de todos).
3. **Baixar planilha (Excel)** leva o que está na tela — mesmo período, mesma
   pessoa, mesma leitura — para uma planilha formatada, com linha de total.

**Como ler os números:**

- **Em uso** é o tempo clicando ou digitando. **Parado** são as pausas dentro
  do acesso. Os dois somados dão quanto tempo a pessoa ficou conectada.
- **O acesso conta até a última atividade** (ou até o clique em Sair) — nunca
  até "agora", e nunca até a hora em que o sistema o encerrou sozinho. A aba
  esquecida aberta não vira horas de trabalho.
- **Unidade** filtra por quem **tem função** nela; **função** filtra por quem a
  exerce em qualquer unidade. Os dois juntos: quem tem aquela função naquela
  unidade.
- **Ações** são o que as telas registram: consultar uma ficha, exportar,
  cadastrar. Entrar e sair não contam. Passe o mouse no número para ver
  quantas foram consultas e quantas exportações.
- **Cadastrou / alterou / excluiu** são as gravações, registradas pelo banco
  **desde 09/10/2026**. Antes disso essas colunas ficam vazias.
- Na planilha o tempo vem em **minutos** (para somar e ordenar), arredondado
  linha a linha — a soma pode diferir em 1 ou 2 minutos da tela.

> ⚠️ **Tempo em uso não é produtividade.** O dentista que atende o dia inteiro
> toca pouco na tela; a recepção toca o tempo todo. Compare a pessoa com ela
> mesma em outros dias, não uma função com outra.

> ⚠️ **Baixar a planilha fica registrado** na aba Ações ("Exportou · Relatório
> de atividade"), com o período. A planilha traz só nomes e números — nenhum
> dado de paciente.

## 13d. Para o Admin Master: assinaturas digitais (ZapSign)

**O que é.** O riSZon está ganhando assinatura digital com validade jurídica
(pela ZapSign) para contratos, TCLE, orçamentos aprovados, autorizações de
imagem e contratos de adesão do Empresarial. O módulo entra **em etapas**
(desde a versão 0.373.0): a primeira trouxe o menu **Assinaturas**, as
permissões e a tela de configurações da rede; a segunda (0.374.0) trouxe o
**envio ao paciente** e os **modelos de documento**; a terceira (0.375.0), o
**retorno da ZapSign** — a situação muda sozinha quando alguém assina — e a
fila **Minhas assinaturas pendentes**; a quarta (0.376.0), o **detalhe de
cada pacote** — visualizar o PDF, baixar, reenviar, cancelar e reenviar como
pacote novo (13d.4); a quinta (0.378.0), o **contrato de adesão do
Empresarial** (13d.5); a sexta (0.380.0), **o que o sistema faz sozinho** —
lembretes, vencimento, consumo do plano e a conferência com a ZapSign (13d.6);
a sétima (0.381.0), **o painel e os relatórios** (13d.7).

**Quem vê o menu "Assinaturas".** Quem tem a permissão **Assinaturas** no grupo
**Assinaturas digitais** de Administração → Permissões (13b). Por padrão:
Consultor Comercial, Consultor Empresarial (RisLife), Assistente Comercial,
Financeiro da Franqueadora, Gerente de Unidade e Coordenador Clínico. Recepção,
dentistas, TSB e ASB não veem — e podem ganhar pela tela, sem mudança de
programa.

> ⚠️ **Aqui a permissão vale também no banco.** Nos outros módulos, ligar uma
> permissão abre a tela e o banco pode continuar barrando. No módulo de
> assinaturas o banco **lê a mesma matriz**: ligar na tela libera de verdade, e
> desligar fecha de verdade. Duas regras não passam pela matriz: o Admin Master
> sempre pode, e o Consultor RisLife só enxerga os pacotes das empresas e dos
> leads em que ele é o responsável.

**As oito permissões do grupo:** Assinaturas (o menu), Enviar para assinatura,
Cancelar envio, Ver pacotes e documentos, Baixar o PDF assinado, Painel da
unidade, Painel da rede (libera a leitura de todas as unidades; nasce com o
Financeiro da Franqueadora) e Configurar as assinaturas (nasce **sem nenhuma
função** — só o Admin Master; liberável na tela).

**A tela de configurações** (`/assinaturas/configuracoes`, botão
**Configurações** no alto de Assinaturas; só quem tem "Configurar as
assinaturas"):

| Bloco | O que decide |
|---|---|
| **Prazos e autenticação** | O **corte da autenticação reforçada** (padrão R$ 5.000,00: acima disso o cliente assina com selfie + código; abaixo, só a assinatura na tela); a **validade do link** para paciente (7 dias) e empresa (15 dias); os **dias de lembrete** a quem enviou (2 e 5); as **faixas de espera** do painel (2, 5, 7 dias); e após quantas horas sem notícia o sistema confere na ZapSign (6) |
| **Plano ZapSign** | **Nome do plano**, **Documentos por mês no plano** e **Avisar ao atingir (%)** (padrão 80%). Cada pacote enviado conta como um documento no mês, mesmo que seja cancelado depois. A caixa "A ZapSign manda e-mail aos signatários" fica **desligada** por padrão: o link vai pelo WhatsApp ou copiado |
| **Mensagem padrão do link** | O texto que acompanha o link no WhatsApp. Campos permitidos: `{{nome}}`, `{{unidade}}`, `{{link}}`, `{{prazo}}`. Campo que não existe é apontado na hora |
| **Relatório mensal** | Quem recebe o relatório do mês anterior por e-mail, no dia 1º. Uma pessoa por linha: `Nome <email>` ou só o e-mail. O envio depende do serviço de e-mail, que entra em outra etapa; até lá a lista fica guardada |

Clique em **Salvar configurações**: tudo é gravado de uma vez e fica registrado
na Auditoria ("Configuração das assinaturas digitais"). A tela mostra ainda, no
alto, se a **conta ZapSign** deste ambiente tem o token configurado e se é
**sandbox** (teste, sem validade jurídica — o treino) ou **produção**. O token é
cadastrado na Vercel, nunca nesta tela.

> ⚠️ **Treino e produção têm configurações separadas** (regra geral da seção
> 0b do guia técnico): o que você ajustar no treino não vale no sistema real.

### 13d.1. Enviar um documento para o paciente assinar (0.374.0)

**Quem pode:** quem tem **Enviar para assinatura** no grupo Assinaturas digitais
(por padrão Consultor Comercial, Consultor Empresarial, Assistente Comercial,
Financeiro da Franqueadora e Gerente de Unidade; o Admin Master sempre).

**Onde está o botão:**

| Tela | Botão | O que já vem preenchido |
|---|---|---|
| Ficha do paciente, cabeçalho e aba **Documentos** | **Enviar para assinatura** | Os dados do paciente e, se houver, o último orçamento em negociação ou aceito |
| Apresentação → painel de **fechamento** (cliente aceitou) | **Enviar para assinatura**, ao lado de "Imprimir orçamento para assinar" | Os procedimentos, o valor final e as condições da negociação aceita |
| Ficha → aba **Plano** (plano aprovado) | **Enviar plano para assinatura** | Os procedimentos e o total do plano aprovado |

**A janela tem três passos:**

1. **O que vai no pacote.** Escolha um **kit** (Início de tratamento = contrato +
   consentimento; Orçamento aprovado) ou marque os modelos um a um. Dá para
   juntar **PDFs avulsos** (exames, termos de fora), até 8 MB cada e 10 MB no
   pacote inteiro (desde a 0.426.0 o arquivo sobe direto ao armazenamento ao
   preparar; antes, PDF acima de 1 MB dava erro). Tudo vira **um PDF só**, com capa e índice. A capa e o
   rodapé de cada página trazem a **razão social da unidade** e o CNPJ, **sem
   o logotipo da Risarte** (0.384.0). **Unidade sem razão social cadastrada não
   envia:** o sistema diz *"A unidade não tem razão social cadastrada"* e
   onde cadastrar (Administração → Clínicas). O pacote sai sempre pela
   **unidade do paciente** (a de cadastro ou a preferida): aberto numa unidade
   com quem o paciente só está compartilhado, a janela usa a dele (0.429.0).
2. **Quem assina.** O sistema monta a ordem: **1º o paciente** (ou o
   **responsável legal**, se for menor de idade — sem responsável cadastrado o
   envio é barrado); **2º as testemunhas** que o modelo pede (escolhidas na
   lista da equipe); **3º quem assina pela Risarte** (o gerente da unidade, quem
   envia, ou uma pessoa fixa — conforme o modelo). Cada pessoa só recebe a vez
   depois que a anterior assinou. A janela mostra a **autenticação** que o
   paciente vai enfrentar: simples (assinatura na tela) ou **reforçada** (selfie +
   código pelo WhatsApp ou e-mail) quando o modelo exige ou o valor passa do
   corte da rede. O quadro **"O que falta para enviar"** lista o que impede:
   CPF ausente ou inválido, pessoa sem telefone com DDD nem e-mail, testemunha
   a menos, representante sem cadastro na equipe. O CPF inválido já aparece
   antes, na ficha do cliente (**"CPF inválido no cadastro"**, no painel
   Precisa de atenção). No treino, o cliente com CPF inventado se resolve com
   **Gerar CPF de teste** no cadastro dele.
3. **Conferir e enviar.** O PDF aparece inteiro na tela, com o número do pacote
   (`ASS-000001`), as páginas e até quando o link vale (até as **23:59 de
   Brasília** do último dia, desde a 0.428.0; antes vencia às 20:59). **Enviar para
   assinatura** cria o documento na ZapSign. Fechar a janela antes disso
   descarta o rascunho. Clicar duas vezes, ou enviar o mesmo pacote em duas
   abas, **não cria dois documentos** (0.426.0): a segunda tentativa avisa
   *"Este pacote já está sendo enviado (outro clique ou outra aba)"* — confira
   a ficha antes de tentar de novo.

**Depois do envio:** para cada pessoa, três botões — **Abrir no WhatsApp**
(abre a conversa com a mensagem padrão e o link, você só aperta enviar),
**Copiar o link** (a mensagem inteira vai para a área de transferência) e
**Assinar agora** (abre o link ali mesmo, para quem está no balcão). As
pessoas da 2ª e 3ª posição só conseguem assinar quando chegar a vez delas.

**Acompanhar:** o bloco **Assinaturas digitais** na aba Documentos da ficha
lista cada pacote com a situação (Enviado, Parcialmente assinado, Assinado,
Recusado, Expirado, Cancelado), até quando vale e quem já assinou — e, desde
a 0.376.0, os botões de cada pacote (Visualizar, Baixar, Reenviar, Cancelar)
e o link **Detalhe** (13d.4).

**A situação muda sozinha** (0.375.0): a cada assinatura, recusa ou
vencimento a ZapSign avisa o sistema, e o bloco passa a Parcialmente
assinado, Assinado (com "concluído em"), Recusado (com o motivo) ou Expirado,
dizendo quem já assinou — sem recarregar a tela. Se a página estiver
aberta, ela se atualiza em segundos; de qualquer jeito, a cada minuto.

> ⚠️ **Texto provisório.** Os modelos nasceram com texto escrito pelo
> sistema, não pelo jurídico. Enquanto o Admin Master não trocar o texto e
> desmarcar "Texto provisório" em cada modelo, o PDF sai com a marca d'água
> **TEXTO PROVISÓRIO**. Não envie a um paciente de verdade antes disso.
> **O contrato de prestação de serviços já tem o texto padrão da rede**
> (0.383.0) e sai sem a marca; o TCLE, o orçamento aprovado e a autorização de
> uso de imagem continuam provisórios.

**Responsável legal com e-mail.** No cadastro do paciente, o responsável ganhou
o campo **E-mail do responsável**: quando o paciente é menor, é ele quem assina,
e a ZapSign precisa de telefone com DDD ou e-mail para entregar o link.

### 13d.2. Os modelos de documento (Admin Master)

Em **Assinaturas → Configurações → Abrir os modelos**. Cinco modelos vêm
prontos: contrato de prestação de serviços (2 testemunhas, assina o gerente da
unidade), termo de consentimento (TCLE), orçamento aprovado (assina quem
envia), autorização de uso de imagem e o contrato de adesão empresarial (que
lê o texto do Empresarial, Configurações → Contrato). Em cada um dá para
editar:

- **o texto** — preâmbulo, cláusulas (com título, em ordem) e fecho. Os
  **campos entre chaves duplas** (`{{paciente_nome}}`, `{{unidade_cnpj}}`,
  `{{tratamento_procedimentos}}`, `{{documento_data_extenso}}`…) são
  preenchidos pelo sistema na hora do envio; a lista completa aparece embaixo do
  texto, e campo que o sistema não conhece **não deixa salvar** — sairia
  impresso cru num documento que vai para assinatura;
- **o resumo da apresentação** — o campo `{{apresentacao_resumo}}` traz o
  que o Consultor escreveu no cockpit. O contrato padrão o tem no parágrafo
  terceiro da Cláusula 12ª. Desde a 0.383.0 o envio **não** espera o resumo:
  vazio, o campo sai como *"(não registrado até a data da assinatura deste
  documento)"*;
- **a autenticação do cliente** — simples, reforçada sempre, ou pelo valor;
- **as testemunhas** — nenhuma, uma ou duas;
- **quem assina pela Risarte** — alguém com um papel na unidade (ou o
  Titular), quem envia, ou ninguém;
- **os selos** — ativo (aparece na janela de envio) e texto provisório.

Cada salvamento fica na Auditoria ("Modelo de documento para assinatura").

**O contrato de prestação de serviços padrão da rede** (0.383.0). O texto saiu
do contrato que as unidades já usavam, sem os dados de cliente e de unidade
(entram pelos campos), revisado e aprovado pelo dono. São 14 cláusulas. As
regras que a equipe mais encontra:

| Assunto | Onde | O que diz |
|---|---|---|
| Falta sem desmarcar com 24 h | Cl. 3ª §8 | multa de 50% do valor da consulta odontológica da tabela da unidade, por hora agendada; não cobra em caso fortuito ou força maior **comprovado por documento** (atestado, boletim de ocorrência) |
| Gasto fora do orçamento | Cl. 3ª §2 | informado antes e cobrado com a concordância do cliente; na urgência durante o procedimento, comunicado logo depois |
| Atraso de pagamento | Cl. 3ª §6 | suspende a prestação dos serviços até regularizar |
| Uso de imagem | Cl. 6ª §6 | autorizado no próprio contrato |
| Abandono | Cl. 9ª | 3 faltas seguidas, 30 dias sem voltar ou 30 dias de atraso; a unidade notifica e espera 30 dias |
| Desistência | Cl. 10ª §1 | cobra o que foi feito (sem o desconto do tratamento completo) e os materiais; do que sobrar do valor pago, a unidade retém 50% de multa e devolve o resto |
| Registros da apresentação | Cl. 12ª | o cliente declara saber que a apresentação e a negociação podem ter sido registradas (anotação, gravação, transcrição, resumo) e que a unidade pode usá-los; vale o que foi assinado |
| Exames e documentação | Cl. 13ª §3 | entregues ao final, depois de pagos os custos e as multas |
| Foro | Cl. 14ª | a cidade da unidade, ou a do cliente, se ele preferir |

**A razão social da unidade** (0.384.0). O nome da CONTRATADA em todo documento
que o cliente assina — contrato, termo de consentimento, orçamento aprovado,
autorização de imagem, a capa e o rodapé — é a **razão social**, nunca o nome
de fantasia ("Risarte Cambé"), e nenhum deles leva o logotipo da Risarte.
O Admin Master cadastra em **Administração → Clínicas → Editar**, campo
**Razão social**. Sem ela, o envio para assinatura é recusado, e o orçamento
impresso mostra um aviso amarelo (só na tela) antes de colher a assinatura. No
Empresarial, a contratada é a razão social de Configurações → Contrato.

### 13d.3. Quem assina pela Risarte: Minhas assinaturas pendentes (0.375.0)

Quem foi escolhido num envio como **testemunha** ou **representante da
Risarte** assina pelo próprio sistema, na vez certa:

1. Quando chega a sua vez (o cliente já assinou; depois, as testemunhas; por
   último, a Risarte), o **sino** avisa "É a sua vez de assinar" — também
   para quem já tinha aberto o link antes (0.428.0) — e o **Início**
   mostra o cartão "1 documento espera a sua assinatura".
2. Em **Minhas assinaturas pendentes** (menu Assinaturas → ou pelo cartão, ou
   pelo aviso) está a lista: o número do pacote, o paciente, os documentos e o
   papel em que você assina. O botão **Assinar agora** só aparece na sua vez;
   antes disso a linha diz "ainda não é a sua vez".
3. **Assinar agora** abre o link da ZapSign: a assinatura é feita lá, na tela.
   Assim que ela registra, a linha some da sua fila e o pacote avança.

A fila é de **qualquer pessoa logada** — ser chamado a assinar não depende de
ter o módulo Assinaturas no menu. Quem nunca foi chamado nunca vê nem o cartão
nem o aviso.

**Quando todos assinam:** quem enviou recebe o aviso "Pacote assinado por
todos"; o PDF assinado é guardado no cofre do sistema (quem pode baixar e o
detalhe do pacote chegam na etapa seguinte); e, se o pacote tinha o contrato
ou o orçamento aprovado de uma negociação aceita, o passo **Contrato
assinado** do fechamento (Apresentação) é marcado sozinho — o painel diz
"marcado pela assinatura digital em dd/mm". A cópia ao paciente **por
e-mail** depende de o serviço de e-mail estar cadastrado (variáveis
`RESEND_API_KEY` e `EMAIL_FROM` na Vercel); sem ele a cópia fica na fila e o
caminho continua sendo o WhatsApp.

**Recusa e vencimento:** se o cliente recusar na ZapSign, o pacote fica
Recusado com o motivo e quem enviou é avisado; se o link vencer, fica Expirado
e quem enviou é avisado. Para tentar de novo, use **Reenviar como novo
pacote** no detalhe (13d.4).

> ⚠️ **Para o retorno chegar, o webhook tem de estar cadastrado na conta
> ZapSign** (URL `/api/webhooks/zapsign` do ambiente e o segredo
> `ZAPSIGN_WEBHOOK_SECRET`, o mesmo cadastrado na Vercel). Sem isso o pacote
> fica "Enviado" para sempre, mesmo depois de assinado. É tarefa do Admin
> Master, uma vez por ambiente (treino com a conta sandbox; produção com a
> conta real).

### 13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)

**Onde fica.** Menu **Assinaturas → Pacotes enviados** (a lista, com filtros
de situação, público e — para quem vê a rede — unidade, e busca pelo número
`ASS-…` ou pelo nome do cliente; Enter para buscar). Clique no número para
abrir o pacote. Na ficha do paciente, aba **Documentos**, cada pacote tem os
mesmos botões e o link **Detalhe**.

**O que a página mostra:** a situação (com a cor de sempre), a **etapa**
(Cliente → Testemunhas → Risarte, a de agora em azul e as concluídas em
verde), quando foi enviado e por quem, até quando vale, quando o cliente
assinou e quando concluiu; os **signatários** com a situação e a hora de cada
assinatura (e quando cada um foi lembrado); os **documentos** com a página em
que cada um começa; e **O que aconteceu** — envio, cada assinatura, recusa,
vencimento, quem visualizou, baixou, reenviou ou cancelou.

**Os botões — cada um só aparece para quem tem a permissão:**

| Botão | Quando aparece | O que faz |
|---|---|---|
| **Visualizar** | Para quem tem *Ver pacotes e documentos* | Abre o PDF dentro do sistema (também no celular): páginas, zoom, **Ir para o documento…** (pula para o início de cada um) e, ao lado, quem já assinou. Enquanto falta alguém, é o PDF **enviado**; depois que todos assinam, o **assinado**. Não tem botão de baixar: quem só visualiza não baixa |
| **Baixar assinado** | Pacote **Assinado**, para quem tem *Baixar o PDF assinado* | Baixa o PDF com as assinaturas e o registro da ZapSign. Logo depois da última assinatura, o sistema leva alguns instantes para buscar o PDF na ZapSign; até lá o botão não aparece e a página avisa |
| **Baixar cópia** | Para quem tem *Baixar o PDF assinado* | Escolha um documento do pacote: sai **só aquele documento**, tirado do PDF original, com a faixa **"CÓPIA — não assinada digitalmente — pacote ASS-…"** em todas as páginas. Serve para consulta; a prova é o PDF assinado |
| **Reenviar** | Pacote aguardando assinatura, para quem tem *Enviar para assinatura* | Mostra quem ainda falta assinar com **Abrir no WhatsApp**, **Copiar o link** e **Assinar agora** (a mensagem padrão das configurações). O sistema anota quando cada pessoa foi lembrada. Com os e-mails da ZapSign ligados nas configurações, aparece também **Reenviar pelo e-mail da ZapSign** (vai a todos os pendentes; a ZapSign pede alguns minutos entre um reenvio e outro) |
| **Cancelar** | Pacote aguardando assinatura, para quem tem *Cancelar envio* | Pede o **motivo** (obrigatório) e cancela também **na ZapSign**: o link para de funcionar. Se a ZapSign não responder, **nada é cancelado** e a tela diz o motivo — tente de novo. O pacote não some: fica na lista como Cancelado, com o motivo e quem cancelou. Desde a 0.429.0 ele nunca aparece como "Recusado" por causa do próprio cancelamento |
| **Reenviar como novo pacote** | Pacote **Recusado, Expirado ou Cancelado**, para quem envia | Monta um pacote novo com os **mesmos documentos e as mesmas pessoas**, prazo novo contado de hoje, e mostra o PDF para conferir antes de **Enviar para assinatura**. Os dados preenchidos são os do envio original; o texto do modelo é o atual. **CPF, telefone e e-mail de quem assina vêm do cadastro de hoje** (corrigiu o telefone? o reenvio já leva o novo) e passam pela mesma conferência do envio; e se o mesmo documento já foi **assinado por todos** em outro pacote, o reenvio é recusado — para um documento novo, use **Enviar para assinatura** na ficha, que pede o motivo (0.428.0). Os dois pacotes apontam um para o outro ("Reenvio de…" / "Reenviado como…") |

> ⚠️ **Pacote assinado não pode ser cancelado** — nem pelo sistema, nem pela
> ZapSign. Para quem cancela, o botão aparece apagado com esse aviso. E
> nenhum pacote é apagado, assinado ou não.

> ⚠️ **Ao cancelar, avise o paciente.** A ZapSign mostra a quem abrir o link
> cancelado a frase *"Esse documento foi recusado! O emissor foi notificado
> sobre sua recusa"* — como se ele tivesse recusado. É o texto da ZapSign, não
> do riSZon (visto no teste real, 03/11/2026).

**O mesmo documento não é assinado duas vezes** (desde a versão 0.394.0):

- **Já aguardando assinatura** para o mesmo paciente (ou a mesma empresa): a
  janela **não deixa enviar** e mostra o pacote aberto. Quem pode cancelar tem
  o botão **Cancelar o anterior e enviar este** — o anterior é cancelado também
  na ZapSign (os links dele param) com o motivo "Substituído por um novo envio
  do mesmo documento", e o novo é preparado em seguida. O banco também recusa:
  nem dois cliques seguidos, nem duas abas, criam dois envios.
- **Já aguardando, mas o cliente já assinou** (desde a versão 0.397.1): o
  paciente — ou o representante da empresa — assinou a parte dele e o pacote
  espera só as testemunhas ou a Risarte. A janela mostra **quem já assinou e
  quando** e **quem falta**, e **não é preciso enviar de novo**: use **Abrir o
  pacote** (ou **Assinar agora**, quando quem falta é você) e conclua as
  assinaturas que faltam. Se for mesmo para refazer, **Cancelar mesmo assim**
  pede uma segunda confirmação — o cliente terá de assinar tudo de novo, e a
  assinatura dele no pacote cancelado deixa de valer.
- **Já assinado por todos** (desde a versão 0.401.1): a janela **não deixa
  enviar**. Ela mostra o pacote concluído, **quem assinou e quando**, e o botão
  principal é **Abrir o pacote** — o PDF assinado já está lá, e o cliente não
  precisa assinar de novo. Se for mesmo um **documento novo** (por exemplo, o
  contrato de outro tratamento), o **Gerente da unidade** ou o **Admin** clica em
  **É um documento novo**, escreve o **motivo** (pelo menos 10 letras) e usa
  **Enviar de novo com este motivo**. O motivo fica na história do pacote novo
  (**O que aconteceu**). Para as outras funções o aviso diz que só o Gerente ou o
  Admin pode liberar.
- PDF avulso (enviado do computador) não entra nessa conferência.

**Auditoria.** Cada visualização, download, reenvio e cancelamento fica na
Auditoria ("Pacote de assinatura digital") e em **O que aconteceu**, com quem
fez e quando.

**Quem pode, por padrão** (muda em Administração → Permissões, grupo
Assinaturas digitais): visualizar e baixar — os mesmos do menu, inclusive o
Coordenador Clínico; reenviar, cancelar e reenviar como novo — Consultor
Comercial, Consultor Empresarial, Assistente Comercial, Financeiro da
Franqueadora e Gerente de Unidade. O Coordenador vê e baixa, mas não reenvia
nem cancela. **O link de assinatura de cada pessoa e os dados dela (CPF,
telefone, e-mail) só aparecem para quem reenvia**, e todo PDF aberto ou baixado
passa pelo sistema, que confere a permissão e registra na Auditoria (0.426.0).
Os botões de cada pacote seguem a mesma regra do banco: a equipe da
**Franqueadora** que tem a permissão vê e usa os botões também nos pacotes das
unidades do seu escopo (0.429.0; antes via o pacote, mas sem os botões).

### 13d.5. O contrato de adesão do Empresarial (0.378.0)

**Onde fica.** No funil, na tela do contrato (*Empresarial → Funil → a empresa
→ Ver o contrato*) e na aba **Envio e selos** da ficha (desde a 0.379.0); e na
ficha da empresa (aba **Contratos**, e os pacotes também na aba **Documentos**).
O passo a passo completo está no manual do Empresarial, seção 6.10.1.

**Vários documentos num pacote só.** O contrato de adesão vai primeiro; depois,
na ordem escolhida, PDFs do computador e PDFs já guardados na aba Documentos da
empresa. Tudo vira um documento na ZapSign, com capa e índice, e cada pessoa
assina uma vez. O envio pelo funil entra sozinho na lista da aba Envio e selos.

**O que muda em relação ao paciente:**

- O PDF é **o contrato da tela**, montado com a proposta salva, com o **Anexo
  I**. Campo em branco no contrato **bloqueia** o envio; os avisos em âmbar não
  bloqueiam, mas quem envia confirma que leu.
- Quem assina pela empresa é o **responsável da proposta** (corrigível na
  janela, só para aquele envio). Depois as **duas testemunhas** da equipe da
  Franqueadora e, por último, quem o modelo define pela Risarte (hoje, o
  **titular**). Se o nome for diferente do representante citado no texto do
  contrato, a janela avisa.
- A **autenticação** é a do modelo, sem o corte de R$ 5.000; o **prazo** é o
  de empresas (15 dias). O pacote sai pela **Franqueadora**.
- Quando todos assinam, o selo **Contrato assinado** do funil **se marca
  sozinho**.
- **Reenviar como novo pacote** ainda não vale para empresas.
- O **Consultor RisLife** só envia e só vê os pacotes das empresas e dos leads
  em que é o responsável — o banco recusa os outros.

### 13d.6. O que o sistema faz sozinho: lembretes, vencimento e consumo (0.380.0)

**Todo dia, às 05:10:**

- **Pacote vencido.** O que ainda aguardava assinatura e passou do prazo vira
  **Expirado**, e quem enviou recebe no sino *"Link de assinatura venceu"*. Se
  ainda for preciso, use **Reenviar como novo pacote** (13d.4). Se alguém
  assinou na ZapSign bem no limite e o aviso chegou atrasado, a conferência de
  hora em hora acerta: com todos assinados, o pacote passa a **Assinado**
  (0.428.0).
- **Lembrete a quem enviou.** Nos dias marcados em *Assinaturas →
  Configurações → Lembrar quem enviou nos dias* (padrão: 2 e 5 dias depois do envio), se o
  **cliente** ainda não assinou, quem enviou recebe no sino *"Cliente ainda não
  assinou"*, com o link do pacote. Um aviso por pacote e por dia. **O sistema
  não manda nada ao cliente sozinho** (decisão do dono): quem enviou decide se
  reenvia o link pelo WhatsApp ou pelo e-mail da ZapSign (13d.4). Pacote que já
  passou do cliente (esperando as testemunhas ou a Risarte) não gera lembrete.
- **Consumo do plano da ZapSign.** Com os **Documentos por mês no plano**
  cadastrados nas Configurações, o sistema conta os documentos do mês (a ZapSign cobra ao
  criar, então conta até o pacote cancelado). Ao passar do **Avisar ao atingir (%)**
  (padrão 80%) e ao chegar a 100%, **os Admin Master** recebem aviso no
  sino e por e-mail — uma vez por mês em cada faixa. Sem limite cadastrado,
  não há alerta.

**De hora em hora:**

- **Conferência com a ZapSign.** Pacote aguardando assinatura e sem notícia há
  mais de 6 horas (*Configurações → Conferir na ZapSign após (horas sem notícia)*) é
  consultado na ZapSign: se alguém assinou ou recusou e o aviso da ZapSign não
  chegou, a situação se acerta sozinha, do mesmo jeito que pelo aviso.
- **PDF assinado que faltou.** Se o PDF não veio na hora da última assinatura,
  o sistema busca de novo — até 12 vezes; depois para e avisa o Admin (0.428.0).
- **E-mails.** A cópia assinada ao cliente e os alertas de consumo saem pela
  fila, com até 3 tentativas. **Sem o serviço de e-mail configurado (Resend),
  eles esperam na fila** — nada se perde, e saem quando for configurado. A
  cópia vai a **cada pessoa do lado do cliente com e-mail** (paciente,
  responsável legal, representante da empresa) e **só sai com o PDF assinado
  anexado**: se o PDF ainda não chegou, ela espera. Alerta de consumo com mais
  de 7 dias não sai mais (0.428.0).
- **Falhas avisam (0.428.0).** O **Admin Master** — e quem enviou o pacote —
  recebe no sino quando: o contrato foi assinado mas **a venda não fechou
  sozinha**; o contrato de adesão foi assinado mas **o selo do lead não foi
  marcado**; **o PDF assinado não veio** da ZapSign; um envio que falhou deixou
  **o documento aberto na ZapSign**. Cada falha avisa uma vez, com o link do
  pacote. Se a **rotina diária parar** (mais de 26 horas sem rodar), o Admin
  Master também é avisado.

**Onde acompanhar.** Em *Assinaturas → Configurações*, o quadro **Rotinas
automáticas** mostra quando cada rotina rodou pela última vez e o que fez
(quantos venceram, foram lembrados ou conferidos), o consumo do mês e quantos
e-mails estão na fila.

### 13d.7. O painel e os relatórios (0.381.0)

**Onde fica.** Menu **Assinaturas** — a página abre no painel. Aparece para
quem tem **Painel da unidade** (vê só as unidades onde tem essa permissão — 0.429.0) ou **Painel da rede**
(vê todas; por padrão Financeiro da Franqueadora e Admin). O Consultor RisLife
vê só as empresas dele. Quem não tem nenhum dos dois vê os atalhos
**Pacotes** e **Minhas pendentes**.

**Filtros:** período (*Este mês*, *Últimos 30 dias*, *Mês passado*, *Este ano*
ou *Escolher datas*), unidade, público (pacientes ou empresas), documento e
quem enviou.

**Os números — cada um abre a lista dos pacotes, logo abaixo:**

| Número | O que conta | A lista mostra |
|---|---|---|
| **Enviados** | enviados no período | todos, do mais recente |
| **Assinados** | concluídos no período (e a % dos enviados no período que já assinaram) | a data da conclusão |
| **Faltam assinar** | aguardando **agora** (não depende do período): quantos esperam o cliente e quantos esperam a equipe | há quantos dias e quem está segurando (o cliente, as testemunhas ou a Risarte) |
| **Recusados** | recusados no período | o motivo que o cliente deu na ZapSign |
| **Vencidos** | vencidos no período | a data em que o prazo acabou |
| **Cancelados** | cancelados no período | o motivo e quem cancelou |

Em cada linha: **Abrir o pacote** e o link da origem — **Abrir a
negociação** (o painel de negociação e fechamento do paciente, ou a ficha do
lead no funil do Empresarial), **Abrir a ficha** (pacote enviado pela ficha do
paciente) ou **Abrir a empresa** (aba Contratos).

**Também no painel:** o tempo de resposta do cliente (mediana e média — do
envio à assinatura do cliente), o tempo total até concluir, o consumo do plano
da ZapSign, os pacotes que faltam assinar **por tempo de espera** (clique numa
faixa para ver a lista), enviados × assinados por semana (por mês em períodos
longos), os motivos de cancelamento e, para quem vê a rede, a tabela **Por
unidade** (clique numa unidade para filtrar).

**Relatórios** (botão no alto do painel): os mesmos filtros, **uma linha por
pacote ou por documento**, e dois botões — **Baixar em PDF** (com a identidade
da Risarte) e **Baixar planilha (Excel)**. O relatório traz os números do
período e as listas de assinados, faltam assinar, recusados, vencidos e
cancelados. Cada download fica na **Auditoria**.

**Relatório mensal por e-mail.** No dia 1º, às 06:00, o relatório do mês
anterior (a rede inteira, em PDF, com os números no corpo do e-mail) vai para
quem está em *Assinaturas → Configurações → Relatório mensal*. Sem o serviço de
e-mail configurado, ele espera na fila.

## 13e. Para o Admin Master: o Backlog (0.400.0)

**Onde:** **Administração → Backlog**. Só o Admin Master entra — e é o banco
que garante isso, não a tela.

**Para que serve:** ver, sem precisar perguntar, **o que está em aberto no
sistema e o que já foi resolvido**: defeitos, melhorias, decisões que esperam
por você e tarefas suas. As sessões de desenvolvimento registram aqui o que
encontram e marcam como resolvido o que consertam; **recarregue a página** para
ver o mais novo.

**No alto, três números** (sempre da lista inteira): **Em aberto**,
**Resolvidos** e **Aguardando você**. Clicar num deles mostra aqueles itens.
Logo abaixo, quantos abertos há em cada **prioridade** — clique para filtrar:

- **Urgente** — impede o trabalho, ou é risco de segurança ou LGPD;
- **Alta** — atrapalha o trabalho ou pode dar dado errado;
- **Média** — incomoda, tem contorno;
- **Baixa** — quando der.

**Abas e filtros:** **Abertos** (com Aguardando você e Em andamento),
**Resolvidos** (com os descartados) e **Todos**, cada uma com o número do que
vai mostrar. Filtre por **categoria, prioridade, módulo e situação**, ou busque
pelo código (AP56) ou por uma palavra do título. Os abertos vêm agrupados por
prioridade, Urgente primeiro; os resolvidos, do mais recente.

**O item:** clique para abrir. À esquerda, o detalhe escrito por quem achou; à
direita, **Classificar** — mude a prioridade, a categoria, o módulo e a
situação, e escreva uma **nota**. Ao marcar **Resolvido**, diga a versão (se
houver) e como foi resolvido; ao marcar **Descartado**, o motivo é obrigatório.
"Editar título e detalhe" reescreve o texto. Tudo o que muda entra na **Linha do
tempo** do item, com quem fez e quando — e nada se apaga.

**Escolher vários e pedir a correção (0.401.0):** cada linha tem uma caixa de
escolha (e **Escolher os N da lista** marca todos os que o filtro mostra). A
escolha continua valendo se você trocar de filtro. Com um ou mais escolhidos,
aparece a barra no rodapé:

- **Preparar pedido para resolver** — abre o texto completo dos itens (código,
  classificação e detalhe), com as regras de trabalho para a sessão. **Revise e
  acrescente o que quiser**, depois **Copiar** e cole na conversa com o Claude
  Code. Ao copiar, os itens abertos (e os que aguardam você) passam a **Em
  andamento** — desmarque a caixa se não quiser. Se o navegador não deixar
  copiar, a tela avisa e nada é marcado;
- **Prioridade…** ou **Categoria…** e **Aplicar** — muda todos os escolhidos de
  uma vez (cada um ganha a mudança na sua linha do tempo);
- **Limpar** desfaz a escolha.

Resolver e descartar continuam item a item, porque cada um tem o seu "como".

**Novo item:** o botão **Novo item** registra algo que você notou; o código
(AP…) é dado pelo sistema.

**Categorias:** o botão **Categorias** mostra cada uma com quantos itens tem.
Crie, renomeie e mude a ordem (o número). Categoria com itens não se apaga:
**desative** — ela some da escolha de item novo e continua nos itens que já a
usam.

**No treino** a lista é uma cópia de ensaio, com um aviso no alto. A lista de
verdade é a da produção.

## 13f. A assistente virtual (Rita)

*(desde a versão 0.413.0)*

**Onde:** menu **Assistente virtual**. Abrem: o **Admin Master**, o **Gerente
da unidade** (só a unidade dele) e a **Franqueadora/Rede**. As outras funções
não veem o menu.

**Para que serve:** a Rita é a assistente de atendimento pelo WhatsApp que
está sendo preparada. **Hoje ela está desligada em toda a rede e não fala com
ninguém.** Esta tela mostra, antes de ela existir de verdade, **o que ela vai
dizer** de cada unidade e **o que ainda falta** para ela poder ser ligada.

**A primeira tela** tem a **rede** (ligada ou desligada) e a lista das
unidades, cada uma com a situação:

- **Ligada** — ela está ligada na unidade;
- **Pausada sozinha** — ela parou porque sumiu um dado de que precisa (o
  motivo aparece ao lado); o Gerente e o Admin recebem o aviso no sino;
- **Pronta para ligar** — nada falta; só ninguém ligou ainda;
- **Desligada** — alguém desligou, ou ainda falta algo (a linha diz quantos
  itens faltam).

**Clique numa unidade** para ver:

1. **Situação** — ligada ou não, desde quando e por quem, e o motivo da pausa.
2. **Falta para ligar** — a lista do que a Rita confere. O que falta aparece
   com o triângulo e diz o que fazer (ex.: "Falta rua, número, bairro… no
   cadastro da unidade").
3. **A unidade** — nome para o paciente, endereço, ponto de referência, link do
   mapa, estacionamento, acessibilidade, WhatsApp e idade mínima de criança. O
   que estiver em branco aparece como **"Não cadastrado"**, em destaque. Muda-se
   em **Administração → Unidades**, aba **Dados públicos**.
4. **Horários e feriados** — o horário de cada dia e os feriados fechados nos
   próximos 45 dias. **Para a Rita, feriado sem decisão da unidade conta como
   fechado.** Muda-se em **Agenda → Configuração**.
5. **A avaliação** — se a unidade oferece, o valor, a duração, a campanha de
   isenção ativa e quem não paga. Embaixo, **o que a Rita pode oferecer** ali.
   **A Rita nunca informa preço de tratamento.**
6. **Quando a Rita passa para a equipe** — quem recebe em horário comercial,
   quem é avisado se ninguém responder e em quantos minutos, quando sobe ao
   Admin Master e a pessoa de reserva. Fora do horário não há transferência: o
   pedido fica para a abertura.
7. **O que aconteceu com a Rita** — as 30 ações mais recentes (ligada,
   desligada, pausada, regras alteradas), com quem fez. Sem telefone e sem
   conversa de paciente.

**Ligar e desligar:**

- **Ligar** a rede ou uma unidade é **só do Admin Master**. O botão **Ligar**
  da unidade só aparece quando a rede está ligada e **nada falta**. Ligar a
  rede não liga nenhuma unidade.
- **Desligar** uma unidade: o **Admin Master** ou o **Gerente da unidade**. O
  motivo é obrigatório; quem precisa saber recebe o aviso no sino (quem
  desligou, não).

**O modo** (Sombra ou Ativa) aparece na Situação, mas **não se muda por esta
tela**: enquanto a Rita não tem o canal do WhatsApp, mudar o modo não teria
efeito nenhum.

**Ainda não dá para editar por aqui** a regra de transferência, a duração da
avaliação, o que cada unidade oferece e os textos ao paciente: isso vem na
próxima etapa. Enquanto isso, cada item diz onde ele se muda hoje.

**Se aparecer "Falta liberar a área rita no Supabase":** o ambiente ainda não
foi preparado para a assistente. Avise o administrador.

## 13g. A Central de Configuração

*(desde a versão 0.423.0; abas Financeiro e Comercial desde a 0.427.0; Cobrança e comunicação desde a 0.439.0; Taxas da franquia desde a 0.440.0, na unidade desde a 0.444.0)*

**Para que serve:** reunir num lugar só toda a configuração comercial e
financeira da rede e de cada unidade. Ela tem dois níveis: a **Rede** (o padrão
que toda unidade segue) e cada **unidade** (só o que for diferente do padrão).
Hoje são cinco abas; as próximas etapas acrescentam outras (Empresarial,
Fiscal…).

**Onde:** **Administração → Central de Configuração** para o Admin Master; no
menu principal, **Central de Configuração**, para quem vê alguma aba. Os
endereços antigos continuam funcionando e levam à aba nova:
**Financeiro → Cadastros → Configuração** abre a aba **Financeiro**, e
**Administração → Regras Comerciais** abre a aba **Comercial**, e
**Financeiro → Rede → Taxas da rede** abre a aba **Taxas da franquia** (da Rede,
para quem a configura; da própria unidade, para o Gerente e o Franqueado).

**Quem vê cada aba:**

| Aba | Quem vê | Quem altera |
|---|---|---|
| **Conta e tarifas** | Admin Master (a permissão **Central de Configuração** nasce sem nenhuma função marcada) | Admin Master |
| **Financeiro** | Admin Master e Financeiro da Franqueadora (rede e todas as unidades); Gerente e Franqueado (só a própria unidade) | Admin Master e Financeiro da Franqueadora |
| **Comercial** | Admin Master | Admin Master |
| **Cobrança e comunicação** | Admin Master e Financeiro da Franqueadora (rede e todas as unidades); Gerente e Franqueado (só a própria unidade) | Admin Master e Financeiro da Franqueadora (o termo de privacidade, só o Admin Master) — ver 13g.5 |
| **Taxas da franquia** | Admin Master e Financeiro da Franqueadora (rede e todas as unidades); Gerente e Franqueado (só a própria unidade, só leitura) | Admin Master e Financeiro da Franqueadora — ver 13g.6 |

**Aba Financeiro.** Multa, juros, arredondamento e o teto da inadimplência —
o que antes ficava em Financeiro → Cadastros → Configuração.

- **Na Rede:** o padrão de todas as unidades. A franqueadora tem o próprio
  bloco, para as cobranças dela.
- **Na unidade:** cada campo mostra **herdado da rede** ou **personalizado**.
  Campo **vazio segue a rede**: só preencha o que for diferente. **voltar ao
  padrão** limpa um campo; **Voltar ao padrão da rede em tudo** apaga a
  configuração própria da unidade. Os **alertas** do financeiro da unidade
  continuam no pé da aba.
- **Carência: fixa em zero.** O campo aparece só para leitura — *o Asaas não
  aplica carência; multa e juros contam do dia seguinte ao vencimento*. O
  sistema recusa outro valor.
- **Arredondamento automático do Asaas** *(desde a 0.435.0, só na Rede;
  padrão R$ 0,10, até R$ 1,00)*. Pagamento pelo Asaas até este valor abaixo do
  devido fecha a parcela sozinho, registrado como arredondamento.
- **Nova cobrança de parcela vencida: até quantos dias** *(desde a 0.433.0,
  só na Rede; padrão 7, de 0 a 30)*. O Asaas não aceita cobrança com
  vencimento no passado: a parcela vencida ganha um vencimento novo, de hoje
  até esse limite. Acima dele, só renegociando.

**Aba Comercial.** O que antes ficava em Administração → Regras Comerciais:
desconto máximo, desconto à vista, máximo de parcelas, meios de pagamento
aceitos, parcela mínima por meio, validade do orçamento e a **cadência do
follow-up**.

- **Na Rede:** o padrão. **Na unidade:** o ajuste dela — campo vazio segue a
  rede. Unidade sem ajuste mostra o formulário em branco: preencha só o que
  for diferente e salve.
- No pé da aba, **Condições dos programas (só leitura)**: o que o PPR+ e o
  Empresarial permitem a mais para quem participa deles, com o caminho de onde
  essas condições se editam hoje.

**Histórico de alterações:** no pé de cada aba, quem mudou o quê e quando. O
Gerente vê o histórico da aba Financeiro da própria unidade; o da aba Comercial
é só do Admin Master.

### 13g.1. Aba Conta e tarifas (Admin Master)

A conta Asaas da unidade, o que o Asaas cobra por meio de pagamento e o que
falta para a unidade poder cobrar pelo riSZon. A permissão **Central: gravar a
chave da conta Asaas** também nasce sem nenhuma função marcada.

**Nada é cobrado ainda.** Nesta etapa o riSZon só se liga à conta Asaas e
confere se está tudo pronto. Nenhuma cobrança sai daqui. E o sistema só aceita
**conta de teste (sandbox)**: chave de produção do Asaas é recusada até a etapa
de homologação.

**A tela inicial:** o nível **Rede** (a conta da franqueadora e as carteiras
que só recebem repasse) e a lista de **unidades**, cada uma com o selo:

- **Pronta para cobrar** — está tudo conferido e o Admin Master marcou;
- **Tudo conferido — falta o Admin Master marcar**;
- **Ainda não pode cobrar** — falta algum item (o número aparece ao lado);
- **Não foi possível conferir** — o banco não respondeu. A unidade é tratada
  como **não pronta**.

**Dentro de uma unidade, no alto, a lista do que falta.** Cada item diz como se
resolve:

1. **Conta Asaas validada** — a chave de API gravada e aceita pelo Asaas.
2. **Identificador de carteira (walletId)** — vem sozinho do Asaas.
3. **Webhook ativo** — o aviso de pagamento. O riSZon cria sozinho ao gravar a
   chave.
4. **Tarifas** — vêm da consulta ao Asaas.
5. **Chave Pix cadastrada na conta** — cadastrada no painel do Asaas. Sem ela,
   o QR Code do PIX vale só até o fim do dia.
6. **Split habilitado** — no painel do Asaas: **Integrações › Segurança ›
   Habilitar Split**. O Asaas não informa isso ao riSZon: depois de habilitar,
   clique em **Declarar: o split está habilitado**.
7. **Termo de autorização do franqueado registrado** — o documento em que a
   unidade autoriza a franqueadora a operar a conta Asaas dela. *(desde a
   0.526.0)* O termo assinado se envia em **Documentos**, no checklist da
   unidade (`FRA-09`); aceito lá, este item se preenche sozinho e a Central
   mostra o código do documento (seção 13l.5). O registro à mão continua como
   reserva do Admin Master.
8. **Antecipação automática desligada** — no painel do Asaas. Ligada, ela
   diminui o repasse à franqueadora.

Com os oito itens conferidos, aparece o botão **Marcar como pronta para
cobrar**. **A marcação cai sozinha** se um item voltar a faltar (por exemplo, a
chave foi apagada no Asaas). A tela diz quando caiu e por quê, e o sistema não
cobra de unidade que não está pronta.

**A conta da unidade, passo a passo:**

1. **Abrir o cadastro da conta** (unidade sem conta).
2. **Registrar o termo:** a data em que foi assinado, o nome de quem assinou e,
   se quiser, uma observação. A data não pode ser futura.
3. **Gravar a chave:** o franqueado gera a chave de API no painel do Asaas da
   conta dele (**Integrações › Chaves de API**). Ela é **colada direto nesta
   tela** — nunca enviada por WhatsApp, e-mail ou chat. O riSZon confere a
   chave no Asaas, guarda num cofre e **nunca mais a mostra**: a tela passa a
   dizer só "Chave gravada em… · Último uso em…". Depois de gravar, o riSZon
   cria o webhook e busca as tarifas sozinho.
4. **Conferir** a situação no Asaas, o webhook (com o último aviso recebido) e
   as conferências do painel.

**Quem grava a chave:** o Admin Master. O **Gerente da própria unidade** também
pode, mas só depois de duas coisas: o termo registrado **e** a permissão
**Central: gravar a chave da conta Asaas** liberada para ele. O Financeiro da
Franqueadora vê a Central, mas não grava a chave.

**Botões da conta:**

- **Verificar agora** — confere de novo a chave, a situação, as tarifas, a chave
  Pix e a antecipação. O riSZon faz isso **sozinho uma vez por semana**, o que
  também impede que o Asaas desative a chave por falta de uso (ele desativa a
  chave parada há 3 meses). Se a verificação falhar porque o Asaas recusou a
  chave, a unidade deixa de estar pronta e o Admin Master recebe um aviso no
  sino.
- **Criar o webhook / Recriar o webhook** — quando o aviso de pagamento não foi
  criado ou precisa ser refeito.
- **Trocar a chave** — cola uma chave nova no lugar da antiga.
- **Desativar esta conta…** — pede o motivo; apaga a chave e o aviso de
  pagamento, e tira a unidade de "pronta". O cadastro e o histórico ficam.

**Tarifas:** a tabela mostra o que o Asaas cobra por boleto, PIX, débito e
crédito (à vista e por faixa de parcelas), em quantos dias o dinheiro cai e a
vigência. Tarifa **promocional** aparece com a data de fim, e a tarifa cheia já
aparece valendo a partir do dia seguinte. Quando o Asaas muda uma tarifa, a
antiga é encerrada e a nova começa: nada é apagado. São as mesmas tarifas que o
financeiro usa para lançar a taxa (Financeiro → Adquirentes, com o nome
**Asaas**). Esse adquirente **não** vira o padrão da unidade: as baixas de hoje
continuam com o adquirente que a unidade já usa.

**Histórico de alterações:** no pé da aba, mostra quem mudou o quê e quando
(conta, termo, marcação de pronta, tarifas).

**Se aparecer "A conta Asaas ainda não existe neste banco":** as migrações da
integração (4000 a 4002) ainda não rodaram neste ambiente. Nada pode ser
gravado nesta aba até rodarem.

### 13g.2. Cobrança de parcela pelo Asaas

*(desde a versão 0.433.0; em testes: as permissões nascem só com o Admin
Master)*

**Para que serve:** gerar, para uma parcela que já existe, a cobrança no Asaas
(boleto, Pix ou cartão à vista) e mandar o link ao paciente. Só funciona na
unidade **pronta para cobrar** (aba Conta e tarifas).

**Onde:** na ficha do paciente, aba **Financeiro**, embaixo de cada parcela em
aberto.

**Quem pode:** três permissões novas em **Administração → Permissões** —
**Cobranças: ver**, **Cobranças: emitir** e **Cobranças: cancelar**. Hoje só o
Admin Master as tem. Mesmo com a permissão, o sistema confere a função: emitem
o Admin Master, o Financeiro da Franqueadora, o Gerente e a Recepcionista da
unidade; cancelam o Admin Master, o Financeiro da Franqueadora e o Gerente.

**Gerar a cobrança:** **Gerar cobrança no Asaas** → escolha a forma (já vem a
da parcela) → confira o valor, o vencimento, a multa e os juros e **quem
paga** → **Gerar**.

- **Quem paga** é o **responsável financeiro** marcado no cadastro; sem ele, o
  próprio paciente. Paciente menor sem responsável financeiro, ou CPF de quem
  paga vazio ou inválido: o sistema recusa e diz o que corrigir.
- **Parcela em dia:** o valor cheio com o desconto de pontualidade valendo até
  o vencimento; depois dele, a multa e os juros da parcela.
- **Parcela vencida:** escolha um **vencimento novo**, de hoje até o limite da
  rede (aba Financeiro). O valor já vem com a multa e os juros **até essa
  data**, sem desconto de pontualidade; a cobrança nova não tem multa de novo,
  só os juros do mês a partir do vencimento novo. Mais que o limite, só
  renegociando.
- **Cartão:** à vista, digitado pelo paciente na página do Asaas. O riSZon
  nunca recebe dado de cartão.
- Não geram cobrança agora: parcelas de **cartão parcelado**, **crédito
  recorrente** e **depósito à vista**, e venda sem contrato assinado.

**Depois de gerada:** a situação, **Link** (copia), o ícone que abre a fatura,
**WhatsApp** (mensagem pronta com o link para quem paga), **Pix** (copia e
cola) e **Linha digitável** (boleto). Uma parcela tem **uma** cobrança ativa
por vez.

**Enquanto a cobrança está ativa a parcela fica travada:** não muda valor,
vencimento, forma, não é cancelada, renegociada nem apagada, e o **Dar baixa**
some. Para mudar, cancele a cobrança antes.

- **Recebeu no balcão** — o paciente pagou na clínica: o sistema cancela a
  cobrança no Asaas e, confirmado, abre o registro do recebimento. Se ele já
  pagou pelo Asaas, nada é cancelado.
- **Cancelar cobrança** — pede o motivo e cancela no Asaas; o link para de
  funcionar.
- **Tentar de novo** — aparece quando o Asaas não respondeu. O sistema
  pergunta ao Asaas antes de criar outra: nunca sai cobrança duplicada.
- **Já cobrada fora do riSZon** — quando a cobrança foi feita direto no Asaas:
  o riSZon não gera outra e a baixa continua manual. **Desfazer** tira a
  marcação.

**A baixa do pagamento pelo Asaas é automática** *(desde a 0.435.0)*:

- quando o Asaas avisa que o paciente pagou, o riSZon dá a baixa sozinho, na
  conta **Asaas** da unidade, com a taxa e a data em que o dinheiro cai
  informadas pelo próprio Asaas. A baixa aparece como **Asaas (automático)**;
- se for o primeiro pagamento de uma venda com contrato assinado, a **venda
  fecha** junto (antes da baixa);
- Pix aparece já como dinheiro disponível; boleto e cartão primeiro como
  **Paga pelo Asaas · aguardando o dinheiro cair** e depois disponível;
- **pagou a mais** (por exemplo, juros de uns dias de atraso): a diferença
  entra como juros; **pagou a menos até R$ 0,10** (configurável na aba
  Financeiro da rede): a parcela fecha como **arredondamento (automático)**;
  acima disso, o saldo fica em aberto e o Gerente é avisado;
- **pagamento em duplicidade** (pagou no balcão e depois o boleto no banco, por
  exemplo): não há baixa em dobro. A ficha mostra o quadro **Pagamento em
  duplicidade pelo Asaas**, e o Gerente, o Financeiro ou o Admin escolhe
  **Abater em outra parcela** ou **Devolvido** (a devolução é feita no painel
  do Asaas);
- **estorno pelo Asaas**: a baixa é desfeita e a parcela volta a ficar em
  aberto, mas a **taxa da rede continua devida**. O Financeiro da Franqueadora
  e o Admin podem **Dispensar a taxa**, com motivo, no histórico da parcela;
- **cobrança vencida**: o Gerente recebe um **resumo diário** por unidade, em
  vez de um aviso por parcela. Estorno, contestação no cartão, duplicidade,
  cobrança apagada ou alterada no painel do Asaas geram aviso na hora.

**Avisos do Asaas com erro** (Admin Master): na aba **Conta e tarifas** da
Central aparecem os avisos que não puderam ser processados, com o motivo e o
botão **Reprocessar**. Nada se perde: o riSZon também tenta de novo sozinho
todo dia e no próximo aviso.

**A baixa manual (Registrar recebimento), desde a 0.433.0:**

- **O valor já vem calculado:** parcela + benefício perdido + multa + juros na
  data do recebimento. Quem recebe só muda se o paciente pagou menos.
- **Valor menor é baixa parcial**, para todos que dão baixa (Recepcionista,
  Gerente, Financeiro da Franqueadora, Admin Master): o saldo continua em
  aberto, a multa e os juros continuam sobre o valor cheio, e o saldo pode
  ganhar uma cobrança nova no Asaas. A Recepcionista não dá desconto nem
  dispensa multa e juros — isso continua igual a antes.
- **Valor maior que o devido** é recusado, como antes.
- **Com cobrança do Asaas ativa, o Dar baixa some:** use **Recebeu no balcão**
  (cancela a cobrança e abre a baixa). Cobrança marcada como feita fora do
  riSZon continua com baixa manual.
- A **taxa da rede** é calculada sobre o valor que entrou em cada baixa, uma
  vez só.

**Quitação por valor menor** *(Gerente da unidade e Admin Master)*: no
**Registrar recebimento**, digite o valor que o paciente pagou e marque
**Quitar a parcela por este valor**; o motivo é obrigatório. A parcela fica
paga e a diferença é **dispensada**, nesta ordem: juros, multa, benefício
perdido e, por último, o principal. Só o principal dispensado entra no
financeiro como **Descontos concedidos**; a taxa da rede é calculada sobre o
que entrou. A ficha mostra a dispensa com o valor, o motivo, quem e quando, e
a Franqueadora vê. A Recepcionista recebe valor menor só como baixa parcial
(o saldo fica em aberto).

### 13g.3. Selo "Em atraso"

*(desde a versão 0.437.0)*

**Para que serve:** avisar, sem mostrar valor, que o paciente tem parcela em
atraso, para a **recepção tratar do pagamento com discrição, fora da sala
clínica**. O selo **não bloqueia nada**: o paciente é agendado e atendido
normalmente.

**Como aparece:** "Em atraso há N dias", em vermelho, no cabeçalho da ficha, no
card da agenda ("atraso Nd") e na janela do agendamento, e no cockpit da
avaliação. N conta os dias **desde o vencimento** da parcela mais antiga em
aberto. Não existe selo "em dia": sem atraso, nada aparece.

**Quando acende:** só depois de **3 dias úteis** do vencimento (sábado, domingo
e feriado nacional não contam), o tempo da compensação do boleto. Multa e juros
não mudam: contam desde o vencimento, e a aba **Financeiro** mostra a parcela
como **vencida** desde o dia seguinte ("vencida há N dias", o cartão e o filtro
**Vencidas**). "Em atraso" fica só para o que já passou da tolerância. O aviso "cobrança(s) em
atraso" no alto da ficha, o número vermelho da aba Financeiro e o filtro "em
atraso" da lista de Prontuários seguem a mesma regra do selo. Os 3 dias são do
Admin Master ou do Financeiro da Franqueadora mudar, na Central de Configuração,
aba **Financeiro** da rede (**Selo "Em atraso": depois de quantos dias úteis**).

**Quem vê:** a permissão **Selo "Em atraso"** em **Administração → Permissões**.
Começa com o **Gerente de Unidade** e o **Franqueado** (o Admin Master sempre
vê). Depois que o dono liberar, também a **Recepcionista**, o **Consultor** e o
**Assistente Comercial** e o **Financeiro da Franqueadora**. **Dentistas,
auxiliares e SDR nunca veem**, mesmo que a permissão seja marcada para eles.

**O que fazer quando ver o selo:** a recepção conversa com o paciente (ou com o
responsável financeiro) no balcão, em particular, e oferece as formas de
acertar: o link da cobrança, **Recebeu no balcão** ou a renegociação com o
Gerente. Nunca comente o atraso na sala clínica nem na frente de outros
pacientes.

### 13g.4. Painel de cobranças

*(desde a versão 0.437.0; em testes: nasce só com o Admin Master)*

**Onde:** **Financeiro → Cobranças**. Duas abas:

- **A receber do Asaas:** o que os pacientes **já pagaram** e o Asaas **ainda
  não creditou**. Mostra o total, quanto cai **hoje** (inclusive o que já
  passou da data prevista), nos **próximos 7, 30 e 60 dias**, dia a dia, por
  meio de pagamento e, para a rede, por unidade, sempre com **bruto, taxa do
  Asaas e líquido**. Quando o Asaas avisa que creditou, a cobrança sai daqui e
  o dinheiro aparece na conta **Asaas** da unidade. O cartão parcelado entra
  quando o riSZon passar a emitir cartão parcelado.
- **Cobranças emitidas:** todas as cobranças emitidas pelo riSZon, com filtros
  por situação, meio, período (pela data de emissão, vencimento ou pagamento) e
  unidade, e o link para a ficha. **Cobranças criadas direto no painel do
  Asaas não aparecem.** O botão **Baixar planilha** gera o Excel; cada download
  fica registrado na **Auditoria** com quem baixou, quando e com quais filtros.

**Quem vê:** a permissão **Painel de cobranças**. O **Gerente de Unidade** e o
**Franqueado** veem a própria unidade; o **Admin Master** e o **Financeiro da
Franqueadora**, a rede, com filtro por unidade. A **Recepcionista não vê**. Na
produção, enquanto a integração está em testes, só o Admin Master.

### 13g.5. Régua de avisos do Asaas e comprovante

*(desde a versão 0.439.0)*

A **régua** é o conjunto de avisos que o **Asaas** manda ao pagador da
cobrança (o paciente ou o responsável financeiro): cobrança criada, lembretes
antes do vencimento, linha digitável do boleto, cobrança vencida, pagamento
recebido e cobrança alterada. Quem envia é o Asaas, por **e-mail, SMS,
WhatsApp ou ligação**; a clínica não precisa fazer nada.

**Onde:** **Central de Configuração → aba Cobrança e comunicação**.

- **Na Rede:** a régua é **uma só para toda a rede**. O **Admin Master** e o
  **Financeiro da Franqueadora** escolhem, em cada aviso, o prazo (quando dá) e
  os canais. O lembrete antes do vencimento pode ser de 5, 10, 15 ou 30 dias; o
  outro lembrete é sempre no dia do vencimento (o Asaas não deixa mudar). Os
  avisos que o Asaas mandaria para a própria unidade ficam sempre desligados: o
  riSZon já avisa a equipe.
- **Na Unidade:** o botão **Ligar a régua desta unidade** (Admin Master e
  Financeiro), quantos pagadores estão sem e-mail, sem celular ou pediram para
  não receber, e o **custo estimado por mês**. O **Gerente** e o **Franqueado**
  veem a aba da própria unidade, sem mexer.

**Antes de ligar:** o **Admin Master** declara, uma vez, que o **termo de
privacidade** foi atualizado com o Asaas como operador. Sem a declaração,
nenhuma unidade liga. Nenhuma unidade nasce ligada.

**Ao ligar uma unidade**, o riSZon manda ao Asaas o **e-mail e o celular** dos
pagadores dela (da ficha do paciente ou do cadastro do responsável financeiro)
e aplica a régua em cada um, em até **10 minutos**. As cobranças **já abertas**
passam a receber os **próximos** lembretes; o aviso "cobrança criada" não é
reenviado para elas. Celular só vai quando é celular de verdade (DDD + 9 + 8
dígitos). Um canal só é ligado para quem tem o contato: sem e-mail, o pagador
não recebe e-mail; sem celular, não recebe SMS nem WhatsApp. Quando o contato
é preenchido na ficha, o riSZon atualiza o Asaas sozinho.

**Ao desligar**, os avisos param. O e-mail e o celular continuam no Asaas e só
são apagados se a conta Asaas da unidade for desativada. Com a régua
desligada, o Asaas **não envia nada** ao pagador — nem a confirmação de
pagamento.

**O custo** fica na conta Asaas da unidade:

- **E-mail e SMS** são cobrados pela **mensageria**: uma vez por cobrança (não
  por aviso), só quando a cobrança é paga, descontada na compensação.
- **WhatsApp e ligação** são cobrados **a cada envio**, paga ou não a cobrança.

**WhatsApp:** a mensagem sai de um número oficial do Asaas, não da clínica. Se
o pagador responder, um assistente do Asaas orienta a procurar a clínica — a
resposta **não chega à clínica**. O WhatsApp só sai se houver **saldo** na
conta Asaas da unidade; quando a conta fica sem saldo, o Gerente e o Admin
recebem um aviso e a aba mostra o alerta.

**No treino:** o ambiente de teste usa o sandbox do Asaas, que envia e-mail e
SMS de verdade. Por isso, no treino, só recebem avisos os contatos de uma
lista de permitidos do servidor, que começa vazia; a aba da unidade avisa
quantos contatos estão na lista. Os demais pagadores ficam com os avisos
desligados, mesmo com a régua ligada.

**"Não receber avisos de cobrança"** (ficha do paciente → aba **Financeiro**):
quando o paciente (ou o responsável) pede para não receber, a **Recepcionista**,
o **Gerente**, o **Financeiro da Franqueadora** ou o **Admin Master** registra,
com o motivo. Vale para aquele **CPF em todas as unidades**. Voltar a receber:
só o **Gerente**, o **Financeiro** ou o **Admin**.

**Comprovante:** quando o pagamento é confirmado, a cobrança na ficha mostra
**Ver comprovante** e **Enviar comprovante pelo WhatsApp** (abre o WhatsApp com
a mensagem pronta para o telefone do pagador). Vale com a régua desligada e
para quem pediu para não receber avisos: é a clínica quem envia, quando o
paciente pede.

### 13g.6. Taxas da franquia e o split

*(desde a versão 0.440.0)*

**Para que serve:** as taxas que a rede cobra das unidades e **o split**: nas
cobranças emitidas pelo riSZon, as taxas percentuais (royalty, fundo de
propaganda, centro de planejamento e comercial) saem **da própria cobrança do
paciente, na hora do pagamento**, direto para a carteira da rede. O que é
retido assim **não entra na conta a pagar** da unidade.

**Onde:** Central de Configuração → **Rede** → aba **Taxas da franquia**. Em
cima, o quadro **Split das taxas**; embaixo, a mesma tela de taxas de antes
(padrão da rede, acordo da unidade, campanhas e o apurado do mês).

**O quadro Split das taxas:**

- **Para onde vai cada taxa.** Sem escolha, vai para a **conta raiz** da
  franqueadora. O fundo de propaganda pode ter carteira própria, quando
  existir.
- **Tolerância por cobrança** (padrão **R$ 0,10**). O Asaas arredonda os
  centavos; se ele repassar até este valor a menos, a diferença é absorvida.
  Acima disso, **o que faltou vira conta a pagar da unidade**.
- **Multa e juros da cobrança à unidade.** Para a cobrança mensal da
  franqueadora à unidade (taxas fixas e taxas que não passaram pelo split),
  quando paga em atraso. **Em branco = sem multa e sem juros.** Os
  percentuais seguem o contrato de franquia.
- **Não existe desconto por pagar em dia** nas taxas da franquia: o split
  retém o percentual cheio. O campo antigo "Desconto se pagar em dia" saiu da
  tela.

**Quando a cobrança sai com split:** a unidade precisa ter o **split
habilitado** no painel do Asaas (declarado na aba Conta e tarifas). O primeiro
split aceito pelo Asaas confirma o item sozinho. A franqueadora não faz split
para si mesma. Sem isso, a cobrança sai **sem split, como antes**, e a taxa
vira conta a pagar.

**A conta (para quem confere):** o Asaas desconta a tarifa dele antes de
repassar. Para o repasse fechar **exatamente no percentual sobre o valor
pago** (com desconto, multa ou juros), o riSZon ajusta o percentual e
acrescenta uma pequena parte fixa. A diferença é de **até 2 centavos por
carteira, sempre a favor da unidade** — o repasse nunca passa do percentual.

**Teto de segurança:** se, no pior caso (maior desconto e maior tarifa), as
taxas passassem do valor líquido da cobrança, ela **não sai** e o Gerente, o
Financeiro e o Admin são avisados. Acontece em parcela muito pequena.

**O que o Asaas avisa:**

- **Split liquidado:** o riSZon grava o valor que caiu na carteira da rede e
  compara com o devido (a tolerância decide).
- **Split bloqueado por divergência:** aviso ao Gerente, ao Financeiro e ao
  Admin. Há 2 dias úteis para corrigir; depois disso o Asaas cancela.
- **Split cancelado:** a taxa daquela cobrança **volta para a conta a pagar**
  da unidade.
- **Repassado a mais** que o devido: aviso ao Financeiro e ao Admin, que
  decidem entre abater e dispensar.

⚠️ **Mudança de taxa com cobrança em aberto.** Por enquanto, quando uma taxa
muda (percentual, campanha ou tarifa do Asaas), o split das cobranças já
emitidas **não é atualizado**. O que vale é a taxa do dia do pagamento: se o
repasse ficar abaixo, a diferença acima da tolerância vira conta a pagar; se
ficar acima, vira aviso ao Financeiro. A atualização automática do split das
cobranças em aberto vem na próxima entrega.

**A taxa retida já nasce paga.** O custo existe — só não passa pela conta a
pagar. No **apurado do mês** (aba Taxas da franquia e Financeiro → Rede →
Taxas da rede), a coluna **Conta a pagar / split** mostra **"pago no split
 R$ X"** em cada taxa; quando o mês todo foi retido, não existe conta a pagar
de taxa naquele mês (ela nem é criada). O que não passou pelo split continua
na conta a pagar, ao lado.

**No razão:** a taxa retida aparece como despesa da unidade e receita da
franqueadora, por taxa, liquidada quando o Asaas avisa. O resultado (DRE) da
unidade mostra o custo inteiro, retido ou pago pela conta.

**A fila do split (desde a 0.444.0).** Quando uma taxa, campanha, destino
ou tarifa do Asaas muda, o riSZon **atualiza sozinho o split das cobranças em
aberto**, a cada 10 minutos, **as vencidas e as de vencimento mais próximo
primeiro** (até 150 por unidade a cada rodada). Só o split muda: o boleto, o
Pix e o link continuam os mesmos, e **o paciente não recebe aviso**.

- **Na aba da unidade** (Central → a unidade → Taxas da franquia): se a unidade
  emite com split (e, se não, por quê), quantas cobranças esperam o split novo e
  a previsão, as que tiveram erro no Asaas (tentam de novo sozinhas) e as
  últimas atualizações. O Admin Master e o Financeiro têm **Atualizar agora**
  (cada uso fica na auditoria). Na Rede, a mesma fila por unidade.
- **Na ficha**, a cobrança mostra quando o split foi atualizado e por quê
  (taxa, campanha, destino, tarifa).
- **Todas as taxas da unidade em zero** (isenção ou campanha): o split só é
  retirado com a confirmação do Financeiro ou do Admin, com motivo. Sem
  confirmar, fica o que está.
- **Paga antes da fila chegar:** se só a **tarifa do Asaas** mudou, a diferença
  é absorvida. Se mudou uma **taxa da rede ou campanha**, vale a tolerância
  (acima de R$ 0,10, conta a pagar).
- **Cartão já confirmado** perto do crédito: o Asaas não deixa mudar; vale a
  tolerância.
- **Saldo da conta da franqueadora:** um estorno devolve o split, e a conta
  pode ficar **negativa** — o Financeiro é avisado. Com um **saldo mínimo**
  definido na aba (em branco = sem aviso), o aviso vem antes.

### 13g.7. Pedir estorno

*(desde a versão 0.444.0)*

**Para que serve:** devolver ao pagador uma cobrança paga pelo Asaas, pedindo
pelo riSZon (estorno **total**; o estorno de **parte** está na seção 13g.19; a contestação no cartão continua à mão).

**Quem pode:** quem tem o **acesso de autorização da conta Asaas da unidade**
(o código que o Asaas manda por SMS ou pelo aplicativo). Por padrão o
**Franqueado**; o Admin Master pode liberar o **Gerente**, na aba Taxas da
franquia da unidade (bloco **Quem pode pedir estorno**). O Admin Master sempre
pode. **O riSZon nunca pede, recebe nem guarda esse código.**

**Pix e cartão — passo a passo:**

1. Na ficha do paciente, aba **Financeiro**, na parcela paga, **Pedir
   estorno**. Escreva o motivo (obrigatório) e confirme.
2. A cobrança fica **"Estorno aguardando autorização"**.
3. Quem tem o acesso da conta Asaas **autoriza no Asaas** (painel ou
   aplicativo) com o código que recebe.
4. Quando o Asaas avisa que o estorno foi feito, o riSZon **desfaz a baixa** (a
   parcela volta a ficar em aberto) e **a taxa da rede continua devida** pela
   unidade (o Financeiro pode dispensá-la, com motivo).

**Boleto — passo a passo:**

1. Antes: o termo de privacidade precisa estar declarado pelo Admin Master (o
   mesmo da régua) e o **pagador** (o responsável financeiro, quando houver)
   precisa ter **celular e e-mail válidos na ficha** — o Asaas exige os dois.
   Sem isso, o botão diz o que falta (ex.: "Falta o e-mail válido do
   pagador"); sem o termo, o estorno é feito no painel do Asaas.
2. **Pedir estorno**: a tela mostra **qual celular e qual e-mail serão
   enviados ao Asaas** e avisa que o Asaas vai mandar o link a esse número
   (SMS) e a esse e-mail.
3. A cobrança fica **"Estorno aguardando o pagador"**, com **Copiar link** e
   **Enviar pelo WhatsApp**.
4. **O que o pagador recebe:** o SMS e o e-mail do Asaas com um link seguro, onde ele
   informa os dados bancários e envia os documentos pedidos. O riSZon **não
   recebe** esses dados. O dinheiro só volta depois disso.
5. O Asaas pode **negar** o estorno do boleto: a cobrança volta para "Paga" e
   quem pediu e o Financeiro são avisados.
6. **Os avisos de cobrança do pagador não mudam** por causa do celular e do
   e-mail. Se a régua da unidade estiver **desligada**, os dois são
   **apagados** no Asaas quando o estorno termina.

**Quando o Asaas recusa**, a tela mostra o motivo que ele deu (ex.: "O Asaas
recusou: … o seu cliente não possui um e-mail válido").

**Baixa que veio do Asaas não se estorna à mão.** Nas baixas automáticas do
Asaas, o botão **Estornar** do histórico de recebimentos dá lugar ao aviso
*estorno pelo "Pedir estorno"*: o estorno manual desfaria a baixa só no riSZon,
com o dinheiro ainda recebido no Asaas. As baixas feitas no balcão continuam
podendo ser estornadas como antes.

**Pedido parado:** o Asaas não deixa cancelar o pedido pelo riSZon. Para
desistir, cancele no painel do Asaas ou simplesmente não autorize. Pedido
parado há mais de 1 dia útil avisa quem pediu e o Financeiro; pedido cancelado
no Asaas volta a cobrança para "Paga".

**Auditoria:** o pedido, quem pediu, o motivo e o resultado; no boleto, quando
o celular e o e-mail foram enviados e quando foram apagados (sem os dados).

### 13g.8. Repasses da franquia

*(desde a versão 0.446.0; em testes: nasce só com o Admin Master)*

**Onde:** **Financeiro → Rede → Repasses da franquia**. Não é o "Repasses" dos
dentistas (Financeiro → Análise → Repasses): aqui estão as **taxas da rede**
(royalty, fundo de propaganda, centro de planejamento e comercial) que a
unidade paga.

**O período:** o mês atual por padrão; escolha outro **Mês** ou um intervalo
**De / Até** (até 400 dias). Tudo conta pela **data do pagamento**; o
"liquidado no período" conta pela data em que o Asaas liquidou.

**As partes da tela, de cima para baixo:**

- **Saldo da franqueadora** (só para quem vê a rede): o saldo da conta Asaas da
  franqueadora, com alerta quando está **negativo** (um estorno pode ter tirado
  dela) ou **abaixo do mínimo**. A rotina diária confere o saldo às 00:05; o
  botão **Atualizar saldo** *(desde a versão 0.447.0)* confere na hora. Embaixo
  do valor aparece quando foi a última conferência. Cada leitura fica registrada.
- **Resumo:** uma linha por unidade, com o total da rede: a **taxa devida** no
  período, quanto foi **paga no split**, quanto está **a receber**, quanto
  **foi para a conta a pagar** e a conta a pagar de taxa **aberta** e
  **vencida**.
- **Recebido com split × por fora:** como o dinheiro entrou (Asaas com split,
  Asaas sem split com o motivo, dinheiro, maquininha e outros cartões, depósito
  e Pix manual, cobrança externa), a **fatia** de cada forma no total da
  unidade e a **média da rede** ao lado. Fatia "por fora" 10 pontos acima da
  média fica destacada. Recebimento estornado não conta como recebido; a taxa
  dele, se continua devida, aparece em **Estornado (taxa mantida)**.
- **Liquidado por unidade e taxa:** a conferência é **por cobrança**: o devido
  e o liquidado das **mesmas** cobranças. O que o Asaas ainda não liquidou fica
  em **A receber**, não vira diferença. Diferença até a tolerância (R$ 0,10 por
  cobrança) é **absorvida**. **Provável mensageria:** se a unidade tem os avisos
  do Asaas ligados e a falta é do tamanho da tarifa de mensageria, aparece uma
  nota, não uma divergência, enquanto o Asaas não confirmar se essa tarifa sai
  do valor líquido. Em **Cobrança por cobrança**, cada linha com a carteira, a
  taxa, o devido, o liquidado e a situação.
- **Repasses a receber:** as taxas de cobranças já pagas que o Asaas ainda não
  liquidou, de **qualquer período**, pela **data prevista** de crédito (no
  cartão, cerca de 32 dias depois). Passou da data: **atrasado**.
- **Divergências e ocorrências:** falta acima da tolerância (foi para a conta a
  pagar), repasse a maior, split cancelado ou bloqueado, estorno (a taxa
  continua devida) e taxa dispensada depois do estorno. **Só para conferir:**
  cada linha leva à ficha; abater ou dispensar fica para a cobrança mensal da
  franquia.
- **Dispensas do período:** as quitações por valor menor e os arredondamentos,
  com o valor de cada natureza (principal, benefício, multa, juros), quem
  dispensou e o motivo.

**Planilha:** cada parte tem o botão **Planilha** (Excel). Cada download fica na
**Auditoria** com quem baixou, quando, qual parte e o período.

**Quem vê:** a permissão **Repasses da franquia**. O **Admin Master** e o
**Financeiro da Franqueadora** veem a rede, com filtro por unidade; o **Gerente
de Unidade** e o **Franqueado**, a própria unidade. A **Recepcionista nunca
vê**, mesmo marcada. Na produção, enquanto a integração está em testes, só o
Admin Master; o Admin libera em **Administração → Permissões**.

### 13g.9. Venda direta: como cada parcela é paga, dinheiro e permuta

*(desde a versão 0.449.0; vale para a venda direta criada a partir dessa versão)*

**A regra:**
- O Asaas é o canal oficial de pagamento. Na venda direta nova, cada parcela é paga:
  - **pelo Asaas**: Pix, boleto ou cartão à vista;
  - **em dinheiro**;
  - **em permuta**.
- Provisório: a **maquininha** continua só para o **cartão parcelado**, até o cartão parcelado pelo Asaas ficar pronto.
- A venda direta nova não oferece mais **depósito à vista** nem **crédito recorrente**. As vendas antigas ficam como estão.

**No parcelamento:** em **Personalizar**, cada cobrança tem a coluna **Como paga**.
- Assim cabe, por exemplo, uma entrada em dinheiro e o resto no boleto.
- **À vista (1×):** Pix, dinheiro ou permuta.
- O **dinheiro à vista** tem exatamente o desconto à vista que o "depósito à vista" tinha. A **permuta** não tem desconto à vista automático.

**A baixa na ficha (aba Financeiro):**
- Na venda direta nova, a baixa à mão é só em **dinheiro** ou **permuta**; na parcela de maquininha, também em cartão parcelado. Pix, boleto e cartão recebem a baixa pelo aviso do Asaas.
- **Paciente pagou em dinheiro uma parcela que estava no Asaas:**
  - ao registrar o dinheiro, o riSZon cancela a cobrança no Asaas. Se ela já foi paga lá, a baixa é recusada.
  - Receba o valor devido, sem desconto.
  - Se recebeu só uma parte, a cobrança do **restante** volta para o Asaas sozinha, quando vence dentro do prazo.
- **A baixa em dinheiro ou permuta fecha a venda,** como a confirmação do Asaas. Sem o contrato assinado, ela é recusada: assine antes.

**Trocar meio** (botão na parcela da venda direta nova):
- Para Pix, boleto ou cartão: a cobrança é gerada na hora no Asaas.
- Para permuta: só o **Gerente** ou o **Admin Master**, com a descrição (o que foi trocado e com quem).
- Se a parcela tem cobrança no Asaas, ela é cancelada antes da troca.

**Permuta:**
- Só o Gerente ou o Admin Master registram, com a descrição obrigatória.
- O valor entra na conta **Permutas** da unidade, que fica **fora** do caixa, do fluxo de caixa e da Conciliação.
- As taxas da rede incidem sobre o valor e vão para a conta a pagar da unidade.
- A parcela de permuta não perde benefício por atraso.
- Nos **Repasses da franquia**, a permuta tem categoria própria e a lista **Permutas do período**.

### 13g.10. Dinheiro no caixa

*(desde a versão 0.449.0)*

**Onde:** **Financeiro → Dinheiro no caixa**. É para o Gerente, o Financeiro da Franqueadora e o Admin Master. A Recepção continua registrando o dinheiro na ficha.

**O que mostra:**
- O dinheiro recebido no balcão que ainda está no **Caixa (dinheiro)**, por recebimento.
- Depois de **2 dias úteis** sem depósito, o recebimento fica marcado **parado**. Todo dia, às 09:00, o Gerente e o Financeiro da Franqueadora recebem aviso.

**Registrar depósito:**
1. Marque os recebimentos depositados.
2. Clique em **Registrar depósito**.
3. Escolha a conta bancária da unidade, a data e o valor, e anexe o **comprovante** (obrigatório, PDF ou foto).

- O dinheiro sai do Caixa e entra no banco. É transferência, fora do resultado.
- Valor diferente da soma: escreva o motivo.
- Quando o extrato do banco for importado, a Conciliação liga a linha a esse lançamento, sem lançar de novo.
- **Desfazer** (Gerente ou Admin Master, com motivo): os recebimentos voltam a "não depositado". Depósito já conciliado não se desfaz.

**Cuidado com o valor:**
- Boleto de **R$ 10.000 ou mais** não pode ser pago em dinheiro (Resolução CMN 4.648/2018): deposite na agência, direto na conta da unidade.
- Acima de R$ 5.000, prefira a agência à lotérica.
- **Nunca divida o dinheiro em vários depósitos menores.**

### 13g.11. Cobranças automáticas e Cobranças da venda

*(desde a versão 0.449.0)*

**Como a cobrança nasce:**
- Com a unidade **ligada** (Financeiro → Cobranças automáticas), o contrato assinado (ZapSign ou papel) ou a venda direta nova marcada como assinada cria no Asaas, na hora, as parcelas pelo Asaas que vencem dentro do **prazo** (padrão: 15 dias).
- As outras nascem pela **rotina diária**, 15 dias antes de cada vencimento.
- No contrato, entram o boleto e o Pix. Na venda direta nova, o boleto, o Pix e o cartão à vista.
- Contrato assinado **antes** de ligar a unidade continua manual (botão "Gerar cobrança no Asaas" da ficha, que vale também para adiantar uma parcela).
- Cobrança cancelada à mão não volta sozinha.

**Exemplo: contrato de 12 parcelas de boleto, assinado em 10/03, com a 1ª vencendo em 20/03:**
- na assinatura, nasce no Asaas a de 20/03, que vence dentro dos 15 dias;
- a de 20/04 nasce em 05/04, a de 20/05 em 05/05, e assim por diante;
- cada uma traz o aviso de criação do Asaas perto do próprio vencimento, e não as 12 de uma vez.

**Cobranças da venda** (no comercial do cliente, aba **Fechamento**, e na venda direta):
- **A situação de cada parcela:** Agendada para DD/MM, Aguardando pagamento, Paga, Vencida, Cancelada.
- **Enviada pelo Asaas em…** quando a régua da unidade estava ligada e o pagador tinha contato. **Não é confirmação de entrega.**
- **Aberta pelo pagador em…** quando o Asaas avisa que o pagador abriu a fatura ou o boleto.
- **Os botões:** **Copiar link**, **WhatsApp** (mensagem pronta com o link), **Copiar Pix** e **Linha digitável**. Cada envio fica registrado: "Enviada pelo riSZon por Fulano (WhatsApp) em…".
- **Quem vê:** quem fechou a venda (o Consultor da negociação; na venda direta, quem a registrou), o Gerente da unidade, o Financeiro da Franqueadora e o Admin Master.

**Os avisos para quem fechou a venda:**
- **Régua desligada:**
  - 1 dia útil depois da criação sem nenhum envio, aviso para quem fechou a venda;
  - faltando 2 dias úteis para o vencimento, aviso também para o Gerente, que pode enviar no lugar.
- **Régua ligada:** se a primeira cobrança não foi aberta até 1 dia útil antes do vencimento, aviso para reenviar.

**Financeiro → Cobranças automáticas:**
- As **unidades** (ligar e desligar: Admin Master).
- O **prazo**: de 11 a 30 dias, sempre maior que o 1º lembrete da régua. Vale para as cobranças ainda não criadas.
- As **parcelas no prazo ainda sem cobrança**, com o motivo: na fila, cancelada à mão, unidade não pronta, CPF inválido, erro do Asaas…
- As **rodadas** de cada rotina (criação das cobranças, split diário, verificação das contas), com a origem: Vercel, banco, "Rodar agora" ou assinatura.
- O botão **Rodar agora** (Admin Master), que fica registrado na Auditoria.

**Proteções:**
- A rotina lê o **limite diário** de cobranças do Asaas antes de criar e para perto dele. O que sobrar sai no dia seguinte.
- Um **vigia**, que roda no próprio banco, de hora em hora, avisa o Admin Master e o Financeiro da Franqueadora quando:
  - a criação das cobranças não rodou até as 11:00;
  - há parcela que já devia ter cobrança;
  - a rotina do split ou a das contas não rodou;
  - a fila da régua parou há mais de 1 hora.
- O **segundo disparo** pelo banco (01:35, 08:10 e 09:30) só funciona depois de instalado o pg_net. Na produção, isso só acontece com a aprovação do dono.

### 13g.12. Cartão parcelado pelo Asaas

*(desde a versão 0.450.0)*

**O que é:**
- Um meio novo, **Cartão parcelado pelo Asaas**, ao lado da maquininha.
- O paciente paga no cartão de crédito pelo link do Asaas, em até 21 vezes (acima de 12, só Visa e Mastercard). Não paga juros: a unidade absorve a tarifa.
- O cartão é cobrado **uma vez**, e todas as parcelas ficam pagas na aprovação. O dinheiro cai na conta da unidade **mês a mês**, cerca de 30 dias depois de cada vencimento.

**Onde se escolhe:**
- **Venda direta nova:** em **Personalizar**, na coluna **Como paga**. Pode haver uma entrada em Pix ou em dinheiro e o resto no cartão parcelado.
- **Contrato:** no meio de pagamento. Desde a 0.509.0 o contrato novo não oferece mais o "Cartão de crédito parcelado" na maquininha.

**As parcelas precisam ser como o Asaas faz:**
- valores iguais, com a sobra dos centavos na **última**;
- vencimentos mês a mês, no mesmo dia do 1º, com o 1º vencimento até o dia 28;
- de 2 a 21 parcelas.
- O parcelamento automático do riSZon já sai assim. Se você mexer, a tela avisa, e o salvamento é recusado até ficar certo.
- *(Desde a 0.531.0)* O aviso aparece em vermelho na própria lista de **Cobranças**, na venda direta e no contrato, e diz o que fazer (por exemplo: 1ª parcela no dia 30, escolha até o dia 28 ou a partir do dia 1º). No contrato, o **Salvar negociação** passou a recusar também; antes a recusa só vinha no aceite. Só a 1ª parcela do cartão tem data própria: as outras acompanham.

**Antes de confirmar:** a tabela **"Cartão parcelado pelo Asaas: quanto custa à unidade"** mostra, por número de parcelas, a tarifa do Asaas, as taxas da rede e o que fica para a unidade.

**Quando nasce:**
- Com a unidade ligada em **Cobranças automáticas**, o parcelamento nasce **inteiro** no Asaas na assinatura do contrato (ou quando a venda direta é marcada como assinada).
- Venda assinada antes de ligar a unidade: **Gerar parcelamento no Asaas**, nas Cobranças da venda.
- **Cancelou o parcelamento à mão?** Ele **não é emitido de novo** — de propósito, para a rotina automática não recriar o que alguém cancelou. Desde a 0.491.0 (relato OC-00183) o botão "Gerar parcelamento no Asaas" some e a tela diz o caminho: **Trocar meio** em cada parcela (Pix, boleto…), nas parcelas da ficha do cliente, e emitir a nova cobrança. Antes o botão ficava e o clique respondia "Esta parcela já tem uma cobrança ativa".

**O link:**
- O Asaas **não manda aviso** ao paciente no cartão parcelado.
- Quem fechou a venda envia o link **uma vez**, nas **Cobranças da venda** (Copiar link ou WhatsApp). O envio fica registrado.
- A venda só fecha com a aprovação do cartão.
- Se o cartão for recusado, o paciente tenta de novo no mesmo link, sem criar outro parcelamento.

**A baixa:**
- Todas as parcelas recebem a baixa sozinhas, na aprovação, como "cartão parcelado", cada uma com a sua data de crédito.
- **Não há baixa à mão** nem troca de meio na parcela do cartão parcelado pelo Asaas.

**A taxa da rede:**
- O split retém a taxa de cada parcela **no crédito dela**, mês a mês.
- Até lá, ela aparece como **"a reter pelo split"** em Taxas da rede e como "a receber" nos Repasses da franquia. Não vira conta a pagar.

**Cancelar e estornar (sempre o parcelamento inteiro):**
- **Não pago:** **Cancelar parcelamento** (Gerente, Financeiro da Franqueadora ou Admin Master), com motivo.
- **Pago:** **Estornar parcelamento**, com motivo, por quem a unidade indicou para pedir estorno.
  - Antes de confirmar, a tela mostra o que a unidade perde: o valor devolvido, a tarifa do Asaas que não volta e a taxa da rede que **continua devida** sobre o valor inteiro.
  - Essa taxa vira conta a pagar da unidade. Só o Financeiro da Franqueadora ou o Admin Master dispensam, à mão.
- Não existe estornar uma parcela só. O estorno parcial chega com o distrato.

**Maquininha na venda direta:** depois do teste do cartão parcelado pelo Asaas, o Admin Master desliga a maquininha em **Central de Configuração › Rede › Comercial**. A mudança fica na Auditoria, e as vendas antigas na maquininha continuam até a última parcela.

**Desistência no meio do tratamento: devolução por Pix** *(desde a versão 0.451.0; até o distrato chegar)*:
- Nas **Cobranças da venda**, no parcelamento pago: **Registrar devolução por Pix (desistência)**. Quem pede: o **Gerente**.
- Preencha o valor (até o que ainda não foi devolvido), o motivo e anexe o **distrato ou termo de devolução assinado** (PDF ou foto). **Sem o anexo, a devolução não é registrada.**
- ⚠️ **Risco:** depois de receber o Pix, o paciente ainda pode contestar a compra no cartão.
- **Quem autoriza:** só o **Financeiro da Franqueadora** ou o **Admin Master**. Para negar, é preciso escrever o motivo.
- **Autorizada:** vira **conta a pagar da unidade** (Cancelamentos e estornos). Pague pelo Pix da conta da unidade, em Contas a pagar, e anexe o comprovante.
- As parcelas do cartão **continuam pagas** e a taxa da rede **continua devida**.

**Contestação pelo titular do cartão:**
- As parcelas ficam "em contestação" (a baixa continua), e as Cobranças da venda mostram o **prazo** para mandar os documentos, lido do Asaas.
- O aviso vai para o Gerente, para quem fechou a venda, para o Financeiro da Franqueadora e para o Admin Master: quando chega e de novo **2 dias úteis antes do prazo**.
- A defesa é feita no painel do Asaas, com os documentos da venda. Perdida, é tratada como o estorno inteiro (a taxa continua devida).

**Link vencido sem pagamento:** aviso para quem fechou a venda e para o Gerente no dia útil seguinte ao 1º vencimento, e de **7 em 7 dias**. O link continua valendo; o Gerente decide se cancela ou troca o meio.

**A tarifa do dia da aprovação:** o Asaas cobra a tarifa do parcelamento inteiro no dia da aprovação do cartão. O riSZon confere e, se a tarifa mudou desde a criação (fim de promoção), troca o split de todas as parcelas no Asaas.

**Antecipação:** com a antecipação ligada (ou pedida à mão no painel do Asaas), a franqueadora recebe menos no split da parcela antecipada, e a diferença vira conta a pagar da unidade. A Central mostra o aviso com um exemplo.

### 13g.13. Todos os boletos agora

*(desde a versão 0.452.0)*

**A escolha.** Na venda com parcelas em **boleto**, nas **Cobranças da venda** (no Fechamento do contrato ou na venda direta), aparecem as duas formas:
- **Um boleto por mês** (o padrão):
  - *para quem fecha:* o cliente recebe o primeiro boleto agora; os próximos chegam cerca de 15 dias antes de cada vencimento, com lembrete. Recomendado: se o plano mudar, é mais simples renegociar;
  - *para o cliente:* "Você recebe o boleto de cada parcela cerca de 15 dias antes do vencimento, por e-mail, SMS ou WhatsApp."
- **Todos os boletos agora:**
  - *para quem fecha:* o cliente recebe todos os boletos hoje, numa única mensagem enviada por você, e continua recebendo o lembrete de cada parcela. Atenção: para renegociar ou cancelar depois, os boletos em aberto são cancelados;
  - *para o cliente:* "Você recebe hoje todos os boletos do seu tratamento, de uma vez. Perto de cada vencimento, enviamos um lembrete."
- **Quem escolhe:** quem fechou a venda, o Gerente, o Financeiro da Franqueadora e o Admin Master. Fica na Auditoria.
- **Onde vale:** "Todos os boletos agora" só vale com a unidade ligada em Cobranças automáticas.

**Exemplo: contrato de 12 parcelas de boleto, assinado em 10/03, com a 1ª vencendo em 20/03:**
- **Um boleto por mês:** na assinatura, nasce o de 20/03; o de 20/04 nasce em 05/04, e assim por diante. São 12 avisos do Asaas, um perto de cada vencimento.
- **Todos os boletos agora:** na assinatura, nascem os 12. O Asaas não manda o aviso de criação; você envia o link da lista uma vez. Os lembretes chegam perto de cada vencimento.

**A lista (forma 2):**
1. Nas Cobranças da venda, clique em **Gerar link da lista**.
2. Copie o link na hora: por segurança, ele aparece **uma vez só**. Se precisar de novo, **Gerar novo link** (o anterior para de valer).
3. Envie pelo **WhatsApp** ou **Copiar link**. O envio fica registrado.

- **A página:** mostra o primeiro nome, o vencimento, o valor, a situação, **Abrir boleto** e a linha digitável. Nunca mostra o CPF.
- **A validade:** vale até 5 dias depois do último vencimento. Você vê quantas vezes ela foi aberta.
- **Revogar** desliga o link na hora.

**Quando um boleto já entregue deixa de valer.** Estas operações cancelam o boleto no Asaas sozinhas, **depois de você confirmar** "esta operação cancela N boletos já entregues ao cliente":
- **Renegociação:** o boleto fica "Substituído pela renegociação — não pague".
- **Cancelamento do plano:** "Cancelado — não pague".
- **Trocar vencimento ou valor:** os boletos são cancelados e, na forma 2, os novos aparecem no mesmo link.
- **Dinheiro ou permuta no balcão:** "Pago no balcão" ou "Pago (permuta)".
- **Quitação por valor menor:** "Quitado".

- **As permissões não mudam:** quem não podia fazer a operação continua sem poder.
- **Se o boleto já foi pago no Asaas,** nada muda, e a tela avisa.
- **O aviso de reenvio:** quem fechou a venda e o Gerente recebem "A lista de boletos mudou: reenvie o link".

**Trocar de forma:**
- **De "Um por mês" para "Todos agora":** emite os que faltam.
- **De "Todos agora" para "Um por mês":** cancela, com confirmação, só os boletos que vencem fora do prazo. Os outros nascem um por mês.

**Operação interrompida:**
- **Quando acontece:** o boleto foi cancelado no Asaas, mas a mudança não entrou no riSZon.
- **O aviso:** você e o Gerente recebem, e a pendência aparece em **Financeiro › Cobranças automáticas**.
- **O que fazer:** **Reemitir os boletos**, ou refazer a operação na ficha e **Marcar como concluída**.

**Pagaram um boleto cancelado:**
- o Gerente e o Financeiro recebem um alerta com o valor e a parcela;
- o dinheiro não dá baixa: aparece como pagamento em duplicidade na ficha;
- abata numa parcela em aberto ou registre a devolução.

### 13g.14. Renegociação assinada pela ZapSign

*(desde a versão 0.454.1)*

**O que muda:** salvar a renegociação **não muda mais nada** nas parcelas de
hoje. O acordo só vale quando o cliente assina o **termo** pela ZapSign. Até
lá, as parcelas antigas e os boletos delas continuam valendo.

**O passo a passo (Gerente, Financeiro da Franqueadora ou Admin Master):**

1. Na ficha → aba **Financeiro**, marque as parcelas e clique em **Renegociar**.
   - Só entra parcela de venda fechada, com o contrato assinado, ou de um acordo
     já assinado.
   - **Os meios:** Pix, boleto, cartão à vista, cartão parcelado pelo Asaas,
     dinheiro e permuta.
     - A permuta é só do Gerente ou do Admin Master e exige a descrição.
     - A maquininha só aparece enquanto a chave da rede estiver ligada.
   - **No boleto:** escolha a forma ("Um boleto por mês" ou "Todos os boletos
     agora"). Já vem marcada a da venda.
   - **Com desconto:** a tela mostra o que ele abate, nesta ordem: juros, multa,
     benefício e principal (a mesma ordem da quitação por valor menor). Desconto
     acima do teto, ou dado por quem não é Gerente, espera a autorização do
     Gerente, como antes.
2. **Salvar o acordo.** Ele fica **Aguardando assinatura**, com o prazo:
   - até 5 dias corridos;
   - nunca depois do 1º vencimento novo.
3. No cartão da renegociação, clique em **Enviar termo**.
   - Quem envia é **quem negociou** (ou o Gerente, o Financeiro, o Admin).
   - A tela avisa quantos boletos já entregues serão cancelados **quando o
     cliente assinar**.
   - Quem assina pelo cliente é o **responsável financeiro**, se houver.
   - O termo mostra cada valor separado (calculado no dia em que o acordo foi
     salvo) e a frase: *"Até você assinar, os boletos atuais continuam valendo.
     Se pagar algum deles antes de assinar, o acordo é cancelado e refeito."*
4. **Cobrança emitida fora do riSZon** numa parcela antiga: a tela lista essas
   cobranças. O **Gerente** cancela cada uma no painel do Asaas e marca
   **"Cancelei no painel do Asaas"**; sem isso, o termo não sai. Fica na
   auditoria.
5. **O cliente assinou:**
   - os boletos antigos são cancelados no Asaas;
   - as parcelas antigas viram **Renegociada**;
   - as novas nascem com cobrança automática, pela regra das Cobranças
     automáticas e com a forma escolhida.
   - Na forma "Todos os boletos agora", os boletos novos aparecem **no mesmo
     link da lista da venda** e as antigas aparecem como *"Substituído pela
     renegociação — não pague"*. Se o responsável financeiro mudou, a lista
     antiga mostra só as antigas como substituídas.

**O que acontece quando o acordo não é assinado:**

| Situação | O que o riSZon faz |
|---|---|
| **Prazo vencido** | A renegociação fica **Expirada** sozinha. Nada muda nas parcelas antigas. Quem negociou e o Gerente são avisados. |
| **O cliente pagou uma parcela antiga antes de assinar** | O acordo fica **Cancelado pelo pagamento** e o termo é cancelado. Aviso para refazer. A tela da baixa pergunta antes. |
| **Termo recusado ou cancelado na ZapSign** | Fica **Não assinada**. As parcelas antigas voltam a poder ser renegociadas. |
| **Quem negociou desistiu** | **Cancelar acordo**, com o motivo. Nada muda nas parcelas antigas. |

**Termo impresso (exceção):** o Gerente ou o Admin Master clica em **Anexar
termo assinado** e envia o PDF ou a foto. O acordo é aplicado na hora, como se
tivesse sido assinado pela ZapSign.

**Na ficha:** enquanto o acordo não vale, a aba Financeiro mostra a faixa
**"Renegociação aguardando assinatura"** e cada parcela presa leva a marca
**"Em renegociação"**.

**Evidência:** EV-352; `scripts/asaas-ensaio-asa4-renegociacao.mjs`.

### 13g.15. Cancelar venda com acordo de renegociação

*(desde a versão 0.455.1)*

**Quando acontece:** você tenta cancelar uma venda (o plano ou a venda direta)
e a tela recusa, porque há parcelas dela num acordo de renegociação que ainda
não vale, ou que ainda tem parcela em aberto. Logo abaixo aparecem os
**acordos desta venda**, com a situação, o valor em aberto e o já pago.

| O acordo | O que fazer |
|---|---|
| **Ainda não vale** (aguardando autorização ou assinatura) | **Cancelar o acordo pendente**, com o motivo. Depois, cancele a venda normalmente. Não precisa da franqueadora. |
| **Assinado, só desta venda** | O **Gerente** (ou o Admin Master) clica em **Pedir exceção ao Financeiro**, com o motivo. A Recepção vê a orientação de chamar o Gerente. |
| **Junta outras vendas** | Não há exceção: fica para o distrato. |

**A decisão (Financeiro da Franqueadora ou Admin Master):** em **Financeiro ›
Cobranças automáticas**, na lista **Pedidos de exceção**, de todas as unidades.
Cada pedido gera um aviso.
- **Autorizar** ou **Negar**. Para negar, é preciso escrever o motivo.
- Quem pediu **não autoriza** o próprio pedido, nem sendo Admin Master.

**Com a exceção autorizada** (vale **7 dias**, uma vez; cai se o acordo mudar):
- **No plano:** abra o termo de cancelamento. O acerto conta como pago também
  o que o cliente pagou no acordo, e o termo mostra a linha.
  - Cartão parcelado aprovado conta inteiro. O termo avisa quanto a unidade
    ainda vai receber nos próximos meses.
  - Ao efetivar, as parcelas do acordo em aberto são canceladas, com os boletos
    cancelados no Asaas, e o acordo fica **Encerrado pelo cancelamento da
    venda**.
- **Na venda direta:** só se o cliente não pagou nada no acordo. Se pagou, fica
  para o distrato; até lá, o caso vai para o Jeferson.
- A taxa da rede sobre o que o cliente já pagou continua devida.

**Evidência:** EV-353; `scripts/asaas-ensaio-4017a.mjs`.

### 13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas

*(desde a versão 0.456.3)*

**Ligar na unidade (Gerente ou Admin Master):** Financeiro › Cobranças
automáticas › **Mensalidades pelo Asaas**.
- A tela mostra quantos clientes **entram agora** (boleto, Pix ou cartão pelo
  link) e quantos **esperam a próxima fase** (os de recorrência), por programa,
  e quantos têm e-mail ou celular para os avisos do Asaas.
- **Antes de ligar, cancele no painel do Asaas as assinaturas antigas dos
  clientes que entram** *(desde a 0.459.1)*. Se a assinatura antiga continuar
  ativa, o cliente recebe duas cobranças do mesmo mês: a dela e a do riSZon.
- Escolha a data, marque **"Avisei os clientes e cancelei as assinaturas
  antigas."** e clique em **Ligar**.
- Até ligar, tudo continua manual, como hoje.

**Como funciona depois de ligar:**
- **A mensalidade nasce no dia 1 do mês anterior ao vencimento.** O boleto
  (ou Pix, ou o link do cartão) vai ao Asaas **15 dias antes**. O pagamento dá
  baixa sozinho.
- **Sem multa nem juros.** Na Ortodontia, o **desconto de pontualidade** vai
  no boleto: quem paga até o vencimento paga com desconto; depois, o valor
  cheio.
- Nas telas de **Mensalidades**, cada uma mostra a situação no Asaas, **Copiar
  link** e **WhatsApp**.
- Com o boleto vivo, a baixa à mão é recusada: espere o aviso do pagamento, ou
  cancele a cobrança antes.

**PPR+:**
- A adesão aceita **boleto** e **Pix** (um por mês, pelo Asaas). A **1ª
  mensalidade** nasce na assinatura, e o pagamento dela **ativa a adesão
  sozinho**.
- **Atraso:** aos 30 dias a adesão é suspensa sozinha, e a unidade é avisada.
  Aos 90 dias, o sistema **não cancela**: o Gerente recebe o aviso e decide
  (**Cancelar** ou **Manter suspensa**). O aviso se repete a cada 7 dias. Com 2
  mensalidades vencidas, o Gerente é avisado.
- Suspensa, a adesão **não gera mensalidade nova**. Quitado o que deve, ela é
  reativada e a próxima mensalidade nasce na hora; os meses da suspensão não
  são cobrados.
- **Cancelada**, as mensalidades dos meses que ainda não venceram são
  canceladas (com o boleto cancelado no Asaas); as vencidas continuam como
  dívida.

**Recorrência (crédito, débito ou Pix recorrente):** continua como hoje: a
unidade cobra por fora e dá a baixa à mão. Para passar um cliente para boleto,
Pix ou cartão pelo link, use **Passar para…** na adesão ou no caso, com a
concordância do cliente (fica registrada). **Exceção, desde a 0.528.0:** no
**PPR+**, o **cartão de crédito recorrente** passa a ser cobrado pelo Asaas
quando a unidade liga a chave (veja abaixo).

#### Cartão de crédito recorrente pelo Asaas (PPR+)

*(desde a versão 0.528.0; a Ortodontia e o plano de tratamento vêm depois)*

**Como funciona:**
- A **1ª mensalidade** sai pelo **link do cartão**: o cliente digita o cartão na
  fatura do Asaas. O cartão **nunca passa pelo riSZon**.
- Paga, o cartão **fica guardado no Asaas**. O riSZon guarda só um código, a
  bandeira e os 4 últimos dígitos.
- As **mensalidades seguintes** são cobradas nesse cartão **no dia do
  vencimento**, sem o cliente fazer nada.
- **Cartão recusado:** o riSZon tenta de novo nos dias **2, 4 e 6** depois do
  vencimento. Recusado nas 4 vezes, o riSZon cancela a cobrança do cartão,
  manda um **Pix pelo link**, e a **próxima mensalidade sai pelo link do cartão**,
  para o cliente cadastrar um cartão que funcione. A Recepção e o Gerente são
  avisados.
- **Pago no cartão de débito**, ou se o Asaas não devolver o cartão: a
  mensalidade vale, mas a próxima sai pelo link de novo (aviso "o cartão não
  ficou guardado").

**Ligar na unidade:** Financeiro › Cobranças automáticas › **Cartão de crédito
recorrente pelo Asaas**.
1. O **Admin Master** marca **"Tokenização liberada"** quando o Asaas liberar a
   guarda do cartão na conta da unidade. Se o 1º cartão pago não ficar
   guardado, o riSZon desmarca sozinho e avisa o Admin Master.
2. O **Gerente** (ou o Admin Master) escolhe **"Cartão recorrente a partir de…"**
   e clica em **Ligar**. Antes, as **Mensalidades pelo Asaas** precisam estar
   ligadas.
3. **Quem já pagava no cartão recorrente por fora** (maquininha, assinatura
   antiga do Asaas ou outro sistema) aparece numa lista. ⚠️ **Cancele lá a
   cobrança recorrente** e marque **"Cancelei a cobrança recorrente fora do
   riSZon"** (um a um ou "de todos"). Só então o riSZon passa a cobrar, para o
   cliente não pagar em dobro. A adesão **nova** no cartão recorrente entra
   sozinha.

**Na adesão:** o quadro **Cartão de crédito recorrente** mostra o cartão guardado
("VISA final 4444 · desde…"), as tentativas recusadas da mensalidade em aberto
e o botão **"Mandar o link para trocar o cartão"** (a próxima mensalidade sai
pelo link; paga, o cartão novo substitui o antigo). Quem pagava por fora tem ali
também o **"Cancelei a cobrança recorrente fora do riSZon"** (Gerente e Admin
Master).

**O fim:** adesão cancelada, ou que passa para boleto ou Pix, perde o cartão
guardado. Adesão suspensa mantém o cartão.

**Evidência:** EV-435; `scripts/asaas-ensaio-4040-cartao-recorrente.mjs`.

**Evidência:** EV-356; `scripts/asaas-ensaio-asa4-mensalidades.mjs`.

#### Quem já era do PPR+ antes do riSZon ("Membro do PPR+ desde")

*(desde a versão 0.524.0)*

Para cadastrar no riSZon um cliente que **já participava do PPR+** (por
exemplo, pagando por uma assinatura antiga no Asaas), sem recomeçar a carência:

- **Quem pode:** só o **Gerente da unidade** e o **Admin Master**.
- **No cadastro:** em **Oferecer PPR+**, marque **"Este cliente já era do PPR+
  (adesão feita fora do riSZon)"** e preencha **Membro do PPR+ desde** (a data
  do contrato original; não aceita data futura) e o **motivo** (ex.:
  "assinatura do Asaas desde 2025").
- **A 1ª mensalidade** fica marcada sozinha como **paga fora**: a adesão
  **ativa só com o contrato assinado**. O riSZon **não gera mensalidade na
  assinatura**; a cobrança começa na mensalidade do **mês seguinte**. A adesão
  avisa o mês. ⚠️ Confira que o cliente **não vai pagar a mesma mensalidade
  também fora** (cancele a assinatura antiga quando o riSZon passar a cobrar).
- **A carência** conta da data **"Membro do PPR+ desde"**, para o titular e os
  dependentes que entraram junto. O dependente incluído depois segue a regra
  de sempre (da ativação).
- **Não é venda nova:** a adesão fica fora das **adesões novas** do Painel do
  PPR+ e da meta **"Adesões ao PPR+"**. Ela conta normalmente nos ativos, nas
  vidas e na receita.
- **O que se vê:** o cartão do beneficiário, a validação do cartão, o selo do
  cliente e o Painel mostram **"Membro desde"** com a data original. A adesão
  mostra "Membro do PPR+ desde … · trazida por … (motivo)" e "No riSZon
  desde …". Na lista de novos beneficiários aparece o selo **"trazido de fora"**.
- **Corrigir depois:** numa adesão já ativa (por exemplo, cadastrada antes
  deste recurso), o Gerente e o Admin Master usam **"Já era membro desde…"**
  na adesão. A adesão sai da meta do mês em que foi ativada (meta já fechada
  não muda). **Mudar a data** ou **desmarcar** é só do **Admin Master**. Cada
  mudança fica no histórico da adesão (quem, quando, de, para e o motivo).

**Evidência:** EV-429; `scripts/ppr-ensaio-0448-membro-desde.mjs`.

### 13g.17. Distrato com checklist

*(desde a versão 0.459.1)*

**Nada é distratado sozinho.**
- **Pedido de distrato:** na ficha, no cartão do tratamento (ou na venda direta),
  quem atende (Recepção, Gerente, Coordenação, Comercial) clica em **Pedir
  distrato** e escreve o motivo. O Gerente é avisado.
- **Contrato em atraso:** com parcela vencida há 60 dias ou mais (o prazo é da
  rede, na Central › Financeiro), o Gerente é avisado, e o aviso se repete a
  cada 7 dias.
- **O Gerente decide:** **Abrir distrato** ou **Manter o contrato**, com o
  motivo. Mantido, o aviso do atraso para até o próximo vencimento perdido. A
  lista dos pedidos fica em Financeiro › Cobranças automáticas.

**Abrir o distrato (Gerente ou Admin Master):**
- **Contrato:** **Cancelar tratamento** gera o **termo de distrato**.
- **Venda direta:** **Abrir distrato**. Com algo pago, o caminho é o distrato,
  sem multa, e as sessões feitas continuam feitas. Exceção *(desde a 0.532.0)*:
  recebida hoje na clínica e sem procedimento feito, o Gerente usa **Desfazer a
  venda** no caixa.
- **Abrir não cancela nada.** Os boletos continuam valendo até a assinatura,
  e o termo diz isso ao cliente.
- Se houver um acordo de renegociação que ainda não vale, cancele o acordo
  pendente antes.

**A checklist (no termo):** cada item fica **Feito** ou **Não se aplica**, com
o motivo:
1. Pendências do tratamento (sessões, consultas e, na Ortodontia, o caso e as
   mensalidades).
2. Feitos × pagos (o acerto).
3. Multa contratual: o % é da configuração comercial (unidade ou rede), que só
   o Admin Master muda, na Central. Depois de efetivado, a parcela do acerto
   aceita a quitação por valor menor (Gerente ou Admin Master, com motivo).
4. Acordos de renegociação: a parte desta venda em cada acordo.
5. Cobranças no Asaas que serão canceladas.
6. Devolução ao paciente.
7. Taxa da rede (continua devida).
8. Pontos (Indica +Risos: só a carência volta).

O 9º passo é o **termo assinado**. Sem os 8 itens, o **Efetivar** fica bloqueado.

**O acordo de várias vendas:** a parte de cada venda é a proporção das parcelas
de origem. No distrato de uma delas:
- as parcelas abertas do acordo são **reduzidas** nessa proporção;
- o termo mostra a tabela **antes e depois** (trecho marcado para a revisão do
  jurídico);
- o pago no acordo entra no acerto na mesma proporção.

No acordo só desta venda, as parcelas abertas caem.

**Ao efetivar:**
- caem as sessões não feitas e as parcelas em aberto e parciais (o pago delas
  está no acerto), e os boletos são cancelados no Asaas antes;
- a lista dos boletos (forma 2) continua no ar e mostra cada um como
  "Cancelado";
- **Ortodontia:** o caso fica interrompido e as mensalidades futuras caem; as
  vencidas continuam como dívida.

**Se entrar pagamento depois do termo,** o Efetivar é recusado: descarte o termo
e abra o distrato de novo, para o acerto sair certo.

**A devolução (quando a unidade devolve):**
1. Depois de efetivar, o Gerente pede a devolução no termo, com o termo
   assinado anexado.
2. O Financeiro da Franqueadora ou o Admin Master autorizam (nunca quem pediu),
   e vira conta a pagar (1.9.03), paga por Pix da conta da unidade.

O recebimento original não é desfeito, e a taxa da rede continua devida (a
dispensa é à mão, do Financeiro ou do Admin). O estorno parcial pelo Asaas entra
na próxima etapa (4020a).

**O distrato aberto:** o Gerente é avisado a cada 7 dias. Depois de 30 dias, o
Financeiro da Franqueadora também. Nada expira sozinho.

**Evidência:** EV-359; `scripts/asaas-ensaio-asa4-distrato.mjs`.

### 13g.18. Cobrança mensal da rede

*(desde a versão 0.481.0)*

**O que é:** a cobrança que a franqueadora faz à unidade, uma vez por mês, das
taxas da rede que **não** foram retidas pelo split:
- as taxas fixas (tecnologia e SDR);
- o "a cobrar" das taxas percentuais (royalties, fundo, planejamento e
  comercial): o recebido em dinheiro, maquininha, depósito, Pix manual, permuta,
  cobrança externa, cobrança sem split, split a menor e o que continua devido no
  estorno e no distrato.

O "a reter" do cartão parcelado e o que o split já reteve **nunca** entram.

**Quem vê:** o Gerente e o franqueado (a sua unidade), o Financeiro da
Franqueadora e o Admin Master (a rede). Dentista, Planner, ASB, TSB, SDR e
Recepção não veem. A tela fica em **Financeiro › Rede › Cobrança da rede**.

**A configuração** (Central › Rede › Taxas da franquia, quadro "Cobrança mensal
às unidades"; Financeiro da Franqueadora ou Admin Master):
- **Da rede:** multa, juros ao mês, dia de vencimento, período de apuração, dias
  da prévia e a regra das taxas fixas no mês incompleto (cheio ou proporcional
  aos dias).
- **De cada unidade:** o e-mail financeiro, o **primeiro mês da cobrança
  mensal** (é ele que liga a unidade), o início e a saída das atividades, e as
  exceções de multa, juros e vencimento.
- Os valores de SDR e de tecnologia ficam em Taxas da rede.
- Tudo nasce **em branco**, porque os valores são do contrato de franquia. Sem
  eles, nada é emitido, e a tela diz o que falta.

**O mês, passo a passo:**
1. **Dia 1:** a rotina abre a **prévia** do mês que fechou, para cada unidade
   com a configuração completa (o Financeiro também pode abrir à mão). O Gerente
   e o franqueado são avisados, com o prazo.
2. **Na prévia** (dia 1 até o fim da janela): a unidade confere linha a linha
   (data, origem, paciente pelo código e nome abreviado, base, percentual e
   valor) e baixa a planilha.
   - **Conferi, está de acordo:** a prévia fica pronta antes do prazo.
   - **Contestar:** na linha, com o motivo e, se quiser, o comprovante (PDF ou
     imagem).
   - **Sem contestação até o prazo,** a prévia segue para a aprovação e a
     cobrança é emitida. A tela diz isso, com a data, e a unidade recebe um
     lembrete 1 dia útil antes do fim.
3. **O Financeiro decide** cada contestação, com o motivo:
   - **aceita:** a linha é dispensada (na auditoria);
   - **recusada:** a linha continua.
4. **Aprovar e emitir** (Financeiro ou Admin): a cobrança sai pela **conta da
   franqueadora**, com a unidade (razão social e CNPJ) como pagadora: boleto com
   Pix, multa e juros do contrato, sem desconto. Os avisos do Asaas vão só para o
   e-mail financeiro. O link fica na tela.
5. **O pagamento** dá a baixa sozinho, pelo aviso do Asaas:
   - as contas a pagar de taxa da unidade ficam pagas;
   - a multa e os juros vão para o financeiro (sem taxa sobre taxa);
   - a tarifa do Asaas é da franqueadora.
6. **Em atraso:** aviso à unidade e ao Financeiro a cada 7 dias; aos 30 dias, ao
   Admin Master. Nada é bloqueado sozinho.

**Casos especiais:**
- **Mês sem nada a cobrar:** não gera cobrança.
- **Abaixo de R$ 5,00** (o mínimo do Asaas): o valor acumula para o mês
  seguinte.
- **O que chega depois do fechamento** (um estorno, um split recusado) entra no
  mês seguinte, em "Ajustes de meses anteriores", com o mês de origem.
- **Contestação aceita depois da emissão:** o boleto não muda; a linha vira
  **crédito** no mês seguinte, com a linha de origem.
- **Mês já fechado na contabilidade:** a dispensa entra no mês aberto, como
  ajuste.
- **Cancelar para reemitir:** só a última cobrança da unidade, e só se não
  estiver paga. A prévia volta a ser montada.

**O saldo anterior:** as taxas em aberto **antes** do primeiro mês da cobrança
mensal não entram sozinhas. Na tela, o Financeiro vê o saldo em separado, por
unidade, e decide, com o motivo:
- **incluir** na próxima cobrança;
- **parcelar** nas próximas cobranças (2 a 24);
- **dispensar**.

A decisão não se refaz.

**Pendente do contador:** quando a franqueadora reconhece a receita da taxa (no
fechamento ou no pagamento) e quando sai a nota dos royalties. O riSZon guarda
os dois jeitos, e nada trava por isso.

**A conferência das taxas** *(desde a versão 0.481.0)* — aba **Conferência das
taxas**, em Cobrança da rede:
- **A conta do mês,** por unidade, do primeiro mês da cobrança mensal em diante:
  devido = retido pelo split + a reter + faturado + dispensado + ainda a cobrar.
  A **diferença** tem de ser R$ 0,00. Clique na unidade para ver as linhas.
- **As divergências,** conferidas toda noite (e no "Conferir agora"):
  - linha em dois donos (cobrada duas vezes, ou cobrada e retida);
  - linha sem dono;
  - pago diferente do faturado;
  - caixa diferente;
  - split a mais (acima de R$ 0,10);
  - conta a pagar desatualizada;
  - a diferença da conta do mês.

  Cada uma mostra o caminho e **fecha sozinha** quando o problema some.
- **Ignorar** (Financeiro da Franqueadora ou Admin Master): com o motivo. Se o
  valor mudar, a divergência reabre. As ignoradas ficam numa lista própria, com
  quem ignorou e quando.
- **Em atraso com a rede:** as cobranças vencidas há 30 dias ou mais.
- **O resumo do dia** vai ao Financeiro só quando aparece divergência nova.
- **Quem vê:** o Gerente e o franqueado veem a conta e as divergências da própria
  unidade, só leitura.
- A conferência não muda nenhum lançamento.

**Evidência:** EV-381 e EV-382; `scripts/asaas-ensaio-asa6-cobranca-mensal.mjs` e
`scripts/asaas-ensaio-asa6-conferencia.mjs`.

### 13g.19. Estorno de parte (cartão e Pix)

*(desde a versão 0.481.0)*

**Para que serve:** devolver **parte** do que o paciente pagou pelo Asaas (ou o
total do cartão parcelado), sem sair do riSZon. Sempre com motivo.

**Onde:** ficha do paciente › aba **Financeiro** › **Estornar parte** (na
cobrança paga pelo Asaas no Pix ou no cartão, e no cartão parcelado da venda).
No distrato, na devolução, escolha **Estorno pelo Asaas** e a cobrança.

**Quem pede:** os mesmos do estorno total (os papéis liberados na Central), o
Financeiro da Franqueadora e o Admin Master.

**Passo a passo:**

1. **Estornar parte**. A tela mostra o paciente e quanto ainda pode ser
   estornado. Escreva o valor (em branco = o total) e o motivo.
2. **No cartão parcelado**, a tela mostra a **previsão** de como o Asaas vai
   repartir: as parcelas **inteiras** primeiro e a **parte** da seguinte.
3. **No cartão**, o aviso em vermelho: *o estorno sai na hora e não pode ser
   desfeito*.
4. **Acima do valor da Central** (Central › Rede › Taxas da franquia, campo
   **Estorno de cartão: acima de quanto o Gerente ou o franqueado confirma**;
   em branco = todo estorno de cartão), o botão diz **Pedir (vai
   para a confirmação)**. O pedido aparece no topo da aba Financeiro, em
   **Pedidos de estorno**, e o **Gerente ou o franqueado** confirma (nunca quem
   pediu). Antes de ir ao Asaas, quem pediu, o Gerente, o franqueado ou o
   Financeiro podem **cancelar o pedido**, com motivo.
5. Depois do pedido, o riSZon **lê no Asaas o que ele fez** e mostra em
   **O Asaas fez**. Se for diferente da previsão, avisa quem pediu e o
   Financeiro.

**O que acontece com as parcelas:**

- **Parcela estornada inteira:** a baixa é desfeita e a parcela fica
  **"Estornada"**. Ela **não volta a ser cobrada sozinha**. Só o **Gerente**
  (ou o Admin Master) **reabre**, com motivo, em **Parcelas estornadas**.
- **Parte de uma parcela:** a parcela continua paga; a devolução fica
  registrada.
- **No distrato**, as parcelas seguem o distrato (são canceladas com as outras),
  e a devolução fica **"Paga pelo Asaas"** quando o Asaas conclui.
- **A taxa da rede continua devida** pela unidade (fica "a cobrar").

**Pix:** o estorno de parte do Pix espera a autorização da conta Asaas da
unidade (como no total, seção 13g.7). O riSZon avisa no 1º dia útil, a cada 7
dias e no 25º dia; aos 30 dias sem autorização, o pedido cai e a cobrança volta
a "Paga".

**Cartão em processamento:** passados 5 dias úteis, o Financeiro é avisado.

**Quando não sai:**

- **No mesmo dia da aprovação do cartão**, o Asaas não aceita estorno de
  **parte**: a tela diz *peça de novo amanhã*. Nada é
  estornado.
- **Sem saldo** na conta Asaas da unidade, o pedido fica parado, e quem pediu é
  avisado quando o estorno voltar a ficar disponível (ou use a devolução por Pix
  da conta da unidade).
- **Outras recusas:** a tela mostra o motivo que o Asaas deu.

**Auditoria:** o pedido, o valor, o motivo, quem pediu, quem confirmou ou
cancelou, a previsão, o que o Asaas fez e a reabertura de parcela (com motivo).

**Evidência:** EV-383; `scripts/asaas-ensaio-4020a-estorno-parcial.mjs`.

### 13g.20. Antes do piloto: prontidão, produção, cópia e divergências

*(desde a versão 0.484.0)*

**Para que serve:** preparar a rede e cada unidade para cobrar de verdade pelo
Asaas, e mostrar quando o riSZon e o Asaas discordam de uma cobrança.

#### Antes de ligar a unidade (Central › unidade › Conta e tarifas)

O quadro **Antes de ligar: débito, chave e levantamento** traz três itens da
prontidão. Sem eles, a unidade não fica **Pronta para cobrar**.

1. **Débito desabilitado.** Desabilite o débito no painel do Asaas da unidade
   (Minha conta › Configurações › Configurações do sistema). Depois, o Admin
   Master clica em **Marcar: o débito está desabilitado**. O Asaas não informa
   isso pela API, por isso a marca é manual e fica com a data.
2. **Chave com as permissões mínimas** (só na conta de produção). Crie a chave
   de API só com as permissões da lista (sem transferência, Pix enviado nem
   pagamento de contas). O Admin Master clica em **Marcar: a chave tem as
   permissões mínimas**, e o riSZon confere na hora: ele pede as três leituras
   proibidas, e as três têm de ser recusadas. A conferência se repete todo
   domingo. Se a chave responder ao que não devia, o item cai e o Admin Master
   recebe um aviso.
3. **Levantamento.** O botão **Levantar o que já existe no Asaas** só lê. Ele
   conta as cobranças em aberto, os parcelamentos e as assinaturas ativas que
   não vieram do riSZon, com o total e as 20 mais antigas. É obrigatório antes
   de ligar a unidade (não vale para a franqueadora).

#### Produção do Asaas (Central › Rede › Conta e tarifas)

O **interruptor da rede**. Desligado, o banco recusa qualquer conta de
produção. **Ligar não liga nenhuma unidade:** cada uma continua precisando da
própria conta de produção, da prontidão completa e do "Pronta para cobrar".

- **Quem liga:** só o Admin Master, com o motivo. O Financeiro da Franqueadora
  vê a tela, mas não liga.
- **Só liga com a prontidão da rede completa:**
  - a confirmação do Asaas por escrito, com o documento anexado (PDF, PNG ou
    JPG, até 10 MB);
  - o saldo mínimo da franqueadora definido;
  - as permissões de cobrança na matriz (**ver, emitir e cancelar para o
    Gerente; ver e emitir para a Recepção**);
  - o termo de privacidade publicado;
  - todas as migrações do Asaas no banco (a tela lista cada uma).
- O que falta aparece na tela, item por item. Ligar e desligar ficam na
  auditoria.

#### Copiar de outra unidade (Central › unidade nova › Conta e tarifas)

Para configurar uma unidade nova a partir de outra. O Admin Master escolhe a
unidade de origem e marca os blocos:

- **Comercial:** as regras e o acompanhamento;
- **Financeiro:** inclui a multa e os juros da unidade.

A tela mostra os valores de cada lado antes de gravar. O que a unidade nova tem
nesses blocos é substituído, e o histórico registra "copiado de …".

**Nunca é copiado:** a conta Asaas e a chave, os termos, as marcas da
prontidão, as taxas da franquia, a cobrança mensal e a maquininha. A régua não
entra porque vale para a rede inteira. A maquininha não entra porque as
adquirentes e as taxas são do contrato de cada unidade.

#### Divergências com o Asaas (Financeiro › Painel de cobranças)

Toda noite, o riSZon confere com o Asaas as cobranças criadas, pagas ou
mudadas nos últimos 3 dias. Aos domingos, confere também todas as que estão em
aberto. A aba **Divergências com o Asaas** mostra o que não bate:

| Divergência | O que fazer |
|---|---|
| Paga no Asaas, aberta no riSZon | O aviso do pagamento não chegou. Reprocesse o aviso em Central › Conta e tarifas, ou confira no painel do Asaas. |
| Situação diferente | Confira no painel do Asaas e na ficha do paciente. |
| Valor diferente | A cobrança em aberto tem outro valor no Asaas: confira se foi alterada no painel. |
| Cancelada só no Asaas | Foi apagada no painel. Cancele no riSZon ou emita de novo. |
| Cancelada só no riSZon | Ainda vale no Asaas e pode ser paga: cancele no painel do Asaas. |
| Não existe no Asaas | Confira no painel e emita de novo, se precisar. |
| Criada fora do riSZon | Feita direto no painel. Traga para o riSZon ou confirme que é de fora. |

- **Nada é baixado sozinho.** A divergência mostra o caminho.
- Cada divergência **fecha sozinha** quando o problema some.
- **Quem vê:** o Gerente e o Franqueado (só a própria unidade), o Financeiro da
  Franqueadora e o Admin Master.
- **Quem ignora:** o Financeiro ou o Admin Master, com o motivo. Se o valor
  mudar, ela reabre.
- O Financeiro recebe um resumo por dia, só quando aparece divergência nova.

#### Quem cancela cobrança

- **Cancelar à mão:** o Admin Master, o Financeiro da Franqueadora e o Gerente.
  A Recepção não cancela.
- **Recebeu no balcão** (a Recepção também): quando o paciente paga em
  dinheiro uma parcela que tem boleto, use **Recebeu no balcão** na cobrança. O
  riSZon cancela o boleto no Asaas e libera a baixa em dinheiro. Enquanto o
  boleto estiver ativo, a baixa manual é recusada.
- **Permissões:** o painel de permissões só oferece as marcas que o banco
  aceita. Por exemplo, "Cobranças: cancelar" não aparece para a Recepção.

### 13g.21. O Risarte Empresarial pelo Asaas

**Para quem:** o Financeiro da Franqueadora, o gestor do programa Empresarial e o Admin Master. O consultor do funil emite a implantação do lead.

**Como funciona:**
- **A mensalidade** sai pela conta Asaas da franqueadora, com 50% do valor líquido (depois da tarifa do Asaas) indo direto para a carteira da RisLife.
- **A implantação** é faturada pela **RisLife**, na conta Asaas dela: 100% da RisLife, sem split.
- A cobrança sai **na hora em que é gerada** (na ficha da empresa, no lote de mensalidades ou na implantação dos dependentes novos), com link, boleto e Pix.
- A **baixa vem sozinha** pelo aviso do Asaas. A parte da RisLife já nasce quitada no razão (não vira conta a pagar).

**Ligar (Central de Configuração › Rede › Empresarial):**
1. Escolha a conta da RisLife (ela precisa estar ativa, com a chave de API, a carteira e o webhook — aba Conta e tarifas).
2. Confira a lista **"Antes de ligar: o cadastro das empresas"** e corrija o que aparecer (documento aceito, e-mail ou celular).
3. Informe **"Cobrar pelo Asaas a partir de"** e salve. Vale para a rede inteira.

**Na ficha da empresa (aba Financeiro):** cada cobrança mostra se está no Asaas, quem emitiu (RisLife ou Franqueadora), o link da fatura, o boleto, o Pix e, na mensalidade, o **Relatório do mês**.
- **Emitir no Asaas:** para a cobrança em aberto gerada antes da data de início.
- **Tentar de novo:** quando a cobrança não saiu no Asaas. Ele lê de novo **quem paga pelo cadastro de agora**: corrigiu o documento da empresa, é só tentar de novo *(desde a 0.518.0)*.
- **Editar, cancelar ou excluir:** o riSZon cancela no Asaas primeiro (e, ao editar, emite de novo já corrigida).
- **Recebeu por fora:** com a cobrança no Asaas, o botão "Marcar pago" vira "Recebeu por fora": a cobrança do Asaas é cancelada e a baixa é feita aqui.
- **Estornar uma cobrança paga pelo Asaas:** o estorno sai pelo Asaas (o saldo da conta e o da RisLife são conferidos antes).

**Quem paga:**
- A empresa, no CNPJ do documento da cobrança.
- Empresa com **CAEPF, CNO ou NIF:** a cobrança sai no **CNPJ da matriz**; sem matriz, no **CPF do responsável**.
- **O tipo do documento manda.** Um CAEPF cadastrado com o tipo **CNPJ** vai ao Asaas como CNPJ e é recusado (*"O CPF/CNPJ informado é inválido"*). Desde a 0.518.0 o cadastro confere os dígitos e avisa *"Este número não é um CNPJ, é um CAEPF"*; a cobrança de uma empresa cadastrada antes disso para com o aviso *"O documento da empresa não é um CNPJ válido…"*. O conserto: na ficha da empresa, aba **Documentos**, trocar o tipo para **CAEPF** (com o CPF do titular), conferir o **CPF do responsável** e usar **Tentar de novo**. A lista **"Antes de ligar: o cadastro das empresas"** da Central mostra as empresas nessa situação.
- **Dependentes pagos à parte:** no CPF do titular ou de outro pagador. Para o outro pagador, informe o **e-mail ou o celular** (é para lá que o Asaas manda a cobrança).

**O relatório do mês:** a foto do "Relatório detalhado" (titulares e dependentes) do dia em que a mensalidade foi gerada. O link vai na própria cobrança; a empresa abre sem login e imprime em PDF.

**No funil:** com o Asaas ligado, o 1º pagamento não é mais registrado como "pago por fora". Com a empresa criada, informe o valor e o vencimento e clique em **"Emitir a cobrança no Asaas"**. Quando o Asaas avisar o pagamento, o 1º pagamento se registra sozinho no lead.

**O atraso:** quem marca a empresa em atraso e suspende continua sendo a rotina do Empresarial. Se o Asaas disser outra coisa, a divergência aparece na aba Empresarial da Central.

**Os percentuais:** a implantação é sempre 100% da RisLife (o campo em Empresarial › Configurações não muda mais). A mensalidade continua configurável, com exceção por empresa.

## 13h. Documentos da unidade

*(desde a versão 0.514.0; validade, avisos, conferência e protocolo desde a
0.517.0; nota, painéis e dossiê desde a 0.519.0; por enquanto só o Admin
Master vê)*

**Para que serve:** guardar num lugar só os documentos que cada unidade
precisa ter (alvará, licença sanitária, CRO, bombeiros, laudos, contratos...),
mostrar o que já foi enviado, o que falta e o que venceu.

**Onde:** **Documentos**, no menu principal.

**Quem vê:** hoje, só o Admin Master. As permissões do módulo (grupo
**Documentos** em Administração → Permissões) nascem sem nenhuma função
marcada; o Admin Master libera quando quiser. A função nova **Qualidade e
Conformidade (Franqueadora)** existe para cuidar disso na rede. Ela **não vê
pacientes**: o alcance dela é só nos documentos.

**O checklist se monta sozinho.** A tela mostra, para a unidade escolhida no
alto, os documentos que ela precisa ter, separados por categoria (Societário
e fiscal, Sanitário, Radiologia, CRO, Bombeiros e prédio, Pessoas e saúde
ocupacional, LGPD, Franquia, Contratos, POPs, Orientações). Ninguém monta a
lista à mão: ela vem dos **tipos de documento** cruzados com as
**características da unidade**.

| Situação | O que quer dizer |
|---|---|
| **Pendente** | A unidade precisa ter e ainda não enviou |
| **Em conferência** | Foi enviado e espera a franqueadora conferir (só os documentos que impedem funcionar) |
| **Devolvido** | A franqueadora devolveu, com o motivo: envie de novo |
| **Em dia** | Tem versão valendo, fora do prazo de aviso |
| **A vencer** | Tem versão valendo, mas já está no prazo de aviso (por exemplo, faltam menos de 90 dias) |
| **Em renovação** | Está a vencer ou vencido, mas o protocolo de renovação foi anexado |
| **Vencido** | A validade da versão atual já passou e não há protocolo |
| **Não se aplica** | A franqueadora aprovou que este documento não vale para a unidade |
| **Não exigido aqui** | A regra do lugar ou uma característica da unidade tira o documento (aparece no fim da tela, com o motivo) |

**Enviar um documento.** Clique em **Enviar** na linha (ou **Nova versão**,
quando já existe uma). Escolha o arquivo (PDF, imagem ou Word, até 20 MB) e
preencha a **emissão**, a **validade**, o **número** e o **órgão**. A janela
mostra até quando o documento vale antes de enviar:

- documento **sem validade** não pede data;
- documento com **validade escrita** exige a data que está no papel;
- documento com **prazo padrão** calcula a validade pela emissão (por exemplo,
  a licença sanitária de Londrina vale 2 anos; no restante do Paraná, 1 ano).
  Se o papel tiver outra data escrita, preencha: ela vale.

**Nada se apaga.** Cada envio vira uma versão nova; a anterior fica no
histórico, marcada como substituída (ou como devolvida, quando a franqueadora
recusou). Cada documento ganha um código que não
muda nunca (`DOC-000123`): clique nele para abrir a **ficha**, com o arquivo
de cada versão, quem enviou e quando, e a linha do tempo.

**Conferência pela franqueadora.** Os documentos que **impedem a unidade de
funcionar** (alvará, licença sanitária, bombeiros, CRO, responsável técnico,
levantamento radiométrico, Série de Boas Práticas e os principais da
franquia) passam pela conferência. Ao enviar, a versão fica **Em conferência**.
**Enquanto isso, continua valendo a versão anterior**, se houver: o alvará
vigente não some do checklist por causa da conferência. Quem tem **Conferir
documentos** vê a fila **Para conferir** no alto da tela, abre o arquivo e
clica em **Aceitar** ou **Devolver** (devolver pede o motivo). A versão
devolvida avisa na hora quem enviou e o Gerente. Quem enviou não confere a
própria versão; a exceção é o Admin Master. Os outros documentos entram direto,
sem conferência.

**Protocolo de renovação.** Num documento **a vencer** ou **vencido**, o botão
**Anexar protocolo** pede o comprovante, o número, a data do pedido e o órgão.
Use quando a renovação já foi pedida e o documento novo ainda não chegou. O
documento passa a **Em renovação** e **os avisos param por até 90 dias**.
Quando o documento renovado chegar, envie como versão nova: o protocolo se
encerra sozinho. Se passarem 90 dias sem o documento novo, o protocolo
**caduca**, o documento volta a vencido (ou a vencer) e os avisos voltam.

**Avisos.** Todo dia, por volta das 8h, o sistema confere os prazos e manda
**um aviso por documento em cada marco**, sem repetir:

| Quando | Quem recebe |
|---|---|
| Cada antecedência do documento (em geral 90, 60 e 30 dias antes) | O Gerente da unidade; no último marco, também o Franqueado |
| No dia em que vence | O Gerente e o Franqueado |
| Protocolo que caducou | O Gerente e o Franqueado |
| Documento que impede funcionar e venceu | Também quem confere na franqueadora |
| Versões esperando conferência | Quem confere, num resumo por dia |
| Toda segunda-feira | Quem confere recebe o resumo da rede: vencidos, a vencer em 30 dias e pendentes que impedem funcionar, por unidade |

A antecedência muda conforme o documento: a licença sanitária e os bombeiros
avisam com 120 dias; as certidões, com 30 e 10; o FGTS (que vale 30 dias),
com 10 e 3. Na tela de cada tipo dá para mudar. Os avisos chegam no sino, na
aba **Documentos**, e levam à ficha do documento. **Só recebe quem vê o módulo
naquela unidade.** Enquanto o acesso não for liberado, os Gerentes não recebem
nada; o Admin Master recebe só a parte da franqueadora.

**Responsável pelo documento.** Em cada linha, **Responsável** escolhe uma
pessoa da unidade que recebe todos os avisos daquele documento, além do
Gerente. Só aparecem pessoas com acesso ao módulo.

**Vencimentos.** O botão **Vencimentos**, no alto, mostra o que vence nos
próximos 12 meses, mês a mês, com os vencidos em cima. Dá para filtrar por
unidade, categoria e situação. No checklist, o filtro **Vencimento** mostra só
os vencidos, os que vencem este mês ou os que vencem em 90 dias.

**A nota de conformidade.** Cada documento exigido pesa conforme o quanto
importa: **5** impede a unidade de funcionar, **3** pode dar autuação, **1** é
boa prática. A nota é quanto desse peso está em dia:

| Situação | Como conta na nota |
|---|---|
| Em dia, a vencer | Conta inteiro |
| Em renovação | Conta metade (o protocolo vale por até 90 dias) |
| Pendente, devolvido, vencido | Conta zero |
| Em conferência (sem versão anterior valendo) | Fica fora da conta e aparece ao lado da nota |
| Não se aplica, não exigido aqui | Fica fora da conta |

A cor da unidade:

- **Verde:** nota de 90% ou mais, sem nenhum documento de peso 5 falhando.
- **Vermelho:** qualquer documento de peso 5 vencido, pendente ou devolvido,
  ou nota abaixo de 70%. Uma unidade com 95% e o alvará vencido está vermelha.
- **Amarelo:** o que fica no meio.

A nota **só mostra e avisa**: não trava nada na unidade.

**Painel da unidade.** Botão **Painel**, no alto do checklist. Mostra:

- a nota de agora, a cor e o porquê (por exemplo, "Vermelho: Alvará de
  funcionamento vencido");
- quantos documentos estão em dia, a vencer, vencidos e pendentes; em
  renovação e em conferência aparecem à parte;
- **O que fazer agora**: os documentos que estão tirando nota, do que mais
  pesa ao que menos pesa;
- a nota por categoria;
- a evolução da nota, com um ponto por semana. Ela começa no dia em que esta
  versão entrou: o sistema não reconstrói o passado;
- os próximos vencimentos.

**Dossiê de fiscalização.** No painel da unidade, escolha o órgão (Vigilância
Sanitária, CRO, Bombeiros, Fiscalização do Trabalho ou Prefeitura) e clique em
**Gerar dossiê**. Sai um PDF com:

1. a capa;
2. o índice de todos os documentos que aquele órgão costuma pedir, com a
   situação de cada um;
3. os documentos em vigor, cada um depois de uma folha "Anexo N".

Regras do dossiê:

- **Vencido** aparece só no índice, como vencido.
- **Em renovação** entra o protocolo junto com a versão atual: "Versão em
  vigor" enquanto a validade não passou, "Versão anterior (vencida)" depois
  *(desde a 0.519.1; antes saía sempre como vencida)*.
- Documento de **acesso restrito** fica "sob guarda da unidade".
- **Word** e texto escrito no sistema aparecem no índice, com o código da ficha.
- Acima de 40 MB somados, o dossiê sai só com capa e índice.
- O PDF **não fica guardado** no sistema, e cada geração fica registrada.
- **Equipe e equipamentos** *(desde a 0.525.0)*: depois dos documentos da
  unidade, o índice traz **a relação da equipe** (cada pessoa, com o documento
  daquele órgão, por exemplo o CRO, a validade e a situação) e **os laudos de
  cada equipamento** (código `EQ-`, o que é, a sala). Os que estão em vigor
  entram como anexo. A linha de contagem do checklist aparece como "Resumo".
- **Documentos pessoais** (ASO, vacinação, contratos) só entram quando quem
  gera marca **Incluir documentos pessoais da equipe**, e só os que essa
  pessoa pode ver. A marcação fica registrada, com quantos saíram.

Quem fiscaliza cada tipo é marcado na tela do tipo, no quadro **Quem
fiscaliza**.

**Painel da rede (franqueadora).** Botão **Painel da rede**, para quem tem a
permissão **Ver o painel da rede**. Mostra as unidades do seu alcance:

- a nota média e quantas unidades estão verdes, amarelas e vermelhas;
- o **mapa de calor**: uma linha por unidade, uma coluna por categoria, cada
  célula com a nota e a cor. A ordem pode ser pior primeiro, melhor primeiro ou
  por nome;
- **Quem ligar hoje**: as unidades com documento de peso 5 falhando, e quais
  documentos são;
- o tempo médio de conferência e o tempo médio de regularização (dias entre o
  vencimento e a chegada da versão nova que vale);
- a evolução da nota média;
- os tipos com pior adesão;
- os vencimentos previstos por mês na rede (para negociar em lote).

Os filtros são estado, município e cor, e a **Planilha** baixa o que a tela
mostra.

O painel da rede lê a **fotografia** que o sistema tira todo dia às 8h, e
mostra a hora da última. **Apurar agora** tira uma fotografia nova na hora.

**Quem envia:** quem tem **Enviar documentos** envia todos. Quem tem só
**Enviar documentos clínicos** envia os de Sanitário, Radiologia e CRO (é a
permissão pensada para o Coordenador Clínico).

**Características da unidade.** Botão **Características**, no alto. São
perguntas como "Tem aparelho de raio X?" e "Tem empregados com carteira
assinada?". Responder **Não** tira do checklist os documentos que dependem
daquilo. **Pergunta sem resposta mantém o documento exigido:** na dúvida, ele
aparece. Estado e cidade vêm do cadastro da unidade.

**"Não se aplica".** Num documento pendente (ou devolvido), **Não se aplica** pede, com o
motivo, que ele deixe de ser exigido. **Até a franqueadora aprovar, ele
continua pendente.** Quem aprova vê os pedidos no alto da tela, com
**Aprovar** e **Recusar** (recusar pede o motivo). Quem pediu não aprova o
próprio pedido; a exceção é o **Admin Master**, que pode aprovar o pedido que
ele mesmo fez. Uma dispensa aprovada pode ser desfeita em **Voltar a exigir**.

**Procurar.** O campo de busca no alto procura nos documentos enviados de
todas as unidades que você vê: nome, código, número, órgão ou unidade, sem
precisar de acento.

**Tipos de documento (franqueadora).** Botão **Tipos de documento**. Cada tipo
é cadastrado uma vez e vale para a rede inteira: nome, categoria, validade,
peso (impede funcionar, autuação provável, boa prática), quem vê (equipe,
gestão da unidade, restrito, pessoal, só franqueadora), base legal e o texto
"como conseguir este documento". Em **Onde vale e por quanto tempo** ficam as
regras por estado, município ou unidade (por exemplo, "Londrina: 2 anos"). A
regra mais específica ganha.

O cadastro inicial veio da pesquisa nas normas e aparece como **proposta**
até ser revisado. Ao salvar um tipo pela tela, ele deixa de ser proposta.

**Ainda não existe nesta versão:** a leitura dos POPs no painel, documentos
de cada profissional, trabalhador e equipamento, contratos da franquia e o
filtro por supervisor no painel da rede. Fazem parte das próximas etapas do
módulo. Os POPs e orientações em si estão na seção 13i.

---

## 13i. POPs e orientações: ler e confirmar

*(desde a versão 0.521.0; adoção pela unidade, pergunta de verificação e
leitura nos painéis desde a 0.522.0)*

**Para que serve:** a rede escreve uma vez os POPs, planos, protocolos,
manifesto, regimento, cartilhas e orientações, publica para quem precisa
seguir e sabe quem leu.

### 13i.1. Para toda a equipe: "Para ler"

**Onde:**
- **Para ler**, no menu principal (para quem tem o módulo Documentos, o botão
  **Para ler** fica no alto de Documentos);
- o cartão **"documentos da rede para ler"** no Início, que aparece só quando
  há algo;
- o aviso no sino.

Quem está no modo portal também lê, pelo cartão do Início.

**O que aparece:** só o que foi **publicado para a sua função e a sua
unidade**. A lista mostra o código (por exemplo, `POP-ESTER-001 rev. 02`) e
até quando confirmar.

**Como confirmar:**
1. Clique em **Ler**.
2. Leia o texto até o fim. Se o documento tem um arquivo (PDF ou Word),
   clique em **Abrir o arquivo**.
3. O botão **Li e entendi** só se libera depois disso. Clique nele.

A confirmação fica registrada com data e hora, não se desfaz e vale para
aquela revisão.

**Pergunta de verificação:** alguns documentos (os críticos, e outros em que
quem escreveu quis) trazem uma pergunta de múltipla escolha no fim. Escolha a
resposta e clique em **Responder e confirmar**.
- Acertou: a leitura fica confirmada.
- Errou: a tela volta ao começo do documento. Releia, role até o fim de novo
  e escolha outra vez. Não há limite de tentativas; o número de tentativas
  fica registrado.

**Na unidade:** quando a sua unidade escreveu um complemento (ramal do
plantão, onde fica o kit, nome da coletora…), ele aparece no fim do texto, no
quadro **Na unidade**. O texto acima dele é o da rede.

**Prazo:** 15 dias a partir da publicação (ou de quando você ganhou a
função, se chegou depois).
- Na publicação: aviso no sino.
- Aos 10 dias sem confirmar: lembrete.
- Aos 15 dias: aviso de atraso para você e, para o Gerente da unidade, um
  aviso com quantas pessoas ainda não leram.

**Revisão nova:** quando a rede publica uma revisão que muda o sentido, o
documento volta para a sua lista. Correção de digitação não volta.

**Biblioteca:** abaixo da lista, tudo o que está publicado para você,
separado por categoria, com busca pelo título, pelo código ou por uma palavra
do texto. Os já lidos mostram **Lido em …**.

**Orientação para pacientes:** aparece na biblioteca com o selo **Para
pacientes** e não pede confirmação. Imprima ou baixe para entregar.

### 13i.2. Para quem escreve e aprova

**Onde:** **Documentos → POPs e orientações** (botão em **Para ler**, ou no
alto do módulo Documentos).

**Quem:** duas permissões em Administração → Permissões (grupo
**Documentos**), que nascem sem nenhuma função marcada:
- **Escrever POPs e orientações:** cria o rascunho, escreve, anexa o arquivo
  pronto, define o público antes da primeira publicação e envia.
- **Aprovar e publicar POPs e orientações:** aprova e publica, devolve para
  ajuste, muda o público do que já está publicado, registra "Revisado, sem
  mudanças" e retira.

Elas **não dependem** do módulo Documentos: dá para escrever POP sem ver o
checklist das unidades.

**Quem escreveu não aprova.** Quem criou, editou ou enviou a revisão não
consegue aprová-la: outra pessoa com a permissão de aprovar precisa fazer
isso. A tela mostra o aviso no lugar do botão.

**Criar:** **Novo documento** → escolha o tipo (POP, plano ou protocolo da
Série de Boas Práticas, manifesto, regimento, cartilha, orientação ao
paciente, manual de operação), o título e a **sigla** (2 a 8 letras ou
números). O código sai sozinho: `POP-ESTER-001`, `POP-ESTER-002`… O POP nasce
com as seções de costume (objetivo, onde se aplica, responsáveis, materiais,
passo a passo, registros, referências).

**Escrever o texto:** no mesmo formato do manual:
- `## Título` para cada seção;
- `- item` para lista e `1. passo` para passo numerado;
- `**negrito**`;
- `> aviso` para um destaque;
- tabela com `| coluna | coluna |`.

**Ver como a equipe lê** mostra o resultado. Ou anexe o arquivo pronto (PDF
ou Word, até 20 MB). **Salvar rascunho** grava.

**O público:** **Definir o público** → marque as funções (nenhuma marcada =
todas) e acrescente os lugares: a rede toda, um estado, um município ou
unidades. Quem ganhar a função depois recebe o documento para ler sozinho.
Para orientação ao paciente, marque **Orientação para pacientes**.

**O caminho até publicar:**
1. **Enviar para aprovação** (ou escolha um **revisor**: ele recebe o aviso,
   revisa e segue para a aprovação ou devolve).
2. Quem aprova abre a ficha e clica **Aprovar e publicar**, ou **Devolver
   para ajuste** com o motivo.
3. Publicado, o público recebe o aviso para ler na hora.

Devolvido, o documento volta a rascunho, e quem escreveu recebe o motivo no
sino.

**Mudar um documento publicado:** **Abrir revisão nova**. A revisão em vigor
continua valendo até a nova ser aprovada. No rascunho da revisão nova:
- deixe **Exigir nova leitura da equipe** marcado quando o sentido mudou;
- desmarque só para correção de digitação ou formatação;
- **Descartar o rascunho** desiste da revisão nova.

**Revisão periódica:** cada tipo tem um prazo. O POP e o regimento são
revistos a cada 12 meses; os planos e protocolos da Série, a cada 24 (o
máximo da norma). Quem elaborou e quem aprovou recebem aviso aos 60 e aos 30
dias, e no vencimento. Se nada mudou, **Revisado, sem mudanças** registra a
data e ninguém precisa ler de novo. Revisão vencida **não tira o documento do
ar**: ele aparece com o selo **Revisão vencida**.

**Retirar (obsoleto):** tira o documento da biblioteca e da lista "Para ler",
com motivo. O histórico fica; não dá para desfazer.

**A ficha mostra:** a situação, a última e a próxima revisão, quantas
pessoas do público leram (e quantas estão atrasadas), todas as revisões
(quem elaborou, revisou e aprovou cada uma) e a linha do tempo.

**O pacote inicial:** já existem em **rascunho**, só com as seções vazias:
- 14 documentos da **Série de Boas Práticas** (RDC 1.002/2025, art. 113).
  São os itens 2, 3, 5 a 16; os itens 1, 4 e 17 são papéis que a unidade
  junta e já estão no checklist;
- o manifesto cultural;
- o regimento interno.

O conteúdo técnico (esterilização, acidente com perfurocortante…) é do
responsável técnico: o sistema organiza, não escreve.

**A pergunta de verificação:** na ficha, abaixo do texto do rascunho, em
**Pergunta de verificação**. Escreva a pergunta, de 2 a 6 opções e marque a
bolinha da opção certa; **Salvar a pergunta**. É **obrigatória** quando o
tipo do documento é crítico (peso 5): sem ela, o envio é recusado. Nos outros
é opcional. A revisão nova leva a pergunta junto; dá para mudar no rascunho.
Quem lê nunca vê qual é a certa.

**Nas unidades: adoção e leitura** (na ficha do documento publicado): cada
unidade do público, se adotou (qual revisão, quem e quando), quantos leram,
quantos estão atrasados e se a unidade escreveu complemento.

### 13i.3. Na unidade: adotar e acompanhar a leitura

**Onde:** **POPs na unidade**, botão no alto de **Para ler** (e o cartão
**POPs e orientações na unidade** no Painel da unidade, em Documentos).

**Quem:**
- **vê:** quem tem o módulo Documentos, quem escreve ou aprova os POPs, e quem
  tem a permissão **Adotar POPs e orientações na unidade**;
- **adota e escreve o complemento:** só quem tem essa permissão, na unidade.
  Ela nasce **sem nenhuma função marcada** (o plano sugere Gerente e
  Franqueado; ligar em Administração → Permissões, grupo Documentos). Até lá,
  só o Admin Master adota.

**Adotar:** a norma (RDC 1.002) pede que a Série de Boas Práticas seja
aprovada pelo responsável do serviço. O POP da rede é o modelo; a unidade diz
que adota:
1. Em cada documento, clique **Adoto este documento na unidade**.
2. Leia a frase e clique **Confirmar a adoção**.

A adoção fica registrada com o seu nome e a data, por revisão, e não se
desfaz. Quando a rede publica uma **revisão que pede nova leitura**, a
adoção também precisa ser feita de novo (aparece **a revisão nova pede
adoção**). Correção de digitação não pede.

**Na unidade (complemento):** abra **Na unidade** abaixo do documento,
escreva o que só vale aí (até 5 mil letras) e **Salvar o complemento**. O
texto da rede não muda: a equipe lê os dois juntos. Apagar o texto e salvar
tira o complemento.

**O que a tela mostra:**
- quantos documentos foram publicados para a unidade e quantos faltam adotar;
- a **leitura da equipe** (em percentual e "X de Y leram"), contando cada
  pessoa uma vez por documento que precisa ler;
- a **ciência da equipe sobre a Série**: o mesmo percentual, só dos documentos
  da Série de Boas Práticas;
- a **leitura por função** ("ASB: 3 de 4 leram");
- **Leitura atrasada:** quem passou dos 15 dias, com a função, o documento e
  desde quando.

### 13i.4. A Série no checklist e na nota

- **Série de Documentos de Boas Práticas** (item `SAN-03` do checklist): fica
  **em dia** quando todos os documentos da Série que a rede cadastrou estão
  **publicados para a unidade, adotados por ela e com a revisão em dia**.
  Enquanto faltar algum, continua pendente, e a linha diz quantos faltam e
  quais. Se todos foram adotados mas algum está com a revisão da rede vencida,
  fica **vencido**. A unidade que já anexou a Série em papel continua valendo
  até a data do papel.
- **Os POPs e orientações publicados para a unidade** aparecem no checklist,
  uma linha por tipo (POP, plano da Série, protocolo da Série, regimento…):
  **em dia** ou **vencido**, quando algum deles está com a revisão periódica
  vencida. Entram na nota com o peso do tipo. Não há arquivo a enviar: o link
  **ver os POPs na unidade** leva à tela de adoção.
- **A leitura da equipe não entra na nota, com uma exceção: a ciência da
  equipe sobre a Série** (item `SAN-04`) *(desde a 0.525.0)*. Quando há
  documentos da Série publicados para a unidade, ela é cumprida **pela
  leitura**: fica **em dia** enquanto ninguém da equipe tiver leitura
  atrasada (mais de 15 dias) de documento da Série, e **pendente** quando
  alguém tiver; a linha diz quantas pessoas devem ler e quantas estão
  atrasadas. Quem ainda está dentro dos 15 dias não derruba nada. Sem a Série
  publicada para a unidade, a `SAN-04` é um documento comum: a unidade envia
  a lista de presença assinada.
- **Comprovante de ciência:** no checklist (link na linha da `SAN-04`) e no
  painel da unidade há **Baixar o comprovante de ciência da equipe**: um PDF
  com cada pessoa, os documentos da Série, a revisão lida e a data de cada
  leitura confirmada. É o papel que o fiscal pede, sem colher assinatura em
  folha. O de uma pessoa sai na tela dela (seção 13j.3) e em Meus
  documentos. Cada geração fica registrada.

### 13i.5. No painel da rede

Em **Documentos → Painel da rede**, dois quadros novos:
- **leitura e adoção por unidade:** percentual de leitura, quantas leituras
  atrasadas, quantos documentos sem adoção e a Série ("Série 10 de 14");
- **POPs e orientações com pior leitura:** os com revisão vencida primeiro,
  depois os de menor leitura, com em quantas unidades foram adotados.

A fotografia diária da nota passa a guardar também a leitura e as adoções que
faltam de cada unidade.

---

## 13j. Documentos da equipe (por pessoa)

Alguns documentos não são da unidade: são de **cada pessoa** que trabalha
nela. A inscrição no CRO de cada dentista, TSB e ASB, o ASO, a vacinação, o
contrato de trabalho. O sistema controla um documento por pessoa, com
validade e aviso, e mostra no checklist da unidade só a contagem.

> **Enquanto a rede não liberar** (seção 13j.6), só o Admin Master vê estas
> telas, e os documentos por pessoa ficam **em implantação**: aparecem no
> checklist, mas não mudam a nota de ninguém.

### 13j.1. O que o sistema pede de cada pessoa

O sistema monta a lista sozinho, a partir de duas coisas:

- a **categoria profissional**: dentista, TSB, ASB ou "não é da odontologia".
  O sistema sugere pela função da pessoa (Dentista, Dentista Planner e
  Coordenador Clínico contam como dentista). Quem cuida da equipe corrige na
  tela da pessoa, por exemplo no caso do Gerente que também é dentista;
- o **vínculo** que está na ficha em Risartanos: CLT, PJ, autônomo.

| Documento | Pedido de quem |
|---|---|
| Inscrição e regularidade no CRO | Dentistas |
| Inscrição de TSB e ASB | TSB e ASB |
| Contrato com dentista | Dentista PJ, autônomo ou outro vínculo |
| Treinamento em proteção radiológica | Dentista, TSB e ASB, em unidade com raio X |
| ASO, vacinação, NR-32, instruções com recibo, EPI, PPP, contrato de trabalho | Quem é CLT |
| Termo de confidencialidade | Toda a equipe |
| Especialidade, habilitação em sedação, dosímetro | **Só quando informado** (veja abaixo) |

A lista é o cadastro inicial e pode ser ajustada pela franqueadora em
**Tipos de documento**, no quadro **Vale para quem** de cada tipo.

**Só quando informado.** Nem todo dentista tem especialidade registrada ou
faz sedação. Esses documentos só passam a ser pedidos depois que alguém
clica em **Esta pessoa tem**, na tela da pessoa.

**Ficha sem vínculo.** Se a ficha em Risartanos não diz se a pessoa é CLT, PJ
ou autônoma, o sistema **não pede** os documentos de CLT, e o checklist
mostra a linha **Vínculo informado na ficha de cada pessoa** como pendente,
com quantas fichas faltam. Preencha o vínculo em Risartanos.

**Quem trabalha em mais de uma unidade** tem um documento só. Ele vale em
todas as unidades onde a pessoa trabalha.

### 13j.2. No checklist da unidade

Cada tipo aparece em **uma linha**, com a contagem:

> Inscrição e regularidade de cada dentista · 7 de 8 em dia; 1 vencido

A situação da linha é a **pior** entre as pessoas: um vencido deixa a linha
vencida; um faltando, pendente. A linha não tem botão Enviar: o envio é
feito na tela **Equipe** (link **ver a equipe**, para quem pode).

Antes da data de entrada na nota, a linha aparece como **Em implantação** e
não conta.

Na fila **Para conferir**, no alto do checklist, o documento de uma pessoa
aparece com o nome e o código dela e a frase "vale em todas as unidades onde
a pessoa trabalha": ele é um só para todas as unidades.

### 13j.3. A tela Equipe

Em **Documentos → Equipe** (para quem tem a permissão):

1. Escolha a unidade. Aparece cada pessoa, com a categoria, o vínculo e o
   resumo ("3 de 5 em dia · 1 vencido").
2. Clique no nome para abrir os documentos da pessoa.
3. Em cada documento: **Enviar** (ou **Nova versão**), **Abrir arquivo** e,
   quando a pessoa enviou algo, **Aceitar** ou **Devolver**.
4. No quadro **Só quando a pessoa tem**, ligue o que vale para ela.

O endereço da tela leva o código da ficha, nunca o nome. Cada abertura de
arquivo e de tela de pessoa fica registrada na Auditoria.

No fim da tela da pessoa aparece a **Ciência da Série de Boas Práticas**
*(desde a 0.525.0)*: quantos documentos da Série ela já leu, a data de cada
leitura e o botão **Baixar o comprovante de ciência**.

### 13j.4. Quem vê o quê

| Quem | Vê |
|---|---|
| A própria pessoa | Os documentos dela (em Meus documentos, quando liberado) |
| Quem tem **Ver documentos pessoais da equipe** | A tela Equipe e os documentos de sigilo **Pessoal**: ASO, vacinação, PPP, contratos, dosímetro, termo de confidencialidade |
| Quem tem **Enviar e conferir documentos da equipe** | Envia no lugar da pessoa, confere o que ela enviou, corrige a categoria. Só nos tipos cujo sigilo enxerga |
| Quem vê o módulo, sem essas permissões (por exemplo, o Franqueado) | Só os números do checklist, sem nomes nem arquivos |

Os documentos de CRO, radiologia, NR-32, instruções e EPI têm sigilo
**Gestão da unidade**. As duas permissões nascem desligadas para todas as
funções: quem liga é o Admin Master, em Administração → Permissões.

### 13j.5. Meus documentos

Quando a rede liberar, cada pessoa encontra em **Para ler** o botão **Meus
documentos**: o que é pedido dela, a situação, a validade e o botão
**Enviar**.

- O que a própria pessoa envia fica **Em conferência** e só vale depois de
  aceito por quem cuida dos documentos da equipe. O documento que impede a
  unidade de funcionar (o CRO do dentista) é conferido pela franqueadora.
- Se for devolvido, a pessoa recebe o motivo no sino e envia de novo.
- Quem não tem a ficha ligada ao login vê o aviso para procurar o Gerente.
- No fim aparece a **Ciência da Série de Boas Práticas** *(desde a 0.525.0)*:
  "Ciência da Série: 5 de 6 lidos", cada documento com a data da leitura, e
  **Baixar o comprovante de ciência**.

**Avisos.** A pessoa recebe no sino o aviso de vencimento do próprio
documento (com 90, 60 e 30 dias, conforme o tipo) e quando ele vence. Quem
cuida da equipe recebe o aviso **sem o nome** ("um documento pessoal de
alguém da equipe vence em…").

### 13j.6. Para a franqueadora: a implantação

Em **Documentos → Tipos de documento**, no quadro **Documentos da equipe:
implantação**:

- **Contam na nota a partir de:** enquanto estiver em branco ou no futuro,
  as linhas de pessoa ficam em implantação. Defina a data quando as unidades
  já tiverem tido tempo de enviar.
- **Liberar "Meus documentos" para a equipe:** liga a tela de cada pessoa e
  os avisos pessoais.

**Quem saiu.** Quando a ficha fica inativa, ou a pessoa deixa de ter função
na unidade, os documentos dela saem do checklist. Os arquivos continuam
guardados.

No mesmo lugar, o quadro **Equipamentos: implantação** tem a data própria
dos laudos dos equipamentos (seção 13k.5).

---

## 13k. Equipamentos e seus laudos

*(desde a 0.525.0)* Autoclave, raio X, avental, incubadora e compressor têm
laudos próprios: levantamento radiométrico, testes de qualidade, manutenção.
O sistema controla os laudos **por equipamento**, e o checklist da unidade
mostra a contagem.

> **Enquanto a rede não liberar** (seção 13k.5), os laudos dos equipamentos
> ficam **em implantação**: aparecem no checklist e não contam na nota.

### 13k.1. O cadastro

Em **Documentos → Equipamentos** (botão no alto do checklist):

1. Escolha a unidade. Aparece cada equipamento em uso, com o código `EQ-`, o
   que é, a sala e a situação dos laudos ("2 de 3 laudos em dia").
2. **Cadastrar equipamento** (para quem tem a permissão): escolha **o que
   é** na lista (autoclave, incubadora de indicador biológico, raio X
   intraoral, raio X extraoral ou tomógrafo, avental e protetor de tireoide,
   compressor, outro), dê um nome ("Autoclave da sala 2") e, se quiser,
   marca, modelo, número de série, registro na Anvisa e sala. Quem vê o
   Financeiro da unidade pode ligar o equipamento a um **bem** (`AT-`).
3. **O que é define o que o sistema pede.** Depois do primeiro laudo, o que é
   não muda: se errou, dê baixa e cadastre outro.
4. **Baixar planilha:** o inventário da unidade, com os baixados.

### 13k.2. O que cada equipamento deve

| Equipamento | Laudos |
|---|---|
| Raio X intraoral | Levantamento radiométrico (`RAD-01`, impede funcionar), testes de qualidade (`RAD-02`), cadastro na vigilância (`RAD-11`) |
| Raio X extraoral ou tomógrafo | Testes de qualidade (`RAD-03`) |
| Avental e protetor de tireoide | Integridade (`RAD-04`) |
| Autoclave | Manutenção e calibração (`SAN-14`, 1 ano) |
| Incubadora | Manutenção (`SAN-15`) |
| Compressor | Manutenção (`EQP-02`, 1 ano) |
| Todo equipamento | Manual e nota fiscal (`EQP-01`, sem vencimento) |

A franqueadora ajusta isso na tela de cada tipo, no quadro **Vale para qual
equipamento**.

**Não cadastrar não some com a exigência:**

- a unidade que respondeu que **tem raio X** e não cadastrou nenhum fica com
  os laudos do raio X **pendentes**, com o texto "Cadastre o equipamento", e o
  Gerente recebe um aviso por semana até cadastrar;
- **toda unidade precisa de uma autoclave** cadastrada;
- o **avental** é pedido em toda unidade com raio X, mesmo sem cadastro.

Se a unidade respondeu que **não tem** raio X e há um cadastrado, vale o
cadastro, e o checklist avisa para corrigir a resposta em Características.

### 13k.3. A ficha do equipamento e o envio do laudo

Clique no nome do equipamento:

- **Laudos e documentos:** cada laudo com a situação, a validade e os botões
  **Enviar** (ou **Nova versão**) e **Abrir arquivo**. Quem envia é quem já
  envia os documentos da unidade. O levantamento radiométrico, que impede a
  unidade de funcionar, passa pela conferência da franqueadora; na fila
  **Para conferir** aparece com o código do equipamento.
- **Editar**, **Mudar de unidade** (os laudos vão junto; precisa poder
  cadastrar nas duas unidades; fica no histórico) e **Dar baixa** (com
  motivo; o equipamento sai do checklist e os laudos ficam guardados como
  "Guardado"; dá para **Desfazer a baixa**).

### 13k.4. No checklist e nos painéis

- **Uma linha por tipo**, com a contagem ("1 de 2 equipamentos em dia; 1
  vencido") e o que falta cadastrar. A situação da linha é a **pior** entre os
  equipamentos. A linha não tem botão Enviar: o link **ver os equipamentos**
  leva à tela.
- **Avisos:** laudo a vencer e vencido, como os documentos da unidade, com o
  código e o nome do equipamento.
- **Painel da unidade:** os quadros **Equipe** e **Equipamentos** (em dia, a
  vencer, vencidos, pendentes).
- **Painel da rede:** o quadro **Equipe e equipamentos por unidade**, só com
  números, o link **Baixar o inventário de equipamentos da rede** e uma aba
  nova na planilha.

### 13k.5. Para a franqueadora: a implantação

Em **Documentos → Tipos de documento**, no quadro **Equipamentos:
implantação**, a data **Contam na nota a partir de**. É separada da data da
equipe: as unidades precisam de tempo para cadastrar os equipamentos.

A permissão **Cadastrar equipamentos** nasce desligada para todas as funções:
quem liga é o Admin Master, em Administração → Permissões.

## 13l. Franquia e contratos

*(desde a 0.526.0)* A relação com cada franqueado, da entrega da COF à
inauguração, e todos os contratos com vigência.

> **Enquanto a rede não liberar** (seção 13l.6), os documentos do franqueado
> ficam **em implantação**: aparecem no checklist e não contam na nota.

### 13l.1. O franqueado e a COF

Em **Documentos → Franquia** (para quem tem a permissão **Gerir franqueados e
implantação**):

1. **Novo franqueado:** pessoa (CPF) ou empresa (CNPJ), nome, e-mail, celular
   e cidade pretendida. Ganha o código `FQ-`, que acompanha o franqueado em
   todo lugar. O candidato entra aqui **antes** de receber a COF.
2. Na ficha, **Registrar datas:** a entrega da COF (e como foi entregue), o
   pré-contrato, o contrato e o 1º pagamento à franqueadora. A entrega grava
   **qual versão da COF** estava em vigor naquele dia.
3. **A trava dos 10 dias.** A lei da franquia exige entregar a COF pelo menos
   10 dias antes de assinar o pré-contrato ou o contrato e de receber qualquer
   pagamento. O sistema mostra a data mais cedo e **recusa** data anterior a
   ela, dizendo qual é. Sem a COF registrada, nenhuma dessas datas entra.
4. Se a COF da rede mudar de versão depois da entrega e antes do contrato, a
   ficha avisa que o candidato recebeu a versão antiga. Reentregar é decisão
   do jurídico.
5. **Anterior ao sistema:** para a unidade que já operava (Cambé, Londrina).
   As datas entram sem a trava; fica registrado quem marcou e quando, e não
   volta atrás.
6. A **etapa** anda sozinha, pelas datas e pela unidade: candidato → COF
   entregue → pré-contrato → contrato assinado → implantação → em operação.
   **Encerrar** (desistiu, rescindido, encerrado) pede o motivo.
7. **Qualificação:** o botão da ficha guarda o que os contratos escrevem
   sobre a outra parte. Pessoa: nacionalidade, estado civil, profissão, RG e
   endereço. Empresa: razão social, sede e o representante legal (nome, CPF e
   cargo). O quadro **Qualificação para os contratos** mostra o parágrafo
   como vai sair no contrato e diz o que falta; sem ela completa, os
   contratos da franquia não saem para assinatura.

### 13l.2. Os documentos do franqueado

Recibo da COF (`FRA-02`), pré-contrato (`FRA-03`), contrato de franquia
(`FRA-04`), anexo de proteção de dados (`FRA-08`), termo de autorização da
conta Asaas (`FRA-09`) e termo de confidencialidade (`FRA-11`).

- **Antes da unidade existir,** eles são enviados na ficha do franqueado e
  ficam guardados na franqueadora.
- **Ligar à unidade** (botão na ficha): só **unidade franqueada**, sem outro
  franqueado em aberto. Os documentos passam para o checklist dela.
- **Unidade própria** não recebe esses documentos (não tem contrato de
  franquia).
- Quem envia é quem já envia os documentos da unidade (ou da franqueadora,
  antes de ligar). O recibo da COF e o contrato de franquia passam pela
  conferência da franqueadora.
- **Com modelo publicado,** o documento também pode sair para assinar pela
  ZapSign (botão **Enviar para assinar**, 13l.8); assinado por todos, ele
  entra já aceito, sem a conferência.
- **Quem vê:** a COF, os contratos, os anexos, o termo do Asaas e a locação do
  ponto são **Restritos** (franqueado e franqueadora). A equipe da unidade não
  vê. O contrato com parceiro (ex.: RisLife) é **Só franqueadora**.

### 13l.3. Contratos com vigência

Todo documento de contrato (franquia, locação, prestadores, parceria,
dentistas) pede, no envio, além do arquivo:

- **Início** e **fim da vigência** (fim vazio = prazo indeterminado);
- **Renova sozinho no fim do período:** o contrato não vence. O sistema avisa
  30 dias antes do último dia para não renovar (fim menos o **aviso prévio**),
  e a linha do checklist diz até quando avisar a outra parte;
- **Com quem é:** um **fornecedor do cadastro do Financeiro** ou o nome da
  outra parte (o franqueado, no contrato de franquia, já vem do `FQ-`);
- **É um aditivo:** na versão nova de um contrato. O aditivo fica no histórico
  junto com o principal e pode mudar o fim da vigência.

Na ficha do documento aparecem a vigência, com quem é e os aditivos.
**Encerrar contrato** (encerrado ou rescindido, com data e motivo) não se
desfaz: o contrato fica no histórico, e se ele é exigido o checklist volta a
pedir um novo, com a data e o motivo do encerramento na linha. Contrato
encerrado, ou que renova sozinho, não mostra "faltam N dias para vencer".

**Locação do ponto (`FRA-07`):** o aviso começa 14 meses antes do fim, e o
checklist mostra a **janela da ação renovatória** (entre 1 ano e 6 meses
antes do fim do contrato): quando abre, aberta até quando, ou perdida.

### 13l.4. A biblioteca de contratos

**Documentos → Contratos:** todos os contratos que você pode ver, com a
vigência, com quem são e a situação (vigente, a vencer, vencido, encerrado).
Filtra por unidade, situação e texto. **Baixar planilha** traz a mesma lista.

### 13l.5. A implantação de cada unidade

**Documentos → Franquia → Implantação:** cada unidade em 7 etapas, medidas
pelo que já está no sistema:

| Etapa | Pronta quando |
|---|---|
| 1. COF e 10 dias | Recibo da COF aceito (ou "anterior ao sistema") |
| 2. Contrato de franquia | Contrato, anexo LGPD e confidencialidade em dia |
| 3. Ponto | Locação do ponto em dia |
| 4. Licenças para abrir | Todos os itens que impedem funcionar em dia ou em renovação |
| 5. Equipe | Gerente e ao menos um dentista com o CRO em dia |
| 6. Asaas | Termo de autorização aceito e a conta pronta na Central |
| 7. Inauguração | Data de início de operação já passada |

Etapa que o sistema não consegue medir num caso pode ser **dada como pronta**,
com o motivo (aparece na tela). **Desfazer** volta a medir.

**O termo do Asaas na Central:** quando o `FRA-09` é aceito em Documentos, o
registro do termo na Central se preenche sozinho (data, quem assinou e o
código do documento), e a Central mostra o atalho para o documento.

### 13l.6. Para a franqueadora: a implantação no sistema

Em **Documentos → Tipos de documento**, no quadro **Franquia: implantação**, a
data **Contam na nota a partir de**. Até ela, os documentos do franqueado
aparecem como "em implantação" nas unidades franqueadas e não derrubam a nota.

A permissão **Gerir franqueados e implantação** nasce desligada para todas as
funções: quem liga é o Admin Master, em Administração → Permissões.

### 13l.7. Modelos de contrato

Em **Documentos → Franquia → Modelos de contrato** ficam os textos que vão
para assinatura: recibo de entrega da COF (`FRA-02`), pré-contrato
(`FRA-03`), contrato de franquia (`FRA-04`), anexo de proteção de dados
(`FRA-08`), termo do Asaas (`FRA-09`), confidencialidade (`FRA-11`) e
parceria (`FRA-12`).

- **Eles nascem só com o esqueleto:** os títulos das cláusulas e os campos.
  O sistema não escreve cláusula jurídica; o texto é da rede e do jurídico.
  Cláusula com "[Escreva aqui o texto desta cláusula.]" não deixa mandar
  para aprovação.
- **Versões.** Escrever não muda o que está publicado: salvar grava um
  **rascunho** (a versão seguinte). **Mandar para aprovação** avisa quem
  aprova. Só a versão **publicada** vai para assinatura; as antigas ficam no
  histórico, com o texto de cada uma, e nenhuma se apaga.
- **Quem escreveu não aprova.** Quem escreveu, editou ou mandou a versão não
  a aprova, nem sendo Admin. **Aprovar e publicar** pede outra pessoa com a
  permissão; **Devolver** pede a orientação, que aparece para quem escreveu.
- **Nova assinatura.** Ao publicar uma versão nova, quem aprova marca se a
  mudança **exige nova assinatura** de quem assinou a anterior. Correção de
  texto que não muda o acordo não exige.
- **Os campos.** Entre chaves duplas, o sistema preenche: os dados da
  franqueadora, do franqueado (com a qualificação completa), da unidade, da
  COF, do parceiro e a data. O que o sistema não sabe (taxa de franquia,
  prazo, território) vira **campo do envio**: quem envia preenche na hora.
  Campo que ninguém sabe preencher não pode ser salvo.
- **Como sai no contrato:** a tela mostra o texto com um exemplo no lugar de
  cada campo.
- **Regras do envio:** autenticação de quem assina, testemunhas (o contrato e
  o pré-contrato nascem com 2) e quem assina pela Risarte (o titular, um
  papel, quem envia ou ninguém).
- **Quem assinou a versão anterior.** Quando a versão publicada exige nova
  assinatura, a tela do modelo lista quem assinou a anterior e se o envio da
  nova já saiu. O envio é sempre um clique na ficha (13l.8); o sistema não
  manda sozinho.

Duas permissões novas, **Escrever modelos de contrato** e **Aprovar modelos
de contrato**, nascem desligadas para todas as funções. Dê a aprovação a
pelo menos uma pessoa diferente de quem escreve: com as duas numa pessoa só,
nenhum modelo é publicado.

### 13l.8. Enviar para assinar pela ZapSign

Na ficha do franqueado, cada documento com **modelo publicado** ganha o botão
**Enviar para assinar**. Quem envia é quem tem **Gerir franqueados e
implantação**.

1. **O que o sistema não sabe.** Preencha os campos do envio do modelo (taxa
   de franquia, prazo, território…). No contrato de franquia e na parceria,
   informe também a **vigência**: início (obrigatório), fim (vazio = prazo
   indeterminado), se renova sozinho e o aviso prévio.
2. **Quem assina,** nesta ordem: o franqueado (na empresa, o representante
   legal da Qualificação), as **testemunhas** (no contrato e no pré-contrato,
   2, escolhidas na equipe da franqueadora; só aparece quem tem CPF válido e
   e-mail ou celular) e, por último, **a Risarte** (o titular, ou quem o
   modelo disser).
3. **Gerar a pré-visualização** mostra o PDF como vai para a ZapSign.
   **Enviar para assinatura** manda, e a tela mostra o link de cada pessoa
   para mandar pelo WhatsApp. O link vale 15 dias.

**O que impede o envio** (a tela diz o que falta):

- campo do contrato que ficaria em branco (inclusive a razão social e o CNPJ
  da franqueadora, em Administração → Clínicas);
- Qualificação incompleta, quando o modelo usa a qualificação;
- franqueado **encerrado**;
- **pré-contrato e contrato antes de 10 dias da entrega da COF** (ou sem a
  entrega registrada), pela Lei de Franquias;
- o mesmo documento já **aguardando assinatura**: cancele aquele envio antes.

**Enquanto espera:** a linha mostra o número `ASS-` e a situação. Clique nele
para ver o link de quem falta e para **cancelar** (com motivo). O texto e
quem assina não mudam depois de enviado: para mudar, cancele e envie de novo.

**Quando todos assinam:**

- o PDF assinado vira a **versão do documento, já aceita** (não passa pela
  conferência), com a versão do modelo e o número `ASS-` no histórico;
- a **data da última assinatura** preenche o processo, quando ela estava
  vazia: o recibo preenche a entrega da COF, o pré-contrato e o contrato
  preenchem as datas deles;
- quem enviou recebe o aviso **Contrato assinado guardado**.

Se o contrato assinado não chegar ao documento (falha na cópia do arquivo),
o envio continua assinado, quem enviou e quem gere a franquia recebem o aviso
**Contrato assinado não foi guardado**, e o sistema tenta de novo de hora em
hora.

**Modelo publicado de novo, exigindo nova assinatura:** o documento assinado
na versão anterior aparece como **Pendente**, com o aviso "o modelo mudou" e o
botão **Enviar a versão N**. O contrato antigo continua no histórico e na
biblioteca até o novo ser assinado.

**Quem vê o envio:** o contrato da franquia segue o **sigilo do documento**
(Restrito; a parceria, Só franqueadora). Quem vê Assinaturas mas não vê o
documento não vê o envio. A testemunha vê, em "Minhas assinaturas
pendentes", só o título e o número.

### 13l.9. Parceiros

Em **Documentos → Franquia → Parceiros** fica um contrato de parceria
(`FRA-12`) **por parceiro**, cada um com a sua vigência e a situação.

- **Novo contrato de parceria:** escolha o parceiro no cadastro de
  fornecedores (razão social, CNPJ e endereço vêm de lá) e quem contrata; a
  janela é a mesma do envio do franqueado.
- **Quem assina pelo parceiro** é digitado no envio (nome, CPF, e-mail ou
  celular). No próximo envio para o mesmo parceiro, o sistema sugere o último.
- O contrato de parceria antigo, enviado como arquivo, continua como estava;
  a linha do checklist da franqueadora diz quantos contratos por parceiro
  estão vigentes.

---

## 14. Checklists

### 14.1. Primeiro acesso

☐ Consegui entrar
☐ Sei qual é a minha unidade ativa
☐ Sei qual é a minha função (aparece abaixo do nome da unidade)
☐ Reconheço os itens do meu menu
☐ Sei onde fica a versão do sistema
☐ Sei onde fica o botão Sair
☐ Troquei a senha provisória, se recebi uma

### 14.2. Execução de tarefa

☐ Estou na unidade certa
☐ Conferi os dados antes de salvar
☐ Vi a mensagem de confirmação
☐ O registro aparece na lista
☐ Se era ação de dinheiro, conferi que não dupliquei

### 14.3. Diagnóstico de erro

☐ Anotei data, hora e tela
☐ Copiei a mensagem exata
☐ Tirei print
☐ Verifiquei se é preenchimento
☐ Verifiquei se é permissão
☐ Verifiquei a unidade ativa
☐ Recarreguei com Ctrl+Shift+R
☐ Anotei se acontece sempre
☐ Anotei a versão do sistema

### 14.4. Encerramento do treinamento

☐ Executei ao menos uma tarefa completa da minha função
☐ Sei o que **não** posso fazer
☐ Sei reconhecer erro de permissão × erro de preenchimento
☐ Sei registrar um problema com as informações certas
☐ Sei que ação de dinheiro não se apaga
☐ Sei a quem pedir ajuda

---

## 15. Novidades, problemas e alertas

*Duas telas separadas, cada uma no seu desenho da barra de cima: o **triângulo**
abre os Alertas, a **boia** abre os Problemas.*

> **Elas eram uma só, com abas, até 08/09/2026.** Os dois desenhos abriam a
> mesma tela e mudavam apenas a aba selecionada — quem clicava em Alertas
> encontrava "Relatar um problema" do lado. Agora cada desenho leva ao seu
> assunto e nada mais.
>
> Se você tiver um atalho antigo para `/sistema`, ele continua funcionando: o
> sistema o encaminha para a tela certa.

### 15.1. Novidades — agora na tela de Início

> **Elas saíram desta tela.** Desde 08/09/2026 as novidades aparecem na
> **Início**, que é a primeira que você vê ao entrar. Novidade escondida atrás
> de dois cliques não é lida por ninguém.

O que mudou no sistema, versão por versão, da mais recente para a mais antiga.
Cada mudança vem marcada como **Novidade**, **Melhoria**, **Correção** ou
**Atenção**, e traz a seção deste manual que mudou junto.

**Onde procurar (desde 19/09/2026).** O Início mostra só as **três últimas**
entregas — antes mostrava todas, e a tela virava uma lista enorme. A lista
completa fica na tela **Novidades**, pelo botão **Ver todas as novidades** ou
pelo ícone ✨ da barra de cima. Lá você tem:

- **busca por palavra** (ignora acento e maiúscula: "correcao" acha "correção"),
  que mostra só as linhas que casam, não a entrega inteira;
- **filtro por tipo** (Novidade, Melhoria, Correção, Atenção);
- **filtro por ano**;
- **páginas** de 10 entregas, com "Mais recentes" e "Mais antigas".

Os filtros aplicam-se sozinhos e ficam no endereço: dá para mandar o link de
uma busca para outra pessoa.

**Aparece o que alcança a SUA função.** A correção de um botão do financeiro
não entra na lista de quem trabalha na recepção — lista cheia de coisa que não
é sua é lista que ninguém lê. O Admin Master vê tudo.

O registro começa em **25/08/2026**, quando o sistema entrou em preparação de
lançamento.

### 15.2. Problemas

*Tela `/problemas` — a **boia** na barra de cima.*

Onde se relata e se acompanha. Como relatar está na
[seção 9.4](#94-como-relatar-um-problema).

**O ícone avisa quando há algo esperando.** Se você relatou e foi respondido, a
boia mostra um número até você abrir aquele relato. Se você é Admin Master, ela
mostra quantos relatos ainda dependem de você.

**Quem ainda está só no Início também relata.** Mesmo sem o sistema real
liberado, a boia aparece na barra de cima e a tela de Problemas abre: a pessoa
relata, acompanha a resposta e vê as próprias solicitações. A unidade do relato
é a **da ficha dela** (o cadastro de Risartano), escolhida pelo sistema — não
precisa escolher nada. (Até a versão 0.328.0 a boia pedia "escolha uma unidade
no menu lateral", que no Início não existe, e o relato não entrava — relato
OC-00111.)

**Relatar é igual nos dois ambientes (desde 20/09/2026).** Se você está no
**riSZon Treino** e algo dá errado, relate por lá mesmo, pela boia de sempre —
com a captura de tela funcionando normalmente. O relato **aparece na lista do
sistema real**, com o selo **Treino**, e você acompanha tudo num lugar só:

- **Para você:** na tela Problemas do sistema real estão as suas solicitações
  dos dois ambientes, cada uma com o selo de onde nasceu. Clique e ela abre.
- **Para o Admin Master:** a lista e o número da boia contam os dois ambientes.
  O relato do treino abre na mesma tela, com a conversa e os anexos, e a
  resposta é gravada no treino — que é onde quem relatou vai lê-la.
- **Complementar ou reabrir** um relato do treino se faz no treino: a tela do
  sistema real mostra o link para abri-lo lá.

**Responder vários de uma vez (v0.271.0).** Quando o mesmo assunto chega em
vários relatos — a mesma tela, o mesmo tema, ou várias pessoas relatando a
mesma coisa —, marque a **caixinha** de cada um (ela aparece só para o Admin
Master) e use a barra que surge embaixo:

- **Responder juntos** — a mesma mensagem, situação e versão vão para todos os
  escolhidos. Cada pessoa continua lendo a resposta **no relato dela**; os
  relatos não são fundidos, e reabrir um não mexe nos outros.
- **Pedir a correção do conjunto** — gera um texto único com todos os relatos
  escolhidos (cada um completo, com o contexto de quem abriu) para você levar a
  quem vai corrigir.

A seleção **atravessa abas e filtros**: o mesmo problema costuma chegar como
"erro" de um e "dúvida" de outro. E dá para misturar relatos do sistema e do
**treino** — cada resposta é gravada no banco de onde o relato nasceu.

> **O que não puder ser respondido volta dito, relato por relato** (por exemplo,
> um que já estava encerrado sem nada a mudar). Um lote que responde só "pronto"
> esconde justamente o caso que precisava de você.

**O painel de indicadores conta os dois.** Em Problemas → **Painel de
indicadores**, os números somam o sistema e o treino, com botões para ver **só
o sistema** ou **só o treino**. As regras não mudaram: o período conta pela
data em que o relato foi registrado, "aproveitado" é o que foi resolvido, e os
relatos do próprio Admin Master ficam fora dos rankings.

> **Por que a lista junta fica no sistema real.** O sistema real alcança o
> treino, mas o treino não alcança o real — e é bom que seja assim, porque o
> treino é um ambiente aberto para aprender. Por isso o lugar de ver tudo junto
> é o sistema real.

**Quem vê o quê:** você enxerga os problemas relatados **na sua unidade**.
Assim ninguém abre cinco vezes o mesmo, e quem chegar depois já lê a resposta
que foi dada ao primeiro.

#### A lista

Cinco abas, cada uma com a quantidade ao lado:

| Aba | O que mostra | Ordem |
|---|---|---|
| **Fila** | Abertos e em análise | Quem espera há mais tempo primeiro |
| **Os meus** | Os que **você** relatou | Mais recente primeiro |
| **Respondidos** | Os que já receberam resposta — **é aqui que se acham as respostas** | Resposta mais recente primeiro |
| **Encerrados** | Resolvidos e "não é defeito" | Mais recente primeiro |
| **Todos** | Tudo | Mais recente primeiro |

A tela abre em **Os meus** para quem já relatou alguma coisa, e na **Fila** para
o Admin Master.

**Busca:** pelo código (`OC-00012`, `oc-12` ou só `12`), pelo resumo, pelo
texto ou pelo nome de quem relatou. Acentos e maiúsculas não importam.
**Filtros:** tipo, parte do sistema e unidade. Os números das abas passam a
contar só o que o filtro deixou.

**Etiquetas na linha:**

| Etiqueta | Quer dizer |
|---|---|
| **Resposta nova** (dourada) | Há resposta que você ainda não leu. Some quando você abre o relato |
| **Reaberto** | Quem relatou disse que a solução não funcionou |
| **Sem resposta** / **Aguarda você** | Só o Admin Master vê: ninguém respondeu ainda, ou a última palavra é de quem relatou |

**Há quanto tempo está parado.** Todo relato em aberto mostra *"aberto há 4
dias"*. A cor muda com a idade:

| Idade | Cor |
|---|---|
| Até 2 dias | Normal |
| De 3 a 7 dias | Amarelo |
| Mais de 7 dias | Vermelho |

> A cor segue o tempo **total** desde o registro. Passar para *Em análise* não
> zera a conta — senão bastaria mudar a situação para um relato de dez dias
> parecer novo. Em análise aparece também *"em análise há 2 dias"*, embaixo.

Encerrado mostra **quanto levou** (*"resolvido em 3 dias"*), sem cor.

#### A página do relato — a conversa

Clique numa linha para abrir. Em cima ficam o relato e os dados que o sistema
coletou; embaixo, a **conversa**:

- **Respostas do suporte** à esquerda, com a borda dourada;
- **o que quem relatou acrescentou** à direita;
- **as mudanças de situação** como uma linha fina no meio (*"mudou para Em
  análise"*), com quem mudou e quando.

> **Nada da conversa se apaga nem se edita.** A resposta de ontem continua
> embaixo da de hoje. Até a versão 0.246.0 cada relato guardava uma resposta
> só, e responder de novo apagava a anterior.

**Anexos na página:** os que vieram com o relato ficam no quadro dele; os que
vieram com uma mensagem ficam dentro da mensagem. Imagem abre em tamanho real ao
clicar; vídeo toca ali mesmo; PDF abre em outra aba. Os links valem por uma
hora — se a página ficou aberta muito tempo, recarregue.

**Remover um anexo:** quem enviou, ou o suporte. No lugar dele fica *"Anexo
removido por … em …"* — o arquivo é apagado do servidor, a lápide fica para a
conversa continuar fazendo sentido. Quem só enxerga o relato (colegas da
unidade) vê os anexos, mas não anexa nem remove.

No rodapé do relato: quando foi aberto, **quando veio a primeira resposta** (e
quanto tempo depois), quando foi encerrado e em que versão saiu a correção.

**Quem relatou pode:**

- **Acrescentar informação** enquanto o relato está aberto ou em análise
  (*"aconteceu de novo agora"*), **com anexos**, que ficam presos àquela
  mensagem;
- **Reabrir** um relato encerrado pelo botão **Não resolveu** — com a
  obrigação de contar o que não funcionou. O relato volta para **Aberto** e
  para a fila, marcado como *Reaberto*.

> Reabrir exige motivo porque sem ele quem vai corrigir recebe de volta o mesmo
> problema que achava ter resolvido, sem pista do que faltou. E quem relatou
> **não consegue encerrar** — só reabrir. Depois de uma reabertura, a
> versão informada passa a aparecer como *"Correção tentada na versão"*.

**As quatro situações:**

| Situação | O que significa |
|---|---|
| **Aberto** | Registrado, ainda não olhado |
| **Em análise** | Alguém está olhando |
| **Resolvido** | Corrigido — vem com a versão em que a correção saiu |
| **Não é defeito** | O sistema está fazendo o que foi combinado; a resposta explica |

> **"Não é defeito" não é recusa.** É a resposta mais comum e uma das mais
> úteis: muita coisa que parece erro é regra do sistema. A explicação fica no
> relato, para a próxima pessoa que estranhar a mesma coisa.

**Quem responde é o Admin Master**, e ele **não consegue encerrar sem
escrever** — o sistema recusa. Encerrar em silêncio é o que faz uma equipe
parar de relatar. Cada resposta entra **como mensagem nova** na conversa; o
campo vem vazio de propósito, para escrever só o que é novo. A resposta também
aceita anexos (um print mostrando onde fica a configuração, por exemplo) — mas
só junto com texto: mudar apenas a situação não cria mensagem para prendê-los. Mudar apenas a
situação, sem texto, também fica registrado na conversa.

**Para quem relata, isso significa uma coisa prática:** quanto melhor o seu
relato, mais rápido vem a resposta. O sistema manda junto a tela, a versão, a
unidade, a sua função e o navegador — o que falta é só o que **você** viu.

#### O painel de indicadores

*Tela `/problemas/painel` — botão **Painel de indicadores**, no alto da tela de
Problemas.*

**Quem vê:**

| Quem | O que vê |
|---|---|
| **Admin Master** e **equipe da Franqueadora** | A rede inteira (ou uma unidade escolhida), com o ranking de **unidades** e de **pessoas** |
| **Gerente de unidade** e **Franqueado** | Só a(s) própria(s) unidade(s). **Sem ranking de pessoas** |
| O resto da operação | Não abre o painel (o botão não aparece) |

**Período:** *Últimos 30 dias*, *Últimos 90 dias* (o padrão), *Este mês*,
*Este ano*, ou datas escolhidas em **De** e **Até**.

**Os quadros:**

| Quadro | O que mostra |
|---|---|
| **Relatados** | Quantos relatos foram registrados, separados em problemas, dúvidas e sugestões |
| **Problemas solucionados** | Dos problemas relatados no período, quantos já estão resolvidos (e quantos não eram defeito) |
| **Sugestões implantadas** | Das sugestões do período, quantas viraram melhoria (e quantas não seguiram adiante) |
| **Respostas enviadas** | Quantas mensagens do suporte foram escritas no período |
| **Tempo até a 1ª resposta** | A **mediana**: metade dos relatos foi respondida em até esse tempo. A média aparece embaixo |
| **Tempo até concluir** | O mesmo, até o relato ser encerrado |
| **Ainda em aberto** | Dos relatados no período, quantos continuam abertos — e quantos nem resposta tiveram |
| **Reabertos** | Quantos voltaram porque a solução não funcionou |

Abaixo vêm:

- o gráfico **Relatados × concluídos** (por semana; por mês em períodos
  longos);
- a tabela **Por parte do sistema** — onde estão os problemas e quantas
  sugestões de cada parte viraram melhoria;
- **Unidades que mais contribuem** e **Pessoas mais colaborativas**;
- **Esperando há mais tempo**: o que está aberto **agora**, de qualquer data,
  com a mesma cor de idade da lista (amarelo a partir de 3 dias, vermelho
  depois de 7).

> **Como o ranking conta.** Vem primeiro quem teve mais relatos
> **aproveitados** — problema corrigido, sugestão implantada ou dúvida
> esclarecida. "Não é defeito" conta como participação, mas não como
> aproveitado: o ranking premia o relato que melhorou o sistema, não a
> quantidade. Os relatos do próprio Admin Master ficam de fora (é quem
> corrige). Unidade maior tende a relatar mais — por isso a tabela mostra
> quantas pessoas relataram em cada uma.

> **Por que mediana e não só média?** Um relato esquecido por um mês puxa a
> média para cima e esconde que o resto foi respondido no mesmo dia. A mediana
> diz o que aconteceu com a maioria. E relato ainda sem resposta **não entra**
> na conta — contá-lo como zero o faria parecer o mais rápido de todos.

> A lista *Esperando há mais tempo* **não mostra o título** do relato: ele é
> texto livre e pode citar paciente. Mostra o código, que abre o relato para
> quem tem acesso a ele.

O painel tem, no fim, o quadro **Como ler este painel** com essas regras.

#### Só para o Admin Master: preparar para correção

Na página do relato, ao lado do título *Conversa*, existe **Preparar para
correção**. Ele reúne o relato e todo o contexto que o sistema coletou num
texto pronto para pedir o conserto — sem ninguém reescrever o caso à mão, que é
onde a informação se perde. **A conversa vai junto**, na ordem, sem nomes: o
complemento de quem relatou e o motivo de uma reabertura costumam ser
justamente a parte que faltava.

Antes de gerar, há um campo para as **suas considerações**: o que você sabe e o
sistema não sabe (*"acontece só na Cambé"*, *"eu reproduzi"*, *"acho que é
permissão, não defeito"*).

E há dois caminhos:

| Botão | Serve para |
|---|---|
| **Corrigir o problema** | pedir diagnóstico e conserto |
| **Responder a quem relatou** | quando **não é defeito** — pede uma explicação em linguagem simples, para você revisar e colar no campo *Resposta* |

> ⚠️ **O texto aparece para revisão antes de ser copiado, e isso é de
> propósito.** O relato é texto livre: se alguém escreveu o nome de um paciente,
> copiar tira esse dado de dentro do sistema. Troque por *"o paciente"* — quem
> vai consertar não precisa saber de quem é a ficha.
>
> **O nome de quem relatou nunca entra no texto.** A função e a unidade dizem
> tudo o que importa para corrigir.

#### Só para o Admin Master: enviar para o backlog (0.402.0)

Ao lado de **Preparar para correção** está **Enviar para o backlog** (também na
barra do rodapé quando vários relatos estão escolhidos). Ele guarda o relato na
lista de pendências (**Administração → Backlog**, seção 13e), para ser resolvido
depois:

- **Criar item novo** — a janela já vem preenchida: o título do relato, o texto
  (tela, versão, unidade, função, o que aconteceu e o que se esperava — **sem o
  nome de quem relatou**), a categoria pelo tipo (*Algo deu errado* → Defeito;
  dúvida e sugestão → Melhoria) e a prioridade pela gravidade (*Impede de
  trabalhar* → Urgente; *Atrapalha o trabalho* → Alta; *Atrapalha pouco* →
  Média). Revise — o relato pode citar paciente — e **Enviar**;
- **Ligar a um item que já existe** — escreva o código (AP56). Serve quando
  vários relatos falam do mesmo defeito: todos ficam no mesmo item.

O relato que estava **Aberto** passa a **Em análise** (sem mensagem para quem
relatou) e mostra, acima da conversa, **No backlog: AP…**. No item, os relatos
aparecem em *Relatos ligados*; quando o item é resolvido, a tela avisa que eles
esperam a sua resposta — quem decide o texto é você.

### 15.3. Alertas

*Tela `/alertas` — o **triângulo** na barra de cima.*

O que o sistema está avisando agora, reunido num lugar só: os alertas do
Financeiro (orçamento perto do limite, caixa projetado negativo, faturamento
atrás do ponto de equilíbrio, atraso acumulado) e os do Estoque (sessão
concluída sem kit, embalagem acabando, item acima do máximo).

**Esta tela reúne, não libera.** Você só vê alerta de assunto que já podia ver
no módulo — quem não enxerga o Financeiro não enxerga alerta financeiro.

**Vermelho** é o que já dói; **amarelo**, o que ainda dá para resolver. Os
alertas financeiros são apurados **uma vez por dia, às 9h**: a tela mostra o
retrato da última apuração, e diz isso.

### 15.4. Relógio

No alto da tela de **Alertas** fica o **relógio**: a data e a hora de
Brasília por extenso, e — ao lado — o fuso do seu computador e o do servidor.

**Para que serve:** computador com data ou hora erradas faz o sistema parecer
com defeito. Horários viram "passado" sem terem passado, e ninguém desconfia do
relógio da própria máquina. Se a diferença passar de 2 minutos, o painel avisa
e diz o que fazer.

> **Foi exatamente esse tipo de desencontro que causou o defeito corrigido em
> 05/09/2026** — só que do lado do servidor. A agenda recusava remarcações
> dizendo que o horário já tinha passado, e não tinha. Este painel existe para
> que a próxima vez seja visível em vez de misteriosa.

---

## Documentos relacionados

- [`evidencias-riSZon.md`](evidencias-riSZon.md) — de onde veio cada afirmação
- [`lacunas-riSZon.md`](lacunas-riSZon.md) — o que não foi possível confirmar
- [`inventario-funcionalidades-riSZon.json`](inventario-funcionalidades-riSZon.json) — rotas, menus, mensagens e ações
- [`matriz-permissoes-riSZon.csv`](matriz-permissoes-riSZon.csv) — 16 papéis × 27 colunas
