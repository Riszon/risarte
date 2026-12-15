# Módulo Documentos — plano para aprovação

**Situação:** plano **aprovado pelo dono em 15/12/2026**, com as 14 decisões da seção 12. **DOC1 entregue no branch** (estado em `ESTADO.md`).
Etapa atual: **DOC0** (validação da lista, planilha `DOC0-lista-de-referencia.xlsx`).
A DOC1 tem plano próprio em `DOC1-PLANO.md`, aguardando aprovação.
**Pedido do dono:** 15/12/2026. **Absorve o item AP184 do backlog** (documentos da
franqueadora e dos franqueados, 20/11/2026).

Leitura rápida: seções 1 a 4 (o que é e como funciona). Decisões que dependem do
dono: seção 12. Ordem de construção: seção 11. A lista de documentos exigidos
está no Anexo A.

---

## 1. O que o módulo é

Um lugar só para **todo documento da rede**: guardar, achar, criar, revisar,
aprovar, assinar, controlar validade e medir conformidade. Vale para a
franqueadora, para cada unidade, para cada profissional e para cada franqueado.

O que ele entrega, na ordem do pedido:

| Pedido | Como o módulo atende |
|---|---|
| Área de contratos (pacientes, franqueados, COF, parceiros, prestadores, dentistas, Empresarial, termos de consentimento) | Biblioteca **Contratos e termos**: o modelo (com versões) e os contratos firmados, ligados à assinatura digital que já existe |
| Orientações para pacientes e para Risartanos (manifesto, regimento, cartilhas) | Biblioteca **Orientações e cultura**, com público, versão em vigor e confirmação de leitura |
| POPs | Biblioteca **POPs**, com código, revisão, quem elaborou, quem aprovou e data da próxima revisão |
| CRO, vigilância, dedetização, caixa d'água, alvará, bombeiros | **Checklist de conformidade** da unidade, com arquivo, validade e alerta |
| Unidade vê só o seu; franqueadora vê tudo e o que é dela | Regra no banco (seção 7) |
| Quem criou, quando, o que mudou | Histórico de versões e de eventos em cada documento; nada se apaga |
| Validade e revisão com alerta | Rotina diária com avisos escalonados (seção 5.3) |
| Checklist por unidade | Montado sozinho pelas características da unidade (seção 3.3) |
| Painel e nota | Painel da unidade e painel da rede (seção 6) |
| Criar e configurar documentos novos | Cadastro de **tipo de documento**, sem programação (seção 3.2) |
| Concentrar tudo | Plano de centralização do que hoje está espalhado (seção 9) |

---

## 2. O que existe hoje (levantado no código)

Hoje os documentos estão em **mais de dez lugares**, sem versão e sem visão única.

| Onde | O que é | Problema |
|---|---|---|
| Assinaturas (`signature_templates`, 5 modelos, 2 kits) | Contrato de prestação, TCLE, orçamento, uso de imagem, adesão empresarial | **Sem versão**: editar o modelo sobrescreve o texto |
| Administração › Modelos de Documentos (`document_templates`) | Prescrição, atestado, declaração, orientações | Sem versão, sem aprovação |
| Empresarial (`contract_templates`, `proposal_templates`, `presentation_templates`) | Contrato, proposta e apresentação da empresa | Em outro módulo |
| Texto fixo dentro do código | Termo da venda direta, termo de renegociação, contrato do PPR+, termo de ortodontia, termo de cancelamento, aceite LGPD do Indica | Mudar o texto exige programador |
| Rita (`rita.consent_texts`) | Textos de consentimento | Tem versão, mas não tem tela |
| Indica +Risos | Regulamento do programa | O texto geral não existe no sistema |
| Manual (`docs/treinamento/*.md`) | Manual da equipe e do Empresarial | Vem do repositório (fica como está; seção 9) |
| 16 pastas de arquivos | Contratos em papel, termos assinados, comprovantes | Cada uma com regra própria |

**O que não existe em lugar nenhum:**

- alvará, licença sanitária, bombeiros, dedetização, caixa d'água, PGRSS;
- CRO da unidade, responsável técnico, CRO de cada dentista, TSB e ASB;
- documentos do Risartano (contrato de trabalho, ASO, vacinação);
- POPs, manifesto, regimento, cartilhas;
- COF, contrato de franquia, contratos com parceiros e prestadores.

O cadastro da unidade (`clinics`) não tem nenhum campo de licença.

---

## 3. O modelo proposto

A ideia que faz o módulo aguentar 1.000 unidades: **a franqueadora define o
tipo uma vez; o sistema descobre sozinho onde ele se aplica; a unidade só
entrega.** Ninguém monta checklist à mão.

### 3.1 As três famílias de documento

Documentos diferentes têm vidas diferentes. Tratar todos igual é o que deixa
um sistema de documentos confuso.

| Família | Exemplos | Como vive |
|---|---|---|
| **A. Comprovantes** (vêm de fora) | Alvará, licença sanitária, bombeiros, certificado de dedetização, CRO, ASO, laudo radiométrico | A unidade **anexa o arquivo** e informa emissão e validade. Vence, renova, substitui |
| **B. Normativos** (a rede escreve) | POPs, manifesto cultural, regimento interno, cartilhas, orientações ao paciente, manuais de operação | Rascunho → revisão → aprovação → publicado → obsoleto. Tem público e **confirmação de leitura** |
| **C. Contratos e termos** | Contrato do paciente, TCLE, COF, contrato de franquia, parceiros, dentistas, prestadores, Empresarial | **Modelo com versões** + **contrato firmado** (assinado pela ZapSign ou papel anexado), com vigência |

Uma quarta família fica para a última etapa: **D. Registros de rotina** (teste
biológico semanal da autoclave, temperatura da geladeira, limpeza de filtros).
São tarefas que se repetem, não documentos; a nota mede se foram feitas.

### 3.2 Tipo de documento (o que a franqueadora configura)

Cada tipo é um cadastro, criado e editado pela tela. É aqui que mora o
"personalizar e configurar cada novo documento". Campos:

- **Nome, código e categoria** (seção 4).
- **Família** (A, B ou C).
- **De quem é**: da rede, da unidade, do profissional, do equipamento, do
  franqueado, do parceiro ou do paciente.
- **Validade**: sem validade, data informada no documento, ou prazo padrão
  (por exemplo, 12 meses).
- **Revisão obrigatória**: de quanto em quanto tempo (POPs: 12 meses).
- **Alertas**: com quantos dias de antecedência avisar (padrão 90, 60 e 30).
- **Criticidade**: impede funcionar, autuação provável ou boa prática (é o
  peso na nota).
- **Exigências**: arquivo obrigatório? conferência por outra pessoa? leitura
  confirmada? assinatura?
- **Sigilo**: quem pode ver (seção 7).
- **Base legal e orientação**: a norma e um texto "como conseguir este
  documento", que a unidade lê na hora de providenciar.
- **Campos próprios**: número, órgão emissor, protocolo e outros que o dono
  criar para aquele tipo.
- **Onde se aplica** (seção 3.3).

### 3.3 Onde cada tipo se aplica (checklist automático)

Cada unidade ganha uma ficha de **características**:

- estado e município;
- tem raio X intraoral? extraoral ou tomógrafo?
- faz sedação ou usa gases?
- tem laboratório próprio? poço? som ambiente? geladeira com medicamentos?
- tem empregados CLT? atende convênio?

Cada tipo diz a regra: "toda unidade", "só unidades com raio X", "só no
Paraná", "só em Londrina". O sistema cruza as duas coisas e monta o checklist.

