# DOC5 — Pessoas e equipamentos (plano para aprovação)

Escrito em 18/12/2026. **Aprovado pelo dono em 18/12/2026 (H1 a H14 como
recomendado).** A DOC5a foi entregue na migração 5007; o termo de
confidencialidade nasceu como **PES-18** e a linha do vínculo como **PES-19**
(PES-16 e PES-17 já existiam). Estado em `ESTADO.md`.

Depende da DOC1 a DOC4 (5000 a 5006, no ar). Junta o
que o plano geral reserva para a DOC5 (seções 3.2 "de quem é", 7 nível
"Pessoal", 8 e 11) e o que as etapas anteriores deixaram para ela:

- documentos **por pessoa**: inscrição no CRO de cada dentista, TSB e ASB,
  especialidade, sedação, contrato com dentista, ASO, vacinação, NR-32, EPI,
  PPP, contrato de trabalho, proteção radiológica;
- documentos **por equipamento**: laudos e testes do raio X, manutenção da
  autoclave e da incubadora, integridade do avental;
- o nível de sigilo **"Pessoal"** de verdade (hoje ele funciona como
  "Restrito");
- a ligação formal da **SAN-04** (ciência da equipe sobre a Série) com cada
  trabalhador (deixada pela DOC4);
- o **termo de confidencialidade do colaborador** e o **inventário de
  equipamentos** (deixados pela análise do levantamento de 08/12).

**Proposta de entrega em duas partes (H14):**

- **DOC5a — Pessoas:** migração 5007, Documentos 0.6.0;
- **DOC5b — Equipamentos, SAN-04 e painéis:** migração 5008, Documentos 0.7.0.

As duas entram nas novidades e no manual (seção 13i).

---

## 1. O que existe hoje

Conferido no código e no banco de treino em 18/12/2026.

- **28 tipos já cadastrados e fora do checklist**, esperando esta etapa:
  - 7 de **profissional** (CRO-05, CRO-06, CRO-07, CRO-09, PES-15, RAD-09,
    RAD-10);
  - 8 de **trabalhador** (PES-03, 04, 05, 06, 09, 13, 14 e SAN-04);
  - 7 de **equipamento** (RAD-01, 02, 03, 04, 11, SAN-14, SAN-15);
  - 6 de franqueado (ficam para a DOC6).
- **Todos estão com sigilo "Equipe"**, inclusive ASO e vacinação. Está errado
  para dado de saúde do trabalhador; a DOC5 corrige (H5).
- O documento já tem um campo reservado para "de qual pessoa ou equipamento"
  (`subject_key`), nunca usado.
- **Pessoas:** a ficha do Risartano (`RIS-`) já existe, com tipo de vínculo
  (CLT, PJ, autônomo, outro), especialidades e ligação com o login. No treino,
  que é cópia da produção: 32 fichas ativas, **14 sem o vínculo preenchido**,
  1 sem login.
  - A ficha **não tem** número de CRO nem "é dentista / TSB / ASB". Hoje isso
    só se deduz da função no sistema.
  - No treino a ficha é cópia da produção e não se altera. Por isso a DOC5
    **lê** a ficha e não grava nela.
- **Equipamentos:** existe o cadastro de **bens** do Financeiro (`AT-`), feito
  para depreciação: exige custo e vida útil, e dentista, TSB e ASB não o
  enxergam. Avental de chumbo e incubadora normalmente nem são bens.
- A nota, os avisos, a conferência por segunda pessoa, o protocolo de
  renovação, o dossiê e os painéis já existem e serão reaproveitados.

---

## 2. Documentos por pessoa (DOC5a)

### 2.1 Quem é a pessoa (H1)

A pessoa é a **ficha do Risartano**, não o login. Assim entra também quem
trabalha na unidade e não usa o sistema.

A DOC5 acrescenta, **no módulo Documentos** (sem mexer na ficha), a
**categoria profissional** de cada pessoa:

- dentista, TSB, ASB ou "não é da odontologia";
- o sistema **sugere** pela função (Dentista, Dentista Planner e Coordenador
  Clínico → dentista; TSB → TSB; ASB → ASB);
- o Gerente corrige quando precisar (exemplo: Gerente que também é dentista).

### 2.2 Para quem cada tipo vale (H2)

