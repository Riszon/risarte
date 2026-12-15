# Módulo Documentos — plano para aprovação

**Situação:** plano. Nenhum código foi escrito. Nada começa sem a aprovação do dono.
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
| **DOC0** | Decisões da seção 12 fechadas; **lista de referência validada** (Anexo A em planilha, para o dono conferir com contador, responsável técnico e jurídico) | Aprovar o catálogo antes de virar sistema |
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

## 12. Decisões que dependem do dono

| # | Decisão | Recomendação |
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

- **A pesquisa das normas não leu os textos oficiais na íntegra.** O acesso aos
  sites do governo, do CFO e da Vigilância do Paraná foi bloqueado pela rede
  desta sessão; o que há veio de trechos de busca e de conhecimento geral. Por
  isso o Anexo A marca o grau de certeza de cada linha e **a DOC0 existe para o
  dono validar a lista com os profissionais dele antes de virar regra**.
- **A validade muda por município.** A de Londrina (1 a 5 anos, conforme o
  risco) não foi confirmada para odontologia; a de Cambé não foi encontrada.
  O sistema nasce com isso configurável.
- **O módulo não substitui o contador, o responsável técnico nem o jurídico.**
  Ele organiza e cobra; quem diz o que é exigido são eles.
- **Leitura automática da validade do documento** (por inteligência
  artificial) fica fora deste plano. Errar uma data de licença é pior que
  digitá-la; a conferência por uma segunda pessoa cobre o risco.
- **Assinatura**: os contratos novos usam a ZapSign que já está contratada; o
  consumo do plano aumenta.

### Achados da pesquisa que pedem atenção agora (fora do sistema)

1. **RDC 1.002/2025 da ANVISA** (Boas Práticas para serviços odontológicos,
   publicada em 16/12/2025). A existência da norma está confirmada. Fontes
   secundárias dizem que o prazo de adequação dos serviços já existentes era de
   360 dias, o que daria **11/12/2026**. Não foi possível ler o texto oficial.
   Vale o dono confirmar com o responsável técnico se Cambé e Londrina estão
   adequadas. A norma exige uma "Série de Documentos de Boas Práticas", que é
   exatamente o que as etapas DOC1 e DOC4 organizam.
2. **Roteiros de inspeção do CFO de 2026** (clínica pessoa jurídica): conferem
   a inscrição da unidade no CRO e o responsável técnico "regular e
   atualizado". Hoje o sistema não guarda nenhum dos dois.
3. **NR-1**: desde 26/05/2026 o PGR inclui riscos psicossociais.

---

## Anexo A — Lista de referência dos documentos

Base do checklist inicial. **Rascunho para validação na DOC0.**

Certeza: **C** confirmado em trecho de fonte oficial · **S** só fonte
secundária · **M** conhecimento geral, não reconferido · **V** varia por
município ou estado.
De quem: **U** unidade · **P** profissional · **R** rede/franqueadora ·
**F** franqueado · **T** trabalhador · **E** equipamento.
Peso sugerido: 5, 3 ou 1 (seção 6.1).

### A1. Societário e fiscal

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| Contrato social e alterações | U, R | Sem validade; nova versão a cada alteração | Código Civil | 3 | M |
| Cartão CNPJ | U, R | Sem validade | Receita Federal | 3 | M |
| Inscrição municipal | U | Sem validade | Lei municipal | 3 | V |
| Alvará de localização e funcionamento | U | Varia (anual ou indeterminado) | Lei municipal; Lei 13.874/2019 | 5 | V |
| Certidão negativa federal | U, R | 180 dias | Receita/PGFN | 1 | M |
| Certificado de regularidade do FGTS | U, R | 30 dias | Lei 8.036/1990 | 1 | M |
| Certidão negativa trabalhista | U, R | 180 dias | Lei 12.440/2011 | 1 | M |
| Certidões estadual e municipal | U, R | 30 a 180 dias | Local | 1 | V |
| Certificado digital | U, R | 1 a 3 anos | ICP-Brasil | 3 | M |

