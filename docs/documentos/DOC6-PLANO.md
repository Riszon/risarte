# DOC6 — Contratos e franquia (plano para aprovação)

Escrito em 19/12/2026. **Aprovado pelo dono em 19/12/2026 (J1 a J14 como recomendado).** Detalha a etapa
DOC6 do `DOCUMENTOS-PLANO.md` (seção 11) e absorve o **AP184** inteiro
(documentos da franqueadora e dos franqueados, do contrato de franquia à
implantação e às integrações). Decisões a aprovar: **J1 a J14**.

Proposta de entrega em duas partes, como na DOC4 e na DOC5 (J1):

| Parte | Migração | Versão | O dono passa a poder |
|---|---|---|---|
| **DOC6a — Franquia e contratos firmados** | 5009 | Documentos 0.8.0 | Acompanhar cada franqueado da COF à inauguração, com a trava dos 10 dias; ver todos os contratos com vigência; ver a implantação de cada unidade; o termo do Asaas sair do módulo para a Central |
| **DOC6b — Modelos e assinatura** | 5010 | Documentos 0.9.0 | Escrever os modelos (contrato de franquia, termo do Asaas, anexo LGPD, confidencialidade, parceria) com versão e mandá-los assinar pela ZapSign |

---

## 1. O que existe hoje

Conferido no código e no banco de treino em 19/12/2026.

- **Os tipos já estão no catálogo, fora do checklist.** A DOC1 deixou de fora
  os tipos de dono "franqueado" (`_doc_owner_fits` devolve falso para eles):

  | Tipo | Peso | Família |
  |---|---|---|
  | FRA-02 Recibo datado de entrega da COF | 5 | comprovante |
  | FRA-03 Pré-contrato | 3 | contrato |
  | FRA-04 Contrato de franquia e aditivos | 5 | contrato |
  | FRA-08 Anexo de proteção de dados | 3 | contrato |
  | FRA-09 Termo de autorização da conta Asaas | 3 | contrato |
  | FRA-11 Termo de confidencialidade | 3 | contrato |

- **Os da franqueadora já entram no checklist dela:** FRA-01 (COF), FRA-05
  (marca no INPI), FRA-06 (contrato no INPI), FRA-10 (manuais) e FRA-12
  (contrato com parceiro, ex.: RisLife). FRA-07 (locação do ponto) e os
  seguros (FRA-13/14) já estão no checklist da unidade.
- **⚠️ O sigilo do catálogo está errado para a franquia.** Todos os FRA estão
  com sigilo "Equipe" (qualquer pessoa da unidade vê). O plano geral (seção 7)
  manda: COF, contrato de franquia e locação = **Restrito** (franqueado e
  franqueadora); contrato com parceiro = **Só franqueadora**. Corrigido nesta
  etapa (J6).
- **Não existe cadastro de franqueado.** O franqueado só existe como função
  (`franchisee`) de quem tem login. No treino, nenhuma unidade real tem
  franqueado com login. E o candidato que recebe a COF **ainda não tem
  unidade**: a COF é entregue antes de a unidade existir.
- **Unidade própria não tem contrato de franquia.** `clinics.ownership`
  separa própria de franqueada (no treino, a "Unidade Teste" é própria).
- **A Central do Asaas guarda o termo à mão:** data, nome de quem assinou e
  observação (`gateway_register_term`, só o Admin Master). A prontidão da
  conta lê `term_registered_at`. Não há arquivo nem assinatura.
- **A assinatura digital (ZapSign) só manda para paciente e empresa do
  Empresarial** (`audience` = `patient` ou `company`). Mandar para franqueado
  ou parceiro pede ampliar o módulo de assinatura (DOC6b).
- **Os contratos de prestador já existem como tipos da unidade** (CON-01,
  CON-02, coleta de resíduos SAN-06, CRO-12, operadores de dados LGP-04). O
  **cadastro de fornecedores do Financeiro** já existe e serve de contraparte.
- **O contrato do dentista** (PES-15) já é documento da pessoa desde a DOC5a.
- **A taxa de franquia** tem conta própria no plano de contas (1.3.02), mas o
  sistema não tem cobrança dela.

---

## 2. O franqueado no módulo (J2)

**Documentos › Franquia › Franqueados.** Cada processo tem código **`FQ-`**
(ex.: `FQ-000003`), que acompanha o registro em todo lugar.

| Campo | Observação |
|---|---|
| Quem | Pessoa ou empresa; nome, CPF ou CNPJ, e-mail, celular |
| Cidade pretendida | Texto |
| Unidade | Ligada quando a unidade é criada (uma unidade, um processo) |
| Etapa | Candidato → COF entregue → Pré-contrato → Contrato assinado → Implantação → Em operação → Encerrado |
| Datas da franquia | Entrega da COF, assinatura do pré-contrato, assinatura do contrato, 1º pagamento à franqueadora |

- A etapa **anda pelos fatos** (documento aceito, data registrada, unidade
  ligada, inauguração), não por botão. Encerrar (desistiu, rescindiu) exige
  motivo.
