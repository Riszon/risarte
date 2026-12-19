# DOC5b — Equipamentos, SAN-04 e painéis (plano para aprovação)

Escrito em 18/12/2026. **Aprovado pelo dono em 18/12/2026 (I1 a I9 como
recomendado).** Entregue na migração 5008 (estado em `ESTADO.md`). Detalha a segunda parte da DOC5, cujo escopo o dono
já aprovou no `DOC5-PLANO.md` (H10 a H13, em 18/12/2026). Aqui ficam o
desenho fino e as decisões que sobraram (**I1 a I9**). Depende da DOC5a
(5007, no ar).

Entrega: **migração 5008**, Documentos **0.7.0**, manual seção 13j (e 13i
para a SAN-04), novidades no `changelog.ts`.

---

## 1. O que existe hoje

Conferido no código e no banco de treino em 18/12/2026.

- **7 tipos de equipamento cadastrados e fora do checklist**, esperando esta
  etapa:

  | Tipo | Peso | Hoje depende de | Prazo |
  |---|---|---|---|
  | RAD-01 Levantamento radiométrico | 5 (impede funcionar) | "Tem raio X?" | 4 anos |
  | RAD-02 Testes de qualidade do raio X intraoral | 3 | "Tem raio X?" | 2 anos |
  | RAD-03 Testes de qualidade do extraoral e tomógrafo | 3 | "Tem raio X extraoral?" | 1 ano |
  | RAD-04 Integridade do avental e do protetor | 3 | "Tem raio X?" | 2 anos |
  | RAD-11 Cadastro do equipamento na vigilância | 3 | "Tem raio X?" | sem vencimento |
  | SAN-14 Manutenção e calibração da autoclave | 3 | nada | **sem prazo** |
  | SAN-15 Manutenção da incubadora | 1 | nada | 1 ano |

