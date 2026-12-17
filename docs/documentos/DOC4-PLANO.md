# DOC4 — POPs e orientações (plano para aprovação)

Escrito em 16/12/2026. Depende da DOC1 a DOC3 (5000 a 5003, no ar e testadas
na tela). Junta o que o plano geral reserva para a DOC4 (seções 3.1 família B,
3.5, 5.1 item 5, 5.2 item 3, 5.3, 6.2 e 11):

- escrever o documento no sistema (ou anexar o pronto);
- revisão e aprovação;
- publicação para um público;
- confirmação de leitura;
- revisão periódica;
- a leitura nos painéis.

Vale para POPs, planos e protocolos da Série de Boas Práticas, manifesto
cultural, regimento interno, cartilhas, orientações ao paciente e manuais de
operação. Tudo isso é a **família B (normativos)**: a rede escreve, aprova,
publica e cobra a leitura.

**Proposta de entrega em duas partes (G12):**

- **DOC4a:** escrever, aprovar, publicar, ler e revisar (migração 5004,
  Documentos 0.4.0);
- **DOC4b:** a unidade adota, ligação com o checklist da Série, pergunta de
  verificação e leitura nos painéis (migração 5005, Documentos 0.5.0).
  *Entregue na migração **5006** (a 5005 foi usada na correção do AP229);
  estado em `ESTADO.md`.*

As duas entram nas novidades e no manual 13h.

---

## 1. O que existe hoje

- O tipo de documento já tem a família `normativo` e o campo "revisão
  obrigatória a cada N meses". **Nenhum tipo cadastrado é normativo**: os 112
  são comprovantes ou contratos.
- As categorias **POPs** e **Orientações e cultura** existem, vazias.
- A Série de Boas Práticas (SAN-03) e a ciência da equipe (SAN-04) estão no
  checklist como **comprovante**: a unidade anexa um arquivo. Ninguém escreve
  o POP no sistema nem sabe quem leu.
- Já existe no sistema, e será reaproveitado:
  - o leitor do manual, que mostra texto com títulos, listas, tabelas e
    destaques;
  - o visualizador de PDF;
  - o gerador de PDF;
  - o sino com "um aviso por fato";
  - a rotina diária do módulo.

---

## 2. Como um normativo vive

### 2.1 As situações

| Situação | O que significa | Quem vê |
|---|---|---|
| **Rascunho** | Em escrita | Quem escreve e quem aprova |
| **Em revisão** | Com o revisor, se houver (G2) | Idem |
| **Aguardando aprovação** | Pronto, falta o "aprovo" | Idem |
| **Publicado** | Em vigor para o público escolhido | O público |
| **Revisão vencida** | Publicado, mas passou da data de revisar | O público, com selo |
| **Obsoleto** | Retirado; fica no histórico | Quem escreve e quem aprova |

**Devolvido** (pelo revisor ou pelo aprovador) volta a rascunho, com o motivo
escrito.

### 2.2 Código e revisão

- O documento ganha o código que nunca some (`DOC-000123`) e um **código
  próprio de normativo**: `POP-ESTER-003`. O primeiro pedaço vem do tipo, o
  segundo é uma sigla escolhida por quem cria e o número é sequencial.
- **Cada publicação é uma revisão numerada**: `POP-ESTER-003 rev. 02`. A
  revisão anterior fica no histórico, com texto, quem aprovou e quando.
- **Correção sem mudança de sentido** (digitação, formatação) também gera
  revisão nova; quem publica marca que ela **não exige nova leitura** (G5).

### 2.3 O texto

- **Escrito no sistema** no mesmo formato do manual: títulos, parágrafos,
  listas, tabelas, negrito, avisos (G3). A busca do módulo passa a achar
  palavras dentro do texto.
- **Ou anexado** (PDF ou Word) quando o documento já existe pronto (decisão 12
  do plano geral). O PDF abre no visualizador; a leitura confirmada vale do
  mesmo jeito.
- **Esqueleto do POP:** ao criar um POP, o texto nasce com as seções de
  costume, para ninguém começar da folha em branco:
  1. Objetivo;
  2. Onde se aplica;
  3. Responsáveis;
  4. Materiais;
  5. Passo a passo;
  6. Registros;
  7. Referências.