- A validade e a exigência variam por lugar. Por isso a regra segue a cascata
  que o sistema já usa: **rede → estado → município → unidade**. Exemplo: o
  licenciamento dos bombeiros vale 12 meses no Paraná e até 5 anos em outros
  estados.
- **"Não se aplica" é decisão registrada**, com motivo e autor, aprovada pela
  franqueadora. Nunca é ausência: item que some sem explicação seria o jeito
  mais fácil de subir a nota.
- Unidade nova nasce com o checklist pronto. Tipo novo aparece em todas as
  unidades em que se aplica, no mesmo dia.

### 3.4 O documento e as suas versões

- Todo documento tem **código que nunca some** (regra do projeto): `DOC-000123`.
  Normativos têm ainda o código próprio e a revisão: `POP-ESTER-003 rev. 02`.
- **Nada se apaga.** Renovar ou corrigir cria versão nova; a anterior fica no
  histórico, marcada como substituída.
- Cada versão guarda: quem criou, quando, o arquivo ou o texto, o resumo da
  mudança, quem conferiu ou aprovou, e quando.
- Cada documento tem uma linha do tempo (criado, enviado, conferido, devolvido,
  publicado, lido, vencido, substituído). Além disso, a Auditoria do sistema
  registra tudo sozinha, como em todo módulo.

### 3.5 Situações

**Comprovantes (família A):**

| Situação | Significado | Conta na nota? |
|---|---|---|
| Pendente | Exigido e ainda não entregue | Não |
| Em conferência | Entregue, aguardando a franqueadora conferir | Não (aparece à parte) |
| Devolvido | Conferido e recusado, com motivo | Não |
| Em dia | Vigente | **Sim** |
| A vencer | Vigente, dentro do prazo de alerta | **Sim**, com aviso |
| Em renovação | Vencido ou a vencer, **com protocolo de renovação anexado** | Parcial (decisão 8) |
| Vencido | Passou da validade | Não |
| Não se aplica | Dispensa aprovada | Sai da conta |

"Em renovação" existe porque o protocolo é a prova que o fiscal aceita, e
porque vencido com o pedido feito é diferente de vencido e esquecido.

**Normativos (família B):** rascunho → em revisão → aguardando aprovação →
publicado → revisão vencida → obsoleto.

**Contratos (família C):** rascunho → enviado para assinatura → vigente → a
vencer → encerrado ou rescindido.

---

## 4. Organização e busca

### 4.1 Categorias

Fixas no primeiro nível (para a rede inteira falar a mesma língua); a
franqueadora cria subcategorias.

1. **Societário e fiscal** — contrato social, CNPJ, alvará de funcionamento, certidões, certificado digital.
2. **Sanitário** — licença sanitária, PGRSS, coleta de resíduos, dedetização, caixa d'água, potabilidade, ar-condicionado, autoclave, manutenção de equipamentos.
3. **Radiologia** — levantamento radiométrico, testes de qualidade, programa de proteção radiológica.
4. **Conselho (CRO)** — inscrição da unidade, responsável técnico, dentistas, TSB, ASB, especialidades.
5. **Bombeiros e prédio** — licenciamento, extintores, laudo elétrico, habite-se, acessibilidade.
6. **Pessoas e saúde ocupacional** — PGR, PCMSO, ASO, vacinação, EPI, treinamentos, contratos de trabalho.
7. **Privacidade (LGPD) e prontuário** — política, encarregado, contratos com operadores, retenção.
8. **Franquia** — COF, pré-contrato, contrato de franquia, marca, locação, seguros, supervisão.
9. **Contratos e termos** — pacientes, parceiros, prestadores, dentistas, Empresarial, consentimentos.
10. **POPs**.
11. **Orientações e cultura** — manifesto, regimento, cartilhas, orientações ao paciente, manuais.

### 4.2 Como se acha um documento

- **Busca única** no alto do módulo: por nome, código, número, órgão, texto do
  documento normativo e etiquetas. Sem acento e por pedaço de palavra (a busca
  que o sistema já usa).
- **Filtros**: categoria, situação, unidade, estado, município, de quem é,
  vencimento (este mês, próximos 90 dias, vencidos), responsável.
- **Quatro entradas**, conforme a pergunta de quem procura:
  1. **Minha unidade** — o checklist e o painel.
  2. **Biblioteca** — POPs, orientações e modelos, por categoria.
  3. **Contratos** — por tipo de contrato e por parte.
  4. **Vencimentos** — calendário dos próximos 12 meses.
- Cada documento abre por código direto (`/documentos/DOC-000123`), e os avisos
  do sino levam a ele.

---

## 5. O dia a dia

### 5.1 Na unidade (Gerente)

1. Abre **Documentos › Minha unidade** e vê o checklist, com o que falta no alto.
2. Em cada item: **Enviar documento** (arquivo, emissão, validade, número).
   O texto "como conseguir" está ao lado.
3. Acompanha a conferência. Se voltar, vê o motivo e reenvia.
4. Perto de vencer, recebe o aviso; anexa o protocolo de renovação ou o
   documento novo.
5. Lê e confirma os POPs e orientações publicados para a função dele; acompanha
   quem da equipe ainda não leu.

### 5.2 Na franqueadora

1. Mantém o **catálogo de tipos** e as regras de aplicação.
2. **Confere** o que as unidades enviam (fila única, por criticidade). A
   conferência é exigida só nos tipos marcados; os demais entram direto.
3. Escreve, aprova e **publica** POPs, orientações e modelos de contrato, para
   a rede inteira ou para um grupo de unidades, de uma vez.
4. Acompanha o **painel da rede** e age sobre as unidades em pior situação.
5. Guarda os documentos dela mesma (COF, marca, contratos com parceiros).

### 5.3 Alertas

Rotina diária no banco, um aviso **por documento e por marco** (não repete
todo dia; aviso repetido ninguém lê).

| Marco | Quem recebe |
|---|---|
| 90 dias | Gerente da unidade |
| 60 dias | Gerente |
| 30 dias | Gerente + Franqueado |
| Venceu | Gerente + Franqueado + responsável na franqueadora |
| Revisão de POP vencendo | Quem elaborou + quem aprova |
| Leitura pendente no prazo | A própria pessoa; depois o Gerente |

- A antecedência é **por tipo**: licença sanitária e bombeiros pedem mais de 90
  dias; certidão de 30 dias pede 10.
- Com protocolo de renovação anexado, o alerta para.
- A franqueadora **não recebe um aviso por unidade**: com 1.000 unidades
  seriam centenas por dia. Ela recebe o que é crítico e vencido, e um resumo
  semanal; o resto é assunto do painel. É a mesma decisão já tomada no
  Financeiro.
- Aba **Documentos** no sino.

---

## 6. Painéis e nota de conformidade

### 6.1 A nota

- Cada item do checklist tem peso pela criticidade:
  **5** impede funcionar · **3** autuação provável · **1** boa prática.
- **Nota = soma dos pesos em dia ÷ soma dos pesos exigidos.**
- **Regra do vermelho:** qualquer item de peso 5 vencido ou pendente deixa a
  unidade em vermelho, seja qual for o percentual. Uma unidade com 95% e o
  alvará sanitário vencido não está "quase bem".
- Faixas: verde (90% ou mais, sem crítico pendente), amarelo, vermelho.
- "Em conferência" e "em renovação" aparecem separados, para a nota não
  esconder nem punir o que está andando.
- A nota é gravada todo dia. Isso dá o gráfico de evolução e evita recalcular
  1.000 unidades a cada abertura de tela.