- Os documentos do franqueado (FRA-02, 03, 04, 08, 09, 11) ficam **no
  processo**. Quando o processo está ligado a uma unidade **franqueada**,
  eles aparecem no checklist dela (J5).
- O franqueado com login (função `franchisee`) vê o processo da unidade dele.

---

## 3. A COF e os 10 dias (J3, J4)

A lei 13.966/2019 (art. 2º, §§1º e 2º): a COF tem de ser entregue **no
mínimo 10 dias antes** de assinar contrato ou pré-contrato **ou de pagar
qualquer taxa**. Sem isso, o franqueado pode anular o contrato e pedir tudo
de volta.

- **A COF da rede** continua sendo um documento da franqueadora (FRA-01), com
  versões. Cada entrega registra **qual versão** foi entregue, a data, o meio
  e o recibo (FRA-02).
- **A trava no banco:** as datas de assinatura do pré-contrato, de
  assinatura do contrato e do 1º pagamento não são aceitas antes de
  **entrega da COF + 10 dias** (contados em dias corridos). A recusa diz a
  data mais cedo permitida. Sem COF entregue, nenhuma dessas datas entra.
- **COF mudou de versão** depois da entrega e antes do contrato: o sistema
  avisa que o candidato recebeu uma versão antiga (não trava; a decisão de
  reentregar é do jurídico).
- **O pagamento:** como o sistema não cobra a taxa de franquia, a data do 1º
  pagamento é **informada no processo**, e é nela que a trava age (J3).
- **Unidades que já operam** (Cambé, Londrina): o processo entra como
  **"anterior ao sistema"**, sem a trava dos 10 dias, com quem registrou e
  quando (J4). Os documentos continuam exigidos.

---

## 4. Contratos firmados com vigência (J7, J8)

Vale para **todo documento de contrato** do módulo: franquia, locação,
prestadores, parceria, dentista.

| Campo novo na versão do contrato | Observação |
|---|---|
| Contraparte | O franqueado (processo `FQ-`), um fornecedor do cadastro do Financeiro, ou a pessoa (dentista) |
| Início e fim da vigência | Fim vazio = prazo indeterminado |
| Renovação automática | Sim ou não; com aviso prévio em dias |
| Encerramento | Encerrado (fim normal) ou rescindido, com data e motivo |

- **Aditivo é versão do mesmo contrato, marcada como aditivo** (J7). Ele não
  apaga o contrato principal: os dois ficam no histórico, e o aditivo pode
  mudar a vigência. O dossiê e a ficha mostram o contrato com os aditivos.
- **Situações do contrato:** vigente → a vencer → (renova sozinho, se marcado)
  → encerrado ou rescindido. Contrato com renovação automática **não vence**:
  avisa antes do aviso prévio, para dar tempo de decidir se denuncia.
- **Contrato exigido que foi encerrado** volta a "pendente" no checklist
  (precisa de um novo), com o motivo do encerramento à vista.
- **Locação do ponto (FRA-07)** ganha a **janela da ação renovatória** (Lei
  8.245/1991, art. 51, §5º): aviso 14 meses antes do fim; entre 12 e 6 meses
  antes do fim, o painel mostra "janela da renovatória aberta"; com menos de 6
  meses, "janela perdida" (J8).
- **Prestadores e parceiros:** a contraparte é o **fornecedor do cadastro do
  Financeiro** (que já tem RisLife, coletora, laboratório). Nada de um segundo
  cadastro de empresas.

**Biblioteca de contratos:** Documentos › Contratos lista todos os contratos
firmados que a pessoa pode ver (unidade, franqueadora, franqueado, dentistas),
com filtro por tipo, contraparte, vigência e situação, e a planilha.

---

## 5. A implantação de cada unidade (J9)

**Documentos › Franquia › Implantação**: uma linha por unidade, com as etapas
**medidas pelo sistema** (como a implantação do Empresarial, 1046):

| Etapa | Pronta quando |
|---|---|
| 1. COF e 10 dias | Recibo aceito e trava respeitada (ou "anterior ao sistema") |
| 2. Contrato de franquia | FRA-04 em dia, com anexo LGPD (FRA-08) e confidencialidade (FRA-11) |
| 3. Ponto | Locação (FRA-07) em dia |
| 4. Licenças para abrir | Todos os itens de peso 5 do checklist da unidade em dia ou em renovação |
| 5. Equipe | Gerente e ao menos um dentista com função na unidade, com CRO em dia |
| 6. Asaas | Termo de autorização (FRA-09) aceito e a Central com a conta pronta |
| 7. Inauguração | Data de início de operação (`go_live_on`) preenchida e já passada |

- Etapa que o sistema não consegue medir num caso específico pode ser dada
  como pronta à mão, **com motivo**, por quem tem a permissão de franquia.
- A tela mostra o percentual por unidade e o que falta em cada etapa, com o
  atalho para o lugar onde se resolve.

---

## 6. A ligação com a Central do Asaas (J10)

- Quando o **FRA-09** da unidade é **aceito** no módulo, o banco preenche o
  registro do termo na Central sozinho: data da assinatura, quem assinou e a
  observação "Documento DOC-…". A prontidão da conta segue lendo o mesmo campo,
  sem mudança na regra do Asaas.