- **Cada revisão guarda:**
  - quem elaborou;
  - quem revisou;
  - quem aprovou;
  - quando;
  - o resumo do que mudou.

  O PDF impresso sai com esse quadro no rodapé, como o fiscal espera ver
  num POP.

### 2.4 Aprovação (G2)

- **Quem escreveu não aprova.** É a regra de toda conferência do sistema
  (repasse, contas a pagar, dispensa).
- O revisor é **opcional**: quem escreve escolhe se passa por um revisor antes
  do aprovador.
- Quem pode escrever e quem pode aprovar são permissões da matriz (seção 6).
  A sugestão de quem recebe essas permissões:
  - a função **Qualidade e Conformidade (Franqueadora)** escreve;
  - o **Admin Master** aprova;
  - o responsável técnico pode receber qualquer das duas.

---

## 3. Publicar para um público

### 3.1 O público é uma regra, não uma lista

Quem publica escolhe:

- **Funções**: todas, ou algumas (Coordenador, ASB, TSB, Recepção…).
- **Unidades**: a rede toda, um estado, um município ou unidades escolhidas
  (a mesma cascata das regras de aplicação).

O sistema guarda a **regra**, não a lista de nomes. Quem entrar na equipe
depois de publicado **recebe o documento para ler** no dia em que ganhar a
função, sem ninguém lembrar de mandar. Com 1.000 unidades, é a única forma de
"publicar para todos os ASB" continuar verdade amanhã.

### 3.2 Público paciente (G11)

Orientações e cartilhas para o **paciente** são publicadas para "pacientes":

- não há confirmação de leitura;
- a equipe imprime ou baixa o PDF para entregar.

O envio automático ao paciente fica para a DOC7 (centralização dos modelos de
orientação que já existem).

### 3.3 O que muda para quem lê

- **"Para ler"**: uma lista com o que foi publicado para a pessoa e ela ainda
  não confirmou, com o prazo. Fica na tela inicial do módulo e tem um cartão
  no Início.
- **Biblioteca**: tudo o que está publicado para a pessoa, por categoria, com
  busca. Inclui o que ela já leu.
- **Quem está em modo portal** (sistema fechado pela certificação) também vê e
  lê: ler os POPs faz parte da chegada de quem é novo.

---

## 4. Confirmação de leitura

### 4.1 O clique (decisão 10 do plano geral)

- **"Li e entendi"**, com data e hora, **por revisão**. A confirmação da
  rev. 01 não vale para a rev. 02 quando a rev. 02 exige nova leitura (G5).
- O botão só aparece **depois de a pessoa abrir o documento**: no texto, ao
  rolar até o fim; no PDF, ao abrir o arquivo. Isso não prova que leu, mas
  impede confirmar pela lista sem abrir.
- A confirmação não se desfaz e não se apaga.

### 4.2 A pergunta de verificação (G7, DOC4b)

- Só para normativo marcado como **crítico** (peso 5 do tipo).
- Quem escreve cadastra **uma pergunta de múltipla escolha** com a resposta
  certa.
- Errou: o sistema mostra o trecho de novo e a pessoa tenta outra vez. Não há
  limite de tentativas; o número de tentativas fica registrado.
- A leitura só conta depois do acerto.

### 4.3 Prazo e avisos (G6)

| Quando | Aviso para |
|---|---|
| Publicado para a pessoa | A pessoa |
| 10 dias sem confirmar | A pessoa (lembrete) |
| Prazo vencido (15 dias) | A pessoa + o Gerente da unidade |

- **Um aviso por pessoa, revisão e marco**, como na DOC2.
- **A franqueadora não recebe aviso por pessoa.** Com 1.000 unidades seriam
  milhares. Ela acompanha no painel.
- **Quem saiu da unidade ou perdeu a função** deixa de ser cobrado. A leitura
  que já fez continua no histórico.

---

## 5. Revisão periódica (G8)