### 6.2 Painel da unidade

- Nota do dia e evolução dos últimos 12 meses.
- Quatro números: em dia, a vencer, vencidos, pendentes.
- **O que fazer agora**: lista ordenada pelo que mais pesa.
- Nota por categoria (sanitário, CRO, bombeiros...).
- Próximos vencimentos (12 meses).
- Leitura dos POPs pela equipe (% por função).
- **Dossiê de fiscalização**: um botão gera o pacote da unidade por órgão
  (Vigilância, CRO, Bombeiros, Trabalho), em PDF, na ordem do roteiro do fiscal.

### 6.3 Painel da rede (franqueadora)

- Nota média da rede e distribuição (quantas verdes, amarelas, vermelhas).
- **Mapa de calor** unidade × categoria; ranking, com filtro por estado,
  município e supervisor.
- Unidades com item crítico vencido (a lista de quem ligar hoje).
- Vencimentos previstos por mês na rede (serve para negociar em lote
  dedetização, laudo radiométrico, manutenção).
- Fila de conferência e tempo médio de regularização.
- Tipos com pior adesão (mostra onde a orientação da rede está falhando).
- Exportação em planilha.

---

## 7. Quem vê e quem faz

**Regra pedida, imposta pelo banco (não só pela tela):**

- A **unidade** vê só os documentos dela e os normativos publicados para ela.
- A **franqueadora** vê todas as unidades do seu alcance e os documentos dela.
- Documento da franqueadora só aparece para a unidade quando **publicado**
  para ela.

**Níveis de sigilo por tipo de documento** (o segundo filtro):

| Nível | Exemplos | Quem vê |
|---|---|---|
| Equipe | POPs, regimento, cartilhas, orientações | Toda a equipe do público definido |
| Gestão da unidade | Alvará, licenças, laudos, contratos de fornecedor | Gerente, Franqueado, franqueadora |
| Restrito | Contrato de franquia, COF, locação | Franqueado e franqueadora |
| Pessoal | ASO, vacinação, contrato de trabalho | A própria pessoa, Gerente e franqueadora (dado sensível; cada acesso fica registrado) |
| Só franqueadora | Documentos societários da rede, marca, contratos com parceiros | Franqueadora |

**Papéis (proposta; decisões 4 e 5):**

| Função | Pode |
|---|---|
| Gerente da unidade | Enviar e renovar documentos da unidade; acompanhar leituras |
| Franqueado | Ver tudo da unidade dele; assinar os contratos dele |
| Toda a equipe | Ler o que foi publicado para a função; confirmar leitura; ver os próprios documentos pessoais |
| Responsável por documentos na franqueadora | Catálogo, conferência, publicação, painel da rede |
| Admin Master | Tudo |

As ações entram na matriz de Administração › Permissões, com teto.

---

## 8. Dados de pessoa e LGPD

- Documentos de paciente **não são copiados** para o módulo (seção 9, Grupo 3):
  continuam protegidos pelas regras do prontuário.
- ASO, vacinação e dosimetria são dado sensível do trabalhador: nível
  "Pessoal", arquivo privado com link temporário, acesso registrado.
- Arquivos em pasta privada, sempre por link assinado de curta duração.
- Nome de pessoa nunca vai em endereço, aviso ou registro técnico.

---

## 9. Centralização: o que vem para o módulo

"Concentrar tudo" tem três casos diferentes, e cada um pede um tratamento.

### Grupo 1 — Vêm para o módulo (passam a morar nele)

São os **modelos e textos**, que hoje estão espalhados e sem versão.

| Hoje | No módulo |
|---|---|
| Modelos da assinatura (contrato de prestação, TCLE, orçamento, uso de imagem) | Modelos com versão e aprovação. A assinatura continua enviando; passa a buscar o texto em vigor no módulo e a gravar **qual versão** foi assinada |
| Administração › Modelos de Documentos (prescrição, atestado, declaração, orientações) | Idem |
| Contrato, proposta e apresentação do Empresarial | Idem (em combinação com a sessão do Empresarial) |
| Textos fixos no código: venda direta, renegociação, PPR+, ortodontia, cancelamento, aceite LGPD do Indica | Viram modelos editáveis. As cláusulas calculadas (valores, parcelas) continuam vindo do sistema |
| Textos de consentimento da Rita e regulamento do Indica | Ganham tela e versão no módulo |

As telas antigas de modelo deixam de existir e apontam para o módulo.

### Grupo 2 — Nascem no módulo (não existem hoje)

Tudo do checklist de conformidade, POPs, cultura, franquia, parceiros,
prestadores, documentos do Risartano. É o AP184 inteiro:

- contrato de franquia de cada unidade;
- termo de autorização da conta Asaas (hoje só data e observação na Central);
- anexo de proteção de dados do contrato de franquia;
- contrato de parceria com a RisLife;
- aviso de privacidade e as versões dele;
- confirmação do Asaas (hoje anexada na Central);
- visão por etapa: contrato, implantação, integrações;
- ligação com a prontidão da Central: "termo de autorização registrado" passa
  a exigir o documento assinado no módulo.

### Grupo 3 — Ficam onde estão e **aparecem** no módulo

Documentos **emitidos para um paciente ou uma empresa** (contrato assinado,
TCLE assinado, prescrição, atestado, termo de cancelamento, contrato em papel).

- O arquivo fica no prontuário ou na ficha, com as regras de acesso de lá.
- O módulo mostra um **índice**: contagens por tipo, por unidade e por
  situação, e a lista com atalho para o registro, respeitando quem pode ver.
- Motivo: copiar documento de paciente para outro lugar criaria uma segunda
  porta de acesso a dado de saúde, com regra própria. É o tipo de duplicação
  que a LGPD e as travas do prontuário existem para evitar.

### O que fica de fora, de propósito

- **Manual de treinamento do sistema** e **ajuda das telas**: são gerados junto
  com cada entrega do sistema e presos por teste. O módulo mostra um atalho
  para eles; não passa a ser a fonte.
- **Notas fiscais, comprovantes de depósito, anexos de dívida**: são documentos
  financeiros de um lançamento; continuam no Financeiro.
- **Fotos, radiografias e exames do paciente**: são prontuário.

---

## 10. Preparado para 1.000 unidades

| Risco com escala | Como o desenho evita |
|---|---|
| Montar checklist unidade por unidade | Regras de aplicação por característica e por lugar (3.3) |
| Painel lento | Nota e situação gravadas pela rotina diária; o painel lê o resultado, não recalcula |
| Listas cortadas em 1.000 linhas | Leitura sempre em páginas e com filtro por unidade |
| Franqueadora afogada em avisos | Só crítico e vencido, mais resumo semanal (5.3) |
| Franqueadora afogada em conferência | Conferência só nos tipos marcados, fila por criticidade |
| Publicar POP em 1.000 unidades | Publicação por público e por grupo, de uma vez; a leitura é cobrada de cada pessoa |
| Regra diferente em cada cidade | Cascata rede → estado → município → unidade |
| Norma que muda | Cada tipo tem um responsável na franqueadora e a base legal com data; mudar a regra reavalia a rede inteira |
| Arquivos demais | Pasta privada por unidade; limite de tamanho por arquivo; versões antigas mantidas, sem duplicar |
| Cadastro inicial de centenas de documentos | Importação por planilha (modelo para baixar), como já existe em outros módulos |

---

## 11. Etapas de construção

Uma etapa por vez. Cada uma com plano curto e aprovação antes do código,
roteiro de teste no fim, manual e novidades atualizados na mesma entrega.