- A Central passa a mostrar o atalho para o documento.
- O "Registrar o termo" manual da Central **continua** como reserva, só do
  Admin Master, como hoje.
- ⚠️ A Central é da sessão do Asaas: a mudança lá é **mínima e aditiva** (o
  atalho), e o gatilho mora na migração do Documentos, sem recriar função do
  Asaas.

---

## 7. A nota e a data de início (J5, J11)

- Os documentos do franqueado entram na nota da **unidade franqueada**. Peso 5
  em FRA-02 e FRA-04: sem uma data de início, Cambé e Londrina ficariam
  vermelhas no dia da migração.
- Por isso, como na DOC5a e na DOC5b: **data própria de início da contagem**
  (`franchise_count_from`). Até ela, os itens aparecem como "em implantação",
  fora da nota (J11).
- **Unidade própria** não recebe os documentos do franqueado (J5).

---

## 8. Quem vê e quem faz (J6, J12)

- **Sigilo corrigido no catálogo** (J6): FRA-01, 02, 03, 04, 08, 09, 11 e
  FRA-07 → **Restrito**; FRA-12 → **Só franqueadora**. Quem hoje vê com
  sigilo "Equipe" deixa de ver.
- **Permissão nova** "Gerir franqueados e implantação"
  (`acao.documentos.franquia`): cadastrar o processo, registrar a entrega da
  COF e as datas, dar etapa como pronta. **Nasce sem papel** (D2): o dono liga
  para quem quiser.
- **Enviar o documento** do franqueado: a permissão de envio que já existe,
  na unidade do processo (ou na franqueadora, enquanto o candidato não tem
  unidade).
- **Nome do candidato** nunca vai em endereço, aviso ou registro técnico: o
  aviso cita o código `FQ-`.

---

## 9. DOC6b — Modelos e assinatura (J13, J14)

Fica para a segunda parte, com plano curto próprio antes do código:

- **Modelos escritos no sistema** para os documentos de franquia e parceria:
  contrato de franquia, pré-contrato, anexo LGPD, confidencialidade, termo do
  Asaas, parceria. Com versão, revisão e aprovação (quem escreveu não aprova,
  a mesma regra dos POPs), e campos preenchidos pelo sistema (unidade,
  franqueado, CNPJ, datas).
- **Enviar pela ZapSign:** a assinatura passa a aceitar o franqueado e o
  parceiro como destinatários. Assinado, o PDF vira a versão do documento no
  módulo sozinho, gravando **qual versão do modelo** foi assinada.
- **Modelo mudou de versão:** o sistema lista quem assinou a anterior. O
  modelo diz se a mudança **exige nova assinatura** (J14); se exige, o
  documento volta a "pendente" para quem assinou a antiga.
- **Fora da DOC6b:** trazer para o módulo os modelos que já existem
  (contrato do paciente, TCLE, Empresarial). Isso é a DOC7.

---

## 10. Decisões para aprovar

| # | Decisão | Recomendação |
|---|---|---|
| J1 | Dividir a DOC6 em duas partes | Sim: **6a** (franquia, contratos com vigência, implantação, Central) e **6b** (modelos e ZapSign) |
| J2 | Onde mora o franqueado | **Cadastro próprio no módulo** (processo `FQ-`), porque o candidato recebe a COF antes de ter unidade e login |
| J3 | O que a trava dos 10 dias barra | Datas de **pré-contrato, contrato e 1º pagamento** antes de COF + 10 dias corridos; sem exceção (é lei) |
| J4 | Unidades que já operam | Processo **"anterior ao sistema"**, sem a trava, com registro de quem e quando |
| J5 | Unidade própria | **Não** recebe os documentos do franqueado |
| J6 | Sigilo dos FRA | Corrigir: COF, contrato, pré-contrato, anexos, termo do Asaas e locação → **Restrito**; parceria → **Só franqueadora** |
| J7 | Aditivo | **Versão do mesmo contrato**, marcada como aditivo, que pode mudar a vigência |
| J8 | Locação | Aviso **14 meses** antes do fim e situação da **janela da renovatória** (12 a 6 meses) |
| J9 | Implantação | **7 etapas medidas pelo sistema**; pronta à mão só com motivo |
| J10 | Central do Asaas | O **FRA-09 aceito preenche o termo** na Central; o registro manual fica como reserva do Admin |
| J11 | Nota | **Data própria de início** da contagem para os documentos do franqueado |
| J12 | Permissão | Uma nova, "Gerir franqueados e implantação", **nascendo sem papel** |
| J13 | Contraparte de prestador e parceiro | O **cadastro de fornecedores do Financeiro**, sem cadastro novo |
| J14 | Modelo que muda de versão (6b) | O modelo diz se **exige nova assinatura**; se exige, volta a "pendente" para quem assinou a antiga |

**Depois da aprovação:** a DOC6a segue o caminho de sempre: migração 5009
ensaiada no treino (e quebrada de propósito para provar o ensaio), telas,
manual (seção nova 13l), novidades, o arquivo para o dono rodar na produção,
o PR e o teste na tela do treino.