Cada tipo de pessoa ganha a regra "vale para quem". O sistema cruza com a
ficha e monta a lista de cada um, como já faz com as características da
unidade.

| Tipo | Vale para | Proposta |
|---|---|---|
| CRO-05 Inscrição e regularidade do dentista | Categoria dentista | Sempre |
| CRO-06 Inscrição de TSB e ASB | Categoria TSB ou ASB | Sempre |
| CRO-07 Registro de especialidade | Dentista | **Só quando informado** (2.3) |
| CRO-09 Habilitação em sedação | Dentista, em unidade com sedação | Só quando informado |
| PES-15 Contrato com dentista | Dentista com vínculo PJ, autônomo ou outro | Sempre |
| RAD-09 Treinamento em proteção radiológica | Dentista, TSB e ASB, em unidade com raio X | Sempre |
| RAD-10 Dosímetro individual | Mesmo grupo | Só quando informado |
| PES-03 ASO, PES-04 Vacinação, PES-05 NR-32, PES-06 Instruções com recibo, PES-09 EPI, PES-13 PPP, PES-14 Contrato de trabalho | Vínculo CLT | Sempre |
| **PES-16 Termo de confidencialidade** (novo) | Toda a equipe | Sempre |

- A tabela é o **cadastro inicial, como proposta**. O dono ajusta tipo a tipo
  pela tela, sem nova programação (mesma regra do catálogo da DOC1).
- Os tipos de CLT hoje dependem da característica da unidade "tem empregados
  CLT". Com a DOC5 passam a depender do **vínculo de cada pessoa**, que é mais
  exato.

### 2.3 "Só quando informado"

Alguns documentos não são de todo mundo: nem todo dentista tem especialidade
registrada ou faz sedação. Para esses, o item **só existe quando alguém o
acrescenta** à pessoa ("este dentista tem especialidade registrada"). Sem
isso, não conta nem a favor nem contra.

### 2.4 Ficha sem vínculo preenchido (H3)

14 das 32 fichas não dizem se a pessoa é CLT, PJ ou autônoma. A regra do
módulo (decisão D3 da DOC1) é: **sem resposta, o documento continua
exigido**. Aplicar isso aqui pediria ASO de dentista autônomo.

**Recomendação:** ficha sem vínculo **não gera** os documentos de CLT, mas
gera um item próprio, **"Vínculo não informado na ficha"**, que aparece como
pendência no painel da unidade até alguém preencher a ficha em Risartanos.
Ninguém escapa por omissão, e ninguém é cobrado do que não deve.

### 2.5 Pessoa que trabalha em mais de uma unidade (H4)

O CRO do dentista é um só. **Recomendação:** o documento é **da pessoa**,
enviado uma vez, e vale em **todas as unidades** onde ela tem função ativa.
Qualquer uma dessas unidades pode enviar ou renovar.

### 2.6 Sigilo "Pessoal" (H5)

Passa a existir de verdade, no banco:

| Quem | Vê |
|---|---|
| A própria pessoa | Os documentos dela, sempre |
| Gerente da unidade onde a pessoa trabalha | Sim, com a permissão nova |
| Responsável por documentos na franqueadora e Admin Master | Sim |
| Franqueado | **Não vê o arquivo**; vê só os números ("7 de 8 em dia") |
| Resto da equipe | Não vê nada |

- **Cada abertura de arquivo pessoal fica registrada** na Auditoria (quem,
  quando, qual documento; sem o conteúdo).
- Arquivo em pasta privada, link temporário, como o resto do módulo.
- Nome de pessoa não vai em aviso de terceiros nem em endereço de tela.

**Proposta de sigilo por tipo:**

- **Pessoal:** ASO, vacinação, PPP, contrato de trabalho, contrato com
  dentista, dosímetro, termo de confidencialidade.
- **Gestão da unidade:** inscrição no CRO, especialidade, sedação, treinamento
  em proteção radiológica, NR-32, instruções com recibo, EPI.

### 2.7 A própria pessoa envia (H6)

Nova tela **"Meus documentos"**: cada um vê o que é pedido dele, a situação e
a validade, e pode **enviar o próprio documento** (foto do CRO, carteira de
vacinação).

- Documento enviado pela própria pessoa fica **"aguardando conferência"** e
  só vale depois que o Gerente (ou a franqueadora) conferir. Usa a
  conferência que já existe desde a DOC2.