| Etapa | Entrega | O dono passa a poder |
|---|---|---|
| **DOC0** | Decisões da seção 12 fechadas; **lista de referência validada** (Anexo A em planilha, já com o artigo de cada exigência, para o dono conferir com contador, responsável técnico e jurídico; e os pontos em aberto do A12 resolvidos) | Aprovar o catálogo antes de virar sistema |
| **DOC1 — Alicerce** | Categorias, tipos, características da unidade, regras de aplicação, checklist, envio de arquivo com versões, sigilo, permissões, busca | Cadastrar tipos e ver o checklist de cada unidade; as unidades enviam documentos |
| **DOC2 — Validade e alertas** | Situações, protocolo de renovação, conferência, rotina diária, avisos, calendário | Ser avisado antes de vencer; conferir o que chega |
| **DOC3 — Painéis e nota** | Nota, painel da unidade, painel da rede, mapa de calor, dossiê de fiscalização, planilha | Ver a conformidade da rede num lugar |
| **DOC4 — POPs e orientações** | Editor, revisão, aprovação, publicação por público, confirmação de leitura, revisão periódica | Publicar POPs, manifesto, regimento e cartilhas, e saber quem leu |
| **DOC5 — Pessoas e equipamentos** | Documentos por profissional (CRO, RT, ASO, vacinação, contrato) e por equipamento (autoclave, raio X) | Controlar o CRO de cada dentista e os laudos por aparelho |
| **DOC6 — Contratos e franquia (AP184)** | Modelos com versão, contratos firmados com vigência, COF com recibo e prazo de 10 dias, parceiros, prestadores, dentistas, etapas de implantação, ligação com a Central | Gerir a relação com franqueados e parceiros |
| **DOC7 — Centralização** | Grupo 1 da seção 9 (modelos existentes vêm para o módulo) e o índice do Grupo 3 | Editar qualquer texto de contrato ou termo num lugar só |
| **DOC8 — Rotinas** | Registros recorrentes (teste biológico, temperatura, filtros) e relatório de supervisão de campo | Medir a rotina sanitária, não só o papel |

**Por que nesta ordem:** DOC1 a DOC3 já entregam o que mais dói hoje
(licenças, validade, nota). DOC7 vem depois porque mexe em módulos que estão
em uso (assinatura, Empresarial) e é mais seguro fazê-lo com o módulo novo já
provado.

**Onde o código mora (para a próxima sessão):** rota `/documentos`; tabelas
`doc_*` no banco principal, todas com unidade, regra de acesso e auditoria;
pasta privada `documentos`; regras puras e testadas em `src/lib/documentos/`.
Reaproveita o que já existe: visualizador de PDF, gerador de PDF, planilhas,
sino, matriz de permissões, rotina diária com "um aviso por fato", cascata
rede → unidade.

---

## 12. Decisões do dono (aprovadas em 15/12/2026)

O dono aprovou as 14 recomendações como estavam.

| # | Decisão | O que foi decidido |
|---|---|---|
| 1 | **Nome do módulo no menu** | "Documentos" |
| 2 | **Faixa própria de migração e versão** (como Empresarial, Indica, Rita, Asaas) | Sim: faixa **5000+** e `DOCUMENTOS_VERSION`. O módulo é grande e vai conviver com outras sessões |
| 3 | **Documentos de paciente**: copiar para o módulo ou mostrar por índice | Índice (seção 9, Grupo 3) |
| 4 | **Quem confere e publica na franqueadora** | Função nova, "Qualidade e Conformidade (Franqueadora)". A função Franqueadora/Rede é só de consulta por regra antiga |
| 5 | **Quem envia documentos na unidade** | Gerente. Coordenador Clínico também para os itens sanitários e de CRO |
| 6 | **Conferência pela franqueadora** | Obrigatória só nos tipos de peso 5; os demais entram direto e podem ser auditados por amostra |
| 7 | **Pesos e regra do vermelho** (6.1) | Como proposto |
| 8 | **"Em renovação" conta na nota?** | Conta metade, por até 90 dias; depois volta a zero |
| 9 | **A nota trava alguma coisa?** (ex.: unidade em vermelho não abre agenda) | Não. Só avisa. Travar atendimento por papel é decisão pesada; reavaliar depois de 3 meses de uso |
| 10 | **Confirmação de leitura** | Clique "li e entendi" com data; para POPs críticos, uma pergunta de verificação |
| 11 | **Permissões**: a regra do banco lê a matriz de permissões (como nas assinaturas) | Sim, restrito às tabelas do módulo |
| 12 | **Texto dos documentos**: escrito no sistema ou arquivo anexado | Os dois: POPs e modelos escritos no sistema (busca e versão melhores); PDF ou Word anexado quando o documento já existe pronto |
| 13 | **Quem valida a lista do Anexo A** | Contador, responsável técnico e jurídico da Risarte, na DOC0 |
| 14 | **Ordem das etapas** | Como na seção 11 |

---

## 13. Limites e riscos declarados

- **A lista de normas foi conferida no texto, em duas rodadas (15/12/2026).**
  Na primeira, a rede da sessão bloqueava os sites oficiais e só havia trechos
  de busca. Na segunda, com os sites liberados, cada norma foi baixada e o
  artigo foi lido. O Anexo A traz o resultado, com o artigo e o grau de
  certeza de cada linha.
- **O que "lido no texto" quer dizer:** o artigo foi lido numa cópia integral
  da norma, em fonte oficial (Câmara dos Deputados, Ministério do Trabalho,
  portal de legislação da ANVISA, CFO, CRO-PR, governo do Paraná, Prefeitura
  de Londrina) ou em espelho do texto integral. O portal da ANVISA avisa que
  o texto "não substitui a publicação oficial". O site do Planalto não
  respondeu; as leis federais foram lidas na Câmara.
- **Continua em aberto** (Anexo A12): Cambé inteira, a certidão municipal de
  Londrina, o laudo de potabilidade, a guarda dos comprovantes de coleta de
  resíduos, as normas técnicas pagas (extintores e para-raios) e alguns
  pontos de interpretação.
- **O módulo não substitui o contador, o responsável técnico nem o jurídico.**
  Ele organiza e cobra; quem diz o que é exigido são eles. A etapa DOC0
  continua sendo a validação da lista por eles, agora com o artigo ao lado de
  cada linha.
- **Norma muda.** Só em 2026 mudaram a NR-1, a norma dos bombeiros do Paraná
  (três versões no ano) e quatro resoluções do CFO. Por isso cada tipo de
  documento tem um responsável na franqueadora e a base legal com data.
- **Leitura automática da validade do documento** (por inteligência
  artificial) fica fora deste plano. Errar uma data de licença é pior que
  digitá-la; a conferência por uma segunda pessoa cobre o risco.
- **Assinatura**: os contratos novos usam a ZapSign que já está contratada; o
  consumo do plano aumenta.

### Achados que pedem atenção agora (fora do sistema)

1. **RDC 1.002/2025 da ANVISA — o prazo de adequação venceu.** Lido no texto:
   o art. 182 dá 360 dias a contar da publicação (16/12/2025) para os serviços
   que já existiam. A conta dá **11/12/2026** (a norma não escreve a data).
   O art. 113 lista os 17 documentos que toda clínica deve ter (Anexo A2).
2. **Há uma liminar sobre essa norma.** Segundo nota do CFO (lida; a decisão
   em si não), a Justiça Federal suspendeu em 13/12/2026 os arts. 13 a 42
   (estrutura física, salas, equipamentos, água do equipo) para quem já
   funcionava em 16/12/2025. **A parte de documentos, esterilização e gestão
   da qualidade não foi suspensa.** Registrado no backlog como AP208.
