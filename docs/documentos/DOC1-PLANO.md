# DOC1 — Alicerce do módulo Documentos (plano para aprovação)

**Situação:** aprovado pelo dono em 15/12/2026 (D1–D5) e **entregue no branch** (Documentos 0.1.0, migrações 5000 e 5001; estado em `ESTADO.md`).
**Base:** `DOCUMENTOS-PLANO.md`, aprovado pelo dono em 15/12/2026 (14 decisões).

## 1. O que o dono passa a poder fazer ao fim da DOC1

1. Abrir **Documentos** no menu e ver o **checklist da unidade**: o que ela
   precisa ter, o que já tem e o que falta, por categoria.
2. **Enviar** um documento (arquivo, emissão, validade, número, órgão). Enviar
   de novo cria uma **versão nova**; a anterior fica no histórico.
3. Abrir a **ficha** de qualquer documento pelo código (`DOC-000123`): o
   arquivo na tela, as versões, quem enviou e quando.
4. **Cadastrar e editar tipos de documento** pela tela (nome, categoria,
   validade, peso, alertas, quem vê, base legal, "como conseguir"), sem
   programador.
5. Preencher as **características de cada unidade** (raio X, quantos
   consultórios, sedação etc.) e ver o checklist se montar sozinho.
6. Registrar **"não se aplica"** com motivo, aprovado pela franqueadora.
7. **Procurar** qualquer documento por nome, código, número ou órgão.

O que **não** entra na DOC1 (vem nas etapas seguintes): alertas e avisos,
"a vencer" e "em renovação", conferência pela franqueadora (DOC2); nota e
painéis (DOC3); POPs com leitura confirmada (DOC4); documentos por pessoa e por
equipamento (DOC5); contratos e franquia (DOC6).

## 2. Como funciona por dentro (em linguagem simples)

| Peça | O que é |
|---|---|
| **Categorias** | As 11 do plano, fixas no primeiro nível. A franqueadora cria subcategorias. Sanitário, Radiologia e CRO são marcadas como **clínicas** (decisão 5: nelas o Coordenador Clínico também envia) |
| **Tipo de documento** | O "molde" que a franqueadora cadastra uma vez (seção 3.2 do plano) |
| **Características da unidade** | Uma ficha por unidade. O que dá para tirar do cadastro (estado, cidade, número de consultórios) vem sozinho |
| **Regra de aplicação** | Diz onde cada tipo vale: "todas", "só com raio X", "só no Paraná", "só em Londrina". Também guarda a validade que muda por lugar, na cascata rede → estado → município → unidade |
| **Documento e versões** | O documento tem o código e a situação; cada envio é uma versão, que **nunca se apaga nem se edita** |
| **Linha do tempo** | Cada fato do documento (criado, enviado, substituído, "não se aplica") |
| **Pasta de arquivos** | Privada, separada por unidade; o arquivo só abre por link temporário |

**Situações na DOC1:** pendente · enviado · vencido (a data passou) · não se
aplica. As demais (a vencer, em conferência, devolvido, em renovação) chegam
na DOC2.

## 3. Quem faz o quê na DOC1

| Função | Pode |
|---|---|
| **Qualidade e Conformidade (Franqueadora)** — função nova (decisão 4) | Cadastrar tipos e regras; aprovar "não se aplica"; ver e enviar em todas as unidades do seu alcance |
| Gerente da unidade | Enviar todos os documentos da unidade; pedir "não se aplica"; preencher as características |
| Coordenador Clínico | Enviar os documentos das categorias clínicas |
| Franqueado | Ver tudo da unidade dele |
| Franqueadora/Rede | Só consultar (regra antiga da função) |
| Admin Master | Tudo |

- A **unidade só vê o que é dela**; a franqueadora vê as unidades do seu
  alcance e os próprios documentos. Regra no **banco**, não só na tela.
- A regra do banco **lê a matriz de Administração › Permissões** (decisão 11),
  como já fazem as assinaturas.
- O **sigilo** de cada tipo (Equipe, Gestão da unidade, Restrito, Pessoal, Só
  franqueadora) é o segundo filtro, também no banco.

## 4. O cadastro inicial

**Recomendação:** a DOC1 já nasce com os **tipos do Anexo A** cadastrados, como
**proposta**, cada um mostrando a base legal e a certeza da pesquisa. Ficam de
fora as rotinas (DOC8) e os documentos de paciente (índice, DOC7). Os tipos de
profissional, trabalhador e equipamento nascem cadastrados e só entram no
checklist na DOC5.

Assim a DOC1 **não espera** a validação da planilha da DOC0: quando o
contador, o responsável técnico e o jurídico responderem, os ajustes são
feitos **pela tela**, tipo a tipo, sem nova programação.

Também nascem preenchidas, a partir do cadastro: estado, cidade e número de
consultórios de cada unidade. As características que o sistema não sabe (raio
X, sedação, poço...) ficam em branco, e a tela pede que a unidade responda.
**Característica em branco não esconde o documento:** na dúvida, ele aparece
como exigido. Sumir da lista por falta de resposta seria o jeito mais fácil de
subir a nota.

## 5. Quem vê o módulo enquanto ele é construído

**Recomendação:** o menu **Documentos** nasce visível **só para o Admin
Master** (como a Central de Configuração nasceu). Você testa no treino e, na
produção, libera para as funções em Administração › Permissões quando quiser,
provavelmente ao fim da DOC3, quando nota e painel já existirem.

## 6. Números e arquivos

- **Migrações na faixa nova 5000+** (decisão 2): **5000** só cria a função nova
  (o banco exige uma migração separada para isso, como foi com o Comprador) e
  **5001** cria o alicerce.
- O `version.ts` ganha `DOCUMENTOS_VERSION` / `DOCUMENTOS_MIGRATION`, e o
  `CLAUDE.md` registra a faixa 5000+ na regra das faixas.
- Estado do módulo em `docs/documentos/ESTADO.md`.
- O módulo aparece no manual da equipe (seção nova) e nas novidades, como
  manda a regra do manual.
- Arquivo: até **20 MB**; PDF, imagem e Word. Licença escaneada costuma passar
  dos 10 MB que as outras pastas usam.

## 7. Como vai ser provado antes de chegar a você

1. Cada migração **roda no banco de treino** antes de ir para você, com um
   ensaio em transação desfeita (unidade vendo só o que é dela, franqueadora
   vendo tudo, sigilo, versão que não se apaga, sem login nada abre).
2. As regras puras (aplicação, cascata, situação) ficam em
   `src/lib/documentos/`, com testes que eu quebro de propósito para provar que
   reprovam.
3. Portão completo: montagem do zero, testes, lint e a varredura das telas
   logada com cada função de teste.
4. Você recebe o roteiro de teste numerado, para fazer no treino.
5. A migração da produção você roda; o código só vai ao ar depois dela.

## 8. Decisões desta etapa

| # | Decisão | Recomendação |
|---|---|---|
| D1 | Cadastrar já os tipos do Anexo A como proposta, sem esperar a DOC0 | Sim (seção 4) |
| D2 | Módulo visível só para o Admin Master até você liberar | Sim (seção 5) |
| D3 | Característica em branco mantém o documento como exigido | Sim (seção 4) |
| D4 | Limite de 20 MB por arquivo | Sim (seção 6) |
| D5 | Nome da função nova: "Qualidade e Conformidade (Franqueadora)" | Sim |
