# DOC6b2 — O envio pela ZapSign (plano de execução)

Escrito em 21/12/2026. **Aprovado pelo dono em 21/12/2026 (L1 a L9 como recomendado).** Detalha a seção 3 do `DOC6b-PLANO.md`. As decisões
**K1 a K14 já foram aprovadas** em 20/12/2026 e não voltam aqui. Este plano diz
**como** construir a parte 2 e traz **L1 a L9**: pontos que o código mostrou e
o plano anterior não resolvia.

| Migração | Versão | O dono passa a poder |
|---|---|---|
| **5011** | Documentos 0.10.0 (core 0.530.0, se estiver livre) | Mandar o modelo publicado para o franqueado ou o parceiro assinar. Depois de assinado, o contrato entra sozinho no documento |

---

## 1. O que o código mostrou (21/12/2026)

- **A assinatura só aceita dois públicos:** paciente e empresa. A porta
  `signature_create_package`, as regras dos pacotes e a pasta do PDF assinado
  só conhecem esses dois. O modelo (5010) já aceita franqueado e parceiro, mas
  o pacote ainda não.
- **Quem vê o pacote hoje** é quem tem "Visualizar assinaturas" na unidade
  emissora, ou o painel da rede. Sem mudança, o contrato de franquia ficaria
  visível a toda essa equipe. A K11 corrige isso.
- **O retorno da ZapSign** (`webhook-apply.ts`) já baixa o PDF assinado e o
  guarda no balde de assinaturas. Falta o passo que copia esse PDF para o
  documento.
- **O documento da franquia** mora em `doc_documents`, ligado ao processo
  `FQ-` (5009). Cada versão (`doc_versions`) guarda a vigência do contrato no
  campo `extra`.
- **Hoje só existe um FRA-12 por unidade**, porque o banco permite um
  documento por tipo. Os documentos por pessoa (DOC5a) e por equipamento
  (DOC5b) já resolveram isso com uma chave do assunto (`staff:<id>`,
  `equipment:<id>`). O parceiro segue o mesmo desenho: `supplier:<id>`.
- **Uma armadilha na ordem das migrações:** o arquivo 4017 recria a lista de
  origens dos pacotes **sem** a venda direta, e o 0415 a acrescenta. No treino
  a lista está completa. A 5011 recria a lista com **todas** as origens de
  hoje, mais a nova, e o ensaio confere que nenhuma sumiu.

---

## 2. O que a 5011 faz

1. **Dois públicos novos e uma origem nova nos pacotes:**
   - públicos `franchisee` e `partner`;
   - origem `doc_document`: o documento da franquia que o envio vai preencher.
2. **Uma porta própria para criar o pacote da franquia,**
   `doc_signature_create_package`. Ela confere tudo no banco antes de gravar:
   - **quem envia** tem "Gerir franqueados e implantação" (K13);
   - **o modelo** está publicado e é do tipo daquele documento;
   - **o processo** não está encerrado (L6);
   - **a trava dos 10 dias** vale para o pré-contrato e o contrato (K9);
   - **nenhum campo do envio** está vazio (K5);
   - **a qualificação** tem tudo o que o modelo usa (K4).

   Ela grava **qual versão do modelo** foi enviada e os valores dos campos do
   envio. A porta de hoje (paciente e empresa) não muda.
3. **Quem vê o pacote (K11):** nos públicos novos, a regra de leitura do
   pacote, dos itens, de quem assina, dos eventos e do PDF passa a perguntar ao
   **sigilo do documento** (Restrito ou Só franqueadora). Deixa de valer a
   permissão geral de ver assinaturas. Os pacotes de paciente e empresa
   continuam exatamente como hoje.
4. **Assinado por todos (K8),** por um gatilho no pacote, que tem uma proteção:
   se falhar, o pacote continua assinado e a falha vira aviso (L5). Ao fim das
   assinaturas:
   - o PDF vira **versão do documento, já aceita**, com a versão do modelo, o
     `ASS-` e a vigência do envio (L1);
   - a data da assinatura (L2) preenche o processo `FQ-` quando ele está
     vazio:
     - o recibo da COF preenche a entrega da COF;
     - o pré-contrato preenche a data do pré-contrato;
     - o contrato preenche a data do contrato;
   - quem enviou recebe o aviso.

   O termo do Asaas aceito já preenche a Central pelo gatilho da DOC6a.
5. **Parceria, um documento por parceiro (K10):**
   - o FRA-12 ganha a chave `supplier:<id>` e nasce no primeiro envio;
   - o FRA-12 que já existe fica como está;
   - a linha da franqueadora no checklist mostra quantos estão vigentes.
6. **Versão nova que exige nova assinatura (K12):**
   - o documento assinado numa versão anterior do modelo conta como
     **pendente** no checklist e na nota;
   - o contrato antigo continua no histórico e na biblioteca;
   - a tela do modelo lista quem assinou a versão anterior.

   O checklist (`_doc_checklist_raw`) é recriado **a partir da 5009**, a
   última que mexeu nele.
7. As funções novas são fechadas para quem não está logado. As tabelas novas
   entram na auditoria. A migração não apaga nenhum dado.

