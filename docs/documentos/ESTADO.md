# Módulo Documentos — estado

Plano: `DOCUMENTOS-PLANO.md` (14 decisões, aprovado em 15/12/2026) e
`DOC1-PLANO.md` (D1–D5, aprovado em 15/12/2026). Faixa de migração **5000+**;
versão em `DOCUMENTOS_VERSION`/`DOCUMENTOS_MIGRATION` (`src/lib/version.ts`).

## DOC6b2 — o envio pela ZapSign (Documentos 0.10.0, core 0.530.0, migração 5011)

Planos `DOC6b-PLANO.md` (K1 a K14) e `DOC6b2-PLANO.md` (L1 a L9, aprovados
pelo dono em 21/12/2026). Segunda parte da DOC6b.

### O que existe

- **Os pacotes ganharam os públicos `franchisee` e `partner`,** a origem
  `doc_document` (o documento que o envio preenche) e quem assina
  `franchisee` e `partner_representative`. A lista de origens foi recriada com
  TODAS as de hoje (a 4017 a recria sem `direct_sale`; régua).
- **A porta `doc_signature_create_package`** confere quem envia
  (`_doc_can_manage_franchise`; na parceria, `acao.documentos.franquia` na
  franqueadora), o modelo publicado, o processo aberto (L6, `CLOSED`), a trava
  dos 10 dias no pré-contrato e no contrato (K9, `COF_10_DAYS`,
  `COF_REQUIRED`), os campos do envio (K5, `SEND_FIELD_MISSING`), a
  qualificação quando o texto a usa (K4, `_doc_qualification_gaps`, espelho de
  `faltaNaQualificacao`), a vigência do FRA-04 e do FRA-12 (L1) e um envio
  aguardando por documento (`OPEN_PACKAGE_EXISTS`, também na passagem
  rascunho → enviado: gatilho `signature_packages_doc_send_guard`). Cria o
  documento (`franchise:<id>` antes da unidade, `supplier:<id>` na parceria)
  e o pacote em rascunho, com `doc_template_version_id` e `doc_extra`.
- **Quem vê e quem age (K11, L9):** `signature_can_view_package`, a regra de
  leitura `signature_packages_select`, `signature_cancel_package` e
  `signature_mark_notified` ganharam o ramo da franquia (o sigilo do
  documento, `doc_can_view_document`; agir = `_doc_sig_can_manage`). Paciente
  e empresa não mudaram. No código, `podeNoPacote` (`pacote.ts`) e o envio
  (`enviarPacote`) perguntam `doc_signature_can_manage_package`.
- **Assinado por todos (K8, L2, L5):** depois de guardar o PDF assinado
  (`guardarAssinado`), `registrarAssinadoNoDocumento` copia o PDF para a pasta
  do documento e chama `doc_signature_register_signed` (só a chave de
  serviço): versão JÁ ACEITA (`needs_review` falso), com
  `signature_package_id` e `template_version_id`, a vigência no `extra` e o
  fim como validade; a data da última assinatura preenche a COF, o
  pré-contrato ou o contrato, quando vazios; aviso a quem enviou. A falha vira
  `doc_signature_register_failed` (aviso a quem enviou e a quem gere a
  franquia) e a rotina de hora em hora tenta de novo
  (`doc_signature_pending_registration`).
- **Parceria por parceiro (K10, L8):** `doc_partner_contracts`,
  `doc_partner_last_representative`; a linha FRA-12 do checklist da
  franqueadora conta os vigentes quando não há o contrato antigo.
- **Versão nova que exige assinatura (K12):** `_doc_resign_needed_no`;
  `_doc_doc_state` e `_doc_checklist_raw` (recriados a partir da 5009) contam
  como pendente; `doc_franchise_signing` (ficha) e `doc_model_resign_list`
  (tela do modelo).
- **Telas:** botão **Enviar para assinar** e o envio em andamento (links e
  cancelar) na ficha `FQ-` (`enviar-para-assinar.tsx`); `/documentos/franquia/
  parceiros`; bloco "Quem assinou a versão anterior" no modelo. Campos novos
  `contrato_inicio`/`contrato_fim`. Manual 13l.2, 13l.7, 13l.8 e 13l.9.

### ⚠️ Regras para quem mexer

- **Ao recriar `_doc_checklist_raw` ou `_doc_doc_state`, partir da 5011.**
- **Ao recriar `signature_can_view_package`, `signature_cancel_package`,
  `signature_mark_notified` ou a regra `signature_packages_select` (core),
  levar o ramo da franquia.** Régua `documentos-doc6b2.test.ts`.
- **A lista de origens dos pacotes:** quem recriar a constraint mantém as 9.
- **O retorno da ZapSign não pode cair pelo contrato da franquia:** o passo
  novo roda depois do PDF guardado e só registra a falha.

### Provas

- Ensaio no treino, transação desfeita: **37/37** (mais o checklist da
  franqueadora: "Parcerias: 0 de 1 contrato vigente"). Quebrando a trava dos
  10 dias, a leitura pelo sigilo e a pendência da versão nova, o ensaio
  reprova as três. ✅ **5011 aplicada no TREINO** (conferência
  true · true · true · 0 · 9 · 4 · 2). ✅ No `main` (PR #34, versão
  0.530.0). ✅ **5011 na PRODUÇÃO** (o dono, 21/12/2026, "resultado
  esperado"; conferido de fora: sem login as 10 funções novas recusam com
  42501 e `signature_packages` não entrega nada).
- Régua `documentos-doc6b2.test.ts` (20), provada arrancando a chamada no
  retorno da ZapSign e a pergunta ao banco no cancelar (2 reprovam).
  `tela-segue-o-banco.test.ts` atualizada para `podeNoPacote`.
- ⏳ Não visto na tela: o teste com o sandbox da ZapSign precisa liberar
  `sandbox.app.zapsign.com.br` e `sandbox.api.zapsign.com.br` no ambiente.

## DOC6b1 — modelos de contrato da franquia e da parceria (Documentos 0.9.0, core 0.529.0, migração 5010)

Plano `DOC6b-PLANO.md` (K1 a K14, aprovados pelo dono em 20/12/2026). Primeira
das duas partes da DOC6b; a DOC6b2 (5011) manda o modelo publicado para
assinatura pela ZapSign.

### O que existe

- **Os modelos no módulo de assinatura** (K1): `signature_templates` ganhou os
  públicos `franchisee` e `partner`, a origem `doc_models` e o tipo
  (`doc_type_id`, um modelo por tipo). Os de paciente e de empresa não
  mudaram (DOC7).
- **Versões** (`signature_template_versions`): rascunho → esperando aprovação
  → publicada → substituída (ou descartada). Uma aberta e uma publicada por
  modelo (índices). Publicada não muda de texto, e nenhuma se apaga
  (`signature_template_versions_guard`). O modelo aponta a publicada
  (`published_version_id`).
- **7 modelos semeados em rascunho, só com o esqueleto** (K2): FRA-02, 03, 04,
  08, 09, 11 e 12. Contrato e pré-contrato: reforçada + 2 testemunhas; recibo
  sem a Risarte; parceria = parceiro. O texto é do dono e do jurídico.
- **Escrever e aprovar** (K3): `doc_model_save_draft`, `doc_model_submit`
  (recusa o esqueleto, `TEXT_NOT_WRITTEN`; avisa quem aprova),
  `doc_model_discard`, `doc_model_approve` (quem criou, editou ou mandou não
  aprova, `AUTHOR_CANNOT_APPROVE`; devolver exige orientação; ao publicar diz
  se exige nova assinatura, a primeira nunca exige), `doc_model_save_rules`.
  Permissões novas `acao.documentos.modelos_escrever` e `_aprovar`, sem papel,
  valendo na franqueadora (`_doc_models_can`).
- **Campos do envio** (K5): `send_fields` na versão, conferidos no banco
  (`_doc_model_check`) e na tela (`problemasDosCamposDoEnvio`). Os campos do
  sistema: `CAMPOS_DA_FRANQUIA` e `CAMPOS_DA_PARCERIA`
  (`src/lib/documentos/modelos.ts`).
- **Qualificação do franqueado** (K4): colunas novas em
  `doc_franchise_processes`; portas `doc_franchise_qualification` e
  `doc_franchise_save_qualification`; o parágrafo `qualificacaoEmTexto` e o que
  falta `faltaNaQualificacao`, no quadro da ficha.
- **Telas:** `/documentos/modelos` (lista) e `/documentos/modelos/[codigo]`
  (situação, aprovação, editor do rascunho, "como sai no contrato" com
  exemplo, regras do envio, histórico com o texto de cada versão). Botão na
  Franquia. Manual 13l.1 e 13l.7.

### ⚠️ Regras para quem mexer

