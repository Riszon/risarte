# DOC3 — Painéis e nota (plano para aprovação)

Escrito em 16/12/2026. Depende da DOC1 e da DOC2 (5000 a 5002, no ar e
testadas na tela). Junta o que o plano geral reserva para a DOC3 (seções 6 e
11):

- a nota de conformidade;
- o painel da unidade;
- o painel da rede, com o mapa de calor;
- o dossiê de fiscalização;
- a planilha.

**Migração 5003. Documentos 0.3.0; core na versão seguinte à do momento da
entrega** (há tela nova, então entra nas novidades e no manual 13h).

---

## 1. A nota (decisão 7 do plano geral)

### 1.1 A conta

Cada item exigido pesa pela criticidade do tipo: **5** impede funcionar,
**3** autuação provável, **1** boa prática.

| Situação do item | Conta no numerador | Conta no denominador |
|---|---|---|
| Em dia | peso inteiro | sim |
| A vencer | peso inteiro (ainda vale) | sim |
| Em renovação | **metade do peso** (decisão 8; o protocolo já caduca em 90 dias) | sim |
| Em conferência, sem versão anterior valendo | — | **não** (recomendação F1) |
| Pendente, devolvido, vencido | zero | sim |
| Não se aplica, fora | — | não |

**Nota = soma do numerador ÷ soma do denominador**, em %, com uma casa.
Unidade sem nenhum item exigido fica **sem nota** (traço), nunca 100% nem 0%.

**F1, em conferência:** o plano geral diz que ela "aparece à parte, para a nota
não esconder nem punir o que está andando". Contar zero puniria quem acabou de
enviar; contar inteiro daria nota a um papel que a franqueadora ainda não
aceitou. A recomendação é **tirar das duas pontas** e mostrar a contagem ao
lado da nota ("2 em conferência"). Lembrando que, pela E1, quando há versão
anterior valendo, o item segue com a situação dela e conta normalmente.

### 1.2 A cor (regra do vermelho)

| Cor | Quando |
|---|---|
| **Vermelho** | Qualquer item de **peso 5** vencido, pendente ou devolvido, **ou** nota abaixo de **70%** |
| **Amarelo** | Nem verde nem vermelho |
| **Verde** | Nota de **90% ou mais** e nenhum item de peso 5 vencido, pendente ou devolvido |

**F2:** o plano geral fixou o verde (90%) e a regra do crítico, mas não disse
onde começa o vermelho pela porcentagem. A recomendação é **70%**. Um item de
peso 5 **em renovação** ou **em conferência** não deixa vermelho: o protocolo e
o envio são a prova de que está andando.

### 1.3 Onde a conta mora

**Uma conta só, no banco** (`_doc_score_raw`), sobre a mesma
`_doc_checklist_raw` que o checklist, o calendário e a rotina já leem. O painel
da unidade, a fotografia diária e o painel da rede usam essa função. Nada de
segunda conta na tela.

### 1.4 A fotografia diária

- A rotina das 8h (`doc_daily_run`) passa a gravar, antes dos avisos, **uma
  linha por unidade por dia** em `doc_score_snapshots`. A linha guarda:
  - a nota e a cor;
  - os pesos;
  - as contagens por situação;
  - a nota de cada categoria.
- **Gravar de novo no mesmo dia substitui** a linha (o botão "Apurar agora" do
  painel da rede usa isso).
- **F3:** a evolução **começa no dia em que a 5003 entrar**. Não dá para
  reconstruir o passado com honestidade: a situação de um item num dia antigo
  dependeria de protocolo, conferência e dispensa daquele dia. O gráfico diz
  "desde dd/mm".
- A tabela fica **fora da auditoria** (é derivada, como as outras
  fotografias).
- Tamanho: 1.000 unidades × 365 dias = 365 mil linhas por ano.

---

## 2. Painel da unidade (`/documentos/painel`)

Uma aba nova ao lado de Checklist e Vencimentos. A nota aqui é **a de agora**
(conta ao vivo, só uma unidade); o gráfico usa as fotografias.