## 3. As telas

- **Ficha do franqueado (`FQ-`):** cada linha de documento que tem modelo
  publicado ganha **"Enviar para assinar"**. Ao abrir:
  - os campos do envio (K5) e a vigência, quando o tipo tem (L1);
  - as testemunhas (L4);
  - quem assina pela Risarte e a autenticação;
  - o prazo para assinar (L3) e a pré-visualização do PDF.
  - Sem a qualificação completa, a tela diz o que falta e não envia.
- **Na mesma linha:**
  - quando há um pacote em andamento: o `ASS-`, a situação e os botões de
    sempre (reenviar, cancelar) (L9);
  - quando o modelo foi republicado e exige nova assinatura: **"Enviar a
    versão N"**.
- **Franquia → Parceiros:** a lista dos FRA-12, um por parceiro, com a
  vigência. **"Novo contrato de parceria"** escolhe o fornecedor do cadastro e
  pede o representante dele (L8).
- **Modelo de contrato:** um bloco **"Quem assinou a versão anterior"**,
  quando a versão publicada exige nova assinatura.
- **Assinaturas → Pacotes:** os pacotes da franquia aparecem só para quem pode
  ver o documento.
- **O manual (seção 13l), as novidades e as evidências** são atualizados no
  mesmo commit.

## 4. Como vai ser provado

- **No banco de treino, por transação desfeita:**
  - cada recusa da porta;
  - a regra de leitura, testada com quem pode e com quem não pode ver;
  - o retorno simulado de "assinado por todos": a versão nasce aceita e a data
    preenche o processo;
  - a falha da cópia do PDF, que não derruba o retorno;
  - o envio de paciente e de empresa continua igual;
  - a lista de origens fica completa.

  Depois, a migração é **quebrada de propósito** para provar que o ensaio pega.
- **Testes do código** para as regras puras:
  - o que falta para enviar;
  - quem assina;
  - a data que vale;
  - a contagem de pendentes da K12.
- **Na tela do treino, com o sandbox da ZapSign** (envio de verdade, sem valor
  legal) e só com contas de teste. Para assinar no sandbox, a sessão precisa
  acessar `sandbox.app.zapsign.com.br` e `sandbox.api.zapsign.com.br`, que o
  ambiente hoje não libera. Vou pedir a liberação pelo cartão do aplicativo na
  hora do teste.

## 5. Riscos

- **A 5011 mexe em regras do módulo de assinatura,** que é do core. Por isso
  as mudanças só valem para os públicos novos, e o ensaio confere o envio de
  paciente e de empresa.
- **O retorno da ZapSign é o ponto mais sensível do sistema:** é ele que fecha
  as vendas. O passo novo roda **depois** dos passos de hoje e não pode
  derrubar a resposta à ZapSign, nem a venda.
- **Ordem de publicação:** o código entra no `main` antes da 5011, e a tela
  aguenta sem ela (o botão não aparece). Depois o dono roda a 5011 na produção.

---

## 6. Decisões para aprovar

| # | Decisão | Recomendação |
|---|---|---|
| L1 | Vigência no envio | Os tipos com vigência (contrato FRA-04 e parceria FRA-12) pedem no envio início, fim, renovação automática e aviso prévio. É o mesmo bloco do envio de arquivo. Os valores entram na versão assinada e podem ser usados no texto (`{{contrato_inicio}}`, `{{contrato_fim}}`) |
| L2 | Qual data vale como "assinado" | A data em que a **última pessoa** assinou, no fuso do Brasil |
| L3 | Prazo para assinar | O **prazo da empresa** que já existe nas configurações (15 dias), sem configuração nova |
| L4 | Testemunhas | Escolhidas no envio entre a **equipe da franqueadora**, só quem tem CPF válido e e-mail. Em "Minhas assinaturas pendentes", a testemunha vê o título e o `ASS-`, não o processo |
| L5 | Se o contrato assinado não chegar ao documento | O pacote fica assinado; a franqueadora recebe um **aviso de falha** e a rotina de hora em hora tenta de novo. Nunca derruba o retorno da ZapSign |
| L6 | Processo encerrado | **Não envia** para processo encerrado (desistiu, rescindido ou encerrado) |
| L7 | Ordem das assinaturas | **Franqueado (ou parceiro) primeiro, testemunhas, Risarte por último**, como nos envios de hoje |
| L8 | Representante do parceiro | Digitado no envio (nome, CPF e e-mail), sem mexer no cadastro do fornecedor. No próximo envio para o mesmo parceiro, o sistema **sugere o último** representante usado |
| L9 | Cancelar e reenviar | As mesmas ações dos pacotes de hoje, com a permissão "Gerir franqueados e implantação" no lugar da permissão geral de assinaturas |

**Depois da aprovação:** o caminho de sempre.

1. A migração é ensaiada no treino e quebrada de propósito.
2. Telas, regras e testes.
3. Manual, novidades e o portão.
4. O arquivo para o dono rodar na produção, depois do código no `main`.
5. O PR.
6. O teste na tela do treino, com o envio de verdade no sandbox.