- **O modelo da franquia só muda pelas portas `doc_model_*`.** O gatilho
  `signature_templates_doc_models_guard` (security invoker) recusa
  `MODEL_IN_DOCUMENTS` sem a marca `risarte.doc_models`; a porta liga e desliga
  a marca na mesma transação. **Toda porta nova que mexa no modelo desliga a
  marca no fim**: ligada, ela destravaria o modelo pelo resto da transação (o
  ensaio pegou isso na semente).
- A tela de Assinaturas lista só paciente e empresa e manda o modelo da
  franquia para Documentos (régua em `documentos-doc6b1.test.ts`).
- Campo novo do sistema entra em `CAMPOS_DA_FRANQUIA`/`CAMPOS_DA_PARCERIA` e no
  exemplo da pré-visualização (régua), e a DOC6b2 tem de preenchê-lo no envio.

### Provas

- Ensaio no treino, transação desfeita: **35/35**. Quebrando a trava do autor,
  a marca do modelo e a recusa do esqueleto, o ensaio reprova (a do autor
  derruba o ensaio com erro no passo seguinte). Duas falhas da primeira rodada
  eram do ensaio e da semente (a marca ficava ligada), corrigidas.
- ✅ **5010 aplicada no TREINO** (conferência 7 · 7 · 0 · 2 · true · 15) e
  reaplicada (idempotente). ✅ **5010 na PRODUÇÃO** (o dono, 21/12/2026,
  "resultado esperado"; conferido de fora: sem login as 8 portas recusam
  com 42501 e `signature_template_versions` não entrega nada). ✅ No `main`
  (PR #31, versão 0.529.0). ✅ Testada na tela do treino (21/12/2026; contas de
  teste desativadas no fim): esqueleto bloqueia o envio; autor não vê os botões
  de decisão; devolver sem orientação recusa; devolvida, reenviada e publicada
  pelo outro Admin; v2 com "exige nova assinatura" e v1 substituída; regras
  gravam; a lista de Assinaturas não mostra os modelos e o endereço antigo
  desvia; qualificação parcial diz o que falta e completa monta o parágrafo;
  processo encerrado sem o botão. Achado AP243 (a devolução some do histórico
  ao publicar). Resíduo no treino: FRA-12 com v1 e v2 de teste publicadas;
  FQ-000006 "Franqueado Teste 2 (agente)" com qualificação e CPF de teste.
- Régua `documentos-doc6b1.test.ts` (20), provada com 5 quebras.

## DOC6a — franquia e contratos firmados (Documentos 0.8.0, core 0.526.0, migração 5009)

Plano `DOC6-PLANO.md` (J1 a J14, aprovados pelo dono em 19/12/2026). Absorve a
primeira metade do AP184. A DOC6b (modelos com versão e envio pela ZapSign ao
franqueado e ao parceiro) vem depois, com plano curto próprio.

### O que existe

- **Franqueado `FQ-`** (`doc_franchise_processes`): pessoa ou empresa,
  franqueadora de origem, unidade ligada, datas da franquia, "anterior ao
  sistema" e encerramento. Tela **Documentos → Franquia** (lista e ficha). A
  etapa anda pelos fatos (`_doc_franchise_stage`).
- **A trava dos 10 dias no banco** (`_doc_franchise_guard`, gatilho
  `before insert or update`): pré-contrato, contrato e 1º pagamento só a
  partir de COF + 10 dias corridos (`COF_10_DAYS:data`); sem COF, nenhuma
  (`COF_REQUIRED`); "anterior ao sistema" sem trava e sem volta
  (`LEGACY_LOCKED`). A entrega grava a versão da COF em vigor
  (`_doc_cof_current`; o FRA-01 da franqueadora).
- **Documentos do franqueado** (FRA-02, 03, 04, 08, 09, 11): antes da unidade
  ficam na franqueadora com `subject_key = 'franchise:<id>'` e
  `doc_documents.franchise_id`; ligados (`doc_franchise_link_unit`, só unidade
  franqueada, um processo aberto por unidade) passam à unidade com `subject_key`
  nulo e entram no checklist; encerrados, voltam a ser do processo.
- **Contratos com vigência** no `extra` da versão (`inicio`,
  `renovacao_automatica`, `aviso_previo_dias`, `aditivo`, `contraparte_tipo`,
  `contraparte_id` = fornecedor do Financeiro, `contraparte_nome`); o fim é a
  `valid_until`. Encerrar/rescindir em `doc_contract_closures` (imutável). O
  formulário de envio pede esses campos quando o tipo é contrato.
- **Biblioteca** `doc_contracts_list` (tela **Documentos → Contratos** e
  planilha), recortada pelo sigilo de quem vê.
- **Implantação** `doc_implantation` (7 etapas medidas) e
  `doc_implantation_marks` (pronta à mão, com motivo).
- **Central:** o FRA-09 que passa a valer na unidade preenche o termo da conta
  Asaas (`_doc_fra09_to_central`, gatilho em `doc_documents`); a Central mostra
  o atalho (`doc_central_term_document`).

### ⚠️ Regras para quem mexer

- **Ao recriar `_doc_checklist_raw`, `doc_settings_get`, `doc_daily_run` ou
  `_doc_owner_fits`, partir da 5009.**
- **Unidade própria não recebe documento do franqueado:** o filtro
  `v_ownership = 'franchised'` mora no checklist (o `_doc_owner_fits` não sabe
  a `ownership`).
- **A trava dos 10 dias é do gatilho**, não das funções: vale para qualquer
  gravação. O espelho da tela é `dataMaisCedo` (régua).
- **Contrato que renova sozinho não vence** (situação `em_dia` no checklist);
  quem avisa é `_doc_contracts_daily`.
- **O gatilho da Central não recria função do Asaas** e nunca derruba a
  gravação do documento (erro vira aviso no log).
- A permissão `acao.documentos.franquia` nasce sem papel (J12).

### Provas

- Ensaio no treino em transação desfeita, **59/59**; a migração quebrada em 3
  pontos (a trava, a unidade própria, o gatilho da Central) reprova 6.
  Aplicada no treino e repetida (idempotente): 3 · 9 · [425, 365, 180] · true
  · 1 · true · false.