- O prazo vem do tipo:
  - **POP:** 12 meses;
  - **Série de Boas Práticas:** 24 meses, que é o máximo da RDC 1.002,
    art. 111.
- **Avisos** a quem elaborou e a quem aprova, aos **60 e aos 30 dias**, e no
  vencimento.
- **"Revisado, sem mudanças":** quem aprova registra a revisão com data, sem
  revisão nova e **sem nova leitura**. É o caso mais comum, e cobrar a equipe
  de novo por um texto igual faria a confirmação perder valor.
- **Revisão vencida não tira o documento do ar.** O POP de esterilização não
  pode sumir da clínica porque a revisão atrasou. Ele aparece com o selo
  "revisão vencida", e o atraso entra na nota.

---

## 6. A unidade adota (G4, DOC4b)

A RDC 1.002 pede que a Série seja **aprovada e assinada pelo responsável
legal do serviço** (art. 111). O POP da rede é o modelo; cada unidade precisa
dizer que adota.

- **Adoção:** o responsável da unidade (Gerente ou Franqueado) clica "Adoto
  este documento na unidade", com data. Uma adoção por unidade e por revisão.
- **Complemento da unidade:** ela pode acrescentar uma seção "Na unidade"
  (ramal do plantão, nome da coletora, onde fica o kit de emergência). O texto
  da rede **não é editado pela unidade**: senão a rede deixaria de saber o que
  cada clínica pratica, e a revisão central não chegaria nela.
- **Revisão nova que exige leitura** pede adoção nova. Correção, não.

---

## 7. Ligação com o checklist e a nota (G9, DOC4b)

- **SAN-03 (Série de Boas Práticas)** deixa de ser comprovante e passa a ser
  **cumprido pelos normativos**:
  - **em dia** quando os normativos marcados "Série" estão publicados para a
    unidade, adotados por ela e com a revisão em dia;
  - **pendente** enquanto faltar algum. O checklist mostra quais.

  A unidade que já anexou a Série em papel continua valendo até a data de
  revisão do que anexou.
- **SAN-04 (ciência da equipe sobre a Série)** vira o **percentual de leitura**
  dos normativos da Série. A ligação formal com a ficha de cada trabalhador
  fica para a DOC5 (documentos por pessoa).
- **Revisão vencida** de um normativo publicado para a unidade conta como item
  **vencido** na nota, com o peso do tipo. **Leitura pendente não entra na
  nota**: é assunto de gente, e já aparece no painel.

---

## 8. Painéis (DOC4b)

**Na unidade:**

- leitura da equipe por função ("ASB: 3 de 4 leram");
- quem está com leitura vencida;
- as adoções que faltam.

**Na rede:**

- leitura por unidade e por documento;
- os normativos com pior leitura;
- os que estão com a revisão vencida.

**No próprio normativo:**

- quantos receberam, quantos leram, quantos estão atrasados;
- em quais unidades ele foi adotado.

As contas ficam no banco, como a nota. As fotografias diárias da DOC3 ganham
as colunas de leitura.

---

## 9. Pacote inicial (G10)

- A migração cria, **em rascunho**, os normativos da lista do Anexo A2 do
  plano geral:
  - os 17 itens da Série de Boas Práticas;
  - o manifesto cultural;
  - o regimento interno.

  Cada um nasce com o tipo, a categoria, a revisão de 24 ou 12 meses e o
  esqueleto da seção 2.3.
- **O conteúdo técnico não é escrito por mim.** POP de esterilização ou de
  acidente com perfurocortante é responsabilidade técnica. Escrevê-lo a partir
  da norma daria um texto com cara de pronto que ninguém da área conferiu. O
  responsável técnico preenche; o sistema organiza.

---

## 10. Quem faz o quê (permissões novas)

| Ação | Sugestão de quem tem |
|---|---|
| Escrever e editar rascunho | Qualidade e Conformidade (Franqueadora) |
| Revisar | Quem for escolhido como revisor e tiver a permissão |
| Aprovar e publicar | Admin Master (ninguém aprova o que escreveu) |
| Retirar (obsoleto) | Quem aprova |
| Adotar na unidade | Gerente e Franqueado da unidade |
| Acompanhar leitura da unidade | Gerente e Franqueado |
| Acompanhar leitura da rede | Quem tem o painel da rede |
| Ler e confirmar | Todos (só o que foi publicado para a pessoa) |