3. **O fiscal do CRO tem roteiro escrito (2026).** O Anexo A4 traz os
   documentos que ele pede. Hoje o sistema não guarda nenhum: inscrição da
   unidade, responsável técnico, certidão de responsabilidade técnica.
4. **Um dentista só pode ser responsável técnico de uma clínica** (não pode
   acumular nem a filial). Com muitas unidades, cada uma precisa do seu, e a
   troca tem de ser comunicada ao CRO em 30 dias.
5. **NR-1:** desde 26/05/2026 o PGR inclui os riscos psicossociais.
6. **Encarregado de dados (LGPD):** a dispensa para empresa pequena não vale
   para quem trata dado sensível em larga escala nem para grupo acima do
   limite de receita. A rede provavelmente precisa nomear, por documento
   escrito, datado e assinado. Confirmar com o jurídico.

---

## Anexo A — Lista de referência dos documentos

Base do checklist inicial. **Conferida no texto das normas em 15/12/2026;
segue para validação do dono na DOC0.**

**Certeza:**
- **T** — artigo lido no texto integral da norma.
- **P** — lido só em parte, ou em fonte secundária.
- **A** — em aberto: não foi possível confirmar.
- **V** — varia por município ou estado (nasce configurável).

**De quem:** U unidade · P profissional · R rede/franqueadora · F franqueado ·
T trabalhador · E equipamento.

**Peso sugerido:** 5 impede funcionar · 3 autuação provável · 1 boa prática.

### A1. Societário e fiscal

| Documento | De quem | Validade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| Contrato social e alterações | U, R | Sem validade; versão nova a cada alteração | Código Civil; exigido pelo CRO na inscrição | 3 | P |
| Cartão CNPJ | U, R | Sem validade | Receita Federal | 3 | P |
| Inscrição municipal | U | Sem validade | Lei municipal | 3 | V |
| Alvará de funcionamento | U | **Londrina:** sem prazo definido, com taxa anual. **Paraná:** a validade fica presa à do licenciamento dos bombeiros | Lei PR 19.449/2018, art. 2º | 5 | T (lei estadual); P (Londrina); A (Cambé) |
| Certidão negativa federal | U, R | **180 dias** | Portaria Conjunta RFB/PGFN 1.751/2014, art. 10 | 1 | T |
| Certidão negativa trabalhista | U, R | **180 dias** | CLT, art. 642-A, §4º | 1 | T |
| Certidão estadual (Paraná) | U, R | **120 dias** (negativa); 90 (positiva com efeito de negativa) | NPF DRE 47/2022, art. 13 | 1 | T |
| Certificado de regularidade do FGTS | U, R | 30 dias | Circular da Caixa (não lida) | 1 | P |
| Certidão municipal | U, R | Não localizada | — | 1 | A |
| Certificado digital | U, R | 1 ano (A1); até 5 anos (A3) | Página oficial do serviço | 3 | P |

### A2. Sanitário

| Documento | De quem | Validade ou periodicidade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| Licença sanitária | U | **Londrina: 2 anos; pedir a renovação 60 dias antes.** Regra geral do Paraná: 12 meses, salvo regra local | Londrina: Decreto 964/2021, Anexo III (8630-5/04, alto risco) e art. 5º, §3º. PR: Decreto 5.711/2002, art. 165; Res. SESA 1.034/2020, Anexo III (odontologia = alto risco, com inspeção prévia) | 5 | T (Londrina, texto de 2021; houve alterações em 2025 e 2026 não lidas); A (Cambé) |
| Projeto Básico de Arquitetura aprovado | U | Na abertura ou reforma; parecer vale 360 dias | RDC 1.002/2025, art. 113, I; Decreto 964/2021 | 3 | T |
| **Série de Documentos de Boas Práticas** (17 itens, abaixo) | U (modelo R) | Revisão **no mínimo a cada 2 anos**; aprovada e assinada pelo responsável legal | RDC 1.002/2025, arts. 110, 111 e 113 | 5 | T |
| Ciência da equipe sobre a Série | T | A cada versão; todos assinam | RDC 1.002/2025, art. 6º, parágrafo único | 3 | T |
| PGRSS (plano de resíduos) | U | Atualização na periodicidade definida pelo responsável | RDC 222/2018, arts. 5º e 7º | 3 | T |
| Contrato e licença ambiental da coletora de resíduos | U | Conforme contrato e licença | RDC 222/2018, art. 6º, XI | 3 | T |
| Comprovantes de coleta e destinação | U | Por coleta; prazo de guarda não está na RDC 222 | Norma ambiental (não lida) | 3 | A |
| Comprovante de controle de pragas | U | **Nenhuma norma lida fixa o intervalo.** Vale o "prazo de assistência técnica" escrito no comprovante. Empresa com licença sanitária e ambiental | RDC 622/2022, arts. 5º e 19; RDC 63/2011, art. 63 | 3 | T |
| Limpeza do reservatório de água | U | **A cada 6 meses**, com registro | RDC 63/2011, art. 39, §§1º e 2º; Decreto PR 5.711/2002, art. 188, VII | 3 | T |
| Plano de monitoramento e controle da água | U | Com registros | RDC 1.002/2025, art. 113, V | 3 | T |
| Laudo de potabilidade | U | Nenhuma norma lida exige laudo do consumidor | Portaria GM/MS 888/2021 (não lida) | 1 | A |
| Plano de manutenção do ar-condicionado (PMOC) | U | Contínuo. Responsável técnico só acima de 60.000 BTU/h | Lei 13.589/2018, art. 1º; Portaria MS 3.523/1998, art. 6º | 3 | T |
| Plano de Gerenciamento de Tecnologias (equipamentos) | U | Avaliação **anual**; registros guardados 5 anos | RDC 509/2021, arts. 5º, 7º e 16; RDC 1.002, art. 131 | 3 | T |
| Manutenção e calibração da autoclave e demais equipamentos | E | Conforme o fabricante, com registro. A norma não fixa qualificação anual para autoclave de até 60 litros | RDC 1.002/2025, arts. 130 e 134 | 3 | T |
| Manutenção da incubadora de indicador biológico | E | **Anual** | RDC 1.002/2025, art. 136 | 1 | T |
| Plano anual de manutenção do prédio | U | Anual, com registros | RDC 1.002/2025, art. 113, VII | 3 | T |
| Plano anual de educação permanente | U | Anual, com registro das capacitações | RDC 1.002/2025, art. 113, III; RDC 63/2011, art. 32 | 3 | T |
| Notificação de eventos adversos | U | Mensal, até o 15º dia útil; óbito ou surto em 24 horas | RDC 1.002/2025, art. 120 | 3 | T |
| Núcleo e Plano de Segurança do Paciente | U | Obrigatório com 2 ou mais consultórios | RDC 1.002/2025, arts. 117 e 118 | 3 | T |
| *Rotina:* teste biológico da autoclave | U | **Semanal**, no primeiro ciclo do dia; integrador químico em todo ciclo | RDC 1.002/2025, arts. 89 e 90 | 3 | T |
| *Rotina:* registro de cada carga esterilizada | U | Toda carga; **guardar 5 anos** | RDC 1.002/2025, arts. 91 e 92 | 3 | T |
| *Rotina:* etiqueta e validade dos pacotes | U | 6 meses, se o serviço não validar outro prazo | RDC 1.002/2025, arts. 79 a 82 | 3 | T |