### A2. Sanitário

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| Licença sanitária | U | Londrina: 1 a 5 anos conforme o risco; varia | Lei 6.437/1977; RDC 1.002/2025; PR: Res. SESA 1.034/2020 e 750/2026 | 5 | V |
| Projeto arquitetônico aprovado | U | Na abertura ou reforma | RDC 50/2002 | 3 | M |
| Série de Documentos de Boas Práticas | U (modelo R) | Revisão periódica | RDC 1.002/2025 | 3 | C |
| PGRSS (plano de resíduos) | U | Revisão anual (prática) | RDC 222/2018 | 3 | M |
| Contrato com a coletora de resíduos + licença dela | U | Conforme contrato | RDC 222/2018 | 3 | M |
| Comprovantes de coleta e destinação | U | Por coleta; guardar 5 anos | Portaria MMA 280/2020 | 3 | M |
| Certificado de controle de pragas | U | 3 a 6 meses (vale o certificado) | RDC 622/2022 | 3 | S, V |
| Certificado de limpeza da caixa d'água | U | 6 meses | RDC 63/2011 | 3 | M |
| Laudo de potabilidade da água | U | 6 a 12 meses | Portaria GM/MS 888/2021 + Vigilância local | 1 | V |
| Plano de manutenção do ar-condicionado (PMOC) | U | Anual | Lei 13.589/2018 | 3 | M |
| Qualificação e manutenção da autoclave | E | Anual (prática) | RDC 1.002/2025; RDC 509/2021 | 3 | S |
| Manutenção e calibração de equipamentos | E | Anual ou conforme fabricante | RDC 509/2021 | 3 | M |
| *Rotina:* teste biológico da autoclave | U | Semanal | RDC 1.002/2025 | 3 | S |
| *Rotina:* temperatura da geladeira | U | Diária | RDC 63/2011 | 1 | M |

### A3. Radiologia

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| Levantamento radiométrico | E | 4 anos ou após mudança | RDC 611/2022; IN 94 e 95/2021 | 5 | C |
| Testes de aceitação e constância | E | Intraoral: 2 anos (parcial) | IN 95/2021; IN 94/2021 | 3 | C parcial |
| Programa de proteção radiológica e memorial | U | Atualizar a cada mudança | RDC 611/2022 | 3 | M |
| Designação do responsável e do supervisor | U | Até trocar | RDC 611/2022 | 3 | M |
| Treinamento em proteção radiológica | P | Anual | RDC 611/2022 | 3 | M |
| Dosimetria individual | P | Mensal, se exigida | RDC 611/2022 | 3 | V |
| Cadastro do equipamento na Vigilância | E | Na instalação ou troca | Local | 3 | V |

### A4. Conselho (CRO)

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| Inscrição da unidade no CRO | U | Sem validade; anuidade anual | Lei 6.839/1980; Res. CFO-63/2005 | 5 | C |
| Certidão de regularidade da unidade | U | Anual | CRO | 5 | M, V |
| Termo de responsável técnico | U + P | Até trocar | Código de Ética (CFO-118/2012) | 5 | C |
| Inscrição e regularidade de cada dentista | P | Anual | Lei 5.081/1966 | 5 | M |
| Inscrição de TSB e ASB | P | Anual | Lei 11.889/2008 | 3 | M |
| Registro de especialidade | P | Sem validade | Consolidação CFO | 3 | M |
| Habilitações (sedação, harmonização) | P | Sem validade | CFO-51/2004; CFO-295/2026; CFO-286/2026 | 3 | misto |
| Classificação do ambiente | U | Na abertura ou mudança | CFO-277/2025 e 281/2025 | 3 | C |
| Laboratório de prótese parceiro inscrito no CRO | U (terceiro) | Anual | Lei 6.710/1979 | 3 | M |

