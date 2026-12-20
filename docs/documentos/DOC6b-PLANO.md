# DOC6b — Modelos e assinatura (plano para aprovação)

Escrito em 19/12/2026. **Aprovado pelo dono em 20/12/2026 (K1 a K14 como recomendado).** Detalha a seção 9 do `DOC6-PLANO.md` (decisões J13 e
J14, já aprovadas). Decisões a aprovar: **K1 a K14**.

Proposta de entrega em duas partes, como nas etapas anteriores (K14):

| Parte | Migração | Versão | O dono passa a poder |
|---|---|---|---|
| **DOC6b1 — Os modelos** | 5010 | Documentos 0.9.0 | Escrever no sistema os modelos da franquia e da parceria, com versão, revisão e aprovação |
| **DOC6b2 — O envio pela ZapSign** | 5011 | Documentos 0.10.0 | Mandar o modelo aprovado para o franqueado ou o parceiro assinar; assinado, ele entra sozinho no documento |

---

## 1. O que existe hoje

Conferido no código e no banco de treino em 19/12/2026.

- **A assinatura digital já gera o PDF a partir de um modelo com
  `{{campos}}`** (`signature_templates`, formato: abertura, cláusulas e
  fecho), escolhe quem assina pela Risarte (titular, papel ou quem envia),
  põe 0 a 2 testemunhas, manda para a ZapSign e recebe o retorno.
- **Mas só para dois públicos:** paciente (`patient`) e empresa do
  Empresarial (`company`). Os 5 modelos de hoje são esses (contrato de
  prestação, TCLE, orçamento, autorização de imagem, adesão empresarial).
- **O modelo de assinatura NÃO tem versão.** Editar troca o texto no lugar;
  não fica registrado qual texto cada pessoa assinou, a não ser pelo PDF.
- **O efeito de "assinado" já existe por gatilho** no Empresarial (1038: o
  selo do contrato no lead) e na venda direta (0415). É o mesmo caminho que a
  franquia vai usar.
- **O PDF assinado só existe depois que o servidor o baixa** da ZapSign
  (`webhook-apply.ts`, que grava `signed_pdf_path` no balde de assinaturas). O
  módulo Documentos guarda os arquivos em outro balde (`documentos`).
- **O processo do franqueado (`FQ-`, DOC6a)** tem nome, CPF/CNPJ, e-mail,
  celular e cidade. **Não tem a qualificação** que um contrato pede
  (endereço, estado civil, profissão, RG; na empresa, quem a representa).
- **A unidade e a franqueadora** já têm razão social, CNPJ e endereço no
  cadastro (`clinics`). **O parceiro** está no cadastro de fornecedores, com
  razão social, CNPJ e endereço.
- **O contrato com parceiro (FRA-12) é um documento só por unidade.** Com mais
  de um parceiro (RisLife e outros), cada um precisa do seu.
- **Os POPs (DOC4) já têm** versão, revisão e a regra "quem escreveu não
  aprova". O desenho dos modelos segue o mesmo.

---

## 2. Os modelos (DOC6b1)

- **Onde moram (K1):** no módulo de assinatura, que já sabe montar o PDF e
  falar com a ZapSign. Ganham dois públicos novos, **franqueado** e
  **parceiro**, e cada modelo fica ligado ao tipo de documento (FRA-03,
  FRA-04…). Os modelos de paciente e de empresa continuam como estão até a
  DOC7.
- **Versões:** cada modelo tem versões numeradas. Só a versão **publicada**
  pode ser enviada. Escrever uma versão nova não mexe na publicada até a
  aprovação. Versão antiga nunca se apaga.
- **Os modelos que nascem (K2):** recibo de entrega da COF (FRA-02),
  pré-contrato (FRA-03), contrato de franquia (FRA-04), anexo de proteção de
  dados (FRA-08), termo do Asaas (FRA-09), confidencialidade (FRA-11) e
  parceria (FRA-12). Nascem **em rascunho, só com o esqueleto** (títulos e
  campos). **O sistema não escreve cláusula jurídica:** o texto é do dono e do
  jurídico, e nenhum modelo sai sem ser publicado.
