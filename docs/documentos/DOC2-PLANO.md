# DOC2 — Validade e alertas (plano para aprovação)

Escrito em 15/12/2026. Depende da DOC1 (5000 e 5001, no ar). Junta o que o
plano geral reserva para a DOC2 (seção 11):

- as situações;
- o protocolo de renovação;
- a conferência;
- a rotina diária;
- os avisos;
- o calendário.

Junta também as três decisões do dono sobre o levantamento de 08/12
(`ANALISE-LEVANTAMENTO-08-12.md`): os 8 tipos novos, os itens de contabilidade
fora e o FRA-13 separado em dois.

**Migração 5002. Documentos 0.2.0; core 0.515.0** (há tela nova, então entra
nas novidades e no manual 13h).

---

## 1. O que muda para quem usa

### 1.1 Situações novas no checklist

| Situação | Quando | Hoje (DOC1) |
|---|---|---|
| **A vencer** | Vigente, dentro da maior antecedência do tipo (ex.: 90 dias) | Aparecia como "enviado" |
| **Em renovação** | Vencido ou a vencer **com protocolo de renovação anexado**, por até 90 dias (decisão 8) | Não existia |
| **Em conferência** | Versão nova de documento de peso 5 esperando a franqueadora (decisão 6) | Não existia |
| **Devolvido** | A franqueadora recusou a versão, com o motivo | Não existia |
| **Em dia** | Vigente, fora do prazo de alerta | Era "enviado" |

As situações que já existiam continuam: pendente, vencido, não se aplica e
fora.

### 1.2 Protocolo de renovação

- Num documento **a vencer ou vencido**, o botão **Anexar protocolo** pede:
  - o arquivo;
  - o número;
  - a data do pedido;
  - o órgão.
- O documento passa a **Em renovação** e **os avisos param**.
- O protocolo **não é versão nova**: quando o documento renovado chega, ele
  entra como versão, e o protocolo se encerra sozinho.
- Passados **90 dias** sem o documento novo, o protocolo **caduca**. O
  documento volta a "vencido" ou "a vencer", e o aviso volta (decisão 8).

### 1.3 Conferência pela franqueadora (decisão 6)

- Vale **só para os 14 tipos de peso 5**:
  - BOM-01 e BOM-02;
  - CRO-01, CRO-02, CRO-03 e CRO-05;
  - FRA-01, FRA-02, FRA-04 e FRA-05;
  - RAD-01, SAN-01, SAN-03 e SOC-04.
- Os demais entram direto, como hoje.
- A versão enviada fica **Em conferência**. Quem tem a permissão nova
  **Conferir documentos** vê a fila no alto de `/documentos`, com
  **Aceitar** e **Devolver**. Devolver pede o motivo.
- **Recomendação E1:** enquanto a versão nova está em conferência, **vale a
  anterior** (se houver), e a nova só vira a "atual" quando aceita. Assim, um
  alvará vigente não some do checklist porque a renovação ainda não foi
  conferida.
- Devolvida: a unidade vê o motivo e envia outra versão. A devolvida fica no
  histórico, como toda versão.
- Quem enviou não confere a própria versão, **exceto o Admin Master**. É a
  mesma regra do "não se aplica" (AP223, opção B).

### 1.4 Avisos (rotina diária)

- Uma rotina no banco roda **todo dia às 8h** (`risarte-docs-daily`). Ela manda
  **um aviso por documento e por marco**, nunca repetido (tabela
  `doc_notices`, como nas outras rotinas).

| Marco | Quem recebe |
|---|---|
| Cada antecedência do tipo (padrão 90, 60, 30) | Gerente; no **último** marco, também o Franqueado |
| Venceu | Gerente + Franqueado |
| Protocolo caducou | Gerente + Franqueado |
| Versão devolvida | Quem enviou + Gerente |
| Versão para conferir | Quem tem "Conferir documentos" na rede (**um resumo por dia**, não um por envio) |
| Peso 5 vencido | Também a franqueadora (quem confere) |
| Resumo semanal (segunda, 8h) | Franqueadora: por unidade, quantos vencidos, a vencer em 30 dias e pendentes de peso 5 |

- **Responsável pelo documento** (ideia do levantamento). Em cada item do
  checklist, quem pode enviar escolhe **uma pessoa da unidade** que recebe
  todos os avisos daquele item, além do Gerente.
- **Aba Documentos no sino** (pelo link `/documentos`, como Ortodontia e
  Metas).
- **Recomendação E3:** aviso **só para quem vê o módulo** naquela unidade. Pela
  D2, hoje isso é só o Admin Master. Se ele recebesse o aviso de cada unidade,
  seriam centenas por dia com a rede grande, por isso ele recebe só a parte da
  franqueadora (peso 5 vencido, resumo semanal). Os avisos da unidade começam a
  chegar quando o dono liberar as permissões em Administração → Permissões.

### 1.5 Antecedência por tipo (plano geral, 5.3)

A 5002 ajusta a antecedência dos avisos destes tipos (os demais seguem 90, 60 e
30):

| Tipo | Antecedência dos avisos |
|---|---|
| SAN-01 licença sanitária | 120, 90, 60, 30 (Londrina pede a renovação 60 dias antes) |
| BOM-01 e BOM-02 bombeiros | 120, 90, 60, 30 |
| SOC-05, SOC-06, SOC-07 certidões | 30, 10 |
| SOC-08 FGTS (vale 30 dias) | 10, 3 |

Continua editável na tela do tipo.

### 1.6 Vencimentos (tela nova)

`/documentos/vencimentos`: os **próximos 12 meses**, mês a mês, mais os
vencidos no alto. Filtros:

- unidade (para quem vê mais de uma);
- categoria;
- situação.