### A5. Bombeiros e prédio

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| Licenciamento dos Bombeiros | U | Paraná: 12 meses; outros estados: 1 a 5 anos | Lei 13.425/2017; PR: Lei 22.206/2024 | 5 | C (PR), V |
| Extintores (recarga e teste) | U | Anual; teste a cada 5 anos | NBR 12962; NR-23 | 3 | M |
| Treinamento de brigada | U | Anual | NR-23 | 1 | M, V |
| Laudo elétrico; para-raios, se houver | U | Varia; para-raios anual | NBR 5410; NBR 5419 | 1 | M, V |
| Habite-se | U | Sem validade | Prefeitura | 3 | V |
| Acessibilidade | U | Na abertura ou reforma | Lei 13.146/2015; NBR 9050 | 1 | M |

### A6. Pessoas e saúde ocupacional

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| PGR (inclui riscos psicossociais) | U | 2 anos ou a cada mudança | NR-1 | 3 | C, M |
| PCMSO | U | Anual | NR-7 | 3 | M |
| ASO (admissional, periódico, demissional) | T | Periódico anual | NR-7 | 3 | M |
| LTCAT | U | A cada mudança | Lei 8.213/1991 | 3 | M |
| Fichas de EPI | T | Por entrega | NR-6 | 1 | M |
| Vacinação (hepatite B, tétano e outras) | T | Conforme esquema | NR-32 | 3 | M |
| Treinamento NR-32 | T | Anual (prática) | NR-32 | 3 | M |
| Plano de prevenção com perfurocortantes | U | Revisão anual | NR-32 | 3 | M |
| CIPA ou designado | U | Anual | NR-5 | 1 | M |
| Contrato de trabalho | T | Conforme contrato | CLT | 3 | M |
| Contrato com dentista (PJ, autônomo, parceria) | P | Conforme contrato | Código Civil | 3 | M |

### A7. Privacidade (LGPD) e prontuário

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| Política e aviso de privacidade | R, U | Revisão anual | Lei 13.709/2018 | 3 | M |
| Registro das operações de tratamento | R, U | Contínuo | LGPD art. 37 | 3 | M |
| Nomeação do encarregado | R | Sem validade | LGPD art. 41 | 3 | C parcial |
| Contratos com operadores de dados | R, U | Conforme contrato | LGPD art. 39 | 3 | M |
| Plano de resposta a incidentes | R | Revisão anual | LGPD art. 48 | 1 | M |
| Política de retenção e descarte | R | Revisão anual | LGPD; Lei 13.787/2018 | 1 | M |
| Prontuário (guarda mínima de 20 anos) | paciente | — | Lei 13.787/2018 | — | C |

Contrato de prestação, TCLE, uso de imagem, orçamento assinado, receitas e
atestados são documentos do paciente (seção 9, Grupo 3).

### A8. Franquia

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| COF (Circular de Oferta de Franquia) | R | Atualização anual (prática); entregar 10 dias antes | Lei 13.966/2019, art. 2º | 5 | C, M |
| Recibo datado de entrega da COF | F | Permanente | Lei 13.966/2019 | 5 | C |
| Pré-contrato | F | Conforme prazo | Lei 13.966/2019 | 3 | M |
| Contrato de franquia e aditivos | F | Prazo do contrato | Lei 13.966/2019 | 5 | M |
| Anexo de proteção de dados | F | Com o contrato | LGPD | 3 | — |
| Termo de autorização da conta Asaas | F | Sem validade | Contrato; Asaas | 3 | — |
| Registro da marca no INPI | R | 10 anos | Lei 9.279/1996 | 5 | M |
| Manuais de operação | R → U | Versão em vigor | Lei 13.966/2019 | 3 | M |
| Termo de confidencialidade | F, equipe-chave | Vigência + prazo posterior | Contrato | 3 | M |
| Locação ou sublocação do ponto | U | Prazo; janela da ação renovatória | Lei 8.245/1991 | 3 | M |
| Seguros | U | Anual | Contrato | 1 | prática |
| Relatório de supervisão de campo | U | Semestral ou anual | Contrato | 1 | prática |
| Contrato com parceiro (ex.: RisLife) | R | Prazo do contrato | Contrato | 3 | — |