- **Escrever, revisar e aprovar (K3):** duas permissões novas, "Escrever
  modelos de contrato" e "Aprovar modelos de contrato", nascendo sem papel (só
  o Admin Master até o dono liberar). **Quem escreveu ou editou a versão não a
  aprova**, como nos POPs. A aprovação pode devolver a versão com orientação.
- **Ao publicar, quem aprova diz se a mudança exige nova assinatura** (J14).
  Correção de digitação não exige.
- **Os campos que o sistema preenche:**
  - **Franqueadora:** razão social, CNPJ e endereço.
  - **Unidade**, quando já existe: nome, razão social, CNPJ e endereço.
  - **Franqueado:** nome, CPF ou CNPJ e a **qualificação** (K4).
  - **Parceiro:** razão social, CNPJ e endereço, do cadastro de fornecedores.
  - **Datas:** a data de hoje por extenso e a cidade.
- **Os campos que o sistema não sabe (K5):** taxa de franquia, prazo,
  território e afins. O modelo declara esses campos (nome e rótulo), quem
  envia preenche na hora, e o valor fica gravado junto do envio. Nada é
  inventado: campo vazio impede o envio.
- **A qualificação do franqueado (K4):** a ficha `FQ-` ganha o bloco
  "Qualificação".
  - Pessoa: nacionalidade, estado civil, profissão, RG e endereço.
  - Empresa: razão social, endereço e o representante legal (nome, CPF e
    cargo).
  - O envio recusa se faltar um campo que o modelo usa, dizendo qual.
- **A tela:** Documentos → **Modelos de contrato**, com a lista, a versão
  publicada, o rascunho em andamento, a aprovação e o histórico. O editor é o
  mesmo dos modelos de assinatura de hoje, com a pré-visualização dos campos
  preenchidos por um exemplo.

---

## 3. O envio pela ZapSign (DOC6b2)

- **De onde se envia:** da ficha do franqueado, na linha de cada documento
  que tem modelo publicado (botão "Enviar para assinar"); e, para a parceria,
  da ficha do parceiro na lista da Franquia.
- **Quem envia (K13):** quem tem "Gerir franqueados e implantação" (J12). Não
  há permissão nova de envio.
- **Quem assina (K6):**
  - **o franqueado**, ou o representante legal se for empresa;
  - **a Risarte**, pelo titular, ou pelo papel que o modelo disser;
  - **as testemunhas:** 0 a 2, como o modelo disser. No contrato e no
    pré-contrato, 2, escolhidas no envio entre a equipe da franqueadora.
  - Na parceria, o representante do parceiro é digitado no envio, com nome,
    CPF e e-mail.
- **A autenticação (K7):** forte no contrato e no pré-contrato; simples nos
  demais.
- **A trava dos 10 dias também no envio (K9):** pré-contrato e contrato só
  saem a partir da entrega da COF + 10 dias, e só com a COF entregue. Sem
  isso, a assinatura chegaria e a data não poderia ser gravada (a trava da
  DOC6a está no banco).
- **Assinado por todos (K8):**
  - o PDF assinado entra como **versão do documento, já aceita**, sem passar
    pela conferência, gravando **qual versão do modelo** foi assinada e o
    número do envio (`ASS-`);
  - os dados do contrato (início, fim, renovação, contraparte) vêm do envio;
  - **a data das assinaturas preenche o processo** quando ele está vazio: o
    recibo preenche a entrega da COF, o pré-contrato e o contrato preenchem as
    datas deles;
  - o termo do Asaas aceito já preenche a Central (DOC6a);
  - quem enviou recebe o aviso.
- **Quem vê o envio (K11):** o pacote de assinatura da franquia segue o
  **sigilo do documento** (Restrito ou Só franqueadora), e não toda a equipe
  que vê assinaturas. Hoje quem vê assinaturas na franqueadora veria o
  contrato de franquia.
- **A parceria (K10):** o FRA-12 passa a ser **um documento por parceiro**
  (um fornecedor do cadastro), cada um com o seu contrato e a sua vigência. A
  linha da franqueadora mostra quantos estão vigentes. O documento que já
  existir hoje fica como está.