- O Gerente também pode enviar no lugar da pessoa.

### 2.8 Campos próprios

O número do CRO e o estado ficam **no documento** (campos próprios do tipo
CRO-05 e CRO-06), não na ficha. O dossiê de fiscalização passa a listar a
equipe com o número de inscrição de cada um.

### 2.9 Avisos

- Mesma régua do módulo (90, 60 e 30 dias, por tipo), **um aviso por fato**.
- Recebem: **a própria pessoa** e quem cuida dos documentos da unidade.
- O aviso de terceiros diz "1 documento pessoal da equipe vence em 30 dias",
  sem nome nem tipo de documento de saúde.

### 2.10 Entrada e saída de gente

- **Entrou** (ficha nova ou função nova na unidade): os itens aparecem
  sozinhos.
- **Saiu** (ficha inativa, ou sem função na unidade): os itens saem do
  checklist daquela unidade. **Os arquivos ficam guardados**, fora da vista do
  dia a dia; nada é apagado. O prazo de guarda de cada tipo é assunto para o
  contador e o jurídico, e pode virar regra depois.

### 2.11 CRO vencido bloqueia a agenda? (H7)

**Recomendação: não.** O sistema avisa, mostra em vermelho na unidade e na
rede e derruba a nota. Bloquear o agendamento por uma pendência de papel
pararia o atendimento por causa de cadastro, erro que o projeto já decidiu
não repetir (estoque, adquirente). Se o dono quiser a trava depois, ela entra
como configuração, com a régua já funcionando.

---

## 3. Como entra no checklist e na nota (H8, H9)

### 3.1 Uma linha por tipo, não por pessoa (H8)

Se cada pessoa × documento fosse um item da nota, a unidade com 30 pessoas
teria a nota dominada por gente, e a licença sanitária pesaria quase nada.

**Recomendação:** no checklist, **uma linha por tipo**, com a contagem:

> CRO-05 Inscrição de cada dentista — **7 de 8 em dia** · 1 vencido

A situação da linha é a **pior** entre as pessoas (uma vencida → linha
vencida; uma faltando → pendente). O peso é o do tipo, **uma vez**. É a mesma
regra que a DOC4 usou para os POPs. O detalhe por pessoa fica na tela nova
"Equipe" (para quem pode ver).

### 3.2 Entrada sem derrubar a nota de todos de uma vez (H9)

No dia em que a DOC5 for ao ar, **toda unidade ganha dezenas de pendências**
(ninguém enviou CRO ainda). A nota da rede despencaria por causa do sistema,
não das unidades.

**Recomendação:** as linhas de pessoa e de equipamento nascem **"em
implantação"**: aparecem no checklist e nos painéis, com a contagem, mas **só
passam a contar na nota a partir de uma data** que o dono define em
Documentos › Configuração (uma data para a rede). Sem data, não contam.

---

## 4. SAN-04: ciência da equipe sobre a Série (H10)

A DOC4 deixou a SAN-04 como um percentual solto. Com a pessoa no módulo:

- Na tela de cada pessoa aparece **"Ciência da Série: 5 de 6 lidos"**, com a
  data de cada leitura confirmada.
- Botão **"Comprovante de ciência"**: PDF por pessoa (ou da equipe toda) com
  os documentos da Série, a revisão lida e a data. É o papel que o fiscal
  pede, sem ninguém colher assinatura em folha.
- No checklist, a SAN-04 vira **cumprida pela leitura**, como a SAN-03 virou
  cumprida pelos POPs.

**Ponto de decisão:** a DOC4 (G9) fixou que **leitura pendente não entra na
nota**. A SAN-04 é exigência sanitária, então há duas saídas:

- **(a) recomendada:** a SAN-04 conta na nota, e fica **pendente só quando há
  leitura atrasada** (mais de 15 dias, a régua que já existe) de documento da
  Série. Quem está dentro do prazo não derruba nada. É uma exceção à G9, só
  para a Série.
- **(b)** a SAN-04 aparece no checklist só como informação, sem contar.

---

## 5. Documentos por equipamento (DOC5b)

### 5.1 O cadastro de equipamentos (H11)