Cada linha abre o documento. No checklist entra o filtro **Vencimento**: vencidos,
este mês e próximos 90 dias.

---

## 2. Catálogo (decisões do dono de 15/12/2026)

**Oito tipos novos**, todos como proposta (`is_proposal`), como os 103:

| Código | Tipo | Dono | Validade | Condição | Peso |
|---|---|---|---|---|---|
| SAN-22 | Comunicação de troca do responsável técnico à vigilância | Unidade | A cada troca | — | 3 |
| SAN-23 | Conferência do kit de emergência e do DEA | Unidade | Conforme o protocolo | Sedação | 3 |
| PES-16 | Laudo de insalubridade | Unidade | Atualizar a cada mudança | Empregados CLT | 3 |
| PES-17 | Convenção coletiva da categoria | Estabelecimento | Anual | Empregados CLT | 1 |
| SOC-14 | Documentos dos sócios e procurações | Estabelecimento | Conforme o documento | — | 1 |
| SOC-15 | Consulta prévia de viabilidade | Unidade | Na abertura ou mudança de endereço | — | 3 |
| LGP-08 | Política de segurança da informação e de acessos | Franqueadora | Revisão anual | — | 3 |
| LGP-09 | Plano de resposta a incidentes de segurança | Franqueadora | Revisão anual | — | 3 |

**FRA-13 separado em dois:**

- **FRA-13** passa a ser "Seguro patrimonial e de responsabilidade civil da
  unidade", anual. O código fica: na produção ninguém enviou nada nele.
- **FRA-15** "Relatório de supervisão de campo" nasce **inativo**: é rotina e
  entra na DOC8.

**Fora do módulo, registrado como decisão:**

- DMED;
- balanço;
- enquadramento tributário;
- folha, ponto e guias de FGTS e INSS;
- CAT;
- certificados do treinamento inicial (ficam no Risarte Academy).

**RAD-12 (projeto de blindagem):** conferir no texto da RDC 1.002/2025
(arts. 16 e 141) se o consultório **só com intraoral** está dispensado. Se
estiver, o RAD-12 passa a exigir a característica "raio X extraoral". Se a
norma não disser isso, fica como está e anoto a fonte. Faço isso antes de
escrever a 5002 e te conto o resultado.

---

## 3. Banco (5002)

- **`doc_versions.review_status`:** `nao_exige`, `em_conferencia`, `aceita`
  ou `devolvida`, com quem conferiu, quando e o motivo.
  - As versões que já existem ficam `aceita` (peso 5) ou `nao_exige`. Na
    produção não há nenhuma.
  - `current_version_id` só aponta para versão `nao_exige` ou `aceita` (E1).
- **`doc_renewals`** (o protocolo): arquivo na mesma pasta privada, número,
  data, órgão, quem anexou, e situação `aberto`, `concluido` ou `caducou`. Um
  aberto por documento.
- **`doc_assignees`** (o responsável): unidade + tipo → pessoa, porque o
  responsável existe mesmo antes de o documento existir.
- **`doc_notices`** (um aviso por fato): fora da auditoria, como as outras
  tabelas de aviso.
- **`doc_checklist` recriada** com as situações novas. **Uma conta só**: a tela,
  os avisos e o calendário leem a mesma função.
- **Funções novas:**
  - `doc_review_version` (conferir);
  - `doc_attach_renewal`;
  - `doc_set_assignee`;
  - `doc_upcoming` (o calendário);
  - `doc_daily_run` (a rotina), que nunca derruba nada: erro de uma unidade não
    para as outras.
- **Permissão nova `acao.documentos.conferir`**, sem papel (D2), com os três
  textos em `permissoes-explicacoes.ts`.
- **Os avisos passam pela porta do banco** (regra da 0316). Função interna
  fechada para `anon` e `authenticated`.
- **Tabelas novas na auditoria** (`audit_attach_all`), menos `doc_notices`,
  declarada fora.
- **Ensaio no treino** em transação desfeita antes de mandar a migração:
  situações, protocolo e caducidade, conferência (inclusive "vale a anterior"),
  marcos sem repetir, quem recebe, sem login nada.

## 4. Telas

- **`/documentos`:** situações novas, filtro Vencimento, fila **Para
  conferir**, "Anexar protocolo" e "Responsável" em cada item.
- **`/documentos/[codigo]`:** situação da conferência em cada versão, o
  protocolo aberto e a linha do tempo com os eventos novos.
- **`/documentos/vencimentos`:** o calendário.
- **Manual 13h, evidência, Word, changelog e ESTADO**, no mesmo commit.

## 5. Fora da DOC2

- Nota, painéis e dossiê de fiscalização (DOC3). O campo "quem fiscaliza" entra
  lá.
- Documentos de pessoas e equipamentos, termo de confidencialidade do
  colaborador e inventário (DOC5).
- Contratos e anexos dos terceirizados (DOC6).
- Rotinas (DOC8).

## 6. Decisões para o dono

| # | Pergunta | Recomendação |
|---|---|---|
| E1 | Versão em conferência: o que vale enquanto isso? | A anterior, até a nova ser aceita |
| E2 | Quem confere? | Quem tiver "Conferir documentos" (a função Qualidade e Conformidade da franqueadora, quando liberada) e o Admin Master; quem enviou não confere, exceto o Admin Master |
| E3 | Avisos antes de liberar as permissões | Só para quem vê o módulo; o Admin Master recebe só a parte da franqueadora |
| E4 | Prazo do protocolo de renovação | 90 dias, depois caduca (decisão 8) |
| E5 | Horário da rotina e do resumo semanal | Todo dia às 8h; resumo na segunda, às 8h |
| E6 | Responsável por documento | Opcional; uma pessoa da unidade; escolhida por quem pode enviar |
| E7 | Antecedência por tipo (1.5) | Como na tabela |