- **SAN-04 (ciência da equipe sobre a Série)** está fora do checklist desde a
  DOC5a. No painel da unidade ela aparece só como um percentual ("Ciência da
  equipe sobre a Série: 80%"), sem efeito na nota.
- A leitura dos normativos já tem a régua de **15 dias** para "atrasada"
  (DOC4) e já sabe quem é o público de cada normativo da Série.
- **Dossiê:** hoje os documentos de pessoa entram como uma linha de contagem
  ("7 de 8 em dia"), sem a relação das pessoas e sem os arquivos. Documento de
  nível Pessoal nunca entra.
- **Bens do Financeiro** (`AT-`): existem (8 no treino, categoria "Equipamento
  odontológico" entre elas), mas exigem custo e vida útil e não são vistos por
  quem cuida dos laudos. Por isso o cadastro próprio (H11).
- **Pendência da AP237:** o aviso de versão devolvida ainda cita uma unidade
  só quando o documento é de pessoa. Entra nesta migração.

---

## 2. O cadastro de equipamentos (H11)

**Documentos › Equipamentos**, por unidade. Cada equipamento tem código
**`EQ-`** (ex.: `EQ-000012`), que acompanha o registro em todo lugar.

| Campo | Observação |
|---|---|
| O que é | Lista fechada (I1) |
| Nome curto | "Autoclave da sala 2" |
| Marca, modelo, número de série | Opcionais |
| Registro na Anvisa | Opcional |
| Sala | Texto livre |
| Bem do Financeiro (`AT-`) | Ligação opcional, só para quem enxerga o Financeiro |
| Situação | Em uso ou baixado (data e motivo); nunca apagado |

- **Mudar de unidade** (I6): o equipamento é transferido, os laudos vão junto
  e a mudança fica no histórico.
- **Inventário:** botão "Baixar planilha" com todos os equipamentos da
  unidade (ou da rede, para a Franqueadora). É o inventário pedido no
  levantamento de 08/12.
- **Quem cadastra:** permissão nova "Cadastrar equipamentos", nascendo sem
  papel (D2). **Quem envia os laudos:** a permissão de envio que já existe
  (a mesma dos documentos da unidade), para não criar uma segunda porta para
  a mesma coisa.

---

## 3. Para qual equipamento cada tipo vale

| Tipo | Vale para |
|---|---|
| RAD-01, RAD-02, RAD-11 | Raio X intraoral |
| RAD-03 | Raio X extraoral ou tomógrafo |
| RAD-04 | Avental e protetor de tireoide |
| SAN-14 | Autoclave |
| SAN-15 | Incubadora |
| **EQP-01 Manual e nota fiscal** (novo) | Todo equipamento |
| **EQP-02 Manutenção do compressor** (novo) | Compressor |

Ajustável pela tela do tipo, no quadro "Vale para quem" (o mesmo da DOC5a,
com as categorias de equipamento no lugar das de pessoa).

**Prazos propostos para o que hoje não tem (I3):**

- **SAN-14:** 1 ano (manutenção preventiva anual), ajustável. Hoje está "sem
  prazo", o que deixaria a autoclave em dia para sempre com um papel só.
- **EQP-02:** 1 ano, peso 1.
- **EQP-01:** sem vencimento, peso 1.

### 3.1 Unidade que não cadastra (H12, aprovado)

- Unidade que **diz ter raio X** e não tem raio X cadastrado: RAD-01, RAD-02,
  RAD-04 e RAD-11 ficam **pendentes** com o texto "cadastre o equipamento".
  O mesmo com o extraoral e o RAD-03.
- **Autoclave:** toda unidade precisa de ao menos uma; sem nenhuma, SAN-14 fica
  pendente.
- **Avental:** exigido em toda unidade com raio X, mesmo sem cadastro.
- Incubadora, compressor e "outro": só geram exigência quando cadastrados.

### 3.2 Resposta da unidade × cadastro (I2)

Pode acontecer de a unidade responder "não tenho raio X" e ter um raio X
cadastrado. **Recomendação:** o **cadastro vence a resposta** (o raio X
cadastrado e em uso é exigido) e o checklist avisa: "A unidade respondeu que
não tem raio X, mas há um cadastrado. Corrija a resposta em Características."
O contrário (responde que tem e não cadastra) é a regra da 3.1.

### 3.3 No checklist e na nota

- **Uma linha por tipo**, com a contagem ("2 de 2 autoclaves em dia"), e a
  situação é a **pior** entre os equipamentos, como na DOC5a (H8). A linha não
  tem botão Enviar: o envio é na tela do equipamento (link "ver os
  equipamentos").
- **Implantação (I4):** os equipamentos entram como "Em implantação" até uma
  data própria, **"Equipamentos contam na nota a partir de"**, separada da
  data da equipe. A unidade precisa de tempo para cadastrar; amarrar as duas
  datas obrigaria a esperar a mais lenta.
- **Equipamento baixado** sai do checklist; os laudos ficam no histórico dele.

---

## 4. SAN-04: ciência da equipe sobre a Série (H10, aprovado)

- **Na tela da pessoa** (Equipe e Meus documentos): "Ciência da Série: 5 de 6
  lidos", com a revisão lida e a data de cada leitura.
- **No checklist**, uma linha SAN-04, cumprida **pela leitura**:
  - **em dia** quando ninguém da equipe tem leitura atrasada (mais de 15 dias)
    de documento da Série;
  - **pendente** quando há leitura atrasada, com "3 pessoas com leitura
    atrasada";
  - quem está **dentro dos 15 dias** não derruba nada.
- **Sem a Série no sistema** (nenhum documento da Série publicado para a
  unidade), a SAN-04 volta a ser um documento comum: a unidade envia a lista
  de presença assinada, como a SAN-03 faz sem os POPs (I5).
- A SAN-04 **não entra em implantação**: a régua de 15 dias já existe desde a
  DOC4 e já dá prazo a quem acabou de receber.

### 4.1 Comprovante de ciência (I7)

PDF com os documentos da Série, a revisão lida e a data de cada leitura:

- **da equipe toda**, para quem abre o painel da unidade;
- **da própria pessoa**, em Meus documentos;
- **de uma pessoa**, para quem pode ver a tela Equipe.

Leitura de normativo não é dado de saúde: o comprovante traz nome, função e
datas, nada mais. Cada geração fica registrada na Auditoria.

---

## 5. Painéis

- **Painel da unidade:** dois cartões novos, **Equipe** e **Equipamentos**
  (em dia, a vencer, vencidos, pendentes, em implantação), com link para as
  telas.
- **Painel da rede:** as mesmas contagens **por unidade, sem nomes**, e a
  planilha da rede ganha as duas colunas.
- **Fotografia diária:** passa a guardar os números de equipe e equipamentos,
  para a evolução de 12 meses (sem coluna nova: entra no resumo que a
  fotografia já guarda).

---

## 6. Dossiê de fiscalização (H13, aprovado)

- **Relação da equipe:** para o órgão que fiscaliza aquele tipo (CRO,
  trabalho, vigilância), o dossiê traz uma tabela com cada pessoa, a
  categoria, o número do documento (por exemplo, o CRO), a validade e a
  situação. Os arquivos entram como anexo quando quem gera pode vê-los.
- **Laudos por equipamento:** para a vigilância, uma seção por equipamento
  (`EQ-`, o que é, sala) com os laudos em vigor anexados.
- **Documento de nível Pessoal** (ASO, vacinação, contrato…) só entra quando
  quem gera **marca "incluir documentos pessoais"** e pode vê-los. A marcação
  fica registrada na Auditoria, com quantos documentos pessoais saíram (I8).
- O limite de tamanho do dossiê (hoje: sai só índice quando passa do limite)
  continua valendo.

---

## 7. Avisos

- Laudo de equipamento a vencer e vencido: os mesmos marcos dos documentos da
  unidade (60, 30, 15 dias e vencido), a quem já recebe os da unidade.
- Unidade que diz ter raio X e não cadastrou: um aviso por semana ao Gerente
  até cadastrar (I9).
- **Correção da AP237:** o aviso de versão devolvida de documento de pessoa
  deixa de citar uma unidade.

---

## 8. Quem faz o quê

| Permissão | Para quê | Teto proposto |
|---|---|---|
| Cadastrar equipamentos (nova) | Cadastro `EQ-`, baixa, mudança de unidade | Gerente, Coordenador |
| Enviar documentos (já existe) | Laudos de equipamento | Quem já envia os da unidade |
| Ver documentos pessoais da equipe (DOC5a) | Comprovante de uma pessoa; incluir pessoais no dossiê | Gerente, responsável na franqueadora |

A permissão nova nasce sem papel; só o Admin Master usa até o dono liberar.

---

## 9. Banco (resumo técnico)

- `doc_equipment` (+ sequência `EQ-`, `kind` em lista fechada, `retired_at` +
  motivo, `fixed_asset_id` opcional) e `doc_equipment_moves` (histórico de
  unidade).
- `doc_documents.equipment_id`, com único (tipo, equipamento).
- `doc_types.equipment_kinds text[]` (para qual equipamento vale).
- `doc_settings.equipment_count_from` (I4).
- `_doc_checklist_raw` recriada a partir da 5007: quarta parte com as linhas
  de equipamento; a SAN-04 deixa de ser excluída e passa a ser cumprida pela
  leitura.
- `doc_dossier_items` recriada a partir da 5003, com a relação da equipe, os
  equipamentos e a marcação dos pessoais.
- `doc_review_version` recriada a partir da 5007 (o texto do aviso, AP237).
- Fotografia, rotina diária e painéis recriados a partir da 5007.
- Tipos EQP-01 e EQP-02; prazo da SAN-14; permissão nova.
- Toda gravação por função `doc_*`; tabelas novas na auditoria; ensaio no
  treino antes de ir ao dono. **Nada é apagado.**

---

## 10. Fora da DOC5b

- Registros de rotina do equipamento (teste biológico diário, temperatura da
  autoclave, troca de filtro): **DOC8**. A DOC5b guarda o laudo, não o registro
  do dia.
- Trava de uso do equipamento com laudo vencido: não existe; avisa e derruba a
  nota (mesma linha do H7).
- Contratos de franquia, COF, parceiros: **DOC6**.
- Manutenção corretiva com fornecedor e custo: é do Financeiro (contas a pagar).

---

## 11. Decisões para o dono

| # | Decisão | Recomendação |
|---|---|---|
| I1 | Lista de equipamentos | Autoclave, incubadora, raio X intraoral, raio X extraoral/tomógrafo, avental e protetor, compressor, outro |
| I2 | Resposta "não tenho raio X" com raio X cadastrado | O cadastro vence; o checklist avisa para corrigir a resposta |
| I3 | Prazos que faltam | SAN-14 e EQP-02 com 1 ano; EQP-01 sem vencimento; os três ajustáveis |
| I4 | Entrada na nota | Data própria para equipamentos, separada da data da equipe |
| I5 | SAN-04 sem a Série no sistema | Volta a ser documento comum (lista de presença), como a SAN-03 |
| I6 | Equipamento que muda de unidade | Transfere com os laudos e registra no histórico |
| I7 | Comprovante de ciência | Equipe: quem abre o painel; uma pessoa: quem vê a Equipe; a própria pessoa: Meus documentos |
| I8 | Pessoais no dossiê | Só marcando "incluir documentos pessoais", com registro na Auditoria |
| I9 | Raio X declarado sem cadastro | Aviso semanal ao Gerente até cadastrar |

**Ponto que vale conferir com o responsável técnico** (não trava a DOC5b,
porque é ajustável pela tela): o levantamento radiométrico (RAD-01) é feito
por **sala**, e aqui ele é cobrado por **equipamento**. Para a maioria das
unidades (um raio X por sala) dá no mesmo; se houver sala com dois aparelhos,
o tipo pode passar a "um por sala" depois.