**Recomendação:** um cadastro **próprio e simples** no módulo, "Equipamentos
da unidade", com código `EQ-`:

- o que é (lista fechada): autoclave, incubadora de indicador biológico,
  raio X intraoral, raio X extraoral ou tomógrafo, avental e protetor de
  tireoide, compressor, outro;
- marca, modelo, número de série, registro na Anvisa, sala;
- em uso ou baixado (com data e motivo; nunca apagado);
- **ligação opcional** com o bem do Financeiro (`AT-`), para quem quiser
  amarrar os dois.

Não usar direto o cadastro de bens porque ele é financeiro: exige custo,
quem cuida dos laudos não o enxerga, e vários itens não são bens. O
inventário pedido no levantamento de 08/12 **é este cadastro** (com planilha
para baixar).

Quem cadastra: Gerente e quem tem o envio clínico (Coordenador), por
permissão nova.

### 5.2 Para qual equipamento cada tipo vale

| Tipo | Vale para |
|---|---|
| RAD-01 Levantamento radiométrico, RAD-02 Testes de qualidade, RAD-11 Cadastro na vigilância | Raio X intraoral |
| RAD-03 Testes de qualidade (extraoral e tomógrafo) | Raio X extraoral ou tomógrafo |
| RAD-04 Integridade do avental e do protetor | Avental e protetor |
| SAN-14 Manutenção e calibração | Autoclave (e outros que o dono marcar) |
| SAN-15 Manutenção da incubadora | Incubadora |
| **EQP-01 Manual e nota fiscal** (novo, boa prática) | Todo equipamento |
| **EQP-02 Manutenção do compressor** (novo, boa prática) | Compressor |

Também como proposta, ajustável pela tela.

### 5.3 Unidade que não cadastra o equipamento (H12)

Não cadastrar não pode ser o jeito de sumir com a exigência:

- unidade que **diz ter raio X** e não tem nenhum raio X cadastrado: a linha
  fica **pendente**, com o texto "cadastre o equipamento";
- **autoclave:** toda unidade precisa ter ao menos uma cadastrada; sem ela,
  SAN-14 fica pendente;
- os demais (incubadora, compressor, avental) só geram exigência quando
  cadastrados, exceto o avental em unidade com raio X.