### A9. Outros

| Documento | De quem | Validade típica | Base | Peso | Certeza |
|---|---|---|---|---|---|
| Cadastro no CNES | U | Sem validade; manter atualizado | Portaria 1.646/2015 | 3 | S |
| Seguro de responsabilidade civil profissional | P, U | Anual | Não obrigatório | 1 | prática |
| Contrato com laboratório de prótese | U | Conforme contrato | RDC 1.002/2025 | 3 | M |
| Contratos de manutenção | U | Conforme contrato | RDC 509/2021 | 1 | M |
| Licença ou dispensa ambiental | U | Varia | Órgão estadual ou municipal | 1 | V |
| Licença de letreiro e publicidade | U | Varia | Prefeitura | 1 | V |
| ECAD (som ambiente) | U | Mensal | Lei 9.610/1998 | 1 | M |
| Gases medicinais (fornecedor, habilitação) | U, P | Conforme contrato | RDC 1.002/2025; CFO-295/2026 | 3 | M, C |

### A10. O que varia por lugar (nasce configurável)

Licença sanitária (validade e anexos) · alvará · bombeiros (nome, validade,
brigada) · forma da certidão do CRO · periodicidade de dedetização · laudo de
potabilidade · dosimetria em raio X intraoral · cadastro do raio X ·
manifesto de resíduos e licença ambiental · letreiro · laudo elétrico e
habite-se · convenção coletiva · validade das certidões estaduais e municipais.

### A11. Conteúdo da rede (famílias B e C) — lista inicial sugerida

- **Cultura:** manifesto cultural, regimento interno, código de conduta.
- **Cartilhas:** integração do Risartano, atendimento, biossegurança, LGPD para
  a equipe, uso do sistema.
- **POPs:** higienização das mãos, limpeza e desinfecção de superfícies,
  processamento e esterilização de instrumentais, limpeza do equipo e das
  linhas d'água, descarte de resíduos, acidente com material biológico,
  paramentação e EPI, radioproteção, recepção e agendamento, abertura e
  fechamento da unidade, urgências médicas no consultório.
- **Orientações ao paciente:** pré e pós-operatório por procedimento, higiene
  bucal, uso de aparelho, cuidados com prótese e implante.
- **Modelos de contrato:** prestação de serviços odontológicos, TCLE por
  procedimento, uso de imagem, franquia, pré-contrato, confidencialidade,
  parceria, prestação de serviços (fornecedor), dentista parceiro, laboratório
  de prótese, adesão empresarial.

---

## Fontes da pesquisa

Endereços devolvidos pela busca; **nenhum foi aberto na íntegra** (seção 13).

- RDC 1.002/2025: legisweb.com.br/legislacao/?id=487860 · cropr.org.br (PDF de 16/12/2025) · Perguntas e Respostas da ANVISA (gov.br/anvisa)
- RDC 611/2022 e IN 94 e 95/2021 (radiologia): antigo.anvisa.gov.br · cbr.org.br
- RDC 622/2022 (controle de pragas): ses.sp.bvs.br
- Paraná, licenciamento sanitário: saude.pr.gov.br (Res. SESA 1.034/2020) · legisweb.com.br/legislacao/?id=497465 (Res. SESA 750/2026)
- Londrina: servicos.londrina.pr.gov.br/Servico/Details/477
- Bombeiros do Paraná: bombeiros.pr.gov.br (NPA 001, Portaria 199/2026) · parana.pr.gov.br/servicos
- CFO: roteiro de inspeção de clínica pessoa jurídica (website.cfo.org.br, 2026) · Resoluções CFO-277/2025, 286/2026 e 295/2026
- Lei 13.966/2019 (franquias) e Lei 13.787/2018 (prontuário): planalto.gov.br
- NR-1: gov.br/trabalho-e-emprego (Perguntas e Respostas, maio/2026)