- **Nota de hoje e cor**, com a frase do porquê ("vermelho: alvará de
  funcionamento vencido").
- **Quatro números**: em dia, a vencer, vencidos, pendentes. Ao lado: em
  conferência e em renovação, à parte.
- **Evolução** dos últimos 12 meses (um ponto por semana, a partir das
  fotografias).
- **O que fazer agora**: os itens que estão tirando nota, ordenados pelo que
  mais pesa:
  1. peso 5 vencido, devolvido ou pendente;
  2. depois peso 3;
  3. depois peso 1.

  Dentro do mesmo peso, a ordem é vencido, devolvido, pendente e a vencer. Cada
  linha abre o item no checklist.
- **Nota por categoria** (Sanitário, CRO, Bombeiros…), com a cor de cada uma.
- **Próximos vencimentos**: os 5 mais próximos, com atalho para a tela
  Vencimentos.
- **Dossiê de fiscalização** (seção 4).
- **F4, fica para a DOC4:** a leitura dos POPs pela equipe. Ela só existe
  quando houver POP publicado.

---

## 3. Painel da rede (`/documentos/rede`)

Para quem tem a permissão nova **Ver o painel da rede** (sem papel, D2: hoje só
o Admin Master). Lê as **fotografias**, não recalcula. Mostra a data e a hora
da última apuração, com o botão **Apurar agora**.

- **Nota média da rede** e a **distribuição**: quantas unidades verdes,
  amarelas e vermelhas.
- **Mapa de calor**:
  - uma linha por unidade e uma coluna por categoria;
  - cada célula traz a nota com a cor;
  - clicar abre o checklist da unidade filtrado na categoria;
  - a coluna "Nota" ordena (ranking).
- **Filtros**: estado, município e cor.
- **F5, sem filtro de supervisor:** não existe "supervisor" no sistema hoje. Ele
  nasce com a supervisão de campo (DOC8), e o filtro entra junto.
- **Quem ligar hoje**: unidades com item de peso 5 vencido, devolvido ou
  pendente, e quais itens são.
- **Vencimentos previstos por mês na rede**, por tipo. Serve para negociar em
  lote dedetização, laudo radiométrico e manutenção. Reaproveita o
  `doc_upcoming` com todas as unidades.
- **Conferência**:
  - quantos itens estão na fila e há quantos dias o mais antigo espera;
  - **tempo médio de conferência** (envio até a decisão, últimos 90 dias).
- **Tempo médio de regularização** (F6): dias entre o vencimento de um
  documento e a chegada da versão nova que vale, nos últimos 12 meses. Sai das
  próprias versões, sem depender da fotografia.
- **Tipos com pior adesão**: os 10 tipos com menor % de unidades em dia entre
  as que precisam dele. Mostram onde a orientação da rede está falhando.
- **Planilha (Excel)**, com três abas:
  - unidades: nota, cor, notas por categoria e itens críticos;
  - tipos: adesão;
  - vencimentos por mês.

  Usa o gerador que o Financeiro já usa. A planilha traz **só o que a tela
  mostra** (o filtro vale).

---

## 4. Dossiê de fiscalização

Um botão no painel da unidade: **Gerar dossiê**, escolhendo o órgão.

### 4.1 Quem fiscaliza cada tipo (campo novo)

A DOC2 deixou para cá o campo **"quem fiscaliza"** (`doc_types.inspected_by`,
lista). Os órgãos possíveis:

- Vigilância Sanitária;
- CRO;
- Bombeiros;
- Fiscalização do Trabalho;
- Prefeitura.

A 5003 preenche pela categoria (F7):

| Categoria | Órgão |
|---|---|
| Sanitário e Radiologia | Vigilância Sanitária |
| CRO | CRO |
| Bombeiros e prédio | Bombeiros |
| Pessoas e saúde ocupacional | Fiscalização do Trabalho |
| Societário e fiscal | Prefeitura |

Há exceções conhecidas, que a fiscalização da Vigilância costuma pedir junto:

- o alvará de funcionamento (SOC-04);
- o CNES (SOC-11);
- a certidão de responsabilidade técnica do CRO (CRO-03).

Esses ganham também "Vigilância Sanitária". O campo fica **editável** na tela
do tipo, e a ordem dentro do dossiê é: peso (5, 3, 1), depois o código.

### 4.2 O que sai

Um **PDF único**:

1. **Capa**:
   - razão social, nome da unidade e endereço;
   - o órgão;
   - a data;
   - "documento gerado pelo riSZon".
2. **Índice**: cada tipo exigido daquele órgão, com a situação, a validade, e
   "anexo na página N" ou "não incluído: motivo" (pendente, vencido, arquivo em
   Word).
3. **Os documentos em vigor**, na ordem do índice:
   - PDF entra inteiro;
   - imagem (JPG, PNG) vira página;
   - Word não dá para juntar, e fica só no índice com o aviso.

   **Item vencido não entra** como se valesse: aparece no índice como vencido.
   **Em renovação** entra o protocolo, junto com a versão vencida.

### 4.3 Regras

- **Sigilo respeitado:** entra só o que quem gera pode ver. O nível "pessoal"
  (ASO e afins) **nunca entra**: aparece no índice como "sob guarda da
  unidade".
- **Limite de tamanho:** acima de **40 MB** somados, o dossiê sai só com capa e
  índice, e a tela avisa para baixar os arquivos pelos links do checklist. Uma
  função na nuvem tem limite de memória e de tempo, e um dossiê pela metade é
  pior que nenhum.
- **Registro:** quem gerou, quando, de qual unidade e para qual órgão vai para
  a trilha de ações (`logAudit`, só ids).
- **O PDF não é guardado:** é gerado na hora e baixado. Guardar criaria uma
  segunda cópia de cada documento, com regra de acesso própria.
- Quem pode gerar: **quem vê os documentos da unidade** (o módulo naquela
  unidade). Não precisa de permissão nova.

---

## 5. Banco (5003)

- **`doc_score_snapshots`** (unidade, dia, nota, cor, pesos, contagens,
  categorias): leitura para quem vê o módulo na unidade, ou o painel da rede;
  sem regra de escrita (só a rotina grava). Fora da auditoria.
- **`doc_types.inspected_by text[]`**, com o preenchimento da seção 4.1.
- **Funções:**
  - `_doc_score_raw(clinic)`: a conta (interna);
  - `doc_score_now(clinic)`: a porta da unidade, com a guarda de quem vê;
  - `_doc_snapshot_all(dia)`: interna, chamada pela rotina;
  - `doc_network_panel(...)`: a porta da rede, com a guarda da permissão nova;
  - `doc_network_snapshot_now()`: o botão "Apurar agora", só para quem tem o
    painel da rede;
  - `doc_regularization_stats(...)`: a conferência e a regularização;
  - `doc_dossier_items(clinic, orgao)`: o índice do dossiê, respeitando o
    sigilo.
- **`doc_daily_run` recriada a partir da 5002**, com a fotografia no começo,
  protegida: erro na fotografia não para os avisos.
- **Permissão nova `acao.documentos.painel_rede`**, sem papel (D2), com os três
  textos em `permissoes-explicacoes.ts`.
- **Toda função nova** leva `revoke … from public, anon, authenticated`; as
  portas voltam a `authenticated` depois.
- **Ensaio no treino** em transação desfeita, antes de mandar a migração:
  - a conta em cada situação;
  - a regra do vermelho;
  - sem nota quando nada é exigido;
  - a fotografia no mesmo dia substitui;
  - a guarda da rede (sem a permissão, nada);
  - o dossiê sem o nível pessoal;
  - sem login, nada.

## 6. Telas e entrega

- `/documentos/painel` (aba nova), `/documentos/rede` (entra no menu do módulo
  só para quem tem a permissão) e o botão do dossiê.
- Tela do tipo: o campo "Quem fiscaliza".
- Regras puras de apresentação (ordem do "o que fazer agora", faixas de cor no
  mapa, montagem da planilha) em `src/lib/documentos/`, com teste. A **conta**
  fica no banco.
- Manual 13h, evidência, Word, changelog e ESTADO no mesmo commit.
- Teste na tela do treino depois de publicado, como na DOC2.

## 7. Fora da DOC3

- Leitura dos POPs no painel (DOC4).
- Filtro por supervisor (DOC8).
- A nota não trava nada (decisão 9 do plano geral): só mostra e avisa.
- Aviso de mudança de cor no sino: não entra. A franqueadora já recebe o peso 5
  vencido e o resumo semanal (DOC2); mais um aviso seria ruído.

## 8. Decisões para o dono

| # | Pergunta | Recomendação |
|---|---|---|
| F1 | Item em conferência (sem versão anterior valendo) conta na nota? | Não conta nem para cima nem para baixo; aparece ao lado da nota |
| F2 | Onde começa o vermelho pela porcentagem? | Abaixo de 70% (além da regra do peso 5) |
| F3 | Evolução da nota | Começa no dia em que a 5003 entrar; sem reconstruir o passado |
| F4 | Leitura dos POPs no painel | Fica para a DOC4 |
| F5 | Filtro por supervisor | Fica para a DOC8, quando o supervisor existir |
| F6 | O que é "tempo de regularização" | Dias entre o vencimento e a versão nova que vale, nos últimos 12 meses |
| F7 | Quem fiscaliza cada tipo | Pela categoria, mais as três exceções da Vigilância, editável na tela do tipo |