- Régua `documentos-doc6a.test.ts` (25), provada com 5 quebras.
- ✅ 5009 na PRODUÇÃO (o dono, 19/12/2026, "resultado esperado": 3 · 9 ·
  {425,365,180} · true · 1 · true · false). Conferido de fora: sem login
  `doc_franchise_list`, `doc_franchise_card`, `doc_franchise_mark_legacy`,
  `doc_contracts_list`, `doc_contract_close`, `doc_implantation`,
  `doc_central_term_document` e a interna `_doc_contracts_daily` recusam com
  "permission denied" (uma função inexistente, de controle, responde "não
  encontrada"); as três tabelas novas não entregam nada.
- ✅ No `main` (PR #28). ✅ Testada na tela do treino (19/12/2026; contas de
  teste desativadas no fim): COF de teste publicada (DOC-000199 na
  Franqueadora Teste); FQ-000001 criado, COF em 01/12; **pré-contrato e
  contrato antes de 11/12 recusados com a data mais cedo**; pré-contrato
  DOC-000200 enviado pela ficha com a vigência; ligado à Unidade Fake (a lista
  oferece só unidade franqueada sem processo) e os FRA entraram no checklist
  dela "em implantação"; Implantação e Contratos abrem, planilha baixa;
  locação DOC-000201 na Unidade Teste com renovação automática e "outro"
  como contraparte, rescindida; FQ-000001 encerrado ("desistiu") e o
  pré-contrato saiu do checklist da Fake. **Achado AP242, corrigido na
  0.526.1 (sem migração):** o checklist não mostrava o motivo do contrato
  (rescindido, renova sozinho, renovatória), a ficha do contrato encerrado ou
  que renova sozinho contava os dias para vencer e a do franqueado encerrado
  dizia que os documentos estavam na unidade. Régua em
  `documentos-doc6a.test.ts`. Não visto na tela: "Anterior ao sistema" (não
  se desfaz; provado no ensaio), "Dar como pronta" na implantação, o termo do
  Asaas preenchendo a Central. Resíduo no treino: DOC-000199 (COF de teste),
  FQ-000001 encerrado com DOC-000200, DOC-000201 rescindido.

## Correção — o servidor local não subia: conflito de rota em /documentos (sem versão nova, sem migração; AP238)

Relato da sessão do Asaas (18/12/2026). `src/app/documentos/[id]` (a impressão
dos documentos clínicos do prontuário, desde a 0.495.0) e
`src/app/(app)/documentos/[codigo]` (a ficha deste módulo, desde a DOC1) caem
no MESMO nível `/documentos/[…]`, porque o grupo `(app)` não entra no
endereço. O Next exige o mesmo nome de parâmetro no mesmo nível: o `next dev`
e o `next start` recusavam ("different slug names"), e desde 15/12/2026
nenhuma sessão subia o servidor local. Build, tipos, testes e a Vercel
passavam; a produção não foi afetada.

- **Correção (opção A do relato):** a pasta da impressão virou
  `src/app/documentos/[codigo]`; a página lê `codigo` como o id do documento
  clínico. **O endereço `/documentos/<id>/imprimir` não muda** (os links do
  prontuário continuam valendo).
- **Régua nova** `rotas-dinamicas.test.ts` (vale para o sistema inteiro):
  reprova dois nomes de parâmetro no mesmo nível da rota (ignorando grupos) e
  duas páginas no mesmo endereço. Provada quebrando as duas vezes.
- ⚠️ **Este módulo não cria `(app)/documentos/[codigo]/imprimir`**: colidiria
  com a impressão clínica (a régua reprova).
- **Provado na nuvem (19/12/2026):** com a pasta antiga, o `next dev` caiu
  com a mesma mensagem do relato; com a correção subiu, `/login` deu 200 e
  `/documentos`, a ficha e a impressão deram 307 para o login.
- ⚠️ **No PC, a pasta `.next` velha ainda tem tipos apontando para `[id]`**:
  se o `tsc` acusar `documentos/[id]/imprimir/page.js`, apagar `.next/types`
  (é cache; o `next dev` refaz).
- Achado de passagem: AP239 (o lint voltou a ter 10 avisos, em arquivos de
  outras sessões; não mexi).

## DOC5b — equipamentos, SAN-04 pela leitura e painéis (Documentos 0.7.0, core 0.525.0, migração 5008)

Plano `DOC5b-PLANO.md` (I1–I9 aprovados pelo dono em 18/12/2026, além de
H10–H13 do `DOC5-PLANO.md`).

**O que entrou**

- **Cadastro de equipamentos** (`doc_equipment`, código `EQ-`; I1, I6):
  lista fechada do que é, marca, modelo, série, Anvisa, sala, ligação
  opcional com o bem do Financeiro (só para quem vê o Financeiro). Baixa com
  motivo (nunca apaga; desfazer existe); mudança de unidade com os laudos e
  histórico (`doc_equipment_moves`); "o que é" travado depois do 1º laudo
  (`KIND_LOCKED`).
- **Documento por equipamento:** `doc_documents.equipment_id`
  (`subject_key` = 'equipment:<id>'); `doc_types.equipment_kinds` (nulo =
  todo equipamento). SAN-14 ganhou prazo de 1 ano (I3); tipos novos EQP-01
  (manual e nota fiscal) e EQP-02 (compressor, 1 ano).
- **H12 e I2:** `_doc_equipment_missing` (autoclave em toda unidade; raio X
  declarado; avental onde há raio X, declarado ou cadastrado); cada
  equipamento faltando conta como pendente na linha. O cadastro vence a
  resposta "não tenho" e o checklist avisa.
- **Checklist:** quarta parte de `_doc_checklist_raw` (uma linha por tipo,
  pior situação); "em implantação" até `doc_settings.equipment_count_from`
  (I4, data própria).
- **SAN-04 pela leitura (H10, I5):** com a Série publicada para a unidade,
  pendente só com leitura atrasada (15 dias); sem a Série, documento comum
  (a SAN-04 passou a `owner_kind` 'unidade'). Comprovante em PDF
  (`doc_serie_reads`, rota `/documentos/ciencia`; I7).
- **Painéis:** cartões Equipe e Equipamentos no painel da unidade; tabela por
  unidade no painel da rede, aba nova na planilha e o inventário da rede
  (`doc_equipment_list` com unidade nula). O retrato diário guarda os números
  (`doc_score_snapshots.people_equipment`); nenhuma tela lê o histórico ainda.
- **Dossiê (H13, I8):** relação da equipe (`doc_dossier_people`) e laudos por
  equipamento (`doc_dossier_equipment`); pessoais só com a marcação, e só os
  que quem gera vê; a geração registra `incluir_pessoais` e quantos saíram.
- **Avisos:** laudo a vencer e vencido (`_doc_equipment_daily`, como os da
  unidade); raio X declarado sem cadastro, um por semana ISO ao Gerente (I9).
  O aviso de versão devolvida de laudo cita o equipamento.
- **Fila "Para conferir"** mostra o equipamento do laudo.
- Permissão nova `acao.documentos.equipamentos` (sem papel, D2). O envio do
  laudo usa a permissão de envio que já existe.

**Para a próxima sessão**

- ⚠️ **`_doc_checklist_raw` foi recriada na 5008** (SAN-04 pela leitura +
  quarta parte). **`doc_daily_run`, `_doc_snapshot_clinic`,
  `doc_review_version`, `doc_review_queue` e `doc_settings_get`** também
  (a partir da 5007). Ao recriar, partir DELA.
- ⚠️ **Correção de um registro meu:** no bloco do AP237 eu escrevi que o
  aviso de devolvida de documento de PESSOA citava uma unidade. Não citava: o
  ramo de pessoa da 5007 já não tinha unidade. A 5008 mexeu só no de
  equipamento (passou a dizer qual é).
- ⚠️ **Laudo mudado de unidade:** `doc_documents.clinic_id` acompanha o
  equipamento; os arquivos antigos ficam no caminho da unidade antiga (a
  leitura segue o documento, não o caminho).
- ⚠️ **RAD-01 por equipamento**, não por sala (o plano pede conferir com o
  responsável técnico).
- O gráfico de 12 meses de equipe e equipamentos não existe (o retrato
  guarda).

**Provas**

- `check-migrations 5008`: sem problemas. Ensaio no treino em transação
  desfeita: **67 de 67** (sem login; catálogo; H12 sem cadastro; cadastro só
  com a permissão; lista fechada; código EQ-; o que cada um deve; envio e
  conferência; fila com o equipamento; implantação; I2; baixa e volta;
  mudança de unidade; quem não pode; vale para qual; listas, painéis e
  retrato; SAN-04 sem e com a Série, leitura atrasada e confirmada;
  comprovante; dossiê com e sem pessoais; aviso semanal uma vez; devolvida
  com o equipamento; rotina diária sem erro). Quebrando a migração de
  propósito (sem autoclave obrigatória, SAN-04 sempre em dia, cadastro sem a
  permissão) o ensaio reprova 8.
- Régua `documentos-doc5b.test.ts` (32 testes), provada com 5 quebras.
- ✅ 5008 aplicada no **TREINO** (18/12/2026; conferência 2 · 8 · 2 ·
  unidade · 1 · true · false; rodada de novo para provar a idempotência).
- ✅ 5008 na **PRODUÇÃO** (o dono, 18/12/2026, "resultado esperado"; conferido de fora: sem login as portas `doc_equipment_list`, `_save`, `_prepare_upload`, `_summary`, `doc_serie_reads`, `doc_dossier_people`, `doc_network_people_equipment` e a interna `_doc_equipment_rows` recusam com "permission denied"; uma função inexistente, de controle, responde "não encontrada"; `doc_equipment` não entrega nada sem login).
- ✅ **No `main` (PR #27).** ✅ **Testada na tela do treino** (18/12/2026,
  versão 0.525.0, contas de teste reativadas e desativadas no fim): o
  checklist da Unidade Teste mostra a SAN-14 em implantação com "Cadastre o
  equipamento (autoclave)" e "ver os equipamentos", sem Enviar; a tela
  Equipamentos avisa o que falta; o cadastro de uma autoclave levou à ficha
  EQ-000001 com SAN-14 e EQP-01; o envio do SAN-14 deixou em dia, vale até
  um ano depois da emissão; a lista mostra "1 de 2 laudos em dia"; o painel
  mostra os quadros Equipe e Equipamentos; o painel da rede mostra a tabela
  (a Franqueadora sem exigência; as unidades com "1 sem cadastro"); "Vale
  para qual equipamento" e o quadro de implantação aparecem; o comprovante,
  o dossiê (com e sem pessoais), as duas planilhas de equipamentos e a da
  rede baixam (PDF e planilha de verdade); a baixa com motivo deixou os
  laudos como "Guardado". Sem erro no navegador. Resíduo no treino:
  EQ-000001 (baixado) e o DOC-000178. Não visto: a SAN-04 pela leitura na
  tela (o treino não tem a Série publicada; provada no ensaio), a mudança de
  unidade e a conferência do RAD-01 pela tela.

## Correção — a fila de conferência e o documento de pessoa (Documentos 0.6.1, core 0.524.1, sem migração; AP237)

Achado no teste da DOC5a na tela do treino (18/12/2026, DOC-000155): a fila
"Para conferir" mostrava "Risarte Unidade Fake" no CRO-05 do Dentista de
Teste, que trabalha em três unidades. O banco guarda uma unidade só no
documento de pessoa (`doc_documents.clinic_id`, a do primeiro envio). A linha
agora usa `ondeValeNaFila`: nome e código da pessoa e "vale em todas as
unidades onde a pessoa trabalha". Régua em `documentos-doc5a.test.ts`
(provada quebrando).

- ⚠️ **Para a 5008 (DOC5b):** o aviso de versão devolvida
  (`doc_review_version`, `v_unit`) ainda cita uma unidade. Ao recriar a
  função, tirar a unidade do texto quando `staff_member_id` não for nulo.
- Os avisos diários de pessoa (`_doc_people_daily`) já saem por unidade da
  pessoa: não têm o defeito.

## DOC5a — documentos por pessoa (Documentos 0.6.0, core 0.523.0, migração 5007)

Plano `DOC5-PLANO.md` (H1 a H14, aprovado em 18/12/2026). Entrega em duas
partes (H14): esta é a **DOC5a (pessoas)**; a DOC5b (equipamentos, SAN-04 e
painéis) usa a 5008.

**O que entrou**

- **A pessoa é a ficha do Risartano** (H1). A categoria profissional
  (dentista, TSB, ASB, outro) é sugerida pela função e corrigida à mão em
  `doc_person_profiles`. A ficha não é alterada (no treino ela é cópia).
- **Para quem cada tipo vale** (H2): `doc_types.person_categories`,
  `person_contracts` e `on_demand`; ajuste pela tela em Tipos, quadro "Vale
  para quem" (`doc_set_type_audience`). "Só quando informado":
  `doc_person_items`.
- **Ficha sem vínculo** (H3): não gera documento de CLT; o tipo novo
  **PES-19** fica pendente no checklist, contado pelas fichas.
- **Documento único da pessoa** (H4): `doc_documents.staff_member_id`,
  `subject_key = 'staff:<id>'`, unidade = a da ficha. Vale em toda unidade
  onde a pessoa trabalha (`_doc_person_units`).
- **Sigilo "pessoal" de verdade** (H5): permissão própria
  `acao.documentos.pessoas_ver`; a própria pessoa sempre vê o dela
  (`_doc_user_sees_person`). 7 tipos pessoais; 8 passaram a "gestão".
- **A pessoa envia** (H6): "Meus documentos"; o envio próprio espera a
  conferência de quem tem `acao.documentos.pessoas_enviar` (peso 5: da
  franqueadora). A própria pessoa não confere o dela.
- **Checklist** (H8): uma linha por tipo, com a contagem; situação = a pior.
- **Implantação** (H9): situação nova `em_implantacao` até
  `doc_settings.people_count_from`; não conta na nota. "Meus documentos" só
  abre com `doc_settings.people_self_service` (D2).
- **Avisos**: à própria pessoa e, sem nome, a quem cuida da equipe
  (`_doc_people_daily`, chamado pela rotina diária).
- Telas: Documentos › Equipe, a tela da pessoa (`/documentos/equipe/[código
  da ficha]`), Meus documentos, o quadro de implantação em Tipos.

**Para a próxima sessão**

- ⚠️ **`_doc_checklist_raw` foi recriada na 5007** (terceiro `return query`,
  as linhas de pessoa). Ao recriar, partir DELA. A 5008 acrescenta as de
  equipamento.
- ⚠️ **`doc_daily_run` foi recriada na 5007** (a partir da 5004).
  **`doc_register_version`, `doc_review_version` e `doc_review_queue`**
  também (a partir da 5002; a fila ganhou `staff_code` e `staff_name`).
  **`_doc_user_sees_secrecy`** idem ("pessoal" deixou de ser "restrito").
- ⚠️ **A linha de pessoa do checklist sai com sigilo "equipe" de propósito**:
  ela só traz números (H5). O sigilo de verdade está em cada documento.
- ⚠️ **Situação nova `em_implantacao`**: a nota a ignora (não está em
  `_doc_earned`/`_doc_possible`); o retrato do painel não a guarda; a tela
  não a soma nos "exigidos".
- ⚠️ **A regra de linha de `doc_documents` e `doc_events` mudou**: documento
  de pessoa segue `doc_can_see_person_doc` (aberta a quem está logado, AP229).
- ⚠️ **PES-18** é o termo de confidencialidade (o plano dizia PES-16, que já
  era o laudo de insalubridade). **PES-19** é a linha do vínculo na ficha.
- ⚠️ **O catálogo só recebe o público na primeira passada**: rodar a 5007 de
  novo não desfaz o ajuste feito pela tela.
- **SAN-04 continua fora** (`t.code not in ('SAN-04', 'PES-19')`): DOC5b.
- **Sem "não se aplica" por pessoa**: quem não deve um documento sai pela
  categoria corrigida ou pelo "só quando informado".
- **Protocolo de renovação** em documento de pessoa: a tela não oferece.
- As permissões novas nascem sem papel (D2). O "teto" do plano é sugestão no
  texto da permissão; o módulo não tem trava de teto.

**Provas**

- `check-migrations 5007`: sem problemas. Ensaio no treino em transação
  desfeita: **59 de 59** (sem login recusa; categoria; para quem vale; H3;
  checklist e nota com e sem a data; quem abre a Equipe; sigilo pessoal com e
  sem a permissão; envio pelo gerente e pela própria pessoa; quem confere;
  H4 nas duas unidades; só quando informado; franqueado só com números;
  avisos uma vez e sem nome; documento da unidade como antes; ficha inativa).
  Quebrando a migração de propósito (sigilo pessoal aberto, implantação
  ignorada, envio próprio sem a liberação) o ensaio reprova 4; sem a
  conferência do envio próprio, ele para em erro.
- Régua `documentos-doc5a.test.ts` (22 testes), provada com 5 quebras.
- ✅ 5007 aplicada no **TREINO** (18/12/2026; conferência 3 · 14 · 7 · 2 ·
  true · false · true). Na Unidade Teste: 12 linhas em implantação, nota
  igual à de antes.
- ✅ 5007 na **PRODUÇÃO** (o dono, 18/12/2026, "resultado esperado"; conferido de fora: sem login as seis portas novas e a interna `_doc_people_rows` recusam com "permission denied"; uma função inexistente, de controle, responde "não encontrada").
- ✅ **No `main` (PR #24).** ✅ **Testada na tela do treino** (18/12/2026,
  versão 0.524.0, contas de teste reativadas e desativadas no fim): o
  checklist da Unidade Teste mostra as 12 linhas "Em implantação" sem botão de
  envio e com "ver a equipe"; a Equipe lista as 9 pessoas e avisa as 6 fichas
  sem vínculo; a tela da pessoa mostra categoria, vínculo, os documentos e o
  "só quando a pessoa tem" (ligar e "Não tem mais" funcionaram); enviar o
  CRO-06 da ASB de teste deixou em dia na hora (criticidade 3) e o checklist
  passou a "1 de 2 em dia"; o CRO-05 do Dentista de teste foi para a fila
  "Para conferir" com o nome e o código da pessoa e, aceito pela outra conta,
  ficou em dia; "Vale para quem" e o quadro de implantação em Tipos aparecem.
  "Meus documentos" só foi visto no aviso de login sem ficha (as contas de
  teste não têm ficha e o Risartano do treino é espelho). **Achado: AP237** (a
  fila mostra uma unidade só no documento de quem trabalha em várias).
  Resíduo no treino: DOC-000154 (CRO-06 da ASB de Teste) e DOC-000155 (CRO-05
  do Dentista de Teste), os dois em dia e ainda em implantação (fora da
  nota). Não visto: o envio pela própria pessoa, a devolução de documento de
  pessoa e salvar a data da implantação.

## Correção — o arquivo enviado não abria (Documentos 0.5.2, core 0.522.2, sem migração; AP231, relato OC-00057)

**Relato do Admin Master (produção, 17/12/2026, DOC-000018):** depois do upload,
o documento não abria, não aparecia e não baixava. Repetido no treino
(18/12/2026, DOC-000021): o arquivo estava na pasta, e `abrirArquivo` respondia
`{"ok":false,"error":"Arquivo não encontrado."}`. ⚠️ **Causa:** há DUAS ligações
entre `doc_versions` e `doc_documents` (`doc_versions_document_id_fkey` e
`doc_documents_current_version_fkey`); o embed `doc_documents ( clinic_id )` sem
o nome da ligação é recusado (PGRST201), e o erro ignorado virava "não
encontrado". **Correção:** `doc_documents!doc_versions_document_id_fkey (…)` e
a falha de leitura agora aparece como falha. ⚠️ **Embed entre doc_versions e
doc_documents leva o nome da ligação** — régua `embed-ambiguo.test.ts`
(o par entrou; ela passou a pegar também `tabela (` com espaço, que deixava o
caso escapar; provada: sem a correção acusa `actions.ts`). Abrir já grava
`view` em `audit_logs`; "baixar" é o mesmo link.
✅ No `main` (PR #22). Visto no treino em 18/12/2026 (0.522.2, DOC-000021):
a ação devolve o link, a aba abre e o link entrega o PDF (HTTP 200).
AP231 fechado e OC-00057 respondido como resolvido.

## DOC4b, teste na tela e correção (Documentos 0.5.1, core 0.522.1, sem migração; AP233)

Testado no treino publicado (17/12/2026, contas `agente-consultor` e
`agente-admin2`, Admin Master só para o teste): criado o POP-DOCQB-001 /
DOC-000136 com pergunta de 3 opções e público Consultor Comercial · Risarte
Franqueadora Teste; o autor não aprova e vê a pergunta com a "(certa)"; a
outra conta aprovou; em POPs na unidade adotou (rev. 01, com nome e hora) e
escreveu o complemento; quem lê viu o quadro "Na unidade: Risarte Franqueadora
Teste"; a pergunta só aparece depois de rolar até o fim, o botão fica travado
sem escolher, a resposta errada avisa e registra 1 tentativa, a certa
confirma; a ficha mostra "adotado (rev. 01, por …) · 1 de 2 leram · tem
complemento"; POPs na unidade e o Painel da unidade mostram 1 publicado, 0
por adotar, leitura 50%, Consultor Comercial 1 de 2; o checklist da
Franqueadora Teste mostra a linha POP "Em dia · vale até 17/12/2027 · ver os
POPs na unidade", sem Enviar; o Painel da rede mostra os dois quadros novos.

**Achado AP233 (corrigido na 0.522.1):** depois de errar, a tela subia com
rolagem suave e zerava o "chegou ao fim" na mesma hora; o observador renascia
com o fim ainda à vista e a pergunta voltava sem a pessoa reler. Agora sobe de
uma vez antes de exigir o fim (régua em `documentos-doc4b.test.ts`, provada
quebrando).

Não visto na tela: SAN-03 pela Série (a Franqueadora não tem SAN-03; provado
no ensaio), revisão vencida na nota, o atrasado. Resíduo no treino:
DOC-000136 (retirado no fim do teste), 1 adoção, 1 complemento, 2 tentativas,
1 leitura e os avisos de publicar e ler.

## DOC4b — a unidade adota, a pergunta de verificação, a Série no checklist e a leitura nos painéis (Documentos 0.5.0, core 0.522.0, migração 5006)

Plano: `DOC4-PLANO.md`, seções 4.2, 6, 7 e 8 (G4, G7, G9, G12 parte 2). A
migração prevista era a 5005; ela foi usada na correção do AP229, e a DOC4b
virou a **5006**.

### O que existe

- **Adoção (G4):** `doc_norm_adoptions` (por revisão e unidade, só cresce) e
  `doc_norm_adopt`. Quem adota: a permissão nova
  `acao.documentos.normativos_adotar`, **na unidade**, que **nasce sem papel**
  (D2; o plano sugere Gerente e Franqueado). Vale a adoção de uma revisão
  **igual ou mais nova que a última que exigiu leitura** (`_doc_norm_adopted`):
  correção não pede adoção nova. Orientação para pacientes não se adota.
- **Complemento "Na unidade":** `doc_norm_unit_notes` (uma por normativo e
  unidade, auditada) e `doc_norm_set_unit_note`; texto vazio tira. Aparece a
  quem lê no fim do texto (`doc_norm_read_view` devolve `unit_name` e
  `unit_note` da unidade da pessoa). O texto da rede não muda.
- **Pergunta de verificação (G7):** colunas `check_question`, `check_options`,
  `check_answer` na revisão (check de 5–500 letras, 2–6 opções, resposta entre
  elas); `doc_norm_set_question` no rascunho; **obrigatória no envio quando o
  tipo é peso 5** (`QUESTION_REQUIRED`), opcional nos outros; a revisão nova
  leva a pergunta; publicada, não muda (guarda recriada). Quem lê recebe a
  pergunta sem a resposta; quem escreve lê a resposta por
  `doc_norm_draft_question`. Confirmar: `doc_norm_confirm_reading(rev,
  resposta)` registra cada tentativa em `doc_norm_read_attempts` (só cresce) e
  devolve `ok = false` quando erra (não é erro: o registro precisa ficar). A
  porta antiga `doc_norm_confirm_read` continua para documento sem pergunta e
  pede a resposta (`ANSWER_REQUIRED`) quando há.
- **SAN-03 pelos normativos (G9):** `_doc_norm_serie_summary`; na
  `_doc_checklist_raw` (recriada a partir da 5004), a linha `SAN-03` fica
  **em dia** quando todos os normativos da Série (não retirados) estão
  publicados para a unidade, adotados e com a revisão em dia; **vencido**
  quando todos foram adotados e algum está com a revisão vencida; senão segue
  o papel (pendente/devolvido/vencido). **O papel que vale continua valendo**
  (em dia, a vencer, em renovação). A linha diz quantos e quais faltam.
- **A revisão vencida na nota (G9):** um segundo `return query` da
  `_doc_checklist_raw` traz **uma linha por TIPO normativo** com algo
  publicado para a unidade: em dia, ou vencido quando algum está com a
  revisão vencida; `valid_until` = a próxima revisão; sem documento. Entra na
  nota com o peso do tipo. A rotina diária não manda aviso por essas linhas
  (o de revisão já sai da 5004). Leitura pendente não entra na nota.
- **SAN-04:** continua fora do checklist (é por trabalhador; DOC5). A tela
  mostra a **ciência da equipe sobre a Série** como percentual de leitura dos
  normativos da Série (`cienciaDaSerie`).
- **Painéis:** `doc_norm_unit_view`, `doc_norm_unit_reading` (por função,
  pares pessoa × documento), `doc_norm_unit_late`, `doc_norm_unit_choices`
  (quem vê: módulo, adotar ou escrever/aprovar), `doc_norm_network_by_unit` e
  `doc_norm_network_by_norm` (painel da rede, com o alcance), `doc_norm_units`
  (ficha do normativo). A conta de pares mora em `_doc_norm_all_targets`
  (o prazo de 15 dias da 5004).
- **Fotografia:** `doc_score_snapshots` ganhou `reading_total`,
  `reading_done`, `reading_late` e `adoptions_missing`, preenchidas por
  `_doc_snapshot_all` (recriada) numa passada só; erro aí não desfaz as notas.
- **Telas:** `/documentos/normativos/unidade` (POPs na unidade: números,
  leitura por função, atrasados, documentos com Adotar e Na unidade); a
  pergunta na ficha (`pergunta.tsx`) e na leitura (`confirmar.tsx`: errou,
  volta ao topo e exige rolar até o fim de novo); "Nas unidades: adoção e
  leitura" na ficha; cartão no Painel da unidade; dois quadros no Painel da
  rede; no checklist a linha normativa não tem Enviar/Responsável/Não se
  aplica e leva aos POPs na unidade. Manual 13i.1 a 13i.5; EV-426.

### ⚠️ Regras para quem mexer

- **Ao recriar `_doc_checklist_raw`, partir da 5006** (a Série e as linhas
  normativas). Ao recriar `_doc_snapshot_all`, `doc_norm_submit`,
  `doc_norm_new_revision`, `doc_norm_confirm_read`, `doc_norm_read_view` ou
  `_doc_norm_revision_guard`, partir da 5006.
- **A resposta certa nunca sai na leitura** (`doc_norm_read_view` não tem
  `check_answer`; régua em `documentos-doc4b.test.ts`).
- **Resposta errada não levanta erro**: um `raise` desfaria a tentativa.
- As regras de linha das tabelas novas chamam só `doc_norm_i_edit()` (AP229).

### Provas

- Ensaio no treino em transação desfeita: **43/43** (sem login recusa; crítico
  sem pergunta não envia; pergunta ruim recusada; a ASB não lê a resposta;
  errar registra sem confirmar, acertar confirma; tentativa não se edita; sem
  a permissão não adota; adotar duas vezes não duplica; não adota fora do
  público; complemento lido pela ASB e não editável por ela; painéis da
  unidade, da rede e da ficha com a recusa a quem não pode; correção mantém a
  adoção, revisão que pede leitura pede adoção nova; pergunta publicada não
  muda; SAN-03 em dia pela Série e vencido com a revisão vencida; Londrina
  fora do público continua pendente; a nota conta os dois vencidos;
  fotografia com a leitura; rotina diária sem erro).
- **Prova de quebra:** com a conferência da resposta e a regra da revisão
  arrancadas, o ensaio reprova 3. `documentos-doc4b.test.ts` (22) provado
  quebrando: com o código da Série e o limite de opções trocados, 3 reprovam.
- ✅ 5006 gravada no TREINO (17/12/2026; conferência 3·3·0·3·1·false).
- ✅ 5006 na PRODUÇÃO (o dono, 17/12/2026, "resultado esperado"; conferido de
  fora: sem login `doc_norm_adopt`, `doc_norm_unit_view`,
  `doc_norm_confirm_reading`, `doc_norm_unit_choices` e
  `doc_norm_network_by_unit` recusam com 42501). Falta: PR e o teste na tela.

### Limites declarados

- A adoção nasce sem papel (D2): até o dono ligar, só o Admin Master adota.
- Uma pessoa com função em duas unidades conta numa só (a mesma regra do
  público da 5004).
- Os painéis recalculam a leitura a cada abertura (uma passada por normativo
  publicado). Com muitas unidades pode ficar lento: aí a leitura da rede deve
  passar a ler a fotografia.
- A pergunta é uma só por revisão, de múltipla escolha.

## DOC4a, correção — a ficha do normativo abria "página não encontrada" (Documentos 0.4.1, core 0.521.2, migração 5005; AP229)

**Achado testando a DOC4a na tela do treino (16/12/2026).** Criar um documento
em POPs e orientações levava a uma ficha 404. ⚠️ **Causa:** as cinco regras de
leitura (RLS) das tabelas `doc_norm_*` da 5004 chamavam `_doc_norm_editor(uuid)`,
fechada para `authenticated`; regra de linha roda com a permissão de quem lê,
então toda leitura direta dessas tabelas falhava. O ensaio da 5004 passou
porque as funções `doc_norm_*` rodam como donas do banco.
**Correção (5005):** porta `doc_norm_i_edit()` (sem parâmetro, só sobre quem
está logado, aberta a `authenticated`); as cinco regras usam ela. ⚠️ **Regra de
linha nova do módulo não chama função interna fechada** — régua
`documentos-regra-de-linha.test.ts` (provada: sem a 5005 acusa as cinco).
De carona: o motivo da retirada não sai mais com ponto duplo na ficha.
✅ 5005 no TREINO (ensaio true·false·0·5, depois aplicada) e na PRODUÇÃO (o
dono, 17/12/2026, true·false·0·5; conferido de fora: sem login
`doc_norm_i_edit` recusa com "permission denied"). Falta: PR.

**Testado na tela do treino pela nuvem (16/12/2026), com a 5005:** criar
(POP-TESTE-001 / DOC-000133), escrever, definir o público (Consultor Comercial ·
Franqueadora Teste), enviar; **o autor não vê "Aprovar"** e lê o aviso; a outra
conta aprova e publica ("Leitura: 0 de 2"); o aviso "Documento para aprovar"
foi a quem aprova (4 pessoas: 2 contas de teste, o Edson e o dono) e o
"Documento para ler" às 2 contas de Consultor de teste; na lista "Para ler"
com "Confirmar até 31/12/2026 · Faltam 15 dias"; **"Li e entendi" desligado
até rolar ao fim** e ligado depois; "Leitura confirmada" e "Lido em" na
biblioteca; "Leitura: 1 de 2"; Retirar com motivo tira da biblioteca.
**Não visto:** o cartão no Início antes de ler, revisor, devolver, anexar
arquivo, revisão nova. Resíduo no treino: DOC-000133 retirado (o histórico
fica), 6 avisos. Contas de teste desativadas; a senha da `agente-admin2` foi
trocada (só no treino; guardada fora do repositório).

## DOC4a — POPs e orientações: escrever, aprovar, publicar, ler e revisar (Documentos 0.4.0, core 0.521.0, migração 5004)

**Situação:** no branch `claude/beautiful-thompson-7gp8zd`. Plano `DOC4-PLANO.md`
(G1–G12 aprovadas pelo dono em 16/12/2026; esta é a 1ª parte, G12).
✅ **5004 aplicada no TREINO** (16/12/2026; conferência 8·16·16·2·0·0).
✅ **5004 aplicada na PRODUÇÃO** (o dono, 16/12/2026, conferência 8·16·16·2·0·0;
conferido de fora: sem login `doc_my_reading` e `doc_norm_admin_list` recusam com
"permission denied"). **Falta:** o PR e o teste na tela do treino.

### O que existe

- **Tipos normativos** (`doc_types.family = 'normativo'`, `norm_prefix`):
  POP-01 (POP), POP-02 (plano da Série), POP-03 (protocolo da Série), ORI-01 a
  ORI-05 (manifesto, regimento, cartilha, orientação ao paciente, manual).
  ⚠️ **Normativo não entra no checklist da unidade**: `_doc_checklist_raw` foi
  recriada a partir da 5002 com `and t.family <> 'normativo'`. Ao recriar,
  partir da 5004.
- **Tabelas:** `doc_norms` (código DOC- do mesmo contador + código próprio
  `PREFIXO-SIGLA-NNN`), `doc_norm_revisions` (uma aberta por vez; publicada é
  imutável por gatilho), `doc_norm_audience_units` (os lugares do público),
  `doc_norm_reads` (só cresce) e `doc_norm_events` (só cresce). Nenhuma policy
  de escrita; leitura direta só para quem escreve ou aprova.
- **O público é uma regra** (funções + lugares): `_doc_norm_targets(norma,
  pessoa?)`. ⚠️ Com a pessoa informada, recorta só as funções dela: é o que
  `doc_my_reading`, `doc_norm_library` e `doc_norm_read_view` usam (não pode
  custar o público inteiro com 1.000 unidades).
- **G2 no banco:** `doc_norm_approve` recusa quem criou, enviou ou editou a
  revisão (`AUTHOR_CANNOT_APPROVE`); `doc_norm_review` só para o revisor
  escolhido. Devolver exige motivo.
- **Avisos** (`_doc_norm_daily`, passo 5 da `doc_daily_run`, recriada a
  partir da 5003): leitura publicada / 10 dias / 15 dias (pessoa) + 1 aviso
  por unidade e revisão ao Gerente; revisão periódica aos 60/30 dias e no
  vencimento. Chaves em `doc_notices` (`ler:…`, `revisao:…`). O aviso de
  publicação sai na hora, pelo mesmo caminho.
- **Permissões novas, sem papel (D2):** `acao.documentos.normativos_escrever` e
  `acao.documentos.normativos_aprovar`. Não dependem de `modulo.documentos`.
- **G1:** "Para ler" no menu de quem não tem o módulo, cartão no Início
  (também no portal) e `/documentos/leitura` no `caminhoDoPortal`.
- **Telas:** `/documentos/leitura` (lista + biblioteca com busca no texto),
  `/documentos/leitura/[codigo]` (texto pelo leitor do manual, arquivo por
  link temporário, "Li e entendi" liberado ao chegar ao fim / abrir o
  arquivo), `/documentos/normativos` (lista, filtro, novo) e
  `/documentos/normativos/[codigo]` (rascunho com prévia e anexo, público,
  caminho da aprovação, revisões, linha do tempo, quantos leram).
- **Pacote inicial (G10):** 16 rascunhos com o esqueleto: 14 da Série (itens 2,
  3, 5 a 16 da RDC 1.002, art. 113; `serie_item`), manifesto e regimento. Os
  itens 1, 4 e 17 não são texto escrito pela rede (já estão no checklist).
- **Regras de tela** em `src/lib/documentos/normativos.ts`, testadas em
  `documentos-doc4.test.ts` (22).

### Provas

- Ensaio no treino em transação desfeita **47/47**: sem login, pacote, código
  próprio em ordem, sigla, esqueleto, sem público não envia, revisor, devolver
  com motivo, autor não aprova, publicar avisa o público pela regra, revisão
  imutável, quem está fora não vê, confirmar não se desfaz, busca no texto,
  revisão sem e com nova leitura, marcos 10/15 dias e Gerente sem repetir,
  público por município sem acento, revisão periódica, orientação ao
  paciente, quem editou não aprova, retirar, nada se apaga, rotina sem erro.
  Com a trava do autor arrancada, o ensaio reprova.
- `documentos-doc4.test.ts` provado quebrando (2 reprovam).

### Limites declarados

- A unidade adotar, a ligação com SAN-03/SAN-04, a pergunta de verificação e a
  leitura nos painéis são a DOC4b (5005).
- O botão "Li e entendi" se libera ao rolar até o fim: não prova que a pessoa
  leu (decisão 10).
- No portal não há menu: a leitura chega pelo cartão do Início e pelo sino.

## DOC3 — painéis e nota (Documentos 0.3.0, core 0.519.0, migração 5003)

**Situação:** no branch `claude/beautiful-thompson-7gp8zd`. Plano `DOC3-PLANO.md`
(F1–F7 aprovadas pelo dono em 16/12/2026). **5003 aplicada no TREINO**
(16/12/2026, `treino:sql -- aplicar`). ✅ **5003 na PRODUÇÃO** (o dono,
16/12/2026, conferência 15·86·39·true·1·0; conferido de fora: sem login
`doc_network_panel` e `doc_network_snapshot_now` recusam com "permission
denied" e `doc_score_snapshots` não entrega nada). Falta o PR e o teste na
tela. ✅ **No `main` (PR #15, core 0.519.0).** ✅ **Testada na tela do treino pela
nuvem (16/12/2026, contas `agente-*`, desativadas no fim):** painel da unidade
(Unidade Teste: 4,0%, vermelho, o porquê e o que fazer agora), dossiê de
Bombeiros, Vigilância, CRO e Trabalho (capa, índice, anexos; órgão inválido
recusado com 400), painel da rede (mapa, quem ligar hoje, filtro por município,
Apurar agora gravando a fotografia), planilha (3 abas) e Quem fiscaliza (marcar,
o dossiê do Trabalho passar a trazer o SOC-04, desmarcar). Achado **AP228**: o
índice do dossiê diz "venceu em" e "Versão anterior (vencida)" para documento em
renovação que ainda não venceu, e repete o rótulo ("Pendente. Pendente: …"). ✅ **AP228 corrigido na 0.519.1** (sem migração): `planoDoDossie(itens, hoje)`
marca `ja_venceu` pela data do dossiê; "Versão em vigor" antes do vencimento.
No `main` (PR #16) e visto no treino publicado (16/12/2026); AP228 fechado.
Resíduo no treino: fotografias de hoje refeitas; uma regra "SOC-04 vale no PR"
criada por clique errado e apagada pela tela (fica na trilha de alterações).

### O que existe

- **A nota é do banco, uma conta só:** `_doc_score_of(linhas)` sobre as linhas
  de `_doc_checklist_raw` (`_doc_score_rows`). Peso ganho `_doc_earned`, peso
  possível `_doc_possible`, cor `_doc_band`. Em conferência sem versão
  anterior valendo fica fora das duas pontas (F1); vermelho abaixo de 70% ou
  com peso 5 vencido, pendente ou devolvido (F2); verde a partir de 90%.
- **Fotografia diária** (`doc_score_snapshots`, unidade × dia) e **retrato de
  hoje** (`doc_status_cache`, unidade × tipo), gravados juntos por
  `_doc_snapshot_clinic` (uma passada no checklist). A rotina
  `doc_daily_run` (recriada a partir da 5002) grava antes dos avisos; o botão
  "Apurar agora" usa `doc_network_snapshot_now` (só as unidades do alcance).
  As duas tabelas ficam fora da auditoria (derivadas). Evolução a partir da
  5003 (F3). ⚠️ No ensaio, `doc_daily_run(p_today)` grava a fotografia no dia
  pedido, mas a conta usa o checklist de HOJE.
- **Portas:** `doc_score_now` e `doc_score_history` (quem vê o módulo na
  unidade); `doc_network_panel`, `doc_network_history`,
  `doc_network_adherence`, `doc_network_upcoming`, `doc_regularization_stats`
  (F6) e `doc_network_snapshot_now` (permissão nova
  `acao.documentos.painel_rede`, sem papel: D2; alcance pela matriz);
  `doc_dossier_items` (o nível pessoal nunca entra; o que a pessoa não vê
  vem sem arquivo).
- **Quem fiscaliza:** `doc_types.inspected_by` (vigilancia, cro, bombeiros,
  trabalho, prefeitura), preenchido pela categoria + SOC-04, SOC-11 e CRO-03 na
  Vigilância (F7); `doc_set_inspected_by` (quem configura).
- **Telas:** `/documentos/painel` (nota de agora, frase da cor, contagens, o que
  fazer agora, nota por categoria, evolução semanal, próximos vencimentos,
  dossiê); `/documentos/rede` (média e distribuição, mapa de calor com ordem,
  quem ligar hoje, conferência e regularização, evolução, pior adesão,
  vencimentos por mês, filtros estado/município/cor) e
  `/documentos/rede/planilha` (3 abas, mesmo recorte); `/documentos/dossie`
  (PDF gerado na hora com pdf-lib e Helvetica, folha "Anexo N" antes de cada
  arquivo, limite de 40 MB, registro `doc_dossier`); quadro "Quem fiscaliza"
  na tela do tipo (lido à parte: sem a 5003, a tela abre igual).
- **Regras de tela** em `src/lib/documentos/nota.ts` (cores, frase, o que fazer
  agora, pontos semanais, plano do dossiê, filtros e ordem do mapa), testadas
  em `documentos-doc3.test.ts` (22).

### Provas

- Ensaio no treino (transação desfeita) **37/37**: regras puras, a conta (6,5
  de 9 = 72,2%), crítico vermelho, sem nota, recusas sem login e sem a
  permissão, dossiê (texto do sistema, nível pessoal, órgão inválido, sem
  "fora"), apurar e substituir no mesmo dia, adesão, vencimentos, estatísticas,
  evolução, quem fiscaliza, rotina. Com o limite de 70% trocado por 60% de
  propósito, 2 reprovam.
- `documentos-doc3.test.ts`: provado quebrando a ordem do "o que fazer agora" e
  o sigilo do dossiê (2 reprovam).
- Dossiê de exemplo gerado pelo código (capa, índice, 2 anexos: 6 páginas).

### Limites declarados

- O filtro de supervisor fica para a DOC8 (F5); a leitura dos POPs, para a
  DOC4 (F4).
- "Apurar agora" roda pela API, com o limite de tempo dela: com a rede muito
  grande, pode passar do tempo. A rotina das 8h não tem esse limite.
- A adesão por tipo e os vencimentos da rede leem o retrato de hoje; se uma
  unidade nunca foi apurada, ela não aparece neles.

## DOC2 — validade e alertas (Documentos 0.2.0, core 0.517.0, migração 5002)

**Situação:** no `main` (PR #12, 15/12/2026). Plano
`DOC2-PLANO.md` (E1–E7 aprovadas pelo dono em 15/12/2026). **5002 aplicada no
TREINO** (15/12/2026, `treino:sql -- aplicar`, e de novo com `--de-novo`). ✅ **5002 na PRODUÇÃO** (o dono, 15/12/2026, conferência 13·112·111·raio_x_extraoral·1·0; conferido de fora: sem login `doc_review_queue` e `doc_daily_run` recusam com "permission denied" e `doc_renewals` existe e não entrega nada).
✅ **Testado na tela do treino pela nuvem (16/12/2026, 0.517.0)**, com as contas
`agente-consultor` e `agente-admin2` (Admin Master), na Risarte Unidade Teste:
envio do BOM-01 → "Em conferência" e quadro "Para conferir"; devolver com
motivo → "Devolvido" com o motivo na linha e aviso no sino (aba Documentos) só
para quem enviou; versão 2 → aceita → "A vencer · faltam 60 dias", fila vazia;
protocolo → "Em renovação" com o número e "segura os avisos até"; "Abrir
protocolo" abre por link assinado (PDF, 200); filtro "Vencem em 90 dias";
Vencimentos (fevereiro de 2027 com alvará e bombeiros); ficha com as duas
versões, o quadro de protocolos e a linha do tempo. Nenhum erro de página.
**Não provado:** o Responsável (lista vazia, o esperado pela D2: ninguém da
unidade vê o módulo) e a rotina diária na tela. Achado: a confirmação do
"Devolver" dizia só "Feito." (corrigido na 0.517.1, Documentos 0.2.1).
⚠️ **Resíduo no treino:** DOC-000021 (BOM-01, vale até 13/02/2027, protocolo
PROT-TESTE-777 até 15/03/2027) e DOC-000005 (alvará, até 10/02/2027), ambos de
teste e de peso 5: quando vencerem, a rotina do treino avisa o Admin Master
"Documento que impede funcionar venceu". Contas de teste desativadas de novo.

### O que existe

- **Checklist** (`_doc_checklist_raw`, uma conta só; `doc_checklist` é a porta
  com o sigilo): pendente, em_conferencia, devolvido, em_dia, a_vencer
  (dentro da maior antecedência do tipo), em_renovacao (protocolo aberto e não
  caducado), vencido, nao_se_aplica, fora. Colunas novas: `alert_days`,
  `days_left`, `review_*`, `renewal_*`, `assignee_*`.
- **Conferência (decisão 6):** `doc_versions.needs_review` nasce `true` nos
  tipos de peso 5. A decisão mora em `doc_version_reviews` (imutável). A versão
  em conferência **não vira a atual** (E1). `doc_review_version` (quem enviou
  não confere; o Admin Master pode, E2), `doc_review_queue`. Devolver avisa na
  hora quem enviou e o Gerente.
- **Protocolo (E4):** `doc_renewals` (arquivo na pasta do documento; um aberto
  por documento; não se apaga). `doc_attach_renewal` só em documento a vencer
  ou vencido; vale 90 dias a partir do anexo. Versão nova (ou aceita) conclui o
  protocolo (`_doc_conclude_renewal`).
- **Responsável (E6):** `doc_assignees` (unidade + tipo), `doc_set_assignee`,
  `doc_assignee_candidates` (função na unidade e acesso ao módulo).
- **Avisos (E3, E5, E7):** `doc_daily_run`, cron `risarte-docs-daily` às 11h05
  UTC. Um aviso por fato em `doc_notices` (porta `_doc_notify`): marco de
  antecedência (o menor já alcançado; no último, também o Franqueado), vencido
  (peso 5 também quem confere), protocolo caducou, resumo da fila de conferência
  (diário) e resumo semanal da rede (segunda). Destinatários:
  `_doc_unit_recipients` e `_doc_conferers`.
- **Calendário:** `doc_upcoming` e a tela `/documentos/vencimentos`.
- **Catálogo:** SAN-22, SAN-23, PES-16, PES-17, SOC-14, SOC-15, LGP-08, LGP-09
  (proposta); FRA-13 = seguro; FRA-15 inativo (DOC8); RAD-12 exige
  `raio_x_extraoral` (RDC 1.002/2025, art. 16, lido no texto). Antecedência:
  SAN-01/BOM-01/BOM-02 120·90·60·30; certidões 30·10; FGTS 10·3. Itens de
  contabilidade fora do módulo (decisão do dono): `ANALISE-LEVANTAMENTO-08-12.md`.
- **Permissão nova:** `acao.documentos.conferir`, sem papel (D2).

### ⚠️ Regras para quem mexer

- **A permissão do banco é uma conta POR PESSOA** (`_doc_user_clinic_ids`,
  `_doc_user_can`, `_doc_user_sees_secrecy`); `doc_clinic_ids`, `doc_can` e
  `doc_can_see_secrecy` são atalhos para `auth.uid()`. A rotina usa a mesma
  conta para saber quem recebe. Ao recriar qualquer uma, partir da 5002.
- **Aviso só pela porta `_doc_notify`** (régua `documentos-doc2.test.ts`).
- **A tela, o calendário e a rotina leem `_doc_checklist_raw`** (régua).
- **Situação nova** = o `case` da raw + `SITUACOES`/rótulo/cor em `regras.ts`
  (régua). A tela aceita o nome antigo "enviado" (`normalizarSituacao`).
- O marco de aviso tem espelho em `marcoDeAviso` (régua).

### Provas

- Ensaio no treino em transação desfeita, 39/39: sem login nada; a vencer e
  vencido; peso 5 em conferência, devolver (com motivo, aviso na hora), aceitar,
  versão já decidida, E1 (v3 em conferência mantém a v2), quem enviou não
  confere; protocolo (data futura, documento em dia, em renovação 90 dias, um
  por vez, caduca e volta a avisar, versão nova conclui); responsável só com o
  módulo; vencimentos; rotina sem erro, marco avisa o gerente e o responsável,
  franqueado só no último marco, protocolo segura o aviso, resumo da fila, não
  repete no mesmo dia, resumo semanal; catálogo. Com a regra E1 quebrada de
  propósito, 4 reprovam.
- `documentos-doc2.test.ts` (21), provado quebrando o marco de aviso.

## DOC1 — alicerce (Documentos 0.1.0, core 0.514.0, migrações 5000 e 5001)

**Situação:** no branch `claude/beautiful-thompson-7gp8zd`. 5000 e 5001
**aplicadas no TREINO** (15/12/2026, pela nuvem, `treino:sql -- aplicar`, e de
novo para provar que roda duas vezes) e **na PRODUÇÃO** (o dono, 15/12/2026,
5000 antes da 5001; conferido de fora: sem login `doc_visible_clinics` recusa
com "permission denied" e `doc_types` existe e não entrega nada). PR #10 juntado ao `main` (15/12/2026).
**Testado na tela do treino pela nuvem (15/12/2026, 0.514.0):** checklist,
característica raio X = Não (RAD-05 e PES-08 vão para "Não exigidos"), envio do
alvará e nova versão (DOC-000005, versões 1 e 2, ficha com histórico), "Voltar a
exigir", pedido de "não se aplica" aprovado por OUTRA conta, busca sem acento e as
telas de tipos e características. Sem erro de página. **Achado: AP223** — o Admin
Master aprova o próprio pedido de "não se aplica". **Decisão do dono (15/12/2026,
opção B): fica assim**; só o manual 13h mudou (0.514.1). Para as outras funções a
recusa `OWN_REQUEST` continua. Contas `agente-consultor` e `agente-admin2@example.com` usadas e deixadas
DESATIVADAS e sem Admin Master. Resíduo no treino (Unidade Teste): DOC-000005
(alvará de teste, não se apaga) e o ECAD em "Não se aplica"; a resposta do raio X
voltou para "não respondido". **Achado 2, corrigido na 0.514.1:** o botão "Nova
versão" da ficha do documento aparecia como caixa branca vazia no cabeçalho
escuro (`EnviarDocumento noCabecalho` → `BOTAO_NO_CABECALHO`). **Não visto na
tela** (a sessão na nuvem não abre tela logada fora do site do treino, que
publica o `main`).

### O que existe

- **Banco (5001):** `doc_categories` (11 fixas; subcategorias pela tela),
  `doc_types` (103 do Anexo A como proposta, `is_proposal`), `doc_type_rules`
  (cascata rede → estado → município → unidade; Londrina: licença sanitária 730
  dias), `doc_characteristics` (11 perguntas) e `doc_clinic_characteristics`,
  `doc_documents` (código `DOC-000123`, nunca apagado), `doc_versions`
  (imutável), `doc_waivers` ("não se aplica"), `doc_events` (linha do tempo,
  imutável, fora da auditoria), pasta privada `documentos` (20 MB).
- **Quem pode:** `doc_can(capacidade, unidade)` lê a `permission_matrix`
  (decisão 11), pela conta única `doc_clinic_ids`. Sigilo em
  `doc_can_see_secrecy`. Envio em `doc_can_send` (geral ou clínico).
- **Checklist:** `doc_checklist(unidade)`, calculado na hora. Situações:
  pendente, enviado, vencido, nao_se_aplica, fora (com o motivo).
- **Telas:** `/documentos` (checklist, busca, fila de "não se aplica"),
  `/documentos/[codigo]` (ficha, versões, linha do tempo),
  `/documentos/caracteristicas`, `/documentos/tipos` e `/documentos/tipos/[id]`
  (`novo` cria). Manual 13h.

### ⚠️ Regras para quem mexer

- **D2: nenhuma permissão tem papel** (código e `permission_defaults`). Só o
  Admin Master vê até o dono liberar. A 5001 NÃO grava linha na
  `permission_matrix` (régua `documentos-regras.test.ts`).
- **A função `quality_franchisor` não vê pacientes:** fica fora de
  `user_full_access_clinic_ids()` (5001, como o RisLife na 0353). **Ao recriar
  essa função, partir da 5001.** Ao recriar `role_allowed_for_clinic`, partir da
  5001.
- **Característica sem resposta mantém o documento exigido (D3):** a regra é
  `char_value is false`, nunca `is not true` (régua).
- **Toda gravação passa pelas funções `doc_*`;** nenhuma regra de escrita nas
  tabelas. Versão e linha do tempo não se editam (`DOC_IMMUTABLE`).
- **A validade tem espelho na tela** (`validadeDoEnvio` em
  `src/lib/documentos/regras.ts`) para a prévia: mudou `doc_register_version`,
  muda o espelho (régua).
- **Na DOC1 só entram no checklist** os tipos de dono `unidade`,
  `franqueadora` e `estabelecimento` (`_doc_owner_fits`). Profissional,
  trabalhador e equipamento: DOC5; franqueado e parceiro: DOC6.
- Ensaio que troca de usuário pela nuvem: `request.jwt.claims` com `sub`; a
  matriz do treino é espelho, então gravar nela só ANTES de "virar" usuário.

### Provas

- Ensaio no treino em transação desfeita, 31/31 (unidade vê só a sua, sem login
  nada, sigilo, característica, versão, validade por regra, imutável, envio
  clínico, dispensa, busca, configurar, a função nova fora dos pacientes). Com
  `doc_can_see_secrecy` quebrada, o item do sigilo reprova.
- `src/lib/__tests__/documentos-regras.test.ts` (17), provado quebrando a conta
  da validade.
- `npm run verificar`, `npm test` (5.314) e lint sem aviso novo.

### Próximas etapas

DOC2 (validade, alertas, conferência pela franqueadora), DOC3 (nota e
painéis), DOC4 (POPs e leitura confirmada), DOC5 (pessoas e equipamentos),
DOC6 (contratos e franquia, AP184), DOC7 (centralização), DOC8 (rotinas).
Cada uma com plano e OK do dono antes.