- **Modelo publicado de novo, com "exige nova assinatura" (K12, J14
  detalhada):**
  - a tela do modelo lista quem assinou a versão anterior;
  - cada um desses documentos mostra "nova versão do modelo para assinar" e
    conta como pendente na nota;
  - **o contrato antigo continua no histórico e na biblioteca** até o novo
    ser assinado: contrato muda com o acordo das duas partes, e o sistema não
    finge que o antigo deixou de valer;
  - **o sistema não envia sozinho:** cada linha tem "Enviar a versão N".

---

## 4. O que fica de fora

- **Os modelos que já existem** (contrato do paciente, TCLE, orçamento,
  autorização de imagem, adesão do Empresarial) continuam como estão: a DOC7
  traz os modelos para o módulo.
- **Os contratos de prestador** (CON-01, CON-02, coleta de resíduos etc.)
  seguem enviados como arquivo, com a vigência da DOC6a.
- **A cobrança da taxa de franquia** não entra; o valor só aparece no texto,
  como campo do envio.

---

## 5. Riscos

- **A 5010 e a 5011 mexem em tabelas do módulo de assinatura**, que é do
  core: público novo, versões, regra de leitura do pacote. As mudanças são
  só acréscimos, e o envio de paciente e de empresa não muda (o ensaio
  confere os dois).
- **O PDF assinado passa a ser copiado** do balde de assinaturas para o de
  documentos, no mesmo passo em que o servidor o baixa da ZapSign. Se a cópia
  falhar, o pacote fica assinado e o documento fica sem a versão. A rotina de
  hora em hora tenta de novo, e o aviso de falha avisa a franqueadora.
- **Quem escreveu não aprova (K3):** se só uma pessoa tiver as duas
  permissões, nenhum modelo sai. O dono precisa dar "Aprovar modelos" a uma
  segunda pessoa (por exemplo, quem cuida do jurídico, com login).

---

## 6. Decisões para aprovar

| # | Decisão | Recomendação |
|---|---|---|
| K1 | Onde moram os modelos | No **módulo de assinatura**, com os públicos novos franqueado e parceiro, versões e ligação com o tipo de documento; os de paciente e empresa ficam como estão até a DOC7 |
| K2 | Quais nascem | **7** (FRA-02, 03, 04, 08, 09, 11, 12), em **rascunho só com o esqueleto**; o sistema não escreve cláusula |
| K3 | Escrever e aprovar | Duas permissões novas, **sem papel**; **quem escreveu não aprova, sem exceção** (como os POPs) |
| K4 | Qualificação do franqueado | Bloco novo na ficha `FQ-` (pessoa e empresa); o envio recusa se faltar campo que o modelo usa |
| K5 | Campo que o sistema não sabe | O modelo declara "campos do envio"; quem envia preenche; vazio impede o envio |
| K6 | Quem assina | Franqueado (ou representante), Risarte pelo titular ou papel do modelo, testemunhas do modelo (contrato e pré-contrato: 2) |
| K7 | Autenticação | **Forte** no contrato e no pré-contrato; simples nos demais |
| K8 | Assinado | Vira **versão já aceita** do documento, com a versão do modelo e o `ASS-`; a data preenche o processo `FQ-` quando vazia |
| K9 | Trava dos 10 dias no envio | Pré-contrato e contrato **só saem a partir da COF + 10 dias** |
| K10 | Parceria | **Um FRA-12 por parceiro** (fornecedor do cadastro) |
| K11 | Quem vê o envio | O **sigilo do documento**, não a permissão geral de ver assinaturas |
| K12 | Versão nova que exige assinatura | Conta como pendente, o **contrato antigo continua valendo no histórico** até o novo ser assinado, e o envio é **um clique por linha**, nunca automático |
| K13 | Quem envia | Quem tem **"Gerir franqueados e implantação"** (J12) |
| K14 | Uma entrega ou duas | **Duas:** DOC6b1 (5010, modelos) e DOC6b2 (5011, envio e assinatura) |

**Depois da aprovação:** cada parte segue o caminho de sempre: migração
ensaiada no treino (e quebrada de propósito para provar o ensaio), telas,
manual (seção 13l), novidades, o arquivo para o dono rodar na produção, o PR e
o teste na tela do treino. Na DOC6b2, o envio de verdade é provado no sandbox
da ZapSign do treino, só com contas de teste.
