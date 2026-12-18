# Análise: o levantamento de 08/12/2026 × o catálogo da DOC1

Comparação feita em 15/12/2026, antes do plano da DOC2. De um lado, o PDF
"Levantamento de documentos obrigatórios — clínica odontológica (Risarte)",
de 08/12/2026: cerca de 135 itens em 11 grupos. Do outro, os 103 tipos semeados
pela 5001.

## 1. O que bate

- **A estrutura é a mesma.** Os dois têm:
  - um catálogo da rede e os documentos de cada unidade ligados a um tipo;
  - 11 grupos;
  - o nível de quem é dono do documento (Empresa, Unidade, Pessoa);
  - o "não se aplica" com justificativa;
  - as situações vigente, a vencer, vencido, pendente e não se aplica;
  - alertas em 90, 60 e 30 dias;
  - painel com percentual e comparação entre unidades.
- **O PDF também tira os documentos do paciente desta tela.** Ele diz: "nesta
  tela entram só os modelos de cada termo". É a decisão 3 do plano: um índice,
  sem cópia.
- **Cobertura de licenças, CRO, radiologia, SST (saúde e segurança do trabalho),
  LGPD e franquia.** Quase todos os itens desses grupos já estão no catálogo, e
  as validades conferem:
  - certidões em 180 dias;
  - limpeza da caixa d'água semestral;
  - levantamento radiométrico em 4 anos;
  - controle de qualidade do intraoral em 2 anos e do extraoral anual;
  - PGR em 2 anos e PCMSO anual;
  - extintores anuais;
  - prontuário guardado por 20 anos.
- **Sobre o catálogo, que está mais detalhado que o PDF.** Ele tem artigo da
  norma e grau de certeza por item. Também tem a regra de Londrina para a
  licença sanitária (2 anos, `doc_type_rules`). O PDF deixa esses pontos
  "conforme o documento".

## 2. O que falta no catálogo (proposta)

Entram no catálogo na DOC2 (migração 5002):

| Tipo novo | Dono | Validade | Condição |
|---|---|---|---|
| Comunicação de troca do responsável técnico à vigilância | Unidade | A cada troca | — |
| Laudo de insalubridade | Unidade | Atualizar a cada mudança | Empregados CLT |
| Convenção coletiva da categoria | Estabelecimento | Anual | Empregados CLT |
| Documentos dos sócios e procurações | Estabelecimento | Conforme o documento | — |
| Consulta prévia de viabilidade | Unidade | Na abertura ou mudança | — |
| Política de segurança da informação e de acessos | Franqueadora | Revisão anual | — |
| Plano de resposta a incidentes de segurança | Franqueadora | Revisão anual | — |
| Kit de emergência e DEA conferidos | Unidade | Conforme o protocolo | Sedação |

Ficam para a etapa a que pertencem:

- **Termo de confidencialidade do colaborador:** DOC5 (é por pessoa).
- **Inventário de equipamentos, notas, manuais, registro Anvisa e manutenção do
  compressor:** DOC5 (é por equipamento).
- **Contrato com a clínica de imagem e fornecedores com autorização da
  Anvisa:** DOC6 (contratos com anexo e vencimento próprio).
- **Registros de rotina:**
  - teste biológico, monitoramento químico e físico da autoclave;
  - temperatura do refrigerador;
  - validade de medicamentos;
  - comprovantes de coleta;
  - essas rotinas vão para a DOC8.

Ficam fora, com a recomendação de não incluir:

- **DMED, enquadramento tributário, balanço, folha, ponto e guias de FGTS e
  INSS.** São obrigações da contabilidade e não são cobradas na fiscalização da
  clínica. Entrar no checklist encheria a lista de itens que a unidade não
  controla. *Decisão do dono.*
- **Comunicação de Acidente de Trabalho (CAT).** É um registro de ocorrência,
  não um documento que se mantém em dia.
- **Certificados de treinamento inicial da franquia.** Já são emitidos pelo
  Risarte Academy; duplicar criaria dois lugares para a mesma coisa.

## 3. O que corrigir no que já existe

1. **FRA-13 junta duas coisas:** "Seguros; relatório de supervisão de campo".
   Separar em "Seguro patrimonial e de responsabilidade civil da unidade"
   (anual) e "Relatório de supervisão de campo" (DOC8).
2. **RAD-12 (projeto e memorial aprovados):** o PDF diz que o consultório só
   com raio X intraoral fica dispensado de aprovar o projeto de blindagem
   (RDC 1.002/2025, arts. 16 e 141), mas não do levantamento radiométrico. O
   catálogo exige o RAD-12 de toda unidade com raio X (RDC 611/2022, arts. 10
   e 17). **Conferir no texto da norma.** Se o PDF estiver certo, o RAD-12
   passa a depender de `raio_x_extraoral`.
3. **Prazo da RDC 1.002/2025:** a adequação dos serviços já licenciados venceu
   em 11/12/2026. Isso pesa no AP208 e na prioridade da Série de Boas Práticas
   (SAN-03).

## 4. Ideias do PDF para a DOC2 e a DOC3

- **Responsável interno por documento** (quem renova e recebe o alerta). O
  plano avisa por função (Gerente, depois Franqueado e franqueadora). A DOC2
  pode aceitar também uma pessoa escolhida por documento.
- **"Fiscalização que exige"** (Vigilância, CRO, Trabalho, Bombeiros,
  Prefeitura, Franqueadora), para o dossiê de fiscalização da DOC3. Hoje sai da
  categoria; um campo próprio deixa o filtro exato.

## 5. Pontos abertos nos dois documentos

- Validade do alvará e da licença sanitária em Cambé.
- Certificado dos bombeiros por imóvel.
- Licença ambiental por município.
- Validade da certidão do CRO.
- Leitura integral da RDC 1.002/2025.
- Validação da SST, da LGPD e da franquia com os profissionais.
- **Novo, vindo do PDF:** o compressor na NR-13 (vaso de pressão).