No checklist, também **uma linha por tipo**, com a contagem ("2 de 2
autoclaves em dia"), e a mesma regra de implantação da seção 3.2.

### 5.4 Equipamento baixado

Sai do checklist; os laudos ficam guardados no histórico do equipamento.

---

## 6. Telas

**DOC5a**

- **Documentos › Equipe** (unidade): lista de pessoas com a situação de cada
  uma; abre a pessoa e mostra os documentos dela, envio, conferência,
  histórico. Só para quem tem a permissão de ver documentos pessoais; os
  demais gestores veem só as contagens.
- **Documentos › Meus documentos**: a própria pessoa.
- **Checklist da unidade:** as linhas por tipo com contagem e o link "ver a
  equipe".
- **Catálogo (tipo):** a regra "vale para quem".
- **Configuração:** a data de entrada na nota (H9).

**DOC5b**

- **Documentos › Equipamentos** (unidade): cadastro, documentos de cada um,
  planilha do inventário.
- **Painel da unidade e da rede:** cartões "Equipe" e "Equipamentos"
  (em dia, a vencer, vencidos, pendentes; por unidade na rede, sem nomes).
- **Dossiê de fiscalização:** relação da equipe com o CRO de cada um e os
  laudos por equipamento. **Documento de nível Pessoal só entra no dossiê
  quando quem gera marca que quer incluí-lo** (e pode vê-lo); a geração fica
  registrada (H13).
- **Comprovante de ciência** (SAN-04).

---

## 7. Quem faz o quê (permissões novas)

Seguem a decisão D2: **nascem sem papel**; só o Admin Master usa até o dono
liberar em Administração › Permissões. Todas com teto.

| Permissão | Para quê | Teto proposto |
|---|---|---|
| Ver documentos pessoais da equipe | Abrir a tela Equipe com nomes e arquivos | Gerente, responsável por documentos na franqueadora |
| Enviar e conferir documentos da equipe | Enviar no lugar da pessoa, conferir o que ela enviou | Gerente, Coordenador (só os de CRO e radiologia) |
| Cadastrar equipamentos | Cadastro `EQ-` e documentos dele | Gerente, Coordenador |

"Meus documentos" não é permissão: cada pessoa sempre vê os próprios. A tela
aparece para a equipe quando o dono abrir o módulo (D2).

---

## 8. Banco (resumo técnico)

- **5007 (DOC5a):** `doc_documents` ganha `staff_member_id` (o `subject_key`
  reservado deixa de ser usado); `doc_types` ganha a regra de público
  (categorias profissionais, vínculos, "só quando informado");
  `doc_person_profiles` (categoria profissional por ficha);
  `doc_person_items` (itens "só quando informado"); sigilo "pessoal" de
  verdade em `doc_can_see_secrecy` e na leitura de arquivo; registro de
  abertura; `_doc_owner_fits` e `_doc_checklist_raw` recriadas (partindo da
  5006); `_doc_score_of` respeitando a data de implantação; avisos; tipo
  PES-16; correção do sigilo dos tipos; permissões.
- **5008 (DOC5b):** `doc_equipment` (+ sequência `EQ-`), `equipment_id` em
  `doc_documents`, regra por tipo de equipamento, SAN-04 pela leitura,
  fotografia diária com os números de equipe e equipamentos, tipos EQP-01 e
  EQP-02.
- Toda gravação por função `doc_*`; nenhuma regra de escrita nas tabelas;
  tabelas novas na auditoria; ensaio no treino antes de ir ao dono.
- **Nada é apagado** por estas migrações.

---

## 9. Fora da DOC5

- Contratos de franquia, COF, parceiros e prestadores: **DOC6**.
- Registros de rotina (teste biológico diário, temperatura, troca de filtro):
  **DOC8**. A DOC5 guarda o laudo de manutenção, não o registro do dia.
- Trava de agenda por CRO vencido (H7), se o dono quiser, depois.
- Prazo de guarda e descarte de documento de quem saiu (2.10).
- Folha de pagamento, ponto e RH em geral: não é este módulo.
- AP208 (RDC 1.002 com o RT): segue com o dono.

---

## 10. Decisões para o dono

| # | Decisão | Recomendação |
|---|---|---|
| H1 | Quem é a "pessoa" | A ficha do Risartano; a categoria (dentista, TSB, ASB) fica no módulo, sugerida pela função |
| H2 | Para quem cada tipo vale | A tabela da seção 2.2, como proposta ajustável pela tela |
| H3 | Ficha sem vínculo preenchido | Não cobra documento de CLT; gera a pendência "vínculo não informado" |
| H4 | Pessoa em mais de uma unidade | Documento único da pessoa, vale em todas |
| H5 | Sigilo Pessoal | Própria pessoa, Gerente e franqueadora; Franqueado vê só números; cada abertura registrada; lista de tipos da seção 2.6 |
| H6 | A pessoa envia o próprio documento | Sim, e só vale depois de conferido |
| H7 | CRO vencido bloqueia a agenda | Não; avisa e derruba a nota |
| H8 | Como entra no checklist | Uma linha por tipo, com contagem; situação = a pior; peso uma vez |
| H9 | Entrada na nota | "Em implantação" até a data que o dono definir |
| H10 | SAN-04 | Conta na nota; pendente só com leitura atrasada da Série (exceção à G9); comprovante em PDF |
| H11 | Cadastro de equipamentos | Próprio do módulo (`EQ-`), com ligação opcional ao bem do Financeiro |
| H12 | Unidade que não cadastra equipamento | Raio X declarado e autoclave ficam pendentes sem cadastro |
| H13 | Documento pessoal no dossiê | Só quando quem gera marca, e fica registrado |
| H14 | Entrega | Duas partes: DOC5a pessoas (5007), DOC5b equipamentos, SAN-04 e painéis (5008) |

**Pontos que valem uma conferência fora do sistema** (não travam a DOC5,
porque tudo é ajustável pela tela):

- com o **contador**: quais documentos de CLT a rede quer controlar aqui e o
  prazo de guarda de cada um;
- com o **responsável técnico**: quem precisa de treinamento em proteção
  radiológica e de dosímetro em cada tipo de unidade (liga com o AP208);
- com o **jurídico**: o texto do termo de confidencialidade (PES-16) e a
  guarda de dado de saúde do trabalhador.