**Os 17 itens da Série de Documentos de Boas Práticas (RDC 1.002/2025, art. 113):**

1. Projeto Básico de Arquitetura aprovado pela vigilância.
2. Gestão de pessoas: cargos e funções, fichas atualizadas, comprovação de
   formação, controle de saúde ocupacional e capacitações obrigatórias.
3. Plano anual de educação permanente, com registros.
4. Contratos, licenças e qualificações dos serviços terceirizados.
5. Plano de monitoramento e controle da água, com registros.
6. Controle de vetores e pragas.
7. Plano anual de manutenção preventiva e corretiva do prédio e instalações.
8. Plano de Gerenciamento de Tecnologias em Saúde.
9. Plano de Gerenciamento de Resíduos (PGRSS).
10. Protocolo e POP de processamento dos instrumentais, com rastreabilidade.
11. Protocolo de limpeza e desinfecção de superfícies, ambientes e equipamentos.
12. Plano de Segurança do Paciente.
13. Protocolo de higiene das mãos, precauções e isolamento.
14. Protocolo de encaminhamento do profissional em acidente com perfurocortante.
15. Protocolo de atendimento e encaminhamento em urgências e emergências.
16. Plano de prevenção e controle de infecções.
17. Outros documentos exigidos pelas demais normas.

Esta lista vira o **pacote inicial de POPs e planos** da etapa DOC4: a
franqueadora escreve o modelo uma vez e cada unidade adapta e assina.

### A3. Radiologia

| Documento | De quem | Validade ou periodicidade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| Laudo de levantamento radiométrico | E | **4 anos**, ou quando mudar sala, equipamento ou processo | RDC 611/2022, art. 64; RDC 1.002/2025, art. 141 | 5 | T |
| Testes de qualidade do raio X **intraoral** (15 testes) | E | **A cada 2 anos** ou após reparo; radiação de fuga a cada 4 anos | IN 95/2021, Anexo I | 3 | T |
| Testes de qualidade do raio X **extraoral** e tomógrafo | E | **Anual** ou após reparo | IN 94/2021, Anexo I | 3 | T |
| Integridade do avental e do protetor de tireoide | E | A cada 2 anos (intraoral); anual (extraoral) | IN 95 e IN 94, Anexo I | 3 | T |
| Programa de Proteção Radiológica | U | Sem dispensa para consultório | RDC 611/2022, art. 5º; RDC 1.002, art. 146 | 3 | T |
| Programa de Garantia da Qualidade | U | Contínuo | RDC 611/2022, arts. 5º e 24 | 3 | T |
| Designação do responsável técnico da radiologia | U | Por escrito; com substituto | RDC 611/2022, art. 13 | 3 | T |
| Designação do supervisor de proteção radiológica | U | Por escrito; com substituto | RDC 611/2022, art. 14; RDC 1.002, art. 147 | 3 | T |
| Treinamento em proteção radiológica | P | **Anual**, com registro (data, carga horária, conteúdo, instrutor) | RDC 611/2022, art. 15 | 3 | T |
| Dosímetro individual | P | Troca **mensal**. Dispensado só no consultório isolado com um único aparelho intraoral e carga de até 4 mA.min por semana | RDC 611/2022, arts. 65 e 66 | 3 | T |
| Cadastro do equipamento na vigilância | E | Na instalação; mudanças informadas na renovação da licença | RDC 1.002/2025, arts. 139 e 140 | 3 | T |
| Projeto e memorial aprovados pela vigilância | U | Atualizar antes de qualquer modificação | RDC 611/2022, arts. 10 e 17 | 3 | T |
| Guarda de toda a documentação de radiologia | U | **Mínimo de 5 anos** | RDC 611/2022, art. 16 | — | T |

Na prática: clínica com **mais de um aparelho** ou com panorâmica não tem a
dispensa do dosímetro. A característica "quantos aparelhos de raio X e de que
tipo" entra na ficha da unidade (seção 3.3).

### A4. Conselho (CRO)

| Documento | De quem | Validade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| Inscrição da unidade no CRO (matriz e **cada filial**) | U | Sem validade; anuidade anual; certificado afixado em local visível | Lei 6.839/1980, art. 1º; Consolidação CFO (Res. 63/2005), arts. 87 e 116 | 5 | T |
| Indicação e declaração do responsável técnico | U + P | Até trocar. **Um dentista responde por uma só clínica.** Troca comunicada em **30 dias** | Consolidação CFO, art. 90, §§2º e 4º | 5 | T |
| Certidão de Responsabilidade Técnica da pessoa jurídica | U | **30 dias** no CRO-PR (portaria de 2007; confirmar se segue assim no sistema on-line) | Página e portaria do CRO-PR; roteiro do CFO | 5 | T |
| Relação dos profissionais da clínica, atualizada no CRO | U | A cada entrada ou saída | Consolidação CFO, art. 121, IV, "c" e §3º | 3 | T |
| Inscrição e regularidade de cada dentista | P | Anuidade anual | Consolidação CFO; roteiro do CFO | 5 | T |
| Inscrição de TSB e ASB | P | Anuidade anual | Lei 11.889/2008, art. 3º | 3 | T |
| Registro de especialidade (só anuncia a registrada) | P | Sem validade | Código de Ética (CFO-118/2012), art. 44, II | 3 | T |
| Lista de especialistas à disposição do público | U | Se a clínica divulga especialidade | Código de Ética, art. 43, §2º | 3 | T |
| Habilitação em sedação | P | Avançada: atualização a cada 2 anos | Res. CFO-295/2026 (revogou a 51/2004; parte suspensa na Justiça, não reconferido) | 3 | P |
| Laboratório de prótese parceiro inscrito no CRO | U (terceiro) | Anual | Decreto 87.689/1982, art. 4º | 3 | T |
| Publicidade com nome e número da clínica e do responsável técnico | U, R | Por peça | Código de Ética, art. 43 | 3 | T |
| Termo de uso de imagem para redes sociais | paciente | Por paciente | Res. CFO-196/2019, arts. 1º e 2º | 3 | T |
| Convênio de estágio, se houver estagiário | U | Conforme convênio | Roteiro do CFO | 1 | T |

As resoluções CFO-277/2025 e 281/2025 (classificação de ambientes), que
estavam na primeira versão deste anexo, **foram revogadas** pela CFO-291/2026.

**O que o fiscal do CRO confere (roteiro de 2026, clínica pessoa jurídica):**
fachada com nome, número do CRO e responsável técnico; inscrição da unidade;
responsável técnico regular; licença sanitária vigente (ou o protocolo);
certidão de responsabilidade técnica; prontuário preenchido; termo de
consentimento; cadastro e laudo radiométrico do raio X; registro do teste
biológico e do controle químico da autoclave; PGRSS; publicidade; dentistas
vinculados à unidade no CRO; TSB e ASB regulares; guarda do prontuário. É a
base do **dossiê de fiscalização** (seção 6.2).

### A5. Bombeiros e prédio

| Documento | De quem | Validade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| Certificado de licenciamento dos bombeiros (CLCB), da empresa | U | **12 meses; renovação anual** | NPA 001, versão 3 (Portaria 619/2026), itens 6.1.3 e 6.1.7 | 5 | T (Paraná); V (outros estados) |
| Certificado da edificação (CLECB ou CVCB) | U (imóvel) | Prazo indeterminado; perde a validade com mudança de uso, ampliação ou aumento de altura | NPA 001, itens 6.1.4 e 6.1.5 | 5 | T |
| Extintores (recarga e teste) | U | Anual; teste a cada 5 anos | Norma técnica paga (não lida); a NR-23, item 23.3.1, remete à lei estadual | 3 | P |
| Esquema elétrico atualizado | U | Manter atualizado. A regra muda em 01/06/2027 | NR-10, item 10.2.3 | 1 | T |
| Para-raios, se houver | U | Inspeção a cada 1 a 3 anos | Norma técnica paga (não lida) | 1 | P |
| Habite-se e acessibilidade | U | Sem validade | Prefeitura | 1 | V |