**D2 continua valendo para o resto do módulo**: só o Admin Master vê o
checklist, os painéis e a conferência até o dono liberar. A exceção é a
leitura (G1), que precisa chegar à equipe para existir.

---

## 11. Banco (resumo técnico)

- **DOC4a (5004):**
  - tabelas `doc_norms` (o normativo), `doc_norm_revisions` (cada revisão,
    com texto ou arquivo, elaborou, revisou, aprovou),
    `doc_norm_audiences` (a regra do público) e `doc_norm_reads` (a
    confirmação, que só cresce);
  - portas para criar, enviar para revisão, devolver, aprovar, publicar,
    revisar sem mudança, retirar e confirmar leitura;
  - a lista "Para ler" calculada pela regra do público e pela função de hoje;
  - a rotina diária ganha os avisos de leitura e de revisão;
  - auditoria nas tabelas novas;
  - toda função nova fechada para quem não está logado.
- **DOC4b (5005):**
  - adoção e complemento da unidade;
  - pergunta de verificação;
  - SAN-03 e SAN-04 ligados aos normativos;
  - as contas de leitura nos painéis e na fotografia.
- **Ensaio no treino em transação desfeita antes de mandar**, como nas
  anteriores:
  - quem escreveu não aprova;
  - o público pela regra, inclusive quem chega depois;
  - a revisão que não exige leitura;
  - a confirmação que não se apaga;
  - sem login, nada.

---

## 12. Fora da DOC4

- **Assinatura digital da ciência** (ZapSign) por pessoa: o clique com data é
  a decisão 10. Assinatura por documento entra se o jurídico pedir.
- **Envio automático de orientação ao paciente** (DOC7).
- **Ligação com a ficha de cada trabalhador** (DOC5).
- **Registros de rotina** (teste biológico, temperatura): DOC8.
- **Tradução de Word para texto do sistema:** Word anexado fica como arquivo;
  passar a limpo é trabalho de quem escreve.

---

## 13. Decisões para o dono

| # | Pergunta | Recomendação |
|---|---|---|
| G1 | A leitura chega à equipe mesmo com o módulo escondido (D2)? | Sim: só a lista "Para ler" e a biblioteca do que foi publicado para a pessoa. Nada aparece até o dono publicar o primeiro |
| G2 | Como é a aprovação? | Quem escreveu não aprova; revisor opcional; aprovador obrigatório |
| G3 | Em que formato se escreve o texto? | O do manual (títulos, listas, tabelas, negrito, avisos), ou arquivo anexado |
| G4 | A unidade pode mudar o POP da rede? | Não muda o texto; adota com o clique do responsável e pode acrescentar a seção "Na unidade" |
| G5 | Toda revisão nova exige nova leitura? | Quem publica escolhe; o padrão é exigir. Correção de digitação não exige |
| G6 | Prazo de leitura e avisos | 15 dias; lembrete aos 10; vencido, avisa a pessoa e o Gerente |
| G7 | Pergunta de verificação | Só nos normativos críticos; uma pergunta; tentativas sem limite e registradas |
| G8 | Revisão periódica | POP 12 meses, Série 24; "revisado sem mudanças" sem nova leitura; vencida não sai do ar, mostra o selo e entra na nota |
| G9 | Ligação com o checklist | SAN-03 cumprido pelos normativos da Série adotados; SAN-04 pela leitura; revisão vencida conta na nota; leitura pendente não |
| G10 | Pacote inicial | Os 17 da Série, manifesto e regimento em rascunho, com o esqueleto; o conteúdo técnico é do responsável técnico |
| G11 | Orientação ao paciente | Publicada para "pacientes", sem confirmação; a equipe imprime e entrega |
| G12 | Uma entrega ou duas? | Duas: DOC4a (escrever, aprovar, publicar, ler, revisar) e DOC4b (adotar, Série, pergunta, painéis) |