Não existe, no Paraná, a validade "de até 5 anos" que a primeira versão
citava como possibilidade.

### A6. Pessoas e saúde ocupacional

Clínica odontológica é **grau de risco 3** (NR-4, Anexo I, lido). Por isso
**não vale nenhuma dispensa** de pequena empresa para PGR, PCMSO ou análise
ergonômica.

| Documento | De quem | Validade ou periodicidade | Base (item) | Peso | Certeza |
|---|---|---|---|---|---|
| PGR (inclui riscos psicossociais desde 26/05/2026) | U | Revisão **a cada 2 anos** ou quando mudar; histórico guardado **20 anos** | NR-1, itens 1.5.4.4.6, 1.5.3.1.4 e 1.5.7.3.3.1 | 3 | T |
| PCMSO e relatório analítico | U | Relatório **anual** (simplificado até 10 empregados) | NR-7, itens 7.6.2 e 7.6.6 | 3 | T |
| ASO | T | Periódico **anual** para quem está exposto a risco (toda a equipe clínica); a cada 2 anos para os demais. Prontuário guardado 20 anos após a saída | NR-7, itens 7.5.8, 7.5.19 e 7.6.1.1 | 3 | T |
| Vacinação (tétano, difteria, hepatite B e as do PCMSO) | T | Conforme esquema; guardar o documento de recusa | NR-32, itens 32.2.4.17.1 e 32.2.4.17.5 | 3 | T |
| Capacitação NR-32 | T | Antes de começar e de forma continuada (sem intervalo fixo), com registro | NR-32, itens 32.2.4.9 e 32.2.4.9.2 | 3 | T |
| Instruções escritas de rotina, entregues com recibo | T | Na admissão e a cada mudança | NR-32, item 32.2.4.10 | 3 | T |
| Plano de prevenção com perfurocortantes | U | Avaliação **anual** | NR-32, item 32.2.4.16 e Anexo III, 10.1 | 3 | T |
| Plano de Proteção Radiológica aprovado pela vigilância | U | Dentro da vigência | NR-32, item 32.4.2 | 3 | T |
| Registro de entrega de EPI | T | Por entrega | NR-6, item 6.5.1, "d" | 1 | T |
| Nomeado da CIPA (até 19 empregados) | U | Nomeação **anual**; treinamento de 16 horas | NR-5, itens 5.4.13, 5.4.14 e 5.7.4 | 1 | T |
| Avaliação ergonômica preliminar | U | Registrada; junto com o PGR | NR-17, item 17.3.1 | 1 | T |
| LTCAT | U | Sem validade; manter atualizado | Lei 8.213/1991, art. 58 | 3 | T |
| PPP eletrônico (eSocial) | T | Contínuo, desde 01/2023 | Cartilha oficial (portaria não lida) | 3 | P |
| Contrato de trabalho | T | Conforme contrato | CLT | 3 | P |
| Contrato com dentista (PJ, autônomo, parceria) | P | Conforme contrato | Código Civil | 3 | P |

### A7. Privacidade (LGPD) e prontuário

| Documento | De quem | Validade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| Registro das operações de tratamento | R, U | Contínuo | LGPD, art. 37 | 3 | T |
| Ato de indicação do encarregado e do substituto | R | Documento escrito, datado e assinado; identidade publicada no site | LGPD, art. 41; Res. ANPD 18/2024, arts. 3º, 4º, 8º e 9º | 3 | T |
| Política e aviso de privacidade | R, U | Revisão anual (prática) | LGPD, arts. 9º e 41 | 3 | P |
| Contratos com operadores de dados | R, U | Conforme contrato | LGPD, art. 39 | 3 | T |
| Registro de incidentes (mesmo os não comunicados) | R | Guardar **5 anos**; comunicar em 3 dias úteis | Res. ANPD 15/2024, arts. 6º, 9º e 10 | 3 | T |
| Relatório de impacto | R | Só se a ANPD pedir | LGPD, art. 38 | 1 | T |
| Política de retenção e descarte | R | Revisão anual (prática) | LGPD, arts. 15 e 16 | 1 | T |
| Prontuário do paciente | paciente | Guarda mínima de **20 anos** do último registro; elaboração obrigatória | Lei 13.787/2018, art. 6º; Código de Ética, art. 17 | — | T |

Documentos do paciente (seção 9, Grupo 3), com a base conferida:

- **Consentimento:** iniciar tratamento sem ele é infração ética (Código de
  Ética, art. 11, X). O código não exige forma escrita; o roteiro do fiscal
  pede o termo.
- **Orçamento:** discriminado, com validade de 10 dias salvo outra
  estipulação (CDC, art. 40).
- **Cópia do prontuário:** negar é infração (Código de Ética, art. 18, I).
- **Receita:** legível, sem abreviação, com nome e endereço do paciente, modo
  de usar, data, assinatura e número do conselho (Lei 5.991/1973, art. 35).
  Antimicrobiano: 2 vias, válida por 10 dias (RDC 471/2021; IN 360/2025).
- **Assinatura eletrônica:** contrato particular vale com o meio aceito pelas
  partes (MP 2.200-2, art. 10, §2º). Receita e documento de profissional de
  saúde pedem assinatura avançada ou qualificada (Lei 14.063/2020, art. 14).

### A8. Franquia

| Documento | De quem | Validade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| COF (Circular de Oferta de Franquia), 23 itens | R | **A lei não manda atualizar todo ano.** A atualização decorre do conteúdo: balanços dos 2 últimos exercícios, ações judiciais, lista de franqueados e dos que saíram em 24 meses, situação da marca, modelo do contrato | Lei 13.966/2019, art. 2º, incisos I a XXIII | 5 | T |
| Recibo datado de entrega da COF | F | **No mínimo 10 dias antes** de assinar contrato ou pré-contrato ou de pagar qualquer taxa. Sem isso, o franqueado pode anular e pedir tudo de volta | Lei 13.966/2019, art. 2º, §§1º e 2º | 5 | T |
| Pré-contrato | F | Conforme prazo | Lei 13.966/2019, art. 2º, XVI | 3 | T |
| Contrato de franquia e aditivos | F | Prazo do contrato; em português | Lei 13.966/2019, arts. 2º, XXII, e 7º | 5 | T |
| Registro da marca no INPI | R | **10 anos**; pedir a prorrogação no último ano (ou em até 6 meses depois, pagando a mais). Sem uso por 5 anos, pode caducar | Lei 9.279/1996, arts. 133 e 143 | 5 | T |
| Registro do contrato de franquia no INPI | R | Necessário para valer contra terceiros | Lei 9.279/1996, art. 211 | 1 | T |
| Locação ou sublocação do ponto | U | Prazo do contrato. **Ação renovatória: entre 1 ano e 6 meses antes do fim** | Lei 8.245/1991, art. 51, §5º; Lei 13.966/2019, art. 3º | 3 | T |
| Anexo de proteção de dados | F | Com o contrato | LGPD, art. 39 | 3 | P |
| Termo de autorização da conta Asaas | F | Sem validade | Contrato; Asaas (AP184) | 3 | — |
| Manuais de operação | R → U | Versão em vigor | Lei 13.966/2019, art. 2º, XIII, "f" | 3 | T |
| Termo de confidencialidade | F, equipe-chave | Vigência e prazo posterior | Lei 13.966/2019, art. 2º, XV | 3 | T |
| Contrato com parceiro (ex.: RisLife) | R | Prazo do contrato | Contrato (AP184) | 3 | — |
| Seguros; relatório de supervisão de campo | U | Anual | Contrato | 1 | prática |

Dois alertas viram regra do sistema na etapa DOC6: o **prazo dos 10 dias da
COF** (o sistema guarda a data de entrega e não deixa registrar assinatura ou
pagamento antes) e a **janela da ação renovatória** da locação (alerta 14
meses antes do fim do contrato).

### A9. Outros

| Documento | De quem | Validade | Base (artigo) | Peso | Certeza |
|---|---|---|---|---|---|
| Cadastro no CNES | U | Sem validade; manter atualizado. Obrigatório mesmo sem SUS e **antes** das licenças | Portaria GM/MS 1.646/2015, arts. 2º e 4º | 3 | T |
| Contrato com laboratório de prótese | U | Conforme contrato; o laboratório registra cada serviço | RDC 1.002/2025, arts. 157 a 181 | 3 | T |
| Contratos de terceirizados, com licenças e qualificações | U | Conforme contrato | RDC 1.002/2025, art. 113, IV | 3 | T |
| Amálgama só em cápsula | U | Permanente | RDC 879/2024, art. 1º (revogou a RDC 173/2017) | 1 | T |
| ECAD (som ou TV na recepção) | U | Mensal | Lei 9.610/1998, art. 68, §3º (cita "clínicas") | 1 | T |
| Seguro de responsabilidade civil profissional | P, U | Anual | Não obrigatório | 1 | prática |
| Licença ou dispensa ambiental | U | Varia | Órgão estadual (não lido) | 1 | A |
| Licença de letreiro | U | Varia | Prefeitura | 1 | V |

### A10. O que varia por lugar (nasce configurável)

Licença sanitária (validade, antecedência da renovação e anexos) · alvará ·
bombeiros (nome do documento, validade) · forma e validade da certidão do CRO
· intervalo do controle de pragas · laudo de potabilidade · cadastro do raio X
· comprovantes de resíduos e licença ambiental · letreiro · validade das
certidões estaduais e municipais · convenção coletiva.

### A11. Conteúdo da rede (famílias B e C) — lista inicial sugerida

- **Cultura:** manifesto cultural, regimento interno, código de conduta.
- **Cartilhas:** integração do Risartano, atendimento, biossegurança, LGPD para
  a equipe, uso do sistema.
- **POPs e planos:** os 17 itens do art. 113 da RDC 1.002/2025 (A2), mais
  radioproteção, recepção e agendamento, abertura e fechamento da unidade.
- **Orientações ao paciente:** pré e pós-operatório por procedimento, higiene
  bucal, uso de aparelho, cuidados com prótese e implante.
- **Modelos de contrato:** prestação de serviços odontológicos, TCLE por
  procedimento, uso de imagem, franquia, pré-contrato, confidencialidade,
  parceria, prestação de serviços (fornecedor), dentista parceiro, laboratório
  de prótese, adesão empresarial.

### A12. O que continua em aberto

| Ponto | Por que ficou em aberto | Quem resolve |
|---|---|---|
| **Cambé**: validade da licença sanitária e do alvará | A prefeitura não publica a norma; o site de leis municipais bloqueia leitura automática | Perguntar à Vigilância Sanitária de Cambé. Na falta de regra local, vale a estadual (12 meses) |
| **Londrina**: se os anexos do Decreto 964/2021 mudaram a validade em 2025 ou 2026 | Li o texto original de 2021 | Conferir na licença atual da unidade |
| Certidão municipal de Londrina e Cambé | Prazo não localizado | Ler na própria certidão |
| Certidão do CRO-PR: se os 30 dias seguem valendo | A portaria lida é de 2007 | Perguntar ao CRO-PR |
| Laudo de potabilidade | A Portaria 888/2021 não abriu; nenhuma norma lida exige o laudo | Responsável técnico / vigilância local |
| Intervalo do controle de pragas | Nenhuma norma lida fixa | Definir um padrão da rede (sugestão: o prazo do certificado, no máximo 6 meses) |
| Guarda dos comprovantes de coleta de resíduos | Não está na RDC 222; norma ambiental não lida | Empresa coletora / contador |
| Extintores e para-raios | Normas técnicas pagas | Empresa de manutenção |
| FGTS (30 dias) e PPP eletrônico | Só fonte secundária | Contador |
| Se o dentista pode ser, sozinho, responsável legal, técnico e supervisor de radiologia | A norma não proíbe nem autoriza | Vigilância local |
| Se o atestado odontológico eletrônico exige assinatura qualificada | A lei fala em "atestados médicos" | Jurídico |
| Se a rede é "larga escala" para a LGPD | A norma não dá número | Jurídico |
| Situação judicial da RDC 1.002 e das resoluções do CFO de sedação e harmonização | Li só a nota do CFO | Jurídico |

---

## Fontes da pesquisa

Textos baixados e lidos em 15/12/2026.

- **ANVISA** (portal de legislação, anvisalegis.datalegis.net): RDC 1.002/2025,
  611/2022, 63/2011, 622/2022, 222/2018, 509/2021, 879/2024, 15/2012,
  471/2021; IN 94 e 95/2021. Cópia da RDC 1.002 no CRO-PR
  (cropr.org.br/uploads/arquivo/2025-12-16-rdc-1002-anvisa-boas-praticas.pdf).
- **Ministério do Trabalho** (gov.br/trabalho-e-emprego, "normas
  regulamentadoras vigentes"): NR-1, 4, 5, 6, 7, 10, 17, 23 e 32.
- **Câmara dos Deputados** (www2.camara.leg.br/legin): Leis 13.966/2019,
  9.279/1996, 8.245/1991, 13.709/2018, 13.787/2018, 8.078/1990, 5.991/1973,
  5.081/1966, 14.063/2020, 6.839/1980, 11.889/2008, 13.589/2018, 8.213/1991,
  9.610/1998; CLT; Decreto 87.689/1982; MP 2.200-2.
- **CFO** (sistemas.cfo.org.br e website.cfo.org.br): Resoluções 196/2019,
  286/2026, 291/2026 e 295/2026; roteiro de inspeção de clínica pessoa
  jurídica (Anexo III, 2026); nota sobre a liminar da RDC 1.002. Consolidação
  das Normas (Res. 63/2005) e Código de Ética (Res. 118/2012) em espelho
  (legisweb.com.br).
- **CRO-PR** (cropr.org.br): páginas de certidões, responsabilidade técnica e
  pré-cadastro de pessoa jurídica.
- **Paraná** (saude.pr.gov.br, bombeiros.pr.gov.br): Res. SESA 1.034/2020;
  Código de Saúde (Decreto 5.711/2002); NPA 001 versão 3 (Portaria 619/2026).
  Lei 19.449/2018 e NPF DRE 47/2022 em espelho.
- **Londrina** (portal.londrina.pr.gov.br): Decreto 964/2021, Jornal Oficial
  nº 4431.
- **ANPD** (gov.br/anpd e espelho): Resoluções 2/2022, 15/2024 e 18/2024.
- Portaria GM/MS 1.646/2015 (cópia em gov.br/ans); Portaria MS 3.523/1998 e
  Portaria Conjunta RFB/PGFN 1.751/2014 em espelho.
